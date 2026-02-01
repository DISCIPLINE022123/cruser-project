import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || '';

let socket = null;
let reconnectAttempts = 0;
const MAX_RECONNECT_ATTEMPTS = 10;

export function getSocket(token) {
  if (!token) return null;
  
  if (socket?.connected) return socket;
  
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  
  socket = io(SOCKET_URL, {
    auth: { token },
    query: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: MAX_RECONNECT_ATTEMPTS,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 20000,
    forceNew: false,
  });
  
  socket.on('connect', () => {
    console.log('Socket connected:', socket.id);
    reconnectAttempts = 0;
    socket.emit('get-online-users');
  });
  
  socket.on('disconnect', (reason) => {
    console.log('Socket disconnected:', reason);
  });
  
  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error.message);
    reconnectAttempts++;
  });
  
  socket.on('reconnect', (attemptNumber) => {
    console.log('Socket reconnected after', attemptNumber, 'attempts');
    socket.emit('get-online-users');
  });
  
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function isConnected() {
  return socket?.connected || false;
}

export function emitTypingStart(conversationId) {
  if (socket?.connected) {
    socket.emit('typing-start', { conversationId });
  }
}

export function emitTypingStop(conversationId) {
  if (socket?.connected) {
    socket.emit('typing-stop', { conversationId });
  }
}

export function emitMarkRead(conversationId) {
  if (socket?.connected) {
    socket.emit('mark-read', { conversationId });
  }
}

export function emitEditMessage(conversationId, messageId, text) {
  if (socket?.connected) {
    socket.emit('edit-message', { conversationId, messageId, text });
  }
}

export function emitDeleteMessage(conversationId, messageId) {
  if (socket?.connected) {
    socket.emit('delete-message', { conversationId, messageId });
  }
}

export function callUser(targetUserId, callType = 'video') {
  if (socket?.connected) {
    socket.emit('call-user', { targetUserId, callType });
  }
}

export function acceptCall(roomId) {
  if (socket?.connected) {
    socket.emit('accept-call', { roomId });
  }
}

export function declineCall(roomId) {
  if (socket?.connected) {
    socket.emit('decline-call', { roomId });
  }
}

export function cancelCall(roomId) {
  if (socket?.connected) {
    socket.emit('cancel-call', { roomId });
  }
}

export function setStatus(status) {
  if (socket?.connected) {
    socket.emit('set-status', status);
  }
}

export function getOnlineUsers() {
  if (socket?.connected) {
    socket.emit('get-online-users');
  }
}

export function createGroupCall(participantIds, callType = 'group-video') {
  if (socket?.connected) {
    socket.emit('create-group-call', { participantIds, callType });
  }
}

export function joinGroupCall(roomId) {
  if (socket?.connected) {
    socket.emit('join-group-call', { roomId });
  }
}

export function leaveGroupCall(roomId) {
  if (socket?.connected) {
    socket.emit('leave-group-call', { roomId });
  }
}
