import React, { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { doc, getDoc, getDocs, setDoc, collection, query, where } from "firebase/firestore";
import { getCachedModulePricing } from "@/utils/firestoreReadCache";
import { useAuth } from "@/hooks/use-auth";
// @ts-ignore
import { getTeacherId } from "@/lib/teacherIsolationHelper";
import { processRazorpayPayment } from "@/lib/razorpayService";
import { resolveTeacherPhone, sendPaymentConfirmationWhatsApp } from "@/lib/whatsappService";
import {
  Lock,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Sparkles,
  CreditCard,
  Loader2,
  AlertCircle,
  Clock,
  Star,
  Award,
  QrCode,
  Copy,
  Smartphone,
  Check,
  Send,
  HelpCircle,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";

function WhatsAppIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

interface ModulePaywallProps {
  moduleId: string;
  defaultTitle?: string;
  children: React.ReactNode;
  totalStudentsCount?: number;
  isPaidTab?: boolean;
  selectedMonth?: string;
}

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
  monthlyPrice?: number;
  yearlyPrice?: number;
  classPrices?: Record<string, number>;
}

const MONTH_OPTIONS = [
  { code: "06", label: "जून" },
  { code: "07", label: "जुलै" },
  { code: "08", label: "ऑगस्ट" },
  { code: "09", label: "सप्टेंबर" },
  { code: "10", label: "ऑक्टोबर" },
  { code: "11", label: "नोव्हेंबर" },
  { code: "12", label: "डिसेंबर" },
  { code: "01", label: "जानेवारी" },
  { code: "02", label: "फेब्रुवारी" },
  { code: "03", label: "मार्च" },
  { code: "04", label: "एप्रिल" },
  { code: "05", label: "मे" },
];

const MONTH_NAMES_MAP: Record<string, string> = {
  "06": "जून",
  "07": "जुलै",
  "08": "ऑगस्ट",
  "09": "सप्टेंबर",
  "10": "ऑक्टोबर",
  "11": "नोव्हेंबर",
  "12": "डिसेंबर",
  "01": "जानेवारी",
  "02": "फेब्रुवारी",
  "03": "मार्च",
  "04": "एप्रिल",
  "05": "मे",
};

export function ModulePaywall({
  moduleId,
  defaultTitle,
  children,
  totalStudentsCount = 0,
  isPaidTab = true,
  selectedMonth,
}: ModulePaywallProps) {
  const [loading, setLoading] = useState(isPaidTab);
  const [paying, setPaying] = useState(false);
  const [proceedToPayment, setProceedToPayment] = useState(false);
  const [pricing, setPricing] = useState<ModulePricing | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(!isPaidTab);
  const [paymentInfo, setPaymentInfo] = useState<any>(null);

  const [meetingPlan, setMeetingPlan] = useState<"monthly" | "yearly">("monthly");
  const [targetMonth, setTargetMonth] = useState<string>(
    selectedMonth || String(new Date().getMonth() + 1).padStart(2, "0")
  );

  useEffect(() => {
    if (selectedMonth) {
      setTargetMonth(selectedMonth);
    }
  }, [selectedMonth]);

  const { user, profile } = useAuth();
  const teacherId = getTeacherId(user, profile) || "teacher_guest";

  const latestPricingRef = React.useRef<ModulePricing | null>(null);

  useEffect(() => {
    if (pricing) {
      latestPricingRef.current = pricing;
      const hasClassPrices =
        pricing.classPrices &&
        Object.values(pricing.classPrices).some((p) => typeof p === "number" && p > 0);

      if (
        pricing.enabled === false ||
        (!hasClassPrices && pricing.price === 0) ||
        pricing.monthlyPrice === 0 ||
        pricing.yearlyPrice === 0 ||
        pricing.perStudentPrice === 0
      ) {
        setIsUnlocked(true);
        setLoading(false);
      }
    }
  }, [pricing]);

  useEffect(() => {
    if (!isPaidTab) {
      setIsUnlocked(true);
      setLoading(false);
      return;
    }

    let unsubPricing: () => void;
    let unsubPayment: () => void;
    let unsubAccess: () => void;

    const userKeys = Array.from(
      new Set(
        [
          teacherId,
          user?.uid,
          user?.email,
          profile?.id,
          profile?.email,
          localStorage.getItem("teacher_email"),
          localStorage.getItem("user_email"),
        ].filter((k): k is string => Boolean(k))
      )
    );

    // Super Admin check -> Instant free access to everything
    if (
      (user as any)?.role === "admin" ||
      (profile as any)?.role === "admin" ||
      localStorage.getItem("is_super_admin") === "true" ||
      sessionStorage.getItem("is_super_admin") === "true"
    ) {
      setIsUnlocked(true);
      setLoading(false);
      return;
    }

    let active = true;
    const checkAccess = async () => {
      setLoading(true);
      try {
        // 1. Fetch cached pricing map (0 extra reads if already fetched on dashboard)
        const pricingMap = await getCachedModulePricing(db);
        if (!active) return;

        let pData: ModulePricing;
        if (pricingMap && pricingMap[moduleId]) {
          pData = { ...pricingMap[moduleId] } as ModulePricing;
          if (pData.features && Array.isArray(pData.features)) {
            pData.features = pData.features.filter(
              (f) => !f.toLowerCase().includes("cce") && !f.includes("CCE") && !f.includes("अन्लिमिटेड CCE")
            );
          }
        } else {
          pData = {
            id: moduleId,
            title: defaultTitle || moduleId,
            price: 149,
            enabled: true,
            features: [
              "PDF & एक्सेल रिपोर्ट डाऊनलोड",
              "सुरक्षित क्लाऊड बॅकअप",
              "24/7 व्हॉट्सॲप आणि फोन सपोर्ट सुविधा",
            ],
            validityDays: 365,
            upiId: "smartlearning@upi",
          };
        }

        setPricing(pData);
        latestPricingRef.current = pData;

        const hasClassPrices =
          pData.classPrices &&
          Object.values(pData.classPrices).some((p) => typeof p === "number" && p > 0);

        if (
          pData.enabled === false ||
          (!hasClassPrices && pData.price === 0) ||
          pData.monthlyPrice === 0 ||
          pData.yearlyPrice === 0 ||
          pData.perStudentPrice === 0
        ) {
          setIsUnlocked(true);
          setLoading(false);
          return;
        }

        const cleanKeys = Array.from(new Set(userKeys.filter(Boolean))).slice(0, 10);
        const teacherEmail =
          user?.email ||
          profile?.email ||
          (typeof window !== "undefined" ? localStorage.getItem("teacher_email") || localStorage.getItem("user_email") : null);

        const isParipathMatch = (m1: string, m2: string) => {
          const pariGroup = ["special-day", "paripath", "daily-assembly", "month-paripath"];
          return pariGroup.includes(m1) && pariGroup.includes(m2);
        };

        // 2. Query admin-granted access scoped strictly to this teacher
        const accessQueries = cleanKeys.length
          ? [getDocs(query(collection(db, "teacher_module_access"), where("teacherId", "in", cleanKeys)))]
          : [];
        if (teacherEmail) {
          accessQueries.push(
            getDocs(query(collection(db, "teacher_module_access"), where("teacherEmail", "==", teacherEmail)))
          );
        }
        const accessSnaps = await Promise.all(accessQueries);
        if (!active) return;

        let granted = false;
        let grantData: any = null;
        accessSnaps.forEach((snap) => {
          snap.docs.forEach((docSnap: any) => {
            const data = docSnap.data();
            if (data && data.status === "GRANTED") {
              const matchesModule =
                data.moduleId === "ALL" || data.moduleId === moduleId || isParipathMatch(data.moduleId, moduleId);
              if (matchesModule) {
                granted = true;
                grantData = data;
              }
            }
          });
        });

        if (granted) {
          setIsUnlocked(true);
          setPaymentInfo({ ...grantData, grantedByAdmin: true });
          setLoading(false);
          return;
        }

        // 3. Query teacher_module_payments scoped strictly to this teacher
        const paymentQueries = cleanKeys.length
          ? [getDocs(query(collection(db, "teacher_module_payments"), where("teacherId", "in", cleanKeys)))]
          : [];
        if (teacherEmail) {
          paymentQueries.push(
            getDocs(query(collection(db, "teacher_module_payments"), where("teacherEmail", "==", teacherEmail)))
          );
        }
        const paymentSnaps = await Promise.all(paymentQueries);
        if (!active) return;

        let paid = false;
        let paidData: any = null;
        paymentSnaps.forEach((snap) => {
          snap.docs.forEach((docSnap: any) => {
            const data = docSnap.data();
            if (data && data.status === "SUCCESS") {
              const matchesModule =
                data.moduleId === "ALL" || data.moduleId === moduleId || isParipathMatch(data.moduleId, moduleId);

              if (matchesModule) {
                if (isMonthlyOptionModule) {
                  const cutoff = isMdmModule ? 299 : 700;
                  const isFullYear =
                    data.paymentType === "FULL_YEAR" ||
                    data.amount >= cutoff ||
                    (!data.unlockedMonth && !data.unlockedMonths && !data.paymentType);
                  const activeMonthCode =
                    selectedMonth || targetMonth || String(new Date().getMonth() + 1).padStart(2, "0");
                  const unlockedList =
                    data.unlockedMonths || (data.unlockedMonth ? [data.unlockedMonth] : []);

                  if (isFullYear || unlockedList.includes(activeMonthCode)) {
                    paid = true;
                    paidData = data;
                  }
                } else if (data.expiresAt) {
                  if (new Date(data.expiresAt) > new Date()) {
                    paid = true;
                    paidData = data;
                  }
                } else {
                  paid = true;
                  paidData = data;
                }
              }
            }
          });
        });

        if (paid) {
          setIsUnlocked(true);
          setPaymentInfo(paidData);
        } else {
          setIsUnlocked(false);
        }
        setLoading(false);
      } catch (err) {
        console.error("Paywall access check error:", err);
        if (active) setLoading(false);
      }
    };

    checkAccess();
    return () => {
      active = false;
    };
  }, [moduleId, teacherId, user, profile]);

  // Compute dynamic price for CCE result (per-student) vs meeting/mdm register vs fixed module price
  const isMdmModule = moduleId === "mdm-register";
  const isMeetingModule = moduleId === "meeting-register";
  const isMonthlyOptionModule = isMeetingModule || isMdmModule;

  const defaultMonthly = isMdmModule ? 50 : 100;
  const defaultYearly = isMdmModule ? 299 : 700;

  const isPerStudentModule = moduleId === "cce-result" || (pricing && pricing.perStudentPrice !== undefined);
  const perStudentRate = pricing?.perStudentPrice ?? 5;
  const freeStudentQuota = (pricing as any)?.freeStudentQuota ?? 5;

  const paidQuota = paymentInfo?.paidQuota || paymentInfo?.studentsCount || 0;
  const allowedQuota = paymentInfo ? Math.max(freeStudentQuota, paidQuota) : freeStudentQuota;

  // Unlocked if:
  // 1. Admin explicitly granted access
  // 2. For perStudentModule: teacher's student count is within allowed quota (e.g. <= 5 free students)
  // 3. For other modules: payment verified
  const isFreeWithinQuota = isPerStudentModule && totalStudentsCount <= allowedQuota;
  const isEffectivelyUnlocked = paymentInfo?.grantedByAdmin || isFreeWithinQuota || (!isPerStudentModule && isUnlocked);

  // Billable students count (only students beyond the allowed quota):
  const billableStudentsCount = isPerStudentModule
    ? Math.max(0, totalStudentsCount - allowedQuota)
    : totalStudentsCount;

  const monthlyRate = pricing?.monthlyPrice ?? pricing?.price ?? defaultMonthly;
  const yearlyRate = pricing?.yearlyPrice ?? defaultYearly;

  let targetPrice = 149;
  if (isPerStudentModule) {
    targetPrice = Math.max(1, billableStudentsCount) * perStudentRate;
  } else if (isMonthlyOptionModule) {
    targetPrice = meetingPlan === "yearly" ? yearlyRate : monthlyRate;
  } else {
    targetPrice = pricing?.price || 149;
  }

  // If this tab is explicitly marked as FREE (e.g. School settings or Student Progress in CCE)
  if (!isPaidTab) {
    return <>{children}</>;
  }

  // Handle Razorpay Online Gateway Checkout
  const handlePayNow = async () => {
    if (!pricing || targetPrice <= 0) return;
    setPaying(true);

    const handleFocus = () => {
      setTimeout(() => {
        setPaying(false);
        window.removeEventListener("focus", handleFocus);
      }, 1500);
    };
    window.addEventListener("focus", handleFocus);

    try {
      const teacherName = profile?.fullName || localStorage.getItem("teacher_name") || localStorage.getItem("user_name") || "शिक्षक";
      const teacherEmail = user?.email || profile?.email || localStorage.getItem("teacher_email") || "";
      const teacherPhone = resolveTeacherPhone((profile as any)?.phone || (user as any)?.phoneNumber || localStorage.getItem("teacher_phone"));

      await processRazorpayPayment({
        amount: targetPrice,
        moduleId: pricing.id,
        moduleTitle: pricing.title || defaultTitle || moduleId,
        teacherName,
        teacherEmail,
        teacherPhone,
        onSuccess: async (paymentId, orderId) => {
          try {
            const paymentDocKey = isMonthlyOptionModule
              ? meetingPlan === "yearly"
                ? `${teacherId}_${moduleId}_FULL_YEAR`
                : `${teacherId}_${moduleId}_MONTH_${targetMonth}`
              : `${teacherId}_${moduleId}`;

            const validityDays = pricing.validityDays || 365;
            const paidAt = new Date();
            let expiresAt = new Date();

            if (moduleId === "special-day" || moduleId === "paripath" || moduleId === "daily-assembly" || (isMonthlyOptionModule && meetingPlan === "yearly")) {
              // School Academic Year expiry: June 1st to May 31st of next year
              const currentMonth = paidAt.getMonth();
              const academicEndYear = currentMonth >= 5 ? paidAt.getFullYear() + 1 : paidAt.getFullYear();
              expiresAt = new Date(academicEndYear, 4, 31, 23, 59, 59, 999);
            } else {
              expiresAt.setDate(paidAt.getDate() + validityDays);
            }

            const newTotalQuota = isPerStudentModule
              ? Math.max(totalStudentsCount, allowedQuota + billableStudentsCount)
              : (totalStudentsCount > 0 ? totalStudentsCount : 1);

            const record: Record<string, any> = {
              id: paymentDocKey,
              teacherId,
              teacherName,
              teacherEmail,
              teacherPhone,
              moduleId: pricing.id || moduleId,  // ← fallback to prop if pricing.id undefined
              moduleTitle: isMonthlyOptionModule
                ? meetingPlan === "yearly"
                  ? `${pricing.title || defaultTitle || moduleId} (वार्षिक - संपूर्ण वर्ष)`
                  : `${pricing.title || defaultTitle || moduleId} (मासिक - ${MONTH_NAMES_MAP[targetMonth] || targetMonth} महिना)`
                : (pricing.title || defaultTitle || moduleId),
              amount: (paymentInfo?.amount || 0) + targetPrice,
              lastPaymentAmount: targetPrice,
              paymentMethod: "RAZORPAY",
              razorpayPaymentId: paymentId,
              razorpayOrderId: orderId || "",
              status: "SUCCESS",
              paidAt: paidAt.toISOString(),
              expiresAt: expiresAt.toISOString(),
              studentsCount: newTotalQuota,
              paidQuota: newTotalQuota,
              freeQuota: freeStudentQuota,
              paymentType: isMonthlyOptionModule
                ? (meetingPlan === "yearly" ? "FULL_YEAR" : "MONTHLY")
                : (isPerStudentModule ? "PER_STUDENT" : "FULL"),
            };

            // Only include optional fields if they have valid values (Firestore rejects undefined)
            if (isPerStudentModule && perStudentRate !== undefined) {
              record.perStudentRate = perStudentRate;
            }
            if (isMonthlyOptionModule && meetingPlan === "monthly") {
              record.unlockedMonth = targetMonth;
            }
            if (isMonthlyOptionModule) {
              record.unlockedMonths = meetingPlan === "yearly"
                ? ["06", "07", "08", "09", "10", "11", "12", "01", "02", "03", "04", "05"]
                : [targetMonth];
            }

            await setDoc(doc(db, "teacher_module_payments", paymentDocKey), record, { merge: true });

            if (teacherPhone) {
              void sendPaymentConfirmationWhatsApp({
                phone: teacherPhone,
                name: teacherName,
                sectionName: record.moduleTitle,
                validityDate: expiresAt,
                receiptNo: paymentId,
                userId: teacherId,
              }).catch(() => null);
            }
            
            // Promote user to Teacher role upon purchasing any module
            try {
              if (teacherId && teacherId !== "teacher_guest") {
                await setDoc(doc(db, "users", teacherId), { role: "teacher", is_teacher: true, isTeacher: true }, { merge: true });
                await setDoc(doc(db, "teachers", teacherId), { role: "teacher", is_teacher: true, email: teacherEmail, fullName: teacherName }, { merge: true });
              }
            } catch (roleErr) {
              console.warn("User role upgrade error:", roleErr);
            }

            setIsUnlocked(true);
            setPaying(false);
            toast.success("अभिनंदन! हे मॉड्यूल यशस्वीरित्या अनलॉक झाले आहे!");
          } catch (e: any) {
            console.error("Payment save error:", e);
            toast.error("पेमेंट रेकॉर्ड जतन करताना अडचण आली.");
            setPaying(false);
          }
        },
        onError: (err) => {
          setPaying(false);
          const msg = typeof err === "string" ? err : "पेमेंट प्रक्रिया रद्द किंवा अयशस्वी झाली.";
          toast.error(msg);
        },
      });
    } catch (err: any) {
      setPaying(false);
      toast.error(err.message || "पेमेंट प्रक्रिया सुरू होऊ शकली नाही.");
    }
  };


  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-500 font-sans">
        <Loader2 className="size-10 text-blue-600 animate-spin mb-3" />
        <p className="text-sm font-bold text-slate-700">मॉड्यूल माहिती व परमिशन तपासत आहे...</p>
      </div>
    );
  }

  // Free or Paywall disabled by Admin OR already unlocked by Teacher OR non-paid tab OR within allowed quota
  const isFree = !pricing || pricing.enabled === false;
  if (isFree || isEffectivelyUnlocked || !isPaidTab) {
    return <>{children}</>;
  }

  // Generate dynamic UPI QR URL if no custom image set
  const upiId = pricing?.upiId || "smartlearning@upi";
  const upiPayload = `upi://pay?pa=${upiId}&pn=${encodeURIComponent("Smart Learning AI")}&am=${targetPrice}&cu=INR&tn=${encodeURIComponent(pricing?.title || moduleId)}`;
  const qrCodeUrl = pricing?.qrImageUrl || `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(upiPayload)}`;

  // ── PER-STUDENT ALERT STEP BEFORE PAYMENT WINDOW ──
  if (isPerStudentModule && !proceedToPayment) {
    return (
      <div className="max-w-2xl mx-auto my-8 p-4 font-sans select-none">
        <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-2xl overflow-hidden">
          <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white p-7 sm:p-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-white/20 rounded-2xl backdrop-blur-md border border-white/30 mb-3 text-3xl">
              👨‍🎓
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              तुम्ही एकूण {totalStudentsCount} विद्यार्थी जोडले आहेत!
            </h2>
            <p className="text-xs sm:text-sm text-amber-50 font-bold mt-1.5">
              You added {totalStudentsCount} students in your class
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 space-y-2 text-sm text-slate-800 font-bold leading-relaxed">
              <p>
                🎁 पहिले <span className="text-emerald-700 font-black">{freeStudentQuota} विद्यार्थी</span> पूर्णपणे मोफत आहेत.
                {allowedQuota > freeStudentQuota && (
                  <> (आधीचे अनलॉक केलेले मिळून एकूण <span className="text-blue-700 font-black">{allowedQuota} विद्यार्थी</span> अनलॉक आहेत.)</>
                )}
              </p>
              <p>
                तुम्ही एकूण <span className="text-slate-950 font-black">{totalStudentsCount} विद्यार्थी</span> जोडले आहेत, त्यामुळे उर्वरित{" "}
                <span className="text-blue-700 font-black">{billableStudentsCount} विद्यार्थ्यांसाठी</span> तुम्हाला{" "}
                <span className="text-emerald-700 font-black text-base">₹{targetPrice}</span> ({billableStudentsCount} × ₹{perStudentRate}) शुल्क भरावे लागेल.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                <span className="text-[11px] font-bold text-slate-500 block">एकूण विद्यार्थी</span>
                <span className="text-xl font-black text-slate-900">{totalStudentsCount}</span>
              </div>
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3">
                <span className="text-[11px] font-bold text-emerald-700 block">मोफत / अनलॉक</span>
                <span className="text-xl font-black text-emerald-700">{allowedQuota}</span>
              </div>
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3">
                <span className="text-[11px] font-bold text-blue-700 block">देय रक्कम</span>
                <span className="text-xl font-black text-blue-700">₹{targetPrice}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setProceedToPayment(true)}
              className="w-full py-4 px-6 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.99] text-white font-black text-sm sm:text-base rounded-2xl shadow-xl shadow-emerald-600/20 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <span>पुढे जा — ₹{targetPrice} भरा (Proceed to Payment)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── PAYWALL UNLOCK DASHBOARD (STRICT BLOCKING) ──
  return (
    <div className="max-w-4xl mx-auto my-8 p-4 font-sans select-none">
      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-2xl overflow-hidden relative">
        {/* Background Gradients */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-blue-100/80 via-indigo-100/40 to-transparent rounded-bl-full pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-tr from-amber-100/80 via-emerald-100/30 to-transparent rounded-tr-full pointer-events-none" />

        {/* Top Header Banner */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-800 to-purple-900 text-white p-8 sm:p-10 text-center relative z-10">
          <button
            type="button"
            onClick={() => {
              if (window.history.length > 1) {
                window.history.back();
              } else {
                window.location.href = "/teacher";
              }
            }}
            className="absolute top-4 left-4 sm:top-6 sm:left-6 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold backdrop-blur-md border border-white/20 transition-all cursor-pointer active:scale-95"
          >
            <ArrowLeft className="size-4" />
            <span>मागे जा (Back)</span>
          </button>
          <div className="inline-flex items-center justify-center w-20 h-20 bg-white/10 rounded-3xl backdrop-blur-md border border-white/20 mb-4 shadow-inner">
            <Lock className="size-10 text-amber-300 animate-pulse" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-tight">
            {pricing?.title || defaultTitle || "प्रीमियम मॉड्यूल अनलॉक करा"}
          </h2>
          <p className="text-xs sm:text-sm text-blue-100 font-medium mt-2 max-w-xl mx-auto">
            {pricing?.description || "हे मॉड्यूल वापरण्यासाठी खालील स्कॅनरवरून QR कोड स्कॅन करा किंवा ऑनलाइन पेमेंट करून त्वरित ॲक्सेस मिळवा."}
          </p>
        </div>

        {/* Main Content Area */}
        <div className="p-6 sm:p-10 relative z-10 space-y-8">
          
          {/* Per-Student Fee Breakdown Banner with First 5 Free Offer */}
          {isPerStudentModule && (
            <div className="space-y-4">
              {/* Highlight Banner: 5 Students 100% Free Offer */}
              <div className="bg-gradient-to-r from-emerald-500/15 via-teal-500/10 to-emerald-500/15 border-2 border-emerald-400 p-5 rounded-3xl shadow-xs flex items-center gap-4">
                <div className="size-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-black text-2xl shadow-md shrink-0">
                  🎁
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-black text-emerald-800 uppercase tracking-wider bg-emerald-100 px-2.5 py-0.5 rounded-full">
                      खास शिक्षक सवलत ऑफर
                    </span>
                  </div>
                  <h4 className="text-base sm:text-lg font-black text-slate-900 mt-1">
                    पहिले {freeStudentQuota} विद्यार्थी पूर्णपणे मोफत (100% Free)!
                  </h4>
                  <p className="text-xs text-slate-600 font-bold mt-0.5 leading-relaxed">
                    सर्व शिक्षक मित्रांसाठी पहिले {freeStudentQuota} विद्यार्थी १००% मोफत आहेत. {freeStudentQuota} पेक्षा जास्त विद्यार्थ्यांसाठी फक्त ₹{perStudentRate}/विद्यार्थी नाममात्र शुल्क आकारले जाते.
                  </p>
                </div>
              </div>

              {/* Fee Calculation Card */}
              <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-emerald-500/10 border-2 border-amber-200/80 p-5 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
                <div className="flex items-center gap-3.5">
                  <div className="size-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black text-xl shadow-md shrink-0">
                    ₹
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-black text-amber-800 uppercase tracking-wider bg-amber-100 px-2 py-0.5 rounded-full">
                        CCE निकाल शुल्क रचना
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-slate-800">
                      एकूण विद्यार्थी: <b>{totalStudentsCount}</b> | मोफत सवलत: <b className="text-emerald-700">- {allowedQuota} मोफत</b> = देय विद्यार्थी: <b className="text-blue-700">{billableStudentsCount}</b>
                    </div>
                    <p className="text-xs text-slate-500 font-medium">
                      {billableStudentsCount} देय विद्यार्थी × ₹{perStudentRate} प्रति विद्यार्थी = ₹{targetPrice}
                    </p>
                  </div>
                </div>

                <div className="text-right bg-white px-5 py-3 rounded-2xl border border-amber-200/80 shadow-xs shrink-0 w-full sm:w-auto">
                  <span className="text-[11px] text-slate-500 font-extrabold block">एकूण देय रक्कम</span>
                  <span className="text-2xl font-black text-emerald-600">₹{targetPrice}</span>
                </div>
              </div>
            </div>
          )}

          {/* Meeting / MDM Register Plan Selection Banner */}
          {isMonthlyOptionModule && (
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 p-6 rounded-3xl border border-indigo-500/30 text-white space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
                  <Sparkles className="size-4 text-amber-400" /> प्लॅन व ॲक्सेस प्रकार निवडा (Choose Access Plan):
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Option 1: Monthly (Admin configured price) */}
                <div
                  onClick={() => setMeetingPlan("monthly")}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all ${
                    meetingPlan === "monthly"
                      ? "border-amber-400 bg-amber-500/20 text-white shadow-lg ring-2 ring-amber-400/40"
                      : "border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-black text-sm text-amber-200">मासिक ॲक्सेस (१ महिना)</span>
                    <span className="font-black text-amber-300 text-lg bg-amber-400/20 px-3 py-1 rounded-xl border border-amber-400/40">₹{monthlyRate}</span>
                  </div>
                  <p className="text-xs text-slate-300 font-medium leading-relaxed">
                    निवडलेल्या १ महिन्यासाठी सर्व ७ समित्या आणि अहवाल पूर्णपणे अनलॉक करा.
                  </p>
                </div>

                {/* Option 2: Full Year (Admin configured price) */}
                <div
                  onClick={() => setMeetingPlan("yearly")}
                  className={`p-5 rounded-2xl border-2 cursor-pointer transition-all ${
                    meetingPlan === "yearly"
                      ? "border-emerald-400 bg-emerald-500/20 text-white shadow-lg ring-2 ring-emerald-400/40"
                      : "border-slate-700 bg-slate-900/60 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-black text-sm text-emerald-200">संपूर्ण वर्ष (वार्षिक)</span>
                      <span className="text-[9px] font-black uppercase bg-emerald-400 text-slate-950 px-2 py-0.5 rounded-full">बेस्ट ऑफर</span>
                    </div>
                    <span className="font-black text-emerald-300 text-lg bg-emerald-400/20 px-3 py-1 rounded-xl border border-emerald-400/40">₹{yearlyRate}</span>
                  </div>
                  <p className="text-xs text-slate-300 font-medium leading-relaxed">
                    संपूर्ण शैक्षणिक वर्षाचे (जून ते मे) सर्व १२ महिने व सर्व समित्या एकदम अनलॉक करा.
                  </p>
                </div>
              </div>

              {meetingPlan === "monthly" && (
                <div className="pt-2 flex flex-wrap items-center gap-3 bg-slate-900/80 p-3 rounded-xl border border-slate-700">
                  <label className="text-xs font-bold text-amber-300">अनलॉक करायचा महिना निवडा:</label>
                  <select
                    value={targetMonth}
                    onChange={(e) => setTargetMonth(e.target.value)}
                    className="px-4 py-2 rounded-xl bg-slate-800 border border-slate-600 text-amber-300 font-black text-xs outline-none cursor-pointer focus:border-amber-400"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.label} ({m.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* SINGLE SECURE RAZORPAY PAYMENT CARD (Includes UPI QR, GPay, PhonePe, Cards, NetBanking) */}
          <div className="bg-gradient-to-br from-slate-50 via-purple-50/50 to-indigo-50/60 rounded-3xl p-6 sm:p-10 border border-purple-100/80 shadow-md space-y-6">
            <div className="text-center space-y-2">
              <span className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-purple-100 text-purple-900 rounded-full text-xs font-black uppercase tracking-wider border border-purple-200">
                <ShieldCheck className="size-4 text-purple-600" /> 100% सुरक्षित Razorpay पेमेंट
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900">
                QR कोड स्कॅन करा किंवा UPI / कार्ड द्वारे भरणा करा
              </h3>
              <p className="text-xs sm:text-sm font-bold text-slate-600 max-w-lg mx-auto">
                खालील बटणावर क्लिक करा - Razorpay च्या सुरक्षित विंडोमध्ये GPay, PhonePe, Paytm QR स्कॅनर व इतर सर्व पर्याय उपलब्ध आहेत.
              </p>
            </div>

            <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-lg space-y-6 text-center max-w-xl mx-auto">
              <div className="space-y-1">
                <span className="text-xs text-slate-400 font-extrabold uppercase tracking-wider">एकूण देय रक्कम</span>
                <div className="text-3xl sm:text-4xl font-black text-purple-700">
                  ₹{targetPrice}
                </div>
              </div>

              {/* Supported Payment Options Badges */}
              <div className="space-y-2 pt-1 border-t border-slate-100">
                <p className="text-[11px] font-black text-slate-400 uppercase tracking-wider">सपोर्टेड पेमेंट पर्याय:</p>
                <div className="flex items-center justify-center gap-2 flex-wrap text-xs font-black text-slate-700">
                  <span className="px-3 py-1.5 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 flex items-center gap-1">
                    <QrCode className="size-3.5 text-emerald-600" /> QR कोड स्कॅनर (GPay/PhonePe/Paytm)
                  </span>
                  <span className="px-3 py-1.5 bg-blue-50 text-blue-800 rounded-xl border border-blue-200">
                    UPI ID
                  </span>
                  <span className="px-3 py-1.5 bg-purple-50 text-purple-800 rounded-xl border border-purple-200">
                    डेबिट / क्रेडिट कार्ड
                  </span>
                  <span className="px-3 py-1.5 bg-indigo-50 text-indigo-800 rounded-xl border border-indigo-200">
                    नेटबँकिंग
                  </span>
                </div>
              </div>

              <button
                onClick={handlePayNow}
                disabled={paying}
                className="w-full py-4 sm:py-5 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 active:scale-98 text-white font-black text-base sm:text-lg rounded-2xl shadow-xl shadow-purple-500/25 flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-50"
              >
                {paying ? (
                  <>
                    <Loader2 className="size-6 animate-spin" />
                    <span>पेमेंट विंडो उघडत आहे...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="size-6 text-amber-300" />
                    <span>
                      {isPerStudentModule
                        ? `₹${targetPrice} भरून अनलॉक करा (${billableStudentsCount} देय विद्यार्थ्यांसाठी)`
                        : `₹${targetPrice} भरून आताच अनलॉक करा (Pay Now)`}
                    </span>
                  </>
                )}
              </button>

              <p className="text-[11.5px] text-slate-500 font-bold">
                🔒 पेमेंट यशस्वी होताच हे मॉड्यूल आपोआप अनलॉक होईल.
              </p>
            </div>
          </div>

          {/* Features List */}
          <div className="space-y-4 pt-2">
            <h4 className="text-sm font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Award className="size-4 text-blue-600" /> या मॉड्यूलमध्ये समाविष्ट वैशिष्ट्ये:
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(pricing?.features && pricing.features.length > 0
                ? pricing.features.filter(
                    (f) => !f.toLowerCase().includes("cce") && !f.includes("CCE") && !f.includes("अन्लिमिटेड CCE")
                  )
                : [
                    "अन्लिमिटेड डेटा एंट्री आणि ऑटोमॅटिक कॅल्क्युलेशन",
                    "A4 साईझ उच्च दर्जाची PDF डायरेक्ट डाऊनलोड",
                    "एक्सेल शीट रिपोर्ट इम्पोर्ट व एक्स्पोर्ट सुविधा",
                    "शिक्षक आयसोलेशनसह 100% डेटा सुरक्षितता",
                    "मोबाईल, टॅबलेट आणि पीसी वर सुलभ वापर",
                    "24/7 व्हॉट्सॲप आणि फोन सपोर्ट सुविधा",
                  ]
              ).map((feat, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 p-3.5 bg-white rounded-2xl border border-slate-200/80 shadow-2xs"
                >
                  <CheckCircle2 className="size-5 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="text-xs font-extrabold text-slate-700 leading-snug">{feat}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Dedicated WhatsApp Group Link for Queries & Support */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-emerald-50 rounded-2xl border border-emerald-200">
            <div className="flex items-center gap-2.5 text-xs font-bold text-emerald-950">
              <WhatsAppIcon className="size-5 fill-[#25D366] shrink-0" />
              <span>काही अडचण किंवा प्रश्न आहे का? आमच्या अधिकृत WhatsApp ग्रुपवर विचारा.</span>
            </div>
            <a
              href="https://chat.whatsapp.com/IUcC4XskSSQF8dFpQWUMb4?s=sh&p=a&mlu=4&ilr=4"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#25D366] hover:bg-[#20ba5a] text-white rounded-xl text-xs font-black shadow-sm transition-all active:scale-95 shrink-0"
              title="WhatsApp ग्रुप जॉईन करा"
            >
              <WhatsAppIcon className="size-4 fill-white" />
              <span>WhatsApp Join ग्रुप</span>
            </a>
          </div>

          <div className="flex items-center justify-center gap-4 text-xs font-bold text-slate-500 pt-2 border-t border-slate-100">
            <span className="flex items-center gap-1 text-emerald-600">
              <ShieldCheck className="size-4" /> 100% सुरक्षित एनक्रिप्टेड पेमेंट
            </span>
            <span>•</span>
            <span className="flex items-center gap-1 text-blue-600">
              <Zap className="size-4" /> इन्स्टंट ऑटोमॅटिक अनलॉक
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
