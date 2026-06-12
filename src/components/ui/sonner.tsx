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
            "group toast pointer-events-auto !w-screen !max-w-none !min-h-0 !h-auto !items-center !justify-center !rounded-t-none !rounded-b-2xl !border-0 !border-b !border-white/10 !bg-zinc-950/90 !text-foreground !backdrop-blur-xl !shadow-lg !px-5 !pb-3",
          title:
            "!text-sm !font-semibold !leading-snug !whitespace-normal !break-words !text-center",
          description:
            "!text-xs !opacity-90 !leading-snug !whitespace-normal !break-words !text-center",
          content: "!flex-1 !min-w-0 !flex !flex-col !items-center !justify-center",
          actionButton:
            "!rounded-full !bg-white/20 !text-current !px-3 !py-1 !text-xs !font-semibold",
          cancelButton:
            "!rounded-full !bg-white/10 !text-current !px-3 !py-1 !text-xs",
          success:
            "!shadow-[0_0_40px_12px_rgba(16,185,129,0.55),0_0_80px_24px_rgba(16,185,129,0.3)] !text-emerald-50 [&_[data-icon]]:!text-emerald-300",
          error:
            "!shadow-[0_0_40px_12px_rgba(239,68,68,0.6),0_0_80px_24px_rgba(239,68,68,0.35)] !text-red-50 [&_[data-icon]]:!text-red-300",
          warning:
            "!shadow-[0_0_40px_12px_rgba(234,179,8,0.55),0_0_80px_24px_rgba(234,179,8,0.3)] !text-yellow-50 [&_[data-icon]]:!text-yellow-300",
          info:
            "!shadow-[0_0_40px_12px_rgba(245,158,11,0.55),0_0_80px_24px_rgba(245,158,11,0.3)] !text-amber-50 [&_[data-icon]]:!text-amber-300",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
