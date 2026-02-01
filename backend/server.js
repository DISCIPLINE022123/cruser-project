require('dotenv').config();
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const User = require('./models/User');
const Conversation = require('./models/Conversation');
const CallHistory = require('./models/CallHistory');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const conversationRoutes = require('./routes/conversations');
const reportRoutes = require('./routes/reports');
const auth = require('./middleware/auth');
const jwt = require('jsonwebtoken');

connectDB();

const app = express();
const server = http.createServer(app);

const corsOrigin = process.env.CORS_ORIGIN || process.env.FRONTEND_URL || '*';

const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: '5mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: 'Too many auth attempts.' },
});
app.use('/api/auth', authLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/users', auth, userRoutes);
app.use('/api/conversations', auth, conversationRoutes);
app.use('/api/reports', auth, reportRoutes);

app.get('/api/health', (req, res) => res.json({ ok: true }));

const getUserFromToken = async (token) => {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId);
    return user && !user.shadowBanned ? user : null;
  } catch {
    return null;
  }
};

const matchingQueue = [];
const socketToUser = new Map();
const userSockets = new Map();
const activeRooms = new Map();
const pendingCalls = new Map();

function getUserSocketCount(userId) {
  const sockets = userSockets.get(userId);
  return sockets ? sockets.size : 0;
}

function addUserSocket(userId, socket) {
  if (!userSockets.has(userId)) {
    userSockets.set(userId, new Set());
  }
  userSockets.get(userId).add(socket);
}

function removeUserSocket(userId, socket) {
  const sockets = userSockets.get(userId);
  if (sockets) {
    sockets.delete(socket);
    if (sockets.size === 0) {
      userSockets.delete(userId);
      return true;
    }
  }
  return false;
}

function getUserSocket(userId) {
  const sockets = userSockets.get(userId);
  if (sockets && sockets.size > 0) {
    return Array.from(sockets)[0];
  }
  return null;
}

function getAllUserSockets(userId) {
  const sockets = userSockets.get(userId);
  return sockets ? Array.from(sockets) : [];
}

function findRandomMatch(currentSocket) {
  for (let i = 0; i < matchingQueue.length; i++) {
    const otherSocket = matchingQueue[i];
    if (otherSocket.id === currentSocket.id) continue;
    matchingQueue.splice(i, 1);
    return otherSocket;
  }
  return null;
}

