import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from "react";
import { db } from "@/lib/firebase";
import { collection, doc, onSnapshot, query, setDoc, where } from "firebase/firestore";
import { useAuth } from "@/hooks/use-auth";
// @ts-ignore
import { getTeacherId } from "@/lib/teacherIsolationHelper";
import { processRazorpayPayment } from "@/lib/razorpayService";
import { resolveTeacherPhone, sendPaymentConfirmationWhatsApp } from "@/lib/whatsappService";
import { Lock, CreditCard, ShieldCheck, CheckCircle2, Sparkles, X, Loader2 } from "lucide-react";
import { toast } from "sonner";

export interface HpcQuotaContextValue {
  loading: boolean;
  totalTeacherStudents: number;
  freeQuota: number;
  perStudentPrice: number;
  effectiveQuota: number;
  remainingStudents: number;
  remainingAmount: number;
  isAdminGranted: boolean;
  unlockedStudentIds: Set<string>;
  isStudentUnlocked: (studentId?: string) => boolean;
  requireStudentAccess: (studentId?: string) => boolean;
  openPaymentAlert: () => void;
}

const HpcQuotaContext = createContext<HpcQuotaContextValue | null>(null);

export function useHpcQuota(): HpcQuotaContextValue {
  const ctx = useContext(HpcQuotaContext);
  if (!ctx) {
    throw new Error("useHpcQuota must be used inside HpcQuotaProvider");
  }
  return ctx;
}

