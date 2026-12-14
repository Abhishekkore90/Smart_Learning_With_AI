import * as XLSX from "xlsx";
import { db } from "@/lib/firebase";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from "firebase/firestore";
import { getStageForClass } from "@/lib/studentPromotionService";
import { getHpcSchoolSettings } from "@/hpc/services/hpcService";
import { getCurrentAcademicYear } from "@/hpc/utils/academicYear";
// @ts-ignore
import { isStudentSemiEnglish, normalizeClassKey } from "@/result/firestoreMarksHelper";
// @ts-ignore
import { getTeacherId } from "@/lib/teacherIsolationHelper";

export interface ParsedExcelStudent {
  rowNumber: number;
  classId: string; // e.g. "1st" .. "8th"
  rawClass: string;
  division: string; // "अ" .. "फ"
  fullName: string;
  gender: "Male" | "Female";
  rollNo: string;
  sdmsYear: string;
  penNo: string;
  saralId: string;
  fatherName: string;
  motherName: string;
  category: string;
  minority: string;
  bpl: string;
  cwsn: string;
  impairments: string;
  aadhaar: string;
  nameAsPerAadhaar: string;
  aparId: string;
  dob: string;
  phone: string;
}

export interface ParsedExcelResult {
  sheetName: string;
  detectedUdise: string;
  detectedAcademicYear: string;
  rows: ParsedExcelStudent[];
  classCounts: Record<string, number>;
  skippedRowsCount: number;
}

const EXACT_CLASS_MAP: Record<string, string> = {
  "I": "1st",
  "1": "1st",
  "1ST": "1st",
  "STD 1": "1st",
  "CLASS 1": "1st",
  "CLASS I": "1st",
  "STD I": "1st",
  "पहिली": "1st",
  "१": "1st",
  "१ ली": "1st",
  "II": "2nd",
  "2": "2nd",
  "2ND": "2nd",
  "STD 2": "2nd",
  "CLASS 2": "2nd",
  "CLASS II": "2nd",
  "STD II": "2nd",
  "दुसरी": "2nd",
  "२": "2nd",
  "२ री": "2nd",
  "III": "3rd",
  "3": "3rd",
  "3RD": "3rd",
  "STD 3": "3rd",
  "CLASS 3": "3rd",
  "CLASS III": "3rd",
  "STD III": "3rd",
  "तिसरी": "3rd",
  "३": "3rd",
  "३ री": "3rd",
  "IV": "4th",
  "4": "4th",
  "4TH": "4th",
  "STD 4": "4th",
  "CLASS 4": "4th",
  "CLASS IV": "4th",
  "STD IV": "4th",
  "चौथी": "4th",
  "४": "4th",
  "४ थी": "4th",
  "V": "5th",
  "5": "5th",
  "5TH": "5th",
  "STD 5": "5th",
  "CLASS 5": "5th",
  "CLASS V": "5th",
  "STD V": "5th",
  "पाचवी": "5th",
  "५": "5th",
  "५ वी": "5th",
  "VI": "6th",
  "6": "6th",
  "6TH": "6th",
  "STD 6": "6th",
  "CLASS 6": "6th",
  "CLASS VI": "6th",
  "STD VI": "6th",
  "सहावी": "6th",
  "६": "6th",
  "६ वी": "6th",
  "VII": "7th",
  "7": "7th",
  "7TH": "7th",
  "STD 7": "7th",
  "CLASS 7": "7th",
  "CLASS VII": "7th",
  "STD VII": "7th",
  "सातवी": "7th",
  "७": "7th",
  "७ वी": "7th",
  "VIII": "8th",
  "8": "8th",
  "8TH": "8th",
  "STD 8": "8th",
  "CLASS 8": "8th",
  "CLASS VIII": "8th",
  "STD VIII": "8th",
  "आठवी": "8th",
  "८": "8th",
  "८ वी": "8th",
};

export function parseExcelClassId(raw: any): string {
  const s = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (!s) return "";
  const upper = s.toUpperCase();
  if (EXACT_CLASS_MAP[upper]) return EXACT_CLASS_MAP[upper];
  if (EXACT_CLASS_MAP[s]) return EXACT_CLASS_MAP[s];

  // Handle "I-A" or "IV - B"
  const token = upper.split(/[-–/]/)[0].trim();
  if (EXACT_CLASS_MAP[token]) return EXACT_CLASS_MAP[token];

  const norm = normalizeClassKey(s);
  if (["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"].includes(norm)) {
    return norm;
  }
  return "";
}

