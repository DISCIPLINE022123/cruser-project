import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getSocket } from '../services/socket';
import { Video, Zap, Users, MessageCircle, Shield } from 'lucide-react';

export default function Home() {
  const { user, token, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [matching, setMatching] = useState(false);
  const [status, setStatus] = useState('');

  useEffect(() => {
    refreshUser();
  }, []);

  useEffect(() => {
    if (!token) return;
    const socket = getSocket(token);
    if (!socket) return;

    const onMatched = (data) => {
      setMatching(false);
      setStatus('');
      navigate('/call', { state: { roomId: data.roomId, peer: data.peer }, replace: true });
    };
    const onQueueJoined = () => setStatus('Waiting for a match...');
    const onError = (err) => {
      setMatching(false);
      setStatus('');
      alert(err?.message || 'Something went wrong');
    };

    socket.on('matched', onMatched);
    socket.on('queue-joined', onQueueJoined);
    socket.on('error', onError);
    return () => {
      socket.off('matched', onMatched);
      socket.off('queue-joined', onQueueJoined);
      socket.off('error', onError);
    };
  }, [token, navigate]);

  const startMatching = () => {
    const socket = getSocket(token);
    if (!socket) return;
    setMatching(true);
    setStatus('Finding match...');
    socket.emit('join-queue');
  };

  const leaveQueue = () => {
    const socket = getSocket(token);
    if (socket) socket.emit('leave-queue');
    setMatching(false);
    setStatus('');
  };

  const features = [
    { icon: Zap, title: 'Instant Matching', desc: 'Get connected in seconds' },
    { icon: Users, title: 'Meet New People', desc: 'Expand your network' },
    { icon: MessageCircle, title: 'Chat & Call', desc: 'Video and voice calls' },
    { icon: Shield, title: 'Safe & Secure', desc: 'Protected conversations' },
  ];

  return (
    <div className="min-h-screen relative">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="glass-card p-8 mb-8 overflow-visible">
          <div className="absolute inset-0 bg-gradient-to-br from-purple-500/20 via-transparent to-fuchsia-500/20 rounded-2xl pointer-events-none" />
          
          <div className="relative text-center">
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 animate-fade-in">
              Find Your Next <span className="gradient-text">Connection</span>
            </h1>
            <p className="text-lg text-white/60 mb-8 max-w-md mx-auto animate-fade-in stagger-1">
              Start a video call and connect with someone new. Make friends around the world.
            </p>

            <div className="flex flex-col items-center gap-4">
              <button
                type="button"
                onClick={startMatching}
                disabled={matching}
                className={`group relative px-10 py-5 rounded-2xl font-bold text-lg transition-all duration-500 ${
                  matching
                    ? 'bg-white/10 text-white/60 cursor-wait'
                    : 'bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 text-white shadow-glow-purple hover:shadow-xl hover:scale-105 active:scale-95'
                }`}
              >
                <span className="relative flex items-center gap-3">
                  {matching ? (
                    <>
                      <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
                      Finding match...
                    </>
                  ) : (
                    <>
                      <Video size={24} />
                      Start Video Call
                    </>
                  )}
                </span>
                {!matching && (
                  <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 blur-xl opacity-50 group-hover:opacity-75 transition-opacity -z-10" />
                )}
              </button>

              {matching && (
                <button
                  type="button"
                  onClick={leaveQueue}
                  className="glass-button animate-fade-in"
                >
                  Cancel
                </button>
              )}

              {status && (
                <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 animate-fade-in">
                  <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse" />
                  <p className="text-sm text-white/70">{status}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {features.map(({ icon: Icon, title, desc }, idx) => (
            <div 
              key={title} 
              className="glass-card p-5 text-center group hover:scale-105 hover-lift"
              style={{ animationDelay: `${idx * 0.1}s` }}
            >
              <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-purple-500/30 to-fuchsia-500/30 flex items-center justify-center group-hover:shadow-glow-purple transition-all duration-300">
                <Icon size={24} className="text-purple-400" />
              </div>
              <h3 className="font-semibold text-white text-sm mb-1">{title}</h3>
              <p className="text-xs text-white/50">{desc}</p>
            </div>
          ))}
        </div>

        <div className="glass-card p-8">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-transparent to-purple-500/10 rounded-2xl pointer-events-none" />
          
          <h3 className="relative text-xl font-bold text-white mb-6 flex items-center gap-2">
            <Zap className="text-purple-400" size={24} />
            How It Works
          </h3>
          <div className="relative grid gap-4">
            {[
              { num: '01', text: 'Tap Start Video Call to join the queue' },
              { num: '02', text: 'Get paired with another user instantly' },
              { num: '03', text: 'Follow each other to unlock chat & direct calls' },
              { num: '04', text: 'Build your network and make new friends' },
            ].map(({ num, text }, idx) => (
              <div 
                key={num} 
                className="flex items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all hover:scale-[1.02]"
                style={{ animationDelay: `${idx * 0.1}s` }}
              >
                <span className="flex-shrink-0 w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500 to-fuchsia-500 flex items-center justify-center font-bold text-white text-sm">
                  {num}
                </span>
                <span className="text-white/80">{text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
