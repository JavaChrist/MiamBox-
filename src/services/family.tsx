import { arrayRemove, arrayUnion, collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createId } from "@/lib/id";
import type { Family, FamilyMember, Invitation } from "@/lib/types";
import { useAuth } from "./auth";
import { AppError } from "./errors";
import { db, requireDb } from "./firebase";
import { familyFrom, invitationFrom, memberFrom } from "./mappers";
import { deleteRemainingFamilyRecipes, moveOwnedFamilyRecipesToPrivate } from "./recipe-store";
import { reportStoreStatus } from "./store-status";

interface FamilyValue {
  family: Family | null;
  members: FamilyMember[];
  invites: Invitation[];
  incoming: Invitation[];
  createFamily: (name: string) => Promise<void>;
  renameFamily: (name: string) => Promise<void>;
  invite: (email: string) => Promise<void>;
  revoke: (email: string) => Promise<void>;
  accept: (invitation: Invitation) => Promise<void>;
  decline: (invitation: Invitation) => Promise<void>;
  leave: () => Promise<void>;
  removeMember: (uid: string) => Promise<void>;
  deleteFamily: () => Promise<void>;
}

const FamilyContext = createContext<FamilyValue | null>(null);

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function FamilyProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const [family, setFamily] = useState<Family | null>(null);
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [incoming, setIncoming] = useState<Invitation[]>([]);
  const uid = user?.uid;
  const email = normalizeEmail(user?.email ?? profile?.email ?? "");
  const familyId = profile?.familyId ?? null;

  useEffect(() => {
    if (!db || !familyId || !uid) {
      setFamily(null);
      setMembers([]);
      setInvites([]);
      return;
    }
    const database = db;
    const familyRef = doc(database, "families", familyId);
    const stopFamily = onSnapshot(
      familyRef,
      (snap) => {
        reportStoreStatus(null);
        setFamily(snap.exists() ? familyFrom(snap.id, snap.data()) : null);
      },
      (error) => {
        if (error.code === "permission-denied") {
          setFamily(null);
          void updateDoc(doc(database, "users", uid), { familyId: null }).catch(() => undefined);
          return;
        }
        reportStoreStatus(error);
      },
    );
    const stopMembers = onSnapshot(collection(database, "families", familyId, "members"), (snap) => {
      reportStoreStatus(null);
      setMembers(snap.docs.map((item) => memberFrom(item.id, item.data())));
    }, (error) => reportStoreStatus(error));
    const stopInvites = onSnapshot(collection(database, "families", familyId, "invites"), (snap) => {
      reportStoreStatus(null);
      setInvites(snap.docs.map((item) => invitationFrom(item.data())).filter((item) => item.status === "pending"));
    }, (error) => reportStoreStatus(error));
    return () => {
      stopFamily();
      stopMembers();
      stopInvites();
    };
  }, [familyId, uid]);

  useEffect(() => {
    if (!db || !email) {
      setIncoming([]);
      return;
    }
    const database = db;
    return onSnapshot(collection(database, "mailInvites", email, "items"), (snap) => {
      reportStoreStatus(null);
      setIncoming(snap.docs.map((item) => invitationFrom(item.data())).filter((item) => item.status === "pending"));
    }, (error) => reportStoreStatus(error));
  }, [email]);

  const value = useMemo<FamilyValue>(() => {
    const currentUid = uid ?? "";
    const displayName = profile?.displayName || user?.displayName || "";
    return {
      family,
      members,
      invites,
      incoming,
      async createFamily(name) {
        const trimmed = name.trim();
        if (!trimmed) throw new AppError("Donnez un nom à la famille.");
        if (familyId) throw new AppError("Vous appartenez déjà à une famille.");
        const id = createId();
        const now = Date.now();
        const database = requireDb();
        await setDoc(doc(database, "families", id), { name: trimmed, ownerId: currentUid, memberIds: [currentUid], createdAt: now });
        await setDoc(doc(database, "families", id, "members", currentUid), { uid: currentUid, email, displayName, joinedAt: now });
        await updateDoc(doc(database, "users", currentUid), { familyId: id });
      },
      async renameFamily(name) {
        const trimmed = name.trim();
        if (!trimmed || !family) throw new AppError("Donnez un nom à la famille.");
        await updateDoc(doc(requireDb(), "families", family.id), { name: trimmed });
      },
      async invite(raw) {
        if (!family) throw new AppError("Créez d'abord une famille.");
        const invited = normalizeEmail(raw);
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invited)) throw new AppError("Cette adresse électronique est invalide.");
        if (invited === email) throw new AppError("Vous ne pouvez pas vous inviter vous-même.");
        if (members.some((member) => normalizeEmail(member.email) === invited)) throw new AppError("Cette personne fait déjà partie de la famille.");
        const payload = { familyId: family.id, familyName: family.name, email: invited, invitedBy: displayName, status: "pending", createdAt: Date.now() };
        const database = requireDb();
        await setDoc(doc(database, "families", family.id, "invites", invited), payload);
        await setDoc(doc(database, "mailInvites", invited, "items", family.id), payload);
      },
      async revoke(invited) {
        if (!family) return;
        const database = requireDb();
        await deleteDoc(doc(database, "families", family.id, "invites", invited));
        await deleteDoc(doc(database, "mailInvites", invited, "items", family.id));
      },
      async accept(invitation) {
        if (!email) throw new AppError("Votre compte n'a pas d'adresse électronique. L'invitation ne peut pas être acceptée.");
        if (familyId) throw new AppError("Quittez votre famille actuelle avant d'en rejoindre une autre.");
        if (!user?.emailVerified) throw new AppError("Confirmez votre adresse électronique avant d'accepter une invitation.");
        const database = requireDb();
        const batch = writeBatch(database);
        batch.update(doc(database, "mailInvites", email, "items", invitation.familyId), { status: "accepted" });
        batch.update(doc(database, "families", invitation.familyId, "invites", email), { status: "accepted" });
        batch.update(doc(database, "families", invitation.familyId), { memberIds: arrayUnion(currentUid) });
        batch.set(doc(database, "families", invitation.familyId, "members", currentUid), {
          uid: currentUid,
          email,
          displayName,
          joinedAt: Date.now(),
        });
        batch.update(doc(database, "users", currentUid), { familyId: invitation.familyId });
        await batch.commit();
      },
      async decline(invitation) {
        if (!email) return;
        const database = requireDb();
        await updateDoc(doc(database, "mailInvites", email, "items", invitation.familyId), { status: "declined" });
        await updateDoc(doc(database, "families", invitation.familyId, "invites", email), { status: "declined" }).catch(() => undefined);
      },
      async leave() {
        if (!family || !familyId) return;
        if (family.ownerId === currentUid) throw new AppError("Le créateur de la famille ne peut pas la quitter. Supprimez-la, ou retirez d'abord les autres membres.");
        await moveOwnedFamilyRecipesToPrivate(currentUid, family.id);
        const database = requireDb();
        const batch = writeBatch(database);
        // Le profil est retiré tant que la personne est encore membre, dans le même lot que son départ.
        batch.delete(doc(database, "families", family.id, "members", currentUid));
        batch.update(doc(database, "families", family.id), { memberIds: arrayRemove(currentUid) });
        batch.update(doc(database, "users", currentUid), { familyId: null });
        await batch.commit();
      },
      async removeMember(memberId) {
        if (!family || family.ownerId !== currentUid) throw new AppError("Seul le créateur de la famille peut retirer un membre.");
        if (memberId === currentUid) throw new AppError("Pour partir, supprimez la famille.");
        const database = requireDb();
        const batch = writeBatch(database);
        batch.delete(doc(database, "families", family.id, "members", memberId));
        batch.update(doc(database, "families", family.id), { memberIds: arrayRemove(memberId) });
        await batch.commit();
      },
      async deleteFamily() {
        if (!family || family.ownerId !== currentUid) throw new AppError("Seul le créateur peut supprimer la famille.");
        if (family.memberIds.some((memberId) => memberId !== currentUid)) {
          throw new AppError("Retirez les autres membres avant de supprimer la famille.");
        }
        await moveOwnedFamilyRecipesToPrivate(currentUid, family.id);
        await deleteRemainingFamilyRecipes(family.id);
        const database = requireDb();
        for (const invitation of invites) {
          await deleteDoc(doc(database, "mailInvites", invitation.email, "items", family.id)).catch(() => undefined);
          await deleteDoc(doc(database, "families", family.id, "invites", invitation.email)).catch(() => undefined);
        }
        await deleteDoc(doc(database, "families", family.id, "members", currentUid)).catch(() => undefined);
        await deleteDoc(doc(database, "families", family.id));
        await updateDoc(doc(database, "users", currentUid), { familyId: null });
      },
    };
  }, [email, family, familyId, incoming, invites, members, profile?.displayName, uid, user?.displayName, user?.emailVerified]);

  return <FamilyContext value={value}>{children}</FamilyContext>;
}

export function useFamily(): FamilyValue {
  const value = useContext(FamilyContext);
  if (!value) throw new Error("useFamily doit être utilisé dans FamilyProvider");
  return value;
}
