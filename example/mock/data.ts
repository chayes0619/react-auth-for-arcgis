// Fake directory for the mock portal. IDs are 32-char hex like real portal IDs.

export interface MockGroup {
  id: string;
  title: string;
}

export interface MockUser {
  username: string;
  fullName: string;
  email: string;
  role: "org_admin" | "org_publisher" | "org_user";
  groups: MockGroup[];
  blurb: string;
}

export const MOCK_GROUPS = {
  editors: { id: "3f9a1c2e7b8d4e6fa0b1c2d3e4f5a6b7", title: "Field Editors" },
  admins: { id: "8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f", title: "GIS Admins" },
  viewers: { id: "1a2b3c4d5e6f708192a3b4c5d6e7f809", title: "Public Viewers" },
} satisfies Record<string, MockGroup>;

export const MOCK_USERS: MockUser[] = [
  {
    username: "alex.rivera",
    fullName: "Alex Rivera",
    email: "alex@example.com",
    role: "org_admin",
    groups: [MOCK_GROUPS.editors, MOCK_GROUPS.admins],
    blurb: "Admin · Field Editors, GIS Admins",
  },
  {
    username: "sam.chen",
    fullName: "Sam Chen",
    email: "sam@example.com",
    role: "org_publisher",
    groups: [MOCK_GROUPS.editors],
    blurb: "Publisher · Field Editors",
  },
  {
    username: "jordan.lee",
    fullName: "Jordan Lee",
    email: "jordan@example.com",
    role: "org_user",
    groups: [MOCK_GROUPS.viewers],
    blurb: "User · Public Viewers",
  },
];

export const findMockUser = (username: string) =>
  MOCK_USERS.find((u) => u.username === username) ?? null;

/** Simulated network latency so loading states are visible. */
export const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
