import type { Session } from "@supabase/supabase-js";
import { create } from "zustand";
import type { CurrentUser } from "../../../shared/api/types";

type SessionState = {
  initialized: boolean;
  session: Session | null;
  currentUser: CurrentUser | null;
  signInNotice: string | null;
  setSignInNotice: (notice: string | null) => void;
  setSession: (session: Session | null) => void;
  setCurrentUser: (user: CurrentUser | null) => void;
};

export const useSessionStore = create<SessionState>((set) => ({
  initialized: false,
  session: null,
  currentUser: null,
  signInNotice: null,
  setSignInNotice: (signInNotice) => set({ signInNotice }),
  setSession: (session) => set({
    session,
    initialized: true,
    ...(!session && { currentUser: null }),
  }),
  setCurrentUser: (currentUser) => set({ currentUser }),
}));
