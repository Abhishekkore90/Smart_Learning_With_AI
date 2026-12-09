import { db } from "@/lib/firebase";
import {
  collection,
  query,
  orderBy,
  getDocs,
  limit,
  Unsubscribe,
} from "firebase/firestore";
import type { HomeworkItem } from "@/types/documentEditor";

let cachedHomework: { items: HomeworkItem[]; ts: number } | null = null;
const HOMEWORK_CACHE_TTL_MS = 2 * 60 * 1000;

export function invalidateHomeworkCache(): void {
  cachedHomework = null;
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
  onError?: (error: any) => void
): Unsubscribe {
  let adminItems: HomeworkItem[] = [];
  let legacyItems: HomeworkItem[] = [];

  const mergeAndNotify = () => {
    const map = new Map<string, HomeworkItem>();
    // Legacy items first
    for (const item of legacyItems) {
      map.set(item.id, item);
    }
    // Admin items override legacy
    for (const item of adminItems) {
      map.set(item.id, item);
    }
    const combined = Array.from(map.values()).sort((a, b) => {
      const dateA = a.homeworkDate || a.uploadedAt;
      const dateB = b.homeworkDate || b.uploadedAt;
      return dateB.localeCompare(dateA);
    });
    callback(combined);
  };

  let cancelled = false;
  const now = Date.now();
  if (cachedHomework && now - cachedHomework.ts < HOMEWORK_CACHE_TTL_MS) {
    callback(cachedHomework.items);
    return () => {
      cancelled = true;
    };
  }

  const loadOnce = async () => {
    try {
      const qAdmin = query(collection(db, "admin_homework"), orderBy("uploadedAt", "desc"), limit(300));
      let adminSnap;
      try {
        adminSnap = await getDocs(qAdmin);
      } catch {
        adminSnap = await getDocs(query(collection(db, "admin_homework"), limit(300)));
      }
      adminItems = adminSnap.docs.map((docSnap) =>
        normalizeHomeworkItem(docSnap.data(), docSnap.id)
      );
    } catch (err) {
      console.warn("admin_homework fetch warning:", err);
      if (onError) onError(err);
    }

    try {
      const legacySnap = await getDocs(query(collection(db, "homework"), limit(100)));
      legacyItems = legacySnap.docs.map((docSnap) =>
        normalizeHomeworkItem(docSnap.data(), docSnap.id)
      );
    } catch {
      // Ignore legacy collection errors
    }

    if (cancelled) return;

    const map = new Map<string, HomeworkItem>();
    legacyItems.forEach((item) => map.set(item.id, item));
    adminItems.forEach((item) => map.set(item.id, item));
    const combined = Array.from(map.values()).sort((a, b) => {
      const dateA = a.homeworkDate || a.uploadedAt;
      const dateB = b.homeworkDate || b.uploadedAt;
      return dateB.localeCompare(dateA);
    });
    cachedHomework = { items: combined, ts: Date.now() };
    callback(combined);
  };

  loadOnce();

  return () => {
    cancelled = true;
  };
}
