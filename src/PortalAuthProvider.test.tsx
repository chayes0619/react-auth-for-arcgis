import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PortalAuthProvider,
  RequireGroup,
  usePortalAuth,
  type PortalAuthProviderProps,
} from "./PortalAuthProvider";

// ---- @arcgis/core mocks ---------------------------------------------------

const m = vi.hoisted(() => {
  const state = {
    portalUser: null as null | {
      username: string;
      role: string;
      fetchGroups: () => Promise<unknown[]>;
    },
    oauthInfos: [] as Record<string, unknown>[],
    portals: [] as { url: string; authMode?: string }[],
  };

  const esriId = {
    findOAuthInfo: vi.fn(),
    registerOAuthInfos: vi.fn(),
    checkSignInStatus: vi.fn(),
    getCredential: vi.fn(),
    destroyCredentials: vi.fn(),
  };

  class OAuthInfo {
    constructor(props: Record<string, unknown>) {
      Object.assign(this, props);
      state.oauthInfos.push(props);
    }
  }

  class Portal {
    url: string;
    authMode?: string;
    user: unknown = null;
    constructor({ url }: { url: string }) {
      this.url = url;
      state.portals.push(this);
    }
    async load() {
      this.user = state.portalUser;
    }
  }

  return { state, esriId, OAuthInfo, Portal };
});

vi.mock("@arcgis/core/identity/IdentityManager.js", () => ({ default: m.esriId }));
vi.mock("@arcgis/core/identity/OAuthInfo.js", () => ({ default: m.OAuthInfo }));
vi.mock("@arcgis/core/portal/Portal.js", () => ({ default: m.Portal }));

// ---- helpers --------------------------------------------------------------

const GROUPS = [
  { id: "g-editors", title: "Editors" },
  { id: "g-viewers", title: "Viewers" },
];

function makeUser(groups: unknown[] = GROUPS, role = "org_user") {
  return {
    username: "jdoe",
    role,
    fetchGroups: vi.fn(() => Promise.resolve(groups)),
  };
}

const cred = (token = "tok-123") => ({ token, server: "https://www.arcgis.com/sharing" });

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

type Props = Omit<PortalAuthProviderProps, "children">;

function renderAuth(props: Partial<Props> = {}) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <PortalAuthProvider appId="my-app" {...props}>
      {children}
    </PortalAuthProvider>
  );
  return renderHook(() => usePortalAuth(), { wrapper });
}

function signedOut() {
  m.esriId.checkSignInStatus.mockRejectedValue(new Error("not signed in"));
}

function signedIn(user = makeUser(), credential = cred()) {
  m.state.portalUser = user;
  m.esriId.checkSignInStatus.mockResolvedValue(credential);
  return { user, credential };
}

beforeEach(() => {
  m.state.portalUser = null;
  m.state.oauthInfos = [];
  m.state.portals = [];
  Object.values(m.esriId).forEach((fn) => fn.mockReset());
  m.esriId.findOAuthInfo.mockReturnValue(null);
});

afterEach(cleanup);

// ---- usePortalAuth --------------------------------------------------------

describe("usePortalAuth", () => {
  it("throws when used outside the provider", () => {
    // Keep React and jsdom from logging the expected error.
    vi.spyOn(console, "error").mockImplementation(() => {});
    const swallow = (e: ErrorEvent) => e.preventDefault();
    window.addEventListener("error", swallow);
    try {
      expect(() => renderHook(() => usePortalAuth())).toThrow(
        "usePortalAuth must be used inside <PortalAuthProvider>",
      );
    } finally {
      window.removeEventListener("error", swallow);
    }
  });
});

// ---- OAuth registration ---------------------------------------------------

describe("OAuth registration", () => {
  it("registers OAuthInfo with defaults", async () => {
    signedOut();
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("signedOut"));

    expect(m.state.oauthInfos).toEqual([
      { appId: "my-app", portalUrl: "https://www.arcgis.com", popup: true },
    ]);
    expect(m.esriId.registerOAuthInfos).toHaveBeenCalledTimes(1);
    expect(m.esriId.findOAuthInfo).toHaveBeenCalledWith("https://www.arcgis.com/sharing");
  });

  it("passes custom portalUrl, popup and popupCallbackUrl", async () => {
    signedOut();
    const { result } = renderAuth({
      portalUrl: "https://host/portal",
      popup: false,
      popupCallbackUrl: "https://app/oauth-callback.html",
    });
    await waitFor(() => expect(result.current.status).toBe("signedOut"));

    expect(m.state.oauthInfos[0]).toEqual({
      appId: "my-app",
      portalUrl: "https://host/portal",
      popup: false,
      popupCallbackUrl: "https://app/oauth-callback.html",
    });
  });

  it("strips trailing slashes when building the sharing URL", async () => {
    signedOut();
    const { result } = renderAuth({ portalUrl: "https://host/portal//" });
    await waitFor(() => expect(result.current.status).toBe("signedOut"));

    expect(m.esriId.checkSignInStatus).toHaveBeenCalledWith("https://host/portal/sharing");
  });

  it("does not register a duplicate OAuthInfo when one already exists", async () => {
    signedOut();
    m.esriId.findOAuthInfo.mockReturnValue({ appId: "my-app" });
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("signedOut"));

    expect(m.esriId.registerOAuthInfos).not.toHaveBeenCalled();
  });
});

