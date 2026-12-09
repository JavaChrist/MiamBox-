import { doc, updateDoc } from "firebase/firestore";
import { useEffect, useRef } from "react";
import { useLocation } from "react-router";
import { useAuth } from "@/services/auth";
import { db } from "@/services/firebase";
import { useLibrary } from "@/services/library";
import { ensureBook } from "@/services/profile";
import { useModal } from "@/ui/modal/ModalProvider";

const asked = new Set<string>();

export function WelcomeSeed() {
  const location = useLocation();
  const { user, profile } = useAuth();
  const library = useLibrary();
  const modal = useModal();
  const libraryRef = useRef(library);
  libraryRef.current = library;

  useEffect(() => {
    if (location.pathname === "/" || !db || !user || !profile || profile.seedPrompted || library.loading || library.recipes.length > 0 || asked.has(user.uid)) return;
      asked.add(user.uid);
    const uid = user.uid;
    void (async () => {
      const accepted = await modal.confirm({
        title: "Quelques recettes pour commencer ?",
        body: "MiamBox peut ajouter six recettes françaises d'exemple. Vous pourrez les modifier ou les supprimer.",
        confirmLabel: "Ajouter les exemples",
        cancelLabel: "Non merci",
      });
      await updateDoc(doc(db, "users", uid), { seedPrompted: true });
      if (accepted) {
        await ensureBook(uid);
        await libraryRef.current.seedExamples();
      }
    })();
  }, [library.loading, library.recipes.length, location.pathname, modal, profile, user]);

  return null;
}
