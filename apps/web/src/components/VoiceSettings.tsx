import type { LocalSpeech, SpeechKey, SpeechProvider } from "@agenteschat/client";
import {
  useCredentials,
  useInstallSpeechLocal,
  useModels,
  usePlatformKey,
  useRemoveSpeechKey,
  useRemoveSpeechLocal,
  useSaveSpeechKey,
  useSettings,
  useSpeechKey,
  useSpeechLocal,
  useUpdateSettings,
} from "@agenteschat/client";
import { errorText } from "@agenteschat/client/lib/errors";
import { formatBytes } from "@agenteschat/client/lib/files";
import { can } from "@agenteschat/client/lib/permissions";
import { modelChoices } from "@agenteschat/client/lib/providers";
import {
  Button,
  Card,
  Dialog,
  DialogFooter,
  Field,
  Icon,
  Input,
  Locked,
  Meter,
  OptionList,
  type OptionListItem,
  ProviderLogo,
  Section,
  Select,
  type SelectOption,
  SettingNote,
  SettingRow,
  Switch,
} from "@agenteschat/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ModelSelect, modelOptions } from "@/components/AgentFields";
import { ErrorState, LoadingList } from "@/components/Loading";
import { useOrg } from "@/components/org-context";
import { copyText } from "@/lib/context-menu";
import { isLoopbackOrigin } from "@/lib/public-origin";
import { useToast } from "@/lib/toast";
import "./voice-setup.css";

type KeyProvider = Exclude<SpeechProvider, "local">;

/** Who can be chosen, in the order the list shows them. Their names are the providers' own. */
const PROVIDERS: { id: KeyProvider; name: string }[] = [
  { id: "assemblyai", name: "AssemblyAI" },
  { id: "elevenlabs", name: "ElevenLabs" },
  { id: "soniox", name: "Soniox" },
  { id: "groq", name: "Groq" },
  { id: "openai", name: "OpenAI" },
  { id: "deepinfra", name: "DeepInfra" },
];

/** The three ways voice becomes text: the model on this server, a speech server of the owner's, or a provider. */
export type VoiceWay = "here" | "server" | "provider";

/**
 * The way shown first: the one that runs (the model on this server goes first in the server's chain, then a saved
 * key), else the model on this server when it fits here, else a provider.
 */
export function firstVoiceWay(view: SpeechKey, local: LocalSpeech | null): VoiceWay {
  if (view.provider === "local") return "server";
  if (view.provider) return "provider";
  if (view.envProviders.includes("local") && view.envLocalUrl) return "server";
  if (local && local.status.state !== "off") return "here";
  if (view.envProviders.length > 0) return "provider";
  return local?.fit === "fits" ? "here" : "provider";
}

/** Configurações › Voz (ADR 0100). Who configures the workspace changes it; everyone else reads it. */
export function VoiceSettingsSection() {
  const { t } = useTranslation();
  const { org } = useOrg();
  const settings = useSettings(org.id);
  const update = useUpdateSettings(org.id);
  const editable = can(org, "configure");
  // Asked only of the installation's owner, who alone gets the choice (`speechKey` answers null to everyone else).
  const speech = useSpeechKey();
  const view = speech.data ?? null;
  const local = useSpeechLocal(Boolean(view));
  const switchId = useId();
  // The page comes whole: the switch's line and the choice never change or pop in once it shows.
  if (!settings.data || speech.isPending || (view && local.isPending)) {
    return settings.isError ? (
      <ErrorState error={settings.error} onRetry={() => void settings.refetch()} />
    ) : (
      <LoadingList count={1} avatar={false} trailing />
    );
  }
  const s = settings.data;
  // The server records with no engine too (`speechState`): the switch works, notes go as audio meanwhile.
  const records = s.speechState !== undefined || s.voiceAvailable;
  const on = records && ((update.isPending ? update.variables?.voiceMessages : undefined) ?? s.voiceMessages);
  const line = !records
    ? t(view ? "voiceSetup.switch.unavailable" : "voiceSetup.switch.unavailableAsk")
    : !on
      ? t("voiceSetup.switch.off")
      : s.voiceAvailable
        ? t("voiceSetup.switch.on")
        : t(view ? "voiceSetup.switch.onNoEngine" : "voiceSetup.switch.onNoEngineAsk");
  return (
    <Card className="voice-card" aria-label={t("voiceSetup.switch.title")}>
      <SettingRow title={t("voiceSetup.switch.title")} sub={line} htmlFor={switchId}>
        <Switch
          id={switchId}
          checked={on}
          onCheckedChange={(voiceMessages) => {
            if (editable) update.mutate({ voiceMessages });
          }}
          disabled={!editable || !records}
        />
      </SettingRow>
      {view && (
        <Section title={t("voiceSetup.title")}>
          <VoiceEngine view={view} local={local.data ?? null} />
        </Section>
      )}
      {view && <TtsSettingsSection />}
      <VoiceReplyModelSection orgId={org.id} editable={editable} canSeeKeys={can(org, "manage_credentials")} />
    </Card>
  );
}

