// Stand-in for @arcgis/core/identity/OAuthInfo.js (aliased in vite.config.ts).
export default class OAuthInfo {
  appId: string;
  portalUrl: string;
  popup: boolean;
  popupCallbackUrl?: string;

  constructor(props: { appId: string; portalUrl?: string; popup?: boolean; popupCallbackUrl?: string }) {
    this.appId = props.appId;
    this.portalUrl = props.portalUrl ?? "https://www.arcgis.com";
    this.popup = props.popup ?? true;
    this.popupCallbackUrl = props.popupCallbackUrl;
  }
}
