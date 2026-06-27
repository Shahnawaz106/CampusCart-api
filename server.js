const express = require("express");
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const cors = require("cors");

dotenv.config();
// console.log("MONGO_URI =>", process.env.MONGO_URI);
const authRoutes     = require("./routes/auth");
const listingRoutes  = require("./routes/listings");
const messageRoutes  = require("./routes/messages");
const offerRoutes    = require("./routes/offers");

const app = express();

app.use(cors());
app.use(express.json());

// Health check
app.get("/", (req, res) => res.json({ status: "CampusCart API running" }));

// Routes
app.use("/api/auth",     authRoutes);
app.use("/api/listings", listingRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/offers",   offerRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Internal server error" });
});

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error("MongoDB connection error:", err));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
