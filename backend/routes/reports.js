const express = require('express');
const Report = require('../models/Report');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();
const POINTS_PENALTY = 50;

// Report a user (shadow ban: -50 points per report)
router.post('/', auth, async (req, res) => {
  try {
    const { reportedUserId, reason } = req.body;
    if (!reportedUserId)
      return res.status(400).json({ error: 'reportedUserId required.' });
    if (reportedUserId === req.userId.toString())
      return res.status(400).json({ error: 'Cannot report yourself.' });

    const reported = await User.findById(reportedUserId);
    if (!reported) return res.status(404).json({ error: 'User not found.' });

    const existing = await Report.findOne({
      reporterId: req.userId,
      reportedUserId,
    });
    if (existing) return res.status(400).json({ error: 'Already reported.' });

    await Report.create({
      reporterId: req.userId,
      reportedUserId,
      reason: reason || '',
    });
    reported.points -= POINTS_PENALTY;
    if (reported.points < 0) reported.shadowBanned = true;
    await reported.save();
    res.json({ message: 'Report submitted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
