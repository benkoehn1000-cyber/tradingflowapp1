import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Badge = ({ children, className }: { children: React.ReactNode; className: string }) => (
  <span
    className={`rounded-full bg-white px-3 py-1 text-xs font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)] ${className}`}
  >
    {children}
  </span>
);

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      position="top-center"
      offset="0px"
      mobileOffset="0px"
      style={{ top: "env(safe-area-inset-top, 0px)" }}
      icons={{
        info: <Badge className="text-sky-700">Info</Badge>,
        warning: <Badge className="text-amber-800">Warning</Badge>,
        error: <Badge className="text-red-700">Error</Badge>,
        success: <Badge className="text-emerald-700">Success</Badge>,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "pointer-events-auto mx-auto mt-2 flex w-auto max-w-[95vw] flex-row items-center justify-center gap-2 rounded-full p-1 pr-4 shadow-[0_4px_14px_rgba(0,0,0,0.08)] [&>[data-content]]:flex [&>[data-content]]:flex-row [&>[data-content]]:items-center [&>[data-content]]:justify-center [&>[data-content]]:gap-2 [&>[data-content]]:min-w-0",
          content: "flex flex-row items-center justify-center gap-2 min-w-0 text-center",
          title:
            "text-sm font-semibold text-center whitespace-nowrap inline-flex items-center after:ml-1.5 after:text-[15px] after:leading-none after:content-['↗']",
          description: "text-xs text-center opacity-80 whitespace-nowrap",
          icon: "flex items-center shrink-0",
          actionButton: "!whitespace-nowrap shrink-0 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold",
          cancelButton: "!whitespace-nowrap shrink-0 rounded-full bg-white/50 px-3 py-1 text-xs font-semibold",
          info: "!bg-sky-100 [&_[data-title]]:!text-sky-700 [&_[data-description]]:!text-sky-700/80",
          warning: "!bg-amber-100 [&_[data-title]]:!text-amber-800 [&_[data-description]]:!text-amber-800/80",
          error: "!bg-red-100 [&_[data-title]]:!text-red-700 [&_[data-description]]:!text-red-700/80",
          success: "!bg-emerald-100 [&_[data-title]]:!text-emerald-700 [&_[data-description]]:!text-emerald-700/80",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
