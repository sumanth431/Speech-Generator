import mongoose from "mongoose";

const historySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  text: {
    type: String,
    required: true,
  },
  voice: String,
  rate: Number,
  pitch: Number,
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

export const History = mongoose.model("History", historySchema);
