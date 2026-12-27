import { afterEach, expect, mock, test } from "bun:test";
import type { DesktopViewState } from "@agenteschat/client";
import { forgetCallSeats } from "@agenteschat/client/lib/call-seat";
import { useSeat } from "@agenteschat/client/lib/seat-context";
import type { ReactNode } from "react";
import { FakeSocket } from "../../../web/test/fake-socket";
import type { OngoingCall } from "../../src/features/calls/call-service";
import type { RoomHandlers } from "../../src/features/calls/room-sfu";
import type { CallsApi } from "../../src/features/calls/routes";
import type { MediaRequest } from "../../src/features/calls/types";
import { controls, ORG_ID, seedState, show, words } from "../render";

/** The server as the screen asks it. */
const screenCalls: Partial<CallsApi> = {};
let connects: () => Promise<unknown> = async () => ({ disconnect: async () => undefined });
let signal: AbortSignal | undefined;
let media: (req: MediaRequest) => Promise<unknown> = async () => undefined;
let room: RoomHandlers | undefined;
/** How the last room was asked for my microphone. */
let _mine: { mic: boolean; muted?: boolean } | undefined;
const order: string[] = [];
/** The real limit is 15 s: a test waits a few hundredths of it. */
const NO_MEDIA_TEST_MS = 40;
const realLogic = await import("../../src/features/calls/logic");
mock.module("../../src/features/calls/logic", () => ({ ...realLogic, NO_MEDIA_MS: NO_MEDIA_TEST_MS }));
mock.module("../../src/features/calls/room-sfu", () => ({
  connectSfuRoom: (o: { signal: AbortSignal; media: typeof media; mic: boolean; muted?: boolean }, h: RoomHandlers) => {
    order.push("connect");
    room = h;
    _mine = { mic: o.mic, muted: o.muted };
    signal = o.signal;
    media = o.media;
    return connects();
  },
}));
/** The phone takes another call, or is back from it. */
let otherCall: (on: boolean) => void = () => undefined;
const phoneAudio = await import("../../src/lib/call-audio");
mock.module("../../src/lib/call-audio", () => ({
  ...phoneAudio,
  watchOtherCall: (hear: typeof otherCall) => {
    otherCall = hear;
    return () => undefined;
  },
}));
/** What each agent's screen says of itself, by agent. */
const watching = new Map<string, (state: DesktopViewState) => void>();
mock.module("../../src/features/computer/ScreenWatch", () => ({
  ScreenWatch: (o: { agentId: string; onState: (state: DesktopViewState) => void }) => {
    watching.set(o.agentId, o.onState);
    return <p>{`the screen of ${o.agentId}${useSeat(o.agentId) ? ", its shared place" : ""}`}</p>;
  },
}));
mock.module("@livekit/react-native-webrtc", () => ({
  RTCView: (o: { streamURL: string }) => <p>video {o.streamURL}</p>,
}));
/** Android's ongoing notification: each time it was posted, and its buttons. */
const posted: OngoingCall[] = [];
let hangUp: (callId: string) => void = () => undefined;
let mute: (callId: string) => void = () => undefined;
mock.module("../../src/features/calls/call-service", () => ({
  startCallService: (call: OngoingCall) => {
    order.push("service");
    posted.push(call);
  },
  stopCallService: () => void order.push("service gone"),
  onCallHangUp: (hear: typeof hangUp) => {
    hangUp = hear;
  },
  onCallMute: (hear: typeof mute) => {
    mute = hear;
  },
}));
mock.module("expo-audio", () => ({
  setAudioModeAsync: async () => undefined,
  requestRecordingPermissionsAsync: async () => ({ granted: true }),
  createAudioPlayer: () => ({ volume: 1, play: () => undefined, seekTo: async () => undefined }),
}));
mock.module("expo-camera", () => ({
  Camera: { requestCameraPermissionsAsync: async () => ({ granted: true }) },
  CameraView: () => null,
}));
mock.module("expo-network", () => ({ addNetworkStateListener: () => ({ remove: () => undefined }) }));
/** The notifications this phone shows of itself, by name. */
const notices = new Map<string, { title: string; sound?: boolean; data?: Record<string, unknown> }>();
mock.module("expo-notifications", () => ({
  scheduleNotificationAsync: async (n: { identifier?: string; content: { title: string; body: string } }) =>
    void notices.set(n.identifier ?? n.content.body, n.content),
  dismissNotificationAsync: async (name: string) => void notices.delete(name),
}));
mock.module("../../src/features/calls/api", () => ({ callsApiOf: () => screenCalls }));
/** A raised hand's own motion, which has no phone here. */
mock.module("../../src/features/calls/hand", () => ({
  HandFace: ({ children }: { children: ReactNode }) => children,
  HandChip: () => null,
}));
const { callNow, forgetCall, joinCall, leaveCall, reconnectCall } = await import("../../src/features/calls/session");
const { CallScreen } = await import("../../src/features/calls/CallScreen");
const { forgetRings } = await import("../../src/features/calls/rings");
const { placeKey } = await import("../../src/lib/server");
/** The live connections the calls opened. */
const lines: FakeSocket[] = [];
globalThis.WebSocket = class extends FakeSocket {
  constructor(url: string) {
    super(url);
    lines.push(this);
  }
} as unknown as typeof WebSocket;
/** The person signed in. */
const _ME = seedState().me?.user.id ?? "";

