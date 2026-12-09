import { useNavigate } from "react-router";
import { useTitle } from "@/ui/useTitle";

export function Cover() {
  useTitle("MiamBox");
  const navigate = useNavigate();
  return (
    <main className="flex min-h-dvh items-center justify-center px-6 py-16">
      <button
        type="button"
        className="book-cover"
        aria-label="Ouvrir le livre"
        onClick={() => navigate("/livre/section-entrees")}
      >
        <img src="/icons/logo.svg" alt="" width={72} height={72} className="size-16 rounded-2xl" />
        <p className="font-display text-5xl font-semibold tracking-tight">MiamBox</p>
        <span className="book-cover-rule" aria-hidden />
        <p className="book-cover-kicker">Livre de recettes</p>
        <p className="book-cover-open">Ouvrir</p>
      </button>
    </main>
  );
}
