import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { errorMessage } from "@/services/errors";
import { ModalDialog } from "./ModalDialog";
import type { ModalApi, ModalContent, ModalRequest, ModalResult, ModalVariant } from "./types";

const ModalContext = createContext<ModalApi | null>(null);

export function ModalProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<ModalRequest[]>([]);
  const nextId = useRef(0);

  const api = useMemo<ModalApi>(() => {
    const open = (variant: ModalVariant, content: ModalContent, needsChoice: boolean) =>
      new Promise<ModalResult>((resolve) => {
        const id = nextId.current++;
        setQueue((current) => [...current, { id, variant, content, needsChoice, resolve }]);
      });

    return {
      info: async (content) => {
        await open("info", content, false);
      },
      success: async (content) => {
        await open("success", content, false);
      },
      error: async (error) => {
        await open("error", { title: "Une erreur est survenue", body: errorMessage(error) }, false);
      },
      confirm: async (content) => (await open("confirm", content, true)).kind === "ok",
      destructive: async (content) => (await open("destructive", content, true)).kind === "ok",
      prompt: async (content) => {
        const result = await open("prompt", content, true);
        return result.kind === "text" ? result.value : null;
      },
      choose: async (content) => {
        const result = await open("choose", content, true);
        return result.kind === "choice" ? result.value : null;
      },
    };
  }, []);

  const current = queue[0];
  const settle = (result: ModalResult) => {
    current?.resolve(result);
    setQueue((pending) => pending.slice(1));
  };

  return (
    <ModalContext value={api}>
      {children}
      {current && <ModalDialog key={current.id} request={current} onSettled={settle} />}
    </ModalContext>
  );
}

export function useModal(): ModalApi {
  const api = useContext(ModalContext);
  if (!api) throw new Error("useModal doit être utilisé dans ModalProvider");
  return api;
}
