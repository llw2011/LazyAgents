import { describe, expect, test } from "bun:test";
import { generateKeyPairSync } from "node:crypto";
import { checkAndroidPush } from "../scripts/check-android-push";

const packageName = "com.llw.lazyagents";
const config = (id = packageName) => ({
  project_info: { project_id: "lazyagents-test", project_number: "123456789" },
  client: [
    {
      client_info: {
        mobilesdk_app_id: "1:123456789:android:abc123",
        android_client_info: { package_name: id },
      },
      api_key: [{ current_key: "test-client-api-key" }],
    },
  ],
});
const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const account = () => ({
  type: "service_account",
  project_id: "lazyagents-test",
  client_email: "push@lazyagents-test.iam.gserviceaccount.com",
  private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  token_uri: "https://oauth2.googleapis.com/token",
});
const googleServices = JSON.stringify(config());

describe("Android push configuration before building or enabling the server", () => {
  test("checks the app without requiring a server private key on the build machine", () => {
    expect(checkAndroidPush(googleServices, packageName)).toEqual({
      packageName,
      projectId: "lazyagents-test",
      projectNumber: "123456789",
      serviceAccountChecked: false,
    });
  });

  test("matches a service account to the app without returning its private key or the app API key", () => {
    for (const text of [JSON.stringify(account()), Buffer.from(JSON.stringify(account())).toString("base64")]) {
      const result = checkAndroidPush(googleServices, packageName, text);
      expect(result.serviceAccountChecked).toBe(true);
      expect(JSON.stringify(result)).not.toContain("PRIVATE KEY");
      expect(JSON.stringify(result)).not.toContain("test-client-api-key");
    }
  });

  test("refuses a different package or build variant instead of silently disabling push", () => {
    expect(() => checkAndroidPush(googleServices, `${packageName}.preview`)).toThrow("no Android app");
    const preview = config(`${packageName}.preview`);
    expect(() => checkAndroidPush(JSON.stringify(preview), packageName)).toThrow("no Android app");
  });

  test("rejects malformed JSON and missing project or client fields without echoing the file", () => {
    expect(() => checkAndroidPush("SECRET-invalid-json", packageName)).toThrow("must be valid JSON");
    for (const value of [null, [], {}, { project_info: { project_id: "test", project_number: "bad" } }]) {
      expect(() => checkAndroidPush(JSON.stringify(value), packageName)).toThrow("google-services.json");
    }
    const missingClient = { project_info: config().project_info, client: [null] };
    expect(() => checkAndroidPush(JSON.stringify(missingClient), packageName)).toThrow("no Android app");
    expect(() => checkAndroidPush(JSON.stringify(account()), packageName)).toThrow("no project_id");
  });

  test("requires the matching app's API key and sender number", () => {
    const missingKey = config();
    missingKey.client = missingKey.client.map((client) => ({ ...client, api_key: [] }));
    expect(() => checkAndroidPush(JSON.stringify(missingKey), packageName)).toThrow("no Firebase API key");
    const wrongSender = config();
    wrongSender.project_info.project_number = "987654321";
    expect(() => checkAndroidPush(JSON.stringify(wrongSender), packageName)).toThrow("does not match");
  });

  test("rejects a server key from another Firebase project", () => {
    const wrongProject = { ...account(), project_id: "another-project" };
    expect(() => checkAndroidPush(googleServices, packageName, JSON.stringify(wrongProject))).toThrow(
      "same Firebase project",
    );
  });

  test("rejects a missing, malformed or non-RSA private key", () => {
    expect(() => checkAndroidPush(googleServices, packageName, "")).toThrow("service account");
    const badKey = {
      ...account(),
      private_key: "-----BEGIN PRIVATE KEY-----\nINVALID-SECRET\n-----END PRIVATE KEY-----",
    };
    expect(() => checkAndroidPush(googleServices, packageName, JSON.stringify(badKey))).toThrow(
      "valid RSA private key",
    );
    const ec = generateKeyPairSync("ec", { namedCurve: "prime256v1" }).privateKey;
    const wrongKind = { ...account(), private_key: ec.export({ type: "pkcs8", format: "pem" }).toString() };
    expect(() => checkAndroidPush(googleServices, packageName, JSON.stringify(wrongKind))).toThrow(
      "valid RSA private key",
    );
  });

  test("refuses a token endpoint that would send the signed credential outside Google", () => {
    const otherEndpoint = { ...account(), token_uri: "https://example.com/token" };
    expect(() => checkAndroidPush(googleServices, packageName, JSON.stringify(otherEndpoint))).toThrow(
      "Google's OAuth",
    );
  });
});
