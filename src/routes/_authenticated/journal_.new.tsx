import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { analyzeChart } from "@/lib/ai.functions";
import { toast } from "sonner";
import {
  ArrowLeft,
  Camera,
  ImageIcon,
  Loader2,
  Sparkles,
  Check,
  RotateCcw,
  Plus,
  X,
  AlertCircle,
} from "lucide-react";
import { VoiceNote } from "@/components/VoiceNote";
import { openPaywall, useSubscription } from "@/hooks/use-subscription";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ProjectBanner } from "@/components/ui/project-banner";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";
import { removeTruncatedWords } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/journal_/new")({ component: NewTradePage });

type Analysis = {
  chart_detected?: boolean;
  unreadable_reason?: string;
  asset?: string;
  direction?: "long" | "short";
  entry?: number;
  stop_loss?: number;
  take_profit?: number;
  rr?: number;
  confidence?: number;
  reasoning?: string;
};

type Stage = "capture" | "uploading" | "mark" | "analyzing" | "no_data" | "done";

const readBlobAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error(i18n.t("newTrade.imageReadFailed")));
    reader.readAsDataURL(blob);
  });

async function fileToAnalysisDataUrl(file: File) {
  try {
    const bitmap = await createImageBitmap(file, {
      imageOrientation: "from-image",
    } as ImageBitmapOptions);
    const maxEdge = 1400;
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82),
    );
    if (!blob) throw new Error(i18n.t("newTrade.imagePrepFailed"));
    return readBlobAsDataUrl(blob);
  } catch {
    const dataUrl = await readBlobAsDataUrl(file);
    if (dataUrl.length > 7_800_000) throw new Error(i18n.t("newTrade.imageTooLarge"));
    return dataUrl;
  }
}

async function createMarkedAnalysisDataUrl(
  imageDataUrl: string,
  lines: Array<{ pct: number; color: string; label: string }>,
) {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(i18n.t("newTrade.imageMarkFailed")));
    image.src = imageDataUrl;
  });
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return imageDataUrl;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const fontSize = Math.max(18, Math.round(canvas.width * 0.018));
  ctx.font = `700 ${fontSize}px sans-serif`;
  ctx.textBaseline = "middle";

  lines.forEach((line) => {
    const y = Math.max(2, Math.min(canvas.height - 2, (line.pct / 100) * canvas.height));
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.strokeStyle = line.color;
    ctx.lineWidth = Math.max(3, Math.round(canvas.height * 0.004));
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();

    const padding = Math.round(fontSize * 0.5);
    const labelWidth = Math.ceil(ctx.measureText(line.label).width + padding * 2);
    const labelHeight = Math.round(fontSize * 1.45);
    const labelX = Math.max(8, Math.round((canvas.width - labelWidth) / 2));
    const labelY = y > labelHeight + 10 ? y - labelHeight - 5 : y + 5;
    ctx.fillStyle = line.color;
    ctx.fillRect(labelX, labelY, labelWidth, labelHeight);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(line.label, labelX + padding, labelY + labelHeight / 2);
    ctx.restore();
  });

  return canvas.toDataURL("image/jpeg", 0.84);
}

