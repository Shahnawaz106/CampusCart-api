const mongoose = require("mongoose");

const listingSchema = new mongoose.Schema(
  {
    title:       { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price:       { type: Number, required: true, min: 0 },
    category:    {
      type: String,
      required: true,
      enum: ["books", "electronics", "clothing", "furniture", "other"],
      default: "other",
    },
    condition: {
      type: String,
      enum: ["new", "like-new", "good", "fair", "poor"],
      default: "good",
    },
    status: {
      type: String,
      enum: ["active", "sold", "removed"],
      default: "active",
    },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);
// Performance indexes
listingSchema.index({ status: 1 });
listingSchema.index({ category: 1 });
listingSchema.index({ createdAt: -1 });

// Text index for search
listingSchema.index({
  title: "text",
  description: "text"
});

module.exports = mongoose.model("Listing", listingSchema);
