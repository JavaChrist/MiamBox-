import { doc, getDocFromServer, updateDoc } from "firebase/firestore";
import { useState } from "react";
import { describeFirebaseError, domainAllowed } from "@/lib/auth-errors";
import { fetchAuthorizedDomains, probeEmailPassword, probeStorageBucket } from "@/lib/firebase-probe";
import { useAuth } from "@/services/auth";
import { requireDb } from "@/services/firebase";
import { ensureUser } from "@/services/profile";
import { Button } from "@/ui/Button";

interface Line {
  label: string;
  value: string;
}

export function DiagnosticPanel() {
  const auth = useAuth();
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    const next: Line[] = [];
    const hostname = window.location.hostname;
    next.push({ label: "Adresse du site", value: hostname });
    next.push({ label: "Application installée", value: window.matchMedia("(display-mode: standalone)").matches ? "oui" : "non" });
    const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
    const emulators = import.meta.env.VITE_FIREBASE_EMULATORS === "1";
    if (!apiKey) {
      next.push({ label: "Firebase", value: "clé web absente" });
    } else if (emulators) {
      next.push({ label: "Firebase", value: "émulateur local" });
      next.push({ label: "Domaines autorisés", value: "non appliqués par l'émulateur" });
      try {
        next.push({ label: "E-mail et mot de passe", value: await probeEmailPassword(apiKey, true) });
      } catch (error) {
        next.push({ label: "E-mail et mot de passe", value: describeFirebaseError(error) });
      }
    } else {
      try {
        const domains = await fetchAuthorizedDomains(apiKey);
        next.push({ label: "Domaines autorisés", value: domains.length ? domains.join(", ") : "aucun" });
        next.push({ label: "Ce domaine", value: domainAllowed(domains, hostname) ? "autorisé" : "absent de Firebase Authentication" });
      } catch (error) {
        next.push({ label: "Domaines autorisés", value: describeFirebaseError(error) });
      }
      try {
        next.push({ label: "E-mail et mot de passe", value: await probeEmailPassword(apiKey) });
      } catch (error) {
        next.push({ label: "E-mail et mot de passe", value: describeFirebaseError(error) });
      }
    }
    next.push({ label: "Google et Apple", value: "leur activation se voit au message affiché au moment de la connexion" });
    const bucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
    if (emulators) next.push({ label: "Storage", value: "émulateur local" });
    else if (!bucket) next.push({ label: "Storage", value: "bucket absent de la configuration" });
    else {
      try {
        next.push({ label: "Storage", value: await probeStorageBucket(bucket) });
      } catch (error) {
        next.push({ label: "Storage", value: describeFirebaseError(error) });
      }
    }
    const user = auth.user;
    if (!user) {
      next.push({ label: "Session", value: "non connecté" });
      next.push({ label: "Profil Firestore", value: "connectez-vous pour le tester" });
    } else {
      next.push({ label: "Session", value: user.email || user.uid });
      next.push({ label: "Adresse confirmée", value: user.emailVerified ? "oui" : "non" });
      next.push({ label: "Fournisseurs", value: user.providerData.map((item) => item.providerId).join(", ") || "aucun" });
      try {
        const ref = doc(requireDb(), "users", user.uid);
        const snap = await getDocFromServer(ref);
        next.push({ label: "Lecture du profil", value: snap.exists() ? "oui" : "document absent" });
        if (!snap.exists()) {
          await ensureUser(user);
          next.push({ label: "Écriture du profil", value: "document créé" });
        } else {
          const displayName = String(snap.data()?.displayName ?? "");
          await updateDoc(ref, { displayName: displayName.slice(0, 79) });
          next.push({ label: "Écriture du profil", value: "oui" });
        }
      } catch (error) {
        next.push({ label: "Profil Firestore", value: describeFirebaseError(error) });
      }
    }
    setLines(next);
    setBusy(false);
  };

  return (
    <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
      <h2 className="font-display text-2xl">Diagnostic</h2>
      <p className="text-sm text-ink-soft">Vérifie le domaine, la connexion par e-mail, Storage, et la lecture ou l'écriture de votre profil. Aucun secret n'est affiché.</p>
      <Button type="button" variant="secondary" className="self-start" disabled={busy} onClick={() => void run()}>
        {busy ? "Vérification…" : "Lancer le diagnostic"}
      </Button>
      {lines.length > 0 && (
        <dl className="grid gap-2 text-sm">
          {lines.map((line) => (
            <div key={line.label} className="grid gap-1 sm:grid-cols-[12rem_1fr]">
              <dt className="font-semibold">{line.label}</dt>
              <dd className="text-ink-soft">{line.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
