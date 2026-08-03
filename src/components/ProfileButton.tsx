import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { User, Settings, LogOut, Shield } from "lucide-react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { amIAdmin } from "@/lib/admin.functions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { haptic } from "@/hooks/use-haptics";
import FloatingActionMenu from "@/components/ui/floating-action-menu";


export function ProfileButton() {
  const navigate = useNavigate();
  const { t } = useTranslation();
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

  const checkAdmin = useServerFn(amIAdmin);
  const { data: adminData } = useQuery({
    queryKey: ["admin", "me"],
    queryFn: () => checkAdmin({}),
    retry: false,
  });
  const isAdmin = !!adminData?.isAdmin;

  const handleLogout = async () => {
    haptic("selection");
    await supabase.auth.signOut();
    window.location.reload();
  };

  const handleAccount = () => {
    haptic("selection");
    navigate({ to: "/settings", search: { tab: "account" } });
  };

  const handleSecurity = () => {
    haptic("selection");
    navigate({ to: "/settings", search: { tab: "security" } });
  };


  return (
    <FloatingActionMenu
      className="fixed right-4 top-[max(env(safe-area-inset-top),0.75rem)] z-40 md:left-4 md:right-auto md:top-auto md:bottom-4"
      trigger={
        <Avatar className="h-10 w-10 border border-white/10 bg-card/70 shadow-lg backdrop-blur-xl ring-1 ring-white/5 transition active:scale-95 cursor-pointer">
          {data?.avatar_url && <AvatarImage src={data.avatar_url} alt={name} />}
          <AvatarFallback className="bg-card/70 text-sm font-semibold text-foreground">
            {initial || <User className="h-4 w-4" />}
          </AvatarFallback>
        </Avatar>
      }
      options={[
        ...(isAdmin
          ? [
              {
                label: "Admin",
                Icon: <Shield className="h-4 w-4" />,
                onClick: () => {
                  haptic("selection");
                  navigate({ to: "/admin" });
                },
              },
            ]
          : []),
        {
          label: t("settings.account"),
          Icon: <User className="h-4 w-4" />,
          onClick: handleAccount,
        },

        {
          label: t("settings.title"),
          Icon: <Settings className="h-4 w-4" />,
          onClick: handleSecurity,
        },
        {
          label: t("settings.signOut"),
          Icon: <LogOut className="h-4 w-4" />,
          onClick: handleLogout,
          className: "text-destructive hover:bg-destructive/10",
          iconClassName: "bg-destructive/10 text-destructive",
        },
      ]}
    />
  );
}
