import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Hash, Lock, Link2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { uploadChatMedia, useCurrentUser } from "@/hooks/use-community";
import { useSubscription, openPaywall } from "@/hooks/use-subscription";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/community_/create-group")({
  component: CreateGroup,
});

type Visibility = "public" | "private" | "invite_only";

function CreateGroup() {
  const navigate = useNavigate();
  const userId = useCurrentUser();
  const { isPro, loading: subLoading } = useSubscription();
  useEffect(() => {
    if (!subLoading && !isPro) {
      openPaywall("generic");
      navigate({ to: "/community" });
    }
  }, [isPro, subLoading, navigate]);
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [imgFile, setImgFile] = useState<File | null>(null);
  const [imgPreview, setImgPreview] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);

  const handleImg = (f: File) => {
    setImgFile(f);
    setImgPreview(URL.createObjectURL(f));
  };

  const create = async () => {
    if (!userId || !name.trim()) return;
    setCreating(true);
    try {
      const { data, error } = await supabase
        .from("conversations")
        .insert({
          type: "group",
          name: name.trim(),
          description: desc.trim() || null,
          image_url: null,
          visibility,
          owner_id: userId,
        })
        .select()
        .single();
      if (error) throw error;
      if (imgFile) {
        setUploading(true);
        try {
          const url = await uploadChatMedia({
            file: imgFile,
            userId,
            scope: "groups",
            conversationId: data.id,
          });
          await supabase.from("conversations").update({ image_url: url }).eq("id", data.id);
        } catch (e: any) {
          toast.error(e?.message ?? "Image upload failed");
        } finally {
          setUploading(false);
        }
      }
      toast.success("Group created");
      navigate({ to: "/community/$conversationId", params: { conversationId: data.id } });
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to create");
      setCreating(false);
    }
  };

  return (
    <div className="px-5 pt-14 pb-32 min-h-screen">
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => (step > 1 ? setStep(step - 1) : navigate({ to: "/community" }))}
          className="flex h-9 w-9 items-center justify-center rounded-full glass"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Step {step} of 4
          </p>
          <h1 className="text-xl font-bold">Create group</h1>
        </div>
      </div>

      <div className="mb-6 flex gap-1.5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-all ${i <= step ? "bg-primary" : "bg-secondary"}`}
          />
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-4 animate-fade-in">
          <label className="block">
            <span className="text-xs font-semibold text-muted-foreground">Group name</span>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Funded Traders"
              className="glass mt-2 h-12 w-full rounded-2xl px-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              maxLength={60}
            />
          </label>
          <button
            onClick={() => name.trim() && setStep(2)}
            disabled={!name.trim()}
            className="w-full rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-40"
          >
            Continue
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4 animate-fade-in">
          <p className="text-xs text-muted-foreground">Add a group picture (optional)</p>
          <button
            onClick={() => fileRef.current?.click()}
            className="mx-auto flex h-28 w-28 items-center justify-center overflow-hidden rounded-3xl bg-secondary"
          >
            {uploading ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : imgPreview ? (
              <img src={imgPreview} alt="" className="h-full w-full object-cover" />
            ) : (
              <Camera className="h-7 w-7 text-muted-foreground" />
            )}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImg(f);
            }}
          />
          <button
            onClick={() => setStep(3)}
            className="w-full rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground"
          >
            Continue
          </button>
          <button onClick={() => setStep(3)} className="w-full text-xs text-muted-foreground">
            Skip
          </button>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4 animate-fade-in">
          <label className="block">
            <span className="text-xs font-semibold text-muted-foreground">Description</span>
            <textarea
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="What's this group about?"
              rows={4}
              className="glass mt-2 w-full resize-none rounded-2xl p-4 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              maxLength={300}
            />
          </label>
          <button
            onClick={() => setStep(4)}
            className="w-full rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground"
          >
            Continue
          </button>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-3 animate-fade-in">
          <p className="text-xs text-muted-foreground">Who can join this group?</p>
          {[
            {
              v: "public" as Visibility,
              icon: Hash,
              title: "Public",
              sub: "Anyone can find and join",
            },
            {
              v: "private" as Visibility,
              icon: Lock,
              title: "Private",
              sub: "Visible but needs approval",
            },
            {
              v: "invite_only" as Visibility,
              icon: Link2,
              title: "Invite only",
              sub: "Hidden, joinable via invite code",
            },
          ].map(({ v, icon: Icon, title, sub }) => {
            const active = visibility === v;
            return (
              <button
                key={v}
                onClick={() => setVisibility(v)}
                className={`glass flex w-full items-center gap-3 rounded-2xl p-4 text-left transition-all ${active ? "ring-2 ring-primary" : ""}`}
              >
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full ${active ? "bg-primary text-primary-foreground" : "bg-secondary"}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="text-xs text-muted-foreground">{sub}</p>
                </div>
              </button>
            );
          })}
          <button
            onClick={create}
            disabled={creating}
            className="mt-2 w-full rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {creating ? "Creating…" : "Create group"}
          </button>
        </div>
      )}
    </div>
  );
}
