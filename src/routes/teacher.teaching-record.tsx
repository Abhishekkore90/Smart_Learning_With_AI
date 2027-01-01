import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { TeacherHeader } from "@/components/teacher/TeacherHeader";
import { TeacherSidebar } from "@/components/teacher/TeacherSidebar";
import { ModulePaywall } from "@/components/teacher/ModulePaywall";
import React, { useState, useEffect, useMemo } from "react";
import {
  BookOpen,
  ChevronRight,
  Calendar,
  ArrowLeft,
  ArrowRight,
  FileText,
  Sparkles,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  Layers,
  Eye,
  Upload,
  GraduationCap,
  User,
  AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { showToast as toast } from "@/lib/custom-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, doc, setDoc, getDoc, onSnapshot, query, where } from "firebase/firestore";
import { getCachedModulePricing } from "@/utils/firestoreReadCache";
import { useAuth } from "@/hooks/use-auth";
import { useDiaryProcessing } from "@/contexts/DiaryProcessingContext";
import { useAuthenticatedPdf } from "@/lib/bunny-auth-pdf";
import { TeacherTodayDiary, isDocMatchingMonth } from "@/components/teacher/TeacherTodayDiary";
import { DocumentLivePreview } from "@/components/DocumentLivePreview";
import { uploadFileWithProgress } from "@/lib/upload";
import { processRazorpayPayment } from "@/lib/razorpayService";
import { Lock, CreditCard, RefreshCw, Clock } from "lucide-react";
import { ShareLinkBar } from "@/components/common/ShareLinkBar";
import {
  normalizeClassQueryParam,
  toNumericClassParam,
  syncUrlSearchParams,
  redirectToLoginWithReturn,
  isSharedLinkMode,
} from "@/utils/shareLinkHelper";

export const Route = createFileRoute("/teacher/teaching-record")({
  head: () => ({
    meta: [{ title: "Teaching Diary Report (टाचणवही अहवाल) — Reports" }],
  }),
  component: TeachingRecordPage,
});

const DIARY_CLASSES = [
  { id: "Class 1", badge: "1ST", mr: "इयत्ता पहिली" },
  { id: "Class 2", badge: "2ND", mr: "इयत्ता दुसरी" },
  { id: "Class 3", badge: "3RD", mr: "इयत्ता तिसरी" },
  { id: "Class 4", badge: "4TH", mr: "इयत्ता चौथी" },
  { id: "Class 5", badge: "5TH", mr: "इयत्ता पाचवी" },
  { id: "Class 6", badge: "6TH", mr: "इयत्ता सहावी" },
  { id: "Class 7", badge: "7TH", mr: "इयत्ता सातवी" },
  { id: "Class 8", badge: "8TH", mr: "इयत्ता आठवी" },
];

const MEDIUMS = [
  { id: "Marathi", badge: "म", title: "MARATHI", mr: "मराठी माध्यम" },
  { id: "Semi English", badge: "E", title: "SEMI ENGLISH", mr: "सेमी इंग्रजी" },
];

const months = [
  { id: "06", name: "June", mr: "जून", badge: "JUN" },
  { id: "07", name: "July", mr: "जुलै", badge: "JUL" },
  { id: "08", name: "August", mr: "ऑगस्ट", badge: "AUG" },
  { id: "09", name: "September", mr: "सप्टेंबर", badge: "SEP" },
  { id: "10", name: "October", mr: "ऑक्टोबर", badge: "OCT" },
  { id: "11", name: "November", mr: "नोव्हेंबर", badge: "NOV" },
  { id: "12", name: "December", mr: "डिसेंबर", badge: "DEC" },
  { id: "01", name: "January", mr: "जानेवारी", badge: "JAN" },
  { id: "02", name: "February", mr: "फेब्रुवारी", badge: "FEB" },
  { id: "03", name: "March", mr: "मार्च", badge: "MAR" },
  { id: "04", name: "April", mr: "एप्रिल", badge: "APR" },
  { id: "05", name: "May", mr: "मे", badge: "MAY" },
];

const weeks = [
  { id: "1 to 10", label: "1 to 10", mr: "1 ते 10 तारीख" },
  { id: "11 to 20", label: "11 to 20", mr: "11 ते 20 तारीख" },
  { id: "21 to 31", label: "21 to 30/31", mr: "21 ते 30/31 तारीख" },
];

export const getAcademicYearRange = (referenceDate: Date = new Date()) => {
  const currentMonthNum = referenceDate.getMonth() + 1;
  const startYear = currentMonthNum >= 6 ? referenceDate.getFullYear() : referenceDate.getFullYear() - 1;
  const endYear = startYear + 1;
  return {
    startYear,
    endYear,
    label: `${startYear}-${String(endYear).slice(-2)}`,
  };
};

export const getYearForAcademicMonth = (monthId: string, referenceDate: Date = new Date()): number => {
  const mNum = parseInt(monthId, 10);
  const { startYear, endYear } = getAcademicYearRange(referenceDate);
  return mNum >= 6 ? startYear : endYear;
};

export const isAcademicMonthInFuture = (monthId: string, referenceDate: Date = new Date()): boolean => {
  const mNum = parseInt(monthId, 10);
  const monthOrder = mNum >= 6 ? mNum - 6 : mNum + 6;
  const currentMonthNum = referenceDate.getMonth() + 1;
  const currentMonthOrder = currentMonthNum >= 6 ? currentMonthNum - 6 : currentMonthNum + 6;
  return monthOrder > currentMonthOrder;
};

function TeachingRecordPage() {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();
  const { activeJobs } = useDiaryProcessing();

  const isSharedView = useMemo(() => isSharedLinkMode(), []);
  const [activeMainTab, setActiveMainTab] = useState<"diary" | "school_profile">("diary");

  const initialDiaryQuery = useMemo(() => {
    if (typeof window === "undefined") {
      return { medium: null, cls: null, year: new Date().getFullYear(), month: null, week: null, dateObj: new Date() };
    }
    const sp = new URLSearchParams(window.location.search);
    const rawMed = (sp.get("medium") || "").trim().toLowerCase();
    const medium = rawMed === "marathi" ? "Marathi" : rawMed === "semi" || rawMed === "semi english" ? "Semi English" : null;
    const cls = normalizeClassQueryParam(sp.get("class"), "diary") || null;
    const rawDate = (sp.get("date") || "").trim();
    const dateMatch = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    let month: string | null = (sp.get("month") || "").trim() || null;
    let year = month ? getYearForAcademicMonth(month) : new Date().getFullYear();
    let week: string | null = (sp.get("week") || "").trim() || null;
    let dateObj = new Date();
    if (dateMatch) {
      const y = parseInt(dateMatch[1], 10);
      const m = dateMatch[2];
      const d = parseInt(dateMatch[3], 10);
      year = y;
      month = m;
      week = d <= 10 ? "1 to 10" : d <= 20 ? "11 to 20" : "21 to 31";
      dateObj = new Date(y, parseInt(m, 10) - 1, d);
    }
    return { medium, cls, year, month, week, dateObj };
  }, []);

  const [selectedClass, setSelectedClass] = useState<string | null>(initialDiaryQuery.cls);
  const [selectedMedium, setSelectedMedium] = useState<string | null>(initialDiaryQuery.medium);
  const [selectedYear, setSelectedYear] = useState<number>(initialDiaryQuery.year);
  const [selectedMonth, setSelectedMonth] = useState<string | null>(initialDiaryQuery.month);
  const [selectedWeek, setSelectedWeek] = useState<string | null>(initialDiaryQuery.week);
  const [selectedDate, setSelectedDate] = useState<Date>(initialDiaryQuery.dateObj);

  // Sync Teaching Record selections to URL query params for WhatsApp deep-linking
  useEffect(() => {
    const medParam =
      selectedMedium === "Marathi" ? "marathi" : selectedMedium === "Semi English" ? "semi" : null;
    const clsParam = selectedClass ? toNumericClassParam(selectedClass) : null;
    let dateParam: string | null = null;
    if (selectedMedium && selectedClass && selectedMonth) {
      const y = selectedDate ? selectedDate.getFullYear() : selectedYear;
      const d = selectedDate ? String(selectedDate.getDate()).padStart(2, "0") : "01";
      dateParam = `${y}-${selectedMonth}-${d}`;
    }
    syncUrlSearchParams({
      medium: medParam,
      class: clsParam,
      date: dateParam,
      month: selectedMonth && !dateParam ? selectedMonth : null,
      week: selectedWeek || null,
    });
  }, [selectedMedium, selectedClass, selectedMonth, selectedWeek, selectedYear, selectedDate]);

  // Class & Medium level access control & pricing state for Teaching Record
  const [unlockedClassMediums, setUnlockedClassMediums] = useState<string[]>([]);
  const [purchasingClass, setPurchasingClass] = useState(false);
  const [teachingPricing, setTeachingPricing] = useState<{ price: number; enabled?: boolean; classPrices?: Record<string, number> }>({ price: 299, enabled: true });

  const isSuperAdmin =
    (user?.email || "").toLowerCase().trim() === "abhishekkore90@gmail.com" ||
    (user?.email || "").toLowerCase().trim() === "admin@gmail.com";

  // Cached teaching record pricing (reduces Firestore reads)
  useEffect(() => {
    let active = true;
    getCachedModulePricing(db)
      .then((allPricing) => {
        if (!active) return;
        const data = allPricing?.["teaching-record"];
        if (data) {
          setTeachingPricing({
            price: typeof data.price === "number" ? data.price : 299,
            enabled: data.enabled !== undefined ? data.enabled : true,
            classPrices: data.classPrices || {},
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Scoped real-time listener for this teacher's module access & payments only
  useEffect(() => {
    if (isSuperAdmin) return;

    const rawUid = user?.uid || "";
    const rawEmail = (
      user?.email ||
      profile?.email ||
      (typeof window !== "undefined" ? localStorage.getItem("teacher_email") || localStorage.getItem("user_email") : "") ||
      ""
    ).trim();
    const lowerEmail = rawEmail.toLowerCase();
    const teacherIdKeys = Array.from(new Set([rawUid, rawEmail, lowerEmail].filter(Boolean))).slice(0, 10);
    const emailKeys = Array.from(new Set([rawEmail, lowerEmail].filter(Boolean))).slice(0, 10);
    if (teacherIdKeys.length === 0 && emailKeys.length === 0) return;

    const addAccessKeys = (data: any, targetSet: Set<string>) => {
      if (data.unlockedKey) targetSet.add(data.unlockedKey);
      if (data.targetClassKey) targetSet.add(data.targetClassKey);
      if (Array.isArray(data.unlockedClasses) && data.unlockedClasses.length > 0) {
        data.unlockedClasses.forEach((cls: string) => {
          if (!cls) return;
          if (data.unlockedMedium && data.unlockedMedium !== "ALL") {
            targetSet.add(`${data.unlockedMedium}_${cls}`);
          } else {
            targetSet.add(`ALL_${cls}`);
          }
        });
      } else if (data.unlockedClass && data.unlockedMedium && data.unlockedMedium !== "ALL") {
        targetSet.add(`${data.unlockedMedium}_${data.unlockedClass}`);
      } else if (data.unlockedClass) {
        targetSet.add(`ALL_${data.unlockedClass}`);
      } else if (!data.unlockedKey && !data.targetClassKey) {
        targetSet.add("ALL");
      }
    };

    const accessMap = new Map<string, any>();
    const payMap = new Map<string, any>();
    const accessSet = new Set<string>();
    const paySet = new Set<string>();

    const syncUnlocked = () => {
      setUnlockedClassMediums(Array.from(new Set([...accessSet, ...paySet])));
    };

    const rebuildAccess = () => {
      accessSet.clear();
      accessMap.forEach((data) => {
        if (data && data.status === "GRANTED") {
          if (data.moduleId === "ALL") {
            accessSet.add("ALL");
          } else if (data.moduleId === "teaching-record" || data.moduleId === "teaching-record-notebook") {
            addAccessKeys(data, accessSet);
          }
        }
      });
      syncUnlocked();
    };

    const rebuildPay = () => {
      paySet.clear();
      payMap.forEach((data) => {
        if (data && data.status === "SUCCESS") {
          if (data.moduleId === "ALL") {
            paySet.add("ALL");
          } else if (data.moduleId === "teaching-record" || data.moduleId === "teaching-record-notebook") {
            addAccessKeys(data, paySet);
          }
        }
      });
      syncUnlocked();
    };

    const unsubs: Array<() => void> = [];

    if (teacherIdKeys.length > 0) {
      unsubs.push(
        onSnapshot(
          query(collection(db, "teacher_module_access"), where("teacherId", "in", teacherIdKeys)),
          (snap) => {
            snap.docs.forEach((d) => accessMap.set(d.id, d.data()));
            snap.docChanges().forEach((ch) => {
              if (ch.type === "removed") accessMap.delete(ch.doc.id);
            });
            rebuildAccess();
          }
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, "teacher_module_payments"), where("teacherId", "in", teacherIdKeys)),
          (snap) => {
            snap.docs.forEach((d) => payMap.set(d.id, d.data()));
            snap.docChanges().forEach((ch) => {
              if (ch.type === "removed") payMap.delete(ch.doc.id);
            });
            rebuildPay();
          }
        )
      );
    }

    if (emailKeys.length > 0) {
      unsubs.push(
        onSnapshot(
          query(collection(db, "teacher_module_access"), where("teacherEmail", "in", emailKeys)),
          (snap) => {
            snap.docs.forEach((d) => accessMap.set(d.id, d.data()));
            snap.docChanges().forEach((ch) => {
              if (ch.type === "removed") accessMap.delete(ch.doc.id);
            });
            rebuildAccess();
          }
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, "teacher_module_payments"), where("teacherEmail", "in", emailKeys)),
          (snap) => {
            snap.docs.forEach((d) => payMap.set(d.id, d.data()));
            snap.docChanges().forEach((ch) => {
              if (ch.type === "removed") payMap.delete(ch.doc.id);
            });
            rebuildPay();
          }
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user?.uid, user?.email, profile?.email, isSuperAdmin]);

  const normMedium = selectedMedium === "Semi English" || selectedMedium === "semi" ? "semi" : "marathi";
  const normClassMap: Record<string, string> = {
    "Class 1": "1st", "Class 2": "2nd", "Class 3": "3rd", "Class 4": "4th",
    "Class 5": "5th", "Class 6": "6th", "Class 7": "7th", "Class 8": "8th",
  };
  const normClass = normClassMap[selectedClass || ""] || (selectedClass || "").toLowerCase();
  const currentClassKey = `${normMedium}_${normClass}`;

  const hasSpecificClassPrice =
    teachingPricing.classPrices &&
    typeof teachingPricing.classPrices[currentClassKey] === "number";
  const currentClassPrice: number = 199;

  const isCurrentClassUnlocked =
    !selectedClass ||
    !selectedMedium ||
    isSuperAdmin ||
    teachingPricing.enabled === false ||
    currentClassPrice === 0 ||
    unlockedClassMediums.includes(currentClassKey) ||
    unlockedClassMediums.includes(`${normMedium}_ALL`) ||
    unlockedClassMediums.includes(`ALL_${normClass}`) ||
    unlockedClassMediums.includes("ALL");

  const handleBuyClassAccess = async () => {
    if (!user && !isSuperAdmin) {
      redirectToLoginWithReturn(navigate, "teacher");
      return;
    }
    try {
      setPurchasingClass(true);
      const effectiveUserId = user?.uid || "guest_teacher";
      const teacherEmail = user?.email || localStorage.getItem("teacher_email") || "";
      const teacherName = user?.displayName || schoolProfile.teacherName || "शिक्षक";

      const className = DIARY_CLASSES.find((c) => c.id === selectedClass)?.mr || selectedClass;
      const mediumName = normMedium === "marathi" ? "मराठी माध्यम" : "सेमी-इंग्रजी";

      await processRazorpayPayment({
        amount: currentClassPrice,
        moduleId: "teaching-record",
        moduleTitle: `दैनिक अध्यापन टाचणवही (${className} - ${mediumName})`,
        teacherName: teacherName,
        teacherEmail: teacherEmail,
        onSuccess: async (paymentId: string) => {
          const docKey = `${effectiveUserId}_teaching_${normMedium}_${normClass}`;
          const now = new Date();
          const expYear = now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear();
          const academicYearEnd = new Date(expYear, 4, 31, 23, 59, 59, 999).toISOString();
          const academicYearLabel = `${now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1}-${(now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear()).toString().slice(-2)}`;

          await setDoc(doc(db, "teacher_module_payments", `${docKey}_${Date.now()}`), {
            id: `${docKey}_${Date.now()}`,
            teacherId: effectiveUserId,
            teacherEmail: teacherEmail,
            teacherName: teacherName,
            moduleId: "teaching-record",
            moduleTitle: `दैनिक अध्यापन टाचणवही (${className} - ${mediumName})`,
            unlockedClass: normClass,
            unlockedMedium: normMedium,
            targetClassKey: currentClassKey,
            unlockedKey: currentClassKey,
            amount: currentClassPrice,
            razorpayPaymentId: paymentId,
            status: "SUCCESS",
            paidAt: new Date().toISOString(),
            validTill: academicYearEnd,
            academicYear: academicYearLabel,
          });

          await setDoc(doc(db, "teacher_module_access", docKey), {
            id: docKey,
            teacherId: effectiveUserId,
            teacherEmail: teacherEmail,
            teacherName: teacherName,
            moduleId: "teaching-record",
            moduleTitle: `दैनिक अध्यापन टाचणवही (${className} - ${mediumName})`,
            unlockedClass: normClass,
            unlockedMedium: normMedium,
            targetClassKey: currentClassKey,
            unlockedKey: currentClassKey,
            status: "GRANTED",
            grantedAt: new Date().toISOString(),
            validTill: academicYearEnd,
            academicYear: academicYearLabel,
          });

          setUnlockedClassMediums((prev) => [...prev, currentClassKey]);
          toast.success(`🎉 ${className} (${mediumName}) टाचणवही यशस्वीरित्या अनलॉक झाली!`);
        },
        onError: (err: any) => {
          toast.error("पेमेंट अयशस्वी: " + (err.message || err));
        },
      });
    } catch (err: any) {
      console.error("Payment error:", err);
      toast.error("पेमेंट प्रक्रिया सुरू करताना अडथळा: " + (err?.message || err));
    } finally {
      setPurchasingClass(false);
    }
  };

  const handleBack = () => {
    if (selectedWeek) {
      setSelectedWeek(null);
    } else if (selectedMonth) {
      setSelectedMonth(null);
    } else if (selectedClass) {
      setSelectedClass(null);
    } else if (selectedMedium) {
      setSelectedMedium(null);
    } else {
      if (window.history.length > 1) {
        window.history.back();
      } else {
        navigate({ to: "/teacher" });
      }
    }
  };

  const [schoolProfile, setSchoolProfile] = useState<{
    udiseCode: string;
    schoolName: string;
    teacherName: string;
    headmasterName: string;
    className: string;
    academicYear: string;
    isFilled?: boolean;
  }>({
    udiseCode: "",
    schoolName: "",
    teacherName: "",
    headmasterName: "",
    className: "Class 1",
    academicYear: "2026-27",
    isFilled: false,
  });

  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    const loadUserProfile = async () => {
      const userEmail = (user?.email || profile?.email || "").toLowerCase().trim();
      const userKey = userEmail ? `teaching_diary_school_profile_${userEmail}` : null;

      let loaded: any = null;

      // 1. Try loading user-specific profile from localStorage
      if (userKey) {
        const stored = localStorage.getItem(userKey);
        if (stored) {
          try {
            loaded = JSON.parse(stored);
          } catch (e) { }
        }
      }

      // 2. Try loading from Firestore if not found locally
      if (!loaded && userEmail) {
        try {
          const docRef = doc(db, "teacher_user_profiles", userEmail);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            loaded = docSnap.data();
            if (userKey) {
              localStorage.setItem(userKey, JSON.stringify(loaded));
            }
            localStorage.setItem("teaching_diary_school_profile", JSON.stringify(loaded));
          }
        } catch (e) {
          console.error("Error loading user profile from Firestore:", e);
        }
      }

      // 3. Fallback to generic localStorage ONLY if userEmail is not available
      if (!loaded && !userEmail) {
        const stored = localStorage.getItem("teaching_diary_school_profile");
        if (stored) {
          try {
            loaded = JSON.parse(stored);
          } catch (e) { }
        }
      }

      // Determine if user has previously filled their profile
      if (loaded && (loaded.isFilled || (loaded.udiseCode && loaded.schoolName && loaded.teacherName))) {
        const merged = { ...loaded, isFilled: true };
        setSchoolProfile((prev) => ({ ...prev, ...merged }));
        localStorage.setItem("teaching_diary_school_profile", JSON.stringify(merged));
        setActiveMainTab("diary");
      } else {
        // NEW USER or profile not yet filled!
        const defaultTeacherName = profile?.fullName || user?.displayName || "";
        const freshProfile = {
          udiseCode: "",
          schoolName: "",
          teacherName: defaultTeacherName,
          headmasterName: "",
          className: "Class 1",
          academicYear: "2026-27",
          isFilled: false,
        };
        setSchoolProfile(freshProfile);
        // Remove stale generic storage so old data (e.g. 1234) doesn't show in header pills
        // Default to diary view, don't force info tab
        setActiveMainTab("diary");
      }
    };

    loadUserProfile();
  }, [authLoading, user, profile]);

  const handleUdiseLookup = async (code: string) => {
    const cleanCode = code.trim();
    setSchoolProfile((prev) => ({ ...prev, udiseCode: cleanCode }));
    if (cleanCode.length >= 10) {
      try {
        const docRef = doc(db, "school_profiles", cleanCode);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setSchoolProfile((prev) => ({
            ...prev,
            udiseCode: cleanCode,
            schoolName: data.schoolName || prev.schoolName,
            teacherName: data.teacherName || prev.teacherName,
            headmasterName: data.headmasterName || prev.headmasterName,
            className: data.className || prev.className,
            academicYear: data.academicYear || prev.academicYear,
          }));
          toast.success(`यू-डायस कोड ${cleanCode} साठी माहिती ऑटो-फेच झाली!`);
        }
      } catch (e) {
        console.error("UDISE lookup failed:", e);
      }
    }
  };

  const handleSaveSchoolProfile = async () => {
    setSavingProfile(true);
    try {
      const userEmail = (user?.email || profile?.email || "").toLowerCase().trim();
      const updatedProfile = {
        ...schoolProfile,
        isFilled: true,
        email: userEmail,
        updatedAt: Date.now(),
      };

      // 1. Save user-keyed local storage
      if (userEmail) {
        localStorage.setItem(`teaching_diary_school_profile_${userEmail}`, JSON.stringify(updatedProfile));
      }
      // 2. Save generic local storage
      localStorage.setItem("teaching_diary_school_profile", JSON.stringify(updatedProfile));

      // 3. Save to Firestore under user profile
      if (userEmail) {
        const userDocRef = doc(db, "teacher_user_profiles", userEmail);
        await setDoc(userDocRef, updatedProfile, { merge: true });
      }

      // 4. Save to Firestore under school_profiles (by UDISE code)
      if (schoolProfile.udiseCode?.trim()) {
        const cleanCode = schoolProfile.udiseCode.trim();
        const docRef = doc(db, "school_profiles", cleanCode);
        await setDoc(
          docRef,
          {
            udiseCode: cleanCode,
            schoolName: schoolProfile.schoolName,
            teacherName: schoolProfile.teacherName,
            headmasterName: schoolProfile.headmasterName,
            className: schoolProfile.className,
            academicYear: schoolProfile.academicYear,
            updatedAt: Date.now(),
          },
          { merge: true }
        );
      }

      setSchoolProfile(updatedProfile);
      toast.success("शाळेची व शिक्षकांची माहिती यशस्वीरित्या जतन केली!");
      setActiveMainTab("diary");
    } catch (err: any) {
      console.error("Error saving profile:", err);
      toast.error("माहिती सेव्ह करण्यात अडचण आली.");
    } finally {
      setSavingProfile(false);
    }
  };

  // Upload States
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<string>("");

  const getWeekForDate = (diaryDate: string): string => {
    if (diaryDate === "master_diary") return "all";
    const parts = diaryDate.split("-");
    if (parts.length === 3) {
      const day = parseInt(parts[2], 10);
      if (day <= 7) return "Week 1";
      if (day <= 14) return "Week 2";
      if (day <= 21) return "Week 3";
      if (day <= 28) return "Week 4";
      return "Week 5";
    }
    return "Week 1";
  };

  const getRecordWeek = (rec: any): string => {
    if (rec.week) return rec.week;
    return getWeekForDate(rec.diaryDate);
  };

  const [diaryRecords, setDiaryRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedRecordForPreview, setSelectedRecordForPreview] = useState<any>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const { pdfBlobUrl: authenticatedPreviewUrl, loading: loadingPreview } = useAuthenticatedPdf(selectedRecordForPreview?.pageUrl || null);

  // Fetch record whenever Class or Medium changes
  useEffect(() => {
    if (selectedClass && selectedMedium) {
      fetchDiaryRecords(selectedClass, selectedMedium);
    }
  }, [selectedClass, selectedMedium]);

  const activeJob = selectedClass && selectedMedium ? activeJobs[`${selectedClass}_${selectedMedium}`] : undefined;
  const isJobProcessing = activeJob && activeJob.status !== "completed" && activeJob.status !== "failed";
  const [prevJobWasProcessing, setPrevJobWasProcessing] = useState(false);

  useEffect(() => {
    if (isJobProcessing) {
      setPrevJobWasProcessing(true);
    } else if (prevJobWasProcessing && !isJobProcessing) {
      setPrevJobWasProcessing(false);
      if (selectedClass && selectedMedium) {
        fetchDiaryRecords(selectedClass, selectedMedium);
      }
    }
  }, [isJobProcessing, prevJobWasProcessing, selectedClass, selectedMedium]);

  const fetchDiaryRecords = async (cls: string, med: string, forceRefresh = false) => {
    const cacheKey = `sgk_diary_cache_v1_${cls}_${med}`;
    const DIARY_TTL_MS = 10 * 60 * 1000;
    if (!forceRefresh && typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.ts && Date.now() - parsed.ts < DIARY_TTL_MS && Array.isArray(parsed.docs)) {
            setDiaryRecords(parsed.docs);
            setLoading(false);
            return;
          }
        }
      } catch {}
    }
    setLoading(true);
    setError(null);
    try {
      const collectionRef = collection(db, "teacher_diaries", cls, med);
      const querySnapshot = await getDocs(collectionRef);

      const groupMap = new Map<string, { mainRecord: any; dayEntriesMap: Map<string, any> }>();

      querySnapshot.docs.forEach((docSnap) => {
        const data = docSnap.data();
        const rawUrl = data.pageUrl || data.masterPdfUrl || data.pageURL || "";
        const sanitizedUrl = rawUrl.replace(/vz-7a00d099-4a8\.b-cdn\.net/g, "sgkbrainova.b-cdn.net");
        const dateKey = data.diaryDate || docSnap.id;

        // Skip Sunday records
        if (dateKey) {
          const parts = dateKey.split("-");
          if (parts.length === 3) {
            const dObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
            if (!isNaN(dObj.getTime()) && dObj.getDay() === 0) return;
          }
        }
        if (data.day === "रविवार" || data.day?.toLowerCase() === "sunday") return;

        const groupTime = data.uploadedAt ? Math.floor(data.uploadedAt / 120000) : 0;
        const groupWeek = data.week || data.selectedWeek || "";
        const groupKey = data.fileId ||
          (data.fileName && groupWeek ? `${data.fileName}_${groupWeek}_${groupTime}` :
          (data.fileName && groupTime ? `${data.fileName}_${groupTime}` :
          (sanitizedUrl ? sanitizedUrl.split("?")[0] : docSnap.id)));

        const isMasterDoc = docSnap.id === "master_diary" || docSnap.id.startsWith("file_") || (Array.isArray(data.structuredData) && data.structuredData.length > 1) || Boolean(data.masterPdfUrl);

        if (!groupMap.has(groupKey)) {
          groupMap.set(groupKey, {
            mainRecord: {
              id: docSnap.id,
              diaryDate: dateKey,
              pageNumber: data.pageNumber || 1,
              pageUrl: sanitizedUrl,
              fileName: data.fileName || "Teaching_Diary.docx",
              uploadedAt: data.uploadedAt || 0,
              ...data,
            },
            dayEntriesMap: new Map(),
          });
        }

        const group = groupMap.get(groupKey)!;

        if (isMasterDoc || (data.masterPdfUrl && !group.mainRecord.masterPdfUrl)) {
          group.mainRecord = {
            ...group.mainRecord,
            ...data,
            id: docSnap.id,
            diaryDate: data.diaryDate || group.mainRecord.diaryDate,
            fileName: data.fileName || group.mainRecord.fileName,
            pageUrl: data.masterPdfUrl ? data.masterPdfUrl.replace(/vz-7a00d099-4a8\.b-cdn\.net/g, "sgkbrainova.b-cdn.net") : (sanitizedUrl || group.mainRecord.pageUrl),
            uploadedAt: Math.max(data.uploadedAt || 0, group.mainRecord.uploadedAt || 0),
            structuredData: (Array.isArray(data.structuredData) && data.structuredData.length > 0) ? data.structuredData : group.mainRecord.structuredData,
          };
        } else {
          if ((data.uploadedAt || 0) > (group.mainRecord.uploadedAt || 0)) {
            group.mainRecord.uploadedAt = data.uploadedAt;
          }
          if (!group.mainRecord.pageUrl && sanitizedUrl) {
            group.mainRecord.pageUrl = sanitizedUrl;
          }
        }

        if (Array.isArray(data.structuredData) && data.structuredData.length > 0) {
          data.structuredData.forEach((entry: any) => {
            const dStr = entry.date || entry.displayDate || entry.diaryDate || "";
            if (dStr) group.dayEntriesMap.set(dStr, entry);
          });
        }

        if (dateKey && dateKey !== "master_diary" && !docSnap.id.startsWith("file_")) {
          const dayObj = {
            date: dateKey,
            day: data.day || "",
            thought: data.thought || (data.parsedContent ? data.parsedContent.thought : ""),
            dinvishesh: data.dinvishesh || (data.parsedContent ? data.parsedContent.dinvishesh : ""),
            highlights: data.highlights || (data.parsedContent ? data.parsedContent.highlights : ""),
            periods: data.periods || (data.parsedContent ? data.parsedContent.periods : []),
            scannedPageUrl: data.scannedPageUrl || data.pageUrl || "",
          };
          if (!group.dayEntriesMap.has(dateKey)) {
            group.dayEntriesMap.set(dateKey, dayObj);
          }
        }
      });

      const getDayNum = (dStr?: string): number => {
        if (!dStr) return 0;
        const clean = String(dStr).trim();
        let m = clean.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})$/);
        if (m) return parseInt(m[3], 10);
        m = clean.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2,4})$/);
        if (m) return parseInt(m[1], 10);
        return 0;
      };

      const allDocs: any[] = [];
      groupMap.forEach(({ mainRecord, dayEntriesMap }) => {
        const isTrueMaster = mainRecord.id.startsWith("file_") ||
          mainRecord.id === "master_diary" ||
          Boolean(mainRecord.masterPdfUrl) ||
          (Array.isArray(mainRecord.structuredData) && mainRecord.structuredData.length > 0);

        if (!isTrueMaster) {
          return; // Skip orphan standalone day entries
        }

        let allDays = Array.from(dayEntriesMap.values());
        const wStr = (mainRecord.week || "").trim();

        allDays = allDays.filter((entry) => {
          const dayNum = getDayNum(entry.date || entry.displayDate || entry.diaryDate);
          if (dayNum === 0) return true;
          if (wStr === "1 to 10" || wStr === "Week 1") return dayNum >= 1 && dayNum <= 10;
          if (wStr === "11 to 20" || wStr === "Week 2") return dayNum >= 11 && dayNum <= 20;
          if (wStr === "21 to 31" || wStr.includes("21 to 30")) return dayNum >= 21;
          return true;
        });

        allDays.sort((a, b) => {
          const dayA = getDayNum(a.date || a.displayDate || a.diaryDate);
          const dayB = getDayNum(b.date || b.displayDate || b.diaryDate);
          if (dayA && dayB) return dayA - dayB;
          return String(a.date || "").localeCompare(String(b.date || ""));
        });

        allDocs.push({
          ...mainRecord,
          structuredData: allDays.length > 0 ? allDays : (mainRecord.structuredData || []),
        });
      });

      allDocs.sort((a, b) => (b.uploadedAt || 0) - (a.uploadedAt || 0));
      setDiaryRecords(allDocs);
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), docs: allDocs }));
      } catch {}
    } catch (err: any) {
      console.error("Error loading teaching diary record:", err);
      setError("Failed to load teaching diary record.");
      setDiaryRecords([]);
    } finally {
      setLoading(false);
    }
  };

  const monthFilteredRecords = React.useMemo(() => {
    if (!selectedMonth) return diaryRecords;
    return diaryRecords.filter((rec) => isDocMatchingMonth(rec, selectedMonth));
  }, [diaryRecords, selectedMonth]);

  const isWordDoc = (filename?: string | null) => {
    if (!filename) return false;
    const lower = filename.toLowerCase();
    return lower.endsWith(".doc") || lower.endsWith(".docx") || lower.includes(".doc?") || lower.includes(".docx?");
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      console.log("FILE_SELECTED: ", file.name, "size:", file.size);
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (ext && ["pdf", "doc", "docx", "xlsx", "xls", "csv"].includes(ext)) {
        setSelectedFile(file);
        toast.success(`Selected File: ${file.name}`);
      } else {
        toast.error("Invalid file format. Please select PDF, Word, or Excel file.");
        e.target.value = "";
      }
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error("Please select a Teaching Diary file first.");
      return;
    }
    if (!selectedClass || !selectedMedium || !selectedYear || !selectedMonth || !selectedWeek) return;

    let day = 1;
    if (selectedWeek === "Week 2") day = 8;
    else if (selectedWeek === "Week 3") day = 15;
    else if (selectedWeek === "Week 4") day = 22;
    else if (selectedWeek === "Week 5") day = 29;

    const monthStr = selectedMonth || "01";
    const dateStr = `${selectedYear}-${monthStr}-${String(day).padStart(2, "0")}`;
    const classFolder = selectedClass.toLowerCase().replace(/\s+/g, "-");
    const mediumFolder = selectedMedium.toLowerCase().replace(/\s+/g, "-");

    console.log("UPLOAD_STARTED: Beginning upload process for", selectedFile.name);
    setUploading(true);
    setUploadProgress(0); // Show real progress from 0% instead of hardcoding 10%
    setUploadStatus("Uploading document...");

    try {
      const result = await uploadFileWithProgress(selectedFile, {
        folderPath: `teacher-diaries/${classFolder}/${mediumFolder}`,
        maxSizeBytes: 50 * 1024 * 1024,
        preferredProvider: "bunny",
        onProgress: (pct) => {
          console.log(`UPLOAD_PROGRESS: ${pct}%`);
          setUploadProgress(pct);
        },
      });

      console.log("UPLOAD_COMPLETED: File uploaded successfully.");
      const fileUrl = result.url;
      console.log("DOWNLOAD_URL_CREATED: ", fileUrl);
      setUploadStatus("Parsing multi-day diary file...");
      setUploadProgress(90);

      // Parse multi-day diary entries from file
      let parsedEntries: any[] | null = null;
      try {
        const arrayBuffer = await selectedFile.arrayBuffer();
        const { parseDiaryFileFromArrayBuffer } = await import("@/lib/parse-diary-file");
        parsedEntries = await parseDiaryFileFromArrayBuffer(arrayBuffer, selectedFile.name, selectedClass);
      } catch (pErr) {
        console.warn("Client multi-day parse note:", pErr);
      }

      setUploadStatus("Saving date records (1-12) to database...");
      setUploadProgress(95);

      const { saveParsedEntriesToFirestore } = await import("@/lib/parse-diary-file");
      const savedDates = await saveParsedEntriesToFirestore({
        entries: parsedEntries,
        fileUrl,
        fileName: selectedFile.name,
        selectedClass,
        selectedMedium,
        selectedYear: String(selectedYear),
        selectedMonth,
        selectedWeek,
      });

      console.log("DATABASE_SAVE_COMPLETED: Saved records for dates:", savedDates);
      setUploadProgress(100);
      setUploadStatus("Upload completed!");

      toast.success(`✅ ${savedDates.length} दिवसांच्या टाचण नोंदी यशस्वीरित्या सेव्ह झाल्या! (Uploaded ${savedDates.length} date records)`);

      setSelectedFile(null);
      await fetchDiaryRecords(selectedClass, selectedMedium, true);
    } catch (err: any) {
      console.error("UPLOAD_ERROR:", err);
      setUploadStatus("Upload failed: " + (err.message || "Unknown error"));
      toast.error(err.message || "Failed to upload Teaching Diary file.");
    } finally {
      setUploading(false);
    }
  };


  return (
    <div className="min-h-screen bg-slate-50">
      {!isSharedView && (
        <div className="print:hidden">
          <TeacherHeader />
          <TeacherSidebar />
        </div>
      )}

      <main className={isSharedView ? "w-full pt-4 min-h-screen print:pl-0 print:pt-0 pb-12" : "w-full pt-16 min-h-screen print:pl-0 print:pt-0 pb-24"}>
        <div className="p-3 sm:p-5 md:p-6 w-full max-w-[98%] xl:max-w-[96%] mx-auto space-y-6 print:p-0 print:max-w-full">
          {!isSharedView && (
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white rounded-2xl text-xs font-black shadow-md transition-all active:scale-95 cursor-pointer"
              >
                <ArrowLeft className="size-4 shrink-0" />
                <span>मागे जा (Back)</span>
              </button>

              {activeMainTab !== "school_profile" && selectedMedium && selectedClass && (
                <div className="order-last sm:order-none w-full sm:w-auto flex items-center justify-center gap-2">
                  <span className="px-3.5 py-1.5 rounded-full bg-amber-100/90 text-amber-900 text-xs sm:text-sm font-black shadow-xs">
                    {MEDIUMS.find((m) => m.id === selectedMedium)?.mr || selectedMedium}
                  </span>
                  <span className="text-slate-400 font-bold text-sm">/</span>
                  <span className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs sm:text-sm font-black shadow-xs">
                    {DIARY_CLASSES.find((c) => c.id === selectedClass)?.mr || selectedClass}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 flex-wrap">
                <ShareLinkBar
                  shareTitle={`📖 पाठ टाचणवही${selectedClass ? ` (${selectedClass})` : ""} — SGK Brainova`}
                  compact
                />
                <button
                  type="button"
                  onClick={() => setActiveMainTab(activeMainTab === "school_profile" ? "diary" : "school_profile")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-orange-50 text-slate-700 hover:text-orange-700 border border-slate-200 hover:border-orange-200 rounded-2xl text-xs font-bold transition-all shadow-xs cursor-pointer"
                >
                  <GraduationCap className="size-4 text-orange-600" />
                  <span>{activeMainTab === "school_profile" ? "टाचणवही पहा (View Diary)" : "शाळेची माहिती (School Info)"}</span>
                </button>
              </div>
            </div>
            )}

            <AnimatePresence mode="wait">
              {activeMainTab === "school_profile" ? (
                <motion.div
                  key="school-profile-tab"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-8 shadow-sm max-w-3xl mx-auto space-y-6"
                >
                  <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                    <div className="size-12 rounded-2xl bg-orange-50 flex items-center justify-center text-orange-600 font-black border border-orange-100">
                      <GraduationCap className="size-6" />
                    </div>
                    <div>
                      <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">शाळेची माहिती (School Details)</h2>
                      <p className="text-xs text-slate-500 font-medium">ही माहिती सेव्ह केल्यावर दैनिक व आठवड्याच्या पाठ टाचणमध्ये आपोआप दिसेल.</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* यू-डायस कोड (UDISE Code) */}
                    <div className="space-y-1.5 md:col-span-2 bg-gradient-to-r from-orange-50 to-amber-50 p-4 rounded-2xl border border-orange-200/80">
                      <label className="text-xs font-black text-slate-800 flex items-center gap-2">
                        <span className="px-2 py-0.5 bg-orange-600 text-white rounded text-[10px] font-black uppercase tracking-wider">UDISE</span>
                        <span>यू-डायस कोड (UDISE Code)</span>
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        maxLength={11}
                        value={schoolProfile.udiseCode}
                        onChange={(e) => handleUdiseLookup(e.target.value)}
                        placeholder="उदा. 27250100101 (11 अंकी यू-डायस कोड)"
                        className="w-full px-4 py-3 rounded-2xl border border-orange-300 text-sm font-extrabold focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-500 bg-white text-slate-900"
                      />
                      <p className="text-[11px] text-orange-800 font-bold">
                        💡 यू-डायस कोड भरताच आधी साठवलेली शाळेची माहिती ऑटोमॅटिक फेच होईल.
                      </p>
                    </div>

                    {/* शाळेचे नाव */}
                    <div className="space-y-1.5 md:col-span-2">
                      <label className="text-xs font-black text-slate-700 flex items-center gap-1">
                        <span>शाळेचे नाव (School Name)</span>
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={schoolProfile.schoolName}
                        onChange={(e) => setSchoolProfile({ ...schoolProfile, schoolName: e.target.value })}
                        placeholder="उदा. जि. प. प्राथमिक शाळा..."
                        className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-slate-50/50"
                      />
                    </div>

                    {/* वर्गशिक्षकाचे नाव */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-slate-700 flex items-center gap-1">
                        <span>वर्गशिक्षकाचे नाव (Class Teacher)</span>
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={schoolProfile.teacherName}
                        onChange={(e) => setSchoolProfile({ ...schoolProfile, teacherName: e.target.value })}
                        placeholder="उदा. श्री. नामदेव शिंदे..."
                        className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-slate-50/50"
                      />
                    </div>

                    {/* मुख्याध्यापकांचे नाव */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-slate-700 flex items-center gap-1">
                        <span>मुख्याध्यापकांचे नाव (Headmaster Name)</span>
                        <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={schoolProfile.headmasterName}
                        onChange={(e) => setSchoolProfile({ ...schoolProfile, headmasterName: e.target.value })}
                        placeholder="उदा. श्री. राजू पाटील..."
                        className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-slate-50/50"
                      />
                    </div>

                    {/* इयत्ता / वर्ग */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-slate-700 flex items-center gap-1">
                        <span>इयत्ता / वर्ग (Class)</span>
                        <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={schoolProfile.className}
                        onChange={(e) => setSchoolProfile({ ...schoolProfile, className: e.target.value })}
                        className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-slate-50/50 cursor-pointer"
                      >
                        {DIARY_CLASSES.map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            {cls.mr} ({cls.id})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* शैक्षणिक वर्ष (Academic Year) */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-slate-700 flex items-center gap-1">
                        <span>शैक्षणिक वर्ष (Academic Year)</span>
                        <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={schoolProfile.academicYear}
                        onChange={(e) => setSchoolProfile({ ...schoolProfile, academicYear: e.target.value })}
                        className="w-full px-4 py-3 rounded-2xl border border-slate-200 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-slate-50/50 text-emerald-700 cursor-pointer"
                      >
                        <option value="2025-26">2025-26</option>
                        <option value="2026-27">2026-27 (Default)</option>
                        <option value="2027-28">2027-28</option>
                        <option value="2028-29">2028-29</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveMainTab("diary")}
                      className="px-5 py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-2xl font-bold text-sm transition-all cursor-pointer"
                    >
                      रद्द करा (Cancel)
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveSchoolProfile}
                      disabled={savingProfile}
                      className="px-8 py-3.5 bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 text-white rounded-2xl font-black text-sm shadow-md shadow-orange-500/20 transition-all flex items-center gap-2 cursor-pointer"
                    >
                      {savingProfile ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                      <span>माहिती जतन करा (Save Details)</span>
                    </button>
                  </div>
                </motion.div>
              ) : (
                <>

                  {/* Step 1: Select Medium (Orange Cards) */}
                  {!selectedMedium && (
                    <motion.div
                      key="medium-selection"
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -15 }}
                      className="space-y-8"
                    >
                      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 rounded-[2.5rem] p-8 md:p-12 text-white shadow-2xl border border-white/5">
                        <div className="absolute -left-10 -top-10 size-40 bg-indigo-500/25 rounded-full blur-[50px] pointer-events-none" />
                        <div className="absolute -right-10 -bottom-10 size-40 bg-purple-500/25 rounded-full blur-[50px] pointer-events-none" />

                        <div className="relative z-10 flex items-center">
                          <h2 className="text-4xl md:text-5xl font-black tracking-tight">
                            Teaching Diary <span className="text-indigo-400">टाचणवही अहवाल.</span>
                          </h2>
                        </div>
                      </div>

                      <div className="text-center space-y-2 pt-2">
                        <h2 className="text-3xl font-black text-slate-900 tracking-tight italic">Select Medium / माध्यम निवडा</h2>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-3xl mx-auto w-full">
                        {MEDIUMS.map((med) => (
                          <motion.button
                            key={med.id}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => setSelectedMedium(med.id)}
                            className="group relative p-8 rounded-[2.5rem] border text-left transition-all duration-500 shadow-lg hover:shadow-2xl cursor-pointer overflow-hidden bg-gradient-to-br from-orange-500 via-orange-500 to-orange-600 text-white border-orange-500/30"
                          >
                            <div className="absolute -right-8 -top-8 size-32 bg-white/10 rounded-full blur-xl pointer-events-none" />
                            <div className="relative z-10 flex items-start gap-5">
                              <div className="size-14 rounded-2xl flex items-center justify-center border border-white/20 bg-white/15 backdrop-blur-sm group-hover:scale-110 transition-transform text-white font-black text-xl shrink-0">
                                {med.badge}
                              </div>
                              <div className="space-y-2">
                                <h4 className="font-black text-xl text-white">{med.mr}</h4>
                                <p className="text-[10px] font-black uppercase tracking-widest text-orange-200">{med.title}</p>
                                <p className="text-xs text-white/80 font-semibold flex items-center gap-1 mt-2">
                                  इयत्ता निवडण्यासाठी पुढे या <ArrowRight className="size-3.5" />
                                </p>
                              </div>
                            </div>
                            <div className="absolute top-4 right-5">
                              <span className="px-2.5 py-1 bg-white/20 backdrop-blur-sm rounded-full text-[10px] font-black tracking-wider text-white">
                                {med.title}
                              </span>
                            </div>
                          </motion.button>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {/* Step 2: Select Class */}
                  {selectedMedium && !selectedClass && (
                    <motion.div
                      key="class-selection"
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -15 }}
                      className="space-y-8"
                    >
                      <div className="text-center space-y-2 pt-2">
                        <h2 className="text-3xl font-black text-slate-900 tracking-tight italic">Select Class / इयत्ता निवडा</h2>
                        <p className="text-xs font-bold text-slate-500">
                          निवडलेले माध्यम: <span className="text-orange-600 font-black">{selectedMedium === "Marathi" ? "मराठी माध्यम" : "सेमी इंग्रजी"}</span>
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5 max-w-5xl mx-auto w-full">
                        {DIARY_CLASSES.map((cls) => (
                          <motion.button
                            key={cls.id}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => setSelectedClass(cls.id)}
                            className="group relative p-7 rounded-[2rem] border text-center transition-all duration-500 shadow-md hover:shadow-xl cursor-pointer overflow-hidden bg-gradient-to-br from-orange-500 via-orange-500 to-orange-600 text-white border-orange-500/30 flex flex-col items-center gap-3"
                          >
                            <div className="size-12 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20 backdrop-blur-sm group-hover:scale-110 transition-transform">
                              <GraduationCap className="size-6 text-white" />
                            </div>
                            <div className="space-y-1">
                              <h3 className="text-lg font-black leading-tight tracking-tight">{cls.mr}</h3>
                              <p className="text-[10px] text-white/70 font-bold uppercase tracking-wider">{cls.id}</p>
                            </div>
                          </motion.button>
                        ))}
                      </div>

                      <div className="flex justify-center pt-2">
                        <button
                          onClick={() => setSelectedMedium(null)}
                          className="flex items-center gap-2 px-5 py-2.5 text-orange-600 hover:text-orange-900 bg-white hover:bg-orange-50 border border-orange-200 rounded-2xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-sm"
                        >
                          <ArrowLeft className="size-4" /> मागे या (Back to Class)
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {/* Step 3: Select Month & Main View (Free Preview for 1-Day View) */}
                  {selectedMedium && selectedClass && (
                    <>
                      {/* Step 3: Select Month */}
                      {!selectedMonth && (
                        <motion.div
                          key="month-selection"
                          initial={{ opacity: 0, y: 15 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -15 }}
                          className="space-y-8"
                        >
                          <div className="text-center space-y-2 pt-2">
                            <h2 className="text-3xl font-black text-slate-900 tracking-tight italic">Select Month / महिना निवडा</h2>
                            <p className="text-xs font-bold text-slate-500">
                              निवडलेले माध्यम: <span className="text-orange-600 font-black">{selectedMedium === "Marathi" ? "मराठी माध्यम" : "सेमी इंग्रजी"}</span> • इयत्ता: <span className="text-purple-600 font-black">{selectedClass}</span> • शैक्षणिक वर्ष: <span className="text-teal-600 font-black">{getAcademicYearRange().label}</span>
                            </p>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 max-w-4xl mx-auto w-full">
                            {months.map((m) => {
                              const isFuture = isAcademicMonthInFuture(m.id);
                              const monthYear = getYearForAcademicMonth(m.id);
                              return (
                                <motion.button
                                  key={m.id}
                                  whileHover={!isFuture ? { scale: 1.03 } : {}}
                                  whileTap={!isFuture ? { scale: 0.97 } : {}}
                                  disabled={isFuture}
                                  onClick={() => {
                                    if (isFuture) {
                                      toast.info(`📅 ${m.mr} महिन्याचे पाठ टाचण १ ${m.mr} रोजी उपलब्ध होईल.`);
                                      return;
                                    }
                                    setSelectedMonth(m.id);
                                    setSelectedYear(monthYear);
                                    const today = new Date();
                                    const isCurrentMonthAndYear =
                                      monthYear === today.getFullYear() &&
                                      parseInt(m.id, 10) === today.getMonth() + 1;
                                    const todayDay = today.getDate();
                                    const initialWeek = isCurrentMonthAndYear
                                      ? (todayDay <= 10 ? "1 to 10" : todayDay <= 20 ? "11 to 20" : "21 to 31")
                                      : "1 to 10";
                                    setSelectedWeek(initialWeek);
                                    const updatedDate = new Date(
                                      monthYear,
                                      parseInt(m.id, 10) - 1,
                                      isCurrentMonthAndYear ? todayDay : 1
                                    );
                                    setSelectedDate(updatedDate);
                                  }}
                                  className={`group relative p-6 rounded-2xl border-2 text-center transition-all duration-300 flex flex-col items-center gap-2 shadow-sm ${
                                    isFuture
                                      ? "bg-slate-100/80 border-slate-200 text-slate-400 cursor-not-allowed opacity-60"
                                      : "bg-pink-50/40 border-pink-100 hover:border-pink-300 hover:bg-pink-100/30 text-slate-800 cursor-pointer"
                                  }`}
                                >
                                  <div className={`size-10 rounded-xl flex items-center justify-center border transition-transform ${
                                    isFuture
                                      ? "bg-slate-200 border-slate-300 text-slate-400"
                                      : "bg-pink-200/50 border-pink-200 text-pink-600 group-hover:scale-110"
                                  }`}>
                                    {isFuture ? <Clock className="size-5" /> : <Calendar className="size-5" />}
                                  </div>
                                  <div className="space-y-0.5">
                                    <h3 className="text-base font-black leading-tight tracking-tight text-slate-800">{m.mr}</h3>
                                    <p className={`text-[10px] font-bold uppercase tracking-wider ${isFuture ? "text-slate-400" : "text-pink-500"}`}>{m.name} {monthYear}</p>
                                  </div>
                                  {isFuture && (
                                    <span className="text-[10px] bg-slate-200/90 text-slate-600 px-2 py-0.5 rounded-full font-black mt-1">
                                      लवकरच उपलब्ध
                                    </span>
                                  )}
                                </motion.button>
                              );
                            })}
                          </div>

                          <div className="flex justify-center pt-2">
                            <button
                              onClick={() => setSelectedClass(null)}
                              className="flex items-center gap-2 px-5 py-2.5 text-orange-600 hover:text-orange-900 bg-white hover:bg-orange-50 border border-orange-200 rounded-2xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer shadow-sm"
                            >
                              <ArrowLeft className="size-4" /> मागे या (Back to Class)
                            </button>
                          </div>
                        </motion.div>
                      )}

                      {/* Step 5: Main View */}
                      {selectedMonth && (
                        <motion.div
                          key="diary-content"
                          initial={{ opacity: 0, scale: 0.98 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.98 }}
                          className="w-full max-w-full space-y-6"
                        >
                          <TeacherTodayDiary
                            selectedClass={selectedClass}
                            selectedMedium={selectedMedium}
                            selectedMonth={selectedMonth}
                            selectedWeek={selectedWeek}
                            selectedDate={selectedDate}
                            onDateChange={(d) => {
                              setSelectedDate(d);
                              setSelectedYear(d.getFullYear());
                            }}
                            onSelectMonth={(m) => {
                              setSelectedMonth(m);
                              setSelectedYear(getYearForAcademicMonth(m));
                            }}
                            onSelectWeek={(w) => setSelectedWeek(w)}
                            onBack={handleBack}
                            schoolProfile={schoolProfile}
                            isUnlocked={isCurrentClassUnlocked}
                            onBuyAccess={handleBuyClassAccess}
                            price={currentClassPrice}
                            isSharedView={isSharedView}
                          />
                        </motion.div>
                      )}
                    </>
                  )}
                </>
              )}
            </AnimatePresence>

            {/* Document Live Preview Modal Backdrop & Frame */}
            {isPreviewOpen && selectedRecordForPreview && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-sm">
                <div className="bg-white rounded-3xl overflow-hidden shadow-2xl w-full max-w-[96vw] border border-slate-100 flex flex-col h-[93vh]">
                  {/* Modal Body with single unified navbar */}
                  <div className="flex-1 overflow-hidden bg-slate-100 p-2 sm:p-4">
                    <DocumentLivePreview
                      selectedFile={null}
                      savedRecord={selectedRecordForPreview}
                      authenticatedPdfUrl={authenticatedPreviewUrl}
                      loadingPdf={loadingPreview}
                      schoolProfile={schoolProfile}
                      onBack={() => {
                        setIsPreviewOpen(false);
                        setSelectedRecordForPreview(null);
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }
