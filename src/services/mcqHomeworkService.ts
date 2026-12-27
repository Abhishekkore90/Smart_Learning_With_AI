import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  Unsubscribe,
  serverTimestamp,
} from "firebase/firestore";
import type { MCQHomeworkSet, MCQQuestion, LocalMCQSubmission } from "@/types/mcqHomework";

const COLLECTION_NAME = "mcq_homework";

/**
 * Normalizes Firestore document data into MCQHomeworkSet
 */
export function normalizeMCQHomework(id: string, raw: any): MCQHomeworkSet {
  const questions: MCQQuestion[] = Array.isArray(raw.questions)
    ? raw.questions.map((q: any, idx: number) => ({
        id: q.id || `q_${idx + 1}`,
        question: q.question || "",
        options: Array.isArray(q.options) && q.options.length > 0 ? q.options : ["पर्याय अ", "पर्याय ब", "पर्याय क", "पर्याय ड"],
        correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
        explanation: q.explanation || "",
        marks: typeof q.marks === "number" ? q.marks : 1,
      }))
    : [];

  const totalMarks =
    typeof raw.totalMarks === "number" && raw.totalMarks > 0
      ? raw.totalMarks
      : questions.reduce((sum, q) => sum + (q.marks || 1), 0);

  return {
    id,
    title: raw.title || "MCQ दैनिक स्वाध्याय",
    classId: raw.classId || raw.class || "1st",
    subject: raw.subject || "मराठी",
    medium: raw.medium || "marathi",
    date: raw.date || raw.homeworkDate || new Date().toISOString().split("T")[0],
    instructions: raw.instructions || "सर्व प्रश्न सोडवणे आवश्यक आहे. प्रत्येक योग्य उत्तराला १ गुण मिळेल.",
    timeLimitMinutes: raw.timeLimitMinutes || 0,
    questions,
    totalMarks,
    teacherName: raw.teacherName || raw.teacher || raw.createdBy?.name || "",
    schoolName: raw.schoolName || raw.school || "",
    createdBy: {
      uid: raw.createdBy?.uid || "",
      name: raw.createdBy?.name || "शिक्षक / प्रशासन",
      role: raw.createdBy?.role || "admin",
    },
    isCustom: Boolean(raw.isCustom),
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || undefined,
  };
}

/**
 * Creates a new MCQ Homework Set in Firestore
 */
export async function createMCQHomework(
  data: Omit<MCQHomeworkSet, "id" | "createdAt">
): Promise<string> {
  const docRef = await addDoc(collection(db, COLLECTION_NAME), {
    ...data,
    totalMarks: data.questions.reduce((sum, q) => sum + (q.marks || 1), 0),
    createdAt: new Date().toISOString(),
    timestamp: serverTimestamp(),
  });
  invalidateMCQHomeworkCache();
  Array.from(new Set(Array.from(mcqListeners).map((l) => l.classKey))).forEach((k) =>
    fetchAndBroadcastMCQ(k)
  );
  return docRef.id;
}

/**
 * Updates an existing MCQ Homework Set
 */
export async function updateMCQHomework(
  id: string,
  data: Partial<MCQHomeworkSet>
): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  await updateDoc(docRef, {
    ...data,
    updatedAt: new Date().toISOString(),
  });
  invalidateMCQHomeworkCache();
  Array.from(new Set(Array.from(mcqListeners).map((l) => l.classKey))).forEach((k) =>
    fetchAndBroadcastMCQ(k)
  );
}

/**
 * Builds a shareable MCQ link preserving teacher and school names in query params
 * so each sharer's link is isolated without overwriting the shared quiz document.
 */
export function buildMCQShareUrl(
  quizId: string,
  teacherName?: string,
  schoolName?: string
): string {
  if (typeof window === "undefined" || !quizId) return "";
  const currentUrl = new URL(window.location.href);
  const t = teacherName?.trim();
  const s = schoolName?.trim();

  if (currentUrl.pathname.startsWith("/teacher/homework")) {
    const params = new URLSearchParams(currentUrl.search);
    params.set("type", "mcq");
    params.set("paper", quizId);
    if (!params.get("medium")) params.set("medium", "marathi");
    if (!params.get("class")) params.set("class", "1");
    if (t) params.set("teacher", t);
    else params.delete("teacher");
    if (s) params.set("school", s);
    else params.delete("school");
    return `${window.location.origin}/teacher/homework?${params.toString()}`;
  }

  const params = new URLSearchParams();
  params.set("id", quizId);
  if (t) params.set("teacher", t);
  if (s) params.set("school", s);
  return `${window.location.origin}/mcq?${params.toString()}`;
}

