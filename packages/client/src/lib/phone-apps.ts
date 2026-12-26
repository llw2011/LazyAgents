export interface PhoneStore {
  /** Also the label's key under `appsDownload`. */
  id: "googlePlay";
  href: string;
  /** The maker's mark drawn beside the label (`ProviderLogo`). */
  mark: "apple" | "android";
}

/**
 * Where to get the phone apps from a store: nowhere for LazyAgents. Its Android app is an APK of its own (signed
 * with the fork's key, updated over the air by its server), never upstream's Google Play app, and it has no iPhone
 * beta. The screens that list stores show none.
 */
export function phoneStores(): PhoneStore[] {
  return [];
}
