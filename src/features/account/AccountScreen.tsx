import { Camera, Download, LogOut, Trash2 } from "lucide-react";
import { collection, getDocs } from "firebase/firestore";
import { useEffect, useState } from "react";
import { DiagnosticPanel } from "@/features/account/DiagnosticPanel";
import { ShortcutPanel } from "@/features/account/ShortcutPanel";
import { useAuth } from "@/services/auth";
import { AccountAvatar } from "@/ui/AccountAvatar";
import { requireDb } from "@/services/firebase";
import { useLibrary } from "@/services/library";
import { usePlans } from "@/services/plans";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { Page } from "@/ui/Page";
import { input } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

export function AccountScreen() {
  useTitle("Compte");
  const auth = useAuth();
  const library = useLibrary();
  const plans = usePlans();
  const modal = useModal();
  const [name, setName] = useState("");
  const [edited, setEdited] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (edited) return;
    setName(auth.profile?.displayName || auth.user?.displayName || "");
  }, [auth.profile?.displayName, auth.user?.displayName, edited]);

  const customPhoto = Boolean(auth.profile?.photoURL && auth.profile.photoURL !== (auth.user?.photoURL ?? ""));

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

  const exportData = async () => {
    if (!auth.user) return;
    const weeks = await getDocs(collection(requireDb(), "users", auth.user.uid, "weeks"));
    const payload = {
      app: "MiamBox",
      exportedAt: new Date().toISOString(),
      user: { uid: auth.user.uid, email: auth.user.email, displayName: auth.profile?.displayName ?? "" },
      categories: library.categories,
      recipes: library.recipes.filter((recipe) => recipe.ownerId === auth.user?.uid || recipe.shared),
      meta: library.meta,
      menu: plans.menu,
      shopping: plans.shopping,
      weeks: weeks.docs.map((item) => ({ id: item.id, ...item.data() })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `miambox-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Page title="Compte" lede={auth.user?.email ?? "Session en cours"}>
      <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
        <h2 className="font-display text-2xl">Photo</h2>
        <div className="flex items-center gap-4">
          <AccountAvatar
            key={auth.profile?.photoURL || auth.user?.photoURL || "initiales"}
            name={auth.profile?.displayName || auth.user?.displayName || ""}
            email={auth.user?.email ?? ""}
            photo={auth.profile?.photoURL || auth.user?.photoURL || ""}
          />
          <p className="text-sm text-ink-soft">Cette photo remplace les initiales dans l'en-tête. Sans photo, le compte Google est utilisé s'il en a une.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-line px-4 font-semibold">
            <Camera aria-hidden className="size-5" />
            {customPhoto ? "Changer la photo" : "Ajouter une photo"}
            <input
              className="sr-only"
              type="file"
              accept="image/*,.heic,.heif"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null;
                event.target.value = "";
                if (!file) return;
                void run(async () => {
                  await auth.updateProfilePhoto(file);
                  await modal.success({ title: "Photo enregistrée", body: "Elle apparaît dans l'en-tête." });
                });
              }}
            />
          </label>
          {customPhoto ? (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const confirmed = await modal.confirm({
                    title: "Retirer la photo ?",
                    body: "L'en-tête reviendra aux initiales, ou à la photo Google s'il y en a une.",
                    confirmLabel: "Retirer",
                  });
                  if (!confirmed) return;
                  await auth.updateProfilePhoto(null);
                })
              }
            >
              <Trash2 aria-hidden className="size-5" />
              Retirer
            </Button>
          ) : null}
        </div>
      </section>
      <form
        className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            await auth.updateDisplayName(name);
            setEdited(false);
            await modal.success({ title: "Nom enregistré", body: "Ce nom apparaît dans le livre et dans la famille." });
          });
        }}
      >
        <Field label="Nom affiché">
          <input className={input} value={name} maxLength={79} onChange={(event) => { setEdited(true); setName(event.target.value); }} />
        </Field>
        <Button type="submit" variant="secondary" disabled={busy} className="self-start">
          Enregistrer le nom
        </Button>
      </form>
      <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
        <h2 className="font-display text-2xl">Vos données</h2>
        <p className="text-sm text-ink-soft">L'export contient vos catégories, vos recettes, vos notes, le menu, la liste de courses et les semaines enregistrées.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => void run(exportData)}>
            <Download aria-hidden className="size-5" />
            Exporter en JSON
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() =>
              void run(async () => {
                const count = await library.seedExamples();
                await modal.info({ title: "Exemples", body: count ? `${count} recette${count > 1 ? "s" : ""} ajoutée${count > 1 ? "s" : ""}.` : "Les exemples sont déjà dans le livre." });
              })
            }
          >
            Ajouter des recettes d'exemple
          </Button>
        </div>
      </section>
      <ShortcutPanel />
      <DiagnosticPanel />
      <Button
        type="button"
        variant="secondary"
        className="self-start"
        onClick={() =>
          void run(async () => {
            const confirmed = await modal.confirm({ title: "Se déconnecter ?", body: "Vos recettes restent dans le livre. Vous pourrez vous reconnecter ensuite.", confirmLabel: "Se déconnecter" });
            if (confirmed) await auth.signOutUser();
          })
        }
      >
        <LogOut aria-hidden className="size-5" />
        Se déconnecter
      </Button>
    </Page>
  );
}
