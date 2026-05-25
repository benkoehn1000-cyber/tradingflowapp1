import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { User as UserIcon, Mail, Lock, LogOut, Settings as SettingsIcon, TrendingUp, Check } from "lucide-react";

const MARKET_OPTIONS = ["Stocks", "Forex", "Crypto", "Options", "Indices", "Futures", "Commodities"];

export const Route = createFileRoute("/_authenticated/settings")({ component: SettingsPage });

function SettingsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: profile } = useQuery({
    queryKey: ["profile", "me"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      return { ...data, email: user.email } as any;
    },
  });

  const [displayName, setDisplayName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [savingMarkets, setSavingMarkets] = useState(false);
  const [markets, setMarkets] = useState<string[]>([]);
  const [marketsInit, setMarketsInit] = useState(false);

  if (profile && !marketsInit) {
    const initial = (profile.onboarding_data?.markets as string[] | undefined) ?? [];
    setMarkets(initial);
    setMarketsInit(true);
  }

  const toggleMarket = (m: string) => {
    setMarkets((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const saveMarkets = async () => {
    if (!profile?.id) return;
    setSavingMarkets(true);
    const nextData = { ...(profile.onboarding_data ?? {}), markets };
    const { error } = await supabase.from("profiles").update({ onboarding_data: nextData }).eq("id", profile.id);
    setSavingMarkets(false);
    if (error) return toast.error(error.message);
    toast.success("Märkte aktualisiert");
    qc.invalidateQueries({ queryKey: ["profile", "me"] });
  };

  const saveName = async () => {
    if (!displayName.trim()) return;
    setSavingName(true);
    const { error } = await supabase.from("profiles").update({ display_name: displayName.trim() }).eq("id", profile!.id);
    setSavingName(false);
    if (error) return toast.error(error.message);
    toast.success("Name aktualisiert");
    setDisplayName("");
    qc.invalidateQueries({ queryKey: ["profile", "me"] });
  };

  const changeEmail = async () => {
    if (!newEmail.trim()) return;
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
    setSavingEmail(false);
    if (error) return toast.error(error.message);
    toast.success("Bestätigungs-E-Mail wurde gesendet");
    setNewEmail("");
  };

  const resetPassword = async () => {
    if (newPassword.length < 6) return toast.error("Mindestens 6 Zeichen");
    if (newPassword !== confirmPassword) return toast.error("Passwörter stimmen nicht überein");
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPw(false);
    if (error) return toast.error(error.message);
    toast.success("Passwort aktualisiert");
    setNewPassword("");
    setConfirmPassword("");
  };

  const sendResetEmail = async () => {
    if (!profile?.email) return;
    const { error } = await supabase.auth.resetPasswordForEmail(profile.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) return toast.error(error.message);
    toast.success("Reset-Link gesendet an " + profile.email);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/login" });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 pb-32 pt-8 md:pl-72">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-primary/15 p-3">
          <SettingsIcon className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">Verwalte deinen Account</p>
        </div>
      </div>

      {/* Account info */}
      <section className="glass-strong space-y-4 rounded-3xl p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <UserIcon className="h-4 w-4" /> Profil
        </div>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Aktueller Name</p>
          <p className="text-lg font-semibold">{profile?.display_name || "—"}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="name">Anzeigename ändern</Label>
          <div className="flex gap-2">
            <Input id="name" placeholder="Neuer Name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            <Button onClick={saveName} disabled={savingName || !displayName.trim()}>Speichern</Button>
          </div>
        </div>
      </section>

      {/* Markets / What you trade */}
      <section className="glass-strong space-y-4 rounded-3xl p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <TrendingUp className="h-4 w-4" /> Was du tradest
        </div>
        <p className="text-xs text-muted-foreground">
          Steuert die Währungs-Filter auf der News-Seite (z. B. USD, EUR).
        </p>
        <div className="flex flex-wrap gap-2">
          {MARKET_OPTIONS.map((m) => {
            const active = markets.includes(m);
            return (
              <button
                key={m}
                type="button"
                onClick={() => toggleMarket(m)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "bg-primary text-primary-foreground"
                    : "glass text-muted-foreground hover:text-foreground"
                }`}
              >
                {active && <Check className="h-3 w-3" />}
                {m}
              </button>
            );
          })}
        </div>
        <Button onClick={saveMarkets} disabled={savingMarkets} className="w-full sm:w-auto">
          Speichern
        </Button>
      </section>

      {/* Email */}
      <section className="glass-strong space-y-4 rounded-3xl p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Mail className="h-4 w-4" /> E-Mail
        </div>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Aktuelle E-Mail</p>
          <p className="text-lg font-semibold">{profile?.email || "—"}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Neue E-Mail</Label>
          <div className="flex gap-2">
            <Input id="email" type="email" placeholder="neu@example.com" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
            <Button onClick={changeEmail} disabled={savingEmail || !newEmail.trim()}>Ändern</Button>
          </div>
        </div>
      </section>

      {/* Password */}
      <section className="glass-strong space-y-4 rounded-3xl p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Lock className="h-4 w-4" /> Passwort
        </div>
        <div className="space-y-2">
          <Label htmlFor="pw">Neues Passwort</Label>
          <Input id="pw" type="password" placeholder="Mindestens 6 Zeichen" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pw2">Passwort bestätigen</Label>
          <Input id="pw2" type="password" placeholder="Wiederholen" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={resetPassword} disabled={savingPw || !newPassword} className="flex-1">Passwort ändern</Button>
          <Button onClick={sendResetEmail} variant="outline" className="flex-1">Reset-Link per E-Mail</Button>
        </div>
      </section>

      {/* Sign out */}
      <section className="glass-strong rounded-3xl p-6">
        <Button onClick={signOut} variant="destructive" className="w-full">
          <LogOut className="mr-2 h-4 w-4" /> Abmelden
        </Button>
      </section>
    </div>
  );
}
