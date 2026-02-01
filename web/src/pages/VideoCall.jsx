import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getSocket } from '../services/socket';
import {
  createPeerConnection,
  createOffer,
  createAnswer,
  setRemoteAnswer,
  addIceCandidate,
  flushPendingCandidates,
  closePeerConnection,
  getOptimalAudioConstraints,
  getOptimalVideoConstraints,
} from '../services/webrtc';
import { PhoneOff, Mic, MicOff, Video, VideoOff, Volume2, VolumeX, Clock, Phone, RefreshCw } from 'lucide-react';

export default function VideoCall() {
  const location = useLocation();
  const navigate = useNavigate();
  const { token } = useAuth();
  const { roomId, peer, callType = 'video' } = location.state || {};
  const [remoteStream, setRemoteStream] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [duration, setDuration] = useState(0);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(callType === 'video');
  const [remoteAudioEnabled, setRemoteAudioEnabled] = useState(true);
  const [connectionState, setConnectionState] = useState('new');
  const [isConnecting, setIsConnecting] = useState(true);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const startTimeRef = useRef(Date.now());
  const durationIntervalRef = useRef(null);
  const hasInitialized = useRef(false);
  const offerSent = useRef(false);

  const isVoiceOnly = callType === 'voice';

  const getMediaStream = useCallback(async () => {
    try {
      const constraints = {
        audio: getOptimalAudioConstraints(),
        video: isVoiceOnly ? false : getOptimalVideoConstraints(),
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      return stream;
    } catch (err) {
      console.error('Failed to get media stream:', err);
      const fallbackConstraints = {
        audio: true,
        video: isVoiceOnly ? false : true,
      };
      try {
        return await navigator.mediaDevices.getUserMedia(fallbackConstraints);
      } catch (fallbackErr) {
        console.error('Fallback also failed:', fallbackErr);
        throw fallbackErr;
      }
    }
  }, [isVoiceOnly]);

  useEffect(() => {
    if (!roomId || !peer || !token) {
      navigate('/', { replace: true });
      return;
    }

    if (hasInitialized.current) return;
    hasInitialized.current = true;

    const socket = getSocket(token);
    if (!socket) {
      navigate('/', { replace: true });
      return;
    }

    let isMounted = true;
    let pc = null;

    const handleRemoteTrack = (stream) => {
      if (!isMounted) return;
      console.log('Received remote stream');
      setRemoteStream(stream);
      setIsConnecting(false);
      if (isVoiceOnly && remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = stream;
        remoteAudioRef.current.play().catch(console.warn);
      } else if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = stream;
        remoteVideoRef.current.play().catch(console.warn);
      }
    };

    const handleIceCandidate = (candidate) => {
      socket.emit('webrtc-ice', { roomId, candidate });
    };

    const handleConnectionStateChange = (state) => {
      if (!isMounted) return;
      setConnectionState(state);
      if (state === 'connected') {
        setIsConnecting(false);
      } else if (state === 'failed' || state === 'disconnected') {
        console.log('Connection state:', state);
      }
    };

    pc = createPeerConnection(handleRemoteTrack, handleIceCandidate, handleConnectionStateChange);
    pcRef.current = pc;

    const initCall = async () => {
      try {
        const stream = await getMediaStream();
        if (!isMounted) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        
        localStreamRef.current = stream;
        setLocalStream(stream);
        
        if (localVideoRef.current && !isVoiceOnly) {
          localVideoRef.current.srcObject = stream;
          localVideoRef.current.muted = true;
        }
        
        stream.getTracks().forEach((track) => {
          pc.addTrack(track, stream);
        });
        
        if (!offerSent.current) {
          offerSent.current = true;
          const offer = await createOffer(pc);
          socket.emit('webrtc-offer', { roomId, offer });
        }
      } catch (e) {
        console.error('Init call error:', e);
        alert('Unable to access camera/microphone. Please check permissions and try again.');
      }
    };

    const handleOffer = async ({ offer }) => {
      try {
        if (!localStreamRef.current) {
          const stream = await getMediaStream();
          if (!isMounted) {
            stream.getTracks().forEach(t => t.stop());
            return;
          }
          localStreamRef.current = stream;
          setLocalStream(stream);
          
          if (localVideoRef.current && !isVoiceOnly) {
            localVideoRef.current.srcObject = stream;
            localVideoRef.current.muted = true;
          }
          
          stream.getTracks().forEach((track) => {
            pc.addTrack(track, stream);
          });
        }
        
        const answer = await createAnswer(pc, offer);
        await flushPendingCandidates(pc, roomId);
        socket.emit('webrtc-answer', { roomId, answer });
      } catch (err) {
        console.error('Handle offer error:', err);
      }
    };

    const handleAnswer = async ({ answer }) => {
      try {
        await setRemoteAnswer(pc, answer);
        await flushPendingCandidates(pc, roomId);
      } catch (err) {
        console.error('Handle answer error:', err);
      }
    };

    const handleIce = async ({ candidate }) => {
      await addIceCandidate(pc, candidate, roomId);
    };

    const handlePeerLeft = () => {
      hangUp();
    };

    socket.on('webrtc-offer', handleOffer);
    socket.on('webrtc-answer', handleAnswer);
    socket.on('webrtc-ice', handleIce);
    socket.on('peer-left', handlePeerLeft);

    initCall();
    
    startTimeRef.current = Date.now();
    durationIntervalRef.current = setInterval(() => {
      setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);

    return () => {
      isMounted = false;
      socket.off('webrtc-offer', handleOffer);
      socket.off('webrtc-answer', handleAnswer);
      socket.off('webrtc-ice', handleIce);
      socket.off('peer-left', handlePeerLeft);
      
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
      }
      
      closePeerConnection(pc);
      
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [roomId, peer, token, navigate, isVoiceOnly, getMediaStream]);

  const toggleAudio = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !audioEnabled;
      });
      setAudioEnabled(!audioEnabled);
    }
  }, [audioEnabled]);

  const toggleVideo = useCallback(() => {
    if (localStreamRef.current && !isVoiceOnly) {
      localStreamRef.current.getVideoTracks().forEach((track) => {
        track.enabled = !videoEnabled;
      });
      setVideoEnabled(!videoEnabled);
    }
  }, [videoEnabled, isVoiceOnly]);

  const toggleRemoteAudio = useCallback(() => {
    if (remoteAudioRef.current) {
      remoteAudioRef.current.muted = remoteAudioEnabled;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.muted = remoteAudioEnabled;
    }
    setRemoteAudioEnabled(!remoteAudioEnabled);
  }, [remoteAudioEnabled]);

  const hangUp = useCallback(() => {
    const socket = getSocket(token);
    const seconds = Math.floor((Date.now() - startTimeRef.current) / 1000);
    if (socket && roomId) {
      socket.emit('call-ended', { roomId, durationSeconds: seconds });
    }
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
    }
    closePeerConnection(pcRef.current);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    navigate('/', { replace: true });
  }, [token, roomId, navigate]);

  const formatTime = (s) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

  if (isVoiceOnly) {
    return (
      <div className="fixed inset-0 mesh-bg flex flex-col items-center justify-center z-50">
        <div className="orb w-96 h-96 bg-purple-600 -top-48 -left-48" />
        <div className="orb w-80 h-80 bg-fuchsia-600 -bottom-40 -right-40" />
        
        <div className="glass-card p-12 text-center animate-scale-in">
          <div className="w-32 h-32 mx-auto mb-6 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shadow-glow-purple animate-pulse-slow">
            {peer?.avatar ? (
              <img src={peer.avatar} alt={peer.name} className="w-full h-full rounded-full object-cover" />
            ) : (
              <span className="text-5xl font-bold text-white">{peer?.name?.charAt(0)?.toUpperCase() || '?'}</span>
            )}
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">{peer?.name || 'Peer'}</h2>
          
          {isConnecting ? (
            <div className="flex items-center justify-center gap-2 text-yellow-400 mb-8">
              <RefreshCw size={20} className="animate-spin" />
              <span>Connecting...</span>
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2 text-white/60 mb-8">
              <Phone size={20} className="text-green-400" />
              <Clock size={16} />
              <span className="font-mono text-lg">{formatTime(duration)}</span>
            </div>
          )}

          <div className="flex items-center justify-center gap-4">
            <button
              onClick={toggleAudio}
              className={`p-4 rounded-2xl transition-all duration-300 hover:scale-110 active:scale-95 ${
                audioEnabled
                  ? 'bg-white/10 border border-white/20 text-white hover:bg-white/20'
                  : 'bg-red-500/30 border border-red-500/50 text-red-300'
              }`}
            >
              {audioEnabled ? <Mic size={28} /> : <MicOff size={28} />}
            </button>

            <button
              onClick={toggleRemoteAudio}
              className={`p-4 rounded-2xl transition-all duration-300 hover:scale-110 active:scale-95 ${
                remoteAudioEnabled
                  ? 'bg-white/10 border border-white/20 text-white hover:bg-white/20'
                  : 'bg-red-500/30 border border-red-500/50 text-red-300'
              }`}
            >
              {remoteAudioEnabled ? <Volume2 size={28} /> : <VolumeX size={28} />}
            </button>

            <button
              onClick={hangUp}
              className="p-5 rounded-2xl bg-gradient-to-r from-red-500 to-rose-500 text-white shadow-lg shadow-red-500/40 hover:scale-110 active:scale-95 transition-all duration-300"
            >
              <PhoneOff size={28} />
            </button>
          </div>
        </div>

        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 mesh-bg flex flex-col z-50">
      <div className="orb w-96 h-96 bg-purple-600 -top-48 -left-48" />
      <div className="orb w-80 h-80 bg-fuchsia-600 -bottom-40 -right-40" />
      
      <div className="flex-1 relative min-h-0 overflow-hidden group p-4">
        <div className="absolute inset-4 rounded-3xl overflow-hidden border border-white/10 shadow-2xl animate-fade-in bg-black/50">
          {isConnecting && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/70 z-10">
              <div className="text-center">
                <RefreshCw size={48} className="text-purple-400 animate-spin mx-auto mb-4" />
                <p className="text-white/80 text-lg">Connecting...</p>
              </div>
            </div>
          )}
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
        </div>

        <div className="absolute top-8 left-8 z-10 animate-slide-in-left">
          <div className="glass-card px-5 py-3 flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-white font-bold text-lg overflow-hidden">
              {peer?.avatar ? (
                <img src={peer.avatar} alt={peer.name} className="w-full h-full object-cover" />
              ) : (
                peer?.name?.charAt(0)?.toUpperCase() || '?'
              )}
            </div>
            <div>
              <p className="font-semibold text-white">{peer?.name || 'Peer'}</p>
              <div className="flex items-center gap-2 text-white/70">
                {connectionState === 'connected' ? (
                  <span className="w-2 h-2 bg-green-500 rounded-full" />
                ) : (
                  <span className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
                )}
                <Clock size={14} />
                <span className="font-mono">{formatTime(duration)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="absolute top-8 right-8 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={toggleRemoteAudio}
            className={`p-3 rounded-xl backdrop-blur-xl border transition-all duration-300 hover:scale-110 ${
              remoteAudioEnabled
                ? 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                : 'bg-red-500/30 border-red-500/50 text-red-300'
            }`}
            title={remoteAudioEnabled ? 'Mute peer' : 'Unmute peer'}
          >
            {remoteAudioEnabled ? <Volume2 size={24} /> : <VolumeX size={24} />}
          </button>
        </div>

        <div className="absolute bottom-8 right-8 z-20 w-44 h-32 rounded-2xl overflow-hidden border-2 border-white/20 shadow-2xl bg-black/50 backdrop-blur-sm animate-slide-in-right">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
          {!videoEnabled && (
            <div className="absolute inset-0 bg-black/80 flex items-center justify-center">
              <VideoOff size={32} className="text-white/50" />
            </div>
          )}
        </div>
      </div>

      <div className="relative py-6">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-xl border-t border-white/10" />
        <div className="relative flex items-center justify-center gap-4">
          <button
            onClick={toggleAudio}
            className={`p-4 rounded-2xl transition-all duration-300 hover:scale-110 active:scale-95 ${
              audioEnabled
                ? 'bg-white/10 border border-white/20 text-white hover:bg-white/20'
                : 'bg-red-500/30 border border-red-500/50 text-red-300'
            }`}
            title={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
          >
            {audioEnabled ? <Mic size={28} /> : <MicOff size={28} />}
          </button>

          <button
            onClick={toggleVideo}
            className={`p-4 rounded-2xl transition-all duration-300 hover:scale-110 active:scale-95 ${
              videoEnabled
                ? 'bg-white/10 border border-white/20 text-white hover:bg-white/20'
                : 'bg-red-500/30 border border-red-500/50 text-red-300'
            }`}
            title={videoEnabled ? 'Turn off camera' : 'Turn on camera'}
          >
            {videoEnabled ? <Video size={28} /> : <VideoOff size={28} />}
          </button>

          <button
            onClick={hangUp}
            className="p-5 rounded-2xl bg-gradient-to-r from-red-500 to-rose-500 text-white shadow-lg shadow-red-500/40 hover:scale-110 active:scale-95 transition-all duration-300 ml-4"
            title="End call"
          >
            <PhoneOff size={28} />
          </button>
        </div>
      </div>
    </div>
  );
}
