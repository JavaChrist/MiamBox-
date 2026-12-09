import { Camera, ChevronDown, ChevronUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { createId } from "@/lib/id";
import { clearDraft, normalizeDraft, readDraft } from "@/lib/recipe-draft";
import { sectionOptions } from "@/lib/sections";
import { ALLERGEN_TAGS, COSTS, DIET_TAGS, DIFFICULTIES, MEALS, UNIT_SUGGESTIONS, type Cost, type Difficulty, type Ingredient, type MealId, type RecipeDraft, type Step } from "@/lib/types";
import { fold } from "@/lib/units";
import { useAuth } from "@/services/auth";
import { useFamily } from "@/services/family";
import { metaOf, useLibrary } from "@/services/library";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { Page } from "@/ui/Page";
import { iconButton, input, selectField } from "@/ui/styles";
import { PhotoUploadError } from "@/services/recipe-store";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

function blankIngredient(): Ingredient {
  return { id: createId(), quantity: null, unit: "", name: "" };
}

function blankStep(): Step {
  return { id: createId(), text: "", restMinutes: null };
}

function parseQty(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function RecipeForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const modal = useModal();
  const { user } = useAuth();
  const library = useLibrary();
  const family = useFamily();
  const existing = id ? library.recipeById(id) : undefined;
  const routeState = location.state as { draft?: RecipeDraft; fresh?: boolean; photo?: File; fromImport?: boolean } | null;
  const initialDraft = useMemo(() => {
    if (id) return null;
    if (routeState?.fresh) {
      clearDraft();
      return null;
    }
    return routeState?.draft ? normalizeDraft(routeState.draft) : readDraft();
  }, [id, routeState]);
  const [title, setTitle] = useState(initialDraft?.title ?? "");
  const [categoryId, setCategoryId] = useState("");
  const [categoryName, setCategoryName] = useState(initialDraft?.categoryName ?? "");
  const [servings, setServings] = useState(String(initialDraft?.servings ?? 4));
  const [prep, setPrep] = useState(initialDraft?.prepMinutes ? String(initialDraft.prepMinutes) : "");
  const [cook, setCook] = useState(initialDraft?.cookMinutes ? String(initialDraft.cookMinutes) : "");
  const [rest, setRest] = useState(initialDraft?.restMinutes ? String(initialDraft.restMinutes) : "");
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDraft?.difficulty ?? "facile");
  const [cost, setCost] = useState<Cost>(initialDraft?.cost ?? "bon-marche");
  const [ingredients, setIngredients] = useState<Ingredient[]>(initialDraft?.ingredients.length ? initialDraft.ingredients : [blankIngredient()]);
  const [steps, setSteps] = useState<Step[]>(initialDraft?.steps.length ? initialDraft.steps : [blankStep()]);
  const [tags, setTags] = useState<string[]>(initialDraft?.tags ?? []);
  const [meals, setMeals] = useState<MealId[]>(initialDraft?.meals ?? []);
  const [customTag, setCustomTag] = useState("");
  const [notes, setNotes] = useState(initialDraft?.notes ?? "");
  const [shared, setShared] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(routeState?.photo instanceof File ? routeState.photo : null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const notesSynced = useRef(false);
  const isAuthor = !existing || existing.ownerId === user?.uid;
  useTitle(initialDraft ? "Vérifier la recette" : existing ? "Modifier la recette" : "Nouvelle recette");

  if (existing && loadedId !== existing.id) {
    setLoadedId(existing.id);
    setTitle(existing.title);
    setCategoryId(existing.categoryId ?? "");
    setCategoryName(existing.categoryName);
    setServings(String(existing.servings));
    setPrep(existing.prepMinutes ? String(existing.prepMinutes) : "");
    setCook(existing.cookMinutes ? String(existing.cookMinutes) : "");
    setRest(existing.restMinutes ? String(existing.restMinutes) : String(existing.steps.reduce((sum, step) => sum + (step.restMinutes ?? 0), 0) || ""));
    setDifficulty(existing.difficulty ?? "facile");
    setCost(existing.cost ?? "bon-marche");
    setIngredients(existing.ingredients.length ? existing.ingredients : [blankIngredient()]);
    setSteps(existing.steps.length ? existing.steps : [blankStep()]);
    setTags(existing.tags);
    setMeals(existing.meals ?? []);
    setNotes(metaOf(library.meta, existing.id).notes);
    setShared(existing.shared);
    setPreview(existing.photoUrl);
    setPhotoFile(null);
    setRemovePhoto(false);
  }

  useEffect(() => {
    if (!existing || notesSynced.current) return;
    const value = metaOf(library.meta, existing.id).notes;
    if (!value) return;
    notesSynced.current = true;
    setNotes(value);
  }, [existing, library.meta]);

  useEffect(() => {
    if (categoryId || !categoryName) return;
    const match = library.categories.find((category) => fold(category.name) === fold(categoryName));
    if (match) setCategoryId(match.id);
  }, [categoryId, categoryName, library.categories]);

  useEffect(() => {
    if (!photoFile) return;
    const url = URL.createObjectURL(photoFile);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  const knownTags = [...DIET_TAGS, ...ALLERGEN_TAGS];
  const extraTags = tags.filter((tag) => !knownTags.some((item) => fold(item) === fold(tag)));

  const chooseCategory = (nextId: string) => {
    setCategoryId(nextId);
    const match = library.categories.find((category) => category.id === nextId);
    setCategoryName(match?.name ?? "");
  };

  const toggleTag = (tag: string) => {
    setTags((current) => (current.some((item) => fold(item) === fold(tag)) ? current.filter((item) => fold(item) !== fold(tag)) : [...current, tag]));
  };

  const move = <T,>(items: T[], index: number, delta: number): T[] => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return items;
    const next = [...items];
    const [item] = next.splice(index, 1);
    if (item === undefined) return items;
    next.splice(target, 0, item);
    return next;
  };

  const save = async () => {
    setBusy(true);
    const draft = normalizeDraft({
      title,
      categoryName,
      servings: Number(servings),
      prepMinutes: prep,
      cookMinutes: cook,
      restMinutes: rest,
      difficulty,
      cost,
      ingredients,
      steps,
      tags,
      meals,
      notes,
    });
    const persist = async (file: File | null, dropPhoto: boolean) => {
      const saved = await library.save({
        id: existing?.id,
        title: draft.title === "Recette importée" && !title.trim() ? "" : title.trim(),
        categoryId: categoryId || null,
        categoryName: categoryName.trim(),
        servings: Number(servings) || draft.servings,
        ingredients,
        steps,
        prepMinutes: draft.prepMinutes,
        cookMinutes: draft.cookMinutes,
        restMinutes: draft.restMinutes,
        difficulty,
        cost,
        tags,
        meals,
        shared: isAuthor ? shared && Boolean(family.family) : Boolean(existing?.shared),
        photoFile: file,
        removePhoto: dropPhoto,
        notes,
      });
      clearDraft();
      if (routeState?.fromImport) {
        const again = await modal.confirm({
          title: "Recette enregistrée",
          body: file ? "La photo a été jointe. Vous pouvez en coller une autre tout de suite." : "Vous pouvez en coller une autre tout de suite.",
          confirmLabel: "Importer une autre recette",
          cancelLabel: "Voir la recette",
        });
        if (again) {
          navigate("/importer", { replace: true, state: { reset: true } });
          return;
        }
      }
      navigate(`/recettes/${saved.id}`);
    };
    try {
      await persist(photoFile, removePhoto && !photoFile);
    } catch (error) {
      if (error instanceof PhotoUploadError) {
        const without = await modal.confirm({
          title: "Photo non envoyée",
          body: `${error.message} Enregistrer la recette sans la photo ?`,
          confirmLabel: "Enregistrer sans la photo",
          cancelLabel: "Revenir au formulaire",
        });
        if (without) {
          try {
            await persist(null, true);
          } catch (again) {
            await modal.error(again);
          }
        }
      } else {
        await modal.error(error);
      }
    } finally {
      setBusy(false);
    }
  };

  if (id && !existing) {
    return (
      <Page title={library.loading ? "Recette" : "Recette introuvable"} back={{ to: "/recettes", label: "Recettes" }}>
        <p className="text-ink-soft">{library.loading ? "Chargement…" : "Cette recette est introuvable."}</p>
      </Page>
    );
  }

  return (
    <Page
      title={initialDraft ? "Vérifier avant d'enregistrer" : existing ? "Modifier la recette" : "Nouvelle recette"}
      lede={initialDraft ? "Relisez le texte, corrigez-le, puis enregistrez-le dans le livre." : "Titre, quantités, étapes et photo."}
      back={{ to: existing ? `/recettes/${existing.id}` : "/livre", label: "Retour" }}
    >
      <form
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <section className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-5">
          <Field label="Titre">
            <input className={input} required value={title} onChange={(event) => setTitle(event.target.value)} />
          </Field>
          <Field label="Section">
            <select className={selectField} value={categoryId} onChange={(event) => chooseCategory(event.target.value)}>
              <option value="">Sans section</option>
              {sectionOptions(library.categories).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Personnes" hint="Quantités de base">
              <input className={input} inputMode="numeric" min={1} required value={servings} onChange={(event) => setServings(event.target.value)} />
            </Field>
            <Field label="Préparation (min)">
              <input className={input} inputMode="numeric" value={prep} onChange={(event) => setPrep(event.target.value)} />
            </Field>
            <Field label="Cuisson (min)">
              <input className={input} inputMode="numeric" value={cook} onChange={(event) => setCook(event.target.value)} />
            </Field>
            <Field label="Repos (min)" hint="Affiché dans le résumé, sans minuteur.">
              <input className={input} inputMode="numeric" value={rest} onChange={(event) => setRest(event.target.value)} />
            </Field>
            <Field label="Difficulté">
              <select className={selectField} value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty)}>
                {DIFFICULTIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Coût">
              <select className={selectField} value={cost} onChange={(event) => setCost(event.target.value as Cost)}>
                {COSTS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
          <h2 className="font-display text-2xl">Photo</h2>
          {preview && !removePhoto ? <img src={preview} alt="" className="aspect-[16/9] w-full rounded-2xl object-cover" /> : <p className="text-sm text-ink-soft">Aucune photo pour le moment.</p>}
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-line px-4 font-semibold">
              <Camera aria-hidden className="size-5" />
              Prendre une photo
              <input
                className="sr-only"
                type="file"
                accept="image/*,.heic,.heif"
                capture="environment"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  setPhotoFile(file);
                  setRemovePhoto(false);
                }}
              />
            </label>
            <label className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-line px-4 font-semibold">
              <ImagePlus aria-hidden className="size-5" />
              Choisir une image
              <input
                className="sr-only"
                type="file"
                accept="image/*,.heic,.heif"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  setPhotoFile(file);
                  setRemovePhoto(false);
                }}
              />
            </label>
            {(preview || existing?.photoUrl) && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setPhotoFile(null);
                  setPreview(null);
                  setRemovePhoto(true);
                }}
              >
                Retirer
              </Button>
            )}
          </div>
          <p className="text-sm text-ink-soft">La photo est compressée avant l'envoi.</p>
        </section>

        <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl">Ingrédients</h2>
            <Button type="button" variant="secondary" onClick={() => setIngredients((current) => [...current, blankIngredient()])}>
              <Plus aria-hidden className="size-4" />
              Ajouter
            </Button>
          </div>
          <ul className="flex flex-col gap-3">
            {ingredients.map((item, index) => (
              <li key={item.id} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[5.5rem_6.5rem_1fr_auto]">
                <input
                  aria-label={`Quantité ${index + 1}`}
                  className={input}
                  inputMode="decimal"
                  placeholder="Qté"
                  value={item.quantity ?? ""}
                  onChange={(event) => setIngredients((current) => current.map((row) => (row.id === item.id ? { ...row, quantity: parseQty(event.target.value) } : row)))}
                />
                <input
                  aria-label={`Unité ${index + 1}`}
                  className={input}
                  list="unites"
                  placeholder="Unité"
                  value={item.unit}
                  onChange={(event) => setIngredients((current) => current.map((row) => (row.id === item.id ? { ...row, unit: event.target.value } : row)))}
                />
                <input
                  aria-label={`Ingrédient ${index + 1}`}
                  className={input}
                  placeholder="Nom"
                  value={item.name}
                  onChange={(event) => setIngredients((current) => current.map((row) => (row.id === item.id ? { ...row, name: event.target.value } : row)))}
                />
                <span className="flex">
                  <button type="button" className={iconButton} aria-label="Monter" onClick={() => setIngredients((current) => move(current, index, -1))}>
                    <ChevronUp aria-hidden className="size-4" />
                  </button>
                  <button type="button" className={iconButton} aria-label="Descendre" onClick={() => setIngredients((current) => move(current, index, 1))}>
                    <ChevronDown aria-hidden className="size-4" />
                  </button>
                  <button type="button" className={iconButton} aria-label="Retirer l'ingrédient" onClick={() => setIngredients((current) => current.filter((row) => row.id !== item.id))}>
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <datalist id="unites">
            {UNIT_SUGGESTIONS.map((unit) => (
              <option key={unit} value={unit} />
            ))}
          </datalist>
        </section>

        <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl">Étapes</h2>
            <Button type="button" variant="secondary" onClick={() => setSteps((current) => [...current, blankStep()])}>
              <Plus aria-hidden className="size-4" />
              Ajouter
            </Button>
          </div>
          <ol className="flex flex-col gap-4">
            {steps.map((step, index) => (
              <li key={step.id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Étape {index + 1}</span>
                  <span className="flex">
                    <button type="button" className={iconButton} aria-label="Monter l'étape" onClick={() => setSteps((current) => move(current, index, -1))}>
                      <ChevronUp aria-hidden className="size-4" />
                    </button>
                    <button type="button" className={iconButton} aria-label="Descendre l'étape" onClick={() => setSteps((current) => move(current, index, 1))}>
                      <ChevronDown aria-hidden className="size-4" />
                    </button>
                    <button type="button" className={iconButton} aria-label="Retirer l'étape" onClick={() => setSteps((current) => current.filter((row) => row.id !== step.id))}>
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  </span>
                </div>
                <textarea className={`${input} min-h-24 py-3`} value={step.text} onChange={(event) => setSteps((current) => current.map((row) => (row.id === step.id ? { ...row, text: event.target.value } : row)))} />
              </li>
            ))}
          </ol>
        </section>

        <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
          <h2 className="font-display text-2xl">Repas</h2>
          <p className="text-sm text-ink-soft">Sert à proposer la recette au bon moment de la semaine. Un plat peut convenir au déjeuner et au dîner.</p>
          <div className="flex flex-wrap gap-2">
            {MEALS.map((meal) => {
              const active = meals.includes(meal.id);
              return (
                <button
                  key={meal.id}
                  type="button"
                  aria-pressed={active}
                  className={active ? "rounded-full bg-gold-solid px-3 py-2 text-sm font-semibold text-on-gold" : "rounded-full border border-line px-3 py-2 text-sm"}
                  onClick={() => setMeals((current) => (current.includes(meal.id) ? current.filter((item) => item !== meal.id) : [...current, meal.id]))}
                >
                  {meal.label}
                </button>
              );
            })}
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
          <h2 className="font-display text-2xl">Régime et allergènes</h2>
          <div className="flex flex-wrap gap-2">
            {[...knownTags, ...extraTags].map((tag) => {
              const active = tags.some((item) => fold(item) === fold(tag));
              return (
                <button key={tag} type="button" aria-pressed={active} className={active ? "rounded-full bg-gold-solid px-3 py-2 text-sm font-semibold text-on-gold" : "rounded-full border border-line px-3 py-2 text-sm"} onClick={() => toggleTag(tag)}>
                  {tag}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <input className={input} value={customTag} placeholder="Autre étiquette" onChange={(event) => setCustomTag(event.target.value)} />
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                const next = customTag.trim();
                if (!next) return;
                toggleTag(next);
                setCustomTag("");
              }}
            >
              Ajouter
            </Button>
          </div>
          <Field label="Notes personnelles" hint="Restent privées, même sur une recette partagée.">
            <textarea className={`${input} min-h-24 py-3`} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </Field>
          {family.family && isAuthor && (
            <label className="flex items-start gap-3 rounded-2xl bg-abyss p-3">
              <input type="checkbox" className="mt-1 size-5 accent-[var(--gold)]" checked={shared} onChange={(event) => setShared(event.target.checked)} />
              <span>
                <span className="font-semibold">Partager avec {family.family.name}</span>
                <span className="block text-sm text-ink-soft">Les membres pourront voir et modifier la recette.</span>
              </span>
            </label>
          )}
        </section>

        <Button type="submit" disabled={busy}>
          {busy ? "Enregistrement…" : "Enregistrer dans le livre"}
        </Button>
      </form>
    </Page>
  );
}
