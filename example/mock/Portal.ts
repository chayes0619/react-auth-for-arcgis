// Stand-in for @arcgis/core/portal/Portal.js (aliased in vite.config.ts).
import { delay, type MockGroup, type MockUser } from "./data";
import { getSignedInMockUser } from "./IdentityManager";

class MockPortalUser {
  username: string;
  fullName: string;
  email: string;
  role: string;
  thumbnailUrl = null;
  #groups: MockGroup[];

  constructor(u: MockUser) {
    this.username = u.username;
    this.fullName = u.fullName;
    this.email = u.email;
    this.role = u.role;
    this.#groups = u.groups;
  }

  async fetchGroups() {
    await delay(300);
    return this.#groups.map((g) => ({ ...g }));
  }
}

export default class Portal {
  url: string;
  authMode: "auto" | "anonymous" | "immediate" | "no-prompt" = "auto";
  loaded = false;
  user: MockPortalUser | null = null;

  constructor(props?: { url?: string }) {
    this.url = props?.url ?? "https://www.arcgis.com";
  }

  async load() {
    await delay(300);
    const u = getSignedInMockUser();
    this.user = u ? new MockPortalUser(u) : null;
    this.loaded = true;
    return this;
  }
}
