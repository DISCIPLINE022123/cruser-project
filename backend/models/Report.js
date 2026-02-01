const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  reporterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reportedUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});

reportSchema.index({ reporterId: 1, reportedUserId: 1 }, { unique: true });
reportSchema.index({ reportedUserId: 1 });

const Report = mongoose.model('Report', reportSchema);
module.exports = Report;
