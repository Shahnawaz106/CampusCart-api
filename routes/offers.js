const express = require("express");
const Offer   = require("../models/Offer");
const Listing = require("../models/Listing");
const auth    = require("../middleware/auth");

const router = express.Router();

// ─── POST /api/offers ────────────────────────────────────────────────────────
// Submit an offer on a listing. Only non-sellers (buyers) can make offers.
// Body: { listingId, offerPrice, message? }
router.post("/", auth, async (req, res) => {
  try {
    const { listingId, offerPrice, message } = req.body;

    if (!listingId || offerPrice === undefined) {
      return res.status(400).json({ message: "listingId and offerPrice are required." });
    }
    if (typeof offerPrice !== "number" || offerPrice <= 0) {
      return res.status(400).json({ message: "offerPrice must be a positive number." });
    }

    const listing = await Listing.findById(listingId);
    if (!listing) return res.status(404).json({ message: "Listing not found." });
    if (listing.status !== "active") {
      return res.status(400).json({ message: "This listing is no longer active." });
    }

    // Seller cannot make an offer on their own listing
    if (listing.seller.toString() === req.user.id) {
      return res.status(403).json({ message: "You cannot make an offer on your own listing." });
    }

    // Prevent duplicate pending offers from the same buyer
    const existing = await Offer.findOne({
      listing: listingId,
      buyer:   req.user.id,
      status:  "pending",
    });
    if (existing) {
      return res.status(409).json({
        message: "You already have a pending offer on this listing. Withdraw it before making a new one.",
        existingOfferId: existing._id,
      });
    }

    const offer = await Offer.create({
      listing:    listingId,
      buyer:      req.user.id,
      offerPrice,
      message:    message ? message.trim() : "",
    });

    const populated = await offer.populate([
      { path: "listing", select: "title price seller" },
      { path: "buyer",   select: "name email" },
    ]);

    res.status(201).json(populated);
  } catch (e) {
    if (e.name === "CastError") return res.status(400).json({ message: "Invalid ID provided." });
    res.status(500).json({ error: e.message });
  }
});

// ─── GET /api/offers/listing/:listingId ──────────────────────────────────────
// Get all offers for a specific listing. Only the seller can see all offers.
router.get("/listing/:listingId", auth, async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.listingId);
    if (!listing) return res.status(404).json({ message: "Listing not found." });

    if (listing.seller.toString() !== req.user.id) {
      return res.status(403).json({ message: "Forbidden. Only the seller can view all offers." });
    }

    const offers = await Offer.find({ listing: req.params.listingId })
      .populate("buyer", "name email")
      .sort({ createdAt: -1 });

    res.json(offers);
  } catch (e) {
    if (e.name === "CastError") return res.status(400).json({ message: "Invalid listing ID." });
    res.status(500).json({ error: e.message });
  }
});

// ─── GET /api/offers/my ──────────────────────────────────────────────────────
// Get all offers made by the authenticated buyer.
router.get("/my", auth, async (req, res) => {
  try {
    const offers = await Offer.find({ buyer: req.user.id })
      .populate("listing", "title price status seller")
      .sort({ createdAt: -1 });

    res.json(offers);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── GET /api/offers/:id ─────────────────────────────────────────────────────
// Get a single offer. Accessible by buyer or listing seller.
router.get("/:id", auth, async (req, res) => {
  try {
    const offer = await Offer.findById(req.params.id)
      .populate("listing", "title price seller")
      .populate("buyer",   "name email");

    if (!offer) return res.status(404).json({ message: "Offer not found." });

    const isBuyer  = offer.buyer._id.toString() === req.user.id;
    const isSeller = offer.listing.seller.toString() === req.user.id;
    if (!isBuyer && !isSeller) {
      return res.status(403).json({ message: "Forbidden. Access denied." });
    }

    res.json(offer);
  } catch (e) {
    if (e.name === "CastError") return res.status(400).json({ message: "Invalid offer ID." });
    res.status(500).json({ error: e.message });
  }
});

// ─── PATCH /api/offers/:id/status ────────────────────────────────────────────
// Update offer status.
//   Seller can: accept | decline
//   Buyer can:  withdraw
// Body: { status }
router.patch("/:id/status", auth, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ["accepted", "declined", "withdrawn"];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ message: `status must be one of: ${validStatuses.join(", ")}` });
    }

    const offer = await Offer.findById(req.params.id).populate("listing", "title seller status");
    if (!offer) return res.status(404).json({ message: "Offer not found." });
    if (offer.status !== "pending") {
      return res.status(400).json({ message: `Offer is already ${offer.status} and cannot be changed.` });
    }

    const isBuyer  = offer.buyer.toString() === req.user.id;
    const isSeller = offer.listing.seller.toString() === req.user.id;

    // Role-based access control for status transitions
    if ((status === "accepted" || status === "declined") && !isSeller) {
      return res.status(403).json({ message: "Only the seller can accept or decline an offer." });
    }
    if (status === "withdrawn" && !isBuyer) {
      return res.status(403).json({ message: "Only the buyer can withdraw their offer." });
    }

    offer.status = status;
    await offer.save();

    // If accepted, mark the listing as sold and decline all other pending offers
    if (status === "accepted") {
      await Listing.findByIdAndUpdate(offer.listing._id, { status: "sold" });
      await Offer.updateMany(
        { listing: offer.listing._id, _id: { $ne: offer._id }, status: "pending" },
        { status: "declined" }
      );
    }

    const updated = await offer.populate("buyer", "name email");
    res.json(updated);
  } catch (e) {
    if (e.name === "CastError") return res.status(400).json({ message: "Invalid offer ID." });
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
