import React, { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getSocket, acceptCall, declineCall } from '../services/socket';
import { api } from '../services/api';
import { Home, MessageCircle, LogOut, Sparkles, Search, Phone, X, Camera, User, Users, Clock } from 'lucide-react';

function IncomingCallModal({ caller, callType, roomId, onAccept, onDecline }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm modal-overlay">
      <div className="glass-card p-8 text-center max-w-sm animate-bounce-in">
        <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center overflow-hidden animate-pulse-slow">
          {caller.avatar ? (
            <img src={caller.avatar} alt={caller.name} className="w-full h-full object-cover" />
          ) : (
            <span className="text-4xl font-bold text-white">{caller.name?.charAt(0)?.toUpperCase()}</span>
          )}
        </div>
        <h3 className="text-2xl font-bold text-white mb-2">{caller.name}</h3>
        <p className="text-white/60 mb-6">Incoming {callType} call...</p>
        <div className="flex justify-center gap-4">
          <button
            onClick={onDecline}
            className="p-4 rounded-full bg-red-500 text-white hover:bg-red-600 transition-all hover:scale-110 active:scale-95"
          >
            <X size={28} />
          </button>
          <button
            onClick={onAccept}
            className="p-4 rounded-full bg-green-500 text-white hover:bg-green-600 transition-all hover:scale-110 active:scale-95"
          >
            <Phone size={28} />
          </button>
        </div>
      </div>
    </div>
  );
}

