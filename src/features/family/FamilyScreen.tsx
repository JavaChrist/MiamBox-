import { Mail, UserMinus } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/services/auth";
import { useFamily } from "@/services/family";
import { Button } from "@/ui/Button";
import { Field } from "@/ui/Field";
import { Page } from "@/ui/Page";
import { input } from "@/ui/styles";
import { useModal } from "@/ui/modal/ModalProvider";
import { useTitle } from "@/ui/useTitle";

function memberLabel(member: { displayName: string; email: string }): string {
  if (member.displayName && member.displayName.toLowerCase() !== member.email.toLowerCase()) return member.displayName;
  return member.email || member.displayName || "Membre";
}

export function FamilyScreen() {
  useTitle("Famille");
  const { user, profile } = useAuth();
  const familyApi = useFamily();
  const modal = useModal();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const emailAddress = user?.email ?? profile?.email ?? "";

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      await modal.error(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page title="Famille" lede="Chaque personne garde son livre. Une recette peut être partagée avec la famille.">
      {!emailAddress && <p className="rounded-2xl bg-gold-soft p-4 text-sm">Ce compte n'a pas d'adresse électronique. Les invitations ne pourront pas vous être proposées.</p>}
      {emailAddress && <p className="text-sm text-ink-soft">Votre adresse de connexion : {emailAddress}. Pour qu'une invitation vous soit proposée, c'est cette adresse qu'il faut indiquer.</p>}

      {familyApi.incoming.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-display text-2xl">Invitations reçues</h2>
          <ul className="flex flex-col gap-3">
            {familyApi.incoming.map((invitation) => (
              <li key={invitation.familyId} className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4">
                <p>
                  <strong>{invitation.invitedBy || "Un membre"}</strong> vous invite dans <strong>{invitation.familyName}</strong>.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" disabled={busy} onClick={() => void run(() => familyApi.accept(invitation))}>
                    Accepter
                  </Button>
                  <Button type="button" variant="secondary" disabled={busy} onClick={() => void run(() => familyApi.decline(invitation))}>
                    Refuser
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!familyApi.family ? (
        <form
          className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5"
          onSubmit={(event) => {
            event.preventDefault();
            void run(async () => {
              await familyApi.createFamily(name);
              setName("");
            });
          }}
        >
          <h2 className="font-display text-2xl">Créer une famille</h2>
          <Field label="Nom">
            <input className={input} required value={name} onChange={(event) => setName(event.target.value)} placeholder="Les Martin" />
          </Field>
          <Button type="submit" disabled={busy}>
            Créer
          </Button>
        </form>
      ) : (
        <>
          <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5">
            <h2 className="font-display text-2xl">{familyApi.family.name}</h2>
            {familyApi.family.ownerId === user?.uid && (
              <Button
                type="button"
                variant="secondary"
                className="self-start"
                onClick={() =>
                  void run(async () => {
                    const next = await modal.prompt({ title: "Renommer la famille", body: "Le nouveau nom apparaît pour tous les membres.", label: "Nom", defaultValue: familyApi.family?.name, confirmLabel: "Renommer" });
                    if (next) await familyApi.renameFamily(next);
                  })
                }
              >
                Renommer
              </Button>
            )}
            <ul className="flex flex-col gap-2">
              {familyApi.members.map((member) => (
                <li key={member.uid} className="flex items-center justify-between gap-3 rounded-2xl bg-abyss px-3 py-2">
                  <span>
                    <span className="font-semibold">{memberLabel(member)}</span>
                    {member.email && member.displayName && member.displayName.toLowerCase() !== member.email.toLowerCase() && (
                      <span className="block text-sm text-ink-soft">{member.email}</span>
                    )}
                    {member.uid === familyApi.family?.ownerId && <span className="mt-0.5 block text-xs text-gold">Créateur</span>}
                  </span>
                  {familyApi.family?.ownerId === user?.uid && member.uid !== user?.uid && (
                    <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm" onClick={() => void run(async () => {
                      const confirmed = await modal.destructive({ title: "Retirer ce membre ?", body: "Cette personne n'aura plus accès aux recettes partagées.", confirmLabel: "Retirer" });
                      if (confirmed) await familyApi.removeMember(member.uid);
                    })}>
                      <UserMinus aria-hidden className="size-4" />
                      Retirer
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <form
            className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5"
            onSubmit={(event) => {
              event.preventDefault();
              void run(async () => {
                await familyApi.invite(email);
                setEmail("");
                await modal.success({ title: "Invitation enregistrée", body: "La personne la verra en se connectant avec cette adresse. L'envoi d'un e-mail pourra être ajouté plus tard." });
              });
            }}
          >
            <h2 className="font-display text-2xl">Inviter</h2>
            <Field label="Adresse électronique" hint="La personne doit se connecter avec cette adresse pour accepter.">
              <input className={input} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
            </Field>
            <Button type="submit" disabled={busy}>
              <Mail aria-hidden className="size-5" />
              Inviter
            </Button>
            {familyApi.invites.length > 0 && (
              <ul className="flex flex-col gap-2">
                {familyApi.invites.map((invitation) => (
                  <li key={invitation.email} className="flex items-center justify-between gap-3 text-sm">
                    <span>{invitation.email}</span>
                    <button type="button" className="min-h-11 underline" onClick={() => void run(() => familyApi.revoke(invitation.email))}>
                      Annuler
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </form>

          <div className="flex flex-wrap gap-2">
            {familyApi.family.ownerId !== user?.uid && (
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  void run(async () => {
                    const confirmed = await modal.confirm({ title: "Quitter la famille ?", body: "Vos recettes partagées reviendront dans votre livre personnel.", confirmLabel: "Quitter" });
                    if (confirmed) await familyApi.leave();
                  })
                }
              >
                Quitter la famille
              </Button>
            )}
            {familyApi.family.ownerId === user?.uid && (
              <Button
                type="button"
                variant="danger"
                onClick={() =>
                  void run(async () => {
                    const confirmed = await modal.destructive({
                      title: "Supprimer la famille ?",
                      body: "Vos recettes partagées reviennent dans votre livre. Les recettes ajoutées par les autres membres seront supprimées. Les autres membres doivent d'abord être retirés.",
                    });
                    if (confirmed) await familyApi.deleteFamily();
                  })
                }
              >
                Supprimer la famille
              </Button>
            )}
          </div>
        </>
      )}
    </Page>
  );
}
