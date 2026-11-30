// Stand-in for @arcgis/core/identity/IdentityManager.js (aliased in vite.config.ts).
// Implements only the surface PortalAuthProvider uses, with the same
// resolve/reject behaviour, so the provider runs unmodified.
import type OAuthInfo from "./OAuthInfo";
import { delay, findMockUser, type MockUser } from "./data";
import { openSignInDialog } from "./signInDialog";

const STORAGE_KEY = "mock-portal:session";
const TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

export interface MockCredential {
  userId: string;
  server: string;
  token: string;
  expires: number;
}

const infos: OAuthInfo[] = [];
let current: MockCredential | null = restore();

function restore(): MockCredential | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const cred = raw ? (JSON.parse(raw) as MockCredential) : null;
    return cred && cred.expires > Date.now() ? cred : null;
  } catch {
    return null;
  }
}

function namedError(name: string, message: string) {
  const err = new Error(message);
  err.name = name;
  return err;
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return "mock_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The user behind the current mock session (read by the mock Portal). */
export function getSignedInMockUser(): MockUser | null {
  return current ? findMockUser(current.userId) : null;
}

const esriId = {
  registerOAuthInfos(list: OAuthInfo[]) {
    infos.push(...list);
  },

  findOAuthInfo(url: string) {
    return infos.find((i) => url.startsWith(i.portalUrl.replace(/\/+$/, ""))) ?? null;
  },

  /** Resolves with the stored session; rejects when nobody is signed in. */
  async checkSignInStatus(_url: string): Promise<MockCredential> {
    await delay(500);
    if (!current) throw namedError("identity-manager:not-authenticated", "Not signed in");
    return current;
  },

  /** Opens the fake sign-in popup. */
  async getCredential(url: string): Promise<MockCredential> {
    if (current) return current;
    const choice = await openSignInDialog(this.findOAuthInfo(url)?.portalUrl ?? url);
    if (choice.kind === "cancel") {
      throw namedError("identity-manager:user-aborted", "User closed the sign-in window");
    }
    await delay(400);
    if (choice.kind === "error") {
      throw namedError("identity-manager:token-exchange-failed", "Mock portal returned HTTP 500 during token exchange");
    }
    current = {
      userId: choice.username,
      server: url,
      token: randomToken(),
      expires: Date.now() + TOKEN_TTL_MS,
    };
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    return current;
  },

  destroyCredentials() {
    current = null;
    sessionStorage.removeItem(STORAGE_KEY);
  },
};

export default esriId;
