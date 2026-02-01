import React, { useState, useEffect, useRef } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getSocket, emitTypingStart, emitTypingStop, emitMarkRead, emitEditMessage, emitDeleteMessage } from '../services/socket';
import { api } from '../services/api';
import { ChevronLeft, Send, Check, CheckCheck, Edit2, Trash2, X, Phone, Video } from 'lucide-react';

export default function Chat() {
  const { conversationId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, token } = useAuth();
  const { otherName, otherUserId } = location.state || {};
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');
  const [otherStatus, setOtherStatus] = useState('offline');
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    if (!conversationId) {
      navigate('/chats', { replace: true });
      return;
    }
    const load = async () => {
      try {
        let conv;
        if (otherUserId) {
          conv = await api.getConversationWith(otherUserId);
        } else {
          conv = await api.getConversation(conversationId);
        }
        if (conv?.messages) setMessages(conv.messages);
        const other = conv?.participants?.find((p) => p._id?.toString() !== user?.id?.toString());
        if (other?.status) setOtherStatus(other.status);
      } catch {
        setMessages([]);
      }
    };
    load();
  }, [conversationId, otherUserId, user?.id]);

  useEffect(() => {
    const socket = getSocket(token);
    if (!socket) return;
    socket.emit('join-conversation', conversationId);
    emitMarkRead(conversationId);

    const onNew = ({ message }) => {
      setMessages((prev) => [...prev, message]);
      emitMarkRead(conversationId);
    };
    const onTypingStart = ({ userId, userName }) => {
      if (userId !== user?.id) setTyping(userName);
    };
    const onTypingStop = ({ userId }) => {
      if (userId !== user?.id) setTyping(null);
    };
    const onEdited = ({ messageId, text, editedAt }) => {
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, text, editedAt } : m))
      );
    };
    const onDeleted = ({ messageId }) => {
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, deleted: true, text: 'This message was deleted' } : m))
      );
    };
    const onRead = ({ readBy }) => {
      setMessages((prev) =>
        prev.map((m) => ({
          ...m,
          readBy: m.readBy?.includes(readBy) ? m.readBy : [...(m.readBy || []), readBy],
        }))
      );
    };
    const onStatus = ({ userId, status }) => {
      if (userId === otherUserId) setOtherStatus(status);
    };

    socket.on('new-message', onNew);
    socket.on('typing-start', onTypingStart);
    socket.on('typing-stop', onTypingStop);
    socket.on('message-edited', onEdited);
    socket.on('message-deleted', onDeleted);
    socket.on('messages-read', onRead);
    socket.on('user-status-changed', onStatus);

    return () => {
      socket.emit('leave-conversation', conversationId);
      socket.off('new-message', onNew);
      socket.off('typing-start', onTypingStart);
      socket.off('typing-stop', onTypingStop);
      socket.off('message-edited', onEdited);
      socket.off('message-deleted', onDeleted);
      socket.off('messages-read', onRead);
      socket.off('user-status-changed', onStatus);
    };
  }, [conversationId, token, user?.id, otherUserId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleTyping = () => {
    emitTypingStart(conversationId);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      emitTypingStop(conversationId);
    }, 2000);
  };

  const send = async () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setText('');
    emitTypingStop(conversationId);
    const socket = getSocket(token);
    if (socket) {
      socket.emit('send-message', { conversationId, text: trimmed });
    } else {
      try {
        await api.sendMessage(conversationId, trimmed);
        const conv = await api.getConversationWith(otherUserId || conversationId);
        setMessages(conv?.messages || []);
      } catch (e) {
        console.warn('Send failed', e);
      }
    }
    inputRef.current?.focus();
  };

  const handleEdit = (msg) => {
    setEditingId(msg._id);
    setEditText(msg.text);
  };

  const saveEdit = () => {
    if (!editText.trim() || !editingId) return;
    emitEditMessage(conversationId, editingId, editText.trim());
    setEditingId(null);
    setEditText('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditText('');
  };

  const handleDelete = (msgId) => {
    if (window.confirm('Delete this message?')) {
      emitDeleteMessage(conversationId, msgId);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const startCall = (callType) => {
    const socket = getSocket(token);
    if (socket && otherUserId) {
      socket.emit('call-user', { targetUserId: otherUserId, callType });
    }
  };

  const statusColors = { online: 'bg-green-500', offline: 'bg-gray-500', busy: 'bg-red-500' };

  return (
    <div className="max-w-2xl mx-auto px-4 h-[calc(100vh-180px)]">
      <div className="glass-card h-full flex flex-col overflow-hidden">
        <div className="p-4 border-b border-white/10 flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('/chats')}
            className="flex items-center gap-1 text-purple-400 hover:text-purple-300 transition-colors font-medium"
          >
            <ChevronLeft size={20} />
            Back
          </button>
          <div className="flex items-center gap-3 flex-1">
            <div className="relative">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white font-bold">
                {otherName?.charAt(0)?.toUpperCase() || '?'}
              </div>
              <span className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-gray-900 ${statusColors[otherStatus]}`} />
            </div>
            <div>
              <h2 className="font-semibold text-white">{otherName || 'Chat'}</h2>
              <p className="text-xs text-white/50 capitalize">{otherStatus}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => startCall('voice')}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
              title="Voice call"
            >
              <Phone size={20} />
            </button>
            <button
              onClick={() => startCall('video')}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
              title="Video call"
            >
              <Video size={20} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3">
          {messages.map((msg) => {
            const isMe = msg.senderId?.toString() === user?.id?.toString();
            const isRead = msg.readBy?.length > 1;
            const isEditing = editingId === msg._id;
            return (
              <div key={msg._id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} group`}>
                <div className="relative">
                  {isEditing ? (
                    <div className="flex items-center gap-2 bg-white/20 p-2 rounded-2xl">
                      <input
                        type="text"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="bg-transparent text-white outline-none px-2"
                        autoFocus
                      />
                      <button onClick={saveEdit} className="text-green-400 hover:text-green-300">
                        <Check size={16} />
                      </button>
                      <button onClick={cancelEdit} className="text-red-400 hover:text-red-300">
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <div
                      className={`max-w-xs px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                        msg.deleted
                          ? 'bg-white/5 text-white/40 italic'
                          : isMe
                          ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white rounded-br-md'
                          : 'bg-white/10 text-white border border-white/10 rounded-bl-md'
                      }`}
                    >
                      {msg.text}
                      {msg.editedAt && !msg.deleted && (
                        <span className="text-xs opacity-60 ml-2">(edited)</span>
                      )}
                    </div>
                  )}
                  {isMe && !msg.deleted && !isEditing && (
                    <div className="flex items-center justify-end gap-1 mt-1">
                      <span className="text-white/40">
                        {isRead ? <CheckCheck size={14} className="text-blue-400" /> : <Check size={14} />}
                      </span>
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                        <button onClick={() => handleEdit(msg)} className="text-white/40 hover:text-white">
                          <Edit2 size={12} />
                        </button>
                        <button onClick={() => handleDelete(msg._id)} className="text-white/40 hover:text-red-400">
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {typing && (
            <div className="flex justify-start">
              <div className="bg-white/10 px-4 py-3 rounded-2xl rounded-bl-md">
                <span className="text-white/60 text-sm">{typing} is typing...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="p-4 border-t border-white/10 flex gap-3">
          <input
            ref={inputRef}
            type="text"
            placeholder="Type a message..."
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              handleTyping();
            }}
            onKeyDown={handleKeyDown}
            className="glass-input flex-1"
          />
          <button
            type="button"
            onClick={send}
            className="flex-shrink-0 w-12 h-12 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 flex items-center justify-center text-white shadow-glow-purple hover:scale-105 transition-transform"
          >
            <Send size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