// ---- session restore ------------------------------------------------------

describe("session restore", () => {
  it("starts in loading, then goes signedOut when there is no session", async () => {
    signedOut();
    const { result } = renderAuth();

    expect(result.current.status).toBe("loading");
    expect(result.current.isAuthenticated).toBe(false);

    await waitFor(() => expect(result.current.status).toBe("signedOut"));
    expect(result.current).toMatchObject({
      isAuthenticated: false,
      user: null,
      groups: [],
      role: null,
      credential: null,
      token: null,
    });
  });

  it("restores an existing session with user, groups, role and token", async () => {
    const { user, credential } = signedIn(makeUser(GROUPS, "org_admin"));
    const { result } = renderAuth();

    await waitFor(() => expect(result.current.status).toBe("signedIn"));
    expect(result.current).toMatchObject({
      isAuthenticated: true,
      user,
      groups: GROUPS,
      role: "org_admin",
      credential,
      token: "tok-123",
    });
    expect(m.state.portals).toHaveLength(1);
    expect(m.state.portals[0]).toMatchObject({
      url: "https://www.arcgis.com",
      authMode: "immediate",
    });
  });

  it("stays loading until groups have been fetched", async () => {
    const groups = deferred<unknown[]>();
    const user = { ...makeUser(), fetchGroups: vi.fn(() => groups.promise) };
    signedIn(user);
    const { result } = renderAuth();

    await waitFor(() => expect(user.fetchGroups).toHaveBeenCalled());
    expect(result.current.status).toBe("loading");
    expect(result.current.user).toBeNull();

    await act(async () => groups.resolve(GROUPS));
    expect(result.current.status).toBe("signedIn");
    expect(result.current.groups).toEqual(GROUPS);
  });

  it("handles a portal with no user (signedIn, empty groups)", async () => {
    m.state.portalUser = null;
    m.esriId.checkSignInStatus.mockResolvedValue(cred());
    const { result } = renderAuth();

    await waitFor(() => expect(result.current.status).toBe("signedIn"));
    expect(result.current.user).toBeNull();
    expect(result.current.groups).toEqual([]);
    expect(result.current.role).toBeNull();
  });

  it("ignores a session check that resolves after unmount", async () => {
    const check = deferred<unknown>();
    m.esriId.checkSignInStatus.mockReturnValue(check.promise);
    m.state.portalUser = makeUser();
    const { unmount } = renderAuth();

    unmount();
    await act(async () => check.resolve(cred()));

    expect(m.state.portals).toHaveLength(0);
  });
});

// ---- signIn ---------------------------------------------------------------

describe("signIn", () => {
  it("gets a credential and populates the user", async () => {
    signedOut();
    const { result } = renderAuth({ portalUrl: "https://host/portal/" });
    await waitFor(() => expect(result.current.status).toBe("signedOut"));

    const user = makeUser();
    m.state.portalUser = user;
    m.esriId.getCredential.mockResolvedValue(cred("fresh"));

    await act(() => result.current.signIn());

    expect(m.esriId.getCredential).toHaveBeenCalledWith("https://host/portal/sharing");
    expect(result.current).toMatchObject({
      status: "signedIn",
      isAuthenticated: true,
      user,
      groups: GROUPS,
      token: "fresh",
    });
  });

  it("treats a user-aborted popup as a no-op", async () => {
    signedOut();
    const onError = vi.fn();
    const { result } = renderAuth({ onError });
    await waitFor(() => expect(result.current.status).toBe("signedOut"));

    m.esriId.getCredential.mockRejectedValue({ name: "identity-manager:user-aborted" });
    await act(() => result.current.signIn());

    expect(onError).not.toHaveBeenCalled();
    expect(result.current.status).toBe("signedOut");
  });

  it("reports other failures to onError", async () => {
    signedOut();
    const onError = vi.fn();
    const { result } = renderAuth({ onError });
    await waitFor(() => expect(result.current.status).toBe("signedOut"));

    const err = Object.assign(new Error("boom"), { name: "identity-manager:failed" });
    m.esriId.getCredential.mockRejectedValue(err);
    await act(() => result.current.signIn());

    expect(onError).toHaveBeenCalledWith(err);
    expect(result.current.status).toBe("signedOut");
  });

  it("reports portal load failures to onError", async () => {
    signedOut();
    const onError = vi.fn();
    const { result } = renderAuth({ onError });
    await waitFor(() => expect(result.current.status).toBe("signedOut"));

    m.esriId.getCredential.mockResolvedValue(cred());
    const err = new Error("groups failed");
    m.state.portalUser = { ...makeUser(), fetchGroups: () => Promise.reject(err) };
    await act(() => result.current.signIn());

    expect(onError).toHaveBeenCalledWith(err);
    expect(result.current.status).toBe("signedOut");
  });

  it("uses the latest onError without changing signIn identity", async () => {
    signedOut();
    const first = vi.fn();
    const second = vi.fn();
    let onError = first;
    const wrapper = ({ children }: { children: ReactNode }) => (
      <PortalAuthProvider appId="my-app" onError={onError}>
        {children}
      </PortalAuthProvider>
    );
    const { result, rerender } = renderHook(() => usePortalAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("signedOut"));
    const signIn = result.current.signIn;

    onError = second;
    rerender();
    expect(result.current.signIn).toBe(signIn);

    m.esriId.getCredential.mockRejectedValue(new Error("boom"));
    await act(() => result.current.signIn());

    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("does not throw when onError is not provided", async () => {
    signedOut();
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("signedOut"));

    m.esriId.getCredential.mockRejectedValue(new Error("boom"));
    await expect(act(() => result.current.signIn())).resolves.toBeUndefined();
  });
});

// ---- signOut --------------------------------------------------------------

describe("signOut", () => {
  it("destroys credentials and clears state", async () => {
    signedIn();
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("signedIn"));

    act(() => result.current.signOut());

    expect(m.esriId.destroyCredentials).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({
      status: "signedOut",
      isAuthenticated: false,
      user: null,
      groups: [],
      role: null,
      credential: null,
      token: null,
    });
  });
});

