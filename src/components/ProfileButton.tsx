import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { haptic } from "@/hooks/use-haptics";

export function ProfileButton() {
  const { data } = useQuery({
    queryKey: ["profile", "avatar"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data: p } = await supabase
        .from("profiles")
        .select("display_name, username, avatar_url")
        .eq("id", u.user.id)
        .maybeSingle();
      return p;
    },
  });

  const name = data?.display_name || data?.username || "";
  const initial = name.trim().charAt(0).toUpperCase();

  return (
    <Link
      to="/settings"
      onClick={() => haptic("selection")}
      aria-label="Open settings"
      className="fixed right-4 top-[max(env(safe-area-inset-top),0.75rem)] z-40 md:left-4 md:right-auto md:top-auto md:bottom-4"
    >
      <Avatar className="h-10 w-10 border border-white/10 bg-card/70 shadow-lg backdrop-blur-xl ring-1 ring-white/5 transition active:scale-95">
        {data?.avatar_url && <AvatarImage src={data.avatar_url} alt={name} />}
        <AvatarFallback className="bg-card/70 text-sm font-semibold text-foreground">
          {initial || <User className="h-4 w-4" />}
        </AvatarFallback>
      </Avatar>
    </Link>
  );
}
