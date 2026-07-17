const express = require("express");
const Listing = require("../models/Listing");
const auth    = require("../middleware/auth");

const router = express.Router();

// ─── POST /api/listings ──────────────────────────────────────────────────────
// Create a new listing. Requires auth.
// Body: { title, description, price, category, condition }
router.post("/", auth, async (req, res) => {
  try {
    const { title, description, price, category, condition } = req.body;

    if (!title || !description || price === undefined || !category) {
      return res.status(400).json({ message: "title, description, price, and category are required." });
    }
    if (typeof price !== "number" || price < 0) {
      return res.status(400).json({ message: "price must be a non-negative number." });
    }

    const listing = await Listing.create({
      title:       title.trim(),
      description: description.trim(),
      price,
      category,
      condition:   condition || "good",
      seller:      req.user.id,
    });

    const populated = await listing.populate("seller", "name email");
    res.status(201).json(populated);
  } catch (e) {
    if (e.name === "ValidationError") {
      return res.status(400).json({ message: e.message });
    }
    res.status(500).json({ error: e.message });
  }
});

// ─── GET /api/listings ───────────────────────────────────────────────────────
// Browse all active listings. Optional query params: category, maxPrice, search
router.get("/", async (req, res) => {
  try {
    const filter = { status: "active" };

    if (req.query.category) {
      filter.category = req.query.category;
    }
    if (req.query.maxPrice) {
      filter.price = { $lte: parseFloat(req.query.maxPrice) };
    }
    if (req.query.search) {
      // Sanitise input: escape regex special chars before building pattern
      const escaped = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { title:       { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } },
      ];
    }

const listings = await Listing.find(filter)
  .select("title price category condition status seller createdAt")
  .populate("seller", "name")
  .sort({ createdAt: -1 })
  .lean();

    res.json(listings);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── GET /api/listings/:id ───────────────────────────────────────────────────
// Get a single listing by ID.
router.get("/:id", async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id)
    .populate("seller", "name email")
    .lean();
    if (!listing) return res.status(404).json({ message: "Listing not found." });
    res.json(listing);
  } catch (e) {
    if (e.name === "CastError") return res.status(400).json({ message: "Invalid listing ID." });
    res.status(500).json({ error: e.message });
  }
});

// ─── PUT /api/listings/:id ───────────────────────────────────────────────────
// Update a listing. Only the seller can update their own listing.
// Body: any subset of { title, description, price, category, condition, status }
router.put("/:id", auth, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: "Listing not found." });

    // Authorization: only the seller may edit
    if (listing.seller.toString() !== req.user.id) {
      return res.status(403).json({ message: "Forbidden. You do not own this listing." });
    }

    const allowed = ["title", "description", "price", "category", "condition", "status"];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) {
        listing[field] = req.body[field];
      }
    });

    await listing.save();
    const updated = await listing.populate("seller", "name email");
    res.json(updated);
  } catch (e) {
    if (e.name === "ValidationError") return res.status(400).json({ message: e.message });
    if (e.name === "CastError")       return res.status(400).json({ message: "Invalid listing ID." });
    res.status(500).json({ error: e.message });
  }
});

// ─── DELETE /api/listings/:id ────────────────────────────────────────────────
// Delete a listing. Only the seller can delete their own listing.
router.delete("/:id", auth, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: "Listing not found." });

    if (listing.seller.toString() !== req.user.id) {
      return res.status(403).json({ message: "Forbidden. You do not own this listing." });
    }

    await listing.deleteOne();
    res.json({ message: "Listing deleted successfully." });
  } catch (e) {
    if (e.name === "CastError") return res.status(400).json({ message: "Invalid listing ID." });
    res.status(500).json({ error: e.message });
  }
});

// ─── GET /api/listings/user/me ───────────────────────────────────────────────
// Get all listings created by the authenticated user.
router.get("/user/me", auth, async (req, res) => {
  try {
    const listings = await Listing.find({ seller: req.user.id })
    .sort({ createdAt: -1 })
    .lean();
    res.json(listings);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
