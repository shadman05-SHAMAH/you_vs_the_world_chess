import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { invokeEdgeFunction, supabase } from "../lib/supabase";
import {
  DEFAULT_PREFERENCES,
  loadLocalPreferences,
  saveLocalPreferences,
} from "../lib/customization";
import type { PlayerPreferences, Profile } from "../types/chess";

interface AuthResponse {
  session: Session;
  user: User;
  profile: Profile;
}

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  preferences: PlayerPreferences;
  updatePreferences: (patch: Partial<PlayerPreferences>) => void;
  resetPreferences: () => void;
  registerWithUsername: (username: string, password: string) => Promise<Profile>;
  loginWithUsername: (username: string, password: string) => Promise<Profile>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [preferences, setPreferences] = useState<PlayerPreferences>(() =>
    loadLocalPreferences(),
  );

  const loadProfileAndPrefs = useCallback(async (userId: string) => {
    const [{ data: prof }, { data: prefRow }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("player_preferences").select("preferences").eq("player_id", userId).maybeSingle(),
    ]);

    if (prof) {
      setProfile(prof as Profile);
    }
    if (prefRow?.preferences && typeof prefRow.preferences === "object") {
      const merged = { ...DEFAULT_PREFERENCES, ...loadLocalPreferences(), ...(prefRow.preferences as Partial<PlayerPreferences>) };
      setPreferences(merged);
      saveLocalPreferences(merged);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        await loadProfileAndPrefs(sessionUser.id);
      }
      if (mounted) setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      if (sessionUser) {
        await loadProfileAndPrefs(sessionUser.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfileAndPrefs]);

  const registerWithUsername = useCallback(
    async (username: string, password: string): Promise<Profile> => {
      const data = await invokeEdgeFunction<AuthResponse>("auth-username", {
        action: "register",
        username,
        password,
      });

      await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
      setUser(data.user);
      setProfile(data.profile);

      // Persist local customization choices to new profile
      const currentPrefs = loadLocalPreferences();
      await supabase.from("player_preferences").upsert({
        player_id: data.profile.id,
        preferences: currentPrefs,
        updated_at: new Date().toISOString(),
      });

      return data.profile;
    },
    [],
  );

  const loginWithUsername = useCallback(
    async (username: string, password: string): Promise<Profile> => {
      const data = await invokeEdgeFunction<AuthResponse>("auth-username", {
        action: "login",
        username,
        password,
      });

      await supabase.auth.setSession({
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      });
      setUser(data.user);
      setProfile(data.profile);
      await loadProfileAndPrefs(data.profile.id);

      return data.profile;
    },
    [loadProfileAndPrefs],
  );

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<PlayerPreferences>) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        saveLocalPreferences(next);
        if (user) {
          supabase
            .from("player_preferences")
            .upsert({
              player_id: user.id,
              preferences: next,
              updated_at: new Date().toISOString(),
            })
            .then(() => {});
        }
        return next;
      });
    },
    [user],
  );

  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
    saveLocalPreferences(DEFAULT_PREFERENCES);
    if (user) {
      supabase
        .from("player_preferences")
        .upsert({
          player_id: user.id,
          preferences: DEFAULT_PREFERENCES,
          updated_at: new Date().toISOString(),
        })
        .then(() => {});
    }
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        preferences,
        updatePreferences,
        resetPreferences,
        registerWithUsername,
        loginWithUsername,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