function FollowListModal({ isOpen, onClose, title, users, onUserClick }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/60 backdrop-blur-sm modal-overlay" onClick={onClose}>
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
                  onClick={() => { onClose(); onUserClick?.(); }}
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

function ProfileDropdown({ user, onClose, onAvatarChange, onSignOut }) {
  const fileInputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [showFollowers, setShowFollowers] = useState(false);
  const [showFollowing, setShowFollowing] = useState(false);
  const [followersList, setFollowersList] = useState([]);
  const [followingList, setFollowingList] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('Image must be less than 2MB');
      return;
    }
    setUploading(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        await onAvatarChange(reader.result);
      } catch (err) {
        alert(err.message || 'Failed to update avatar');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const loadFollowers = async () => {
    setLoadingList(true);
    try {
      const data = await api.getMe();
      setFollowersList(data.followers || []);
    } catch (e) {
      setFollowersList([]);
    }
    setLoadingList(false);
    setShowFollowers(true);
  };

  const loadFollowing = async () => {
    setLoadingList(true);
    try {
      const data = await api.getMe();
      setFollowingList(data.following || []);
    } catch (e) {
      setFollowingList([]);
    }
    setLoadingList(false);
    setShowFollowing(true);
  };

  return (
    <>
      <div className="fixed inset-0 z-[90] modal-overlay" onClick={onClose}>
        <div
          className="absolute right-4 top-20 w-80 glass-card p-6 border border-white/20 modal-content"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="text-center mb-6">
            <div className="relative inline-block mb-4">
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 p-1 shadow-glow-purple">
                <div className="w-full h-full rounded-full bg-gray-900 flex items-center justify-center overflow-hidden">
                  {user?.avatar ? (
                    <img src={user.avatar} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <User size={36} className="text-white/60" />
                  )}
                </div>
              </div>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-gradient-to-r from-violet-600 to-purple-600 flex items-center justify-center text-white shadow-lg hover:scale-110 transition-transform border-2 border-gray-900"
              >
                {uploading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Camera size={14} />
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
            </div>
            <h3 className="text-xl font-bold text-white">{user?.name}</h3>
            <p className="text-white/50 text-sm">@{user?.username}</p>
            <p className="text-white/40 text-xs mt-1">{user?.email}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <button
              onClick={loadFollowers}
              disabled={loadingList}
              className="text-center p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-all hover:scale-105 cursor-pointer"
            >
              <div className="flex items-center justify-center gap-1 mb-1">
                <Users size={14} className="text-purple-400" />
                <span className="font-bold text-white">{user?.followers?.length || 0}</span>
              </div>
              <p className="text-xs text-white/50">Followers</p>
            </button>
            <button
              onClick={loadFollowing}
              disabled={loadingList}
              className="text-center p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-all hover:scale-105 cursor-pointer"
            >
              <div className="flex items-center justify-center gap-1 mb-1">
                <Users size={14} className="text-fuchsia-400" />
                <span className="font-bold text-white">{user?.following?.length || 0}</span>
              </div>
              <p className="text-xs text-white/50">Following</p>
            </button>
          </div>

          <div className="space-y-2">
            <Link
              to="/search"
              onClick={onClose}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 transition-all hover:scale-[1.02] text-white"
            >
              <Clock size={18} className="text-purple-400" />
              Call History
            </Link>
            <button
              onClick={onSignOut}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-red-500/20 hover:bg-red-500/30 transition-all hover:scale-[1.02] text-red-300"
            >
              <LogOut size={18} />
              Sign Out
            </button>
          </div>
        </div>
      </div>

      <FollowListModal
        isOpen={showFollowers}
        onClose={() => setShowFollowers(false)}
        title="Followers"
        users={followersList}
        onUserClick={onClose}
      />
      <FollowListModal
        isOpen={showFollowing}
        onClose={() => setShowFollowing(false)}
        title="Following"
        users={followingList}
        onUserClick={onClose}
      />
    </>
  );
}

export default function Layout() {
  const { user, token, signOut, updateAvatar, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [incomingCall, setIncomingCall] = useState(null);
  const [showProfile, setShowProfile] = useState(false);

  useEffect(() => {
    refreshUser();
  }, []);

  useEffect(() => {
    const socket = getSocket(token);
    if (!socket) return;

    const onIncoming = ({ roomId, callType, caller }) => {
      setIncomingCall({ roomId, callType, caller });
    };
    const onCancelled = () => setIncomingCall(null);
    const onAccepted = ({ roomId, callType, peer }) => {
      setIncomingCall(null);
      navigate('/call', { state: { roomId, peer, callType }, replace: true });
    };

    socket.on('incoming-call', onIncoming);
    socket.on('call-cancelled', onCancelled);
    socket.on('call-accepted', onAccepted);

    return () => {
      socket.off('incoming-call', onIncoming);
      socket.off('call-cancelled', onCancelled);
      socket.off('call-accepted', onAccepted);
    };
  }, [token, navigate]);

  const handleAccept = () => {
    if (incomingCall) {
      acceptCall(incomingCall.roomId);
    }
  };

  const handleDecline = () => {
    if (incomingCall) {
      declineCall(incomingCall.roomId);
      setIncomingCall(null);
    }
  };

  const handleSignOut = () => {
    setShowProfile(false);
    signOut();
    navigate('/login');
  };

  const handleAvatarChange = async (avatar) => {
    await updateAvatar(avatar);
    await refreshUser();
  };

  const navItems = [
    { to: '/', icon: Home, label: 'Home' },
    { to: '/search', icon: Search, label: 'Search' },
    { to: '/chats', icon: MessageCircle, label: 'Chats' },
  ];

  return (
    <div className="min-h-screen flex flex-col mesh-bg">
      <div className="orb w-96 h-96 bg-purple-600 top-0 -left-48" />
      <div className="orb w-80 h-80 bg-fuchsia-600 top-1/4 -right-40 animate-float-delayed" />
      <div className="orb w-64 h-64 bg-blue-600 bottom-0 left-1/3" />
      
      <header className="sticky top-0 z-50 border-b border-white/10">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-xl" />
        <div className="relative container mx-auto px-4 flex items-center justify-between h-16">
          <NavLink to="/" className="flex items-center gap-2 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 flex items-center justify-center shadow-glow-purple transition-all duration-300 group-hover:scale-110 group-hover:rotate-3">
              <Sparkles size={20} className="text-white" />
            </div>
            <span className="text-xl font-bold gradient-text hidden sm:block">TalkMate</span>
          </NavLink>
          
          <nav className="flex items-center gap-1">
            {navItems.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  isActive ? 'glass-nav-link-active' : 'glass-nav-link'
                }
              >
                <span className="flex items-center gap-2">
                  <Icon size={18} />
                  <span className="hidden md:inline">{label}</span>
                </span>
              </NavLink>
            ))}
          </nav>
          
          <button
            onClick={() => setShowProfile(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 hover:bg-white/20 transition-all hover:scale-105"
          >
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white text-xs font-bold overflow-hidden">
              {user?.avatar ? (
                <img src={user.avatar} alt="" className="w-full h-full object-cover" />
              ) : (
                user?.name?.charAt(0)?.toUpperCase() || 'U'
              )}
            </div>
            <span className="text-white/80 text-sm font-medium hidden sm:block">{user?.name || 'User'}</span>
          </button>
        </div>
      </header>
      
      <main className="flex-1 relative py-8">
        <Outlet />
      </main>

      {incomingCall && (
        <IncomingCallModal
          caller={incomingCall.caller}
          callType={incomingCall.callType}
          roomId={incomingCall.roomId}
          onAccept={handleAccept}
          onDecline={handleDecline}
        />
      )}

      {showProfile && (
        <ProfileDropdown
          user={user}
          onClose={() => setShowProfile(false)}
          onAvatarChange={handleAvatarChange}
          onSignOut={handleSignOut}
        />
      )}
    </div>
  );
}
