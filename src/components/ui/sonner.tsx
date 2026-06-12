import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      position="top-center"
      offset="calc(env(safe-area-inset-top, 0px) + 12px)"
      mobileOffset="calc(env(safe-area-inset-top, 0px) + 12px)"
      style={
        {
          "--width": "min(calc(100vw - 24px), 420px)",
        } as React.CSSProperties
      }
      toastOptions={{
        unstyled: false,
        classNames: {
          toast:
            "group toast pointer-events-auto !w-full !min-h-0 !h-auto !items-start !rounded-2xl !border !border-border/60 !bg-card/90 !text-foreground !backdrop-blur-xl !shadow-2xl !px-4 !py-3",
          title: "!text-sm !font-semibold !text-foreground !leading-snug !whitespace-normal !break-words",
          description: "!text-xs !text-muted-foreground !leading-snug !whitespace-normal !break-words",
          content: "!flex-1 !min-w-0",
          actionButton:
            "!rounded-full !bg-primary !text-primary-foreground !px-3 !py-1 !text-xs !font-semibold",
          cancelButton:
            "!rounded-full !bg-muted !text-muted-foreground !px-3 !py-1 !text-xs",
          success: "!border-primary/40 [&_[data-icon]]:!text-primary",
          error: "!border-destructive/50 [&_[data-icon]]:!text-destructive",
          warning: "!border-accent/50 [&_[data-icon]]:!text-accent",
          info: "!border-accent/40 [&_[data-icon]]:!text-accent",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