const SECTION_TO_MARATHI: Record<string, string> = {
  A: "अ",
  B: "ब",
  C: "क",
  D: "ड",
  E: "इ",
  F: "फ",
  "1": "अ",
  "2": "ब",
  "3": "क",
  "4": "ड",
};

export function normalizeExcelDivision(raw: any): string {
  const s = String(raw ?? "").trim();
  if (!s || /^na$/i.test(s) || s === "-") return "अ";
  const upper = s.toUpperCase();
  if (SECTION_TO_MARATHI[upper]) return SECTION_TO_MARATHI[upper];
  if (["अ", "ब", "क", "ड", "इ", "फ"].includes(s)) return s;
  return s;
}

function cleanNa(val: any): string {
  const s = String(val ?? "").trim();
  if (!s || /^n\/?a$/i.test(s) || s === "-" || s === "--" || /^null$/i.test(s)) {
    return "";
  }
  return s;
}

function normalizeGender(val: any): "Male" | "Female" {
  const s = String(val ?? "").trim().toLowerCase();
  if (s === "female" || s === "f" || s.includes("girl") || s.includes("स्त्री") || s.includes("मुलगी")) {
    return "Female";
  }
  return "Male";
}

function normalizeYesNo(val: any): string {
  const s = String(val ?? "").trim().toLowerCase();
  if (!s || s === "na" || s === "n/a") return "";
  if (s === "yes" || s === "y" || s === "होय") return "होय";
  if (s === "no" || s === "n" || s === "नाही") return "नाही";
  return String(val).trim();
}

function cleanSocialCategory(val: any): string {
  const raw = cleanNa(val);
  if (!raw) return "";
  // e.g. "1-GENERAL", "10-VJA", "6-NT C" -> strip leading numeric code if present
  const cleaned = raw.replace(/^\d+\s*-\s*/, "").trim();
  return cleaned || raw;
}

function normalizeHeaderCell(val: any): string {
  return String(val ?? "")
    .trim()
    .toLowerCase()
    .replace(/[._]+/g, " ")
    .replace(/\s+/g, " ");
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h === cand);
    if (idx !== -1) return idx;
  }
  for (const cand of candidates) {
    const idx = headers.findIndex((h) => h.includes(cand));
    if (idx !== -1) return idx;
  }
  return -1;
}