/**
 * What turns voice into text, for the installation's owner: here and in the microphone's first press
 * (`VoiceSetupDialog`). One choice of three; only the chosen one's fields show, under all three. The three sets of
 * fields share one place the height of the tallest, so a switch never moves the choices, the dialog or its buttons.
 */
export function VoiceEngine({
  view,
  local,
  onReady,
}: {
  view: SpeechKey;
  /** The model on this server's own computer; null where it isn't offered. */
  local: LocalSpeech | null;
  /** Voice becomes text now (a key that works, or the model on this server running). */
  onReady?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [way, setWay] = useState<VoiceWay>(() => firstVoiceWay(view, local));
  const here = isLoopbackOrigin(window.location.origin);
  const bytes = (n: number) => formatBytes(i18n.language, n);
  // Why the model can't come here, said where it would be chosen.
  const unfit =
    local?.status.state !== "off"
      ? null
      : local.fit === "memory"
        ? t("voiceSetup.here.tooSmall", { memory: bytes(local.memoryBytes) })
        : local.fit === "disk"
          ? t("voiceSetup.here.noDisk", { free: bytes(local.freeDiskBytes ?? 0), need: bytes(local.needDiskBytes) })
          : local.fit === "platform"
            ? t("voiceSetup.here.noBuild")
            : null;
  const options: OptionListItem<VoiceWay>[] = [
    ...(local
      ? [
          {
            value: "here" as const,
            title: t("voiceSetup.here.title"),
            description:
              unfit ??
              t(here ? "voiceSetup.here.textHere" : "voiceSetup.here.textServer", { size: bytes(local.sizeBytes) }),
            disabled: unfit !== null,
          },
        ]
      : []),
    { value: "server", title: t("voiceSetup.server.title"), description: t("voiceSetup.server.text") },
    { value: "provider", title: t("voiceSetup.provider.title"), description: t("voiceSetup.provider.text") },
  ];
  const panel = (of: VoiceWay, children: ReactNode) =>
    way === of ? (
      <div className="voice-setup__panel" data-way={of}>
        {children}
      </div>
    ) : null;
  return (
    <div className="voice-setup">
      <OptionList value={way} onValueChange={setWay} options={options} aria-label={t("voiceSetup.title")} />
      <div className="voice-setup__panels">
        {local && panel("here", unfit === null && <HerePanel local={local} onReady={onReady} />)}
        {panel(
          "server",
          <EngineField
            provider="local"
            view={view}
            label={t("voiceSetup.server.address")}
            placeholder="http://speech:8000/v1"
            onSaved={onReady}
          />,
        )}
        {panel("provider", <ProviderPanel view={view} onSaved={onReady} />)}
      </div>
    </div>
  );
}

/** The model on this server's own computer (`speech-local.ts`): download it, its progress, on, or what stopped it. */
function HerePanel({ local, onReady }: { local: LocalSpeech; onReady?: () => void }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const install = useInstallSpeechLocal();
  const remove = useRemoveSpeechLocal();
  const bytes = (n: number) => formatBytes(i18n.language, n);
  const s = local.status;
  useEffect(() => {
    if (s.state === "ready") onReady?.();
  }, [s.state, onReady]);
  const start = () => install.mutate(undefined, { onError: (e) => toast.show(errorText(t, e), "error") });
  if (s.state === "downloading") {
    return (
      <>
        <Meter value={s.doneBytes} max={s.totalBytes} label={t("voiceSetup.here.downloading")} />
        <SettingNote
          icon="clock"
          action={
            <Button size="sm" variant="ghost" loading={remove.isPending} onClick={() => remove.mutate()}>
              {t("common.cancel")}
            </Button>
          }
        >
          {t("voiceSetup.here.progress", { done: bytes(s.doneBytes), total: bytes(s.totalBytes) })}
        </SettingNote>
      </>
    );
  }
  if (s.state === "starting") {
    return (
      <SettingNote icon="clock" live>
        {t("voiceSetup.here.starting")}
      </SettingNote>
    );
  }
  if (s.state === "ready") {
    return (
      <SettingNote
        icon="check"
        action={
          <span className="ac-acts">
            <a className="ac-link ac-link--muted small" href={NOTICE_URL} target="_blank" rel="noreferrer">
              {t("voiceSetup.here.licenses")}
            </a>
            <RemoveVoice
              title={t("voiceSetup.remove.model")}
              pending={remove.isPending}
              onRemove={() => remove.mutate(undefined)}
            />
          </span>
        }
      >
        {t("voiceSetup.here.on")}
      </SettingNote>
    );
  }
  if (s.state === "failed") {
    return (
      <SettingNote
        icon="alert"
        action={
          <span className="ac-acts">
            <Button size="sm" loading={install.isPending} onClick={start}>
              {t(s.reason === "download" ? "voiceSetup.here.resume" : "common.retry")}
            </Button>
            {s.reason === "start" && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void copyText(s.detail, () => toast.show(t("voiceSetup.here.copied")))}
              >
                {t("voiceSetup.here.copy")}
              </Button>
            )}
          </span>
        }
      >
        {s.reason === "download"
          ? t("voiceSetup.here.stopped", { detail: s.detail })
          : s.reason === "disk"
            ? t("voiceSetup.here.diskFull")
            : t("voiceSetup.here.didntStart", { detail: s.detail })}
      </SettingNote>
    );
  }
  return (
    <span className="ac-acts voice-setup__go">
      <Button variant="primary" icon="download" loading={install.isPending} onClick={start}>
        {t("voiceSetup.here.download")}
      </Button>
    </span>
  );
}

