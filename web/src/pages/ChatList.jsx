import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { MessageCircle, Users } from 'lucide-react';

export default function ChatList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const list = await api.getConversations();
        setConversations(Array.isArray(list) ? list : []);
      } catch {
        setConversations([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen relative">
        <div className="max-w-2xl mx-auto px-4 py-8">
          <div className="glass-card p-8 flex items-center justify-center">
            <div className="w-8 h-8 border-3 border-purple-500 border-t-transparent rounded-full animate-spin" />
            <span className="ml-3 text-white/60">Loading chats...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
            <MessageCircle className="text-purple-400" size={32} />
            Your Chats
          </h2>
          <p className="text-white/60">
            Mutual follow required. Conversations auto-delete after 7 days.
          </p>
        </div>

        {conversations.length === 0 ? (
          <div className="glass-card p-12 text-center">
            <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500/30 to-fuchsia-500/30 flex items-center justify-center">
              <Users size={40} className="text-purple-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">No Chats Yet</h3>
            <p className="text-white/60 max-w-sm mx-auto">
              Follow other users and have them follow you back to start chatting.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {conversations.map((conv) => {
              const other = conv.participants?.find(
                (p) => p._id?.toString() !== user?.id?.toString()
              );
              if (!other) return null;
              const lastMsg = conv.messages?.[conv.messages.length - 1];
              return (
                <Link
                  key={conv._id}
                  to={`/chats/${conv._id}`}
                  state={{ otherName: other.name, otherAvatar: other.avatar, otherUserId: other._id }}
                  className="glass-card p-5 flex items-center gap-4 hover:bg-white/10 transition-all duration-300 group"
                >
                  <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex-shrink-0 flex items-center justify-center text-white font-bold text-lg group-hover:shadow-glow-purple transition-shadow">
                    {other.name?.charAt(0)?.toUpperCase() || '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-white group-hover:text-purple-300 transition-colors">
                      {other.name || 'User'}
                    </p>
                    <p className="text-sm text-white/50 truncate">
                      {lastMsg ? lastMsg.text : 'No messages yet'}
                    </p>
                  </div>
                  <div className="w-2 h-2 bg-purple-500 rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
