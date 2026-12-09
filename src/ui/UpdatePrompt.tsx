import { useEffect, useRef } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { useModal } from "./modal/ModalProvider";

/** Propose de recharger quand un nouveau service worker est prêt. */
export function UpdatePrompt() {
  const modal = useModal();
  const proposed = useRef(false);
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    if (!needRefresh || proposed.current) return;
    proposed.current = true;
    void modal
      .confirm({
        title: "Mise à jour disponible",
        body: "Une nouvelle version de MiamBox est prête. Vos recettes restent enregistrées.",
        confirmLabel: "Mettre à jour",
        cancelLabel: "Plus tard",
      })
      .then((confirmed) => {
        if (confirmed) void updateServiceWorker(true);
        else setNeedRefresh(false);
      });
  }, [modal, needRefresh, setNeedRefresh, updateServiceWorker]);

  return null;
}