/** Remove, asked first: what is saved goes at once, and agents hear no voice message until something else is chosen. */
function RemoveVoice({ title, pending, onRemove }: { title: string; pending: boolean; onRemove: () => void }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button size="sm" variant="ghost" className="ac-btn--danger" onClick={() => setAsking(true)}>
        {t("settings.remove")}
      </Button>
      <Dialog open={asking} onOpenChange={setAsking} title={title} description={t("voiceSetup.remove.text")} size="sm">
        <DialogFooter>
          <Button onClick={() => setAsking(false)}>{t("common.cancel")}</Button>
          <Button variant="danger" loading={pending} onClick={() => onRemove()}>
            {t("settings.remove")}
          </Button>
        </DialogFooter>
      </Dialog>
    </>
  );
}

/** A provider, by its logo and name, and its key. */
function ProviderPanel({ view, onSaved }: { view: SpeechKey; onSaved?: () => void }) {
  const { t } = useTranslation();
  const [provider, setProvider] = useState<KeyProvider>(
    view.provider && view.provider !== "local" ? view.provider : "assemblyai",
  );
  const name = PROVIDERS.find((p) => p.id === provider)?.name ?? "";
  return (
    <div className="voice-setup__pair">
      <Field label={t("voiceSetup.provider.label")} className="voice-setup__which">
        <Select<KeyProvider>
          value={provider}
          onValueChange={setProvider}
          options={PROVIDERS.map((p) => ({
            value: p.id,
            label: p.name,
            leading: <ProviderLogo id={p.id} size="xs" />,
          }))}
        />
      </Field>
      <EngineField
        key={provider}
        provider={provider}
        view={view}
        label={t("voiceSetup.provider.key", { name })}
        placeholder={t("voiceSetup.provider.placeholder")}
        onSaved={onSaved}
      />
    </div>
  );
}

/**
 * A key, or a speech server's address, tried with it before it is kept (sealed on the server, never shown again), and
 * what is in use now for this one.
 */
