import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import {
  FileText,
  BookOpen,
  Languages,
  GraduationCap,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Calculator,
  Beaker,
  Globe,
  ScrollText,
  Users,
  CheckCircle2,
  Calendar,
  Layers,
  Download,
  Printer,
  Search,
  Check,
  Eye,
  AlertCircle,
  Loader2,
  Clock,
  Filter,
  Edit3,
  RotateCcw,
  Plus,
  Trash2,
  ArrowLeft,
  Award,
  School,
} from "lucide-react";
import { TeacherHeader } from "@/components/teacher/TeacherHeader";
import { TeacherSidebar } from "@/components/teacher/TeacherSidebar";
import { useState, useMemo, useEffect } from "react";
import { showToast as toast } from "@/lib/custom-toast";
import { useAuth } from "@/hooks/use-auth";
import { db } from "@/lib/firebase";
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  limit,
} from "firebase/firestore";
import { getDefaultSubjectsForClass, areSubjectsEquivalent } from "@/data/cceSubjects";
import type { QuestionPaperItem } from "@/types/documentEditor";
import { DocumentEditorViewer } from "@/components/documentViewer/DocumentEditorViewer";
import { ModulePaywall } from "@/components/teacher/ModulePaywall";
import { QuestionPaperTemplate } from "@/components/questionPaper/QuestionPaperTemplate";
import { QuestionPaperManualEditor } from "@/components/questionPaper/QuestionPaperManualEditor";
import { fetchUnifiedSchoolProfile, getUnifiedSchoolProfile, saveUnifiedSchoolProfile, saveUnifiedSchoolProfileToFirestore } from "@/utils/schoolProfileHelper";
import { WordQuestionPaperEditor } from "@/components/questionPaper/WordQuestionPaperEditor";
import {
  EVALUATION_TERMS,
  EVALUATION_CATEGORIES,
  FORMATIVE_TOOLS,
  getEvaluationLabelMr,
  matchesEvaluationSelection,
  type EvaluationTerm,
  type EvaluationCategory,
  type FormativeToolId,
} from "@/data/evaluationConfig";
import { fetchBinaryFile } from "@/lib/bunny-auth-pdf";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const isWordPaper = (paper: any): boolean => {
  if (!paper) return false;
  const fName = (paper.fileName || paper.wordFileName || "").toLowerCase();
  const fUrl = (paper.fileUrl || paper.wordFileUrl || "").toLowerCase();
  return (
    paper.documentType === "word" ||
    !!paper.wordFileUrl ||
    fName.endsWith(".docx") ||
    fName.endsWith(".doc") ||
    fUrl.includes(".docx") ||
    fUrl.includes(".doc")
  );
};

export const Route = createFileRoute("/teacher/question-paper")({
  head: () => ({
    meta: [{ title: "आकारिक व संकलित मूल्यमापन — SMART LEARNING" }],
  }),
  component: QuestionPaperPage,
});

const CLASS_OPTIONS = [
  { id: "1st", mr: "इयत्ता पहिली", en: "Class 1st" },
  { id: "2nd", mr: "इयत्ता दुसरी", en: "Class 2nd" },
  { id: "3rd", mr: "इयत्ता तिसरी", en: "Class 3rd" },
  { id: "4th", mr: "इयत्ता चौथी", en: "Class 4th" },
  { id: "5th", mr: "इयत्ता पाचवी", en: "Class 5th" },
  { id: "6th", mr: "इयत्ता सहावी", en: "Class 6th" },
  { id: "7th", mr: "इयत्ता सातवी", en: "Class 7th" },
  { id: "8th", mr: "इयत्ता आठवी", en: "Class 8th" },
];

const MEDIUM_OPTIONS = [
  {
    id: "marathi",
    labelMr: "मराठी माध्यम",
    labelEn: "Marathi Medium",
    color: "from-amber-500 to-orange-600",
  },
  {
    id: "semi",
    labelMr: "सेमी-इंग्रजी माध्यम",
    labelEn: "Semi-English Medium",
    color: "from-teal-500 to-emerald-600",
  },
];

export const EXAM_TABS = [
  {
    id: "unit1",
    labelMr: "चाचणी १",
    labelEn: "Unit Test 1",
    fullNameMr: "घटक चाचणी १",
    icon: Award,
    color: "from-blue-600 to-indigo-600",
  },
  {
    id: "term1",
    labelMr: "प्रथम सत्र",
    labelEn: "Term 1 (Semester 1)",
    fullNameMr: "प्रथम सत्र परीक्षा",
    icon: Calendar,
    color: "from-purple-600 to-pink-600",
  },
  {
    id: "unit2",
    labelMr: "चाचणी २",
    labelEn: "Unit Test 2",
    fullNameMr: "घटक चाचणी २",
    icon: Award,
    color: "from-amber-500 to-orange-600",
  },
  {
    id: "term2",
    labelMr: "द्वितीय सत्र",
    labelEn: "Term 2 (Semester 2)",
    fullNameMr: "द्वितीय सत्र परीक्षा",
    icon: Calendar,
    color: "from-emerald-600 to-teal-600",
  },
];

