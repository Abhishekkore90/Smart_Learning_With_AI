import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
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
  PlusCircle,
  Clock,
  Trash2,
  FileUp,
  Search,
  Check,
  AlertCircle,
  FileText,
  Loader2,
  Eye,
  ArrowLeft,
  Edit3,
  X,
  Filter,
  Sun,
  Flame,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { toast } from "sonner";
import { getDefaultSubjectsForClass } from "@/data/cceSubjects";
import { uploadFileWithProgress, deleteUploadedFile } from "@/lib/upload";
import { extractTextFromFile } from "@/lib/contentExtractor";
import { subscribeToHomework, refreshHomework } from "@/services/homeworkService";
import type { HomeworkItem, DailyHomeworkVariables, HomeworkCategory } from "@/types/documentEditor";
import type { QuestionPaperData } from "@/types/questionPaper";
import { QUESTION_PAPER_PRESETS } from "@/data/questionPaperPresets";
import { DocumentEditorViewer } from "@/components/documentViewer/DocumentEditorViewer";
import { DailyHomeworkTemplate } from "@/components/homework/DailyHomeworkTemplate";
import { DailyHomeworkCalendar, formatISODate } from "@/components/homework/DailyHomeworkCalendar";
import { QuestionPaperRenderer } from "@/components/homework/QuestionPaperRenderer";
import { MCQHomeworkSection } from "@/components/homework/MCQHomeworkSection";
import { purgeDocumentAndAllEdits } from "@/services/documentEngine";
import { WordQuestionPaperEditor } from "@/components/questionPaper/WordQuestionPaperEditor";
import { isWordHomework, formatHomeworkFileName } from "@/utils/homeworkDocHelper";