const SHARE_PROFILES_COLLECTION = "mcq_share_profiles";

export interface ShortMCQSharePayload {
  quizId: string;
  teacherName?: string;
  schoolName?: string;
  medium?: string;
  classNum?: string;
  date?: string;
}

function computeShortShareCode(payload: ShortMCQSharePayload): string {
  const raw = [
    payload.quizId || "",
    (payload.teacherName || "").trim(),
    (payload.schoolName || "").trim(),
    (payload.medium || "").trim(),
    (payload.classNum || "").trim(),
    (payload.date || "").trim(),
  ].join("|");

  // Deterministic 2-part 32-bit FNV-1a hash -> 8-char alphanumeric code
  let h1 = 2166136261;
  let h2 = 33554467;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 16777619);
    h2 ^= ch;
    h2 = Math.imul(h2, 16777619);
  }
  const part1 = (h1 >>> 0).toString(36).slice(0, 4).padStart(4, "0");
  const part2 = (h2 >>> 0).toString(36).slice(0, 4).padStart(4, "0");
  return `${part1}${part2}`;
}

export function getShortSharePreviewUrl(payload: ShortMCQSharePayload): string {
  if (typeof window === "undefined" || !payload.quizId) return "";
  const code = computeShortShareCode(payload);
  return `${window.location.origin}/mcq?c=${code}`;
}

/**
 * Persists a compact share profile in Firestore under a deterministic short code
 * and returns an ultra-short shareable URL (e.g. /teacher/homework?c=ab12cd34).
 * Falls back to full query-param URL if Firestore write fails.
 */
export async function createOrReuseShortShareLink(
  payload: ShortMCQSharePayload
): Promise<string> {
  if (typeof window === "undefined" || !payload.quizId) return "";

  const currentUrl = new URL(window.location.href);
  const enriched: ShortMCQSharePayload = {
    quizId: payload.quizId,
    teacherName: (payload.teacherName || "").trim(),
    schoolName: (payload.schoolName || "").trim(),
    medium: payload.medium || currentUrl.searchParams.get("medium") || "",
    classNum: payload.classNum || currentUrl.searchParams.get("class") || "",
    date: payload.date || currentUrl.searchParams.get("date") || "",
  };

  const code = computeShortShareCode(enriched);
  const shortUrl = `${window.location.origin}/mcq?c=${code}`;

  const createdFlagKey = `sgk_short_share_saved_${code}`;
  try {
    if (sessionStorage.getItem(createdFlagKey) === "1") {
      return shortUrl;
    }
  } catch {}

  try {
    await setDoc(
      doc(db, SHARE_PROFILES_COLLECTION, code),
      {
        code,
        quizId: enriched.quizId,
        teacherName: enriched.teacherName,
        schoolName: enriched.schoolName,
        medium: enriched.medium,
        classNum: enriched.classNum,
        date: enriched.date,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    try {
      sessionStorage.setItem(createdFlagKey, "1");
      sessionStorage.setItem(`sgk_short_share_data_${code}`, JSON.stringify(enriched));
    } catch {}
    return shortUrl;
  } catch (err) {
    console.warn("Short share link save failed, falling back to full URL:", err);
    return buildMCQShareUrl(payload.quizId, payload.teacherName, payload.schoolName);
  }
}

/**
 * Resolves a short share code (?c=...) back into quizId, teacherName, schoolName, medium, classNum, date.
 */
export async function resolveShortShareCode(
  code: string
): Promise<ShortMCQSharePayload | null> {
  const cleanCode = (code || "").trim();
  if (!cleanCode) return null;

  const cacheKey = `sgk_short_share_data_${cleanCode}`;
  try {
    const raw = sessionStorage.getItem(cacheKey);
    if (raw) {
      return JSON.parse(raw) as ShortMCQSharePayload;
    }
  } catch {}

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const snap = await getDoc(doc(db, SHARE_PROFILES_COLLECTION, cleanCode));
      if (!snap.exists()) return null;
      const data = snap.data() as ShortMCQSharePayload;
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(data));
      } catch {}
      return data;
    } catch (err) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      console.warn("Failed resolving short share code:", err);
      return null;
    }
  }
  return null;
}

/**
 * Updates teacher & school details for an MCQ Homework Set (saves into Firestore)
 */
