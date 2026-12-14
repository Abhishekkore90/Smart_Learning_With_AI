import React, { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
} from "firebase/firestore";
import { ArrowLeft, Plus, Trash2, Loader2, ShieldCheck, Eye, X, GraduationCap, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";
import { compressImageToDataUrl } from "@/lib/imageCompress";
import { processRazorpayPayment } from "@/lib/razorpayService";
import { PromoteStudentsPanel } from "@/components/teacher/PromoteStudentsPanel";
import { ExcelStudentImportModal } from "@/components/teacher/ExcelStudentImportModal";

import { useAuth } from "@/hooks/use-auth";
// @ts-ignore
import { matchStudentClassAndMedium, isSemiMedium } from "@/result/firestoreMarksHelper";
// @ts-ignore
import { getTeacherId, matchStudentTeacherClassAndMedium } from "@/lib/teacherIsolationHelper";

interface Student {
  id: string;
  name?: string;
  fullName?: string;
  rollNo?: string;
  gender?: string;
  photoUrl?: string;
  class?: string;
}

// Floating label input component matching Image 3 style
function FloatInput({
  label, value, onChange, placeholder, required, type = "text",
}: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; required?: boolean; type?: string;
}) {
  const [focused, setFocused] = useState(false);
  const filled = value.length > 0;
  return (
    <div className="relative mb-4">
      <label
        className="absolute left-3 transition-all pointer-events-none font-bold z-10"
        style={{
          top: focused || filled ? "-11px" : "14px",
          fontSize: focused || filled ? "13px" : "14px",
          color: focused ? "#2563eb" : "#334155",
          background: "white",
          paddingLeft: "4px",
          paddingRight: "4px",
        }}
      >
        {label}{required && "*"}
      </label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={focused ? (placeholder || "") : ""}
        className="w-full px-4 py-4 rounded-xl text-sm font-medium outline-none transition-all"
        style={{
          background: "transparent",
          border: `1px solid ${focused ? "#3b82f6" : "#cbd5e1"}`,
          color: "#1e293b",
        }}
      />
    </div>
  );
}

