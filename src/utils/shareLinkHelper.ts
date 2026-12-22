import { showToast as toast } from "@/lib/custom-toast";

const ORDINAL_CLASS_MAP: Record<string, string> = {
  "1": "1st", "1st": "1st", "class 1": "1st",
  "2": "2nd", "2nd": "2nd", "class 2": "2nd",
  "3": "3rd", "3rd": "3rd", "class 3": "3rd",
  "4": "4th", "4th": "4th", "class 4": "4th",
  "5": "5th", "5th": "5th", "class 5": "5th",
  "6": "6th", "6th": "6th", "class 6": "6th",
  "7": "7th", "7th": "7th", "class 7": "7th",
  "8": "8th", "8th": "8th", "class 8": "8th",
};

const DIARY_CLASS_MAP: Record<string, string> = {
  "1": "Class 1", "1st": "Class 1", "class 1": "Class 1",
  "2": "Class 2", "2nd": "Class 2", "class 2": "Class 2",
  "3": "Class 3", "3rd": "Class 3", "class 3": "Class 3",
  "4": "Class 4", "4th": "Class 4", "class 4": "Class 4",
  "5": "Class 5", "5th": "Class 5", "class 5": "Class 5",
  "6": "Class 6", "6th": "Class 6", "class 6": "Class 6",
  "7": "Class 7", "7th": "Class 7", "class 7": "Class 7",
  "8": "Class 8", "8th": "Class 8", "class 8": "Class 8",
};

/** Normalizes class query param ("4", "4th", "Class 4") into ordinal ("4th") or diary ("Class 4") format. */
export function normalizeClassQueryParam(
  raw: string | null | undefined,
  format: "ordinal" | "diary" = "ordinal"
): string {
  if (!raw) return "";
  const key = raw.trim().toLowerCase();
  return format === "diary" ? DIARY_CLASS_MAP[key] || "" : ORDINAL_CLASS_MAP[key] || "";
}

/** Converts ordinal/diary class ("4th" or "Class 4") into compact numeric string ("4") for clean URLs. */
export function toNumericClassParam(raw: string | null | undefined): string {
  if (!raw) return "";
  const m = raw.match(/[1-8]/);
  return m ? m[0] : "";
}

/** Updates current browser URL query params without reloading or triggering router resets. */
export function syncUrlSearchParams(params: Record<string, string | null | undefined>): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  Object.entries(params).forEach(([key, val]) => {
    if (val && val.trim()) {
      url.searchParams.set(key, val.trim());
    } else {
      url.searchParams.delete(key);
    }
  });
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (next !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history.replaceState(window.history.state, "", next);
  }
}

/** Returns true when the page was opened via a WhatsApp shared document link (?shared=1 or ?c=...). */
export function isSharedLinkMode(): boolean {
  if (typeof window === "undefined") return false;
  const sp = new URLSearchParams(window.location.search);
  return sp.get("shared") === "1" || Boolean(sp.get("c"));
}

/** Builds a shareable URL that includes shared=1 so recipients see only that specific document. */
export function getCurrentShareUrl(customUrl?: string): string {
  if (typeof window === "undefined") return customUrl || "";
  try {
    const u = new URL(customUrl || window.location.href);
    if (!u.searchParams.has("c") && u.pathname.startsWith("/teacher/")) {
      u.searchParams.set("shared", "1");
    }
    return u.toString();
  } catch {
    return customUrl || window.location.href;
  }
}

/**
 * Attempts to open the installed WhatsApp app directly via whatsapp:// deep link.
 * Falls back to https://api.whatsapp.com/send if no app handles the scheme within 1.5s.
 */
export function openWhatsAppWithText(text: string): void {
  if (typeof window === "undefined" || !text) return;
  const encoded = encodeURIComponent(text);
  const appUrl = `whatsapp://send?text=${encoded}`;
  const webUrl = `https://api.whatsapp.com/send?text=${encoded}`;

  let appOpened = false;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanup = () => {
    window.removeEventListener("blur", onAppSwitch);
    window.removeEventListener("pagehide", onAppSwitch);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };

  const onAppSwitch = () => {
    appOpened = true;
    if (fallbackTimer) clearTimeout(fallbackTimer);
    cleanup();
  };

  const onVisibilityChange = () => {
    if (document.hidden) onAppSwitch();
  };

  window.addEventListener("blur", onAppSwitch);
  window.addEventListener("pagehide", onAppSwitch);
  document.addEventListener("visibilitychange", onVisibilityChange);

  const link = document.createElement("a");
  link.href = appUrl;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  fallbackTimer = setTimeout(() => {
    cleanup();
    if (!appOpened && !document.hidden && document.hasFocus()) {
      window.open(webUrl, "_blank", "noopener,noreferrer");
    }
  }, 1500);
}

/** Opens WhatsApp share dialog with the given URL and optional label. */
export function shareUrlToWhatsApp(url?: string, title?: string): void {
  const targetUrl = url || getCurrentShareUrl();
  if (!targetUrl) return;
  const text = title ? `${title}\n${targetUrl}` : targetUrl;
  openWhatsAppWithText(text);
}

/** Copies URL to clipboard with execCommand fallback for restricted in-app browsers. */
export async function copyUrlToClipboard(url?: string): Promise<boolean> {
  const targetUrl = url || getCurrentShareUrl();
  if (!targetUrl) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(targetUrl);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = targetUrl;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    toast.success("लिंक कॉपी झाली! आपण आता ती WhatsApp वर शेअर करू शकता.");
    return true;
  } catch {
    toast.error("लिंक कॉपी करता आली नाही. कृपया अ‍ॅड्रेस बारमधून कॉपी करा.");
    return false;
  }
}

/** Redirects guest user to /login while preserving current pathname + query params in ?redirect=. */
export function redirectToLoginWithReturn(
  navigate: (opts: { to: string; search?: Record<string, any> }) => void,
  role: "teacher" | "student" = "teacher"
): void {
  const currentRelative =
    typeof window !== "undefined"
      ? `${window.location.pathname}${window.location.search}`
      : "/";
  toast.info("कृपया पुढे जाण्यासाठी लॉगिन करा.");
  navigate({
    to: "/login",
    search: { redirect: currentRelative, role },
  });
}
