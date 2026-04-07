import dotenv from "dotenv";
dotenv.config();

import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";
import cors from "cors";
import authRoutes from "./server/routes/auth.ts";
import historyRoutes from "./server/routes/history.ts";
import ttsRoutes from "./server/routes/tts.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Connect to MongoDB
  const MONGODB_URI = process.env.MONGODB_URI;
  
  if (MONGODB_URI && !MONGODB_URI.includes("localhost") && !MONGODB_URI.includes("127.0.0.1")) {
    try {
      await mongoose.connect(MONGODB_URI, {
        serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of 30s
      });
      console.log("✅ Connected to MongoDB Atlas");
    } catch (err) {
      console.error("❌ MongoDB connection error. Please check your MONGODB_URI in the Secrets panel.");
      console.error("Error details:", err instanceof Error ? err.message : String(err));
    }
  } else {
    console.warn("⚠️ No remote MONGODB_URI found or it points to localhost.");
    console.warn("To fix this, add a real MONGODB_URI (e.g., from MongoDB Atlas) to the Secrets panel in Settings.");
    console.warn("Database features (Login/Register) will not work until a remote URI is provided.");
  }

  app.use(express.json());
  app.use(cookieParser());
  
  // Configure CORS to allow credentials
  app.use(cors({
    origin: true, // Reflect the request origin
    credentials: true,
  }));

  // --- API Routes ---
  app.use("/api/auth", authRoutes);
  app.use("/api/history", historyRoutes);
  app.use("/api/tts", ttsRoutes);

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", database: mongoose.connection.readyState === 1 ? "connected" : "disconnected" });
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
