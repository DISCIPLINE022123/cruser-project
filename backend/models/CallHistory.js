const mongoose = require('mongoose');

const callHistorySchema = new mongoose.Schema({
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
  caller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  callType: { type: String, enum: ['video', 'voice', 'group-video', 'group-voice'], default: 'video' },
  status: { type: String, enum: ['completed', 'missed', 'declined', 'cancelled'], default: 'completed' },
  durationSeconds: { type: Number, default: 0 },
  roomId: { type: String },
  startedAt: { type: Date, default: Date.now },
  endedAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
});

callHistorySchema.index({ participants: 1 });
callHistorySchema.index({ caller: 1 });
callHistorySchema.index({ createdAt: -1 });

const CallHistory = mongoose.model('CallHistory', callHistorySchema);
module.exports = CallHistory;
