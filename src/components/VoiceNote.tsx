import { useEffect, useRef, useState } from "react";
import { Mic, Square, Play, Pause, Trash2 } from "lucide-react";

type Props = {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
};

// minimal types for webkit speech rec
type SR = any;

export function VoiceNote({ label, value, onChange, placeholder }: Props) {
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [supported, setSupported] = useState(true);
  const recognitionRef = useRef<SR | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const baseRef = useRef<string>("");

  useEffect(() => {
    const W = window as any;
    const SRClass = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!SRClass) setSupported(false);
  }, []);

  const start = async () => {
    const W = window as any;
    const SRClass = W.SpeechRecognition || W.webkitSpeechRecognition;
    baseRef.current = value ? value.trim() + " " : "";

    // audio recording for playback
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      mr.start();
      mediaRecRef.current = mr;
    } catch {
      // mic denied — still try speech rec
    }

    if (SRClass) {
      const rec: SR = new SRClass();
      rec.lang = "de-DE";
      rec.continuous = true;
      rec.interimResults = true;
      let finalText = "";
      rec.onresult = (e: any) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript;
          if (e.results[i].isFinal) finalText += t + " ";
          else interim += t;
        }
        onChange(baseRef.current + finalText + interim);
      };
      rec.onend = () => setRecording(false);
      rec.onerror = () => setRecording(false);
      rec.start();
      recognitionRef.current = rec;
    }

    setRecording(true);
  };

  const stop = () => {
    recognitionRef.current?.stop?.();
    mediaRecRef.current?.state === "recording" && mediaRecRef.current?.stop();
    setRecording(false);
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
    <div>
      <div className="flex items-center justify-between">
        <label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</label>
        {supported ? (
          <button
            type="button"
            onClick={recording ? stop : start}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-all ${
              recording ? "bg-destructive text-destructive-foreground animate-pulse" : "bg-primary/15 text-primary"
            }`}
          >
            {recording ? <><Square className="h-3 w-3" /> Stop</> : <><Mic className="h-3 w-3" /> Sprechen</>}
          </button>
        ) : null}
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={3}
        className="mt-2 w-full rounded-2xl bg-secondary p-3.5 text-sm outline-none ring-primary/40 focus:ring-2"
      />
      {audioUrl && (
        <div className="mt-2 flex items-center gap-2 rounded-2xl bg-secondary/60 p-2">
          <button
            type="button"
            onClick={togglePlay}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground active:scale-95"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
          </button>
          <div className="flex-1 text-xs text-muted-foreground">Memo aufgenommen</div>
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
      {!supported && (
        <p className="mt-1 text-[10px] text-muted-foreground">Sprachsteuerung in diesem Browser nicht verfügbar</p>
      )}
    </div>
  );
}
