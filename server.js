const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");
const helmet = require("helmet");
dotenv.config();

const authRoutes = require("./routes/auth");
const listingRoutes = require("./routes/listings");
const messageRoutes = require("./routes/messages");
const offerRoutes = require("./routes/offers");

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Debug (remove later if you want)
console.log("MONGO_URI exists:", !!process.env.MONGO_URI);

// Health check route (for Render)
app.get("/", (req, res) => {
  res.json({ status: "CampusCart API running 🚀" });
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/listings", listingRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/offers", offerRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error("Error:", err.message);
  res.status(500).json({ error: "Internal server error" });
});

// 🚀 IMPORTANT: Start server ONLY after DB connects
const startServer = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is not defined in environment variables");
    }

    await mongoose.connect(process.env.MONGO_URI);

    console.log("✅ MongoDB connected");

    const PORT = process.env.PORT || 3000;

    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });

  } catch (err) {
    console.error("❌ MongoDB connection error:", err.message);
    process.exit(1);
  }
};

startServer();