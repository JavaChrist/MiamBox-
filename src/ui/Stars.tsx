import { Star } from "lucide-react";

export function Stars({ value, onChange }: { value: number | null; onChange?: (value: number | null) => void }) {
  return (
    <div role="radiogroup" aria-label="Appréciation" className="flex">
      {[1, 2, 3, 4, 5].map((star) => {
        const active = (value ?? 0) >= star;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} sur 5`}
            disabled={!onChange}
            onClick={() => onChange?.(value === star ? null : star)}
            className="rounded-lg p-1 text-gold focus-visible:outline-2 focus-visible:outline-gold disabled:cursor-default"
          >
            <Star aria-hidden className="size-6" fill={active ? "currentColor" : "none"} />
          </button>
        );
      })}
    </div>
  );
}
