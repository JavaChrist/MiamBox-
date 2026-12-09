import { UtensilsCrossed } from "lucide-react";
import { useState } from "react";

export function RecipeThumb({ photo, title }: { photo: string | null; title: string }) {
  const [broken, setBroken] = useState(false);
  if (photo && !broken) {
    return <img src={photo} alt="" loading="lazy" className="size-12 shrink-0 rounded-lg object-cover" onError={() => setBroken(true)} />;
  }
  return (
    <span aria-hidden title={title} className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-gold-soft text-gold">
      <UtensilsCrossed className="size-5" />
    </span>
  );
}
