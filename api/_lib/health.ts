import { readEnvValue, readPrivateKey } from "../../src/lib/env-value.js";
import { adminReady } from "./admin.js";
import { DEFAULT_XAI_MODEL, xaiKey, xaiModel } from "./grok.js";

/** État de la configuration serveur, sans aucune valeur secrète. */
export function healthReport(): {
  ok: boolean;
  xai: { key: boolean; model: string };
  firebaseAdmin: { projectId: boolean; clientEmail: boolean; privateKey: boolean; privateKeyLooksLikePem: boolean; init: string };
} {
  const key = readPrivateKey(process.env.FIREBASE_ADMIN_PRIVATE_KEY);
  const init = adminReady();
  return {
    ok: Boolean(xaiKey()) && init.ok,
    xai: { key: Boolean(xaiKey()), model: xaiModel() || DEFAULT_XAI_MODEL },
    firebaseAdmin: {
      projectId: Boolean(readEnvValue(process.env.FIREBASE_ADMIN_PROJECT_ID)),
      clientEmail: Boolean(readEnvValue(process.env.FIREBASE_ADMIN_CLIENT_EMAIL)),
      privateKey: Boolean(readEnvValue(process.env.FIREBASE_ADMIN_PRIVATE_KEY)),
      privateKeyLooksLikePem: key.includes("BEGIN PRIVATE KEY"),
      init: init.detail,
    },
  };
}
