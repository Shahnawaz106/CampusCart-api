const express = require("express");
const Message = require("../models/Message");
const Listing = require("../models/Listing");
const auth    = require("../middleware/auth");

const router = express.Router();

// ─── POST /api/messages ──────────────────────────────────────────────────────
// Send a message about a listing.
// The receiver is automatically determined: if the sender is the seller,
// the receiver is the other party (passed as receiverId); otherwise it's the seller.
// Body: { listingId, body, receiverId }
router.post("/", auth, async (req, res) => {
  try {
    const { listingId, body, receiverId } = req.body;

    if (!listingId || !body || !receiverId) {
      return res.status(400).json({ message: "listingId, body, and receiverId are required." });
    }
    if (!body.trim()) {
      return res.status(400).json({ message: "Message body cannot be empty." });
    }

    const listing = await Listing.findById(listingId);
    if (!listing) return res.status(404).json({ message: "Listing not found." });
    if (listing.status !== "active") {
      return res.status(400).json({ message: "Cannot message about an inactive listing." });
    }

    // Prevent messaging yourself
    if (req.user.id === receiverId) {
      return res.status(400).json({ message: "You cannot send a message to yourself." });
    }

    // Ensure the conversation involves the listing's seller
    const isSellerSending = listing.seller.toString() === req.user.id;
    const isSellerReceiving = listing.seller.toString() === receiverId;
    if (!isSellerSending && !isSellerReceiving) {
      return res.status(403).json({ message: "Messages must involve the listing seller." });
    }

    const message = await Message.create({
      listing:  listingId,
      sender:   req.user.id,
      receiver: receiverId,
      body:     body.trim(),
    });

    const populated = await message.populate([
      { path: "sender",   select: "name email" },
      { path: "receiver", select: "name email" },
      { path: "listing",  select: "title price" },
    ]);

    res.status(201).json(populated);
  } catch (e) {
    if (e.name === "CastError") return res.status(400).json({ message: "Invalid ID provided." });
    res.status(500).json({ error: e.message });
  }
});

// ─── GET /api/messages/listing/:listingId ────────────────────────────────────
// Get the conversation thread for a listing between the authenticated user and
// the other party. Both seller and buyer can access their own thread.
// Query param: ?with=<otherUserId>  (required for sellers who may have many buyers)
router.get("/listing/:listingId", auth, async (req, res) => {
  try {
    const { listingId } = req.params;
    const { with: otherUserId } = req.query;

    const listing = await Listing.findById(listingId);
    if (!listing) return res.status(404).json({ message: "Listing not found." });

    // Build filter: messages between req.user and otherUserId (or all if seller)
    let filter = { listing: listingId };

    if (otherUserId) {
      filter.$or = [
        { sender: req.user.id, receiver: otherUserId },
        { sender: otherUserId, receiver: req.user.id },
      ];
    } else {
      // Return only messages where this user is sender or receiver
      filter.$or = [
        { sender: req.user.id },
        { receiver: req.user.id },
      ];
    }

    const messages = await Message.find(filter)
      .populate("sender",   "name email")
      .populate("receiver", "name email")
      .sort({ createdAt: 1 });

    // Mark received messages as read
    await Message.updateMany(
      { listing: listingId, receiver: req.user.id, read: false },
      { read: true }
    );

    res.json(messages);
  } catch (e) {
    if (e.name === "CastError") return res.status(400).json({ message: "Invalid listing ID." });
    res.status(500).json({ error: e.message });
  }
});

// ─── GET /api/messages/inbox ─────────────────────────────────────────────────
// Get a summary of all conversations for the authenticated user (inbox view).
// Returns one entry per unique listing+sender pair.
router.get("/inbox", auth, async (req, res) => {
  try {
    const userId = req.user.id;

    // Aggregate: get the latest message per listing per conversation partner
    const threads = await Message.aggregate([
      {
        $match: {
          $or: [
            { sender:   { $eq: require("mongoose").Types.ObjectId.createFromHexString(userId) } },
            { receiver: { $eq: require("mongoose").Types.ObjectId.createFromHexString(userId) } },
          ],
        },
      },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            listing: "$listing",
            // Group both directions under one key by sorting the two user IDs
            partner: {
              $cond: [
                { $eq: ["$sender", require("mongoose").Types.ObjectId.createFromHexString(userId)] },
                "$receiver",
                "$sender",
              ],
            },
          },
          latestMessage: { $first: "$$ROOT" },
          unreadCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $eq: ["$receiver", require("mongoose").Types.ObjectId.createFromHexString(userId)] },
                    { $eq: ["$read", false] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      { $sort: { "latestMessage.createdAt": -1 } },
    ]);

    // Populate listing and partner info
    const populated = await Message.populate(threads, [
      { path: "latestMessage.sender",   select: "name email" },
      { path: "latestMessage.receiver", select: "name email" },
      { path: "latestMessage.listing",  select: "title price status" },
    ]);

    res.json(populated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── DELETE /api/messages/:id ────────────────────────────────────────────────
// Delete a message. Only the sender can delete their own message.
router.delete("/:id", auth, async (req, res) => {
  try {
    const message = await Message.findById(req.params.id);
    if (!message) return res.status(404).json({ message: "Message not found." });

    if (message.sender.toString() !== req.user.id) {
      return res.status(403).json({ message: "Forbidden. You did not send this message." });
    }

    await message.deleteOne();
    res.json({ message: "Message deleted." });
  } catch (e) {
    if (e.name === "CastError") return res.status(400).json({ message: "Invalid message ID." });
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
