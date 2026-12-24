import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Shuffle, Sparkles, Swords, X } from "lucide-react";
import { createGame } from "../lib/gameApi";
import { useAuth } from "../context/AuthContext";

interface CreateGameModalProps {
  open: boolean;
  onClose: () => void;
}

export const CreateGameModal: React.FC<CreateGameModalProps> = ({ open, onClose }) => {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [preferredColor, setPreferredColor] = useState<"w" | "b" | "random">("w");
  const [enableNotifications, setEnableNotifications] = useState(false);
  const [notificationEmail, setNotificationEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const game = await createGame({
        preferredColor,
        enableNotifications,
        notificationEmail: enableNotifications ? notificationEmail.trim() : undefined,
      });
      onClose();
      navigate(`/game/${game.room_code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create room.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/15 bg-[#0a0a0d] p-6 shadow-2xl">
        <button
          onClick={onClose}
          aria-label="Close create game dialog"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-900 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-neutral-200">
            <Swords className="h-3.5 w-3.5" />
            Protagonist: {profile?.username ?? "You"}
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold text-white">
            Challenge the World
          </h2>
          <p className="mt-1 text-sm text-neutral-400">
            Create an asynchronous chess room. Make your move whenever you want, share the link,
            and anyone in the world can step in to play the opposing side.
          </p>
        </div>

        <form onSubmit={handleCreate} className="space-y-5">
          <div>
            <label className="mb-2 block text-xs font-semibold tracking-wider text-neutral-300 uppercase">
              Choose Your Side
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: "w" as const, label: "White", sub: "Move First", icon: "♔" },
                { id: "b" as const, label: "Black", sub: "World Opens", icon: "♚" },
                { id: "random" as const, label: "Random", sub: "50 / 50", icon: null },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPreferredColor(opt.id)}
                  className={`flex flex-col items-center justify-center rounded-xl border p-3 text-center transition ${
                    preferredColor === opt.id
                      ? "border-white bg-white/10 text-white shadow-lg shadow-black"
                      : "border-white/10 bg-black text-neutral-400 hover:border-white/25 hover:text-neutral-200"
                  }`}
                >
                  {opt.icon ? (
                    <span className="text-2xl leading-none">{opt.icon}</span>
                  ) : (
                    <Shuffle className="h-6 w-6 text-white" />
                  )}
                  <span className="mt-1.5 text-sm font-bold">{opt.label}</span>
                  <span className="text-[11px] text-neutral-400">{opt.sub}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={enableNotifications}
                onChange={(e) => setEnableNotifications(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-neutral-900 text-white focus:ring-white/30"
              />
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                  <Bell className="h-4 w-4 text-neutral-300" />
                  Email me when it&apos;s my turn (Optional)
                </div>
                <p className="mt-0.5 text-xs text-neutral-400">
                  Leave unchecked if you prefer checking the room manually. You can change this anytime.
                </p>
              </div>
            </label>

            {enableNotifications && (
              <div className="mt-3">
                <input
                  type="email"
                  required
                  value={notificationEmail}
                  onChange={(e) => setNotificationEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-white/15 bg-neutral-950 px-3.5 py-2 text-sm text-white placeholder-neutral-500 outline-none focus:border-white/40"
                />
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-black shadow-lg shadow-white/10 transition hover:bg-neutral-200 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {submitting ? "Generating Room..." : "Create Shareable Room"}
          </button>
        </form>
      </div>
    </div>
  );
};