/** The server, where I am in the call from another device (`in`) or only on my way (`joining`). */
function server(state: "in" | "joining") {
  const asked: string[] = [];
  let answered: () => void = () => undefined;
  const calls = {
    media: async (_: string, __: string, req: MediaRequest) => ({ op: req.op }),
    get: async () => ({ participants: [{ kind: "person", id: "me", state }] }),
    activity: async () => undefined,
    leave: () => {
      asked.push("leave");
      return new Promise<void>((r) => {
        answered = r;
      });
    },
  } as unknown as CallsApi;
  return { asked, calls, answer: () => answered() };
}
const join = (calls: CallsApi, kind?: string, guest?: true) =>
  joinCall({
    place: placeKey(),
    calls,
    ...(kind ? { kind } : {}),
    ...(guest ? { guest } : {}),
    orgId: ORG_ID,
    callId: "call",
    channelId: "channel",
    meId: "me",
    join: { kind: "sfu", iceServers: [], expiresAt: "2030-01-01T00:00:00Z" },
  });

afterEach(async () => {
  void leaveCall();
  forgetCall();
  forgetCallSeats();
  forgetRings();
});

test("joining with the media never connecting: after the limit the call says the network may not reach the voice service", async () => {
  connects = () => new Promise((_, no) => signal?.addEventListener("abort", () => no(new Error("left"))));
  const s = server("in");
  const joining = join(s.calls);
  await Bun.sleep(5);
  expect(callNow()?.noMedia).toBe(false);
  await Bun.sleep(NO_MEDIA_TEST_MS);
  expect(callNow()?.noMedia).toBe(true);
  await show(<CallScreen callId="call" />);
  expect(words()).toContain("Can't reach the call: this phone and the voice service may not be on the same network");
  expect(controls()).toEqual(expect.arrayContaining(["Try again"]));
  void leaveCall("left");
  await joining;
});

test("a join that connects in time never shows it, and a drop that comes back clears it", async () => {
  connects = async () => ({ disconnect: async () => undefined, setMic: async () => undefined });
  const s = server("in");
  await join(s.calls);
  room?.onStatus("connected");
  await Bun.sleep(NO_MEDIA_TEST_MS + 20);
  expect(callNow()?.noMedia).toBe(false);
  room?.onStatus("reconnecting");
  await Bun.sleep(NO_MEDIA_TEST_MS + 20);
  expect(callNow()?.noMedia).toBe(true);
  room?.onStatus("connected");
  expect(callNow()?.status).toBe("connected");
  expect(callNow()?.noMedia).toBe(false);
  void leaveCall("left");
});

test("Hang up while the media never connects: the attempt is aborted, the call service stopped, nothing hangs", async () => {
  order.length = 0;
  // Neither the attempt nor the room's own stop ever answers: leaving must still finish.
  connects = () => new Promise(() => undefined);
  const s = server("in");
  void join(s.calls);
  await Bun.sleep(NO_MEDIA_TEST_MS + 20);
  expect(callNow()?.noMedia).toBe(true);
  const left = leaveCall("left");
  await Bun.sleep(5);
  expect(signal?.aborted).toBe(true);
  expect(callNow()?.end).toBe("left");
  expect(callNow()?.noMedia).toBe(false);
  await Bun.sleep(2_700);
  expect(order).toContain("service gone");
  expect(s.asked).toEqual([]);
  void left;
}, 10_000);

test("Try again after a drop that doesn't come back asks for a new join at once; while joining it leaves the attempt", async () => {
  connects = async () => ({ disconnect: async () => undefined, setMic: async () => undefined });
  let tokens = 0;
  const s = server("in");
  (s.calls as unknown as { token: () => Promise<unknown> }).token = async () => {
    tokens++;
    return new Promise(() => undefined);
  };
  await join(s.calls);
  room?.onStatus("connected");
  room?.onStatus("reconnecting");
  await Bun.sleep(NO_MEDIA_TEST_MS + 20);
  expect(callNow()?.noMedia).toBe(true);
  reconnectCall();
  await Bun.sleep(100);
  expect(tokens).toBe(1);
  // Joining: the screen's Try again leaves, and joins again through the join hook.
  void leaveCall("failed");
  await Bun.sleep(5);
  expect(callNow()?.end).toBe("failed");
  expect(callNow()?.noMedia).toBe(false);
});
