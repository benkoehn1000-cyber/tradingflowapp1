import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      position="top-center"
      offset="calc(env(safe-area-inset-top, 0px) + 72px)"
      mobileOffset="calc(env(safe-area-inset-top, 0px) + 72px)"
      toastOptions={{
        classNames: {
          toast:
            "group toast pointer-events-auto !rounded-2xl !border !border-border/60 !bg-card/90 !text-foreground !backdrop-blur-xl !shadow-2xl !px-4 !py-3",
          title: "!text-sm !font-semibold !text-foreground",
          description: "!text-xs !text-muted-foreground",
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
