import { showToast as toast } from "@/lib/custom-toast";
import { getUnifiedSchoolProfile } from "@/utils/schoolProfileHelper";

export interface PdfProfileCheckOverrides {
  schoolName?: string | null;
  teacherName?: string | null;
  headmasterName?: string | null;
  onMissing?: (missingKeys: string[], missingLabels: string[]) => void;
}

const isValidProfileValue = (val?: string | null): boolean => {
  if (!val || typeof val !== "string") return false;
  const trimmed = val.trim();
  if (!trimmed) return false;
  if (trimmed === "-" || trimmed === "—" || trimmed === "N/A" || trimmed === "null" || trimmed === "undefined") {
    return false;
  }
  if (/^[-_.~=—–•\s]+$/.test(trimmed)) return false;
  if (trimmed.includes("___")) return false;
  return true;
};

/**
 * Ensures mandatory PDF header/signature fields (School Name, Teacher Name, Headmaster Name)
 * are filled before allowing any PDF download.
 * If any field is blank, shows an error toast, redirects to `/teacher/settings`, and returns `false`.
 */
export function requirePdfProfileFields(overrides?: PdfProfileCheckOverrides): boolean {
  if (typeof window === "undefined") return true;

  const unified = getUnifiedSchoolProfile();

  let lsTeacher = "";
  let lsSchool = "";
  let lsPrincipal = "";
  try {
    lsTeacher = localStorage.getItem("teacher_name") || "";
    lsSchool = localStorage.getItem("teacher_school_name") || "";
    lsPrincipal = localStorage.getItem("teacher_principal_name") || "";
  } catch {
    // ignore storage errors
  }

  const schoolName = isValidProfileValue(overrides?.schoolName)
    ? overrides!.schoolName!.trim()
    : isValidProfileValue(unified.schoolName)
      ? unified.schoolName.trim()
      : lsSchool.trim();

  const teacherName = isValidProfileValue(overrides?.teacherName)
    ? overrides!.teacherName!.trim()
    : isValidProfileValue(unified.teacherName)
      ? unified.teacherName.trim()
      : lsTeacher.trim();

  const headmasterName = isValidProfileValue(overrides?.headmasterName)
    ? overrides!.headmasterName!.trim()
    : isValidProfileValue(unified.headmaster)
      ? unified.headmaster.trim()
      : lsPrincipal.trim();

  const missingLabels: string[] = [];
  const missingKeys: string[] = [];

  if (!isValidProfileValue(schoolName)) {
    missingLabels.push("शाळेचे नाव (School Name)");
    missingKeys.push("schoolName");
  }
  if (!isValidProfileValue(teacherName)) {
    missingLabels.push("शिक्षकाचे नाव (Teacher Name)");
    missingKeys.push("teacherName");
  }
  if (!isValidProfileValue(headmasterName)) {
    missingLabels.push("मुख्याध्यापकाचे नाव (Headmaster Name)");
    missingKeys.push("headmasterName");
  }

  if (missingLabels.length === 0) {
    return true;
  }

  toast.error(
    `PDF डाउनलोड करण्यासाठी ${missingLabels.join(", ")} भरणे आवश्यक आहे! कृपया या विभागातील माहिती भरा.`
  );

  if (overrides?.onMissing) {
    overrides.onMissing(missingKeys, missingLabels);
    return false;
  }

  const sectionEvent = new CustomEvent("open-section-school-info", {
    cancelable: true,
    detail: { missingKeys, missingLabels },
  });
  const notHandledBySection = window.dispatchEvent(sectionEvent);

  if (notHandledBySection) {
    const returnTo = `${window.location.pathname}${window.location.search}`;
    const targetUrl = `/teacher/settings?returnTo=${encodeURIComponent(returnTo)}&missing=${encodeURIComponent(missingKeys.join(","))}`;

    setTimeout(() => {
      window.location.assign(targetUrl);
    }, 650);
  }

  return false;
}