function EngineField({
  provider,
  view,
  label,
  placeholder,
  onSaved,
}: {
  provider: SpeechProvider;
  view: SpeechKey;
  label: string;
  placeholder: string;
  onSaved?: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveSpeechKey();
  const remove = useRemoveSpeechKey();
  const address = provider === "local";
  const saved = view.provider === provider ? view : null;
  const envLocalUrl = address && view.envProviders.includes("local") ? view.envLocalUrl : null;
  const initialAddress = address ? (saved?.hint ?? envLocalUrl ?? "") : "";
  const [value, setValue] = useState(initialAddress);
  const [error, setError] = useState<string | null>(null);
  const [tested, setTested] = useState(false);
  useEffect(() => {
    if (address && !value && initialAddress) setValue(initialAddress);
  }, [address, initialAddress, value]);
  const test = () => {
    setError(null);
    setTested(false);
    const typed = value.trim();
    save.mutate(address ? { provider, baseUrl: typed } : { provider, apiKey: typed }, {
      onSuccess: () => {
        if (!address) setValue("");
        setTested(true);
        onSaved?.();
      },
      onError: (e) => setError(errorText(t, e)),
    });
  };
  return (
    <div className="voice-setup__field">
      <Locked when={save.isPending || remove.isPending}>
        <Field
          label={label}
          error={error ?? (saved?.state === "invalid" ? t("voiceSetup.provider.invalid") : undefined)}
        >
          <span className="voice-setup__line">
            <Input
              type={address ? "text" : "password"}
              value={value}
              autoComplete="off"
              spellCheck={false}
              placeholder={envLocalUrl || placeholder}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
                setTested(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && value.trim()) test();
              }}
            />
            <Button disabled={!value.trim()} loading={save.isPending} onClick={test}>
              {t("voiceSetup.test")}
            </Button>
          </span>
        </Field>
      </Locked>
      {saved?.state === "ok" ? (
        <SettingNote
          icon="check"
          action={
            <RemoveVoice
              title={t(address ? "voiceSetup.remove.address" : "voiceSetup.remove.key")}
              pending={remove.isPending}
              onRemove={() => remove.mutate(undefined)}
            />
          }
        >
          {tested
            ? t("voiceSetup.tested")
            : address
              ? t("voiceSetup.server.saved", { address: saved.hint ?? "" })
              : t("voiceSetup.provider.saved", { hint: saved.hint ?? "" })}
        </SettingNote>
      ) : envLocalUrl ? (
        <SettingNote icon="check">{`当前生效：${envLocalUrl}`}</SettingNote>
      ) : null}
    </div>
  );
}

const NOTICE_URL = "https://github.com/agentes-chat/agentes-chat/blob/main/tools/speech-helper/NOTICE";

type TtsProviderId = "voxcpm2" | "openai_compat" | "google_gemini" | "openai_realtime";
type TtsWay = "server" | "provider";

interface TtsProviderView {
  id: TtsProviderId;
  type: TtsProviderId;
  ready: boolean;
  baseUrl: string;
  model: string;
  defaultVoice: string;
  hasApiKey: boolean;
  keyHint: string | null;
}

interface TtsConfigView {
  defaultProvider: string;
  defaultVoice: string;
  hasOverride: boolean;
  providers: TtsProviderView[];
}

interface TtsSaveResult {
  view: TtsConfigView;
  sampleAudioBase64: string;
  provider: string;
  voiceId: string;
  latencyMs: number;
}

const TTS_SERVER_ENGINES: { id: "voxcpm2" | "openai_compat"; name: string; placeholder: string }[] = [
  { id: "voxcpm2", name: "VoxCPM2 (自建音色服务)", placeholder: "http://127.0.0.1:18765" },
  { id: "openai_compat", name: "OpenAI 兼容 TTS (/v1/audio/speech)", placeholder: "http://tts:8000/v1" },
];

const TTS_CLOUD_PROVIDERS = [
  { id: "google_gemini", name: "Google AI Studio (Gemini TTS)", voices: ["Kore", "Zephyr", "Puck", "Aoede", "Fenrir"] },
  {
    id: "openai_realtime",
    name: "OpenAI (Realtime TTS)",
    voices: ["coral", "alloy", "ash", "ballad", "sage", "shimmer", "verse"],
  },
] as const;

