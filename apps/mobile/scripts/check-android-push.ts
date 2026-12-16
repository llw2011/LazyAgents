import { createPrivateKey } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parseFirebaseServiceAccount } from "../../../packages/config/src/pem";

/** Check the files before a build or server change (ADR 0152); never return a key or send a notification. */
export function checkAndroidPush(googleServices: string, packageName: string, serviceAccount?: string) {
  let config: unknown;
  try {
    config = JSON.parse(googleServices);
  } catch {
    throw new Error("google-services.json must be valid JSON");
  }
  const app = config as {
    project_info?: { project_id?: unknown; project_number?: unknown };
    client?: {
      client_info?: { mobilesdk_app_id?: unknown; android_client_info?: { package_name?: unknown } };
      api_key?: { current_key?: unknown }[];
    }[];
  } | null;
  const projectId = app?.project_info?.project_id;
  const projectNumber = app?.project_info?.project_number;
  if (typeof projectId !== "string" || !projectId.trim()) throw new Error("google-services.json has no project_id");
  if (typeof projectNumber !== "string" || !/^\d+$/.test(projectNumber)) {
    throw new Error("google-services.json has no valid project_number (FCM sender ID)");
  }
  const client = Array.isArray(app?.client)
    ? app.client.find((entry) => entry?.client_info?.android_client_info?.package_name === packageName)
    : undefined;
  if (!client) throw new Error(`google-services.json has no Android app for ${packageName}`);
  const appId = client.client_info?.mobilesdk_app_id;
  if (typeof appId !== "string" || !appId.startsWith(`1:${projectNumber}:android:`)) {
    throw new Error("The Android app ID does not match the Firebase project_number");
  }
  if (
    !Array.isArray(client.api_key) ||
    !client.api_key.some((key) => typeof key?.current_key === "string" && key.current_key.trim())
  ) {
    throw new Error("The Android app has no Firebase API key");
  }
  if (serviceAccount !== undefined) {
    const account = parseFirebaseServiceAccount(serviceAccount);
    if (account.projectId !== projectId)
      throw new Error("The app and service account must use the same Firebase project");
    if (account.tokenUri !== "https://oauth2.googleapis.com/token") {
      throw new Error("The service account must use Google's OAuth token endpoint");
    }
    try {
      if (createPrivateKey(account.privateKey).asymmetricKeyType !== "rsa") throw new Error();
    } catch {
      throw new Error("The service account private_key must be a valid RSA private key");
    }
  }
  return { packageName, projectId, projectNumber, serviceAccountChecked: serviceAccount !== undefined };
}

if (import.meta.main) {
  try {
    const { values } = parseArgs({
      args: process.argv.slice(2),
      options: {
        "google-services": { type: "string" },
        "service-account": { type: "string" },
        package: { type: "string" },
      },
      strict: true,
    });
    const file = values["google-services"];
    if (!file || !values.package) {
      throw new Error(
        "Usage: bun apps/mobile/scripts/check-android-push.ts --google-services <file> --package <id> [--service-account <file>]",
      );
    }
    const read = (path: string, label: string) => {
      try {
        return readFileSync(path, "utf8");
      } catch {
        throw new Error(`Cannot read ${label}`);
      }
    };
    const account = values["service-account"];
    const checked = checkAndroidPush(
      read(file, "google-services.json"),
      values.package,
      account ? read(account, "service account file") : undefined,
    );
    console.log(JSON.stringify({ ...checked, liveDeliveryTested: false }));
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Android push configuration check failed");
    process.exitCode = 1;
  }
}
