import { db } from "@/lib/firebase";
import {
  collection,
  getDocs,
  query,
  where,
  limit,
  Unsubscribe,
} from "firebase/firestore";
import type { HomeworkItem } from "@/types/documentEditor";

const HOMEWORK_SESSION_CACHE_PREFIX = "sgk_cached_homework_v3_";
const cachedHomeworkByClass = new Map<string, { items: HomeworkItem[]; ts: number }>();
const HOMEWORK_CACHE_TTL_MS = 5 * 60 * 1000;
const activeListeners = new Set<{
  classKey: string;
  callback: (items: HomeworkItem[]) => void;
  onError?: (error: any) => void;
}>();

function normalizeClassScope(classFilter?: string): string {
  const c = (classFilter || "").trim();
  return c && c !== "all" ? c : "all";
}

export function invalidateHomeworkCache(): void {
  cachedHomeworkByClass.clear();
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(HOMEWORK_SESSION_CACHE_PREFIX)) {
        sessionStorage.removeItem(k);
      }
    }
  } catch {}
}

async function fetchAndBroadcastHomework(classFilter?: string): Promise<HomeworkItem[]> {
  const classKey = normalizeClassScope(classFilter);
  let adminItems: HomeworkItem[] = [];
  let legacyItems: HomeworkItem[] = [];
  let adminFetchOk = false;

  try {
    const adminQ =
      classKey !== "all"
        ? query(collection(db, "admin_homework"), where("class", "==", classKey))
        : query(collection(db, "admin_homework"), limit(1000));
    const adminSnap = await getDocs(adminQ);
    adminItems = adminSnap.docs.map((docSnap) =>
      normalizeHomeworkItem(docSnap.data(), docSnap.id)
    );
    adminFetchOk = true;
  } catch (err) {
    console.warn("admin_homework fetch warning:", err);
    activeListeners.forEach((l) => {
      if (l.classKey === classKey) l.onError?.(err);
    });
  }

  try {
    const legacyQ =
      classKey !== "all"
        ? query(collection(db, "homework"), where("class", "==", classKey))
        : query(collection(db, "homework"), limit(500));
    const legacySnap = await getDocs(legacyQ);
    legacyItems = legacySnap.docs.map((docSnap) =>
      normalizeHomeworkItem(docSnap.data(), docSnap.id)
    );
  } catch {
    // Ignore legacy collection errors
  }

  const map = new Map<string, HomeworkItem>();
  legacyItems.forEach((item) => map.set(item.id, item));
  adminItems.forEach((item) => map.set(item.id, item));
  const combined = Array.from(map.values()).sort((a, b) => {
    const dateA = a.homeworkDate || a.uploadedAt;
    const dateB = b.homeworkDate || b.uploadedAt;
    return dateB.localeCompare(dateA);
  });

  if (adminFetchOk || combined.length > 0) {
    const entry = { items: combined, ts: Date.now() };
    cachedHomeworkByClass.set(classKey, entry);
    try {
      sessionStorage.setItem(`${HOMEWORK_SESSION_CACHE_PREFIX}${classKey}`, JSON.stringify(entry));
    } catch {}
  }
  activeListeners.forEach((l) => {
    if (l.classKey === classKey) l.callback(combined);
  });
  return combined;
}

export async function refreshHomework(classFilter?: string): Promise<HomeworkItem[]> {
  invalidateHomeworkCache();
  if (classFilter) {
    return fetchAndBroadcastHomework(classFilter);
  }
  const activeKeys = Array.from(new Set(Array.from(activeListeners).map((l) => l.classKey)));
  if (activeKeys.length === 0) {
    return fetchAndBroadcastHomework();
  }
  const results = await Promise.all(activeKeys.map((k) => fetchAndBroadcastHomework(k)));
  return results.flat();
}

/**
 * Normalizes a homework record from admin_homework or legacy homework collection
 */
export function normalizeHomeworkItem(raw: any, id: string): HomeworkItem {
  // Normalize date to YYYY-MM-DD
  let homeworkDate = raw.homeworkDate;
  if (!homeworkDate) {
    const fallbackDateStr = raw.uploadedAt || raw.createdAt || raw.postedAt || raw.dueDate;
    if (fallbackDateStr) {
      try {
        const d = new Date(fallbackDateStr);
        if (!isNaN(d.getTime())) {
          homeworkDate = d.toISOString().split("T")[0];
        }
      } catch (e) {
        // keep undefined
      }
    }
  }
  if (!homeworkDate) {
    homeworkDate = new Date().toISOString().split("T")[0];
  }

  return {
    id,
    medium: raw.medium || "marathi",
    class: raw.class || "1st",
    subject: raw.subject || raw.subjectName || "मराठी",
    homeworkCategory: raw.homeworkCategory === "diwali" || raw.homeworkCategory === "unhali" ? raw.homeworkCategory : "daily",
    academicYear: raw.academicYear || undefined,
    homeworkDate,
    dueDate: raw.dueDate || undefined,
    title: raw.title || raw.text || raw.subjectName || "दैनिक गृहपाठ",
    description: raw.description || raw.text || raw.content || "",
    content: raw.content || raw.description || raw.text || "",
    fileUrl: raw.fileUrl || raw.file || undefined,
    fileName: raw.fileName || undefined,
    fileType: raw.fileType || (raw.fileUrl?.includes(".pdf") ? "application/pdf" : undefined),
    fileSize: raw.fileSize || undefined,
    templateId: raw.templateId || (raw.variables ? "daily-template" : undefined),
    documentType: raw.documentType || (raw.fileUrl ? (raw.fileUrl.includes(".pdf") ? "pdf" : "image") : raw.variables ? "template" : "text"),
    variables: raw.variables || undefined,
    uploadedAt: raw.uploadedAt || raw.postedAt || raw.createdAt || new Date().toISOString(),
    createdAt: raw.createdAt || raw.uploadedAt || undefined,
    updatedAt: raw.updatedAt || undefined,
    uploadedBy: raw.uploadedBy || "admin",
  };
}

/**
 * Subscribes to canonical admin_homework with safe fallback to legacy homework collection
 */
export function subscribeToHomework(
  callback: (items: HomeworkItem[]) => void,
  onError?: (error: any) => void,
  classFilter?: string
): Unsubscribe {
  const classKey = normalizeClassScope(classFilter);
  const listener = { classKey, callback, onError };
  activeListeners.add(listener);

  const now = Date.now();
  let cached = cachedHomeworkByClass.get(classKey);
  if (!cached || now - cached.ts >= HOMEWORK_CACHE_TTL_MS) {
    try {
      const raw = sessionStorage.getItem(`${HOMEWORK_SESSION_CACHE_PREFIX}${classKey}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.ts && now - parsed.ts < HOMEWORK_CACHE_TTL_MS && Array.isArray(parsed.items)) {
          cached = parsed;
          cachedHomeworkByClass.set(classKey, parsed);
        }
      }
    } catch {}
  }
  if (cached && now - cached.ts < HOMEWORK_CACHE_TTL_MS) {
    callback(cached.items);
  } else {
    fetchAndBroadcastHomework(classKey);
  }

  return () => {
    activeListeners.delete(listener);
  };
}
