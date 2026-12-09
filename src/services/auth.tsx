import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type AuthProvider,
  type User,
} from "firebase/auth";
import { GoogleAuthProvider, OAuthProvider } from "firebase/auth";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { UserProfile } from "@/lib/types";
import { AppError, errorMessage } from "./errors";
import { auth as firebaseAuth, db, firebaseReady, requireAuth, requireDb } from "./firebase";
import { profileFrom } from "./mappers";
import { ensureUser } from "./profile";

interface AuthValue {
  configured: boolean;
  ready: boolean;
  user: User | null;
  profile: UserProfile | null;
  bootError: string | null;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string) => Promise<void>;
  signInGoogle: () => Promise<void>;
  signInApple: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  updateDisplayName: (name: string) => Promise<void>;
  sendVerification: () => Promise<void>;
  confirmVerification: () => Promise<void>;
}

export function needsEmailVerification(user: User | null): boolean {
  if (!user) return false;
  const passwordAccount = user.providerData.some((provider) => provider.providerId === "password");
  return passwordAccount && !user.emailVerified;
}

const AuthContext = createContext<AuthValue | null>(null);

async function providerSignIn(provider: AuthProvider): Promise<void> {
  const auth = requireAuth();
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String((error as { code: string }).code) : "";
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw error;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!firebaseReady);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseAuth) return;
    let unsubscribe = () => {};
    let active = true;
    void getRedirectResult(firebaseAuth)
      .catch((error: unknown) => {
        if (active) setBootError(errorMessage(error));
      })
      .finally(() => {
        if (!active || !firebaseAuth) return;
        unsubscribe = onAuthStateChanged(firebaseAuth, (next) => {
          void (async () => {
            try {
              if (next) await ensureUser(next);
              if (!active) return;
              setUser(next);
              setBootError(null);
            } catch (error) {
              if (!active) return;
              setUser(next);
              setBootError(errorMessage(error));
            } finally {
              if (active) setReady(true);
            }
          })();
        });
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!db || !user) {
      setProfile(null);
      return;
    }
    return onSnapshot(doc(db, "users", user.uid), (snap) => setProfile(profileFrom(snap.data())));
  }, [user]);

  const value = useMemo<AuthValue>(
    () => ({
      configured: firebaseReady,
      ready,
      user,
      profile,
      bootError,
      async signInEmail(email, password) {
        await signInWithEmailAndPassword(requireAuth(), email.trim().toLowerCase(), password);
      },
      async signUpEmail(email, password) {
        if (password.length < 8) throw new AppError("Le mot de passe doit contenir au moins 8 caractères.");
        const credential = await createUserWithEmailAndPassword(requireAuth(), email.trim().toLowerCase(), password);
        await sendEmailVerification(credential.user);
      },
      async sendVerification() {
        const current = requireAuth().currentUser;
        if (!current) throw new AppError("Connectez-vous pour continuer.");
        await sendEmailVerification(current);
      },
      async confirmVerification() {
        const current = requireAuth().currentUser;
        if (!current) throw new AppError("Connectez-vous pour continuer.");
        await reload(current);
        await current.getIdToken(true);
        const refreshed = requireAuth().currentUser;
        setUser(refreshed);
        if (needsEmailVerification(refreshed)) {
          throw new AppError("L'adresse n'est pas encore confirmée. Ouvrez le lien reçu, puis réessayez.");
        }
      },
      async signInGoogle() {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: "select_account" });
        await providerSignIn(provider);
      },
      async signInApple() {
        const provider = new OAuthProvider("apple.com");
        provider.addScope("email");
        provider.addScope("name");
        await providerSignIn(provider);
      },
      async resetPassword(email) {
        if (!email.trim()) throw new AppError("Indiquez votre adresse électronique.");
        await sendPasswordResetEmail(requireAuth(), email.trim().toLowerCase());
      },
      async signOutUser() {
        await signOut(requireAuth());
      },
      async updateDisplayName(name) {
        const current = requireAuth().currentUser;
        if (!current) throw new AppError("Connectez-vous pour continuer.");
        const displayName = name.trim();
        if (!displayName) throw new AppError("Le nom ne peut pas être vide.");
        await updateProfile(current, { displayName });
        await updateDoc(doc(requireDb(), "users", current.uid), { displayName });
      },
    }),
    [bootError, profile, ready, user],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return value;
}
