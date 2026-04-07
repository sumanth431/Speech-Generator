import express from "express";
import { History } from "../models/History.ts";
import { authenticate } from "../middleware/auth.ts";

const router = express.Router();

// Get user history
router.get("/", authenticate, async (req: any, res) => {
  try {
    const history = await History.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(20);
    res.json({ history });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

// Save to history
router.post("/", authenticate, async (req: any, res) => {
  try {
    const { text, voice, rate, pitch } = req.body;
    const item = new History({
      userId: req.userId,
      text,
      voice,
      rate,
      pitch
    });
    await item.save();
    res.status(201).json({ item });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