// Image upload box matching Image 3 photo field
function ImageBox({
  label, value, onChange,
}: {
  label: string; value: string; onChange: (v: string) => void;
}) {
  const [showPreview, setShowPreview] = useState(false);
  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 600, 0.78);
      onChange(compressed);
    } catch {
      toast.error("फोटो लोड करताना त्रुटी आली");
    }
  };
  return (
    <div className="mb-4">
      <p className="text-sm font-medium mb-2 text-slate-600">{label}</p>
      <label className="cursor-pointer block" style={{ width: "160px" }}>
        <div
          className="rounded-xl flex items-center justify-center overflow-hidden transition-all"
          style={{
            height: "120px",
            border: "1px solid #cbd5e1",
            background: "#f8fafc",
          }}
        >
          {value ? (
            <img src={value} alt={label} className="w-full h-full object-cover" />
          ) : (
            <p className="text-xs text-center text-slate-400">Click to add image</p>
          )}
        </div>
        <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
      </label>
      {value && (
        <div className="flex items-center gap-2 mt-2">
          <button
            type="button"
            onClick={() => setShowPreview(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold cursor-pointer"
          >
            <Eye className="size-3.5" />
            <span>पहा</span>
          </button>
          <button
            type="button"
            onClick={() => onChange("")}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
          >
            <Trash2 className="size-3.5" />
            <span>काढा</span>
          </button>
        </div>
      )}
      {showPreview && value && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowPreview(false)}
        >
          <div
            className="bg-white rounded-3xl p-4 max-w-lg w-full shadow-2xl relative space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-sm font-black text-slate-800">{label}</span>
              <button
                type="button"
                onClick={() => setShowPreview(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>
            <img src={value} alt={label} className="w-full max-h-[70vh] object-contain rounded-2xl bg-slate-50" />
          </div>
        </div>
      )}
    </div>
  );
}

export function CCEStudentList({
  selectedClass,
  academicYear,
  onBack,
  onSwitchClassYear,
}: {
  selectedClass: string;
  academicYear: string;
  onBack: () => void;
  onViewReport?: (studentName: string) => void;
  onSwitchClassYear?: (newClass: string, newYear: string) => void;
}) {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPromoteModal, setShowPromoteModal] = useState(false);
  const [showExcelImportModal, setShowExcelImportModal] = useState(false);

  // Form view state: null = list view, "new" = add view, Student = edit view
  const [editingStudent, setEditingStudent] = useState<Student | null | "new">(null);

  // Form inputs
  const [name, setName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [gender, setGender] = useState("male");
  const [photoUrl, setPhotoUrl] = useState("");
  const [currentId, setCurrentId] = useState<string | null>(null);

  const { user, profile } = useAuth();
  const teacherId = getTeacherId(user, profile);

  const [selectedMedium, setSelectedMedium] = useState<"marathi" | "semi">(() => {
    const stored = localStorage.getItem("cce_selected_medium");
    return isSemiMedium(stored) ? "semi" : "marathi";
  });

  useEffect(() => {
    const updateMed = () => {
      const stored = localStorage.getItem("cce_selected_medium");
      setSelectedMedium(isSemiMedium(stored) ? "semi" : "marathi");
    };
    window.addEventListener("cce_settings_updated", updateMed);
    window.addEventListener("storage", updateMed);
    return () => {
      window.removeEventListener("cce_settings_updated", updateMed);
      window.removeEventListener("storage", updateMed);
    };
  }, []);

  // Subscribe to students list
  useEffect(() => {
    setLoading(true);
    const q = query(
      collection(db, "users"),
      where("role", "==", "student")
    );
    const unsub = onSnapshot(q, (snap) => {
      const raw = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as (Student & { medium?: string; isSemiEnglish?: boolean; class?: string; currentClass?: string; teacherId?: string; createdById?: string })[];
      const list = raw.filter((s) => {
        return matchStudentTeacherClassAndMedium(s, teacherId, selectedClass, selectedMedium);
      });
      list.sort((a, b) => parseInt(a.rollNo || "999") - parseInt(b.rollNo || "999"));
      setStudents(list);
      setLoading(false);
    });
    return () => unsub();
  }, [selectedClass, selectedMedium, teacherId]);

  // Quota & Payment Control States
  const [paymentRecord, setPaymentRecord] = useState<any>(null);
  const [perStudentPrice, setPerStudentPrice] = useState<number>(5);
  const [freeStudentQuota, setFreeStudentQuota] = useState<number>(5);
  const [totalTeacherStudents, setTotalTeacherStudents] = useState<number>(0);
  const [isAdminGranted, setIsAdminGranted] = useState<boolean>(false);
  const [upgradingQuota, setUpgradingQuota] = useState<boolean>(false);
  const [showQuotaModal, setShowQuotaModal] = useState<boolean>(false);

  useEffect(() => {
    if (!teacherId) return;

    let unsubPayment: (() => void) | undefined;
    let unsubPricing: (() => void) | undefined;
    let unsubAccess: (() => void) | undefined;
    let unsubUsers: (() => void) | undefined;
    let unsubStudents: (() => void) | undefined;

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

    try {
      // 1. Listen to teacher payment record for cce-result
      unsubPayment = onSnapshot(doc(db, "teacher_module_payments", `${teacherId}_cce-result`), (snap) => {
        if (snap.exists()) {
          setPaymentRecord(snap.data());
        } else {
          setPaymentRecord(null);
        }
      });

      // 2. Listen to pricing for perStudentPrice and paywall toggle
      let isPaywallDisabled = false;
      unsubPricing = onSnapshot(doc(db, "cce_module_pricing", "cce-result"), (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.perStudentPrice) {
            setPerStudentPrice(data.perStudentPrice);
          }
          if (typeof data.freeStudentQuota === "number") {
            setFreeStudentQuota(data.freeStudentQuota);
          }
          if (data.enabled === false || data.price === 0 || data.perStudentPrice === 0) {
            isPaywallDisabled = true;
            setIsAdminGranted(true);
          }
        }
      });

      // 3. Listen to access granted by admin
      unsubAccess = onSnapshot(collection(db, "teacher_module_access"), (snap) => {
        const isGranted = snap.docs.some((docSnap) => {
          const data = docSnap.data();
          const matchesUser = data && userKeys.some((k) => k === data.teacherId || k === data.teacherEmail);
          const matchesMod = data.moduleId === "cce-result" || data.moduleId === "ALL";
          return matchesUser && matchesMod && data.status === "GRANTED";
        });
        const isSuperAdmin = (user as any)?.role === "admin" || localStorage.getItem("is_super_admin") === "true";
        setIsAdminGranted(isGranted || isSuperAdmin || isPaywallDisabled);
      });

      // 4. Count total teacher students across ALL classes & mediums
      const qUsers = query(collection(db, "users"), where("role", "==", "student"));
      unsubUsers = onSnapshot(qUsers, (snapUsers) => {
        const userStudentIds = new Set<string>();
        snapUsers.docs.forEach((docSnap) => {
          const data = docSnap.data();
          const sTeacher = data.teacherId || data.createdById || data.userId;
          if (sTeacher && userKeys.includes(sTeacher)) {
            userStudentIds.add(docSnap.id);
          }
        });

        const qStudents = query(collection(db, "students"));
        unsubStudents = onSnapshot(qStudents, (snapStudents) => {
          const studentDocsIds = new Set<string>();
          snapStudents.docs.forEach((docSnap) => {
            const data = docSnap.data();
            const sTeacher = data.teacherId || data.createdById || data.userId;
            if (sTeacher && userKeys.includes(sTeacher)) {
              studentDocsIds.add(docSnap.id);
            }
          });

          const combinedCount = new Set([...Array.from(userStudentIds), ...Array.from(studentDocsIds)]).size;
          setTotalTeacherStudents(combinedCount);
        });
      });
    } catch (e) {
      console.warn("Quota listener error:", e);
    }

    return () => {
      if (unsubPayment) unsubPayment();
      if (unsubPricing) unsubPricing();
      if (unsubAccess) unsubAccess();
      if (unsubUsers) unsubUsers();
      if (unsubStudents) unsubStudents();
    };
  }, [teacherId, user, profile]);

  const isPaidUser = paymentRecord && paymentRecord.status === "SUCCESS";
  const paidQuota = isPaidUser
    ? (paymentRecord.paidQuota || paymentRecord.studentsCount || Math.floor((paymentRecord.amount || 0) / perStudentPrice) || 0)
    : 0;

  // First 5 students are 100% free; if paid, quota is at least paidQuota or freeStudentQuota
  const effectiveQuota = isPaidUser ? Math.max(freeStudentQuota, paidQuota) : freeStudentQuota;

  const billableStudents = Math.max(0, totalTeacherStudents - effectiveQuota);
  const billableAmount = billableStudents * perStudentPrice;
  const isQuotaExceeded = !isAdminGranted && billableStudents > 0;

  const handleUpgradeQuota = async () => {
    if (billableStudents <= 0 || billableAmount <= 0) {
      setShowQuotaModal(false);
      return;
    }
    setUpgradingQuota(true);
    try {
      const teacherName = localStorage.getItem("teacher_name") || localStorage.getItem("user_name") || "शिक्षक";
      const teacherEmail = localStorage.getItem("teacher_email") || "";
      const teacherPhone = localStorage.getItem("teacher_phone") || "";

      await processRazorpayPayment({
        amount: billableAmount,
        moduleId: "cce-result",
        moduleTitle: `अतिरिक्त ${billableStudents} विद्यार्थी कोटा`,
        teacherName,
        teacherEmail,
        teacherPhone,
        onSuccess: async (paymentId) => {
          try {
            const paymentDocKey = `${teacherId}_cce-result`;
            const newQuota = Math.max(totalTeacherStudents, effectiveQuota + billableStudents);
            const currentAmount = paymentRecord?.amount || 0;
            const newAmount = currentAmount + billableAmount;

            await setDoc(
              doc(db, "teacher_module_payments", paymentDocKey),
              {
                id: paymentDocKey,
                teacherId,
                teacherName,
                teacherEmail,
                teacherPhone,
                moduleId: "cce-result",
                moduleTitle: "CCE निकाल (CCE Result)",
                paidQuota: newQuota,
                studentsCount: newQuota,
                amount: newAmount,
                lastPaymentAmount: billableAmount,
                lastUpgradeAt: new Date().toISOString(),
                status: "SUCCESS",
                freeQuota: freeStudentQuota,
                perStudentRate: perStudentPrice,
                paymentMethod: "RAZORPAY",
                razorpayPaymentId: paymentId,
              },
              { merge: true }
            );

            toast.success(`अभिनंदन! ${billableStudents} अतिरिक्त विद्यार्थ्यांचा कोटा अनलॉक झाला (एकूण कोटा: ${newQuota} विद्यार्थी)!`);
            setShowQuotaModal(false);
            setUpgradingQuota(false);
          } catch (e: any) {
            toast.error("कोटा अपडेट करताना त्रुटी आली: " + e.message);
            setUpgradingQuota(false);
          }
        },
        onError: (err) => {
          setUpgradingQuota(false);
          toast.error(typeof err === "string" ? err : "पेमेंट प्रक्रिया रद्द किंवा अयशस्वी झाली.");
        },
      });
    } catch (err: any) {
      setUpgradingQuota(false);
      toast.error(err.message || "पेमेंट प्रक्रिया सुरू होऊ शकली नाही.");
    }
  };

  const openAddInternal = () => {
    const nextRoll =
      students.length > 0
        ? (Math.max(...students.map((s) => parseInt(s.rollNo || "0") || 0)) + 1).toString()
        : "1";
    setName("");
    setRollNo(nextRoll);
    setGender("male");
    setPhotoUrl("");
    setCurrentId(null);
    setEditingStudent("new");
  };

  const openAdd = () => {
    // Teachers can freely add all students in their class first;
    // charges apply only for students beyond the free/paid quota.
    openAddInternal();
  };

  const openEdit = (s: Student) => {
    setName(s.fullName || s.name || "");
    setRollNo(s.rollNo || "");
    setGender(
      (s.gender || "male").toLowerCase() === "female" || s.gender === "स्त्री"
        ? "female"
        : "male"
    );
    setPhotoUrl(s.photoUrl || "");
    setCurrentId(s.id);
    setEditingStudent(s);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("कृपया विद्यार्थ्याचे नाव टाका");
      return;
    }
    if (!rollNo.trim()) {
      toast.error("कृपया रोल नंबर टाका");
      return;
    }
    setSaving(true);
    try {
      const docId = currentId || `student_${selectedClass}_${Date.now()}`;
      const docRef = doc(db, "users", docId);
      await setDoc(
        docRef,
        {
          name: name.trim(),
          fullName: name.trim(),
          rollNo: rollNo.trim(),
          gender: gender === "female" ? "Female" : "Male",
          photoUrl: photoUrl || "",
          class: selectedClass,
          academicYear,
          role: "student",
          medium: selectedMedium,
          isSemiEnglish: selectedMedium === "semi",
          teacherId,
          createdById: teacherId,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      toast.success("विद्यार्थी जतन झाला!");
      setEditingStudent(null);
    } catch (err: any) {
      toast.error("जतन करताना त्रुटी आली: " + err.message);
    }
    setSaving(false);
  };

  const handleDelete = async (s: Student, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`तुम्हाला नक्की "${s.fullName || s.name}" हटवायचे आहे का?`)) return;
    try {
      await deleteDoc(doc(db, "users", s.id));
      toast.success("विद्यार्थी हटवला!");
    } catch (err: any) {
      toast.error("हटवताना त्रुटी आली: " + err.message);
    }
  };

  // ── ADD / EDIT STUDENT FORM (Matches Image 3) ──
  if (editingStudent !== null) {
    return (
      <div
        className="bg-white text-slate-800 rounded-[2.5rem] border border-slate-200 shadow-2xl min-h-[600px] flex flex-col font-sans select-none"
        style={{ fontFamily: "'Inter', 'Noto Sans Devanagari', sans-serif" }}
      >
        {/* Header */}
        <div className="flex items-center gap-4 px-5 py-4 border-b border-slate-100">
          <button
            onClick={() => setEditingStudent(null)}
            className="p-1.5 hover:bg-slate-100 rounded-full transition-colors cursor-pointer text-slate-600 flex items-center justify-center"
          >
            <ArrowLeft className="size-5" />
          </button>
          <h2 className="text-lg font-bold tracking-tight text-slate-800">
            {currentId ? "विद्यार्थी माहिती संपादन करा" : "नवीन विद्यार्थी जोडा"}
          </h2>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          <FloatInput
            label="नाव"
            value={name}
            onChange={setName}
            required
            placeholder="उदा. विद्यार्थ्याचे पूर्ण नाव"
          />

          <FloatInput
            label="रोल नंबर"
            value={rollNo}
            onChange={setRollNo}
            required
            placeholder="1"
          />

          {/* Gender selection */}
          <div className="mb-4">
            <p className="text-sm font-medium mb-2 text-slate-600">लिंग</p>
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <div
                  onClick={() => setGender("male")}
                  className="w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer"
                  style={{
                    borderColor: "#3b82f6",
                    background: gender === "male" ? "#3b82f6" : "transparent",
                  }}
                >
                  {gender === "male" && (
                    <div className="w-2 h-2 rounded-full bg-white" />
                  )}
                </div>
                <span className="text-slate-700 text-sm font-medium">पुरुष</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <div
                  onClick={() => setGender("female")}
                  className="w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all cursor-pointer"
                  style={{
                    borderColor: "#3b82f6",
                    background: gender === "female" ? "#3b82f6" : "transparent",
                  }}
                >
                  {gender === "female" && (
                    <div className="w-2 h-2 rounded-full bg-white" />
                  )}
                </div>
                <span className="text-slate-700 text-sm font-medium">स्त्री</span>
              </label>
            </div>
          </div>

          {/* Photo upload box */}
          <ImageBox
            label="फोटो"
            value={photoUrl}
            onChange={setPhotoUrl}
          />

          {/* Save Button */}
          <div className="pb-6 pt-4">
            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full py-4 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-extrabold text-sm rounded-2xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-blue-950/20 disabled:opacity-50"
            >
              {saving ? "जतन होत आहे..." : "जतन करा"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── STUDENT LIST VIEW (Matches Image 2) ──
  return (
    <div
      className="bg-white text-slate-800 rounded-[2.5rem] border border-slate-200 shadow-2xl min-h-[600px] flex flex-col font-sans select-none relative"
      style={{ fontFamily: "'Inter', 'Noto Sans Devanagari', sans-serif" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="p-1.5 hover:bg-slate-100 rounded-full transition-colors cursor-pointer text-slate-600 flex items-center justify-center"
          >
            <ArrowLeft className="size-5" />
          </button>
          <h2 className="text-lg font-bold tracking-tight text-slate-800">
            विद्यार्थ्यांची माहिती
          </h2>
        </div>

        {/* Top Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowExcelImportModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-teal-600 hover:bg-teal-700 active:scale-[0.98] text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
            title="Excel फाईलमधून विद्यार्थी जोडा"
          >
            <FileSpreadsheet className="size-4" />
            <span>Excel अपलोड</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPromoteModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
            title="या वर्गातील विद्यार्थी पुढील इयत्तेत पाठवा"
          >
            <GraduationCap className="size-4" />
            <span>पुढील वर्गात पाठवा</span>
          </button>
          <button
            onClick={openAdd}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white font-bold text-xs rounded-xl shadow-md transition-all cursor-pointer"
            title="नवीन विद्यार्थी जोडा"
          >
            <Plus className="size-4" />
            <span>विद्यार्थी जोडा</span>
          </button>
        </div>
      </div>

      {/* Top Quota / Free Students Banner */}
      {!isAdminGranted && (
        <div className="mx-4 mt-3">
          {totalTeacherStudents <= freeStudentQuota ? (
            <div className="p-3 bg-emerald-50 border border-emerald-200/80 rounded-2xl flex items-center justify-between text-xs shadow-xs">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">🎁</span>
                <div>
                  <span className="font-black text-emerald-900">पहिले {freeStudentQuota} विद्यार्थी १००% मोफत:</span>
                  <span className="text-emerald-700 ml-1.5 font-bold">
                    तुम्ही {totalTeacherStudents}/{freeStudentQuota} विद्यार्थी जोडले आहेत (शिल्लक मोफत जागा: {Math.max(0, freeStudentQuota - totalTeacherStudents)})
                  </span>
                </div>
              </div>
              <span className="px-2.5 py-0.5 bg-emerald-600 text-white font-black rounded-full text-[10px] tracking-wide shrink-0">
                १००% मोफत
              </span>
            </div>
          ) : (
            <div className="p-3 bg-blue-50 border border-blue-200/80 rounded-2xl flex items-center justify-between text-xs shadow-xs">
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="size-4 text-blue-600 shrink-0" />
                <div>
                  <span className="font-black text-blue-900">विद्यार्थी कोटा:</span>
                  <span className="text-blue-700 ml-1.5 font-bold">
                    एकूण {totalTeacherStudents} विद्यार्थी / उपलब्ध कोटा: {effectiveQuota} ({freeStudentQuota} मोफत + {Math.max(0, effectiveQuota - freeStudentQuota)} सशुल्क)
                  </span>
                </div>
              </div>
              {billableStudents > 0 && (
                <button
                  onClick={() => setShowQuotaModal(true)}
                  className="px-3 py-1 bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-black rounded-xl text-[10px] shadow-xs cursor-pointer shrink-0"
                >
                  ₹{billableAmount} शुल्क भरा ({billableStudents} अतिरिक्त)
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Student List Content */}
      <div className="flex-1 overflow-y-auto px-4 py-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            <span className="text-xs font-bold text-slate-400">लोड होत आहे...</span>
          </div>
        ) : students.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400">
            <p className="text-sm font-medium">कोणताही विद्यार्थी जोडलेला नाही</p>
            <button
              onClick={openAdd}
              className="px-4 py-2 bg-blue-600 text-white font-bold text-xs rounded-xl shadow-md"
            >
              + विद्यार्थी जोडा
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {students.map((student) => (
              <div
                key={student.id}
                onClick={() => openEdit(student)}
                className="flex items-center justify-between px-4 py-3.5 rounded-2xl bg-slate-50/70 hover:bg-slate-100 border border-slate-200/60 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-4">
                  <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold text-sm flex items-center justify-center flex-shrink-0 shadow-sm">
                    {student.rollNo || "?"}
                  </div>
                  <span className="text-sm font-medium text-slate-800 group-hover:text-blue-600 transition-colors">
                    {student.fullName || student.name || "विद्यार्थी"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => handleDelete(student, e)}
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                    title="हटवा"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* QUOTA EXCEEDED UPGRADE MODAL */}
      {showQuotaModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 select-none">
          <div className="bg-white rounded-[2.5rem] p-6 sm:p-8 max-w-md w-full border border-slate-200 shadow-2xl space-y-5 text-center relative overflow-hidden">
            <div className="size-16 rounded-3xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto text-2xl font-black shadow-inner">
              ⚠️
            </div>

            <div className="space-y-2">
              <h3 className="text-xl font-black text-slate-900">अतिरिक्त विद्यार्थी शुल्क</h3>
              <p className="text-xs font-bold text-slate-600 leading-relaxed">
                {isPaidUser ? (
                  <>
                    तुम्ही आधी <b>{effectiveQuota}</b> विद्यार्थ्यांचा कोटा अनलॉक केला आहे. आता एकूण <b>{totalTeacherStudents}</b> विद्यार्थी आहेत, त्यामुळे फक्त नवीन <b>{billableStudents}</b> अतिरिक्त विद्यार्थ्यांसाठी ({billableStudents} × ₹{perStudentPrice}) शुल्क भरा.
                  </>
                ) : (
                  <>
                    पहिले <b>{freeStudentQuota}</b> विद्यार्थी मोफत आहेत. तुम्ही एकूण <b>{totalTeacherStudents}</b> विद्यार्थी जोडले आहेत, त्यामुळे उर्वरित <b>{billableStudents}</b> विद्यार्थ्यांसाठी ({billableStudents} × ₹{perStudentPrice}) शुल्क भरा.
                  </>
                )}
              </p>
            </div>

            <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-200 text-emerald-900 flex items-center justify-between text-xs font-black">
              <span>अतिरिक्त {billableStudents} विद्यार्थी शुल्क (₹{perStudentPrice} × {billableStudents})</span>
              <span className="text-xl font-black text-emerald-600">₹{billableAmount}</span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowQuotaModal(false)}
                className="flex-1 py-3.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-xl cursor-pointer"
              >
                रद्द करा
              </button>

              <button
                type="button"
                onClick={handleUpgradeQuota}
                disabled={upgradingQuota}
                className="flex-1 py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-xs rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {upgradingQuota ? <Loader2 className="size-4 animate-spin" /> : null}
                <span>₹{billableAmount} देऊन कोटा अनलॉक करा</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* EXCEL IMPORT MODAL */}
      <ExcelStudentImportModal
        isOpen={showExcelImportModal}
        onClose={() => setShowExcelImportModal(false)}
        defaultClass={selectedClass}
        defaultYear={academicYear}
        defaultMedium={selectedMedium}
      />

      {/* PROMOTE STUDENTS MODAL */}
      <PromoteStudentsPanel
        mode="modal"
        isOpen={showPromoteModal}
        initialClass={selectedClass}
        initialYear={academicYear}
        initialMedium={selectedMedium}
        onClose={() => setShowPromoteModal(false)}
        onPromoted={(res) => {
          if (res.switchToNewClass && res.targetClass !== "Alumni") {
            onSwitchClassYear?.(res.targetClass, res.targetYear);
            setShowPromoteModal(false);
          }
        }}
      />
    </div>
  );
}
