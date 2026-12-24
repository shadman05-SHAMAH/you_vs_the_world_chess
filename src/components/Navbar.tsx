import React from "react";
import { Link } from "react-router-dom";
import { Globe2, LogIn, LogOut, Palette, Plus, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";

interface NavbarProps {
  onOpenAuth: (mode?: "register" | "login") => void;
  onOpenCreate: () => void;
  onOpenCustomize: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenAuth,
  onOpenCreate,
  onOpenCustomize,
}) => {
  const { profile, logout } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-black/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-neutral-900 text-white shadow-lg shadow-black/60 transition group-hover:scale-105 group-hover:border-white/30">
            <Globe2 className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-sm font-extrabold tracking-wider text-white sm:text-base">
              YOU <span className="text-neutral-400">vs</span> THE WORLD
            </div>
            <div className="hidden text-[10px] tracking-widest text-neutral-500 uppercase sm:block">
              Asynchronous 3D Chess
            </div>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenCustomize}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-neutral-950 px-3 py-2 text-xs font-semibold text-neutral-300 transition hover:border-white/30 hover:text-white"
          >
            <Palette className="h-4 w-4 text-neutral-300" />
            <span className="hidden sm:inline">Customize</span>
          </button>

          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-black shadow-md shadow-white/10 transition hover:bg-neutral-200"
          >
            <Plus className="h-4 w-4" />
            <span>New Game</span>
          </button>

          {profile ? (
            <div className="flex items-center gap-2">
              <div className="hidden items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 md:inline-flex">
                <User className="h-3.5 w-3.5" />
                <span>@{profile.username}</span>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Log out"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-neutral-950 px-3 py-2 text-xs font-semibold text-neutral-300 transition hover:border-rose-500/40 hover:text-rose-200"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Log Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-neutral-950 px-3 py-2 text-xs font-semibold text-neutral-200 transition hover:border-white/40 hover:text-white"
            >
              <LogIn className="h-4 w-4 text-neutral-300" />
              <span>Log In / Join</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
