import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { useAuth } from '../context/AuthContext';
import { Mail, Lock, LogIn, Sparkles } from 'lucide-react';

export default function Login() {
  const { signedIn, loading, signInWithIdToken, loginWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await loginWithEmail(email.trim(), password);
    } catch (err) {
      setError(err.message || 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center mesh-bg">
        <div className="orb w-96 h-96 bg-purple-600 top-1/4 -left-48" />
        <div className="orb w-80 h-80 bg-fuchsia-600 bottom-1/4 -right-40" />
        <div className="glass-card p-8">
          <div className="w-12 h-12 border-3 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-white/60 mt-4 text-center">Loading...</p>
        </div>
      </div>
    );
  }

  if (signedIn) return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 mesh-bg relative overflow-hidden">
      <div className="orb w-[500px] h-[500px] bg-purple-600 -top-20 -left-20" />
      <div className="orb w-[400px] h-[400px] bg-fuchsia-600 top-1/2 -right-20 animate-float-delayed" />
      <div className="orb w-[300px] h-[300px] bg-blue-600 -bottom-20 left-1/3" />
      
      <div className="w-full max-w-md relative z-10">
        <div className="glass-card p-8 border border-white/20">
          <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-purple-500/10 rounded-2xl pointer-events-none" />
          
          <div className="relative text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 rounded-2xl mb-4 shadow-glow-purple animate-pulse-slow">
              <Sparkles size={32} className="text-white" />
            </div>
            <h1 className="text-3xl font-bold gradient-text mb-2">
              Welcome Back
            </h1>
            <p className="text-white/60">
              Sign in to continue your journey
            </p>
          </div>

          <form onSubmit={handleSubmit} className="relative space-y-5 mb-6">
            <div>
              <label className="block text-sm font-medium text-white/80 mb-2">
                Email
              </label>
              <div className="relative">
                <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="glass-input pl-11"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-white/80 mb-2">
                Password
              </label>
              <div className="relative">
                <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="glass-input pl-11"
                />
              </div>
            </div>

            {error && (
              <div className="p-4 rounded-xl bg-red-500/20 border border-red-500/30 backdrop-blur-sm">
                <p className="text-sm text-red-300">{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="glass-button-primary w-full flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <LogIn size={20} />
                  Sign In
                </>
              )}
            </button>
          </form>

          <div className="relative flex items-center gap-4 mb-6">
            <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
            <span className="text-sm text-white/40 uppercase tracking-wider">or</span>
            <div className="flex-1 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
          </div>

          <div className="relative flex justify-center mb-6">
            <GoogleLogin
              onSuccess={(credentialResponse) => {
                const idToken = credentialResponse.credential;
                if (idToken) signInWithIdToken(idToken);
              }}
              onError={() => setError('Google sign-in failed')}
              useOneTap={false}
              theme="filled_black"
              size="large"
              text="continue_with"
              shape="pill"
              width="280"
            />
          </div>

          <p className="relative text-center text-sm text-white/50">
            Don't have an account?{' '}
            <Link to="/register" className="font-semibold text-purple-400 hover:text-purple-300 transition-colors">
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
