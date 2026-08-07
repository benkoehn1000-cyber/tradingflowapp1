import { useEffect, useRef, useState } from "react";
import { Camera, RefreshCw } from "lucide-react";

type Props = {
  onCapture: (file: File) => void;
  /** Called when the live camera cannot be used (permissions/unsupported). */
  onUnavailable?: () => void;
};

/**
 * Compact landscape camera preview with a document-scanner style overlay.
 * The shutter sits inside the preview frame so the whole block stays small
 * and fits on one mobile screen without pushing action buttons off-screen.
 */
export function CameraScanner({ onCapture, onUnavailable }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [shooting, setShooting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setReady(true);
      } catch {
        if (cancelled) return;
        setError(true);
        onUnavailable?.();
      }
    };

    void start();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shoot = async () => {
    const video = videoRef.current;
    if (!video || shooting) return;
    setShooting(true);
    try {
      const w = video.videoWidth;
      const h = video.videoHeight;
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d")?.drawImage(video, 0, 0, w, h);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92),
      );
      if (!blob) return;
      onCapture(new File([blob], `chart-${Date.now()}.jpg`, { type: "image/jpeg" }));
    } finally {
      setShooting(false);
    }
  };

  if (error) return null;

  return (
    <div className="mt-4">
      <div className="relative mx-auto aspect-video w-full max-w-md max-h-[220px] overflow-hidden rounded-3xl border border-border bg-black">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="h-full w-full object-cover"
        />

        {/* Scanner frame */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute inset-4 rounded-2xl">
            <span className="absolute left-0 top-0 h-6 w-6 rounded-tl-2xl border-l-2 border-t-2 border-primary" />
            <span className="absolute right-0 top-0 h-6 w-6 rounded-tr-2xl border-r-2 border-t-2 border-primary" />
            <span className="absolute bottom-0 left-0 h-6 w-6 rounded-bl-2xl border-b-2 border-l-2 border-primary" />
            <span className="absolute bottom-0 right-0 h-6 w-6 rounded-br-2xl border-b-2 border-r-2 border-primary" />
          </div>
          <div className="absolute inset-x-4 top-4 bottom-4 overflow-hidden rounded-2xl">
            <div className="scan-bar" />
          </div>
        </div>

        {/* Shutter — overlaid at the bottom center so it never overlaps fixed nav */}
        <div className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2">
          <button
            type="button"
            onClick={shoot}
            disabled={!ready || shooting}
            aria-label="Take photo"
            className="flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-primary/20 transition-transform active:scale-95 disabled:opacity-50"
          >
            <Camera className="h-6 w-6" strokeWidth={2.5} />
          </button>
        </div>

        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 text-xs font-medium text-white">
            <RefreshCw className="h-4 w-4 animate-spin" /> Starting camera…
          </div>
        )}
      </div>
    </div>
  );
}
