import express from "express";
import * as googleTTS from "google-tts-api";
import axios from "axios";
import { authenticate } from "../middleware/auth.ts";

const router = express.Router();

router.get("/download", authenticate, async (req: any, res) => {
  try {
    const { text, lang = "en", slow = "false" } = req.query;

    if (!text) {
      return res.status(400).json({ message: "Text is required" });
    }

    const textStr = text as string;
    
    // Google TTS has a 200 character limit per request. 
    // We'll split the text and combine the audio.
    const results = googleTTS.getAllAudioUrls(textStr, {
      lang: lang as string,
      slow: slow === "true",
      host: "https://translate.google.com",
      splitPunct: ".?!",
    });

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Disposition", `attachment; filename="voxgen-speech.mp3"`);

    // Fetch each part and pipe to response
    for (const part of results) {
      const response = await axios({
        method: "get",
        url: part.url,
        responseType: "arraybuffer",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
        },
      });
      res.write(Buffer.from(response.data));
    }
    
    res.end();
  } catch (error) {
    console.error("TTS Download Error:", error instanceof Error ? error.message : String(error));
    if (!res.headersSent) {
      res.status(500).json({ message: "Failed to generate audio file" });
    } else {
      res.end();
    }
  }
});

export default router;
