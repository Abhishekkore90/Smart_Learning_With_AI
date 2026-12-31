import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Award,
  FileCheck2,
  FileText,
  Download,
  Loader2,
  RotateCcw,
  Upload,
  X,
  Building2,
  User,
  Calendar,
  BookOpen,
  Sparkles,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  BookMarked,
  CalendarClock,
  Table2,
  Utensils,
} from "lucide-react";
import { TeacherHeader } from "@/components/teacher/TeacherHeader";
import { TeacherSidebar } from "@/components/teacher/TeacherSidebar";
import { useAuth } from "@/hooks/use-auth";
import { downloadElementsAsPdf } from "@/components/teacher/school-forms/shared";
import { AdmissionFormView } from "@/components/teacher/school-forms/AdmissionFormView";
import { NirgamUtaraView } from "@/components/teacher/school-forms/NirgamUtaraView";
import { LeaveApplicationView } from "@/components/teacher/school-forms/LeaveApplicationView";
import { MasikPatrakView } from "@/components/teacher/school-forms/MasikPatrakView";
import { PoshanAharPramanpatraView } from "@/components/teacher/school-forms/PoshanAharPramanpatraView";

export const Route = createFileRoute("/teacher/school-forms")({
  component: SchoolFormsPage,
});

interface SchoolDetails {
  schoolName: string;
  taluka: string;
  district: string;
  pinCode: string;
  schoolCode: string;
}

interface BonafideData extends SchoolDetails {
  srNo: string;
  date: string;
  registerNo: string;
  prnNo: string;
  studentName: string;
  motherName: string;
  religion: string;
  caste: string;
  studentClass: string;
  academicYear: string;
  dob: string;
  owNo: string;
  showOwNo: boolean;
  reason: string;
  customReason: string;
  photoUrl: string;
}

interface LeavingCertificateData extends SchoolDetails {
  phoneNo: string;
  board: string;
  email: string;
  indexNo: string;
  recognitionNo: string;
  bookNo: string;
  medium: string;
  registerNo: string;
  saralId: string;
  apaarId: string;
  admissionDate: string;
  admissionClass: string;
  motherTongue: string;
  educationalYear: string;
  aadharNo: string;
  penNo: string;
  studentName: string;
  studentNameEnglish: string;
  motherName: string;
  religion: string;
  casteSubCaste: string;
  nationality: string;
  dob: string;
  placeOfBirth: string;
  previousSchoolAndClass: string;
  studentClass: string;
  sinceWhen: string;
  dateOfLeaving: string;
  progress: string;
  conduct: string;
  reason: string;
  customReason: string;
  remark: string;
  customRemark: string;
  owNo: string;
  showOwNo: boolean;
  certificatePrintDate: string;
}

const PROGRESS_OPTIONS = [
  "Excellent",
  "Very Good",
  "Good",
  "Satisfactory",
  "Needs Improvement",
];

const CONDUCT_OPTIONS = ["Excellent", "Good", "Satisfactory"];

const LC_REASON_OPTIONS = [
  "Graduated",
  "Transfer of Parents",
  "Higher Studies",
  "Change of School",
  "Other",
];

const LC_REMARK_OPTIONS = [
  "Going Elsewhere",
  "Passed & Promoted",
  "Completed Course",
  "Other",
];

const REASON_OPTIONS = [
  "Scholarship",
  "Bank Account",
  "Aadhaar Card Update",
  "Bus / Railway Pass",
  "Admission Purpose",
  "Caste / Income Certificate",
  "Other",
];

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateDDMMYYYY(isoDate: string): string {
  if (!isoDate) return "";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  if (!y || !m || !d) return "";
  return `${d}-${m}-${y}`;
}

function formatDobInWords(isoDate: string): string {
  if (!isoDate) return "";
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const day = parsed.getDate();
  const month = months[parsed.getMonth()];
  const year = parsed.getFullYear();
  return `${day} ${month} ${year}`;
}

function getSavedSchoolDetails(profile: any): SchoolDetails {
  let savedSettings: Record<string, any> = {};
  if (typeof window !== "undefined") {
    try {
      const raw = localStorage.getItem("teacher_settings");
      if (raw) savedSettings = JSON.parse(raw);
    } catch {
      // ignore storage parse errors
    }
  }

  return {
    schoolName: profile?.schoolName || savedSettings.schoolName || "",
    taluka: profile?.taluka || savedSettings.taluka || "",
    district: profile?.district || savedSettings.district || "",
    pinCode: profile?.pinCode || savedSettings.pinCode || "",
    schoolCode: profile?.udise || savedSettings.udise || "",
  };
}

function createInitialBonafideState(profile: any): BonafideData {
  return {
    ...getSavedSchoolDetails(profile),
    srNo: "",
    date: getTodayISO(),
    registerNo: "",
    prnNo: "",
    studentName: "",
    motherName: "",
    religion: "",
    caste: "",
    studentClass: "",
    academicYear: "2026-27",
    dob: "",
    owNo: "",
    showOwNo: false,
    reason: "Other",
    customReason: "",
    photoUrl: "",
  };
}

function createInitialLeavingState(profile: any): LeavingCertificateData {
  return {
    ...getSavedSchoolDetails(profile),
    phoneNo: profile?.phone || "",
    board: "State Board",
    email: profile?.email || "",
    indexNo: "",
    recognitionNo: "",
    bookNo: "",
    medium: "मराठी",
    registerNo: "",
    saralId: "",
    apaarId: "",
    admissionDate: "",
    admissionClass: "",
    motherTongue: "Marathi",
    educationalYear: "2026-27",
    aadharNo: "",
    penNo: "",
    studentName: "",
    studentNameEnglish: "",
    motherName: "",
    religion: "",
    casteSubCaste: "",
    nationality: "Indian",
    dob: "",
    placeOfBirth: "",
    previousSchoolAndClass: "",
    studentClass: "",
    sinceWhen: "",
    dateOfLeaving: getTodayISO(),
    progress: "Excellent",
    conduct: "Excellent",
    reason: "Graduated",
    customReason: "",
    remark: "Going Elsewhere",
    customRemark: "",
    owNo: "",
    showOwNo: false,
    certificatePrintDate: getTodayISO(),
  };
}

