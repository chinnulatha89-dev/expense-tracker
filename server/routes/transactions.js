const express = require("express");
const mongoose = require("mongoose");
const Transaction = require("../models/Transaction");
const auth = require("../middleware/auth");

const router = express.Router();
router.use(auth); // every route below needs a login token

// Add a transaction
router.post("/", async (req, res) => {
  try {
    const { title, amount, type, category, date, description } = req.body;
    const t = await Transaction.create({
      user: req.userId, title, amount, type, category, date, description,
    });
    res.status(201).json(t);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get all (with optional filters)
router.get("/", async (req, res) => {
  try {
    const { category, type, from, to } = req.query;
    const filter = { user: req.userId };
    if (category) filter.category = category;
    if (type) filter.type = type;
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = new Date(from);
      if (to) filter.date.$lte = new Date(to);
    }
    res.json(await Transaction.find(filter).sort({ date: -1 }));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Summary for the dashboard
router.get("/summary", async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.userId);
    const totals = await Transaction.aggregate([
      { $match: { user: userId } },
      { $group: { _id: "$type", total: { $sum: "$amount" } } },
    ]);
    const byCategory = await Transaction.aggregate([
      { $match: { user: userId, type: "expense" } },
      { $group: { _id: "$category", total: { $sum: "$amount" } } },
    ]);
    const income = totals.find((t) => t._id === "income")?.total || 0;
    const expenses = totals.find((t) => t._id === "expense")?.total || 0;
    res.json({ income, expenses, balance: income - expenses, byCategory });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Edit
router.put("/:id", async (req, res) => {
  try {
    const t = await Transaction.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      req.body,
      { new: true, runValidators: true }
    );
    if (!t) return res.status(404).json({ message: "Not found" });
    res.json(t);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete
router.delete("/:id", async (req, res) => {
  try {
    const t = await Transaction.findOneAndDelete({
      _id: req.params.id, user: req.userId,
    });
    if (!t) return res.status(404).json({ message: "Not found" });
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;