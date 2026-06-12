import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      position="top-center"
      offset="0px"
      mobileOffset="0px"
      style={
        {
          "--width": "100vw",
        } as React.CSSProperties
      }
      toastOptions={{
        unstyled: false,
        classNames: {
          toast:
            "group toast pointer-events-auto !w-screen !max-w-none !min-h-0 !h-auto !items-center !justify-center !rounded-t-none !rounded-b-2xl !border-0 !border-b !border-border/60 !bg-card/95 !text-foreground !backdrop-blur-xl !shadow-lg !px-5 !pb-3",
          title:
            "!text-sm !font-semibold !text-foreground !leading-snug !whitespace-normal !break-words !text-center",
          description:
            "!text-xs !text-muted-foreground !leading-snug !whitespace-normal !break-words !text-center",
          content: "!flex-1 !min-w-0 !flex !flex-col !items-center !justify-center",
          actionButton:
            "!rounded-full !bg-primary !text-primary-foreground !px-3 !py-1 !text-xs !font-semibold",
          cancelButton:
            "!rounded-full !bg-muted !text-muted-foreground !px-3 !py-1 !text-xs",
          success: "[&_[data-icon]]:!text-primary",
          error: "[&_[data-icon]]:!text-destructive",
          warning: "[&_[data-icon]]:!text-accent",
          info: "[&_[data-icon]]:!text-accent",
        },
      }}
      style2={undefined as never}
      {...props}
    />
  );
};

export { Toaster };
