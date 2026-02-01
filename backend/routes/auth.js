const express = require('express');
const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

const router = express.Router();
const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const signToken = (user) =>
  jwt.sign(
    { userId: user._id },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );

const userResponse = (user) => ({
  id: user._id,
  email: user.email,
  username: user.username,
  name: user.name,
  avatar: user.avatar || '',
  points: user.points || 0,
  status: user.status || 'offline',
  followers: user.followers?.length || 0,
  following: user.following?.length || 0,
});

router.post('/register', async (req, res) => {
  try {
    const { email, password, name, username } = req.body;
    if (!email?.trim() || !password?.trim() || !name?.trim() || !username?.trim()) {
      return res.status(400).json({ error: 'Email, password, name and username are required.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    const cleanUsername = username.toLowerCase().trim().replace(/[^a-z0-9_]/g, '');
    if (cleanUsername.length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters.' });
    }
    const existingEmail = await User.findOne({ email: email.trim().toLowerCase() });
    if (existingEmail) return res.status(400).json({ error: 'Email already registered.' });
    const existingUsername = await User.findOne({ username: cleanUsername });
    if (existingUsername) return res.status(400).json({ error: 'Username already taken.' });
    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({
      email: email.trim().toLowerCase(),
      password: hashed,
      name: name.trim(),
      username: cleanUsername,
    });
    const token = signToken(user);
    res.status(201).json({ token, user: userResponse(user) });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: err.message || 'Registration failed.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email?.trim() || !password?.trim()) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user) return res.status(401).json({ error: 'Invalid email or password.' });
    if (!user.password) return res.status(401).json({ error: 'This account uses Google sign-in.' });
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(401).json({ error: 'Invalid email or password.' });
    user.lastActiveAt = new Date();
    await user.save({ validateBeforeSave: false });
    const token = signToken(user);
    res.json({ token, user: userResponse(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: err.message || 'Login failed.' });
  }
});

function generateUsername(name, email) {
  const base = (name || email.split('@')[0]).toLowerCase().replace(/[^a-z0-9]/g, '');
  return base + Math.floor(Math.random() * 9999);
}

router.post('/google', async (req, res) => {
  try {
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ error: 'idToken required.' });

    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const { sub: googleId, email, name, picture } = payload;

    let user = await User.findOne({ googleId });
    if (!user) {
      user = await User.findOne({ email: email.toLowerCase() });
      if (user) {
        user.googleId = googleId;
        user.avatar = picture || user.avatar;
        user.name = name || user.name;
        if (!user.username) {
          user.username = generateUsername(name, email);
        }
        user.lastActiveAt = new Date();
        await user.save();
      } else {
        user = await User.create({
          googleId,
          email: email.toLowerCase(),
          name,
          username: generateUsername(name, email),
          avatar: picture || '',
        });
      }
    } else {
      user.lastActiveAt = new Date();
      await user.save();
    }

    const token = signToken(user);
    res.json({ token, user: userResponse(user) });
  } catch (err) {
    console.error('Auth error:', err);
    res.status(401).json({ error: 'Invalid Google token.' });
  }
});

module.exports = router;
