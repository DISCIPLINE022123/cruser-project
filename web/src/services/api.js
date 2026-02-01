const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

let token = null;

export const api = {
  setToken(t) {
    token = t;
  },
  getToken() {
    return token;
  },
  async getStoredToken() {
    try {
      const t = localStorage.getItem('talkmate_token');
      const u = localStorage.getItem('talkmate_user');
      return { token: t, user: u ? JSON.parse(u) : null };
    } catch {
      return { token: null, user: null };
    }
  },
  storeToken(t, user) {
    if (t) localStorage.setItem('talkmate_token', t);
    if (user) localStorage.setItem('talkmate_user', JSON.stringify(user));
  },
  clearStoredToken() {
    localStorage.removeItem('talkmate_token');
    localStorage.removeItem('talkmate_user');
  },

  async request(path, options = {}) {
    const url = `${API_BASE}${path}`;
    const headers = {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    };
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.statusText);
    return data;
  },

  register(name, email, password, username) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, username }),
    });
  },
  login(email, password) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  googleSignIn(idToken) {
    return this.request('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
  },
  getMe() {
    return this.request('/users/me');
  },
  updateMe(body) {
    return this.request('/users/me', { method: 'PATCH', body: JSON.stringify(body) });
  },
  getUser(id) {
    return this.request(`/users/${id}`);
  },
  searchUsers(query) {
    return this.request(`/users/search?q=${encodeURIComponent(query)}`);
  },
  getCallHistory() {
    return this.request('/users/call-history');
  },
  follow(id) {
    return this.request(`/users/${id}/follow`, { method: 'POST' });
  },
  unfollow(id) {
    return this.request(`/users/${id}/follow`, { method: 'DELETE' });
  },
  getConversations() {
    return this.request('/conversations');
  },
  getConversation(id) {
    return this.request(`/conversations/${id}`);
  },
  getConversationWith(userId) {
    return this.request(`/conversations/with/${userId}`);
  },
  sendMessage(conversationId, text) {
    return this.request(`/conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },
  editMessage(conversationId, messageId, text) {
    return this.request(`/conversations/${conversationId}/messages/${messageId}`, {
      method: 'PATCH',
      body: JSON.stringify({ text }),
    });
  },
  deleteMessage(conversationId, messageId) {
    return this.request(`/conversations/${conversationId}/messages/${messageId}`, {
      method: 'DELETE',
    });
  },
  markRead(conversationId) {
    return this.request(`/conversations/${conversationId}/read`, { method: 'POST' });
  },
  createGroupChat(participantIds, groupName) {
    return this.request('/conversations/group', {
      method: 'POST',
      body: JSON.stringify({ participantIds, groupName }),
    });
  },
  reportUser(reportedUserId, reason) {
    return this.request('/reports', {
      method: 'POST',
      body: JSON.stringify({ reportedUserId, reason }),
    });
  },
  getLeaderboard(limit = 50) {
    return this.request(`/leaderboard?limit=${limit}`);
  },
};
