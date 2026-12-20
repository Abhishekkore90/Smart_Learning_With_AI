import { createFileRoute, useNavigate } from "@tanstack/react-router";
import React, { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
} from "firebase/firestore";
import {
  ArrowLeft,
  DollarSign,
  CreditCard,
  CheckCircle2,
  Lock,
  Unlock,
  Save,
  Search,
  Users,
  Sparkles,
  Award,
  Loader2,
  UserCheck,
  Shield,
  Trash2,
  Plus,
  X,
  ChevronRight,
  User,
  Sliders,
  Settings,
  Check,
  AlertCircle,
  LogIn,
  Clock,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { invalidateModulePricingCache } from "@/utils/firestoreReadCache";

const ADMIN_PAYMENTS_CACHE_KEY = "sgk_admin_module_payments_cache_v1";
const ADMIN_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

export const Route = createFileRoute("/admin/module-payments")({
  component: AdminModulePaymentsPage,
});

interface ModulePricing {
  id: string;
  title: string;
  price: number;
  enabled: boolean;
  features?: string[];
  validityDays?: number;
  description?: string;
  upiId?: string;
  qrImageUrl?: string;
  perStudentPrice?: number;
  freeStudentQuota?: number;
  monthlyPrice?: number;
  yearlyPrice?: number;
  classPrices?: Record<string, number>;
}

interface TeacherPaymentRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  teacherPhone: string;
  moduleId: string;
  moduleTitle: string;
  amount: number;
  razorpayPaymentId: string;
  razorpayOrderId?: string;
  paymentMethod?: string;
  utrNumber?: string;
  status: string;
  paidAt: string;
  expiresAt?: string;
}

interface UniqueTeacher {
  teacherId: string;
  teacherName: string;
  teacherEmail?: string;
  teacherPhone?: string;
  loginProvider?: "google" | "facebook" | "manual";
}

const CLASS_WISE_ACCESS_MODULES = new Set(["annual-monthly-planning", "teaching-record"]);

const ACCESS_CLASS_OPTIONS: { id: string; label: string }[] = [
  { id: "1st", label: "१ ली" },
  { id: "2nd", label: "२ री" },
  { id: "3rd", label: "३ री" },
  { id: "4th", label: "४ थी" },
  { id: "5th", label: "५ वी" },
  { id: "6th", label: "६ वी" },
  { id: "7th", label: "७ वी" },
  { id: "8th", label: "८ वी" },
];

const DEFAULT_MODULES: { id: string; title: string; defaultPrice: number }[] = [
  { id: "timetable", title: "१. वेळापत्रक (Timetable)", defaultPrice: 0 },
  { id: "templates", title: "२. टेम्पलेट (Templates)", defaultPrice: 149 },
  { id: "special-day", title: "३. परिपाठ (Daily Assembly & Paripath)", defaultPrice: 299 },
  { id: "meeting-register", title: "४. मासिक सभा (Meeting Register)", defaultPrice: 99 },
  { id: "mdm-register", title: "५. माध्यान्ह भोजन (MDM Register)", defaultPrice: 149 },
  { id: "sqaf-register", title: "६. SQAAF मूल्यमापन (SQAAF)", defaultPrice: 299 },
  { id: "cce-result", title: "७. CCE निकाल (CCE Result)", defaultPrice: 199 },
  { id: "hpc-card", title: "८. Holistic Progress Card (HPC)", defaultPrice: 199 },
  { id: "stats-teacher", title: "९. शिक्षक संचिका (Teacher Portfolio)", defaultPrice: 99 },
  { id: "annual-monthly-planning", title: "१०. वार्षिक नियोजन, मासिक नियोजन व प्रश्नपेढी (Planning & Question Bank)", defaultPrice: 199 },
  { id: "teaching-record", title: "११. दैनिक अध्यापन टाचणवही (Teaching Diary)", defaultPrice: 199 },
  { id: "stats-student", title: "१२. विद्यार्थी संचिका (Student Portfolio)", defaultPrice: 99 },
  { id: "homework", title: "१३. दैनिक गृहपाठ (Daily Homework)", defaultPrice: 149 },
  { id: "question-paper", title: "१४. आकारिक व संकलित मूल्यमापन", defaultPrice: 199 },
];

function AdminModulePaymentsPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"pricing" | "history" | "access">("access");

  // Logged users state
  const [loggedUsers, setLoggedUsers] = useState<any[]>([]);
  const [loggedUsersSearch, setLoggedUsersSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [pricings, setPricings] = useState<Record<string, ModulePricing>>({});
  const [payments, setPayments] = useState<TeacherPaymentRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState("");

  // Access grant state
  const [accessRecords, setAccessRecords] = useState<any[]>([]);
  const [usersTeachers, setUsersTeachers] = useState<any[]>([]);
  const [teachersList, setTeachersList] = useState<any[]>([]);
  const [accessSearchTerm, setAccessSearchTerm] = useState("");
  
  // Selected Teacher Modal State
  const [selectedTeacher, setSelectedTeacher] = useState<UniqueTeacher | null>(null);

  // New Teacher Add Form State
  const [newTeacherId, setNewTeacherId] = useState("");
  const [newTeacherName, setNewTeacherName] = useState("");
  const [addingTeacher, setAddingTeacher] = useState(false);

  useEffect(() => {
    const isAdmin =
      typeof window !== "undefined" &&
      (sessionStorage.getItem("is_super_admin") === "true" ||
        localStorage.getItem("is_super_admin") === "true");
    if (!isAdmin) {
      navigate({ to: "/admin/login" });
      return;
    }

    let active = true;

    const loadAllAdminPaymentData = async () => {
      try {
        // 1. Fetch module pricing once
        const pricingSnap = await getDocs(collection(db, "cce_module_pricing"));
        if (!active) return;
        const map: Record<string, ModulePricing> = {};
        pricingSnap.docs.forEach((d) => {
          const dData = d.data() as ModulePricing;
          if (dData.features && Array.isArray(dData.features)) {
            dData.features = dData.features.filter(
              (f) => !f.toLowerCase().includes("cce") && !f.includes("CCE") && !f.includes("अन्लिमिटेड CCE")
            );
          }
          map[d.id] = dData;
        });

        DEFAULT_MODULES.forEach((mod) => {
          const isPerStudentMod = mod.id === "hpc-card" || mod.id === "cce-result";
          const defaultPerStudentRate = mod.id === "hpc-card" ? 10 : 5;
          if (!map[mod.id]) {
            map[mod.id] = {
              id: mod.id,
              title: mod.title,
              price: isPerStudentMod ? defaultPerStudentRate : mod.defaultPrice,
              enabled: isPerStudentMod ? true : mod.defaultPrice > 0,
              ...(isPerStudentMod
                ? { perStudentPrice: defaultPerStudentRate, freeStudentQuota: 5 }
                : {}),
              features: mod.id === "teaching-record" ? [
                "१-दिवस पाठ टाचण पाहणे मोफत (Free Preview)",
                "संपूर्ण १० दिवसांच्या एकत्रित फाईल्स ॲक्सेस",
                "अमर्यादित PDF डाऊनलोड व प्रिंट सुविधा",
                "संपूर्ण शैक्षणिक वर्ष २०२६-२७ (३१ मे पर्यंत) वैधता",
              ] : [
                "PDF & एक्सेल रिपोर्ट डाऊनलोड",
                "सुरक्षित क्लाऊड बॅकअप",
                "24/7 व्हॉट्सॲप आणि फोन सपोर्ट सुविधा",
              ],
              validityDays: 365,
            };
          } else {
            map[mod.id].title = mod.title;
            if (isPerStudentMod) {
              const existing = map[mod.id];
              const resolvedRate =
                typeof existing.perStudentPrice === "number"
                  ? existing.perStudentPrice
                  : existing.enabled
                  ? existing.price > 0
                    ? existing.price
                    : defaultPerStudentRate
                  : 0;
              map[mod.id] = {
                ...existing,
                perStudentPrice: resolvedRate,
                freeStudentQuota: existing.freeStudentQuota ?? 5,
                price: resolvedRate,
              };
            }
          }
        });
        setPricings(map);
        setLoading(false);
      } catch (err) {
        console.warn("Admin pricing fetch warning:", err);
        if (active) setLoading(false);
      }
    };

    loadAllAdminPaymentData();

    // 2. Fetch teacher payment records from teacher_module_payments, razorpay_transactions, digital_school_payments & direct Razorpay API
    let modPayments: TeacherPaymentRecord[] = [];
    let rzpTransactions: TeacherPaymentRecord[] = [];
    let digitalPayments: TeacherPaymentRecord[] = [];
    let razorpayDirectPayments: TeacherPaymentRecord[] = [];

    const normalizeRecord = (raw: any, docId: string, source: string): TeacherPaymentRecord => {
      const paidAtRaw = raw.paidAt || raw.createdAt || raw.timestamp;
      const paidAt =
        typeof paidAtRaw === "string"
          ? paidAtRaw
          : paidAtRaw?.toDate?.()?.toISOString?.() || "";
      return {
        id: docId,
        teacherId: raw.teacherId || raw.userId || raw.udiseNo || docId,
        teacherName: raw.teacherName || raw.customerName || raw.schoolName || raw.teacherEmail || "-",
        teacherEmail: raw.teacherEmail || raw.email || "",
        teacherPhone: raw.teacherPhone || raw.phone || "",
        moduleId: raw.moduleId || raw.planId || (source === "digital" ? "digital-school" : ""),
        moduleTitle: raw.moduleTitle || raw.planTitle || raw.moduleId || "-",
        amount: Number(raw.amount) || 0,
        razorpayPaymentId: raw.razorpayPaymentId || raw.paymentId || "",
        razorpayOrderId: raw.razorpayOrderId || raw.orderId || "",
        paymentMethod: raw.paymentMethod || (raw.razorpayPaymentId || raw.paymentId ? "RAZORPAY" : ""),
        utrNumber: raw.utrNumber || "",
        status: raw.status || "SUCCESS",
        paidAt,
        expiresAt: raw.expiresAt || raw.validTill || "",
      };
    };

    const rebuildMergedPayments = () => {
      const seenPayIds = new Set<string>();
      const merged: TeacherPaymentRecord[] = [];

      const pushList = (items: TeacherPaymentRecord[]) => {
        for (const item of items) {
          const payKey = (item.razorpayPaymentId || "").trim();
          if (payKey) {
            if (seenPayIds.has(payKey)) continue;
            seenPayIds.add(payKey);
          }
          merged.push(item);
        }
      };

      // Prefer immutable razorpay_transactions first, then direct Razorpay captured payments, then digital_school_payments & teacher_module_payments
      pushList(rzpTransactions);
      pushList(razorpayDirectPayments);
      pushList(digitalPayments);
      pushList(modPayments);

      merged.sort((a, b) => new Date(b.paidAt || 0).getTime() - new Date(a.paidAt || 0).getTime());
      setPayments(merged);
    };

    const loadCollections = async (forceRefresh = false) => {
      try {
        if (!forceRefresh && typeof window !== "undefined") {
          try {
            const raw = sessionStorage.getItem(ADMIN_PAYMENTS_CACHE_KEY);
            if (raw) {
              const cached = JSON.parse(raw);
              if (cached?.ts && Date.now() - cached.ts < ADMIN_CACHE_TTL_MS) {
                modPayments = cached.modPayments || [];
                rzpTransactions = cached.rzpTransactions || [];
                digitalPayments = cached.digitalPayments || [];
                razorpayDirectPayments = cached.razorpayDirectPayments || [];
                rebuildMergedPayments();
                setAccessRecords(cached.accessRecords || []);
                setUsersTeachers(cached.usersTeachers || []);
                setTeachersList(cached.teachersList || []);
                setLoggedUsers(cached.loggedUsers || []);
                return;
              }
            }
          } catch {
            // ignore storage errors
          }
        }

        const fetchUsersPromise = getDocs(
          query(collection(db, "users"), where("role", "!=", "student"), limit(500))
        ).catch(() => getDocs(query(collection(db, "users"), limit(500))));

        const isLocal =
          typeof window !== "undefined" &&
          (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");
        const rzpApiUrl = isLocal
          ? "/api/get_razorpay_payments?count=100"
          : "https://sgkbrainova.com/get_razorpay_payments.php?count=100";
        const adminToken =
          (import.meta as any).env?.VITE_ADMIN_PAYMENT_TOKEN || "sgk_admin_rzp_2026_lock";

        const fetchRazorpayDirectPromise = fetch(rzpApiUrl, {
          method: "GET",
          headers: { "X-Admin-Token": adminToken },
        })
          .then(async (r) => (r.ok ? r.json() : { items: [] }))
          .catch(() => ({ items: [] }));

        const [snapPay, snapRzp, snapDigital, snapAccess, snapUsers, snapTeachers, snapLogged, rzpDirectRes] =
          await Promise.all([
            getDocs(query(collection(db, "teacher_module_payments"), limit(500))),
            getDocs(query(collection(db, "razorpay_transactions"), limit(500))),
            getDocs(query(collection(db, "digital_school_payments"), limit(500))),
            getDocs(query(collection(db, "teacher_module_access"), limit(500))),
            fetchUsersPromise,
            getDocs(query(collection(db, "teachers"), limit(500))),
            getDocs(query(collection(db, "logged_users"), limit(500))),
            fetchRazorpayDirectPromise,
          ]);
        if (!active) return;

        modPayments = snapPay.docs.map((d) => normalizeRecord(d.data(), d.id, "module"));
        rzpTransactions = snapRzp.docs.map((d) => normalizeRecord(d.data(), d.id, "rzp"));
        digitalPayments = snapDigital.docs.map((d) => normalizeRecord(d.data(), d.id, "digital"));

        const directItems = Array.isArray(rzpDirectRes?.items) ? rzpDirectRes.items : [];
        razorpayDirectPayments = directItems
          .filter((item: any) => item && item.status === "captured")
          .map((item: any) => {
            const rawCreated = item.created_at;
            const paidAt =
              typeof rawCreated === "number"
                ? new Date(rawCreated * 1000).toISOString()
                : typeof rawCreated === "string" && rawCreated
                  ? /^\d+$/.test(rawCreated)
                    ? new Date(Number(rawCreated) * 1000).toISOString()
                    : rawCreated
                  : "";
            return {
              id: item.id || "",
              teacherId: item.notes?.teacherId || item.email || item.contact || item.id || "razorpay",
              teacherName: item.notes?.teacherName || item.email || item.contact || "Razorpay User",
              teacherEmail: item.email || item.notes?.teacherEmail || "",
              teacherPhone: item.contact || item.notes?.teacherPhone || "",
              moduleId: item.notes?.moduleId || "",
              moduleTitle: item.notes?.moduleTitle || item.description || "Razorpay Payment",
              amount: Math.round((Number(item.amount) || 0) / 100),
              razorpayPaymentId: item.id || "",
              razorpayOrderId: item.order_id || "",
              paymentMethod: item.method ? `RAZORPAY (${String(item.method).toUpperCase()})` : "RAZORPAY",
              utrNumber: "",
              status: "SUCCESS",
              paidAt,
              expiresAt: "",
            };
          });

        rebuildMergedPayments();

        const nextAccess = snapAccess.docs.map((d) => ({ id: d.id, ...d.data() }));
        const nextUsers = snapUsers.docs.map((d) => ({ id: d.id, ...d.data() }));
        const nextTeachers = snapTeachers.docs.map((d) => ({ id: d.id, ...d.data() }));

        setAccessRecords(nextAccess);
        setUsersTeachers(nextUsers);
        setTeachersList(nextTeachers);

        const loggedList = snapLogged.docs.map((d) => ({ id: d.id, ...d.data() }));
        loggedList.sort((a: any, b: any) => {
          const aTime = a.lastLoginAt?.toMillis?.() || 0;
          const bTime = b.lastLoginAt?.toMillis?.() || 0;
          return bTime - aTime;
        });
        setLoggedUsers(loggedList);

        try {
          sessionStorage.setItem(
            ADMIN_PAYMENTS_CACHE_KEY,
            JSON.stringify({
              ts: Date.now(),
              modPayments,
              rzpTransactions,
              digitalPayments,
              razorpayDirectPayments,
              accessRecords: nextAccess,
              usersTeachers: nextUsers,
              teachersList: nextTeachers,
              loggedUsers: loggedList,
            })
          );
        } catch {
          // ignore storage quota errors
        }
      } catch (err) {
        console.warn("Admin payment collections fetch warning:", err);
      }
    };

    (window as any).__reloadAdminModulePayments = () => loadCollections(true);
    loadCollections(false);

    return () => {
      active = false;
      delete (window as any).__reloadAdminModulePayments;
    };
  }, []);

  const handlePriceChange = (id: string, price: number) => {
    setPricings((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        price: Math.max(0, price),
        enabled: price > 0 ? (prev[id]?.enabled ?? true) : false,
      },
    }));
  };

  const handleToggleEnable = (id: string, enabled: boolean) => {
    setPricings((prev) => {
      const current = prev[id];
      if (!current) return prev;

      if (!enabled) {
        return {
          ...prev,
          [id]: {
            ...current,
            enabled: false,
          },
        };
      }

      const next: ModulePricing = { ...current, enabled: true };
      if (id === "cce-result" || id === "hpc-card") {
        const fallbackRate = id === "hpc-card" ? 10 : 5;
        const rate =
          (current.perStudentPrice ?? 0) > 0
            ? (current.perStudentPrice as number)
            : fallbackRate;
        next.perStudentPrice = rate;
        next.price = rate;
        next.freeStudentQuota = current.freeStudentQuota ?? 5;
      } else if (id === "meeting-register" || id === "mdm-register") {
        if (
          (current.monthlyPrice ?? 0) === 0 &&
          (current.yearlyPrice ?? 0) === 0 &&
          (current.price ?? 0) === 0
        ) {
          next.monthlyPrice = 50;
          next.yearlyPrice = 299;
          next.price = 299;
        }
      } else {
        const hasClassPrices =
          current.classPrices &&
          Object.values(current.classPrices).some((p) => typeof p === "number" && p > 0);
        if (!hasClassPrices && (current.price ?? 0) === 0) {
          const defMod = DEFAULT_MODULES.find((m) => m.id === id);
          next.price = defMod && defMod.defaultPrice > 0 ? defMod.defaultPrice : 149;
        }
      }

      return {
        ...prev,
        [id]: next,
      };
    });
  };

  const normalizeModulePricingForSave = (modId: string, rawItem: ModulePricing): ModulePricing => {
    const cleanFeatures = (rawItem.features || []).filter(
      (f) => !f.toLowerCase().includes("cce") && !f.includes("CCE") && !f.includes("अन्लिमिटेड CCE")
    );
    const normalized: ModulePricing = {
      ...rawItem,
      features: cleanFeatures.length > 0 ? cleanFeatures : [
        "PDF & एक्सेल रिपोर्ट डाऊनलोड",
        "सुरक्षित क्लाऊड बॅकअप",
        "24/7 व्हॉट्सॲप आणि फोन सपोर्ट सुविधा",
      ],
    };
    if (modId === "cce-result" || modId === "hpc-card") {
      const fallbackRate = modId === "hpc-card" ? 10 : 5;
      const rate =
        typeof rawItem.perStudentPrice === "number"
          ? rawItem.perStudentPrice
          : rawItem.enabled
          ? fallbackRate
          : 0;
      normalized.perStudentPrice = rate;
      normalized.freeStudentQuota = rawItem.freeStudentQuota ?? 5;
      normalized.price = rate;
    }
    return normalized;
  };

  const handleSavePricing = async (modId: string) => {
    const rawItem = pricings[modId];
    if (!rawItem) return;
    setSaving(true);
    try {
      const item = normalizeModulePricingForSave(modId, rawItem);
      await setDoc(doc(db, "cce_module_pricing", modId), item, { merge: true });
      if (modId === "special-day") {
        await setDoc(doc(db, "cce_module_pricing", "paripath"), { ...item, id: "paripath" }, { merge: true });
      } else if (modId === "annual-monthly-planning") {
        await setDoc(doc(db, "cce_module_pricing", "academic-planning"), { ...item, id: "academic-planning" }, { merge: true });
        await setDoc(doc(db, "cce_module_pricing", "question-bank"), { ...item, id: "question-bank" }, { merge: true });
      } else if (modId === "teaching-record") {
        await setDoc(doc(db, "cce_module_pricing", "teaching-record-notebook"), { ...item, id: "teaching-record-notebook" }, { merge: true });
      }
      setPricings((prev) => ({ ...prev, [modId]: item }));
      invalidateModulePricingCache();
      toast.success(`'${item.title}' चे दर यशस्वीरित्या जतन झाले!`);
    } catch (err: any) {
      toast.error("जतन अयशस्वी: " + err.message);
    }
    setSaving(false);
  };

  const handleSaveAllPricing = async () => {
    setSaving(true);
    try {
      const nextPricings: Record<string, ModulePricing> = { ...pricings };
      for (const [modId, rawItem] of Object.entries(pricings)) {
        const item = normalizeModulePricingForSave(modId, rawItem);
        nextPricings[modId] = item;
        await setDoc(doc(db, "cce_module_pricing", modId), item, { merge: true });
        if (modId === "special-day") {
          await setDoc(doc(db, "cce_module_pricing", "paripath"), { ...item, id: "paripath" }, { merge: true });
        } else if (modId === "annual-monthly-planning") {
          await setDoc(doc(db, "cce_module_pricing", "academic-planning"), { ...item, id: "academic-planning" }, { merge: true });
          await setDoc(doc(db, "cce_module_pricing", "question-bank"), { ...item, id: "question-bank" }, { merge: true });
        } else if (modId === "teaching-record") {
          await setDoc(doc(db, "cce_module_pricing", "teaching-record-notebook"), { ...item, id: "teaching-record-notebook" }, { merge: true });
        }
      }
      setPricings(nextPricings);
      invalidateModulePricingCache();
      toast.success("सर्व मॉड्यूल्सचे दर यशस्वीरित्या जतन झाले!");
    } catch (err: any) {
      toast.error("जतन अयशस्वी: " + err.message);
    }
    setSaving(false);
  };

  // Compile list of ALL unique real teachers & logged-in users (from users, teachers, and logged_users)
  const teacherMap = new Map<string, UniqueTeacher>();
  const uniqueTeachersMap = new Map<string, UniqueTeacher>();

  const addAccountToTeacherMap = (u: any, fromLoggedUsers = false) => {
    // Exclude student accounts added in CCE or having student role/IDs/teacherId
    const isStudent =
      u.role === "student" ||
      u.isStudent === true ||
      !!u.teacherId ||
      (typeof u.id === "string" && u.id.startsWith("student_")) ||
      (typeof u.uid === "string" && u.uid.startsWith("student_"));

    if (isStudent) return;

    const email = (u.email || "").trim().toLowerCase();
    const phone = (u.phone || u.phoneNumber || u.mobile || "").trim();

    // Verify it's a genuine registered/logged-in account (email, phone, teacher role, or logged_users entry)
    const isRealUser =
      fromLoggedUsers ||
      (email !== "" && email.includes("@")) ||
      phone !== "" ||
      u.role === "teacher" ||
      u.is_teacher === true ||
      u.isTeacher === true;

    if (!isRealUser) return;

    const id = u.uid || u.id;
    const uniqueKey = (email || id || "").toLowerCase().trim();
    if (!uniqueKey) return;

    const name =
      u.displayName ||
      u.name ||
      u.teacherName ||
      u.fullName ||
      u.schoolName ||
      (email ? email.split("@")[0] : id);

    const rawProvider = String(u.provider || "").toLowerCase().trim();
    const resolvedProvider: "google" | "facebook" | "manual" | undefined =
      rawProvider === "google" || rawProvider === "facebook" || rawProvider === "manual"
        ? (rawProvider as "google" | "facebook" | "manual")
        : fromLoggedUsers
        ? "manual"
        : undefined;

    const existing =
      uniqueTeachersMap.get(uniqueKey) ||
      (id ? teacherMap.get(id) : undefined) ||
      (email ? teacherMap.get(email) : undefined);

    if (existing) {
      if (name && (!existing.teacherName || existing.teacherName === existing.teacherId)) {
        existing.teacherName = name;
      }
      if (phone && !existing.teacherPhone) {
        existing.teacherPhone = phone;
      }
      if ((u.email || "").trim() && !existing.teacherEmail) {
        existing.teacherEmail = u.email.trim();
      }
      if (resolvedProvider && (!existing.loginProvider || fromLoggedUsers)) {
        existing.loginProvider = resolvedProvider;
      }
      return;
    }

    const teacherObj: UniqueTeacher = {
      teacherId: id || email,
      teacherName: name,
      teacherEmail: u.email || (id && id.includes("@") ? id : ""),
      teacherPhone: phone,
      loginProvider: resolvedProvider,
    };

    uniqueTeachersMap.set(uniqueKey, teacherObj);
    if (id) teacherMap.set(id, teacherObj);
    if (email) teacherMap.set(email, teacherObj);
  };

  // 1. Merge users (non-students), teachers collection, and all logged_users (Google, Facebook, Email, UDISE)
  usersTeachers.forEach((u) => addAccountToTeacherMap(u, false));
  teachersList.forEach((u) => addAccountToTeacherMap(u, false));
  loggedUsers.forEach((u) => addAccountToTeacherMap(u, true));

  // 2. Enhance metadata for existing real users from access & payment logs (without creating fake users)
  accessRecords.forEach((a) => {
    if (a.teacherId) {
      const emailKey = (a.teacherEmail || a.teacherId || "").trim().toLowerCase();
      const existing = teacherMap.get(a.teacherId) || (emailKey ? teacherMap.get(emailKey) : undefined);
      if (existing && a.teacherName && existing.teacherName === existing.teacherId) {
        existing.teacherName = a.teacherName;
      }
    }
  });

  payments.forEach((p) => {
    if (p.teacherId) {
      const emailKey = (p.teacherEmail || p.teacherId || "").trim().toLowerCase();
      const existing = teacherMap.get(p.teacherId) || (emailKey ? teacherMap.get(emailKey) : undefined);
      if (existing && p.teacherPhone && !existing.teacherPhone) {
        existing.teacherPhone = p.teacherPhone;
      }
    }
  });

  const allTeachers = Array.from(uniqueTeachersMap.values());

  const filteredTeachers = allTeachers.filter((t) => {
    const term = accessSearchTerm.toLowerCase();
    return (
      (t.teacherName || "").toLowerCase().includes(term) ||
      (t.teacherId || "").toLowerCase().includes(term) ||
      (t.teacherEmail || "").toLowerCase().includes(term) ||
      (t.teacherPhone || "").toLowerCase().includes(term)
    );
  });

  const filteredPayments = payments.filter((p) => {
    // Exclude manual UPI QR payments (never exclude actual Razorpay pay_ transactions)
    const hasRazorpayId = String(p.razorpayPaymentId || "").startsWith("pay_");
    const isUpiQr =
      p.paymentMethod === "UPI_QR" ||
      (!hasRazorpayId && typeof p.utrNumber === "string" && p.utrNumber.trim() !== "");
    if (isUpiQr) return false;

    const statusUpper = String(p.status || "SUCCESS").toUpperCase();
    if (statusUpper === "FAILED" || statusUpper === "CANCELLED") return false;

    const term = searchTerm.toLowerCase();
    return (
      (p.teacherName || "").toLowerCase().includes(term) ||
      (p.teacherEmail || "").toLowerCase().includes(term) ||
      (p.teacherPhone || "").toLowerCase().includes(term) ||
      (p.moduleTitle || "").toLowerCase().includes(term) ||
      (p.razorpayPaymentId || "").toLowerCase().includes(term)
    );
  });

  const totalRevenue = filteredPayments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);

  const matchesTeacherAccess = (r: any, tId: string, tEmail?: string) => {
    if (!r || r.status !== "GRANTED") return false;
    if (tId && r.teacherId === tId) return true;
    const cleanEmail = (tEmail || "").trim().toLowerCase();
    if (cleanEmail) {
      const recEmail = String(r.teacherEmail || "").trim().toLowerCase();
      const recId = String(r.teacherId || "").trim().toLowerCase();
      if (recEmail === cleanEmail || recId === cleanEmail) return true;
    }
    return false;
  };

  // Check if specific module is granted to a teacher
  const isModuleGranted = (tId: string, mId: string, tEmail?: string) => {
    const resolvedEmail = tEmail ?? teacherMap.get(tId)?.teacherEmail;
    const isAll = accessRecords.some(
      (r) => matchesTeacherAccess(r, tId, resolvedEmail) && r.moduleId === "ALL"
    );
    if (isAll) return true;
    return accessRecords.some(
      (r) => matchesTeacherAccess(r, tId, resolvedEmail) && r.moduleId === mId
    );
  };

  // Resolve class-wise access for modules that support per-class grants
  const getModuleGrantedClasses = (
    tId: string,
    mId: string,
    tEmail?: string
  ): { isAllClasses: boolean; classes: string[] } => {
    const resolvedEmail = tEmail ?? teacherMap.get(tId)?.teacherEmail;
    const matching = accessRecords.filter(
      (r) => matchesTeacherAccess(r, tId, resolvedEmail) && (r.moduleId === "ALL" || r.moduleId === mId)
    );
    if (matching.length === 0) return { isAllClasses: false, classes: [] };

    const hasFullGrant = matching.some(
      (r) =>
        r.moduleId === "ALL" ||
        (!Array.isArray(r.unlockedClasses) && !r.unlockedClass)
    );
    if (hasFullGrant) return { isAllClasses: true, classes: [] };

    const classSet = new Set<string>();
    matching.forEach((r) => {
      if (Array.isArray(r.unlockedClasses)) {
        r.unlockedClasses.forEach((c: string) => c && classSet.add(c));
      }
      if (r.unlockedClass) {
        classSet.add(r.unlockedClass);
      }
    });
    return { isAllClasses: false, classes: Array.from(classSet) };
  };

  // Check if ALL modules access is granted
  const isAllModulesGranted = (tId: string, tEmail?: string) => {
    const resolvedEmail = tEmail ?? teacherMap.get(tId)?.teacherEmail;
    return accessRecords.some(
      (r) => matchesTeacherAccess(r, tId, resolvedEmail) && r.moduleId === "ALL"
    );
  };

  // Count active granted modules for a teacher
  const getActiveModuleCount = (tId: string, tEmail?: string) => {
    if (isAllModulesGranted(tId, tEmail)) return DEFAULT_MODULES.length;
    return DEFAULT_MODULES.filter((m) => isModuleGranted(tId, m.id, tEmail)).length;
  };

  // Match successful paid subscriptions strictly for this teacher (never affects other users)
  const getTeacherPaidPayments = (teacher: UniqueTeacher) => {
    const tId = (teacher.teacherId || "").trim();
    const tEmail = (teacher.teacherEmail || (tId.includes("@") ? tId : "")).trim().toLowerCase();
    const tPhone = (teacher.teacherPhone || "").replace(/\D/g, "").slice(-10);

    return filteredPayments.filter((p) => {
      if (tId && p.teacherId === tId) return true;
      const pEmail = (p.teacherEmail || "").trim().toLowerCase();
      const pIdLower = (p.teacherId || "").trim().toLowerCase();
      if (tEmail && (pEmail === tEmail || pIdLower === tEmail)) return true;
      const pPhone = (p.teacherPhone || "").replace(/\D/g, "").slice(-10);
      if (tPhone && tPhone.length >= 10 && pPhone === tPhone) return true;
      return false;
    });
  };

  const getModulePaidPayment = (paidList: TeacherPaymentRecord[], modId: string, modTitle: string) => {
    const modTitleLower = modTitle.toLowerCase();
    const shortName = modTitleLower.replace(/^\d+\.\s*/, "").split("(")[0].trim();
    return paidList.find((p) => {
      if (p.moduleId === modId || p.moduleId === "ALL") return true;
      const pTitle = (p.moduleTitle || "").toLowerCase();
      if (shortName && pTitle.includes(shortName)) return true;
      return false;
    });
  };

  // Toggle individual module access for a teacher (strictly scoped to this single teacher)
  const handleToggleModuleAccess = async (teacher: UniqueTeacher, moduleId: string, isCurrentlyOn: boolean) => {
    const tId = (teacher.teacherId || "").trim();
    if (!tId) return;
    const tEmail = (teacher.teacherEmail || (tId.includes("@") ? tId : "")).trim();
    const docKey = `${tId}_${moduleId}`;
    const allDocKey = `${tId}_ALL`;

    try {
      if (isCurrentlyOn) {
        // TURN OFF for this user only
        const matchingToDelete = accessRecords.filter(
          (r) => matchesTeacherAccess(r, tId, tEmail) && (r.moduleId === moduleId || r.moduleId === "ALL")
        );
        await Promise.all([
          deleteDoc(doc(db, "teacher_module_access", docKey)),
          ...matchingToDelete.map((r) => deleteDoc(doc(db, "teacher_module_access", r.id))),
        ]);

        // If ALL access was ON, remove ALL doc and grant individual access to all OTHER modules for this user only
        const allSnap = await getDoc(doc(db, "teacher_module_access", allDocKey));
        const hadAll =
          allSnap.exists() ||
          matchingToDelete.some((r) => r.moduleId === "ALL");

        const newlyGrantedOthers: any[] = [];
        if (hadAll) {
          await deleteDoc(doc(db, "teacher_module_access", allDocKey));
          const grantedAt = new Date().toISOString();
          await Promise.all(
            DEFAULT_MODULES.filter((mod) => mod.id !== moduleId).map((mod) => {
              const mKey = `${tId}_${mod.id}`;
              const payload = {
                id: mKey,
                teacherId: tId,
                teacherEmail: tEmail,
                teacherName: teacher.teacherName,
                moduleId: mod.id,
                moduleTitle: mod.title,
                status: "GRANTED",
                grantedAt,
              };
              newlyGrantedOthers.push(payload);
              return setDoc(doc(db, "teacher_module_access", mKey), payload);
            })
          );
        }

        setAccessRecords((prev) => {
          const filtered = prev.filter(
            (r) => !(matchesTeacherAccess(r, tId, tEmail) && (r.moduleId === moduleId || r.moduleId === "ALL"))
          );
          if (newlyGrantedOthers.length === 0) return filtered;
          const existingIds = new Set(filtered.map((r) => r.id));
          return [...filtered, ...newlyGrantedOthers.filter((n) => !existingIds.has(n.id))];
        });
        toast.success(`'${DEFAULT_MODULES.find((m) => m.id === moduleId)?.title || moduleId}' ॲक्सेस बंद केला!`);
      } else {
        // TURN ON for this user only
        const now = new Date();
        const expYear = now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear();
        const academicYearEnd = new Date(expYear, 4, 31, 23, 59, 59, 999).toISOString();
        const academicYearLabel = `${now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1}-${(now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear()).toString().slice(-2)}`;

        const modTitle = DEFAULT_MODULES.find((m) => m.id === moduleId)?.title || moduleId;
        const payload = {
          id: docKey,
          teacherId: tId,
          teacherEmail: tEmail,
          teacherName: teacher.teacherName,
          moduleId,
          moduleTitle: modTitle,
          status: "GRANTED",
          grantedAt: new Date().toISOString(),
          validTill: academicYearEnd,
          academicYear: academicYearLabel,
        };
        await setDoc(doc(db, "teacher_module_access", docKey), payload);
        setAccessRecords((prev) => [...prev.filter((r) => r.id !== docKey), payload]);
        toast.success(`'${modTitle}' ॲक्सेस चालू केला!`);
      }
    } catch (err: any) {
      toast.error("ॲक्सेस बदलताना त्रुटी: " + err.message);
    }
  };

  // Toggle class-wise access for Planning & Teaching Diary modules
  const handleToggleModuleClassAccess = async (
    teacher: UniqueTeacher,
    moduleId: string,
    targetClassId: string | "ALL"
  ) => {
    const tId = (teacher.teacherId || "").trim();
    if (!tId) return;
    const tEmail = (teacher.teacherEmail || (tId.includes("@") ? tId : "")).trim();
    const docKey = `${tId}_${moduleId}`;
    const allDocKey = `${tId}_ALL`;
    const modTitle = DEFAULT_MODULES.find((m) => m.id === moduleId)?.title || moduleId;

    const now = new Date();
    const expYear = now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear();
    const academicYearEnd = new Date(expYear, 4, 31, 23, 59, 59, 999).toISOString();
    const academicYearLabel = `${now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1}-${(now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear()).toString().slice(-2)}`;

    try {
      const current = getModuleGrantedClasses(tId, moduleId, tEmail);

      // Expand ALL doc into individual module grants if restricting a single module
      const allSnap = await getDoc(doc(db, "teacher_module_access", allDocKey));
      const matchingAllDocs = accessRecords.filter(
        (r) => matchesTeacherAccess(r, tId, tEmail) && r.moduleId === "ALL"
      );
      const hadAll = allSnap.exists() || matchingAllDocs.length > 0;
      const newlyGrantedOthers: any[] = [];

      if (hadAll && targetClassId !== "ALL") {
        await Promise.all([
          deleteDoc(doc(db, "teacher_module_access", allDocKey)),
          ...matchingAllDocs.map((r) => deleteDoc(doc(db, "teacher_module_access", r.id))),
        ]);
        const grantedAt = new Date().toISOString();
        await Promise.all(
          DEFAULT_MODULES.filter((mod) => mod.id !== moduleId).map((mod) => {
            const mKey = `${tId}_${mod.id}`;
            const p = {
              id: mKey,
              teacherId: tId,
              teacherEmail: tEmail,
              teacherName: teacher.teacherName,
              moduleId: mod.id,
              moduleTitle: mod.title,
              status: "GRANTED",
              grantedAt,
              validTill: academicYearEnd,
              academicYear: academicYearLabel,
            };
            newlyGrantedOthers.push(p);
            return setDoc(doc(db, "teacher_module_access", mKey), p);
          })
        );
      }

      if (targetClassId === "ALL") {
        if (current.isAllClasses) {
          // Turn OFF completely
          await handleToggleModuleAccess(teacher, moduleId, true);
          return;
        }
        // Grant all classes for this module
        const existingModDocs = accessRecords.filter(
          (r) => matchesTeacherAccess(r, tId, tEmail) && r.moduleId === moduleId && r.id !== docKey
        );
        const payload = {
          id: docKey,
          teacherId: tId,
          teacherEmail: tEmail,
          teacherName: teacher.teacherName,
          moduleId,
          moduleTitle: modTitle,
          status: "GRANTED",
          grantedAt: new Date().toISOString(),
          validTill: academicYearEnd,
          academicYear: academicYearLabel,
        };
        await Promise.all([
          setDoc(doc(db, "teacher_module_access", docKey), payload),
          ...existingModDocs.map((r) => deleteDoc(doc(db, "teacher_module_access", r.id))),
        ]);
        setAccessRecords((prev) => [
          ...prev.filter((r) => !(matchesTeacherAccess(r, tId, tEmail) && r.moduleId === moduleId)),
          payload,
        ]);
        toast.success(`'${modTitle}' साठी सर्व इयत्तांचा ॲक्सेस चालू केला!`);
        return;
      }

      // Specific class toggled
      let nextClasses: string[];
      if (current.isAllClasses) {
        // Restrict from all classes to just the clicked class
        nextClasses = [targetClassId];
      } else if (current.classes.includes(targetClassId)) {
        nextClasses = current.classes.filter((c) => c !== targetClassId);
      } else {
        nextClasses = [...current.classes, targetClassId];
      }

      const existingModDocs = accessRecords.filter(
        (r) => matchesTeacherAccess(r, tId, tEmail) && r.moduleId === moduleId
      );

      if (nextClasses.length === 0) {
        setAccessRecords((prev) => {
          const base = prev.filter(
            (r) => !(matchesTeacherAccess(r, tId, tEmail) && (r.moduleId === moduleId || r.moduleId === "ALL"))
          );
          return [...base, ...newlyGrantedOthers];
        });
        await Promise.all([
          deleteDoc(doc(db, "teacher_module_access", docKey)),
          ...existingModDocs.map((r) => deleteDoc(doc(db, "teacher_module_access", r.id))),
        ]);
        toast.success(`'${modTitle}' ॲक्सेस बंद केला!`);
        return;
      }

      const isAllSelected = nextClasses.length >= ACCESS_CLASS_OPTIONS.length;
      const payload: any = {
        id: docKey,
        teacherId: tId,
        teacherEmail: tEmail,
        teacherName: teacher.teacherName,
        moduleId,
        moduleTitle: modTitle,
        status: "GRANTED",
        grantedAt: new Date().toISOString(),
        validTill: academicYearEnd,
        academicYear: academicYearLabel,
      };
      if (!isAllSelected) {
        payload.unlockedClasses = nextClasses;
        payload.unlockedMedium = "ALL";
      }

      // Optimistic state update so rapid multi-class clicks never overwrite each other
      setAccessRecords((prev) => {
        const base = prev.filter(
          (r) => !(matchesTeacherAccess(r, tId, tEmail) && (r.moduleId === moduleId || r.moduleId === "ALL"))
        );
        return [...base, ...newlyGrantedOthers, payload];
      });

      await Promise.all([
        setDoc(doc(db, "teacher_module_access", docKey), payload),
        ...existingModDocs
          .filter((r) => r.id !== docKey)
          .map((r) => deleteDoc(doc(db, "teacher_module_access", r.id))),
      ]);

      if (isAllSelected) {
        toast.success(`'${modTitle}' साठी सर्व इयत्तांचा ॲक्सेस चालू केला!`);
      } else {
        const labels = nextClasses
          .map((c) => ACCESS_CLASS_OPTIONS.find((o) => o.id === c)?.label || c)
          .join(", ");
        toast.success(`'${modTitle}' साठी फक्त ${labels} चा ॲक्सेस सेट केला!`);
      }
    } catch (err: any) {
      toast.error("वर्गनिहाय ॲक्सेस बदलताना त्रुटी: " + err.message);
    }
  };

  // Toggle ALL modules access for a teacher (strictly scoped to this single teacher)
  const handleToggleAllModules = async (teacher: UniqueTeacher, isCurrentlyAllOn: boolean) => {
    const tId = (teacher.teacherId || "").trim();
    if (!tId) return;
    const tEmail = (teacher.teacherEmail || (tId.includes("@") ? tId : "")).trim();
    const allDocKey = `${tId}_ALL`;

    try {
      if (isCurrentlyAllOn) {
        // TURN OFF ALL for this user only
        const matchingToDelete = accessRecords.filter((r) => matchesTeacherAccess(r, tId, tEmail));
        await Promise.all([
          deleteDoc(doc(db, "teacher_module_access", allDocKey)),
          ...DEFAULT_MODULES.map((mod) => deleteDoc(doc(db, "teacher_module_access", `${tId}_${mod.id}`))),
          ...matchingToDelete.map((r) => deleteDoc(doc(db, "teacher_module_access", r.id))),
        ]);
        setAccessRecords((prev) => prev.filter((r) => !matchesTeacherAccess(r, tId, tEmail)));
        toast.success(`'${teacher.teacherName}' चे सर्व मॉड्यूल्स बंद केले!`);
      } else {
        // TURN ON ALL for this user only
        const now = new Date();
        const expYear = now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear();
        const academicYearEnd = new Date(expYear, 4, 31, 23, 59, 59, 999).toISOString();
        const academicYearLabel = `${now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1}-${(now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear()).toString().slice(-2)}`;
        const grantedAt = new Date().toISOString();

        const allPayload = {
          id: allDocKey,
          teacherId: tId,
          teacherEmail: tEmail,
          teacherName: teacher.teacherName,
          moduleId: "ALL",
          moduleTitle: "सर्व मॉड्यूल्स (All Sections)",
          status: "GRANTED",
          grantedAt,
          validTill: academicYearEnd,
          academicYear: academicYearLabel,
        };

        const modPayloads = DEFAULT_MODULES.map((mod) => ({
          id: `${tId}_${mod.id}`,
          teacherId: tId,
          teacherEmail: tEmail,
          teacherName: teacher.teacherName,
          moduleId: mod.id,
          moduleTitle: mod.title,
          status: "GRANTED",
          grantedAt,
          validTill: academicYearEnd,
          academicYear: academicYearLabel,
        }));

        await Promise.all([
          setDoc(doc(db, "teacher_module_access", allDocKey), allPayload),
          ...modPayloads.map((p) => setDoc(doc(db, "teacher_module_access", p.id), p)),
        ]);

        const updatedIds = new Set([allPayload.id, ...modPayloads.map((p) => p.id)]);
        setAccessRecords((prev) => [...prev.filter((r) => !updatedIds.has(r.id)), allPayload, ...modPayloads]);
        toast.success(`'${teacher.teacherName}' ला सर्व मॉड्यूल्सचा मोफत ॲक्सेस दिला!`);
      }
    } catch (err: any) {
      toast.error("त्रुटी: " + err.message);
    }
  };

  // Add new teacher manually
  const handleAddNewTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeacherId.trim()) {
      toast.error("कृपया शिक्षक आयडी किंवा ई-मेल टाका.");
      return;
    }

    const tId = newTeacherId.trim();
    const tName = newTeacherName.trim() || tId;
    const newT: UniqueTeacher = {
      teacherId: tId,
      teacherName: tName,
      teacherEmail: tId.includes("@") ? tId : "",
    };

    setSelectedTeacher(newT);
    setNewTeacherId("");
    setNewTeacherName("");
    toast.success(`'${tName}' निवडला गेला आहे. आता खालील स्विचेसवरून ॲक्सेस चालू करा!`);
  };

  return (
    <div className="min-h-screen bg-slate-100 font-sans p-4 sm:p-8 select-none">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Header Card */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate({ to: "/admin" })}
              className="p-3 bg-white/10 hover:bg-white/20 active:scale-95 rounded-2xl transition-all cursor-pointer text-white flex items-center justify-center backdrop-blur-md"
            >
              <ArrowLeft className="size-6" />
            </button>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white flex items-center gap-3">
                <CreditCard className="size-8 text-amber-300" /> पर्याय व पेमेंट व्यवस्थापन
              </h1>
              <p className="text-xs sm:text-sm text-blue-200 font-medium mt-1">
                शिक्षकांच्या मॉड्यूल्सचा ॲक्सेस ठरवा, दर नियंत्रित करा व पेमेंट इतिहास पहा
              </p>
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl px-6 py-3 text-center">
            <p className="text-xs font-bold text-blue-200 uppercase tracking-wider">एकूण जमा रक्कम</p>
            <p className="text-2xl font-black text-amber-300 mt-0.5">₹{totalRevenue.toLocaleString("en-IN")}</p>
          </div>
        </div>

        {/* Tab Selector */}
        <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab("access")}
            className={`flex-1 py-3 px-4 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === "access"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Shield className="size-4" />
            <span>शिक्षकांचे ॲक्सेस व्यवस्थापन (Teacher Access)</span>
          </button>
          <button
            onClick={() => setActiveTab("pricing")}
            className={`flex-1 py-3 px-4 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === "pricing"
                ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <DollarSign className="size-4" />
            <span>मॉड्यूल किंमत सेटिंग्स</span>
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`flex-1 py-3 px-4 rounded-xl font-black text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === "history"
                ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Users className="size-4" />
            <span>पेमेंट इतिहास ({filteredPayments.length})</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              try {
                sessionStorage.removeItem(ADMIN_PAYMENTS_CACHE_KEY);
                await (window as any).__reloadAdminModulePayments?.();
                toast.success("डेटा ताजा झाला (Refreshed)!");
              } catch {}
            }}
            className="py-3 px-4 rounded-xl font-black text-xs sm:text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
            title="Firestore मधून ताजा डेटा आणा"
          >
            <RefreshCw className="size-4" />
            <span>Refresh</span>
          </button>
        </div>

        {/* ── TAB 1: TEACHER ACCESS MANAGEMENT (ON/OFF TOGGLES UI) ── */}
        {activeTab === "access" && (
          <div className="space-y-6">
            {/* Top Toolbar: Search & Add Teacher */}
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <UserCheck className="size-5 text-emerald-600" /> शिक्षक खातेनिहाय ॲक्सेस कंट्रोल
                  </h3>
                  <p className="text-xs text-slate-500 font-medium mt-0.5">
                    शिक्षकाच्या खात्यावर क्लिक करा आणि ON/OFF स्विचद्वारे हव्या त्या मॉड्यूल्सचा ॲक्सेस नियंत्रित करा.
                  </p>
                </div>

                {/* Search Bar */}
                <div className="relative w-full sm:w-80">
                  <Search className="size-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    placeholder="शिक्षक नाव, फोन किंवा ई-मेल शोधा..."
                    value={accessSearchTerm}
                    onChange={(e) => setAccessSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* Teachers Cards List (UNIQUE 1 CARD PER TEACHER) */}
            <div className="space-y-3">
              {filteredTeachers.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-3xl border border-dashed border-slate-200">
                  <User className="size-12 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-600">कोणताही शिक्षक आढळला नाही</p>
                  <p className="text-xs text-slate-400 mt-1">कृपया शोध संज्ञा तपासा.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredTeachers.map((teacher) => {
                    const activeCount = getActiveModuleCount(teacher.teacherId);
                    const allGranted = isAllModulesGranted(teacher.teacherId);
                    const paidList = getTeacherPaidPayments(teacher);
                    const paidTotal = paidList.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

                    return (
                      <div
                        key={teacher.teacherId}
                        onClick={() => setSelectedTeacher(teacher)}
                        className={`p-5 rounded-3xl border transition-all cursor-pointer bg-white hover:shadow-md flex items-center justify-between gap-4 group ${
                          allGranted
                            ? "border-emerald-300 bg-emerald-50/30"
                            : activeCount > 0
                            ? "border-blue-200"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`size-12 rounded-2xl flex items-center justify-center font-black text-base shrink-0 shadow-xs ${
                              allGranted
                                ? "bg-emerald-600 text-white"
                                : activeCount > 0
                                ? "bg-blue-600 text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {teacher.teacherName.charAt(0).toUpperCase()}
                          </div>

                          <div className="min-w-0">
                            <h4 className="font-black text-sm text-slate-900 truncate group-hover:text-blue-600 transition-colors">
                              {teacher.teacherName}
                            </h4>
                            <p className="text-[11px] text-slate-500 font-mono font-bold truncate">
                              {teacher.teacherEmail || teacher.teacherPhone || teacher.teacherId}
                            </p>

                            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                              {allGranted ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  <Sparkles className="size-3" /> सर्व {DEFAULT_MODULES.length} मॉड्यूल्स मोफत ॲक्टिव्ह
                                </span>
                              ) : activeCount > 0 ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-800 border border-blue-200">
                                  <Check className="size-3" /> {activeCount} / {DEFAULT_MODULES.length} मॉड्यूल्स ॲक्टिव्ह
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-600 border border-slate-200">
                                  <Lock className="size-3" /> कोणताच ॲक्सेस नाही (Locked)
                                </span>
                              )}

                              {paidList.length > 0 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                                  💳 Paid ₹{paidTotal.toLocaleString("en-IN")} ({paidList.length})
                                </span>
                              )}

                              {teacher.loginProvider === "google" && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-50 text-sky-700 border border-sky-200">
                                  Google
                                </span>
                              )}
                              {teacher.loginProvider === "facebook" && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-50 text-indigo-700 border border-indigo-200">
                                  Facebook
                                </span>
                              )}
                              {teacher.loginProvider === "manual" && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200">
                                  Manual
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <button className="px-3.5 py-2 bg-slate-100 group-hover:bg-blue-600 group-hover:text-white text-slate-700 font-extrabold text-xs rounded-xl transition-all flex items-center gap-1 shrink-0">
                          <span>व्यवस्थापित करा</span>
                          <ChevronRight className="size-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── TAB 2: MODULE PRICING SETTINGS ── */}
        {activeTab === "pricing" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <div>
                <h3 className="text-base font-black text-slate-800">मॉड्यूलनिहाय दर (Pricing Matrix)</h3>
                <p className="text-xs text-slate-500 font-medium">₹0 ठेवल्यास ते मॉड्यूल सर्व शिक्षकांना मोफत उपलब्ध राहील.</p>
              </div>
              <button
                onClick={handleSaveAllPricing}
                disabled={saving}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                <span>सर्व दर जतन करा (Save All)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {DEFAULT_MODULES.map((mod) => {
                const item = pricings[mod.id] || {
                  id: mod.id,
                  title: mod.title,
                  price: mod.defaultPrice,
                  enabled: mod.defaultPrice > 0,
                  validityDays: 365,
                };

                return (
                  <div
                    key={mod.id}
                    className={`p-6 bg-white rounded-3xl border transition-all space-y-4 shadow-sm ${
                      item.enabled &&
                      (item.price > 0 ||
                        (item.perStudentPrice ?? 0) > 0 ||
                        (item.monthlyPrice ?? 0) > 0 ||
                        (item.yearlyPrice ?? 0) > 0)
                        ? "border-blue-300 ring-2 ring-blue-500/10"
                        : "border-slate-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        {(() => {
                          const hasClassPrices =
                            item.classPrices &&
                            Object.values(item.classPrices).some((p) => typeof p === "number" && p > 0);
                          const isPaidSub =
                            item.enabled &&
                            (item.price > 0 ||
                              (item.monthlyPrice ?? 0) > 0 ||
                              (item.yearlyPrice ?? 0) > 0 ||
                              (item.perStudentPrice ?? 0) > 0 ||
                              hasClassPrices);

                          return (
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase tracking-wider ${
                                isPaidSub
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {isPaidSub ? (
                                <>
                                  <Lock className="size-3" /> पेड सबस्क्रिप्शन
                                </>
                              ) : (
                                <>
                                  <Unlock className="size-3" /> मोफत (FREE)
                                </>
                              )}
                            </span>
                          );
                        })()}
                        <h4 className="text-sm font-black text-slate-900 mt-1.5 leading-snug">{mod.title || item.title}</h4>
                      </div>

                      {/* Toggle Paywall */}
                      <button
                        onClick={() => handleToggleEnable(mod.id, !item.enabled)}
                        className={`px-3 py-1.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer ${
                          item.enabled
                            ? "bg-blue-600 text-white shadow-xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {item.enabled ? "पेवॉल चालू" : "पेवॉल बंद"}
                      </button>
                    </div>

                    {mod.id === "cce-result" || mod.id === "hpc-card" ? (
                      <div className="space-y-3 pt-2">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                              विद्यार्थी दर (₹ / विद्यार्थी)*
                            </label>
                            <div className="relative">
                              <span className="absolute left-3.5 top-3 text-emerald-600 font-black text-sm">₹</span>
                              <input
                                type="number"
                                min="1"
                                value={item.perStudentPrice ?? (mod.id === "hpc-card" ? 10 : 5)}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value) || 0;
                                  setPricings((prev) => ({
                                    ...prev,
                                    [mod.id]: {
                                      ...prev[mod.id],
                                      perStudentPrice: val,
                                      price: val, // Fallback sync
                                    },
                                  }));
                                }}
                                className="w-full pl-8 pr-4 py-2.5 bg-emerald-50/60 border border-emerald-300 focus:border-emerald-500 rounded-xl text-sm font-black text-emerald-950 outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                              मोफत विद्यार्थी संख्या (Free Quota)*
                            </label>
                            <div className="relative">
                              <input
                                type="number"
                                min="0"
                                value={item.freeStudentQuota ?? 5}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value) || 0;
                                  setPricings((prev) => ({
                                    ...prev,
                                    [mod.id]: {
                                      ...prev[mod.id],
                                      freeStudentQuota: val,
                                    },
                                  }));
                                }}
                                className="w-full px-3.5 py-2.5 bg-amber-50/60 border border-amber-300 focus:border-amber-500 rounded-xl text-sm font-black text-amber-950 outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] font-extrabold text-slate-600 block mb-1">शुल्क पद्धत</label>
                            <div className="px-3 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 flex items-center gap-1">
                              <span>पहिले {item.freeStudentQuota ?? 5} मोफत, नंतर ₹{item.perStudentPrice ?? (mod.id === "hpc-card" ? 10 : 5)}/विद्यार्थी</span>
                            </div>
                          </div>
                        </div>

                      </div>
                    ) : mod.id === "meeting-register" || mod.id === "mdm-register" ? (
                      <div className="space-y-3 pt-2">
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                              मासिक दर (₹ / महिना)*
                            </label>
                            <div className="relative">
                              <span className="absolute left-3.5 top-3 text-amber-600 font-black text-sm">₹</span>
                              <input
                                type="number"
                                min="0"
                                value={item.monthlyPrice ?? item.price ?? (mod.id === "mdm-register" ? 50 : 100)}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  setPricings((prev) => ({
                                    ...prev,
                                    [mod.id]: {
                                      ...prev[mod.id],
                                      monthlyPrice: val,
                                      price: val,
                                    },
                                  }));
                                }}
                                className="w-full pl-8 pr-4 py-2.5 bg-amber-50/60 border border-amber-300 focus:border-amber-500 rounded-xl text-sm font-black text-amber-950 outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                              वार्षिक दर (₹ / संपूर्ण वर्ष)*
                            </label>
                            <div className="relative">
                              <span className="absolute left-3.5 top-3 text-emerald-600 font-black text-sm">₹</span>
                              <input
                                type="number"
                                min="0"
                                value={item.yearlyPrice ?? (mod.id === "mdm-register" ? 299 : 700)}
                                onChange={(e) => {
                                  const val = Math.max(0, parseInt(e.target.value) || 0);
                                  setPricings((prev) => ({
                                    ...prev,
                                    [mod.id]: {
                                      ...prev[mod.id],
                                      yearlyPrice: val,
                                    },
                                  }));
                                }}
                                className="w-full pl-8 pr-4 py-2.5 bg-emerald-50/60 border border-emerald-300 focus:border-emerald-500 rounded-xl text-sm font-black text-emerald-950 outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (mod.id === "annual-monthly-planning" || mod.id === "teaching-record" || mod.id === "homework" || mod.id === "question-paper" || mod.id === "question-bank") ? (
                      <div className="space-y-4 pt-2">
                        {mod.id === "annual-monthly-planning" && (
                          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-3 text-xs font-semibold leading-relaxed">
                            💡 <strong>नियोजन व प्रश्नपेढी धोरण:</strong> वार्षिक नियोजन (Annual Planning) सर्व शिक्षकांसाठी <strong>१००% मोफत</strong> आहे. हा दर (₹{item.price}) मासिक नियोजन व प्रश्नपेढी अनलॉक करण्यासाठी प्रति इयत्ता आकारला जाईल.
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                              मूलभूत दर (₹ / इयत्ता)*
                            </label>
                            <div className="relative">
                              <span className="absolute left-3.5 top-3 text-indigo-600 font-black text-sm">₹</span>
                              <input
                                type="number"
                                min="0"
                                value={item.price}
                                onChange={(e) => handlePriceChange(mod.id, parseInt(e.target.value) || 0)}
                                className="w-full pl-8 pr-4 py-2.5 bg-indigo-50/60 border border-indigo-300 focus:border-indigo-500 rounded-xl text-sm font-black text-indigo-950 outline-none"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                              वैधता (दिवस)
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={item.validityDays || 365}
                              onChange={(e) =>
                                setPricings((prev) => ({
                                  ...prev,
                                  [mod.id]: { ...prev[mod.id], validityDays: parseInt(e.target.value) || 365 },
                                }))
                              }
                              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-blue-500 rounded-xl text-sm font-extrabold text-slate-900 outline-none"
                            />
                          </div>
                        </div>

                        {/* Class & Medium Specific Price Customizer */}
                        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                          <div className="flex items-center justify-between">
                            <h5 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                              <Sliders className="size-3.5 text-indigo-600" />
                              इयत्ता व माध्यमनिहाय स्वतंत्र दर (Class & Medium Pricing Matrix)
                            </h5>
                            <span className="text-[10px] font-bold text-slate-500">
                              (प्रत्येक इयत्तेचा वेगळा दर ठेऊ शकता)
                            </span>
                          </div>

                          <div className="space-y-3 pt-1">
                            {/* Marathi Medium Classes */}
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-black text-emerald-700 block">
                                📘 मराठी माध्यम (Marathi Medium):
                              </span>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"].map((clsId) => {
                                  const key = `marathi_${clsId}`;
                                  const classPrice = item.classPrices?.[key] ?? item.price ?? (mod.id === "teaching-record" ? 199 : 299);
                                  return (
                                    <div key={key} className="bg-white p-2 rounded-xl border border-slate-200">
                                      <label className="text-[10px] font-black text-slate-600 block">
                                        इयत्ता {clsId === "1st" ? "१ ली" : clsId === "2nd" ? "२ री" : clsId === "3rd" ? "३ री" : clsId === "4th" ? "४ थी" : clsId === "5th" ? "५ वी" : clsId === "6th" ? "६ वी" : clsId === "7th" ? "७ वी" : "८ वी"}
                                      </label>
                                      <div className="relative mt-1">
                                        <span className="absolute left-2 top-1.5 text-xs font-bold text-slate-400">₹</span>
                                        <input
                                          type="number"
                                          min="0"
                                          value={classPrice}
                                          onChange={(e) => {
                                            const val = parseInt(e.target.value) || 0;
                                            setPricings((prev) => ({
                                              ...prev,
                                              [mod.id]: {
                                                ...prev[mod.id],
                                                classPrices: {
                                                  ...(prev[mod.id]?.classPrices || {}),
                                                  [key]: val,
                                                },
                                              },
                                            }));
                                          }}
                                          className="w-full pl-5 pr-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-black text-slate-900 outline-none focus:border-indigo-500"
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Semi Medium Classes */}
                            <div className="space-y-1.5 pt-1">
                              <span className="text-[11px] font-black text-indigo-700 block">
                                📙 सेमी-इंग्रजी माध्यम (Semi-English Medium):
                              </span>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"].map((clsId) => {
                                  const key = `semi_${clsId}`;
                                  const classPrice = item.classPrices?.[key] ?? item.price ?? (mod.id === "teaching-record" ? 199 : 299);
                                  return (
                                    <div key={key} className="bg-white p-2 rounded-xl border border-slate-200">
                                      <label className="text-[10px] font-black text-slate-600 block">
                                        इयत्ता {clsId === "1st" ? "१ ली" : clsId === "2nd" ? "२ री" : clsId === "3rd" ? "३ री" : clsId === "4th" ? "४ थी" : clsId === "5th" ? "५ वी" : clsId === "6th" ? "६ वी" : clsId === "7th" ? "७ वी" : "८ वी"}
                                      </label>
                                      <div className="relative mt-1">
                                        <span className="absolute left-2 top-1.5 text-xs font-bold text-slate-400">₹</span>
                                        <input
                                          type="number"
                                          min="0"
                                          value={classPrice}
                                          onChange={(e) => {
                                            const val = parseInt(e.target.value) || 0;
                                            setPricings((prev) => ({
                                              ...prev,
                                              [mod.id]: {
                                                ...prev[mod.id],
                                                classPrices: {
                                                  ...(prev[mod.id]?.classPrices || {}),
                                                  [key]: val,
                                                },
                                              },
                                            }));
                                          }}
                                          className="w-full pl-5 pr-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-xs font-black text-slate-900 outline-none focus:border-indigo-500"
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div>
                          <label className="text-[11px] font-extrabold text-slate-600 block mb-1">दर (रु. मध्ये)</label>
                          <div className="relative">
                            <span className="absolute left-3.5 top-3 text-slate-400 font-bold text-sm">₹</span>
                            <input
                              type="number"
                              min="0"
                              value={item.price}
                              onChange={(e) => handlePriceChange(mod.id, parseInt(e.target.value) || 0)}
                              className="w-full pl-8 pr-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-blue-500 rounded-xl text-sm font-extrabold text-slate-900 outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-[11px] font-extrabold text-slate-600 block mb-1">वैधता (दिवस)</label>
                          <input
                            type="number"
                            min="1"
                            value={item.validityDays || 365}
                            onChange={(e) =>
                              setPricings((prev) => ({
                                ...prev,
                                [mod.id]: { ...prev[mod.id], validityDays: parseInt(e.target.value) || 365 },
                              }))
                            }
                            className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-blue-500 rounded-xl text-sm font-extrabold text-slate-900 outline-none"
                          />
                        </div>
                      </div>
                    )}



                    <div className="pt-2 flex justify-end">
                      <button
                        onClick={() => handleSavePricing(mod.id)}
                        disabled={saving}
                        className="px-4 py-2 bg-slate-800 hover:bg-slate-900 active:scale-95 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                      >
                        <Save className="size-3.5" />
                        <span>जतन करा</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── TAB 3: TEACHER PAYMENTS HISTORY ── */}
        {activeTab === "history" && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-black text-slate-900">शिक्षक सबस्क्रिप्शन व पेमेंट नोंदणी</h3>
                <p className="text-xs text-slate-500 font-medium">कोणत्या शिक्षकाने कोणत्या मॉड्यूलसाठी पेमेंट केले आहे ते खालीलप्रमाणे:</p>
              </div>

              {/* Search Bar */}
              <div className="relative w-full sm:w-72">
                <Search className="size-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="शिक्षक नाव, फोन किंवा आयडी..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {filteredPayments.length === 0 ? (
              <div className="text-center py-16 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <CreditCard className="size-12 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-bold text-slate-600">कोणतीही पेमेंट नोंद आढळली नाही</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs font-medium">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-black border-b border-slate-200">
                      <th className="p-3">#</th>
                      <th className="p-3">शिक्षकाचे नाव</th>
                      <th className="p-3">मॉड्यूल</th>
                      <th className="p-3">रक्कम</th>
                      <th className="p-3">पेमेंट पद्धत</th>
                      <th className="p-3">Ref / Payment ID</th>
                      <th className="p-3">दिनांक</th>
                      <th className="p-3">स्टेटस</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800 font-semibold">
                    {filteredPayments.map((p, idx) => {
                      const realTeacher =
                        teacherMap.get(p.teacherId) ||
                        (p.teacherEmail ? teacherMap.get(p.teacherEmail.toLowerCase()) : undefined);

                      const isRawUid = (str?: string) =>
                        !str || str === "शिक्षक" || str.length > 20 || str.startsWith("Iun2h") || str.startsWith("J4P4") || str.startsWith("aFm9");

                      const displayTeacherName =
                        realTeacher?.teacherName && !isRawUid(realTeacher.teacherName)
                          ? realTeacher.teacherName
                          : p.teacherName && !isRawUid(p.teacherName)
                          ? p.teacherName
                          : realTeacher?.teacherEmail || p.teacherEmail || (p.teacherPhone ? `फोन: ${p.teacherPhone}` : "नोंदणीकृत शिक्षक");

                      const displaySubText =
                        p.teacherEmail || realTeacher?.teacherEmail || p.teacherPhone || realTeacher?.teacherPhone || p.teacherId;

                      return (
                        <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                          <td className="p-3 font-bold text-slate-400">{idx + 1}</td>
                          <td className="p-3">
                            <p className="font-extrabold text-slate-900">{displayTeacherName}</p>
                            <p className="text-[11px] text-slate-500 font-mono">{displaySubText}</p>
                          </td>
                        <td className="p-3 font-bold text-blue-900">{p.moduleTitle || p.moduleId}</td>
                        <td className="p-3 font-black text-emerald-700">₹{p.amount}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded-lg text-[11px] font-black ${
                            p.paymentMethod === "UPI_QR" ? "bg-blue-100 text-blue-800" : "bg-purple-100 text-purple-800"
                          }`}>
                            {p.paymentMethod === "UPI_QR" ? "UPI QR" : "Razorpay"}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-slate-600">
                          {p.utrNumber ? `UTR: ${p.utrNumber}` : p.razorpayPaymentId}
                        </td>
                        <td className="p-3 text-[11px] text-slate-500">
                          {p.paidAt ? new Date(p.paidAt).toLocaleDateString("mr-IN") : "-"}
                        </td>
                        <td className="p-3">
                          <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-full text-[11px] font-black inline-flex items-center gap-1">
                            <CheckCircle2 className="size-3" /> यशस्वी
                          </span>
                        </td>
                      </tr>
                    );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── TEACHER ACCESS CONTROL MODAL (ON/OFF TOGGLE SWITCHES PANEL) ── */}
      {selectedTeacher && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-slate-900 to-blue-950 p-6 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3.5">
                <div className="size-12 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center font-black text-xl text-amber-300">
                  {selectedTeacher.teacherName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">{selectedTeacher.teacherName}</h3>
                  <p className="text-xs font-mono text-blue-200 font-medium">
                    ID: {selectedTeacher.teacherEmail || selectedTeacher.teacherId}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedTeacher(null)}
                className="p-2 bg-white/10 hover:bg-white/20 active:scale-95 rounded-xl transition-all text-white cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 overflow-y-auto flex-1">
              {/* Master All Modules Switch */}
              <div className="bg-gradient-to-br from-emerald-50 to-teal-50 p-5 rounded-2xl border border-emerald-200 flex items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 bg-emerald-200/80 text-emerald-900 rounded-full mb-1">
                    <Sparkles className="size-3 text-emerald-700" /> मास्टर कंट्रोल (Master Switch)
                  </span>
                  <h4 className="text-base font-black text-slate-900">सर्व मॉड्यूल्सचा मोफत ॲक्सेस</h4>
                  <p className="text-xs font-bold text-slate-600 mt-0.5">
                    हे चालू केल्यास या शिक्षकाला सर्व {DEFAULT_MODULES.length} मॉड्यूल्सचा पूर्ण मोफत ॲक्सेस मिळेल.
                  </p>
                </div>

                {/* Master Toggle Switch */}
                {(() => {
                  const isAllOn = isAllModulesGranted(selectedTeacher.teacherId);
                  return (
                    <button
                      onClick={() => handleToggleAllModules(selectedTeacher, isAllOn)}
                      className={`w-14 h-8 rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
                        isAllOn ? "bg-emerald-600 justify-end" : "bg-slate-300 justify-start"
                      }`}
                    >
                      <div className="w-6 h-6 rounded-full bg-white shadow-md flex items-center justify-center font-bold text-[10px] text-slate-700">
                        {isAllOn ? "ON" : "OFF"}
                      </div>
                    </button>
                  );
                })()}
              </div>

              {/* Paid Subscriptions Summary for this Teacher */}
              {(() => {
                const modalPaidList = getTeacherPaidPayments(selectedTeacher);
                if (modalPaidList.length === 0) return null;
                const modalPaidTotal = modalPaidList.reduce((s, p) => s + (Number(p.amount) || 0), 0);
                return (
                  <div className="bg-amber-50/80 p-4 rounded-2xl border border-amber-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                        💳 पेड सबस्क्रिप्शन (Paid Subscriptions — {modalPaidList.length})
                      </span>
                      <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-amber-200 text-amber-950">
                        एकूण ₹{modalPaidTotal.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {modalPaidList.map((p) => (
                        <div
                          key={p.id || p.razorpayPaymentId}
                          className="flex items-center justify-between gap-2 text-[11px] bg-white px-3 py-2 rounded-xl border border-amber-200/80"
                        >
                          <div className="min-w-0">
                            <p className="font-extrabold text-slate-900 truncate">
                              {p.moduleTitle || p.moduleId || "Razorpay Payment"}
                            </p>
                            <p className="text-[10px] text-slate-500 font-mono truncate">
                              {p.razorpayPaymentId || p.id}
                              {p.paidAt ? ` • ${new Date(p.paidAt).toLocaleDateString("mr-IN")}` : ""}
                            </p>
                          </div>
                          <span className="font-black text-emerald-700 shrink-0">
                            ₹{Number(p.amount || 0).toLocaleString("en-IN")}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Individual Module Switches Header */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black text-slate-500 uppercase tracking-wider">
                    मॉड्यूलनिहाय ON / OFF स्विचेस (Module Access Toggles):
                  </h4>
                  <span className="text-xs font-black text-blue-700">
                    {getActiveModuleCount(selectedTeacher.teacherId)} / {DEFAULT_MODULES.length} चालू
                  </span>
                </div>

                {/* Modules Grid */}
                <div className="space-y-2.5">
                  {(() => {
                    const modalPaidList = getTeacherPaidPayments(selectedTeacher);
                    return DEFAULT_MODULES.map((mod) => {
                      const isOn = isModuleGranted(selectedTeacher.teacherId, mod.id);
                      const supportsClassWise = CLASS_WISE_ACCESS_MODULES.has(mod.id);
                      const classGrant = supportsClassWise
                        ? getModuleGrantedClasses(selectedTeacher.teacherId, mod.id, selectedTeacher.teacherEmail)
                        : { isAllClasses: false, classes: [] };
                      const pricing = pricings[mod.id];
                      const priceStr = pricing?.price ? `₹${pricing.price}` : "मोफत";
                      const paidForMod = getModulePaidPayment(modalPaidList, mod.id, mod.title);

                      return (
                        <div
                          key={mod.id}
                          className={`p-4 rounded-2xl border transition-all space-y-3 ${
                            isOn
                              ? "bg-emerald-50/40 border-emerald-200 shadow-xs"
                              : paidForMod
                              ? "bg-amber-50/40 border-amber-200"
                              : "bg-slate-50 border-slate-200"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-4">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-extrabold text-xs text-slate-900 truncate">
                                  {mod.title}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 ${
                                    isOn
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-slate-200 text-slate-600"
                                }`}
                              >
                                {priceStr}
                              </span>
                              {supportsClassWise && isOn && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 bg-indigo-100 text-indigo-800 border border-indigo-200">
                                  {classGrant.isAllClasses
                                    ? "सर्व इयत्ता"
                                    : `फक्त: ${classGrant.classes
                                        .map((c) => ACCESS_CLASS_OPTIONS.find((o) => o.id === c)?.label || c)
                                        .join(", ")}`}
                                </span>
                              )}
                              {paidForMod && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 bg-amber-100 text-amber-900 border border-amber-300">
                                  💳 Paid ₹{Number(paidForMod.amount || 0).toLocaleString("en-IN")}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                              {isOn
                                ? supportsClassWise && !classGrant.isAllClasses
                                  ? "शिक्षकाला फक्त निवडलेल्या इयत्तेच्या फाईल्स दिसतील"
                                  : "शिक्षकाला हा विभाग वापरासाठी उपलब्ध आहे"
                                : "पेवॉल चालू (Locked)"}
                            </p>
                          </div>

                          {/* Interactive Toggle Switch Button */}
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`text-xs font-black uppercase tracking-wider ${
                                isOn ? "text-emerald-700" : "text-slate-400"
                              }`}
                            >
                              {isOn ? "चालू (ON)" : "बंद (OFF)"}
                            </span>
                            <button
                              onClick={() => handleToggleModuleAccess(selectedTeacher, mod.id, isOn)}
                              className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer flex items-center ${
                                isOn ? "bg-emerald-600 justify-end" : "bg-slate-300 justify-start"
                              }`}
                            >
                              <div className="w-5 h-5 rounded-full bg-white shadow-md" />
                            </button>
                          </div>
                        </div>

                        {supportsClassWise && (
                          <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[11px] font-extrabold text-indigo-800">
                                वर्गनिहाय ॲक्सेस (Class-wise Access):
                              </span>
                              <span className="text-[10px] font-semibold text-slate-500">
                                निवडलेल्या इयत्तेचीच फाईल शिक्षकाला दिसेल
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleToggleModuleClassAccess(selectedTeacher, mod.id, "ALL")}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                                  classGrant.isAllClasses
                                    ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                                    : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300"
                                }`}
                              >
                                सर्व (All)
                              </button>
                              {ACCESS_CLASS_OPTIONS.map((cls) => {
                                const isClassActive =
                                  classGrant.isAllClasses || classGrant.classes.includes(cls.id);
                                return (
                                  <button
                                    key={cls.id}
                                    type="button"
                                    onClick={() =>
                                      handleToggleModuleClassAccess(selectedTeacher, mod.id, cls.id)
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all cursor-pointer border ${
                                      isClassActive
                                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                                        : "bg-white text-slate-600 border-slate-200 hover:border-emerald-400"
                                    }`}
                                  >
                                    {cls.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  });
                  })()}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 p-4 border-t border-slate-200 text-right shrink-0">
              <button
                onClick={() => setSelectedTeacher(null)}
                className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer"
              >
                पूर्ण झाले (Done)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
