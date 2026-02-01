const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:global.stun.twilio.com:3478' },
  { urls: 'stun:stun.stunprotocol.org:3478' },
];

export function createPeerConnection(onRemoteTrack, onIceCandidate, onConnectionStateChange) {
  const config = {
    iceServers: ICE_SERVERS,
    iceCandidatePoolSize: 10,
    bundlePolicy: 'max-bundle',
    rtcpMuxPolicy: 'require',
  };
  
  const pc = new RTCPeerConnection(config);
  
  pc.ontrack = (e) => {
    if (onRemoteTrack) {
      const stream = e.streams[0] || new MediaStream([e.track]);
      onRemoteTrack(stream);
    }
  };
  
  pc.onicecandidate = (e) => {
    if (e.candidate && onIceCandidate) {
      onIceCandidate(e.candidate);
    }
  };
  
  pc.oniceconnectionstatechange = () => {
    console.log('ICE connection state:', pc.iceConnectionState);
    if (onConnectionStateChange) {
      onConnectionStateChange(pc.iceConnectionState);
    }
  };
  
  pc.onconnectionstatechange = () => {
    console.log('Connection state:', pc.connectionState);
  };
  
  pc.onicegatheringstatechange = () => {
    console.log('ICE gathering state:', pc.iceGatheringState);
  };

  return pc;
}

export async function createOffer(pc) {
  if (!pc || pc.signalingState === 'closed') {
    throw new Error('Peer connection is closed');
  }
  
  const offer = await pc.createOffer({
    offerToReceiveAudio: true,
    offerToReceiveVideo: true,
    iceRestart: false,
  });
  
  await pc.setLocalDescription(offer);
  return offer;
}

export async function createAnswer(pc, offer) {
  if (!pc || pc.signalingState === 'closed') {
    throw new Error('Peer connection is closed');
  }
  
  await pc.setRemoteDescription(new RTCSessionDescription(offer));
  
  const answer = await pc.createAnswer({
    offerToReceiveAudio: true,
    offerToReceiveVideo: true,
  });
  
  await pc.setLocalDescription(answer);
  return answer;
}

export async function setRemoteAnswer(pc, answer) {
  if (!pc || pc.signalingState === 'closed') {
    throw new Error('Peer connection is closed');
  }
  
  if (pc.signalingState === 'stable') {
    console.warn('Already in stable state, skipping setRemoteDescription');
    return;
  }
  
  await pc.setRemoteDescription(new RTCSessionDescription(answer));
}

const pendingCandidates = new Map();

export async function addIceCandidate(pc, candidate, roomId) {
  if (!pc) return;
  
  if (pc.signalingState === 'closed') {
    console.warn('Cannot add ICE candidate: connection closed');
    return;
  }
  
  if (!pc.remoteDescription || !pc.remoteDescription.type) {
    if (!pendingCandidates.has(roomId)) {
      pendingCandidates.set(roomId, []);
    }
    pendingCandidates.get(roomId).push(candidate);
    return;
  }
  
  try {
    await pc.addIceCandidate(new RTCIceCandidate(candidate));
  } catch (e) {
    if (!e.message.includes('location')) {
      console.warn('addIceCandidate error:', e.message);
    }
  }
}

export async function flushPendingCandidates(pc, roomId) {
  const candidates = pendingCandidates.get(roomId);
  if (!candidates || !pc || pc.signalingState === 'closed') return;
  
  for (const candidate of candidates) {
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (e) {
      console.warn('Error adding pending candidate:', e.message);
    }
  }
  
  pendingCandidates.delete(roomId);
}

export function closePeerConnection(pc) {
  if (pc) {
    pc.ontrack = null;
    pc.onicecandidate = null;
    pc.oniceconnectionstatechange = null;
    pc.onconnectionstatechange = null;
    pc.onicegatheringstatechange = null;
    pc.close();
  }
}

export function getOptimalAudioConstraints() {
  return {
    echoCancellation: { ideal: true },
    noiseSuppression: { ideal: true },
    autoGainControl: { ideal: true },
    sampleRate: { ideal: 48000 },
    channelCount: { ideal: 1 },
    latency: { ideal: 0.01 },
    suppressLocalAudioPlayback: true,
  };
}

export function getOptimalVideoConstraints() {
  return {
    width: { ideal: 1280, max: 1920 },
    height: { ideal: 720, max: 1080 },
    frameRate: { ideal: 30, max: 60 },
    facingMode: 'user',
    aspectRatio: { ideal: 1.7777777778 },
  };
}
