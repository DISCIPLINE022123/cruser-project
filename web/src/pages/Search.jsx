import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import { Search as SearchIcon, User, Users, Clock, Phone, Video, PhoneMissed } from 'lucide-react';

function StatusBadge({ status }) {
  const colors = {
    online: 'bg-green-500',
    offline: 'bg-gray-500',
    busy: 'bg-red-500',
  };
  return (
    <span className={`w-3 h-3 rounded-full ${colors[status] || colors.offline} border-2 border-gray-900`} />
  );
}

export default function SearchPage() {
  const { user, token } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('search');
  const [callHistory, setCallHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [userStatuses, setUserStatuses] = useState({});

  useEffect(() => {
    const socket = getSocket(token);
    if (!socket) return;
    const handleStatus = ({ userId, status }) => {
      setUserStatuses((prev) => ({ ...prev, [userId]: status }));
    };
    socket.on('user-status-changed', handleStatus);
    return () => socket.off('user-status-changed', handleStatus);
  }, [token]);

  useEffect(() => {
    if (activeTab === 'history') {
      loadHistory();
    }
  }, [activeTab]);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const data = await api.getCallHistory();
      setCallHistory(Array.isArray(data) ? data : []);
    } catch {
      setCallHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSearch = async (e) => {
    e?.preventDefault();
    if (!query.trim() || query.trim().length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const data = await api.searchUsers(query.trim());
      setResults(Array.isArray(data) ? data : []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (query.trim().length >= 2) {
        handleSearch();
      } else {
        setResults([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDate = (date) => {
    const d = new Date(date);
    const now = new Date();
    const diffDays = Math.floor((now - d) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) {
      return 'Today ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffDays === 1) {
      return 'Yesterday ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getCallIcon = (callType, status) => {
    if (status === 'missed' || status === 'declined') {
      return <PhoneMissed size={16} className="text-red-400" />;
    }
    if (callType === 'voice') {
      return <Phone size={16} className="text-blue-400" />;
    }
    return <Video size={16} className="text-purple-400" />;
  };

  return (
    <div className="min-h-screen relative">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-8 animate-fade-in">
          <h2 className="text-3xl font-bold text-white mb-2 flex items-center gap-3">
            <SearchIcon className="text-purple-400" size={32} />
            Discover
          </h2>
          <p className="text-white/60">Find users by name or username</p>
        </div>

        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setActiveTab('search')}
            className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] ${
              activeTab === 'search'
                ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-glow-purple'
                : 'bg-white/10 text-white/60 hover:bg-white/20'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <Users size={20} />
              Search Users
            </div>
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`flex-1 py-3 px-4 rounded-xl font-medium transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] ${
              activeTab === 'history'
                ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-glow-purple'
                : 'bg-white/10 text-white/60 hover:bg-white/20'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <Clock size={20} />
              Call History
            </div>
          </button>
        </div>

        {activeTab === 'search' && (
          <>
            <form onSubmit={handleSearch} className="mb-6 animate-fade-in-up">
              <div className="relative">
                <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" size={20} />
                <input
                  type="text"
                  placeholder="Search by username or name..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="glass-input pl-12 w-full"
                />
              </div>
            </form>

            {loading && (
              <div className="glass-card p-8 flex items-center justify-center">
                <div className="w-8 h-8 border-3 border-purple-500 border-t-transparent rounded-full animate-spin" />
                <span className="ml-3 text-white/60">Searching...</span>
              </div>
            )}

            {!loading && results.length === 0 && query.length >= 2 && (
              <div className="glass-card p-12 text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500/30 to-fuchsia-500/30 flex items-center justify-center">
                  <User size={40} className="text-purple-400" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">No Users Found</h3>
                <p className="text-white/60">Try a different search term</p>
              </div>
            )}

            {!loading && results.length > 0 && (
              <div className="space-y-3">
                {results.map((u, idx) => (
                  <Link
                    key={u._id}
                    to={`/users/${u._id}`}
                    className="glass-card p-5 flex items-center gap-4 hover:bg-white/10 transition-all duration-300 group hover:scale-[1.02] animate-fade-in-up"
                    style={{ animationDelay: `${idx * 0.05}s` }}
                  >
                    <div className="relative">
                      <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex-shrink-0 flex items-center justify-center text-white font-bold text-lg group-hover:shadow-glow-purple transition-shadow overflow-hidden">
                        {u.avatar ? (
                          <img src={u.avatar} alt={u.name} className="w-full h-full object-cover" />
                        ) : (
                          u.name?.charAt(0)?.toUpperCase() || '?'
                        )}
                      </div>
                      <div className="absolute -bottom-1 -right-1">
                        <StatusBadge status={userStatuses[u._id] || u.status} />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-white group-hover:text-purple-300 transition-colors">
                        {u.name}
                      </p>
                      {u.username && (
                        <p className="text-sm text-white/50">@{u.username}</p>
                      )}
                    </div>
                    <div className="text-right">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                        (userStatuses[u._id] || u.status) === 'online' 
                          ? 'bg-green-500/20 text-green-400' 
                          : (userStatuses[u._id] || u.status) === 'busy'
                          ? 'bg-red-500/20 text-red-400'
                          : 'bg-gray-500/20 text-gray-400'
                      }`}>
                        {userStatuses[u._id] || u.status || 'offline'}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'history' && (
          <>
            {historyLoading ? (
              <div className="glass-card p-8 flex items-center justify-center">
                <div className="w-8 h-8 border-3 border-purple-500 border-t-transparent rounded-full animate-spin" />
                <span className="ml-3 text-white/60">Loading history...</span>
              </div>
            ) : callHistory.length === 0 ? (
              <div className="glass-card p-12 text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-purple-500/30 to-fuchsia-500/30 flex items-center justify-center">
                  <Clock size={40} className="text-purple-400" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">No Call History</h3>
                <p className="text-white/60">Your call history will appear here</p>
              </div>
            ) : (
              <div className="space-y-3">
                {callHistory.map((call, idx) => {
                  const other = call.participants?.find(
                    (p) => p._id?.toString() !== user?.id?.toString()
                  );
                  if (!other) return null;
                  const isOutgoing = call.caller?._id?.toString() === user?.id?.toString();
                  return (
                    <Link
                      key={call._id}
                      to={`/users/${other._id}`}
                      className="glass-card p-5 flex items-center gap-4 hover:bg-white/10 transition-all duration-300 group hover:scale-[1.02] animate-fade-in-up"
                      style={{ animationDelay: `${idx * 0.05}s` }}
                    >
                      <div className="relative">
                        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex-shrink-0 flex items-center justify-center text-white font-bold text-lg overflow-hidden">
                          {other.avatar ? (
                            <img src={other.avatar} alt={other.name} className="w-full h-full object-cover" />
                          ) : (
                            other.name?.charAt(0)?.toUpperCase() || '?'
                          )}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-white group-hover:text-purple-300 transition-colors">{other.name}</p>
                        <div className="flex items-center gap-2 text-sm text-white/50">
                          {getCallIcon(call.callType, call.status)}
                          <span>{isOutgoing ? 'Outgoing' : 'Incoming'}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`font-medium ${
                          call.status === 'completed' ? 'text-green-400' :
                          call.status === 'missed' ? 'text-red-400' :
                          call.status === 'declined' ? 'text-orange-400' :
                          'text-yellow-400'
                        }`}>
                          {call.status === 'completed' ? formatDuration(call.durationSeconds || 0) : call.status}
                        </p>
                        <p className="text-xs text-white/40">{formatDate(call.createdAt)}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
