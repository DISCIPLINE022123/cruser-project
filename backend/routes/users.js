const express = require('express');
const User = require('../models/User');
const CallHistory = require('../models/CallHistory');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
      .select('-__v')
      .populate('followers', 'name avatar username status')
      .populate('following', 'name avatar username status');
    if (!user) return res.status(404).json({ error: 'User not found.' });
    res.json({
      id: user._id,
      email: user.email,
      username: user.username,
      name: user.name,
      avatar: user.avatar,
      totalCallSeconds: user.totalCallSeconds,
      status: user.status,
      followers: user.followers,
      following: user.following,
      createdAt: user.createdAt,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/me', auth, async (req, res) => {
  try {
    const { avatar } = req.body;
    const updates = {};
    if (avatar !== undefined) updates.avatar = avatar;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: updates },
      { new: true }
    ).select('name avatar email username status');
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/me/status', auth, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['online', 'offline', 'busy'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const user = await User.findByIdAndUpdate(
      req.userId,
      { $set: { status } },
      { new: true }
    ).select('status');
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/search', auth, async (req, res) => {
  try {
    const { q, limit = 20 } = req.query;
    if (!q || q.trim().length < 2) {
      return res.json([]);
    }
    const searchTerm = q.trim();
    const users = await User.find({
      $and: [
        { _id: { $ne: req.userId } },
        { shadowBanned: { $ne: true } },
        {
          $or: [
            { username: { $regex: searchTerm, $options: 'i' } },
            { name: { $regex: searchTerm, $options: 'i' } },
          ],
        },
      ],
    })
      .select('name avatar username status')
      .limit(parseInt(limit))
      .sort({ lastActiveAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/call-history', auth, async (req, res) => {
  try {
    const { limit = 50 } = req.query;
    const history = await CallHistory.find({
      participants: req.userId,
    })
      .populate('participants', 'name avatar username status')
      .populate('caller', 'name avatar username')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .select('name avatar followers following username status lastSeenAt')
      .populate('followers', 'name avatar username status')
      .populate('following', 'name avatar username status');
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const isFollowing = user.followers.some(
      (f) => f._id.toString() === req.userId.toString()
    );
    res.json({
      id: user._id,
      name: user.name,
      username: user.username,
      avatar: user.avatar,
      status: user.status,
      lastSeenAt: user.lastSeenAt,
      followerCount: user.followers?.length || 0,
      followingCount: user.following?.length || 0,
      followers: user.followers,
      following: user.following,
      isFollowing,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/follow', auth, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.userId.toString())
      return res.status(400).json({ error: 'Cannot follow yourself.' });
    const user = await User.findById(req.userId);
    const target = await User.findById(targetId);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    if (user.following.some((id) => id.toString() === targetId)) {
      return res.status(400).json({ error: 'Already following.' });
    }
    user.following.push(target._id);
    target.followers.push(user._id);
    await user.save();
    await target.save();
    res.json({ message: 'Followed.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id/follow', auth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const user = await User.findById(req.userId);
    const target = await User.findById(targetId);
    if (!target) return res.status(404).json({ error: 'User not found.' });
    user.following = user.following.filter((id) => id.toString() !== targetId);
    target.followers = target.followers.filter((id) => id.toString() !== req.userId.toString());
    await user.save();
    await target.save();
    res.json({ message: 'Unfollowed.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
