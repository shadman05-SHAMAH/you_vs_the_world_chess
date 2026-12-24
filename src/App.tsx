import React, { useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Navbar } from "./components/Navbar";
import { AuthModal } from "./components/AuthModal";
import { CreateGameModal } from "./components/CreateGameModal";
import { CustomizationDrawer } from "./components/CustomizationDrawer";
import { LandingPage } from "./pages/LandingPage";
import { GamePage } from "./pages/GamePage";

const AppShell: React.FC = () => {
  const { profile } = useAuth();
  const [authModal, setAuthModal] = useState<{
    open: boolean;
    mode: "register" | "login";
    reason?: string;
    afterAuthOpenCreate?: boolean;
  }>({ open: false, mode: "register" });
  const [createOpen, setCreateOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const handleOpenAuth = (mode: "register" | "login" = "register", reason?: string) => {
    setAuthModal({ open: true, mode, reason, afterAuthOpenCreate: false });
  };

  const handleOpenCreate = () => {
    if (!profile) {
      setAuthModal({
        open: true,
        mode: "register",
        reason: "First create a quick username and password so the room belongs to you.",
        afterAuthOpenCreate: true,
      });
      return;
    }
    setCreateOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#030305] text-neutral-100">
      <Navbar
        onOpenAuth={handleOpenAuth}
        onOpenCreate={handleOpenCreate}
        onOpenCustomize={() => setCustomizeOpen(true)}
      />

      <Routes>
        <Route
          path="/"
          element={
            <LandingPage
              onOpenAuth={handleOpenAuth}
              onOpenCreate={handleOpenCreate}
              onOpenCustomize={() => setCustomizeOpen(true)}
            />
          }
        />
        <Route
          path="/game/:roomCode"
          element={
            <GamePage
              onOpenAuth={handleOpenAuth}
              onOpenCustomize={() => setCustomizeOpen(true)}
            />
          }
        />
      </Routes>

      <AuthModal
        open={authModal.open}
        initialMode={authModal.mode}
        reason={authModal.reason}
        onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
        onSuccess={() => {
          if (authModal.afterAuthOpenCreate) {
            setCreateOpen(true);
          }
        }}
      />

      <CreateGameModal open={createOpen} onClose={() => setCreateOpen(false)} />

      <CustomizationDrawer
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
      />
    </div>
  );
};

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
