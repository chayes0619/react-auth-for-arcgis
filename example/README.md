# Example app

A small Vite + React app that exercises everything `react-auth-for-arcgis` exposes:
`usePortalAuth()` state, `groups` / `hasGroup()`, `<RequireGroup>` (single, any-of,
loading and fallback), and `onError`.

```sh
cd example
npm install
npm run dev        # http://localhost:5173
```

It imports the library from `../src`, so edits to the provider hot-reload here. No build step is needed.

## Mock portal (default)

With no portal configured, `vite.config.ts` aliases three `@arcgis/core` modules to
in-memory fakes in [`mock/`](./mock):

| Real module                              | Mock                       |
| ---------------------------------------- | -------------------------- |
| `@arcgis/core/identity/IdentityManager.js` | `mock/IdentityManager.ts` |
| `@arcgis/core/identity/OAuthInfo.js`     | `mock/OAuthInfo.ts`        |
| `@arcgis/core/portal/Portal.js`          | `mock/Portal.ts`           |

`PortalAuthProvider` itself runs unmodified. Clicking **Sign in** opens a fake OAuth
popup where you pick a demo account:

| User         | Role          | Groups                     |
| ------------ | ------------- | -------------------------- |
| Alex Rivera  | org_admin     | Field Editors, GIS Admins  |
| Sam Chen     | org_publisher | Field Editors              |
| Jordan Lee   | org_user      | Public Viewers             |

Things to try:

- Sign in as each user and watch the `<RequireGroup>` gates change.
- Reload while signed in. `checkSignInStatus` restores the session from `sessionStorage`.
- Close or cancel the popup. Nothing is reported, which matches the provider's user-aborted handling.
- Click **Simulate server error** to see `onError` fire.

## Real portal

Copy `.env.example` to `.env.local` and set `VITE_PORTAL_APP_ID`. Setting it turns off the
mocks and uses the real `@arcgis/core`.

- **Redirect flow (default):** register `http://localhost:5173` as a redirect URI on the
  portal app item.
- **Popup flow:** host `oauth-callback.html` (from
  https://github.com/Esri/jsapi-resources/tree/main/oauth) in `example/public/`, register its
  URL, and set `VITE_POPUP_CALLBACK_URL` to it.

Set `VITE_EDITOR_GROUP_ID` / `VITE_ADMIN_GROUP_ID` to group IDs from your org to drive the gates.

> Uses Vite 6 so it runs on Node 18/20.0+. Vite 7+ requires Node ≥ 20.19.
