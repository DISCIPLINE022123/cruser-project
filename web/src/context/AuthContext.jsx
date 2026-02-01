import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../services/api';
import { disconnectSocket } from '../services/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  const signInWithIdToken = async (idToken) => {
    try {
      const data = await api.googleSignIn(idToken);
      setToken(data.token);
      setUser(data.user);
      api.setToken(data.token);
      api.storeToken(data.token, data.user);
    } catch (err) {
      console.error('Sign in error:', err);
      throw err;
    }
  };

  const loginWithEmail = async (email, password) => {
    const data = await api.login(email, password);
    setToken(data.token);
    setUser(data.user);
    api.setToken(data.token);
    api.storeToken(data.token, data.user);
  };

  const registerAccount = async (name, email, password, username) => {
    const data = await api.register(name, email, password, username);
    setToken(data.token);
    setUser(data.user);
    api.setToken(data.token);
    api.storeToken(data.token, data.user);
  };

  useEffect(() => {
    (async () => {
      const stored = await api.getStoredToken();
      if (stored?.token && stored?.user) {
        setToken(stored.token);
        setUser(stored.user);
        api.setToken(stored.token);
      }
      setLoading(false);
    })();
  }, []);

  const signOut = () => {
    setToken(null);
    setUser(null);
    api.setToken(null);
    api.clearStoredToken();
    disconnectSocket();
  };

  const refreshUser = async () => {
    try {
      const me = await api.getMe();
      if (me) setUser((u) => ({ ...u, ...me }));
    } catch (e) {}
  };

  const updateAvatar = async (avatar) => {
    try {
      await api.updateMe({ avatar });
      setUser((u) => ({ ...u, avatar }));
      const stored = await api.getStoredToken();
      if (stored?.user) {
        api.storeToken(stored.token, { ...stored.user, avatar });
      }
    } catch (e) {
      throw e;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        signedIn: !!token,
        signInWithIdToken,
        loginWithEmail,
        registerAccount,
        signOut,
        refreshUser,
        updateAvatar,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
