const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  googleId: { type: String, sparse: true, unique: true },
  email: { type: String, required: true, unique: true },
  username: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
  password: { type: String, select: false },
  name: { type: String, required: true },
  avatar: { type: String, default: '' },
  totalCallSeconds: { type: Number, default: 0 },
  followers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  following: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  shadowBanned: { type: Boolean, default: false },
  status: { type: String, enum: ['online', 'offline', 'busy'], default: 'offline' },
  lastSeenAt: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now },
  lastActiveAt: { type: Date, default: Date.now },
});

userSchema.index({ lastActiveAt: -1 });
userSchema.index({ name: 'text', username: 'text' });

const User = mongoose.model('User', userSchema);
module.exports = User;
