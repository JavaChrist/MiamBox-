import { useTitle } from "@/ui/useTitle";

const VARS = ["VITE_FIREBASE_API_KEY", "VITE_FIREBASE_AUTH_DOMAIN", "VITE_FIREBASE_PROJECT_ID", "VITE_FIREBASE_STORAGE_BUCKET", "VITE_FIREBASE_APP_ID"];

export function SetupScreen() {
  useTitle("Configuration");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col gap-5 px-4 py-10">
      <img src="/icons/logo.svg" alt="" width={64} height={64} className="size-16 rounded-2xl" />
      <h1 className="font-display text-4xl font-semibold">MiamBox n'est pas encore relié à Firebase</h1>
      <p className="text-ink-soft">Copiez <code>.env.example</code> vers <code>.env.local</code>, renseignez la configuration web du projet Firebase, puis relancez <code>npm run dev</code>. Le détail est dans le README.</p>
      <ul className="flex flex-col gap-2 rounded-3xl border border-line bg-surface p-5 font-mono text-sm">
        {VARS.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </main>
  );
}
