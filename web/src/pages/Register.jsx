import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { User, Mail, Lock, UserPlus, Sparkles, AtSign } from 'lucide-react';

export default function Register() {
  const { signedIn, loading, registerAccount } = useAuth();
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (username.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setSubmitting(true);
    try {
      await registerAccount(name.trim(), email.trim(), password, username.trim());
    } catch (err) {
      setError(err.message || 'Registration failed.');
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
      <div className="orb w-[500px] h-[500px] bg-violet-600 -top-20 -right-20" />
      <div className="orb w-[400px] h-[400px] bg-fuchsia-600 bottom-1/4 -left-20 animate-float-delayed" />
      <div className="orb w-[300px] h-[300px] bg-blue-600 -bottom-20 right-1/3" />
      
      <div className="w-full max-w-md relative z-10">
        <div className="glass-card p-8 border border-white/20">
          <div className="absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-fuchsia-500/10 rounded-2xl pointer-events-none" />
          
          <div className="relative text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-fuchsia-500 via-purple-500 to-violet-500 rounded-2xl mb-4 shadow-glow-purple animate-pulse-slow">
              <UserPlus size={32} className="text-white" />
            </div>
            <h1 className="text-3xl font-bold gradient-text mb-2">
              Join TalkMate
            </h1>
            <p className="text-white/60">
              Create your account and start connecting
            </p>
          </div>

          <form onSubmit={handleSubmit} className="relative space-y-4 mb-6">
            <div>
              <label className="block text-sm font-medium text-white/80 mb-2">
                Display Name
              </label>
              <div className="relative">
                <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoComplete="name"
                  className="glass-input pl-11"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-white/80 mb-2">
                Username <span className="text-white/40">(cannot be changed later)</span>
              </label>
              <div className="relative">
                <AtSign size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  placeholder="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  required
                  minLength={3}
                  autoComplete="username"
                  className="glass-input pl-11"
                />
              </div>
              <p className="text-xs text-white/40 mt-1">Letters, numbers, underscores only. Min 3 characters.</p>
            </div>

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
                  placeholder="Min 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="glass-input pl-11"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-white/80 mb-2">
                Confirm Password
              </label>
              <div className="relative">
                <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  type="password"
                  placeholder="Confirm your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  autoComplete="new-password"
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
              className="glass-button-primary w-full flex items-center justify-center gap-2 mt-6"
            >
              {submitting ? (
                <>
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  <Sparkles size={20} />
                  Create Account
                </>
              )}
            </button>
          </form>

          <p className="relative text-center text-sm text-white/50">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-purple-400 hover:text-purple-300 transition-colors">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
