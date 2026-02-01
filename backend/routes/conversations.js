const express = require('express');
const Conversation = require('../models/Conversation');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    const conversations = await Conversation.find({
      participants: req.userId,
    })
      .populate('participants', 'name avatar username status')
      .sort({ lastMessageAt: -1 });
    const filtered = conversations.filter((conv) => {
      if (conv.isGroup) return true;
      const other = conv.participants.find(
        (p) => p._id.toString() !== req.userId.toString()
      );
      if (!other) return false;
      const otherId = other._id;
      const isMutual =
        user.following.some((id) => id.toString() === otherId.toString()) &&
        user.followers.some((id) => id.toString() === otherId.toString());
      return isMutual;
    });
    res.json(filtered);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/with/:userId', auth, async (req, res) => {
  try {
    const otherId = req.params.userId;
    const user = await User.findById(req.userId);
    const other = await User.findById(otherId);
    if (!other) return res.status(404).json({ error: 'User not found.' });
    const isMutual =
      user.following.some((id) => id.toString() === otherId) &&
      user.followers.some((id) => id.toString() === otherId);
    if (!isMutual)
      return res.status(403).json({ error: 'Mutual follow required to chat.' });

    let conv = await Conversation.findOne({
      participants: { $all: [req.userId, otherId], $size: 2 },
      isGroup: { $ne: true },
    }).populate('participants', 'name avatar username status');
    if (!conv) {
      conv = await Conversation.create({
        participants: [req.userId, otherId],
        messages: [],
      });
      conv = await Conversation.findById(conv._id).populate(
        'participants',
        'name avatar username status'
      );
    }
    res.json(conv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id)
      .populate('participants', 'name avatar username status');
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    if (!conv.participants.some((p) => p._id.toString() === req.userId.toString()))
      return res.status(403).json({ error: 'Not a participant.' });
    res.json(conv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:conversationId/messages', auth, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ error: 'Text required.' });
    const conv = await Conversation.findById(req.params.conversationId);
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    if (!conv.participants.some((p) => p.toString() === req.userId.toString()))
      return res.status(403).json({ error: 'Not a participant.' });
    conv.messages.push({ senderId: req.userId, text: text.trim(), readBy: [req.userId] });
    conv.lastMessageAt = new Date();
    await conv.save();
    const msg = conv.messages[conv.messages.length - 1];
    res.json(msg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:conversationId/messages/:messageId', auth, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ error: 'Text required.' });
    const conv = await Conversation.findById(req.params.conversationId);
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    const msg = conv.messages.id(req.params.messageId);
    if (!msg) return res.status(404).json({ error: 'Message not found.' });
    if (msg.senderId.toString() !== req.userId.toString())
      return res.status(403).json({ error: 'Cannot edit others message.' });
    if (msg.deleted) return res.status(400).json({ error: 'Message was deleted.' });
    msg.text = text.trim();
    msg.editedAt = new Date();
    await conv.save();
    res.json(msg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:conversationId/messages/:messageId', auth, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.conversationId);
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    const msg = conv.messages.id(req.params.messageId);
    if (!msg) return res.status(404).json({ error: 'Message not found.' });
    if (msg.senderId.toString() !== req.userId.toString())
      return res.status(403).json({ error: 'Cannot delete others message.' });
    msg.deleted = true;
    msg.text = 'This message was deleted';
    await conv.save();
    res.json({ message: 'Deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:conversationId/read', auth, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.conversationId);
    if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    if (!conv.participants.some((p) => p.toString() === req.userId.toString()))
      return res.status(403).json({ error: 'Not a participant.' });
    let updated = false;
    conv.messages.forEach((msg) => {
      if (msg.senderId.toString() !== req.userId.toString()) {
        if (!msg.readBy.some((id) => id.toString() === req.userId.toString())) {
          msg.readBy.push(req.userId);
          updated = true;
        }
      }
    });
    if (updated) await conv.save();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/group', auth, async (req, res) => {
  try {
    const { participantIds, groupName } = req.body;
    if (!participantIds || participantIds.length < 2) {
      return res.status(400).json({ error: 'At least 2 other participants required.' });
    }
    const allParticipants = [req.userId, ...participantIds];
    const conv = await Conversation.create({
      participants: allParticipants,
      messages: [],
      isGroup: true,
      groupName: groupName || 'Group Chat',
      groupAdmin: req.userId,
    });
    const populated = await Conversation.findById(conv._id)
      .populate('participants', 'name avatar username status');
    res.json(populated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
