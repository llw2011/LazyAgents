import Constants from "expo-constants";

/** Removes trailing slashes: "https://chat.example.com/" → "https://chat.example.com". */
export const trimBase = (url: string) => url.replace(/\/+$/, "");

const extra = (Constants.expoConfig?.extra ?? {}) as { apiUrl?: string; variant?: string };

/**
 * The build's server, if it was built for one: `extra.apiUrl` from app.config.ts (env `EXPO_PUBLIC_API_URL` at build
 * time). "" by default: no server, the person types theirs first ("Seu servidor"); read the current one with
 * `serverUrl()` (src/lib/server.ts).
 */
export const API_URL = trimBase(extra.apiUrl ?? process.env.EXPO_PUBLIC_API_URL ?? "");

/** "development" | "preview" | "production". */
export const APP_VARIANT = extra.variant ?? "production";

/** The deep-link scheme (app.config.ts `scheme`). */
export const SCHEME = "lazyagents";

/** Prefix for everything the app keeps in SecureStore (keys allow only letters, digits, ".", "-" and "_"). */
export const STORAGE_PREFIX = "agenteschat";
