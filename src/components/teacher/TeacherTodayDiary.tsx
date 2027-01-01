import React, { useState, useEffect, useRef } from "react";
import { format, addDays, subDays } from "date-fns";
import { doc, getDoc, collection, getDocs, writeBatch, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

const DIARY_SUBCOL_TTL_MS = 10 * 60 * 1000;
const memDiarySubcolCache = new Map<string, { docs: Array<{ id: string; data: () => any }>; ts: number }>();
const inflightDiarySubcol = new Map<string, Promise<Array<{ id: string; data: () => any }>>>();

async function getCachedTeacherDiariesDocs(
  cls: string,
  med: string
): Promise<Array<{ id: string; data: () => any }>> {
  const key = `${cls}_${med}`;
  const now = Date.now();
  const mem = memDiarySubcolCache.get(key);
  if (mem && now - mem.ts < DIARY_SUBCOL_TTL_MS) {
    return mem.docs;
  }

  try {
    const raw = sessionStorage.getItem(`sgk_td_subcol_${key}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.ts && now - parsed.ts < DIARY_SUBCOL_TTL_MS && Array.isArray(parsed.items)) {
        const docs = parsed.items.map((item: { id: string; data: any }) => ({
          id: item.id,
          data: () => item.data,
        }));
        memDiarySubcolCache.set(key, { docs, ts: parsed.ts });
        return docs;
      }
    }
  } catch {}

  const existingInflight = inflightDiarySubcol.get(key);
  if (existingInflight) return existingInflight;

  const promise = getDocs(collection(db, "teacher_diaries", cls, med))
    .then((snap) => {
      const rawItems = snap.docs.map((d) => ({ id: d.id, data: d.data() }));
      const docs = rawItems.map((item) => ({ id: item.id, data: () => item.data }));
      memDiarySubcolCache.set(key, { docs, ts: Date.now() });
      try {
        sessionStorage.setItem(
          `sgk_td_subcol_${key}`,
          JSON.stringify({ ts: Date.now(), items: rawItems })
        );
      } catch {}
      inflightDiarySubcol.delete(key);
      return docs;
    })
    .catch((err) => {
      inflightDiarySubcol.delete(key);
      throw err;
    });

  inflightDiarySubcol.set(key, promise);
  return promise;
}
import { toast } from "sonner";
import { requirePdfProfileFields } from "@/utils/pdfProfileGuard";
import { tryDownloadServerPdf } from "@/utils/fastPdfHelper";
import { 
  Calendar as CalendarIcon, 
  BookOpen, 
  Sparkles, 
  Sun, 
  CalendarOff,
  Clock,
  Loader2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Printer,
  Download,
  ArrowLeft,
  FileText,
  Eye,
  Trash2,
  Save,
  AlertTriangle,
  Lock,
  CheckCircle2,
  CreditCard,
  X
} from "lucide-react";
import { processRazorpayPayment } from "@/lib/razorpayService";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  DocumentLivePreview,
  formatDateToIso,
  getMarathiDayName,
  toMarathiDigits,
  toMarathiClassName,
  toMarathiDayName,
  formatMarathiDate,
  fitPdfDayPageToA4,
  formatTachanPdfBaseName,
} from "@/components/DocumentLivePreview";
import { getBunnyStorageUrl } from "@/lib/bunny-auth-pdf";
import { useAuth } from "@/hooks/use-auth";
import { cleanThoughtText, getDefaultSuvicharForDate, isDefaultFallbackThought } from "@/lib/parse-diary-file";
import {
  subscribeTeachingDiaryHolidays,
  findHolidayForDate,
  type TeachingDiaryHoliday,
} from "@/lib/teaching-diary-holidays";

interface PeriodItem {
  period: string;
  subject: string;
  topic: string;
  subtopic?: string;
  experience: string;
  tools: string;
  materials?: string;
  outcome: string;
}

interface DailyDiary {
  date: string;
  displayDate: string;
  day: string;
  thought: string;
  specialRemarks?: string;
  dinvishesh: string;
  className: string;
  medium: string;
  isHoliday?: boolean;
  holidayReason?: string;
  periods: PeriodItem[];
  pageUrl?: string;
  fileName?: string;
  uploadedAt?: number;
}

function toAsciiDigits(str: string | undefined | null): string {
  if (!str) return "";
  const marathiDigits = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
  let res = String(str);
  for (let i = 0; i < 10; i++) {
    res = res.replaceAll(marathiDigits[i], String(i));
  }
  return res;
}

function calculateRangeWorkingDayIndex(year: number, month: number, targetDay: number, startDay: number = 1): number {
  let workingCount = 0;
  for (let d = startDay; d <= targetDay; d++) {
    const testD = new Date(year, month - 1, d);
    if (testD.getDay() !== 0) { // Skip Sundays
      workingCount++;
    }
  }
  return Math.max(0, workingCount - 1);
}

function calculateWorkingDayIndex(year: number, month: number, day: number): number {
  return calculateRangeWorkingDayIndex(year, month, day, 1);
}

function getWorkingDatesRange(startDateStr: string, count: number): string[] {
  const result: string[] = [];
  if (!startDateStr || !startDateStr.match(/^\d{4}-\d{2}-\d{2}$/)) return result;

  const parts = startDateStr.split("-");
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);

  const cursor = new Date(year, month, day);

  while (result.length < count) {
    if (cursor.getDay() !== 0) { // Skip Sundays
      result.push(format(cursor, "yyyy-MM-dd"));
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  return result;
}


export const isDayInFuture = (date: Date, referenceDate: Date = new Date()): boolean => {
  // Free preview: allow past dates, today, and at most TOMORROW (1 day ahead)
  const tomorrow = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + 1,
    23, 59, 59, 999
  );
  return date.getTime() > tomorrow.getTime();
};

export const isAcademicMonthInFuture = (monthId: string, referenceDate: Date = new Date()): boolean => {
  const mNum = parseInt(monthId, 10);
  const monthOrder = mNum >= 6 ? mNum - 6 : mNum + 6;
  const currentMonthNum = referenceDate.getMonth() + 1;
  const currentMonthOrder = currentMonthNum >= 6 ? currentMonthNum - 6 : currentMonthNum + 6;
  return monthOrder > currentMonthOrder;
};

export const isSlotInFuture = (
  monthStr: string | null | undefined,
  slotId: string,
  referenceDate: Date = new Date()
): boolean => {
  if (!monthStr) return false;
  const mNum = parseInt(monthStr, 10);
  const monthOrder = mNum >= 6 ? mNum - 6 : mNum + 6;
  const currentMonthNum = referenceDate.getMonth() + 1;
  const currentMonthOrder = currentMonthNum >= 6 ? currentMonthNum - 6 : currentMonthNum + 6;

  // Future month -> slot is locked
  if (monthOrder > currentMonthOrder) return true;
  // Past month -> slot is unlocked
  if (monthOrder < currentMonthOrder) return false;

  // Current month -> release by day of month
  const todayDay = referenceDate.getDate();
  if (slotId === "1 to 10") return false;
  if (slotId === "11 to 20") return todayDay < 11;
  if (slotId === "21 to 31" || slotId === "21 to 30") return todayDay < 21;
  return false;
};

export function isDocMatchingMonth(docItem: any, monthStr: string | null): boolean {
  if (!monthStr) return true;
  const targetMonth = String(monthStr).padStart(2, "0");

  const docMonth = docItem.month || docItem.selectedMonth;
  if (docMonth !== undefined && docMonth !== null && String(docMonth).padStart(2, "0") === targetMonth) {
    return true;
  }

  const dStr = docItem.diaryDate || docItem.date || docItem.displayDate;
  if (dStr && typeof dStr === "string" && dStr !== "master_diary") {
    const clean = dStr.trim();
    let m = clean.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})$/);
    if (m) {
      if (String(m[2]).padStart(2, "0") === targetMonth) return true;
    }
    m = clean.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
    if (m) {
      if (String(m[2]).padStart(2, "0") === targetMonth) return true;
    }
  }

  if (docItem.structuredData && Array.isArray(docItem.structuredData) && docItem.structuredData.length > 0) {
    return docItem.structuredData.some((entry: any) => {
      const ed = entry.date || entry.displayDate || entry.diaryDate || "";
      if (!ed) return false;
      const clean = String(ed).trim();
      let m = clean.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})$/);
      if (m) return String(m[2]).padStart(2, "0") === targetMonth;
      m = clean.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
      if (m) return String(m[2]).padStart(2, "0") === targetMonth;
      return false;
    });
  }

  return false;
}

export function getTabCategory(weekStr?: string | null, rec?: any): string {
  const w = (rec?.week || weekStr || "").trim();
  if (w === "1 to 10" || w === "Week 1" || w.includes("1to10") || w.includes("1_to_10") || w.includes("1-10")) return "1 to 10";
  if (w === "11 to 20" || w === "Week 2" || w === "Week 3" || w.includes("11to20") || w.includes("11_to_20") || w.includes("11-20")) return "11 to 20";
  if (w === "21 to 31" || w === "21 to 30" || w === "21 to 30/31" || w === "Week 4" || w === "Week 5" || w.includes("21to30") || w.includes("21to31") || w.includes("21_to_30") || w.includes("21-30")) return "21 to 31";

  const dStr = rec?.diaryDate || rec?.date || "";
  if (dStr && typeof dStr === "string" && dStr.includes("-")) {
    const parts = dStr.split("-");
    if (parts.length >= 3) {
      const day = parseInt(parts[2], 10);
      if (!isNaN(day)) {
        if (day <= 10) return "1 to 10";
        if (day <= 20) return "11 to 20";
        return "21 to 31";
      }
    }
  }

  if (rec?.structuredData && Array.isArray(rec.structuredData) && rec.structuredData.length > 0) {
    const firstD = rec.structuredData[0]?.date || rec.structuredData[0]?.displayDate || "";
    if (firstD && typeof firstD === "string") {
      const clean = String(firstD).trim();
      let m = clean.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})$/);
      let day = 0;
      if (m) day = parseInt(m[3], 10);
      else {
        m = clean.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
        if (m) day = parseInt(m[1], 10);
      }
      if (day > 0) {
        if (day <= 10) return "1 to 10";
        if (day <= 20) return "11 to 20";
        return "21 to 31";
      }
    }
  }

  return "1 to 10";
}

function findMatchingEntryForDate(entries: any[], targetIsoDate: string, currentTabId?: string): any | null {
  if (!entries || !Array.isArray(entries) || entries.length === 0) return null;

  const targetParts = targetIsoDate.split("-");
  if (targetParts.length !== 3) return null;

  const targetYear = parseInt(targetParts[0], 10);
  const targetMonth = parseInt(targetParts[1], 10);
  const targetDay = parseInt(targetParts[2], 10);

  // 1. Strict ISO date match using formatDateToIso and Marathi numeral conversion
  for (const entry of entries) {
    if (!entry) continue;
    const rawDate = String(entry.date || entry.displayDate || "").trim();
    if (!rawDate) continue;

    const cleanDate = toAsciiDigits(rawDate);
    const entryIso = formatDateToIso(cleanDate);

    if (entryIso && entryIso === targetIsoDate) {
      return entry;
    }

    if (cleanDate === targetIsoDate) return entry;

    const m = cleanDate.match(/^(\d{1,4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,4})$/);
    if (m) {
      let d = 0, mon = 0;
      if (m[1].length === 4) {
        mon = parseInt(m[2], 10);
        d = parseInt(m[3], 10);
      } else {
        d = parseInt(m[1], 10);
        mon = parseInt(m[2], 10);
      }
      if (d === targetDay && mon === targetMonth) return entry;
    }

    const dayOnlyMatch = cleanDate.match(/^(\d{1,2})$/);
    if (dayOnlyMatch && parseInt(dayOnlyMatch[1], 10) === targetDay) {
      return entry;
    }
  }

  // If entries already carry explicit dates and none matched targetIsoDate, this day has no tachan
  const hasExplicitDates = entries.some((e) => {
    const raw = String(e?.date || e?.displayDate || "").trim();
    return Boolean(raw && raw !== "-" && toAsciiDigits(raw).match(/\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,4}/));
  });
  if (hasExplicitDates) {
    return null;
  }

  // 2. Check if entries belong to the SAME month as targetIsoDate
  const firstEntry = entries[0];
  if (firstEntry) {
    const rawFirst = String(firstEntry.date || firstEntry.displayDate || "").trim();
    if (rawFirst) {
      const cleanFirst = toAsciiDigits(rawFirst);
      const firstIso = formatDateToIso(cleanFirst);
      let entryMonth = 0;
      if (firstIso && firstIso.includes("-")) {
        entryMonth = parseInt(firstIso.split("-")[1], 10);
      } else {
        const parts = cleanFirst.split(/[\/\-\.]/);
        if (parts.length === 3) {
          entryMonth = parts[0].length === 4 ? parseInt(parts[1], 10) : parseInt(parts[1], 10);
        }
      }
      if (entryMonth && entryMonth !== targetMonth) {
        return null;
      }
    }
  }

  // 3. Fallback match by working day index relative to the range start day
  let startDay = 1;

  const tabCat = currentTabId ? getTabCategory(currentTabId) : null;
  if (tabCat === "11 to 20") {
    startDay = 11;
  } else if (tabCat === "21 to 31") {
    startDay = 21;
  } else if (tabCat === "1 to 10") {
    startDay = 1;
  } else if (firstEntry) {
    const rawFirst = String(firstEntry.date || firstEntry.displayDate || "").trim();
    if (rawFirst) {
      const cleanFirst = toAsciiDigits(rawFirst);
      const firstIso = formatDateToIso(cleanFirst);
      if (firstIso && firstIso.includes("-")) {
        const parsedDay = parseInt(firstIso.split("-")[2], 10);
        if (parsedDay >= 21) startDay = 21;
        else if (parsedDay >= 11) startDay = 11;
        else startDay = 1;
      } else {
        const m = cleanFirst.match(/^(\d{1,4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,4})$/);
        if (m) {
          const parsedDay = m[1].length === 4 ? parseInt(m[3], 10) : parseInt(m[1], 10);
          if (parsedDay >= 21) startDay = 21;
          else if (parsedDay >= 11) startDay = 11;
          else startDay = 1;
        }
      }
    }
  }

  // Section boundary & tab category validation
  if (startDay === 1 && targetDay > 10) return null;
  if (startDay === 11 && (targetDay < 11 || targetDay > 20)) return null;
  if (startDay === 21 && targetDay < 21) return null;

  if (currentTabId) {
    let startCat = "1 to 10";
    if (startDay === 11) startCat = "11 to 20";
    else if (startDay === 21) startCat = "21 to 31";

    if (startCat !== tabCat) return null;
  }

  // 1-to-1 direct day offset matching (Day 1 -> idx 0, Day 2 -> idx 1, Day 3 -> idx 2, etc.)
  const directIdx = targetDay - startDay;
  if (directIdx >= 0 && directIdx < entries.length) {
    return entries[directIdx];
  }

  const dayIdx = calculateRangeWorkingDayIndex(targetYear, targetMonth, targetDay, startDay);
  if (dayIdx >= 0 && dayIdx < entries.length) {
    return entries[dayIdx];
  }

  return null;
}

function extractSingleDayPeriods(allPeriods: PeriodItem[], targetIsoDate: string, activeDate: Date | null, currentTabId?: string): PeriodItem[] {
  if (!allPeriods || !Array.isArray(allPeriods) || allPeriods.length === 0) return [];

  // Count how many times period number resets to "1" or "१"
  let resetCount = 0;
  allPeriods.forEach((item) => {
    const rawP = String(item.period || "").trim().replace(/\.$/, "");
    if (rawP === "1" || rawP === "१") {
      resetCount++;
    }
  });

  // If period "1" occurs at most ONCE, allPeriods belongs to a single day! Return ALL periods.
  if (resetCount <= 1) {
    return allPeriods;
  }

  // Group allPeriods into day chunks whenever period resets to "1" or "१"
  const dayChunks: PeriodItem[][] = [];
  let currentChunk: PeriodItem[] = [];

  allPeriods.forEach((item) => {
    const rawP = String(item.period || "").trim().replace(/\.$/, "");
    const isFirstPeriod = (rawP === "1" || rawP === "१") && currentChunk.length > 0;

    if (isFirstPeriod) {
      dayChunks.push(currentChunk);
      currentChunk = [item];
    } else {
      currentChunk.push(item);
    }
  });
  if (currentChunk.length > 0) {
    dayChunks.push(currentChunk);
  }

  if (dayChunks.length <= 1) {
    return allPeriods;
  }

  // Determine which day chunk to display based on selected date (skipping Sundays)
  let dayIdx = 0;
  let year = 2026, month = 8, targetDay = 1;
  if (activeDate) {
    year = activeDate.getFullYear();
    month = activeDate.getMonth() + 1;
    targetDay = activeDate.getDate();
  } else if (targetIsoDate) {
    const parts = targetIsoDate.split("-");
    if (parts.length === 3) {
      year = parseInt(parts[0], 10);
      month = parseInt(parts[1], 10);
      targetDay = parseInt(parts[2], 10);
    }
  }

  let startDay = 1;
  if (currentTabId === "21 to 31" || currentTabId === "21 to 30" || targetDay >= 21) {
    startDay = 21;
  } else if (currentTabId === "11 to 20" || (targetDay >= 11 && targetDay <= 20)) {
    startDay = 11;
  }

  dayIdx = calculateRangeWorkingDayIndex(year, month, targetDay, startDay);

  if (dayIdx >= dayChunks.length) {
    dayIdx = dayChunks.length - 1;
  }

  return dayChunks[dayIdx] || dayChunks[0] || [];
}

interface Props {
  selectedClass?: string;
  selectedMedium?: string;
  selectedMonth?: string | null;
  selectedWeek?: string | null;
  selectedDate?: Date | null;
  onDateChange?: (date: Date) => void;
  onSelectMonth?: (month: string) => void;
  onSelectWeek?: (week: string) => void;
  onBack?: () => void;
  isStudent?: boolean;
  schoolProfile?: {
    udiseCode?: string;
    schoolName?: string;
    teacherName?: string;
    headmasterName?: string;
    className?: string;
    academicYear?: string;
  };
  isUnlocked?: boolean;
  onBuyAccess?: () => void;
  price?: number;
  isSharedView?: boolean;
}

export const TeacherTodayDiary: React.FC<Props> = ({ 
  selectedClass = "Class 1", 
  selectedMedium = "Marathi",
  selectedMonth = null,
  selectedWeek = null,
  selectedDate = null,
  onDateChange,
  onSelectMonth,
  onSelectWeek,
  onBack,
  isStudent = false,
  schoolProfile: propSchoolProfile,
  isUnlocked = false,
  onBuyAccess,
  price = 199,
  isSharedView = false
}) => {
  const [activeDate, setActiveDate] = useState<Date | null>(() => selectedDate || null);
  const [todayDiary, setTodayDiary] = useState<DailyDiary | null>(null);
  const [specialRemarks, setSpecialRemarks] = useState("");
  const specialRemarksRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingRangeMaster, setLoadingRangeMaster] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarViewDate, setCalendarViewDate] = useState<Date>(() => selectedDate || new Date());
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isAllDaysMode, setIsAllDaysMode] = useState<boolean>(false);
  const [rangeMasterRecord, setRangeMasterRecord] = useState<any>(null);
  const [availableDates, setAvailableDates] = useState<{ dateStr: string; day: string }[]>([]);
  const [customHolidays, setCustomHolidays] = useState<TeachingDiaryHoliday[]>([]);
  const { user, profile } = useAuth();
  const printRef = useRef<HTMLDivElement>(null);

  // ₹199 Payment & Subscription State
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);
  const [isPaid, setIsPaid] = useState<boolean>(false);
  const [isPurchasing, setIsPurchasing] = useState<boolean>(false);

  const normMedium = selectedMedium === "Semi English" || selectedMedium === "semi" ? "semi" : "marathi";
  const normClassMap: Record<string, string> = {
    "Class 1": "1st", "Class 2": "2nd", "Class 3": "3rd", "Class 4": "4th",
    "Class 5": "5th", "Class 6": "6th", "Class 7": "7th", "Class 8": "8th",
  };
  const normClass = normClassMap[selectedClass || ""] || (selectedClass || "").toLowerCase();
  const currentClassKey = `${normMedium}_${normClass}`;

  useEffect(() => {
    const effectiveUserId = user?.uid || "guest_teacher";
    const docKey = `${effectiveUserId}_teaching_${normMedium}_${normClass}`;

    const checkAccess = async () => {
      try {
        const snap = await getDoc(doc(db, "teacher_module_access", docKey));
        if (snap.exists()) {
          const data = snap.data();
          if (data.status === "GRANTED") {
            if (!data.validTill || new Date(data.validTill) >= new Date()) {
              setIsPaid(true);
              return;
            }
          }
        }
        const snapAll = await getDoc(doc(db, "teacher_module_access", `${effectiveUserId}_ALL`));
        if (snapAll.exists() && snapAll.data()?.status === "GRANTED") {
          setIsPaid(true);
          return;
        }
        const snapMod = await getDoc(doc(db, "teacher_module_access", `${effectiveUserId}_teaching-record`));
        if (snapMod.exists() && snapMod.data()?.status === "GRANTED") {
          setIsPaid(true);
          return;
        }
      } catch {}
    };

    checkAccess();
  }, [user?.uid, normMedium, normClass]);

  const isSuperAdmin = (profile as any)?.role === "superadmin" || user?.email === "admin@brainova.com";
  const hasFullAccess = Boolean(isUnlocked || isPaid || isSuperAdmin);

  const handleTriggerBuyAccess = async () => {
    if (onBuyAccess) {
      onBuyAccess();
      setShowPaymentModal(false);
      return;
    }

    try {
      setIsPurchasing(true);
      const effectiveUserId = user?.uid || "guest_teacher";
      const teacherEmail = user?.email || localStorage.getItem("teacher_email") || "";
      const teacherName = user?.displayName || propSchoolProfile?.teacherName || "शिक्षक";
      const now = new Date();
      const expYear = now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear();
      const academicYearEnd = new Date(expYear, 4, 31, 23, 59, 59, 999).toISOString();
      const academicYearLabel = `${now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1}-${(now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear()).toString().slice(-2)}`;

      await processRazorpayPayment({
        amount: price || 199,
        moduleId: "teaching-record",
        moduleTitle: `दैनिक अध्यापन टाचणवही (${selectedClass} - ${selectedMedium})`,
        teacherName,
        teacherEmail,
        onSuccess: async (paymentId: string) => {
          const docKey = `${effectiveUserId}_teaching_${normMedium}_${normClass}`;

          await setDoc(doc(db, "teacher_module_payments", `${docKey}_${Date.now()}`), {
            id: `${docKey}_${Date.now()}`,
            teacherId: effectiveUserId,
            teacherEmail,
            teacherName,
            moduleId: "teaching-record",
            moduleTitle: `दैनिक अध्यापन टाचणवही (${selectedClass} - ${selectedMedium})`,
            unlockedClass: normClass,
            unlockedMedium: normMedium,
            targetClassKey: currentClassKey,
            unlockedKey: currentClassKey,
            amount: price || 199,
            razorpayPaymentId: paymentId,
            status: "SUCCESS",
            paidAt: new Date().toISOString(),
            validTill: academicYearEnd,
            academicYear: academicYearLabel,
          });

          await setDoc(doc(db, "teacher_module_access", docKey), {
            id: docKey,
            teacherId: effectiveUserId,
            teacherEmail,
            teacherName,
            moduleId: "teaching-record",
            moduleTitle: `दैनिक अध्यापन टाचणवही (${selectedClass} - ${selectedMedium})`,
            unlockedClass: normClass,
            unlockedMedium: normMedium,
            targetClassKey: currentClassKey,
            unlockedKey: currentClassKey,
            status: "GRANTED",
            grantedAt: new Date().toISOString(),
            validTill: academicYearEnd,
            academicYear: academicYearLabel,
          });

          setIsPaid(true);
          setShowPaymentModal(false);
          toast.success("🎉 टाचणवही वार्षिक ॲक्सेस यशस्वीरित्या अनलॉक झाला!");
        },
        onError: (err: any) => {
          toast.error("पेमेंट अयशस्वी: " + (err.message || err));
        }
      });
    } catch (err: any) {
      toast.error("पेमेंट प्रक्रिया सुरू करताना अडचण आली: " + (err?.message || err));
    } finally {
      setIsPurchasing(false);
    }
  };

  useEffect(() => {
    const unsub = subscribeTeachingDiaryHolidays((list) => {
      setCustomHolidays(list);
    });
    return () => unsub();
  }, []);
  const [localProfile, setLocalProfile] = useState<{
    udiseCode?: string;
    schoolName?: string;
    teacherName?: string;
    headmasterName?: string;
    className?: string;
    academicYear?: string;
  }>({});

  useEffect(() => {
    try {
      const userEmail = (user?.email || profile?.email || "").toLowerCase().trim();
      const userKey = userEmail ? `teaching_diary_school_profile_${userEmail}` : null;
      const stored = (userKey ? localStorage.getItem(userKey) : null) || localStorage.getItem("teaching_diary_school_profile") || localStorage.getItem("user_profile");
      if (stored) {
        setLocalProfile(JSON.parse(stored));
      }
    } catch (e) {
      console.error("Error loading profile:", e);
    }
  }, [user, profile]);

  const activeProfile = {
    udiseCode: propSchoolProfile?.udiseCode || localProfile.udiseCode || (profile as any)?.udiseCode || (profile as any)?.udise || localStorage.getItem("udiseCode") || "",
    schoolName: propSchoolProfile?.schoolName || localProfile.schoolName || (profile as any)?.schoolName || (profile as any)?.school || localStorage.getItem("sqaf_cert_school_name") || localStorage.getItem("sqaaf_cert_school_name") || "",
    teacherName: propSchoolProfile?.teacherName || localProfile.teacherName || (profile as any)?.teacherName || (profile as any)?.displayName || (profile as any)?.name || user?.displayName || "",
    headmasterName: propSchoolProfile?.headmasterName || localProfile.headmasterName || (profile as any)?.headmasterName || "",
    className: selectedClass || propSchoolProfile?.className || localProfile.className || (profile as any)?.className || (profile as any)?.class,
    academicYear: propSchoolProfile?.academicYear || localProfile.academicYear || (profile as any)?.academicYear || "2026-27",
  };

  const activeMonthNum = selectedMonth ? parseInt(selectedMonth, 10) : (activeDate ? activeDate.getMonth() + 1 : 8);
  const activeYearNum = activeDate ? activeDate.getFullYear() : 2026;

  const currentTabId = React.useMemo(() => {
    if (activeDate) {
      const day = activeDate.getDate();
      if (day <= 10) return "1 to 10";
      if (day <= 20) return "11 to 20";
      return "21 to 31";
    }
    return selectedWeek || "1 to 10";
  }, [activeDate, selectedWeek]);

  const rangeDays = React.useMemo(() => {
    let startDay = 1;
    let endDay = 10;

    if (currentTabId === "11 to 20") {
      startDay = 11;
      endDay = 20;
    } else if (currentTabId === "21 to 31") {
      startDay = 21;
      const maxDaysInMonth = new Date(activeYearNum, activeMonthNum, 0).getDate();
      endDay = maxDaysInMonth;
    }

    const daysArr = [];
    const dayShortNames = ["रवि", "सोम", "मंगळ", "बुध", "गुरु", "शुक्र", "शनि"];
    const dayFullNames = ["रविवार", "सोमवार", "मंगळवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];

    for (let d = startDay; d <= endDay; d++) {
      const dObj = new Date(activeYearNum, activeMonthNum - 1, d);
      const dateIso = format(dObj, "yyyy-MM-dd");
      const dayOfWeek = dObj.getDay();

      daysArr.push({
        dayNum: d,
        dateObj: dObj,
        dateIso: dateIso,
        displayDate: `${d}/${activeMonthNum}/${activeYearNum}`,
        dayOfWeek: dayOfWeek,
        dayShort: dayShortNames[dayOfWeek],
        dayName: dayFullNames[dayOfWeek],
      });
    }

    return daysArr;
  }, [currentTabId, activeMonthNum, activeYearNum]);

  const handleTabClick = (tabId: string) => {
    const effectiveMonth = selectedMonth || (activeDate ? format(activeDate, "MM") : "06");
    if (isSlotInFuture(effectiveMonth, tabId)) {
      toast.error("हा कालावधी अद्याप सुरू झालेला नाही. नियोजित तारखेवर उपलब्ध होईल.");
      return;
    }

    let targetDay = 1;
    if (tabId === "11 to 20") targetDay = 11;
    if (tabId === "21 to 31") targetDay = 21;

    const newDate = new Date(activeYearNum, activeMonthNum - 1, targetDay);
    if (isDayInFuture(newDate)) {
      setActiveDate(new Date());
    } else {
      setActiveDate(newDate);
    }
    if (onSelectWeek) onSelectWeek(tabId);
  };

  useEffect(() => {
    if (activeDate && onDateChange) {
      onDateChange(activeDate);
    }
  }, [activeDate]);

  useEffect(() => {
    if (selectedMonth) {
      const today = new Date();
      const year = (selectedDate || activeDate) ? (selectedDate || activeDate)!.getFullYear() : today.getFullYear();
      const monthIdx = parseInt(selectedMonth, 10) - 1;
      const isCurrentMonth = year === today.getFullYear() && monthIdx === today.getMonth();
      const todayDay = today.getDate();
      const todayWeek = todayDay <= 10 ? "1 to 10" : todayDay <= 20 ? "11 to 20" : "21 to 31";
      const normalizedWeek =
        selectedWeek === "21 to 30" ? "21 to 31" : (selectedWeek || (isCurrentMonth ? todayWeek : "1 to 10"));

      // Preserve explicit selectedDate / activeDate if it already belongs to this month & week
      const candidate = activeDate || selectedDate;
      if (candidate && candidate.getFullYear() === year && candidate.getMonth() === monthIdx) {
        const cDay = candidate.getDate();
        const cWeek = cDay <= 10 ? "1 to 10" : cDay <= 20 ? "11 to 20" : "21 to 31";
        if (cWeek === normalizedWeek && !isDayInFuture(candidate)) {
          if (!activeDate) setActiveDate(candidate);
          return;
        }
      }

      let startDay = 1;
      if (isCurrentMonth && normalizedWeek === todayWeek) {
        startDay = todayDay;
      } else if (normalizedWeek === "11 to 20") {
        startDay = 11;
      } else if (normalizedWeek === "21 to 31") {
        startDay = 21;
      }
      const newDateObj = new Date(year, monthIdx, startDay);
      if (isDayInFuture(newDateObj)) {
        setActiveDate(today);
      } else {
        setActiveDate(newDateObj);
      }
    } else if (!activeDate) {
      setActiveDate(selectedDate || new Date());
    }
  }, [selectedClass, selectedMedium, selectedMonth, selectedWeek]);

  useEffect(() => {
    async function discoverAvailableDates() {
      try {
        const foundDates = new Set<string>();

        // Query teacher_diaries collection via shared cache (no duplicate reads or full teaching_diaries scan)
        const cachedDocs = await getCachedTeacherDiariesDocs(selectedClass, selectedMedium);
        cachedDocs.forEach((dSnap) => {
          const data = dSnap.data();
          const dStr = data.diaryDate || data.date || dSnap.id;
          if (dStr && dStr.match(/^\d{4}-\d{2}-\d{2}$/)) {
            if (!selectedMonth || dStr.split("-")[1] === selectedMonth) {
              foundDates.add(dStr);
            }
          }
        });

        const dateArray = Array.from(foundDates).sort();
        const daysOfWeek = ["रविवार", "सोमवार", "मंगळवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
        const formatted = dateArray.map((dStr) => {
          const parts = dStr.split("-");
          const dObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
          const dayName = !isNaN(dObj.getTime()) ? daysOfWeek[dObj.getDay()] : "";
          return { dateStr: dStr, day: dayName };
        });
        setAvailableDates(formatted);
      } catch (e) {
        console.error("Error discovering available dates:", e);
      }
    }

    discoverAvailableDates();
  }, [selectedClass, selectedMedium, selectedMonth]);

  useEffect(() => {
    async function fetchRangeMasterRecord() {
      setLoadingRangeMaster(true);
      try {
        const targetMonthStr = selectedMonth || (activeDate ? format(activeDate, "MM") : "08");
        const docs = await getCachedTeacherDiariesDocs(selectedClass, selectedMedium);

        const masterDocs: any[] = [];
        const dayEntriesMap = new Map<string, any>();

        docs.forEach((dSnap) => {
          const data = dSnap.data();
          const docId = dSnap.id;
          const isMaster = docId.startsWith("file_") ||
            docId === "master_diary" ||
            (Array.isArray(data.structuredData) && data.structuredData.length > 0) ||
            Boolean(data.masterPdfUrl);

          if (isMaster && isDocMatchingMonth(data, targetMonthStr)) {
            masterDocs.push({ id: docId, ...data });
          }

          if (Array.isArray(data.structuredData) && data.structuredData.length > 0) {
            data.structuredData.forEach((entry: any) => {
              const dStr = entry.date || entry.displayDate || entry.diaryDate || "";
              if (dStr) dayEntriesMap.set(dStr, entry);
            });
          }

          if (!docId.startsWith("file_") && docId !== "master_diary" && docId.match(/^\d{4}-\d{2}-\d{2}$/)) {
            const dayObj = {
              date: docId,
              day: data.day || "",
              thought: data.thought || (data.parsedContent ? data.parsedContent.thought : ""),
              dinvishesh: data.dinvishesh || (data.parsedContent ? data.parsedContent.dinvishesh : ""),
              highlights: data.highlights || (data.parsedContent ? data.parsedContent.highlights : ""),
              periods: data.periods || (data.parsedContent ? data.parsedContent.periods : []),
              scannedPageUrl: data.scannedPageUrl || data.pageUrl || "",
            };
            if (!dayEntriesMap.has(docId)) {
              dayEntriesMap.set(docId, dayObj);
            }
          }
        });

        // Prioritize documents with larger structuredData and actual master file docs
        masterDocs.sort((a, b) => {
          const aIsFile = a.id?.startsWith("file_") || a.id === "master_diary";
          const bIsFile = b.id?.startsWith("file_") || b.id === "master_diary";
          if (aIsFile && !bIsFile) return -1;
          if (!aIsFile && bIsFile) return 1;
          const aLen = Array.isArray(a.structuredData) ? a.structuredData.length : 0;
          const bLen = Array.isArray(b.structuredData) ? b.structuredData.length : 0;
          return bLen - aLen;
        });

        let matchedDoc: any = null;
        const targetCategory = getTabCategory(currentTabId);

        // 1. Match master doc by section category
        for (const docItem of masterDocs) {
          const docCategory = getTabCategory(docItem.week || docItem.selectedWeek || docItem.range || "", docItem);
          if (docCategory === targetCategory) {
            matchedDoc = docItem;
            break;
          }
        }

        // 2. Match master doc by sample dates in structuredData
        if (!matchedDoc) {
          for (const docItem of masterDocs) {
            if (docItem.structuredData && Array.isArray(docItem.structuredData) && docItem.structuredData.length > 0) {
              const hasMatchingDate = docItem.structuredData.some((entry: any) => {
                const dStr = entry.date || entry.displayDate || "";
                const cleanDStr = toAsciiDigits(dStr);
                const iso = formatDateToIso(cleanDStr);
                let dayNum = 0;
                if (iso && iso.includes("-")) {
                  dayNum = parseInt(iso.split("-")[2], 10);
                } else {
                  const parts = cleanDStr.split(/[\/\-\.]/);
                  if (parts.length === 3) {
                    dayNum = parts[0].length === 4 ? parseInt(parts[2], 10) : parseInt(parts[0], 10);
                  }
                }
                if (dayNum > 0) {
                  if (targetCategory === "1 to 10" && dayNum >= 1 && dayNum <= 10) return true;
                  if (targetCategory === "11 to 20" && dayNum >= 11 && dayNum <= 20) return true;
                  if (targetCategory === "21 to 31" && dayNum >= 21 && dayNum <= 31) return true;
                }
                return false;
              });

              if (hasMatchingDate) {
                matchedDoc = docItem;
                break;
              }
            }
          }
        }

        // If no master doc matched directly, synthesize from matching daily entries in dayEntriesMap
        if (!matchedDoc && dayEntriesMap.size > 0) {
          const matchingDays: any[] = [];
          dayEntriesMap.forEach((entry, dKey) => {
            const cleanDStr = toAsciiDigits(entry.date || entry.displayDate || dKey || "");
            const iso = formatDateToIso(cleanDStr);
            let dayNum = 0;
            if (iso && iso.includes("-")) {
              dayNum = parseInt(iso.split("-")[2], 10);
            } else {
              const parts = cleanDStr.split(/[\/\-\.]/);
              if (parts.length === 3) {
                dayNum = parts[0].length === 4 ? parseInt(parts[2], 10) : parseInt(parts[0], 10);
              }
            }
            if (dayNum > 0) {
              if (targetCategory === "1 to 10" && dayNum >= 1 && dayNum <= 10) matchingDays.push(entry);
              else if (targetCategory === "11 to 20" && dayNum >= 11 && dayNum <= 20) matchingDays.push(entry);
              else if (targetCategory === "21 to 31" && dayNum >= 21 && dayNum <= 31) matchingDays.push(entry);
            }
          });

          if (matchingDays.length > 0) {
            matchingDays.sort((a, b) => {
              const aD = parseInt((a.date || a.displayDate || "").replace(/\D/g, ""), 10) || 0;
              const bD = parseInt((b.date || b.displayDate || "").replace(/\D/g, ""), 10) || 0;
              return aD - bD;
            });
            matchedDoc = {
              id: `synthesized_${targetCategory}_${targetMonthStr}`,
              week: currentTabId,
              month: targetMonthStr,
              className: selectedClass,
              medium: selectedMedium,
              structuredData: matchingDays,
            };
          }
        }

        // Populate structuredData from dayEntriesMap if empty
        if (matchedDoc) {
          if (!matchedDoc.structuredData || !Array.isArray(matchedDoc.structuredData) || matchedDoc.structuredData.length === 0) {
            const allDays = Array.from(dayEntriesMap.values());
            if (allDays.length > 0) {
              matchedDoc.structuredData = allDays;
            }
          }

          // Asynchronously parse DOCX file from Bunny Storage if structuredData is empty OR missing subtopic (अध्ययन मुद्दा)
          const fetchTarget = matchedDoc.pageUrl || matchedDoc.masterPdfUrl;
          const isDocx =
            fetchTarget &&
            !fetchTarget.startsWith("blob:") &&
            !fetchTarget.startsWith("data:") &&
            (fetchTarget.startsWith("http://") || fetchTarget.startsWith("https://") || fetchTarget.startsWith("/")) &&
            (fetchTarget.toLowerCase().endsWith(".docx") || fetchTarget.toLowerCase().includes(".docx?"));
          const hasSubtopicData =
            Array.isArray(matchedDoc.structuredData) &&
            matchedDoc.structuredData.some(
              (d: any) =>
                Array.isArray(d.periods) &&
                d.periods.some((p: any) => p.subtopic && String(p.subtopic).trim() !== "" && String(p.subtopic).trim() !== "-")
            );
          const hasBrokenDates = (() => {
            if (!Array.isArray(matchedDoc.structuredData) || matchedDoc.structuredData.length <= 1) return false;
            const dateList = matchedDoc.structuredData.map((d: any) => String(d?.date || d?.displayDate || "").trim()).filter(Boolean);
            const uniqueDates = new Set(dateList);
            return dateList.length < matchedDoc.structuredData.length || uniqueDates.size < matchedDoc.structuredData.length;
          })();
          if (fetchTarget && isDocx && (!matchedDoc.structuredData || matchedDoc.structuredData.length === 0 || !hasSubtopicData || hasBrokenDates)) {
            try {
              const targetUrl = getBunnyStorageUrl(fetchTarget);
              const headers: Record<string, string> = {
                AccessKey: import.meta.env.VITE_BUNNY_STORAGE_API_KEY || "",
              };
              const res = await fetch(targetUrl, { headers });
              if (res.ok) {
                const buffer = await res.arrayBuffer();
                const mammoth = await import("mammoth");
                const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
                if (htmlResult.value) {
                  const { parseDocxHtmlToDiaries } = await import("@/lib/parse-diary-file");
                  const parsedPages = await parseDocxHtmlToDiaries(htmlResult.value, selectedClass);
                  if (parsedPages && parsedPages.length > 0) {
                    matchedDoc.structuredData = parsedPages;
                    // Persist to Firestore asynchronously
                    const dRef = doc(db, "teacher_diaries", selectedClass, selectedMedium, matchedDoc.id);
                    setDoc(dRef, { structuredData: parsedPages }, { merge: true }).catch(() => {});
                  }
                }
              }
            } catch (err) {
              console.error("Error auto-parsing master DOCX for range:", err);
            }
          }
        }

        setRangeMasterRecord(matchedDoc);
      } catch (e) {
        console.error("Error fetching range master record:", e);
      } finally {
        setLoadingRangeMaster(false);
      }
    }

    fetchRangeMasterRecord();
  }, [selectedClass, selectedMedium, selectedMonth, currentTabId]);

  const isoDate = activeDate ? format(activeDate, "yyyy-MM-dd") : "";

  useEffect(() => {
    if (!isoDate) {
      setSpecialRemarks("");
      if (specialRemarksRef.current) specialRemarksRef.current.innerText = "";
      return;
    }
    let stored = todayDiary?.specialRemarks || "";
    if (!stored) {
      try {
        stored =
          localStorage.getItem(`special_remarks_${selectedClass}_${selectedMedium}_${isoDate}`) ||
          localStorage.getItem(`special_remarks_${isoDate}`) ||
          "";
      } catch (e) {}
    }
    setSpecialRemarks(stored);
    if (specialRemarksRef.current && document.activeElement !== specialRemarksRef.current) {
      specialRemarksRef.current.innerText = stored;
    }
  }, [isoDate, selectedClass, selectedMedium, todayDiary?.specialRemarks]);
  const displayFormattedDate = activeDate ? format(activeDate, "eeee, dd MMMM yyyy") : "...";
  const isToday = activeDate ? format(new Date(), "yyyy-MM-dd") === isoDate : false;

  const activeTabMasterRecord = React.useMemo(() => {
    const targetCategory = getTabCategory(currentTabId);
    if (rangeMasterRecord) {
      const recCategory = getTabCategory(rangeMasterRecord.week || rangeMasterRecord.selectedWeek || rangeMasterRecord.range || "", rangeMasterRecord);
      if (recCategory === targetCategory || (Array.isArray(rangeMasterRecord.structuredData) && rangeMasterRecord.structuredData.length > 1)) {
        return rangeMasterRecord;
      }
    }
    if (todayDiary) {
      const todayCat = getTabCategory((todayDiary as any).week || (todayDiary as any).selectedWeek || (todayDiary as any).range || "", todayDiary);
      if (todayCat === targetCategory || !(todayDiary as any).week) {
        const fallbackStructured = (todayDiary as any)?.structuredData || (todayDiary.periods && todayDiary.periods.length > 0 ? [{
          date: isoDate,
          displayDate: todayDiary.displayDate,
          day: todayDiary.day,
          thought: todayDiary.thought,
          periods: todayDiary.periods,
          school: activeProfile.schoolName,
          teacher: activeProfile.teacherName,
          std: selectedClass || activeProfile.className,
          year: activeProfile.academicYear,
        }] : []);

        return {
          id: (todayDiary as any)?.id || isoDate,
          diaryDate: isoDate,
          fileName: (todayDiary as any)?.fileName || "Teaching_Diary.docx",
          pageUrl: (todayDiary as any)?.pageUrl || "",
          className: selectedClass,
          medium: selectedMedium,
          structuredData: fallbackStructured,
          week: (todayDiary as any)?.week || currentTabId,
          month: (todayDiary as any)?.month || selectedMonth,
        };
      }
    }
    return null;
  }, [rangeMasterRecord, todayDiary, currentTabId, isoDate, selectedClass, selectedMedium, activeProfile, selectedMonth]);

  const resolveThoughtForDate = async (
    dateIso: string,
    cls: string,
    med: string,
    existingThought?: string
  ): Promise<string> => {
    // 1. Prioritize existingThought from the matched day page of the uploaded file
    const cleanedExisting = cleanThoughtText(existingThought);
    if (cleanedExisting && !cleanedExisting.includes("सुविचार उपलब्ध नाही") && !isDefaultFallbackThought(cleanedExisting)) {
      return cleanedExisting;
    }

    // 2. Check local storage for date-specific user-edited thought
    const localThought = cleanThoughtText(
      localStorage.getItem(`suvichar_${cls}_${med}_${dateIso}`) ||
      localStorage.getItem(`suvichar_${dateIso}`)
    );
    if (localThought && !localThought.includes("सुविचार उपलब्ध नाही") && !isDefaultFallbackThought(localThought)) {
      return localThought;
    }

    // 3. Check teaching_diaries doc for specific dateIso
    try {
      const tdDocId = `${cls}_${med}_${dateIso}`;
      const tdSnap = await getDoc(doc(db, "teaching_diaries", tdDocId));
      if (tdSnap.exists()) {
        const tData = tdSnap.data();
        const tThought = cleanThoughtText(tData.thought || tData.suvichar);
        if (tThought && !tThought.includes("सुविचार उपलब्ध नाही") && !isDefaultFallbackThought(tThought)) {
          return tThought;
        }
      }
    } catch (e) {}

    // 4. Check teacher_diaries master docs with structuredData for matching date (via shared cache)
    try {
      const docs = await getCachedTeacherDiariesDocs(cls, med);
      const targetMonthStr = dateIso.split("-")[1];
      const targetCat = getTabCategory(currentTabId);
      for (const dSnap of docs) {
        const dData = dSnap.data();
        if (!isDocMatchingMonth(dData, targetMonthStr)) continue;
        const dCat = getTabCategory(dData.week || dData.selectedWeek || dData.range || "", dData);
        if (dCat !== targetCat) continue;

        if (dData.structuredData && Array.isArray(dData.structuredData)) {
          const match = findMatchingEntryForDate(dData.structuredData, dateIso, currentTabId);
          if (match) {
            const sThought = cleanThoughtText(match.thought || match.suvichar);
            if (sThought && !sThought.includes("सुविचार उपलब्ध नाही") && !isDefaultFallbackThought(sThought)) {
              return sThought;
            }
          }
        }
      }
    } catch (e) {}

    // 5. Check daily_paripath_archive for dateIso
    try {
      const paripathSnap = await getDoc(doc(db, "daily_paripath_archive", dateIso));
      if (paripathSnap.exists()) {
        const pData = paripathSnap.data();
        const pThought = cleanThoughtText(pData.suvichar || pData.thought || pData.thoughtOfTheDay);
        if (pThought && !pThought.includes("सुविचार उपलब्ध नाही") && !isDefaultFallbackThought(pThought)) {
          return pThought;
        }
      }
    } catch (e) {}

    return cleanedExisting || "";
  };

  useEffect(() => {
    let active = true;
    async function fetchDiaryForDate() {
      if (!isoDate) return; // not yet initialized client-side
      setLoading(true);

      // Sunday Check: Government schools are closed on Sunday, do NOT fetch or display Sunday data.
      if (activeDate && activeDate.getDay() === 0) {
        setTodayDiary(null);
        setLoading(false);
        return;
      }

      // Admin Custom Holiday Check: If Admin declared a custom holiday for this date, show holiday + reason
      const matchedCustomHoliday = findHolidayForDate(
        customHolidays,
        isoDate,
        selectedClass,
        selectedMedium
      );
      if (matchedCustomHoliday) {
        setTodayDiary({
          date: isoDate,
          displayDate: displayFormattedDate,
          day: getMarathiDayName(isoDate),
          thought: "",
          dinvishesh: "",
          className: selectedClass,
          medium: selectedMedium,
          isHoliday: true,
          holidayReason: matchedCustomHoliday.reason,
          periods: [],
        });
        setLoading(false);
        return;
      }

      // Fast path: check per-day sessionStorage cache (0ms repeat load)
      const dayCacheKey = `sgk_diary_day_v1_${selectedClass}_${selectedMedium}_${isoDate}_${currentTabId}`;
      const DAY_CACHE_TTL = 5 * 60 * 1000;
      try {
        const rawCached = sessionStorage.getItem(dayCacheKey);
        if (rawCached) {
          const parsedCached = JSON.parse(rawCached);
          if (parsedCached?.ts && Date.now() - parsedCached.ts < DAY_CACHE_TTL && parsedCached.data) {
            setTodayDiary(parsedCached.data);
            setLoading(false);
            return;
          }
        }
      } catch {}

      const saveDayCache = (data: any) => {
        try {
          sessionStorage.setItem(dayCacheKey, JSON.stringify({ data, ts: Date.now() }));
        } catch {}
      };

      const hydrateThoughtInBackground = (existingThought: string) => {
        resolveThoughtForDate(isoDate, selectedClass, selectedMedium, existingThought)
          .then((resolved) => {
            if (!active || !resolved || resolved === existingThought) return;
            setTodayDiary((prev: any) => (prev ? { ...prev, thought: resolved } : prev));
          })
          .catch(() => {});
      };

      if (loadingRangeMaster) {
        return;
      }

      try {
        const targetMonthStr = isoDate.split("-")[1]; // e.g. "08" for August, "06" for June

        const targetCategory = getTabCategory(currentTabId);

        // 1. Check rangeMasterRecord FIRST (the master doc loaded for the current tab e.g. 1to10, 11to20, 21to30)
        if (rangeMasterRecord && getTabCategory(rangeMasterRecord.week, rangeMasterRecord) === targetCategory) {
          const match = (rangeMasterRecord.structuredData && Array.isArray(rangeMasterRecord.structuredData))
            ? findMatchingEntryForDate(rangeMasterRecord.structuredData, isoDate, currentTabId)
            : null;

          const hasStructuredEntries = Boolean(rangeMasterRecord.structuredData && Array.isArray(rangeMasterRecord.structuredData) && rangeMasterRecord.structuredData.length > 0);
          let periodList: PeriodItem[] = match && match.periods && Array.isArray(match.periods) ? match.periods : [];
          if (periodList.length === 0 && !hasStructuredEntries && rangeMasterRecord.periods) {
            periodList = extractSingleDayPeriods(rangeMasterRecord.periods, isoDate, activeDate, currentTabId);
          }

          const rawPageUrl = rangeMasterRecord.pageUrl || rangeMasterRecord.pageURL || rangeMasterRecord.masterPdfUrl || rangeMasterRecord.pdfUrl || "";
          const initialThought = cleanThoughtText((match ? match.thought : "") || rangeMasterRecord.thought);

          if (hasStructuredEntries && !match && periodList.length === 0) {
            setTodayDiary(null);
            setLoading(false);
            return;
          }

          if (rawPageUrl || periodList.length > 0 || match) {
            const immediateDiary = {
              id: rangeMasterRecord.id,
              date: isoDate,
              displayDate: displayFormattedDate,
              day: (match ? match.day : "") || getMarathiDayName(isoDate),
              thought: initialThought,
              dinvishesh: (match ? match.dinvishesh : "") || rangeMasterRecord.dinvishesh || "",
              className: selectedClass,
              medium: selectedMedium,
              periods: periodList,
              pageUrl: rawPageUrl,
              fileName: rangeMasterRecord.fileName || "Teaching_Diary.pdf",
              uploadedAt: rangeMasterRecord.uploadedAt || Date.now(),
              structuredData: rangeMasterRecord.structuredData,
            } as any;
            setTodayDiary(immediateDiary);
            setLoading(false);
            saveDayCache(immediateDiary);

            // Resolve any extra thought/suvichar and logged-in user edits in background (non-blocking)
            hydrateThoughtInBackground(initialThought);
            if (user) {
              const userSingleDocId = `${selectedClass}_${selectedMedium}_${isoDate}`;
              getDoc(doc(db, "teaching_diaries", userSingleDocId))
                .then((userSingleSnap) => {
                  if (!active || !userSingleSnap.exists()) return;
                  const uData = userSingleSnap.data();
                  if (uData.isUserEdited && uData.periods && Array.isArray(uData.periods) && uData.periods.length > 0) {
                    setTodayDiary((prev: any) => (prev ? { ...prev, periods: uData.periods } : prev));
                  }
                })
                .catch(() => {});
            }
            return;
          }
        }

        // 2 & 3. Fetch single-day docs in parallel instead of sequentially
        const docId = `${selectedClass}_${selectedMedium}_${isoDate}`;
        const docRef = doc(db, "teaching_diaries", docId);
        const altRef = doc(db, "teacher_diaries", selectedClass, selectedMedium, isoDate);
        const [docSnap, altSnap] = await Promise.all([getDoc(docRef), getDoc(altRef)]);

        if (docSnap.exists()) {
          const data = docSnap.data() as DailyDiary;
          const dataCategory = getTabCategory((data as any).week, data);
          const dataMonth = data.date ? data.date.split("-")[1] : (data.displayDate ? data.displayDate.split("-")[1] : targetMonthStr);
          
          if ((!dataMonth || dataMonth === targetMonthStr) && dataCategory === targetCategory) {
            const initialThought = cleanThoughtText(data.thought || (data as any).suvichar);
            data.thought = initialThought;
            const rawPageUrl = data.pageUrl || (data as any).pageURL || (data as any).masterPdfUrl || (data as any).pdfUrl || "";
            let activePeriods = data.periods || [];
            const singleDayPeriods = extractSingleDayPeriods(activePeriods, isoDate, activeDate, currentTabId);
            const immediateDiary = { ...data, pageUrl: rawPageUrl || data.pageUrl, periods: singleDayPeriods };
            setTodayDiary(immediateDiary);
            setLoading(false);
            saveDayCache(immediateDiary);
            hydrateThoughtInBackground(initialThought);
            return;
          }
        }

        // 3. Fallback check teacher_diaries collection (already fetched in parallel above)
        if (altSnap.exists()) {
          const altData = altSnap.data();
          const altDate = altData.diaryDate || altData.date || isoDate;
          const altMonth = altData.month || (altDate ? altDate.split("-")[1] : targetMonthStr);
          const altCategory = getTabCategory(altData.week, altData);

          if ((!altMonth || altMonth === targetMonthStr) && altCategory === targetCategory) {
            const rawPageUrl = altData.pageUrl || altData.pageURL || altData.masterPdfUrl || altData.pdfUrl || (altData.parsedContent ? altData.parsedContent.pageUrl || altData.parsedContent.masterPdfUrl : "");
            const parsed = altData.parsedContent || altData;
            
            let periodList: PeriodItem[] = [];
            if (parsed.periods && Array.isArray(parsed.periods) && parsed.periods.length > 0) {
              periodList = parsed.periods;
            } else if (altData.periods && Array.isArray(altData.periods) && altData.periods.length > 0) {
              periodList = altData.periods;
            } else if (parsed.subject || parsed.topic) {
              periodList = [{
                period: parsed.period || "1",
                subject: parsed.subject || "-",
                topic: parsed.topic || "-",
                experience: parsed.experience || "-",
                tools: parsed.tools || "-",
                outcome: parsed.outcome || "-",
              }];
            }

            const singleDayPeriods = extractSingleDayPeriods(periodList, isoDate, activeDate, currentTabId);
            const initialThought = cleanThoughtText(parsed.thought || altData.thought);

            const immediateDiary = {
              date: isoDate,
              displayDate: displayFormattedDate,
              day: parsed.day || altData.day || getMarathiDayName(isoDate),
              thought: initialThought,
              dinvishesh: parsed.dinvishesh || altData.dinvishesh || "",
              className: selectedClass,
              medium: selectedMedium,
              periods: singleDayPeriods,
              pageUrl: rawPageUrl,
              fileName: altData.fileName || parsed.fileName || "Teaching_Diary.pdf",
              uploadedAt: altData.uploadedAt || Date.now(),
              structuredData: altData.structuredData,
            } as any;
            setTodayDiary(immediateDiary);
            setLoading(false);
            saveDayCache(immediateDiary);
            hydrateThoughtInBackground(initialThought);
            return;
          }
        }

        // 4. Fallback: Search cached records in teacher_diaries for selectedClass & selectedMedium
        const cachedDocs = await getCachedTeacherDiariesDocs(selectedClass, selectedMedium);
        
        let masterDoc: any = null;
        let matchedEntryFromList: any = null;

        cachedDocs.forEach((dSnap) => {
          const data = dSnap.data();
          if (!isDocMatchingMonth(data, targetMonthStr)) return;
          const docCategory = getTabCategory(data.week || data.selectedWeek || data.range || "", data);
          const targetCategory = getTabCategory(currentTabId);
          const matchesTab = docCategory === targetCategory;

          if (matchesTab && data.structuredData && Array.isArray(data.structuredData)) {
            const entry = findMatchingEntryForDate(data.structuredData, isoDate, currentTabId);
            if (entry) {
              masterDoc = { id: dSnap.id, ...data };
              matchedEntryFromList = entry;
            }
          }
        });

        if (masterDoc && matchedEntryFromList) {
          const periodList: PeriodItem[] = matchedEntryFromList.periods || [];
          const rawPageUrl = masterDoc.pageUrl || masterDoc.pageURL || masterDoc.masterPdfUrl || masterDoc.pdfUrl || "";

          const resolvedThought = await resolveThoughtForDate(
            isoDate,
            selectedClass,
            selectedMedium,
            matchedEntryFromList.thought || masterDoc.thought
          );

          setTodayDiary({
            id: masterDoc.id,
            date: isoDate,
            displayDate: displayFormattedDate,
            day: matchedEntryFromList.day || getMarathiDayName(isoDate),
            thought: resolvedThought,
            dinvishesh: matchedEntryFromList.dinvishesh || masterDoc.dinvishesh || "",
            className: selectedClass,
            medium: selectedMedium,
            periods: periodList,
            pageUrl: rawPageUrl,
            fileName: masterDoc.fileName || "Teaching_Diary.pdf",
            uploadedAt: masterDoc.uploadedAt || Date.now(),
            structuredData: masterDoc.structuredData,
          } as any);
          setLoading(false);
          return;
        }

        // 5. Fallback thought if available
        const fallbackThought = await resolveThoughtForDate(isoDate, selectedClass, selectedMedium, "");
        if (fallbackThought) {
          setTodayDiary({
            date: isoDate,
            displayDate: displayFormattedDate,
            day: getMarathiDayName(isoDate),
            thought: fallbackThought,
            dinvishesh: "",
            className: selectedClass,
            medium: selectedMedium,
            periods: [],
            pageUrl: "",
            fileName: "Teaching_Diary.pdf",
            uploadedAt: Date.now(),
          } as any);
          setLoading(false);
          return;
        }

        // If no document exists for this date/month, return null (shows "No Teaching Diary Found")
        setTodayDiary(null);
      } catch (err) {
        console.error("Failed to load teaching diary:", err);
        setTodayDiary(null);
      } finally {
        setLoading(false);
      }
    }

    fetchDiaryForDate();
  }, [selectedClass, selectedMedium, isoDate, rangeMasterRecord, loadingRangeMaster, currentTabId, customHolidays]);

  const handlePrevDay = () => setActiveDate((prev) => subDays(prev ?? new Date(), 1));
  const handleNextDay = () => setActiveDate((prev) => addDays(prev ?? new Date(), 1));
  const handleResetToday = () => setActiveDate(new Date());

  const handlePeriodChange = (periodIdx: number, field: keyof PeriodItem, value: string) => {
    if (!todayDiary) return;
    const updatedPeriods = [...todayDiary.periods];
    updatedPeriods[periodIdx] = {
      ...updatedPeriods[periodIdx],
      [field]: value,
    };
    setTodayDiary({
      ...todayDiary,
      periods: updatedPeriods,
    });
  };

  const handleThoughtChange = (newThought: string) => {
    if (!todayDiary) return;
    const cleaned = cleanThoughtText(newThought);
    setTodayDiary({
      ...todayDiary,
      thought: cleaned,
    });
    if (isoDate) {
      try {
        localStorage.setItem(`suvichar_${selectedClass}_${selectedMedium}_${isoDate}`, cleaned);
        localStorage.setItem(`suvichar_${isoDate}`, cleaned);
      } catch (e) {}

      try {
        const tdDocId = `${selectedClass}_${selectedMedium}_${isoDate}`;
        const tdDocRef = doc(db, "teaching_diaries", tdDocId);
        setDoc(tdDocRef, {
          className: selectedClass,
          medium: selectedMedium,
          date: isoDate,
          thought: cleaned,
          updatedAt: Date.now(),
        }, { merge: true });
      } catch (e) {}

      try {
        const teacherDocRef = doc(db, "teacher_diaries", selectedClass, selectedMedium, isoDate);
        setDoc(teacherDocRef, {
          thought: cleaned,
          updatedAt: Date.now(),
        }, { merge: true });
      } catch (e) {}
    }
  };

  const handleSpecialRemarksChange = (newRemarks: string) => {
    const cleaned = newRemarks.trim();
    setSpecialRemarks(cleaned);
    if (todayDiary) {
      setTodayDiary({
        ...todayDiary,
        specialRemarks: cleaned,
      });
    }
    if (isoDate) {
      try {
        localStorage.setItem(`special_remarks_${selectedClass}_${selectedMedium}_${isoDate}`, cleaned);
        localStorage.setItem(`special_remarks_${isoDate}`, cleaned);
      } catch (e) {}

      try {
        const tdDocId = `${selectedClass}_${selectedMedium}_${isoDate}`;
        const tdDocRef = doc(db, "teaching_diaries", tdDocId);
        setDoc(tdDocRef, {
          className: selectedClass,
          medium: selectedMedium,
          date: isoDate,
          specialRemarks: cleaned,
          updatedAt: Date.now(),
        }, { merge: true });
      } catch (e) {}

      try {
        const teacherDocRef = doc(db, "teacher_diaries", selectedClass, selectedMedium, isoDate);
        setDoc(teacherDocRef, {
          specialRemarks: cleaned,
          updatedAt: Date.now(),
        }, { merge: true });
      } catch (e) {}
    }
  };

  const handleProfileChange = (field: string, value: string) => {
    const updated = { ...localProfile, [field]: value };
    setLocalProfile(updated);
    try {
      const userEmail = (user?.email || profile?.email || "").toLowerCase().trim();
      const userKey = userEmail ? `teaching_diary_school_profile_${userEmail}` : null;
      if (userKey) localStorage.setItem(userKey, JSON.stringify(updated));
      localStorage.setItem("teaching_diary_school_profile", JSON.stringify(updated));
    } catch (e) {
      console.error("Error saving local profile:", e);
    }
  };

  const cleanFirestoreData = (data: any): any => {
    if (data === undefined || data === null) return "";
    return JSON.parse(
      JSON.stringify(data, (_key, value) => (value === undefined ? "" : value))
    );
  };

  const handleSaveChanges = async () => {
    if (!todayDiary || !isoDate) return;
    setIsSaving(true);
    try {
      // 1. Save to primary teaching_diaries collection
      const tdDocId = `${selectedClass}_${selectedMedium}_${isoDate}`;
      const tdDocRef = doc(db, "teaching_diaries", tdDocId);
      const tdPayload = cleanFirestoreData({
        className: selectedClass,
        medium: selectedMedium,
        date: isoDate,
        displayDate: todayDiary.displayDate || displayFormattedDate,
        day: todayDiary.day || "",
        thought: todayDiary.thought || "",
        periods: todayDiary.periods || [],
        updatedAt: Date.now(),
      });
      await setDoc(tdDocRef, tdPayload, { merge: true });

      // 2. Save to teacher_diaries collection under class & medium subcollection
      const targetDocId = (todayDiary as any)?.id || isoDate;
      const mainDocRef = doc(db, "teacher_diaries", selectedClass, selectedMedium, targetDocId);
      const mainPayload = cleanFirestoreData({
        className: selectedClass,
        medium: selectedMedium,
        diaryDate: isoDate,
        date: isoDate,
        displayDate: todayDiary.displayDate || displayFormattedDate,
        day: todayDiary.day || "",
        thought: todayDiary.thought || "",
        periods: todayDiary.periods || [],
        parsedContent: {
          day: todayDiary.day || "",
          thought: todayDiary.thought || "",
          periods: todayDiary.periods || [],
        },
        updatedAt: Date.now(),
      });
      await setDoc(mainDocRef, mainPayload, { merge: true });

      // Save to localStorage instantly
      try {
        localStorage.setItem(`suvichar_${selectedClass}_${selectedMedium}_${isoDate}`, todayDiary.thought || "");
        localStorage.setItem(`suvichar_${isoDate}`, todayDiary.thought || "");
      } catch (e) {}

      try {
        const userEmail = (user?.email || profile?.email || "").toLowerCase().trim();
        const userKey = userEmail ? `teaching_diary_school_profile_${userEmail}` : null;
        if (userKey) localStorage.setItem(userKey, JSON.stringify(activeProfile));
        localStorage.setItem("teaching_diary_school_profile", JSON.stringify(activeProfile));
      } catch (e) {
        console.error("Profile save error:", e);
      }

      toast.success("✅ टाचण मधील बदल व सुविचार यशस्वीरित्या सेव्ह झाले!");
    } catch (err: any) {
      console.error("Failed to save changes:", err);
      toast.error("बदल सेव्ह करताना अडचण आली: " + (err.message || err));
    } finally {
      setIsSaving(false);
    }
  };

  // ── Build the printable HTML content for A4 PDF (Matching Screenshot 1) ─────
  const buildPrintableHTMLInner = () => {
    if (!todayDiary || !activeDate) return "";
    const colWidths = ["8%", "9%", "13%", "33%", "19%", "9%", "9%"];
    const isDash = (v: any) => {
      const s = String(v ?? "").trim();
      return !s || s === "-" || s === "--" || s === "—";
    };
    const isDenseDay = todayDiary.periods.length > 6;
    const rowFontSize = isDenseDay ? "10px" : "11.5px";
    const rowSmallFontSize = isDenseDay ? "9.5px" : "11px";
    const rowPad = isDenseDay ? "2.5px 3px" : "4px 4px";
    const rowWidePad = isDenseDay ? "2.5px 4px" : "4px 5px";
    const rowLineHeight = isDenseDay ? "1.18" : "1.26";
    const rows = todayDiary.periods
      .map(
        (item, rIdx) =>
          `<tr style="background:${rIdx % 2 === 0 ? "#ffffff" : "#f8fafc"};">
            <td style="box-sizing:border-box;width:${colWidths[0]};text-align:center;font-weight:900;color:#000000;font-size:${rowFontSize};padding:${rowPad};border:1.5px solid #334155;vertical-align:middle;line-height:${rowLineHeight};word-wrap:break-word;overflow-wrap:break-word;word-break:normal;white-space:normal;">
              <div style="color:#000000;font-weight:900;line-height:1.15;margin-bottom:1px;">${item.period}</div>
              <div style="color:#000000;font-weight:900;line-height:1.15;">${item.subject || "-"}</div>
            </td>
            <td style="box-sizing:border-box;width:${colWidths[1]};text-align:${isDash(item.topic) ? "center" : "left"};font-weight:800;color:#000000;font-size:${rowFontSize};padding:${rowPad};border:1.5px solid #334155;vertical-align:middle;line-height:${rowLineHeight};word-wrap:break-word;overflow-wrap:break-word;word-break:normal;white-space:normal;">${item.topic || "-"}</td>
            <td style="box-sizing:border-box;width:${colWidths[2]};text-align:${isDash(item.subtopic) ? "center" : "left"};font-weight:800;color:#000000;font-size:${rowFontSize};padding:${rowPad};border:1.5px solid #334155;vertical-align:middle;line-height:${rowLineHeight};word-wrap:break-word;overflow-wrap:break-word;word-break:normal;white-space:normal;">${item.subtopic || "-"}</td>
            <td style="box-sizing:border-box;width:${colWidths[3]};text-align:${isDash(item.outcome) ? "center" : "left"};color:#000000;font-weight:800;font-size:${rowFontSize};padding:${rowWidePad};border:1.5px solid #334155;vertical-align:middle;line-height:${rowLineHeight};word-wrap:break-word;overflow-wrap:break-word;word-break:normal;white-space:normal;">${item.outcome || "-"}</td>
            <td style="box-sizing:border-box;width:${colWidths[4]};text-align:${isDash(item.experience) ? "center" : "left"};color:#000000;font-weight:700;font-size:${rowFontSize};padding:${rowWidePad};border:1.5px solid #334155;vertical-align:middle;line-height:${rowLineHeight};word-wrap:break-word;overflow-wrap:break-word;word-break:normal;white-space:normal;">${item.experience || "-"}</td>
            <td style="box-sizing:border-box;width:${colWidths[5]};text-align:center;color:#000000;font-weight:700;font-size:${rowSmallFontSize};padding:${rowPad};border:1.5px solid #334155;vertical-align:middle;line-height:${rowLineHeight};word-wrap:break-word;overflow-wrap:break-word;word-break:normal;white-space:normal;">${item.tools || "-"}</td>
            <td style="box-sizing:border-box;width:${colWidths[6]};text-align:center;color:#000000;font-weight:700;font-size:${rowSmallFontSize};padding:${rowPad};border:1.5px solid #334155;vertical-align:middle;line-height:${rowLineHeight};word-wrap:break-word;overflow-wrap:break-word;word-break:normal;white-space:normal;">${item.materials || "-"}</td>
          </tr>`
      )
      .join("");

    const rawDateStr = todayDiary.displayDate || (activeDate ? format(activeDate, "d/M/yyyy") : "-");
    const displayDateVal = rawDateStr !== "-" ? formatMarathiDate(rawDateStr) : "-";
    const dayVal = toMarathiDayName(
      todayDiary.day && todayDiary.day !== "-" ? todayDiary.day : (activeDate ? ["रविवार", "सोमवार", "मंगळवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"][activeDate.getDay()] : "-"),
      rawDateStr
    );
    const teacherVal = toMarathiDigits(activeProfile.teacherName || "—");
    const schoolVal = toMarathiDigits(activeProfile.schoolName || "—");
    const classVal = toMarathiClassName(selectedClass || todayDiary.className || activeProfile.className);
    const yearVal = toMarathiDigits(activeProfile.academicYear || "2026-27");

    return `
    <div class="pdf-day-page" style="width: 794px; height: 1116px; box-sizing: border-box; padding: 36px 20px; background: #ffffff; overflow: hidden; position: relative;">
      <div class="pdf-day-inner" style="width: 754px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; min-height: 1040px;">
        <div>
          <div style="text-align: center; margin-bottom: 6px;">
            <h1 style="font-size: 20px; font-weight: 900; color: #0f172a; letter-spacing: 0.5px; margin: 0;">दैनंदिन पाठ टाचण</h1>
          </div>

          <!-- 3x2 Header Box -->
          <table style="width: 100%; border-collapse: collapse; border: 1.5px solid #334155; border-radius: 6px; margin-bottom: 6px; background: #ffffff;">
            <tr>
              <td style="width: 33.33%; padding: 4px 8px; border-bottom: 1px solid #cbd5e1; border-right: 1px solid #cbd5e1; vertical-align: middle; text-align: center;">
                <div style="font-size: 11.5px; font-weight: 900; color: #1e293b;">दिनांक</div>
                <div style="font-size: 13px; font-weight: 900; color: #0f172a; margin-top: 1px;">${displayDateVal}</div>
              </td>
              <td style="width: 33.33%; padding: 4px 8px; border-bottom: 1px solid #cbd5e1; border-right: 1px solid #cbd5e1; vertical-align: middle; text-align: center;">
                <div style="font-size: 11.5px; font-weight: 900; color: #1e293b;">वार</div>
                <div style="font-size: 13px; font-weight: 900; color: #0f172a; margin-top: 1px;">${dayVal}</div>
              </td>
              <td style="width: 33.33%; padding: 4px 8px; border-bottom: 1px solid #cbd5e1; vertical-align: middle; text-align: center;">
                <div style="font-size: 11.5px; font-weight: 900; color: #1e293b;">वर्गशिक्षक</div>
                <div style="font-size: 13px; font-weight: 900; color: #0f172a; margin-top: 1px;">${teacherVal}</div>
              </td>
            </tr>
            <tr>
              <td style="width: 33.33%; padding: 4px 8px; border-right: 1px solid #cbd5e1; vertical-align: middle; text-align: center;">
                <div style="font-size: 11.5px; font-weight: 900; color: #1e293b;">शाळा</div>
                <div style="font-size: 13px; font-weight: 900; color: #0f172a; margin-top: 1px;">${schoolVal}</div>
              </td>
              <td style="width: 33.33%; padding: 4px 8px; border-right: 1px solid #cbd5e1; vertical-align: middle; text-align: center;">
                <div style="font-size: 11.5px; font-weight: 900; color: #1e293b;">इयत्ता</div>
                <div style="font-size: 13px; font-weight: 900; color: #0f172a; margin-top: 1px;">${classVal}</div>
              </td>
              <td style="width: 33.33%; padding: 4px 8px; vertical-align: middle; text-align: center;">
                <div style="font-size: 11.5px; font-weight: 900; color: #1e293b;">सन</div>
                <div style="font-size: 13px; font-weight: 900; color: #0f172a; margin-top: 1px;">${yearVal}</div>
              </td>
            </tr>
          </table>

          <!-- Suvichar Box -->
          ${cleanThoughtText(todayDiary.thought) ? `<div style="background: #fffbeb; border: 1.5px solid #fcd34d; border-radius: 6px; padding: 4px 8px; margin-bottom: 6px; font-size: 12px; color: #000000; text-align: center;">
            <strong style="font-weight: 900; color: #000000;">आजचा सुविचार :</strong> <strong style="font-weight: 900; color: #000000;">"${cleanThoughtText(todayDiary.thought)}"</strong>
          </div>` : ''}

          <!-- Main Table -->
          <table class="main-diary-table" style="width: 100%; border-collapse: collapse; table-layout: fixed; border: 1.5px solid #475569; margin-bottom: 6px; background: #ffffff;">
            <thead>
              <tr>
                <th style="box-sizing:border-box;width:${colWidths[0]}; background-color:#e2e8f0 !important; color:#0f172a !important; padding:6px 3px; text-align:center; font-size:12px; font-weight:700; border:1.5px solid #475569; line-height:1.22; word-wrap:break-word; overflow-wrap:break-word; white-space:normal;">तासिका/ विषय</th>
                <th style="box-sizing:border-box;width:${colWidths[1]}; background-color:#e2e8f0 !important; color:#0f172a !important; padding:6px 3px; text-align:center; font-size:12px; font-weight:700; border:1.5px solid #475569; line-height:1.22; word-wrap:break-word; overflow-wrap:break-word; white-space:normal;">पाठ / घटक</th>
                <th style="box-sizing:border-box;width:${colWidths[2]}; background-color:#e2e8f0 !important; color:#0f172a !important; padding:6px 3px; text-align:center; font-size:12px; font-weight:700; border:1.5px solid #475569; line-height:1.22; word-wrap:break-word; overflow-wrap:break-word; white-space:normal;">अध्ययन मुद्दा</th>
                <th style="box-sizing:border-box;width:${colWidths[3]}; background-color:#e2e8f0 !important; color:#0f172a !important; padding:6px 3px; text-align:center; font-size:12px; font-weight:700; border:1.5px solid #475569; line-height:1.22; word-wrap:break-word; overflow-wrap:break-word; white-space:normal;">अध्ययन निष्पत्ती</th>
                <th style="box-sizing:border-box;width:${colWidths[4]}; background-color:#e2e8f0 !important; color:#0f172a !important; padding:6px 3px; text-align:center; font-size:12px; font-weight:700; border:1.5px solid #475569; line-height:1.22; word-wrap:break-word; overflow-wrap:break-word; white-space:normal;">अध्ययन अनुभवाचे स्वरूप</th>
                <th style="box-sizing:border-box;width:${colWidths[5]}; background-color:#e2e8f0 !important; color:#0f172a !important; padding:6px 3px; text-align:center; font-size:12px; font-weight:700; border:1.5px solid #475569; line-height:1.22; word-wrap:break-word; overflow-wrap:break-word; white-space:normal;">साधन तंत्रे</th>
                <th style="box-sizing:border-box;width:${colWidths[6]}; background-color:#e2e8f0 !important; color:#0f172a !important; padding:6px 3px; text-align:center; font-size:12px; font-weight:700; border:1.5px solid #475569; line-height:1.22; word-wrap:break-word; overflow-wrap:break-word; white-space:normal;">शैक्षणिक साहित्य</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>

        <!-- Bottom Special Features & Signatures -->
        <div style="margin-top: 6px; shrink-0;">
          ${(() => {
            const rawRemarks = (
              specialRemarksRef.current?.innerText ??
              todayDiary.specialRemarks ??
              specialRemarks ??
              ""
            ).trim();
            if (!rawRemarks) {
              return `<div style="display: flex; align-items: flex-end; gap: 6px; margin-bottom: 4px; width: 100%;">
                <span style="font-size: 11px; font-weight: 900; color: #0f172a; white-space: nowrap; line-height: 1.2; flex-shrink: 0;">दिवसभरातील वैशिष्टपूर्ण बाबी:</span>
                <div style="flex: 1; border-bottom: 1px dashed #cbd5e1; height: 12px;"></div>
              </div>`;
            }
            const safeRemarks = rawRemarks
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;");
            const len = safeRemarks.length;
            const fontSize = len > 95 ? "8.5px" : len > 70 ? "9.5px" : len > 45 ? "10.5px" : "11px";
            return `<div style="display: flex; align-items: baseline; gap: 6px; margin-bottom: 4px; border-bottom: 1px dashed #cbd5e1; padding-bottom: 2px; width: 100%; overflow: hidden;">
              <span style="font-size: 11px; font-weight: 900; color: #0f172a; white-space: nowrap; line-height: 1.2; flex-shrink: 0;">दिवसभरातील वैशिष्टपूर्ण बाबी:</span>
              <span style="font-size: ${fontSize}; font-weight: 700; color: #0f172a; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1;">${safeRemarks}</span>
            </div>`;
          })()}
          
          <table style="width: 100%; border: none; margin-top: 12px; background: transparent;">
            <tr>
              <td style="text-align: left; font-size: 12px; font-weight: 900; color: #0f172a; border: none; padding: 0 6px;">वर्गशिक्षक स्वाक्षरी</td>
              <td style="text-align: right; font-size: 12px; font-weight: 900; color: #0f172a; border: none; padding: 0 6px;">मुख्याध्यापक स्वाक्षरी</td>
            </tr>
          </table>
        </div>
      </div>
    </div>`;
  };

  const buildPrintableHTML = () => {
    if (!todayDiary || !activeDate) return "";
    const pdfTitle = formatTachanPdfBaseName(
      selectedClass || todayDiary.className || activeProfile.className,
      activeDate || todayDiary.displayDate
    );
    return `<!DOCTYPE html>
<html lang="mr">
<head>
  <meta charset="UTF-8" />
  <title>${pdfTitle}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700;800;900&display=swap');
    
    @page {
      size: A4 portrait;
      margin: 10mm 8mm;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    
    body {
      font-family: 'Noto Sans Devanagari', Arial, sans-serif;
      background: #ffffff;
      color: #0f172a;
      padding: 6px 10px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    @media print {
      .pdf-day-page { width: 100% !important; height: auto !important; padding: 0 !important; }
      .pdf-day-inner { width: 100% !important; min-height: 0 !important; }
    }
  </style>
</head>
<body>
  ${buildPrintableHTMLInner()}
</body>
</html>`;
  };

  // ── Print & PDF Preview Handler ───────────────────────────────────────────
  const handlePrint = () => {
    if (!requirePdfProfileFields()) return;
    if (!todayDiary || !activeDate) return;
    const html = buildPrintableHTML();
    const printWindow = window.open("", "_blank", "width=950,height=750");
    if (!printWindow) return;
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  // ── Download Handler (Direct PDF File Download matching Screenshot 1) ──────
  const handleDownload = async () => {
    if (!requirePdfProfileFields()) return;
    if (!todayDiary || !activeDate) return;
    if (!hasFullAccess) {
      setShowPaymentModal(true);
      return;
    }
    const toastId = toast.loading("पीडीएफ फाईल जनरेट व डाऊनलोड होत आहे...");
    try {
      const html2pdfModule = await import("html2pdf.js");
      let html2pdfFn: any = html2pdfModule.default || html2pdfModule;
      if (html2pdfFn && html2pdfFn.default) html2pdfFn = html2pdfFn.default;
      if (typeof html2pdfFn !== "function" && typeof window !== "undefined" && typeof (window as any).html2pdf === "function") {
        html2pdfFn = (window as any).html2pdf;
      }

      const wrapper = document.createElement("div");
      wrapper.style.position = "fixed";
      wrapper.style.top = "0";
      wrapper.style.left = "-9999px";
      wrapper.style.width = "794px";
      wrapper.style.backgroundColor = "#ffffff";
      wrapper.style.overflow = "hidden";

      const container = document.createElement("div");
      container.style.width = "794px";
      container.style.boxSizing = "border-box";
      container.style.backgroundColor = "#ffffff";
      container.style.color = "#0f172a";
      container.style.fontFamily = "'Noto Sans Devanagari', sans-serif";
      container.innerHTML = buildPrintableHTMLInner();

      wrapper.appendChild(container);
      document.body.appendChild(wrapper);

      // Auto-fit & vertically fill single-day page onto 1 A4 page with safe print gaps
      const pageEl = container.querySelector<HTMLElement>(".pdf-day-page");
      if (pageEl) {
        fitPdfDayPageToA4(pageEl, 754, 1040);
      }

      if (document.fonts && document.fonts.ready) {
        try {
          await document.fonts.ready;
        } catch {}
      }

      const fileName = `${formatTachanPdfBaseName(
        selectedClass || todayDiary.className || activeProfile.className,
        activeDate || todayDiary.displayDate
      )}.pdf`;

      if (
        await tryDownloadServerPdf(container, {
          filename: fileName,
          landscape: false,
          marginMm: 0,
        })
      ) {
        if (document.body.contains(wrapper)) document.body.removeChild(wrapper);
        toast.dismiss(toastId);
        toast.success("✅ फाईल यशस्वीरित्या डाऊनलोड झाली!");
        return;
      }

      const pdfOptions = {
        margin: [0, 0, 0, 0],
        filename: fileName,
        image: { type: "png", quality: 1.0 },
        html2canvas: { scale: 3, useCORS: true, logging: false, backgroundColor: "#ffffff", windowWidth: 794 },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait", compress: true }
      };

      await html2pdfFn().set(pdfOptions).from(container).save();

      if (document.body.contains(wrapper)) document.body.removeChild(wrapper);
      toast.dismiss(toastId);
      toast.success("✅ फाईल यशस्वीरित्या डाऊनलोड झाली!");
    } catch (err: any) {
      console.error("Direct PDF download error:", err);
      toast.dismiss(toastId);
      handlePrint();
    }
  };

  const handleDeleteCurrentFile = async () => {
    if (!todayDiary || !selectedClass || !selectedMedium) return;
    const fileNameDisplay = (todayDiary as any).fileName || todayDiary.displayDate || "ही फाईल";
    if (!confirm(`तुम्हाला नक्की "${fileNameDisplay}" व तिच्या सर्व पाठ टाचण नोंदी डिलीट करायच्या आहेत का?`)) {
      return;
    }

    try {
      const batch = writeBatch(db);
      const targetUrl = todayDiary.pageUrl ? todayDiary.pageUrl.split("?")[0] : "";
      const targetFile = todayDiary.fileName || "";
      const urlsToDelete = new Set<string>();
      if (todayDiary.pageUrl) urlsToDelete.add(todayDiary.pageUrl);
      if ((todayDiary as any).masterPdfUrl) urlsToDelete.add((todayDiary as any).masterPdfUrl);

      // 1. Delete matching docs in teacher_diaries/{selectedClass}/{selectedMedium}
      const colRef = collection(db, "teacher_diaries", selectedClass, selectedMedium);
      const snap = await getDocs(colRef);

      snap.docs.forEach((dSnap) => {
        const data = dSnap.data();
        const rawUrl = data.pageUrl || data.masterPdfUrl || "";
        const docUrl = rawUrl ? rawUrl.split("?")[0] : "";

        if (
          (targetUrl && docUrl === targetUrl) ||
          (targetFile && data.fileName === targetFile) ||
          dSnap.id === isoDate
        ) {
          if (data.pageUrl) urlsToDelete.add(data.pageUrl);
          if (data.masterPdfUrl) urlsToDelete.add(data.masterPdfUrl);
          batch.delete(dSnap.ref);
        }
      });

      // 2. Delete matching docs in teaching_diaries
      const tdColRef = collection(db, "teaching_diaries");
      const tdSnap = await getDocs(tdColRef);
      const prefix = `${selectedClass}_${selectedMedium}_`;

      tdSnap.docs.forEach((dSnap) => {
        if (dSnap.id.startsWith(prefix)) {
          const data = dSnap.data();
          const rawUrl = data.pageUrl || data.masterPdfUrl || "";
          const docUrl = rawUrl ? rawUrl.split("?")[0] : "";

          if (
            (targetUrl && docUrl === targetUrl) ||
            (targetFile && data.fileName === targetFile) ||
            dSnap.id === `${selectedClass}_${selectedMedium}_${isoDate}`
          ) {
            if (data.pageUrl) urlsToDelete.add(data.pageUrl);
            if (data.masterPdfUrl) urlsToDelete.add(data.masterPdfUrl);
            batch.delete(dSnap.ref);
          }
        }
      });

      await batch.commit();

      if (urlsToDelete.size > 0) {
        const { deleteUploadedFile } = await import("@/lib/upload");
        await Promise.allSettled(
          Array.from(urlsToDelete).map((u) => deleteUploadedFile(u))
        );
      }

      toast.success(`✅ "${fileNameDisplay}" फाईल व तिच्या सर्व नोंदी यशस्वीरित्या डिलीट झाल्या!`);
      setTodayDiary(null);
    } catch (err: any) {
      console.error("Delete error:", err);
      toast.error("फाईल डिलीट करताना अडचण आली: " + (err.message || err));
    }
  };

  return (
    <div className="w-full max-w-full space-y-6" ref={printRef} suppressHydrationWarning>
      {/* ═══ 3 Date Range Tabs (1 to 10, 11 to 20, 21 to 30/31) & Quick Date Selector ═══ */}
      <div className="bg-white/95 backdrop-blur-md border-2 border-slate-200/90 p-3 sm:p-4 rounded-2xl sm:rounded-3xl shadow-md space-y-2.5">
        {((!isStudent && profile?.role !== "student") ||
          (todayDiary && !todayDiary.isHoliday)) && (
          <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-100 pb-3">
            {!isStudent && profile?.role !== "student" && (
              <button
                type="button"
                onClick={() => {
                  if (!hasFullAccess) setShowPaymentModal(true);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200/80 text-[11px] sm:text-xs font-bold transition-all text-left flex-wrap ${
                  !hasFullAccess ? "hover:bg-amber-100 cursor-pointer" : "cursor-default"
                }`}
              >
                <span className="text-emerald-700 font-black">✓ दैनंदिन पाठ टाचण पाहणे व पाहून लिहणे अगदी मोफत</span>
                <span className="text-slate-400">•</span>
                <span>
                  पूर्ण वर्षाचे टाचण PDF स्वरूपात download करण्यासाठी <strong className="text-orange-700">{price || 199} रुपये</strong> प्रती वर्ष
                </span>
              </button>
            )}
            <div className="flex items-center gap-2 flex-wrap ml-auto">
              {(todayDiary as any)?.pageUrl && !isStudent && profile?.role !== "student" && (
                <button
                  type="button"
                  onClick={handleDeleteCurrentFile}
                  className="p-2.5 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-rose-500/25 cursor-pointer active:scale-95"
                  title="फाईल डिलीट करा (Delete Uploaded File)"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
              {todayDiary && !todayDiary.isHoliday && (
                <>
                  <button
                    type="button"
                    onClick={handleSaveChanges}
                    disabled={isSaving}
                    className="px-3.5 py-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-amber-500/25 cursor-pointer active:scale-95 disabled:opacity-50"
                    title="केलेले सर्व बदल फिक्स सेव्ह करा"
                  >
                    {isSaving ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Save className="size-3.5" />
                    )}
                    <span>{isSaving ? "सेव्ह होत आहे..." : "बदल सेव्ह करा"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md shadow-emerald-600/25 cursor-pointer active:scale-95"
                  >
                    {!hasFullAccess ? <Lock className="size-3.5 text-amber-300" /> : <Download className="size-3.5" />}
                    <span>PDF डाऊनलोड</span>
                    {!hasFullAccess && <span className="bg-amber-400/20 text-amber-200 px-1.5 py-0.5 rounded text-[10px] ml-1">₹१९९</span>}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* 3 Tabs & Date Pills (hidden in shared single-day WhatsApp view) */}
        {!isSharedView && (
        <>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "1 to 10", mr: "1 ते 10 तारीख" },
            { id: "11 to 20", mr: "11 ते 20 तारीख" },
            { id: "21 to 31", mr: "21 ते 30/31 तारीख" },
          ].map((tab) => {
            const effectiveMonth = selectedMonth || (activeDate ? format(activeDate, "MM") : "06");
            const isFutureSlot = isSlotInFuture(effectiveMonth, tab.id);
            const isActive = currentTabId === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={isFutureSlot}
                onClick={() => handleTabClick(tab.id)}
                className={`py-2 px-2 sm:px-4 rounded-xl text-[11px] sm:text-sm font-black transition-all duration-300 flex items-center justify-center relative overflow-hidden ${
                  isFutureSlot
                    ? "bg-slate-100/70 text-slate-400 border-2 border-slate-200/70 cursor-not-allowed opacity-60"
                    : isActive
                    ? "bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 text-white shadow-md shadow-orange-500/25 border-2 border-amber-300 cursor-pointer"
                    : "bg-slate-50/80 hover:bg-slate-100 text-slate-700 border-2 border-slate-200/80 hover:border-orange-300 cursor-pointer"
                }`}
                title={isFutureSlot ? "हा कालावधी नियोजित तारखेवर उपलब्ध होईल (लवकरच)" : undefined}
              >
                {isActive && !isFutureSlot && (
                  <div className="absolute top-0 right-0 size-12 bg-white/20 rounded-full blur-md pointer-events-none" />
                )}
                <div className="flex items-center gap-1.5">
                  {isFutureSlot ? (
                    <Clock className="size-3.5 text-slate-400 shrink-0" />
                  ) : (
                    <Sparkles className={`size-3.5 shrink-0 ${isActive ? "text-amber-200 animate-pulse" : "text-slate-400"}`} />
                  )}
                  <span className="font-extrabold truncate">{tab.mr}</span>
                  {isFutureSlot && (
                    <span className="hidden sm:inline text-[10px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded-full font-bold ml-1">
                      लवकरच
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Quick Date Selector Pills */}
        <div className="pt-0.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
            <p className="text-[11px] sm:text-xs text-slate-700 font-extrabold">
              तारीख निवडा:
            </p>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  if (!isCalendarOpen) {
                    setCalendarViewDate(activeDate || selectedDate || new Date());
                  }
                  setIsCalendarOpen((prev) => !prev);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-sm border ${
                  isCalendarOpen
                    ? "bg-slate-900 text-amber-300 border-amber-400 ring-2 ring-orange-500/30"
                    : "bg-white hover:bg-orange-50 text-slate-800 border-slate-300 hover:border-orange-400"
                }`}
                title="कॅलेंडरमधून विशिष्ट दिवसाचे पाठ टाचण निवडा"
              >
                <CalendarIcon className="size-3.5 text-orange-500" />
                <span>कॅलेंडर ({activeDate ? format(activeDate, "dd/MM/yyyy") : "तारीख निवडा"})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const effectiveMonth = selectedMonth || (activeDate ? format(activeDate, "MM") : "06");
                  if (isSlotInFuture(effectiveMonth, currentTabId)) {
                    toast.error("या कालावधीची १० दिवसांची फाईल नियोजित तारखेवर उपलब्ध होईल.");
                    return;
                  }
                  setIsAllDaysMode(true);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all flex items-center gap-1 cursor-pointer shadow-sm ${
                  isAllDaysMode
                    ? "bg-slate-950 text-amber-300 border border-amber-400 ring-2 ring-orange-500/40"
                    : "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white"
                }`}
              >
                {!hasFullAccess ? <Lock className="size-3 text-amber-300" /> : <FileText className="size-3" />}
                <span>१० दिवसांची फाईल पहा</span>
                {!hasFullAccess && <span className="bg-amber-400/20 text-amber-200 px-1 py-0.5 rounded text-[9px]">₹१९९</span>}
              </button>
              <span className="text-[10px] font-black text-rose-500 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                (रविवार व कस्टम सुट्टी)
              </span>
            </div>
          </div>

          {isCalendarOpen && (() => {
            const calYear = calendarViewDate.getFullYear();
            const calMonth = calendarViewDate.getMonth();
            const firstDayOfWeek = new Date(calYear, calMonth, 1).getDay();
            const daysInCalMonth = new Date(calYear, calMonth + 1, 0).getDate();
            const marathiMonths = [
              "जानेवारी", "फेब्रुवारी", "मार्च", "एप्रिल", "मे", "जून",
              "जुलै", "ऑगस्ट", "सप्टेंबर", "ऑक्टोबर", "नोव्हेंबर", "डिसेंबर"
            ];
            const weekHeaders = ["रवि", "सोम", "मंगळ", "बुध", "गुरु", "शुक्र", "शनि"];
            const todayIso = format(new Date(), "yyyy-MM-dd");
            const activeIso = activeDate ? format(activeDate, "yyyy-MM-dd") : "";

            const cells: Array<{ day: number | null }> = [];
            for (let i = 0; i < firstDayOfWeek; i++) cells.push({ day: null });
            for (let d = 1; d <= daysInCalMonth; d++) cells.push({ day: d });

            return (
              <div className="bg-white border-2 border-orange-200 rounded-2xl p-3 sm:p-4 shadow-lg max-w-sm w-full space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setCalendarViewDate(new Date(calYear, calMonth - 1, 1))}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                    title="मागील महिना"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <div className="text-sm font-black text-slate-900">
                    {marathiMonths[calMonth]} {calYear}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCalendarViewDate(new Date(calYear, calMonth + 1, 1))}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-700 cursor-pointer"
                    title="पुढील महिना"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center">
                  {weekHeaders.map((wh, idx) => (
                    <div
                      key={wh}
                      className={`text-[10px] font-black py-1 ${idx === 0 ? "text-rose-500" : "text-slate-500"}`}
                    >
                      {wh}
                    </div>
                  ))}
                  {cells.map((cell, idx) => {
                    if (!cell.day) return <div key={`empty-${idx}`} />;
                    const dObj = new Date(calYear, calMonth, cell.day);
                    const dIso = format(dObj, "yyyy-MM-dd");
                    const isSun = dObj.getDay() === 0;
                    const isCustomHol = Boolean(findHolidayForDate(customHolidays, dIso, selectedClass, selectedMedium));
                    const isFuture = isDayInFuture(dObj);
                    const isSel = !isAllDaysMode && activeIso === dIso;
                    const isToday = dIso === todayIso;

                    return (
                      <button
                        key={dIso}
                        type="button"
                        disabled={isFuture}
                        onClick={() => {
                          if (isFuture) {
                            toast.error("केवळ उद्यापर्यंतचे (पुढील १ दिवस) पाठ टाचण पाहता येईल.");
                            return;
                          }
                          const newMonthStr = format(dObj, "MM");
                          const newWeek = cell.day! <= 10 ? "1 to 10" : cell.day! <= 20 ? "11 to 20" : "21 to 31";
                          setIsAllDaysMode(false);
                          setActiveDate(dObj);
                          onDateChange?.(dObj);
                          if (onSelectMonth && newMonthStr !== selectedMonth) {
                            onSelectMonth(newMonthStr);
                          }
                          onSelectWeek?.(newWeek);
                          setIsCalendarOpen(false);
                        }}
                        className={`h-8 rounded-lg text-xs font-black transition-all flex items-center justify-center ${
                          isFuture
                            ? "text-slate-300 cursor-not-allowed"
                            : isSel
                            ? "bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-sm cursor-pointer"
                            : isSun || isCustomHol
                            ? "bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            : isToday
                            ? "bg-amber-50 text-orange-700 ring-1 ring-orange-400 hover:bg-amber-100 cursor-pointer"
                            : "text-slate-800 hover:bg-slate-100 cursor-pointer"
                        }`}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
          <div className="grid grid-cols-6 sm:grid-cols-11 gap-1.5 w-full">
            {/* All Days Pill */}
            <button
              type="button"
              onClick={() => {
                const effectiveMonth = selectedMonth || (activeDate ? format(activeDate, "MM") : "06");
                if (isSlotInFuture(effectiveMonth, currentTabId)) {
                  toast.error("या कालावधीची १० दिवसांची फाईल नियोजित तारखेवर उपलब्ध होईल.");
                  return;
                }
                setIsAllDaysMode(true);
              }}
              className={`py-1.5 px-1 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center cursor-pointer shadow-sm ${
                isAllDaysMode
                  ? "bg-slate-950 text-amber-300 shadow-lg ring-2 ring-orange-500/40 scale-105 border-2 border-amber-400"
                  : "bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white border-2 border-orange-400"
              }`}
              title="निवडलेल्या १० दिवसांची संपूर्ण फाईल व सर्व पाठ टाचण तक्ता पहा"
            >
              <span className="text-[11px] font-black leading-none flex items-center gap-0.5">
                {!hasFullAccess ? <Lock className="size-2.5 text-amber-200" /> : <Sparkles className="size-2.5 text-amber-200" />} All Days
              </span>
              <span className="text-[9px] font-extrabold mt-0.5 uppercase opacity-90">
                {!hasFullAccess ? "₹१९९ अनलॉक" : "(१० दिवस)"}
              </span>
            </button>

            {rangeDays.map((dObj) => {
              const isSelected = !isAllDaysMode && activeDate && format(activeDate, "yyyy-MM-dd") === dObj.dateIso;
              const isSunday = dObj.dayOfWeek === 0;
              const customHoliday = findHolidayForDate(
                customHolidays,
                dObj.dateIso,
                selectedClass,
                selectedMedium
              );
              const isHolidayPill = isSunday || Boolean(customHoliday);
              const isFutureDay = isDayInFuture(dObj.dateObj);

              return (
                <button
                  key={dObj.dateIso}
                  type="button"
                  disabled={isFutureDay}
                  onClick={() => {
                    if (isFutureDay) {
                      toast.error("केवळ उद्यापर्यंतचे (पुढील १ दिवस) पाठ टाचण पाहता येईल. पुढील तारखा वेळेवर उपलब्ध होतील.");
                      return;
                    }
                    setIsAllDaysMode(false);
                    setActiveDate(dObj.dateObj);
                  }}
                  className={`py-1.5 px-1.5 rounded-xl text-xs font-black transition-all flex flex-col items-center justify-center cursor-pointer shadow-sm ${
                    isFutureDay
                      ? "bg-slate-100/60 text-slate-400 border-2 border-slate-200/60 cursor-not-allowed opacity-50"
                      : isSelected
                      ? "bg-slate-950 text-amber-300 shadow-lg ring-2 ring-orange-500/40 scale-105 border-2 border-amber-400"
                      : isHolidayPill
                      ? "bg-rose-50 text-rose-600 border-2 border-rose-200 hover:bg-rose-100"
                      : "bg-slate-100/90 text-slate-800 hover:bg-orange-500 hover:text-white border-2 border-slate-200/80 hover:border-orange-500"
                  }`}
                  title={
                    isFutureDay
                      ? `${dObj.displayDate} — नियोजित तारखेवर उपलब्ध होईल (लवकरच)`
                      : customHoliday
                      ? `${dObj.displayDate} (${dObj.dayName}) — सुट्टी: ${customHoliday.reason}`
                      : `${dObj.displayDate} (${dObj.dayName})`
                  }
                >
                  <span className="text-sm font-black leading-none">{dObj.dayNum}</span>
                  <span className={`text-[9px] font-extrabold mt-0.5 uppercase ${
                    isFutureDay
                      ? "text-slate-400 flex items-center gap-0.5"
                      : isSelected
                      ? "text-amber-300"
                      : isHolidayPill
                      ? "text-rose-600"
                      : "opacity-80"
                  }`}>
                    {isFutureDay ? <Clock className="size-2.5" /> : customHoliday ? "सुट्टी" : dObj.dayShort}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        </>
        )}
      </div>

      {/* All Days Mode vs Daily View */}
      {isAllDaysMode ? (
        !hasFullAccess ? (
          <div className="w-full space-y-4 sm:space-y-5 max-w-full">
            <div className="bg-white border-2 border-slate-300 rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black shadow-md shrink-0">
                  <Lock className="size-6" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base sm:text-lg">
                    संपूर्ण १० दिवसांची पाठ टाचण फाईल (All 10 Days Document View)
                  </h3>
                  <p className="text-xs text-slate-500 font-semibold">
                    कालावधी: {currentTabId === "1 to 10" ? "१ ते १० तारीख" : currentTabId === "11 to 20" ? "११ ते २० तारीख" : "२१ ते ३०/३१ तारीख"} • {selectedClass} ({selectedMedium})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAllDaysMode(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-sm shrink-0"
              >
                <RotateCcw className="size-4" />
                <span>दिवस-निहाय मोफत व्ह्यू वर जा (Single Day View)</span>
              </button>
            </div>

            {/* Premium Paywall Card for 10-Days Mode */}
            <div className="p-8 sm:p-12 text-center bg-gradient-to-b from-amber-50/70 via-white to-amber-50/40 rounded-3xl border-2 border-amber-300 shadow-xl space-y-6 max-w-2xl mx-auto">
              <div className="size-16 rounded-3xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-orange-500/30">
                <Lock className="size-8" />
              </div>
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-100 text-amber-900 rounded-full text-xs font-black uppercase tracking-wider">
                  <Sparkles className="size-3.5 text-amber-600" /> संपूर्ण शैक्षणिक वर्ष सबस्क्रिप्शन
                </div>
                <h4 className="font-black text-slate-900 text-2xl sm:text-3xl">
                  १० दिवसांची एकत्रित फाईल अनलॉक करा
                </h4>
                <p className="text-sm text-slate-600 font-medium leading-relaxed max-w-lg mx-auto">
                  दिवस-निहाय (१ दिवस) पाठ टाचण पाहणे सर्वांसाठी मोफत आहे. संपूर्ण १० दिवसांची एकत्रित फाईल पाहण्यासाठी व डाऊनलोड करण्यासाठी वार्षिक सबस्क्रिप्शन आवश्यक आहे.
                </p>
              </div>

              {/* Benefits list */}
              <div className="bg-white/80 border border-amber-200/80 rounded-2xl p-5 text-left space-y-3 shadow-xs">
                <p className="font-black text-xs uppercase tracking-wider text-amber-900">या सबस्क्रिप्शनमध्ये काय मिळेल:</p>
                <div className="space-y-2.5 text-xs sm:text-sm font-bold text-slate-800">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>संपूर्ण १० दिवसांच्या एकत्रित फाईल्स (All 10 Days Combined Files) थेट पाहणे व अभ्यासणे</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>सर्व १-दिवस व १०-दिवसांच्या फाईल्सचे अमर्यादित PDF डाऊनलोड</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>संपूर्ण शैक्षणिक वर्ष २०२६-२७ (१ जून ते ३१ मे) साठी पूर्ण ॲक्सेस</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="size-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>लाइव्ह एडिट, शाळा व शिक्षकांचे नाव बदलून कस्टमाईझ प्रिंट सुविधा</span>
                  </div>
                </div>
              </div>

              {/* Price & Action */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
                <div className="text-center sm:text-left">
                  <div className="flex items-baseline justify-center sm:justify-start gap-2">
                    <span className="text-3xl sm:text-4xl font-black text-slate-900">₹{price || 199}</span>
                    <span className="text-xs font-bold text-slate-500 line-through">₹499</span>
                  </div>
                  <p className="text-[11px] font-bold text-emerald-700">एकदाच भरा • वर्षभर वापरा (३१ मे पर्यंत)</p>
                </div>
                <button
                  type="button"
                  disabled={isPurchasing}
                  onClick={handleTriggerBuyAccess}
                  className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-orange-600 via-amber-500 to-orange-600 hover:from-orange-500 hover:to-amber-500 text-white rounded-2xl text-sm font-black shadow-lg shadow-orange-500/30 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                >
                  {isPurchasing ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>पेमेंट सुरू आहे...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="size-4" />
                      <span>₹{price || 199} भरून आताच अनलॉक करा</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="w-full space-y-4 sm:space-y-5 max-w-full">
            <div className="bg-white border-2 border-slate-300 rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white flex items-center justify-center font-black shadow-md shrink-0">
                  <FileText className="size-6" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base sm:text-lg">
                    संपूर्ण १० दिवसांची पाठ टाचण फाईल (All 10 Days Document View)
                  </h3>
                  <p className="text-xs text-slate-500 font-semibold">
                    कालावधी: {currentTabId === "1 to 10" ? "१ ते १० तारीख" : currentTabId === "11 to 20" ? "११ ते २० तारीख" : "२१ ते ३०/३१ तारीख"} • {selectedClass} ({selectedMedium})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAllDaysMode(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-sm shrink-0"
              >
                <RotateCcw className="size-4" />
                <span>दिवस-निहाय व्ह्यू वर जा (Single Day View)</span>
              </button>
            </div>

            {loadingRangeMaster ? (
              <div className="p-12 text-center space-y-4 bg-white rounded-3xl border border-slate-200 shadow-sm">
                <Loader2 className="size-8 animate-spin text-orange-500 mx-auto" />
                <p className="text-sm font-black text-slate-800">
                  १० दिवसांची संपूर्ण पाठ टाचण फाईल लोड होत आहे... (Loading All Days File...)
                </p>
              </div>
            ) : activeTabMasterRecord ? (
              <div className="w-full">
                <DocumentLivePreview
                  selectedFile={null}
                  savedRecord={activeTabMasterRecord}
                  selectedMonth={selectedMonth || (activeDate ? format(activeDate, "MM") : null)}
                  selectedDateIso={undefined}
                  schoolProfile={activeProfile}
                  onBack={() => setIsAllDaysMode(false)}
                  isUnlocked={hasFullAccess}
                  onRequirePayment={() => setShowPaymentModal(true)}
                />
              </div>
            ) : (
              <div className="p-12 text-center space-y-4 bg-amber-50/60 rounded-3xl border-2 border-amber-200">
                <div className="size-14 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
                  <AlertTriangle className="size-7" />
                </div>
                <h4 className="font-black text-slate-900 text-lg">
                  या {currentTabId === "1 to 10" ? "१ ते १०" : currentTabId === "11 to 20" ? "११ ते २०" : "२१ ते ३०/३१"} तारीख कालावधीची फाईल उपलब्ध नाही
                </h4>
                <p className="text-xs text-slate-600 font-bold max-w-md mx-auto leading-relaxed">
                  अ‍ॅडमिनद्वारे १ ते १०, ११ ते २० किंवा २१ ते ३० तारीख कालावधीची फाईल अपलोड केली असल्यास ती संपूर्ण १० दिवसांच्या टाचण तक्त्यासह येथे दिसेल.
                </p>
              </div>
            )}
          </div>
        )
      ) : loading ? (
        <div className="p-12 rounded-3xl bg-white border border-slate-200/80 text-slate-700 shadow-sm flex flex-col items-center justify-center min-h-[300px]">
          <Loader2 className="w-10 h-10 animate-spin text-orange-500 mb-4" />
          <p className="text-slate-500 font-bold text-sm">निवडलेल्या दिनांकाचे टाचण नोंद शोधत आहे... (Fetching Diary Data)</p>
        </div>
      ) : !todayDiary || todayDiary.isHoliday || !(todayDiary.periods && todayDiary.periods.length > 0) ? (
        /* FALLBACK UI: Holiday or Missing Data */
        <div className={`p-8 sm:p-10 rounded-3xl border text-slate-800 shadow-sm text-center space-y-4 ${
          todayDiary?.isHoliday || activeDate?.getDay() === 0
            ? "bg-gradient-to-b from-rose-50/80 to-white border-rose-200"
            : "bg-white border-slate-200/80"
        }`}>
          <div className={`w-16 h-16 border rounded-full flex items-center justify-center mx-auto mb-2 ${
            todayDiary?.isHoliday || activeDate?.getDay() === 0
              ? "bg-rose-100 border-rose-300 text-rose-600"
              : "bg-amber-50 border-amber-200 text-amber-600"
          }`}>
            <CalendarOff className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-extrabold text-slate-900">
            {activeDate?.getDay() === 0
              ? "रविवार — शासकीय सुट्टी (Sunday School Holiday)"
              : todayDiary?.isHoliday
              ? `शाळा सुट्टी — ${formatMarathiDate(isoDate)} (${getMarathiDayName(isoDate)})`
              : "या दिवसासाठी टाचण उपलब्ध नाही (Tachan is not available for this day)"}
          </h3>
          {activeDate?.getDay() === 0 ? (
            <p className="text-slate-600 max-w-md mx-auto text-sm leading-relaxed font-semibold">
              रविवार या दिवशी शासकीय शाळा व महाविद्यालयांना सुट्टी असल्यामुळे कोणतीही टाचण नोंद उपलब्ध नसते.
            </p>
          ) : todayDiary?.isHoliday ? (
            <div className="max-w-lg mx-auto bg-white border-2 border-rose-200 rounded-2xl p-4 shadow-xs space-y-1.5">
              <span className="inline-block px-3 py-0.5 bg-rose-100 text-rose-700 rounded-full text-[11px] font-black uppercase tracking-wider">
                सुट्टीचे कारण (Holiday Reason)
              </span>
              <p className="text-base sm:text-lg font-black text-rose-900 break-words">
                {todayDiary.holidayReason || "शासकीय / कस्टम सुट्टी"}
              </p>
            </div>
          ) : (
            <p className="text-slate-500 max-w-md mx-auto text-sm leading-relaxed">
              {`${formatMarathiDate(isoDate) || displayFormattedDate} या दिवसासाठी कोणतीही टाचण नोंद उपलब्ध नाही. दुसरं दिनांक निवडा किंवा टाचण अपलोड करा.`}
            </p>
          )}
          <div className="inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 font-bold shadow-xs">
            <CalendarIcon className="w-4 h-4 text-orange-500" />
            <span>दिनांक: {formatMarathiDate(isoDate) || displayFormattedDate}</span>
            <span className="mx-1">•</span>
            <span className="text-orange-600 font-extrabold">
              {toMarathiClassName(selectedClass)} ({selectedMedium === "Marathi" ? "मराठी माध्यम" : "सेमी इंग्रजी"})
            </span>
          </div>
        </div>
      ) : (todayDiary.periods && todayDiary.periods.length > 0) ? (
        /* SUCCESS STATE: Show Selected Date's Diary in Paper Document Format */
        <div className="bg-white border-2 border-slate-300 rounded-3xl p-2 sm:p-6 md:p-8 shadow-md space-y-4 sm:space-y-5">
          {/* Top Pill Badges Bar & Edit Tip */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-bold">
            <span className="px-3.5 py-1.5 bg-slate-100 text-slate-900 border border-slate-200 rounded-full font-extrabold">
              दिनांक: {formatMarathiDate(todayDiary.displayDate && todayDiary.displayDate !== "-"
                ? todayDiary.displayDate
                : (activeDate ? format(activeDate, "d/M/yyyy") : "-"))}
            </span>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl text-[11px] font-black flex items-center gap-1.5 shadow-sm">
                <span>कोणत्याही मजकुरावर क्लिक करून थेट एडिट करा (Live Edit Enabled)</span>
              </span>
              <span className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-xl font-extrabold">
                {todayDiary.periods.length} तासिका (Periods)
              </span>
            </div>
          </div>

          {/* Title */}
          <div className="text-center">
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              दैनंदिन पाठ टाचण
            </h2>
          </div>

          {/* Header Card (Centered 6-column Box) */}
          <div className="bg-white border-2 border-slate-300 rounded-2xl p-4 sm:p-5 shadow-sm">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 text-center font-bold text-slate-900">
              <div>
                <span className="text-slate-700 font-black block text-sm uppercase mb-0.5">दिनांक</span>
                <span className="text-slate-900 font-black text-base block">
                  {formatMarathiDate(todayDiary.displayDate && todayDiary.displayDate !== "-"
                    ? todayDiary.displayDate
                    : (activeDate ? format(activeDate, "d/M/yyyy") : "-"))}
                </span>
              </div>
              <div>
                <span className="text-slate-700 font-black block text-sm uppercase mb-0.5">वार</span>
                <span className="text-slate-900 font-black text-base block">
                  {toMarathiDayName(
                    todayDiary.day && todayDiary.day !== "-"
                      ? todayDiary.day
                      : (activeDate ? ["रविवार", "सोमवार", "मंगळवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"][activeDate.getDay()] : "-"),
                    todayDiary.displayDate
                  )}
                </span>
              </div>
              <div>
                <span className="text-slate-700 font-black block text-sm uppercase mb-0.5">वर्गशिक्षक</span>
                <span 
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={(e) => handleProfileChange("teacherName", e.currentTarget.innerText.trim())}
                  className="text-slate-900 font-black text-base block hover:bg-amber-100/70 focus:bg-amber-100 focus:outline-none rounded px-1 transition-all cursor-text"
                  title="वर्गशिक्षक नाव बदलण्यासाठी येथे क्लिक करा"
                >
                  {toMarathiDigits(activeProfile.teacherName || "—")}
                </span>
              </div>
              <div>
                <span className="text-slate-700 font-black block text-sm uppercase mb-0.5">शाळा</span>
                <span 
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={(e) => handleProfileChange("schoolName", e.currentTarget.innerText.trim())}
                  className="text-slate-900 font-black text-base block hover:bg-amber-100/70 focus:bg-amber-100 focus:outline-none rounded px-1 transition-all cursor-text"
                  title="शाळेचे नाव बदलण्यासाठी येथे क्लिक करा"
                >
                  {toMarathiDigits(activeProfile.schoolName || "—")}
                </span>
              </div>
              <div>
                <span className="text-slate-700 font-black block text-sm uppercase mb-0.5">इयत्ता</span>
                <span 
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={(e) => handleProfileChange("className", e.currentTarget.innerText.trim())}
                  className="text-slate-900 font-black text-base block hover:bg-amber-100/70 focus:bg-amber-100 focus:outline-none rounded px-1 transition-all cursor-text"
                  title="इयत्ता बदलण्यासाठी येथे क्लिक करा"
                >
                  {toMarathiClassName(selectedClass || todayDiary.className || activeProfile.className)}
                </span>
              </div>
              <div>
                <span className="text-slate-700 font-black block text-sm uppercase mb-0.5">सन</span>
                <span 
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={(e) => handleProfileChange("academicYear", e.currentTarget.innerText.trim())}
                  className="text-slate-900 font-black text-base block hover:bg-amber-100/70 focus:bg-amber-100 focus:outline-none rounded px-1 transition-all cursor-text"
                  title="सन बदलण्यासाठी येथे क्लिक करा"
                >
                  {toMarathiDigits(activeProfile.academicYear || "2026-27")}
                </span>
              </div>
            </div>
          </div>

          {/* Yellow Suvichar Card */}
          <div className="text-xs text-black bg-amber-50/95 p-2.5 sm:p-3 rounded-2xl border border-amber-300 text-center shadow-xs flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2">
            <strong className="text-black font-black text-xs uppercase tracking-wider shrink-0">आजचा सुविचार : </strong>
            <span 
              contentEditable
              suppressContentEditableWarning
              onBlur={(e) => handleThoughtChange(e.currentTarget.innerText.trim())}
              className="font-black text-xs sm:text-sm text-black not-italic hover:bg-amber-100/80 focus:bg-amber-100 focus:outline-none rounded px-1 transition-all cursor-text max-w-full break-words"
              title="सुविचार बदलण्यासाठी येथे क्लिक करा"
            >
              {cleanThoughtText(todayDiary.thought)
                ? `"${cleanThoughtText(todayDiary.thought)}"`
                : "आजचा सुविचार प्रविष्ट करण्यासाठी येथे क्लिक करा..."}
            </span>
          </div>

          {/* Mobile Scroll Indicator */}
          {/* 7 Columns Table matching Word Format */}
          <div className="w-full overflow-hidden rounded-xl border-2 border-slate-900 shadow-sm mt-2 sm:mt-4 max-w-full">
            <table className="w-full min-w-0 sm:min-w-[920px] text-xs sm:text-sm border-collapse border-2 border-slate-900 table-fixed">
              <colgroup>
                <col className="w-[11%] sm:w-[90px]" />
                <col className="w-[15%] sm:w-[130px]" />
                <col className="w-[15%] sm:w-[130px]" />
                <col className="w-[26%] sm:w-[250px]" />
                <col className="w-[19%] sm:w-[170px]" />
                <col className="w-[7%] sm:w-[80px]" />
                <col className="w-[7%] sm:w-[80px]" />
              </colgroup>
              <thead className="bg-slate-200 text-slate-950 font-bold text-[9px] sm:text-xs md:text-sm border-b-2 border-slate-900">
                <tr>
                  <th className="py-1.5 sm:py-2.5 px-0.5 sm:px-1.5 text-center bg-slate-200 text-slate-950 font-bold border-r border-slate-400 break-words leading-tight">तासिका/ विषय</th>
                  <th className="py-1.5 sm:py-2.5 px-0.5 sm:px-1.5 text-center bg-slate-200 text-slate-950 font-bold border-r border-slate-400 break-words leading-tight">पाठ / घटक</th>
                  <th className="py-1.5 sm:py-2.5 px-0.5 sm:px-1.5 text-center bg-slate-200 text-slate-950 font-bold border-r border-slate-400 break-words leading-tight sm:leading-snug">अध्ययन मुद्दा</th>
                  <th className="py-1.5 sm:py-2.5 px-0.5 sm:px-2 text-center bg-slate-200 text-slate-950 font-bold border-r border-slate-400 break-words leading-tight sm:leading-snug">अध्ययन निष्पत्ती</th>
                  <th className="py-1.5 sm:py-2.5 px-0.5 sm:px-2 text-center bg-slate-200 text-slate-950 font-bold border-r border-slate-400 break-words leading-tight sm:leading-snug">अध्ययन अनुभवाचे स्वरूप</th>
                  <th className="py-1.5 sm:py-2.5 px-0.5 sm:px-1.5 text-center bg-slate-200 text-slate-950 font-bold border-r border-slate-400 break-words leading-tight sm:leading-snug">साधन तंत्रे</th>
                  <th className="py-1.5 sm:py-2.5 px-0.5 sm:px-1.5 text-center bg-slate-200 text-slate-950 font-bold break-words leading-tight sm:leading-snug">शैक्षणिक साहित्य</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-slate-400 font-medium text-slate-900 bg-white text-[9px] sm:text-xs md:text-sm">
                {todayDiary.periods.map((item, idx) => (
                  <tr key={idx} className="hover:bg-indigo-50/40 transition-colors border-b-2 border-slate-400">
                    <td 
                      className="p-1 sm:p-2 border-r-2 border-slate-400 text-center font-black text-slate-900 align-middle hover:bg-amber-100/60 transition-all text-[9.5px] sm:text-xs md:text-sm break-words leading-tight"
                    >
                      <span
                        contentEditable
                        suppressContentEditableWarning
                        onBlur={(e) => handlePeriodChange(idx, "period", e.currentTarget.innerText.trim())}
                        className="text-black font-black mr-1 outline-none hover:bg-amber-200/60 rounded px-0.5 cursor-text"
                        title="तासिका क्रमांक"
                      >
                        {item.period}
                      </span>
                      <span
                        contentEditable
                        suppressContentEditableWarning
                        onBlur={(e) => handlePeriodChange(idx, "subject", e.currentTarget.innerText.trim())}
                        className="text-black font-black outline-none hover:bg-amber-200/60 rounded px-0.5 cursor-text block sm:inline mt-0.5 sm:mt-0"
                        title="विषय"
                      >
                        {item.subject}
                      </span>
                    </td>
                    <td 
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => handlePeriodChange(idx, "topic", e.currentTarget.innerText.trim())}
                      className="p-1 sm:p-2 border-r-2 border-slate-400 text-black font-extrabold text-center align-middle hover:bg-amber-100/60 focus:bg-amber-100 focus:outline-none transition-all cursor-text text-[9px] sm:text-xs md:text-sm break-words leading-tight sm:leading-normal"
                      title="पाठ / घटक बदलण्यासाठी क्लिक करा"
                    >
                      {item.topic}
                    </td>
                    <td 
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => handlePeriodChange(idx, "subtopic" as any, e.currentTarget.innerText.trim())}
                      className="p-1 sm:p-2 border-r-2 border-slate-400 text-black font-bold text-center align-middle hover:bg-amber-100/60 focus:bg-amber-100 focus:outline-none transition-all cursor-text text-[9px] sm:text-xs md:text-sm break-words leading-tight sm:leading-normal"
                      title="अध्ययन मुद्दा बदलण्यासाठी क्लिक करा"
                    >
                      {item.subtopic || "-"}
                    </td>
                    <td 
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => handlePeriodChange(idx, "outcome", e.currentTarget.innerText.trim())}
                      className="p-1 sm:p-2 border-r-2 border-slate-400 text-black font-extrabold leading-tight sm:leading-relaxed text-center align-middle hover:bg-amber-100/60 focus:bg-amber-100 focus:outline-none transition-all cursor-text text-[9px] sm:text-xs md:text-sm break-words"
                      title="अध्ययन निष्पत्ती बदलण्यासाठी क्लिक करा"
                    >
                      {item.outcome || "-"}
                    </td>
                    <td 
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => handlePeriodChange(idx, "experience", e.currentTarget.innerText.trim())}
                      className="p-1 sm:p-2 border-r-2 border-slate-400 text-black font-bold leading-tight sm:leading-relaxed text-center align-middle hover:bg-amber-100/60 focus:bg-amber-100 focus:outline-none transition-all cursor-text text-[9px] sm:text-xs md:text-sm break-words"
                      title="अध्ययन अनुभवाचे स्वरूप बदलण्यासाठी क्लिक करा"
                    >
                      {item.experience || "-"}
                    </td>
                    <td 
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => handlePeriodChange(idx, "tools", e.currentTarget.innerText.trim())}
                      className="p-1 sm:p-2 border-r-2 border-slate-400 text-black text-[8.5px] sm:text-xs font-bold text-center align-middle hover:bg-amber-100/60 focus:bg-amber-100 focus:outline-none transition-all cursor-text break-words leading-tight"
                      title="साधन तंत्रे बदलण्यासाठी क्लिक करा"
                    >
                      {item.tools || "-"}
                    </td>
                    <td 
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={(e) => handlePeriodChange(idx, "materials", e.currentTarget.innerText.trim())}
                      className="p-1 sm:p-2 text-slate-800 text-[8.5px] sm:text-xs font-bold text-center align-middle hover:bg-amber-100/60 focus:bg-amber-100 focus:outline-none transition-all cursor-text break-words leading-tight"
                      title="शैक्षणिक साहित्य बदलण्यासाठी क्लिक करा"
                    >
                      {item.materials || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Bottom Remarks & Signatures */}
          <div className="mt-6 pt-4 border-t border-slate-200 space-y-3">
            <p className="font-bold text-xs text-slate-900">दिवसभरातील वैशिष्टपूर्ण बाबी:</p>
            <div 
              ref={specialRemarksRef}
              contentEditable
              suppressContentEditableWarning
              onInput={(e) => setSpecialRemarks(e.currentTarget.innerText)}
              onBlur={(e) => handleSpecialRemarksChange(e.currentTarget.innerText)}
              className="border-b border-slate-300 p-2 min-h-[36px] text-xs text-slate-800 font-medium hover:bg-amber-50/50 focus:bg-amber-50 focus:outline-none focus:ring-2 focus:ring-amber-400 rounded-lg transition-all cursor-text"
              title="येथे टिप्पणी किंवा विशेष बाबी प्रविष्ट करण्यासाठी क्लिक करा"
            />
            <div className="flex justify-between items-center font-black text-sm text-slate-900 pt-8 px-4">
              <span>वर्गशिक्षक</span>
              <span>मुख्याध्यापक</span>
            </div>
          </div>
        </div>
      ) : activeTabMasterRecord ? (
        <div className="bg-white border border-slate-200/80 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3">
              <div className="size-10 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
                <FileText className="size-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">
                  पाठ टाचण दस्तऐवज (Document View — {displayFormattedDate})
                </h3>
                <p className="text-xs text-slate-500 font-semibold">{activeTabMasterRecord.fileName || "Teaching_Diary.docx"}</p>
              </div>
            </div>
            {activeTabMasterRecord.pageUrl && (
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(true)}
                className="px-4 py-2 bg-gradient-to-r from-orange-500 to-amber-500 text-white rounded-xl text-xs font-black shadow-md flex items-center gap-2 cursor-pointer hover:from-orange-600 hover:to-amber-600 active:scale-95 transition-all"
              >
                <Eye className="size-4" /> <span>फुल स्क्रीन पहा (Full Preview)</span>
              </button>
            )}
          </div>
          <div className="h-[650px] w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
            <DocumentLivePreview
              selectedFile={null}
              savedRecord={activeTabMasterRecord}
              selectedDateIso={isoDate}
              onBack={() => {}}
              isUnlocked={hasFullAccess}
              onRequirePayment={() => setShowPaymentModal(true)}
            />
          </div>
        </div>
      ) : null}

      {/* Document Live Preview Modal */}
      {isPreviewModalOpen && activeTabMasterRecord && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-white rounded-3xl overflow-hidden shadow-2xl w-full max-w-[96vw] border border-slate-100 flex flex-col h-[93vh]">
            <div className="flex-1 overflow-hidden bg-slate-100 p-2 sm:p-4">
              <DocumentLivePreview
                selectedFile={null}
                savedRecord={activeTabMasterRecord}
                selectedMonth={selectedMonth || (activeDate ? format(activeDate, "MM") : null)}
                selectedDateIso={isAllDaysMode ? undefined : isoDate}
                schoolProfile={activeProfile}
                onBack={() => setIsPreviewModalOpen(false)}
                isUnlocked={hasFullAccess}
                onRequirePayment={() => setShowPaymentModal(true)}
              />
            </div>
          </div>
        </div>
      )}

      {/* ₹199 Full Academic Year Subscription Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border-2 border-amber-300 relative space-y-6">
            <button
              type="button"
              onClick={() => setShowPaymentModal(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
            >
              <X className="size-5" />
            </button>

            <div className="text-center space-y-2">
              <div className="size-14 rounded-2xl bg-amber-500 text-white flex items-center justify-center mx-auto shadow-md">
                <Lock className="size-7" />
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                टाचण वही वार्षिक सबस्क्रिप्शन
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 font-medium">
                {toMarathiClassName(selectedClass)} • {selectedMedium === "Marathi" ? "मराठी माध्यम" : "सेमी इंग्रजी"}
              </p>
            </div>

            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between border-b border-amber-200/80 pb-2">
                <span className="text-xs font-bold text-slate-700">कालावधी (Validity):</span>
                <span className="text-xs font-black text-amber-900">संपूर्ण शैक्षणिक वर्ष (३१ मे पर्यंत)</span>
              </div>
              <div className="flex items-center justify-between border-b border-amber-200/80 pb-2">
                <span className="text-xs font-bold text-slate-700">शुल्क (Subscription Fee):</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-slate-400 line-through">₹499</span>
                  <span className="text-lg font-black text-slate-900">₹{price || 199}</span>
                </div>
              </div>
              <div className="pt-1 space-y-2 text-xs font-bold text-slate-800">
                <p className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                  <span>सर्व दिवसांचे अमर्यादित PDF डाऊनलोड</span>
                </p>
                <p className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                  <span>संपूर्ण १० दिवसांच्या एकत्रित फाईल्स पाहणे व डाऊनलोड</span>
                </p>
                <p className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                  <span>वर्षभरातील सर्व महिन्यांचे नियोजन व अपडेट्स</span>
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <button
                type="button"
                disabled={isPurchasing}
                onClick={handleTriggerBuyAccess}
                className="w-full py-3.5 bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:from-orange-600 hover:to-amber-600 text-white rounded-2xl text-sm font-black shadow-lg shadow-orange-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
              >
                {isPurchasing ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>पेमेंट सुरू आहे...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="size-4" />
                    <span>₹{price || 199} सुरक्षित पेमेंट करा (Razorpay)</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="w-full py-2.5 text-xs font-bold text-slate-500 hover:text-slate-700 transition-colors cursor-pointer"
              >
                रद्द करा आणि दिवस-निहाय मोफत पहा
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
