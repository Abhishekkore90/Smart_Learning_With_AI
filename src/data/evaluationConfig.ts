import {
  Award,
  BookOpen,
  Calendar,
  ClipboardCheck,
  FlaskConical,
  FolderKanban,
  Mic,
  Puzzle,
} from "lucide-react";

export type EvaluationTerm = "term1" | "term2";
export type EvaluationCategory = "formative" | "summative";
export type FormativeToolId =
  | "oral"
  | "practical"
  | "activity"
  | "project"
  | "test"
  | "homework";

export const EVALUATION_TERMS: {
  id: EvaluationTerm;
  labelMr: string;
  labelEn: string;
  color: string;
}[] = [
  {
    id: "term1",
    labelMr: "प्रथम सत्र",
    labelEn: "First Term (Semester 1)",
    color: "from-indigo-600 to-purple-600",
  },
  {
    id: "term2",
    labelMr: "द्वितीय सत्र",
    labelEn: "Second Term (Semester 2)",
    color: "from-emerald-600 to-teal-600",
  },
];

export const FORMATIVE_TOOLS: {
  id: FormativeToolId;
  labelMr: string;
  labelEn: string;
  icon: typeof Mic;
}[] = [
  { id: "oral", labelMr: "तोंडी काम", labelEn: "Oral Work", icon: Mic },
  { id: "practical", labelMr: "प्रात्यक्षिक / प्रयोग", labelEn: "Practical / Experiment", icon: FlaskConical },
  { id: "activity", labelMr: "उपक्रम / कृती", labelEn: "Activity", icon: Puzzle },
  { id: "project", labelMr: "प्रकल्प", labelEn: "Project", icon: FolderKanban },
  { id: "test", labelMr: "चाचणी (आकारिक)", labelEn: "Formative Test", icon: Award },
  { id: "homework", labelMr: "स्वाध्याय / वर्गकार्य", labelEn: "Homework / Classwork", icon: BookOpen },
];

export const EVALUATION_CATEGORIES: {
  id: EvaluationCategory;
  prefix: string;
  labelMr: string;
  labelEn: string;
  icon: typeof ClipboardCheck;
}[] = [
  {
    id: "formative",
    prefix: "(अ)",
    labelMr: "आकारिक मूल्यमापन",
    labelEn: "Formative Evaluation",
    icon: ClipboardCheck,
  },
  {
    id: "summative",
    prefix: "(ब)",
    labelMr: "संकलित मूल्यमापन",
    labelEn: "Summative Evaluation",
    icon: Calendar,
  },
];

/**
 * Maps (term, category, formativeTool) to canonical Firestore examType.
 * Preserves legacy keys ("unit1", "term1", "unit2", "term2") so existing papers stay intact.
 */
export function resolveExamTypeKey(
  term: EvaluationTerm,
  category: EvaluationCategory,
  formativeTool: FormativeToolId
): string {
  if (category === "summative") {
    return term; // "term1" | "term2"
  }
  if (formativeTool === "test") {
    return term === "term1" ? "unit1" : "unit2";
  }
  return `${term}_${formativeTool}`; // e.g. "term1_oral", "term2_project"
}

export function getEvaluationLabelMr(
  term: EvaluationTerm,
  category: EvaluationCategory,
  formativeTool: FormativeToolId
): string {
  const termLabel = term === "term1" ? "प्रथम सत्र" : "द्वितीय सत्र";
  if (category === "summative") {
    return `${termLabel} • संकलित मूल्यमापन`;
  }
  const toolLabel = FORMATIVE_TOOLS.find((t) => t.id === formativeTool)?.labelMr || "चाचणी";
  return `${termLabel} • आकारिक मूल्यमापन (${toolLabel})`;
}

/**
 * Matches a Firestore QuestionPaperItem against the active (term, category, formativeTool) selection,
 * including backward compatibility for legacy examType / examTypeLabel / title values.
 */
export function matchesEvaluationSelection(
  item: { examType?: string; examTypeLabel?: string; title?: string },
  term: EvaluationTerm,
  category: EvaluationCategory,
  formativeTool: FormativeToolId
): boolean {
  const eType = (item.examType || "").toLowerCase().trim();
  const eLabel = (item.examTypeLabel || "").toLowerCase().trim();
  const title = (item.title || "").toLowerCase().trim();
  const targetKey = resolveExamTypeKey(term, category, formativeTool);

  if (eType === targetKey) return true;

  if (category === "summative") {
    if (term === "term1") {
      return (
        eType === "term1" ||
        (!eType.startsWith("term1_") &&
          (eLabel.includes("प्रथम सत्र") ||
            eLabel.includes("संकलित") && eLabel.includes("प्रथम") ||
            title.includes("प्रथम सत्र") ||
            title.includes("term 1") ||
            title.includes("sem 1")))
      );
    }
    return (
      eType === "term2" ||
      (!eType.startsWith("term2_") &&
        (eLabel.includes("द्वितीय सत्र") ||
          eLabel.includes("संकलित") && eLabel.includes("द्वितीय") ||
          title.includes("द्वितीय सत्र") ||
          title.includes("term 2") ||
          title.includes("sem 2")))
    );
  }

  // Formative -> "test" maps to legacy unit1 / unit2
  if (formativeTool === "test") {
    if (term === "term1") {
      return (
        eType === "unit1" ||
        eType === "term1_test" ||
        eLabel.includes("चाचणी १") ||
        eLabel.includes("चाचणी 1") ||
        title.includes("चाचणी १") ||
        title.includes("चाचणी 1") ||
        title.includes("unit 1")
      );
    }
    return (
      eType === "unit2" ||
      eType === "term2_test" ||
      eLabel.includes("चाचणी २") ||
      eLabel.includes("चाचणी 2") ||
      title.includes("चाचणी २") ||
      title.includes("चाचणी 2") ||
      title.includes("unit 2")
    );
  }

  return false;
}
