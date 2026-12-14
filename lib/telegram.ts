export type WebApp = {
  ready: () => void;
  expand: () => void;
  version?: string;
  initData?: string;
  isVersionAtLeast?: (version: string) => boolean;
  disableVerticalSwipes?: () => void;
  enableClosingConfirmation?: () => void;
  disableClosingConfirmation?: () => void;
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
  HapticFeedback?: {
    impactOccurred: (style: "light" | "medium" | "heavy") => void;
    notificationOccurred: (type: "error" | "success" | "warning") => void;
  };
  CloudStorage?: {
    setItem: (key: string, value: string, cb?: (err: string | null) => void) => void;
    getItem: (key: string, cb: (err: string | null, value?: string) => void) => void;
    getItems?: (keys: string[], cb: (err: string | null, values?: Record<string, string>) => void) => void;
  };
  initDataUnsafe?: { user?: { first_name?: string } };
};

declare global {
  interface Window {
    Telegram?: { WebApp: WebApp };
    webkitAudioContext?: typeof AudioContext;
  }
}

function supports(version: string): boolean {
  return window.Telegram?.WebApp?.isVersionAtLeast?.(version) ?? false;
}

export function initTelegram(): WebApp | null {
  const tg = window.Telegram?.WebApp;
  if (!tg) return null;
  tg.ready();
  tg.expand();
  if (supports("7.7")) tg.disableVerticalSwipes?.();
  if (supports("6.1")) {
    tg.setHeaderColor?.("#101410");
    tg.setBackgroundColor?.("#101410");
  }
  return tg;
}

export function haptic(kind: "light" | "success" | "warning") {
  const feedback = window.Telegram?.WebApp?.HapticFeedback;
  if (!feedback) return;
  if (kind === "light") feedback.impactOccurred("light");
  else feedback.notificationOccurred(kind);
}

export function beep() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = 740;
  gain.gain.value = 0.045;
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.18);
  osc.onended = () => void ctx.close();
}

export function setClosingConfirmation(enabled: boolean) {
  const tg = window.Telegram?.WebApp;
  if (!tg || !supports("6.2")) return;
  if (enabled) tg.enableClosingConfirmation?.();
  else tg.disableClosingConfirmation?.();
}