function TtsSettingsSection() {
  const qc = useQueryClient();
  const toast = useToast();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const configQuery = useQuery<TtsConfigView | null>({
    queryKey: ["tts-config"],
    queryFn: async () => {
      const res = await fetch("/api/app/tts-config", { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as TtsConfigView;
    },
    retry: false,
  });

  const cfg = configQuery.data;
  const voicesQuery = useQuery<{ id: string; word: string }[]>({
    queryKey: ["tts-voices"],
    enabled: Boolean(cfg),
    queryFn: async () => {
      const res = await fetch("/api/app/tts-voices", { credentials: "include" });
      if (!res.ok) return [];
      const data = (await res.json()) as { id: string; word: string }[] | { voices?: { id: string; word: string }[] };
      return Array.isArray(data) ? data : (data.voices ?? []);
    },
    retry: false,
  });

  const initialWay: TtsWay =
    cfg?.defaultProvider === "google_gemini" || cfg?.defaultProvider === "openai_realtime" ? "provider" : "server";
  const [way, setWay] = useState<TtsWay>(initialWay);
  const [serverEngine, setServerEngine] = useState<"voxcpm2" | "openai_compat">(
    cfg?.defaultProvider === "openai_compat" ? "openai_compat" : "voxcpm2",
  );
  const [cloudProvider, setCloudProvider] = useState<"google_gemini" | "openai_realtime">(
    cfg?.defaultProvider === "openai_realtime" ? "openai_realtime" : "google_gemini",
  );
  const [serverUrl, setServerUrl] = useState("");
  const [serverModel, setServerModel] = useState("");
  const [serverApiKey, setServerApiKey] = useState("");
  const [serverVoice, setServerVoice] = useState("");
  const [cloudKey, setCloudKey] = useState("");
  const [cloudVoice, setCloudVoice] = useState("Kore");
  const [error, setError] = useState<string | null>(null);
  const [lastTested, setLastTested] = useState<string | null>(null);

  useEffect(() => {
    if (!cfg) return;
    const isCloud = cfg.defaultProvider === "google_gemini" || cfg.defaultProvider === "openai_realtime";
    setWay(isCloud ? "provider" : "server");
    if (cfg.defaultProvider === "openai_compat" || cfg.defaultProvider === "voxcpm2") {
      setServerEngine(cfg.defaultProvider);
    }
    if (cfg.defaultProvider === "google_gemini" || cfg.defaultProvider === "openai_realtime") {
      setCloudProvider(cfg.defaultProvider);
    }
  }, [cfg]);

  useEffect(() => {
    const p = cfg?.providers.find((x) => x.id === cloudProvider);
    if (p?.defaultVoice) {
      setCloudVoice(p.defaultVoice);
    } else {
      setCloudVoice(cloudProvider === "google_gemini" ? "Kore" : "coral");
    }
  }, [cloudProvider, cfg]);

  useEffect(() => {
    const p = cfg?.providers.find((x) => x.id === serverEngine);
    const raw = p?.defaultVoice || (cfg?.defaultProvider === serverEngine ? cfg.defaultVoice : "");
    if (raw) {
      setServerVoice(raw);
    }
  }, [serverEngine, cfg]);

  const playBase64Wav = (b64: string) => {
    try {
      audioRef.current?.pause();
      const a = new Audio(`data:audio/wav;base64,${b64}`);
      audioRef.current = a;
      void a.play().catch(() => {});
    } catch {
      // Ignore autoplay errors
    }
  };

  const saveMutation = useMutation({
    mutationFn: async (payload: {
      provider: TtsProviderId;
      baseUrl?: string;
      apiKey?: string;
      model?: string;
      defaultVoice?: string;
    }) => {
      const res = await fetch("/api/app/tts-config", {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as Partial<TtsSaveResult> & {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.message || data.error || `HTTP ${res.status}`);
      }
      return data as TtsSaveResult;
    },
    onSuccess: (res) => {
      setError(null);
      setCloudKey("");
      setServerApiKey("");
      setLastTested(`测试通过并已切换（${res.provider} · ${res.latencyMs}ms）`);
      qc.setQueryData(["tts-config"], res.view);
      void qc.invalidateQueries({ queryKey: ["calls"] });
      void qc.invalidateQueries({ queryKey: ["tts-voices"] });
      if (res.sampleAudioBase64) playBase64Wav(res.sampleAudioBase64);
      toast.show("TTS 服务已测试并生效");
    },
    onError: (err) => {
      setLastTested(null);
      setError(err instanceof Error ? err.message : String(err));
    },
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/app/tts-config", {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as TtsConfigView;
    },
    onSuccess: (view) => {
      setError(null);
      setLastTested(null);
      qc.setQueryData(["tts-config"], view);
      void qc.invalidateQueries({ queryKey: ["calls"] });
      void qc.invalidateQueries({ queryKey: ["tts-voices"] });
      toast.show("已恢复默认 TTS 服务");
    },
  });

  if (configQuery.isPending) return null;
  if (configQuery.isError) {
    return (
      <Section title="把文字转成语音的服务（TTS / 语音通话）">
        <SettingNote
          icon="alert"
          action={
            <Button size="sm" variant="ghost" onClick={() => void configQuery.refetch()}>
              重试
            </Button>
          }
        >
          语音服务暂时不可达（{configQuery.error instanceof Error ? configQuery.error.message : "连接失败"}）
        </SettingNote>
      </Section>
    );
  }
  if (!cfg) return null;

  const activeServer = cfg.providers.find((p) => p.id === serverEngine);
  const activeCloud = cfg.providers.find((p) => p.id === cloudProvider);
  const activeInfo = cfg.providers.find((p) => p.id === cfg.defaultProvider);
  const cloudMeta = TTS_CLOUD_PROVIDERS.find((p) => p.id === cloudProvider) ?? TTS_CLOUD_PROVIDERS[0]!;

  const options: OptionListItem<TtsWay>[] = [
    {
      value: "server",
      title: "你运行的另一台服务器",
      description: "你提供地址的自建 VoxCPM2 或 OpenAI 兼容 TTS 服务，音频留在局域网内。",
    },
    {
      value: "provider",
      title: "服务商",
      description: "使用 Google AI Studio (Gemini TTS) 或 OpenAI API Key 实时合成语音。",
    },
  ];

  const allVoices = voicesQuery.data ?? [];
  const voxcpmVoices = allVoices.filter((v) => v.id.startsWith("voxcpm2__"));
  const normalizeVoiceId = (raw: string | undefined | null) => {
    if (!raw) return "";
    const exact = voxcpmVoices.find((v) => v.id === raw || v.id === `voxcpm2__${raw}`);
    return exact?.id ?? "";
  };
  const selectedServerVoice =
    normalizeVoiceId(serverVoice) ||
    normalizeVoiceId(activeServer?.defaultVoice) ||
    normalizeVoiceId(cfg.defaultVoice) ||
    voxcpmVoices[0]?.id ||
    "";
  const defaultVoiceLabel =
    allVoices.find((v) => v.id === cfg.defaultVoice || v.id === `${cfg.defaultProvider}__${cfg.defaultVoice}`)?.word ??
    cfg.defaultVoice;

  const handleSaveServer = (nextVoice?: string) => {
    setError(null);
    setLastTested(null);
    const chosenVoice = (nextVoice ?? serverVoice).trim().replace(/^voxcpm2__/, "");
    saveMutation.mutate({
      provider: serverEngine,
      baseUrl: serverUrl.trim() || activeServer?.baseUrl,
      model: serverModel.trim() || undefined,
      apiKey: serverApiKey.trim() || undefined,
      defaultVoice: serverEngine === "voxcpm2" && chosenVoice ? chosenVoice : undefined,
    });
  };

  const handleSaveCloud = () => {
    setError(null);
    setLastTested(null);
    saveMutation.mutate({
      provider: cloudProvider,
      apiKey: cloudKey.trim() || undefined,
      defaultVoice: cloudVoice.trim() || undefined,
    });
  };

  return (
    <Section title="把文字转成语音的服务（TTS / 语音通话）">
      <div className="voice-setup">
        <OptionList
          value={way}
          onValueChange={(next) => {
            setWay(next);
            setError(null);
          }}
          options={options}
          aria-label="把文字转成语音的服务"
        />
        <Locked when={saveMutation.isPending || resetMutation.isPending}>
          {way === "server" ? (
            <div className="voice-setup__field">
              <div className="voice-setup__pair">
                <Field label="引擎类型" className="voice-setup__which">
                  <Select<"voxcpm2" | "openai_compat">
                    value={serverEngine}
                    onValueChange={(v) => {
                      setServerEngine(v);
                      setError(null);
                    }}
                    options={TTS_SERVER_ENGINES.map((e) => ({ value: e.id, label: e.name }))}
                  />
                </Field>
                <Field label="服务器地址" className="voice-setup__field" error={error ?? undefined}>
                  <span className="voice-setup__line">
                    <Input
                      type="text"
                      value={serverUrl}
                      autoComplete="off"
                      spellCheck={false}
                      placeholder={
                        activeServer?.baseUrl || TTS_SERVER_ENGINES.find((e) => e.id === serverEngine)?.placeholder
                      }
                      onChange={(e) => {
                        setServerUrl(e.target.value);
                        setError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleSaveServer();
                      }}
                    />
                    <Button loading={saveMutation.isPending} onClick={() => handleSaveServer()}>
                      测试
                    </Button>
                  </span>
                </Field>
              </div>
              {serverEngine === "voxcpm2" && voxcpmVoices.length > 0 && (
                <Field label="全局默认音色">
                  <Select<string>
                    value={selectedServerVoice}
                    onValueChange={(next) => {
                      setServerVoice(next);
                      handleSaveServer(next);
                    }}
                    options={voxcpmVoices.map((v) => ({ value: v.id, label: v.word }))}
                  />
                </Field>
              )}
              {serverEngine === "openai_compat" && (
                <div className="voice-setup__pair">
                  <Field label="模型名称（可选）" className="voice-setup__which">
                    <Input
                      type="text"
                      value={serverModel}
                      placeholder={activeServer?.model || "tts-1"}
                      onChange={(e) => setServerModel(e.target.value)}
                    />
                  </Field>
                  <Field label="API 密钥（可选）" className="voice-setup__field">
                    <Input
                      type="password"
                      value={serverApiKey}
                      placeholder={activeServer?.keyHint ? `已保存 ${activeServer.keyHint}` : "留空表示无需鉴权"}
                      onChange={(e) => setServerApiKey(e.target.value)}
                    />
                  </Field>
                </div>
              )}
            </div>
          ) : (
            <div className="voice-setup__field">
              <div className="voice-setup__pair">
                <Field label="服务商" className="voice-setup__which">
                  <Select<"google_gemini" | "openai_realtime">
                    value={cloudProvider}
                    onValueChange={(v) => {
                      setCloudProvider(v);
                      setError(null);
                    }}
                    options={TTS_CLOUD_PROVIDERS.map((p) => ({ value: p.id, label: p.name }))}
                  />
                </Field>
                <Field label="默认音色" className="voice-setup__which">
                  <Select<string>
                    value={cloudVoice}
                    onValueChange={setCloudVoice}
                    options={cloudMeta.voices.map((v) => ({ value: v, label: v }))}
                  />
                </Field>
              </div>
              <Field label={`${cloudMeta.name} API 密钥`} error={error ?? undefined}>
                <span className="voice-setup__line">
                  <Input
                    type="password"
                    value={cloudKey}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={activeCloud?.keyHint ? `已保存 ${activeCloud.keyHint}（留空沿用）` : "输入 API Key"}
                    onChange={(e) => {
                      setCloudKey(e.target.value);
                      setError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSaveCloud();
                    }}
                  />
                  <Button
                    disabled={!cloudKey.trim() && !activeCloud?.hasApiKey}
                    loading={saveMutation.isPending}
                    onClick={handleSaveCloud}
                  >
                    测试
                  </Button>
                </span>
              </Field>
            </div>
          )}
        </Locked>
        {(lastTested || activeInfo?.ready) && (
          <SettingNote
            icon="check"
            action={
              cfg.hasOverride ? (
                <Button
                  size="sm"
                  variant="ghost"
                  className="ac-btn--danger"
                  loading={resetMutation.isPending}
                  onClick={() => resetMutation.mutate()}
                >
                  恢复默认
                </Button>
              ) : undefined
            }
          >
            {lastTested ??
              `当前生效：${cfg.defaultProvider}（默认音色：${defaultVoiceLabel}${activeInfo?.keyHint ? ` · ${activeInfo.keyHint}` : activeInfo?.baseUrl ? ` · ${activeInfo.baseUrl}` : ""}）`}
          </SettingNote>
        )}
      </div>
    </Section>
  );
}

const AUTO_VOICE_MODEL = "__auto__";

function VoiceReplyModelSection({
  orgId,
  editable,
  canSeeKeys,
}: {
  orgId: string;
  editable: boolean;
  canSeeKeys: boolean;
}) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const toast = useToast();
  const modelsQuery = useModels();
  const credentials = useCredentials(orgId, canSeeKeys);
  const platform = usePlatformKey(orgId);
  const [error, setError] = useState<string | null>(null);

  const replyModelQuery = useQuery<{ model: string | null }>({
    queryKey: ["voice-reply-model", orgId],
    queryFn: async () => {
      const res = await fetch(`/api/app/organizations/${orgId}/voice-reply-model`, { credentials: "include" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as { model: string | null };
    },
    retry: false,
  });

  const saveMutation = useMutation({
    mutationFn: async (model: string | null) => {
      const res = await fetch(`/api/app/organizations/${orgId}/voice-reply-model`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model }),
      });
      const data = (await res.json().catch(() => ({}))) as { model?: string | null; message?: string; error?: string };
      if (!res.ok) throw new Error(data.message || data.error || `HTTP ${res.status}`);
      return { model: data.model ?? null };
    },
    onSuccess: (data) => {
      setError(null);
      qc.setQueryData(["voice-reply-model", orgId], data);
      toast.show(data.model ? "语音通话回复模型已保存" : "已恢复自动选择语音通话回复模型");
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : String(err));
    },
  });

  const savedModel = replyModelQuery.data?.model ?? null;
  // The same list the agent's model picker offers (`GET /models` never sends `available`: `modelChoices` works it out
  // from the workspace's keys). A model without a key shows disabled, so the owner sees why it can't be picked.
  const listed = useMemo(
    () =>
      modelOptions(
        t,
        i18n.language,
        modelChoices(modelsQuery.data?.models ?? [], credentials.data ?? [], platform.data ?? false),
      ),
    [t, i18n.language, modelsQuery.data?.models, credentials.data, platform.data],
  );

  const options = useMemo<SelectOption[]>(() => {
    const list: SelectOption[] = [
      {
        value: AUTO_VOICE_MODEL,
        label: "自动（优先当前智能体模型，异常时自动回退）",
        leading: (
          <span className="newag__ib">
            <Icon name="bulb" size={16} />
          </span>
        ),
      },
      ...listed,
    ];
    const saved = list.find((o) => o.value === savedModel);
    if (savedModel && (!saved || saved.disabled)) {
      // A pick the workspace can no longer use: still shown, marked unavailable; calls fall through to the agent's model.
      const rest = list.filter((o) => o.value !== savedModel);
      rest.splice(1, 0, {
        value: savedModel,
        label: saved?.label ?? savedModel,
        description: "已不可用，通话会自动回退",
        leading: (
          <span className="newag__ib">
            <Icon name="agent" size={16} />
          </span>
        ),
      });
      return rest;
    }
    return list;
  }, [listed, savedModel]);

  if (replyModelQuery.isPending) return null;

  const selected = savedModel ?? AUTO_VOICE_MODEL;
  const selectedOpt = options.find((o) => o.value === selected);

  return (
    <Section title="语音通话回复模型">
      <div className="voice-setup">
        <Locked when={saveMutation.isPending}>
          <Field label="实时通话使用的对话模型" error={error ?? undefined}>
            <ModelSelect
              aria-label="语音通话回复模型"
              disabled={!editable}
              value={selected}
              options={options}
              onChange={(next) => {
                if (!editable) return;
                const nextModel = next === AUTO_VOICE_MODEL ? null : next;
                if (nextModel === savedModel) return;
                setError(null);
                saveMutation.mutate(nextModel);
              }}
            />
          </Field>
        </Locked>
        <SettingNote
          icon="check"
          action={
            editable && savedModel ? (
              <Button
                size="sm"
                variant="ghost"
                loading={saveMutation.isPending}
                onClick={() => {
                  setError(null);
                  saveMutation.mutate(null);
                }}
              >
                恢复自动
              </Button>
            ) : undefined
          }
        >
          {savedModel
            ? `当前生效：${selectedOpt?.label ?? savedModel}${selectedOpt?.description ? `（${selectedOpt.description}）` : ""}`
            : "当前生效：自动（优先跟随当前智能体模型，异常时自动回退到可用模型）"}
        </SettingNote>
      </div>
    </Section>
  );
}