// ---- group helpers --------------------------------------------------------

describe("hasGroup / hasAnyGroup", () => {
  it("matches by id or exact title", async () => {
    signedIn();
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("signedIn"));

    expect(result.current.hasGroup("g-editors")).toBe(true);
    expect(result.current.hasGroup("Viewers")).toBe(true);
    expect(result.current.hasGroup("viewers")).toBe(false);
    expect(result.current.hasGroup("Admins")).toBe(false);
  });

  it("hasAnyGroup is true if any entry matches", async () => {
    signedIn();
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("signedIn"));

    expect(result.current.hasAnyGroup(["Admins", "Editors"])).toBe(true);
    expect(result.current.hasAnyGroup(["Admins", "nope"])).toBe(false);
    expect(result.current.hasAnyGroup([])).toBe(false);
  });

  it("returns false for everything when signed out", async () => {
    signedOut();
    const { result } = renderAuth();
    await waitFor(() => expect(result.current.status).toBe("signedOut"));

    expect(result.current.hasGroup("Editors")).toBe(false);
    expect(result.current.hasAnyGroup(["Editors", "Viewers"])).toBe(false);
  });
});

// ---- RequireGroup ---------------------------------------------------------

describe("RequireGroup", () => {
  function renderGuard(group: string | string[]) {
    return render(
      <PortalAuthProvider appId="my-app">
        <RequireGroup
          group={group}
          loading={<p>loading</p>}
          fallback={<p>denied</p>}
        >
          <p>secret</p>
        </RequireGroup>
      </PortalAuthProvider>,
    );
  }

  it("shows the loading node while auth is loading", () => {
    m.esriId.checkSignInStatus.mockReturnValue(new Promise(() => {}));
    renderGuard("Editors");
    expect(screen.getByText("loading")).toBeTruthy();
    expect(screen.queryByText("secret")).toBeNull();
  });

  it("shows the fallback when signed out", async () => {
    signedOut();
    renderGuard("Editors");
    expect(await screen.findByText("denied")).toBeTruthy();
    expect(screen.queryByText("secret")).toBeNull();
  });

  it("shows children to a member (by title)", async () => {
    signedIn();
    renderGuard("Editors");
    expect(await screen.findByText("secret")).toBeTruthy();
  });

  it("shows children if any of several groups match", async () => {
    signedIn();
    renderGuard(["Admins", "g-viewers"]);
    expect(await screen.findByText("secret")).toBeTruthy();
  });

  it("shows the fallback to a signed-in non-member", async () => {
    signedIn();
    renderGuard("Admins");
    expect(await screen.findByText("denied")).toBeTruthy();
    expect(screen.queryByText("secret")).toBeNull();
  });

  it("renders nothing by default for loading and fallback", async () => {
    signedOut();
    const { container } = render(
      <PortalAuthProvider appId="my-app">
        <RequireGroup group="Editors">
          <p>secret</p>
        </RequireGroup>
      </PortalAuthProvider>,
    );
    expect(container.innerHTML).toBe("");
    await waitFor(() => expect(m.esriId.checkSignInStatus).toHaveBeenCalled());
    await act(async () => {});
    expect(container.innerHTML).toBe("");
  });
});
