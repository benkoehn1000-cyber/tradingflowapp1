import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useServerFn } from "@tanstack/react-start";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus,
  Search,
  Mic,
  Square,
  Play,
  Pause,
  Trash2,
  X,
  Pin,
  PinOff,
  LayoutGrid,
  List as ListIcon,
  Check,
  NotebookPen,
  Loader2,
  Star,
  Hash,
} from "lucide-react";
import { transcribeAudio } from "@/lib/ai.functions";
import { haptic } from "@/hooks/use-haptics";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/notes")({
  component: NotesPage,
});

// ---------- Types ----------
type NoteColor = "default" | "amber" | "rose" | "sky" | "emerald" | "violet";

type Note = {
  id: string;
  title: string;
  content: string;
  color: NoteColor;
  pinned: boolean;
  audio?: string | null;
  createdAt: number;
  updatedAt: number;
};

// ---------- Storage ----------
const NOTES_KEY = "tj_notes_v1";

function loadNotes(): Note[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Note[];
  } catch {
    return [];
  }
}

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

// Extract #hashtags from title + content
const TAG_RE = /(?:^|\s)#([\p{L}\p{N}_-]{1,32})/gu;
function extractTags(n: Note): string[] {
  const set = new Set<string>();
  const src = `${n.title}\n${n.content}`;
  for (const m of src.matchAll(TAG_RE)) set.add(m[1].toLowerCase());
  return [...set];
}

const COLOR_STYLES: Record<
  NoteColor,
  { swatch: string; bar: string; chip: string; glow: string; ring: string }
> = {
  default: {
    swatch: "bg-secondary",
    bar: "bg-border",
    chip: "bg-secondary text-muted-foreground",
    glow: "",
    ring: "ring-border/60",
  },
  emerald: {
    swatch: "bg-primary",
    bar: "bg-primary",
    chip: "bg-primary/20 text-primary",
    glow: "from-primary/15",
    ring: "ring-primary/40",
  },
  sky: {
    swatch: "bg-accent",
    bar: "bg-accent",
    chip: "bg-accent/20 text-accent",
    glow: "from-accent/15",
    ring: "ring-accent/40",
  },
  amber: {
    swatch: "bg-warning",
    bar: "bg-warning",
    chip: "bg-warning/20 text-warning",
    glow: "from-warning/15",
    ring: "ring-warning/40",
  },
  rose: {
    swatch: "bg-destructive",
    bar: "bg-destructive",
    chip: "bg-destructive/20 text-destructive",
    glow: "from-destructive/15",
    ring: "ring-destructive/40",
  },
  violet: {
    swatch: "bg-[oklch(0.7_0.15_300)]",
    bar: "bg-[oklch(0.7_0.15_300)]",
    chip: "bg-[oklch(0.7_0.15_300)]/20 text-[oklch(0.8_0.15_300)]",
    glow: "from-[oklch(0.7_0.15_300)]/15",
    ring: "ring-[oklch(0.7_0.15_300)]/40",
  },
};
const COLORS: NoteColor[] = ["default", "emerald", "sky", "amber", "rose", "violet"];

