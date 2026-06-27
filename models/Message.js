const mongoose = require("mongoose");

// A conversation is scoped to a listing between a buyer and the seller.
const messageSchema = new mongoose.Schema(
  {
    listing:  { type: mongoose.Schema.Types.ObjectId, ref: "Listing", required: true },
    sender:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    receiver: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    body:     { type: String, required: true, trim: true },
    read:     { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Message", messageSchema);
