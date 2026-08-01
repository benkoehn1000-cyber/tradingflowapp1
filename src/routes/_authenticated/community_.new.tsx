import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Search, Loader2 } from "lucide-react";
import { findOrCreateDM, searchUsers, useCurrentUser, type Profile } from "@/hooks/use-community";

export const Route = createFileRoute("/_authenticated/community_/new")({
  component: NewDM,
});

function NewDM() {
  const navigate = useNavigate();
  const userId = useCurrentUser();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const t = setTimeout(async () => {
      if (!q.trim()) {
        setResults([]);
        return;
      }
      setLoading(true);
      const r = await searchUsers(q, userId);
      setResults(r);
      setLoading(false);
    }, 250);
    return () => clearTimeout(t);
  }, [q, userId]);

  const startChat = async (other: Profile) => {
    if (!userId) return;
    const convId = await findOrCreateDM(userId, other.id);
    navigate({ to: "/community/$conversationId", params: { conversationId: convId } });
  };

  return (
    <div className="px-5 pt-14 pb-32 min-h-screen">
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => navigate({ to: "/community" })}
          className="flex h-9 w-9 items-center justify-center rounded-full glass"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-bold">New chat</h1>
      </div>

      <div className="glass mb-4 flex items-center rounded-2xl px-4">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by username or name"
          className="ml-3 h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        {loading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </div>

      {q.trim() === "" ? (
        <p className="mt-10 text-center text-xs text-muted-foreground">
          Start typing to find traders
        </p>
      ) : results.length === 0 && !loading ? (
        <p className="mt-10 text-center text-xs text-muted-foreground">No users found</p>
      ) : (
        <ul className="space-y-2 animate-fade-in">
          {results.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => startChat(p)}
                className="glass flex w-full items-center gap-3 rounded-2xl p-3 transition-transform active:scale-[0.98]"
              >
                <div className="relative">
                  {p.avatar_url ? (
                    <img
                      src={p.avatar_url}
                      alt=""
                      className="h-11 w-11 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-sm font-semibold">
                      {(p.display_name ?? p.username ?? "?").charAt(0).toUpperCase()}
                    </div>
                  )}
                  {p.is_online && (
                    <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background bg-emerald-500" />
                  )}
                </div>
                <div className="min-w-0 flex-1 text-left">
                  <p className="truncate text-sm font-semibold">{p.display_name ?? "Trader"}</p>
                  {p.username && (
                    <p className="truncate text-xs text-muted-foreground">@{p.username}</p>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