// ---------- Page ----------
function NotesPage() {
  const { t } = useTranslation();
  const [notes, setNotes] = useState<Note[]>([]);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "pinned">("all");
  const [view, setView] = useState<"cards" | "list">("cards");
  const [editing, setEditing] = useState<Note | null>(null);

  useEffect(() => {
    setNotes(loadNotes());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
    } catch {}
  }, [notes, ready]);

  const openNew = () => {
    haptic("selection");
    const now = Date.now();
    setEditing({
      id: uid(),
      title: "",
      content: "",
      color: "default",
      pinned: false,
      audio: null,
      createdAt: now,
      updatedAt: now,
    });
  };

  // Listen for global "open-new-note" (from FAB menu)
  useEffect(() => {
    const h = () => openNew();
    window.addEventListener("open-new-note", h);
    return () => window.removeEventListener("open-new-note", h);
  }, []);

  // All hashtags across all notes
  const allTags = useMemo(() => {
    const map = new Map<string, number>();
    for (const n of notes) for (const t of extractTags(n)) map.set(t, (map.get(t) ?? 0) + 1);
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20);
  }, [notes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const tagQ = q.startsWith("#") ? q.slice(1).replace(/^#+/, "") : "";
    return notes
      .filter((n) => {
        if (filter === "pinned" && !n.pinned) return false;
        if (!q) return true;
        if (tagQ) {
          return extractTags(n).some((t) => t.startsWith(tagQ));
        }
        return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, query, filter]);

  const saveNote = (n: Note) => {
    setNotes((prev) => {
      const idx = prev.findIndex((x) => x.id === n.id);
      const updated = { ...n, updatedAt: Date.now() };
      if (idx === -1) return [updated, ...prev];
      const copy = prev.slice();
      copy[idx] = updated;
      return copy;
    });
  };

  const deleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    haptic("selection");
    toast.success("Notiz gelöscht");
  };

  const togglePin = (id: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, pinned: !n.pinned, updatedAt: Date.now() } : n)),
    );
    haptic("selection");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pt-safe pb-32 md:px-8 md:pt-10">
      {/* Header */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            {t("nav.notes", { defaultValue: "Notizen" })}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight md:text-4xl">
            <span className="text-gradient">Notizen</span>
          </h1>
        </div>
        <button
          onClick={() => setView((v) => (v === "cards" ? "list" : "cards"))}
          className="glass flex h-10 w-10 items-center justify-center rounded-2xl text-muted-foreground transition hover:text-foreground"
          aria-label="Ansicht wechseln"
        >
          {view === "cards" ? <ListIcon className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
        </button>
      </div>

      {/* Search */}
      <div className="mt-6 flex items-center gap-2">
        <div className="glass relative flex-1 rounded-2xl">
          {query.startsWith("#") ? (
            <Hash className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" />
          ) : (
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          )}
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Suchen — oder #tag eingeben"
            className="w-full rounded-2xl bg-transparent py-3 pl-11 pr-4 text-sm outline-none placeholder:text-muted-foreground"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground"
              aria-label="Löschen"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filter pills + tag cloud */}
      <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-none">
        <FilterPill
          label="Alle"
          count={notes.length}
          active={filter === "all" && !query}
          onClick={() => {
            setFilter("all");
            setQuery("");
          }}
        />
        <FilterPill
          label="Angepinnt"
          icon={<Star className="h-3.5 w-3.5" />}
          count={notes.filter((n) => n.pinned).length}
          active={filter === "pinned"}
          onClick={() => {
            setFilter("pinned");
            setQuery("");
          }}
        />
        {allTags.map(([tag, count]) => {
          const active = query.toLowerCase() === `#${tag}`;
          return (
            <button
              key={tag}
              onClick={() => {
                setFilter("all");
                setQuery(`#${tag}`);
              }}
              className={cn(
                "shrink-0 flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-all",
                active
                  ? "bg-primary text-primary-foreground shadow-[0_0_20px_rgba(0,212,165,0.25)]"
                  : "glass text-muted-foreground hover:text-foreground",
              )}
            >
              <Hash className="h-3 w-3" />
              {tag}
              <span
                className={cn(
                  "ml-0.5 rounded-full px-1.5 text-[10px]",
                  active ? "bg-primary-foreground/20" : "bg-background/40",
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* List/Grid */}
      <div className="mt-6">
        {filtered.length === 0 ? (
          <EmptyState onCreate={openNew} hasNotes={notes.length > 0} query={query} />
        ) : view === "cards" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {filtered.map((n) => (
                <motion.div
                  key={n.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -8 }}
                  transition={{ type: "spring", stiffness: 260, damping: 26 }}
                >
                  <NoteCard
                    note={n}
                    onOpen={() => setEditing(n)}
                    onPin={() => togglePin(n.id)}
                    onDelete={() => deleteNote(n.id)}
                    onTagClick={(tag) => setQuery(`#${tag}`)}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <AnimatePresence mode="popLayout">
              {filtered.map((n) => (
                <motion.div
                  key={n.id}
                  layout
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  transition={{ type: "spring", stiffness: 260, damping: 26 }}
                >
                  <NoteRow
                    note={n}
                    onOpen={() => setEditing(n)}
                    onPin={() => togglePin(n.id)}
                    onDelete={() => deleteNote(n.id)}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Editor */}
      <AnimatePresence>
        {editing && (
          <NoteEditor
            key={editing.id}
            note={editing}
            onClose={() => setEditing(null)}
            onSave={(n) => {
              saveNote(n);
            }}
            onDelete={() => {
              deleteNote(editing.id);
              setEditing(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------- Filter Pill ----------
function FilterPill({
  label,
  count,
  active,
  onClick,
  icon,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "shrink-0 flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
        active
          ? "bg-primary text-primary-foreground shadow-[0_0_20px_rgba(0,212,165,0.25)]"
          : "glass text-muted-foreground hover:text-foreground",
      )}
    >
      {icon}
      {label}
      <span
        className={cn(
          "ml-1 rounded-full px-1.5 text-[10px]",
          active ? "bg-primary-foreground/20" : "bg-background/40",
        )}
      >
        {count}
      </span>
    </button>
  );
}

// ---------- Rich content renderer (highlights #tags) ----------
function renderContent(text: string, onTagClick?: (tag: string) => void) {
  const parts: React.ReactNode[] = [];
  let i = 0;
  const re = /(^|\s)#([\p{L}\p{N}_-]{1,32})/gu;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = re.exec(text))) {
    const start = m.index + m[1].length;
    if (start > i) parts.push(text.slice(i, start));
    const tag = m[2];
    parts.push(
      <button
        key={key++}
        onClick={
          onTagClick
            ? (e) => {
                e.stopPropagation();
                onTagClick(tag.toLowerCase());
              }
            : undefined
        }
        className="font-semibold text-primary hover:underline"
        type="button"
      >
        #{tag}
      </button>,
    );
    i = start + 1 + tag.length;
  }
  if (i < text.length) parts.push(text.slice(i));
  return parts;
}

// ---------- Note Card ----------
function NoteCard({
  note,
  onOpen,
  onPin,
  onDelete,
  onTagClick,
}: {
  note: Note;
  onOpen: () => void;
  onPin: () => void;
  onDelete: () => void;
  onTagClick: (tag: string) => void;
}) {
  const style = COLOR_STYLES[note.color];
  return (
    <div
      onClick={onOpen}
      className={cn(
        "group relative flex h-full cursor-pointer flex-col gap-3 overflow-hidden rounded-3xl border border-border/40 bg-card/60 p-4 backdrop-blur-xl transition-all",
        "hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_10px_40px_-15px_rgba(0,212,165,0.25)]",
      )}
    >
      {note.color !== "default" && (
        <div
          className={cn(
            "pointer-events-none absolute inset-0 -z-0 bg-gradient-to-br to-transparent opacity-70",
            style.glow,
          )}
        />
      )}
      <div className="relative flex items-start justify-between gap-2">
        <h3 className="line-clamp-2 flex-1 text-[15px] font-semibold tracking-tight">
          {note.title || <span className="text-muted-foreground">Ohne Titel</span>}
        </h3>
        <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPin();
            }}
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="Anpinnen"
          >
            {note.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            aria-label="Löschen"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
        {note.pinned && (
          <div className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow group-hover:hidden">
            <Pin className="h-3 w-3" fill="currentColor" />
          </div>
        )}
      </div>
      <p className="relative line-clamp-4 flex-1 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
        {note.content ? (
          renderContent(note.content, onTagClick)
        ) : (
          <span className="italic">Leere Notiz</span>
        )}
      </p>
      {note.audio && (
        <div className="relative flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              "flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium",
              style.chip,
            )}
          >
            <Mic className="h-2.5 w-2.5" /> Audio
          </span>
        </div>
      )}
      <div className="relative flex items-center justify-between text-[10px] text-muted-foreground">
        <span>{formatDate(note.updatedAt)}</span>
      </div>
    </div>
  );
}

// ---------- Note Row ----------
function NoteRow({
  note,
  onOpen,
  onPin,
  onDelete,
}: {
  note: Note;
  onOpen: () => void;
  onPin: () => void;
  onDelete: () => void;
}) {
  const style = COLOR_STYLES[note.color];
  return (
    <div
      onClick={onOpen}
      className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-border/40 bg-card/50 p-3 backdrop-blur-xl transition-all hover:border-primary/30"
    >
      <div className={cn("h-10 w-1 shrink-0 rounded-full", style.bar)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {note.pinned && <Pin className="h-3 w-3 shrink-0 text-primary" fill="currentColor" />}
          <h3 className="truncate text-sm font-semibold">{note.title || "Ohne Titel"}</h3>
        </div>
        <p className="line-clamp-1 text-xs text-muted-foreground">
          {note.content || "Leere Notiz"}
        </p>
      </div>
      <span className="hidden text-[10px] text-muted-foreground md:inline">
        {formatDate(note.updatedAt)}
      </span>
      <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          onClick={(e) => {
            e.stopPropagation();
            onPin();
          }}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"
          aria-label="Anpinnen"
        >
          {note.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          aria-label="Löschen"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

// ---------- Empty ----------
function EmptyState({
  onCreate,
  hasNotes,
  query,
}: {
  onCreate: () => void;
  hasNotes: boolean;
  query: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass mx-auto mt-8 flex max-w-md flex-col items-center gap-4 rounded-3xl p-8 text-center"
    >
      <div className="relative">
        <div className="absolute inset-0 -z-10 rounded-full bg-primary/20 blur-2xl" />
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-primary/30 to-accent/20 text-primary ring-1 ring-primary/30">
          <NotebookPen className="h-9 w-9" strokeWidth={1.75} />
        </div>
      </div>
      <div>
        <h2 className="text-lg font-bold tracking-tight">
          {hasNotes ? (query ? "Nichts gefunden" : "Keine Notizen hier") : "Deine erste Notiz"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {hasNotes
            ? "Passe deine Suche an oder erstelle eine neue Notiz über den ＋ Button unten."
            : "Tippe auf ＋ unten, um eine Idee aufzuschreiben — oder sie einzusprechen."}
        </p>
      </div>
      <button
        onClick={onCreate}
        className="mt-2 flex items-center gap-2 rounded-2xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground glow transition active:scale-95"
      >
        <Plus className="h-4 w-4" strokeWidth={2.75} />
        Notiz erstellen
      </button>
    </motion.div>
  );
}

// ---------- Editor ----------
function NoteEditor({
  note,
  onClose,
  onSave,
  onDelete,
}: {
  note: Note;
  onClose: () => void;
  onSave: (n: Note) => void;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState<Note>(note);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [bars, setBars] = useState<number[]>(() => new Array(28).fill(0));
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const stopPromiseRef = useRef<Promise<void> | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transcribe = useServerFn(transcribeAudio);

  useEffect(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      if (draft.title.trim() || draft.content.trim() || draft.audio) {
        onSave(draft);
      }
    }, 600);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  useEffect(() => () => cleanupMic(), []);

  const cleanupMic = () => {
    try {
      if (mediaRecRef.current?.state === "recording") mediaRecRef.current.stop();
    } catch {}
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setBars(new Array(28).fill(0));
  };

  const pickMime = () => {
    const MR: any = (window as any).MediaRecorder;
    if (!MR || !MR.isTypeSupported) return "";
    for (const c of [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4;codecs=mp4a.40.2",
      "audio/mp4",
    ]) {
      if (MR.isTypeSupported(c)) return c;
    }
    return "";
  };

  const startRecording = async () => {
    chunksRef.current = [];
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error("Mikrofonzugriff verweigert");
      return;
    }
    streamRef.current = stream;

    const mime = pickMime();
    const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    mr.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
    stopPromiseRef.current = new Promise<void>((resolve) => {
      mr.onstop = () => resolve();
    });
    mr.start(250);
    mediaRecRef.current = mr;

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
      const queue: number[] = new Array(28).fill(0);
      let smoothed = 0,
        last = 0,
        noiseFloor = 0.006;
      const tick = (ts: number) => {
        rafRef.current = requestAnimationFrame(tick);
        if (ts - last < 55) return;
        last = ts;
        analyser.getByteTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / buf.length);
        if (rms < noiseFloor * 1.8) noiseFloor = noiseFloor * 0.96 + rms * 0.04;
        const signal = Math.max(0, rms - noiseFloor * 0.9);
        const boosted = Math.min(1, signal * 22);
        smoothed = smoothed * 0.28 + Math.pow(boosted, 0.55) * 0.72;
        queue.shift();
        queue.push(smoothed);
        setBars([...queue]);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {}
    setRecording(true);
    haptic("selection");
  };

  const blobToDataUrl = (blob: Blob) =>
    new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(blob);
    });

  const stopAndTranscribe = async (keepAudio: boolean) => {
    if (!recording) return;
    try {
      mediaRecRef.current?.stop();
    } catch {}
    if (stopPromiseRef.current) {
      try {
        await stopPromiseRef.current;
      } catch {}
    }
    setRecording(false);
    if (!chunksRef.current.length) {
      cleanupMic();
      return;
    }
    const mime = mediaRecRef.current?.mimeType || "audio/webm";
    const blob = new Blob(chunksRef.current, { type: mime });
    cleanupMic();

    let audioData: string | null = null;
    if (keepAudio) {
      try {
        audioData = await blobToDataUrl(blob);
      } catch {}
    }

    setTranscribing(true);
    try {
      const dataUrl = await blobToDataUrl(blob);
      const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      const result = await transcribe({ data: { audioBase64: b64, mime } });
      const text = (result?.text ?? "").trim();
      setDraft((d) => ({
        ...d,
        content: d.content ? d.content.trimEnd() + "\n\n" + text : text,
        audio: audioData ?? d.audio ?? null,
      }));
      haptic("selection");
    } catch (e: any) {
      toast.error(e?.message ?? "Transkription fehlgeschlagen");
      if (audioData) setDraft((d) => ({ ...d, audio: audioData }));
    } finally {
      setTranscribing(false);
    }
  };

  const cancelRecording = () => {
    try {
      mediaRecRef.current?.stop();
    } catch {}
    cleanupMic();
    setRecording(false);
    chunksRef.current = [];
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (playing) audioRef.current.pause();
    else audioRef.current.play();
  };

  // Auto-list: on Enter, if the current line starts with "N. " or "- " continue it
  const handleContentKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    const ta = e.currentTarget;
    const val = ta.value;
    const pos = ta.selectionStart ?? 0;
    const lineStart = val.lastIndexOf("\n", pos - 1) + 1;
    const line = val.slice(lineStart, pos);

    // Numbered list "1. text"
    const numMatch = line.match(/^(\s*)(\d+)\.\s(.*)$/);
    if (numMatch) {
      const [, indent, numStr, rest] = numMatch;
      if (!rest.trim()) {
        // Empty item → break out of list
        e.preventDefault();
        const newVal = val.slice(0, lineStart) + val.slice(pos);
        setDraft((d) => ({ ...d, content: newVal }));
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = lineStart;
        });
        return;
      }
      e.preventDefault();
      const next = `\n${indent}${Number(numStr) + 1}. `;
      const newVal = val.slice(0, pos) + next + val.slice(pos);
      setDraft((d) => ({ ...d, content: newVal }));
      requestAnimationFrame(() => {
        const p = pos + next.length;
        ta.selectionStart = ta.selectionEnd = p;
      });
      return;
    }

    // Bullet list "- text"
    const bulletMatch = line.match(/^(\s*)([-•])\s(.*)$/);
    if (bulletMatch) {
      const [, indent, bullet, rest] = bulletMatch;
      if (!rest.trim()) {
        e.preventDefault();
        const newVal = val.slice(0, lineStart) + val.slice(pos);
        setDraft((d) => ({ ...d, content: newVal }));
        requestAnimationFrame(() => {
          ta.selectionStart = ta.selectionEnd = lineStart;
        });
        return;
      }
      e.preventDefault();
      const next = `\n${indent}${bullet} `;
      const newVal = val.slice(0, pos) + next + val.slice(pos);
      setDraft((d) => ({ ...d, content: newVal }));
      requestAnimationFrame(() => {
        const p = pos + next.length;
        ta.selectionStart = ta.selectionEnd = p;
      });
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-background/70 backdrop-blur-md md:items-center"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 40, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 30, opacity: 0, scale: 0.98 }}
        transition={{ type: "spring", stiffness: 280, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-strong relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-border/40 shadow-2xl md:rounded-3xl"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/30 px-5 py-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDraft((d) => ({ ...d, pinned: !d.pinned }))}
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-full transition",
                draft.pinned
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-muted-foreground hover:text-foreground",
              )}
              aria-label="Anpinnen"
            >
              <Pin className="h-4 w-4" fill={draft.pinned ? "currentColor" : "none"} />
            </button>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
              {new Date(draft.createdAt).toLocaleDateString()} ·{" "}
              {new Date(draft.updatedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onDelete}
              className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              aria-label="Löschen"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-muted-foreground hover:text-foreground"
              aria-label="Schließen"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <input
            value={draft.title}
            onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
            placeholder="Titel"
            className="w-full bg-transparent text-2xl font-bold tracking-tight outline-none placeholder:text-muted-foreground/50"
          />
          <textarea
            ref={textareaRef}
            value={draft.content}
            onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
            onKeyDown={handleContentKeyDown}
            placeholder={
              "Schreibe etwas… oder nimm es per Sprache auf.\n\nTipp: #tag für Kategorien · 1. für nummerierte Listen · - für Aufzählungen"
            }
            rows={10}
            className="mt-3 min-h-[240px] w-full resize-none bg-transparent text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground/50"
          />

          {draft.audio && (
            <div className="mt-3 flex items-center gap-2 rounded-2xl bg-secondary/60 p-2">
              <button
                type="button"
                onClick={togglePlay}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground active:scale-95"
              >
                {playing ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 translate-x-0.5" />
                )}
              </button>
              <div className="flex-1 text-xs text-muted-foreground">Sprachaufnahme gespeichert</div>
              <button
                type="button"
                onClick={() => setDraft((d) => ({ ...d, audio: null }))}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-background/60 text-muted-foreground active:scale-95"
                aria-label="Audio löschen"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <audio
                ref={audioRef}
                src={draft.audio}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onEnded={() => setPlaying(false)}
                className="hidden"
              />
            </div>
          )}

          {/* Colors */}
          <div className="mt-5">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Farbe</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {COLORS.map((c) => {
                const style = COLOR_STYLES[c];
                const active = draft.color === c;
                return (
                  <button
                    key={c}
                    onClick={() => setDraft((d) => ({ ...d, color: c }))}
                    className={cn(
                      "h-8 w-8 rounded-full ring-2 transition-all flex items-center justify-center text-primary-foreground",
                      style.swatch,
                      active ? "ring-foreground scale-110" : "ring-transparent hover:scale-105",
                    )}
                    aria-label={c}
                  >
                    {active && <Check className="h-4 w-4" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Recording bar */}
        <div className="border-t border-border/30 bg-background/60 px-5 py-4 backdrop-blur-xl">
          {recording ? (
            <div className="flex items-center gap-3">
              <div className="flex h-12 flex-1 items-center justify-center gap-[3px] rounded-2xl bg-secondary/50 px-3">
                {bars.map((v, i) => {
                  const h = Math.max(3, v * 36);
                  const active = v > 0.04;
                  return (
                    <span
                      key={i}
                      className={cn(
                        "w-1 rounded-full transition-colors",
                        active ? "bg-primary" : "bg-muted-foreground/30",
                      )}
                      style={{
                        height: `${h}px`,
                        transition: "height 120ms cubic-bezier(0.4,0,0.2,1)",
                      }}
                    />
                  );
                })}
              </div>
              <button
                onClick={cancelRecording}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground active:scale-95"
                aria-label="Abbrechen"
              >
                <X className="h-4 w-4" />
              </button>
              <button
                onClick={() => stopAndTranscribe(true)}
                className="flex h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground glow active:scale-95"
              >
                <Square className="h-3.5 w-3.5" fill="currentColor" />
                Stop
              </button>
            </div>
          ) : transcribing ? (
            <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              Wird transkribiert…
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <div className="flex-1 text-xs text-muted-foreground">
                Automatisches Speichern aktiv
              </div>
              <motion.button
                onClick={startRecording}
                whileTap={{ scale: 0.92 }}
                className="relative flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_10px_30px_-8px_rgba(0,212,165,0.6)]"
                aria-label="Aufnahme starten"
              >
                <motion.span
                  className="absolute inset-0 rounded-full bg-primary/50"
                  animate={{ scale: [1, 1.35, 1], opacity: [0.5, 0, 0.5] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
                />
                <Mic className="relative h-6 w-6" strokeWidth={2.5} />
              </motion.button>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

// ---------- utils ----------
function formatDate(ts: number) {
  const d = new Date(ts);
  const now = new Date();
  const diff = (now.getTime() - d.getTime()) / 1000;
  if (diff < 60) return "gerade eben";
  if (diff < 3600) return `vor ${Math.floor(diff / 60)} Min`;
  if (diff < 86400) return `vor ${Math.floor(diff / 3600)} Std`;
  if (diff < 604800) return `vor ${Math.floor(diff / 86400)} T`;
  return d.toLocaleDateString();
}
