/** The Android app's page on Google Play, open to everyone: the app signs in to any server. */
const GOOGLE_PLAY = "https://play.google.com/store/apps/details?id=chat.agentes.app";

export interface PhoneStore {
  /** Also the label's key under `appsDownload`. */
  id: "googlePlay";
  href: string;
  /** The maker's mark drawn beside the label (`ProviderLogo`). */
  mark: "apple" | "android";
}

/** Where to get the phone apps from this server: Google Play (this fork has no iPhone beta to offer). */
export function usePhoneStores(): PhoneStore[] {
  return [{ id: "googlePlay", href: GOOGLE_PLAY, mark: "android" }];
}
