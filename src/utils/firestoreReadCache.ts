import { collection, Firestore, getDocs, query, where } from "firebase/firestore";

const PRICING_CACHE_KEY = "sgk_cached_module_pricing_v1";
const PRICING_TTL_MS = 10 * 60 * 1000; // 10 minutes

const ACCESS_CACHE_PREFIX = "sgk_cached_teacher_access_v1_";
const ACCESS_TTL_MS = 3 * 60 * 1000; // 3 minutes

let memPricing: { data: Record<string, any>; ts: number } | null = null;

/**
 * Fetches `cce_module_pricing` once with memory + sessionStorage caching
 * instead of attaching a permanent `onSnapshot` listener on every page.
 */
export async function getCachedModulePricing(db: Firestore): Promise<Record<string, any>> {
  const now = Date.now();
  if (memPricing && now - memPricing.ts < PRICING_TTL_MS) {
    return memPricing.data;
  }

  try {
    const raw = sessionStorage.getItem(PRICING_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.ts && now - parsed.ts < PRICING_TTL_MS && parsed.data) {
        memPricing = parsed;
        return parsed.data;
      }
    }
  } catch {
    // ignore storage errors
  }

  const snap = await getDocs(collection(db, "cce_module_pricing"));
  const map: Record<string, any> = {};
  snap.docs.forEach((d) => {
    map[d.id] = d.data();
  });

  memPricing = { data: map, ts: now };
  try {
    sessionStorage.setItem(PRICING_CACHE_KEY, JSON.stringify(memPricing));
  } catch {
    // ignore storage errors
  }
  return map;
}

/**
 * Fetches ONLY the current teacher's granted & paid module IDs using filtered `getDocs`
 * queries instead of reading the entire `teacher_module_access` / `teacher_module_payments` collections.
 */
export async function getTeacherAccessAndPayments(
  db: Firestore,
  userKeys: string[],
  teacherEmail?: string | null
): Promise<{ grantedModules: string[]; paidModules: string[] }> {
  const cleanKeys = Array.from(new Set(userKeys.filter(Boolean))).slice(0, 10);
  if (cleanKeys.length === 0) {
    return { grantedModules: [], paidModules: [] };
  }

  const cacheKey = ACCESS_CACHE_PREFIX + cleanKeys[0];
  const now = Date.now();
  try {
    const raw = sessionStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.ts && now - parsed.ts < ACCESS_TTL_MS && parsed.data) {
        return parsed.data;
      }
    }
  } catch {
    // ignore storage errors
  }

  const grantedSet = new Set<string>();
  const paidSet = new Set<string>();

  // 1. Query teacher_module_access scoped strictly to this teacher
  const accessQueries = [
    getDocs(query(collection(db, "teacher_module_access"), where("teacherId", "in", cleanKeys))),
  ];
  if (teacherEmail) {
    accessQueries.push(
      getDocs(query(collection(db, "teacher_module_access"), where("teacherEmail", "==", teacherEmail)))
    );
  }
  const accessSnaps = await Promise.all(accessQueries);
  accessSnaps.forEach((snap) => {
    snap.docs.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && data.status === "GRANTED" && data.moduleId) {
        grantedSet.add(data.moduleId);
      }
    });
  });

  // 2. Query teacher_module_payments scoped strictly to this teacher
  const paymentQueries = [
    getDocs(query(collection(db, "teacher_module_payments"), where("teacherId", "in", cleanKeys))),
  ];
  if (teacherEmail) {
    paymentQueries.push(
      getDocs(query(collection(db, "teacher_module_payments"), where("teacherEmail", "==", teacherEmail)))
    );
  }
  const paymentSnaps = await Promise.all(paymentQueries);
  paymentSnaps.forEach((snap) => {
    snap.docs.forEach((docSnap) => {
      const data = docSnap.data();
      if (data && data.status === "SUCCESS" && data.moduleId) {
        const expiresTime = data.expiresAt ? new Date(data.expiresAt).getTime() : 0;
        if (!expiresTime || expiresTime > now) {
          paidSet.add(data.moduleId);
        }
      }
    });
  });

  const result = {
    grantedModules: Array.from(grantedSet),
    paidModules: Array.from(paidSet),
  };

  try {
    sessionStorage.setItem(cacheKey, JSON.stringify({ data: result, ts: now }));
  } catch {
    // ignore storage errors
  }

  return result;
}

export function invalidateModulePricingCache(): void {
  memPricing = null;
  try {
    sessionStorage.removeItem(PRICING_CACHE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function invalidateTeacherAccessCache(): void {
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(ACCESS_CACHE_PREFIX)) keysToDelete.push(k);
    }
    keysToDelete.forEach((k) => sessionStorage.removeItem(k));
  } catch {
    // ignore
  }
}
