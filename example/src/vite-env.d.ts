/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_PORTAL_APP_ID?: string;
  readonly VITE_PORTAL_URL?: string;
  readonly VITE_POPUP_CALLBACK_URL?: string;
  readonly VITE_EDITOR_GROUP_ID?: string;
  readonly VITE_ADMIN_GROUP_ID?: string;
}
