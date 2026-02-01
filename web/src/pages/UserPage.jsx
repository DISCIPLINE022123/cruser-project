import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { getSocket, callUser } from '../services/socket';
import { User as UserIcon, MessageSquare, UserPlus, UserMinus, Users, Phone, Video, X, ChevronLeft } from 'lucide-react';

function StatusBadge({ status }) {
  const colors = { online: 'bg-green-500', offline: 'bg-gray-500', busy: 'bg-red-500' };
  const labels = { online: 'Online', offline: 'Offline', busy: 'Busy' };
  return (
    <div className="flex items-center gap-2">
      <span className={`w-3 h-3 rounded-full ${colors[status] || colors.offline} animate-pulse`} />
      <span className="text-sm text-white/70">{labels[status] || 'Offline'}</span>
    </div>
  );
}

function FollowModal({ isOpen, onClose, title, users }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm modal-overlay" onClick={onClose}>
      <div className="glass-card w-full max-w-md max-h-[70vh] overflow-hidden modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">{title}</h3>
          <button onClick={onClose} className="text-white/60 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>
        <div className="p-4 overflow-y-auto max-h-96">
          {users.length === 0 ? (
            <p className="text-white/60 text-center py-8">No users</p>
          ) : (
            <div className="space-y-3">
              {users.map((u, idx) => (
                <Link
                  key={u._id}
                  to={`/users/${u._id}`}
                  onClick={onClose}
                  className="flex items-center gap-3 p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-all hover:scale-[1.02] animate-fade-in-up"
                  style={{ animationDelay: `${idx * 0.05}s` }}
                >
                  <div className="relative">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white font-bold overflow-hidden">
                      {u.avatar ? (
                        <img src={u.avatar} alt={u.name} className="w-full h-full object-cover" />
                      ) : (
                        u.name?.charAt(0)?.toUpperCase() || '?'
                      )}
                    </div>
                    {u.status && (
                      <span className={`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-gray-900 ${
                        u.status === 'online' ? 'bg-green-500' : u.status === 'busy' ? 'bg-red-500' : 'bg-gray-500'
                      }`} />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-white truncate">{u.name}</p>
                    {u.username && <p className="text-sm text-white/50">@{u.username}</p>}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function UserPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: currentUser, token, refreshUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isMutualFollow, setIsMutualFollow] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [showFollowers, setShowFollowers] = useState(false);
  const [showFollowing, setShowFollowing] = useState(false);
  const [liveStatus, setLiveStatus] = useState('offline');

  useEffect(() => {
    const socket = getSocket(token);
    if (!socket) return;
    const handleStatus = ({ userId, status }) => {
      if (userId === id) setLiveStatus(status);
    };
    socket.on('user-status-changed', handleStatus);
    return () => socket.off('user-status-changed', handleStatus);
  }, [token, id]);

  const fetchUserProfile = async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const data = await api.getUser(id);
      setProfile(data);
      setIsFollowing(data.isFollowing);
      setLiveStatus(data.status || 'offline');
      try {
        const conv = await api.getConversationWith(id);
        setIsMutualFollow(!!conv);
      } catch {
        setIsMutualFollow(false);
      }
    } catch (err) {
      setError(err.message || 'Failed to fetch user profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUserProfile();
  }, [id, currentUser?.id]);

  const handleFollow = async () => {
    if (!profile || actionLoading) return;
    setActionLoading(true);
    setError('');
    try {
      if (isFollowing) {
        await api.unfollow(id);
      } else {
        await api.follow(id);
      }
      await refreshUser();
      await fetchUserProfile();
    } catch (err) {
      setError(err.message || 'Failed to update follow status.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleChat = async () => {
    if (!profile) return;
    navigate(`/chats/${profile._id || profile.id}`, { state: { otherName: profile.name, otherUserId: profile._id || profile.id } });
  };

  const handleCall = (callType) => {
    if (!profile || !isMutualFollow) return;
    callUser(profile._id || profile.id, callType);
  };

  if (loading) {
    return (
      <div className="min-h-screen relative flex items-center justify-center">
        <div className="glass-card p-8 flex items-center gap-3">
          <div className="w-8 h-8 border-3 border-purple-500 border-t-transparent rounded-full animate-spin" />
          <span className="text-white/60">Loading profile...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen relative flex items-center justify-center">
        <div className="glass-card p-8 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-red-500/30 flex items-center justify-center">
            <UserIcon size={32} className="text-red-400" />
          </div>
          <p className="text-red-400">{error}</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen relative flex items-center justify-center">
        <div className="glass-card p-8 text-center">
          <p className="text-white/60">User not found.</p>
        </div>
      </div>
    );
  }

  const isSelf = currentUser?.id === id;

  return (
    <div className="min-h-screen relative">
      <div className="max-w-2xl mx-auto px-4 py-8">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-purple-400 hover:text-purple-300 transition-all font-medium mb-4 hover:translate-x-[-4px]"
        >
          <ChevronLeft size={20} />
          Back
        </button>

        <div className="glass-card p-8 text-center">
          <div className="absolute inset-0 bg-gradient-to-br from-purple-500/20 via-transparent to-fuchsia-500/20 rounded-2xl pointer-events-none" />
          
          <div className="relative">
            <div className="w-28 h-28 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 mx-auto mb-4 flex items-center justify-center shadow-glow-purple overflow-hidden animate-scale-in">
              {profile.avatar ? (
                <img src={profile.avatar} alt={profile.name} className="w-full h-full object-cover" />
              ) : (
                <UserIcon size={56} className="text-white" />
              )}
            </div>
            
            <h2 className="text-3xl font-bold text-white mb-1 animate-fade-in">{profile.name}</h2>
            {profile.username && (
              <p className="text-white/50 mb-2 animate-fade-in stagger-1">@{profile.username}</p>
            )}
            
            <div className="flex justify-center mb-6 animate-fade-in stagger-2">
              <StatusBadge status={liveStatus} />
            </div>

            <div className="flex justify-center gap-8 mb-8">
              <button
                onClick={() => setShowFollowers(true)}
                className="text-center hover:bg-white/5 px-4 py-2 rounded-xl transition-all hover:scale-105"
              >
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Users size={18} className="text-purple-400" />
                  <p className="text-2xl font-bold text-white">{profile.followerCount}</p>
                </div>
                <p className="text-sm text-white/50">Followers</p>
              </button>
              <div className="w-px bg-white/10" />
              <button
                onClick={() => setShowFollowing(true)}
                className="text-center hover:bg-white/5 px-4 py-2 rounded-xl transition-all hover:scale-105"
              >
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Users size={18} className="text-fuchsia-400" />
                  <p className="text-2xl font-bold text-white">{profile.followingCount}</p>
                </div>
                <p className="text-sm text-white/50">Following</p>
              </button>
            </div>

            {!isSelf && (
              <div className="flex flex-col sm:flex-row justify-center gap-3 animate-fade-in-up">
                <button
                  onClick={handleFollow}
                  disabled={actionLoading}
                  className={`flex items-center justify-center gap-2 px-8 py-3 rounded-xl font-semibold transition-all duration-300 hover:scale-105 active:scale-95 ${
                    isFollowing
                      ? 'bg-red-500/20 border border-red-500/30 text-red-300 hover:bg-red-500/30'
                      : 'glass-button-primary'
                  }`}
                >
                  {actionLoading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : isFollowing ? (
                    <UserMinus size={20} />
                  ) : (
                    <UserPlus size={20} />
                  )}
                  {actionLoading ? 'Loading...' : isFollowing ? 'Unfollow' : 'Follow'}
                </button>

                <button
                  onClick={handleChat}
                  disabled={!isMutualFollow || actionLoading}
                  className={`flex items-center justify-center gap-2 px-8 py-3 rounded-xl font-semibold transition-all duration-300 ${
                    isMutualFollow
                      ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-lg hover:scale-105 active:scale-95'
                      : 'bg-white/10 text-white/40 cursor-not-allowed border border-white/10'
                  }`}
                  title={!isMutualFollow ? 'Mutual follow required to chat' : 'Start chat'}
                >
                  <MessageSquare size={20} />
                  Chat
                </button>

                {isMutualFollow && (
                  <>
                    <button
                      onClick={() => handleCall('voice')}
                      className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold bg-blue-500/20 border border-blue-500/30 text-blue-300 hover:bg-blue-500/30 transition-all hover:scale-105 active:scale-95"
                      title="Voice call"
                    >
                      <Phone size={20} />
                    </button>
                    <button
                      onClick={() => handleCall('video')}
                      className="flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold bg-purple-500/20 border border-purple-500/30 text-purple-300 hover:bg-purple-500/30 transition-all hover:scale-105 active:scale-95"
                      title="Video call"
                    >
                      <Video size={20} />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <FollowModal
        isOpen={showFollowers}
        onClose={() => setShowFollowers(false)}
        title="Followers"
        users={profile.followers || []}
      />
      <FollowModal
        isOpen={showFollowing}
        onClose={() => setShowFollowing(false)}
        title="Following"
        users={profile.following || []}
      />
    </div>
  );
}
