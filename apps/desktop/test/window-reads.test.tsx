import { expect, test } from "bun:test";
import { setupDom } from "@agenteschat/ui/testing/dom";

setupDom();

import { act } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { AppProvider } from "../src/app";
import { type LocalServerStatus, NO_SERVER } from "../src/control/local-server";
import { DesktopStore } from "../src/control/store";
import { CHECK_EVERY_MS } from "../src/control/version";
import { readAppInfo, useLocalServer, useUpdateCheck } from "../src/hooks";
import { createFakeHost } from "../src/host/fake";
import { preloadWindow, WindowView } from "../src/WindowView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

test("app information is shared across simultaneous reads and retried after failure", async () => {
  const host = createFakeHost("app", "first");
  const info = await host.appInfo();
  let reads = 0;
  host.appInfo = async () => {
    if (++reads === 1) throw new Error("not yet");
    return info;
  };
  await expect(readAppInfo(host)).rejects.toThrow("not yet");
  const next = readAppInfo(host);
  expect(readAppInfo(host)).toBe(next);
  expect(await next).toEqual(info);
  expect(await readAppInfo(host)).toEqual(info);
  expect(reads).toBe(2);
});

/** How long a check waits for its answer (the fork's updater check, `host.checkUpdate`, is given 16 s). */
const CHECK_LIMIT_MS = 16_000;
/** The wait before a look again after the first failure. */
const AGAIN_MS = 15_000;

function Checks({ auto }: { auto: boolean }) {
  return <span>{useUpdateCheck(auto).state.latest?.version ?? "none"}</span>;
}

test("a look for a newer version ends with the window that asked", async () => {
  const host = createFakeHost("app", "first");
  let asked = 0;
  let answer!: (found: { version: string }) => void;
  host.checkUpdate = () => {
    asked++;
    return new Promise((resolve) => {
      answer = resolve;
    });
  };
  const el = document.body.appendChild(document.createElement("div"));
  const root = createRoot(el);
  try {
    await act(async () =>
      root.render(
        <AppProvider host={host} store={new DesktopStore(host)}>
          <Checks auto={true} />
        </AppProvider>,
      ),
    );
    expect(asked).toBe(1);
    await act(async () => root.unmount());
    // A late answer reaches no one, and nothing looks again for the window that is gone.
    await act(async () => answer({ version: "9.9.9" }));
    expect(asked).toBe(1);
  } finally {
    el.remove();
  }
});

test("a newer version is looked for at once, soon again while that fails, and by itself only where asked to", async () => {
  const timeout = globalThis.setTimeout;
  const seen = async (auto: boolean, failures: number) => {
    let asked = 0;
    const waits: number[] = [];
    // The waits between checks pass at once, but the usual one.
    globalThis.setTimeout = ((run: () => void, ms = 0) => {
      if (ms >= AGAIN_MS) waits.push(ms);
      return timeout(run, ms >= AGAIN_MS && ms < CHECK_EVERY_MS ? 0 : ms);
    }) as typeof globalThis.setTimeout;
    const host = createFakeHost("app", "first");
    host.checkUpdate = async () => {
      if (++asked <= failures) throw new TypeError("no network yet");
      return { version: "9.9.9" };
    };
    const el = document.body.appendChild(document.createElement("div"));
    const root = createRoot(el);
    try {
      await act(async () =>
        root.render(
          <AppProvider host={host} store={new DesktopStore(host)}>
            <Checks auto={auto} />
          </AppProvider>,
        ),
      );
      await act(() => new Promise((resolve) => timeout(resolve, 100)));
      return { shown: el.textContent, asked, waits };
    } finally {
      await act(async () => root.unmount());
      el.remove();
      globalThis.setTimeout = timeout;
    }
  };
  expect(await seen(true, 2)).toEqual({
    shown: "9.9.9",
    asked: 3,
    waits: [CHECK_LIMIT_MS, AGAIN_MS, CHECK_LIMIT_MS, 30_000, CHECK_LIMIT_MS, CHECK_EVERY_MS],
  });
  expect(await seen(false, 0)).toEqual({ shown: "9.9.9", asked: 1, waits: [CHECK_LIMIT_MS] });
  expect(await seen(false, 1)).toEqual({ shown: "none", asked: 1, waits: [CHECK_LIMIT_MS] });
});

function Server() {
  return <span>{useLocalServer().phase}</span>;
}

test("several sections share a server read, and an older reply cannot roll back a live change", async () => {
  const host = createFakeHost("app", "first");
  const store = new DesktopStore(host);
  let emit!: (status: LocalServerStatus) => void;
  let listeners = 0;
  host.onLocalServer = (notify) => {
    emit = notify;
    listeners++;
    return () => {
      listeners--;
    };
  };
  const reads: ((status: LocalServerStatus) => void)[] = [];
  host.localServer = () => new Promise((resolve) => reads.push(resolve));
  const el = document.body.appendChild(document.createElement("div"));
  const root = createRoot(el);
  const screens = (
    <AppProvider host={host} store={store}>
      <Server />
      <Server />
    </AppProvider>
  );
  try {
    await act(async () => root.render(screens));
    expect(reads).toHaveLength(1);
    expect(listeners).toBe(1);
    await act(async () => emit({ ...NO_SERVER, phase: "starting" }));
    expect(el.textContent).toBe("startingstarting");
    await act(async () => root.render(null));
    expect(listeners).toBe(0);
    await act(async () => root.render(screens));
    expect(reads).toHaveLength(2);
    await act(async () => emit({ ...NO_SERVER, phase: "running" }));
    await act(async () => {
      for (const answer of reads) answer(NO_SERVER);
    });
    expect(el.textContent).toBe("runningrunning");
  } finally {
    await act(async () => root.unmount());
    el.remove();
  }
  expect(listeners).toBe(0);
});

test("the preloaded app layer subscribes in its first commit without a blank suspense frame", async () => {
  const host = createFakeHost("app", "first");
  const store = new DesktopStore(host);
  let reads = 0;
  host.layerState = async () => {
    reads++;
    return { ...host.layer, mode: "hidden", route: null };
  };
  const ready = await preloadWindow("app");
  expect(ready).toBeDefined();
  const el = document.body.appendChild(document.createElement("div"));
  const root = createRoot(el);
  try {
    await act(async () => {
      flushSync(() =>
        root.render(
          <AppProvider host={host} store={store}>
            <WindowView name="app" ready={ready} />
          </AppProvider>,
        ),
      );
      expect(el.querySelector(".dk-layer")).toBeTruthy();
      expect(reads).toBe(1);
    });
  } finally {
    await act(async () => root.unmount());
    el.remove();
  }
});
