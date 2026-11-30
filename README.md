# react-auth-for-arcgis

```tsx
import { PortalAuthProvider, usePortalAuth } from "react-auth-for-arcgis";

<PortalAuthProvider
  appId="YOUR_CLIENT_ID"
  portalUrl="https://portal.example.com/portal"
  popupCallbackUrl={`${location.origin}/oauth-callback.html`}
>
  <App />
</PortalAuthProvider>

function Gate() {
  const { status, user, signIn, signOut } = usePortalAuth();
  if (status === "loading") return null;
  if (status === "signedOut") return <button onClick={signIn}>Sign in</button>;
  return <button onClick={signOut}>Sign out {user?.username}</button>;
}
```

Host `oauth-callback.html` from https://github.com/Esri/jsapi-resources/tree/main/oauth
and register its URL as a redirect URI on the portal app item.

Peers: react, @arcgis/core. Publish: `npm run build && npm publish`.

## Example

`cd example && npm install && npm run dev` runs a demo app against a built-in mock
portal, so no portal or app registration is needed. See [example/README.md](example/README.md).

## Groups

```tsx
const { hasGroup, groups } = usePortalAuth();

<RequireGroup group="<group-id>" fallback={<p>No access</p>} loading={<Spinner />}>
  <Editor />
</RequireGroup>
```

Match on group ID where possible (titles can be renamed). Client-side checks only
control UI; enforce the same check server-side.

This is an independent community package for use with ArcGIS. It is not affiliated with or endorsed by Esri.
