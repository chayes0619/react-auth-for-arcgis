import { MOCK_GROUPS } from "../mock/data";

const env = import.meta.env;

/** Mirrors the switch in vite.config.ts: no app ID → mock portal. */
export const IS_MOCK = !env.VITE_PORTAL_APP_ID;

export const APP_ID: string = env.VITE_PORTAL_APP_ID || "mock-client-id";
export const PORTAL_URL: string = IS_MOCK
  ? "https://portal.example.com/portal"
  : env.VITE_PORTAL_URL || "https://www.arcgis.com";

/** Popup flow needs a hosted callback page; otherwise use full-page redirect. */
export const POPUP_CALLBACK_URL: string | undefined = env.VITE_POPUP_CALLBACK_URL || undefined;
export const USE_POPUP = IS_MOCK || Boolean(POPUP_CALLBACK_URL);

export const EDITOR_GROUP = IS_MOCK
  ? MOCK_GROUPS.editors.id
  : env.VITE_EDITOR_GROUP_ID || "set-VITE_EDITOR_GROUP_ID";
export const ADMIN_GROUP = IS_MOCK
  ? MOCK_GROUPS.admins.id
  : env.VITE_ADMIN_GROUP_ID || "set-VITE_ADMIN_GROUP_ID";
