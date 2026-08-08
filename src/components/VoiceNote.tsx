import { useEffect, useRef, useState } from "react";
import { Mic, Play, Pause, Trash2, Check, X, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { transcribeAudio } from "@/lib/ai.functions";

type Props = {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onAudioChange?: (blob: Blob | null) => void;
  placeholder?: string;
};

type SR = any;
const BAR_COUNT = 32;

export function VoiceNote({ label, value, onChange, onAudioChange, placeholder }: Props) {
  const [open, setOpen] = useState(false);
  const [recording, setRecording] = useState(false);
  const [liveText, setLiveText] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bars, setBars] = useState<number[]>(() => Array(BAR_COUNT).fill(0));

  const recognitionRef = useRef<SR | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const finalRef = useRef<string>("");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopPromiseRef = useRef<Promise<void> | null>(null);

  const cleanup = () => {
    try {
      recognitionRef.current?.stop?.();
    } catch {}
    recognitionRef.current = null;
    if (mediaRecRef.current && mediaRecRef.current.state === "recording") {
      try {
        mediaRecRef.current.stop();
      } catch {}
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setBars(Array(BAR_COUNT).fill(0));
  };

  useEffect(() => () => cleanup(), []);

  const pickMime = () => {
    const MR: any = (window as any).MediaRecorder;
    if (!MR || !MR.isTypeSupported) return "";
    // Prefer MP4/AAC: it plays back everywhere (iOS/Safari cannot play webm).
    const candidates = [
      "audio/mp4;codecs=mp4a.40.2",
      "audio/mp4",
      "audio/aac",
      "audio/webm;codecs=opus",
      "audio/webm",
    ];
    for (const c of candidates) if (MR.isTypeSupported(c)) return c;
    return "";
  };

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
      const mime = pickMime();
      const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      mr.ondataavailable = (e) => e.data && e.data.size && chunksRef.current.push(e.data);
      stopPromiseRef.current = new Promise<void>((resolve) => {
        mr.onstop = () => {
          if (chunksRef.current.length) {
            const blob = new Blob(chunksRef.current, { type: mr.mimeType || mime || "audio/webm" });
            setAudioUrl((prev) => {
              if (prev) URL.revokeObjectURL(prev);
              return URL.createObjectURL(blob);
            });
            onAudioChange?.(blob);
          }
          resolve();
        };
      });
      // request a chunk every 250ms so data is flushed continuously
      mr.start(250);
      mediaRecRef.current = mr;
    } catch {
      setError("Recording not possible");
    }

    // smooth scrolling waveform (Lovable-style)
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      if (ctx.state === "suspended") await ctx.resume();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.65;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      const queue: number[] = new Array(BAR_COUNT).fill(0);
      let smoothed = 0;
      let last = 0;
      let noiseFloor = 0.006;
      const tick = (t: number) => {
        rafRef.current = requestAnimationFrame(tick);
        // throttle to ~30fps for cleanliness
        if (t - last < 55) return;
        last = t;
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / buf.length);
        // Adaptive noise floor + high sensitivity so mobile mics visibly react.
        if (rms < noiseFloor * 1.8) noiseFloor = noiseFloor * 0.96 + rms * 0.04;
        const signal = Math.max(0, rms - noiseFloor * 0.9);
        const boosted = Math.min(1, signal * 22);
        const eased = Math.pow(boosted, 0.55);
        smoothed = smoothed * 0.28 + eased * 0.72;
        queue.shift();
        queue.push(smoothed);
        setBars([...queue]);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {}

    // Note: we intentionally skip the browser SpeechRecognition API here
    // because it's locked to a single language. Final transcription is done
    // server-side with Gemini, which auto-detects any spoken language
    // (Deutsch, English, Français, Español, …) and returns the text in
    // that same language.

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

  const transcribe = useServerFn(transcribeAudio);
  const [transcribing, setTranscribing] = useState(false);

  const blobToBase64 = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => {
        const s = String(r.result);
        resolve(s.slice(s.indexOf(",") + 1));
      };
      r.onerror = reject;
      r.readAsDataURL(blob);
    });

  const confirm = async () => {
    if (recording) stopRecording();
    // wait for MediaRecorder to actually flush its data
    if (stopPromiseRef.current) {
      try {
        await stopPromiseRef.current;
      } catch {}
    } else {
      await new Promise((r) => setTimeout(r, 250));
    }

    let text = "";

    // Always transcribe server-side for accurate, language-aware output
    if (chunksRef.current.length) {
      try {
        setTranscribing(true);
        const mime = mediaRecRef.current?.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        const b64 = await blobToBase64(blob);
        const result = await transcribe({ data: { audioBase64: b64, mime } });
        text = (result?.text ?? "").trim();
      } catch (e: any) {
        setError(e?.message ?? "Transcription failed");
        setTranscribing(false);
        return;
      } finally {
        setTranscribing(false);
      }
    }

    // Fallback to any live recognition text if server returned nothing
    if (!text) text = (liveText || finalRef.current).trim();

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

  const [playError, setPlayError] = useState(false);

  const togglePlay = async () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) {
      a.pause();
      return;
    }
    try {
      setPlayError(false);
      await a.play();
    } catch {
      setPlayError(true);
    }
  };

  const clearAudio = () => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setPlaying(false);
    onAudioChange?.(null);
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
          aria-label="Record voice note"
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
          <div className="flex-1 text-xs text-muted-foreground">
            {playError ? "Playback not supported" : "Voice note saved"}
          </div>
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
            preload="auto"
            playsInline
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
            onError={() => setPlayError(true)}
            className="hidden"
          />

        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-background/70 backdrop-blur-md animate-fade-in">
          <div
            className="w-full max-w-md rounded-t-3xl border-t border-border bg-card p-6 shadow-2xl"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 1.5rem)" }}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="text-sm font-semibold">Record {label}</div>
              <button
                onClick={cancel}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* reactive waveform */}
            <div className="flex h-20 items-center justify-center gap-[3px] px-2">
              {bars.map((v, i) => {
                const h = Math.max(3, v * 64);
                const active = v > 0.04;
                return (
                  <span
                    key={i}
                    className={`w-1 rounded-full ${active ? "bg-primary" : "bg-muted-foreground/25"}`}
                    style={{
                      height: `${h}px`,
                      transition:
                        "height 120ms cubic-bezier(0.4, 0, 0.2, 1), background-color 200ms",
                      opacity: active ? 0.6 + (i / bars.length) * 0.4 : 1,
                    }}
                  />
                );
              })}
            </div>

            <div className="mt-4 min-h-[60px] rounded-2xl bg-secondary/50 p-3 text-sm leading-relaxed">
              {liveText ? (
                liveText
              ) : recording ? (
                <span className="text-muted-foreground">Speak now…</span>
              ) : (
                <span className="text-muted-foreground">Tap Start to speak</span>
              )}
            </div>

            {error && <p className="mt-2 text-xs text-destructive">{error}</p>}

            <div className="mt-5 grid grid-cols-3 gap-2">
              <button
                onClick={cancel}
                className="rounded-2xl bg-secondary py-3 text-sm font-semibold active:scale-95"
              >
                Cancel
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
                disabled={transcribing}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-success py-3 text-sm font-semibold text-success-foreground active:scale-95 disabled:opacity-60"
              >
                {transcribing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Transcribing…
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" /> Done
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