export function HpcQuotaProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const [globalStudents, setGlobalStudents] = useState<Array<{ id: string; sortKey: string }>>([]);
  const [paymentRecord, setPaymentRecord] = useState<any>(null);
  const [isAdminGranted, setIsAdminGranted] = useState(false);
  const [perStudentPrice, setPerStudentPrice] = useState(10);
  const [freeQuota, setFreeQuota] = useState(5);
  const [isModuleFreeOrDisabled, setIsModuleFreeOrDisabled] = useState(false);
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  const [paymentLoaded, setPaymentLoaded] = useState(false);
  const [accessLoaded, setAccessLoaded] = useState(false);
  const [pricingLoaded, setPricingLoaded] = useState(false);

  const [showPayModal, setShowPayModal] = useState(false);
  const [processingPay, setProcessingPay] = useState(false);

  const teacherId = user || profile ? getTeacherId(user, profile) : null;

  const userKeys = useMemo(() => {
    if (!user && !profile) return [];
    const keys = [
      teacherId,
      user?.uid,
      (user as any)?.teacherId,
      (profile as any)?.teacherId,
      user?.email,
      (profile as any)?.email,
      (user as any)?.udiseCode,
      (profile as any)?.udiseCode,
      (profile as any)?.udiseNo,
    ].filter((v): v is string => typeof v === "string" && v.trim().length > 0);
    return Array.from(new Set(keys)).slice(0, 10);
  }, [user, profile, teacherId]);

  useEffect(() => {
    if (!teacherId || userKeys.length === 0) {
      setStudentsLoaded(true);
      setPaymentLoaded(true);
      setAccessLoaded(true);
      setPricingLoaded(true);
      return;
    }

    setStudentsLoaded(false);
    setPaymentLoaded(false);
    setAccessLoaded(false);
    setPricingLoaded(false);

    // 1. Listen to teacher_module_payments for ${teacherId}_hpc-card
    const unsubPayment = onSnapshot(
      doc(db, "teacher_module_payments", `${teacherId}_hpc-card`),
      (snap) => {
        setPaymentRecord(snap.exists() ? snap.data() : null);
        setPaymentLoaded(true);
      },
      (err) => {
        console.warn("HPC payment record listener warning:", err);
        setPaymentLoaded(true);
      }
    );

    // 2. Listen to admin pricing configuration for hpc-card (default: 5 free, Rs 10/student)
    const unsubPricing = onSnapshot(
      doc(db, "cce_module_pricing", "hpc-card"),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          const hasExplicitPerStudent = typeof data.perStudentPrice === "number";
          const resolvedRate = hasExplicitPerStudent
            ? data.perStudentPrice
            : data.price > 0
            ? 10
            : data.enabled === true
            ? 10
            : 0;

          if (hasExplicitPerStudent) {
            setPerStudentPrice(data.perStudentPrice);
          } else if (resolvedRate > 0) {
            setPerStudentPrice(resolvedRate);
          }
          if (typeof data.freeStudentQuota === "number") {
            setFreeQuota(data.freeStudentQuota);
          }
          setIsModuleFreeOrDisabled(data.enabled === false || resolvedRate === 0);
        }
        setPricingLoaded(true);
      },
      (err) => {
        console.warn("HPC pricing listener warning:", err);
        setPricingLoaded(true);
      }
    );

    // 3. Listen to admin manual override grants in teacher_module_access
    const unsubAccess = onSnapshot(
      query(collection(db, "teacher_module_access"), where("teacherId", "in", userKeys)),
      (snap) => {
        const now = Date.now();
        let granted = false;
        snap.docs.forEach((d) => {
          const data = d.data();
          const modMatch = data.moduleId === "hpc-card" || data.moduleId === "ALL";
          if (!modMatch) return;
          if (data.status && data.status !== "ACTIVE" && data.status !== "GRANTED") return;
          if (data.expiresAt) {
            const expTime = new Date(data.expiresAt).getTime();
            if (!Number.isNaN(expTime) && expTime < now) return;
          }
          granted = true;
        });
        setIsAdminGranted(granted);
        setAccessLoaded(true);
      },
      (err) => {
        console.warn("HPC access grant listener warning:", err);
        setAccessLoaded(true);
      }
    );

    // 4. Listen to teacher's students across users & students collections (chronological sort)
    let usersMap = new Map<string, string>();
    let studentsMap = new Map<string, string>();
    let usersReady = false;
    let studentsReady = false;

    const rebuildStudents = () => {
      const merged = new Map<string, string>();
      usersMap.forEach((sortKey, id) => merged.set(id, sortKey));
      studentsMap.forEach((sortKey, id) => merged.set(id, sortKey));
      const arr = Array.from(merged.entries()).map(([id, sortKey]) => ({ id, sortKey }));
      arr.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
      setGlobalStudents(arr);
      if (usersReady && studentsReady) {
        setStudentsLoaded(true);
      }
    };

    const getSortKey = (d: any) => {
      const data = d.data();
      const raw = data.createdAt || data.updatedAt || "";
      const ts =
        typeof raw === "string"
          ? raw
          : raw?.toDate?.()?.toISOString?.() || "";
      return `${ts}_${d.id}`;
    };

    const unsubUsers = onSnapshot(
      query(collection(db, "users"), where("teacherId", "in", userKeys)),
      (snap) => {
        const next = new Map<string, string>();
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.role && data.role !== "student") return;
          next.set(d.id, getSortKey(d));
        });
        usersMap = next;
        usersReady = true;
        rebuildStudents();
      },
      (err) => {
        console.warn("HPC users listener warning:", err);
        usersReady = true;
        rebuildStudents();
      }
    );

    const unsubStudents = onSnapshot(
      query(collection(db, "students"), where("teacherId", "in", userKeys)),
      (snap) => {
        const next = new Map<string, string>();
        snap.docs.forEach((d) => {
          next.set(d.id, getSortKey(d));
        });
        studentsMap = next;
        studentsReady = true;
        rebuildStudents();
      },
      (err) => {
        console.warn("HPC students listener warning:", err);
        studentsReady = true;
        rebuildStudents();
      }
    );

    return () => {
      unsubPayment();
      unsubPricing();
      unsubAccess();
      unsubUsers();
      unsubStudents();
    };
  }, [teacherId, userKeys]);

  const loading = !(studentsLoaded && paymentLoaded && accessLoaded && pricingLoaded);
  const totalTeacherStudents = globalStudents.length;

  const isPaidUser = Boolean(paymentRecord && paymentRecord.status === "SUCCESS");
  const paidQuota = useMemo(() => {
    if (!isPaidUser || !paymentRecord) return 0;
    if (paymentRecord.paymentType === "PER_STUDENT") {
      return Number(paymentRecord.paidQuota ?? paymentRecord.studentsCount) || 0;
    }
    // Support legacy flat payments cleanly
    return Math.max(
      Number(paymentRecord.studentsCount) || 0,
      Math.floor((Number(paymentRecord.amount) || 0) / (perStudentPrice || 10))
    );
  }, [isPaidUser, paymentRecord, perStudentPrice]);

  const effectiveQuota = isPaidUser ? Math.max(freeQuota, paidQuota) : freeQuota;
  const effectiveAdminOrFree = isAdminGranted || isModuleFreeOrDisabled;

  const unlockedStudentIds = useMemo(() => {
    const set = new Set<string>();
    const limit = effectiveAdminOrFree ? globalStudents.length : effectiveQuota;
    globalStudents.slice(0, limit).forEach((s) => set.add(s.id));
    return set;
  }, [globalStudents, effectiveQuota, effectiveAdminOrFree]);

  const remainingStudents = effectiveAdminOrFree
    ? 0
    : Math.max(0, totalTeacherStudents - effectiveQuota);
  const remainingAmount = remainingStudents * perStudentPrice;

  const isStudentUnlocked = useCallback(
    (studentId?: string) => {
      if (effectiveAdminOrFree) return true;
      if (totalTeacherStudents <= effectiveQuota) return true;
      if (!studentId) return false;
      return unlockedStudentIds.has(studentId);
    },
    [effectiveAdminOrFree, totalTeacherStudents, effectiveQuota, unlockedStudentIds]
  );

  const openPaymentAlert = useCallback(() => {
    setShowPayModal(true);
  }, []);

  const requireStudentAccess = useCallback(
    (studentId?: string) => {
      if (loading) return true;
      if (isStudentUnlocked(studentId)) return true;
      setShowPayModal(true);
      return false;
    },
    [loading, isStudentUnlocked]
  );

  const handlePayRemaining = async () => {
    if ((!user && !profile) || !teacherId) {
      toast.error("कृपया प्रथम लॉगिन करा.");
      return;
    }
    if (remainingStudents <= 0 || remainingAmount <= 0) {
      setShowPayModal(false);
      return;
    }

    setProcessingPay(true);
    try {
      const teacherName =
        (profile as any)?.name || user?.displayName || (user as any)?.name || "शिक्षक";
      const teacherEmail = user?.email || (profile as any)?.email || "";
      const teacherPhone = await resolveTeacherPhone(
        (profile as any)?.phone || (user as any)?.phoneNumber || (user as any)?.phone
      );

      await processRazorpayPayment({
        amount: remainingAmount,
        moduleId: "hpc-card",
        moduleTitle: `HPC कार्ड - ${remainingStudents} नवीन विद्यार्थी अनलॉक`,
        teacherName,
        teacherEmail,
        teacherPhone,
        onSuccess: async (paymentId, orderId) => {
          try {
            const newQuota = Math.max(effectiveQuota, totalTeacherStudents);
            const prevAmount = isPaidUser ? Number(paymentRecord?.amount) || 0 : 0;
            const totalAmount = prevAmount + remainingAmount;
            const paidAtIso = new Date().toISOString();
            const expiresAtIso = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();

            await setDoc(
              doc(db, "teacher_module_payments", `${teacherId}_hpc-card`),
              {
                teacherId,
                teacherName,
                teacherEmail,
                teacherPhone: teacherPhone || "",
                moduleId: "hpc-card",
                moduleTitle: "८. Holistic Progress Card (HPC)",
                paymentType: "PER_STUDENT",
                freeQuota,
                perStudentRate: perStudentPrice,
                paidQuota: newQuota,
                studentsCount: newQuota,
                amount: totalAmount,
                lastPaymentAmount: remainingAmount,
                razorpayPaymentId: paymentId,
                razorpayOrderId: orderId || "",
                paymentMethod: "RAZORPAY",
                status: "SUCCESS",
                paidAt: paidAtIso,
                expiresAt: expiresAtIso,
                updatedAt: paidAtIso,
              },
              { merge: true }
            );

            // Non-blocking WhatsApp receipt notification
            if (teacherPhone) {
              sendPaymentConfirmationWhatsApp({
                phone: teacherPhone,
                name: teacherName,
                sectionName: `HPC कार्ड (${remainingStudents} नवीन विद्यार्थी)`,
                validityDate: new Date(expiresAtIso).toLocaleDateString("en-IN"),
                receiptNo: paymentId,
                userId: teacherId,
              }).catch(() => {});
            }

            toast.success(`${remainingStudents} नवीन विद्यार्थ्यांसाठी HPC प्रवेश यशस्वीरित्या अनलॉक झाला!`);
            setShowPayModal(false);
          } catch (saveErr) {
            console.error("Failed to save HPC quota payment:", saveErr);
            toast.error("पेमेंट यशस्वी झाले परंतु रेकॉर्ड सेव्ह करताना त्रुटी आली. कृपया सपोर्टशी संपर्क साधा.");
          } finally {
            setProcessingPay(false);
          }
        },
        onError: (err) => {
          console.warn("Razorpay payment cancelled/failed:", err);
          setProcessingPay(false);
        },
      });
    } catch (err) {
      console.error("HPC payment launch error:", err);
      toast.error("पेमेंट सुरू करताना तांत्रिक अडचण आली.");
      setProcessingPay(false);
    }
  };

  const value = useMemo<HpcQuotaContextValue>(
    () => ({
      loading,
      totalTeacherStudents,
      freeQuota,
      perStudentPrice,
      effectiveQuota,
      remainingStudents,
      remainingAmount,
      isAdminGranted: effectiveAdminOrFree,
      unlockedStudentIds,
      isStudentUnlocked,
      requireStudentAccess,
      openPaymentAlert,
    }),
    [
      loading,
      totalTeacherStudents,
      freeQuota,
      perStudentPrice,
      effectiveQuota,
      remainingStudents,
      remainingAmount,
      effectiveAdminOrFree,
      unlockedStudentIds,
      isStudentUnlocked,
      requireStudentAccess,
      openPaymentAlert,
    ]
  );

  return (
    <HpcQuotaContext.Provider value={value}>
      {children}

      {showPayModal && (
        <div className="fixed inset-0 z-[120] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-indigo-100 overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 p-5 text-white relative">
              <button
                type="button"
                onClick={() => !processingPay && setShowPayModal(false)}
                className="absolute top-4 right-4 p-1.5 rounded-full bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
                aria-label="बंद करा"
              >
                <X className="size-4" />
              </button>
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  <Lock className="size-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-black leading-tight">
                    HPC विद्यार्थी कोटा अपग्रेड करा
                  </h3>
                  <p className="text-xs text-indigo-100 mt-0.5 font-medium">
                    पहिले {freeQuota} विद्यार्थी मोफत • त्यानंतर फक्त ₹{perStudentPrice}/विद्यार्थी
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                  <p className="text-[11px] font-bold text-slate-500">एकूण विद्यार्थी</p>
                  <p className="text-xl font-black text-slate-900 mt-0.5">{totalTeacherStudents}</p>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3">
                  <p className="text-[11px] font-bold text-emerald-700">अनलॉक कोटा</p>
                  <p className="text-xl font-black text-emerald-700 mt-0.5">
                    {Math.min(effectiveQuota, totalTeacherStudents)}
                  </p>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3">
                  <p className="text-[11px] font-bold text-amber-700">नवीन (लॉक)</p>
                  <p className="text-xl font-black text-amber-700 mt-0.5">{remainingStudents}</p>
                </div>
              </div>

              <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>नवीन विद्यार्थ्यांची संख्या</span>
                  <span>{remainingStudents} विद्यार्थी</span>
                </div>
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>प्रति विद्यार्थी दर</span>
                  <span>₹{perStudentPrice}</span>
                </div>
                <div className="pt-2 border-t border-indigo-200/70 flex items-center justify-between">
                  <span className="text-sm font-black text-slate-900">देय रक्कम (फक्त नवीन विद्यार्थी)</span>
                  <span className="text-2xl font-black text-indigo-700">₹{remainingAmount}</span>
                </div>
              </div>

              <ul className="space-y-1.5 text-xs font-medium text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
                  <span>अगोदर अनलॉक झालेले {Math.min(effectiveQuota, totalTeacherStudents)} विद्यार्थी कायम खुले राहतील.</span>
                </li>
                <li className="flex items-center gap-2">
                  <Sparkles className="size-4 text-indigo-600 shrink-0" />
                  <span>भाग अ, सत्र १, सत्र २, वार्षिक व PDF कार्ड सर्व उर्वरित विद्यार्थ्यांसाठी खुले होईल.</span>
                </li>
              </ul>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={processingPay}
                  onClick={() => setShowPayModal(false)}
                  className="px-4 py-3 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  नंतर भरा
                </button>
                <button
                  type="button"
                  disabled={processingPay || remainingAmount <= 0}
                  onClick={handlePayRemaining}
                  className="flex-1 px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black text-sm shadow-lg shadow-indigo-200 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60"
                >
                  {processingPay ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>प्रक्रिया सुरू...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="size-4" />
                      <span>₹{remainingAmount} भरा व अनलॉक करा</span>
                    </>
                  )}
                </button>
              </div>

              <p className="text-[11px] text-slate-400 font-medium flex items-center justify-center gap-1.5">
                <ShieldCheck className="size-3.5 text-emerald-600" />
                <span>Razorpay द्वारे १००% सुरक्षित पेमेंट</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </HpcQuotaContext.Provider>
  );
}

