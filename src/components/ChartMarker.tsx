import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import i18n from "@/i18n";

const readBlobAsDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error(i18n.t("newTrade.imageReadFailed")));
    reader.readAsDataURL(blob);
  });

export async function fileToAnalysisDataUrl(file: File) {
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

export async function createMarkedAnalysisDataUrl(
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

export type MarkStep = "entry" | "sl" | "tp";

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

export function ChartMarker(props: ChartMarkerProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  type DragTarget = { kind: "entry" } | { kind: "sl" } | { kind: "tp"; index: number };
  const draggingRef = useRef<DragTarget | null>(null);

  const propsRef = useRef(props);
  propsRef.current = props;

  // Take profit must be on the opposite side of entry from the stop loss.
  const clampTp = (pct: number, entry: number, sl: number) => {
    const gap = 1.5;
    if (sl > entry) return Math.max(2, Math.min(entry - gap, pct)); // long: TP above
    return Math.min(98, Math.max(entry + gap, pct)); // short: TP below
  };

  const applyPct = (target: DragTarget, pct: number) => {
    const p = propsRef.current;
    if (target.kind === "entry") p.onEntryPctChange(pct);
    else if (target.kind === "sl") p.onSlPctChange(pct);
    else {
      const idx = target.index;
      const v = clampTp(pct, p.entryPct, p.slPct);
      p.onTpPctsChange((prev) => prev.map((x, i) => (i === idx ? v : x)));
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

  // Tapping/dragging anywhere on the chart moves the active line (one tap, no precision needed).
  const onContainerPointerDown = (e: import("react").PointerEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;
    e.preventDefault();
    const p = propsRef.current;
    let target: DragTarget;
    if (p.step === "entry") target = { kind: "entry" };
    else if (p.step === "sl") target = { kind: "sl" };
    else {
      const rect = el.getBoundingClientRect();
      const pct = ((e.clientY - rect.top) / rect.height) * 100;
      let best = 0;
      p.tpPcts.forEach((tp, i) => {
        if (Math.abs(tp - pct) < Math.abs(p.tpPcts[best] - pct)) best = i;
      });
      target = { kind: "tp", index: best };
    }
    draggingRef.current = target;
    updateFromClientY(e.clientY);
  };

  // Keep TPs on the correct side when entering the TP step or after entry/SL changes.
  useEffect(() => {
    if (props.step !== "tp") return;
    const dist = Math.max(8, Math.abs(props.slPct - props.entryPct));
    const fallback = props.slPct > props.entryPct ? props.entryPct - dist : props.entryPct + dist;
    props.onTpPctsChange((prev) => {
      const next = prev.map((tp, i) => {
        const valid =
          props.slPct > props.entryPct ? tp < props.entryPct - 1 : tp > props.entryPct + 1;
        return valid
          ? tp
          : clampTp(fallback - (props.slPct > props.entryPct ? i * 6 : -i * 6), props.entryPct, props.slPct);
      });
      return next.every((v, i) => v === prev[i]) ? prev : next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.step, props.entryPct, props.slPct]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => updateFromClientY(e.clientY);
    const onUp = () => {
      const was = draggingRef.current;
      draggingRef.current = null;
      if (!was) return;
      // One tap places the line and jumps straight to the next step.
      const p = propsRef.current;
      if (was.kind === "entry" && p.step === "entry") p.onStepChange("sl");
      else if (was.kind === "sl" && p.step === "sl") p.onStepChange("tp");
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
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
        onPointerDown={onContainerPointerDown}
        className="relative overflow-hidden rounded-2xl glass border border-border touch-none select-none bg-black/40 cursor-ns-resize"
      >
        <img
          src={props.imageUrl}
          alt=""
          className="block w-full h-auto max-h-[46vh] object-contain mx-auto pointer-events-none"
          draggable={false}
        />
        {visible.map((l) => (
          <div
            key={l.key}
            className="absolute left-0 right-0 pointer-events-none"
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
              props.onTpPctsChange((prev) => {
                const long = props.slPct > props.entryPct;
                const last = prev[prev.length - 1] ?? props.entryPct;
                return [...prev, clampTp(last + (long ? -8 : 8), props.entryPct, props.slPct)];
              })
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
