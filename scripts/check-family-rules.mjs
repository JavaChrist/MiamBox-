// Vérifie contre les émulateurs : rejoindre une famille en un lot, partir sans profil fantôme,
// et refuser une invitation à une adresse non confirmée.
import { initializeApp as initAdmin } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { arrayRemove, arrayUnion, connectFirestoreEmulator, doc, getDoc, setDoc, writeBatch } from "firebase/firestore";
import { getFirestore } from "firebase/firestore";

process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:9099";
process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";

const projectId = "demo-miambox";
const stamp = Date.now();
const ownerEmail = `owner-${stamp}@example.com`;
const guestEmail = `guest-${stamp}@example.com`;
const intruderEmail = `intruder-${stamp}@example.com`;
const password = "recette123";

initAdmin({ projectId });
const admin = getAdminAuth();

const config = {
  apiKey: "demo-api-key",
  authDomain: "demo-miambox.firebaseapp.com",
  projectId,
  appId: "1:0:web:demo",
};

function client(name) {
  const app = initializeApp(config, name);
  const auth = getAuth(app);
  const db = getFirestore(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  return { auth, db };
}

async function userDoc(db, uid, email) {
  await setDoc(doc(db, "users", uid), {
    email,
    displayName: "",
    photoURL: "",
    familyId: null,
    createdAt: Date.now(),
    defaultsCreated: false,
    seedPrompted: false,
  });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const owner = client("owner");
const guest = client("guest");
const intruder = client("intruder");

const ownerUser = await admin.createUser({ email: ownerEmail, password, emailVerified: true });
const guestUser = await admin.createUser({ email: guestEmail, password, emailVerified: true });
await admin.createUser({ email: intruderEmail, password, emailVerified: false });

await signInWithEmailAndPassword(owner.auth, ownerEmail, password);
await userDoc(owner.db, ownerUser.uid, ownerEmail);
const familyId = `fam-${stamp}`;
await setDoc(doc(owner.db, "families", familyId), {
  name: "Test",
  ownerId: ownerUser.uid,
  memberIds: [ownerUser.uid],
  createdAt: Date.now(),
});
await setDoc(doc(owner.db, "families", familyId, "members", ownerUser.uid), {
  uid: ownerUser.uid,
  email: ownerEmail,
  displayName: "",
  joinedAt: Date.now(),
});
await setDoc(doc(owner.db, "users", ownerUser.uid), { familyId }, { merge: true });
const invite = {
  familyId,
  familyName: "Test",
  invitedBy: "Test",
  status: "pending",
  createdAt: Date.now(),
};
await setDoc(doc(owner.db, "mailInvites", guestEmail, "items", familyId), { ...invite, email: guestEmail });
await setDoc(doc(owner.db, "families", familyId, "invites", guestEmail), { ...invite, email: guestEmail });
await setDoc(doc(owner.db, "mailInvites", intruderEmail, "items", familyId), { ...invite, email: intruderEmail });
await setDoc(doc(owner.db, "families", familyId, "invites", intruderEmail), { ...invite, email: intruderEmail });

await signInWithEmailAndPassword(intruder.auth, intruderEmail, password);
let blocked = false;
try {
  await getDoc(doc(intruder.db, "mailInvites", intruderEmail, "items", familyId));
} catch (error) {
  blocked = String(error.code || error.message).includes("permission-denied");
}
assert(blocked, "Une adresse non confirmée a pu lire l'invitation.");

await signInWithEmailAndPassword(guest.auth, guestEmail, password);
await userDoc(guest.db, guestUser.uid, guestEmail);
const join = writeBatch(guest.db);
join.update(doc(guest.db, "mailInvites", guestEmail, "items", familyId), { status: "accepted" });
join.update(doc(guest.db, "families", familyId, "invites", guestEmail), { status: "accepted" });
join.update(doc(guest.db, "families", familyId), { memberIds: arrayUnion(guestUser.uid) });
join.set(doc(guest.db, "families", familyId, "members", guestUser.uid), {
  uid: guestUser.uid,
  email: guestEmail,
  displayName: "",
  joinedAt: Date.now(),
});
join.update(doc(guest.db, "users", guestUser.uid), { familyId });
await join.commit();

const joined = await getDoc(doc(guest.db, "families", familyId));
assert(joined.data()?.memberIds?.includes(guestUser.uid), "L'invité n'a pas rejoint la famille.");
const profile = await getDoc(doc(guest.db, "families", familyId, "members", guestUser.uid));
assert(profile.exists(), "Le profil du membre n'a pas été créé.");

const leave = writeBatch(guest.db);
leave.delete(doc(guest.db, "families", familyId, "members", guestUser.uid));
leave.update(doc(guest.db, "families", familyId), { memberIds: arrayRemove(guestUser.uid) });
leave.update(doc(guest.db, "users", guestUser.uid), { familyId: null });
await leave.commit();

await signOut(guest.auth);
const after = await getDoc(doc(owner.db, "families", familyId));
assert(!after.data()?.memberIds?.includes(guestUser.uid), "L'invité est encore dans memberIds.");
const ghost = await getDoc(doc(owner.db, "families", familyId, "members", guestUser.uid));
assert(!ghost.exists(), "Le profil du membre parti est resté.");

console.log("Règles famille : invitation, lot d'acceptation et départ OK.");
process.exit(0);
