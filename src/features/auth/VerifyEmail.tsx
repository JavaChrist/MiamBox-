import { MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/services/auth";
import { Button } from "@/ui/Button";
import { card, textLink } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

const RESEND_DELAY_MS = 60_000;

export function VerifyEmail() {
  useTitle("Confirmez votre adresse");
  const auth = useAuth();
  const modal = useModal();
  const [busy, setBusy] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const cooldown = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));
  const email = auth.user?.email ?? "";

  useEffect(() => {
    if (cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntil]);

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

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <section className={card}>
        <MailCheck aria-hidden className="size-10 text-gold" />
        <h1 className="font-display text-3xl font-semibold">Confirmez votre adresse</h1>
        <p className="text-ink-soft">
          Un lien a été envoyé à {email || "votre adresse"}. Tant qu'il n'est pas ouvert, personne ne peut utiliser cette adresse pour rejoindre une famille.
        </p>
        <Button type="button" disabled={busy} onClick={() => void run(() => auth.confirmVerification())}>
          J'ai confirmé
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={busy || cooldown > 0}
          onClick={() =>
            void run(async () => {
              await auth.sendVerification();
              setCooldownUntil(Date.now() + RESEND_DELAY_MS);
              await modal.success({ title: "Lien envoyé", body: `Un nouveau message part vers ${email}.` });
            })
          }
        >
          {cooldown > 0 ? `Renvoyer dans ${cooldown} s` : "Renvoyer le lien"}
        </Button>
        <button type="button" className={`${textLink} self-center`} disabled={busy} onClick={() => void run(() => auth.signOutUser())}>
          Se déconnecter
        </button>
      </section>
    </main>
  );
}
