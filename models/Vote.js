// models/Vote.js
const mongoose = require("mongoose");

const VoteSchema = new mongoose.Schema({
  pollId: { type: mongoose.Schema.Types.ObjectId, ref: "Poll", required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  optionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  createdAt: { type: Date, default: Date.now },
});

// Prevent a user from creating multiple votes for same poll
VoteSchema.index({ pollId: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model("Vote", VoteSchema);