export async function parseStudentsExcelFile(
  file: File,
  fallbackClassId?: string
): Promise<ParsedExcelResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error("Excel फाईलमध्ये कोणतीही शीट आढळली नाही.");
  }

  // Pick first sheet that has rows
  let chosenSheetName = workbook.SheetNames[0];
  let matrix: any[][] = [];
  for (const name of workbook.SheetNames) {
    const ws = workbook.Sheets[name];
    const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "" });
    if (rows && rows.length > 0) {
      chosenSheetName = name;
      matrix = rows;
      break;
    }
  }

  if (matrix.length === 0) {
    throw new Error("Excel शीट रिकामी आहे.");
  }

  // Detect optional UDISE & Academic Year from banner rows (e.g. "List of All Students - 27350800701 (2026-27)")
  let detectedUdise = "";
  let detectedAcademicYear = "";
  for (let r = 0; r < Math.min(5, matrix.length); r++) {
    const line = (matrix[r] || []).map((c) => String(c ?? "")).join(" ");
    const udiseMatch = line.match(/\b(\d{11})\b/);
    if (udiseMatch && !detectedUdise) detectedUdise = udiseMatch[1];
    const yrMatch = line.match(/\((\d{4}\s*[-–]\s*\d{2,4})\)/);
    if (yrMatch && !detectedAcademicYear) {
      const rawYr = yrMatch[1].replace(/\s+/g, "");
      const [s, e] = rawYr.split(/[-–]/);
      detectedAcademicYear = e.length === 2 ? `${s}-20${e}` : `${s}-${e}`;
    }
  }

  // Locate header row in first 20 rows
  let headerRowIdx = -1;
  let normalizedHeaders: string[] = [];

  for (let r = 0; r < Math.min(20, matrix.length); r++) {
    const row = (matrix[r] || []).map(normalizeHeaderCell);
    const hasName = row.some(
      (h) => h === "name" || h === "student name" || h === "full name" || h.includes("विद्यार्थ्याचे नाव")
    );
    const hasAnchor = row.some(
      (h) =>
        h === "class" ||
        h === "std" ||
        h === "gender" ||
        h.includes("student pen") ||
        h.includes("father name") ||
        h === "section" ||
        h === "roll no"
    );
    if (hasName && hasAnchor) {
      headerRowIdx = r;
      normalizedHeaders = row;
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error(
      "Excel मध्ये वैध कॉलम हेडर (Class, Name, Gender, Student PEN इ.) सापडले नाहीत."
    );
  }

  const col = {
    class: findColumnIndex(normalizedHeaders, ["class", "std", "standard", "इयत्ता"]),
    section: findColumnIndex(normalizedHeaders, ["section", "division", "div", "तुकडी"]),
    name: findColumnIndex(normalizedHeaders, ["name", "student name", "full name", "विद्यार्थ्याचे नाव"]),
    gender: findColumnIndex(normalizedHeaders, ["gender", "sex", "लिंग"]),
    sdmsYear: findColumnIndex(normalizedHeaders, ["initialised at sdms", "initialized at sdms", "academic year"]),
    penNo: findColumnIndex(normalizedHeaders, ["student pen", "pen", "pen no", "pen number"]),
    stateCode: findColumnIndex(normalizedHeaders, ["student state code", "state code", "saral id", "student id"]),
    fatherName: findColumnIndex(normalizedHeaders, ["father name", "father's name", "वडिलांचे नाव"]),
    motherName: findColumnIndex(normalizedHeaders, ["mother name", "mother's name", "आईचे नाव"]),
    socialCategory: findColumnIndex(normalizedHeaders, ["social category", "category", "प्रवर्ग"]),
    minority: findColumnIndex(normalizedHeaders, ["minority group", "minority"]),
    bpl: findColumnIndex(normalizedHeaders, ["bpl beneficiary", "bpl"]),
    cwsn: findColumnIndex(normalizedHeaders, ["cwsn"]),
    impairments: findColumnIndex(normalizedHeaders, ["type of impairments", "impairments"]),
    aadhaar: findColumnIndex(normalizedHeaders, ["aadhaar no", "aadhar no", "aadhaar", "aadhar"]),
    nameAsPerAadhaar: findColumnIndex(normalizedHeaders, ["name as per aadhaar", "name as per aadhar"]),
    aparId: findColumnIndex(normalizedHeaders, ["apaar id", "apar id", "apaar"]),
    dob: findColumnIndex(normalizedHeaders, ["dob", "date of birth", "birth date", "जन्मदिनांक"]),
    phone: findColumnIndex(normalizedHeaders, ["mobile", "phone", "parent phone", "mobile no", "मोबाईल"]),
    rollNo: findColumnIndex(normalizedHeaders, ["roll no", "roll", "sr no", "हजेरी क्र"]),
  };

  if (col.name === -1) {
    throw new Error("Excel मध्ये विद्यार्थ्याचे नाव (Name) कॉलम सापडला नाही.");
  }

  const rows: ParsedExcelStudent[] = [];
  const classCounts: Record<string, number> = {};
  const classRollCounters: Record<string, number> = {};
  let skippedRowsCount = 0;

  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const fullName = cleanNa(row[col.name]);
    if (!fullName) {
      // Skip blank trailing rows without counting if whole row empty
      const hasAnyValue = row.some((cell) => String(cell ?? "").trim() !== "");
      if (hasAnyValue) skippedRowsCount++;
      continue;
    }

    const rawClass = col.class !== -1 ? String(row[col.class] ?? "").trim() : "";
    const parsedClass = parseExcelClassId(rawClass) || fallbackClassId || "";
    if (!parsedClass) {
      skippedRowsCount++;
      continue;
    }

    classRollCounters[parsedClass] = (classRollCounters[parsedClass] || 0) + 1;
    const explicitRoll = col.rollNo !== -1 ? cleanNa(row[col.rollNo]) : "";
    const rollNo = explicitRoll || String(classRollCounters[parsedClass]);

    const division = col.section !== -1 ? normalizeExcelDivision(row[col.section]) : "अ";
    const gender = col.gender !== -1 ? normalizeGender(row[col.gender]) : "Male";
    const sdmsYear = col.sdmsYear !== -1 ? cleanNa(row[col.sdmsYear]) : "";
    const penNo = col.penNo !== -1 ? cleanNa(row[col.penNo]) : "";
    const saralId = col.stateCode !== -1 ? cleanNa(row[col.stateCode]) : "";
    const fatherName = col.fatherName !== -1 ? cleanNa(row[col.fatherName]) : "";
    const motherName = col.motherName !== -1 ? cleanNa(row[col.motherName]) : "";
    const category = col.socialCategory !== -1 ? cleanSocialCategory(row[col.socialCategory]) : "";
    const minority = col.minority !== -1 ? cleanNa(row[col.minority]) : "";
    const bpl = col.bpl !== -1 ? normalizeYesNo(row[col.bpl]) : "";
    const cwsn = col.cwsn !== -1 ? normalizeYesNo(row[col.cwsn]) : "";
    const impairments = col.impairments !== -1 ? cleanNa(row[col.impairments]) : "";
    const aadhaar = col.aadhaar !== -1 ? cleanNa(row[col.aadhaar]) : "";
    const nameAsPerAadhaar = col.nameAsPerAadhaar !== -1 ? cleanNa(row[col.nameAsPerAadhaar]) : "";
    const aparId = col.aparId !== -1 ? cleanNa(row[col.aparId]) : "";
    const dob = col.dob !== -1 ? cleanNa(row[col.dob]) : "";
    const phone = col.phone !== -1 ? cleanNa(row[col.phone]) : "";

    classCounts[parsedClass] = (classCounts[parsedClass] || 0) + 1;

    rows.push({
      rowNumber: r + 1,
      classId: parsedClass,
      rawClass: rawClass || parsedClass,
      division,
      fullName,
      gender,
      rollNo,
      sdmsYear,
      penNo,
      saralId,
      fatherName,
      motherName,
      category,
      minority,
      bpl,
      cwsn,
      impairments,
      aadhaar,
      nameAsPerAadhaar,
      aparId,
      dob,
      phone,
    });
  }

  if (rows.length === 0) {
    throw new Error("Excel मध्ये इयत्ता १ ते ८ मधील कोणतेही विद्यार्थी सापडले नाहीत.");
  }

  return {
    sheetName: chosenSheetName,
    detectedUdise,
    detectedAcademicYear,
    rows,
    classCounts,
    skippedRowsCount,
  };
}

