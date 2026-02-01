import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Home from './pages/Home';
import VideoCall from './pages/VideoCall';
import ChatList from './pages/ChatList';
import Chat from './pages/Chat';
import UserPage from './pages/UserPage';
import Search from './pages/Search';

function ProtectedRoute({ children }) {
  const { signedIn, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center mesh-bg relative overflow-hidden">
        <div className="orb w-96 h-96 bg-purple-600 -top-48 -left-48" />
        <div className="orb w-80 h-80 bg-fuchsia-600 bottom-0 -right-40" />
        <div className="glass-card p-8 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 flex items-center justify-center shadow-glow-purple animate-pulse-slow">
            <div className="w-8 h-8 border-3 border-white border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-white/60 text-lg">Loading...</p>
        </div>
      </div>
    );
  }
  
  if (!signedIn) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      
      <Route
        path="/call"
        element={
          <ProtectedRoute>
            <VideoCall />
          </ProtectedRoute>
        }
      />
      
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Home />} />
        <Route path="chats" element={<ChatList />} />
        <Route path="chats/:conversationId" element={<Chat />} />
        <Route path="users/:id" element={<UserPage />} />
        <Route path="search" element={<Search />} />
      </Route>
      
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
