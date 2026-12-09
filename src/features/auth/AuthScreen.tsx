import { Eye, EyeOff, LogIn, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { DiagnosticPanel } from "@/features/account/DiagnosticPanel";
import { useAuth } from "@/services/auth";
import { Button } from "@/ui/Button";
import { card, input, secondaryButton, textLink } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

export function AuthScreen() {
  useTitle("Connexion");
  const auth = useAuth();
  const modal = useModal();
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const signUp = mode === "signUp";

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      await modal.error(error);
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void run(() => (signUp ? auth.signUpEmail(email, password) : auth.signInEmail(email, password)));
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 py-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <img src="/icons/logo.svg" alt="" width={72} height={72} className="size-18 rounded-2xl" />
        <h1 className="font-display text-4xl font-semibold">MiamBox</h1>
        <p className="text-ink-soft">Le livre de recettes de la famille, sur le téléphone et hors ligne.</p>
      </div>
      {auth.bootError && <p className="rounded-2xl bg-gold-soft p-4 text-sm">{auth.bootError}</p>}
      <section className={card}>
        <h2 className="font-display text-2xl">{signUp ? "Créer un compte" : "Connexion"}</h2>
        <Button type="button" disabled={busy} onClick={() => void run(() => auth.signInGoogle())}>
          <LogIn aria-hidden className="size-5" />
          Continuer avec Google
        </Button>
        <Button type="button" variant="secondary" disabled={busy} onClick={() => void run(() => auth.signInApple())}>
          Continuer avec Apple
        </Button>
        <p className="flex items-center gap-3 text-sm text-ink-soft before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">ou</p>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Adresse électronique</span>
            <input className={input} type="email" required autoComplete="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Mot de passe</span>
            <span className="relative flex">
              <input className={`${input} pr-14`} type={showPassword ? "text" : "password"} required minLength={signUp ? 8 : undefined} autoComplete={signUp ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} />
              <button type="button" className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-ink-soft" aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={showPassword} onClick={() => setShowPassword((shown) => !shown)}>
                {showPassword ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
              </button>
            </span>
            {signUp && <span className="text-sm text-ink-soft">8 caractères minimum.</span>}
          </label>
          <button type="submit" className={secondaryButton} disabled={busy}>
            {signUp ? <UserPlus aria-hidden className="size-5" /> : <LogIn aria-hidden className="size-5" />}
            {signUp ? "Créer le compte" : "Se connecter"}
          </button>
        </form>
        <div className="flex flex-col items-center">
          {!signUp && (
            <button
              type="button"
              className={textLink}
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await auth.resetPassword(email);
                  await modal.info({ title: "Message envoyé", body: email.trim() ? `Si un compte existe pour ${email.trim()}, un lien de réinitialisation vient d'être envoyé.` : "Indiquez d'abord votre adresse." });
                })
              }
            >
              Mot de passe oublié
            </button>
          )}
          <button type="button" className={textLink} onClick={() => setMode(signUp ? "signIn" : "signUp")}>
            {signUp ? "J'ai déjà un compte" : "Créer un compte"}
          </button>
        </div>
      </section>
      <DiagnosticPanel />
    </main>
  );
}