export async function updateMCQHomeworkShareDetails(
  id: string,
  teacherName: string,
  schoolName: string
): Promise<void> {
  if (!id) return;
  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, {
      teacherName: teacherName.trim(),
      schoolName: schoolName.trim(),
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn("Failed to update MCQ homework share details in Firestore:", err);
  }
}

const DELETED_MCQ_KEY = "mcq_deleted_quiz_ids";

export function getDeletedMCQIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(DELETED_MCQ_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

export function markMCQAsDeleted(id: string): void {
  if (typeof window === "undefined" || !id) return;
  try {
    const set = getDeletedMCQIds();
    set.add(id);
    localStorage.setItem(DELETED_MCQ_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {
    console.warn("Failed to save deleted MCQ ID to localStorage:", e);
  }
}

/**
 * Deletes an MCQ Homework Set (from Firestore database, localStorage blacklist, and local caches)
 */
export async function deleteMCQHomework(id: string): Promise<void> {
  if (!id) return;
  markMCQAsDeleted(id);
  clearLocalQuizData(id);
  try {
    const docRef = doc(db, COLLECTION_NAME, id);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn("Firestore delete notice (document may have been seed or already removed):", err);
  }
  invalidateMCQHomeworkCache();
  Array.from(new Set(Array.from(mcqListeners).map((l) => l.classKey))).forEach((k) =>
    fetchAndBroadcastMCQ(k)
  );
}

/**
 * Fetches a single MCQ Homework Set by ID (supports public access without auth), with 1 auto-retry.
 */
export async function getMCQHomeworkById(id: string): Promise<MCQHomeworkSet | null> {
  if (getDeletedMCQIds().has(id)) {
    return null;
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const docRef = doc(db, COLLECTION_NAME, id);
      const snap = await getDoc(docRef);
      if (!snap.exists()) {
        return null;
      }
      return normalizeMCQHomework(snap.id, snap.data());
    } catch (err) {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      console.error("Error fetching MCQ homework by ID:", err);
      return null;
    }
  }
  return null;
}

const ORDINAL_CLASS_LOOKUP: Record<string, string> = {
  "1": "1st", "1st": "1st",
  "2": "2nd", "2nd": "2nd",
  "3": "3rd", "3rd": "3rd",
  "4": "4th", "4th": "4th",
  "5": "5th", "5th": "5th",
  "6": "6th", "6th": "6th",
  "7": "7th", "7th": "7th",
  "8": "8th", "8th": "8th",
};

/**
 * Fallback lookup by class + medium + date when an old quizId was deleted and re-uploaded.
 */
export async function findFallbackMCQByMeta(meta: {
  classNum?: string;
  medium?: string;
  date?: string;
}): Promise<MCQHomeworkSet | null> {
  const cleanClass = ORDINAL_CLASS_LOOKUP[(meta.classNum || "").trim().toLowerCase()] || "";
  const cleanDate = (meta.date || "").trim().slice(0, 10);
  const cleanMed = (meta.medium || "").trim().toLowerCase();
  if (!cleanClass || !cleanDate) return null;

  try {
    const snap = await getDocs(
      query(collection(db, COLLECTION_NAME), where("classId", "==", cleanClass))
    );
    const deleted = getDeletedMCQIds();
    const candidates = snap.docs
      .map((d) => normalizeMCQHomework(d.id, d.data()))
      .filter((q) => !deleted.has(q.id) && q.date?.slice(0, 10) === cleanDate)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    if (cleanMed) {
      const medMatch = candidates.find((q) => (q.medium || "").toLowerCase() === cleanMed);
      if (medMatch) return medMatch;
    }
    return candidates[0] || null;
  } catch {
    return null;
  }
}

const MCQ_CACHE_PREFIX = "sgk_cached_mcq_homework_v3_";
const MCQ_CACHE_TTL_MS = 5 * 60 * 1000;
const memMcqCacheByClass = new Map<string, { items: MCQHomeworkSet[]; ts: number }>();
const mcqListeners = new Set<{
  classKey: string;
  callback: (items: MCQHomeworkSet[]) => void;
  onError?: (error: any) => void;
}>();

function normalizeMcqClassScope(classFilter?: string): string {
  const c = (classFilter || "").trim();
  return c && c !== "all" ? c : "all";
}

export function invalidateMCQHomeworkCache(): void {
  memMcqCacheByClass.clear();
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(MCQ_CACHE_PREFIX)) {
        sessionStorage.removeItem(k);
      }
    }
  } catch {}
}

