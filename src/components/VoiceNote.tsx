import { useEffect, useRef, useState } from "react";
import { Mic, Play, Pause, Trash2, Check, X } from "lucide-react";

type Props = {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
};

type SR = any;

export function VoiceNote({ label, value, onChange, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [liveText, setLiveText] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bars, setBars] = useState<number[]>(() => Array(28).fill(0));

  const recognitionRef = useRef<SR | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const finalRef = useRef<string>("");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const cleanup = () => {
    try { recognitionRef.current?.stop?.(); } catch {}
    recognitionRef.current = null;
    if (mediaRecRef.current && mediaRecRef.current.state === "recording") {
      try { mediaRecRef.current.stop(); } catch {}
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setBars(Array(28).fill(0));
  };

  useEffect(() => () => cleanup(), []);

  const startRecording = async () => {
    setError(null);
    setLiveText("");
    finalRef.current = "";
    chunksRef.current = [];

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e: any) {
      setError("Mikrofonzugriff verweigert");
      return;
    }
    streamRef.current = stream;

    // audio recording
    try {
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      mr.onstop = () => {
        if (chunksRef.current.length) {
          const blob = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
          setAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return URL.createObjectURL(blob);
          });
        }
      };
      mr.start();
      mediaRecRef.current = mr;
    } catch {
      setError("Aufnahme nicht möglich");
    }

    // frequency analyser for reactive waveform
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.7;
      src.connect(analyser);
      const freq = new Uint8Array(analyser.frequencyBinCount);
      const BAR_COUNT = 28;
      const smoothed = new Array(BAR_COUNT).fill(0);
      const tick = () => {
        analyser.getByteFrequencyData(freq);
        // use lower 2/3 of spectrum (voice band)
        const usable = Math.floor(freq.length * 0.66);
        const step = usable / BAR_COUNT;
        const next: number[] = [];
        for (let i = 0; i < BAR_COUNT; i++) {
          const start = Math.floor(i * step);
          const end = Math.floor((i + 1) * step) || start + 1;
          let sum = 0;
          for (let j = start; j < end; j++) sum += freq[j];
          const avg = sum / (end - start) / 255; // 0..1
          // gate noise floor
          const v = avg < 0.08 ? 0 : Math.min(1, (avg - 0.08) * 1.6);
          smoothed[i] = smoothed[i] * 0.55 + v * 0.45;
          next.push(smoothed[i]);
        }
        setBars(next);
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {}

    // speech recognition (optional)
    const W = window as any;
    const SRClass = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (SRClass) {
      try {
        const rec: SR = new SRClass();
        rec.lang = "de-DE";
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (e: any) => {
          let interim = "";
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const t = e.results[i][0].transcript;
            if (e.results[i].isFinal) finalRef.current += t + " ";
            else interim += t;
          }
          setLiveText(finalRef.current + interim);
        };
        rec.onerror = (e: any) => {
          if (e.error && e.error !== "no-speech" && e.error !== "aborted") {
            setError(`Spracherkennung: ${e.error}`);
          }
        };
        rec.start();
        recognitionRef.current = rec;
      } catch {}
    }

    setRecording(true);
  };

  const stopRecording = () => {
    cleanup();
    setRecording(false);
  };

  const cancel = () => {
    cleanup();
    setRecording(false);
    setLiveText("");
    finalRef.current = "";
    chunksRef.current = [];
    setOpen(false);
  };

  const confirm = () => {
    if (recording) stopRecording();
    const text = (liveText || finalRef.current).trim();
    if (text) {
      const base = value ? value.trim() + " " : "";
      onChange(base + text);
    }
    setLiveText("");
    finalRef.current = "";
    setOpen(false);
  };

  const openSheet = () => {
    setOpen(true);
    setTimeout(() => startRecording(), 100);
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (playing) audioRef.current.pause();
    else audioRef.current.play();
  };

  const clearAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setPlaying(false);
  };

  return (
    <div className="relative">
      <label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</label>
      <div className="relative mt-2">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          className="w-full rounded-2xl bg-secondary p-3.5 pb-12 text-sm outline-none ring-primary/40 focus:ring-2"
        />
        <button
          type="button"
          onClick={openSheet}
          aria-label="Sprachnachricht aufnehmen"
          className="absolute bottom-2 left-2 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg active:scale-95"
        >
          <Mic className="h-4 w-4" />
        </button>
      </div>

      {audioUrl && (
        <div className="mt-2 flex items-center gap-2 rounded-2xl bg-secondary/60 p-2">
          <button
            type="button"
            onClick={togglePlay}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground active:scale-95"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
          </button>
          <div className="flex-1 text-xs text-muted-foreground">Sprachnachricht gespeichert</div>
          <button
            type="button"
            onClick={clearAudio}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-background/60 text-muted-foreground active:scale-95"
          >
            <Trash2 className="h-4 w-4" />
          </button>
          <audio
            ref={audioRef}
            src={audioUrl}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            className="hidden"
          />
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/70 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md rounded-t-3xl border-t border-border bg-card p-6 pb-8 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="text-sm font-semibold">{label} aufnehmen</div>
              <button onClick={cancel} className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary">
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* live waveform/level */}
            <div className="flex h-24 items-center justify-center gap-1">
              {Array.from({ length: 24 }).map((_, i) => {
                const center = 12;
                const dist = Math.abs(i - center);
                const base = 8 + Math.max(0, 1 - dist / 14) * 40;
                const h = recording ? base + level * 50 * (0.5 + Math.random() * 0.5) : 6;
                return (
                  <span
                    key={i}
                    className={`w-1.5 rounded-full transition-all duration-100 ${recording ? "bg-primary" : "bg-muted"}`}
                    style={{ height: `${Math.min(80, h)}px` }}
                  />
                );
              })}
            </div>

            <div className="mt-4 min-h-[60px] rounded-2xl bg-secondary/50 p-3 text-sm leading-relaxed">
              {liveText ? (
                liveText
              ) : recording ? (
                <span className="text-muted-foreground">Sprich jetzt…</span>
              ) : (
                <span className="text-muted-foreground">Tippe Start, um zu sprechen</span>
              )}
            </div>

            {error && <p className="mt-2 text-xs text-destructive">{error}</p>}

            <div className="mt-5 grid grid-cols-3 gap-2">
              <button
                onClick={cancel}
                className="rounded-2xl bg-secondary py-3 text-sm font-semibold active:scale-95"
              >
                Abbrechen
              </button>
              {recording ? (
                <button
                  onClick={stopRecording}
                  className="col-span-1 flex items-center justify-center rounded-2xl bg-destructive py-3 text-sm font-semibold text-destructive-foreground active:scale-95"
                >
                  Stop
                </button>
              ) : (
                <button
                  onClick={startRecording}
                  className="col-span-1 flex items-center justify-center gap-1.5 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground active:scale-95"
                >
                  <Mic className="h-4 w-4" /> Start
                </button>
              )}
              <button
                onClick={confirm}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-success py-3 text-sm font-semibold text-success-foreground active:scale-95"
              >
                <Check className="h-4 w-4" /> Fertig
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
