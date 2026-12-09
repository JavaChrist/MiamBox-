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
import { doc, getDoc, onSnapshot, updateDoc } from "firebase/firestore";
import { deleteObject, getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { describeFirebaseError, firebaseCode, storagePhotoMessage, type SignInMethod } from "@/lib/auth-errors";
import { compressImage } from "@/lib/image";
import type { UserProfile } from "@/lib/types";
import { AppError, errorMessage } from "./errors";
import { auth as firebaseAuth, db, firebaseReady, requireAuth, requireBucket, requireDb } from "./firebase";
import { profileFrom } from "./mappers";
import { ensureUser, saveDisplayName } from "./profile";
import { reportStoreStatus } from "./store-status";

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
  updateProfilePhoto: (file: File | null) => Promise<void>;
  sendVerification: () => Promise<void>;
  confirmVerification: () => Promise<void>;
}

export function needsEmailVerification(user: User | null): boolean {
  if (!user) return false;
  const passwordAccount = user.providerData.some((provider) => provider.providerId === "password");
  return passwordAccount && !user.emailVerified;
}

const AuthContext = createContext<AuthValue | null>(null);

const METHOD_KEY = "miambox-auth-method";
const POPUP_FALLBACK = new Set(["auth/popup-blocked", "auth/operation-not-supported-in-this-environment", "auth/web-storage-unsupported", "auth/internal-error"]);

function rememberMethod(method: SignInMethod): void {
  try {
    sessionStorage.setItem(METHOD_KEY, method);
  } catch {
    /* navigation privée */
  }
}

function rememberedMethod(): SignInMethod | undefined {
  try {
    const value = sessionStorage.getItem(METHOD_KEY);
    if (value === "email" || value === "google" || value === "apple") return value;
  } catch {
    /* navigation privée */
  }
  return undefined;
}

function installedApp(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
}

async function providerSignIn(provider: AuthProvider, method: SignInMethod): Promise<void> {
  const auth = requireAuth();
  rememberMethod(method);
  if (installedApp()) {
    await signInWithRedirect(auth, provider);
    return;
  }
  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    if (POPUP_FALLBACK.has(firebaseCode(error))) {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw error;
  }
}

function raise(error: unknown, method?: SignInMethod): never {
  throw new AppError(error instanceof AppError ? error.message : describeFirebaseError(error, method));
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
        if (active) setBootError(errorMessage(error, rememberedMethod()));
      })
      .finally(() => {
        if (!active || !firebaseAuth) return;
        unsubscribe = onAuthStateChanged(firebaseAuth, (next) => {
          void (async () => {
            try {
              if (next) {
                await ensureUser(next);
                const snap = await getDoc(doc(requireDb(), "users", next.uid));
                if (active) setProfile(profileFrom(snap.data()));
              }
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
    return onSnapshot(
      doc(db, "users", user.uid),
      (snap) => {
        reportStoreStatus(null);
        setProfile(profileFrom(snap.data()));
      },
      (error) => reportStoreStatus(error),
    );
  }, [user]);

  const value = useMemo<AuthValue>(
    () => ({
      configured: firebaseReady,
      ready,
      user,
      profile,
      bootError,
      async signInEmail(email, password) {
        try {
          await signInWithEmailAndPassword(requireAuth(), email.trim().toLowerCase(), password);
        } catch (error) {
          raise(error, "email");
        }
      },
      async signUpEmail(email, password) {
        if (password.length < 8) throw new AppError("Le mot de passe doit contenir au moins 8 caractères.");
        try {
          const credential = await createUserWithEmailAndPassword(requireAuth(), email.trim().toLowerCase(), password);
          await sendEmailVerification(credential.user);
        } catch (error) {
          raise(error, "email");
        }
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
        try {
          await providerSignIn(provider, "google");
        } catch (error) {
          raise(error, "google");
        }
      },
      async signInApple() {
        const provider = new OAuthProvider("apple.com");
        provider.addScope("email");
        provider.addScope("name");
        try {
          await providerSignIn(provider, "apple");
        } catch (error) {
          raise(error, "apple");
        }
      },
      async resetPassword(email) {
        if (!email.trim()) throw new AppError("Indiquez votre adresse électronique.");
        try {
          await sendPasswordResetEmail(requireAuth(), email.trim().toLowerCase());
        } catch (error) {
          raise(error, "email");
        }
      },
      async signOutUser() {
        await signOut(requireAuth());
      },
      async updateDisplayName(name) {
        const current = requireAuth().currentUser;
        if (!current) throw new AppError("Connectez-vous pour continuer.");
        const displayName = await saveDisplayName(current, name);
        try {
          await updateProfile(current, { displayName });
        } catch (error) {
          throw new AppError(`Le nom est enregistré dans le livre. Le profil Auth n'a pas suivi : ${describeFirebaseError(error)}`);
        }
        const snap = await getDoc(doc(requireDb(), "users", current.uid));
        setProfile(profileFrom(snap.data()));
        setUser(requireAuth().currentUser);
      },
      async updateProfilePhoto(file) {
        const current = requireAuth().currentUser;
        if (!current) throw new AppError("Connectez-vous pour continuer.");
        await ensureUser(current);
        const path = `users/${current.uid}/photos/profile.jpg`;
        const stored = ref(requireBucket(), path);
        let photoURL = "";
        try {
          if (file) {
            const blob = await compressImage(file, 512);
            await uploadBytes(stored, blob, { contentType: "image/jpeg" });
            const url = await getDownloadURL(stored);
            photoURL = `${url}${url.includes("?") ? "&" : "?"}v=${Date.now()}`;
          } else {
            try {
              await deleteObject(stored);
            } catch {
              /* Pas encore de photo, ou Storage indisponible pour la suppression. */
            }
          }
          await updateDoc(doc(requireDb(), "users", current.uid), { photoURL });
        } catch (error) {
          if (error instanceof AppError) throw error;
          throw new AppError(storagePhotoMessage(error));
        }
        const snap = await getDoc(doc(requireDb(), "users", current.uid));
        setProfile(profileFrom(snap.data()));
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
