import { Toaster as Sonner, toast as sonnerToast } from "sonner";
import { ArrowUpRight } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      position="top-center"
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "pointer-events-auto mx-auto flex w-auto max-w-[92vw] items-center gap-2 rounded-full p-1 pr-3 shadow-sm",
        },
      }}
      {...props}
    />
  );
};

type PillKind = "info" | "warning" | "error" | "success";

const styles: Record<PillKind, { wrap: string; badge: string; text: string }> = {
  info: {
    wrap: "bg-sky-100/90",
    badge: "bg-white text-sky-700",
    text: "text-sky-700",
  },
  warning: {
    wrap: "bg-amber-100/90",
    badge: "bg-white text-amber-800",
    text: "text-amber-800",
  },
  error: {
    wrap: "bg-red-100/90",
    badge: "bg-white text-red-700",
    text: "text-red-700",
  },
  success: {
    wrap: "bg-emerald-100/90",
    badge: "bg-white text-emerald-700",
    text: "text-emerald-700",
  },
};

const labels: Record<PillKind, string> = {
  info: "Info",
  warning: "Warning",
  error: "Error",
  success: "Success",
};

function Pill({
  kind,
  message,
  onClick,
}: {
  kind: PillKind;
  message: string;
  onClick?: () => void;
}) {
  const s = styles[kind];
  return (
    <div
      onClick={onClick}
      className={`flex items-center gap-2 rounded-full p-1 pr-3 shadow-sm ${s.wrap} ${onClick ? "cursor-pointer" : ""}`}
    >
      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${s.badge}`}>
        {labels[kind]}
      </span>
      <span className={`text-sm font-medium ${s.text}`}>{message}</span>
      {onClick && <ArrowUpRight className={`h-4 w-4 ${s.text}`} />}
    </div>
  );
}

type PillOptions = { onClick?: () => void; duration?: number };

function show(kind: PillKind, message: string, opts?: PillOptions) {
  return sonnerToast.custom(
    () => <Pill kind={kind} message={message} onClick={opts?.onClick} />,
    { duration: opts?.duration },
  );
}

export const pillToast = {
  info: (msg: string, opts?: PillOptions) => show("info", msg, opts),
  warning: (msg: string, opts?: PillOptions) => show("warning", msg, opts),
  error: (msg: string, opts?: PillOptions) => show("error", msg, opts),
  success: (msg: string, opts?: PillOptions) => show("success", msg, opts),
};

export { Toaster };
