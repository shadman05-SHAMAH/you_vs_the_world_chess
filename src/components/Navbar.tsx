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
    <header className="site-nav">
      <div className="site-nav-inner">
        <Link to="/" className="site-brand">
          <div className="site-brand-mark">
            <Globe2 className="h-5 w-5" />
          </div>
          <div>
            <div className="site-brand-title">
              YOU <span className="text-neutral-400">vs</span> THE WORLD
            </div>
            <div className="site-brand-subtitle">
              Asynchronous 3D Chess
            </div>
          </div>
        </Link>

        <div className="site-nav-actions">
          <button
            type="button"
            onClick={onOpenCustomize}
            className="nav-button"
            aria-label="Customize"
          >
            <Palette className="h-4 w-4" />
            <span className="hidden sm:inline">Customize</span>
          </button>

          <button
            type="button"
            onClick={onOpenCreate}
            className="nav-button nav-button-primary"
            aria-label="New Game"
          >
            <Plus className="h-4 w-4" />
            <span className="nav-game-label">New Game</span>
          </button>

          {profile ? (
            <div className="flex items-center gap-2">
              <div className="nav-profile">
                <User className="h-3.5 w-3.5" />
                <span>@{profile.username}</span>
              </div>
              <button
                type="button"
                onClick={logout}
                title="Log out"
                className="nav-button"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Log Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="nav-button"
              aria-label="Log In / Join"
            >
              <LogIn className="h-4 w-4" />
              <span className="nav-auth-label">Log In / Join</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
