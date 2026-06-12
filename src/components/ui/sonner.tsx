import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Badge = ({ children, className }: { children: React.ReactNode; className: string }) => (
  <span className={`rounded-full bg-white px-3 py-1 text-xs font-semibold ${className}`}>
    {children}
  </span>
);

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      position="top-center"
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
            "pointer-events-auto mx-auto flex w-auto max-w-[95vw] items-center gap-2 rounded-full p-1 pr-4 shadow-sm",
          title: "text-sm font-medium whitespace-nowrap",
          description: "text-xs opacity-80 whitespace-nowrap",
          icon: "flex items-center",
          actionButton: "whitespace-nowrap",
          info: "!bg-sky-100/90 [&_[data-title]]:!text-sky-700 [&_[data-description]]:!text-sky-700/80",
          warning: "!bg-amber-100/90 [&_[data-title]]:!text-amber-800 [&_[data-description]]:!text-amber-800/80",
          error: "!bg-red-100/90 [&_[data-title]]:!text-red-700 [&_[data-description]]:!text-red-700/80",
          success: "!bg-emerald-100/90 [&_[data-title]]:!text-emerald-700 [&_[data-description]]:!text-emerald-700/80",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