io.on('connection', async (socket) => {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  const user = await getUserFromToken(token);
  if (!user) {
    socket.emit('error', { message: 'Unauthorized' });
    socket.disconnect(true);
    return;
  }

  const userId = user._id.toString();
  socketToUser.set(socket.id, { user, socketId: socket.id });
  addUserSocket(userId, socket);
  socket.user = user;

  const wasOffline = getUserSocketCount(userId) === 1;
  if (wasOffline) {
    await User.findByIdAndUpdate(user._id, { status: 'online', lastSeenAt: new Date() });
    io.emit('user-status-changed', { userId: user._id, status: 'online' });
  }

  socket.on('get-online-users', async () => {
    const onlineUserIds = Array.from(userSockets.keys());
    socket.emit('online-users', { userIds: onlineUserIds });
  });

  socket.on('set-status', async (status) => {
    if (['online', 'offline', 'busy'].includes(status)) {
      await User.findByIdAndUpdate(user._id, { status, lastSeenAt: new Date() });
      io.emit('user-status-changed', { userId: user._id, status });
    }
  });

  socket.on('join-queue', ({ callType = 'video' } = {}) => {
    const match = findRandomMatch(socket);
    if (match) {
      const roomId = `room-${socket.id}-${match.id}`;
      socket.join(roomId);
      match.join(roomId);
      activeRooms.set(roomId, { participants: [socket.user._id, match.user._id], callType, startTime: Date.now() });
      socket.emit('matched', {
        roomId,
        callType,
        peer: { id: match.user._id, name: match.user.name, avatar: match.user.avatar },
      });
      match.emit('matched', {
        roomId,
        callType,
        peer: { id: user._id, name: user.name, avatar: user.avatar },
      });
    } else {
      matchingQueue.push(socket);
      socket.emit('queue-joined', { message: 'Waiting for match...' });
    }
  });

  socket.on('leave-queue', () => {
    const idx = matchingQueue.findIndex((p) => p.id === socket.id);
    if (idx !== -1) matchingQueue.splice(idx, 1);
    socket.emit('queue-left');
  });

  socket.on('call-user', async ({ targetUserId, callType = 'video' }) => {
    const targetSocket = getUserSocket(targetUserId);
    if (!targetSocket) {
      socket.emit('call-error', { message: 'User is offline' });
      await CallHistory.create({
        participants: [user._id, targetUserId],
        caller: user._id,
        callType,
        status: 'missed',
      });
      return;
    }
    const targetUser = await User.findById(targetUserId);
    if (targetUser?.status === 'busy') {
      socket.emit('call-error', { message: 'User is busy' });
      return;
    }
    const roomId = `direct-${socket.id}-${targetSocket.id}-${Date.now()}`;
    pendingCalls.set(roomId, { caller: socket, callee: targetSocket, callType, startTime: Date.now() });
    targetSocket.emit('incoming-call', {
      roomId,
      callType,
      caller: { id: user._id, name: user.name, avatar: user.avatar },
    });
    socket.emit('call-ringing', { roomId, targetUserId });
  });

  socket.on('accept-call', async ({ roomId }) => {
    const pending = pendingCalls.get(roomId);
    if (!pending) return;
    const { caller, callee, callType } = pending;
    pendingCalls.delete(roomId);
    caller.join(roomId);
    callee.join(roomId);
    activeRooms.set(roomId, { participants: [caller.user._id, callee.user._id], callType, startTime: Date.now() });
    caller.emit('call-accepted', {
      roomId,
      callType,
      peer: { id: callee.user._id, name: callee.user.name, avatar: callee.user.avatar },
    });
    callee.emit('call-accepted', {
      roomId,
      callType,
      peer: { id: caller.user._id, name: caller.user.name, avatar: caller.user.avatar },
    });
  });

  socket.on('decline-call', async ({ roomId }) => {
    const pending = pendingCalls.get(roomId);
    if (!pending) return;
    pendingCalls.delete(roomId);
    pending.caller.emit('call-declined', { roomId });
    await CallHistory.create({
      participants: [pending.caller.user._id, pending.callee.user._id],
      caller: pending.caller.user._id,
      callType: pending.callType,
      status: 'declined',
    });
  });

  socket.on('cancel-call', async ({ roomId }) => {
    const pending = pendingCalls.get(roomId);
    if (!pending) return;
    pendingCalls.delete(roomId);
    pending.callee.emit('call-cancelled', { roomId });
    await CallHistory.create({
      participants: [pending.caller.user._id, pending.callee.user._id],
      caller: pending.caller.user._id,
      callType: pending.callType,
      status: 'cancelled',
    });
  });

  socket.on('create-group-call', async ({ participantIds, callType = 'group-video' }) => {
    const roomId = `group-${socket.id}-${Date.now()}`;
    socket.join(roomId);
    activeRooms.set(roomId, { participants: [user._id], callType, startTime: Date.now(), isGroup: true });
    for (const pid of participantIds) {
      const pSocket = getUserSocket(pid);
      if (pSocket) {
        pSocket.emit('incoming-group-call', {
          roomId,
          callType,
          host: { id: user._id, name: user.name, avatar: user.avatar },
          participants: participantIds,
        });
      }
    }
    socket.emit('group-call-created', { roomId, callType });
  });

  socket.on('join-group-call', ({ roomId }) => {
    const room = activeRooms.get(roomId);
    if (!room) return;
    socket.join(roomId);
    room.participants.push(user._id);
    socket.to(roomId).emit('participant-joined', {
      user: { id: user._id, name: user.name, avatar: user.avatar },
    });
    socket.emit('group-call-joined', { roomId, participants: room.participants });
  });

  socket.on('leave-group-call', ({ roomId }) => {
    const room = activeRooms.get(roomId);
    if (!room) return;
    socket.leave(roomId);
    room.participants = room.participants.filter((p) => p.toString() !== user._id.toString());
    socket.to(roomId).emit('participant-left', { userId: user._id });
    if (room.participants.length === 0) {
      activeRooms.delete(roomId);
    }
  });

  socket.on('webrtc-offer', ({ roomId, offer, targetUserId }) => {
    if (targetUserId) {
      const targetSocket = getUserSocket(targetUserId);
      if (targetSocket) {
        targetSocket.emit('webrtc-offer', { offer, fromUserId: user._id.toString(), roomId });
      }
    } else {
      socket.to(roomId).emit('webrtc-offer', { offer, fromUserId: user._id.toString(), roomId });
    }
  });

  socket.on('webrtc-answer', ({ roomId, answer, targetUserId }) => {
    if (targetUserId) {
      const targetSocket = getUserSocket(targetUserId);
      if (targetSocket) {
        targetSocket.emit('webrtc-answer', { answer, fromUserId: user._id.toString(), roomId });
      }
    } else {
      socket.to(roomId).emit('webrtc-answer', { answer, fromUserId: user._id.toString(), roomId });
    }
  });

  socket.on('webrtc-ice', ({ roomId, candidate, targetUserId }) => {
    if (targetUserId) {
      const targetSocket = getUserSocket(targetUserId);
      if (targetSocket) {
        targetSocket.emit('webrtc-ice', { candidate, fromUserId: user._id.toString(), roomId });
      }
    } else {
      socket.to(roomId).emit('webrtc-ice', { candidate, fromUserId: user._id.toString(), roomId });
    }
  });

  socket.on('join-conversation', (conversationId) => {
    socket.join(`conv-${conversationId}`);
  });

  socket.on('leave-conversation', (conversationId) => {
    socket.leave(`conv-${conversationId}`);
  });

  socket.on('typing-start', ({ conversationId }) => {
    socket.to(`conv-${conversationId}`).emit('typing-start', { userId: user._id, userName: user.name });
  });

  socket.on('typing-stop', ({ conversationId }) => {
    socket.to(`conv-${conversationId}`).emit('typing-stop', { userId: user._id });
  });

  socket.on('send-message', async ({ conversationId, text }) => {
    if (!text?.trim()) return;
    try {
      const conv = await Conversation.findById(conversationId);
      if (!conv || !conv.participants.some((p) => p.toString() === user._id.toString()))
        return;
      conv.messages.push({ senderId: user._id, text: text.trim(), readBy: [user._id] });
      conv.lastMessageAt = new Date();
      await conv.save();
      const msg = conv.messages[conv.messages.length - 1];
      io.to(`conv-${conversationId}`).emit('new-message', {
        conversationId,
        message: { _id: msg._id, senderId: user._id, text: msg.text, createdAt: msg.createdAt, readBy: msg.readBy },
      });
    } catch (err) {
      socket.emit('error', { message: 'Failed to send message.' });
    }
  });

  socket.on('edit-message', async ({ conversationId, messageId, text }) => {
    if (!text?.trim()) return;
    try {
      const conv = await Conversation.findById(conversationId);
      if (!conv) return;
      const msg = conv.messages.id(messageId);
      if (!msg || msg.senderId.toString() !== user._id.toString()) return;
      if (msg.deleted) return;
      msg.text = text.trim();
      msg.editedAt = new Date();
      await conv.save();
      io.to(`conv-${conversationId}`).emit('message-edited', {
        conversationId,
        messageId,
        text: msg.text,
        editedAt: msg.editedAt,
      });
    } catch (err) {
      socket.emit('error', { message: 'Failed to edit message.' });
    }
  });

  socket.on('delete-message', async ({ conversationId, messageId }) => {
    try {
      const conv = await Conversation.findById(conversationId);
      if (!conv) return;
      const msg = conv.messages.id(messageId);
      if (!msg || msg.senderId.toString() !== user._id.toString()) return;
      msg.deleted = true;
      msg.text = 'This message was deleted';
      await conv.save();
      io.to(`conv-${conversationId}`).emit('message-deleted', { conversationId, messageId });
    } catch (err) {
      socket.emit('error', { message: 'Failed to delete message.' });
    }
  });

  socket.on('mark-read', async ({ conversationId }) => {
    try {
      await Conversation.updateOne(
        { _id: conversationId },
        { $addToSet: { 'messages.$[msg].readBy': user._id } },
        { arrayFilters: [{ 'msg.senderId': { $ne: user._id } }] }
      );
      io.to(`conv-${conversationId}`).emit('messages-read', { conversationId, readBy: user._id });
    } catch (err) {
      console.error('Mark read error', err);
    }
  });

  socket.on('call-ended', async ({ roomId, durationSeconds }) => {
    const room = activeRooms.get(roomId);
    if (room) {
      await CallHistory.create({
        participants: room.participants,
        caller: user._id,
        callType: room.callType || 'video',
        status: 'completed',
        durationSeconds: durationSeconds || Math.floor((Date.now() - room.startTime) / 1000),
        roomId,
        endedAt: new Date(),
      });
      activeRooms.delete(roomId);
    }
    if (durationSeconds > 0) {
      await User.findByIdAndUpdate(user._id, { $inc: { totalCallSeconds: durationSeconds } });
    }
    socket.to(roomId).emit('peer-left');
  });

  socket.on('disconnect', async () => {
    const queueIdx = matchingQueue.findIndex((s) => s.id === socket.id);
    if (queueIdx !== -1) matchingQueue.splice(queueIdx, 1);
    socketToUser.delete(socket.id);
    
    const noMoreConnections = removeUserSocket(userId, socket);
    if (noMoreConnections) {
      await User.findByIdAndUpdate(user._id, { status: 'offline', lastSeenAt: new Date() });
      io.emit('user-status-changed', { userId: user._id, status: 'offline' });
    }
  });
});

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
