import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import { showToast as toast } from "@/lib/custom-toast";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { uploadBlobToBunny } from "@/lib/bunnyStorage";
import { requirePdfProfileFields } from "@/utils/pdfProfileGuard";
import { getOptimalCanvasScale, tryDownloadServerPdf } from "@/utils/fastPdfHelper";
import { db } from "@/lib/firebase";
import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  getDoc,
  getDocs,
  setDoc,
} from "firebase/firestore";
import { TeacherHeader } from "@/components/teacher/TeacherHeader";
import { TeacherSidebar } from "@/components/teacher/TeacherSidebar";
import { ModulePaywall } from "@/components/teacher/ModulePaywall";
import { getUnifiedSchoolProfile, fetchUnifiedSchoolProfile } from "@/utils/schoolProfileHelper";
import {
  Users,
  Calendar,
  Clock,
  Plus,
  Trash2,
  Printer,
  FileText,
  Shield,
  UserCheck,
  X,
  Sparkles,
  Globe,
  Info,
  ClipboardList,
  CheckCircle2,
  ArrowRight,
  Edit2,
  Save,
  Download,
  Loader2,
  UserPlus,
  ArrowLeft,
  ChevronUp,
  ChevronDown,
  RotateCcw,
} from "lucide-react";

export const Route = createFileRoute("/teacher/meeting")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    committeeId?: string;
    meetingId?: string;
    tab?: "form" | "history" | "invitation";
    edit?: boolean;
  } => ({
    committeeId: search.committeeId as string | undefined,
    meetingId: search.meetingId as string | undefined,
    tab: search.tab as "form" | "history" | "invitation" | undefined,
    edit: search.edit === "true" || search.edit === true || undefined,
  }),
  component: TeacherMeetingPage,
});

interface Committee {
  id: string;
  name: string;
  description: string;
  icon: any;
  defaultMembers: { name: string; post: string; role: string }[];
}

const COMMITTEES: Committee[] = [
  {
    id: "smc",
    name: "शाळा व्यवस्थापन समिती (SMC)",
    description:
      "शाळेच्या दैनंदिन कामकाजावर आणि विकासावर नियंत्रण ठेवणारी समिती.",
    icon: Shield,
    defaultMembers: [],
  },
  {
    id: "safety",
    name: "विद्यार्थी सुरक्षा व भौतिक सुविधा विकास समिती",
    description:
      "विद्यार्थ्यांच्या सुरक्षिततेसाठी आणि शाळेतील पायाभूत सुविधांच्या विकासासाठी समिती.",
    icon: UserCheck,
    defaultMembers: [],
  },
  {
    id: "women",
    name: "महिला तक्रार निवारण समिती",
    description:
      "शाळेतील महिला शिक्षक व विद्यार्थिनींच्या तक्रारींचे निवारण करणारी समिती.",
    icon: Users,
    defaultMembers: [],
  },
  {
    id: "sakhi",
    name: "सखी सावित्री समिती",
    description:
      "मुलींच्या गळतीचे प्रमाण रोखणे, उपस्थिती वाढवणे आणि सक्षमीकरणासाठी समिती.",
    icon: Sparkles,
    defaultMembers: [],
  },
  {
    id: "eco",
    name: "इको क्लब (Eco Club)",
    description:
      "शाळेत पर्यावरण पूरक उपक्रम राबवून विद्यार्थ्यांमध्ये पर्यावरण जाणीव जागृती करणे.",
    icon: Globe,
    defaultMembers: [],
  },
  {
    id: "alumni",
    name: "माजी विद्यार्थी संघ",
    description:
      "शाळेच्या प्रगतीमध्ये आणि विकासामध्ये माजी विद्यार्थ्यांचे योगदान मिळवणे.",
    icon: ClipboardList,
    defaultMembers: [],
  },
];

const MOCK_NAMES = [
  // SMC
  "श्री. रमेश तांबे", "सौ. सुनीता पाटील", "श्री. संजय कदम", "सौ. विद्या जोशी", "श्री. अनिल गायकवाड", "सौ. मीना शेलार",
  // Safety
  "श्री. बाबासाहेब तुकाराम कोले", "सौ. पुनम नंदकुमार जाधव", "श्री. विशाल विष्णू खाडे", "सौ. कविता हरिभाऊ जाधव",
  "श्री. नारायण बाळकृष्ण जाधव", "सौ. आशाराणी प्रविण जाधव", "श्री. राजाराम सुखदेव हातेकर", "सौ. चित्राताई नारायण जाधव",
  "श्री. पांडुरंग दिनकर जाधव", "श्री. युवराज धोंडीराम जाधव", "श्री. मंगलसिंग भगवान जाधव", "श्री. शंकर वसंत कोकरे",
  "श्री. अमोल नारायण केंगार", "श्री. बाबासाहेब रामकिशन केंद्रे",
  // Women
  "सौ. पुनम जाधव", "सौ. आशा जाधव",
  // Sakhi Savitri
  "सौ. सुलोचना कदम", "सौ. संगीता कोळी", "कु. अनुष्का माने",
  // Eco Club
  "श्री. विशाल खाडे", "श्री. सचिन गुरव", "कु. वेदांत कदम", "कु. संस्कृती कदम",
  // Alumni
  "श्री. युवराज जाधव", "श्री. पांडुरंग जाधव", "सौ. स्वाती थोरात"
];

const cleanMeetingMembers = (meeting: any) => {
  if (!meeting) return null;
  return meeting;
};

const SAKHI_SAVITRI_DESIGNATIONS = [
  "शाळेचे मुख्याध्यापक",
  "शाळा व्यवस्थापन समिती अध्यक्ष",
  "ग्रामपंचायतीच्या महिला प्रतिनिधी",
  "महिला शिक्षक प्रतिनिधी",
  "शिक्षक प्रतिनिधी",
  "अंगणवाडी सेविका",
  "आरोग्य सेविका ",
  "आशा सेविका",
  "पोलीस पाटील ",
  "समुपदेशक ",
  "पालक प्रतिनिधी माता ",
  "पालक प्रतिनिधी पिता ",
  "विद्यार्थी प्रतिनिधी मुलगा",
  "विद्यार्थी प्रतिनिधी मुलगी",
  "ज्येष्ठ महिला शिक्षक ",
];

const SMC_DESIGNATIONS = [
  "पालक प्रतिनिधी",
  "स्थानिक प्राधिकरण प्रतिनिधी",
  "शिक्षक प्रतिनिधी",
  "शिक्षण तज्ज्ञ",
  "महिला आरक्षण",
  "मुख्याध्यापक",
  "महिला प्रतिनिधी",
  "विद्यार्थी प्रतिनिधी",
  "विद्यार्थिनी प्रतिनिधी",
];

const SAFETY_DESIGNATIONS = [
  "सरपंच",
  "नगरसेवक",
  "स्थानिक प्रा. प्रतिनिधी",
  "शिक्षक प्रतिनिधी",
  "स्थानिक शिक्षणतज्ज्ञ",
  "बालविकास तज्ज्ञ",
  "समुपदेशक",
  "आरोग्य सेविका",
  "आशा सेविका",
  "अंगणवाडी सेविका",
  "ग्रामसेवक",
  "पोलीस पाटील",
  "डॉक्टर",
  "वकील",
  "माजी विद्यार्थी",
  "पालक प्रतिनिधी",
  "व्यावसायिक क्षेत्रातील व्यक्ती",
  "मुख्याध्यापक",
  "प्रभारी मुख्याध्यापक",
  "केंद्र प्रमुख",
  "विस्तार अधिकारी",
]; const ALUMNI_DESIGNATIONS = [
  "माजी विद्यार्थी",
  "मुख्याध्यापक",
  "शिक्षक",
  "अध्यापक",
  "प्राचार्य प्रतिनिधी",
  "पालक प्रतिनिधी",
  "सेवानिवृत्त अधिकारी",
  "सेवानिवृत्त शिक्षक",
  "माजी विद्यार्थी संघ",
]; const ECO_CLUB_DESIGNATIONS = [
  "मुख्याध्यापक",
  "शिक्षक",
  "विद्यार्थी",
  "शाळा व्यवस्थापन समितीचे प्रतिनिधी",
  "ग्रामपंचायत सदस्य",
  "वन विभाग",
  "कृषी विभागाचे अधिकारी",
  "स्थानिक पर्यावरणप्रेमी",
  "स्वयंसेवी संस्थांचे प्रतिनिधी",
  "इको क्लब",
];

const WOMEN_COMPLAINT_DESIGNATIONS = [
  "वरिष्ठ महिला कर्मचारी",
  "वरिष्ठ महिला शिक्षिका",
  "शिक्षक",
  "कर्मचारी प्रतिनिधी",
  "सामाजिक कार्यकर्त्या",
  "महिला वकील",
  "महिला हक्क क्षेत्रातील अनुभवी व्यक्ती",
  "स्था. स्व. संस्था म. प्रतिनिधी",
  "महिला प्रतिनिधी",
  "महिला शिक्षिका",
  "अंगणवाडी सेविका",
  "आशा सेविका",
  "पोलिस पाटील",
  "मुख्याध्यापक",
];

const COMMITTEE_ROLES = [
  "अध्यक्ष",
  "उपाध्यक्ष",
  "सदस्य",
  "सदस्य सचिव",
  "सचिव",
];

const getCommitteeDesignations = (committeeId: string) => {
  switch (committeeId) {
    case "smc":
      return SMC_DESIGNATIONS;
    case "safety":
      return SAFETY_DESIGNATIONS;
    case "women":
      return WOMEN_COMPLAINT_DESIGNATIONS;
    case "sakhi":
      return SAKHI_SAVITRI_DESIGNATIONS;
    case "eco":
      return ECO_CLUB_DESIGNATIONS;
    case "alumni":
      return ALUMNI_DESIGNATIONS;
    default:
      return [];
  }
};

const ACADEMIC_MONTHS = [
  { id: "06", name: "जून", english: "June" },
  { id: "07", name: "जुलै", english: "July" },
  { id: "08", name: "ऑगस्ट", english: "August" },
  { id: "09", name: "सप्टेंबर", english: "September" },
  { id: "10", name: "ऑक्टोबर", english: "October" },
  { id: "11", name: "नोव्हेंबर", english: "November" },
  { id: "12", name: "डिसेंबर", english: "December" },
  { id: "01", name: "जानेवारी", english: "January" },
  { id: "02", name: "फेब्रुवारी", english: "February" },
  { id: "03", name: "मार्च", english: "March" },
  { id: "04", name: "एप्रिल", english: "April" },
  { id: "05", name: "मे", english: "May" }
];

const ALUMNI_MEETINGS = [
  { id: "sem1", name: "प्रथम सत्र बैठक", english: "First Semester" },
  { id: "sem2", name: "द्वितीय सत्र बैठक", english: "Second Semester" }
];

// Helper to format any date string into dd/mm/yyyy format
const formatDateToDDMMYYYY = (dateStr?: string | null, separator: string = "/"): string => {
  if (!dateStr) return "";
  const cleaned = String(dateStr).trim();
  if (!cleaned) return "";

  // Standard ISO format YYYY-MM-DD or YYYY/MM/DD
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(cleaned)) {
    const [yyyy, mm, dd] = cleaned.split(/[-/]/);
    return `${dd.padStart(2, "0")}${separator}${mm.padStart(2, "0")}${separator}${yyyy}`;
  }

  // Already separated by -, / or .
  if (/^\d{1,2}[-/.]\d{1,2}[-/.]\d{4}$/.test(cleaned)) {
    const parts = cleaned.split(/[-/.]/);
    const p1 = parseInt(parts[0], 10);
    const p2 = parseInt(parts[1], 10);
    const yyyy = parts[2];

    if (p1 > 12) {
      // p1 is DD, p2 is MM
      return `${parts[0].padStart(2, "0")}${separator}${parts[1].padStart(2, "0")}${separator}${yyyy}`;
    }
    if (p2 > 12) {
      // p2 is DD, p1 is MM (was MM/DD/YYYY) -> swap to DD/MM/YYYY
      return `${parts[1].padStart(2, "0")}${separator}${parts[0].padStart(2, "0")}${separator}${yyyy}`;
    }
    // If both <= 12, assume parts[0] is DD and parts[1] is MM
    return `${parts[0].padStart(2, "0")}${separator}${parts[1].padStart(2, "0")}${separator}${yyyy}`;
  }

  return cleaned;
};

// Helper to resolve Marathi month name from past meeting record, selectedMonth or meeting date
const getResolvedMonthName = (meeting?: any, monthKey?: string, dateVal?: string): string => {
  const mId = monthKey || meeting?.month;
  if (mId) {
    const foundAcademic = ACADEMIC_MONTHS.find(m => m.id === mId);
    if (foundAcademic) return foundAcademic.name;
    const foundAlumni = ALUMNI_MEETINGS.find(m => m.id === mId);
    if (foundAlumni) return foundAlumni.name;
  }
  const dateStr = dateVal || meeting?.date;
  if (dateStr) {
    const cleaned = String(dateStr).trim();
    if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(cleaned)) {
      const parts = cleaned.split(/[-/]/);
      const mm = parts[1].padStart(2, "0");
      const found = ACADEMIC_MONTHS.find(m => m.id === mm);
      if (found) return found.name;
    }
  }
  return "";
};

// Helper to format meeting time into clean Marathi format (e.g. "11:00" -> "सकाळी ११:०० वा.")
const formatMeetingTimeMarathi = (timeStr?: string | null): string => {
  if (!timeStr) return "सकाळी ११:०० वा.";
  const cleaned = String(timeStr).trim();
  if (!cleaned) return "सकाळी ११:०० वा.";

  // If already formatted with Marathi period markers or "वा.", return with "वा." ensured
  if (cleaned.includes("वा.") || cleaned.includes("सकाळी") || cleaned.includes("दुपारी") || cleaned.includes("संध्याकाळी") || cleaned.includes("रात्री")) {
    return cleaned.endsWith("वा.") ? cleaned : `${cleaned} वा.`;
  }

  // Handle standard 12-hour or 24-hour format (e.g., "11:00", "14:30", "02:30 PM")
  const ampmMatch = cleaned.match(/^(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)?$/i);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = ampmMatch[2];
    const ampm = ampmMatch[3]?.toUpperCase();

    if (ampm === "PM" && hours < 12) hours += 12;
    if (ampm === "AM" && hours === 12) hours = 0;

    let period = "सकाळी";
    if (hours >= 12 && hours < 16) {
      period = "दुपारी";
    } else if (hours >= 16 && hours < 20) {
      period = "संध्याकाळी";
    } else if (hours >= 20 || hours < 6) {
      period = "रात्री";
    }

    let displayHours = hours % 12;
    if (displayHours === 0) displayHours = 12;

    const toDevanagari = (num: number | string) =>
      String(num).replace(/[0-9]/g, (d) => "०१२३४५६७८९"[parseInt(d, 10)]);

    const formattedHours = toDevanagari(displayHours < 10 ? `०${displayHours}` : displayHours);
    const formattedMinutes = toDevanagari(minutes);

    return `${period} ${formattedHours}:${formattedMinutes} वा.`;
  }

  return `${cleaned} वा.`;
};

function TeacherMeetingPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const { lang } = useLanguage();
  const navigate = useNavigate({ from: Route.fullPath });
  const search = Route.useSearch();

  // Helper to dynamically calculate the current academic year based on current date
  const getCurrentAcademicYear = () => {
    const now = new Date();
    const realMonth = now.getMonth() + 1; // 1-12
    const realYear = now.getFullYear();
    let startYear = realYear;
    if (realMonth < 6) {
      startYear = realYear - 1;
    }
    const endYear = startYear + 1;

    const toMarathiDigits = (strOrNum: string | number) => {
      const marathiDigits: Record<string, string> = {
        "0": "०", "1": "१", "2": "२", "3": "३", "4": "४", "5": "५", "6": "६", "7": "७", "8": "८", "9": "९"
      };
      return strOrNum
        .toString()
        .split("")
        .map((d) => marathiDigits[d] || d)
        .join("");
    };

    const startStr = toMarathiDigits(startYear);
    const endStr = toMarathiDigits((endYear % 100).toString().padStart(2, "0"));
    return `${startStr}-${endStr}`;
  };

  // Helper to dynamically calculate the calendar year based on selected academic year and selected month
  const getCalendarYear = (academicYearStr: string, monthVal: string) => {
    if (!academicYearStr) return new Date().getFullYear();
    const marathiToEnglish: Record<string, string> = {
      "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9"
    };
    const englishYearStr = academicYearStr.split("").map(c => marathiToEnglish[c] || c).join("");
    const parts = englishYearStr.split("-");
    const startYear = parseInt(parts[0]);
    if (isNaN(startYear)) return new Date().getFullYear();

    if (monthVal === "sem1" || monthVal === "sem2") return startYear;

    const monthNum = parseInt(monthVal);
    if (monthNum >= 6 && monthNum <= 12) {
      return startYear;
    } else {
      return startYear + 1;
    }
  };

  // Helper to get the current month as a 2-digit string (e.g. "06", "01")
  const getCurrentMonth = () => {
    const now = new Date();
    const month = now.getMonth() + 1; // 1-12
    return month.toString().padStart(2, "0");
  };

  const currentMonth = getCurrentMonth();

  const teacherId = !authLoading
    ? (user?.uid || (profile as any)?.uid || (profile as any)?.id || "")
    : "";
  const udise = profile?.udise || "";

  useEffect(() => {
    if (!authLoading) {
      if (sessionStorage.getItem("is_super_admin")) {
        // Allow
      } else if (!user || profile?.role !== "teacher") {
        navigate({
          to: "/login",
          search: { redirect: "/teacher/meeting", role: "teacher" } as any,
        });
      }
    }
  }, [user, profile, authLoading, navigate]);

  // Sidebar committee selection (null by default to show card list first)
  const [selectedCommittee, setSelectedCommittee] = useState<Committee | null>(
    null,
  );

  // Tab control: 'form' or 'history'
  const [activeTab, setActiveTab] = useState<"form" | "history" | "invitation">("form");
  const [formStep, setFormStep] = useState<1 | 2>(1);

  // Form State
  const [schoolName, setSchoolName] = useState("");
  const [headmasterName, setHeadmasterName] = useState("");
  const [presidentName, setPresidentName] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [meetingTime, setMeetingTime] = useState("11:00");
  const [academicYear, setAcademicYear] = useState("");
  const [meetingNumber, setMeetingNumber] = useState("१");
  const [formMembers, setFormMembers] = useState<any[]>(
    Array.from({ length: 10 }, () => ({ name: "", post: "", role: "" })),
  );

  const ensureTenMembers = (members: any[] | undefined | null) => {
    const base = members && members.length > 0 ? members : [];
    const padding = Math.max(0, 10 - base.length);
    return [...base, ...Array.from({ length: padding }, () => ({ name: "", post: "", role: "" }))];
  };
  const [formResolutions, setFormResolutions] = useState<any[]>([]);
  const [committeeName, setCommitteeName] = useState("");
  const [formOutroText, setFormOutroText] = useState("ऐन वेळेस उपस्थित होणाऱ्या विषयांवर चर्चा करून समितीचे सचिव यांनी सभेत उपस्थित सर्व सदस्यांचे आभार व्यक्त केले व अध्यक्ष यांच्या संमतीने सभा संपन्न झाली असे घोषीत केले.");
  const [customIntroText, setCustomIntroText] = useState("");
  const [isIntroEdited, setIsIntroEdited] = useState(false);

  // Invitation letter state
  const [invitationTitle, setInvitationTitle] = useState("");
  const [invitationSubtitle, setInvitationSubtitle] = useState("सभेचे निमंत्रण पत्र तयार करा");
  const [invitationVillage, setInvitationVillage] = useState("");
  const [invitationTaluka, setInvitationTaluka] = useState("");
  const [invitationDistrict, setInvitationDistrict] = useState("");
  const [invitationOutwardNo, setInvitationOutwardNo] = useState("");
  const [invitationLetterDate, setInvitationLetterDate] = useState("");

  const [invitationMemberName, setInvitationMemberName] = useState("");
  const [invitationMemberPost, setInvitationMemberPost] = useState("");
  const [invitationDate, setInvitationDate] = useState("");
  const [invitationDay, setInvitationDay] = useState("");
  const [invitationTime, setInvitationTime] = useState("");
  const [invitationVenue, setInvitationVenue] = useState("");
  const [invitationSubject, setInvitationSubject] = useState("");

  const [invitationSalutation, setInvitationSalutation] = useState("महोदय / महोदया,");
  const [invitationBodyParagraph1, setInvitationBodyParagraph1] = useState("");
  const [invitationBodyParagraph2, setInvitationBodyParagraph2] = useState("शाळेच्या शैक्षणिक, प्रशासकीय तसेच सर्वांगीण विकासासंदर्भातील महत्त्वाच्या विषयांवर चर्चा करून आवश्यक निर्णय घेण्यासाठी आपल्या उपस्थितीची आवश्यकता आहे. तरी आपण खालील वेळेनुसार सभेस उपस्थित राहावे, ही नम्र विनंती.");

  const [invitationAgendaItems, setInvitationAgendaItems] = useState<string[]>([]);
  const [invitationFooterNote, setInvitationFooterNote] = useState("शाळेच्या सर्वांगीण विकासात आणि व्यवस्थापनात आपले योगदान अत्यंत मोलाचे आहे. तरी कृपया आपण या सभेस वेळेवर उपस्थित राहावे, ही नम्र विनंती.");
  const [invitationSignatoryTitle, setInvitationSignatoryTitle] = useState("मुख्याध्यापक / सचिव");
  const [invitationSignatoryOrg, setInvitationSignatoryOrg] = useState("");
  const [invitationSelectedMonth, setInvitationSelectedMonth] = useState("");

  const currentCommName = committeeName || selectedCommittee?.name || "शाळा व्यवस्थापन समिती (SMC)";

  // Reset all user-scoped state whenever the logged-in teacherId changes
  useEffect(() => {
    setSavedMeetings([]);
    setSelectedPastMeeting(null);
    setCachedCustomTemplates({});
    setHasSavedProfile(false);
    setSchoolName("");
    setHeadmasterName("");
    setPresidentName("");
    setInvitationVillage("");
    setInvitationTaluka("");
    setInvitationDistrict("");

    if (!teacherId) return;

    let active = true;
    const syncOwnerProfile = async () => {
      const uni = await fetchUnifiedSchoolProfile(teacherId);
      if (!active) return;

      const detectedSchool = profile?.schoolName || uni.schoolName || "";
      const detectedVillage = (profile as any)?.village || (profile as any)?.gaav || uni.address || (profile as any)?.address || "";
      const detectedTaluka = (profile as any)?.taluka || uni.taluka || "";
      const detectedDistrict = (profile as any)?.district || (profile as any)?.jilha || uni.jilha || uni.district || "";
      const detectedHeadmaster = (profile as any)?.headmaster || (profile as any)?.principalName || uni.headmaster || "";

      if (detectedSchool) setSchoolName((prev: string) => prev || detectedSchool);
      if (detectedHeadmaster) setHeadmasterName((prev: string) => prev || detectedHeadmaster);
      if (detectedVillage) setInvitationVillage((prev: string) => prev || detectedVillage);
      if (detectedTaluka) setInvitationTaluka((prev: string) => prev || detectedTaluka);
      if (detectedDistrict) setInvitationDistrict((prev: string) => prev || detectedDistrict);
    };

    syncOwnerProfile();
    return () => {
      active = false;
    };
  }, [teacherId]);

  // Auto-sync village, taluka, district, schoolName strictly for the current teacherId
  useEffect(() => {
    if (!teacherId) return;
    const uni = getUnifiedSchoolProfile(teacherId);
    const detectedSchool = profile?.schoolName || uni.schoolName || "";
    const detectedVillage = (profile as any)?.village || (profile as any)?.gaav || uni.address || (profile as any)?.address || "";
    const detectedTaluka = (profile as any)?.taluka || uni.taluka || "";
    const detectedDistrict = (profile as any)?.district || (profile as any)?.jilha || uni.jilha || uni.district || "";

    if (detectedSchool) setSchoolName((prev: string) => prev || detectedSchool);
    if (detectedVillage) setInvitationVillage((prev: string) => prev || detectedVillage);
    if (detectedTaluka) setInvitationTaluka((prev: string) => prev || detectedTaluka);
    if (detectedDistrict) setInvitationDistrict((prev: string) => prev || detectedDistrict);

    const handleProfileUpdate = () => {
      const updatedUni = getUnifiedSchoolProfile(teacherId);
      if (updatedUni.schoolName) setSchoolName(updatedUni.schoolName);
      if (updatedUni.address) setInvitationVillage(updatedUni.address);
      if (updatedUni.taluka) setInvitationTaluka(updatedUni.taluka);
      if (updatedUni.jilha || updatedUni.district) setInvitationDistrict(updatedUni.jilha || updatedUni.district);
    };

    window.addEventListener("schoolProfileUpdated", handleProfileUpdate);
    return () => window.removeEventListener("schoolProfileUpdated", handleProfileUpdate);
  }, [profile, teacherId]);

  useEffect(() => {
    if (currentCommName) {
      setInvitationTitle(`॥ ${currentCommName} सभा – निमंत्रण ॥`);
      setInvitationSubject(`${currentCommName} सभेस उपस्थित राहण्याबाबत.`);
      setInvitationBodyParagraph1(`आपणास अत्यंत आनंदाने व आदराने आमंत्रित करण्यात येते की, आपल्या शाळेच्या ${currentCommName} ची सभा खालील दिलेल्या वेळ व ठिकाणी आयोजित करण्यात आली आहे.`);
      setInvitationSignatoryOrg(currentCommName);
    }
  }, [currentCommName]);


  // Auto-generate introductory text if it hasn't been manually edited
  useEffect(() => {
    if (!isIntroEdited) {
      const formattedDate = meetingDate ? formatDateToDDMMYYYY(meetingDate, "/") : "________";
      const text = `आज दि. ${formattedDate} रोजी ${schoolName || "________"} येथे ${committeeName || selectedCommittee?.name || "________"} चे अध्यक्ष ${presidentName || formMembers.find((m: any) => m.role === "अध्यक्ष")?.name || "________"} यांच्या अध्यक्षतेखाली सभा घेण्यात आली. सदर सभेस खालील प्रमाणे सदस्य उपस्थित होते.`;
      setCustomIntroText(text);
    }
  }, [meetingDate, schoolName, committeeName, selectedCommittee, presidentName, formMembers, isIntroEdited]);

  // Saved Meetings List State
  const [savedMeetings, setSavedMeetings] = useState<any[]>([]);
  const [selectedPastMeeting, setSelectedPastMeeting] = useState<any | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [hasSavedProfile, setHasSavedProfile] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isGeneratingInvitationPdf, setIsGeneratingInvitationPdf] = useState(false);

  // Month, template loading, and cumulative resolution states
  const [selectedMonth, setSelectedMonth] = useState<string>("");
  const [loadingTemplate, setLoadingTemplate] = useState<boolean>(false);
  const [startResolutionNo, setStartResolutionNo] = useState<number>(1);

  // Custom template states for non-current months
  const [showCustomForm, setShowCustomForm] = useState<boolean>(false);
  const [savingCustomTemplate, setSavingCustomTemplate] = useState<boolean>(false);

  // Template cache states for instant loading
  const [cachedAdminTemplates, setCachedAdminTemplates] = useState<Record<string, any>>({});
  const [cachedCustomTemplates, setCachedCustomTemplates] = useState<Record<string, any>>({});
  const [isTemplatesLoading, setIsTemplatesLoading] = useState<boolean>(false);

  // Sync invitationSelectedMonth with invitationDate
  useEffect(() => {
    if (invitationDate) {
      const parts = invitationDate.split("-");
      if (parts.length === 3) {
        const monthStr = parts[1];
        if (invitationSelectedMonth !== monthStr) {
          setInvitationSelectedMonth(monthStr);
        }
      }
    }
  }, [invitationDate]);

  // Auto-fetch agenda items when selected month changes
  useEffect(() => {
    if (!invitationSelectedMonth || !selectedCommittee) {
      setInvitationAgendaItems([]);
      return;
    }
    // Do not fetch subjects for future months
    if (selectedCommittee?.id !== "alumni") {
      const currentIdx = ACADEMIC_MONTHS.findIndex(x => x.id === currentMonth);
      const mIdx = ACADEMIC_MONTHS.findIndex(x => x.id === invitationSelectedMonth);
      if (currentIdx !== -1 && mIdx > currentIdx) {
        setInvitationAgendaItems([]);
        return;
      }
    }
    const template = cachedAdminTemplates[invitationSelectedMonth];
    if (template?.subjects?.length > 0) {
      const subjects = template.subjects.map((s: any) => s.subject || "").filter((s: string) => s.trim());
      setInvitationAgendaItems(subjects);
    } else {
      setInvitationAgendaItems([]);
    }
  }, [invitationSelectedMonth, selectedCommittee, cachedAdminTemplates, currentMonth]);

  // Edit Mode States
  const isEditing = search.edit === true;
  const [editSchoolName, setEditSchoolName] = useState("");
  const [editHeadmasterName, setEditHeadmasterName] = useState("");
  const [editPresidentName, setEditPresidentName] = useState("");
  const [editMeetingDate, setEditMeetingDate] = useState("");
  const [editMeetingTime, setEditMeetingTime] = useState("11:00");
  const [editAcademicYear, setEditAcademicYear] = useState("");
  const [editMeetingNumber, setEditMeetingNumber] = useState("");
  const [editMembers, setEditMembers] = useState<any[]>(
    Array.from({ length: 10 }, () => ({ name: "", post: "", role: "" })),
  );
  const [editResolutions, setEditResolutions] = useState<any[]>([]);
  const [editCommitteeName, setEditCommitteeName] = useState("");
  const [editIntroText, setEditIntroText] = useState("");
  const [editOutroText, setEditOutroText] = useState("");

  // Sync search parameters to local states
  useEffect(() => {
    // 1. Sync selected committee
    if (search.committeeId) {
      if (selectedCommittee?.id !== search.committeeId) {
        const foundComm = COMMITTEES.find((c) => c.id === search.committeeId);
        if (foundComm) {
          setSelectedCommittee(foundComm);
        }
      }
    } else {
      if (selectedCommittee !== null) {
        setSelectedCommittee(null);
      }
    }

    // 2. Sync tab selection
    if (search.tab) {
      if (activeTab !== search.tab) {
        setActiveTab(search.tab);
      }
    } else {
      if (activeTab !== "form") {
        setActiveTab("form");
      }
    }

    // 3. Sync selected past meeting
    if (search.meetingId) {
      if (selectedPastMeeting?.id !== search.meetingId) {
        const foundMeeting = savedMeetings.find(
          (m) => m.id === search.meetingId,
        );
        if (foundMeeting) {
          setSelectedPastMeeting(foundMeeting);
        }
      }
    } else {
      if (selectedPastMeeting !== null) {
        setSelectedPastMeeting(null);
      }
    }
  }, [search.committeeId, search.meetingId, search.tab, savedMeetings]);

  // Prefill form with previous meeting details or default committee members strictly scoped to teacherId
  useEffect(() => {
    if (activeTab === "form" && selectedCommittee && teacherId) {
      setAcademicYear(getCurrentAcademicYear());

      let active = true;
      const loadProfile = async () => {
        try {
          const uni = getUnifiedSchoolProfile(teacherId);
          const ownerSchoolFallback = profile?.schoolName || uni.schoolName || "";
          const ownerHeadmasterFallback =
            (profile as any)?.headmaster ||
            (profile as any)?.principalName ||
            uni.headmaster ||
            profile?.fullName ||
            "";

          const profileDoc = await getDoc(
            doc(db, "teacher_committee_profiles", `${teacherId}_${selectedCommittee.id}`)
          );
          if (!active) return;

          if (profileDoc.exists()) {
            const data = profileDoc.data();
            if (!data.teacherId || data.teacherId === teacherId) {
              setSchoolName(data.schoolName || ownerSchoolFallback);
              setHeadmasterName(data.headmasterName || ownerHeadmasterFallback);
              setPresidentName(data.presidentName || "");
              setCommitteeName(data.committeeName || selectedCommittee.name);
              setFormMembers(ensureTenMembers(data.formMembers));
              setHasSavedProfile(true);
              setFormStep(2);

              if (savedMeetings.length > 0) {
                const prevMeeting = savedMeetings[0];
                const prevNum = parseInt(prevMeeting.meetingNumber || "");
                if (!isNaN(prevNum)) {
                  setMeetingNumber((prevNum + 1).toString());
                } else {
                  setMeetingNumber("");
                }
              } else {
                setMeetingNumber("१");
              }
              return;
            }
          }

          if (savedMeetings.length > 0) {
            const prevMeeting = savedMeetings[0];

            setSchoolName(prevMeeting.schoolName || ownerSchoolFallback);
            setHeadmasterName(prevMeeting.headmasterName || ownerHeadmasterFallback);
            setPresidentName(prevMeeting.presidentName || "");
            setCommitteeName(prevMeeting.committeeName || selectedCommittee.name);

            const prevNum = parseInt(prevMeeting.meetingNumber || "");
            if (!isNaN(prevNum)) {
              setMeetingNumber((prevNum + 1).toString());
            } else {
              setMeetingNumber("");
            }

            setFormMembers(
              ensureTenMembers(
                prevMeeting.members && prevMeeting.members.length > 0
                  ? JSON.parse(JSON.stringify(prevMeeting.members))
                  : []
              )
            );
            setHasSavedProfile(true);
            setFormStep(2);
          } else {
            setHasSavedProfile(false);
            setSchoolName(ownerSchoolFallback);
            setHeadmasterName(ownerHeadmasterFallback);
            setPresidentName("");
            setMeetingNumber("१");
            setFormMembers(
              ensureTenMembers(
                selectedCommittee.defaultMembers && selectedCommittee.defaultMembers.length > 0
                  ? JSON.parse(JSON.stringify(selectedCommittee.defaultMembers))
                  : []
              )
            );
            setCommitteeName(selectedCommittee.name);
            setFormStep(1);
          }
        } catch (error) {
          console.error("Error loading committee profile / previous meeting:", error);
        }
      };

      loadProfile();

      setMeetingDate("");
      setFormResolutions([]);
      setSelectedMonth("");
      setStartResolutionNo(1);
      setMeetingNumber("१");
      return () => {
        active = false;
      };
    } else if (!selectedCommittee) {
      setFormMembers(Array.from({ length: 10 }, () => ({ name: "", post: "", role: "" })));
      setFormResolutions([]);
      setCommitteeName("");
      setSelectedMonth("");
      setStartResolutionNo(1);
      setFormStep(1);
    }
  }, [activeTab, selectedCommittee?.id, savedMeetings.length, profile, teacherId]);

  // Sync saved meetings from Firestore strictly for the logged-in teacherId
  useEffect(() => {
    if (!selectedCommittee || !teacherId) {
      setSavedMeetings([]);
      return;
    }
    const q = query(
      collection(db, "monthly_meetings"),
      where("teacherId", "==", teacherId),
      where("committeeId", "==", selectedCommittee.id),
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs
        .map((doc) => {
          const meeting = {
            id: doc.id,
            ...doc.data(),
          } as any;
          return cleanMeetingMembers(meeting);
        })
        .filter((m: any) => m && m.teacherId === teacherId) as any[];

      // Sort meetings in memory by createdAt descending to avoid composite index requirement
      data.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });

      setSavedMeetings(data);
    });

    return () => unsubscribe();
  }, [selectedCommittee?.id, teacherId]);

  // Cache all templates (admin and teacher custom) for the selected committee strictly for teacherId
  useEffect(() => {
    if (!selectedCommittee || !teacherId) {
      setCachedAdminTemplates({});
      setCachedCustomTemplates({});
      return;
    }

    let active = true;
    const cacheAllTemplates = async () => {
      setIsTemplatesLoading(true);
      try {
        // 1. Fetch and cache admin meeting templates (shared global templates)
        const adminQ = query(
          collection(db, "meeting_templates"),
          where("committeeId", "==", selectedCommittee.id)
        );
        const adminSnapshot = await getDocs(adminQ);
        if (!active) return;
        const adminMap: Record<string, any> = {};
        adminSnapshot.docs.forEach((doc) => {
          const data = doc.data();
          adminMap[data.month] = { id: doc.id, ...data };
        });
        setCachedAdminTemplates(adminMap);

        // 2. Fetch and cache teacher custom templates strictly for this teacherId
        const customQ = query(
          collection(db, "teacher_custom_templates"),
          where("teacherId", "==", teacherId),
          where("committeeId", "==", selectedCommittee.id)
        );
        const customSnapshot = await getDocs(customQ);
        if (!active) return;
        const customMap: Record<string, any> = {};
        customSnapshot.docs.forEach((doc) => {
          const data = doc.data();
          if (data.teacherId === teacherId) {
            customMap[data.month] = { id: doc.id, ...data };
          }
        });
        setCachedCustomTemplates(customMap);
      } catch (err) {
        console.error("Error caching meeting templates:", err);
      } finally {
        if (active) setIsTemplatesLoading(false);
      }
    };

    cacheAllTemplates();
    return () => {
      active = false;
    };
  }, [selectedCommittee?.id, teacherId]);

  // Switch committee
  useEffect(() => {
    if (!selectedCommittee) return;
    setSelectedPastMeeting(null);
    setIsIntroEdited(false);
  }, [selectedCommittee]);

  // Sync edit states when entering edit mode or selecting a past meeting
  useEffect(() => {
    if (selectedPastMeeting && isEditing) {
      setEditSchoolName(selectedPastMeeting.schoolName || "");
      setEditHeadmasterName(selectedPastMeeting.headmasterName || "");
      setEditPresidentName(selectedPastMeeting.presidentName || "");
      setEditMeetingDate(selectedPastMeeting.date || "");
      setEditMeetingTime(selectedPastMeeting.time || "11:00");
      setEditAcademicYear(selectedPastMeeting.academicYear || "२०२५-२६");
      setEditMeetingNumber(selectedPastMeeting.meetingNumber || "");
      setEditMembers(
        selectedPastMeeting.members && selectedPastMeeting.members.length > 0
          ? JSON.parse(JSON.stringify(selectedPastMeeting.members))
          : []
      );
      setEditResolutions(selectedPastMeeting.resolutions || []);
      setEditCommitteeName(selectedPastMeeting.committeeName || "");

      const formattedDate = selectedPastMeeting.date
        ? formatDateToDDMMYYYY(selectedPastMeeting.date, "/")
        : "________";
      const defaultIntro =
        selectedPastMeeting.introText ||
        `आज दि. ${formattedDate} रोजी ${selectedPastMeeting.schoolName || "________"} येथे ${selectedPastMeeting.committeeName || "________"} चे अध्यक्ष ${selectedPastMeeting.presidentName || "________"} यांच्या अध्यक्षतेखाली सभा घेण्यात आली. सदर सभेस खालील प्रमाणे सदस्य उपस्थित होते.`;
      setEditIntroText(defaultIntro);

      const defaultOutro =
        selectedPastMeeting.outroText ||
        "ऐन वेळेस उपस्थित होणाऱ्या विषयांवर चर्चा करून समितीचे सचिव यांनी सभेत उपस्थित सर्व सदस्यांचे आभार व्यक्त केले व अध्यक्ष यांच्या संमतीने सभा संपन्न झाली असे घोषीत केले.";
      setEditOutroText(defaultOutro);
    }
  }, [selectedPastMeeting, isEditing]);

  // Members edit action handlers
  const handleAddMemberRow = () => {
    setEditMembers([
      ...editMembers,
      { name: "", post: "", role: "" },
    ]);
  };

  const handleUpdateMemberField = (
    index: number,
    field: string,
    value: string,
  ) => {
    const updated = [...editMembers];
    updated[index] = { ...updated[index], [field]: value };
    setEditMembers(updated);
  };

  const handleRemoveMemberRow = (index: number) => {
    const updated = editMembers.filter((_, i) => i !== index);
    setEditMembers(updated);
  };

  // Resolutions edit action handlers
  const handleAddResolutionRow = () => {
    const nextSubjectNo = editResolutions.length + 1;
    const currentMaxNo =
      editResolutions.length > 0
        ? Math.max(...editResolutions.map((r) => Number(r.resolutionNo) || 0))
        : 34;
    const nextResolutionNo = currentMaxNo + 1;

    setEditResolutions([
      ...editResolutions,
      {
        subjectNo: nextSubjectNo,
        resolutionNo: nextResolutionNo,
        subject: "",
        discussion: "",
        resolution: "",
        remark: "",
        proposer: "",
        seconder: "",
        statusText: "ठराव सर्वानुमते मंजूर करण्यात आला.",
      },
    ]);
  };

  const handleUpdateResolutionField = (
    index: number,
    field: string,
    value: any,
  ) => {
    const updated = [...editResolutions];
    updated[index] = { ...updated[index], [field]: value };
    setEditResolutions(updated);
  };

  const handleRemoveResolutionRow = (index: number) => {
    const updated = editResolutions
      .filter((_, i) => i !== index)
      .map((res, i) => ({
        ...res,
        subjectNo: i + 1,
      }));
    setEditResolutions(updated);
  };

  // formMembers edit action handlers
  const handleAddFormMemberRow = () => {
    setFormMembers([
      ...formMembers,
      { name: "", post: "", role: "" },
    ]);
  };

  const handleUpdateFormMemberField = (
    index: number,
    field: string,
    value: any,
  ) => {
    setFormMembers((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleRemoveFormMemberRow = (index: number) => {
    const updated = formMembers.filter((_: any, i: number) => i !== index);
    setFormMembers(updated);
  };

  const handleSaveCommitteeProfile = async () => {
    if (!selectedCommittee || !teacherId) {
      toast.error("कृपया पुन्हा लॉगिन करा.");
      return;
    }
    setIsSavingProfile(true);
    try {
      await setDoc(doc(db, "teacher_committee_profiles", `${teacherId}_${selectedCommittee.id}`), {
        teacherId,
        teacherEmail: user?.email || profile?.email || "",
        udise,
        committeeId: selectedCommittee.id,
        schoolName,
        headmasterName,
        presidentName,
        committeeName,
        formMembers,
        updatedAt: new Date().toISOString()
      });
      setHasSavedProfile(true);
      toast.success("समितीची माहिती कायमस्वरूपी सेव्ह करण्यात आली!");
    } catch (error) {
      console.error("Error saving committee profile:", error);
      toast.error("समिती माहिती सेव्ह करताना त्रुटी आली.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  // formResolutions edit action handlers
  const handleAddFormResolutionRow = () => {
    const nextSubjectNo = formResolutions.length + 1;
    let nextResolutionNo = startResolutionNo + formResolutions.length;

    if (formResolutions.length > 0) {
      const maxResNo = Math.max(
        ...formResolutions.map((r: any) => Number(r.resolutionNo) || 0)
      );
      if (maxResNo >= nextResolutionNo) {
        nextResolutionNo = maxResNo + 1;
      }
    }

    setFormResolutions([
      ...formResolutions,
      {
        subjectNo: nextSubjectNo,
        resolutionNo: nextResolutionNo,
        subject: "",
        discussion: "",
        resolution: "",
        remark: "",
        proposer: "",
        seconder: "",
        statusText: "ठराव सर्वानुमते मंजूर करण्यात आला.",
      },
    ]);
  };

  const handleUpdateFormResolutionField = (
    index: number,
    field: string,
    value: any,
  ) => {
    const updated = [...formResolutions];
    updated[index] = { ...updated[index], [field]: value };
    setFormResolutions(updated);
  };

  // Calculate dynamic start resolution number based on preceding months' active custom templates (or admin fallback)
  const getCalculatedStartResolutionNo = (
    commId: string,
    monthStr: string,
    customMap = cachedCustomTemplates,
    adminMap = cachedAdminTemplates
  ): number => {
    const monthsList =
      commId === "alumni"
        ? ["sem1", "sem2"]
        : ["06", "07", "08", "09", "10", "11", "12", "01", "02", "03", "04", "05"];
    const targetIdx = monthsList.indexOf(monthStr);
    if (targetIdx <= 0) return 1;

    const preceding = monthsList.slice(0, targetIdx);
    const totalPreceding = preceding.reduce((sum, m) => {
      // 1. If teacher has a custom template (e.g. deleted/edited subjects) for month m, use its active count
      if (customMap[m]?.subjects && Array.isArray(customMap[m].subjects)) {
        return sum + customMap[m].subjects.length;
      }
      // 2. Fallback to admin template subjects count
      const adminSubs = adminMap[m]?.subjects || [];
      return sum + adminSubs.length;
    }, 0);

    return 1 + totalPreceding;
  };

  // Persist teacher's custom template for a specific month to Firestore and in-memory cache
  const persistCustomTemplateForMonth = async (
    commId: string,
    monthStr: string,
    subjectsList: any[],
    customOutro?: string
  ) => {
    if (!commId || !monthStr || !teacherId) return;
    try {
      const q = query(
        collection(db, "teacher_custom_templates"),
        where("teacherId", "==", teacherId),
        where("committeeId", "==", commId),
        where("month", "==", monthStr)
      );
      const snapshot = await getDocs(q);

      const templateData: any = {
        teacherId,
        udise,
        committeeId: commId,
        month: monthStr,
        academicYear: academicYear || getCurrentAcademicYear(),
        subjects: subjectsList.map((r: any, idx: number) => ({
          subjectNo: r.subjectNo || idx + 1,
          resolutionNo: r.resolutionNo,
          subject: r.subject || "",
          discussion: r.discussion || "",
          resolution: r.resolution || "",
          remark: r.remark || "",
          proposer: r.proposer || "",
          seconder: r.seconder || "",
          statusText: r.statusText || "ठराव सर्वानुमते मंजूर करण्यात आला.",
        })),
        outroText: customOutro || formOutroText,
        updatedAt: new Date().toISOString(),
      };

      if (snapshot.docs.length > 0) {
        await updateDoc(doc(db, "teacher_custom_templates", snapshot.docs[0].id), templateData);
        setCachedCustomTemplates((prev) => ({
          ...prev,
          [monthStr]: { id: snapshot.docs[0].id, ...templateData },
        }));
      } else {
        const newDocRef = await addDoc(collection(db, "teacher_custom_templates"), {
          ...templateData,
          createdAt: new Date().toISOString(),
        });
        setCachedCustomTemplates((prev) => ({
          ...prev,
          [monthStr]: { id: newDocRef.id, ...templateData, createdAt: new Date().toISOString() },
        }));
      }
    } catch (err: any) {
      console.error("Error persisting custom template for month:", err);
    }
  };

  // Restore default admin template for current month
  const handleRestoreAdminTemplate = async () => {
    if (!selectedCommittee || !selectedMonth || !teacherId) return;
    if (!window.confirm("तुम्हाला या महिन्याचे मूळ ॲडमिन विषय व ठराव रिस्टोअर करायचे आहेत का?")) {
      return;
    }
    try {
      const q = query(
        collection(db, "teacher_custom_templates"),
        where("teacherId", "==", teacherId),
        where("committeeId", "==", selectedCommittee.id),
        where("month", "==", selectedMonth)
      );
      const snapshot = await getDocs(q);
      for (const d of snapshot.docs) {
        await deleteDoc(doc(db, "teacher_custom_templates", d.id));
      }

      setCachedCustomTemplates((prev) => {
        const copy = { ...prev };
        delete copy[selectedMonth];
        return copy;
      });

      // Reload admin template for this month with fresh calculations
      loadMeetingTemplate(selectedCommittee.id, selectedMonth, true);
      toast.success("मूळ ॲडमिन विषय यशस्वीरीत्या रिस्टोअर केले गेले!");
    } catch (err: any) {
      console.error("Error restoring admin template:", err);
      toast.error("मूळ विषय रिस्टोअर करताना त्रुटी आली!");
    }
  };

  const handleRemoveFormResolutionRow = async (index: number) => {
    const updated = formResolutions
      .filter((_, i) => i !== index)
      .map((res, i) => ({
        ...res,
        subjectNo: i + 1,
        resolutionNo: startResolutionNo + i,
      }));
    setFormResolutions(updated);

    // Auto-save this updated template for this teacher and academic year
    if (selectedCommittee && selectedMonth) {
      await persistCustomTemplateForMonth(selectedCommittee.id, selectedMonth, updated);
      toast.success("विषय व ठराव काढून जतन केला. पुढील महिन्यांचे क्रमांक आपोआप ॲडजस्ट झाले आहेत.");
    }
  };

  const moveFormMember = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < formMembers.length) {
      const updated = [...formMembers];
      const temp = updated[index];
      updated[index] = updated[targetIndex];
      updated[targetIndex] = temp;
      setFormMembers(updated);
    }
  };

  const moveEditMember = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < editMembers.length) {
      const updated = [...editMembers];
      const temp = updated[index];
      updated[index] = updated[targetIndex];
      updated[targetIndex] = temp;
      setEditMembers(updated);
    }
  };

  const moveFormResolution = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < formResolutions.length) {
      const updated = [...formResolutions];
      const temp = updated[index];
      updated[index] = updated[targetIndex];
      updated[targetIndex] = temp;

      updated.forEach((res, i) => {
        res.subjectNo = i + 1;
        res.resolutionNo = startResolutionNo + i;
      });

      setFormResolutions(updated);
      if (selectedCommittee && selectedMonth) {
        persistCustomTemplateForMonth(selectedCommittee.id, selectedMonth, updated);
      }
    }
  };

  const moveEditResolution = (index: number, direction: "up" | "down") => {
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < editResolutions.length) {
      const updated = [...editResolutions];
      const temp = updated[index];
      updated[index] = updated[targetIndex];
      updated[targetIndex] = temp;

      const startResNo = editResolutions.length > 0
        ? Math.min(...editResolutions.map((r) => Number(r.resolutionNo) || 0))
        : 1;

      updated.forEach((res, i) => {
        res.subjectNo = i + 1;
        res.resolutionNo = startResNo + i;
      });

      setEditResolutions(updated);
    }
  };

  const loadMeetingTemplate = (commId: string, monthStr: string, force = false) => {
    if (!commId || !monthStr) return;
    setLoadingTemplate(true);
    try {
      // Calculate cumulative start resolution from custom/admin templates cache
      const calculatedStartNo = getCalculatedStartResolutionNo(commId, monthStr);
      setStartResolutionNo(calculatedStartNo);

      // Check if custom template exists for this month first
      const customDoc = cachedCustomTemplates[monthStr];
      if (customDoc && customDoc.subjects && customDoc.subjects.length > 0) {
        const dynamicOutro =
          customDoc.outroText ||
          cachedAdminTemplates[monthStr]?.outroText ||
          "ऐन वेळेस उपस्थित होणाऱ्या विषयांवर चर्चा करून समितीचे सचिव यांनी सभेत उपस्थित सर्व सदस्यांचे आभार व्यक्त केले व अध्यक्ष यांच्या संमतीने सभा संपन्न झाली असे घोषीत केले.";
        setFormOutroText(dynamicOutro);
        setFormResolutions(
          customDoc.subjects.map((item: any, idx: number) => ({
            subjectNo: idx + 1,
            resolutionNo: calculatedStartNo + idx,
            subject: item.subject || "",
            discussion: item.discussion || "",
            resolution: item.resolution || "",
            remark: item.remark || "",
            proposer: item.proposer || "",
            seconder: item.seconder || "",
            statusText: item.statusText || "ठराव सर्वानुमते मंजूर करण्यात आला.",
          }))
        );
        if (force) {
          toast.success("या महिन्याचे विषय व ठराव यशस्वीरित्या लोड केले गेले!");
        }
        setLoadingTemplate(false);
        return;
      }

      // Find the specific template document in the cache
      const matchedDoc = cachedAdminTemplates[monthStr];
      const dynamicOutro = matchedDoc?.outroText || "ऐन वेळेस उपस्थित होणाऱ्या विषयांवर चर्चा करून समितीचे सचिव यांनी सभेत उपस्थित सर्व सदस्यांचे आभार व्यक्त केले व अध्यक्ष यांच्या संमतीने सभा संपन्न झाली असे घोषीत केले.";
      setFormOutroText(dynamicOutro);

      // Now set form resolutions from template subjects mapped with correct subjectNo and resolutionNo
      const currentTemplateSubjects = matchedDoc?.subjects || [];
      const formattedSubjects = currentTemplateSubjects.map((item: any, idx: number) => ({
        subjectNo: idx + 1,
        resolutionNo: calculatedStartNo + idx,
        subject: item.subject || "",
        discussion: item.discussion || "",
        resolution: item.resolution || "",
        remark: item.remark || "",
        proposer: item.proposer || "",
        seconder: item.seconder || "",
        statusText: item.statusText || "ठराव सर्वानुमते मंजूर करण्यात आला.",
      }));

      if (formattedSubjects.length > 0) {
        const hasEnteredData = formResolutions.some(
          (res: any) => res.subject || res.discussion || res.resolution
        );
        if (force || !hasEnteredData) {
          setFormResolutions(formattedSubjects);
          if (force) {
            toast.success("या महिन्याचे विषय व ठराव यशस्वीरित्या लोड केले गेले!");
          }
        } else {
          if (
            window.confirm(
              "या महिन्याचे पूर्व-निर्धारित विषय व ठराव आढळले आहेत. ते फॉर्ममध्ये लोड करायचे का? (याने तुमचे सध्याचे विषय आणि ठराव बदलले जातील)"
            )
          ) {
            setFormResolutions(formattedSubjects);
            toast.success("पूर्व-निर्धारित विषय व ठराव यशस्वीरित्या लोड केले गेले!");
          }
        }
      } else {
        if (force) {
          toast.info("या महिन्यासाठी कोणतेही पूर्व-निर्धारित विषय आढळले नाहीत.");
        }
      }
    } catch (err: any) {
      console.error("Error loading templates: ", err);
      toast.error("टेम्पलेट लोड करताना त्रुटी आली!");
    } finally {
      setLoadingTemplate(false);
    }
  };

  // Save teacher's custom template for non-current months (stored separately from admin templates)
  const saveTeacherCustomTemplate = async () => {
    if (!selectedCommittee || !selectedMonth) return;
    setSavingCustomTemplate(true);
    try {
      await persistCustomTemplateForMonth(selectedCommittee.id, selectedMonth, formResolutions);
      toast.success("तुमचे विषय आणि ठराव यशस्वीरीत्या जतन केले गेले!");
    } catch (err: any) {
      console.error("Error saving custom template:", err);
      toast.error("विषय आणि ठराव जतन करताना त्रुटी आली!");
    } finally {
      setSavingCustomTemplate(false);
    }
  };

  // Load teacher's custom template for non-current months
  const loadTeacherCustomTemplate = (commId: string, monthStr: string): boolean => {
    setFormStep(2);
    try {
      // First, calculate cumulative start resolution number dynamically from active templates
      const calculatedStartNo = getCalculatedStartResolutionNo(commId, monthStr);
      setStartResolutionNo(calculatedStartNo);

      // Fetch the outroText from cached admin templates
      const matchedAdminDoc = cachedAdminTemplates[monthStr];
      const fallbackOutroText = matchedAdminDoc?.outroText || "ऐन वेळेस उपस्थित होणाऱ्या विषयांवर चर्चा करून समितीचे सचिव यांनी सभेत उपस्थित सर्व सदस्यांचे आभार व्यक्त केले व अध्यक्ष यांच्या संमतीने सभा संपन्न झाली असे घोषीत केले.";

      // Load custom template from in-memory cache
      const customDoc = cachedCustomTemplates[monthStr];

      if (customDoc) {
        const subjects = customDoc.subjects || [];
        if (customDoc.outroText) {
          setFormOutroText(customDoc.outroText);
        } else {
          setFormOutroText(fallbackOutroText);
        }
        if (subjects.length > 0) {
          setFormResolutions(subjects.map((item: any, idx: number) => ({
            subjectNo: item.subjectNo || idx + 1,
            resolutionNo: calculatedStartNo + idx, // Dynamically re-aligned!
            subject: item.subject || "",
            discussion: item.discussion || "",
            resolution: item.resolution || "",
            remark: item.remark || "",
            proposer: item.proposer || "",
            seconder: item.seconder || "",
            statusText: item.statusText || "ठराव सर्वानुमते मंजूर करण्यात आला.",
          })));
          setShowCustomForm(true);
          toast.success("तुमचे जतन केलेले विषय आणि ठराव लोड केले गेले!");
          return true;
        }
      } else {
        setFormOutroText(fallbackOutroText);
      }
      return false;
    } catch (err) {
      console.error("Error loading custom template:", err);
      return false;
    }
  };

  const handleMonthChange = (monthVal: string) => {
    setSelectedMonth(monthVal);

    // Automatically select the current academic year
    const autoAcademicYear = getCurrentAcademicYear();
    setAcademicYear(autoAcademicYear);

    // Calculate calendar year and set meeting date to 1st of that month, so calendar view shifts
    if (monthVal) {
      const calYear = getCalendarYear(autoAcademicYear, monthVal);
      if (monthVal !== "sem1" && monthVal !== "sem2") {
        setMeetingDate(`${calYear}-${monthVal}-01`);
      } else {
        setMeetingDate("");
      }
    }

    setShowCustomForm(false);
    if (selectedCommittee && monthVal) {
      const hasCustom = loadTeacherCustomTemplate(selectedCommittee.id, monthVal);
      if (!hasCustom) {
        loadMeetingTemplate(selectedCommittee.id, monthVal, true);
      }
    }
  };

  const handleDateChange = (dateVal: string) => {
    setMeetingDate(dateVal);
    if (dateVal) {
      const parts = dateVal.split("-");
      if (parts.length === 3) {
        const monthStr = parts[1]; // "01" to "12"
        if (monthStr !== selectedMonth) {
          setSelectedMonth(monthStr);
          if (selectedCommittee) {
            setShowCustomForm(false);
            const hasCustom = loadTeacherCustomTemplate(selectedCommittee.id, monthStr);
            if (!hasCustom) {
              loadMeetingTemplate(selectedCommittee.id, monthStr, true);
            }
          }
        }
      }
    }
  };

  // Submit/Save Form to Firestore
  const handleSaveMeeting = async () => {
    if (!selectedCommittee) return;
    if (!teacherId) {
      toast.error("कृपया पुन्हा लॉगिन करा.");
      return;
    }
    if (!schoolName) {
      toast.error("कृपया शाळेचे नाव प्रविष्ट करा!");
      return;
    }
    if (!headmasterName) {
      toast.error("कृपया मुख्याध्यापकांचे नाव प्रविष्ट करा!");
      return;
    }

    setIsSubmitting(true);
    try {
      const formattedDate = meetingDate
        ? formatDateToDDMMYYYY(meetingDate, "/")
        : "________";
      const defaultIntroText = `आज दि. ${formattedDate} रोजी ${schoolName || "________"} येथे ${committeeName || selectedCommittee.name || "________"} चे अध्यक्ष ${presidentName || formMembers.find((m: any) => m.role === "अध्यक्ष")?.name || "" || "________"} यांच्या अध्यक्षतेखाली सभा घेण्यात आली. सदर सभेस खालील प्रमाणे सदस्य उपस्थित होते.`;

      const meetingData = {
        teacherId,
        teacherEmail: user?.email || profile?.email || "",
        committeeId: selectedCommittee.id,
        committeeName: committeeName || selectedCommittee.name,
        schoolName,
        headmasterName,
        presidentName:
          presidentName ||
          formMembers.find((m: any) => m.role === "अध्यक्ष")?.name ||
          "",
        date: meetingDate,
        time: meetingTime || "11:00",
        academicYear,
        meetingNumber,
        createdAt: new Date().toISOString(),
        udise,
        members: formMembers,
        resolutions: formResolutions,
        introText: customIntroText || defaultIntroText,
        outroText: formOutroText,
      };

      const docRef = await addDoc(
        collection(db, "monthly_meetings"),
        meetingData,
      );

      toast.success("बैठक नोंद यशस्वीरित्या जतन केली गेली!");
      // Update local state directly to prevent split-second flash
      setSelectedPastMeeting({ id: docRef.id, ...meetingData });
      // Update URL query parameters
      navigate({
        search: (prev) => ({
          ...prev,
          tab: "history",
          meetingId: docRef.id,
          edit: undefined,
        }),
      });
    } catch (e: any) {
      console.error(e);
      toast.error("माहिती जतन करण्यात अडचण आली!");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Update existing meeting record in Firestore
  const handleUpdateMeetingRecord = async () => {
    if (!selectedPastMeeting || !teacherId) return;
    if (selectedPastMeeting.teacherId && selectedPastMeeting.teacherId !== teacherId) {
      toast.error("हा अहवाल बदलण्याची परवानगी नाही.");
      return;
    }
    setIsSubmitting(true);
    try {
      const docRef = doc(db, "monthly_meetings", selectedPastMeeting.id);
      await updateDoc(docRef, {
        schoolName: editSchoolName,
        headmasterName: editHeadmasterName,
        presidentName: editPresidentName,
        date: editMeetingDate,
        time: editMeetingTime || "11:00",
        academicYear: editAcademicYear,
        meetingNumber: editMeetingNumber,
        members: editMembers,
        resolutions: editResolutions,
        committeeName: editCommitteeName,
        introText: editIntroText,
        outroText: editOutroText,
      });

      // Update local state
      setSelectedPastMeeting({
        ...selectedPastMeeting,
        schoolName: editSchoolName,
        headmasterName: editHeadmasterName,
        presidentName: editPresidentName,
        date: editMeetingDate,
        time: editMeetingTime || "11:00",
        academicYear: editAcademicYear,
        meetingNumber: editMeetingNumber,
        members: editMembers,
        resolutions: editResolutions,
        committeeName: editCommitteeName,
        introText: editIntroText,
        outroText: editOutroText,
      });

      toast.success("बदल यशस्वीरित्या जतन केले गेले!");
      navigate({ search: (prev) => ({ ...prev, edit: undefined }) });
    } catch (e: any) {
      console.error(e);
      toast.error("बदल जतन करण्यात अडचण आली!");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete saved meeting record
  const handleDeleteMeeting = async (id: string) => {
    if (!teacherId) return;
    const targetMeeting = savedMeetings.find((m) => m.id === id);
    if (targetMeeting && targetMeeting.teacherId && targetMeeting.teacherId !== teacherId) {
      toast.error("हा अहवाल डिलीट करण्याची परवानगी नाही.");
      return;
    }
    if (
      !window.confirm(
        "तुम्हाला खात्री आहे की तुम्ही हा बैठक अहवाल डिलीट करू इच्छिता?",
      )
    ) {
      return;
    }
    try {
      await deleteDoc(doc(db, "monthly_meetings", id));
      toast.success("बैठक अहवाल यशस्वीरित्या डिलीट केला गेला!");
      if (selectedPastMeeting?.id === id) {
        setSelectedPastMeeting(null);
        navigate({
          search: (prev) => ({
            ...prev,
            meetingId: undefined,
            tab: "history",
            edit: undefined,
          }),
        });
      }
    } catch (e: any) {
      console.error(e);
      toast.error("अहवाल डिलीट करण्यात अडचण आली!");
    }
  };

  // Helper to trigger direct download across Desktop, Mobile browsers, and Android WebViews into storage
  const triggerDeviceDownload = (cdnUrl: string, filename: string, pdfBlob?: Blob) => {
    try {
      const win = window as any;

      // 1. Check for native Android / WebView JavaScript bridge interfaces
      if (typeof win.Android?.downloadFile === "function") {
        win.Android.downloadFile(cdnUrl, filename);
        return;
      }
      if (typeof win.AndroidBridge?.downloadFile === "function") {
        win.AndroidBridge.downloadFile(cdnUrl, filename);
        return;
      }
      if (typeof win.flutter_inappwebview?.callHandler === "function") {
        win.flutter_inappwebview.callHandler("downloadFile", cdnUrl, filename);
        return;
      }
      if (typeof win.webkit?.messageHandlers?.downloadFile?.postMessage === "function") {
        win.webkit.messageHandlers.downloadFile.postMessage({ url: cdnUrl, filename });
        return;
      }

      // 2. Direct Blob Download (Works on Mobile Safari, Android Chrome, and Desktop without page navigation)
      if (pdfBlob) {
        const blobUrl = URL.createObjectURL(pdfBlob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = filename;
        link.setAttribute("download", filename);
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          if (document.body.contains(link)) document.body.removeChild(link);
          URL.revokeObjectURL(blobUrl);
        }, 3000);
        return;
      }

      // 3. Fallback for external CDN URL (only if valid HTTP/HTTPS URL)
      if (cdnUrl && (cdnUrl.startsWith("http://") || cdnUrl.startsWith("https://"))) {
        const link = document.createElement("a");
        link.href = cdnUrl;
        link.download = filename;
        link.setAttribute("download", filename);
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          if (document.body.contains(link)) document.body.removeChild(link);
        }, 1500);
      }
    } catch (err) {
      console.error("Error in triggerDeviceDownload:", err);
      if (pdfBlob) {
        const blobUrl = URL.createObjectURL(pdfBlob);
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = filename;
        link.click();
      }
    }
  };

  // PDF download handler (Enforces Desktop A4 layout and smart zero-cut multi-page pagination)
  const handlePrint = async () => {
    if (
      !requirePdfProfileFields({
        schoolName,
        headmasterName,
        onMissing: () => {
          setActiveTab("form");
          window.scrollTo({ top: 0, behavior: "smooth" });
        },
      })
    ) {
      return;
    }
    let tempContainer: HTMLElement | null = null;
    try {
      const element = document.getElementById("meeting-pdf-content");
      if (!element) return;

      setIsGeneratingPdf(true);
      toast.info("PDF तयार होत आहे, कृपया प्रतीक्षा करा...");

      // Ensure all custom fonts (e.g. Kalam, Noto Sans Devanagari, Inter) are fully loaded before capturing
      if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
        try {
          await document.fonts.ready;
        } catch (e) { }
      }

      // Clone element to apply full desktop A4 styling identically across web and mobile/webview
      const clone = element.cloneNode(true) as HTMLElement;

      // 1. Remove mobile-specific helper UI (e.g., swipe table hint)
      clone.querySelectorAll(".sm\\:hidden").forEach((el) => el.remove());

      // 2. Remove all interactive action buttons (edit/delete/reorder)
      clone.querySelectorAll("button").forEach((btn) => btn.remove());

      // 3. Remove "कृती" column if present (e.g. edit mode action column)
      clone.querySelectorAll("th, td").forEach((cell: any) => {
        if (cell.textContent?.includes("कृती") || cell.classList.contains("action-cell")) {
          cell.remove();
        }
      });

      // 4. Remove horizontal scroll wrappers so the table expands to 100% full desktop width
      clone.querySelectorAll(".overflow-x-auto").forEach((wrapper: any) => {
        wrapper.classList.remove("overflow-x-auto", "-mx-1", "no-scrollbar");
        wrapper.style.overflow = "visible";
        wrapper.style.width = "100%";
      });

      // 5. If any input/textarea exists (e.g. edit mode), convert to clean text
      clone.querySelectorAll("input").forEach((inp: any) => {
        const span = document.createElement("span");
        if (inp.type === "time") {
          span.textContent = formatMeetingTimeMarathi(inp.value);
        } else if (inp.type === "date" && inp.value) {
          span.textContent = formatDateToDDMMYYYY(inp.value, "/");
        } else {
          span.textContent = inp.value || " ";
        }
        span.style.fontFamily = "inherit";
        span.style.fontWeight = "bold";
        span.style.color = "#0f172a";
        if (inp.type === "number") {
          span.style.display = "inline-block";
          span.style.textAlign = "center";
          span.style.width = "1.5rem";
        }
        inp.parentNode?.replaceChild(span, inp);
      });

      clone.querySelectorAll("textarea").forEach((txt: any) => {
        const p = document.createElement("p");
        p.textContent = txt.value || " ";
        p.style.fontFamily = "inherit";
        p.style.fontWeight = "bold";
        p.style.color = "#0f172a";
        p.style.lineHeight = "inherit";
        p.style.whiteSpace = "pre-wrap";
        txt.parentNode?.replaceChild(p, txt);
      });

      clone.querySelectorAll("select").forEach((sel: any) => {
        const span = document.createElement("span");
        span.textContent = sel.options[sel.selectedIndex]?.text || sel.value || " ";
        span.style.fontWeight = "bold";
        span.style.color = "#0f172a";
        sel.parentNode?.replaceChild(span, sel);
      });

      // 6. Apply the desktop rendering class and explicit dimensions
      clone.classList.add("pdf-desktop-render");
      clone.id = "meeting-pdf-content-clone";

      // 7. Mount into an off-screen container with fixed 800px desktop width
      const desktopWidth = 800;
      tempContainer = document.createElement("div");
      tempContainer.style.position = "absolute";
      tempContainer.style.left = "-9999px";
      tempContainer.style.top = "0";
      tempContainer.style.width = `${desktopWidth}px`;
      tempContainer.style.maxWidth = `${desktopWidth}px`;
      tempContainer.style.minWidth = `${desktopWidth}px`;
      tempContainer.style.boxSizing = "border-box";
      tempContainer.style.overflow = "visible";
      tempContainer.style.zIndex = "-9999";
      tempContainer.style.background = "#fdfcf7";
      tempContainer.appendChild(clone);
      document.body.appendChild(tempContainer);

      clone.style.width = `${desktopWidth}px`;
      clone.style.maxWidth = `${desktopWidth}px`;
      clone.style.minWidth = `${desktopWidth}px`;
      clone.style.boxSizing = "border-box";

      // Give browser time to lay out clone and resolve web fonts
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await new Promise((resolve) => setTimeout(resolve, 150));

      // 8. Identify atomic elements that must NEVER be sliced in half across pages
      const atomicSelectors = [
        ".register-letterhead-block",
        ".register-header-text",
        ".register-table thead tr",
        ".register-table tbody tr",
        ".register-res-item",
        ".register-res-subject-block",
        ".register-res-body-block",
        ".register-res-meta-block",
        ".register-outro-block",
        ".register-signature-area",
      ];

      interface ElementBound {
        el?: HTMLElement;
        top: number;
        bottom: number;
        isOutro: boolean;
        isSignature: boolean;
        isResItem: boolean;
      }

      let capturedBounds: ElementBound[] = [];
      let capturedRootHeight = 0;

      const pdfCommNameFast = selectedPastMeeting?.committeeName || selectedCommittee?.name || "समिती";
      const pdfMonthNameFast = getResolvedMonthName(selectedPastMeeting, selectedMonth, selectedPastMeeting?.date);
      const safeCommNameFast = pdfCommNameFast.replace(/[/\\?%*:|"<>]/g, "_");
      const fastReportFilename = `${safeCommNameFast}_इतिवृत्त_${pdfMonthNameFast ? `माहे_${pdfMonthNameFast}` : "नोंदवही"}.pdf`;
      if (
        await tryDownloadServerPdf(clone, {
          filename: fastReportFilename,
          landscape: false,
          marginMm: 10,
        })
      ) {
        toast.success("PDF यशस्वीरित्या डाऊनलोड झाली!");
        return;
      }

      // 9. Capture high-resolution raster image of the desktop-rendered register
      const { default: html2canvas } = await import("html2canvas-pro");
      const { jsPDF } = await import("jspdf");

      const canvas = await html2canvas(clone, {
        scale: getOptimalCanvasScale(1.5),
        useCORS: true,
        logging: false,
        backgroundColor: "#fdfcf7",
        windowWidth: desktopWidth,
        width: desktopWidth,
        scrollX: 0,
        scrollY: 0,
        onclone: async (clonedDoc, clonedEl) => {
          try {
            const styleTags = Array.from(document.querySelectorAll("style, link[rel='stylesheet']"));
            styleTags.forEach((st) => {
              clonedDoc.head.appendChild(st.cloneNode(true));
            });
          } catch (e) { }

          // Ensure web fonts are completely resolved inside cloned document
          if (clonedDoc.fonts && clonedDoc.fonts.ready) {
            try {
              await clonedDoc.fonts.ready;
            } catch (e) { }
          }

          // Measure atomic element bounds directly inside the rendering iframe
          // This guarantees 100% exact coordinates identical to the generated canvas,
          // avoiding any mobile vs desktop viewport divergence in WebViews!
          try {
            const targetRoot = clonedEl || clonedDoc.getElementById("meeting-pdf-content-clone") || clonedDoc.getElementById("meeting-pdf-content");
            if (targetRoot) {
              const rootRect = targetRoot.getBoundingClientRect();
              capturedRootHeight = targetRoot.offsetHeight || targetRoot.scrollHeight || rootRect.height;
              const found: ElementBound[] = [];
              atomicSelectors.forEach((sel) => {
                targetRoot.querySelectorAll<HTMLElement>(sel).forEach((el) => {
                  const rect = el.getBoundingClientRect();
                  const top = rect.top - rootRect.top;
                  const bottom = rect.bottom - rootRect.top;
                  if (bottom > top + 2) {
                    found.push({
                      top,
                      bottom,
                      isOutro: el.classList.contains("register-outro-block"),
                      isSignature: el.classList.contains("register-signature-area"),
                      isResItem: el.classList.contains("register-res-item"),
                    });
                  }
                });
              });
              capturedBounds = found;
            }
          } catch (err) {
            console.warn("Could not measure bounds in onclone:", err);
          }
        }
      });

      // Fallback measurement if onclone bounds were not populated
      const cloneRect = clone.getBoundingClientRect();
      const effectiveRootHeight = capturedRootHeight || cloneRect.height || 1;
      const canvasRatioY = canvas.height / effectiveRootHeight;

      let boundsSource = capturedBounds;
      if (boundsSource.length === 0) {
        atomicSelectors.forEach((sel) => {
          clone.querySelectorAll<HTMLElement>(sel).forEach((el) => {
            const rect = el.getBoundingClientRect();
            const top = rect.top - cloneRect.top;
            const bottom = rect.bottom - cloneRect.top;
            if (bottom > top + 2) {
              boundsSource.push({
                top,
                bottom,
                isOutro: el.classList.contains("register-outro-block"),
                isSignature: el.classList.contains("register-signature-area"),
                isResItem: el.classList.contains("register-res-item"),
              });
            }
          });
        });
      }

      // 10. Map element positions accurately to canvas pixel coordinates
      const bounds: ElementBound[] = boundsSource.map((b) => ({
        ...b,
        top: Math.floor(b.top * canvasRatioY),
        bottom: Math.ceil(b.bottom * canvasRatioY),
      }));
      bounds.sort((a, b) => a.top - b.top);

      // 11. Smart Anti-Cut Multi-Page Slicing:
      // A4 portrait printable area (210mm x 277mm with 10mm top/bottom margin):
      // Ratio: 277 / 210 = 1.3190476
      const maxPageCanvasHeight = Math.floor(canvas.width * (277 / 210));

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      let currentTop = 0;
      let pageCount = 0;

      while (currentTop < canvas.height - 2) {
        const naturalBottom = currentTop + maxPageCanvasHeight;
        let candidateBottom = naturalBottom;

        if (candidateBottom >= canvas.height - 5) {
          candidateBottom = canvas.height;
        } else {
          // Find any atomic element that crosses candidateBottom
          const straddling = bounds.filter(
            (b) => b.top < candidateBottom && b.bottom > candidateBottom
          );

          if (straddling.length > 0) {
            // Cut right before the earliest straddling element
            let bestCut = Math.min(...straddling.map((b) => b.top));

            // Special handling: Keep outro and signatures together whenever possible
            const sigEl = straddling.find((b) => b.isSignature);
            if (sigEl) {
              const outroEl = bounds.find((b) => b.isOutro);
              if (outroEl && outroEl.top > currentTop + 100) {
                bestCut = Math.min(bestCut, outroEl.top);
              }
            }

            // Ensure we make reasonable progress (at least 15% of page)
            if (bestCut > currentTop + Math.floor(maxPageCanvasHeight * 0.15)) {
              // Safe cut: 8px above the element so no text ascender or border is touched
              candidateBottom = Math.max(currentTop + Math.floor(maxPageCanvasHeight * 0.15), bestCut - 8);
            } else {
              // If the main resolution element started near currentTop, try sub-elements
              const validSubCuts = straddling
                .filter((b) => !b.isResItem && b.top > currentTop + Math.floor(maxPageCanvasHeight * 0.15))
                .map((b) => b.top);

              if (validSubCuts.length > 0) {
                candidateBottom = Math.max(currentTop + Math.floor(maxPageCanvasHeight * 0.15), Math.min(...validSubCuts) - 8);
              } else {
                candidateBottom = naturalBottom;
              }
            }
          }
        }

        // Final safety guard: ensure progress is made
        if (candidateBottom <= currentTop + 20) {
          candidateBottom = Math.min(currentTop + maxPageCanvasHeight, canvas.height);
        }

        const sliceHeight = candidateBottom - currentTop;
        if (sliceHeight <= 0) break;

        // Render uniform A4 page slice onto page canvas
        const pageCanvas = document.createElement("canvas");
        pageCanvas.width = canvas.width;
        pageCanvas.height = maxPageCanvasHeight;
        const pageCtx = pageCanvas.getContext("2d");

        if (pageCtx) {
          // 1. Uniform warm ledger background
          pageCtx.fillStyle = "#fdfcf7";
          pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);

          // 2. Draw content slice at natural 1:1 scale
          pageCtx.drawImage(
            canvas,
            0, currentTop, canvas.width, sliceHeight,
            0, 0, canvas.width, sliceHeight
          );

          // 3. Draw unbroken, continuous double red margin line on top across the entire A4 page height
          const marginLineX = Math.round(56 * (canvas.width / desktopWidth));
          pageCtx.strokeStyle = "#ef4444";
          pageCtx.lineWidth = 1.5;
          pageCtx.beginPath();
          pageCtx.moveTo(marginLineX, 0);
          pageCtx.lineTo(marginLineX, pageCanvas.height);
          pageCtx.moveTo(marginLineX + 4, 0);
          pageCtx.lineTo(marginLineX + 4, pageCanvas.height);
          pageCtx.stroke();
        }

        const imgData = pageCanvas.toDataURL("image/jpeg", 0.98);

        // ONLY add a new page if pageCount > 0 (Page 1 already exists in jsPDF!)
        if (pageCount > 0) {
          pdf.addPage("a4", "portrait");
        }

        // Draw page image: 210mm wide x 277mm high at (x: 0, y: 10mm margin)
        pdf.addImage(imgData, "JPEG", 0, 10, 210, 277, undefined, "FAST");

        pageCount++;
        currentTop = candidateBottom;
      }

      const pdfCommName = selectedPastMeeting?.committeeName || selectedCommittee?.name || "समिती";
      const pdfMonthName = getResolvedMonthName(selectedPastMeeting, selectedMonth, selectedPastMeeting?.date);
      const safeCommName = pdfCommName.replace(/[/\\?%*:|"<>]/g, "_");
      const filename = `${safeCommName}_इतिवृत्त_${pdfMonthName ? `माहे_${pdfMonthName}` : "नोंदवही"}.pdf`;

      const pdfBlob = pdf.output("blob");

      // Upload to Bunny Storage to obtain authentic HTTPS CDN URL
      let cdnUrl = "";
      try {
        const folderPath = `meetings/reports/${teacherId || "teacher"}`;
        const reportFileName = `${selectedCommittee?.id || "meeting"}_report_${selectedMonth}_${Date.now()}.pdf`;
        cdnUrl = await uploadBlobToBunny(`${folderPath}/${reportFileName}`, pdfBlob);
        console.log("Uploaded Meeting Report to Bunny Storage:", cdnUrl);
      } catch (uploadErr: any) {
        console.warn("Could not upload Meeting Report to Bunny Storage:", uploadErr);
      }

      // Download directly to device storage (supports Android WebViews & Desktop)
      if (cdnUrl) {
        triggerDeviceDownload(cdnUrl, filename, pdfBlob);
      } else {
        pdf.save(filename);
      }

      toast.success("PDF डाऊनलोड झाली! फाईल मोबाईल स्टोरेजमध्ये सेव्ह झाली.");
    } catch (error) {
      console.error("Error generating PDF", error);
      toast.error("PDF तयार करताना त्रुटी आली. कृपया पुन्हा प्रयत्न करा.");
    } finally {
      setIsGeneratingPdf(false);
      if (tempContainer && document.body.contains(tempContainer)) {
        document.body.removeChild(tempContainer);
      }
    }
  };

  // Meeting Invitation PDF handler (Uses html2canvas-pro + jsPDF for single-page perfection)
  const handleDownloadInvitationPdf = async () => {
    if (
      !requirePdfProfileFields({
        schoolName,
        headmasterName,
        onMissing: () => {
          setActiveTab("form");
          window.scrollTo({ top: 0, behavior: "smooth" });
        },
      })
    ) {
      return;
    }
    let tempContainer: HTMLElement | null = null;
    try {
      const element = document.getElementById("invitation-pdf-content");
      if (!element) return;

      setIsGeneratingInvitationPdf(true);
      toast.info("सभेचे निमंत्रण पत्र PDF तयार होत आहे, कृपया प्रतीक्षा करा...");

      // Ensure all custom fonts (Devanagari, Inter) are fully loaded
      if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
        try {
          await document.fonts.ready;
        } catch (e) { }
      }

      const { default: html2canvas } = await import("html2canvas-pro");
      const { jsPDF } = await import("jspdf");

      // Clone element to guarantee exact desktop A4 dimensions
      const clone = element.cloneNode(true) as HTMLElement;
      clone.style.width = "794px";
      clone.style.maxWidth = "794px";
      clone.style.minWidth = "794px";
      clone.style.boxSizing = "border-box";
      clone.style.margin = "0";

      // Mount into off-screen container
      tempContainer = document.createElement("div");
      tempContainer.style.position = "absolute";
      tempContainer.style.left = "-9999px";
      tempContainer.style.top = "0";
      tempContainer.style.width = "794px";
      tempContainer.style.zIndex = "-9999";
      tempContainer.style.background = "#ffffff";
      tempContainer.appendChild(clone);
      document.body.appendChild(tempContainer);

      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await new Promise((resolve) => setTimeout(resolve, 150));

      const fastInvFilename = `${currentCommName}_सभा_निमंत्रण.pdf`;
      if (
        await tryDownloadServerPdf(clone, {
          filename: fastInvFilename,
          landscape: false,
          marginMm: 0,
        })
      ) {
        toast.success("निमंत्रण पत्र PDF डाऊनलोड झाली! मोबाईल स्टोरेजमध्ये सेव्ह झाली.");
        return;
      }

      const canvas = await html2canvas(clone, {
        scale: getOptimalCanvasScale(1.5),
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        windowWidth: 794,
        width: 794,
        scrollX: 0,
        scrollY: 0,
        onclone: (clonedDoc) => {
          try {
            const styleTags = Array.from(document.querySelectorAll("style, link[rel='stylesheet']"));
            styleTags.forEach((st) => {
              clonedDoc.head.appendChild(st.cloneNode(true));
            });
          } catch (e) { }
        }
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      const imgWidth = 210; // A4 width in mm
      const a4Height = 297; // A4 height in mm
      const canvasAspectRatio = canvas.height / canvas.width;
      const calculatedHeight = imgWidth * canvasAspectRatio;

      if (calculatedHeight <= a4Height + 5) {
        // Fits on a single A4 page
        const imgData = canvas.toDataURL("image/jpeg", 0.98);
        const finalHeight = Math.min(calculatedHeight, a4Height);
        const yOffset = Math.max(0, (a4Height - finalHeight) / 4);
        pdf.addImage(imgData, "JPEG", 0, yOffset, imgWidth, finalHeight, undefined, "FAST");
      } else {
        // In rare case of very long agenda, do clean multi-page slicing
        const maxPageCanvasHeight = Math.floor(canvas.width * (297 / 210));
        let currentTop = 0;
        let pageCount = 0;

        while (currentTop < canvas.height - 2) {
          const naturalBottom = currentTop + maxPageCanvasHeight;
          const candidateBottom = Math.min(naturalBottom, canvas.height);
          const sliceHeight = candidateBottom - currentTop;
          if (sliceHeight <= 0) break;

          const pageCanvas = document.createElement("canvas");
          pageCanvas.width = canvas.width;
          pageCanvas.height = maxPageCanvasHeight;
          const pageCtx = pageCanvas.getContext("2d");
          if (pageCtx) {
            pageCtx.fillStyle = "#ffffff";
            pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
            pageCtx.drawImage(
              canvas,
              0, currentTop, canvas.width, sliceHeight,
              0, 0, canvas.width, sliceHeight
            );
          }

          const imgData = pageCanvas.toDataURL("image/jpeg", 0.98);
          if (pageCount > 0) {
            pdf.addPage("a4", "portrait");
          }
          pdf.addImage(imgData, "JPEG", 0, 0, 210, 297, undefined, "FAST");
          pageCount++;
          currentTop = candidateBottom;
        }
      }

      const filename = `${currentCommName}_सभा_निमंत्रण.pdf`;
      const pdfBlob = pdf.output("blob");

      // Upload to Bunny Storage to obtain authentic HTTPS CDN URL
      let cdnUrl = "";
      try {
        const folderPath = `meetings/invitations/${teacherId || "teacher"}`;
        const fileName = `${selectedCommittee?.id || "meeting"}_invitation_${Date.now()}.pdf`;
        cdnUrl = await uploadBlobToBunny(`${folderPath}/${fileName}`, pdfBlob);
        console.log("Uploaded PDF to Bunny Storage:", cdnUrl);
      } catch (uploadErr: any) {
        console.warn("Could not upload PDF to Bunny Storage:", uploadErr);
      }

      // Download directly to device storage (supports Android WebViews & Desktop)
      if (cdnUrl) {
        triggerDeviceDownload(cdnUrl, filename, pdfBlob);
      } else {
        pdf.save(filename);
      }

      toast.success("निमंत्रण पत्र PDF डाऊनलोड झाली! मोबाईल स्टोरेजमध्ये सेव्ह झाली.");
    } catch (error) {
      console.error("Error generating invitation PDF", error);
      toast.error("PDF तयार करताना त्रुटी आली. कृपया पुन्हा प्रयत्न करा.");
    } finally {
      setIsGeneratingInvitationPdf(false);
      if (tempContainer && document.body.contains(tempContainer)) {
        document.body.removeChild(tempContainer);
      }
    }
  };

  if (authLoading)
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="size-16 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 animate-pulse">
            माहिती लोड होत आहे...
          </p>
        </div>
      </div>
    );

  return (
    <div className="min-h-screen bg-[#FDFEFF]">
      <TeacherHeader />
      <TeacherSidebar />

      {/* Main Container */}
      <main className="lg:pl-0 pt-16 min-h-screen">
        <ModulePaywall moduleId="meeting-register" defaultTitle="माता-पालक व शिक्षक सभा नोंदवही (Meeting Register)" selectedMonth={selectedMonth}>
            <div className="p-4 md:p-8 space-y-8 max-w-full mx-auto print:p-0 print:pl-0">
              {/* Back to Dashboard Button on Main Committee View */}
              {!selectedCommittee && (
                <div className="print:hidden">
                  <Link
                    to="/teacher"
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95 shrink-0"
                  >
                    <ArrowLeft className="size-4 text-indigo-600" />
                    <span>मुख्य डॅशबोर्डवर मागे जा (Back to Dashboard)</span>
                  </Link>
                </div>
              )}

              {/* Header section (Hidden on print) */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 print:hidden">
                <div>
                  <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                    <Users className="size-8 text-blue-600" />
                    मासिक सभा <span className="text-blue-600">समित्या</span>
                  </h1>
                  <p className="text-slate-500 text-sm font-medium mt-1">
                    शाळेतील विविध मासिक सभा आणि समित्यांचे इतिवृत्त, सदस्य आणि ठराव
                    व्यवस्थापन करा.
                  </p>
                </div>
                <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
                  <div className="size-2 bg-blue-600 rounded-full animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-widest">
                    स्वयंचलित संचयन (Auto-Sync)
                  </span>
                </div>
              </div>

              {/* Core Content Layout Area */}
              <AnimatePresence mode="wait">
                {!selectedCommittee ? (
                  // Option 1: Card Grid View (No Committee Selected)
                  <motion.div
                    key="grid-view"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className="space-y-6 print:hidden"
                  >
                    <div className="bg-gradient-to-r from-violet-50 to-indigo-50/50 p-4 sm:p-8 rounded-2xl sm:rounded-[2rem] border border-indigo-100/50 flex flex-col md:flex-row md:items-center justify-between gap-6">
                      <div className="space-y-1">
                        <h2 className="text-base sm:text-lg font-black text-slate-800 flex items-center gap-2">
                          <Sparkles className="size-5 text-indigo-600" /> समिती निवड
                        </h2>
                        <p className="text-[11px] sm:text-xs font-bold text-slate-500">
                          माहिती भरण्यासाठी किंवा मागील अहवाल पाहण्यासाठी खालीलपैकी
                          कोणतीही एक समिती निवडा.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] sm:text-xs font-black text-indigo-600 bg-indigo-50 border border-indigo-100 px-4 py-2 rounded-xl self-start md:self-auto">
                        <span>एकूण ६ सक्रिय समित्या</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-4">
                      {COMMITTEES.map((comm) => {
                        const CommIcon = comm.icon;
                        return (
                          <motion.button
                            whileHover={{ scale: 1.04, y: -6 }}
                            whileTap={{ scale: 0.98 }}
                            key={comm.id}
                            onClick={() =>
                              navigate({
                                search: (prev) => ({
                                  ...prev,
                                  committeeId: comm.id,
                                  tab: "form",
                                  edit: undefined,
                                }),
                              })
                            }
                            className="min-h-[15rem] bg-gradient-to-br from-[#8b5cf6] to-[#6d28d9] text-white rounded-3xl sm:rounded-[2.5rem] p-6 sm:p-8 shadow-md hover:shadow-[0_20px_45px_rgba(139,92,246,0.3)] text-left flex flex-col justify-between transition-all border border-[#7c3aed]/30 relative overflow-hidden group cursor-pointer w-full"
                          >
                            {/* Watermark background icon */}
                            <div className="absolute right-[-10%] bottom-[-10%] opacity-10 group-hover:opacity-20 transition-opacity duration-300 pointer-events-none">
                              <CommIcon className="size-36 sm:size-48" strokeWidth={1} />
                            </div>

                            {/* Small Icon Badge */}
                            <div className="size-10 sm:size-12 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20 backdrop-blur-sm group-hover:scale-110 transition-transform">
                              <CommIcon className="size-5 sm:size-6 text-white" />
                            </div>

                            {/* Committee Name */}
                            <div className="space-y-2 mt-4">
                              <h3 className="text-lg sm:text-xl font-black leading-tight tracking-tight pr-4">
                                {comm.name}
                              </h3>
                              <p className="text-[10px] sm:text-[11px] text-violet-100/70 font-semibold line-clamp-2 leading-relaxed">
                                {comm.description}
                              </p>
                            </div>

                            {/* Footer Arrow Action */}
                            <div className="flex items-center gap-1.5 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-violet-200 mt-6 pt-2 border-t border-white/10">
                              प्रवेश करा{" "}
                              <ArrowRight className="size-3 group-hover:translate-x-1.5 transition-transform duration-300" />
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                  </motion.div>
                ) : (
                  // Option 2: Active Committee Form & History View (Full Width)
                  <motion.div
                    key="form-view"
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    className="w-full bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden print:border-0 print:shadow-none"
                  >
                    {/* Header/Tab Navigation (Hidden on print) */}
                    <div className="bg-slate-50 border-b border-slate-200 px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-6 print:hidden">
                      <div className="flex flex-wrap items-center gap-4">
                        <button
                          onClick={() => {
                            if (activeTab === "form" && formStep === 2 && !selectedPastMeeting) {
                              setFormStep(1);
                            } else {
                              navigate({
                                search: (prev) => ({
                                  ...prev,
                                  committeeId: undefined,
                                  tab: undefined,
                                  meetingId: undefined,
                                  edit: undefined,
                                }),
                              });
                            }
                          }}
                          className="flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-black rounded-xl text-[10px] uppercase tracking-wider transition-all duration-300 shadow-sm active:scale-95 cursor-pointer"
                        >
                          ← मागे जा
                        </button>
                        <div className="h-8 w-px bg-slate-200 hidden sm:block" />
                        <div className="flex items-center gap-3">
                          <div className="p-2 bg-blue-100 text-blue-600 rounded-xl">
                            <selectedCommittee.icon className="size-5" />
                          </div>
                          <div>
                            <h2 className="text-lg font-black text-slate-800 leading-tight">
                              {selectedCommittee.name}
                            </h2>
                            <p className="text-[10.5px] font-bold text-slate-400 mt-0.5">
                              {selectedCommittee.description}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex bg-slate-200/60 p-1 rounded-xl shrink-0 self-start md:self-center">
                        <button
                          onClick={() => {
                            setFormStep(1);
                            navigate({
                              search: (prev) => ({
                                ...prev,
                                tab: "form",
                                meetingId: undefined,
                                edit: undefined,
                              }),
                            });
                          }}
                          className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === "form" && !selectedPastMeeting
                            ? "bg-white text-slate-900 shadow-sm font-black"
                            : "text-slate-500 hover:text-slate-950"
                            }`}
                        >
                          नवीन बैठक नोंदवा
                        </button>
                        <button
                          onClick={() =>
                            navigate({
                              search: (prev) => ({
                                ...prev,
                                tab: "history",
                                edit: undefined,
                              }),
                            })
                          }
                          className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${activeTab === "history" || selectedPastMeeting
                            ? "bg-white text-slate-900 shadow-sm font-black"
                            : "text-slate-500 hover:text-slate-950"
                            }`}
                        >
                          मागील अहवाल ({savedMeetings.length})
                        </button>

                      </div>
                    </div>

                    {/* Tab Content - View 1: History & Details View */}
                    {activeTab === "history" && (
                      <div className="p-3 sm:p-6 md:p-10">
                        {selectedPastMeeting ? (
                          // Detail Report View / Print View
                          <div className="space-y-6 sm:space-y-8 register-print-area">
                            {/* Action Bar (Hidden on print) */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 print:hidden">
                              <button
                                onClick={() => {
                                  if (isEditing) {
                                    navigate({
                                      search: (prev) => ({
                                        ...prev,
                                        edit: undefined,
                                      }),
                                    });
                                  } else {
                                    navigate({
                                      search: (prev) => ({
                                        ...prev,
                                        meetingId: undefined,
                                      }),
                                    });
                                  }
                                }}
                                className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs transition-colors whitespace-nowrap shrink-0 shadow-sm"
                              >
                                <X className="size-4" /> मागे जा
                              </button>
                              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full py-1">
                                {isEditing ? (
                                  <>
                                    <button
                                      onClick={handleUpdateMeetingRecord}
                                      disabled={isSubmitting}
                                      className="flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-700 active:scale-95 text-white font-black rounded-xl text-xs tracking-wider transition-all shadow-md disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Save className="size-4" /> बदल जतन करा
                                    </button>
                                    <button
                                      onClick={() => {
                                        navigate({
                                          search: (prev) => ({
                                            ...prev,
                                            edit: undefined,
                                          }),
                                        });
                                      }}
                                      className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold rounded-xl text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      रद्द करा
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      onClick={() => {
                                        navigate({
                                          search: (prev) => ({
                                            ...prev,
                                            edit: true,
                                          }),
                                        });
                                      }}
                                      className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black rounded-xl text-xs tracking-wider transition-all shadow-md whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Edit2 className="size-4" /> संपादन करा
                                    </button>
                                    <button
                                      onClick={handlePrint}
                                      disabled={isGeneratingPdf}
                                      className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 active:scale-95 text-white font-black rounded-xl text-xs tracking-wider transition-all shadow-md whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                                    >
                                      {isGeneratingPdf ? (
                                        <>
                                          <Loader2 className="size-4 animate-spin" /> PDF डाऊनलोड होत आहे...
                                        </>
                                      ) : (
                                        <>
                                          <Download className="size-4" /> PDF डाउनलोड करा
                                        </>
                                      )}
                                    </button>
                                    <button
                                      onClick={() =>
                                        handleDeleteMeeting(selectedPastMeeting.id)
                                      }
                                      className="flex items-center gap-1.5 px-3.5 py-2 bg-red-600 hover:bg-red-700 active:scale-95 text-white font-black rounded-xl text-xs tracking-wider transition-all shadow-md whitespace-nowrap shrink-0 cursor-pointer"
                                    >
                                      <Trash2 className="size-4" /> डिलीट करा
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Register notebook styling */}
                            <style>{`
                          @import url('https://fonts.googleapis.com/css2?family=Kalam:wght@400;700&family=Noto+Sans+Devanagari:wght@400;500;600;700;800;900&display=swap');
                          
                          .register-container {
                            background-color: #fdfcf7; /* Ledger Cream background */
                            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.04);
                            font-family: 'Kalam', 'Noto Sans Devanagari', 'Inter', sans-serif;
                            position: relative;
                            border-left: 2px solid #ef4444; /* double red margin */
                            padding: 3rem 2.5rem 3rem 4.5rem;
                            min-height: 1000px;
                            border-radius: 1.5rem;
                          }
                          
                          .register-container::before {
                            content: '';
                            position: absolute;
                            top: 0;
                            bottom: 0;
                            left: 3.5rem;
                            width: 3px;
                            border-left: 1px solid #ef4444;
                            border-right: 1px solid #ef4444;
                            height: 100%;
                            pointer-events: none;
                          }

                          /* Ledger notebook page grid background */
                          .register-page-bg {
                            background-image: linear-gradient(rgba(59, 130, 246, 0.08) 1px, transparent 1px);
                            background-size: 100% 2.4rem;
                            line-height: 2.4rem;
                          }

                          .register-header-text {
                            font-size: 1.15rem;
                            color: #1e293b;
                            line-height: 2.4rem;
                            text-indent: 3rem;
                            text-align: justify;
                            margin-bottom: 2rem;
                            font-weight: 400 !important;
                            font-style: normal !important;
                          }

                          .register-table {
                            width: 100%;
                            border-collapse: collapse;
                            margin-bottom: 2rem;
                            font-size: 0.95rem;
                          }

                          .register-table tr {
                            page-break-inside: avoid;
                            break-inside: avoid;
                          }

                          .register-table th, .register-table td {
                            border: 1px solid #475569;
                            padding: 0.35rem 0.45rem;
                            text-align: left;
                            white-space: normal;
                            word-break: break-word;
                            vertical-align: middle;
                          }

                          .register-table th {
                            white-space: nowrap;
                          }

                          .register-table th:first-child, .register-table td:first-child {
                            text-align: center !important;
                            padding-left: 0.25rem !important;
                            padding-right: 0.25rem !important;
                          }

                          .register-table th.role-cell, .register-table td.role-cell {
                            white-space: normal;
                            word-break: break-word;
                          }

                          .register-table th {
                            background-color: rgba(71, 85, 105, 0.05);
                            font-weight: 700;
                            color: #0f172a;
                          }

                          .register-table td {
                            color: #334155;
                          }

                          .register-res-section {
                            margin-top: 3rem;
                            border-top: 1px dashed #94a3b8;
                            padding-top: 2rem;
                          }

                          .register-res-item {
                            margin-bottom: 3rem;
                            font-size: 1.25rem;
                            line-height: 2.6rem;
                            border-bottom: 1px dotted #cbd5e1;
                            padding-bottom: 1.5rem;
                            page-break-inside: avoid;
                            break-inside: avoid;
                          }

                          .register-res-title {
                            font-weight: 700;
                            color: #0f172a;
                            display: inline-block;
                            min-width: 6.5rem;
                          }

                          .register-signature-area {
                            margin-top: 6rem;
                            display: grid;
                            grid-template-columns: repeat(2, 1fr);
                            gap: 2rem;
                            text-align: center;
                            font-size: 1.15rem;
                            font-weight: 700;
                            page-break-inside: avoid;
                            break-inside: avoid;
                          }

                          .pdf-desktop-render {
                            width: 800px !important;
                            max-width: 800px !important;
                            min-width: 800px !important;
                            padding: 2.5rem 2rem 2.5rem 5rem !important;
                            box-shadow: none !important;
                            border: none !important;
                            border-radius: 0 !important;
                            background-color: #fdfcf7 !important;
                            color: #0f172a !important;
                            box-sizing: border-box !important;
                            overflow: visible !important;
                            position: relative !important;
                          }

                          .pdf-desktop-render::before {
                            display: none !important;
                          }

                          .pdf-desktop-render.register-page-bg,
                          .pdf-desktop-render .register-page-bg {
                            background-size: 100% 2.4rem !important;
                            line-height: 2.4rem !important;
                          }

                          .pdf-desktop-render .register-letterhead-block {
                            margin-bottom: 1.5rem !important;
                            page-break-inside: avoid !important;
                            break-inside: avoid !important;
                          }

                          .pdf-desktop-render .register-header-text {
                            font-size: 1.15rem !important;
                            line-height: 2.4rem !important;
                            text-indent: 3rem !important;
                            margin-bottom: 2rem !important;
                            text-align: justify !important;
                            word-break: break-word !important;
                          }

                          .pdf-desktop-render .register-table {
                            width: 100% !important;
                            min-width: 100% !important;
                            font-size: 0.95rem !important;
                            margin-bottom: 2rem !important;
                            border-collapse: collapse !important;
                          }

                          .pdf-desktop-render .register-table th, 
                          .pdf-desktop-render .register-table td {
                            padding: 0.35rem 0.45rem !important;
                            border: 1px solid #475569 !important;
                            font-size: 0.88rem !important;
                            white-space: normal !important;
                            word-break: break-word !important;
                            vertical-align: middle !important;
                            line-height: 1.25 !important;
                          }

                          .pdf-desktop-render .register-table th {
                            white-space: nowrap !important;
                          }

                          .pdf-desktop-render .register-table th:first-child,
                          .pdf-desktop-render .register-table td:first-child {
                            text-align: center !important;
                            padding-left: 0.25rem !important;
                            padding-right: 0.25rem !important;
                          }

                          .pdf-desktop-render .register-res-section {
                            margin-top: 3rem !important;
                            padding-top: 2rem !important;
                            border-top: 1px dashed #94a3b8 !important;
                          }

                          .pdf-desktop-render .register-res-item {
                            font-size: 1.25rem !important;
                            line-height: 2.6rem !important;
                            margin-bottom: 3rem !important;
                            padding-bottom: 1.5rem !important;
                            border-bottom: 1px dotted #cbd5e1 !important;
                            page-break-inside: avoid !important;
                            break-inside: avoid !important;
                          }


                          .pdf-desktop-render .register-res-subject-block,
                          .pdf-desktop-render .register-res-body-block {
                            display: flex !important;
                            flex-direction: row !important;
                            flex-wrap: nowrap !important;
                            gap: 1rem !important;
                            align-items: flex-start !important;
                            page-break-inside: avoid !important;
                            break-inside: avoid !important;
                          }

                          .pdf-desktop-render .register-res-title {
                            white-space: nowrap !important;
                            flex-shrink: 0 !important;
                            font-weight: 700 !important;
                          }

                          .pdf-desktop-render .register-res-meta-block {
                            padding-left: 6.5rem !important;
                            font-size: 1rem !important;
                            line-height: 2rem !important;
                            page-break-inside: avoid !important;
                            break-inside: avoid !important;
                          }

                          .pdf-desktop-render .register-outro-block {
                            margin-top: 2.5rem !important;
                            padding-top: 1.5rem !important;
                            page-break-inside: avoid !important;
                            break-inside: avoid !important;
                          }

                          .pdf-desktop-render .register-signature-area {
                            margin-top: 3rem !important;
                            padding-top: 2rem !important;
                            page-break-inside: avoid !important;
                            break-inside: avoid !important;
                          }
                          
                          .ledger-input {
                            background: transparent;
                            border: none;
                            border-bottom: 1px dashed rgba(59, 130, 246, 0.4);
                            color: #1e3a8a; /* Blue handwriting ink */
                            font-family: 'Kalam', cursive, 'Inter', sans-serif;
                            font-size: inherit;
                            font-weight: 700;
                            outline: none;
                            padding: 0 4px;
                            transition: all 0.2s ease;
                          }
                          
                          .ledger-input:focus {
                            border-bottom: 2px solid #2563eb;
                            background-color: rgba(59, 130, 246, 0.03);
                          }
                          
                          .ledger-input::placeholder {
                            color: #94a3b8;
                            font-weight: 400;
                            font-style: italic;
                          }

                          @media (max-width: 640px) {
                            .register-container {
                              padding: 1.25rem 0.5rem 1.25rem 1.6rem !important;
                              border-radius: 0.75rem !important;
                            }
                            .register-container::before {
                              left: 1.1rem !important;
                            }
                            .register-header-text {
                              text-indent: 1rem !important;
                              font-size: 0.95rem !important;
                              line-height: 2rem !important;
                              text-align: left !important;
                            }
                            .register-res-title {
                              min-width: auto !important;
                              display: inline-block !important;
                              margin-right: 0.5rem !important;
                              font-size: 1.05rem !important;
                            }
                            .register-res-item {
                              font-size: 1.05rem !important;
                              line-height: 2.1rem !important;
                              margin-bottom: 2rem !important;
                              padding-bottom: 1rem !important;
                            }
                            .register-res-item .text-justify,
                            .register-res-section .text-justify,
                            .register-outro-block .text-justify {
                              text-align: left !important;
                              word-spacing: normal !important;
                            }
                            .register-page-bg {
                              background-size: 100% 2.1rem !important;
                              line-height: 2.1rem !important;
                            }
                            .register-signature-area {
                              margin-top: 2.5rem !important;
                              font-size: 0.82rem !important;
                              gap: 0.75rem !important;
                              grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                              width: 100% !important;
                              max-width: 100% !important;
                            }
                            .register-signature-area > div {
                              min-width: 0 !important;
                              width: 100% !important;
                            }
                            .register-table {
                              font-size: 0.72rem !important;
                              width: 100% !important;
                              min-width: 0 !important;
                              table-layout: fixed !important;
                            }
                            .register-table th, 
                            .register-table td {
                              padding: 0.25rem 0.2rem !important;
                              white-space: normal !important;
                              word-break: break-word !important;
                              overflow-wrap: break-word !important;
                              line-height: 1.2 !important;
                            }
                            .register-table th.role-cell, 
                            .register-table td.role-cell {
                              white-space: normal !important;
                              word-break: break-word !important;
                            }
                          }

                          @media print {
                            body {
                              background: white !important;
                              color: black !important;
                            }
                            .print\\:hidden, 
                            header, 
                            nav, 
                            aside, 
                            button, 
                            .action-bar-print {
                              display: none !important;
                            }
                            main {
                              padding-left: 0 !important;
                              padding-top: 0 !important;
                              min-height: auto !important;
                            }
                            .register-container {
                              box-shadow: none !important;
                              border: none !important;
                              padding: 1.5rem 1rem 1.5rem 3.5rem !important;
                              background-color: #fdfcf7 !important;
                              -webkit-print-color-adjust: exact;
                              print-color-adjust: exact;
                              width: 100% !important;
                              border-radius: 0 !important;
                            }
                            .register-container::before {
                              left: 2.5rem !important;
                            }
                          }
                        `}</style>

                            {/* Notebook Ledger Sheet */}
                            <div id="meeting-pdf-content" className="register-container register-page-bg">
                              {isEditing ? (
                                // --- EDITING MODE IN-PLACE LEDGER VIEW ---
                                <div className="space-y-8 select-text">
                                  {/* Meeting Ledger Letterhead */}
                                  <div className="text-center pb-3 pt-1 space-y-1">
                                    <div className="text-base sm:text-xl md:text-2xl font-black text-slate-900 tracking-tight leading-snug break-words px-1">
                                      {editCommitteeName || selectedPastMeeting?.committeeName || currentCommName || selectedCommittee?.name || "शाळा व्यवस्थापन समिती (SMC)"}
                                    </div>
                                    <div className="flex justify-center">
                                      <h1 className="text-sm sm:text-lg md:text-2xl font-black text-slate-900 border-b-2 border-slate-800 pb-1 tracking-wide inline-block px-2 sm:px-6 break-words">
                                        मासिक सभा इतिवृत्त नोंदवही {(() => {
                                          const mName = getResolvedMonthName(selectedPastMeeting, selectedMonth, editMeetingDate);
                                          return mName ? `– माहे : ${mName}` : "";
                                        })()}
                                      </h1>
                                    </div>
                                  </div>

                                  {/* Meeting Metadata Header (Editable) */}
                                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 border-b-2 border-slate-300 pb-4 mb-4 text-xs sm:text-sm md:text-base font-bold text-slate-800 tracking-tight font-sans">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-900 font-black text-xs sm:text-sm md:text-base shrink-0">
                                        शैक्षणिक वर्ष:
                                      </span>
                                      <input
                                        type="text"
                                        value={editAcademicYear}
                                        onChange={(e) =>
                                          setEditAcademicYear(e.target.value)
                                        }
                                        className="bg-transparent border-none outline-none font-black text-slate-900 text-xs sm:text-sm md:text-base w-full min-w-0"
                                      />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-900 font-black text-xs sm:text-sm md:text-base shrink-0">
                                        सभा क्रमांक:
                                      </span>
                                      <input
                                        type="text"
                                        value={editMeetingNumber}
                                        onChange={(e) =>
                                          setEditMeetingNumber(e.target.value)
                                        }
                                        className="bg-transparent border-none outline-none font-black text-slate-900 text-xs sm:text-sm md:text-base w-full min-w-0"
                                      />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-900 font-black text-xs sm:text-sm md:text-base shrink-0">
                                        सभा दिनांक:
                                      </span>
                                      <input
                                        type="date"
                                        value={editMeetingDate}
                                        onChange={(e) =>
                                          setEditMeetingDate(e.target.value)
                                        }
                                        className="bg-transparent border-none outline-none font-extrabold text-slate-900 w-full cursor-pointer"
                                      />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-900 font-black text-xs sm:text-sm md:text-base shrink-0">
                                        सभा वेळ:
                                      </span>
                                      <input
                                        type="time"
                                        value={editMeetingTime}
                                        onChange={(e) =>
                                          setEditMeetingTime(e.target.value)
                                        }
                                        className="bg-transparent border-none outline-none font-extrabold text-slate-900 w-full cursor-pointer"
                                      />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-500 font-black text-[10px] uppercase tracking-wider shrink-0">
                                        शाळेचे नाव:
                                      </span>
                                      <input
                                        type="text"
                                        value={editSchoolName}
                                        onChange={(e) =>
                                          setEditSchoolName(e.target.value)
                                        }
                                        className="bg-transparent border-none outline-none font-extrabold text-slate-900 w-full"
                                      />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-500 font-black text-[10px] uppercase tracking-wider shrink-0">
                                        समितीचे नाव:
                                      </span>
                                      <input
                                        type="text"
                                        value={editCommitteeName}
                                        onChange={(e) =>
                                          setEditCommitteeName(e.target.value)
                                        }
                                        className="bg-transparent border-none outline-none  font-extrabold text-slate-900 w-full"
                                      />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-500 font-black text-[10px] uppercase tracking-wider shrink-0">
                                        समिती अध्यक्षांचे नाव:
                                      </span>
                                      <input
                                        type="text"
                                        value={editPresidentName}
                                        onChange={(e) =>
                                          setEditPresidentName(e.target.value)
                                        }
                                        className="bg-transparent border-none outline-none font-extrabold text-slate-900 w-full"
                                      />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-slate-900 font-black text-xs sm:text-sm md:text-base shrink-0">
                                        सचिव/मुख्याध्यापक:
                                      </span>
                                      <input
                                        type="text"
                                        value={editHeadmasterName}
                                        onChange={(e) =>
                                          setEditHeadmasterName(e.target.value)
                                        }
                                        className="bg-transparent border-none outline-none  font-black text-slate-900 text-xs sm:text-sm md:text-base w-full min-w-0"
                                      />
                                    </div>
                                  </div>

                                  {/* Introductory Paragraph (Editable) */}
                                  <p className="register-header-text font-normal text-slate-800">
                                    <textarea
                                      value={editIntroText}
                                      onChange={(e) =>
                                        setEditIntroText(e.target.value)
                                      }
                                      className="bg-transparent border-none outline-none w-full resize-y min-h-[120px] font-normal"
                                      rows={3}
                                    />
                                  </p>

                                  {/* Committee Members Table (Editable) */}
                                  <div className="space-y-4">
                                    <div className="flex items-center justify-between border-b border-slate-300 pb-2">
                                      <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">
                                        समिती सदस्य यादी
                                      </h3>
                                      <button
                                        type="button"
                                        onClick={handleAddMemberRow}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-lg text-xs font-bold font-sans transition-colors cursor-pointer"
                                      >
                                        <UserPlus className="size-4" /> सदस्य जोडा
                                      </button>
                                    </div>

                                    <div className="w-full overflow-x-auto no-scrollbar">
                                      <table className="register-table min-w-[600px] w-full" style={{ tableLayout: 'fixed' }}>
                                        <colgroup>
                                          <col style={{ width: '7%' }} />
                                          <col style={{ width: '36%' }} />
                                          <col style={{ width: '22%' }} />
                                          <col style={{ width: '15%' }} />
                                          <col style={{ width: '14%' }} />
                                          <col style={{ width: '6%' }} />
                                        </colgroup>
                                        <thead>
                                          <tr className="bg-slate-100 whitespace-nowrap">
                                            <th style={{ width: '7%' }} className="text-center px-0.5 py-2 whitespace-nowrap">अ.क्र.</th>
                                            <th style={{ width: '36%' }} className="text-left px-2 py-2">सदस्याचे नाव</th>
                                            <th style={{ width: '22%' }} className="text-left px-2 py-2">पदनाम</th>
                                            <th style={{ width: '15%' }} className="text-left px-2 py-2">पद</th>
                                            <th style={{ width: '14%' }} className="text-center px-2 py-2 whitespace-nowrap">स्वाक्षरी</th>
                                            <th style={{ width: '6%' }} className="action-cell text-center px-1 py-2">कृती</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {editMembers.map(
                                            (member: any, index: number) => (
                                              <tr
                                                key={index}
                                                className="hover:bg-slate-50/30 whitespace-nowrap"
                                              >
                                                <td style={{ width: '7%' }} className="text-center px-0.5 py-2">
                                                  {index + 1}
                                                </td>
                                                <td style={{ width: '36%' }} className="px-2 py-2">
                                                  <input
                                                    type="text"
                                                    value={member.name}
                                                    onChange={(e) =>
                                                      handleUpdateMemberField(
                                                        index,
                                                        "name",
                                                        e.target.value,
                                                      )
                                                    }
                                                    placeholder="सदस्याचे नाव..."
                                                    className="bg-transparent border-none outline-none font-bold text-slate-900 w-full whitespace-nowrap"
                                                  />
                                                </td>
                                                <td style={{ width: '22%' }} className="px-2 py-2">
                                                  <input
                                                    list={`designations-list-${selectedCommittee?.id}`}
                                                    value={member.post}
                                                    onChange={(e) =>
                                                      handleUpdateMemberField(
                                                        index,
                                                        "post",
                                                        e.target.value,
                                                      )
                                                    }
                                                    placeholder="पदनाम निवडा किंवा लिहा..."
                                                    className="bg-transparent border-none outline-none font-bold text-slate-900 w-full whitespace-nowrap"
                                                  />
                                                </td>
                                                <td style={{ width: '15%' }} className="px-2 py-2">
                                                  <input
                                                    list="roles-list"
                                                    value={member.role}
                                                    onChange={(e) =>
                                                      handleUpdateMemberField(
                                                        index,
                                                        "role",
                                                        e.target.value,
                                                      )
                                                    }
                                                    placeholder="पद निवडा किंवा लिहा..."
                                                    className="bg-transparent border-none outline-none font-bold text-slate-900 w-full whitespace-nowrap"
                                                  />
                                                </td>
                                                <td style={{ width: '14%' }} className="text-center px-2 py-2">
                                                  <div className="h-8 w-full" />
                                                </td>
                                                <td style={{ width: '6%' }} className="action-cell text-center px-1 py-2">
                                                  <div className="flex items-center justify-center gap-1">
                                                    <button
                                                      type="button"
                                                      disabled={index === 0}
                                                      onClick={() => moveEditMember(index, "up")}
                                                      className="p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded transition-colors disabled:opacity-30 cursor-pointer"
                                                      title="वर घ्या"
                                                    >
                                                      <ChevronUp className="size-4" />
                                                    </button>
                                                    <button
                                                      type="button"
                                                      disabled={index === editMembers.length - 1}
                                                      onClick={() => moveEditMember(index, "down")}
                                                      className="p-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-805 rounded transition-colors disabled:opacity-30 cursor-pointer"
                                                      title="खाली घ्या"
                                                    >
                                                      <ChevronDown className="size-4" />
                                                    </button>
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        handleRemoveMemberRow(index)
                                                      }
                                                      className="text-red-500 hover:text-red-700 cursor-pointer p-0.5"
                                                      title="काढून टाका"
                                                    >
                                                      <Trash2 className="size-4" />
                                                    </button>
                                                  </div>
                                                </td>
                                              </tr>
                                            ),
                                          )}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>

                                  {/* Resolutions Section (Editable) */}
                                  <div className="register-res-section space-y-8">
                                    <div className="flex items-center justify-between border-b border-slate-300 pb-2">
                                      <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">
                                        विषय आणि ठराव तपशील
                                      </h3>
                                      <button
                                        type="button"
                                        onClick={handleAddResolutionRow}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-lg text-xs font-bold font-sans transition-colors cursor-pointer"
                                      >
                                        <Plus className="size-4" /> विषय व ठराव जोडा
                                      </button>
                                    </div>

                                    {editResolutions.map(
                                      (res: any, index: number) => (
                                        <div
                                          key={index}
                                          className="register-res-item relative group/res"
                                        >
                                          <div className="absolute top-0 right-0 flex items-center gap-1 opacity-0 group-hover/res:opacity-100 transition-opacity font-sans text-xs">
                                            <button
                                              type="button"
                                              disabled={index === 0}
                                              onClick={() => moveEditResolution(index, "up")}
                                              className="p-1 text-slate-500 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
                                              title="वर घ्या"
                                            >
                                              <ChevronUp className="size-4" />
                                            </button>
                                            <button
                                              type="button"
                                              disabled={index === editResolutions.length - 1}
                                              onClick={() => moveEditResolution(index, "down")}
                                              className="p-1 text-slate-500 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
                                              title="खाली घ्या"
                                            >
                                              <ChevronDown className="size-4" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleRemoveResolutionRow(index)
                                              }
                                              className="p-1 text-red-500 hover:bg-red-50 rounded flex items-center gap-1 cursor-pointer"
                                              title="काढून टाका"
                                            >
                                              <Trash2 className="size-3.5" /> काढून टाका
                                            </button>
                                          </div>

                                          <div className="flex flex-wrap sm:flex-nowrap gap-2 sm:gap-4 items-baseline sm:items-start">
                                            <div className="flex items-center register-res-title shrink-0 whitespace-nowrap font-bold text-slate-900">
                                              विषय -
                                              <input
                                                type="number"
                                                value={res.subjectNo}
                                                onChange={(e) =>
                                                  handleUpdateResolutionField(
                                                    index,
                                                    "subjectNo",
                                                    Number(e.target.value),
                                                  )
                                                }
                                                className="bg-transparent border-none outline-none w-8 text-center mx-1 font-bold text-slate-800"
                                              />{" "}
                                              :
                                            </div>
                                            <textarea
                                              value={res.subject}
                                              onChange={(e) =>
                                                handleUpdateResolutionField(
                                                  index,
                                                  "subject",
                                                  e.target.value,
                                                )
                                              }
                                              placeholder="विषयाचा तपशील प्रविष्ट करा..."
                                              className="bg-transparent border-none outline-none font-bold text-slate-800 w-full resize-y min-h-[4rem]"
                                            />
                                          </div>



                                          <div className="flex flex-wrap sm:flex-nowrap gap-2 sm:gap-4 items-baseline sm:items-start mt-2">
                                            <div className="flex items-center register-res-title shrink-0 whitespace-nowrap font-bold text-slate-900">
                                              ठराव -
                                              <input
                                                type="number"
                                                value={res.resolutionNo}
                                                onChange={(e) =>
                                                  handleUpdateResolutionField(
                                                    index,
                                                    "resolutionNo",
                                                    Number(e.target.value),
                                                  )
                                                }
                                                className="bg-transparent border-none outline-none w-8 text-center mx-1 font-bold text-slate-800"
                                              />{" "}
                                              :
                                            </div>
                                            <textarea
                                              value={res.resolution}
                                              onChange={(e) =>
                                                handleUpdateResolutionField(
                                                  index,
                                                  "resolution",
                                                  e.target.value,
                                                )
                                              }
                                              placeholder="ठरावाचा सविस्तर तपशील प्रविष्ट करा..."
                                              className="bg-transparent border-none outline-none text-slate-700 text-left sm:text-justify w-full resize-y min-h-[6rem] leading-relaxed"
                                            />
                                          </div>

                                          <div className="pl-1 sm:pl-[6.5rem] mt-3 space-y-2 font-bold text-slate-700">
                                            <div className="flex items-center gap-2">
                                              <span>• सूचक :</span>
                                              <select
                                                value={res.proposer}
                                                onChange={(e) =>
                                                  handleUpdateResolutionField(
                                                    index,
                                                    "proposer",
                                                    e.target.value,
                                                  )
                                                }
                                                className="ledger-input bg-transparent py-0.5 max-w-xs"
                                              >
                                                <option
                                                  value=""
                                                  className="text-slate-800 bg-white"
                                                >
                                                  -- सूचक निवडा --
                                                </option>
                                                {editMembers.map(
                                                  (m, mIdx) =>
                                                    m.name && (
                                                      <option
                                                        key={mIdx}
                                                        value={m.name}
                                                        className="text-slate-800 bg-white"
                                                      >
                                                        {m.name} ({m.post})
                                                      </option>
                                                    ),
                                                )}
                                              </select>
                                            </div>

                                            <div className="flex items-center gap-2">
                                              <span>• अनुमोदक :</span>
                                              <select
                                                value={res.seconder}
                                                onChange={(e) =>
                                                  handleUpdateResolutionField(
                                                    index,
                                                    "seconder",
                                                    e.target.value,
                                                  )
                                                }
                                                className="ledger-input bg-transparent py-0.5 max-w-xs"
                                              >
                                                <option
                                                  value=""
                                                  className="text-slate-800 bg-white"
                                                >
                                                  -- अनुमोदक निवडा --
                                                </option>
                                                {editMembers.map(
                                                  (m, mIdx) =>
                                                    m.name && (
                                                      <option
                                                        key={mIdx}
                                                        value={m.name}
                                                        className="text-slate-800 bg-white"
                                                      >
                                                        {m.name} ({m.post})
                                                      </option>
                                                    ),
                                                )}
                                              </select>
                                            </div>

                                          </div>
                                        </div>
                                      ),
                                    )}

                                    {/* ऐन वेळेचे आभार प्रदर्शन व सभा सांगता परिच्छेद (Editable) */}
                                    <div className="mt-8 pt-4 border-t border-dashed border-slate-350 register-outro-block">
                                      <textarea
                                        value={editOutroText}
                                        onChange={(e) => setEditOutroText(e.target.value)}
                                        className="bg-transparent border-none outline-none text-slate-900 font-bold text-justify leading-relaxed text-[16px] sm:text-lg pl-4 w-full resize-y min-h-[100px]"
                                        rows={3}
                                        placeholder="आभार प्रदर्शन व सभा सांगता परिच्छेद..."
                                      />
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                // --- READ / PRINT REGISTER NOTEBOOK VIEW ---
                                <div className="space-y-8 select-text">
                                  {/* Meeting Ledger Letterhead */}
                                  <div className="register-letterhead-block text-center pb-4 pt-1 space-y-2 border-b-2 border-slate-800 mb-4">
                                    {/* School Name */}
                                    <div className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-tight uppercase">
                                      {selectedPastMeeting?.schoolName || schoolName || "शाळेचे नाव"}
                                    </div>
                                    {/* Committee Name */}
                                    <div className="text-base sm:text-lg md:text-xl font-black text-slate-800 tracking-tight leading-snug">
                                      {selectedPastMeeting?.committeeName || currentCommName || selectedCommittee?.name || "शाळा व्यवस्थापन समिती (SMC)"}
                                    </div>
                                    {/* Title */}
                                    <div className="flex justify-center pt-1">
                                      <h1 className="text-sm sm:text-base md:text-xl font-black text-slate-900 bg-slate-100/80 border border-slate-700 rounded-lg py-1 px-4 sm:px-8 tracking-wide inline-block shadow-sm">
                                        मासिक सभा इतिवृत्त नोंदवही {(() => {
                                          const mName = getResolvedMonthName(selectedPastMeeting, selectedMonth, selectedPastMeeting?.date);
                                          return mName ? `– माहे : ${mName}` : "";
                                        })()}
                                      </h1>
                                    </div>

                                    {/* Complete Metadata Bar */}
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 text-xs sm:text-sm font-bold text-slate-800 text-left border-t border-slate-300 mt-3">
                                      <div className="flex items-baseline gap-1">
                                        <span className="text-slate-900 font-black shrink-0">शैक्षणिक वर्ष:</span>
                                        <span className="font-bold text-slate-900 ">
                                          {selectedPastMeeting.academicYear || "२०२५-२६"}
                                        </span>
                                      </div>
                                      <div className="flex items-baseline gap-1">
                                        <span className="text-slate-900 font-black shrink-0">सभा क्रमांक:</span>
                                        <span className="font-bold text-slate-900">
                                          {selectedPastMeeting.meetingNumber || "________"}
                                        </span>
                                      </div>
                                      <div className="flex items-baseline gap-1">
                                        <span className="text-slate-900 font-black shrink-0">सभा दिनांक:</span>
                                        <span className="font-bold text-slate-900 ">
                                          {selectedPastMeeting.date ? formatDateToDDMMYYYY(selectedPastMeeting.date, "/") : "________"}
                                        </span>
                                      </div>
                                      <div className="flex items-baseline gap-1">
                                        <span className="text-slate-900 font-black shrink-0">सभा वेळ:</span>
                                        <span className="font-bold text-slate-900">
                                          {formatMeetingTimeMarathi(selectedPastMeeting.time || meetingTime || "11:00")}
                                        </span>
                                      </div>
                                      <div className="flex items-baseline gap-1 col-span-2">
                                        <span className="text-slate-900 font-black shrink-0">समिती अध्यक्ष:</span>
                                        <span className="font-bold text-slate-900 ">
                                          {selectedPastMeeting.presidentName || "________"}
                                        </span>
                                      </div>
                                      <div className="flex items-baseline gap-1 col-span-2">
                                        <span className="text-slate-900 font-black shrink-0">सचिव/मुख्याध्यापक:</span>
                                        <span className="font-bold text-slate-900">
                                          {selectedPastMeeting.headmasterName || "________"}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Introductory Paragraph styled like handwritten ledger */}
                                  <p className="register-header-text font-normal text-slate-800">
                                    {selectedPastMeeting.introText ||
                                      `आज दि. ${selectedPastMeeting.date ? formatDateToDDMMYYYY(selectedPastMeeting.date, "/") : "________"} रोजी ${selectedPastMeeting.schoolName || schoolName || "________"} येथे ${selectedPastMeeting.committeeName || currentCommName || "________"} चे अध्यक्ष ${selectedPastMeeting.presidentName || "________"} यांच्या अध्यक्षतेखाली सभा घेण्यात आली. सदर सभेस खालील प्रमाणे सदस्य उपस्थित होते.`}
                                  </p>

                                  {/* Committee Members Present table with blank signature column */}
                                  {selectedPastMeeting.members &&
                                    selectedPastMeeting.members.length > 0 && (
                                      <div className="space-y-4 register-table-wrapper">
                                        <div className="w-full overflow-hidden sm:overflow-x-auto pb-1">
                                          <table className="register-table w-full sm:min-w-[500px]" style={{ tableLayout: 'fixed' }}>
                                            <colgroup>
                                              <col style={{ width: '8%' }} />
                                              <col style={{ width: '36%' }} />
                                              <col style={{ width: '25%' }} />
                                              <col style={{ width: '16%' }} />
                                              <col style={{ width: '15%' }} />
                                            </colgroup>
                                            <thead>
                                              <tr className="bg-slate-100">
                                                <th style={{ width: '8%' }} className="text-center px-0.5 py-1.5 sm:py-2 text-[10px] sm:text-xs font-bold sm:whitespace-nowrap">
                                                  अ.क्र.
                                                </th>
                                                <th style={{ width: '36%' }} className="text-left px-1 py-1.5 sm:px-2 sm:py-2 text-[10px] sm:text-xs font-bold sm:whitespace-nowrap">सदस्याचे नाव</th>
                                                <th style={{ width: '25%' }} className="text-left px-1 py-1.5 sm:px-2 sm:py-2 text-[10px] sm:text-xs font-bold sm:whitespace-nowrap">पदनाम</th>
                                                <th style={{ width: '16%' }} className="text-left px-1 py-1.5 sm:px-2 sm:py-2 text-[10px] sm:text-xs font-bold role-cell sm:whitespace-nowrap">पद</th>
                                                <th style={{ width: '15%' }} className="text-center px-0.5 py-1.5 sm:py-2 text-[10px] sm:text-xs font-bold sm:whitespace-nowrap">
                                                  स्वाक्षरी
                                                </th>
                                              </tr>
                                            </thead>
                                            <tbody>
                                              {selectedPastMeeting.members
                                                .filter((member: any) => member.name?.trim() || member.post?.trim())
                                                .map((member: any, index: number) => (
                                                   <tr
                                                     key={index}
                                                     className="hover:bg-slate-50/30"
                                                   >
                                                     <td style={{ width: '8%' }} className="text-center px-0.5 py-1.5 sm:py-2 text-[10px] sm:text-sm font-bold align-middle">
                                                       {index + 1}
                                                     </td>
                                                     <td 
                                                       style={{ 
                                                         width: '36%', 
                                                         fontSize: member.name && member.name.length > 25 ? '0.76rem' : member.name && member.name.length > 18 ? '0.82rem' : '0.88rem' 
                                                       }} 
                                                       className="font-bold text-slate-900 px-1 py-1.5 sm:px-2 sm:py-2 leading-snug break-words align-middle"
                                                     >
                                                       {member.name}
                                                     </td>
                                                     <td 
                                                       style={{ 
                                                         width: '25%', 
                                                         fontSize: member.post && member.post.length > 25 ? '0.72rem' : member.post && member.post.length > 16 ? '0.78rem' : '0.85rem' 
                                                       }} 
                                                       className="px-1 py-1.5 sm:px-2 sm:py-2 leading-snug text-slate-800 break-words align-middle"
                                                     >
                                                       {member.post}
                                                     </td>
                                                     <td 
                                                       style={{ 
                                                         width: '16%', 
                                                         fontSize: (member.role || 'सदस्य').length > 10 ? '0.74rem' : '0.84rem' 
                                                       }} 
                                                       className="px-1 py-1.5 sm:px-2 sm:py-2 leading-snug role-cell font-bold text-slate-800 break-words align-middle"
                                                     >
                                                       {member.role || "सदस्य"}
                                                     </td>
                                                     <td style={{ width: '15%' }} className="text-center px-0.5 py-1.5 sm:py-2 align-middle">
                                                       {/* Left blank for physical signing as requested */}
                                                       <div className="h-6 sm:h-8 w-full" />
                                                     </td>
                                                   </tr>
                                                ),
                                                )}
                                            </tbody>
                                          </table>
                                        </div>
                                      </div>
                                    )}

                                  {/* Resolutions Section */}
                                  {selectedPastMeeting.resolutions &&
                                    selectedPastMeeting.resolutions.length > 0 && (
                                      <div className="register-res-section space-y-6">
                                        {selectedPastMeeting.resolutions.map(
                                          (res: any, index: number) => (
                                            <div
                                              key={index}
                                              className="register-res-item"
                                            >
                                              <div className="register-res-subject-block flex flex-wrap sm:flex-nowrap gap-2 sm:gap-4 items-baseline sm:items-start">
                                                <span className="register-res-title shrink-0">
                                                  विषय - {res.subjectNo} :
                                                </span>
                                                <span className="font-bold text-slate-900 ">
                                                  {res.subject}
                                                </span>
                                              </div>
                                              <div className="register-res-body-block flex flex-wrap sm:flex-nowrap gap-2 sm:gap-4 items-baseline sm:items-start mt-2">
                                                <span className="register-res-title shrink-0 font-bold text-slate-900">
                                                  ठराव - {res.resolutionNo} :
                                                </span>
                                                <span className="text-slate-800 text-left sm:text-justify leading-relaxed break-words">
                                                  {res.resolution}
                                                </span>
                                              </div>
                                              <div className="register-res-meta-block pl-1 sm:pl-[6.5rem] mt-3 space-y-1 font-bold text-slate-800 text-sm sm:text-base">
                                                <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                                                  <p>
                                                    • सूचक :{" "}
                                                    <span className="text-slate-950 font-black">
                                                      {res.proposer || "________"}
                                                    </span>
                                                  </p>
                                                  <p>
                                                    • अनुमोदक :{" "}
                                                    <span className="text-slate-950 font-black">
                                                      {res.seconder || "________"}
                                                    </span>
                                                  </p>
                                                </div>
                                                <p className="text-emerald-900 font-bold pt-1">
                                                  • ठराव मंजुरी :{" "}
                                                  <span className="text-slate-900 font-extrabold">
                                                    {res.statusText || "ठराव सर्वानुमते मंजूर करण्यात आला."}
                                                  </span>
                                                </p>
                                              </div>
                                            </div>
                                          ),
                                        )}

                                        {/* ऐन वेळेचे आभार प्रदर्शन व सभा सांगता परिच्छेद */}
                                        <div className="mt-8 pt-4 border-t border-dashed border-slate-350 register-outro-block">
                                          <p className="text-slate-900 font-bold text-left sm:text-justify leading-relaxed text-[15px] sm:text-lg pl-1 sm:pl-4 break-words">
                                            {selectedPastMeeting.outroText || "ऐन वेळेस उपस्थित होणाऱ्या विषयांवर चर्चा करून समितीचे सचिव यांनी सभेत उपस्थित सर्व सदस्यांचे आभार व्यक्त केले व अध्यक्ष यांच्या संमतीने सभा संपन्न झाली असे घोषीत केले."}
                                          </p>
                                        </div>
                                      </div>
                                    )}

                                  {/* Bottom Signatures Block */}
                                  <div className="register-signature-area pt-8 sm:pt-12 w-full max-w-full">
                                    <div className="space-y-2 sm:space-y-4 min-w-0">
                                      <div className="w-24 sm:w-48 max-w-[85%] border-b-2 border-slate-800 mx-auto" />
                                      <p className="font-black text-slate-900 text-xs sm:text-base break-words leading-tight">समिती अध्यक्ष स्वाक्षरी</p>
                                      <p className="text-[11px] sm:text-sm font-bold text-slate-700 break-words leading-tight">
                                        ({selectedPastMeeting.presidentName || editPresidentName || "अध्यक्ष"})
                                      </p>
                                    </div>
                                    <div className="space-y-2 sm:space-y-4 min-w-0">
                                      <div className="w-24 sm:w-48 max-w-[85%] border-b-2 border-slate-800 mx-auto" />
                                      <p className="font-black text-slate-900 text-xs sm:text-base break-words leading-tight">सचिव / मुख्याध्यापक स्वाक्षरी</p>
                                      <p className="text-[11px] sm:text-sm font-bold text-slate-700 break-words leading-tight">
                                        ({selectedPastMeeting.headmasterName || editHeadmasterName || "मुख्याध्यापक"})
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        ) : (
                          // List of past meetings
                          <div className="space-y-6">
                            <div className="flex items-center justify-between mb-4">
                              <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">
                                नोंदवलेले बैठक अहवाल ({savedMeetings.length})
                              </h3>
                            </div>

                            {savedMeetings.length > 0 ? (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {savedMeetings.map((mt) => (
                                  <div
                                    key={mt.id}
                                    className="bg-white border border-slate-200 hover:border-blue-500/50 p-6 rounded-2xl shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-6 group relative overflow-hidden"
                                  >
                                    <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50/50 rounded-bl-full -z-10 group-hover:bg-blue-50 transition-colors" />
                                    <div className="space-y-3">
                                      <div className="flex items-center gap-2">
                                        <span className="px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-100 rounded-lg text-[9px] font-black uppercase tracking-widest">
                                          सभा दिनांक: {formatDateToDDMMYYYY(mt.date, "/") || "—"}
                                        </span>
                                        {mt.time && (
                                          <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-[9px] font-black uppercase tracking-widest flex items-center gap-1">
                                            <Clock size={10} /> {formatMeetingTimeMarathi(mt.time)}
                                          </span>
                                        )}
                                      </div>
                                      <h4 className="font-black text-slate-900 text-base group-hover:text-blue-600 transition-colors">
                                        {mt.committeeName}
                                      </h4>
                                      <div className="space-y-1 text-xs text-slate-500 font-bold">
                                        <p>शाळा: {mt.schoolName}</p>
                                        <p>मुख्याध्यापक: {mt.headmasterName}</p>
                                      </div>
                                    </div>

                                    <div className="flex items-center justify-between border-t border-slate-100 pt-4 mt-2">
                                      <button
                                        onClick={() =>
                                          navigate({
                                            search: (prev) => ({
                                              ...prev,
                                              meetingId: mt.id,
                                              tab: "history",
                                              edit: undefined,
                                            }),
                                          })
                                        }
                                        className="text-[11px] font-black text-blue-600 hover:text-blue-700 hover:underline uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                                      >
                                        पूर्ण अहवाल पहा <Printer size={12} />
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeleteMeeting(mt.id);
                                        }}
                                        className="text-[11px] font-black text-red-600 hover:text-red-700 hover:underline uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                                      >
                                        डिलीट करा <Trash2 size={12} />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="p-20 text-center border-2 border-dashed border-slate-200 rounded-[2rem]">
                                <div className="size-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6 text-slate-300">
                                  <FileText size={40} />
                                </div>
                                <h3 className="text-slate-400 font-black uppercase tracking-widest text-xs">
                                  कोणतेही अहवाल आढळले नाहीत
                                </h3>
                                <p className="text-slate-300 text-[10px] font-bold mt-2 italic">
                                  या समितीची पहिली बैठक नोंदवण्यासाठी वरील 'नवीन
                                  बैठक नोंदवा' बटणावर क्लिक करा.
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Tab Content - View 2: Form to Fill New Meeting */}
                    {activeTab === "form" && (
                      <div className="p-4 sm:p-8 md:p-12 space-y-8 md:space-y-12">
                        {/* Basic Details Form Section */}
                        {formStep === 1 && (
                          <>
                            <div className="space-y-8">
                              <h3 className="text-lg font-black text-slate-800 uppercase tracking-widest border-b-2 border-slate-100 pb-3">
                                १. बैठकीची प्राथमिक माहिती
                              </h3>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-2.5">
                                  <label className="text-lg font-black text-slate-800 block">
                                    शाळेचे नाव
                                  </label>
                                  <input
                                    type="text"
                                    value={schoolName}
                                    onChange={(e) => setSchoolName(e.target.value)}
                                    placeholder="शाळेचे नाव प्रविष्ट करा..."
                                    className="w-full px-6 py-4.5 bg-white border-2 border-slate-300 rounded-xl text-lg font-extrabold outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 transition-all text-slate-950 shadow-md"
                                  />
                                </div>
                                <div className="space-y-2.5">
                                  <label className="text-lg font-black text-slate-800 block">
                                    मुख्याध्यापकांचे नाव
                                  </label>
                                  <input
                                    type="text"
                                    value={headmasterName}
                                    onChange={(e) => setHeadmasterName(e.target.value)}
                                    placeholder="मुख्याध्यापकांचे नाव..."
                                    className="w-full px-6 py-4.5 bg-white border-2 border-slate-300 rounded-xl text-lg font-extrabold outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 transition-all text-slate-950 shadow-md"
                                  />
                                </div>
                                <div className="space-y-2.5">
                                  <label className="text-lg font-black text-slate-800 block">
                                    समिती अध्यक्षांचे नाव
                                  </label>
                                  <input
                                    type="text"
                                    value={presidentName}
                                    onChange={(e) => setPresidentName(e.target.value)}
                                    placeholder="समिती अध्यक्षांचे नाव प्रविष्ट करा..."
                                    className="w-full px-6 py-4.5 bg-white border-2 border-slate-300 rounded-xl text-lg font-extrabold outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 transition-all text-slate-950 shadow-md"
                                  />
                                </div>
                                <div className="space-y-2.5">
                                  <label className="text-lg font-black text-slate-800 block">
                                    समितीचे नाव (Committee Name)
                                  </label>
                                  <input
                                    type="text"
                                    value={committeeName}
                                    onChange={(e) => setCommitteeName(e.target.value)}
                                    placeholder="उदा. शाळा व्यवस्थापन समिती..."
                                    className="w-full px-6 py-4.5 bg-white border-2 border-slate-300 rounded-xl text-lg font-extrabold outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 transition-all text-slate-950 shadow-md"
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Committee Members List Section */}
                            <div className="space-y-6 pt-8 border-t border-slate-100">
                              <div className="flex items-center justify-between border-b-2 border-slate-100 pb-3">
                                <h3 className="text-lg font-black text-slate-800 uppercase tracking-widest">
                                  २. समिती सदस्यांची नावे
                                </h3>
                                <button
                                  type="button"
                                  onClick={handleAddFormMemberRow}
                                  className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-black uppercase tracking-wider transition-all shadow-md"
                                >
                                  <UserPlus className="size-4" /> सदस्य जोडा
                                </button>
                              </div>

                              <div className="overflow-x-auto border-2 border-slate-300 rounded-2xl bg-white shadow-sm">
                                <table className="w-full text-left border-collapse text-base">
                                  <thead>
                                    <tr className="bg-slate-100 text-slate-800 font-extrabold border-b-2 border-slate-300">
                                      <th className="px-0.5 py-4 text-center w-8">
                                        अ.क्र.
                                      </th>
                                      <th className="px-4 py-4 w-[36%] min-w-[240px]">सदस्याचे नाव</th>
                                      <th className="px-6 py-4 min-w-[160px]">पदनाम (Designation)</th>
                                      <th className="px-6 py-4 min-w-[120px]">पद (Post)</th>
                                      <th className="px-2 py-4 text-center w-28 min-w-[100px]">स्वाक्षरी</th>
                                      <th className="px-6 py-4 text-center w-24">
                                        कृती
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-200 font-extrabold text-slate-950">
                                    {formMembers.map((m: any, idx: number) => (
                                      <tr key={idx} className="hover:bg-slate-50/50">
                                        <td className="px-1 py-4 text-center text-slate-500 font-extrabold text-lg">
                                          {idx + 1}
                                        </td>
                                        <td className="px-4 py-4">
                                          <input
                                            type="text"
                                            value={m.name}
                                            onChange={(e) =>
                                              handleUpdateFormMemberField(
                                                idx,
                                                "name",
                                                e.target.value,
                                              )
                                            }
                                            placeholder="सदस्याचे नाव प्रविष्ट करा..."
                                            className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-lg"
                                          />
                                        </td>
                                        <td className="px-6 py-4 min-w-[200px]">
                                          {m.isCustomPost ? (
                                            <div className="flex gap-2">
                                              <input
                                                type="text"
                                                value={m.post}
                                                onChange={(e) => handleUpdateFormMemberField(idx, "post", e.target.value)}
                                                placeholder="स्वतः लिहा..."
                                                autoFocus
                                                className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-lg"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => handleUpdateFormMemberField(idx, "isCustomPost", false)}
                                                className="p-3 text-slate-500 hover:bg-slate-100 rounded-xl transition-colors border border-transparent hover:border-slate-300"
                                                title="ड्रॉपडाऊनवर परत जा"
                                              >
                                                <X className="size-5" />
                                              </button>
                                            </div>
                                          ) : (
                                            <select
                                              value={m.post}
                                              onChange={(e) => {
                                                if (e.target.value === "__CUSTOM__") {
                                                  handleUpdateFormMemberField(idx, "isCustomPost", true);
                                                  handleUpdateFormMemberField(idx, "post", "");
                                                } else {
                                                  handleUpdateFormMemberField(idx, "post", e.target.value);
                                                }
                                              }}
                                              className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-lg cursor-pointer"
                                            >
                                              <option value="">-- पदनाम निवडा --</option>
                                              {selectedCommittee && getCommitteeDesignations(selectedCommittee.id).map((designation, dIdx) => (
                                                <option key={dIdx} value={designation}>{designation}</option>
                                              ))}
                                              {m.post && selectedCommittee && !getCommitteeDesignations(selectedCommittee.id).includes(m.post) && (
                                                <option value={m.post}>{m.post}</option>
                                              )}
                                              <option value="__CUSTOM__" className="font-bold text-blue-600">-- स्वतः लिहा --</option>
                                            </select>
                                          )}
                                        </td>
                                        <td className="px-6 py-4 min-w-[180px]">
                                          {m.isCustomRole ? (
                                            <div className="flex gap-2">
                                              <input
                                                type="text"
                                                value={m.role}
                                                onChange={(e) => handleUpdateFormMemberField(idx, "role", e.target.value)}
                                                placeholder="स्वतः लिहा..."
                                                autoFocus
                                                className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-lg"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => handleUpdateFormMemberField(idx, "isCustomRole", false)}
                                                className="p-3 text-slate-500 hover:bg-slate-100 rounded-xl transition-colors border border-transparent hover:border-slate-300"
                                                title="ड्रॉपडाऊनवर परत जा"
                                              >
                                                <X className="size-5" />
                                              </button>
                                            </div>
                                          ) : (
                                            <select
                                              value={m.role}
                                              onChange={(e) => {
                                                if (e.target.value === "__CUSTOM__") {
                                                  handleUpdateFormMemberField(idx, "isCustomRole", true);
                                                  handleUpdateFormMemberField(idx, "role", "");
                                                } else {
                                                  handleUpdateFormMemberField(idx, "role", e.target.value);
                                                }
                                              }}
                                              className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-lg cursor-pointer"
                                            >
                                              <option value="">-- पद निवडा --</option>
                                              {COMMITTEE_ROLES.map((roleOpt, rIdx) => (
                                                <option key={rIdx} value={roleOpt}>{roleOpt}</option>
                                              ))}
                                              {m.role && !COMMITTEE_ROLES.includes(m.role) && (
                                                <option value={m.role}>{m.role}</option>
                                              )}
                                              <option value="__CUSTOM__" className="font-bold text-blue-600">-- स्वतः लिहा --</option>
                                            </select>
                                          )}
                                        </td>
                                        <td className="px-2 py-4"></td>
                                        <td className="px-6 py-4 text-center">
                                          <div className="flex items-center justify-center gap-1">
                                            <button
                                              type="button"
                                              disabled={idx === 0}
                                              onClick={() => moveFormMember(idx, "up")}
                                              className="p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded-lg transition-colors border border-transparent disabled:opacity-30 disabled:hover:bg-transparent"
                                              title="वर घ्या"
                                            >
                                              <ChevronUp className="size-5" />
                                            </button>
                                            <button
                                              type="button"
                                              disabled={idx === formMembers.length - 1}
                                              onClick={() => moveFormMember(idx, "down")}
                                              className="p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded-lg transition-colors border border-transparent disabled:opacity-30 disabled:hover:bg-transparent"
                                              title="खाली घ्या"
                                            >
                                              <ChevronDown className="size-5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleRemoveFormMemberRow(idx)
                                              }
                                              className="p-2 text-red-500 hover:bg-red-50 hover:text-red-700 rounded-xl transition-colors border border-transparent hover:border-red-200"
                                              title="काढून टाका"
                                            >
                                              <Trash2 className="size-5" />
                                            </button>
                                          </div>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>

                              {/* Save Primary Details Button */}
                              <div className="flex justify-end pt-4">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await handleSaveCommitteeProfile();
                                    setFormStep(2);
                                  }}
                                  disabled={isSavingProfile}
                                  className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-black uppercase tracking-wider transition-all shadow-md disabled:opacity-50"
                                >
                                  <Save className="size-4" />
                                  {isSavingProfile ? "सेव्ह होत आहे..." : "सेव्ह करा आणि पुढे जा"}
                                </button>
                              </div>

                              {/* Datalists for Comboboxes */}
                              {/* Removed datalists as we are now using select elements */}
                            </div>
                          </>
                        )}

                        {formStep === 2 && (
                          <div className="space-y-8">
                            {/* Committee Info & Member Summary Banner */}
                            <div className="bg-gradient-to-r from-blue-50/90 via-indigo-50/60 to-slate-50 border border-blue-150 p-4 sm:p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                              <div className="flex items-center gap-3.5">
                                <div className="p-3 bg-blue-600 text-white rounded-2xl shadow-sm shrink-0">
                                  <Users className="size-6" />
                                </div>
                                <div className="space-y-1">
                                  <h4 className="text-sm sm:text-base font-black text-slate-900 leading-tight">
                                    समिती प्राथमिक माहिती व सदस्य (Committee Info & Members)
                                  </h4>
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-slate-600">
                                    {schoolName && (
                                      <>
                                        <span>शाळा: <strong className="text-slate-900">{schoolName}</strong></span>
                                        <span className="text-slate-300">•</span>
                                      </>
                                    )}
                                    <span>अध्यक्ष: <strong className="text-slate-900">{presidentName || formMembers.find((m: any) => m.role === "अध्यक्ष")?.name || "________"}</strong></span>
                                    <span className="text-slate-300">•</span>
                                    <span>सदस्य संख्या: <strong className="text-blue-700 font-extrabold">{formMembers.filter((m: any) => m.name?.trim()).length} सदस्य</strong></span>
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => setFormStep(1)}
                                className="flex items-center gap-2 px-5 py-2.5 bg-white hover:bg-blue-600 hover:text-white text-blue-700 font-black rounded-xl text-xs border-2 border-blue-200 hover:border-blue-600 transition-all shadow-sm active:scale-95 cursor-pointer shrink-0"
                              >
                                <Edit2 className="size-4" />
                                समिती सदस्य / माहिती बदला (Edit Members)
                              </button>
                            </div>

                            <div className="space-y-6">
                              {/* Meeting Invitation Navbar & Metadata */}
                              <div className="bg-slate-50 border border-slate-200/80 p-4 sm:p-5 rounded-2xl space-y-4">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                  <div className="space-y-0.5">
                                    <label className="text-xs sm:text-sm font-black text-slate-800 uppercase tracking-wider block">
                                      सभा निमंत्रण पत्र (Select Meeting Invitation)
                                    </label>
                                    <p className="text-xs text-slate-500 font-bold">
                                      सभेचे निमंत्रण पत्र व विषय पत्रिका तयार करण्यासाठी खालील पर्यायावर क्लिक करा.
                                    </p>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => { setSelectedMonth("invitation"); }}
                                  className={`w-full px-3 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-300 cursor-pointer flex items-center justify-center text-center leading-tight min-h-[38px] ${selectedMonth === "invitation"
                                    ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/25 scale-[1.02]"
                                    : "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 hover:border-amber-300 active:scale-95"
                                    }`}
                                >
                                  सभा निमंत्रण
                                </button>
                              </div>

                              {/* Month Selection Navbar & Metadata */}
                              <div className="bg-slate-50 border border-slate-200/80 p-4 sm:p-5 rounded-2xl space-y-4">
                                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                  <div className="space-y-0.5">
                                    <label className="text-xs sm:text-sm font-black text-slate-800 uppercase tracking-wider block">
                                      मासिक सभा महिना निवडा (Select Meeting Month)
                                    </label>
                                    <p className="text-xs text-slate-500 font-bold">
                                      प्रत्येक महिन्यासाठी पूर्व-निर्धारित विषय आणि ठराव लोड करण्यासाठी महिना निवडा.
                                    </p>
                                  </div>
                                  {loadingTemplate && (
                                    <div className="flex items-center gap-2 text-xs font-black text-amber-600 bg-amber-50 border border-amber-100 px-3 py-1 rounded-xl self-start md:self-auto animate-pulse">
                                      <div className="size-3.5 border-2 border-amber-600/30 border-t-amber-600 rounded-full animate-spin" />
                                      <span>टेम्पलेट लोड होत आहे...</span>
                                    </div>
                                  )}
                                </div>

                                {/* Compact Month Grid Navbar */}
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-2.5 pt-0.5">
                                  {(selectedCommittee?.id === "alumni" ? ALUMNI_MEETINGS : ACADEMIC_MONTHS).map((m) => {
                                    const isSelected = selectedMonth === m.id;
                                    const currentIdx = ACADEMIC_MONTHS.findIndex(x => x.id === currentMonth);
                                    const mIdx = ACADEMIC_MONTHS.findIndex(x => x.id === m.id);
                                    const isFuture = selectedCommittee?.id !== "alumni" && mIdx > currentIdx && currentIdx !== -1;
                                    return (
                                      <button
                                        key={m.id}
                                        type="button"
                                        disabled={loadingTemplate || isFuture}
                                        onClick={() => handleMonthChange(m.id)}
                                        className={`px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all duration-300 cursor-pointer flex items-center justify-center text-center leading-tight min-h-[38px] ${isSelected
                                          ? "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/25 scale-[1.02]"
                                          : "bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 hover:border-amber-300 active:scale-95 disabled:opacity-50"
                                          }`}
                                      >
                                        {m.name} ({m.english})
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Year & Date Selection options appearing after month selection */}
                                <AnimatePresence>
                                  {selectedMonth && selectedMonth !== "invitation" && (
                                    <motion.div
                                      initial={{ opacity: 0, height: 0 }}
                                      animate={{ opacity: 1, height: "auto" }}
                                      exit={{ opacity: 0, height: 0 }}
                                      transition={{ duration: 0.3 }}
                                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5 pt-4 border-t border-slate-200 overflow-hidden"
                                    >
                                      {/* 1. Academic Year */}
                                      <div className="space-y-1.5 flex flex-col justify-end">
                                        <div className="flex items-center h-6">
                                          <label className="text-xs sm:text-sm font-black text-slate-800 truncate">
                                            शैक्षणिक वर्ष (Academic Year)
                                          </label>
                                        </div>
                                        <select
                                          value={academicYear}
                                          onChange={(e) => setAcademicYear(e.target.value)}
                                          className="w-full h-12 px-4 bg-white border-2 border-slate-300 rounded-xl text-sm sm:text-base font-extrabold outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 text-slate-900 shadow-sm cursor-pointer transition-all"
                                        >
                                          <option value="२०२४-२५">२०२४-२५</option>
                                          <option value="२०२५-२६">२०२५-२६</option>
                                          <option value="२०२६-२७">२०२६-२७</option>
                                          <option value="२०२७-२८">२०२७-२८</option>
                                        </select>
                                      </div>

                                      {/* 2. Meeting Number */}
                                      <div className="space-y-1.5 flex flex-col justify-end">
                                        <div className="flex items-center h-6">
                                          <label className="text-xs sm:text-sm font-black text-slate-800 truncate">
                                            सभा क्रमांक (Meeting No.)
                                          </label>
                                        </div>
                                        <input
                                          type="text"
                                          value={meetingNumber}
                                          onChange={(e) => setMeetingNumber(e.target.value)}
                                          placeholder="उदा. १, २, ३..."
                                          className="w-full h-12 px-4 bg-white border-2 border-slate-300 rounded-xl text-sm sm:text-base font-extrabold outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 text-slate-900 shadow-sm transition-all"
                                        />
                                      </div>

                                      {/* 3. Meeting Date */}
                                      <div className="space-y-1.5 flex flex-col justify-end">
                                        <div className="flex items-center h-6">
                                          <label className="text-xs sm:text-sm font-black text-slate-800 truncate">
                                            सभा दिनांक (Meeting Date)
                                          </label>
                                        </div>
                                        <div className="relative">
                                          <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 size-4.5 pointer-events-none" />
                                          <input
                                            type="date"
                                            onClick={(e) => { try { e.currentTarget.showPicker(); } catch { } }}
                                            value={meetingDate}
                                            onChange={(e) => handleDateChange(e.target.value)}
                                            className="w-full h-12 pl-11 pr-4 bg-white border-2 border-slate-300 rounded-xl text-sm sm:text-base font-extrabold outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 text-slate-900 cursor-pointer shadow-sm transition-all"
                                          />
                                        </div>
                                      </div>

                                      {/* 4. Meeting Time */}
                                      <div className="space-y-1.5 flex flex-col justify-end">
                                        <div className="flex items-center justify-between gap-1.5 h-6">
                                          <label className="text-xs sm:text-sm font-black text-slate-800 truncate">
                                            सभा वेळ (Meeting Time)
                                          </label>
                                          <span className="shrink-0 whitespace-nowrap text-[11px] font-black text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                                            {formatMeetingTimeMarathi(meetingTime)}
                                          </span>
                                        </div>
                                        <div className="relative">
                                          <Clock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 size-4.5 pointer-events-none" />
                                          <input
                                            type="time"
                                            onClick={(e) => { try { e.currentTarget.showPicker(); } catch { } }}
                                            value={meetingTime}
                                            onChange={(e) => {
                                              setMeetingTime(e.target.value);
                                              if (!invitationTime) {
                                                setInvitationTime(e.target.value);
                                              }
                                            }}
                                            className="w-full h-12 pl-11 pr-4 bg-white border-2 border-slate-300 rounded-xl text-sm sm:text-base font-extrabold outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 text-slate-900 cursor-pointer shadow-sm transition-all"
                                          />
                                        </div>
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            </div>

                            {selectedMonth && selectedMonth !== "invitation" && (
                              <>
                                {/* Complete Primary Info, Intro Paragraph & Committee Members Table Structure (Fully Editable) */}
                                <div className="bg-white border-2 border-slate-300 p-6 sm:p-8 rounded-2xl space-y-8 shadow-sm">
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-slate-100 pb-4">
                                    <div>
                                      <h3 className="text-xl font-black text-slate-900">
                                        १. शाळा व समिती प्राथमिक माहिती
                                      </h3>
                                      <p className="text-xs font-bold text-slate-500 mt-1">
                                        खालील सर्व प्राथमिक माहिती व सदस्यांची यादी थेट संपादित (Edit) करता येईल.
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        await handleSaveCommitteeProfile();
                                        toast.success(lang === "mr" ? "प्राथमिक माहिती व सदस्य यादी जतन झाली!" : "Primary details and members saved!");
                                      }}
                                      disabled={isSavingProfile}
                                      className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-sm disabled:opacity-50 self-start sm:self-auto cursor-pointer"
                                    >
                                      <Save className="size-4" />
                                      {isSavingProfile ? "सेव्ह होत आहे..." : "बदल जतन करा"}
                                    </button>
                                  </div>

                                  {/* Editable Primary Info Fields Box */}
                                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-5 rounded-2xl border-2 border-slate-200">
                                    <div className="space-y-1.5">
                                      <label className="text-slate-700 font-black block text-xs">शाळेचे नाव:</label>
                                      <input
                                        type="text"
                                        value={schoolName}
                                        onChange={(e) => setSchoolName(e.target.value)}
                                        placeholder="शाळेचे नाव..."
                                        className="w-full px-4 py-2.5 bg-white border-2 border-slate-300 rounded-xl text-sm font-extrabold text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 shadow-sm"
                                      />
                                    </div>
                                    <div className="space-y-1.5">
                                      <label className="text-slate-700 font-black block text-xs">समितीचे नाव:</label>
                                      <input
                                        type="text"
                                        value={committeeName}
                                        onChange={(e) => setCommitteeName(e.target.value)}
                                        placeholder="समितीचे नाव..."
                                        className="w-full px-4 py-2.5 bg-white border-2 border-slate-300 rounded-xl text-sm font-extrabold text-blue-700 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 shadow-sm"
                                      />
                                    </div>
                                    <div className="space-y-1.5">
                                      <label className="text-slate-700 font-black block text-xs">मुख्याध्यापक:</label>
                                      <input
                                        type="text"
                                        value={headmasterName}
                                        onChange={(e) => setHeadmasterName(e.target.value)}
                                        placeholder="मुख्याध्यापक नाव..."
                                        className="w-full px-4 py-2.5 bg-white border-2 border-slate-300 rounded-xl text-sm font-extrabold text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 shadow-sm"
                                      />
                                    </div>
                                    <div className="space-y-1.5">
                                      <label className="text-slate-700 font-black block text-xs">समिती अध्यक्ष:</label>
                                      <input
                                        type="text"
                                        value={presidentName}
                                        onChange={(e) => setPresidentName(e.target.value)}
                                        placeholder="अध्यक्ष नाव..."
                                        className="w-full px-4 py-2.5 bg-white border-2 border-slate-300 rounded-xl text-sm font-extrabold text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 shadow-sm"
                                      />
                                    </div>
                                  </div>

                                  {/* Introductory Paragraph Box (Positioned directly between top info box and members table) */}
                                  <div className="space-y-3 pt-2">
                                    <h4 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center justify-between border-b-2 border-slate-100 pb-2">
                                      <span>२. प्रास्ताविक (INTRODUCTORY PARAGRAPH)</span>
                                    </h4>
                                    <div className="bg-slate-50 border-2 border-slate-200 p-4 sm:p-5 rounded-2xl relative space-y-2">
                                      <textarea
                                        value={customIntroText}
                                        onChange={(e) => {
                                          setCustomIntroText(e.target.value);
                                          setIsIntroEdited(true);
                                        }}
                                        placeholder="प्रास्ताविक मजकूर प्रविष्ट करा..."
                                        rows={3}
                                        ref={(el) => {
                                          if (el) {
                                            el.style.height = "auto";
                                            el.style.height = `${Math.max(el.scrollHeight, 100)}px`;
                                          }
                                        }}
                                        onInput={(e) => {
                                          const target = e.currentTarget;
                                          target.style.height = "auto";
                                          target.style.height = `${Math.max(target.scrollHeight, 100)}px`;
                                        }}
                                        className="auto-expand-input w-full min-h-[100px] px-4 sm:px-5 py-3.5 border-2 border-slate-300 rounded-xl bg-white font-extrabold text-slate-950 text-base sm:text-lg leading-relaxed outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 overflow-hidden resize-none [field-sizing:content]"
                                      />
                                    </div>
                                  </div>

                                  {/* Committee Members Table (Shows ONLY filled members) */}
                                  <div className="space-y-3 pt-2">
                                    <div className="flex items-center justify-between border-b-2 border-slate-100 pb-3">
                                      <h4 className="text-sm font-black text-slate-800 uppercase tracking-widest">
                                        ३. समिती सदस्यांची नावे ({formMembers.filter((m: any) => m.name?.trim() || m.post?.trim() || m.role?.trim()).length} सदस्य)
                                      </h4>
                                      <button
                                        type="button"
                                        onClick={handleAddFormMemberRow}
                                        className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer"
                                      >
                                        <UserPlus className="size-4" /> + सदस्य जोडा
                                      </button>
                                    </div>

                                    <div className="overflow-x-auto border-2 border-slate-300 rounded-2xl bg-white shadow-sm">
                                      <table className="w-full text-left border-collapse text-base">
                                        <thead>
                                          <tr className="bg-slate-100 text-slate-800 font-black border-b-2 border-slate-300">
                                            <th className="px-0.5 py-3.5 text-center w-8 border-r border-slate-200">अ.क्र.</th>
                                            <th className="px-4 py-3.5 border-r border-slate-200 w-[36%] min-w-[220px]">सदस्याचे नाव</th>
                                            <th className="px-4 py-3.5 border-r border-slate-200 min-w-[150px]">पदनाम (Designation)</th>
                                            <th className="px-4 py-3.5 border-r border-slate-200 min-w-[110px]">पद (Post)</th>
                                            <th className="px-2 py-3.5 text-center w-28 border-r border-slate-200 min-w-[100px]">स्वाक्षरी</th>
                                            <th className="px-4 py-3.5 text-center w-20">कृती</th>
                                          </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 font-extrabold text-slate-950">
                                          {formMembers
                                            .map((m: any, originalIdx: number) => ({ ...m, originalIdx }))
                                            .filter((m: any) => m.name?.trim() !== "" || m.post?.trim() !== "" || m.role?.trim() !== "").length > 0 ? (
                                            formMembers
                                              .map((m: any, originalIdx: number) => ({ ...m, originalIdx }))
                                              .filter((m: any) => m.name?.trim() !== "" || m.post?.trim() !== "" || m.role?.trim() !== "")
                                              .map((m: any, displayIdx: number) => {
                                                const idx = m.originalIdx;
                                                return (
                                                  <tr key={idx} className="hover:bg-slate-50/50">
                                                    <td className="px-3 py-3 text-center text-slate-500 font-extrabold text-lg border-r border-slate-200">
                                                      {displayIdx + 1}
                                                    </td>
                                                    <td className="px-4 py-3 border-r border-slate-200">
                                                      <input
                                                        type="text"
                                                        value={m.name}
                                                        onChange={(e) => handleUpdateFormMemberField(idx, "name", e.target.value)}
                                                        placeholder="सदस्याचे नाव प्रविष्ट करा..."
                                                        className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-base shadow-sm"
                                                      />
                                                    </td>
                                                    <td className="px-4 py-3 border-r border-slate-200">
                                                      {m.isCustomPost ? (
                                                        <div className="flex gap-2">
                                                          <input
                                                            type="text"
                                                            value={m.post}
                                                            onChange={(e) => handleUpdateFormMemberField(idx, "post", e.target.value)}
                                                            placeholder="स्वतः लिहा..."
                                                            className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-base shadow-sm"
                                                          />
                                                          <button
                                                            type="button"
                                                            onClick={() => handleUpdateFormMemberField(idx, "isCustomPost", false)}
                                                            className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg"
                                                          >
                                                            <X className="size-4" />
                                                          </button>
                                                        </div>
                                                      ) : (
                                                        <select
                                                          value={m.post}
                                                          onChange={(e) => {
                                                            if (e.target.value === "__CUSTOM__") {
                                                              handleUpdateFormMemberField(idx, "isCustomPost", true);
                                                              handleUpdateFormMemberField(idx, "post", "");
                                                            } else {
                                                              handleUpdateFormMemberField(idx, "post", e.target.value);
                                                            }
                                                          }}
                                                          className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-base cursor-pointer shadow-sm"
                                                        >
                                                          <option value="">-- पदनाम निवडा --</option>
                                                          {selectedCommittee && getCommitteeDesignations(selectedCommittee.id).map((designation, dIdx) => (
                                                            <option key={dIdx} value={designation}>{designation}</option>
                                                          ))}
                                                          {m.post && selectedCommittee && !getCommitteeDesignations(selectedCommittee.id).includes(m.post) && (
                                                            <option value={m.post}>{m.post}</option>
                                                          )}
                                                          <option value="__CUSTOM__" className="font-bold text-blue-600">-- स्वतः लिहा --</option>
                                                        </select>
                                                      )}
                                                    </td>
                                                    <td className="px-4 py-3 border-r border-slate-200">
                                                      {m.isCustomRole ? (
                                                        <div className="flex gap-2">
                                                          <input
                                                            type="text"
                                                            value={m.role}
                                                            onChange={(e) => handleUpdateFormMemberField(idx, "role", e.target.value)}
                                                            placeholder="स्वतः लिहा..."
                                                            className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-base shadow-sm"
                                                          />
                                                          <button
                                                            type="button"
                                                            onClick={() => handleUpdateFormMemberField(idx, "isCustomRole", false)}
                                                            className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg"
                                                          >
                                                            <X className="size-4" />
                                                          </button>
                                                        </div>
                                                      ) : (
                                                        <select
                                                          value={m.role}
                                                          onChange={(e) => {
                                                            if (e.target.value === "__CUSTOM__") {
                                                              handleUpdateFormMemberField(idx, "isCustomRole", true);
                                                              handleUpdateFormMemberField(idx, "role", "");
                                                            } else {
                                                              handleUpdateFormMemberField(idx, "role", e.target.value);
                                                            }
                                                          }}
                                                          className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-base cursor-pointer shadow-sm"
                                                        >
                                                          <option value="">-- पद निवडा --</option>
                                                          {COMMITTEE_ROLES.map((roleOpt, rIdx) => (
                                                            <option key={rIdx} value={roleOpt}>{roleOpt}</option>
                                                          ))}
                                                          {m.role && !COMMITTEE_ROLES.includes(m.role) && (
                                                            <option value={m.role}>{m.role}</option>
                                                          )}
                                                          <option value="__CUSTOM__" className="font-bold text-blue-600">-- स्वतः लिहा --</option>
                                                        </select>
                                                      )}
                                                    </td>
                                                    <td className="px-2 py-3 text-center text-slate-400 font-bold italic text-xs border-r border-slate-200">
                                                       स्वाक्षरी
                                                     </td>
                                                    <td className="px-4 py-3 text-center">
                                                      <div className="flex items-center justify-center gap-1">
                                                        <button
                                                          type="button"
                                                          disabled={idx === 0}
                                                          onClick={() => moveFormMember(idx, "up")}
                                                          className="p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded-lg transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                                                          title="वर घ्या"
                                                        >
                                                          <ChevronUp className="size-4" />
                                                        </button>
                                                        <button
                                                          type="button"
                                                          disabled={idx === formMembers.length - 1}
                                                          onClick={() => moveFormMember(idx, "down")}
                                                          className="p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded-lg transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                                                          title="खाली घ्या"
                                                        >
                                                          <ChevronDown className="size-4" />
                                                        </button>
                                                        <button
                                                          type="button"
                                                          onClick={() => handleRemoveFormMemberRow(idx)}
                                                          className="p-2 text-red-500 hover:bg-red-50 hover:text-red-700 rounded-xl transition-colors"
                                                          title="सदस्य काढून टाका"
                                                        >
                                                          <Trash2 className="size-5" />
                                                        </button>
                                                      </div>
                                                    </td>
                                                  </tr>
                                                );
                                              })
                                          ) : (
                                            <tr>
                                              <td colSpan={6} className="px-4 py-8 text-center text-slate-500 font-bold">
                                                कोणताही सदस्य प्रविष्ट केलेला नाही. नवीन सदस्य जोडण्यासाठी वर '+ सदस्य जोडा' वर क्लिक करा.
                                              </td>
                                            </tr>
                                          )}
                                        </tbody>
                                      </table>
                                    </div>
                                  </div>
                                </div>

                                {/* Dynamic Subjects and Resolutions Section */}
                                {selectedMonth && formResolutions.length === 0 ? (
                                  <div className="pt-8 border-t border-slate-100 space-y-6">
                                    <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-8 text-center space-y-4">
                                      <div className="size-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
                                        <Info className="size-8 text-amber-600" />
                                      </div>
                                      <h3 className="text-lg font-black text-amber-800">
                                        या महिन्यासाठी पूर्व-निर्धारित विषय उपलब्ध नाहीत
                                      </h3>
                                      <p className="text-sm font-bold text-amber-600 max-w-lg mx-auto">
                                        तुम्हाला हवे असल्यास तुमचे स्वतःचे विषय आणि ठराव जोडू शकता.
                                        जतन केल्यानंतर ते फक्त तुमच्यासाठी उपलब्ध राहतील.
                                      </p>
                                      {!showCustomForm && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            // Calculate cumulative start resolution number from admin templates cache
                                            if (selectedCommittee && selectedMonth) {
                                              const calcStartNo = getCalculatedStartResolutionNo(selectedCommittee.id, selectedMonth);
                                              setStartResolutionNo(calcStartNo);
                                              // Directly create first resolution with correct number
                                              if (formResolutions.length === 0) {
                                                setFormResolutions([{
                                                  subjectNo: 1,
                                                  resolutionNo: calcStartNo,
                                                  subject: "",
                                                  discussion: "",
                                                  resolution: "",
                                                  remark: "",
                                                  proposer: "",
                                                  seconder: "",
                                                  statusText: "ठराव सर्वानुमते मंजूर करण्यात आला.",
                                                }]);
                                              }
                                            } else {
                                              if (formResolutions.length === 0) {
                                                handleAddFormResolutionRow();
                                              }
                                            }
                                            setShowCustomForm(true);
                                          }}
                                          className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white rounded-xl text-sm font-black uppercase tracking-wider transition-all shadow-lg hover:shadow-xl active:scale-95 cursor-pointer mt-2"
                                        >
                                          <Plus className="size-4" /> विषय आणि ठराव जोडा
                                        </button>
                                      )}
                                    </div>

                                    {/* Custom Resolutions Form for non-current month */}
                                    {showCustomForm && (
                                      <div className="space-y-6 font-sans">
                                        <div className="flex items-center justify-between border-b-2 border-slate-100 pb-3">
                                          <h3 className="text-lg font-black text-slate-800 uppercase tracking-widest">
                                            ३. तुमचे विषय आणि ठराव
                                          </h3>
                                          <div className="flex items-center gap-3">
                                            <button
                                              type="button"
                                              onClick={handleAddFormResolutionRow}
                                              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-black uppercase tracking-wider transition-all shadow-md cursor-pointer"
                                            >
                                              <Plus className="size-4" /> विषय व ठराव जोडा
                                            </button>
                                            {cachedCustomTemplates[selectedMonth] && (
                                              <button
                                                type="button"
                                                onClick={handleRestoreAdminTemplate}
                                                className="flex items-center gap-1.5 px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border-2 border-amber-300 rounded-xl text-sm font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer"
                                                title="या महिन्याचे मूळ ॲडमिन विषय व ठराव रिस्टोअर करा"
                                              >
                                                <RotateCcw className="size-4 text-amber-600" />
                                                <span>मूळ विषय रिस्टोअर करा</span>
                                              </button>
                                            )}
                                            <button
                                              type="button"
                                              onClick={saveTeacherCustomTemplate}
                                              disabled={savingCustomTemplate || formResolutions.length === 0}
                                              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-xl text-sm font-black uppercase tracking-wider transition-all shadow-md disabled:opacity-50 cursor-pointer"
                                            >
                                              {savingCustomTemplate ? (
                                                <>
                                                  <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                                  जतन होत आहे...
                                                </>
                                              ) : (
                                                <>
                                                  <Save className="size-4" /> विषय व ठराव जतन करा
                                                </>
                                              )}
                                            </button>
                                          </div>
                                        </div>

                                        <div className="space-y-6">
                                          {formResolutions.map((res: any, index: number) => (
                                            <div
                                              key={index}
                                              className="bg-white border-2 border-slate-300 p-8 rounded-2xl relative space-y-6 shadow-sm"
                                            >
                                              <div className="absolute top-6 right-6 flex items-center gap-1">
                                                <button
                                                  type="button"
                                                  disabled={index === 0}
                                                  onClick={() => moveFormResolution(index, "up")}
                                                  className="p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded-xl transition-colors border border-transparent disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                                                  title="वर घ्या"
                                                >
                                                  <ChevronUp className="size-5" />
                                                </button>
                                                <button
                                                  type="button"
                                                  disabled={index === formResolutions.length - 1}
                                                  onClick={() => moveFormResolution(index, "down")}
                                                  className="p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded-xl transition-colors border border-transparent disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                                                  title="खाली घ्या"
                                                >
                                                  <ChevronDown className="size-5" />
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    handleRemoveFormResolutionRow(index)
                                                  }
                                                  className="p-2 text-red-500 hover:bg-red-50 hover:text-red-700 rounded-xl transition-colors border border-transparent hover:border-red-200 cursor-pointer"
                                                  title="Delete this block"
                                                >
                                                  <Trash2 className="size-5" />
                                                </button>
                                              </div>

                                              <div className="grid grid-cols-2 gap-6 w-5/6">
                                                <div className="space-y-1.5">
                                                  <label className="text-xs font-black text-slate-500 uppercase tracking-wider block">
                                                    विषय क्रमांक
                                                  </label>
                                                  <input
                                                    type="number"
                                                    value={res.subjectNo}
                                                    onChange={(e) =>
                                                      handleUpdateFormResolutionField(
                                                        index,
                                                        "subjectNo",
                                                        Number(e.target.value),
                                                      )
                                                    }
                                                    className="w-24 px-4 py-3 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-lg text-slate-900 bg-white"
                                                  />
                                                </div>
                                                <div className="space-y-1.5">
                                                  <label className="text-xs font-black text-slate-500 uppercase tracking-wider block">
                                                    ठराव क्रमांक
                                                  </label>
                                                  <input
                                                    type="number"
                                                    value={res.resolutionNo}
                                                    onChange={(e) =>
                                                      handleUpdateFormResolutionField(
                                                        index,
                                                        "resolutionNo",
                                                        Number(e.target.value),
                                                      )
                                                    }
                                                    className="w-24 px-4 py-3 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-lg text-slate-900 bg-white"
                                                  />
                                                </div>
                                              </div>

                                              <div className="space-y-2">
                                                <label className="text-base font-black text-slate-800 tracking-wider block">
                                                  विषय (Subject Title)
                                                </label>
                                                <textarea
                                                  value={res.subject || ""}
                                                  onChange={(e) =>
                                                    handleUpdateFormResolutionField(
                                                      index,
                                                      "subject",
                                                      e.target.value,
                                                    )
                                                  }
                                                  placeholder="उदा. मागील सभेचे इतिवृत्त वाचून मंजूर करणेबाबत."
                                                  rows={2}
                                                  ref={(el) => {
                                                    if (el) {
                                                      el.style.height = "auto";
                                                      el.style.height = `${Math.max(el.scrollHeight, 56)}px`;
                                                    }
                                                  }}
                                                  onInput={(e) => {
                                                    const target = e.currentTarget;
                                                    target.style.height = "auto";
                                                    target.style.height = `${Math.max(target.scrollHeight, 56)}px`;
                                                  }}
                                                  className="auto-expand-input w-full min-h-[56px] px-4 sm:px-5 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-base sm:text-lg placeholder-slate-400 overflow-hidden resize-none leading-snug [field-sizing:content]"
                                                />
                                              </div>

                                              <div className="space-y-2">
                                                <label className="text-base font-black text-slate-800 tracking-wider block">
                                                  ठराव तपशील (Resolution Details)
                                                </label>
                                                <textarea
                                                  value={res.resolution || ""}
                                                  onChange={(e) =>
                                                    handleUpdateFormResolutionField(
                                                      index,
                                                      "resolution",
                                                      e.target.value,
                                                    )
                                                  }
                                                  placeholder="ठरावाचा सविस्तर तपशील लिहा..."
                                                  rows={4}
                                                  data-min-height="120"
                                                  ref={(el) => {
                                                    if (el) {
                                                      el.style.height = "auto";
                                                      el.style.height = `${Math.max(el.scrollHeight, 120)}px`;
                                                    }
                                                  }}
                                                  onInput={(e) => {
                                                    const target = e.currentTarget;
                                                    target.style.height = "auto";
                                                    target.style.height = `${Math.max(target.scrollHeight, 120)}px`;
                                                  }}
                                                  className="auto-expand-input w-full min-h-[120px] px-5 py-3.5 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-base sm:text-lg placeholder-slate-400 overflow-hidden resize-none leading-relaxed [field-sizing:content]"
                                                />
                                              </div>

                                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                                                <div className="space-y-2">
                                                  <label className="text-base font-black text-slate-800 tracking-wider block">
                                                    सूचक (Proposer)
                                                  </label>
                                                  <select
                                                    value={res.proposer}
                                                    onChange={(e) =>
                                                      handleUpdateFormResolutionField(
                                                        index,
                                                        "proposer",
                                                        e.target.value,
                                                      )
                                                    }
                                                    className="w-full px-5 py-3.5 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 bg-white font-extrabold text-slate-950 text-lg cursor-pointer shadow-sm"
                                                  >
                                                    <option value="">-- सूचक निवडा --</option>
                                                    {formMembers.map(
                                                      (m: any, mIdx: number) =>
                                                        m.name && (
                                                          <option key={mIdx} value={m.name}>
                                                            {m.name} ({m.post})
                                                          </option>
                                                        ),
                                                    )}
                                                  </select>
                                                </div>
                                                <div className="space-y-2">
                                                  <label className="text-base font-black text-slate-800 tracking-wider block">
                                                    अनुमोदक (Seconder)
                                                  </label>
                                                  <select
                                                    value={res.seconder}
                                                    onChange={(e) =>
                                                      handleUpdateFormResolutionField(
                                                        index,
                                                        "seconder",
                                                        e.target.value,
                                                      )
                                                    }
                                                    className="w-full px-5 py-3.5 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 bg-white font-extrabold text-slate-950 text-lg cursor-pointer shadow-sm"
                                                  >
                                                    <option value="">-- अनुमोदक निवडा --</option>
                                                    {formMembers.map(
                                                      (m: any, mIdx: number) =>
                                                        m.name && (
                                                          <option key={mIdx} value={m.name}>
                                                            {m.name} ({m.post})
                                                          </option>
                                                        ),
                                                    )}
                                                  </select>
                                                </div>
                                              </div>
                                            </div>
                                          ))}
                                        </div>

                                        {/* Save Custom Template Button (bottom) */}
                                        {formResolutions.length > 0 && (
                                          <div className="flex items-center justify-end pt-4">
                                            <button
                                              type="button"
                                              onClick={saveTeacherCustomTemplate}
                                              disabled={savingCustomTemplate}
                                              className="flex items-center gap-2 px-8 py-3.5 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-xl text-sm font-black uppercase tracking-wider transition-all shadow-lg hover:shadow-xl disabled:opacity-50 cursor-pointer"
                                            >
                                              {savingCustomTemplate ? (
                                                <>
                                                  <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                                  जतन होत आहे...
                                                </>
                                              ) : (
                                                <>
                                                  <Save className="size-4" /> विषय व ठराव जतन करा
                                                </>
                                              )}
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="space-y-6 pt-8 border-t border-slate-100 font-sans">
                                    <div className="flex items-center justify-between border-b-2 border-slate-100 pb-3">
                                      <h3 className="text-lg font-black text-slate-800 uppercase tracking-widest">
                                        ३. विषय आणि ठराव तपशील
                                      </h3>
                                      <div className="flex items-center gap-3">
                                        {cachedCustomTemplates[selectedMonth] && (
                                          <button
                                            type="button"
                                            onClick={handleRestoreAdminTemplate}
                                            className="flex items-center gap-1.5 px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border-2 border-amber-300 rounded-xl text-sm font-black uppercase tracking-wider transition-all shadow-sm cursor-pointer"
                                            title="या महिन्याचे मूळ ॲडमिन विषय व ठराव रिस्टोअर करा"
                                          >
                                            <RotateCcw className="size-4 text-amber-600" />
                                            <span>मूळ विषय रिस्टोअर करा</span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={handleAddFormResolutionRow}
                                          className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-black uppercase tracking-wider transition-all shadow-md cursor-pointer"
                                        >
                                          <Plus className="size-4" /> विषय व ठराव जोडा
                                        </button>
                                      </div>
                                    </div>

                                    <div className="space-y-6">
                                      {formResolutions.map((res: any, index: number) => (
                                        <div
                                          key={index}
                                          className="bg-white border-2 border-slate-300 p-8 rounded-2xl relative space-y-6 shadow-sm"
                                        >
                                          <div className="absolute top-6 right-6 flex items-center gap-1">
                                            <button
                                              type="button"
                                              disabled={index === 0}
                                              onClick={() => moveFormResolution(index, "up")}
                                              className="p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded-xl transition-colors border border-transparent disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                                              title="वर घ्या"
                                            >
                                              <ChevronUp className="size-5" />
                                            </button>
                                            <button
                                              type="button"
                                              disabled={index === formResolutions.length - 1}
                                              onClick={() => moveFormResolution(index, "down")}
                                              className="p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 rounded-xl transition-colors border border-transparent disabled:opacity-30 disabled:hover:bg-transparent cursor-pointer"
                                              title="खाली घ्या"
                                            >
                                              <ChevronDown className="size-5" />
                                            </button>
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleRemoveFormResolutionRow(index)
                                              }
                                              className="p-2 text-red-500 hover:bg-red-50 hover:text-red-700 rounded-xl transition-colors border border-transparent hover:border-red-200 cursor-pointer"
                                              title="Delete this block"
                                            >
                                              <Trash2 className="size-5" />
                                            </button>
                                          </div>

                                          <div className="grid grid-cols-2 gap-6 w-5/6">
                                            <div className="space-y-1.5">
                                              <label className="text-xs font-black text-slate-500 uppercase tracking-wider block">
                                                विषय क्रमांक
                                              </label>
                                              <input
                                                type="number"
                                                value={res.subjectNo}
                                                onChange={(e) =>
                                                  handleUpdateFormResolutionField(
                                                    index,
                                                    "subjectNo",
                                                    Number(e.target.value),
                                                  )
                                                }
                                                className="w-24 px-4 py-3 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-lg text-slate-900 bg-white"
                                              />
                                            </div>
                                            <div className="space-y-1.5">
                                              <label className="text-xs font-black text-slate-500 uppercase tracking-wider block">
                                                ठराव क्रमांक
                                              </label>
                                              <input
                                                type="number"
                                                value={res.resolutionNo}
                                                onChange={(e) =>
                                                  handleUpdateFormResolutionField(
                                                    index,
                                                    "resolutionNo",
                                                    Number(e.target.value),
                                                  )
                                                }
                                                className="w-24 px-4 py-3 border-2 border-slate-300 rounded-lg outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-lg text-slate-900 bg-white"
                                              />
                                            </div>
                                          </div>

                                          <div className="space-y-2">
                                            <label className="text-base font-black text-slate-800 tracking-wider block">
                                              विषय (Subject Title)
                                            </label>
                                            <textarea
                                              value={res.subject || ""}
                                              onChange={(e) =>
                                                handleUpdateFormResolutionField(
                                                  index,
                                                  "subject",
                                                  e.target.value,
                                                )
                                              }
                                              placeholder="उदा. मागील सभेचे इतिवृत्त वाचून मंजूर करणेबाबत."
                                              rows={2}
                                              ref={(el) => {
                                                if (el) {
                                                  el.style.height = "auto";
                                                  el.style.height = `${Math.max(el.scrollHeight, 56)}px`;
                                                }
                                              }}
                                              onInput={(e) => {
                                                const target = e.currentTarget;
                                                target.style.height = "auto";
                                                target.style.height = `${Math.max(target.scrollHeight, 56)}px`;
                                              }}
                                              className="auto-expand-input w-full min-h-[56px] px-4 sm:px-5 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-base sm:text-lg placeholder-slate-400 overflow-hidden resize-none leading-snug [field-sizing:content]"
                                            />
                                          </div>



                                          <div className="space-y-2">
                                            <label className="text-base font-black text-slate-800 tracking-wider block">
                                              ठराव तपशील (Resolution Details)
                                            </label>
                                            <textarea
                                              value={res.resolution || ""}
                                              onChange={(e) =>
                                                handleUpdateFormResolutionField(
                                                  index,
                                                  "resolution",
                                                  e.target.value,
                                                )
                                              }
                                              placeholder="ठरावाचा सविस्तर तपशील लिहा..."
                                              rows={4}
                                              data-min-height="120"
                                              ref={(el) => {
                                                if (el) {
                                                  el.style.height = "auto";
                                                  el.style.height = `${Math.max(el.scrollHeight, 120)}px`;
                                                }
                                              }}
                                              onInput={(e) => {
                                                const target = e.currentTarget;
                                                target.style.height = "auto";
                                                target.style.height = `${Math.max(target.scrollHeight, 120)}px`;
                                              }}
                                              className="auto-expand-input w-full min-h-[120px] px-5 py-3.5 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-base sm:text-lg placeholder-slate-400 overflow-hidden resize-none leading-relaxed [field-sizing:content]"
                                            />
                                          </div>



                                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                                            <div className="space-y-2">
                                              <label className="text-base font-black text-slate-800 tracking-wider block">
                                                सूचक (Proposer)
                                              </label>
                                              <select
                                                value={res.proposer}
                                                onChange={(e) =>
                                                  handleUpdateFormResolutionField(
                                                    index,
                                                    "proposer",
                                                    e.target.value,
                                                  )
                                                }
                                                className="w-full px-5 py-3.5 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 bg-white font-extrabold text-slate-950 text-lg cursor-pointer shadow-sm"
                                              >
                                                <option value="">-- सूचक निवडा --</option>
                                                {formMembers.map(
                                                  (m: any, mIdx: number) =>
                                                    m.name && (
                                                      <option key={mIdx} value={m.name}>
                                                        {m.name} ({m.post})
                                                      </option>
                                                    ),
                                                )}
                                              </select>
                                            </div>
                                            <div className="space-y-2">
                                              <label className="text-base font-black text-slate-800 tracking-wider block">
                                                अनुमोदक (Seconder)
                                              </label>
                                              <select
                                                value={res.seconder}
                                                onChange={(e) =>
                                                  handleUpdateFormResolutionField(
                                                    index,
                                                    "seconder",
                                                    e.target.value,
                                                  )
                                                }
                                                className="w-full px-5 py-3.5 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 bg-white font-extrabold text-slate-950 text-lg cursor-pointer shadow-sm"
                                              >
                                                <option value="">-- अनुमोदक निवडा --</option>
                                                {formMembers.map(
                                                  (m: any, mIdx: number) =>
                                                    m.name && (
                                                      <option key={mIdx} value={m.name}>
                                                        {m.name} ({m.post})
                                                      </option>
                                                    ),
                                                )}
                                              </select>
                                            </div>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Outro Paragraph Section */}
                                {selectedMonth && (
                                  <div className="space-y-6 pt-8 border-t border-slate-100 font-sans">
                                    <div className="border-b-2 border-slate-100 pb-3">
                                      <h3 className="text-lg font-black text-slate-800 uppercase tracking-widest">
                                        ४. आभार प्रदर्शन व सभा सांगता परिच्छेद
                                      </h3>
                                    </div>

                                    <div className="bg-white border-2 border-slate-300 p-8 rounded-2xl shadow-sm space-y-4">
                                      <label className="text-base font-black text-slate-800 tracking-wider block">
                                        परिच्छेद मजकूर (Paragraph Details)
                                      </label>
                                      <textarea
                                        value={formOutroText}
                                        onChange={(e) => setFormOutroText(e.target.value)}
                                        placeholder="उदा. ऐन वेळेस उपस्थित होणाऱ्या विषयांवर चर्चा करून..."
                                        rows={3}
                                        ref={(el) => {
                                          if (el) {
                                            el.style.height = "auto";
                                            el.style.height = `${Math.max(el.scrollHeight, 110)}px`;
                                          }
                                        }}
                                        onInput={(e) => {
                                          const target = e.currentTarget;
                                          target.style.height = "auto";
                                          target.style.height = `${Math.max(target.scrollHeight, 110)}px`;
                                        }}
                                        className="auto-expand-input w-full min-h-[110px] px-4 sm:px-5 py-3.5 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600 font-extrabold text-slate-950 bg-white text-base sm:text-lg placeholder-slate-400 overflow-hidden resize-none leading-relaxed [field-sizing:content]"
                                      />
                                    </div>
                                  </div>
                                )}

                                {/* Form Submission Button */}
                                <div className="border-t border-slate-100 pt-8 flex items-center justify-end">
                                  <button
                                    type="button"
                                    onClick={handleSaveMeeting}
                                    disabled={isSubmitting}
                                    className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-2xl px-16 py-5 shadow-xl hover:shadow-2xl hover:opacity-95 disabled:opacity-50 transition-all text-sm font-black uppercase tracking-widest flex items-center gap-2"
                                  >
                                    {isSubmitting ? (
                                      <>
                                        <div className="size-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        जतन होत आहे...
                                      </>
                                    ) : (
                                      <>
                                        <CheckCircle2 size={18} /> बैठक नोंद जतन करा
                                      </>
                                    )}
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )}



                    {/* Inline सभा निमंत्रण content when selectedMonth is 'invitation' */}
                    {activeTab === "form" && selectedMonth === "invitation" && (
                      <div className="p-4 sm:p-8 md:p-12 space-y-8 md:space-y-10">
                        {/* Title & Subtitle */}
                        <div className="text-center space-y-3 bg-gradient-to-r from-blue-50/50 via-slate-50 to-indigo-50/50 p-6 rounded-2xl border border-slate-200">
                          <input
                            type="text"
                            value={invitationTitle}
                            onChange={(e) => setInvitationTitle(e.target.value)}
                            className="w-full text-center text-xl md:text-2xl font-black text-slate-800 tracking-tight bg-transparent border-b-2 border-dashed border-slate-300 focus:border-blue-600 outline-none pb-1"
                          />
                          <input
                            type="text"
                            value={invitationSubtitle}
                            onChange={(e) => setInvitationSubtitle(e.target.value)}
                            className="w-full text-center text-base text-slate-500 font-bold bg-transparent border-b border-dashed border-slate-200 focus:border-blue-400 outline-none"
                          />
                        </div>

                        {/* School Info Row */}
                        <div className="space-y-6">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                              <label className="text-sm font-black text-slate-700 block">शाळेचे नाव</label>
                              <input
                                type="text"
                                value={schoolName}
                                onChange={(e) => setSchoolName(e.target.value)}
                                placeholder="शाळेचे नाव प्रविष्ट करा..."
                                className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base"
                              />
                            </div>
                            <div className="grid grid-cols-3 gap-4">
                              <div className="space-y-2">
                                <label className="text-sm font-black text-slate-700 block">गाव</label>
                                <input
                                  type="text"
                                  value={invitationVillage}
                                  onChange={(e) => setInvitationVillage(e.target.value)}
                                  placeholder="गाव"
                                  className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base"
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-sm font-black text-slate-700 block">तालुका</label>
                                <input
                                  type="text"
                                  value={invitationTaluka}
                                  onChange={(e) => setInvitationTaluka(e.target.value)}
                                  placeholder="ता."
                                  className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base"
                                />
                              </div>
                              <div className="space-y-2">
                                <label className="text-sm font-black text-slate-700 block">जिल्हा</label>
                                <input
                                  type="text"
                                  value={invitationDistrict}
                                  onChange={(e) => setInvitationDistrict(e.target.value)}
                                  placeholder="जि."
                                  className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base"
                                />
                              </div>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                              <label className="text-sm font-black text-slate-700 block">पत्र क्र.</label>
                              <input
                                type="text"
                                value={invitationOutwardNo}
                                onChange={(e) => setInvitationOutwardNo(e.target.value)}
                                placeholder="पत्र क्रमांक"
                                className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-black text-slate-700 block">पत्र दिनांक</label>
                              <input
                                type="date"
                                onClick={(e) => { try { e.currentTarget.showPicker(); } catch { } }}
                                value={invitationLetterDate}
                                onChange={(e) => setInvitationLetterDate(e.target.value)}
                                className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base cursor-pointer"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Recipient Section */}
                        <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-6 space-y-4">
                          <h3 className="text-base font-black text-slate-800 uppercase tracking-wider border-b border-slate-200 pb-2">प्रति</h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                              <label className="text-sm font-black text-slate-700 block">श्री./सौ.</label>
                              <div className="space-y-2">
                                <select
                                  value={invitationMemberName}
                                  onChange={(e) => {
                                    const selectedName = e.target.value;
                                    setInvitationMemberName(selectedName);
                                    const member = formMembers.find((m: any) => m.name === selectedName);
                                    if (member) {
                                      setInvitationMemberPost(member?.post || member?.role || "");
                                    }
                                  }}
                                  className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base cursor-pointer"
                                >
                                  <option value="">-- सदस्य निवडा किंवा खाली नाव टाइप करा --</option>
                                  {formMembers.filter((m: any) => m.name?.trim()).map((m: any, i: number) => (
                                    <option key={i} value={m.name}>{m.name}</option>
                                  ))}
                                </select>
                                <input
                                  type="text"
                                  value={invitationMemberName}
                                  onChange={(e) => setInvitationMemberName(e.target.value)}
                                  placeholder="किंवा सदस्याचे नाव टाइप करा..."
                                  className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 font-bold text-slate-950 bg-white text-base"
                                />
                              </div>
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-black text-slate-700 block">पद / सदस्य</label>
                              <input
                                type="text"
                                value={invitationMemberPost}
                                onChange={(e) => setInvitationMemberPost(e.target.value)}
                                placeholder="पद / सदस्य"
                                className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Subject */}
                        <div className="space-y-2">
                          <label className="text-sm font-black text-slate-700 block">विषय</label>
                          <input
                            type="text"
                            value={invitationSubject}
                            onChange={(e) => setInvitationSubject(e.target.value)}
                            className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base"
                          />
                        </div>

                        {/* Body Text */}
                        <div className="bg-blue-50/50 border border-blue-100 rounded-2xl p-6 space-y-4">
                          <div className="space-y-2">
                            <label className="text-sm font-black text-slate-700 block">आदरार्थी संबोधन</label>
                            <input
                              type="text"
                              value={invitationSalutation}
                              onChange={(e) => setInvitationSalutation(e.target.value)}
                              className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl font-bold text-slate-950 bg-white text-base outline-none focus:border-blue-600"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-black text-slate-700 block">निमंत्रण मजकूर (परिच्छेद १)</label>
                            <textarea
                              value={invitationBodyParagraph1}
                              ref={(el) => {
                                if (el) {
                                  el.style.height = "auto";
                                  el.style.height = `${el.scrollHeight}px`;
                                }
                              }}
                              onInput={(e) => {
                                const target = e.currentTarget;
                                target.style.height = "auto";
                                target.style.height = `${target.scrollHeight}px`;
                              }}
                              onChange={(e) => setInvitationBodyParagraph1(e.target.value)}
                              className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl font-bold text-slate-900 bg-white text-base outline-none focus:border-blue-600 leading-relaxed resize-none overflow-hidden transition-all"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-sm font-black text-slate-700 block">निमंत्रण मजकूर (परिच्छेद २)</label>
                            <textarea
                              value={invitationBodyParagraph2}
                              ref={(el) => {
                                if (el) {
                                  el.style.height = "auto";
                                  el.style.height = `${el.scrollHeight}px`;
                                }
                              }}
                              onInput={(e) => {
                                const target = e.currentTarget;
                                target.style.height = "auto";
                                target.style.height = `${target.scrollHeight}px`;
                              }}
                              onChange={(e) => setInvitationBodyParagraph2(e.target.value)}
                              className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl font-bold text-slate-900 bg-white text-base outline-none focus:border-blue-600 leading-relaxed resize-none overflow-hidden transition-all"
                            />
                          </div>
                        </div>

                        {/* Meeting Details */}
                        <div className="bg-white border-2 border-slate-200 rounded-2xl p-6 space-y-4">
                          <h3 className="text-base font-black text-slate-800 uppercase tracking-wider border-b border-slate-200 pb-2">सभेचा तपशील</h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                              <label className="text-sm font-black text-slate-700 block">दिनांक</label>
                              <input
                                type="date"
                                onClick={(e) => { try { e.currentTarget.showPicker(); } catch { } }}
                                value={invitationDate}
                                onChange={(e) => {
                                  const dateVal = e.target.value;
                                  setInvitationDate(dateVal);
                                  if (dateVal) {
                                    const dayNames = ["रविवार", "सोमवार", "मंगळवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
                                    const d = new Date(dateVal);
                                    setInvitationDay(dayNames[d.getDay()] || "");
                                  } else {
                                    setInvitationDay("");
                                  }
                                }}
                                className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base cursor-pointer"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-black text-slate-700 block">वार</label>
                              <select
                                value={invitationDay}
                                onChange={(e) => setInvitationDay(e.target.value)}
                                className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base cursor-pointer"
                              >
                                <option value="">-- वार निवडा --</option>
                                <option value="सोमवार">सोमवार</option>
                                <option value="मंगळवार">मंगळवार</option>
                                <option value="बुधवार">बुधवार</option>
                                <option value="गुरुवार">गुरुवार</option>
                                <option value="शुक्रवार">शुक्रवार</option>
                                <option value="शनिवार">शनिवार</option>
                                <option value="रविवार">रविवार</option>
                              </select>
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-black text-slate-700 block">वेळ</label>
                              <input
                                type="time"
                                value={invitationTime}
                                onChange={(e) => setInvitationTime(e.target.value)}
                                className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base"
                              />
                            </div>
                            <div className="space-y-2">
                              <label className="text-sm font-black text-slate-700 block">स्थळ</label>
                              <input
                                type="text"
                                value={invitationVenue}
                                onChange={(e) => setInvitationVenue(e.target.value)}
                                placeholder="उदा. जिल्हा परिषद प्राथमिक शाळा..."
                                className="w-full px-4 py-3 border-2 border-slate-300 rounded-xl outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 font-bold text-slate-950 bg-white text-base"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Agenda Items */}
                        <div className="bg-white border-2 border-slate-200 rounded-2xl p-6 space-y-4">
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-3">
                            <h3 className="text-base font-black text-slate-800 uppercase tracking-wider">सभेची विषयपत्रिका</h3>

                            {/* Month Selector inside सभेची विषयपत्रिका */}
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
                              <label className="text-sm font-black text-slate-700">महिना निवडा (Select Month):</label>
                              <select
                                value={invitationSelectedMonth}
                                onChange={(e) => setInvitationSelectedMonth(e.target.value)}
                                className="px-4 py-2 border-2 border-slate-300 rounded-xl font-black text-slate-900 bg-white text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 cursor-pointer shadow-sm min-h-[38px] transition-all"
                              >
                                <option value="">-- महिना निवडा --</option>
                                {(selectedCommittee?.id === "alumni" ? ALUMNI_MEETINGS : ACADEMIC_MONTHS).map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.name} ({m.english})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <button
                              type="button"
                              onClick={() => setInvitationAgendaItems([...invitationAgendaItems, ""])}
                              className="flex items-center gap-1.5 px-4 py-2 bg-amber-50 text-amber-700 rounded-xl text-sm font-black hover:bg-amber-100 transition-all cursor-pointer border border-amber-200 self-start md:self-auto shrink-0 shadow-sm"
                            >
                              <Plus size={16} /> नवीन विषय जोडा
                            </button>
                          </div>
                          {invitationAgendaItems.length > 0 ? (
                            <div className="space-y-3">
                              {invitationAgendaItems.map((item, i) => (
                                <div key={i} className="flex items-start gap-2.5 sm:gap-3 bg-slate-50 border border-slate-200 rounded-xl p-2 sm:px-4 sm:py-2.5 transition-all">
                                  <span className="text-base font-black text-amber-600 shrink-0 pt-2.5 select-none">{i + 1}.</span>
                                  <textarea
                                    value={item}
                                    ref={(el) => {
                                      if (el) {
                                        el.style.height = "auto";
                                        el.style.height = `${Math.max(el.scrollHeight, 46)}px`;
                                      }
                                    }}
                                    onInput={(e) => {
                                      const target = e.currentTarget;
                                      target.style.height = "auto";
                                      target.style.height = `${Math.max(target.scrollHeight, 46)}px`;
                                    }}
                                    onChange={(e) => {
                                      const updated = [...invitationAgendaItems];
                                      updated[i] = e.target.value;
                                      setInvitationAgendaItems(updated);
                                    }}
                                    placeholder={`विषय ${i + 1} प्रविष्ट करा...`}
                                    className="w-full bg-white px-3 sm:px-4 py-2.5 border-2 border-slate-300 rounded-xl text-sm sm:text-base font-bold text-slate-950 outline-none focus:border-blue-600 resize-none overflow-hidden leading-relaxed transition-all"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updated = invitationAgendaItems.filter((_, idx) => idx !== i);
                                      setInvitationAgendaItems(updated);
                                    }}
                                    className="p-2 text-slate-400 hover:text-red-600 transition-colors shrink-0 cursor-pointer pt-2.5"
                                    title="विषय हटवा"
                                  >
                                    <Trash2 size={18} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-center py-6 text-slate-400">
                              <p className="text-base font-bold">
                                {(() => {
                                  if (selectedCommittee?.id !== "alumni" && invitationSelectedMonth) {
                                    const currentIdx = ACADEMIC_MONTHS.findIndex(x => x.id === currentMonth);
                                    const mIdx = ACADEMIC_MONTHS.findIndex(x => x.id === invitationSelectedMonth);
                                    if (currentIdx !== -1 && mIdx > currentIdx) {
                                      return "भविष्यातील महिन्याचे विषय पाहता येणार नाहीत (चालू किंवा मागील महिना निवडा).";
                                    }
                                  }
                                  return (invitationSelectedMonth || invitationDate)
                                    ? "या महिन्यासाठी विषय आढळले नाहीत."
                                    : "विषय पाहण्यासाठी महिना किंवा दिनांक निवडा अथवा वरील बतनावरून नवीन विषय जोडा.";
                                })()}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Footer Note */}
                        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-2">
                          <label className="text-sm font-black text-amber-900 block">तळटीप / विनंती मजकूर</label>
                          <textarea
                            value={invitationFooterNote}
                            ref={(el) => {
                              if (el) {
                                el.style.height = "auto";
                                el.style.height = `${el.scrollHeight}px`;
                              }
                            }}
                            onInput={(e) => {
                              const target = e.currentTarget;
                              target.style.height = "auto";
                              target.style.height = `${target.scrollHeight}px`;
                            }}
                            onChange={(e) => setInvitationFooterNote(e.target.value)}
                            className="w-full px-4 py-3 border border-amber-300 rounded-xl font-bold text-slate-900 bg-white text-base outline-none focus:border-amber-500 leading-relaxed resize-none overflow-hidden transition-all"
                          />
                        </div>

                        {/* Signature */}
                        <div className="flex justify-end pt-4">
                          <div className="text-center space-y-2 w-72">
                            <div className="w-full border-b-2 border-slate-400 h-10" />
                            <input
                              type="text"
                              value={invitationSignatoryTitle}
                              onChange={(e) => setInvitationSignatoryTitle(e.target.value)}
                              className="w-full text-center text-base font-black text-slate-800 bg-transparent border-b border-dashed border-slate-300 focus:border-blue-600 outline-none"
                            />
                            <input
                              type="text"
                              value={invitationSignatoryOrg}
                              onChange={(e) => setInvitationSignatoryOrg(e.target.value)}
                              className="w-full text-center text-base font-bold text-slate-600 bg-transparent border-b border-dashed border-slate-300 focus:border-blue-600 outline-none"
                            />
                          </div>
                        </div>

                        {/* Download PDF Action Button */}
                        <div className="flex justify-center pt-6 border-t-2 border-slate-200">
                          <button
                            type="button"
                            onClick={handleDownloadInvitationPdf}
                            disabled={isGeneratingInvitationPdf}
                            className="bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700 text-white rounded-2xl px-12 py-4 shadow-xl hover:shadow-2xl hover:scale-[1.02] active:scale-95 transition-all text-base font-black uppercase tracking-wider flex items-center gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            {isGeneratingInvitationPdf ? (
                              <>
                                <Loader2 size={22} className="animate-spin" /> निमंत्रण पत्र डाऊनलोड होत आहे...
                              </>
                            ) : (
                              <>
                                <Download size={22} /> निमंत्रण पत्र PDF डाउनलोड करा
                              </>
                            )}
                          </button>
                        </div>

                        {/* Off-screen PDF Printable Container (exact match with docx template reference) */}
                        <div style={{ position: "absolute", left: "-9999px", top: 0 }}>
                          <div
                            id="invitation-pdf-content"
                            style={{
                              width: "794px",
                              boxSizing: "border-box",
                              margin: "0 auto",
                              fontFamily: "'Noto Sans Devanagari', 'Inter', sans-serif",
                            }}
                            className="p-7 bg-white text-slate-900 leading-relaxed text-sm space-y-3 border-4 border-double border-slate-900"
                          >
                            {/* Title Header */}
                            <div className="text-center pb-2 border-b-2 border-slate-900 space-y-0.5">
                              <h1 className="text-xl font-black tracking-wide text-slate-900">
                                {invitationTitle || `॥ ${currentCommName} सभा – निमंत्रण ॥`}
                              </h1>
                              {invitationSubtitle && (
                                <p className="text-sm font-bold text-slate-700">{invitationSubtitle}</p>
                              )}
                            </div>

                            {/* Metadata Header Row */}
                            <div className="space-y-1 text-sm font-bold pt-0.5">
                              <div className="flex justify-between items-center border-b border-slate-300 pb-1.5">
                                <div><span className="font-black">शाळेचे नाव :</span> {schoolName || "____________________"}</div>
                                <div><span className="font-black">गाव :</span> {invitationVillage || "____________"}</div>
                                <div><span className="font-black">ता. :</span> {invitationTaluka || "____________"}</div>
                                <div><span className="font-black">जि. :</span> {invitationDistrict || "____________"}</div>
                              </div>
                              <div className="flex justify-between items-center pt-1">
                                <div><span className="font-black">पत्र क्र. :</span> {invitationOutwardNo || "____________"}</div>
                                <div><span className="font-black">दिनांक :</span> {invitationLetterDate ? formatDateToDDMMYYYY(invitationLetterDate, "/") : "____/____/20____"}</div>
                              </div>
                            </div>

                            {/* Recipient Section */}
                            <div className="space-y-0.5 pt-1 text-sm font-bold">
                              <p className="font-black text-base">प्रति,</p>
                              <p><span className="font-black">श्री./सौ. :</span> {invitationMemberName || "____________________________"}</p>
                              <p><span className="font-black">पद / सदस्य :</span> {invitationMemberPost || "________________________"}</p>
                            </div>

                            {/* Subject */}
                            <div className="pt-0.5 text-sm font-black underline underline-offset-4">
                              विषय : {invitationSubject || `${currentCommName} सभेस उपस्थित राहण्याबाबत.`}
                            </div>

                            {/* Body Paragraphs */}
                            <div className="space-y-1 pt-0.5 text-sm font-medium text-justify leading-relaxed">
                              <p className="font-black">{invitationSalutation || "महोदय / महोदया,"}</p>
                              <p className="indent-6">
                                {invitationBodyParagraph1 || `आपणास अत्यंत आनंदाने व आदराने आमंत्रित करण्यात येते की, आपल्या शाळेच्या ${currentCommName} ची सभा खालील दिलेल्या वेळ व ठिकाणी आयोजित करण्यात आली आहे.`}
                              </p>
                              <p className="indent-6">
                                {invitationBodyParagraph2 || "शाळेच्या शैक्षणिक, प्रशासकीय तसेच सर्वांगीण विकासासंदर्भातील महत्त्वाच्या विषयांवर चर्चा करून आवश्यक निर्णय घेण्यासाठी आपल्या उपस्थितीची आवश्यकता आहे. तरी आपण खालील वेळेनुसार सभेस उपस्थित राहावे, ही नम्र विनंती."}
                              </p>
                            </div>

                            {/* Meeting Details Box */}
                            <div className="border-2 border-slate-900 rounded-lg p-2.5 space-y-1 bg-slate-50/60">
                              <h2 className="text-sm font-black underline border-b border-slate-300 pb-0.5 text-slate-900">सभेचा तपशील</h2>
                              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm font-bold">
                                <div><span className="font-black">दिनांक :</span> {invitationDate ? formatDateToDDMMYYYY(invitationDate, "/") : "__________________"}</div>
                                <div><span className="font-black">वार :</span> {invitationDay || "__________________"}</div>
                                <div><span className="font-black">वेळ :</span> {invitationTime ? formatMeetingTimeMarathi(invitationTime) : "__________________"}</div>
                                <div><span className="font-black">स्थळ :</span> {invitationVenue || schoolName || "__________________"}</div>
                              </div>
                            </div>

                            {/* Agenda Items */}
                            <div className="space-y-1 pt-0.5">
                              <h2 className="text-sm font-black underline border-b border-slate-300 pb-0.5 text-slate-900">सभेची विषयपत्रिका</h2>
                              {invitationAgendaItems.length > 0 ? (
                                <ol className="list-decimal list-inside space-y-0.5 text-sm font-bold pl-2">
                                  {invitationAgendaItems.map((item, idx) => (
                                    <li key={idx} className="leading-snug">{item}</li>
                                  ))}
                                </ol>
                              ) : (
                                <p className="text-xs italic text-slate-500">कोणतेही विषय नोंदवले नाहीत.</p>
                              )}
                            </div>

                            {/* Footer Note */}
                            <div className="pt-1 border-t border-slate-300">
                              <p className="text-xs sm:text-sm font-bold text-center leading-relaxed">
                                {invitationFooterNote || "शाळेच्या सर्वांगीण विकासात आणि व्यवस्थापनात आपले योगदान अत्यंत मोलाचे आहे. तरी कृपया आपण या सभेस वेळेवर उपस्थित राहावे, ही नम्र विनंती."}
                              </p>
                            </div>

                            {/* Dual Signatures Section */}
                            <div className="grid grid-cols-2 gap-8 pt-5">
                              <div className="text-center space-y-1">
                                <div className="w-48 border-b-2 border-slate-900 h-8 mx-auto" />
                                <p className="text-sm font-black text-slate-900">समिती अध्यक्ष</p>
                                <p className="text-xs font-bold text-slate-700">{currentCommName}</p>
                              </div>
                              <div className="text-center space-y-1">
                                <div className="w-48 border-b-2 border-slate-900 h-8 mx-auto" />
                                <p className="text-sm font-black text-slate-900">{invitationSignatoryTitle || "मुख्याध्यापक / सचिव"}</p>
                                <p className="text-xs font-bold text-slate-700">{invitationSignatoryOrg || currentCommName}</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
        </ModulePaywall>
      </main>
    </div>
  );
}