export const Route = createFileRoute("/admin/homework")({
  head: () => ({
    meta: [{ title: "गृहपाठ व्यवस्थापन (Admin Homework Manager) — SMART LEARNING" }],
  }),
  component: AdminHomeworkPage,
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

function getSubjectIcon(subjName: string) {
  const s = subjName.toLowerCase();
  if (s.includes("मराठी") || s.includes("हिंदी") || s.includes("भाषा")) return Languages;
  if (s.includes("english")) return BookOpen;
  if (s.includes("गणित") || s.includes("math")) return Calculator;
  if (s.includes("विज्ञान") || s.includes("science")) return Beaker;
  if (s.includes("भूगोल") || s.includes("geography")) return Globe;
  if (s.includes("इतिहास") || s.includes("history")) return ScrollText;
  if (s.includes("नागरिक") || s.includes("समाज") || s.includes("social")) return Users;
  return BookOpen;
}

const GRADIENTS = [
  { bg: "from-indigo-500 to-purple-600", light: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { bg: "from-emerald-500 to-teal-600", light: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { bg: "from-amber-500 to-orange-600", light: "bg-amber-50 text-amber-700 border-amber-200" },
  { bg: "from-blue-500 to-indigo-600", light: "bg-blue-50 text-blue-700 border-blue-200" },
  { bg: "from-pink-500 to-rose-600", light: "bg-pink-50 text-pink-700 border-pink-200" },
  { bg: "from-cyan-500 to-sky-600", light: "bg-cyan-50 text-cyan-700 border-cyan-200" },
];

function getTodayDateString(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDefaultAcademicYear(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  // Academic year in Maharashtra typically starts in June
  const startYear = month >= 6 ? year : year - 1;
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

function AdminHomeworkPage() {
  const navigate = useNavigate();

  // Guard for Super Admin
  useEffect(() => {
    const isAdmin = sessionStorage.getItem("is_super_admin");
    if (!isAdmin) {
      navigate({ to: "/admin/login" });
    }
  }, [navigate]);

  // Main Co-Tabs: Regular Homework, MCQ Homework, Diwali Abhyas, Unhali Abhyas
  const [mainTab, setMainTab] = useState<"homework" | "mcq" | "diwali" | "unhali">(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "mcq" || tab === "diwali" || tab === "unhali") return tab;
    }
    return "homework";
  });
  const [academicYear, setAcademicYear] = useState<string>(getDefaultAcademicYear);

  // Stepper state: "medium" -> "class" -> "list" (same clean flow as Teacher panel)
  const [step, setStep] = useState<"medium" | "class" | "list">("medium");

  const [selectedMedium, setSelectedMedium] = useState<string>("marathi");
  const [selectedClass, setSelectedClass] = useState<string>("1st");
  const [selectedSubject, setSelectedSubject] = useState<string>(""); // "" = all subjects
  const [filterDate, setFilterDate] = useState<string>("");
  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
  const [calendarDate, setCalendarDate] = useState<string>(() => formatISODate(new Date()));
  const todayStr = useMemo(() => formatISODate(new Date()), []);
  const [searchTerm, setSearchTerm] = useState("");

  // Homework list state (real-time from canonical admin_homework)
  const [homeworkList, setHomeworkList] = useState<HomeworkItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Active opened homework viewer (in-place viewing/editing)
  const [activeHomework, setActiveHomework] = useState<HomeworkItem | null>(null);
  const [previewTab, setPreviewTab] = useState<"doc" | "template" | "qp">("doc");

  // Add / Upload Homework Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [formSubject, setFormSubject] = useState<string>("");
  const [homeworkDate, setHomeworkDate] = useState<string>(getTodayDateString());
  const [dueDate, setDueDate] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [extractedPreviewText, setExtractedPreviewText] = useState<string>("");
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Class-scoped listener from canonical admin_homework
  useEffect(() => {
    setLoading(true);
    const unsub = subscribeToHomework(
      (items) => {
        setHomeworkList(items);
        setLoading(false);
      },
      (error) => {
        console.error("Error listening to admin homework:", error);
        setLoading(false);
      },
      selectedClass
    );
    return () => unsub();
  }, [selectedClass]);

  // Compute available subjects for selected class and medium
  const availableSubjects = useMemo(() => {
    if (!selectedClass || !selectedMedium) return [];
    return getDefaultSubjectsForClass(selectedClass, selectedMedium);
  }, [selectedClass, selectedMedium]);

  // Keep formSubject valid whenever availableSubjects changes
  useEffect(() => {
    if (availableSubjects.length > 0 && !formSubject) {
      setFormSubject(selectedSubject || availableSubjects[0]);
    }
  }, [availableSubjects, selectedSubject, formSubject]);

  const currentClassObj = CLASS_OPTIONS.find((c) => c.id === selectedClass);
  const currentMediumObj = MEDIUM_OPTIONS.find((m) => m.id === selectedMedium);

  // Filter for Calendar View: matches daily category, class, medium, subject, search
  const classHomework = useMemo(() => {
    return homeworkList.filter((item) => {
      const isDaily = (item.homeworkCategory || "daily") === "daily";
      const matchMedium = item.medium === selectedMedium;
      const matchClass = item.class === selectedClass;
      const matchSubject =
        !selectedSubject ||
        item.subject?.trim().toLowerCase() === selectedSubject.trim().toLowerCase();
      const matchSearch =
        !searchTerm ||
        item.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.subject?.toLowerCase().includes(searchTerm.toLowerCase());
      return isDaily && matchMedium && matchClass && matchSubject && matchSearch;
    });
  }, [homeworkList, selectedMedium, selectedClass, selectedSubject, searchTerm]);

  // Filter ONLY what matches daily category, selected medium, class, subject filter, date filter, and search
  const filteredHomework = useMemo(() => {
    return homeworkList.filter((item) => {
      const isDaily = (item.homeworkCategory || "daily") === "daily";
      const matchMedium = item.medium === selectedMedium;
      const matchClass = item.class === selectedClass;
      const matchSubject =
        !selectedSubject ||
        item.subject?.trim().toLowerCase() === selectedSubject.trim().toLowerCase();
      const matchDate = !filterDate || item.homeworkDate === filterDate;
      const matchSearch =
        !searchTerm ||
        item.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.subject?.toLowerCase().includes(searchTerm.toLowerCase());
      return isDaily && matchMedium && matchClass && matchSubject && matchDate && matchSearch;
    });
  }, [homeworkList, selectedMedium, selectedClass, selectedSubject, filterDate, searchTerm]);

  // Annual Vacation Homework (Diwali Abhyas / Unhali Abhyas) for selected medium & class
  const vacationHomework = useMemo(() => {
    if (mainTab !== "diwali" && mainTab !== "unhali") return [];
    return homeworkList.filter((item) => {
      const matchMedium = item.medium === selectedMedium;
      const matchClass = item.class === selectedClass;
      const matchCategory = item.homeworkCategory === mainTab;
      const matchSearch =
        !searchTerm ||
        item.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.subject?.toLowerCase().includes(searchTerm.toLowerCase());
      return matchMedium && matchClass && matchCategory && matchSearch;
    });
  }, [homeworkList, selectedMedium, selectedClass, mainTab, searchTerm]);

  // Count of uploaded Diwali / Unhali items per class for the selected medium (for 1st-8th overview)
  const vacationClassCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (mainTab !== "diwali" && mainTab !== "unhali") return counts;
    for (const item of homeworkList) {
      if (item.medium === selectedMedium && item.homeworkCategory === mainTab) {
        counts[item.class] = (counts[item.class] || 0) + 1;
      }
    }
    return counts;
  }, [homeworkList, selectedMedium, mainTab]);

  // Open Add Homework Modal with prefilled date
  const handleOpenAddModal = (prefillDate?: string) => {
    const isVacation = mainTab === "diwali" || mainTab === "unhali";
    const targetDate = prefillDate || filterDate || calendarDate || getTodayDateString();
    setHomeworkDate(isVacation ? getTodayDateString() : targetDate);
    setFormSubject(isVacation ? "सर्व विषय" : (selectedSubject || availableSubjects[0] || "मराठी"));
    setTitle("");
    setDescription("");
    setContent("");
    setSelectedFile(null);
    if (previewImageUrl) {
      URL.revokeObjectURL(previewImageUrl);
      setPreviewImageUrl(null);
    }
    setExtractedPreviewText("");
    setUploadProgress(0);
    setDueDate("");
    setShowAddModal(true);
  };

  // Auto extract text from file for indexing & user preview
  const handleFileChange = async (file: File | null) => {
    setSelectedFile(file);
    if (previewImageUrl) {
      URL.revokeObjectURL(previewImageUrl);
      setPreviewImageUrl(null);
    }
    setExtractedPreviewText("");
    if (!file) return;

    // Auto set title from clean file name if title is empty
    if (!title.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");
      setTitle(cleanName);
    }

    const lower = file.name.toLowerCase();
    const isImage = lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".jpeg") || lower.endsWith(".webp");

    if (isImage) {
      const url = URL.createObjectURL(file);
      setPreviewImageUrl(url);
    }

    try {
      setIsExtracting(true);
      const extractedText = await extractTextFromFile(file);
      if (extractedText && extractedText.trim()) {
        setContent(extractedText.trim());
      }
      toast.success("फाईल यशस्वीरित्या जोडली गेली!");
    } catch (err: any) {
      console.warn("Extraction notice:", err);
      toast.success("फाईल जोडली गेली.");
    } finally {
      setIsExtracting(false);
    }
  };

  // Handle Save / Publish Homework
  const handleSaveHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;

    const category: HomeworkCategory =
      mainTab === "diwali" ? "diwali" : mainTab === "unhali" ? "unhali" : "daily";
    const isVacation = category !== "daily";
    const subj = formSubject.trim() || (isVacation ? "सर्व विषय" : availableSubjects[0] || "मराठी");
    const effectiveDate = homeworkDate || getTodayDateString();

    if (!selectedFile) {
      toast.error("कृपया गृहपाठ फाईल निवडा.");
      return;
    }
    if (!subj) {
      toast.error("कृपया विषय निवडा.");
      return;
    }
    if (!isVacation && !homeworkDate) {
      toast.error("कृपया गृहपाठाची दिनांक निवडा.");
      return;
    }

    try {
      setIsUploading(true);
      let fileUrl = "";
      let fileName = "";
      let fileSize = 0;
      let fileType = "";

      if (selectedFile) {
        setUploadProgress(15);
        const uploadFolder = isVacation
          ? `admin_homework/${category}/${selectedMedium}/${selectedClass}`
          : `admin_homework/${selectedMedium}/${selectedClass}/${subj}`;
        const uploadResult = await uploadFileWithProgress(selectedFile, {
          folderPath: uploadFolder,
          maxSizeBytes: 100 * 1024 * 1024,
          onProgress: (p) => setUploadProgress(p),
        });
        fileUrl = uploadResult.url;
        fileName = uploadResult.fileName;
        fileSize = uploadResult.sizeBytes;
        fileType = selectedFile.type || "";
      }

      if (fileUrl.startsWith("data:") && fileUrl.length > 800_000) {
        throw new Error("स्टोरेज अपलोड अयशस्वी झाले (फाईल साईज Firestore मर्यादेपेक्षा मोठी आहे). कृपया इंटरनेट तपासा किंवा पुन्हा प्रयत्न करा.");
      }

      const lowerName = (fileName || selectedFile?.name || "").toLowerCase();
      const isPdf =
        fileType === "application/pdf" ||
        lowerName.endsWith(".pdf") ||
        fileUrl.toLowerCase().includes(".pdf");
      const isWord = lowerName.endsWith(".doc") || lowerName.endsWith(".docx");
      const isExcel = lowerName.endsWith(".xls") || lowerName.endsWith(".xlsx") || lowerName.endsWith(".csv");
      const isImage =
        fileType.startsWith("image/") ||
        lowerName.endsWith(".png") ||
        lowerName.endsWith(".jpg") ||
        lowerName.endsWith(".jpeg") ||
        lowerName.endsWith(".webp");

      const documentType = isPdf ? "pdf" : isWord ? "docx" : isExcel ? "excel" : isImage ? "image" : "file";

      const categoryLabel =
        category === "diwali"
          ? "दिवाळी अभ्यास"
          : category === "unhali"
          ? "उन्हाळी अभ्यास"
          : "गृहपाठ";

      // Auto generate title & description if not manually provided
      const effectiveTitle =
        title.trim() ||
        (selectedFile
          ? selectedFile.name.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ")
          : isVacation
          ? `${categoryLabel} — ${currentClassObj?.mr || selectedClass}`
          : `${subj} गृहपाठ (${effectiveDate})`);

      const effectiveDescription =
        description.trim() ||
        (isVacation
          ? `${categoryLabel} (${currentClassObj?.mr || selectedClass}) • शैक्षणिक वर्ष: ${academicYear}`
          : `${subj} (${currentClassObj?.mr || selectedClass}) - दिनांक: ${effectiveDate}`);

      const effectiveContent =
        content.trim() || extractedPreviewText.trim() || effectiveTitle;

      await addDoc(collection(db, "admin_homework"), {
        medium: selectedMedium,
        class: selectedClass,
        subject: subj,
        homeworkCategory: category,
        academicYear: isVacation ? academicYear : null,
        homeworkDate: effectiveDate,
        dueDate: dueDate || null,
        title: effectiveTitle,
        description: effectiveDescription,
        content: effectiveContent,
        fileUrl: fileUrl || null,
        fileName: fileName || null,
        fileType: fileType || null,
        fileSize: fileSize || null,
        documentType,
        wordFileUrl: isWord ? fileUrl : null,
        wordFileName: isWord ? fileName : null,
        wordFileSize: isWord ? fileSize : null,
        originalFileUrl: fileUrl || null,
        createdAt: new Date().toISOString(),
        uploadedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        uploadedBy: "admin",
      });

      await refreshHomework(selectedClass);

      toast.success(
        isVacation
          ? `${categoryLabel} यशस्वीरित्या प्रकाशित झाला!`
          : "गृहपाठ यशस्वीरित्या प्रकाशित झाला!"
      );
      setShowAddModal(false);
      setCalendarDate(homeworkDate);
      setFilterDate(homeworkDate);
      setTitle("");
      setDescription("");
      setContent("");
      setSelectedFile(null);
      if (previewImageUrl) {
        URL.revokeObjectURL(previewImageUrl);
        setPreviewImageUrl(null);
      }
      setExtractedPreviewText("");
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err: any) {
      console.error("Save error:", err);
      toast.error(err.message || "गृहपाठ प्रकाशित करताना त्रुटी आली.");
    } finally {
      setIsUploading(false);
    }
  };

  // Handle Delete
  const handleDelete = async (id: string, itemTitle: string) => {
    if (!confirm(`तुम्हाला खात्री आहे का "${itemTitle}" हा गृहपाठ डेटाबेसमधून कायमचा हटवायचा आहे?`)) return;
    try {
      const targetItem = homeworkList.find((item) => item.id === id);

      setHomeworkList((prev) => prev.filter((item) => item.id !== id));
      if (activeHomework?.id === id) {
        setActiveHomework(null);
      }

      // Delete from both admin_homework and legacy homework collections
      await Promise.allSettled([
        deleteDoc(doc(db, "admin_homework", id)),
        deleteDoc(doc(db, "homework", id)),
      ]);

      // Delete uploaded files from storage
      const filesToDelete = [
        targetItem?.fileUrl,
        (targetItem as any)?.wordFileUrl,
        (targetItem as any)?.originalFileUrl,
      ].filter(Boolean) as string[];

      for (const url of filesToDelete) {
        deleteUploadedFile(url).catch(() => {});
      }

      await purgeDocumentAndAllEdits("homework", id);
      await refreshHomework(selectedClass);
      toast.success("गृहपाठ डेटाबेसमधून यशस्वीरीत्या हटवला गेला.");
    } catch (err: any) {
      toast.error("हटवताना त्रुटी आली: " + err.message);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <div className="no-print">
        <Header />
      </div>

      <main className="flex-1 pt-20 pb-16 px-3 sm:px-6 max-w-7xl mx-auto w-full space-y-6">
        {/* Top Header Bar */}
        <div className="no-print flex items-center justify-end gap-3 flex-wrap">
          <Link
            to="/admin"
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-all shadow-xs active:scale-95"
          >
            <ArrowLeft className="size-3.5" /> ॲडमिन डॅशबोर्ड
          </Link>
        </div>

        {/* Banner (Matching Teacher Panel Style) */}
        <div className="no-print bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 size-80 bg-white/10 rounded-full blur-3xl pointer-events-none" />
              <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 text-amber-100 text-xs font-bold uppercase tracking-wider backdrop-blur-md">
                    <BookOpen className="size-3.5" /> सुपर ॲडमिन दैनिक गृहपाठ पोर्टल
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                    गृहपाठ व्यवस्थापन (Admin Homework Manager)
                  </h1>
                  <p className="text-xs sm:text-sm text-amber-100 max-w-2xl font-medium">
                    इयत्ता १ ली ते ८ वी मराठी व सेमी माध्यमासाठी तारीखनिहाय गृहपाठ अपलोड करा, मूळ दस्तऐवज संपादित करा, आणि कार्यपुस्तिका व्यवस्थापित करा.
                  </p>
                </div>

                {/* Stepper Wizard Bar */}
                {!activeHomework && (
                  <div className="flex items-center gap-1.5 sm:gap-2 bg-white/15 backdrop-blur-md p-2 rounded-2xl border border-white/20 text-xs font-bold">
                    <button
                      onClick={() => setStep("medium")}
                      className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                        step === "medium"
                          ? "bg-white text-amber-950 shadow-md font-black"
                          : "text-white/80 hover:text-white"
                      }`}
                    >
                      १. माध्यम
                    </button>
                    <ChevronRight className="size-3.5 text-white/50" />
                    <button
                      onClick={() => setStep("class")}
                      className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                        step === "class"
                          ? "bg-white text-amber-950 shadow-md font-black"
                          : "text-white/80 hover:text-white"
                      }`}
                    >
                      २. इयत्ता
                    </button>
                    <ChevronRight className="size-3.5 text-white/50" />
                    <button
                      onClick={() => setStep("list")}
                      className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                        step === "list"
                          ? "bg-white text-amber-950 shadow-md font-black"
                          : "text-white/80 hover:text-white"
                      }`}
                    >
                      ३. गृहपाठ यादी
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* ACTIVE DOCUMENT VIEWER / TEMPLATE MODE */}
            {activeHomework ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-sm flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => setActiveHomework(null)}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    >
                      <ArrowLeft className="size-4" />
                      <span>गृहपाठ यादी (Back to List)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(activeHomework.id, activeHomework.title)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs active:scale-95"
                      title="हा गृहपाठ डेटाबेसमधून कायमचा हटवा (Delete Homework from Database)"
                    >
                      <Trash2 className="size-4" />
                      <span>गृहपाठ हटवा (Delete)</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold border border-slate-200">
                    {(activeHomework.fileUrl || activeHomework.wordFileUrl) && (
                      <button
                        onClick={() => setPreviewTab("doc")}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          previewTab === "doc"
                            ? "bg-amber-600 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {isWordHomework(activeHomework)
                          ? "Word गृहपाठ (Word Homework)"
                          : "मूळ दस्तऐवज (Document)"}
                      </button>
                    )}
                    {activeHomework.questionPaperData && (
                      <button
                        onClick={() => setPreviewTab("qp")}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          previewTab === "qp"
                            ? "bg-amber-600 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        चाचणी प्रश्नपत्रिका (Question Paper)
                      </button>
                    )}
                    {!activeHomework.fileUrl && !activeHomework.wordFileUrl && (
                      <button
                        onClick={() => setPreviewTab("template")}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          previewTab === "template"
                            ? "bg-amber-600 text-white shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        दैनिक कार्यपुस्तिका (Worksheet)
                      </button>
                    )}
                  </div>
                </div>

                {previewTab === "doc" && (activeHomework.fileUrl || activeHomework.wordFileUrl) ? (
                  isWordHomework(activeHomework) ? (
                    <WordQuestionPaperEditor
                      key={`${activeHomework.id}_${activeHomework.homeworkDate || calendarDate}`}
                      fileUrl={activeHomework.wordFileUrl || activeHomework.fileUrl}
                      file={selectedFile && (activeHomework.fileName === selectedFile.name || activeHomework.wordFileName === selectedFile.name) ? selectedFile : null}
                      paperTitle={`${activeHomework.title} — ${activeHomework.class} (${activeHomework.homeworkDate || "दैनिक"})`}
                      paperId={activeHomework.id}
                      subject={activeHomework.subject}
                      userId="super_admin"
                      userRole="admin"
                      documentType="homework"
                      homeworkDate={activeHomework.homeworkDate || calendarDate}
                      homeworkClass={activeHomework.class || selectedClass}
                      homeworkCategory={activeHomework.homeworkCategory}
                      onClose={() => setActiveHomework(null)}
                    />
                  ) : (
                    <DocumentEditorViewer
                      documentId={activeHomework.id}
                      fileUrl={activeHomework.fileUrl || ""}
                      fileName={activeHomework.fileName}
                      documentType="homework"
                      title={`${activeHomework.title} — ${activeHomework.class} (${activeHomework.homeworkDate || "दैनिक"})`}
                      userId="super_admin"
                      userRole="admin"
                      userName="सुपर ॲडमिन"
                      canEdit={true}
                      onBack={() => setActiveHomework(null)}
                      metadataBadge={
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                          <span>दिनांक: {activeHomework.homeworkDate}</span>
                          <span>•</span>
                          <span>इयत्ता: {activeHomework.class}</span>
                          <span>•</span>
                          <span>विषय: {activeHomework.subject}</span>
                        </div>
                      }
                    />
                  )
                ) : previewTab === "qp" && activeHomework.questionPaperData ? (
                  <QuestionPaperRenderer
                    initialData={activeHomework.questionPaperData}
                    canEdit={true}
                    onBack={() => setActiveHomework(null)}
                  />
                ) : (
                  <DailyHomeworkTemplate
                    homework={activeHomework}
                    userId="super_admin"
                    userRole="admin"
                    userName="सुपर ॲडमिन"
                    canEdit={true}
                    onBack={() => setActiveHomework(null)}
                  />
                )}
              </div>
            ) : (
              /* STEPPING SELECTION WORKFLOW */
              <div>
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
                          className={`p-8 rounded-3xl text-left transition-all duration-300 border-2 cursor-pointer shadow-sm hover:shadow-xl relative overflow-hidden ${
                            selectedMedium === med.id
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
                            className={`p-6 rounded-2xl text-center transition-all duration-300 border-2 cursor-pointer shadow-sm hover:shadow-lg ${
                              isSelected
                                ? "bg-gradient-to-br " + grad.bg + " text-white border-transparent scale-102"
                                : "bg-white text-slate-800 border-slate-200 hover:border-amber-400 hover:bg-amber-50/20"
                            }`}
                          >
                            <GraduationCap className={`size-8 mx-auto mb-2 ${isSelected ? "text-white" : "text-amber-600"}`} />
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

                {/* STEP 3: HOMEWORK DASHBOARD & CALENDAR (Directly matching Teacher Panel structure + Add Homework Option) */}
                {step === "list" && (
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                    {/* Context Breadcrumb & Class Switcher */}
                    <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2 text-xs sm:text-sm">
                        <span className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 font-bold">
                          {currentMediumObj?.labelMr}
                        </span>
                        <span className="text-slate-400">/</span>
                        <span className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white font-black text-sm shadow-xs">
                          {currentClassObj?.mr}
                        </span>
                        <span className="text-slate-400 hidden sm:inline">•</span>
                        <span className="text-slate-500 text-xs font-semibold hidden sm:inline">
                          {mainTab === "homework"
                            ? "दैनिक गृहपाठ संच"
                            : mainTab === "mcq"
                            ? "MCQ स्वाध्याय संच"
                            : mainTab === "diwali"
                            ? "दिवाळी अभ्यास (वार्षिक)"
                            : "उन्हाळी अभ्यास (वार्षिक)"}
                        </span>
                      </div>

                      <button
                        onClick={() => setStep("class")}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer flex items-center gap-1.5 transition-all shadow-2xs active:scale-95"
                      >
                        <ChevronLeft className="size-3.5" />
                        <span>इयत्ता बदला (Change Class)</span>
                      </button>
                    </div>

                    {/* Prominent, Highly Attractive Mode Selector (4 Sections) */}
                    <div className="bg-white/95 backdrop-blur-md p-2 sm:p-2.5 rounded-2xl sm:rounded-3xl border-2 border-slate-200/90 shadow-md">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                        {/* Button 1: दैनिक गृहपाठ */}
                        <button
                          type="button"
                          onClick={() => setMainTab("homework")}
                          className={`flex items-center gap-3 p-3.5 rounded-2xl font-black transition-all duration-300 cursor-pointer active:scale-98 text-left ${
                            mainTab === "homework"
                              ? "bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white shadow-lg shadow-orange-600/30 ring-2 ring-orange-400 scale-[1.01]"
                              : "bg-amber-50/70 hover:bg-amber-100/90 text-amber-950 border-2 border-amber-300/80 hover:border-amber-500 shadow-xs hover:scale-[1.005]"
                          }`}
                        >
                          <div
                            className={`size-10 sm:size-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                              mainTab === "homework" ? "bg-white/20 text-white" : "bg-amber-600 text-white"
                            }`}
                          >
                            <BookOpen className="size-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-black text-sm leading-tight truncate">
                              दैनिक गृहपाठ
                            </div>
                            <div
                              className={`text-[11px] font-semibold mt-0.5 truncate ${
                                mainTab === "homework" ? "text-amber-100" : "text-amber-700"
                              }`}
                            >
                              Daily Homework
                            </div>
                          </div>
                        </button>

                        {/* Button 2: MCQ स्वाध्याय */}
                        <button
                          type="button"
                          onClick={() => setMainTab("mcq")}
                          className={`flex items-center gap-3 p-3.5 rounded-2xl font-black transition-all duration-300 cursor-pointer active:scale-98 text-left ${
                            mainTab === "mcq"
                              ? "bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white shadow-lg shadow-purple-600/30 ring-2 ring-purple-400 scale-[1.01]"
                              : "bg-purple-50/70 hover:bg-purple-100/90 text-purple-950 border-2 border-purple-300/80 hover:border-purple-500 shadow-xs hover:scale-[1.005]"
                          }`}
                        >
                          <div
                            className={`size-10 sm:size-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                              mainTab === "mcq" ? "bg-white/20 text-amber-300" : "bg-purple-600 text-amber-300"
                            }`}
                          >
                            <Sparkles className="size-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-black text-sm leading-tight flex items-center gap-1.5">
                              <span className="truncate">MCQ स्वाध्याय</span>
                              <span className="bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-[9px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-wider shrink-0">
                                नवीन
                              </span>
                            </div>
                            <div
                              className={`text-[11px] font-semibold mt-0.5 truncate ${
                                mainTab === "mcq" ? "text-purple-100" : "text-purple-700"
                              }`}
                            >
                              MCQ Quiz ({currentClassObj?.mr})
                            </div>
                          </div>
                        </button>

                        {/* Button 3: दिवाळी अभ्यास */}
                        <button
                          type="button"
                          onClick={() => setMainTab("diwali")}
                          className={`flex items-center gap-3 p-3.5 rounded-2xl font-black transition-all duration-300 cursor-pointer active:scale-98 text-left ${
                            mainTab === "diwali"
                              ? "bg-gradient-to-r from-rose-600 via-orange-600 to-amber-500 text-white shadow-lg shadow-rose-600/30 ring-2 ring-rose-400 scale-[1.01]"
                              : "bg-rose-50/70 hover:bg-rose-100/90 text-rose-950 border-2 border-rose-300/80 hover:border-rose-500 shadow-xs hover:scale-[1.005]"
                          }`}
                        >
                          <div
                            className={`size-10 sm:size-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                              mainTab === "diwali" ? "bg-white/20 text-amber-200" : "bg-rose-600 text-amber-200"
                            }`}
                          >
                            <Flame className="size-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-black text-sm leading-tight truncate">
                              दिवाळी अभ्यास
                            </div>
                            <div
                              className={`text-[11px] font-semibold mt-0.5 truncate ${
                                mainTab === "diwali" ? "text-rose-100" : "text-rose-700"
                              }`}
                            >
                              Diwali Abhyas (वार्षिक)
                            </div>
                          </div>
                        </button>

                        {/* Button 4: उन्हाळी अभ्यास */}
                        <button
                          type="button"
                          onClick={() => setMainTab("unhali")}
                          className={`flex items-center gap-3 p-3.5 rounded-2xl font-black transition-all duration-300 cursor-pointer active:scale-98 text-left ${
                            mainTab === "unhali"
                              ? "bg-gradient-to-r from-sky-600 via-cyan-600 to-teal-600 text-white shadow-lg shadow-cyan-600/30 ring-2 ring-cyan-400 scale-[1.01]"
                              : "bg-sky-50/70 hover:bg-sky-100/90 text-sky-950 border-2 border-sky-300/80 hover:border-sky-500 shadow-xs hover:scale-[1.005]"
                          }`}
                        >
                          <div
                            className={`size-10 sm:size-11 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                              mainTab === "unhali" ? "bg-white/20 text-yellow-200" : "bg-sky-600 text-yellow-200"
                            }`}
                          >
                            <Sun className="size-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-black text-sm leading-tight truncate">
                              उन्हाळी अभ्यास
                            </div>
                            <div
                              className={`text-[11px] font-semibold mt-0.5 truncate ${
                                mainTab === "unhali" ? "text-sky-100" : "text-sky-700"
                              }`}
                            >
                              Unhali Abhyas (वार्षिक)
                            </div>
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Filter & Action Bar (Only for Regular Homework) */}
                    {mainTab === "homework" && (
                      <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                          <Calendar className="size-4 text-amber-600" />
                          <span>तारीखनिहाय गृहपाठ कॅलेंडर व व्यवस्थापन</span>
                        </div>

                        <div className="flex items-center gap-2.5 flex-wrap w-full md:w-auto">
                          {/* Subject Filter Dropdown */}
                          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
                            <BookOpen className="size-3.5 text-amber-600" />
                            <span className="text-slate-500 font-medium">विषय:</span>
                            <select
                              value={selectedSubject}
                              onChange={(e) => setSelectedSubject(e.target.value)}
                              className="bg-transparent border-none outline-none font-bold text-slate-800 cursor-pointer text-xs"
                            >
                              <option value="">सर्व विषय (All Subjects)</option>
                              {availableSubjects.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            {selectedSubject && (
                              <button
                                onClick={() => setSelectedSubject("")}
                                className="text-slate-400 hover:text-red-500 ml-1 font-bold"
                                title="विषय फिल्टर काढा"
                              >
                                ✕
                              </button>
                            )}
                          </div>

                          {/* Date Picker Filter */}
                          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
                            <Calendar className="size-3.5 text-amber-600" />
                            <span className="text-slate-500 font-medium">दिनांक:</span>
                            <input
                              type="date"
                              value={filterDate}
                              onChange={(e) => setFilterDate(e.target.value)}
                              className="bg-transparent border-none outline-none font-bold text-slate-800 cursor-pointer"
                            />
                            {filterDate && (
                              <button
                                onClick={() => setFilterDate("")}
                                className="text-slate-400 hover:text-red-500 ml-1 font-bold"
                                title="तारीख फिल्टर काढा"
                              >
                                ✕
                              </button>
                            )}
                          </div>

                          {/* Search Input */}
                          <div className="relative flex-1 sm:w-48">
                            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                              type="text"
                              placeholder="शोध करा..."
                              value={searchTerm}
                              onChange={(e) => setSearchTerm(e.target.value)}
                              className="w-full pl-9 pr-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:bg-white focus:border-amber-500"
                            />
                          </div>

                          {/* PROMINENT ADD HOMEWORK OPTION BUTTON */}
                          <button
                            type="button"
                            onClick={() => handleOpenAddModal()}
                            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white rounded-xl text-xs font-black shadow-md hover:shadow-lg transition-all active:scale-95 cursor-pointer shrink-0"
                          >
                            <PlusCircle className="size-4" />
                            <span>गृहपाठ जोडा (Add Homework)</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Content based on Class-wise mainTab */}
                    {mainTab === "mcq" ? (
                      <MCQHomeworkSection
                        embedded={true}
                        defaultRole="admin"
                        userName="सुपर ॲडमिन"
                        initialClass={selectedClass || "1st"}
                        initialMedium={(selectedMedium as any) || "marathi"}
                        initialSubject="all"
                        initialDate={calendarDate}
                        onDateChange={(d) => setCalendarDate(d)}
                      />
                    ) : mainTab === "diwali" || mainTab === "unhali" ? (
                      <div className="space-y-5">
                        {/* Annual Vacation Homework Header & Upload Bar */}
                        <div className={`rounded-2xl border p-4 sm:p-5 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
                          mainTab === "diwali"
                            ? "bg-gradient-to-r from-rose-50 via-orange-50 to-amber-50 border-rose-200"
                            : "bg-gradient-to-r from-sky-50 via-cyan-50 to-teal-50 border-sky-200"
                        }`}>
                          <div className="flex items-center gap-3.5">
                            <div className={`size-12 rounded-2xl flex items-center justify-center text-white shadow-md shrink-0 ${
                              mainTab === "diwali"
                                ? "bg-gradient-to-br from-rose-600 to-orange-500"
                                : "bg-gradient-to-br from-sky-600 to-cyan-500"
                            }`}>
                              {mainTab === "diwali" ? <Flame className="size-6" /> : <Sun className="size-6" />}
                            </div>
                            <div>
                              <h3 className="text-base sm:text-lg font-black text-slate-900">
                                {mainTab === "diwali" ? "दिवाळी अभ्यास (Diwali Abhyas)" : "उन्हाळी अभ्यास (Unhali Abhyas)"}
                              </h3>
                              <p className="text-xs text-slate-600 font-semibold mt-0.5">
                                {currentMediumObj?.labelMr} • {currentClassObj?.mr} • संपूर्ण वर्षासाठी एकदाच अपलोड करा
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 flex-wrap w-full md:w-auto">
                            <div className="relative flex-1 sm:w-48">
                              <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                              <input
                                type="text"
                                placeholder="शोध करा..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-200 text-xs font-semibold outline-none focus:border-amber-500"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => handleOpenAddModal()}
                              className={`flex items-center gap-2 px-4 py-2.5 text-white rounded-xl text-xs font-black shadow-md hover:shadow-lg transition-all active:scale-95 cursor-pointer shrink-0 ${
                                mainTab === "diwali"
                                  ? "bg-gradient-to-r from-rose-600 to-orange-600 hover:from-rose-700 hover:to-orange-700"
                                  : "bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700"
                              }`}
                            >
                              <PlusCircle className="size-4" />
                              <span>
                                {mainTab === "diwali" ? "दिवाळी अभ्यास अपलोड करा" : "उन्हाळी अभ्यास अपलोड करा"}
                              </span>
                            </button>
                          </div>
                        </div>

                        {/* Quick All-Classes (1st-8th) Status Bar */}
                        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs space-y-2.5">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-black text-slate-700">
                              सर्व इयत्तांची स्थिती ({currentMediumObj?.labelMr} — १ ली ते ८ वी):
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500">
                              इयत्ता बदलण्यासाठी खालील बटणावर क्लिक करा
                            </span>
                          </div>
                          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                            {CLASS_OPTIONS.map((cls) => {
                              const count = vacationClassCounts[cls.id] || 0;
                              const isCurrent = selectedClass === cls.id;
                              return (
                                <button
                                  key={cls.id}
                                  type="button"
                                  onClick={() => setSelectedClass(cls.id)}
                                  className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                                    isCurrent
                                      ? mainTab === "diwali"
                                        ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                                        : "bg-sky-600 text-white border-sky-600 shadow-sm"
                                      : count > 0
                                      ? "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                  }`}
                                >
                                  <span>{cls.id}</span>
                                  <span className={`text-[10px] font-black ${isCurrent ? "text-white/90" : count > 0 ? "text-emerald-600" : "text-slate-400"}`}>
                                    {count > 0 ? `✓ ${count}` : "—"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Vacation Homework Cards */}
                        {loading ? (
                          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200">
                            <Loader2 className="size-8 animate-spin text-amber-600 mx-auto mb-2" />
                            <p className="text-xs font-bold text-slate-500">अभ्यास लोड होत आहे...</p>
                          </div>
                        ) : vacationHomework.length === 0 ? (
                          <div className="bg-white rounded-3xl p-12 text-center border-2 border-dashed border-slate-200 space-y-4">
                            <div className={`size-16 rounded-2xl flex items-center justify-center mx-auto ${
                              mainTab === "diwali" ? "bg-rose-50 text-rose-600" : "bg-sky-50 text-sky-600"
                            }`}>
                              {mainTab === "diwali" ? <Flame className="size-8" /> : <Sun className="size-8" />}
                            </div>
                            <h4 className="text-base font-black text-slate-800">
                              {currentClassObj?.mr} ({currentMediumObj?.labelMr}) साठी{" "}
                              {mainTab === "diwali" ? "दिवाळी अभ्यास" : "उन्हाळी अभ्यास"} अद्याप अपलोड केलेला नाही
                            </h4>
                            <p className="text-xs text-slate-500 max-w-md mx-auto">
                              हा अभ्यास संपूर्ण शैक्षणिक वर्षासाठी या इयत्तेकरिता एकदाच अपलोड केला जातो. सर्व शिक्षक व विद्यार्थ्यांना तो वर्षभर उपलब्ध राहील.
                            </p>
                            <button
                              type="button"
                              onClick={() => handleOpenAddModal()}
                              className={`inline-flex items-center gap-2 px-5 py-2.5 text-white rounded-xl text-xs font-black shadow-md cursor-pointer active:scale-95 ${
                                mainTab === "diwali"
                                  ? "bg-gradient-to-r from-rose-600 to-orange-600"
                                  : "bg-gradient-to-r from-sky-600 to-cyan-600"
                              }`}
                            >
                              <PlusCircle className="size-4" />
                              <span>
                                {mainTab === "diwali" ? "दिवाळी अभ्यास अपलोड करा" : "उन्हाळी अभ्यास अपलोड करा"}
                              </span>
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {vacationHomework.map((hw) => (
                              <div
                                key={hw.id}
                                className={`bg-white rounded-3xl p-6 border shadow-sm hover:shadow-lg transition-all space-y-4 flex flex-col justify-between ${
                                  mainTab === "diwali"
                                    ? "border-rose-200 hover:border-rose-400"
                                    : "border-sky-200 hover:border-sky-400"
                                }`}
                              >
                                <div className="space-y-2.5">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black ${
                                        mainTab === "diwali"
                                          ? "bg-rose-100 text-rose-800"
                                          : "bg-sky-100 text-sky-800"
                                      }`}>
                                        {mainTab === "diwali" ? <Flame className="size-3" /> : <Sun className="size-3" />}
                                        {mainTab === "diwali" ? "दिवाळी अभ्यास" : "उन्हाळी अभ्यास"}
                                      </span>
                                      {hw.academicYear && (
                                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                                          वर्ष: {hw.academicYear}
                                        </span>
                                      )}
                                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                                        {hw.subject}
                                      </span>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={() => handleDelete(hw.id, hw.title)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-all cursor-pointer shadow-2xs active:scale-95"
                                    >
                                      <Trash2 className="size-3.5" />
                                      <span>हटवा</span>
                                    </button>
                                  </div>

                                  <h3 className="text-lg font-black text-slate-900 leading-snug">
                                    {hw.title}
                                  </h3>

                                  {hw.description && (
                                    <p className="text-xs text-slate-600 font-medium line-clamp-3 leading-relaxed">
                                      {hw.description}
                                    </p>
                                  )}
                                </div>

                                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 truncate">
                                    <FileText className="size-4 text-amber-600 shrink-0" />
                                    <span className="truncate">
                                      {hw.fileName || "अभ्यास दस्तऐवज"}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      onClick={() => setActiveHomework(hw)}
                                      className={`flex items-center gap-1.5 px-4 py-2 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer ${
                                        mainTab === "diwali"
                                          ? "bg-gradient-to-r from-rose-600 to-orange-600 hover:from-rose-700 hover:to-orange-700"
                                          : "bg-gradient-to-r from-sky-600 to-cyan-600 hover:from-sky-700 hover:to-cyan-700"
                                      }`}
                                    >
                                      <Eye className="size-3.5" />
                                      <span>पहा व संपादन करा</span>
                                    </button>
                                    {hw.fileUrl && (
                                      <a
                                        href={hw.fileUrl}
                                        download={hw.fileName || formatHomeworkFileName(hw.class, hw.homeworkDate, hw.homeworkCategory)}
                                        className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all"
                                        title="मूळ फाईल डाउनलोड"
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
                      </div>
                    ) : (
                      <>
                        {/* View Switcher: Calendar vs List */}
                    <div className="flex items-center justify-between gap-3 flex-wrap bg-white p-3 rounded-2xl border border-slate-200 shadow-sm">
                      <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold border border-slate-200">
                        <button
                          type="button"
                          onClick={() => setViewMode("calendar")}
                          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                            viewMode === "calendar"
                              ? "bg-amber-600 text-white shadow-xs font-black"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <Calendar className="size-3.5" />
                          <span>आजचा गृहपाठ (Today's Homework)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setViewMode("list")}
                          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                            viewMode === "list"
                              ? "bg-amber-600 text-white shadow-xs font-black"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <Layers className="size-3.5" />
                          <span>सर्व गृहपाठ यादी (All Homework List) ({filteredHomework.length})</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Small Calendar Button */}
                        <div className="flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100/90 border border-amber-300 rounded-xl px-2.5 sm:px-3 py-1.5 transition-all shadow-2xs">
                          <Calendar className="size-3.5 text-amber-700 shrink-0" />
                          <span className="text-xs font-bold text-amber-950">
                            {calendarDate === todayStr ? "तारीख:" : "निवडलेली तारीख:"}
                          </span>
                          <input
                            type="date"
                            value={calendarDate}
                            onChange={(e) => {
                              if (e.target.value) {
                                setCalendarDate(e.target.value);
                              }
                            }}
                            className="bg-transparent border-none outline-none font-black text-xs text-amber-900 cursor-pointer"
                            title="कॅलेंडरमधून तारीख निवडा व त्या दिवसाचा गृहपाठ पहा"
                          />
                          {calendarDate !== todayStr && (
                            <button
                              type="button"
                              onClick={() => setCalendarDate(todayStr)}
                              className="ml-1 px-2 py-0.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-black cursor-pointer shadow-2xs active:scale-95 transition-all"
                              title="आजच्या गृहपाठावर परत जा (Today)"
                            >
                              आज (Today)
                            </button>
                          )}
                        </div>

                        <button
                          onClick={() => handleOpenAddModal()}
                          className="text-xs font-black text-amber-700 hover:text-amber-800 flex items-center gap-1 cursor-pointer bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-lg border border-amber-200"
                        >
                          <PlusCircle className="size-3.5" />
                          <span>नवीन गृहपाठ तयार करा</span>
                        </button>
                      </div>
                    </div>

                    {/* CALENDAR VIEW */}
                    {viewMode === "calendar" && (
                      <DailyHomeworkCalendar
                        homeworkList={classHomework}
                        selectedDate={calendarDate}
                        onSelectDate={(d) => {
                          setCalendarDate(d);
                        }}
                        onPreviewHomework={(item) => setActiveHomework(item)}
                        onUploadForDate={(d) => handleOpenAddModal(d)}
                        onDeleteHomework={handleDelete}
                        userRole="admin"
                        accentColor="amber"
                        selectedClass={selectedClass}
                        selectedMedium={selectedMedium}
                      />
                    )}

                    {/* LIST VIEW */}
                    {viewMode === "list" && (
                      <>
                        {loading ? (
                          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200">
                            <Loader2 className="size-8 animate-spin text-amber-600 mx-auto mb-2" />
                            <p className="text-xs font-bold text-slate-500">गृहपाठ लोड होत आहे...</p>
                          </div>
                        ) : filteredHomework.length === 0 ? (
                          <div className="bg-white rounded-3xl p-12 text-center border border-slate-200 space-y-4">
                            <div className="size-16 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                              <BookOpen className="size-8" />
                            </div>
                            <h4 className="text-base font-bold text-slate-800">
                              {filterDate ? `दिनांक ${filterDate} साठी कोणताही गृहपाठ सापडला नाही` : "कोणताही गृहपाठ उपलब्ध नाही"}
                            </h4>
                            <p className="text-xs text-slate-500 max-w-md mx-auto">
                              {filterDate
                                ? "इतर तारीख निवडा किंवा फिल्टर काढून सर्व गृहपाठ तपासा."
                                : `${currentMediumObj?.labelMr} • ${currentClassObj?.mr} साठी खालील बटणावर क्लिक करून नवीन गृहपाठ प्रकाशित करा.`}
                            </p>
                            <button
                              type="button"
                              onClick={() => handleOpenAddModal(filterDate || undefined)}
                              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 text-white rounded-xl text-xs font-black shadow-md cursor-pointer active:scale-95"
                            >
                              <PlusCircle className="size-4" />
                              <span>या वर्गासाठी गृहपाठ जोडा (Add Homework)</span>
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {filteredHomework.map((hw) => (
                              <div
                                key={hw.id}
                                className="bg-white rounded-3xl p-6 border border-slate-200 hover:border-amber-400 shadow-sm hover:shadow-lg transition-all space-y-4 flex flex-col justify-between"
                              >
                                <div className="space-y-2.5">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                                        <Calendar className="size-3" />
                                        दिनांक: {hw.homeworkDate}
                                      </span>
                                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                                        {hw.subject}
                                      </span>
                                    </div>

                                    {/* Admin Delete Action */}
                                    <button
                                      type="button"
                                      onClick={() => handleDelete(hw.id, hw.title)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                                      title="हा गृहपाठ डेटाबेसमधून कायमचा हटवा (Delete)"
                                    >
                                      <Trash2 className="size-3.5" />
                                      <span>हटवा (Delete)</span>
                                    </button>
                                  </div>

                                  <h3 className="text-lg font-black text-slate-900 leading-snug">
                                    {hw.title}
                                  </h3>

                                  {hw.description && (
                                    <p className="text-xs text-slate-600 font-medium line-clamp-3 leading-relaxed">
                                      {hw.description}
                                    </p>
                                  )}

                                  {hw.dueDate && (
                                    <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 pt-1">
                                      <Clock className="size-3" />
                                      <span>पूर्ण करण्याची तारीख: {hw.dueDate}</span>
                                    </div>
                                  )}
                                </div>

                                {/* Interactive Buttons */}
                                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 truncate">
                                    <FileText className="size-4 text-amber-600 shrink-0" />
                                    <span className="truncate">
                                      {hw.fileName || (hw.variables ? "दैनिक कार्यपुस्तिका" : "स्वाध्याय दस्तऐवज")}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      onClick={() => setActiveHomework(hw)}
                                      className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer"
                                    >
                                      <Eye className="size-3.5" />
                                      <span>पहा व संपादन करा</span>
                                    </button>
                                    {hw.fileUrl && (
                                      <a
                                        href={hw.fileUrl}
                                        download={hw.fileName || formatHomeworkFileName(hw.class, hw.homeworkDate, hw.homeworkCategory)}
                                        className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all"
                                        title="मूळ फाईल डाउनलोड"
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
                      </>
                    )}
                  </>
                )}
              </motion.div>
                )}
              </div>
            )}
      </main>

      {/* ADD / UPLOAD HOMEWORK MODAL */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md p-4 sm:p-6 overflow-y-auto flex items-center justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              className="w-full max-w-3xl bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-5 sm:p-6 border-b border-slate-100 bg-slate-50/80">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                    <FileUp className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-lg sm:text-xl font-black text-slate-800">
                      {mainTab === "diwali"
                        ? "दिवाळी अभ्यास प्रकाशित करा (Publish Diwali Abhyas)"
                        : mainTab === "unhali"
                        ? "उन्हाळी अभ्यास प्रकाशित करा (Publish Unhali Abhyas)"
                        : "दैनिक गृहपाठ प्रकाशित करा (Publish Daily Homework)"}
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      {currentMediumObj?.labelMr} • {currentClassObj?.mr}
                      {(mainTab === "diwali" || mainTab === "unhali") && " • वार्षिक (वर्षातून एकदा)"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="p-2 hover:bg-slate-200 rounded-xl text-slate-400 hover:text-slate-700 transition-all cursor-pointer"
                >
                  <X className="size-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-6">
                <form id="homework-upload-form" onSubmit={handleSaveHomework} className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {/* Subject Selector */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                        <BookOpen className="size-3.5 text-amber-600" />
                        विषय (Subject) <span className="text-red-500">*</span>
                      </label>
                      <select
                        required
                        value={formSubject}
                        onChange={(e) => setFormSubject(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 text-sm font-semibold outline-none transition-all cursor-pointer bg-white"
                      >
                        {(mainTab === "diwali" || mainTab === "unhali") && (
                          <option value="सर्व विषय">सर्व विषय (All Subjects)</option>
                        )}
                        {availableSubjects.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    {mainTab === "diwali" || mainTab === "unhali" ? (
                      <>
                        {/* Academic Year Selector */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                            <Calendar className="size-3.5 text-amber-600" />
                            शैक्षणिक वर्ष (Academic Year)
                          </label>
                          <select
                            value={academicYear}
                            onChange={(e) => setAcademicYear(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 text-sm font-semibold outline-none transition-all cursor-pointer bg-white"
                          >
                            <option value="2025-26">2025-26</option>
                            <option value="2026-27">2026-27</option>
                            <option value="2027-28">2027-28</option>
                          </select>
                        </div>

                        {/* Optional Title */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-black text-slate-700 uppercase tracking-wider">
                            शीर्षक (Title - ऐच्छिक)
                          </label>
                          <input
                            type="text"
                            placeholder={
                              mainTab === "diwali"
                                ? `दिवाळी अभ्यास — ${currentClassObj?.mr}`
                                : `उन्हाळी अभ्यास — ${currentClassObj?.mr}`
                            }
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 text-sm font-semibold outline-none transition-all"
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        {/* Date Picker */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                            <Calendar className="size-3.5 text-amber-600" />
                            दिनांक (Date) <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="date"
                            required
                            value={homeworkDate}
                            onChange={(e) => setHomeworkDate(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 text-sm font-semibold outline-none transition-all"
                          />
                        </div>

                        {/* Due Date */}
                        <div className="space-y-1.5">
                          <label className="text-xs font-black text-slate-700 uppercase tracking-wider">
                            अंतिम तारीख (Due Date)
                          </label>
                          <input
                            type="date"
                            value={dueDate}
                            onChange={(e) => setDueDate(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-200 text-sm font-semibold outline-none transition-all"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  {/* DIRECT UNIFIED FILE UPLOAD ZONE (Word, PDF, Excel, PNG, JPG) */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <FileUp className="size-3.5 text-amber-600" />
                        गृहपाठ फाईल निवडा (Word / PDF / Excel / PNG / JPG) <span className="text-red-500">*</span>
                      </span>
                      <span className="text-[10px] text-slate-500 font-bold">
                        सर्व फॉरमॅट्स थेट समर्थित
                      </span>
                    </label>

                    {/* Drag & Drop File Zone */}
                    <div className="border-2 border-dashed border-slate-300 hover:border-amber-500 bg-amber-50/20 hover:bg-amber-50/40 rounded-2xl p-5 transition-all text-center">
                      <input
                        type="file"
                        ref={fileInputRef}
                        accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.png,.jpg,.jpeg,.webp,.txt"
                        onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                        className="hidden"
                        id="modal-unified-file-input"
                      />

                      {!selectedFile ? (
                        <label
                          htmlFor="modal-unified-file-input"
                          className="flex flex-col items-center justify-center cursor-pointer space-y-2"
                        >
                          <div className="size-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shadow-xs">
                            <FileUp className="size-6" />
                          </div>
                          <div>
                            <span className="text-sm font-black text-slate-800 hover:text-amber-700 underline">
                              फाईल निवडण्यासाठी येथे क्लिक करा
                            </span>
                            <p className="text-xs text-slate-500 font-medium mt-1">
                              Word (.docx, .doc), PDF (.pdf), Excel (.xlsx, .xls, .csv), इमेज (.png, .jpg)
                            </p>
                          </div>
                          <div className="flex items-center gap-2 pt-1 flex-wrap justify-center">
                            <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-700 text-[10px] font-bold">Word (.docx)</span>
                            <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-700 text-[10px] font-bold">PDF (.pdf)</span>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-bold">Excel (.xlsx)</span>
                            <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-700 text-[10px] font-bold">Image (.png/.jpg)</span>
                          </div>
                        </label>
                      ) : (
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="size-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                              <FileText className="size-5" />
                            </div>
                            <div className="text-left min-w-0">
                              <div className="text-xs sm:text-sm font-black text-slate-900 truncate">
                                {selectedFile.name}
                              </div>
                              <div className="text-[11px] text-slate-500 font-semibold">
                                {(selectedFile.size / 1024).toFixed(0)} KB • {selectedFile.type || "दस्तऐवज"}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <label
                              htmlFor="modal-unified-file-input"
                              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-all cursor-pointer"
                            >
                              फाईल बदला
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedFile(null);
                                if (previewImageUrl) {
                                  URL.revokeObjectURL(previewImageUrl);
                                  setPreviewImageUrl(null);
                                }
                                setExtractedPreviewText("");
                                if (fileInputRef.current) fileInputRef.current.value = "";
                              }}
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-all cursor-pointer"
                              title="काढा"
                            >
                              <X className="size-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Image Preview only if an image is uploaded */}
                    {previewImageUrl && (
                      <div className="rounded-xl overflow-hidden border border-slate-200 bg-white p-2 max-h-56 flex items-center justify-center">
                        <img
                          src={previewImageUrl}
                          alt="Uploaded Homework Preview"
                          className="max-h-52 object-contain rounded-lg"
                        />
                      </div>
                    )}

                  {/* Progress bar */}
                  {isUploading && uploadProgress > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs font-bold text-amber-700">
                        <span>अपलोड होत आहे...</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-amber-500 h-full transition-all duration-300"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </form>
              </div>

              {/* Modal Footer */}
              <div className="p-5 sm:p-6 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={isUploading}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                >
                  रद्द करा (Cancel)
                </button>

                <button
                  type="submit"
                  form="homework-upload-form"
                  disabled={isUploading}
                  className="px-6 py-2.5 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white rounded-xl text-xs sm:text-sm font-black uppercase tracking-wider shadow-md hover:shadow-lg transition-all active:scale-95 cursor-pointer disabled:opacity-50 flex items-center gap-2"
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>प्रकाशित होत आहे...</span>
                    </>
                  ) : (
                    <>
                      <PlusCircle className="size-4" />
                      <span>गृहपाठ प्रकाशित करा (Publish Homework)</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <Footer />
    </div>
  );
}
