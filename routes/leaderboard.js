//routes/leaderboard.js

const express = require("express");
const User = require("../models/User");

const router = express.Router();

// GET /api/leaderboard
router.get("/", async (req, res) => {
  try {
    // sort by points desc
    const users = await User.find()
      .sort({ points: -1 })
      .limit(10)
      .select("name username email points");
    res.json(users);
  } catch (err) {
    console.error("Leaderboard error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router; // 👈 important: CommonJS export
