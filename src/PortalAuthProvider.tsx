import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import esriId from "@arcgis/core/identity/IdentityManager.js";
import OAuthInfo from "@arcgis/core/identity/OAuthInfo.js";
import Portal from "@arcgis/core/portal/Portal.js";
import type Credential from "@arcgis/core/identity/Credential.js";
import type PortalUser from "@arcgis/core/portal/PortalUser.js";
import type PortalGroup from "@arcgis/core/portal/PortalGroup.js";

export type AuthStatus = "loading" | "signedOut" | "signedIn";

export interface PortalAuthProviderProps {
  /** OAuth app/client ID registered in your portal. */
  appId: string;
  /** Portal root, e.g. https://www.arcgis.com or https://host/portal. */
  portalUrl?: string;
  /** Popup (default) or full-page redirect sign-in. */
  popup?: boolean;
  /** Required for popup flow: URL of oauth-callback.html. */
  popupCallbackUrl?: string;
  /** Called on sign-in/sign-out failures (not on user-cancelled popups). */
  onError?: (error: unknown) => void;
  children: ReactNode;
}

export interface PortalAuthContextValue {
  status: AuthStatus;
  isAuthenticated: boolean;
  user: PortalUser | null;
  /** Groups the signed-in user belongs to (empty when signed out). */
  groups: PortalGroup[];
  /** Portal role (e.g. "org_admin", "org_user") or null. */
  role: string | null;
  /** True if the user is in a group matching this ID or exact title. */
  hasGroup: (idOrTitle: string) => boolean;
  /** True if the user is in at least one of the given groups. */
  hasAnyGroup: (idsOrTitles: string[]) => boolean;
  credential: Credential | null;
  /** Current token, or null when signed out. */
  token: string | null;
  signIn: () => Promise<void>;
  signOut: () => void;
}

const PortalAuthContext = createContext<PortalAuthContextValue | null>(null);

export function PortalAuthProvider({
  appId,
  portalUrl = "https://www.arcgis.com",
  popup = true,
  popupCallbackUrl,
  onError,
  children,
}: PortalAuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [credential, setCredential] = useState<Credential | null>(null);
  const [user, setUser] = useState<PortalUser | null>(null);
  const [groups, setGroups] = useState<PortalGroup[]>([]);

  const sharingUrl = `${portalUrl.replace(/\/+$/, "")}/sharing`;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const applyCredential = useCallback(
    async (cred: Credential) => {
      const portal = new Portal({ url: portalUrl });
      portal.authMode = "immediate";
      await portal.load();
      const u = portal.user ?? null;
      // Groups load before status flips, so guards never see a half-ready user.
      const g = u ? await u.fetchGroups() : [];
      setCredential(cred);
      setUser(u);
      setGroups(g);
      setStatus("signedIn");
    },
    [portalUrl],
  );

  // Register OAuth config and restore any existing session.
  useEffect(() => {
    let cancelled = false;

    const info = new OAuthInfo({
      appId,
      portalUrl,
      popup,
      ...(popupCallbackUrl ? { popupCallbackUrl } : {}),
    });
    // Avoid stacking duplicates on remount (StrictMode, HMR).
    if (!esriId.findOAuthInfo(sharingUrl)) esriId.registerOAuthInfos([info]);

    (async () => {
      try {
        const cred = await esriId.checkSignInStatus(sharingUrl);
        if (!cancelled) await applyCredential(cred);
      } catch {
        // checkSignInStatus rejects when nobody is signed in.
        if (!cancelled) setStatus("signedOut");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [appId, portalUrl, popup, popupCallbackUrl, sharingUrl, applyCredential]);

  const signIn = useCallback(async () => {
    try {
      const cred = await esriId.getCredential(sharingUrl);
      await applyCredential(cred);
    } catch (err) {
      // User closing the popup shows up as an error; treat as a no-op.
      const name = (err as { name?: string })?.name;
      if (name !== "identity-manager:user-aborted") onErrorRef.current?.(err);
    }
  }, [sharingUrl, applyCredential]);

  const signOut = useCallback(() => {
    esriId.destroyCredentials();
    setCredential(null);
    setUser(null);
    setGroups([]);
    setStatus("signedOut");
  }, []);

  const hasGroup = useCallback(
    (idOrTitle: string) =>
      groups.some((g) => g.id === idOrTitle || g.title === idOrTitle),
    [groups],
  );
  const hasAnyGroup = useCallback(
    (list: string[]) => list.some(hasGroup),
    [hasGroup],
  );

  const value = useMemo<PortalAuthContextValue>(
    () => ({
      status,
      isAuthenticated: status === "signedIn",
      user,
      groups,
      role: user?.role ?? null,
      hasGroup,
      hasAnyGroup,
      credential,
      token: credential?.token ?? null,
      signIn,
      signOut,
    }),
    [status, user, groups, hasGroup, hasAnyGroup, credential, signIn, signOut],
  );

  return (
    <PortalAuthContext.Provider value={value}>
      {children}
    </PortalAuthContext.Provider>
  );
}

export function usePortalAuth(): PortalAuthContextValue {
  const ctx = useContext(PortalAuthContext);
  if (!ctx) {
    throw new Error("usePortalAuth must be used inside <PortalAuthProvider>");
  }
  return ctx;
}

export interface RequireGroupProps {
  /** One group ID/title, or several (any match grants access). */
  group: string | string[];
  /** Shown when signed in but not a member. */
  fallback?: ReactNode;
  /** Shown while auth is loading. */
  loading?: ReactNode;
  children: ReactNode;
}

export function RequireGroup({
  group,
  fallback = null,
  loading = null,
  children,
}: RequireGroupProps) {
  const { status, hasAnyGroup } = usePortalAuth();
  if (status === "loading") return <>{loading}</>;
  if (status === "signedOut") return <>{fallback}</>;
  const list = Array.isArray(group) ? group : [group];
  return <>{hasAnyGroup(list) ? children : fallback}</>;
}
