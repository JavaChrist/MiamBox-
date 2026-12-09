import { ChevronDown, ChevronRight, Copy, KeyRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/services/auth";
import { issueImportToken, readImportToken, revokeImportToken } from "@/services/import-token";
import { Button } from "@/ui/Button";
import { useModal } from "@/ui/modal/ModalProvider";

export function ShortcutPanel() {
  const auth = useAuth();
  const modal = useModal();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(false);
  const [revealed, setRevealed] = useState("");

  useEffect(() => {
    const uid = auth.user?.uid;
    if (!uid) return;
    void readImportToken(uid).then((token) => setActive(Boolean(token))).catch(() => setActive(false));
  }, [auth.user?.uid]);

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
    <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
      <h2 className="font-display text-2xl">Raccourci iPhone</h2>
      <p className="text-sm text-ink-soft">Envoie une note, avec sa photo, depuis l'app Raccourcis. Le jeton ne s'affiche qu'une fois.</p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={busy || !auth.user}
          onClick={() =>
            void run(async () => {
              if (!auth.user) return;
              if (active) {
                const confirmed = await modal.confirm({
                  title: "Créer un nouveau jeton ?",
                  body: "L'ancien raccourci ne fonctionnera plus tant que vous n'y collez pas le nouveau jeton.",
                  confirmLabel: "Créer",
                });
                if (!confirmed) return;
              }
              const token = await issueImportToken(auth.user.uid);
              setRevealed(token);
              setActive(true);
            })
          }
        >
          <KeyRound aria-hidden className="size-5" />
          {active ? "Nouveau jeton" : "Créer un jeton"}
        </Button>
        {active && (
          <Button
            type="button"
            variant="secondary"
            disabled={busy || !auth.user}
            onClick={() =>
              void run(async () => {
                if (!auth.user) return;
                const confirmed = await modal.confirm({
                  title: "Révoquer le jeton ?",
                  body: "Le raccourci iPhone ne pourra plus importer tant qu'un nouveau jeton n'est pas collé dedans.",
                  confirmLabel: "Révoquer",
                });
                if (!confirmed) return;
                await revokeImportToken(auth.user.uid);
                setActive(false);
                setRevealed("");
              })
            }
          >
            Révoquer le jeton
          </Button>
        )}
      </div>
      {revealed && (
        <div className="flex flex-col gap-2 rounded-2xl bg-abyss p-3">
          <p className="text-sm font-semibold">Copiez ce jeton maintenant. Il ne sera plus affiché.</p>
          <code className="break-all text-sm">{revealed}</code>
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            onClick={() =>
              void navigator.clipboard.writeText(revealed).then(() => modal.success({ title: "Jeton copié", body: "Collez-le dans l'en-tête Authorization du raccourci." }))
            }
          >
            <Copy aria-hidden className="size-5" />
            Copier
          </Button>
        </div>
      )}
      <button type="button" className="flex min-h-11 items-center gap-2 text-left font-semibold" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? <ChevronDown aria-hidden className="size-4" /> : <ChevronRight aria-hidden className="size-4" />}
        Mode d'emploi du raccourci
      </button>
      {open && (
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm text-ink-soft">
          <li>Dans Raccourcis, créez « Envoyer à MiamBox ». Activez Afficher dans la feuille de partage, et n'acceptez que le texte et les images.</li>
          <li>Obtenir le texte de l'entrée. Obtenir les images de l'entrée.</li>
          <li>S'il y a une image : Redimensionner à 1600 de large, Convertir en JPEG, Encoder en Base64. Le fichier doit rester sous 4 Mo.</li>
          <li>
            Obtenir le contenu de l'URL, POST <span className="break-all">https://miam-box.vercel.app/api/shortcut-import</span>. En-tête Authorization : Bearer puis le jeton. En-tête Content-Type : application/json.
          </li>
          <li>Corps JSON : text (la note), image (le Base64, vide sinon), imageType (image/jpeg).</li>
          <li>Lire title si ok est vrai, sinon error, et afficher une notification.</li>
          <li>Dans Notes, Partager, puis Envoyer à MiamBox. La recette est privée. Une section inconnue devient À classer.</li>
        </ol>
      )}
    </section>
  );
}