const EXAM_TYPES = [
  { id: "unit1", label: "चाचणी १ (Unit Test 1)" },
  { id: "term1", label: "प्रथम सत्र (Term 1 Exam)" },
  { id: "unit2", label: "चाचणी २ (Unit Test 2)" },
  { id: "term2", label: "द्वितीय सत्र (Term 2 Exam)" },
  { id: "all", label: "सर्व परीक्षा (All Exams)" },
  { id: "practice", label: "सराव चाचणी परीक्षा (Practice Test)" },
];

function getSubjectIcon(subjName: string) {
  const s = subjName.toLowerCase();
  if (s.includes("मराठी") || s.includes("हिंदी") || s.includes("भाषा")) return Languages;
  if (s.includes("english")) return BookOpen;
  if (s.includes("गणित") || s.includes("math")) return Calculator;
  if (s.includes("विज्ञान") || s.includes("science")) return Beaker;
  if (s.includes("भूगोल") || s.includes("geography")) return Globe;
  if (s.includes("इतिहास") || s.includes("history")) return ScrollText;
  if (s.includes("नागरिक") || s.includes("समाज") || s.includes("social")) return Users;
  return FileText;
}

const GRADIENTS = [
  { bg: "from-blue-600 to-indigo-700", light: "bg-blue-50 text-blue-700 border-blue-200" },
  { bg: "from-purple-600 to-indigo-700", light: "bg-purple-50 text-purple-700 border-purple-200" },
  { bg: "from-emerald-500 to-teal-600", light: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { bg: "from-amber-500 to-orange-600", light: "bg-amber-50 text-amber-700 border-amber-200" },
  { bg: "from-pink-500 to-rose-600", light: "bg-pink-50 text-pink-700 border-pink-200" },
  { bg: "from-cyan-500 to-sky-600", light: "bg-cyan-50 text-cyan-700 border-cyan-200" },
];

function QuestionPaperPage() {
  const navigate = useNavigate();
  const { user, profile, loading: authLoading } = useAuth();

  // Wizard Step: "medium" -> "class" -> "list"
  const [step, setStep] = useState<"medium" | "class" | "list">("medium");

  const [selectedTerm, setSelectedTerm] = useState<EvaluationTerm>("term1");
  const [selectedEvalCategory, setSelectedEvalCategory] = useState<EvaluationCategory>("formative");
  const [selectedFormativeTool, setSelectedFormativeTool] = useState<FormativeToolId>("test");
  const [selectedMedium, setSelectedMedium] = useState<string>("marathi");
  const [selectedClass, setSelectedClass] = useState<string>("1st");
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState("");

  // Firestore Papers
  const [paperList, setPaperList] = useState<QuestionPaperItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Active opened paper for View & Edit
  const [activePaper, setActivePaper] = useState<QuestionPaperItem | null>(null);

  // Auto-scroll window to top when a question paper is opened
  useEffect(() => {
    if (activePaper && typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
  }, [activePaper]);

  // School and Teacher details management
  const [schoolInfo, setSchoolInfo] = useState({
    schoolName: "",
    kendra: "",
    taluka: "",
    jilha: "",
    teacherName: "",
    headmasterName: "",
  });
  const [tempSchoolInfo, setTempSchoolInfo] = useState({
    schoolName: "",
    kendra: "",
    taluka: "",
    jilha: "",
    teacherName: "",
    headmasterName: "",
  });
  const [showSchoolModal, setShowSchoolModal] = useState<boolean>(false);
  const [isSavingSchool, setIsSavingSchool] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const userId = user?.uid || profile?.id;
    if (!userId || userId === "guest" || userId === "guest_teacher") {
      const blank = {
        schoolName: "",
        kendra: "",
        taluka: "",
        jilha: "",
        teacherName: "",
        headmasterName: "",
      };
      setSchoolInfo(blank);
      setTempSchoolInfo(blank);
      return;
    }

    const userKey = `user_school_name_${userId}`;
    const qpUserKey = `qp_school_info_${userId}`;
    const userPromptedKey = `qp_school_prompted_${userId}`;

    // Clean legacy global keys to prevent data leaking between accounts
    try {
      localStorage.removeItem("qp_school_info");
      localStorage.removeItem("qp_school_name");
      localStorage.removeItem("teacher_school_name");
    } catch (e) { }

    // Strictly check ONLY this specific user's saved data
    let userDedicated: any = null;
    try {
      const raw = localStorage.getItem(qpUserKey);
      if (raw) userDedicated = JSON.parse(raw);
    } catch (e) { }

    const cleanSchool = (userDedicated?.schoolName && !userDedicated.schoolName.toLowerCase().includes("willingdon") && !userDedicated.schoolName.includes("___"))
      ? userDedicated.schoolName.trim()
      : "";

    if (cleanSchool) {
      const current = {
        schoolName: cleanSchool,
        kendra: userDedicated?.kendra || userDedicated?.centerName || "",
        taluka: userDedicated?.taluka || "",
        jilha: userDedicated?.jilha || userDedicated?.district || "",
        teacherName: userDedicated?.teacherName || "",
        headmasterName: userDedicated?.headmaster || userDedicated?.headmasterName || "",
      };
      setSchoolInfo(current);
      setTempSchoolInfo(current);
    } else {
      // First time user: 100% fresh, blank form without any mixed or leaked information
      const freshBlank = {
        schoolName: "",
        kendra: "",
        taluka: "",
        jilha: "",
        teacherName: "",
        headmasterName: "",
      };
      setSchoolInfo(freshBlank);
      setTempSchoolInfo(freshBlank);

      const prompted = localStorage.getItem(userPromptedKey) === "true";
      if (!prompted) {
        setShowSchoolModal(true);
      }
    }

    // Background sync strictly with this user's own document in Firestore backend
    fetchUnifiedSchoolProfile(userId).then((backendProfile) => {
      if (backendProfile && backendProfile.schoolName && !backendProfile.schoolName.toLowerCase().includes("willingdon") && !backendProfile.schoolName.includes("___")) {
        const fresh = {
          schoolName: backendProfile.schoolName.trim(),
          kendra: backendProfile.kendra || backendProfile.centerName || "",
          taluka: backendProfile.taluka || "",
          jilha: backendProfile.jilha || backendProfile.district || "",
          teacherName: backendProfile.teacherName || "",
          headmasterName: backendProfile.headmaster || "",
        };
        setSchoolInfo(fresh);
        setTempSchoolInfo(fresh);
        localStorage.setItem(qpUserKey, JSON.stringify(fresh));
      }
    }).catch((err) => console.warn("Background school profile sync notice:", err));
  }, [user?.uid, profile?.id]);

  const handleSaveSchoolInfo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanSchool = tempSchoolInfo.schoolName.trim();
    if (!cleanSchool) {
      toast.error("कृपया शाळेचे नाव प्रविष्ट करा!");
      return;
    }
    const updated = {
      schoolName: cleanSchool,
      kendra: tempSchoolInfo.kendra.trim(),
      taluka: tempSchoolInfo.taluka.trim(),
      jilha: tempSchoolInfo.jilha.trim(),
      teacherName: tempSchoolInfo.teacherName.trim(),
      headmasterName: tempSchoolInfo.headmasterName.trim(),
    };

    setIsSavingSchool(true);
    setSchoolInfo(updated);

    const userId = user?.uid || profile?.id || "guest";
    const userKey = `user_school_name_${userId}`;
    const qpUserKey = `qp_school_info_${userId}`;
    const userPromptedKey = `qp_school_prompted_${userId}`;

    // Strictly save for THIS specific user ONLY
    localStorage.setItem(qpUserKey, JSON.stringify(updated));
    localStorage.setItem(userKey, cleanSchool);
    localStorage.setItem(userPromptedKey, "true");

    const profileData = {
      schoolName: cleanSchool,
      kendra: updated.kendra,
      centerName: updated.kendra,
      taluka: updated.taluka,
      jilha: updated.jilha,
      district: updated.jilha,
      teacherName: updated.teacherName,
      headmaster: updated.headmasterName,
      headmasterName: updated.headmasterName,
    };

    if (userId && userId !== "guest" && userId !== "guest_teacher") {
      try {
        await saveUnifiedSchoolProfileToFirestore(profileData, userId);
      } catch (err) {
        console.warn("Could not sync unified school profile to backend:", err);
      }
    }

    setIsSavingSchool(false);
    setShowSchoolModal(false);
    toast.success("शाळा व शिक्षक माहिती केवळ आपल्या प्रोफाइलसाठी सुरक्षितपणे जतन झाली!");
  };

  useEffect(() => {
    if (!authLoading) {
      if (sessionStorage.getItem("is_super_admin")) {
        // Super Admin is allowed
      } else if (!user || profile?.role !== "teacher") {
        navigate({
          to: "/login",
          search: { redirect: "/teacher/question-paper", role: "teacher" } as any,
        });
      }
    }
  }, [user, profile, authLoading, navigate]);

  // Pre-fetch authentic user school profile so structure & document views have it instantly
  useEffect(() => {
    if (user?.uid && user.uid !== "guest_teacher") {
      fetchUnifiedSchoolProfile(user.uid);
    }
  }, [user?.uid]);

  // Fetch canonical admin_question_papers scoped by selectedClass with 5-minute session cache
  useEffect(() => {
    if (!selectedClass) return;
    let active = true;
    const cacheKey = `sgk_cached_admin_qp_v2_${selectedClass}`;
    try {
      const raw = sessionStorage.getItem(cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.ts && Date.now() - parsed.ts < 5 * 60 * 1000 && Array.isArray(parsed.items)) {
          setPaperList(parsed.items);
          setLoading(false);
          return;
        }
      }
    } catch {
      // ignore cache errors
    }

    setLoading(true);
    const loadClassPapers = async () => {
      try {
        let snapshot;
        try {
          snapshot = await getDocs(
            query(
              collection(db, "admin_question_papers"),
              where("class", "==", selectedClass),
              orderBy("uploadedAt", "desc"),
              limit(150)
            )
          );
        } catch {
          snapshot = await getDocs(
            query(
              collection(db, "admin_question_papers"),
              where("class", "==", selectedClass),
              limit(150)
            )
          );
        }
        if (!active) return;
        const items = (snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        })) as QuestionPaperItem[]).sort((a, b) =>
          String(b.uploadedAt || "").localeCompare(String(a.uploadedAt || ""))
        );
        setPaperList(items);
        setLoading(false);
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify({ items, ts: Date.now() }));
        } catch {
          // ignore storage quota
        }
      } catch (error) {
        console.error("Error fetching admin question papers:", error);
        if (active) setLoading(false);
      }
    };
    loadClassPapers();

    return () => {
      active = false;
    };
  }, [selectedClass]);

  // Compute available subjects
  const availableSubjects = useMemo(() => {
    if (!selectedClass || !selectedMedium) return [];
    return getDefaultSubjectsForClass(selectedClass, selectedMedium);
  }, [selectedClass, selectedMedium]);

  const currentClassObj = CLASS_OPTIONS.find((c) => c.id === selectedClass);
  const currentMediumObj = MEDIUM_OPTIONS.find((m) => m.id === selectedMedium);

  const activeEvalLabel = getEvaluationLabelMr(
    selectedTerm,
    selectedEvalCategory,
    selectedFormativeTool
  );

  // Filter papers for selected medium, class, and evaluation selection (term + category + tool)
  const currentSubjectPapers = useMemo(() => {
    return paperList.filter((item) => {
      const matchMedium = item.medium === selectedMedium;
      const matchClass = item.class === selectedClass || (item as any).classId === selectedClass;
      const matchExam = matchesEvaluationSelection(
        item,
        selectedTerm,
        selectedEvalCategory,
        selectedFormativeTool
      );
      const matchSearch =
        !searchTerm ||
        item.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.subject?.toLowerCase().includes(searchTerm.toLowerCase());
      return matchMedium && matchClass && matchExam && matchSearch;
    });
  }, [paperList, selectedMedium, selectedClass, selectedTerm, selectedEvalCategory, selectedFormativeTool, searchTerm]);

  // Intelligent Background Pre-fetching:
  // When a teacher views the question paper list for the selected class/medium,
  // prefetch the files in the background into IndexedDB / memory so when they click,
  // it opens IMMEDIATELY with zero wait time!
  useEffect(() => {
    if (!currentSubjectPapers || currentSubjectPapers.length === 0) return;
    const idleTimer = setTimeout(() => {
      // Prefetch up to 4 papers visible in the current tab
      currentSubjectPapers.slice(0, 4).forEach((paper) => {
        const url = paper.wordFileUrl || paper.fileUrl;
        if (url && (url.includes(".docx") || url.includes(".pdf"))) {
          fetchBinaryFile(url).catch(() => { });
        }
      });
    }, 600); // 600ms grace period after filtering

    return () => clearTimeout(idleTimer);
  }, [currentSubjectPapers]);

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      <div className="no-print">
        <TeacherHeader />
        <TeacherSidebar />
      </div>

      <main className="pt-20 pb-16 px-3 sm:px-6 max-w-7xl mx-auto space-y-6">
        <ModulePaywall moduleId="question-paper" defaultTitle="आकारिक व संकलित मूल्यमापन">
          {/* Back to Dashboard Button */}
          {!activePaper && (
            <div className="no-print">
              <Link
                to="/teacher"
                className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95 shrink-0"
              >
                <ArrowLeft className="size-4 text-indigo-600" />
                <span>मुख्य डॅशबोर्डवर मागे जा (Back to Dashboard)</span>
              </Link>
            </div>
          )}

          {/* Banner */}
          <div className="no-print bg-gradient-to-r from-blue-700 via-indigo-800 to-purple-900 rounded-2xl sm:rounded-3xl p-3 sm:p-8 text-white shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 size-80 bg-white/5 rounded-full blur-3xl pointer-events-none" />
            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-2.5 sm:gap-4">
              <div className="space-y-0.5 sm:space-y-1">
                <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full bg-white/15 text-blue-200 text-[10px] sm:text-xs font-bold uppercase tracking-wider backdrop-blur-md">
                  <FileText className="size-3 sm:size-3.5" /> आकारिक व संकलित मूल्यमापन पोर्टल
                </div>
                <h1 className="text-base sm:text-3xl font-black tracking-tight leading-snug sm:leading-tight">
                  आकारिक व संकलित मूल्यमापन (Formative & Summative Evaluation)
                </h1>
                <p className="text-[11px] sm:text-sm text-blue-100 max-w-2xl font-medium leading-snug sm:leading-normal">
                  इयत्ता १ ली ते ८ वी प्रथम व द्वितीय सत्रासाठी आकारिक मूल्यमापन (तोंडी काम, प्रात्यक्षिक, उपक्रम, प्रकल्प, चाचणी, स्वाध्याय) व संकलित मूल्यमापन पहा, संपादित करा व प्रिंट काढा.
                </p>
              </div>

              {/* Stepper indicator if not viewing document */}
              {!activePaper && (
                <div className="flex items-center gap-1 sm:gap-2 bg-white/10 backdrop-blur-md p-1 sm:p-2 rounded-xl sm:rounded-2xl border border-white/15 text-[10.5px] sm:text-xs font-bold overflow-x-auto touch-pan-x max-w-full shrink-0">
                  <button
                    onClick={() => setStep("medium")}
                    className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl transition-all cursor-pointer shrink-0 ${step === "medium"
                        ? "bg-white text-blue-900 shadow-md font-black"
                        : "text-white/80 hover:text-white"
                      }`}
                  >
                    १. माध्यम
                  </button>
                  <ChevronRight className="size-3 sm:size-3.5 text-white/40 shrink-0" />
                  <button
                    onClick={() => setStep("class")}
                    className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl transition-all cursor-pointer shrink-0 ${step === "class"
                        ? "bg-white text-blue-900 shadow-md font-black"
                        : "text-white/80 hover:text-white"
                      }`}
                  >
                    २. इयत्ता
                  </button>
                  <ChevronRight className="size-3 sm:size-3.5 text-white/40 shrink-0" />
                  <button
                    onClick={() => setStep("list")}
                    className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl transition-all cursor-pointer shrink-0 ${step === "list"
                        ? "bg-white text-blue-900 shadow-md font-black"
                        : "text-white/80 hover:text-white"
                      }`}
                  >
                    ३. मूल्यमापन यादी
                  </button>
                </div>
              )}
            </div>

            {/* School Name Quick Edit Strip */}
            <div className="relative z-10 mt-2.5 sm:mt-4 pt-2.5 sm:pt-3.5 border-t border-white/20 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-[11px] sm:text-xs">
              <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
                <div className="hidden sm:flex size-8 rounded-xl bg-white/15 text-amber-300 items-center justify-center shrink-0 border border-white/20 shadow-xs">
                  <School className="size-4" />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2">
                  <span className="text-blue-200 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">
                    शाळा माहिती :
                  </span>
                  {schoolInfo.schoolName ? (
                    <span className="font-extrabold text-white bg-white/20 px-2 py-0.5 sm:px-2.5 rounded-lg border border-white/25 text-[11px] sm:text-sm leading-snug">
                      {schoolInfo.schoolName}
                      {schoolInfo.kendra ? ` • केंद्र: ${schoolInfo.kendra}` : ""}
                      {schoolInfo.taluka ? ` • तालुका: ${schoolInfo.taluka}` : ""}
                      {schoolInfo.jilha ? ` • जिल्हा: ${schoolInfo.jilha}` : ""}
                    </span>
                  ) : (
                    <span className="text-amber-300 italic font-medium">
                      (शाळा माहिती भरलेली नाही)
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setTempSchoolInfo(schoolInfo);
                  setShowSchoolModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3.5 sm:py-1.5 bg-white/20 hover:bg-white/30 active:scale-95 text-white text-[11px] sm:text-xs font-bold rounded-xl transition-all cursor-pointer border border-white/30 shadow-xs"
              >
                <Edit3 className="size-3 sm:size-3.5 text-amber-300" />
                <span>{schoolInfo.schoolName ? "शाळा व शिक्षक माहिती बदला (Edit)" : "+ शाळा माहिती भरा (Fill Details)"}</span>
              </button>
            </div>
          </div>

          {/* Dialog for School and Teacher Details */}
          <Dialog open={showSchoolModal} onOpenChange={setShowSchoolModal}>
            <DialogContent className="sm:max-w-xl bg-white rounded-3xl p-6 sm:p-8 border-0 shadow-2xl">
              <DialogHeader>
                <div className="size-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-2">
                  <School className="size-6" />
                </div>
                <DialogTitle className="text-xl sm:text-2xl font-black text-slate-800">
                  शाळा व शिक्षक माहिती प्रविष्ट करा
                </DialogTitle>
                <DialogDescription className="text-slate-500 text-xs sm:text-sm font-medium mt-1">
                  सर्व प्रश्नपत्रिकांच्या हेडर बॉक्समध्ये शाळेचे नाव, केंद्र, तालुका, जिल्हा व खाली शिक्षकांची स्वाक्षरी आपोआप दिसेल.
                </DialogDescription>
              </DialogHeader>

              <form onSubmit={handleSaveSchoolInfo} className="space-y-4 mt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    शाळेचे नाव (School Name) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={tempSchoolInfo.schoolName}
                    onChange={(e) => setTempSchoolInfo({ ...tempSchoolInfo, schoolName: e.target.value })}
                    placeholder="उदा. जि. प. प्राथमिक शाळा धोंडेवाडी"
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-800 text-sm"
                    autoFocus
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      केंद्र (Kendra)
                    </label>
                    <input
                      type="text"
                      value={tempSchoolInfo.kendra}
                      onChange={(e) => setTempSchoolInfo({ ...tempSchoolInfo, kendra: e.target.value })}
                      placeholder="उदा. पेड"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-800 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      तालुका (Taluka)
                    </label>
                    <input
                      type="text"
                      value={tempSchoolInfo.taluka}
                      onChange={(e) => setTempSchoolInfo({ ...tempSchoolInfo, taluka: e.target.value })}
                      placeholder="उदा. तासगाव"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-800 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      जिल्हा (Jilla)
                    </label>
                    <input
                      type="text"
                      value={tempSchoolInfo.jilha}
                      onChange={(e) => setTempSchoolInfo({ ...tempSchoolInfo, jilha: e.target.value })}
                      placeholder="उदा. सांगली"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-800 text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      वर्ग शिक्षकाचे नाव (Class Teacher Name)
                    </label>
                    <input
                      type="text"
                      value={tempSchoolInfo.teacherName}
                      onChange={(e) => setTempSchoolInfo({ ...tempSchoolInfo, teacherName: e.target.value })}
                      placeholder="उदा. श्री. आर. के. पाटील"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-800 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      मुख्याध्यापकाचे नाव (Headmaster)
                    </label>
                    <input
                      type="text"
                      value={tempSchoolInfo.headmasterName}
                      onChange={(e) => setTempSchoolInfo({ ...tempSchoolInfo, headmasterName: e.target.value })}
                      placeholder="उदा. श्री. एस. व्ही. जाधव"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold text-slate-800 text-sm"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = user?.uid || profile?.id || "guest";
                      localStorage.setItem(`qp_school_prompted_${targetId}`, "true");
                      setShowSchoolModal(false);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 font-bold text-xs sm:text-sm transition-all cursor-pointer"
                  >
                    रद्द करा / नंतर भरा
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingSchool}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs sm:text-sm transition-all cursor-pointer shadow-md flex items-center gap-2 disabled:opacity-50"
                  >
                    {isSavingSchool ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        <span>जतन होत आहे...</span>
                      </>
                    ) : (
                      <>
                        <Check className="size-4" />
                        <span>जतन करा (Save)</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </DialogContent>
          </Dialog>

          {/* ACTIVE QUESTION PAPER DOCUMENT VIEWER & EDITOR */}
          {activePaper ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
                <button
                  onClick={() => setActivePaper(null)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  <ChevronLeft className="size-4" />
                  <span>सर्व प्रश्नपत्रिका यादी (Back)</span>
                </button>

                <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                  <span className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-xl border border-blue-200">
                    {activePaper.title}
                  </span>
                </div>
              </div>

              {isWordPaper(activePaper) ? (
                <div className="bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-200">
                  <WordQuestionPaperEditor
                    fileUrl={activePaper.wordFileUrl || activePaper.fileUrl}
                    paperTitle={`${activePaper.title} — ${activePaper.class} (${activePaper.examTypeLabel || activePaper.examType})`}
                    paperId={activePaper.id}
                    subject={activePaper.subject || selectedSubject}
                    userId={user?.uid || "guest_teacher"}
                    userRole={profile?.role || "teacher"}
                    schoolName={schoolInfo.schoolName}
                    kendra={schoolInfo.kendra}
                    taluka={schoolInfo.taluka}
                    jilha={schoolInfo.jilha}
                    teacherName={schoolInfo.teacherName}
                    headmasterName={schoolInfo.headmasterName}
                    onClose={() => setActivePaper(null)}
                  />
                </div>
              ) : activePaper.fileUrl ? (
                <DocumentEditorViewer
                  documentId={activePaper.id}
                  fileUrl={activePaper.fileUrl}
                  fileName={activePaper.fileName}
                  wordFileUrl={activePaper.wordFileUrl}
                  wordFileName={activePaper.wordFileName}
                  documentType="question_paper"
                  title={`${activePaper.title} — ${activePaper.class} (${activePaper.examTypeLabel || activePaper.examType})`}
                  userId={user?.uid || "guest_teacher"}
                  userRole={profile?.role || "teacher"}
                  userName={profile?.fullName || "शिक्षक"}
                  schoolName={schoolInfo.schoolName}
                  kendra={schoolInfo.kendra}
                  taluka={schoolInfo.taluka}
                  jilha={schoolInfo.jilha}
                  teacherName={schoolInfo.teacherName}
                  headmasterName={schoolInfo.headmasterName}
                  canEdit={true}
                  onBack={() => setActivePaper(null)}
                  metadataBadge={
                    <div className="flex items-center gap-2 text-xs font-bold text-indigo-300">
                      <span>{activePaper.examTypeLabel || activePaper.examType}</span>
                      <span>•</span>
                      <span>इयत्ता: {activePaper.class}</span>
                      <span>•</span>
                      <span>विषय: {activePaper.subject}</span>
                      <span>•</span>
                      <span>गुण: {activePaper.totalMarks}</span>
                    </div>
                  }
                />
              ) : (
                <QuestionPaperTemplate
                  paper={activePaper}
                  userId={user?.uid || "guest_teacher"}
                  userRole={profile?.role || "teacher"}
                  userName={profile?.fullName || "शिक्षक"}
                  canEdit={true}
                  onBack={() => setActivePaper(null)}
                />
              )}
            </div>
          ) : (
            /* STEPPING SELECTION WORKFLOW */
            <div className="space-y-6">


              {/* STEP 1: MEDIUM */}
              {step === "medium" && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl sm:text-2xl font-black text-slate-800">
                      पायरी १: माध्यम निवडा (Select Medium)
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    {MEDIUM_OPTIONS.map((med) => (
                      <button
                        key={med.id}
                        onClick={() => {
                          setSelectedMedium(med.id);
                          setStep("class");
                        }}
                        className={`p-8 rounded-3xl text-left transition-all duration-300 border-2 cursor-pointer shadow-sm hover:shadow-xl relative overflow-hidden ${selectedMedium === med.id
                            ? "bg-gradient-to-br " + med.color + " text-white border-transparent scale-102"
                            : "bg-white text-slate-800 border-slate-200 hover:border-amber-400"
                          }`}
                      >
                        <Languages className={`size-10 mb-4 ${selectedMedium === med.id ? "text-white" : "text-amber-600"}`} />
                        <div className="text-2xl font-black">{med.labelMr}</div>
                        <div className={`text-sm font-semibold mt-1 ${selectedMedium === med.id ? "text-white/80" : "text-slate-400"}`}>
                          {med.labelEn}
                        </div>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* STEP 2: CLASS */}
              {step === "class" && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h2 className="text-xl sm:text-2xl font-black text-slate-800">
                        पायरी २: इयत्ता निवडा (Select Class)
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-500 font-medium">
                        माध्यम: <span className="font-bold text-amber-700">{currentMediumObj?.labelMr}</span>
                      </p>
                    </div>
                    <button
                      onClick={() => setStep("medium")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
                    >
                      <ChevronLeft className="size-4" /> माध्यम बदला
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {CLASS_OPTIONS.map((cls, idx) => {
                      const isSelected = selectedClass === cls.id;
                      const grad = GRADIENTS[idx % GRADIENTS.length];
                      return (
                        <button
                          key={cls.id}
                          onClick={() => {
                            setSelectedClass(cls.id);
                            setSelectedSubject("");
                            setStep("list");
                          }}
                          className={`p-6 rounded-2xl text-center transition-all duration-300 border-2 cursor-pointer shadow-sm hover:shadow-lg ${isSelected
                              ? "bg-gradient-to-br " + grad.bg + " text-white border-transparent scale-102"
                              : "bg-white text-slate-800 border-slate-200 hover:border-blue-400 hover:bg-blue-50/20"
                            }`}
                        >
                          <GraduationCap className={`size-8 mx-auto mb-2 ${isSelected ? "text-white" : "text-blue-600"}`} />
                          <div className="font-black text-base sm:text-lg">{cls.mr}</div>
                          <div className={`text-xs font-semibold ${isSelected ? "text-white/80" : "text-slate-400"}`}>
                            {cls.en}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* STEP 3: QUESTION PAPER LIST */}
              {step === "list" && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                  {/* EVALUATION SELECTOR: १) प्रथम सत्र / द्वितीय सत्र -> २) (अ) आकारिक मूल्यमापन / (ब) संकलित मूल्यमापन -> ३) ६ साधने */}
                  <div className="bg-white p-3.5 sm:p-5 rounded-3xl border border-slate-200/90 shadow-sm space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <div className="flex size-7 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white font-black text-xs shadow-xs">
                          ★
                        </div>
                        <h3 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
                          आकारिक व संकलित मूल्यमापन निवडा:
                        </h3>
                      </div>
                      <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100">
                        निवड: <strong className="text-indigo-950 font-black">{activeEvalLabel}</strong>
                      </span>
                    </div>

                    {/* 1. Term Selector: प्रथम सत्र | द्वितीय सत्र */}
                    <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
                      {EVALUATION_TERMS.map((term) => {
                        const isActive = selectedTerm === term.id;
                        return (
                          <button
                            key={term.id}
                            type="button"
                            onClick={() => setSelectedTerm(term.id)}
                            className={`p-3 sm:p-4 rounded-2xl text-left transition-all duration-200 border-2 cursor-pointer flex items-center justify-between gap-2 shadow-xs ${
                              isActive
                                ? `bg-gradient-to-r ${term.color} text-white border-transparent shadow-md`
                                : "bg-slate-50/70 hover:bg-white text-slate-800 border-slate-200 hover:border-indigo-300"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${isActive ? "bg-white/20 text-white" : "bg-white text-slate-700 border border-slate-200"}`}>
                                <Calendar className="size-4 sm:size-5" />
                              </div>
                              <div>
                                <div className="font-black text-sm sm:text-base leading-tight">{term.labelMr}</div>
                                <div className={`text-[10px] sm:text-xs font-semibold ${isActive ? "text-white/80" : "text-slate-400"}`}>{term.labelEn}</div>
                              </div>
                            </div>
                            {isActive && <span className="size-2 rounded-full bg-white shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {/* 2. Evaluation Category: (अ) आकारिक मूल्यमापन | (ब) संकलित मूल्यमापन */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {EVALUATION_CATEGORIES.map((cat) => {
                        const isActive = selectedEvalCategory === cat.id;
                        const IconComp = cat.icon;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setSelectedEvalCategory(cat.id)}
                            className={`px-4 py-3 rounded-2xl text-left transition-all border-2 cursor-pointer flex items-center gap-3 ${
                              isActive
                                ? cat.id === "formative"
                                  ? "bg-amber-50 border-amber-500 text-amber-950 shadow-xs"
                                  : "bg-indigo-50 border-indigo-500 text-indigo-950 shadow-xs"
                                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <div className={`size-8 rounded-xl flex items-center justify-center shrink-0 ${
                              isActive
                                ? cat.id === "formative"
                                  ? "bg-amber-500 text-white"
                                  : "bg-indigo-600 text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}>
                              <IconComp className="size-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="font-black text-xs sm:text-sm">
                                {cat.prefix} {cat.labelMr}
                              </div>
                              <div className="text-[10px] font-semibold text-slate-500">{cat.labelEn}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* 3. Formative Evaluation 6 Sub-Tools (when आकारिक मूल्यमापन is active) */}
                    {selectedEvalCategory === "formative" && (
                      <div className="pt-1 border-t border-slate-100 space-y-2">
                        <div className="text-[11px] font-black text-slate-500 uppercase tracking-wider">
                          आकारिक मूल्यमापन साधने ({selectedTerm === "term1" ? "प्रथम सत्र" : "द्वितीय सत्र"}):
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                          {FORMATIVE_TOOLS.map((tool) => {
                            const isActive = selectedFormativeTool === tool.id;
                            const ToolIcon = tool.icon;
                            return (
                              <button
                                key={tool.id}
                                type="button"
                                onClick={() => setSelectedFormativeTool(tool.id)}
                                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                                  isActive
                                    ? "bg-gradient-to-r from-amber-500 to-orange-600 text-white border-transparent shadow-sm"
                                    : "bg-slate-50 hover:bg-amber-50/60 text-slate-800 border-slate-200 hover:border-amber-300"
                                }`}
                              >
                                <ToolIcon className={`size-4 shrink-0 ${isActive ? "text-white" : "text-amber-600"}`} />
                                <div className="min-w-0">
                                  <div className="font-black text-xs leading-tight truncate">{tool.labelMr}</div>
                                  <div className={`text-[9px] font-semibold truncate ${isActive ? "text-white/80" : "text-slate-400"}`}>
                                    {tool.labelEn}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Context Header & Filter Bar */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="flex items-center gap-2 flex-wrap text-xs sm:text-sm">
                      <span className="px-3 py-1 rounded-lg bg-blue-100 text-blue-800 font-bold">
                        {currentMediumObj?.labelMr}
                      </span>
                      <span className="text-slate-400">/</span>
                      <span className="px-3 py-1 rounded-lg bg-indigo-100 text-indigo-800 font-bold">
                        {currentClassObj?.mr}
                      </span>
                      <span className="text-slate-400">/</span>
                      <span className="px-3 py-1 rounded-lg bg-purple-100 text-purple-800 font-bold">
                        {activeEvalLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
                      {/* Search Input */}
                      <div className="relative flex-1 sm:w-56">
                        <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="प्रश्नपत्रिका शोधा..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:bg-white focus:border-blue-500"
                        />
                      </div>

                      <button
                        onClick={() => setStep("class")}
                        className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer flex items-center gap-1.5"
                      >
                        <ChevronLeft className="size-3.5" />
                        <span>इयत्ता बदला</span>
                      </button>
                    </div>
                  </div>

                  {/* List Cards */}
                  {loading ? (
                    <div className="bg-white rounded-3xl p-12 text-center border border-slate-200">
                      <Loader2 className="size-8 animate-spin text-blue-600 mx-auto mb-2" />
                      <p className="text-xs font-bold text-slate-500">प्रश्नपत्रिका लोड होत आहेत...</p>
                    </div>
                  ) : currentSubjectPapers.length === 0 ? (
                    <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-3">
                      <div className="size-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                        <FileText className="size-8" />
                      </div>
                      <h4 className="text-base font-bold text-slate-800">
                        कोणतीही प्रश्नपत्रिका उपलब्ध नाही
                      </h4>
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        {currentMediumObj?.labelMr} • {currentClassObj?.mr} साठी ॲडमिनने अद्याप प्रश्नपत्रिका अपलोड केलेली नाही.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {currentSubjectPapers.map((paper) => (
                        <div
                          key={paper.id}
                          onMouseEnter={() => {
                            const u = paper.wordFileUrl || paper.fileUrl;
                            if (u) fetchBinaryFile(u).catch(() => {});
                          }}
                          onTouchStart={() => {
                            const u = paper.wordFileUrl || paper.fileUrl;
                            if (u) fetchBinaryFile(u).catch(() => {});
                          }}
                          className="bg-white rounded-3xl p-6 border border-slate-200 hover:border-blue-400 shadow-sm hover:shadow-lg transition-all space-y-4 flex flex-col justify-between"
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">
                                  <Award className="size-3" />
                                  {paper.examTypeLabel || paper.examType}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
                                  एकूण गुण: {paper.totalMarks}
                                </span>
                              </div>
                            </div>

                            <h3 className="text-lg font-black text-slate-900 leading-snug">
                              {paper.title}
                            </h3>

                            {paper.description && (
                              <p className="text-xs text-slate-600 font-medium line-clamp-3 leading-relaxed">
                                {paper.description}
                              </p>
                            )}
                          </div>

                          {/* Interactive Buttons */}
                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 truncate max-w-[200px]">
                              <FileText className="size-4 text-blue-600 shrink-0" />
                              <span className="truncate">{paper.fileName || "प्रश्नपत्रिका PDF"}</span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={() => {
                                  setActivePaper(paper);
                                }}
                                className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer"
                              >
                                <Eye className="size-3.5" />
                                <span>पहा व संपादन करा</span>
                              </button>
                              {paper.fileUrl && (
                                <a
                                  href={paper.fileUrl}
                                  download={paper.fileName || "question-paper.pdf"}
                                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all"
                                  title="मूळ PDF डाउनलोड करा"
                                >
                                  <Download className="size-4" />
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </div>
          )}
        </ModulePaywall>
      </main>
    </div>
  );
}
