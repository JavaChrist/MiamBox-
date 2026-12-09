import { FileText, Globe, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { textFromPdf } from "@/lib/pdf-text";
import { storeDraft } from "@/lib/recipe-draft";
import { extractRecipe, importRecipeUrl } from "@/services/assistant";
import { Button } from "@/ui/Button";
import { Page } from "@/ui/Page";
import { input } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

type Mode = "texte" | "fichier" | "url";

export function ImportScreen() {
  useTitle("Importer");
  const navigate = useNavigate();
  const modal = useModal();
  const [mode, setMode] = useState<Mode>("texte");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);

  const review = (draft: Awaited<ReturnType<typeof extractRecipe>>) => {
    storeDraft(draft);
    navigate("/recettes/nouvelle", { state: { draft } });
  };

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
    <Page title="Importer une recette" lede="Collez un texte, un fichier ou une adresse. Vous relisez tout avant d'enregistrer." back={{ to: "/recettes", label: "Recettes" }}>
      <div className="grid grid-cols-3 gap-2" role="tablist">
        {(
          [
            ["texte", "Texte"],
            ["fichier", "Fichier"],
            ["url", "Adresse"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={mode === id} className={mode === id ? "min-h-12 rounded-xl bg-gold-solid font-semibold text-on-gold" : "min-h-12 rounded-xl border border-line"} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>

      {mode === "texte" && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => review(await extractRecipe(text)));
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Texte de la recette</span>
            <textarea className={`${input} min-h-56 py-3`} required value={text} onChange={(event) => setText(event.target.value)} placeholder="Collez ici la recette, même en vrac." />
          </label>
          <Button type="submit" disabled={busy}>
            {busy ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <FileText aria-hidden className="size-5" />}
            Analyser le texte
          </Button>
        </form>
      )}

      {mode === "fichier" && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const input = event.currentTarget.elements.namedItem("fichier");
            const file = input instanceof HTMLInputElement ? input.files?.[0] : undefined;
            if (!file) return;
            void run(async () => {
              const content = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf" ? await textFromPdf(file) : await file.text();
              if (!content.trim()) throw new Error("Aucun texte n'a été trouvé dans ce fichier.");
              review(await extractRecipe(content));
            });
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Fichier .txt ou .pdf</span>
            <input
              name="fichier"
              className={input}
              type="file"
              accept=".txt,.pdf,text/plain,application/pdf"
              required
              onChange={(event) => setFileName(event.target.files?.[0]?.name ?? "")}
            />
          </label>
          {fileName && <p className="text-sm text-ink-soft">{fileName}</p>}
          <p className="text-sm text-ink-soft">Le PDF est lu sur votre appareil. Seul le texte extrait est envoyé à l'assistant.</p>
          <Button type="submit" disabled={busy}>
            {busy ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <FileText aria-hidden className="size-5" />}
            Lire le fichier
          </Button>
        </form>
      )}

      {mode === "url" && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => review(await importRecipeUrl(url)));
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold">Adresse de la page</span>
            <input className={input} type="url" required placeholder="https://" value={url} onChange={(event) => setUrl(event.target.value)} />
          </label>
          <p className="text-sm text-ink-soft">Si la page contient une recette schema.org, elle est reprise telle quelle. Sinon, l'assistant en extrait le texte.</p>
          <Button type="submit" disabled={busy}>
            {busy ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Globe aria-hidden className="size-5" />}
            Lire la page
          </Button>
        </form>
      )}
    </Page>
  );
}
