import React, { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, Volume2, Settings2, Download, LogOut, User as UserIcon } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import api from "../lib/api.ts";

interface Voice {
  name: string;
  lang: string;
  voice: SpeechSynthesisVoice;
}

export default function TTSGenerator({ user, onLogout }: { user: any; onLogout: () => void }) {
  const [text, setText] = useState("");
  const [voices, setVoices] = useState<Voice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<string>("");
  const [pitch, setPitch] = useState(1);
  const [rate, setRate] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [synth, setSynth] = useState<SpeechSynthesis | null>(null);
  const [history, setHistory] = useState<any[]>([]);

  const fetchHistory = async () => {
    try {
      const res = await api.get("/history");
      setHistory(res.data.history);
    } catch (err) {
      console.error("Failed to fetch history", err);
    }
  };

  useEffect(() => {
    fetchHistory();
    const s = window.speechSynthesis;
    setSynth(s);

    const loadVoices = () => {
      const availableVoices = s.getVoices();
      // Filter out duplicate names and sort by language
      const uniqueVoices = availableVoices
        .map(v => {
          const name = v.name.toLowerCase();
          let gender = "";
          if (name.includes("male") || name.includes("david") || name.includes("mark") || name.includes("guy")) gender = " ♂";
          if (name.includes("female") || name.includes("zira") || name.includes("hazel") || name.includes("susan")) gender = " ♀";
          
          return {
            name: v.name,
            lang: v.lang,
            gender,
            voice: v
          };
        })
        .sort((a, b) => a.lang.localeCompare(b.lang));
      
      setVoices(uniqueVoices);
      
      if (uniqueVoices.length > 0 && !selectedVoice) {
        const englishVoice = uniqueVoices.find(v => v.lang.startsWith('en'));
        setSelectedVoice(englishVoice ? englishVoice.name : uniqueVoices[0].name);
      }
    };

    loadVoices();
    // Some browsers need this event to populate voices
    if (s.onvoiceschanged !== undefined) {
      s.onvoiceschanged = loadVoices;
    }

    return () => {
      s.cancel();
    };
  }, [selectedVoice]); // Re-run if selectedVoice is lost

  const handleSpeak = () => {
    if (!synth || !text) return;

    // If already playing, stop it
    if (isPlaying) {
      synth.cancel();
      setIsPlaying(false);
      return;
    }

    // Always cancel any pending speech before starting new one
    synth.cancel();
    if (synth.paused) {
      synth.resume();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    
    // CRITICAL: Find the voice object and assign it
    const voiceObj = voices.find(v => v.name === selectedVoice);
    if (voiceObj) {
      utterance.voice = voiceObj.voice;
      utterance.lang = voiceObj.lang; // Also set the language explicitly
    }
    
    utterance.pitch = pitch;
    utterance.rate = rate;

    utterance.onstart = () => setIsPlaying(true);
    utterance.onend = () => setIsPlaying(false);
    utterance.onerror = (event) => {
      console.error("SpeechSynthesis Error:", event);
      setIsPlaying(false);
    };

    // Small delay to ensure cancel() has finished in some browsers
    setTimeout(() => {
      synth.speak(utterance);
    }, 100);

    // Save to history
    api.post("/history", { text, voice: selectedVoice, rate, pitch })
      .then(() => fetchHistory())
      .catch(err => console.error("Failed to save history", err));
  };

  const handleDownload = async () => {
    if (!text) return;
    setIsDownloading(true);
    try {
      const voice = voices.find(v => v.name === selectedVoice);
      // Use the full language code (e.g., 'en-GB') for better accent matching in download
      const lang = voice ? voice.lang : 'en';
      const isSlow = rate < 0.8;
      
      const response = await api.get(`/tts/download?text=${encodeURIComponent(text)}&lang=${lang}&slow=${isSlow}`, {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'voxgen-speech.mp3');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download failed", err);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleStop = () => {
    if (synth) {
      synth.cancel();
      setIsPlaying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-4 md:p-8 font-sans">
      <nav className="max-w-6xl mx-auto flex justify-between items-center mb-12">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-orange-500 rounded-full flex items-center justify-center">
            <Volume2 className="text-black" />
          </div>
          <h1 className="text-2xl font-bold tracking-tighter">VOXGEN</h1>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="hidden md:flex items-center gap-2 text-sm text-gray-400">
            <UserIcon size={16} />
            <span>{user.name}</span>
          </div>
          <button 
            onClick={onLogout}
            className="flex items-center gap-2 text-sm text-gray-400 hover:text-white transition-colors"
          >
            <LogOut size={16} />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Input Section */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-[#141414] rounded-3xl p-6 border border-white/5 shadow-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest">Text Input</h2>
              <span className="text-xs text-gray-500">{text.length} characters</span>
            </div>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type or paste your text here..."
              className="w-full h-64 bg-transparent text-xl resize-none focus:outline-none placeholder:text-gray-700 leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap gap-4">
            <button
              onClick={handleSpeak}
              disabled={!text}
              className={`flex-1 py-4 rounded-2xl flex items-center justify-center gap-3 font-bold text-lg transition-all active:scale-95 ${
                isPlaying 
                ? "bg-white text-black hover:bg-gray-200" 
                : "bg-orange-500 text-black hover:bg-orange-400 disabled:opacity-50 disabled:cursor-not-allowed"
              }`}
            >
              {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
              {isPlaying ? "PAUSE" : "GENERATE SPEECH"}
            </button>

            <button
              onClick={handleDownload}
              disabled={isDownloading || !text}
              className="px-6 py-4 rounded-2xl bg-[#1a1a1a] border border-white/10 hover:border-orange-500/50 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed group"
              title="Download as MP3"
            >
              <Download size={20} className={isDownloading ? "animate-bounce text-orange-500" : "group-hover:text-orange-500"} />
              <span className="hidden md:inline">{isDownloading ? "PREPARING..." : "DOWNLOAD"}</span>
            </button>
            
            <button
              onClick={handleStop}
              className="px-6 py-4 rounded-2xl bg-[#141414] border border-white/10 hover:bg-white/5 transition-all active:scale-95"
            >
              <RotateCcw size={24} />
            </button>
          </div>
        </div>

        {/* Controls Section */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-[#141414] rounded-3xl p-6 border border-white/5">
            <div className="flex items-center gap-2 mb-6">
              <Settings2 size={18} className="text-orange-500" />
              <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest">Voice Settings</h2>
            </div>

            <div className="space-y-8">
              <div>
                <label className="block text-xs text-gray-500 mb-3 uppercase tracking-wider">Select Voice</label>
                <select
                  value={selectedVoice}
                  onChange={(e) => setSelectedVoice(e.target.value)}
                  className="w-full bg-black border border-white/10 rounded-xl p-3 text-sm focus:outline-none focus:border-orange-500 transition-colors"
                >
                  {voices.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name} ({v.lang}){v.gender}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-orange-500/5 border border-orange-500/20 rounded-xl">
                <p className="text-[10px] text-orange-400 leading-relaxed">
                  <strong>Note:</strong> Browser preview supports Male/Female voices. Downloads currently use a high-quality default voice for the selected language.
                </p>
              </div>

              <div>
                <div className="flex justify-between mb-3">
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Speed</label>
                  <span className="text-xs text-orange-500">{rate}x</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={rate}
                  onChange={(e) => setRate(parseFloat(e.target.value))}
                  className="w-full h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-orange-500"
                />
              </div>

              <div>
                <div className="flex justify-between mb-3">
                  <label className="text-xs text-gray-500 uppercase tracking-wider">Pitch</label>
                  <span className="text-xs text-orange-500">{pitch}</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={pitch}
                  onChange={(e) => setPitch(parseFloat(e.target.value))}
                  className="w-full h-1 bg-gray-800 rounded-lg appearance-none cursor-pointer accent-orange-500"
                />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-orange-500/20 to-transparent rounded-3xl p-6 border border-orange-500/10">
            <h3 className="text-lg font-bold mb-2">Pro Tip</h3>
            <p className="text-sm text-gray-400 leading-relaxed">
              Adjust the rate and pitch to create more natural sounding voices. Different browsers provide different voice engines.
            </p>
          </div>

          <div className="bg-[#141414] rounded-3xl p-6 border border-white/5">
            <div className="flex items-center gap-2 mb-6">
              <RotateCcw size={18} className="text-orange-500" />
              <h2 className="text-sm font-medium text-gray-400 uppercase tracking-widest">Recent History</h2>
            </div>
            <div className="space-y-4 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
              {history.length === 0 ? (
                <p className="text-xs text-gray-600 italic">No history yet</p>
              ) : (
                history.map((item) => (
                  <div 
                    key={item._id} 
                    onClick={() => setText(item.text)}
                    className="p-3 rounded-xl bg-black/40 border border-white/5 hover:border-orange-500/30 cursor-pointer transition-all group"
                  >
                    <p className="text-xs text-gray-300 line-clamp-2 mb-2 group-hover:text-white transition-colors">
                      {item.text}
                    </p>
                    <div className="flex justify-between items-center text-[10px] text-gray-600 uppercase tracking-tighter">
                      <span>{item.voice.split(' ')[0]}</span>
                      <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl mx-auto mt-12 pt-8 border-t border-white/5 text-center text-gray-600 text-xs uppercase tracking-[0.2em]">
        VoxGen Engine v1.0 • Built for Performance
      </footer>
    </div>
  );
}
