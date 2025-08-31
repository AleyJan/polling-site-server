//routes/poll.js

const express = require("express");
const Poll = require("../models/Poll");
const Vote = require("../models/Vote");
const User = require("../models/User");
const requireAuth = require("../middleware/auth");

module.exports = function (io) {
  const router = express.Router();

  // Create poll
  router.post("/", requireAuth, async (req, res) => {
    try {
      const { title, options, closesAt, type, correctOption } = req.body;
      if (!title || !options || options.length < 2)
        return res.status(400).json({ msg: "Provide title and 2+ options" });

      const opts = options.map((opt) => ({ text: opt }));
      const poll = await Poll.create({
        creator: req.user._id,
        title,
        options: opts,
        closesAt: new Date(closesAt),
        type: type || "normal",
        correctOption: type === "prediction" ? correctOption : null,
      });

      res.json(poll);
    } catch (err) {
      console.error("create poll err", err);
      res.status(500).json({ msg: "Server error" });
    }
  });

  // Get open polls
  router.get("/", async (req, res) => {
    try {
      const polls = await Poll.find({ status: "open" })
        .sort({ createdAt: -1 })
        .limit(50);
      res.json(polls);
    } catch (err) {
      res.status(500).json({ msg: "Server error" });
    }
  });

  // Get recent closed polls
  router.get("/recent", async (req, res) => {
    try {
      const polls = await Poll.find({ status: "closed" })
        .sort({ closesAt: -1 })
        .limit(20);
      res.json(polls);
    } catch (err) {
      res.status(500).json({ msg: "Server error" });
    }
  });

  // Get one poll
  router.get("/:id", async (req, res) => {
    try {
      const poll = await Poll.findById(req.params.id);
      if (!poll) return res.status(404).json({ msg: "Not found" });
      res.json(poll);
    } catch (err) {
      res.status(500).json({ msg: "Server error" });
    }
  });

  // Vote
  router.post("/:id/vote", requireAuth, async (req, res) => {
    try {
      const pollId = req.params.id;
      const { optionId } = req.body;
      const poll = await Poll.findById(pollId);
      if (!poll || poll.status !== "open")
        return res.status(400).json({ msg: "Poll not open or not found" });

      if (!poll.options.id(optionId))
        return res.status(400).json({ msg: "Invalid option" });

      await Vote.create({ pollId, userId: req.user._id, optionId });

      // Update option votes
      await Poll.updateOne(
        { _id: pollId, "options._id": optionId },
        {
          $inc: { "options.$.votes": 1 },
          $addToSet: { participants: req.user._id }, // track voters
        }
      );

      // Every voter gets +10
      await User.findByIdAndUpdate(req.user._id, { $inc: { points: 10 } });

      const updatedPoll = await Poll.findById(pollId);
      io.to(`poll:${pollId}`).emit("poll_updated", updatedPoll);

      res.json({ ok: true });
    } catch (err) {
      if (err.code === 11000)
        return res.status(400).json({ msg: "You already voted" });
      console.error("vote err", err);
      res.status(500).json({ msg: "Server error" });
    }
  });

  // Close poll manually (or cron can run this)
  router.post("/:id/close", async (req, res) => {
    try {
      const poll = await Poll.findById(req.params.id);
      if (!poll) return res.status(404).json({ msg: "Not found" });
      if (poll.status === "closed")
        return res.status(400).json({ msg: "Already closed" });

      poll.status = "closed";
      await poll.save();

      if (poll.type === "prediction" && poll.correctOption) {
        const winners = await Vote.find({
          pollId: poll._id,
          optionId: poll.correctOption,
        });

        for (let w of winners) {
          await User.findByIdAndUpdate(w.userId, { $inc: { points: 50 } });
        }
      }

      res.json({ msg: "Poll closed", poll });
    } catch (err) {
      console.error("close poll err", err);
      res.status(500).json({ msg: "Server error" });
    }
  });

  // Leaderboard
  router.get("/leaderboard/top", async (req, res) => {
    try {
      const top = await User.find()
        .sort({ points: -1 })
        .limit(10)
        .select("name points");
      res.json(top);
    } catch (err) {
      res.status(500).json({ msg: "Server error" });
    }
  });

  return router;
};
