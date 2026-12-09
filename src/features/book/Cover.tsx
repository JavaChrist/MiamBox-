import { useNavigate } from "react-router";
import { greetingLine } from "@/lib/greeting";
import { useAuth } from "@/services/auth";
import { useTitle } from "@/ui/useTitle";

export function Cover() {
  useTitle("MiamBox");
  const navigate = useNavigate();
  const auth = useAuth();
  const hello = greetingLine(auth.profile?.displayName, auth.user?.displayName);
  return (
    <main className="flex min-h-dvh flex-col items-center px-6 pt-[max(5.5rem,calc(env(safe-area-inset-top)+4.25rem))] pb-16">
      <p className="font-display text-3xl font-semibold text-ink">{hello}</p>
      <div className="flex flex-1 items-center">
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
      </div>
    </main>
  );
}
