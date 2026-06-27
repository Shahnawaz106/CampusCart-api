const mongoose = require("mongoose");

const offerSchema = new mongoose.Schema(
  {
    listing:      { type: mongoose.Schema.Types.ObjectId, ref: "Listing", required: true },
    buyer:        { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    offerPrice:   { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined", "withdrawn"],
      default: "pending",
    },
    message: { type: String, trim: true, default: "" }, // optional note from buyer
  },
  { timestamps: true }
);

module.exports = mongoose.model("Offer", offerSchema);