async function fetchAndBroadcastMCQ(classFilter?: string): Promise<void> {
  const classKey = normalizeMcqClassScope(classFilter);
  try {
    let snap;
    if (classKey !== "all") {
      snap = await getDocs(
        query(collection(db, COLLECTION_NAME), where("classId", "==", classKey))
      );
    } else {
      try {
        snap = await getDocs(
          query(collection(db, COLLECTION_NAME), orderBy("createdAt", "desc"), limit(500))
        );
      } catch {
        snap = await getDocs(query(collection(db, COLLECTION_NAME), limit(500)));
      }
    }
    const deleted = getDeletedMCQIds();
    const items = snap.docs
      .map((docSnap) => normalizeMCQHomework(docSnap.id, docSnap.data()))
      .filter((item) => !deleted.has(item.id))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const entry = { items, ts: Date.now() };
    memMcqCacheByClass.set(classKey, entry);
    try {
      sessionStorage.setItem(`${MCQ_CACHE_PREFIX}${classKey}`, JSON.stringify(entry));
    } catch {}
    mcqListeners.forEach((l) => {
      if (l.classKey === classKey) l.callback(items);
    });
  } catch (err) {
    mcqListeners.forEach((l) => {
      if (l.classKey === classKey) l.onError?.(err);
    });
  }
}

/**
 * Cached & class-scoped subscription to MCQ Homework Sets (reduces Firestore reads)
 */
export function subscribeToMCQHomework(
  callback: (items: MCQHomeworkSet[]) => void,
  onError?: (error: any) => void,
  classFilter?: string
): Unsubscribe {
  const classKey = normalizeMcqClassScope(classFilter);
  const listener = { classKey, callback, onError };
  mcqListeners.add(listener);

  const now = Date.now();
  let cached = memMcqCacheByClass.get(classKey);
  if (!cached || now - cached.ts >= MCQ_CACHE_TTL_MS) {
    try {
      const raw = sessionStorage.getItem(`${MCQ_CACHE_PREFIX}${classKey}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.ts && now - parsed.ts < MCQ_CACHE_TTL_MS && Array.isArray(parsed.items)) {
          cached = parsed;
          memMcqCacheByClass.set(classKey, parsed);
        }
      }
    } catch {}
  }

  if (cached && now - cached.ts < MCQ_CACHE_TTL_MS) {
    const deleted = getDeletedMCQIds();
    callback(cached.items.filter((item) => !deleted.has(item.id)));
  } else {
    fetchAndBroadcastMCQ(classKey);
  }

  return () => {
    mcqListeners.delete(listener);
  };
}

/* =========================================================
   LOCAL-ONLY USER STORAGE (ZERO BACKEND COST)
   Stores student answers in sessionStorage so it clears
   automatically on tab/browser exit and uses zero cloud space.
   ========================================================= */

const LOCAL_STORAGE_PREFIX = "mcq_ans_";
const LOCAL_SUBMISSION_PREFIX = "mcq_sub_";

export function saveLocalAnswers(quizId: string, answers: Record<string, number>): void {
  try {
    sessionStorage.setItem(`${LOCAL_STORAGE_PREFIX}${quizId}`, JSON.stringify(answers));
  } catch (e) {
    console.warn("Could not save answers to sessionStorage:", e);
  }
}

export function getLocalAnswers(quizId: string): Record<string, number> {
  try {
    const raw = sessionStorage.getItem(`${LOCAL_STORAGE_PREFIX}${quizId}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLocalSubmission(submission: LocalMCQSubmission): void {
  try {
    sessionStorage.setItem(
      `${LOCAL_SUBMISSION_PREFIX}${submission.quizId}`,
      JSON.stringify(submission)
    );
  } catch (e) {
    console.warn("Could not save submission to sessionStorage:", e);
  }
}

export function getLocalSubmission(quizId: string): LocalMCQSubmission | null {
  try {
    const raw = sessionStorage.getItem(`${LOCAL_SUBMISSION_PREFIX}${quizId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearLocalQuizData(quizId: string): void {
  try {
    sessionStorage.removeItem(`${LOCAL_STORAGE_PREFIX}${quizId}`);
    sessionStorage.removeItem(`${LOCAL_SUBMISSION_PREFIX}${quizId}`);
  } catch (e) {
    console.warn("Could not clear sessionStorage:", e);
  }
}
