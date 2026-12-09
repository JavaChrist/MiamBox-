import type { Recipe } from "@/lib/types";
import { MENU_ROLES, type MenuRole } from "@/lib/types";
import { usePlans } from "@/services/plans";
import { useModal } from "@/ui/modal/ModalProvider";

export function useAddToMenu() {
  const modal = useModal();
  const plans = usePlans();
  return async (recipe: Recipe) => {
    if (plans.menu.items.some((item) => item.recipeId === recipe.id)) {
      await modal.info({
        title: "Déjà au menu",
        body: "Cette recette est déjà sélectionnée. Vous pouvez changer son rôle depuis l'écran Menu.",
      });
      return;
    }
    const role = await modal.choose({
      title: "Ajouter au menu",
      body: recipe.title,
      options: MENU_ROLES.map((item) => ({ value: item.id, label: item.label })),
    });
    if (!role) return;
    await plans.addToMenu(recipe.id, role as MenuRole);
    const label = MENU_ROLES.find((item) => item.id === role)?.label ?? "Au menu";
    await modal.success({ title: "Ajoutée au menu", body: `${recipe.title} est enregistrée comme ${label.toLowerCase()}.` });
  };
}
