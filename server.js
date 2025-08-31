// server.js - entrypoint
const express = require("express");
const http = require("http");
const cors = require("cors");
const dotenv = require("dotenv");
dotenv.config();

const { connectDB } = require("./config/db");
connectDB();

const app = express();
const server = http.createServer(app);

app.use(cors({ origin: process.env.CLIENT_URL || true, credentials: true }));
app.use(express.json());

// socket.io
const io = require("socket.io")(server, {
  cors: { origin: process.env.CLIENT_URL || true, methods: ["GET", "POST"] },
});

io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);
  socket.on("join_poll", (pollId) => socket.join(`poll:${pollId}`));
  socket.on("leave_poll", (pollId) => socket.leave(`poll:${pollId}`));
});

io.on("connection", (socket) => {
  socket.on("joinPoll", (pollId) => {
    socket.join(`poll:${pollId}`);
  });
});

const authRoutes = require("./routes/auth");
const pollsRoutesFactory = require("./routes/poll"); // function(io) => router
app.use("/api/auth", authRoutes);
app.use("/api/polls", pollsRoutesFactory(io));
const leaderboardRoutes = require("./routes/leaderBoard");
app.use("/api/leaderboard", leaderboardRoutes);

app.get("/api/health", (req, res) => res.json({ ok: true }));

// Auto-close job (polls that reached closesAt)
const Poll = require("./models/Poll");
const Vote = require("./models/Vote");
const User = require("./models/User");

setInterval(async () => {
  try {
    const now = new Date();
    const toClose = await Poll.find({
      status: "open",
      closesAt: { $lte: now },
    });
    for (const poll of toClose) {
      poll.status = "closed";
      await poll.save();

      // Find winning option (highest votes)
      const winner = poll.options.reduce(
        (p, c) => (c.votes > p.votes ? c : p),
        poll.options[0]
      );
      const winnerId = winner ? winner._id : null;

      if (winnerId) {
        // find userIds who voted for the winning option and award points
        const winners = await Vote.find({
          pollId: poll._id,
          optionId: winnerId,
        }).distinct("userId");
        if (winners.length) {
          await User.updateMany(
            { _id: { $in: winners } },
            { $inc: { points: 50 } }
          );
        }
      }

      io.to(`poll:${poll._id}`).emit("poll_closed", {
        pollId: poll._id,
        winnerId,
      });
    }
  } catch (err) {
    console.error("Auto-close job error:", err);
  }
}, 20_000); // run every 20s (simple for hackathon)

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log("Server running on port", PORT));