export interface ImportExcelStudentsRequest {
  students: ParsedExcelStudent[];
  teacherId?: string;
  academicYear?: string;
  medium: "marathi" | "semi";
  duplicateMode: "skip" | "update";
  onProgress?: (done: number, total: number) => void;
}

export interface ImportExcelStudentsResult {
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
  classBreakdown: Record<string, number>;
}

function normName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export async function importExcelStudentsToFirestore(
  req: ImportExcelStudentsRequest
): Promise<ImportExcelStudentsResult> {
  const activeTeacherId =
    req.teacherId ||
    (typeof localStorage !== "undefined" ? localStorage.getItem("current_teacher_id") : null) ||
    getTeacherId() ||
    "global";

  const cleanYear = req.academicYear || getCurrentAcademicYear();
  const isSemi = req.medium === "semi";
  const schoolSettings = await getHpcSchoolSettings().catch(() => ({} as any));

  // Fetch existing students for this teacher to detect duplicates & continue roll numbers cleanly
  const existingSnap = await getDocs(query(collection(db, "users"), where("role", "==", "student")));
  const existingByPen = new Map<string, string>();
  const existingByNameClass = new Map<string, string>();
  const maxRollByClass = new Map<string, number>();

  existingSnap.docs.forEach((docSnap) => {
    const d = docSnap.data();
    const sTeacher = d.teacherId || d.createdById || d.userId;
    if (activeTeacherId !== "default_teacher" && sTeacher !== activeTeacherId) return;
    if (isStudentSemiEnglish(d) !== isSemi) return;

    const cls = normalizeClassKey(d.class || d.currentClass || d.className);
    if (!cls) return;

    const rNum = parseInt(String(d.rollNo || "0"), 10);
    if (!Number.isNaN(rNum)) {
      maxRollByClass.set(cls, Math.max(maxRollByClass.get(cls) || 0, rNum));
    }

    const nameKey = `${normName(String(d.fullName || d.name || ""))}__${cls}`;
    if (nameKey) existingByNameClass.set(nameKey, docSnap.id);

    const pen = cleanNa(d.penNo || d.studentPen);
    if (pen) existingByPen.set(pen, docSnap.id);
  });

  // Also check student_details for existing PENs for this teacher's students
  if (existingByNameClass.size > 0) {
    const existingIds = Array.from(new Set(existingByNameClass.values()));
    await Promise.allSettled(
      existingIds.map(async (sid) => {
        const detSnap = await getDocs(
          query(collection(db, "student_details"), where("id", "==", sid))
        ).catch(() => null);
        if (detSnap && !detSnap.empty) {
          const pen = cleanNa(detSnap.docs[0].data().penNo);
          if (pen) existingByPen.set(pen, sid);
        }
      })
    );
  }

  let addedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  const classBreakdown: Record<string, number> = {};
  const nowIso = new Date().toISOString();

  for (let i = 0; i < req.students.length; i++) {
    const st = req.students[i];
    const nameKey = `${normName(st.fullName)}__${st.classId}`;
    const existingId =
      (st.penNo ? existingByPen.get(st.penNo) : undefined) || existingByNameClass.get(nameKey);

    if (existingId) {
      if (req.duplicateMode === "skip") {
        skippedCount++;
        req.onProgress?.(i + 1, req.students.length);
        continue;
      }

      // Update UDISE fields onto existing student without resetting rollNo
      await setDoc(
        doc(db, "users", existingId),
        {
          fullName: st.fullName,
          name: st.fullName,
          studentName: st.fullName,
          gender: st.gender,
          division: st.division,
          ...(st.penNo ? { penNo: st.penNo } : {}),
          ...(st.saralId ? { saralId: st.saralId, studentId: st.saralId } : {}),
          updatedAt: nowIso,
        },
        { merge: true }
      );

      await setDoc(
        doc(db, "student_details", existingId),
        {
          id: existingId,
          fullName: st.fullName,
          name: st.fullName,
          gender: st.gender,
          division: st.division,
          ...(st.penNo ? { penNo: st.penNo } : {}),
          ...(st.saralId ? { saralId: st.saralId, studentId: st.saralId } : {}),
          ...(st.fatherName ? { fatherName: st.fatherName } : {}),
          ...(st.motherName ? { motherName: st.motherName } : {}),
          ...(st.aadhaar ? { aadhar: st.aadhaar } : {}),
          ...(st.aparId ? { aparId: st.aparId } : {}),
          ...(st.category ? { category: st.category, caste: st.category } : {}),
          ...(st.dob ? { dob: st.dob, birthDate: st.dob } : {}),
          ...(st.phone ? { phone: st.phone, parentPhone: st.phone } : {}),
          updatedAt: nowIso,
        },
        { merge: true }
      );

      await setDoc(
        doc(db, "hpc_student_profiles", `${existingId}_${cleanYear}`),
        {
          studentId: existingId,
          academicYear: cleanYear,
          stageId: getStageForClass(st.classId),
          classId: st.classId,
          class: st.classId,
          division: st.division,
          fullName: st.fullName,
          englishName: st.nameAsPerAadhaar || st.fullName,
          gender: st.gender,
          ...(st.penNo ? { penNo: st.penNo } : {}),
          ...(st.saralId ? { saralId: st.saralId } : {}),
          ...(st.aadhaar ? { aadhaar: st.aadhaar } : {}),
          ...(st.aparId ? { aparId: st.aparId } : {}),
          ...(st.fatherName ? { fatherName: st.fatherName, parentName: st.fatherName } : {}),
          ...(st.motherName ? { motherName: st.motherName } : {}),
          ...(st.category ? { category: st.category, caste: st.category } : {}),
          ...(st.minority ? { minority: st.minority } : {}),
          ...(st.bpl ? { bpl: st.bpl } : {}),
          ...(st.cwsn ? { cwsn: st.cwsn } : {}),
          updatedAt: nowIso,
        },
        { merge: true }
      );

      updatedCount++;
      classBreakdown[st.classId] = (classBreakdown[st.classId] || 0) + 1;
      req.onProgress?.(i + 1, req.students.length);
      continue;
    }

    // Assign sequential roll number continuing after existing students in that class
    const nextRoll = (maxRollByClass.get(st.classId) || 0) + 1;
    maxRollByClass.set(st.classId, nextRoll);
    const assignedRoll = String(nextRoll);

    // 1. Create `users` master student record
    const userPayload: Record<string, any> = {
      fullName: st.fullName,
      name: st.fullName,
      studentName: st.fullName,
      rollNo: assignedRoll,
      srNo: assignedRoll,
      gender: st.gender,
      class: st.classId,
      currentClass: st.classId,
      className: st.classId,
      division: st.division,
      medium: req.medium,
      isSemiEnglish: isSemi,
      teacherId: activeTeacherId,
      createdById: activeTeacherId,
      userId: activeTeacherId,
      academicYear: cleanYear,
      role: "student",
      status: "active",
      ...(st.penNo ? { penNo: st.penNo } : {}),
      ...(st.saralId ? { saralId: st.saralId, studentId: st.saralId } : {}),
      ...(st.dob ? { dob: st.dob } : {}),
      ...(st.phone ? { phone: st.phone } : {}),
      importedFromExcel: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const userDocRef = await addDoc(collection(db, "users"), userPayload);

    // 2. Create `student_details`
    await setDoc(
      doc(db, "student_details", userDocRef.id),
      {
        id: userDocRef.id,
        fullName: st.fullName,
        name: st.fullName,
        rollNo: assignedRoll,
        gender: st.gender,
        class: st.classId,
        currentClass: st.classId,
        academicYear: cleanYear,
        division: st.division,
        medium: req.medium,
        dob: st.dob || "",
        birthDate: st.dob || "",
        studentId: st.saralId || "",
        saralId: st.saralId || "",
        penNo: st.penNo || "",
        aadhar: st.aadhaar || "",
        aparId: st.aparId || "",
        fatherName: st.fatherName || "",
        motherName: st.motherName || "",
        category: st.category || "",
        caste: st.category || "",
        minority: st.minority || "",
        bpl: st.bpl || "",
        cwsn: st.cwsn || "",
        phone: st.phone || "",
        parentPhone: st.phone || "",
        teacherId: activeTeacherId,
        updatedAt: nowIso,
      },
      { merge: true }
    );

    // 3. Seed `hpc_student_profiles` Part A for this student & year
    const stageId = getStageForClass(st.classId);
    await setDoc(
      doc(db, "hpc_student_profiles", `${userDocRef.id}_${cleanYear}`),
      {
        studentId: userDocRef.id,
        academicYear: cleanYear,
        stageId,
        classId: st.classId,
        class: st.classId,
        division: st.division,
        rollNo: assignedRoll,
        fullName: st.fullName,
        englishName: st.nameAsPerAadhaar || st.fullName,
        gender: st.gender,
        dob: st.dob || "",
        saralId: st.saralId || "",
        penNo: st.penNo || "",
        aadhaar: st.aadhaar || "",
        aparId: st.aparId || "",
        fatherName: st.fatherName || "",
        motherName: st.motherName || "",
        parentName: st.fatherName || st.motherName || "",
        fatherPhone: st.phone || "",
        parentPhone: st.phone || "",
        category: st.category || "",
        caste: st.category || "",
        minority: st.minority || "",
        bpl: st.bpl || "",
        cwsn: st.cwsn || "",
        schoolName: schoolSettings.schoolName || "",
        udiseNumber: schoolSettings.udise || "",
        cluster: schoolSettings.cluster || "",
        taluka: schoolSettings.taluka || "",
        district: schoolSettings.district || "",
        headmasterName: schoolSettings.headMaster || "",
        teacherName: schoolSettings.teacherName || "",
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: true }
    );

    if (st.penNo) existingByPen.set(st.penNo, userDocRef.id);
    existingByNameClass.set(nameKey, userDocRef.id);
    addedCount++;
    classBreakdown[st.classId] = (classBreakdown[st.classId] || 0) + 1;
    req.onProgress?.(i + 1, req.students.length);
  }

  return {
    addedCount,
    updatedCount,
    skippedCount,
    classBreakdown,
  };
}
