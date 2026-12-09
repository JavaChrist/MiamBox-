import { Minus, Plus } from "lucide-react";
import { iconButton } from "./styles";

export function Stepper({ value, onChange, min = 1, max = 48, label }: { value: number; onChange: (value: number) => void; min?: number; max?: number; label: string }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" className={iconButton} aria-label={`Diminuer ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus aria-hidden className="size-4" />
      </button>
      <span className="min-w-8 text-center font-semibold tabular-nums">{value}</span>
      <button type="button" className={iconButton} aria-label={`Augmenter ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus aria-hidden className="size-4" />
      </button>
    </div>
  );
}