export function HpcQuotaBanner({ className = "" }: { className?: string }) {
  const {
    loading,
    totalTeacherStudents,
    freeQuota,
    perStudentPrice,
    effectiveQuota,
    remainingStudents,
    remainingAmount,
    isAdminGranted,
    openPaymentAlert,
  } = useHpcQuota();

  if (loading) return null;

  if (isAdminGranted) {
    return (
      <div
        className={`rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${className}`}
      >
        <div className="flex items-center gap-2 font-bold text-emerald-800">
          <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
          <span>HPC कार्ड पूर्ण प्रवेश सक्रिय आहे (Admin Granted / अमर्यादित विद्यार्थी)</span>
        </div>
      </div>
    );
  }

  const unlockedCount = Math.min(effectiveQuota, totalTeacherStudents);

  if (remainingStudents > 0) {
    return (
      <div
        className={`rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs ${className}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Lock className="size-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-black text-slate-900">
              {unlockedCount} विद्यार्थी अनलॉक •{" "}
              <span className="text-amber-800">{remainingStudents} नवीन विद्यार्थी लॉक आहेत</span>
            </p>
            <p className="text-[11px] font-semibold text-slate-600">
              पहिले {freeQuota} विद्यार्थी मोफत • उर्वरित प्रत्येक नवीन विद्यार्थ्यासाठी फक्त ₹{perStudentPrice}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openPaymentAlert}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black text-xs shadow-md shadow-indigo-200 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 shrink-0"
        >
          <CreditCard className="size-3.5" />
          <span>₹{remainingAmount} भरा ({remainingStudents} विद्यार्थी अनलॉक करा)</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/80 via-white to-emerald-50/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${className}`}
    >
      <div className="flex items-center gap-2 font-bold text-slate-800">
        <CheckCircle2 className="size-4 text-emerald-600 shrink-0" />
        <span>
          HPC कोटा: <span className="text-emerald-700 font-black">{unlockedCount}</span> /{" "}
          {Math.max(effectiveQuota, totalTeacherStudents)} विद्यार्थी अनलॉक
        </span>
        <span className="text-slate-400 hidden sm:inline">•</span>
        <span className="text-[11px] font-semibold text-slate-500">
          पहिले {freeQuota} विद्यार्थी मोफत, नंतर ₹{perStudentPrice}/विद्यार्थी
        </span>
      </div>
      {totalTeacherStudents < freeQuota && (
        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[11px]">
          आणखी {freeQuota - totalTeacherStudents} विद्यार्थी मोफत
        </span>
      )}
    </div>
  );
}

export function HpcLockTag({ label = "लॉक (अनलॉक करा)" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-black">
      <Lock className="size-2.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export function HpcStudentGateCard({
  studentName,
  onBack,
}: {
  studentName?: string;
  onBack: () => void;
}) {
  const {
    freeQuota,
    perStudentPrice,
    effectiveQuota,
    totalTeacherStudents,
    remainingStudents,
    remainingAmount,
    openPaymentAlert,
  } = useHpcQuota();

  return (
    <div className="max-w-xl mx-auto my-8 bg-white rounded-3xl border border-amber-200 shadow-lg p-6 sm:p-8 text-center space-y-5">
      <div className="size-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto shadow-xs">
        <Lock className="size-8" />
      </div>

      <div className="space-y-1.5">
        <h2 className="text-xl font-black text-slate-900">
          हा विद्यार्थी लॉक आहे
        </h2>
        {studentName && (
          <p className="text-sm font-bold text-indigo-700">{studentName}</p>
        )}
        <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
          पहिले {freeQuota} विद्यार्थी मोफत आहेत. तुमचा सध्याचा अनलॉक कोटा{" "}
          <span className="font-black text-slate-900">
            {Math.min(effectiveQuota, totalTeacherStudents)}
          </span>{" "}
          विद्यार्थ्यांचा आहे आणि{" "}
          <span className="font-black text-amber-700">{remainingStudents} नवीन विद्यार्थी</span>{" "}
          लॉक आहेत.
        </p>
      </div>

      <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-4 text-xs font-bold text-slate-700 flex items-center justify-between">
        <span>उर्वरित {remainingStudents} विद्यार्थी × ₹{perStudentPrice}</span>
        <span className="text-lg font-black text-indigo-700">₹{remainingAmount}</span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="w-full sm:w-auto px-5 py-3 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition-colors cursor-pointer"
        >
          मागे जा
        </button>
        <button
          type="button"
          onClick={openPaymentAlert}
          className="w-full flex-1 px-5 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black text-sm shadow-lg shadow-indigo-200 flex items-center justify-center gap-2 cursor-pointer transition-all"
        >
          <CreditCard className="size-4" />
          <span>₹{remainingAmount} भरा व सर्व {remainingStudents} विद्यार्थी अनलॉक करा</span>
        </button>
      </div>
    </div>
  );
}