async function downloadElementAsPdf(
  el: HTMLElement,
  options: {
    prefix: string;
    studentName: string;
    orientation: "portrait" | "landscape";
    targetWidthPx: number;
    targetMinHeightPx: number;
  }
) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);

  const { prefix, studentName, orientation, targetWidthPx, targetMinHeightPx } = options;

  const canvas = await html2canvas(el, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: "#ffffff",
    windowWidth: targetWidthPx,
    scrollX: 0,
    scrollY: 0,
    onclone: (clonedDoc: Document, clonedEl: HTMLElement) => {
      let parent = clonedEl.parentElement;
      while (parent && parent !== clonedDoc.body) {
        parent.style.transform = "none";
        (parent.style as any).zoom = "1";
        parent.style.width = "auto";
        parent.style.maxWidth = "none";
        parent.style.minWidth = "auto";
        parent.style.overflow = "visible";
        parent = parent.parentElement;
      }
      clonedEl.style.width = `${targetWidthPx}px`;
      clonedEl.style.minWidth = `${targetWidthPx}px`;
      clonedEl.style.maxWidth = `${targetWidthPx}px`;
      clonedEl.style.minHeight = `${targetMinHeightPx}px`;
      clonedEl.style.display = "flex";
      clonedEl.style.flexDirection = "column";
      clonedEl.style.justifyContent = "space-between";
      clonedEl.style.margin = "0";
      clonedEl.style.boxShadow = "none";
      clonedEl.style.backgroundColor = "#ffffff";
      clonedEl.style.fontFamily = '"Noto Sans Devanagari", "Segoe UI", Arial, sans-serif';
      clonedEl.style.letterSpacing = "0px";
      clonedEl.style.wordSpacing = "1px";
    },
  });

  const imgData = canvas.toDataURL("image/png");
  const pdf = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 8;
  const maxWidth = pageWidth - margin * 2;
  const maxHeight = pageHeight - margin * 2;

  const ratio = Math.min(maxWidth / canvas.width, maxHeight / canvas.height);
  const renderWidth = canvas.width * ratio;
  const renderHeight = canvas.height * ratio;
  const offsetX = (pageWidth - renderWidth) / 2;
  const offsetY = margin;

  pdf.addImage(imgData, "PNG", offsetX, offsetY, renderWidth, renderHeight);

  const safeStudent = studentName
    .trim()
    .replace(/[^a-zA-Z0-9\u0900-\u097F_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  const fileName = safeStudent
    ? `${prefix}_${safeStudent}.pdf`
    : `${prefix}_Certificate.pdf`;

  pdf.save(fileName);
}

function SchoolDetailsFields({
  data,
  onChange,
}: {
  data: SchoolDetails;
  onChange: (key: keyof SchoolDetails, value: string) => void;
}) {
  return (
    <div className="space-y-3 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/70">
      <div className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase tracking-wider">
        <Building2 className="size-3.5 text-indigo-600" />
        <span>शाळेची माहिती (School Details)</span>
      </div>

      <div className="space-y-2.5">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            शाळेचे नाव (School Name)
          </label>
          <input
            type="text"
            value={data.schoolName}
            onChange={(e) => onChange("schoolName", e.target.value)}
            placeholder="उदा. जि. प. शाळा धोंडेवाडी ( पेड )"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              तालुका (Taluka)
            </label>
            <input
              type="text"
              value={data.taluka}
              onChange={(e) => onChange("taluka", e.target.value)}
              placeholder="उदा. तासगाव"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              जिल्हा (District)
            </label>
            <input
              type="text"
              value={data.district}
              onChange={(e) => onChange("district", e.target.value)}
              placeholder="उदा. सांगली"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              पिन कोड (Pin Code)
            </label>
            <input
              type="text"
              value={data.pinCode}
              onChange={(e) => onChange("pinCode", e.target.value)}
              placeholder="उदा. 416312"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              School / UDISE Code No
            </label>
            <input
              type="text"
              value={data.schoolCode}
              onChange={(e) => onChange("schoolCode", e.target.value)}
              placeholder="उदा. 27350800701"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

const CERT_MR_VALUES: Record<string, string> = {
  Excellent: "उत्कृष्ट",
  "Very Good": "खूप चांगली",
  Good: "चांगली",
  Satisfactory: "समाधानकारक",
  "Needs Improvement": "सुधारणेची आवश्यकता",
  Graduated: "उत्तीर्ण / शिक्षण पूर्ण",
  "Transfer of Parents": "पालकांची बदली",
  "Higher Studies": "पुढील शिक्षणासाठी",
  "Change of School": "शाळा बदल",
  "Going Elsewhere": "पुढील शिक्षणासाठी इतरत्र जात आहे",
  "Passed & Promoted": "उत्तीर्ण व पुढील वर्गात प्रवेश",
  "Completed Course": "अभ्यासक्रम पूर्ण",
  Indian: "भारतीय",
  Marathi: "मराठी",
  Hindi: "हिंदी",
  English: "इंग्रजी",
  "State Board": "महाराष्ट्र राज्य मंडळ",
  Scholarship: "शिष्यवृत्ती",
  "Bank Account": "बँक खाते",
  "Aadhaar Card Update": "आधार कार्ड अद्ययावत",
  "Bus / Railway Pass": "बस / रेल्वे पास",
  "Admission Purpose": "प्रवेशासाठी",
  "Caste / Income Certificate": "जात / उत्पन्न दाखला",
  Other: "इतर",
};

function translateCertValue(val: string, certLang: "mr" | "en"): string {
  if (certLang === "en") return val;
  return CERT_MR_VALUES[val.trim()] || val;
}

function SchoolFormsPage() {
  const { profile } = useAuth();
  const [selectedForm, setSelectedForm] = useState<
    "hub" | "bonafide" | "leaving" | "admission" | "nirgam" | "leave" | "masik-patrak" | "poshan-ahar"
  >("hub");
  const [certLang, setCertLang] = useState<"mr" | "en">("mr");
  const [formData, setFormData] = useState<BonafideData>(() =>
    createInitialBonafideState(profile)
  );
  const [leavingData, setLeavingData] = useState<LeavingCertificateData>(() =>
    createInitialLeavingState(profile)
  );
  const [isDownloading, setIsDownloading] = useState(false);
  const [subResetSignal, setSubResetSignal] = useState(0);
  const [subDocName, setSubDocName] = useState("");
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const certificateRef = useRef<HTMLDivElement | null>(null);
  const leavingCertificateRef = useRef<HTMLDivElement | null>(null);
  const admissionRef = useRef<HTMLDivElement | null>(null);
  const nirgamRef = useRef<HTMLDivElement | null>(null);
  const leaveRef = useRef<HTMLDivElement | null>(null);
  const masikPage1Ref = useRef<HTMLDivElement | null>(null);
  const masikPage2Ref = useRef<HTMLDivElement | null>(null);
  const poshanRef = useRef<HTMLDivElement | null>(null);
  const poshanPrapatraBRef = useRef<HTMLDivElement | null>(null);

  // Sync school details from profile when profile loads if fields are still empty
  useEffect(() => {
    if (!profile) return;
    setFormData((prev) => ({
      ...prev,
      schoolName: prev.schoolName || profile.schoolName || "",
      taluka: prev.taluka || profile.taluka || "",
      district: prev.district || profile.district || "",
      pinCode: prev.pinCode || profile.pinCode || "",
      schoolCode: prev.schoolCode || profile.udise || "",
    }));
    setLeavingData((prev) => ({
      ...prev,
      schoolName: prev.schoolName || profile.schoolName || "",
      taluka: prev.taluka || profile.taluka || "",
      district: prev.district || profile.district || "",
      pinCode: prev.pinCode || profile.pinCode || "",
      schoolCode: prev.schoolCode || profile.udise || "",
    }));
  }, [profile]);

  const updateField = <K extends keyof BonafideData>(
    key: K,
    value: BonafideData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
  };

  const updateLeavingField = <K extends keyof LeavingCertificateData>(
    key: K,
    value: LeavingCertificateData[K]
  ) => {
    setLeavingData((prev) => ({ ...prev, [key]: value }));
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateField("photoUrl", reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleReset = () => {
    if (selectedForm === "leaving") {
      setLeavingData(createInitialLeavingState(profile));
      return;
    }
    if (selectedForm === "bonafide") {
      setFormData(createInitialBonafideState(profile));
      if (photoInputRef.current) {
        photoInputRef.current.value = "";
      }
      return;
    }
    setSubResetSignal((n) => n + 1);
  };

  const handleDownloadPdf = async () => {
    if (isDownloading) return;

    setIsDownloading(true);
    try {
      if (selectedForm === "bonafide" && certificateRef.current) {
        await downloadElementsAsPdf([certificateRef.current], {
          prefix: "Bonafide",
          nameSuffix: formData.studentName || "Certificate",
          orientation: "portrait",
          targetWidthPx: 794,
          targetMinHeightPx: 1142,
        });
      } else if (selectedForm === "leaving" && leavingCertificateRef.current) {
        await downloadElementsAsPdf([leavingCertificateRef.current], {
          prefix: "Leaving_Certificate",
          nameSuffix:
            leavingData.studentNameEnglish ||
            leavingData.studentName ||
            "Certificate",
          orientation: "portrait",
          targetWidthPx: 794,
          targetMinHeightPx: 1142,
        });
      } else if (selectedForm === "admission" && admissionRef.current) {
        await downloadElementsAsPdf([admissionRef.current], {
          prefix: "Admission_Form",
          nameSuffix: subDocName,
          orientation: "portrait",
          targetWidthPx: 794,
          targetMinHeightPx: 1142,
        });
      } else if (selectedForm === "nirgam" && nirgamRef.current) {
        await downloadElementsAsPdf([nirgamRef.current], {
          prefix: "Nirgam_Utara",
          nameSuffix: subDocName,
          orientation: "portrait",
          targetWidthPx: 794,
          targetMinHeightPx: 1110,
        });
      } else if (selectedForm === "leave" && leaveRef.current) {
        await downloadElementsAsPdf([leaveRef.current], {
          prefix: "Leave_Application",
          nameSuffix: subDocName,
          orientation: "portrait",
          targetWidthPx: 794,
          targetMinHeightPx: 1110,
        });
      } else if (
        selectedForm === "masik-patrak" &&
        masikPage1Ref.current &&
        masikPage2Ref.current
      ) {
        await downloadElementsAsPdf(
          [masikPage1Ref.current, masikPage2Ref.current],
          {
            prefix: "Masik_Patrak",
            nameSuffix: subDocName,
            orientation: "landscape",
            targetWidthPx: 1120,
            targetMinHeightPx: 778,
          }
        );
      } else if (
        selectedForm === "poshan-ahar" &&
        poshanRef.current &&
        poshanPrapatraBRef.current
      ) {
        await downloadElementsAsPdf(
          [poshanRef.current, poshanPrapatraBRef.current],
          {
            prefix: "Poshan_Ahar_Pramanpatra_Prapatra_B",
            nameSuffix: subDocName,
            orientation: "landscape",
            targetWidthPx: 1120,
            targetMinHeightPx: 778,
          }
        );
      }
    } catch (err) {
      console.error("Failed to generate PDF:", err);
    } finally {
      setIsDownloading(false);
    }
  };

  const casteAndReligionDisplay = [formData.caste, formData.religion]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");

  const dobFormatted = formatDateDDMMYYYY(formData.dob);
  const dobWords = formatDobInWords(formData.dob);
  const reasonDisplay =
    formData.reason === "Other"
      ? formData.customReason.trim() || "Other"
      : formData.reason;

  return (
    <div className="min-h-screen bg-slate-50/70">
      <div className="print:hidden">
        <TeacherHeader />
        <TeacherSidebar />
      </div>

      {/* Print styles to isolate the bonafide certificate cleanly */}
      <style>{`
        @media print {
          body {
            background: #ffffff !important;
          }
          @page {
            size: A4 landscape;
            margin: 12mm;
          }
          .bonafide-print-area {
            box-shadow: none !important;
            border-radius: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 auto !important;
          }
        }
      `}</style>

      <main className="lg:pl-0 pt-16 min-h-screen print:pt-0">
        <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 print:p-0 print:max-w-none">
          {/* Top Navigation Bar */}
          <div className="flex items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-xs flex-wrap print:hidden">
            <div className="flex items-center gap-2 flex-wrap">
              {selectedForm === "hub" ? (
                <Link
                  to="/teacher"
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-gradient-to-r from-indigo-50 to-purple-50 hover:from-indigo-100 hover:to-purple-100 text-indigo-700 border border-indigo-200/80 rounded-xl text-xs sm:text-sm font-black transition-all active:scale-95"
                >
                  <ArrowLeft className="size-4 shrink-0" />
                  <span>मुख्य डॅशबोर्ड (Dashboard)</span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setSelectedForm("hub")}
                  className="inline-flex items-center gap-2 px-3.5 py-2 bg-gradient-to-r from-indigo-50 to-purple-50 hover:from-indigo-100 hover:to-purple-100 text-indigo-700 border border-indigo-200/80 rounded-xl text-xs sm:text-sm font-black transition-all active:scale-95 cursor-pointer"
                >
                  <ArrowLeft className="size-4 shrink-0" />
                  <span>शाळा फॉर्म्सवर परत जा</span>
                </button>
              )}
              <span className="text-slate-300 font-bold">/</span>
              <span className="text-xs sm:text-sm font-extrabold text-slate-700">
                {selectedForm === "hub"
                  ? "शाळा फॉर्म्स (School Forms)"
                  : selectedForm === "leaving"
                  ? "शाळा सोडल्याचा दाखला (Leaving Certificate)"
                  : selectedForm === "admission"
                  ? "शाळा प्रवेश अर्ज (Admission Form)"
                  : selectedForm === "nirgam"
                  ? "निर्गम उतारा (General Register Extract)"
                  : selectedForm === "leave"
                  ? "शिक्षक रजा अर्ज (Leave Application)"
                  : selectedForm === "masik-patrak"
                  ? "मासिक पत्रक (Monthly Return)"
                  : selectedForm === "poshan-ahar"
                  ? "पोषण आहार प्रमाणपत्र (Poshan Ahar)"
                  : "बोनाफाईड प्रमाणपत्र (Bonafide Certificate)"}
              </span>
            </div>

            {selectedForm !== "hub" && (
              <div className="flex items-center gap-2 flex-wrap">
                {(selectedForm === "bonafide" || selectedForm === "leaving") && (
                  <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setCertLang("mr")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                        certLang === "mr"
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "text-slate-700 hover:text-slate-950"
                      }`}
                    >
                      मराठी
                    </button>
                    <button
                      type="button"
                      onClick={() => setCertLang("en")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                        certLang === "en"
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "text-slate-700 hover:text-slate-950"
                      }`}
                    >
                      English
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all cursor-pointer"
                >
                  <RotateCcw className="size-3.5" />
                  <span>रीसेट (Reset)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isDownloading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60 shadow-sm transition-all active:scale-95 cursor-pointer"
                >
                  {isDownloading ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Download className="size-3.5" />
                  )}
                  <span>
                    {isDownloading
                      ? "PDF तयार होत आहे..."
                      : "PDF डाउनलोड करा (Download PDF)"}
                  </span>
                </button>
              </div>
            )}
          </div>

          {selectedForm === "hub" ? (
            /* School Forms Hub View */
            <div className="space-y-6">
              <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-700 rounded-3xl p-6 sm:p-8 text-white shadow-lg">
                <div className="flex items-center gap-3 mb-2">
                  <div className="size-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
                    <FileText className="size-6 text-white" />
                  </div>
                  <div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                      शाळा फॉर्म्स (School Forms)
                    </h1>
                    <p className="text-xs sm:text-sm text-indigo-100 font-medium">
                      शाळेसाठी आवश्यक असणारे अधिकृत फॉर्म्स आणि प्रमाणपत्रे त्वरित तयार करून प्रिंट करा.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02, y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedForm("bonafide")}
                  className="text-left bg-white rounded-3xl p-6 border border-slate-200 hover:border-indigo-300 shadow-sm hover:shadow-xl transition-all group cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="size-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                        <Award className="size-6" />
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <Sparkles className="size-3" />
                        उपलब्ध
                      </span>
                    </div>

                    <div>
                      <h2 className="text-lg font-black text-slate-900">
                        बोनाफाईड प्रमाणपत्र (Bonafide Certificate)
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                        विद्यार्थ्याची माहिती भरून त्वरित आकर्षक व अधिकृत बोनाफाईड प्रमाणपत्र तयार करा आणि प्रिंट काढा.
                      </p>
                    </div>
                  </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-black text-indigo-600 group-hover:text-indigo-700">
                    <span>फॉर्म उघडा (Open Form)</span>
                    <ChevronRight className="size-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02, y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelectedForm("leaving")}
                  className="text-left bg-white rounded-3xl p-6 border border-slate-200 hover:border-indigo-300 shadow-sm hover:shadow-xl transition-all group cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="size-12 rounded-2xl bg-violet-50 text-violet-600 flex items-center justify-center border border-violet-100 group-hover:bg-violet-600 group-hover:text-white transition-colors">
                        <FileCheck2 className="size-6" />
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <Sparkles className="size-3" />
                        उपलब्ध
                      </span>
                    </div>

                    <div>
                      <h2 className="text-lg font-black text-slate-900">
                        शाळा सोडल्याचा दाखला (Leaving Certificate)
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                        विद्यार्थ्याची संपूर्ण माहिती भरून त्वरित अधिकृत Transfer / Leaving Certificate तयार करा आणि PDF डाउनलोड करा.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-black text-violet-600 group-hover:text-violet-700">
                    <span>फॉर्म उघडा (Open Form)</span>
                    <ChevronRight className="size-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02, y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setSubDocName("");
                    setSelectedForm("admission");
                  }}
                  className="text-left bg-white rounded-3xl p-6 border border-slate-200 hover:border-emerald-300 shadow-sm hover:shadow-xl transition-all group cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                        <ClipboardList className="size-6" />
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <Sparkles className="size-3" />
                        उपलब्ध
                      </span>
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-slate-900">
                        शाळा प्रवेश अर्ज (Admission Form)
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                        नवीन प्रवेशासाठी विद्यार्थी व पालक माहिती, कागदपत्रे चेकलिस्टसह अर्ज तयार करून A4 PDF डाउनलोड करा.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-black text-emerald-600 group-hover:text-emerald-700">
                    <span>फॉर्म उघडा (Open Form)</span>
                    <ChevronRight className="size-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02, y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setSubDocName("");
                    setSelectedForm("nirgam");
                  }}
                  className="text-left bg-white rounded-3xl p-6 border border-slate-200 hover:border-amber-300 shadow-sm hover:shadow-xl transition-all group cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="size-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100 group-hover:bg-amber-600 group-hover:text-white transition-colors">
                        <BookMarked className="size-6" />
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <Sparkles className="size-3" />
                        उपलब्ध
                      </span>
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-slate-900">
                        निर्गम उतारा (जनरल रजिस्टर उतारा)
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                        जनरल रजिस्टरमधील नोंदीनुसार विद्यार्थ्याचा अधिकृत निर्गम उतारा तयार करून A4 PDF डाउनलोड करा.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-black text-amber-600 group-hover:text-amber-700">
                    <span>फॉर्म उघडा (Open Form)</span>
                    <ChevronRight className="size-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02, y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setSubDocName("");
                    setSelectedForm("leave");
                  }}
                  className="text-left bg-white rounded-3xl p-6 border border-slate-200 hover:border-sky-300 shadow-sm hover:shadow-xl transition-all group cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="size-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-100 group-hover:bg-sky-600 group-hover:text-white transition-colors">
                        <CalendarClock className="size-6" />
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <Sparkles className="size-3" />
                        उपलब्ध
                      </span>
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-slate-900">
                        शिक्षक रजा अर्ज (Leave Application)
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                        रजा दिवस व शिल्लक आपोआप मोजणारा शिक्षक रजा अर्ज आणि कार्यालयीन मंजुरी फॉर्म तयार करा.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-black text-sky-600 group-hover:text-sky-700">
                    <span>फॉर्म उघडा (Open Form)</span>
                    <ChevronRight className="size-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02, y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setSubDocName("");
                    setSelectedForm("masik-patrak");
                  }}
                  className="text-left bg-white rounded-3xl p-6 border border-slate-200 hover:border-rose-300 shadow-sm hover:shadow-xl transition-all group cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="size-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 group-hover:bg-rose-600 group-hover:text-white transition-colors">
                        <Table2 className="size-6" />
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <Sparkles className="size-3" />
                        उपलब्ध
                      </span>
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-slate-900">
                        मासिक पत्रक (Monthly Return)
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                        इयत्तानिहाय पट, शालेय योजना, जातवारी, शिक्षक व बालवाडी माहिती आपोआप बेरीज करून २-पानी A4 PDF काढा.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-black text-rose-600 group-hover:text-rose-700">
                    <span>फॉर्म उघडा (Open Form)</span>
                    <ChevronRight className="size-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02, y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setSubDocName("");
                    setSelectedForm("poshan-ahar");
                  }}
                  className="text-left bg-white rounded-3xl p-6 border border-slate-200 hover:border-orange-300 shadow-sm hover:shadow-xl transition-all group cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="size-12 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center border border-orange-100 group-hover:bg-orange-600 group-hover:text-white transition-colors">
                        <Utensils className="size-6" />
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <Sparkles className="size-3" />
                        उपलब्ध
                      </span>
                    </div>
                    <div>
                      <h2 className="text-lg font-black text-slate-900">
                        पोषण आहार प्रमाणपत्र (इ. १ ते ८)
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                        इंधन भाजीपाला अनुदान व स्वयंपाकी मानधन आपोआप मोजून A4 PDF काढा.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-black text-orange-600 group-hover:text-orange-700">
                    <span>फॉर्म उघडा (Open Form)</span>
                    <ChevronRight className="size-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </motion.button>
              </div>
            </div>
          ) : selectedForm === "poshan-ahar" ? (
            <PoshanAharPramanpatraView
              profile={profile}
              previewRef={poshanRef}
              prapatraBRef={poshanPrapatraBRef}
              resetSignal={subResetSignal}
              onNameChange={setSubDocName}
            />
          ) : selectedForm === "admission" ? (
            <AdmissionFormView
              profile={profile}
              previewRef={admissionRef}
              resetSignal={subResetSignal}
              onNameChange={setSubDocName}
            />
          ) : selectedForm === "nirgam" ? (
            <NirgamUtaraView
              profile={profile}
              previewRef={nirgamRef}
              resetSignal={subResetSignal}
              onNameChange={setSubDocName}
            />
          ) : selectedForm === "leave" ? (
            <LeaveApplicationView
              profile={profile}
              previewRef={leaveRef}
              resetSignal={subResetSignal}
              onNameChange={setSubDocName}
            />
          ) : selectedForm === "masik-patrak" ? (
            <MasikPatrakView
              profile={profile}
              page1Ref={masikPage1Ref}
              page2Ref={masikPage2Ref}
              resetSignal={subResetSignal}
              onNameChange={setSubDocName}
            />
          ) : selectedForm === "bonafide" ? (
            /* Bonafide Form + Live Preview */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Input Form */}
              <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-5 print:hidden">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                  <div>
                    <h2 className="text-lg font-black text-slate-900">
                      Bonafide Certificate
                    </h2>
                    <p className="text-xs text-slate-500 font-medium">
                      माहिती भरा — उजव्या बाजूला प्रमाणपत्र त्वरित अपडेट होईल.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                    <CheckCircle2 className="size-3" />
                    Live Preview
                  </span>
                </div>

                {/* School Information */}
                <div className="space-y-3 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/70">
                  <div className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase tracking-wider">
                    <Building2 className="size-3.5 text-indigo-600" />
                    <span>शाळेची माहिती (School Details)</span>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        शाळेचे नाव (School Name)
                      </label>
                      <input
                        type="text"
                        value={formData.schoolName}
                        onChange={(e) => updateField("schoolName", e.target.value)}
                        placeholder="उदा. जि. प. शाळा धोंडेवाडी ( पेड )"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          तालुका (Taluka)
                        </label>
                        <input
                          type="text"
                          value={formData.taluka}
                          onChange={(e) => updateField("taluka", e.target.value)}
                          placeholder="उदा. तासगाव"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          जिल्हा (District)
                        </label>
                        <input
                          type="text"
                          value={formData.district}
                          onChange={(e) => updateField("district", e.target.value)}
                          placeholder="उदा. सांगली"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          पिन कोड (Pin Code)
                        </label>
                        <input
                          type="text"
                          value={formData.pinCode}
                          onChange={(e) => updateField("pinCode", e.target.value)}
                          placeholder="उदा. 416312"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          School / UDISE Code No
                        </label>
                        <input
                          type="text"
                          value={formData.schoolCode}
                          onChange={(e) => updateField("schoolCode", e.target.value)}
                          placeholder="उदा. 27350800701"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Student Information */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase tracking-wider">
                    <User className="size-3.5 text-indigo-600" />
                    <span>विद्यार्थ्याची माहिती (Student Details)</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Register No (GR. No.)
                      </label>
                      <input
                        type="text"
                        value={formData.registerNo}
                        onChange={(e) => updateField("registerNo", e.target.value)}
                        placeholder="Enter GR No."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        PRN No
                      </label>
                      <input
                        type="text"
                        value={formData.prnNo}
                        onChange={(e) => updateField("prnNo", e.target.value)}
                        placeholder="Enter PRN No."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Full Name of Student (विद्यार्थ्याचे पूर्ण नाव)
                    </label>
                    <input
                      type="text"
                      value={formData.studentName}
                      onChange={(e) => updateField("studentName", e.target.value)}
                      placeholder="विद्यार्थ्याचे पूर्ण नाव लिहा..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Mother&apos;s Name (आईचे नाव)
                    </label>
                    <input
                      type="text"
                      value={formData.motherName}
                      onChange={(e) => updateField("motherName", e.target.value)}
                      placeholder="आईचे नाव लिहा..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Caste (जात)
                      </label>
                      <input
                        type="text"
                        value={formData.caste}
                        onChange={(e) => updateField("caste", e.target.value)}
                        placeholder="उदा. मराठा"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Religion (धर्म)
                      </label>
                      <input
                        type="text"
                        value={formData.religion}
                        onChange={(e) => updateField("religion", e.target.value)}
                        placeholder="उदा. हिंदू"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Class (इयत्ता)
                      </label>
                      <input
                        type="text"
                        value={formData.studentClass}
                        onChange={(e) => updateField("studentClass", e.target.value)}
                        placeholder="उदा. 5th / इ. ५ वी"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Academic Year (शैक्षणिक वर्ष)
                      </label>
                      <input
                        type="text"
                        value={formData.academicYear}
                        onChange={(e) => updateField("academicYear", e.target.value)}
                        placeholder="उदा. 2026-27"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        DOB (जन्मतारीख)
                      </label>
                      <input
                        type="date"
                        value={formData.dob}
                        onChange={(e) => updateField("dob", e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Certificate Date (दिनांक)
                      </label>
                      <input
                        type="date"
                        value={formData.date}
                        onChange={(e) => updateField("date", e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Sr. No. (अ.क्र.)
                      </label>
                      <input
                        type="text"
                        value={formData.srNo}
                        onChange={(e) => updateField("srNo", e.target.value)}
                        placeholder="उदा. 01"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        O.W. No. (जावक क्र.)
                      </label>
                      <input
                        type="text"
                        value={formData.owNo}
                        onChange={(e) => updateField("owNo", e.target.value)}
                        placeholder="Temporary O.W. No."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formData.showOwNo}
                      onChange={(e) => updateField("showOwNo", e.target.checked)}
                      className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Show O.W. No. on Certificate</span>
                  </label>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Reason (कारण)
                    </label>
                    <select
                      value={formData.reason}
                      onChange={(e) => updateField("reason", e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    >
                      {REASON_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    {formData.reason === "Other" && (
                      <input
                        type="text"
                        value={formData.customReason}
                        onChange={(e) => updateField("customReason", e.target.value)}
                        placeholder="कारण लिहा (ऐच्छिक)..."
                        className="mt-2 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    )}
                  </div>

                  {/* Student Photo Upload */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Student Photo (विद्यार्थ्याचा फोटो - ऐच्छिक)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                        id="bonafide-photo-upload"
                      />
                      <label
                        htmlFor="bonafide-photo-upload"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 cursor-pointer transition-colors"
                      >
                        <Upload className="size-3.5" />
                        <span>{formData.photoUrl ? "फोटो बदला" : "फोटो अपलोड करा"}</span>
                      </label>
                      {formData.photoUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            updateField("photoUrl", "");
                            if (photoInputRef.current) photoInputRef.current.value = "";
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                        >
                          <X className="size-3.5" />
                          <span>काढा</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Generated Bonafide Certificate (Original Institutional Design) */}
              <div className="lg:col-span-7 print:col-span-12">
                <div className="bonafide-print-area bg-white rounded-3xl shadow-xl border border-slate-200 p-3 sm:p-5">
                  {/* Outer Decorative Frame */}
                  <div
                    ref={certificateRef}
                    className="border-[3px] border-indigo-950 rounded-2xl p-1.5 bg-white flex flex-col"
                  >
                    <div className="flex-1 flex flex-col justify-between border-2 border-amber-600/80 rounded-xl p-6 sm:p-8 bg-gradient-to-b from-indigo-50/45 via-white to-amber-50/25 relative overflow-hidden">
                      {/* Subtle Corner Ornaments */}
                      <div className="absolute top-2.5 left-2.5 size-5 border-t-2 border-l-2 border-indigo-900/50 rounded-tl-sm pointer-events-none" />
                      <div className="absolute top-2.5 right-2.5 size-5 border-t-2 border-r-2 border-indigo-900/50 rounded-tr-sm pointer-events-none" />
                      <div className="absolute bottom-2.5 left-2.5 size-5 border-b-2 border-l-2 border-indigo-900/50 rounded-bl-sm pointer-events-none" />
                      <div className="absolute bottom-2.5 right-2.5 size-5 border-b-2 border-r-2 border-indigo-900/50 rounded-br-sm pointer-events-none" />

                      {/* Top & Body Content */}
                      <div className="space-y-5">
                        {/* Institutional Header */}
                        <div className="text-center space-y-1.5 pb-4 border-b-2 border-indigo-900/15">
                          <div className="inline-flex items-center justify-center size-12 rounded-full bg-indigo-950 text-amber-300 shadow-sm mb-1 ring-4 ring-amber-500/20">
                            <BookOpen className="size-6" />
                          </div>
                          <h1 className="text-2xl sm:text-[26px] font-black text-indigo-950 tracking-tight leading-snug">
                            {formData.schoolName.trim() ||
                              (certLang === "mr" ? "शाळेचे नाव" : "School Name")}
                          </h1>
                          <p className="text-xs sm:text-sm font-semibold text-slate-600">
                            {certLang === "mr" ? "तालुका :" : "Taluka :"}{" "}
                            <span className="text-slate-900 font-bold">
                              {formData.taluka.trim() || "—"}
                            </span>
                            {"  |  "}
                            {certLang === "mr" ? "जिल्हा :" : "District :"}{" "}
                            <span className="text-slate-900 font-bold">
                              {formData.district.trim() || "—"}
                            </span>
                            {"  |  "}
                            {certLang === "mr" ? "पिन कोड :" : "Pin Code :"}{" "}
                            <span className="text-slate-900 font-bold">
                              {formData.pinCode.trim() || "—"}
                            </span>
                          </p>
                          <div className="pt-1">
                            <span className="inline-block px-3.5 py-1 rounded-full text-xs font-bold bg-indigo-100/90 text-indigo-950 border border-indigo-200">
                              {certLang === "mr"
                                ? "शाळा / UDISE कोड क्र. :"
                                : "School / UDISE Code No :"}{" "}
                              {formData.schoolCode.trim() || "—"}
                            </span>
                          </div>
                        </div>

                        {/* Title Ribbon */}
                        <div className="flex items-center gap-3">
                          <div className="h-[2px] flex-1 bg-gradient-to-r from-transparent via-amber-500/80 to-indigo-950/50" />
                          <div className="px-6 py-1.5 rounded-lg bg-indigo-950 text-white text-sm sm:text-base font-black tracking-[0.12em] uppercase shadow-sm border border-amber-400/50">
                            {certLang === "mr"
                              ? "बोनाफाईड प्रमाणपत्र"
                              : "Bonafide Certificate"}
                          </div>
                          <div className="h-[2px] flex-1 bg-gradient-to-l from-transparent via-amber-500/80 to-indigo-950/50" />
                        </div>

                        {/* Reference & Date Bar */}
                        <div className="flex items-center justify-between gap-3 flex-wrap text-xs sm:text-sm font-bold text-slate-700 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200">
                          <div className="flex items-center gap-5 flex-wrap">
                            <span>
                              {certLang === "mr" ? "अ.क्र. :" : "Sr. No. :"}{" "}
                              <span className="text-indigo-950 font-black">
                                {formData.srNo.trim() || "—"}
                              </span>
                            </span>
                            {formData.showOwNo && (
                              <span>
                                {certLang === "mr" ? "जावक क्र. :" : "O.W. No. :"}{" "}
                                <span className="text-indigo-950 font-black">
                                  {formData.owNo.trim() || "—"}
                                </span>
                              </span>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="size-4 text-indigo-700" />
                            {certLang === "mr" ? "दिनांक :" : "Date :"}{" "}
                            <span className="text-indigo-950 font-black">
                              {formatDateDDMMYYYY(formData.date) || "—"}
                            </span>
                          </span>
                        </div>

                        {/* Main Certificate Content + Photo */}
                        <div className="flex flex-col-reverse sm:flex-row gap-6 items-start">
                          <div className="flex-1 w-full space-y-3.5">
                            <p className="text-xs sm:text-sm text-slate-800 font-semibold italic leading-relaxed">
                              {certLang === "mr"
                                ? "प्रमाणित करण्यात येते की, खालील नमूद केलेला विद्यार्थी हा या शाळेचा नियमित व बोनाफाईड विद्यार्थी असून, शाळेच्या जनरल रजिस्टरनुसार त्याची माहिती खालीलप्रमाणे आहे:"
                                : "This is to certify that the student named below is a bonafide student of this institution, and the following particulars are true as per the school General Register:"}
                            </p>

                            <div className="rounded-xl border border-indigo-200/80 bg-white divide-y divide-slate-200/80 text-xs sm:text-sm text-left shadow-xs overflow-hidden">
                              <div className="grid grid-cols-12 px-4 py-2.5 gap-2 bg-indigo-50/35">
                                <span className="col-span-5 font-bold text-slate-700">
                                  {certLang === "mr"
                                    ? "विद्यार्थ्याचे पूर्ण नाव"
                                    : "Full Name of Student"}
                                </span>
                                <span className="col-span-7 font-black text-slate-950 text-sm sm:text-[15px]">
                                  {formData.studentName.trim() || "—"}
                                </span>
                              </div>

                              <div className="grid grid-cols-12 px-4 py-2.5 gap-2">
                                <span className="col-span-5 font-bold text-slate-700">
                                  {certLang === "mr" ? "आईचे नाव" : "Mother's Name"}
                                </span>
                                <span className="col-span-7 font-bold text-slate-900">
                                  {formData.motherName.trim() || "—"}
                                </span>
                              </div>

                              <div className="grid grid-cols-12 px-4 py-2.5 gap-2 bg-slate-50/50">
                                <span className="col-span-5 font-bold text-slate-700">
                                  {certLang === "mr"
                                    ? "ज. रजि. क्र. (GR. No.)"
                                    : "GR. No. / Register No."}
                                </span>
                                <span className="col-span-7 font-bold text-slate-900">
                                  {formData.registerNo.trim() || "—"}
                                </span>
                              </div>

                              <div className="grid grid-cols-12 px-4 py-2.5 gap-2">
                                <span className="col-span-5 font-bold text-slate-700">
                                  {certLang === "mr" ? "PRN क्र." : "PRN No."}
                                </span>
                                <span className="col-span-7 font-bold text-slate-900">
                                  {formData.prnNo.trim() || "—"}
                                </span>
                              </div>

                              <div className="grid grid-cols-12 px-4 py-2.5 gap-2 bg-slate-50/50">
                                <span className="col-span-5 font-bold text-slate-700">
                                  {certLang === "mr"
                                    ? "इयत्ता व शैक्षणिक वर्ष"
                                    : "Class & Academic Year"}
                                </span>
                                <span className="col-span-7 font-bold text-slate-900">
                                  {formData.studentClass.trim() || "—"}
                                  {formData.academicYear.trim()
                                    ? ` (${formData.academicYear.trim()})`
                                    : ""}
                                </span>
                              </div>

                              <div className="grid grid-cols-12 px-4 py-2.5 gap-2">
                                <span className="col-span-5 font-bold text-slate-700">
                                  {certLang === "mr" ? "जन्मतारीख" : "Date of Birth"}
                                </span>
                                <span className="col-span-7 font-bold text-slate-900">
                                  {dobFormatted ? (
                                    <>
                                      {dobFormatted}
                                      {dobWords ? (
                                        <span className="block text-[11px] font-semibold text-slate-600 mt-0.5">
                                          ({dobWords})
                                        </span>
                                      ) : null}
                                    </>
                                  ) : (
                                    "—"
                                  )}
                                </span>
                              </div>

                              <div className="grid grid-cols-12 px-4 py-2.5 gap-2 bg-slate-50/50">
                                <span className="col-span-5 font-bold text-slate-700">
                                  {certLang === "mr"
                                    ? "जात व धर्म"
                                    : "Caste & Religion"}
                                </span>
                                <span className="col-span-7 font-bold text-slate-900">
                                  {casteAndReligionDisplay || "—"}
                                </span>
                              </div>

                              <div className="grid grid-cols-12 px-4 py-2.5 gap-2">
                                <span className="col-span-5 font-bold text-slate-700">
                                  {certLang === "mr" ? "कारण" : "Reason"}
                                </span>
                                <span className="col-span-7 font-bold text-slate-900">
                                  {formData.reason === "Other"
                                    ? formData.customReason.trim() ||
                                      translateCertValue("Other", certLang)
                                    : translateCertValue(reasonDisplay, certLang)}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Student Photo Frame */}
                          <div className="shrink-0 mx-auto sm:mx-0 flex flex-col items-center gap-1.5 pt-1">
                            <div className="w-32 h-40 rounded-xl border-2 border-dashed border-indigo-300 bg-slate-50 flex items-center justify-center overflow-hidden shadow-xs">
                              {formData.photoUrl ? (
                                <img
                                  src={formData.photoUrl}
                                  alt="Student"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="text-center px-2">
                                  <User className="size-8 text-slate-300 mx-auto mb-1" />
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                                    {certLang === "mr" ? "विद्यार्थ्याचा फोटो" : "Student Photo"}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Declaration */}
                        <div className="text-xs sm:text-sm text-slate-800 font-medium leading-relaxed bg-indigo-50/60 px-4 py-3 rounded-xl border border-indigo-200/80">
                          {certLang === "mr"
                            ? "सदर विद्यार्थी हा आमच्या शाळेचा नियमित विद्यार्थी असून त्याची वर्तणूक व प्रगती समाधानकारक आहे. वरील सर्व माहिती शाळेच्या जनरल रजिस्टरनुसार खरी व बरोबर आहे."
                            : "The above-mentioned student is a regular student of our school with satisfactory conduct and progress. All information stated above is true and correct as per the school General Register."}
                        </div>
                      </div>

                      {/* Signatures anchored at bottom */}
                      <div className="mt-auto pt-14 pb-2 flex items-end justify-between gap-4 text-xs sm:text-sm font-bold text-slate-800">
                        <div className="text-left min-w-[110px]">
                          <div className="text-[11px] font-semibold text-slate-600">
                            {certLang === "mr" ? "ठिकाण :" : "Place :"}{" "}
                            <span className="text-slate-900 font-bold">
                              {formData.taluka.trim() || "—"}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-slate-600 mt-0.5">
                            {certLang === "mr" ? "दिनांक :" : "Date :"}{" "}
                            <span className="text-slate-900 font-bold">
                              {formatDateDDMMYYYY(formData.date) || "—"}
                            </span>
                          </div>
                        </div>

                        <div className="text-center min-w-[130px]">
                          <div className="h-10" />
                          <div className="border-t border-slate-500 pt-1.5">
                            {certLang === "mr" ? "वर्गशिक्षक" : "Class Teacher"}
                          </div>
                        </div>

                        <div className="text-center min-w-[155px]">
                          <div className="h-10" />
                          <div className="border-t border-slate-500 pt-1.5">
                            {certLang === "mr"
                              ? "मुख्याध्यापक"
                              : "Principal / Headmaster"}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Leaving Certificate Form + Live Preview */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Leaving Certificate Form */}
              <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-5 print:hidden">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                  <div>
                    <h2 className="text-lg font-black text-slate-900">
                      Leaving Certificate
                    </h2>
                    <p className="text-xs text-slate-500 font-medium">
                      माहिती भरा — उजव्या बाजूला दाखला त्वरित अपडेट होईल.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                    <CheckCircle2 className="size-3" />
                    Live Preview
                  </span>
                </div>

                <SchoolDetailsFields
                  data={leavingData}
                  onChange={(k, v) => updateLeavingField(k, v)}
                />

                {/* Additional School Header Fields for LC */}
                <div className="space-y-2.5 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/70">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Phone No
                      </label>
                      <input
                        type="text"
                        value={leavingData.phoneNo}
                        onChange={(e) => updateLeavingField("phoneNo", e.target.value)}
                        placeholder="e.g. 9834792451"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Board
                      </label>
                      <input
                        type="text"
                        value={leavingData.board}
                        onChange={(e) => updateLeavingField("board", e.target.value)}
                        placeholder="State Board"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      School Email
                    </label>
                    <input
                      type="email"
                      value={leavingData.email}
                      onChange={(e) => updateLeavingField("email", e.target.value)}
                      placeholder="e.g. school@gmail.com"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Index No
                      </label>
                      <input
                        type="text"
                        value={leavingData.indexNo}
                        onChange={(e) => updateLeavingField("indexNo", e.target.value)}
                        placeholder="Index No."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Recognition No
                      </label>
                      <input
                        type="text"
                        value={leavingData.recognitionNo}
                        onChange={(e) => updateLeavingField("recognitionNo", e.target.value)}
                        placeholder="Recognition No."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Book No
                      </label>
                      <input
                        type="text"
                        value={leavingData.bookNo}
                        onChange={(e) => updateLeavingField("bookNo", e.target.value)}
                        placeholder="Book No."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Medium (माध्यम)
                      </label>
                      <input
                        type="text"
                        value={leavingData.medium}
                        onChange={(e) => updateLeavingField("medium", e.target.value)}
                        placeholder="मराठी"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase tracking-wider">
                    <User className="size-3.5 text-indigo-600" />
                    <span>विद्यार्थ्याची माहिती (Student & Leaving Details)</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Register No (GR. No.)
                      </label>
                      <input
                        type="text"
                        value={leavingData.registerNo}
                        onChange={(e) => updateLeavingField("registerNo", e.target.value)}
                        placeholder="Enter GR No."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        SARAL ID
                      </label>
                      <input
                        type="text"
                        value={leavingData.saralId}
                        onChange={(e) => updateLeavingField("saralId", e.target.value)}
                        placeholder="Enter SARAL ID"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        APAAR ID
                      </label>
                      <input
                        type="text"
                        value={leavingData.apaarId}
                        onChange={(e) => updateLeavingField("apaarId", e.target.value)}
                        placeholder="Enter APAAR ID"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        PEN No
                      </label>
                      <input
                        type="text"
                        value={leavingData.penNo}
                        onChange={(e) => updateLeavingField("penNo", e.target.value)}
                        placeholder="Enter PEN No."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Aadhar Card No
                      </label>
                      <input
                        type="text"
                        value={leavingData.aadharNo}
                        onChange={(e) => updateLeavingField("aadharNo", e.target.value)}
                        placeholder="Enter Aadhar No."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Mother Tongue (मातृभाषा)
                      </label>
                      <input
                        type="text"
                        value={leavingData.motherTongue}
                        onChange={(e) => updateLeavingField("motherTongue", e.target.value)}
                        placeholder="Marathi"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Educational Year (शैक्षणिक वर्ष)
                    </label>
                    <input
                      type="text"
                      value={leavingData.educationalYear}
                      onChange={(e) => updateLeavingField("educationalYear", e.target.value)}
                      placeholder="e.g. 2026-27"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Previous School Name and Class
                    </label>
                    <input
                      type="text"
                      value={leavingData.previousSchoolAndClass}
                      onChange={(e) =>
                        updateLeavingField("previousSchoolAndClass", e.target.value)
                      }
                      placeholder="मागील शाळेचे नाव व इयत्ता"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Admission Date (प्रवेश दिनांक)
                      </label>
                      <input
                        type="date"
                        value={leavingData.admissionDate}
                        onChange={(e) => updateLeavingField("admissionDate", e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Admission Class (प्रवेश इयत्ता)
                      </label>
                      <input
                        type="text"
                        value={leavingData.admissionClass}
                        onChange={(e) => updateLeavingField("admissionClass", e.target.value)}
                        placeholder="उदा. 1st"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Name (विद्यार्थ्याचे पूर्ण नाव)
                    </label>
                    <input
                      type="text"
                      value={leavingData.studentName}
                      onChange={(e) => updateLeavingField("studentName", e.target.value)}
                      placeholder="विद्यार्थ्याचे पूर्ण नाव लिहा..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Student Name (English)
                    </label>
                    <input
                      type="text"
                      value={leavingData.studentNameEnglish}
                      onChange={(e) => updateLeavingField("studentNameEnglish", e.target.value)}
                      placeholder="Enter English Name"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Mother&apos;s Name (आईचे नाव)
                    </label>
                    <input
                      type="text"
                      value={leavingData.motherName}
                      onChange={(e) => updateLeavingField("motherName", e.target.value)}
                      placeholder="आईचे नाव लिहा..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Religion (धर्म)
                      </label>
                      <input
                        type="text"
                        value={leavingData.religion}
                        onChange={(e) => updateLeavingField("religion", e.target.value)}
                        placeholder="उदा. हिंदू"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Caste - Sub Caste (जात - पोटजात)
                      </label>
                      <input
                        type="text"
                        value={leavingData.casteSubCaste}
                        onChange={(e) => updateLeavingField("casteSubCaste", e.target.value)}
                        placeholder="उदा. मराठा"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Nationality (राष्ट्रीयत्व)
                      </label>
                      <input
                        type="text"
                        value={leavingData.nationality}
                        onChange={(e) => updateLeavingField("nationality", e.target.value)}
                        placeholder="Indian"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Place of Birth (जन्म ठिकाण)
                      </label>
                      <input
                        type="text"
                        value={leavingData.placeOfBirth}
                        onChange={(e) => updateLeavingField("placeOfBirth", e.target.value)}
                        placeholder="उदा. पेड, ता. तासगाव"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Date of Birth (जन्मतारीख)
                      </label>
                      <input
                        type="date"
                        value={leavingData.dob}
                        onChange={(e) => updateLeavingField("dob", e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Class (शाळा सोडतानाची इयत्ता)
                      </label>
                      <input
                        type="text"
                        value={leavingData.studentClass}
                        onChange={(e) => updateLeavingField("studentClass", e.target.value)}
                        placeholder="उदा. 7th / इ. ७ वी"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Since When (कधीपासून)
                      </label>
                      <input
                        type="text"
                        value={leavingData.sinceWhen}
                        onChange={(e) => updateLeavingField("sinceWhen", e.target.value)}
                        placeholder="उदा. June 2024"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Date of leaving school
                      </label>
                      <input
                        type="date"
                        value={leavingData.dateOfLeaving}
                        onChange={(e) => updateLeavingField("dateOfLeaving", e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Progress (प्रगती)
                      </label>
                      <select
                        value={leavingData.progress}
                        onChange={(e) => updateLeavingField("progress", e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      >
                        {PROGRESS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Conduct (वर्तणूक)
                      </label>
                      <select
                        value={leavingData.conduct}
                        onChange={(e) => updateLeavingField("conduct", e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      >
                        {CONDUCT_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Reason (शाळा सोडण्याचे कारण)
                    </label>
                    <select
                      value={leavingData.reason}
                      onChange={(e) => updateLeavingField("reason", e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    >
                      {LC_REASON_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    {leavingData.reason === "Other" && (
                      <input
                        type="text"
                        value={leavingData.customReason}
                        onChange={(e) => updateLeavingField("customReason", e.target.value)}
                        placeholder="कारण लिहा..."
                        className="mt-2 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Remark (शेरा)
                    </label>
                    <select
                      value={leavingData.remark}
                      onChange={(e) => updateLeavingField("remark", e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                    >
                      {LC_REMARK_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    {leavingData.remark === "Other" && (
                      <input
                        type="text"
                        value={leavingData.customRemark}
                        onChange={(e) => updateLeavingField("customRemark", e.target.value)}
                        placeholder="शेरा लिहा..."
                        className="mt-2 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        O.W. No. (जावक क्र.)
                      </label>
                      <input
                        type="text"
                        value={leavingData.owNo}
                        onChange={(e) => updateLeavingField("owNo", e.target.value)}
                        placeholder="e.g. 2"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Certificate Print Date
                      </label>
                      <input
                        type="date"
                        value={leavingData.certificatePrintDate}
                        onChange={(e) =>
                          updateLeavingField("certificatePrintDate", e.target.value)
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={leavingData.showOwNo}
                      onChange={(e) => updateLeavingField("showOwNo", e.target.checked)}
                      className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Show O.W. No. on Certificate</span>
                  </label>
                </div>
              </div>

              {/* Right Column: School Leaving Certificate Matching Requested Structure */}
              <div className="lg:col-span-7 print:col-span-12">
                <div className="bonafide-print-area bg-white rounded-2xl shadow-xl border border-slate-200 p-3 sm:p-5">
                  <div
                    ref={leavingCertificateRef}
                    className="border-[3px] border-slate-900 bg-white flex flex-col text-left"
                  >
                    {/* Top School Header */}
                    <div className="px-5 pt-4 pb-3 text-center space-y-1 bg-gradient-to-b from-slate-50 to-white">
                      <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
                        {leavingData.schoolName.trim() ||
                          (certLang === "mr" ? "शाळेचे नाव" : "School Name")}
                      </h1>
                      <p className="text-xs font-medium text-slate-800 pt-0.5">
                        <span className="font-bold">
                          {certLang === "mr" ? "तालुका :" : "Taluka :"}
                        </span>{" "}
                        {leavingData.taluka.trim() || "—"},{" "}
                        <span className="font-bold">
                          {certLang === "mr" ? "जिल्हा :" : "District :"}
                        </span>{" "}
                        {leavingData.district.trim() || "—"},{" "}
                        <span className="font-bold">
                          {certLang === "mr" ? "फोन क्र. :" : "Phone No :"}
                        </span>{" "}
                        {leavingData.phoneNo.trim() || "—"}
                      </p>
                      <p className="text-xs font-medium text-slate-800">
                        <span className="font-bold">
                          {certLang === "mr" ? "UDISE क्र. :" : "UDISE No :"}
                        </span>{" "}
                        {leavingData.schoolCode.trim() || "—"},{" "}
                        <span className="font-bold">
                          {certLang === "mr" ? "बोर्ड :" : "Board :"}
                        </span>{" "}
                        {translateCertValue(
                          leavingData.board.trim() || "State Board",
                          certLang
                        )}
                      </p>
                      <p className="text-xs font-medium text-slate-800">
                        <span className="font-bold">
                          {certLang === "mr" ? "ईमेल :" : "Email :"}
                        </span>{" "}
                        {leavingData.email.trim() || "—"}
                      </p>

                      {/* Index / Recognition / Title / Book / Medium Row */}
                      <div className="pt-2.5 grid grid-cols-12 items-end gap-2 text-left text-xs">
                        <div className="col-span-3 space-y-0.5 font-bold text-slate-900">
                          <div>
                            {certLang === "mr" ? "इंडेक्स क्र. :" : "Index No :"}{" "}
                            <span className="font-semibold">
                              {leavingData.indexNo.trim() || "—"}
                            </span>
                          </div>
                          <div>
                            {certLang === "mr"
                              ? "मान्यता क्र. :"
                              : "Recognition No :"}{" "}
                            <span className="font-semibold">
                              {leavingData.recognitionNo.trim() || "—"}
                            </span>
                          </div>
                        </div>

                        <div className="col-span-6 text-center pb-0.5">
                          <span className="inline-block px-5 py-1.5 rounded-sm border-2 border-slate-900 bg-slate-900 text-white text-xs sm:text-sm font-black tracking-wider shadow-xs">
                            {certLang === "mr"
                              ? "शाळा सोडल्याचा दाखला"
                              : "School Leaving Certificate"}
                          </span>
                        </div>

                        <div className="col-span-3 space-y-0.5 font-bold text-slate-900 pl-2 text-right">
                          <div>
                            {certLang === "mr" ? "बुक क्र. :" : "Book No :"}{" "}
                            <span className="font-semibold">
                              {leavingData.bookNo.trim() || "—"}
                            </span>
                          </div>
                          <div>
                            {certLang === "mr" ? "माध्यम :" : "Medium :"}{" "}
                            <span className="font-semibold">
                              {leavingData.medium.trim() || "—"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Statutory Warning Strip */}
                    <div className="border-t border-b border-slate-900 bg-slate-100/70 px-3 py-1.5 text-center text-[11px] font-semibold text-slate-800 leading-snug">
                      {certLang === "mr"
                        ? "या दाखल्यातील कोणत्याही नोंदीत परस्पर बदल करू नये; केवळ अधिकृत अधिकाऱ्यामार्फतच दाखला निर्गमित केला जाईल. अनधिकृत बदल केल्यास दाखला रद्द ठरविला जाईल."
                        : "No alteration may be made in any entry of this certificate except by the authority issuing it. Any unauthorized change renders this certificate invalid."}
                    </div>

                    {/* 3-Column ID & Admission Grid */}
                    <div className="border-b border-slate-900 px-4 py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-1 text-xs font-bold text-slate-900">
                      <div className="space-y-1">
                        <div>
                          {certLang === "mr" ? "ज. रजि. क्र. :" : "GR. No. :"}{" "}
                          <span className="font-semibold">
                            {leavingData.registerNo.trim() || "—"}
                          </span>
                        </div>
                        <div>
                          {certLang === "mr" ? "सरल आयडी :" : "SARAL ID :"}{" "}
                          <span className="font-semibold">
                            {leavingData.saralId.trim() || "—"}
                          </span>
                        </div>
                        <div>
                          {certLang === "mr" ? "अपार आयडी :" : "APAAR ID :"}{" "}
                          <span className="font-semibold">
                            {leavingData.apaarId.trim() || "—"}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div>
                          {certLang === "mr"
                            ? "प्रवेश दिनांक :"
                            : "Admission Date :"}{" "}
                          <span className="font-semibold">
                            {formatDateDDMMYYYY(leavingData.admissionDate) || "—"}
                          </span>
                        </div>
                        <div>
                          {certLang === "mr"
                            ? "प्रवेश इयत्ता :"
                            : "Admission Class :"}{" "}
                          <span className="font-semibold">
                            {leavingData.admissionClass.trim() || "—"}
                          </span>
                        </div>
                        <div>
                          {certLang === "mr"
                            ? "मातृभाषा :"
                            : "Mother Tongue :"}{" "}
                          <span className="font-semibold">
                            {translateCertValue(
                              leavingData.motherTongue.trim(),
                              certLang
                            ) || "—"}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div>
                          {certLang === "mr"
                            ? "शैक्षणिक वर्ष :"
                            : "Educational Year :"}{" "}
                          <span className="font-semibold">
                            {leavingData.educationalYear.trim() || "—"}
                          </span>
                        </div>
                        <div>
                          {certLang === "mr"
                            ? "आधार कार्ड क्र. :"
                            : "Aadhar Card No :"}{" "}
                          <span className="font-semibold">
                            {leavingData.aadharNo.trim() || "—"}
                          </span>
                        </div>
                        <div>
                          {certLang === "mr" ? "PEN क्र. :" : "PEN No :"}{" "}
                          <span className="font-semibold">
                            {leavingData.penNo.trim() || "—"}
                          </span>
                        </div>
                      </div>

                      {leavingData.showOwNo && (
                        <div className="sm:col-span-3 pt-1 border-t border-slate-200">
                          {certLang === "mr" ? "जावक क्र. :" : "O.W. No. :"}{" "}
                          <span className="font-semibold">
                            {leavingData.owNo.trim() || "—"}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Numbered Leaving Certificate Table */}
                    <div className="flex-1 flex flex-col">
                      <table className="w-full h-full table-fixed border-collapse text-[13px]">
                        <colgroup>
                          <col style={{ width: "7%" }} />
                          <col style={{ width: "43%" }} />
                          <col style={{ width: "50%" }} />
                        </colgroup>
                        <tbody>
                          {[
                            {
                              label:
                                certLang === "mr"
                                  ? "विद्यार्थ्याचे पूर्ण नाव"
                                  : "Full Name of Student",
                              value: (
                                <>
                                  <span className="font-bold text-slate-950">
                                    {leavingData.studentName.trim() || "—"}
                                  </span>
                                  {leavingData.studentNameEnglish.trim() &&
                                  leavingData.studentNameEnglish.trim() !==
                                    leavingData.studentName.trim() ? (
                                    <span className="block text-[11px] font-medium text-slate-700">
                                      ({leavingData.studentNameEnglish.trim()})
                                    </span>
                                  ) : null}
                                </>
                              ),
                            },
                            {
                              label:
                                certLang === "mr" ? "आईचे नाव" : "Mother's Name",
                              value: leavingData.motherName.trim() || "—",
                            },
                            {
                              label: certLang === "mr" ? "धर्म" : "Religion",
                              value: leavingData.religion.trim() || "—",
                            },
                            {
                              label:
                                certLang === "mr"
                                  ? "जात - पोटजात"
                                  : "Caste - Sub Caste",
                              value: leavingData.casteSubCaste.trim() || "—",
                            },
                            {
                              label:
                                certLang === "mr" ? "राष्ट्रीयत्व" : "Nationality",
                              value:
                                translateCertValue(
                                  leavingData.nationality.trim(),
                                  certLang
                                ) || "—",
                            },
                            {
                              label:
                                certLang === "mr"
                                  ? "जन्मदिनांक (अंकी व अक्षरी)"
                                  : "Date of Birth (Numerical & in words)",
                              value: formatDateDDMMYYYY(leavingData.dob) ? (
                                <>
                                  <span>{formatDateDDMMYYYY(leavingData.dob)}</span>
                                  {formatDobInWords(leavingData.dob) ? (
                                    <span className="block text-[11px] font-medium text-slate-700">
                                      ({formatDobInWords(leavingData.dob)})
                                    </span>
                                  ) : null}
                                </>
                              ) : (
                                "—"
                              ),
                            },
                            {
                              label:
                                certLang === "mr" ? "जन्मस्थळ" : "Place of Birth",
                              value: leavingData.placeOfBirth.trim() || "—",
                            },
                            {
                              label:
                                certLang === "mr"
                                  ? "पूर्वीची शाळा व इयत्ता"
                                  : "Previous School Name & Class",
                              value:
                                leavingData.previousSchoolAndClass.trim() || "—",
                            },
                            {
                              label:
                                certLang === "mr"
                                  ? "शाळा सोडल्याचा दिनांक"
                                  : "School Leaving Date",
                              value:
                                formatDateDDMMYYYY(leavingData.dateOfLeaving) ||
                                "—",
                            },
                            {
                              label:
                                certLang === "mr"
                                  ? "अभ्यासातील प्रगती"
                                  : "Student's Progress",
                              value:
                                translateCertValue(
                                  leavingData.progress,
                                  certLang
                                ) || "—",
                            },
                            {
                              label:
                                certLang === "mr" ? "वर्तणूक" : "Student's Conduct",
                              value:
                                translateCertValue(leavingData.conduct, certLang) ||
                                "—",
                            },
                            {
                              label:
                                certLang === "mr"
                                  ? "कोणत्या इयत्तेत व केव्हापासून शिकत होता"
                                  : "Class in which studying & since when",
                              value:
                                [
                                  leavingData.studentClass.trim(),
                                  leavingData.sinceWhen.trim(),
                                ]
                                  .filter(Boolean)
                                  .join(" - ") || "—",
                            },
                            {
                              label:
                                certLang === "mr"
                                  ? "शाळा सोडण्याचे कारण"
                                  : "Reason for Leaving",
                              value:
                                leavingData.reason === "Other"
                                  ? leavingData.customReason.trim() ||
                                    translateCertValue("Other", certLang)
                                  : translateCertValue(
                                      leavingData.reason,
                                      certLang
                                    ),
                            },
                            {
                              label: certLang === "mr" ? "शेरा" : "Remarks",
                              value:
                                leavingData.remark === "Other"
                                  ? leavingData.customRemark.trim() ||
                                    translateCertValue("Other", certLang)
                                  : translateCertValue(
                                      leavingData.remark,
                                      certLang
                                    ),
                            },
                          ].map((row, idx) => (
                            <tr
                              key={idx}
                              className="border-b border-slate-900 even:bg-slate-50/60"
                            >
                              <td
                                style={{ textAlign: "center" }}
                                className="w-[7%] px-2 py-2.5 text-center font-bold text-slate-700 border-r border-slate-900 align-middle"
                              >
                                {idx + 1}
                              </td>
                              <td
                                style={{ textAlign: "left" }}
                                className="w-[41%] px-3.5 py-2.5 font-bold text-slate-950 border-r border-slate-900 align-middle text-left"
                              >
                                {row.label}
                              </td>
                              <td
                                style={{ textAlign: "left" }}
                                className="px-3.5 py-2.5 font-medium text-slate-900 align-middle text-left"
                              >
                                {row.value}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Certification Note & Signatures */}
                    <div>
                      <div className="px-4 py-3 text-center text-xs font-semibold text-slate-900 bg-slate-50/70 border-b border-slate-300">
                        {certLang === "mr"
                          ? "प्रमाणित करण्यात येते की, वरील सर्व माहिती शाळेच्या जनरल रजिस्टरमधील नोंदीनुसार खरी व बरोबर आहे."
                          : "Certified that the above information is in accordance with the School General Register."}
                      </div>

                      <div className="px-6 pt-14 pb-5 flex items-end justify-between gap-4 text-xs sm:text-sm font-bold text-slate-900">
                        <div>
                          {certLang === "mr" ? "दिनांक :" : "Date :"}{" "}
                          <span className="font-semibold">
                            {formatDateDDMMYYYY(leavingData.certificatePrintDate) ||
                              "—"}
                          </span>
                        </div>
                        <div className="text-center min-w-[110px]">
                          <div className="border-t border-slate-500 pt-1">
                            {certLang === "mr"
                              ? "वर्गशिक्षक / लिपिक"
                              : "Class Teacher / Clerk"}
                          </div>
                        </div>
                        <div className="text-center min-w-[150px]">
                          <div className="border-t border-slate-500 pt-1">
                            {certLang === "mr"
                              ? "मुख्याध्यापक"
                              : "Principal / Headmaster"}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
