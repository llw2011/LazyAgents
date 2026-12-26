/**
 * Check for updates, in bytes (pure, so the tests run it): expo-updates reports a download's progress as the mean of
 * each asset's own fraction (`Loader.notifyAssetLoadProgress`), so an update whose 50 pictures are already on the
 * phone reads 98% the moment it starts while its 40 MB bundle has not begun. The update's manifest names each asset's
 * size (`extra.assetBytes`, written by `scripts/package-update.ts`), and the running update names the assets the phone
 * already has (`Updates.localAssets`): from both, the native mean becomes the bytes actually read.
 */

/** An asset of a manifest, as expo-updates hands it over. */
interface ManifestAsset {
  key?: string;
  hash?: string;
}

/** What of an update's manifest the progress needs. */
export interface UpdateManifestLike {
  id?: string;
  launchAsset?: ManifestAsset;
  assets?: ManifestAsset[];
  extra?: {
    assetBytes?: Record<string, number>;
    expoClient?: { extra?: { otaRelease?: { revision?: string } } };
  };
}

/** What a download has to fetch: how many assets the native mean counts, and the bytes of those it fetches. */
export interface DownloadPlan {
  /** Every asset of the update (the native mean's denominator). */
  count: number;
  /** Assets the phone already has: each counts 1 in the mean at once. */
  present: number;
  /** The bytes of each asset it fetches, smallest first (they finish first). */
  fetched: number[];
  /** Their sum: what the download really moves. */
  bytes: number;
}

/** The plan of `next`, or null where its manifest names no sizes (an update packaged before this). */
export function downloadPlan(
  next: UpdateManifestLike | null | undefined,
  local: Record<string, string>,
): DownloadPlan | null {
  const sizes = next?.extra?.assetBytes;
  if (!next || !sizes) return null;
  const all = [next.launchAsset, ...(next.assets ?? [])].filter((a): a is ManifestAsset => Boolean(a?.key));
  if (all.length === 0) return null;
  const have = new Set(Object.keys(local));
  const fetched = all
    .filter((a) => !have.has(a.key as string))
    .map((a) => sizes[a.key as string] ?? 0)
    .sort((a, b) => a - b);
  return {
    count: all.length,
    present: all.length - fetched.length,
    fetched,
    bytes: fetched.reduce((n, b) => n + b, 0),
  };
}

/**
 * The bytes read, from the native mean `mean` (0 to 1): what the fetched assets add up to beyond the present ones is
 * shared out smallest first, the rest of it the fraction of the next one. Without a plan, the mean itself.
 */
export function bytesRead(mean: number, plan: DownloadPlan | null): { fraction: number; done: number; total: number } {
  const m = Math.min(1, Math.max(0, Number.isFinite(mean) ? mean : 0));
  if (!plan || plan.bytes <= 0) return { fraction: m, done: 0, total: 0 };
  let units = Math.min(plan.fetched.length, Math.max(0, m * plan.count - plan.present));
  let done = 0;
  for (const size of plan.fetched) {
    if (units <= 0) break;
    const part = Math.min(1, units);
    done += size * part;
    units -= part;
  }
  return { fraction: Math.min(1, done / plan.bytes), done, total: plan.bytes };
}

/** A progress shown never goes back while one download lasts: the native mean can dip as an asset restarts. */
export const forward = (shown: number, next: number) => Math.max(shown, next);

/** Bytes as megabytes, one decimal ("12.3"). */
export const megabytes = (bytes: number) => (bytes / 1_000_000).toFixed(1);

/** The release name an update carries (`ota-release.json` as its config had it), if any. */
export const revisionOf = (m: UpdateManifestLike | null | undefined) =>
  m?.extra?.expoClient?.extra?.otaRelease?.revision ?? null;

/**
 * A switch the person started (`Restart to apply update`), remembered across the restart, so the next launch says how
 * it went: on the update it asked for, or back where it was (expo-updates' own error recovery, when the new bundle
 * can't start).
 */
export interface PendingSwitch {
  from: string | null;
  to: string;
  revision: string | null;
  /** When the restart was asked for (ms). */
  at: number;
}

export type SwitchOutcome =
  | { kind: "switched"; revision: string | null }
  | { kind: "rolledBack"; revision: string | null }
  | null;

/** How a remembered switch went, from the update this launch runs. A switch older than a day says nothing more. */
export function switchOutcome(
  pending: PendingSwitch | null,
  running: string | null,
  emergency: boolean,
  now = Date.now(),
): SwitchOutcome {
  if (!pending || now - pending.at > 86_400_000) return null;
  if (running === pending.to && !emergency) return { kind: "switched", revision: pending.revision };
  return { kind: "rolledBack", revision: pending.revision };
}

/** A remembered switch, read back (null for anything else). */
export function parsePendingSwitch(raw: string | null): PendingSwitch | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<PendingSwitch>;
    return typeof v.to === "string" && typeof v.at === "number"
      ? { from: typeof v.from === "string" ? v.from : null, to: v.to, revision: v.revision ?? null, at: v.at }
      : null;
  } catch {
    return null;
  }
}

/** How long a download may go without a byte before the page says the connection is slow (it keeps going). */
export const SLOW_AFTER_MS = 45_000;