async function uploadTradeChart(file: File, userId: string) {
  const ext =
    (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${userId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from("trade-charts")
    .upload(path, file, { contentType: file.type || "image/jpeg", upsert: true });
  if (upErr) {
    console.error("trade-charts upload failed", upErr);
    throw upErr;
  }
  const { data: signed, error: signErr } = await supabase.storage
    .from("trade-charts")
    .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (signErr || !signed) throw signErr ?? new Error("Failed to sign URL");
  return signed.signedUrl;
}

function signedPnl(n: number, outcome: "win" | "loss" | "breakeven" | null): number {
  if (!Number.isFinite(n)) return 0;
  if (outcome === "loss") return -Math.abs(n);
  if (outcome === "win") return Math.abs(n);
  if (outcome === "breakeven") return 0;
  return n;
}

function applyOutcomeSign(input: string, outcome: "win" | "loss" | "breakeven" | null): string {
  if (outcome === "breakeven") return "0";
  if (input === "" || input === "-") return input;
  const n = Number(input);
  if (Number.isNaN(n)) return input;
  if (outcome === "loss") return n > 0 ? `-${input.replace(/^-/, "")}` : input;
  if (outcome === "win") return n < 0 ? input.replace(/^-/, "") : input;
  return input;
}

function NewTradePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const analyze = useServerFn(analyzeChart);
  const { canAddTrade } = useSubscription();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<Stage>("capture");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [pendingDataUrl, setPendingDataUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [saving, setSaving] = useState(false);
  const [noDataReason, setNoDataReason] = useState<string | null>(null);
  const [skipChart, setSkipChart] = useState(false);

  // Marker line positions (0..100 % from top of image)
  const [entryPct, setEntryPct] = useState(50);
  const [slPct, setSlPct] = useState(75);
  const [tpPcts, setTpPcts] = useState<number[]>([25]);
  const [markStep, setMarkStep] = useState<"entry" | "sl" | "tp">("entry");

  // editable AI fields
  const [asset, setAsset] = useState("");
  const [direction, setDirection] = useState<"long" | "short">("long");
  const [entry, setEntry] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfits, setTakeProfits] = useState<string[]>([""]);
  const [rr, setRr] = useState("");
  const [pnl, setPnl] = useState("");
  const [outcome, setOutcome] = useState<"win" | "loss" | "breakeven" | null>(null);

  // user-only fields
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [notesAudio, setNotesAudio] = useState<Blob | null>(null);
  const [strategy, setStrategy] = useState<string | null>(null);
  const [emotion, setEmotion] = useState<string | null>(null);
  const [emotionAudio, setEmotionAudio] = useState<Blob | null>(null);
  const [mood, setMood] = useState<"positive" | "neutral" | "negative" | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");

  useEffect(() => {
    const t = setTimeout(() => cameraInputRef.current?.click(), 250);
    return () => clearTimeout(t);
  }, []);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast.error(t("newTrade.chooseImage"));
      return;
    }
    setPreviewUrl(URL.createObjectURL(f));
    setImageUrl(null);
    setStage("uploading");
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");

      // Upload the original file FIRST so the image is always saved with the trade,
      // even if the AI analysis step later fails.
      try {
        const uploadedImageUrl = await uploadTradeChart(f, userData.user.id);
        setImageUrl(uploadedImageUrl);
      } catch (uploadError) {
        console.error("trade-charts upload failed", uploadError);
        toast.error(t("newTrade.uploadFailed"));
        setStage("capture");
        setPreviewUrl(null);
        return;
      }

      const analysisDataUrl = await fileToAnalysisDataUrl(f);
      setPendingDataUrl(analysisDataUrl);
      // Reset marker positions
      setEntryPct(50);
      setSlPct(75);
      setTpPcts([25]);
      setMarkStep("entry");
      setEntry("");
      setStopLoss("");
      setTakeProfits([""]);
      setStage("mark");
    } catch (err) {
      console.error("Chart prep failed", err);
      toast.error(t("newTrade.prepareFailed"));
      setStage("capture");
    }
  };

  const confirmMarks = async () => {
    if (!pendingDataUrl) {
      setStage("done");
      return;
    }
    setStage("analyzing");
    try {
      const markedDataUrl = await createMarkedAnalysisDataUrl(pendingDataUrl, [
        { pct: entryPct, color: "#3b82f6", label: "ENTRY" },
        { pct: slPct, color: "#ef4444", label: "STOP LOSS" },
        ...tpPcts.map((pct, index) => ({
          pct,
          color: "#10b981",
          label: tpPcts.length > 1 ? `TP ${index + 1}` : "TAKE PROFIT",
        })),
      ]);
      const result = (await analyze({
        data: {
          imageDataUrl: markedDataUrl,
          entryY: entryPct / 100,
          stopLossY: slPct / 100,
          takeProfitYs: tpPcts.map((p) => p / 100),
        },
      })) as Analysis & { take_profits?: number[] };
      setAnalysis(result);
      const cleanAsset = removeTruncatedWords(result.asset);
      if (cleanAsset) setAsset(cleanAsset);

      // Prefer AI-read prices; fall back to manual values already in state.
      const readEntry = result.entry;
      const readSl = result.stop_loss;
      const readTps = Array.isArray(result.take_profits)
        ? result.take_profits
        : result.take_profit != null
          ? [result.take_profit]
          : [];
      if (readEntry != null) setEntry(String(readEntry));
      if (readSl != null) setStopLoss(String(readSl));
      if (readTps.length) setTakeProfits(readTps.map((n) => String(n)));

      // Direction: AI > derived from prices
      let dir: "long" | "short" = direction;
      if (result.direction === "long" || result.direction === "short") {
        dir = result.direction;
      } else if (readEntry != null && readTps[0] != null) {
        dir = readTps[0] > readEntry ? "long" : "short";
      } else if (readEntry != null && readSl != null) {
        dir = readSl < readEntry ? "long" : "short";
      }
      setDirection(dir);

      // RR from AI-read prices
      if (readEntry != null && readSl != null && readTps[0] != null) {
        const risk = Math.abs(readEntry - readSl);
        const reward = Math.abs(readTps[0] - readEntry);
        if (risk > 0) setRr((reward / risk).toFixed(2));
      }

      const dateStr = new Date().toLocaleDateString("de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
      const dirCap = dir.charAt(0).toUpperCase() + dir.slice(1);
      setTitle(`${cleanAsset || "Trade"} ${dirCap} ${dateStr}`.trim().replace(/\s+/g, " "));
      setStage("done");
    } catch (err) {
      console.error("Chart scan failed", err);
      toast.error(t("newTrade.aiFailed"));
      setStage("done");
    }
  };

  const updateTp = (i: number, v: string) =>
    setTakeProfits((p) => p.map((x, idx) => (idx === i ? v : x)));
  const addTp = () => setTakeProfits((p) => [...p, ""]);
  const removeTp = (i: number) =>
    setTakeProfits((p) => (p.length === 1 ? [""] : p.filter((_, idx) => idx !== i)));

  const addTag = () => {
    const v = tagInput.trim();
    if (!v || tags.includes(v)) return setTagInput("");
    setTags((t) => [...t, v]);
    setTagInput("");
  };

  const uploadAudio = async (blob: Blob, userId: string, kind: string): Promise<string | null> => {
    const ext = (blob.type.split("/")[1] || "webm").split(";")[0].split(":")[0] || "webm";
    const path = `${userId}/${Date.now()}-${kind}.${ext}`;
    const { error } = await supabase.storage
      .from("trade-audio")
      .upload(path, blob, { contentType: blob.type, upsert: false });
    if (error) {
      console.error("Voice memo upload failed:", error);
      toast.error(`Voice memo (${kind}) konnte nicht gespeichert werden`);
      return null;
    }
    // trade-audio is a private bucket — use a long-lived signed URL
    const { data: signed, error: signErr } = await supabase.storage
      .from("trade-audio")
      .createSignedUrl(path, 60 * 60 * 24 * 365 * 10); // 10 years
    if (signErr || !signed) {
      console.error("Voice memo sign failed:", signErr);
      return null;
    }
    return signed.signedUrl;
  };

  const handleSave = async () => {
    if (!title) return toast.error("Titel fehlt");
    if (!skipChart && !pnl.trim()) return toast.error("P&L fehlt");
    if (!canAddTrade) {
      openPaywall("trades");
      return;
    }
    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");

      // Resolve active account so the trade lands in the right account's journal
      const { data: prof } = await supabase
        .from("profiles")
        .select("active_account_id")
        .eq("id", userData.user.id)
        .maybeSingle();
      let accountId = prof?.active_account_id ?? null;
      if (!accountId) {
        const { data: firstAcc } = await supabase
          .from("accounts")
          .select("id")
          .eq("user_id", userData.user.id)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();
        accountId = firstAcc?.id ?? null;
      }
      if (!accountId) throw new Error(i18n.t("newTrade.createAccountFirst"));

      const tps = takeProfits.map((t) => Number(t)).filter((n) => !isNaN(n) && n !== 0);
      const [notesAudioUrl, emotionAudioUrl] = await Promise.all([
        notesAudio ? uploadAudio(notesAudio, userData.user.id, "notes") : Promise.resolve(null),
        emotionAudio
          ? uploadAudio(emotionAudio, userData.user.id, "emotion")
          : Promise.resolve(null),
      ]);
      const { error } = await supabase.from("trades").insert({
        user_id: userData.user.id,
        account_id: accountId,
        title,
        notes: notes || null,
        notes_audio_url: notesAudioUrl,
        emotion,
        emotion_audio_url: emotionAudioUrl,
        mood,
        outcome: skipChart ? null : outcome,
        rr: skipChart ? null : rr ? Number(rr) : null,
        pnl: skipChart ? null : signedPnl(Number(pnl), outcome),
        image_url: skipChart ? null : imageUrl,
        asset: skipChart ? null : asset || null,
        direction: skipChart ? null : direction,
        entry: skipChart ? null : entry ? Number(entry) : null,
        stop_loss: skipChart ? null : stopLoss ? Number(stopLoss) : null,
        take_profit: skipChart ? null : (tps[0] ?? null),
        take_profits: skipChart ? null : tps.length ? tps : null,
        strategy,
        tags: tags.length ? tags : null,
        ai_analysis: skipChart ? null : analysis,
      });
      if (error) throw error;
      toast.success("Trade saved");
      navigate({ to: "/journal" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setStage("capture");
    setPreviewUrl(null);
    setImageUrl(null);
    setPendingDataUrl(null);
    setAnalysis(null);
    setNoDataReason(null);
    setSkipChart(false);
  };

  const continueWithoutData = () => {
    const dateStr = new Date().toLocaleDateString("de-DE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    setTitle(`Trade ${dateStr}`);
    setNoDataReason(null);
    setSkipChart(true);
    setStage("done");
  };

  const retakePhoto = () => {
    setPreviewUrl(null);
    setImageUrl(null);
    setAnalysis(null);
    setNoDataReason(null);
    setStage("capture");
    setTimeout(() => cameraInputRef.current?.click(), 100);
  };

  return (
    <div className="px-5 pt-12 pb-8">
      <button
        onClick={() => navigate({ to: "/journal" })}
        className="mb-4 flex h-10 w-10 items-center justify-center rounded-2xl glass"
      >
        <ArrowLeft className="h-4 w-4" />
      </button>
      <h1 className="text-2xl font-bold">New Trade</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {stage === "capture" && "Take a photo — AI extracts the trade data"}
        {stage === "uploading" && "Uploading image…"}
        {stage === "analyzing" && "AI is analyzing your chart…"}
        {stage === "no_data" && t("newTrade.noDataPick")}
        {stage === "done" && "Review data, add tags & strategy"}
      </p>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFile}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className="hidden"
      />

      {stage !== "mark" && stage !== "done" && (
        <div className="relative mt-6 flex aspect-video items-center justify-center overflow-hidden rounded-3xl glass border border-dashed border-border">
          {previewUrl ? (
            <img src={previewUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="text-center">
              <Camera className="mx-auto h-7 w-7 text-primary" />
              <p className="mt-2 text-sm font-medium">Scan chart</p>
              <p className="text-xs text-muted-foreground">Camera opens automatically</p>
            </div>
          )}
          {(stage === "uploading" || stage === "analyzing") && (
            <>
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="scan-glow" />
                <div className="scan-bar" />
              </div>
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-full bg-background/80 px-3 py-1.5 backdrop-blur-md border border-border/40">
                {stage === "uploading" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-primary animate-pulse" />
                )}
                <p className="text-[11px] font-semibold tracking-wide">
                  {stage === "uploading" ? "Uploading…" : "AI is analyzing…"}
                </p>
              </div>
            </>
          )}
        </div>
      )}

      {stage === "mark" && previewUrl && (
        <ChartMarker
          imageUrl={previewUrl}
          step={markStep}
          entryPct={entryPct}
          slPct={slPct}
          tpPcts={tpPcts}
          onEntryPctChange={setEntryPct}
          onSlPctChange={setSlPct}
          onTpPctsChange={setTpPcts}
          onStepChange={setMarkStep}
          onContinue={confirmMarks}
          onRetake={retakePhoto}
        />
      )}

      {stage === "capture" && (
        <>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => cameraInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground active:scale-[0.98]"
            >
              <Camera className="h-4 w-4" /> Take photo
            </button>
            <button
              onClick={() => galleryInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-2xl bg-secondary py-3 text-sm font-semibold active:scale-[0.98]"
            >
              <ImageIcon className="h-4 w-4" /> From gallery
            </button>
          </div>
          <button
            onClick={continueWithoutData}
            className="mt-2 w-full rounded-2xl border border-border bg-transparent py-3 text-sm font-semibold text-muted-foreground active:scale-[0.98]"
          >
            Continue without a trade
          </button>
        </>
      )}

      <Dialog
        open={stage === "no_data"}
        onOpenChange={(open) => {
          if (!open) reset();
        }}
      >
        <DialogContent className="max-w-sm rounded-3xl p-5">
          <div className="flex flex-col items-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
              <AlertCircle className="h-6 w-6 text-red-600" />
            </div>
            <h2 className="text-lg font-bold">{t("newTrade.noDataTitle")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {noDataReason ?? t("newTrade.noTradeInfo")}
            </p>
            <div className="mt-4 flex justify-center">
              <ProjectBanner variant="error" label={noDataReason ?? t("newTrade.noTradeInfo")} />
            </div>
            <div className="mt-5 grid w-full grid-cols-1 gap-2">
              <button
                onClick={retakePhoto}
                className="flex items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground active:scale-[0.98]"
              >
                <Camera className="h-4 w-4" /> {t("newTrade.newPhoto")}
              </button>
              <button
                onClick={continueWithoutData}
                className="flex items-center justify-center gap-2 rounded-2xl bg-secondary py-3 text-sm font-semibold active:scale-[0.98]"
              >
                Continue without a trade
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {stage === "done" && (
        <>
          {/* Chart image stays visible at top */}
          {!skipChart && (imageUrl || previewUrl) && (
            <div className="relative mt-4 flex h-48 items-center justify-center overflow-hidden rounded-3xl glass border border-dashed border-border sm:h-52">
              <img
                src={imageUrl || previewUrl || undefined}
                alt="Chart"
                className="h-full w-full object-cover"
                draggable={false}
              />
            </div>
          )}

          {/* AI-extracted data — hidden when continuing without a picture */}
          {!skipChart && (
            <div className="mt-4 glass rounded-3xl p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Sparkles className="h-4 w-4 text-primary" />
                  Detected by AI
                </div>
                {typeof analysis?.confidence === "number" && (
                  <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-semibold text-primary">
                    {Math.min(99, Math.round((analysis.confidence ?? 0) * 100))}%
                  </span>
                )}
              </div>

              <div className="space-y-3">
                <Field label="Asset" value={asset} onChange={setAsset} placeholder="BTCUSD" />

                <div>
                  <Label>Direction</Label>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {(["long", "short"] as const).map((d) => (
                      <button
                        key={d}
                        onClick={() => setDirection(d)}
                        className={`rounded-2xl py-2.5 text-sm font-semibold capitalize transition-all ${
                          direction === d
                            ? d === "long"
                              ? "bg-success text-success-foreground"
                              : "bg-destructive text-destructive-foreground"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Entry" value={entry} onChange={setEntry} type="number" />
                  <Field label="Stop Loss" value={stopLoss} onChange={setStopLoss} type="number" />
                </div>

                <div>
                  <Label>Take Profits</Label>
                  <div className="mt-2 space-y-2">
                    {takeProfits.map((tp, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <span className="w-10 text-xs font-semibold text-muted-foreground">
                          TP{i + 1}
                        </span>
                        <input
                          type="number"
                          value={tp}
                          onChange={(e) => updateTp(i, e.target.value)}
                          placeholder="0.00"
                          className="flex-1 rounded-2xl bg-secondary p-3 text-sm outline-none ring-primary/40 focus:ring-2"
                        />
                        <button
                          onClick={() => removeTp(i)}
                          className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary text-muted-foreground active:scale-95"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={addTp}
                      className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border py-2.5 text-xs font-medium text-muted-foreground active:scale-[0.98]"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add another TP
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Field
                    label="P&L"
                    value={pnl}
                    onChange={(v) => setPnl(applyOutcomeSign(v, outcome))}
                    type="number"
                    placeholder="e.g. 125"
                  />
                  <Field label="RR" value={rr} onChange={setRr} type="number" placeholder="1.5" />
                </div>

                <div>
                  <Label>Outcome</Label>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {(["win", "loss", "breakeven"] as const).map((o) => (
                      <button
                        key={o}
                        onClick={() => {
                          setOutcome(o);
                          const n = Number(pnl);
                          if (o === "breakeven") {
                            setPnl("0");
                          } else if (o === "loss") {
                            if (!pnl.trim() || Number.isNaN(n)) setPnl("-");
                            else if (n > 0) setPnl(String(-n));
                          } else if (o === "win") {
                            if (!Number.isNaN(n) && n < 0) setPnl(String(Math.abs(n)));
                          }
                        }}
                        className={`rounded-xl py-2.5 text-xs font-semibold capitalize transition-all ${
                          outcome === o
                            ? o === "win"
                              ? "bg-success text-success-foreground"
                              : o === "loss"
                                ? "bg-destructive text-destructive-foreground"
                                : "bg-primary text-primary-foreground"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {o === "breakeven" ? "BE" : o}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {analysis?.reasoning && (
                <p className="mt-3 rounded-2xl bg-secondary/40 p-3 text-xs leading-relaxed text-muted-foreground">
                  {analysis.reasoning}
                </p>
              )}
            </div>
          )}

          {/* User-only fields */}
          <div className="mt-4 space-y-4">
            <Field
              label="Title"
              value={title}
              onChange={setTitle}
              placeholder="e.g. BTC Long Breakout"
            />
            <VoiceNote
              label="Notes"
              value={notes}
              onChange={setNotes}
              onAudioChange={setNotesAudio}
              placeholder="What did you see? Type or speak…"
            />
            <VoiceNote
              label="Emotion"
              value={emotion ?? ""}
              onChange={(v) => setEmotion(v || null)}
              onAudioChange={setEmotionAudio}
              placeholder="How did you feel?"
            />

            {/* Mood rating */}
            <div>
              <Label>Rate your trade</Label>
              <div className="mt-3 grid grid-cols-3 gap-3">
                {[
                  { key: "positive" as const, color: "#10b981", mouth: "smile" },
                  { key: "neutral" as const, color: "#f59e0b", mouth: "flat" },
                  { key: "negative" as const, color: "#ef4444", mouth: "frown" },
                ].map((item) => {
                  const active = mood === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => setMood(item.key)}
                      className={`flex items-center justify-center rounded-2xl py-4 transition-all active:scale-[0.96] ${
                        active ? "ring-2 ring-white/30 bg-white/5" : "bg-secondary"
                      }`}
                      style={active ? { boxShadow: `0 0 0 2px ${item.color}` } : undefined}
                      aria-label={item.key}
                    >
                      <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
                        <circle cx="20" cy="20" r="18" fill={item.color} />
                        <circle cx="14" cy="16" r="2" fill="#0b0b0b" />
                        <circle cx="26" cy="16" r="2" fill="#0b0b0b" />
                        {item.mouth === "smile" && (
                          <path
                            d="M13 24 Q20 30 27 24"
                            stroke="#0b0b0b"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            fill="none"
                          />
                        )}
                        {item.mouth === "flat" && (
                          <path
                            d="M13 25 L27 25"
                            stroke="#0b0b0b"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                          />
                        )}
                        {item.mouth === "frown" && (
                          <path
                            d="M13 27 Q20 21 27 27"
                            stroke="#0b0b0b"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            fill="none"
                          />
                        )}
                      </svg>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-[auto_1fr] gap-2">
            <button
              onClick={reset}
              className="flex items-center justify-center gap-2 rounded-2xl glass px-4 py-4 text-sm font-semibold active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-primary-foreground glow active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Save trade
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <label className="text-xs uppercase tracking-wider text-muted-foreground">{children}</label>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  textarea,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  textarea?: boolean;
  type?: string;
}) {
  return (
    <div>
      <Label>{label}</Label>
      {textarea ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          className="mt-2 w-full rounded-2xl bg-secondary p-3.5 text-sm outline-none ring-primary/40 focus:ring-2"
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="mt-2 w-full rounded-2xl bg-secondary p-3.5 text-sm outline-none ring-primary/40 focus:ring-2"
        />
      )}
    </div>
  );
}

type MarkStep = "entry" | "sl" | "tp";

type ChartMarkerProps = {
  imageUrl: string;
  step: MarkStep;
  entryPct: number;
  slPct: number;
  tpPcts: number[];
  onEntryPctChange: (v: number) => void;
  onSlPctChange: (v: number) => void;
  onTpPctsChange: (v: number[] | ((p: number[]) => number[])) => void;
  onStepChange: (s: MarkStep) => void;
  onContinue: () => void;
  onRetake: () => void;
};

const STEP_META: Record<MarkStep, { title: string; hint: string; color: string }> = {
  entry: { title: "newTrade.entryTitle", hint: "newTrade.entryHint", color: "#3b82f6" },
  sl: { title: "newTrade.slTitle", hint: "newTrade.slHint", color: "#ef4444" },
  tp: { title: "newTrade.tpTitle", hint: "newTrade.tpHint", color: "#10b981" },
};

function ChartMarker(props: ChartMarkerProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  type DragTarget = { kind: "entry" } | { kind: "sl" } | { kind: "tp"; index: number };
  const draggingRef = useRef<DragTarget | null>(null);

  const applyPct = (target: DragTarget, pct: number) => {
    if (target.kind === "entry") props.onEntryPctChange(pct);
    else if (target.kind === "sl") props.onSlPctChange(pct);
    else {
      const idx = target.index;
      props.onTpPctsChange((prev) => prev.map((p, i) => (i === idx ? pct : p)));
    }
  };

  const updateFromClientY = (clientY: number) => {
    const el = containerRef.current;
    const target = draggingRef.current;
    if (!el || !target) return;
    const rect = el.getBoundingClientRect();
    const pct = Math.max(2, Math.min(98, ((clientY - rect.top) / rect.height) * 100));
    applyPct(target, pct);
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => updateFromClientY(e.clientY);
    const onUp = () => {
      draggingRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Show only lines for steps already completed or current
  const visible: Array<{
    key: string;
    label: string;
    color: string;
    pct: number;
    target: DragTarget;
    active: boolean;
  }> = [];
  const stepOrder: MarkStep[] = ["entry", "sl", "tp"];
  const currentIdx = stepOrder.indexOf(props.step);
  if (currentIdx >= 0) {
    visible.push({
      key: "entry",
      label: "Entry",
      color: "#3b82f6",
      pct: props.entryPct,
      target: { kind: "entry" },
      active: props.step === "entry",
    });
  }
  if (currentIdx >= 1) {
    visible.push({
      key: "sl",
      label: "SL",
      color: "#ef4444",
      pct: props.slPct,
      target: { kind: "sl" },
      active: props.step === "sl",
    });
  }
  if (currentIdx >= 2) {
    props.tpPcts.forEach((pct, i) => {
      visible.push({
        key: `tp-${i}`,
        label: props.tpPcts.length > 1 ? `TP${i + 1}` : "TP",
        color: "#10b981",
        pct,
        target: { kind: "tp", index: i },
        active: props.step === "tp",
      });
    });
  }

  const meta = STEP_META[props.step];

  const next = () => {
    if (props.step === "entry") props.onStepChange("sl");
    else if (props.step === "sl") props.onStepChange("tp");
    else props.onContinue();
  };
  const back = () => {
    if (props.step === "sl") props.onStepChange("entry");
    else if (props.step === "tp") props.onStepChange("sl");
  };

  return (
    <div className="mt-3 space-y-2.5">
      {/* Step indicator + title in one row */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-bold" style={{ color: meta.color }}>
            {t(meta.title)}
          </h2>
          <p className="truncate text-[11px] text-muted-foreground">{t(meta.hint)}</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {stepOrder.map((s, i) => (
            <div
              key={s}
              className={`h-1.5 rounded-full transition-all ${i <= currentIdx ? "w-6" : "w-3 opacity-30"}`}
              style={{ background: STEP_META[s].color }}
            />
          ))}
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-2xl glass border border-border touch-none select-none bg-black/40"
      >
        <img
          src={props.imageUrl}
          alt=""
          className="block w-full h-auto max-h-[46vh] object-contain mx-auto"
          draggable={false}
        />
        {visible.map((l) => (
          <div
            key={l.key}
            onPointerDown={(e) => {
              if (!l.active) return;
              e.preventDefault();
              draggingRef.current = l.target;
              updateFromClientY(e.clientY);
            }}
            className={`absolute left-0 right-0 ${l.active ? "cursor-ns-resize" : "pointer-events-none"}`}
            style={{
              top: `${l.pct}%`,
              transform: "translateY(-50%)",
              opacity: l.active ? 1 : 0.55,
            }}
          >
            <div
              className="w-full"
              style={{
                height: l.active ? 3 : 2,
                background: l.color,
                boxShadow: l.active ? `0 0 10px ${l.color}` : `0 0 4px ${l.color}`,
              }}
            />
            <span
              className="absolute left-2 -top-2.5 rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
              style={{ background: l.color }}
            >
              {l.label}
            </span>
            {l.active && (
              <div
                className="absolute right-2 -top-2 h-4 w-4 rounded-full border-2 border-white"
                style={{ background: l.color }}
              />
            )}
          </div>
        ))}
      </div>

      {props.step === "tp" && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() =>
              props.onTpPctsChange((prev) => [
                ...prev,
                Math.max(2, Math.min(98, (prev[prev.length - 1] ?? 25) - 8)),
              ])
            }
            className="flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold active:scale-95"
          >
            <Plus className="h-3 w-3" /> TP
          </button>
          {props.tpPcts.length > 1 && (
            <button
              onClick={() => props.onTpPctsChange((prev) => prev.slice(0, -1))}
              className="flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-semibold active:scale-95"
            >
              <X className="h-3 w-3" /> TP entfernen
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button
          onClick={props.step === "entry" ? props.onRetake : back}
          className="flex items-center justify-center gap-2 rounded-xl glass px-4 py-2.5 text-sm font-semibold active:scale-[0.98]"
        >
          {props.step === "entry" ? (
            <RotateCcw className="h-4 w-4" />
          ) : (
            <ArrowLeft className="h-4 w-4" />
          )}
        </button>
        <button
          onClick={next}
          className="flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-primary-foreground glow active:scale-[0.98]"
          style={{ background: meta.color }}
        >
          {props.step === "tp" ? (
            <>
              <Sparkles className="h-4 w-4" /> {t("newTrade.startScan")}
            </>
          ) : (
            <>{t("common.continue")}</>
          )}
        </button>
      </div>
    </div>
  );
}
