//models/Poll.js

const mongoose = require("mongoose");

const OptionSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    votes: { type: Number, default: 0 },
  },
  { _id: true }
);

const PollSchema = new mongoose.Schema({
  creator: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  title: { type: String, required: true },
  options: [OptionSchema],

  type: { type: String, enum: ["normal", "prediction"], default: "normal" }, // 👈 NEW
  correctOption: { type: mongoose.Schema.Types.ObjectId }, // 👈 For prediction polls

  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], // 👈 Track voters
  closesAt: { type: Date, required: true },
  status: { type: String, enum: ["open", "closed"], default: "open" },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Poll", PollSchema);
