import React, { useState } from "react";
import { KeyRound, ShieldCheck, Sparkles, UserPlus, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

interface AuthModalProps {
  open: boolean;
  initialMode?: "register" | "login";
  reason?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = "register",
  reason,
  onClose,
  onSuccess,
}) => {
  const { registerWithUsername, loginWithUsername } = useAuth();
  const [mode, setMode] = useState<"register" | "login">(initialMode);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === "register") {
        await registerWithUsername(username.trim(), password);
      } else {
        await loginWithUsername(username.trim(), password);
      }
      setPassword("");
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
      <div className="relative w-full max-w-md rounded-2xl border border-white/15 bg-[#0a0a0d] p-6 shadow-2xl shadow-black">
        <button
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-neutral-400 transition hover:bg-neutral-900 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-neutral-200">
            <Sparkles className="h-3.5 w-3.5" />
            No Email Needed
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold tracking-wide text-white">
            {mode === "register" ? "Claim Your Identity" : "Welcome Back"}
          </h2>
          <p className="mt-1 text-sm text-neutral-400">
            {reason ??
              (mode === "register"
                ? "Pick a globally unique username and password. Every move you make carries your name."
                : "Sign in with your username and password to continue your battles.")}
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-xl border border-white/10 bg-black p-1">
          <button
            type="button"
            onClick={() => {
              setMode("register");
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
              mode === "register"
                ? "bg-white text-black shadow"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            <UserPlus className="h-4 w-4" />
            Create Account
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
              mode === "login"
                ? "bg-white text-black shadow"
                : "text-neutral-400 hover:text-white"
            }`}
          >
            <KeyRound className="h-4 w-4" />
            Log In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold tracking-wider text-neutral-300 uppercase">
              Unique Username
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={24}
              pattern="[A-Za-z0-9_-]{3,24}"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. Maheer, KnightSlayer_99"
              className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder-neutral-500 outline-none transition focus:border-white/50 focus:ring-2 focus:ring-white/10"
            />
            <p className="mt-1 text-[11px] text-neutral-500">
              3–24 characters: letters, numbers, _ or -
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold tracking-wider text-neutral-300 uppercase">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white placeholder-neutral-500 outline-none transition focus:border-white/50 focus:ring-2 focus:ring-white/10"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-black shadow-lg shadow-white/10 transition hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting
              ? "Authenticating..."
              : mode === "register"
                ? "Create Identity & Enter"
                : "Log In"}
          </button>
        </form>
      </div>
    </div>
  );
};
