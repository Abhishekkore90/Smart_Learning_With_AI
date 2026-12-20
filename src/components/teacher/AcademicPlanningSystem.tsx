import React, { useState, useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { auth, db, storage } from "@/lib/firebase";
import { requirePdfProfileFields } from "@/utils/pdfProfileGuard";
import { useAuth } from "@/hooks/use-auth";
import { doc, getDoc, getDocs, setDoc, onSnapshot, collection, deleteDoc, query, where } from "firebase/firestore";
import { getCachedModulePricing } from "@/utils/firestoreReadCache";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { PDFDocument } from "pdf-lib";
import {
  BookOpen,
  BookCheck,
  Languages,
  Calendar,
  FileText,
  Upload,
  Download,
  Eye,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  ArrowUpDown,
  X,
  FileCheck,
  Sparkles,
  Layers,
  GraduationCap,
  FolderOpen,
  RefreshCw,
  Trash2,
  ExternalLink,
  Plus,
  ShieldCheck,
  Maximize2,
  Minimize2,
  Pencil,
  Edit3,
  Type,
  Highlighter,
  Eraser,
  Save,
  RotateCcw,
  FileUp,
  School,
  Lock,
  CreditCard,
  Loader2,
  Search,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { processRazorpayPayment } from "@/lib/razorpayService";
import { getDefaultSubjectsForClass, detectRecordMedium, isRecordSemi, areSubjectsEquivalent } from "@/data/cceSubjects";
import { saveFileToIndexedDB, getFileFromIndexedDB } from "@/lib/indexedDbStorage";
import { uploadFileWithProgress, deleteUploadedFile } from "@/lib/upload";

import { extractTableRowsFromPdf } from "@/lib/pdfParser";
import { fetchBinaryFile, isBufferValidBinary } from "@/lib/bunny-auth-pdf";
import { parseExcelFile, ParsedTableCell } from "@/lib/tableParser";
import { parsePlanningExcelFile, PlanningCategory, PlanningDocumentRecord, formatMarathiClassName } from "@/lib/smartPlanningParser";
import { extractSubjectSectionsFromExcel, normalizeSubjectName, isExamOrAssessmentText, isMarathiMonth, canonicalizeMarathiMonth } from "@/lib/smartSubjectSplitter";
import { PlanningTableRenderer } from "@/components/teacher/PlanningTableRenderer";
import { getUnifiedSchoolProfile, saveUnifiedSchoolProfile } from "@/utils/schoolProfileHelper";
import * as XLSX from "xlsx";

// Helper to identify subject change / section header rows in raw Excel data
const isSubjectHeaderOrChangeRow = (row: string[], prevRow?: string[]): boolean => {
  if (!row || !Array.isArray(row)) return false;
  const joined = row.join(" ").toLowerCase();

  const isHeader =
    joined.includes("विषय :") ||
    joined.includes("विषय:") ||
    joined.includes("विषय-") ||
    joined.includes("subject:") ||
    joined.includes("subject :") ||
    (joined.includes("महिना") && (joined.includes("आठवडा") || joined.includes("दिवस") || joined.includes("तासिका")));

  // If previous row was ALSO a header row, do NOT trigger duplicate banner for consecutive rows
  if (prevRow && Array.isArray(prevRow)) {
    const prevJoined = prevRow.join(" ").toLowerCase();
    const prevIsHeader =
      prevJoined.includes("विषय :") ||
      prevJoined.includes("विषय:") ||
      prevJoined.includes("विषय-") ||
      prevJoined.includes("subject:") ||
      prevJoined.includes("subject :") ||
      (prevJoined.includes("महिना") && (prevJoined.includes("आठवडा") || prevJoined.includes("दिवस") || prevJoined.includes("तासिका")));

    if (isHeader && prevIsHeader) {
      return false;
    }
  }

  if (isHeader) return true;

  if (prevRow && Array.isArray(prevRow)) {
    const prevJoined = prevRow.join(" ").toLowerCase();
    if (prevJoined.includes("एप्रिल") && (joined.includes("जून") || joined.includes("जुलै"))) {
      return true;
    }
  }

  return false;
};

type RowType = "title" | "meta" | "header_repeat" | "signature" | "data";

const SECTION_KEYWORDS = [
  "वर्ग पूर्वतयारी",
  "पूर्वतयारी",
  "सराव व उजळणी",
  "प्रथम घटक",
  "द्वितीय घटक",
  "दिवाळी",
  "सुट्ट्या",
  "अतिरिक्त पूरक",
  "चाचणी",
  "पूरक मार्गदर्शन",
  "मासिक व घटक नियोजन",
  "अभ्यासक्रमाचे मासिक",
  "वार्षिक नियोजन",
  "अध्ययन निष्पत्ती",
];

const detectRowType = (row: string[]): RowType => {
  if (!row || !Array.isArray(row)) return "data";
  const joined = row.join(" ").toLowerCase().trim();
  const nonEmpties = row.map((c) => (c || "").trim()).filter((c) => c !== "");

  if (nonEmpties.length === 0) return "data";

  // 1. Month-End Signature row
  if (joined.includes("वर्ग शिक्षक") || joined.includes("मुख्याध्यापक") || joined.includes("स्वाक्षरी") || joined.includes("signature")) {
    return "signature";
  }

  // 2. Section Header or Title banner row
  if (SECTION_KEYWORDS.some((kw) => joined.includes(kw))) {
    return "title";
  }

  // 3. Meta info row (इयत्ता / विषय / तासिका / कामाचे दिवस)
  if (joined.includes("इयत्ता") || joined.includes("नियोजित तासिका") || (joined.includes("विषय") && joined.includes("दिवस"))) {
    return "meta";
  }

  // 4. Repeated column headers row
  if (joined.includes("दिनांक") && (joined.includes("घटक") || joined.includes("निष्पत्ती") || joined.includes("उद्दिष्ट"))) {
    return "header_repeat";
  }

  // 5. Fallback for single merged banner row
  if (nonEmpties.length === 1 && !joined.includes("१") && !joined.includes("२")) {
    return "title";
  }

  return "data";
};

// Helper to calculate dynamic rows count for textareas to prevent inner scrollbars
const getDynamicRows = (text: string, isHeaderRow: boolean): number => {
  if (isHeaderRow) return 1;
  if (!text) return 1;
  const lines = text.split("\n");
  let totalRows = 0;
  for (const line of lines) {
    totalRows += Math.max(1, Math.ceil(line.length / 32));
  }
  return Math.max(1, totalRows);
};

// Helper to determine optimal column width style for planning table columns (both raw Excel/PDF headers & standard columns)
const getRawColumnWidthStyle = (headerName: string, index: number, totalCols: number): React.CSSProperties => {
  const h = (headerName || "").toLowerCase().trim();

  // Standard 6-column Annual / Monthly layout
  if (totalCols === 6) {
    if (h.includes("महिना") || h.includes("month") || index === 0) return { width: "8%", minWidth: "50px" };
    if (h.includes("आठवडा") || h.includes("week") || index === 1) return { width: "6%", minWidth: "40px" };
    if (h.includes("कामाचे") || h.includes("दिवस") || index === 2) return { width: "8%", minWidth: "55px" };
    if (h.includes("तासिका") || index === 3) return { width: "8%", minWidth: "55px" };
    if (h.includes("विषय") || h.includes("घटक") || index === 4) return { width: "45%", minWidth: "320px" };
    if (h.includes("निष्पत्ती") || h.includes("outcome") || index === 5) return { width: "25%", minWidth: "200px" };
  }

  // Small metadata columns
  if (h.includes("अ.क्र") || h.includes("sr") || h.includes("no") || h.includes("क्रमांक")) {
    return { width: "5%", minWidth: "45px" };
  }
  if (h.includes("महिना") || h.includes("month") || h.includes("मास")) {
    return { width: "8%", minWidth: "60px" };
  }
  if (h.includes("आठवडा") || h.includes("week") || h.includes("दिनांक") || h.includes("तारीख")) {
    return { width: "8%", minWidth: "65px" };
  }
  if (h.includes("दिवस") || h.includes("कामाचे")) {
    return { width: "7%", minWidth: "55px" };
  }
  if (h.includes("तासिका") || h.includes("तास")) {
    return { width: "7%", minWidth: "55px" };
  }
  if (h.includes("साहित्य") || h.includes("साधने")) {
    return { width: "12%", minWidth: "100px" };
  }
  if (h.includes("मूल्यमापन") || h.includes("नोंदी")) {
    return { width: "15%", minWidth: "120px" };
  }

  // Content columns (topics, sub-topics, activities, outcomes, objectives)
  if (h.includes("निष्पत्ती") || h.includes("साध्य") || h.includes("उद्दिष्टे")) {
    return { width: "25%", minWidth: "180px" };
  }
  if (h.includes("विषय") || h.includes("घटक") || h.includes("उपघटक") || h.includes("प्रक्रिया") || h.includes("कृती") || h.includes("विवरण")) {
    return { width: "35%", minWidth: "240px" };
  }

  // Dynamic fallback for any arbitrary totalCols in custom Monthly Excel structure
  if (totalCols > 0) {
    const widthPct = Math.max(8, Math.floor(100 / totalCols));
    return { width: `${widthPct}%`, minWidth: "80px" };
  }

  return {};
};

// Helper to clean column header names (e.g. replaces "विषय : मराठी" with generic "पाठ / घटक")
const getCleanHeaderName = (h: string): string => {
  if (!h) return "";
  const trimmed = h.trim();
  if (
    trimmed.startsWith("विषय :") ||
    trimmed.startsWith("विषय:") ||
    trimmed.toLowerCase().includes("मराठी") ||
    trimmed.includes("घटक विवरण")
  ) {
    return "पाठ / घटक";
  }
  return trimmed;
};

// Helper to identify header placeholder strings like "अध्ययन निष्पत्ती"
const isHeaderLabelText = (str: string): boolean => {
  if (!str) return false;
  const s = str.trim().toLowerCase();
  return (
    s === "अध्ययन निष्पत्ती" ||
    s === "अध्ययन निष्पती" ||
    s === "अध्ययन निष्पत्ति" ||
    s === "अध्ययन निष्पत्ती:" ||
    s === "अध्ययन निष्पती:"
  );
};

// Helper to validate whether a PlanningFileRecord is a genuine, active uploaded file
export const isValidPlanningRecord = (rec?: PlanningFileRecord | null): rec is PlanningFileRecord => {
  if (!rec) return false;
  const fileName = rec.fileName;
  const hasFileName = Boolean(
    fileName &&
    typeof fileName === "string" &&
    fileName.trim().length > 0 &&
    fileName.trim().toLowerCase() !== "undefined" &&
    fileName.trim().toLowerCase() !== "null"
  );
  if (!hasFileName) return false;

  const fileUrl = rec.fileUrl;
  const hasFileUrl = Boolean(
    fileUrl &&
    typeof fileUrl === "string" &&
    fileUrl.trim().length > 0 &&
    fileUrl.trim().toLowerCase() !== "undefined" &&
    fileUrl.trim().toLowerCase() !== "null" &&
    !fileUrl.includes("auto.xlsx")
  );
  const hasTableData = Boolean(
    (Array.isArray(rec.tableRows) && rec.tableRows.length > 0) ||
    (Array.isArray(rec.rawHeaders) && rec.rawHeaders.length > 0)
  );

  return hasFileUrl || hasTableData || Boolean(rec.id);
};

// Helper to detect raw PDF binary stream noise (e.g. /Contents, 4 0 obj, endobj, stream, cm)
const isPdfNoiseLine = (row: string[] | string | undefined): boolean => {
  if (!row) return false;
  const str = Array.isArray(row) ? row.join(" ") : String(row);
  if (!str || !str.trim()) return false;
  const lower = str.toLowerCase().trim();

  const pdfKeywords = [
    "/contents",
    "endobj",
    "stream",
    "endstream",
    "/length",
    "/type /page",
    "/type/page",
    "/mediabox",
    "/resources",
    "/catalog",
    "/parent",
    "/flatedecode",
    "/font",
  ];

  if (pdfKeywords.some((kw) => lower.includes(kw))) return true;
  if (/^\d+\s+\d+\s+obj/i.test(lower)) return true;
  if (/\b\d+\.\d+\s+cm\b/i.test(lower)) return true;
  if (/\b\d+\.\d+\s+w\b/i.test(lower)) return true;
  if (/^\/i\d+\s+do/i.test(lower)) return true;
  if (lower === "q" || lower === "<<" || lower === ">>") return true;

  return false;
};

// Helper to clean cell content: removes PDF stream noise while preserving exact text
const cleanCellContent = (val: string): string => {
  if (!val) return "";
  const trimmed = val.trim();
  if (isPdfNoiseLine(trimmed)) {
    return "";
  }
  return val;
};

// Extracts exact Excel structure handling merged cells via forward-fill + grouping
const extractExcelData = async (
  file: File
): Promise<{ mappedRows: PlanningTableRow[]; rawHeaders: string[]; rawDataRows: string[][] }> => {
  const empty = { mappedRows: [], rawHeaders: [], rawDataRows: [] };
  try {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: "array", cellStyles: true });
    if (!workbook.SheetNames || workbook.SheetNames.length === 0) return empty;

    const rawData: string[][] = [];

    workbook.SheetNames.forEach((sheetName) => {
      const worksheet = workbook.Sheets[sheetName];
      if (!worksheet || !worksheet["!ref"]) return;

      // Read all cells directly by absolute coordinates starting strictly from Column 0 (A)
      const range = XLSX.utils.decode_range(worksheet["!ref"]);
      const maxRow = range.e.r;
      const maxCol = range.e.c;

      const sheetRows: string[][] = [];
      for (let r = 0; r <= maxRow; r++) {
        const row: string[] = [];
        for (let c = 0; c <= maxCol; c++) {
          const cellAddr = XLSX.utils.encode_cell({ r, c });
          const cell = worksheet[cellAddr];
          let val = "";
          if (cell && cell.v !== undefined && cell.v !== null) {
            val = String(cell.w || cell.v).trim();
            if (val.includes("$")) {
              val = val.replace(/\$\s*/g, "").trim();
            }
          }
          row.push(val);
        }
        sheetRows.push(row);
      }

      const activeSheetRows = sheetRows.filter((r) => r.some((c) => c.trim() !== ""));
      if (activeSheetRows.length === 0) return;

      if (workbook.SheetNames.length > 1) {
        rawData.push([`मासिक व घटक नियोजन माहे - ${sheetName}`]);
      }
      rawData.push(...activeSheetRows);
    });

    if (rawData.length === 0) return empty;

    // ── Step 1: Locate the header row ─────────────────────────────────────────
    const HEADER_KEYWORDS = [
      "महिना", "month", "मास", "कालावधी",
      "आठवडा", "आठवडे", "week", "दिनांक", "तारीख", "date",
      "कामाचे", "दिवस", "working", "days",
      "तासिका", "तास", "period",
      "विषय", "घटक", "उपघटक", "पाठ", "topic", "unit", "विवरण", "content", "तपशील",
      "निष्पत्ती", "outcome", "साध्य", "उद्दिष्टे", "उद्दिष्ट",
      "साहित्य", "साधने", "उपक्रम", "कृती", "प्रक्रिया",
      "मूल्यमापन", "नोंदी", "नोंद", "अ.क्र", "क्र", "sr"
    ];
    let headerRowIdx = -1;
    let maxHeaderMatches = 0;

    for (let r = 0; r < Math.min(rawData.length, 20); r++) {
      const row = rawData[r];
      if (!row || !Array.isArray(row)) continue;

      const nonEmptyCells = row.map((c: any) => String(c ?? "").trim()).filter((h) => h.length > 0 && !isPdfNoiseLine(h));
      if (nonEmptyCells.length < 2) continue; // Skip single-cell title banners like "अभ्यासक्रमाचे मासिक व घटक नियोजन"

      // Count how many header keywords match in this row
      let matches = 0;
      row.forEach((cell: any) => {
        const val = String(cell ?? "").trim().toLowerCase();
        if (val && HEADER_KEYWORDS.some((kw) => val.includes(kw))) {
          matches++;
        }
      });

      // Choose row with highest header keyword matches & non-empty column count
      const score = matches * 10 + nonEmptyCells.length;
      if (score > maxHeaderMatches) {
        maxHeaderMatches = score;
        headerRowIdx = r;
      }
    }

    // Fallback: if no keyword score >= 10, pick the row in first 15 rows with most non-empty columns (>= 3)
    if (headerRowIdx === -1) {
      let maxColsCount = 0;
      for (let r = 0; r < Math.min(rawData.length, 15); r++) {
        const row = rawData[r];
        if (!row || !Array.isArray(row)) continue;
        const nonEmpty = row.filter((c: any) => String(c ?? "").trim().length > 0).length;
        if (nonEmpty >= 3 && nonEmpty > maxColsCount) {
          maxColsCount = nonEmpty;
          headerRowIdx = r;
        }
      }
    }

    if (headerRowIdx === -1) return empty;

    // ── Step 2: Determine full column count & build raw headers ────────
    // 1. Find max columns across all rows from headerRowIdx onwards
    let maxCols = 0;
    for (let r = headerRowIdx; r < Math.min(rawData.length, headerRowIdx + 40); r++) {
      if (Array.isArray(rawData[r])) {
        maxCols = Math.max(maxCols, rawData[r].length);
      }
    }
    if (maxCols === 0) return empty;

    // 2. Build headers across all maxCols columns
    const rawHeaders: string[] = [];
    for (let ci = 0; ci < maxCols; ci++) {
      let hVal = String(rawData[headerRowIdx]?.[ci] ?? "").trim();
      // If blank in primary header row, look 1 row above or below
      if (!hVal && rawData[headerRowIdx + 1]?.[ci]) {
        const nextVal = String(rawData[headerRowIdx + 1][ci]).trim();
        if (nextVal && !isPdfNoiseLine(nextVal)) hVal = nextVal;
      }
      if (!hVal && headerRowIdx > 0 && rawData[headerRowIdx - 1]?.[ci]) {
        const prevVal = String(rawData[headerRowIdx - 1][ci]).trim();
        if (prevVal && !isPdfNoiseLine(prevVal)) hVal = prevVal;
      }
      rawHeaders.push(hVal);
    }

    // 3. Trim completely empty trailing columns at end of sheet
    while (rawHeaders.length > 0 && rawHeaders[rawHeaders.length - 1] === "") {
      // Check if any data row has content in this trailing column
      const hasContent = rawData.some((r, ri) => ri > headerRowIdx && Array.isArray(r) && String(r[rawHeaders.length - 1] ?? "").trim() !== "");
      if (!hasContent) {
        rawHeaders.pop();
      } else {
        break;
      }
    }

    // Replace any remaining empty column headers with descriptive default (e.g. "तपशील / घटक")
    for (let ci = 0; ci < rawHeaders.length; ci++) {
      if (!rawHeaders[ci]) {
        rawHeaders[ci] = ci === 0 ? "अ.क्र / महिना" : `तपशील / माहिती ${ci + 1}`;
      }
    }

    const numCols = rawHeaders.length;
    if (numCols === 0 || rawHeaders.some((h) => isPdfNoiseLine(h))) return empty;

    // ── Step 3: Gather data rows starting from row 0, normalize to numCols ─────
    const dataRows: string[][] = [];
    for (let i = 0; i < rawData.length; i++) {
      const row = rawData[i];
      if (!row || !Array.isArray(row)) continue;
      const strRow: string[] = Array.from({ length: numCols }, (_, ci) =>
        String(row[ci] ?? "").trim()
      );
      // Skip only completely empty rows or raw PDF stream noise
      if (strRow.every((c) => c === "") || isPdfNoiseLine(strRow)) continue;
      dataRows.push(strRow);
    }
    if (dataRows.length === 0) return empty;

    // ── Step 4: Strict 1:1 Row Mapping (No cross-row value mixing) ─────────────
    // Keep each row's data strictly in its own row without copying values from previous rows
    const rawDataRows: string[][] = dataRows.map((row) => [...row]);

    // ── Step 7: Build column map for schema-mapped fallback ───────────────────
    const colMap = { srNo: -1, month: -1, subject: -1, weeks: -1, workingDays: -1, periods: -1, topics: -1, outcomes: -1 };
    rawData[headerRowIdx].forEach((cell: any, cIdx: number) => {
      if (cIdx >= numCols) return;
      const ct = String(cell ?? "").trim().toLowerCase();
      if (!ct) return;
      if ((ct.includes("अ.क्र") || ct.includes("क्र") || ct === "sr" || ct === "no") && colMap.srNo === -1) colMap.srNo = cIdx;
      else if ((ct.includes("महिना") || ct.includes("माह") || ct.includes("महीना") || ct.includes("month") || ct.includes("कालावधी") || ct.includes("मास")) && colMap.month === -1) colMap.month = cIdx;
      else if ((ct.includes("विषय") || ct.includes("subject")) && !ct.includes("घटक") && colMap.subject === -1) colMap.subject = cIdx;
      else if ((ct.includes("आठवडा") || ct.includes("आठवडे") || ct.includes("सप्ताह") || ct.includes("week")) && colMap.weeks === -1) colMap.weeks = cIdx;
      else if ((ct.includes("कामाचे") || ct.includes("कार्य दिवस") || ct.includes("दिवस") || ct.includes("working") || ct.includes("days")) && colMap.workingDays === -1) colMap.workingDays = cIdx;
      else if ((ct.includes("तासिका") || ct.includes("तास") || ct.includes("कालांश") || ct.includes("period") || ct.includes("hour")) && colMap.periods === -1) colMap.periods = cIdx;
      else if ((ct.includes("घटक") || ct.includes("पाठ") || ct.includes("इकाई") || ct.includes("topic") || ct.includes("unit") || ct.includes("विवरण") || ct.includes("content")) && colMap.topics === -1) colMap.topics = cIdx;
      else if ((ct.includes("निष्पत्ती") || ct.includes("निष्पत्ति") || ct.includes("outcome") || ct.includes("साध्य") || ct.includes("skill")) && colMap.outcomes === -1) colMap.outcomes = cIdx;
    });

    // ── Step 8: Build schema-mapped PlanningTableRow[] with 1:1 positional fallbacks & month propagation ──
    const get = (row: string[], idx: number, fallbackIdx: number) => {
      const targetIdx = idx !== -1 ? idx : fallbackIdx;
      return row[targetIdx] ? row[targetIdx] : "";
    };

    let runningMonth = "जून";
    let runningWeeks = "";
    let runningDays = "";
    let runningPeriods = "";

    const mappedRows: PlanningTableRow[] = rawDataRows.map((row, i) => {
      let rawMonth = get(row, colMap.month, 0);
      let rawWeeks = get(row, colMap.weeks, 1);
      let rawDays = get(row, colMap.workingDays, 2);
      let rawPeriods = get(row, colMap.periods, 3);
      let rawTopic = get(row, colMap.topics, 4);
      const rawOutcome = get(row, colMap.outcomes, 5);

      // Check if any cell in this row has exam/assessment text (e.g. द्वितीय घटक चाचणी)
      const foundExam = row.find((c) => isExamOrAssessmentText(c));
      if (foundExam) {
        if (!rawTopic || !isExamOrAssessmentText(rawTopic)) {
          rawTopic = String(foundExam).trim();
        }
        if (rawMonth === foundExam) {
          rawMonth = "";
        }
      }

      if (rawMonth && isMarathiMonth(rawMonth)) {
        runningMonth = canonicalizeMarathiMonth(rawMonth);
        rawMonth = runningMonth;
        if (rawWeeks) runningWeeks = rawWeeks;
        if (rawDays) runningDays = rawDays;
        if (rawPeriods) runningPeriods = rawPeriods;
      }

      const effectiveMonth = rawMonth || runningMonth;
      const effectiveWeeks = rawWeeks || (effectiveMonth === runningMonth ? runningWeeks : "");
      const effectiveDays = rawDays || (effectiveMonth === runningMonth ? runningDays : "");
      const effectivePeriods = rawPeriods || (effectiveMonth === runningMonth ? runningPeriods : "");

      return {
        id: `excel_${Date.now()}_${i}`,
        month: effectiveMonth,
        subject: get(row, colMap.subject, -1) || "मराठी",
        weeks: effectiveWeeks,
        workingDays: effectiveDays,
        periods: effectivePeriods,
        topics: rawTopic || "",
        outcomes: rawOutcome || "",
      };
    });

    return { mappedRows, rawHeaders, rawDataRows };
  } catch (err) {
    console.error("Excel extraction error:", err);
    return empty;
  }
};


export interface PlanningFileRecord {
  id: string;
  academicYear?: string;
  classId: string;
  mediumId: string;
  subjectId: string;
  planningType: "annual" | "monthly" | "question_bank";
  category?: "varshik_niyojan" | "masik_niyojan" | "question_bank" | "prashnapedhi" | string;
  title?: string;
  fileName: string;
  fileUrl: string;
  fileSize: string;
  fileType: string;
  uploadedBy: "teacher" | "admin";
  uploadedAt: string;
  tableRows?: PlanningTableRow[];
  // Raw Excel structure (exact headers + rows as uploaded)
  rawHeaders?: string[];
  rawDataRows?: string[][];
  gridData?: ParsedTableCell[][];
  htmlContent?: string;
}

export interface PlanningTableRow {
  id: string;
  month: string;
  subject?: string;
  weeks: string;
  workingDays: string;
  periods: string;
  topics: string;
  outcomes: string;
}

const DEFAULT_ANNUAL_ROWS: PlanningTableRow[] = [
  { id: "1", month: "जून", subject: "मराठी", weeks: "2", workingDays: "13", periods: "33", topics: "वर्ग पूर्वतयारी अभ्यासक्रम\nसराव व उजळणी", outcomes: "चित्र वाचन, अक्षर ओळख व पूर्वतयारी" },
  { id: "2", month: "जुलै", subject: "मराठी", weeks: "5", workingDays: "26", periods: "70", topics: "१. माझ्या या दारातून २. चित्र गप्पा ३. मी आणि माझे कुटुंब\n४. माझी जोडी ५. मला घरापर्यंत पोहोचव", outcomes: "वाचन, लेखन व शब्दसंपदा वाढवणे" },
  { id: "3", month: "ऑगस्ट", subject: "मराठी", weeks: "4", workingDays: "22", periods: "58", topics: "९. अक्षर गट क्र. १ - क म ल आ १०. सोहमचा दिवस\nप्रथम घटक चाचणी (तोंडी व लेखी)", outcomes: "अक्षर व ध्वनी जोडणे, वाक्य वाचन" },
  { id: "4", month: "सप्टेंबर", subject: "मराठी", weeks: "4", workingDays: "24", periods: "64", topics: "(भाग - २) १४. चांगल्या सवयी १५. झुक झुक झुक (कविता)", outcomes: "चित्रकथा वर्णन व स्व-अभिव्यक्ती" },
  { id: "5", month: "ऑक्टोबर", subject: "मराठी", weeks: "4", workingDays: "25", periods: "68", topics: "२०. अक्षरगट क्र. ६ - ध य फ ज श ओ\nप्रथम सत्र संकलित मूल्यमापन क्र. १", outcomes: "प्रथम सत्र संकलित मूल्यमापन व उजळणी" },
  { id: "6", month: "नोव्हेंबर", subject: "मराठी", weeks: "2", workingDays: "9", periods: "25", topics: "(भाग - ३) २३. चित्रगप्पा २४. झोक्या रे झोक्या (कविता)\nदिवाळी सुट्टी उपक्रम व प्रकल्प", outcomes: "चित्रवर्णन व दिवाळी सुट्टी उपक्रम" },
  { id: "7", month: "डिसेंबर", subject: "मराठी", weeks: "5", workingDays: "25", periods: "68", topics: "२६. माझे जग २७. अक्षरगट क्र. ८ - ट ड ठ छ ष २८. खार (कविता)", outcomes: "अक्षरगट ८ दृढीकरण व कविता गायन" },
  { id: "8", month: "जानेवारी", subject: "मराठी", weeks: "4", workingDays: "24", periods: "65", topics: "२९. अक्षरगट क्र. ९ - क्ष ज्ञ ॲ ऑ अं अ: ऋ, मुळाक्षरे व चौदाखडी\nद्वितीय घटक चाचणी (भाग -४ )", outcomes: "चौदाखडी वाचन व द्वितीय घटक चाचणी" },
  { id: "9", month: "फेब्रुवारी", subject: "मराठी", weeks: "4", workingDays: "23", periods: "61", topics: "३४. आठवडी बाजार (चित्रवर्णन) ३५. मेंढी (कविता)\n३६. पूर्णविराम ( . ) ३७. प्रश्नचिन्ह ( ? )", outcomes: "विरामचिन्हे व भाषा समृद्धी" },
  { id: "10", month: "मार्च", subject: "मराठी", weeks: "4", workingDays: "23", periods: "60", topics: "३८. चला लाडू बनवू या ३९. पतंग माझा ४१. नवे ते हवे", outcomes: "अभिव्यक्ती व घटनाक्रम समजणे" },
  { id: "11", month: "एप्रिल", subject: "मराठी", weeks: "4", workingDays: "22", periods: "58", topics: "द्वितीय सत्र संकलित मूल्यमापन क्र. २\nवार्षिक उजळणी व निकाल तयारी", outcomes: "वार्षिक मूल्यमापन व प्रगती नोंद" },
];

const DEFAULT_ALL_SUBJECTS_ANNUAL_ROWS: PlanningTableRow[] = [
  // 1. मराठी
  { id: "m1", month: "जून - जुलै", subject: "मराठी", weeks: "7", workingDays: "39", periods: "103", topics: "१. माझ्या या दारातून २. चित्र गप्पा\n३. मी आणि माझे कुटुंब ४. माझी जोडी\n५. फिफ्टी रोड व गिरव ६. राधाचे कुटुंब", outcomes: "चित्र वाचन, शब्द ओळख व वाचन पूर्वतयारी" },
  { id: "m2", month: "ऑगस्ट - सप्टें", subject: "मराठी", weeks: "8", workingDays: "46", periods: "122", topics: "अक्षरगट १ ते ४ (क, म, ल, आ, घर, ब, इ, ई, न, स, प, त)\nप्रथम घटक चाचणी (तोंडी व लेखी)", outcomes: "अक्षर व ध्वनी जोडणे, वाक्य वाचन" },
  { id: "m3", month: "ऑक्टोबर - नोव्हें", subject: "मराठी", weeks: "7", workingDays: "43", periods: "116", topics: "अक्षरगट ५ ते ७ व प्रथम सत्र संकलित मूल्यमापन क्र. १\nदिवाळी सुट्टी उपक्रम व प्रकल्प", outcomes: "प्रकल्प सादरीकरण व संकलित मूल्यमापन" },
  { id: "m4", month: "डिसेंबर - जानेवारी", subject: "मराठी", weeks: "9", workingDays: "49", periods: "133", topics: "२६. माझे जग, अक्षरगट ८ व ९ - क्ष ज्ञ ॲ ऑ अं अ: ऋ, मुळाक्षरे व चौदाखडी\nद्वितीय घटक चाचणी (भाग -४ )", outcomes: "मुळाक्षरे-चौदाखडी दृढीकरण व द्वितीय घटक चाचणी" },
  { id: "m5", month: "फेब्रुवारी - एप्रिल", subject: "मराठी", weeks: "8", workingDays: "50", periods: "119", topics: "आठवडी बाजार, मेंढी, चला लाडू बनवू या, नवे ते हवे व वार्षिक उजळणी\nद्वितीय सत्र संकलित मूल्यमापन क्र. २", outcomes: "वाचन-लेखन समृद्धी व द्वितीय सत्र संकलित मूल्यमापन" },

  // 2. गणित
  { id: "g1", month: "जून - जुलै", subject: "गणित", weeks: "7", workingDays: "39", periods: "95", topics: "१. लहान-मोठा २. मागे-पुढे ३. वर-खाली\n४. १ ते ५ संख्यांची ओळख व लेखन\n५. शून्य (०) ची संकल्पना", outcomes: "स्थानिक संकल्पना व १ ते ५ अंक ओळख" },
  { id: "g2", month: "ऑगस्ट - सप्टें", subject: "गणित", weeks: "8", workingDays: "46", periods: "110", topics: "६. ६ ते ९ संख्यांची ओळख\n७. बेरीज (१ ते ९ पर्यंत)\n८. वजाबाकी (१ ते ९ पर्यंत)\nप्रथम घटक चाचणी", outcomes: "अंक गती व १ ते ९ बेरीज-वजाबाकी" },
  { id: "g3", month: "ऑक्टोबर - नोव्हें", subject: "गणित", weeks: "7", workingDays: "43", periods: "100", topics: "९. १० ची ओळख व दशक संकल्पना\n१०. ११ ते २० संख्या ज्ञान\nप्रथम सत्र संकलित मूल्यमापन क्र. १", outcomes: "दशक संकल्पना व संकलित मूल्यमापन" },
  { id: "g4", month: "डिसेंबर - जानेवारी", subject: "गणित", weeks: "9", workingDays: "49", periods: "115", topics: "२१ ते ९९ संख्या ज्ञान, आकृतीबंध, मापन, कालमापन\n( द्वितीय घटक चाचणी )", outcomes: "स्थानिक किंमत, मापन व द्वितीय घटक चाचणी" },
  { id: "g5", month: "फेब्रुवारी - एप्रिल", subject: "गणित", weeks: "8", workingDays: "50", periods: "115", topics: "नाणी व नोटा, गुणाकार पूर्वतयारी, समान वाटणी व वार्षिक उजळणी\nद्वितीय सत्र संकलित मूल्यमापन क्र. २", outcomes: "व्यवहारी गणित व द्वितीय सत्र संकलित मूल्यमापन" },

  // 3. इंग्रजी
  { id: "e1", month: "जून - जुलै", subject: "इंग्रजी", weeks: "7", workingDays: "39", periods: "80", topics: "1. Greetings & Introduction (Hello, Good Morning)\n2. Rhymes & Action Songs (Johnny Johnny, Twinkle Twinkle)\n3. Look, Listen & Say", outcomes: "Basic English listening & vocabulary" },
  { id: "e2", month: "ऑगस्ट - सप्टें", subject: "इंग्रजी", weeks: "8", workingDays: "46", periods: "95", topics: "4. Alphabet Identification (A to M)\n5. Words starting with A-M\nFirst Unit Test", outcomes: "Recognizing capital & small letters A to M" },
  { id: "e3", month: "ऑक्टोबर - नोव्हें", subject: "इंग्रजी", weeks: "7", workingDays: "43", periods: "88", topics: "6. Alphabet N to Z & Vocabulary\n7. Colors and Numbers (1 to 10 in English)\nFirst Term Summative Assessment", outcomes: "Letter recognition N to Z & term assessment" },
  { id: "e4", month: "डिसेंबर - जानेवारी", subject: "इंग्रजी", weeks: "9", workingDays: "49", periods: "105", topics: "3.5 Alphabet song, 3.7 Days of the week, 4.1 Months of the year, Greetings\nSecond Unit Test (द्वितीय घटक चाचणी)", outcomes: "Letter recognition, days, months & Second Unit Test" },
  { id: "e5", month: "फेब्रुवारी - एप्रिल", subject: "इंग्रजी", weeks: "8", workingDays: "50", periods: "105", topics: "4.5 Lost and Found, Community helpers, The magic fish, Revision\nSecond Term Summative Assessment (द्वितीय सत्र मूल्यमापन)", outcomes: "3-letter word reading & Second Term Assessment" },

  // 4. परिसर अभ्यास / विज्ञान
  { id: "p1", month: "जून - जुलै", subject: "परिसर अभ्यास", weeks: "7", workingDays: "39", periods: "75", topics: "१. माझे कुटुंब व माझा परिसर\n२. परिसर स्वच्छता व वैयक्तिक आरोग्य\n३. आपल्या सभोवतालचे प्राणी व पक्षी", outcomes: "पर्यावरण जाणीव व आरोग्यदायी सवयी" },
  { id: "p2", month: "ऑगस्ट - सप्टें", subject: "परिसर अभ्यास", weeks: "8", workingDays: "46", periods: "85", topics: "४. झाडे व त्यांची काळजी ५. पाणी - आपले जीवन\n६. सण व उत्सव (स्वातंत्र्य दिन, गणेशोत्सव)\nप्रथम घटक चाचणी", outcomes: "झाडे व पाण्याचे महत्त्व समजणे" },
  { id: "p3", month: "ऑक्टोबर - नोव्हें", subject: "परिसर अभ्यास", weeks: "7", workingDays: "43", periods: "80", topics: "७. ऋतुचक्र व कपडे\n८. आपली वाहतूक साधने व नियम\nप्रथम सत्र संकलित मूल्यमापन", outcomes: "वाहतूक नियम व प्रथम सत्र मूल्यमापन" },
  { id: "p4", month: "डिसेंबर - जानेवारी", subject: "परिसर अभ्यास", weeks: "9", workingDays: "49", periods: "95", topics: "आपल्या गरजा (अन्न, वस्त्र, निवारा), दिशा व नकाशे, सार्वजनिक सोयी\nद्वितीय घटक चाचणी", outcomes: "परिसर जाणीव, गरजांची माहिती व द्वितीय घटक चाचणी" },
  { id: "p5", month: "फेब्रुवारी - एप्रिल", subject: "परिसर अभ्यास", weeks: "8", workingDays: "50", periods: "95", topics: "वाहतूक साधने, आपले सण, पर्यावरण संवर्धन व वार्षिक उजळणी\nद्वितीय सत्र संकलित मूल्यमापन क्र. २", outcomes: "पर्यावरण संवर्धन व द्वितीय सत्र मूल्यमापन" },

  // 5. कला, कार्यानुभव व शारीरिक शिक्षण
  { id: "k1", month: "सत्र १ (जून - नोव्हें)", subject: "कला / क्रीडा", weeks: "18", workingDays: "110", periods: "60", topics: "चित्रकला, रंगभरण, कागदी काम, मैदानी खेळ, कवायत\nप्रथम घटक चाचणी व प्रथम सत्र मूल्यमापन", outcomes: "कला जाणीव व शारीरिक कौशल्य" },
  { id: "k2", month: "सत्र २ (डिसें - एप्रिल)", subject: "कला / क्रीडा", weeks: "18", workingDays: "110", periods: "60", topics: "मातीकाम, हस्तकला, योगासने, वैयक्तिक स्वच्छता, वार्षिक क्रीडा स्पर्धा\nद्वितीय घटक चाचणी व द्वितीय सत्र संकलित मूल्यमापन", outcomes: "सृजनशीलता, आरोग्य सुदृढता व द्वितीय सत्र मूल्यमापन" },
];

interface AcademicPlanningSystemProps {
  mode?: "teacher" | "admin";
  initialClass?: string;
  onBack?: () => void;
}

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
  { id: "marathi", labelMr: "मराठी माध्यम", labelEn: "Marathi Medium", color: "from-amber-500 to-orange-600" },
  { id: "semi", labelMr: "सेमी-इंग्रजी माध्यम", labelEn: "Semi-English Medium", color: "from-teal-500 to-emerald-600" },
];

export interface UserSchoolProfile {
  schoolName: string;
  kendraName: string;
  talukaName: string;
  districtName?: string;
  udiseNumber: string;
  teacherName: string;
  headMasterName: string;
  isSavedByUser?: boolean;
}

export function AcademicPlanningSystem({
  mode = "teacher",
  initialClass,
  onBack,
}: AcademicPlanningSystemProps) {
  // Wizard Steps: 1: Medium -> 2: Class -> 3: Planning Type -> 4: Subject & Files
  const [step, setStep] = useState<"medium" | "class" | "type" | "subject">("medium");
  const [selectedPlanningType, setSelectedPlanningType] = useState<"annual" | "monthly" | "question_bank">("annual");

  const { user } = useAuth();

  const [selectedClass, setSelectedClass] = useState<string>(initialClass || "5th");
  const [selectedMedium, setSelectedMedium] = useState<string>("marathi");
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [selectedAcademicYear, setSelectedAcademicYear] = useState<string>("2026-27");

  // Medium & Class specific access control state
  const [unlockedClassMediums, setUnlockedClassMediums] = useState<string[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(false);
  const [purchasingClass, setPurchasingClass] = useState<boolean>(false);
  const [showClassPaywallModal, setShowClassPaywallModal] = useState<boolean>(false);

  useEffect(() => {
    // Super Admin check
    if (
      localStorage.getItem("is_super_admin") === "true" ||
      sessionStorage.getItem("is_super_admin") === "true" ||
      (user as any)?.role === "admin"
    ) {
      setIsSuperAdmin(true);
      return;
    }

    if (mode === "admin" || isSuperAdmin) return;

    const rawUserId = user?.uid || auth?.currentUser?.uid || "";
    const rawEmail = (
      user?.email ||
      localStorage.getItem("teacher_email") ||
      localStorage.getItem("user_email") ||
      ""
    ).trim();
    const userEmail = rawEmail.toLowerCase();
    const teacherIdKeys = Array.from(
      new Set([rawUserId, rawEmail, userEmail].filter(Boolean))
    ).slice(0, 10);
    const emailKeys = Array.from(new Set([rawEmail, userEmail].filter(Boolean))).slice(0, 10);
    if (teacherIdKeys.length === 0 && emailKeys.length === 0) return;

    const accessUnlocked = new Set<string>();
    const payUnlocked = new Set<string>();
    const syncUnlocked = () => {
      setUnlockedClassMediums(Array.from(new Set([...accessUnlocked, ...payUnlocked])));
    };

    const accessMap = new Map<string, any>();
    const payMap = new Map<string, any>();

    const rebuildAccess = () => {
      accessUnlocked.clear();
      accessMap.forEach((data) => {
        if (data && data.status === "GRANTED") {
          if (
            data.moduleId === "ALL" ||
            data.moduleId === "annual-monthly-planning" ||
            data.moduleId === "academic-planning" ||
            data.moduleId === "question-bank"
          ) {
            if (data.unlockedKey) accessUnlocked.add(data.unlockedKey);
            if (Array.isArray(data.unlockedClasses) && data.unlockedClasses.length > 0) {
              data.unlockedClasses.forEach((cls: string) => {
                if (!cls) return;
                if (data.unlockedMedium && data.unlockedMedium !== "ALL") {
                  accessUnlocked.add(`${data.unlockedMedium}_${cls}`);
                } else {
                  accessUnlocked.add(`ALL_${cls}`);
                }
              });
            } else if (data.unlockedClass && data.unlockedMedium && data.unlockedMedium !== "ALL") {
              accessUnlocked.add(`${data.unlockedMedium}_${data.unlockedClass}`);
            } else if (data.unlockedClass) {
              accessUnlocked.add(`ALL_${data.unlockedClass}`);
            } else {
              CLASS_OPTIONS.forEach((c) => {
                MEDIUM_OPTIONS.forEach((m) => {
                  accessUnlocked.add(`${m.id}_${c.id}`);
                });
              });
            }
          }
          if (data.targetClassKey) accessUnlocked.add(data.targetClassKey);
        }
      });
      syncUnlocked();
    };

    const rebuildPay = () => {
      payUnlocked.clear();
      payMap.forEach((data) => {
        if (data && data.status === "SUCCESS") {
          if (data.moduleId === "ALL" || (data.paymentType === "FULL_YEAR" && data.moduleId === "annual-monthly-planning")) {
            CLASS_OPTIONS.forEach((c) => {
              MEDIUM_OPTIONS.forEach((m) => {
                payUnlocked.add(`${m.id}_${c.id}`);
              });
            });
          } else if (
            data.moduleId === "annual-monthly-planning" ||
            data.moduleId === "academic-planning" ||
            data.moduleId === "question-bank"
          ) {
            if (data.unlockedKey) payUnlocked.add(data.unlockedKey);
            if (data.targetClassKey) payUnlocked.add(data.targetClassKey);
            if (data.unlockedClass && data.unlockedMedium) {
              payUnlocked.add(`${data.unlockedMedium}_${data.unlockedClass}`);
            }
          }
        }
      });
      syncUnlocked();
    };

    const unsubs: Array<() => void> = [];

    if (teacherIdKeys.length > 0) {
      unsubs.push(
        onSnapshot(
          query(collection(db, "teacher_module_access"), where("teacherId", "in", teacherIdKeys)),
          (snap) => {
            snap.docs.forEach((d) => accessMap.set(d.id, d.data()));
            snap.docChanges().forEach((ch) => {
              if (ch.type === "removed") accessMap.delete(ch.doc.id);
            });
            rebuildAccess();
          }
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, "teacher_module_payments"), where("teacherId", "in", teacherIdKeys)),
          (snap) => {
            snap.docs.forEach((d) => payMap.set(d.id, d.data()));
            snap.docChanges().forEach((ch) => {
              if (ch.type === "removed") payMap.delete(ch.doc.id);
            });
            rebuildPay();
          }
        )
      );
    }

    if (emailKeys.length > 0) {
      unsubs.push(
        onSnapshot(
          query(collection(db, "teacher_module_access"), where("teacherEmail", "in", emailKeys)),
          (snap) => {
            snap.docs.forEach((d) => accessMap.set(d.id, d.data()));
            snap.docChanges().forEach((ch) => {
              if (ch.type === "removed") accessMap.delete(ch.doc.id);
            });
            rebuildAccess();
          }
        )
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, "teacher_module_payments"), where("teacherEmail", "in", emailKeys)),
          (snap) => {
            snap.docs.forEach((d) => payMap.set(d.id, d.data()));
            snap.docChanges().forEach((ch) => {
              if (ch.type === "removed") payMap.delete(ch.doc.id);
            });
            rebuildPay();
          }
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user?.uid, user?.email, mode, isSuperAdmin]);

  // Cached planning pricing set by Admin (reduces Firestore reads)
  const [planningPricing, setPlanningPricing] = useState<{ price: number; enabled?: boolean; classPrices?: Record<string, number> }>({ price: 199, enabled: true });

  useEffect(() => {
    let active = true;
    getCachedModulePricing(db)
      .then((allPricing) => {
        if (!active) return;
        const data = allPricing?.["annual-monthly-planning"];
        if (data) {
          setPlanningPricing({
            price: typeof data.price === "number" ? data.price : 199,
            enabled: data.enabled !== undefined ? data.enabled : true,
            classPrices: data.classPrices || {},
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const currentClassKey = `${selectedMedium}_${selectedClass}`;
  const hasSpecificClassPrice =
    planningPricing.classPrices &&
    typeof planningPricing.classPrices[currentClassKey] === "number";
  const currentClassPrice = hasSpecificClassPrice
    ? (planningPricing.classPrices![currentClassKey] as number)
    : (typeof planningPricing.price === "number" ? planningPricing.price : 199);

  const isCurrentClassUnlocked =
    mode === "admin" ||
    isSuperAdmin ||
    planningPricing.enabled === false ||
    currentClassPrice === 0 ||
    unlockedClassMediums.includes(currentClassKey) ||
    unlockedClassMediums.includes(`${selectedMedium}_ALL`) ||
    unlockedClassMediums.includes(`ALL_${selectedClass}`) ||
    unlockedClassMediums.includes("ALL");

  useEffect(() => {
    if (selectedClass && !isCurrentClassUnlocked && step === "subject") {
      setStep("type");
      setShowClassPaywallModal(true);
    }
  }, [selectedClass, isCurrentClassUnlocked, step]);

  const handleBuyClassAccess = async () => {
    try {
      setPurchasingClass(true);
      const effectiveUserId = user?.uid || auth?.currentUser?.uid || "guest_teacher";
      const teacherEmail = user?.email || localStorage.getItem("teacher_email") || "";
      const teacherName = user?.displayName || schoolProfile.teacherName || "शिक्षक";

      const className = CLASS_OPTIONS.find((c) => c.id === selectedClass)?.mr || selectedClass;
      const mediumName = selectedMedium === "marathi" ? "मराठी माध्यम" : "सेमी-इंग्रजी";

      await processRazorpayPayment({
        amount: currentClassPrice,
        moduleId: "annual-monthly-planning",
        moduleTitle: `वार्षिक, मासिक नियोजन व प्रश्नपेढी (${className} - ${mediumName})`,
        teacherName: teacherName,
        teacherEmail: teacherEmail,
        onSuccess: async (paymentId: string) => {
          const docKey = `${effectiveUserId}_planning_${selectedMedium}_${selectedClass}`;
          
          await setDoc(doc(db, "teacher_module_payments", `${docKey}_${Date.now()}`), {
            id: `${docKey}_${Date.now()}`,
            teacherId: effectiveUserId,
            teacherEmail: teacherEmail,
            teacherName: teacherName,
            moduleId: "annual-monthly-planning",
            moduleTitle: `वार्षिक, मासिक नियोजन व प्रश्नपेढी (${className} - ${mediumName})`,
            unlockedClass: selectedClass,
            unlockedMedium: selectedMedium,
            targetClassKey: currentClassKey,
            unlockedKey: currentClassKey,
            amount: currentClassPrice,
            razorpayPaymentId: paymentId,
            status: "SUCCESS",
            paidAt: new Date().toISOString(),
          });

          await setDoc(doc(db, "teacher_module_access", docKey), {
            id: docKey,
            teacherId: effectiveUserId,
            teacherEmail: teacherEmail,
            teacherName: teacherName,
            moduleId: "annual-monthly-planning",
            moduleTitle: `वार्षिक, मासिक नियोजन व प्रश्नपेढी (${className} - ${mediumName})`,
            unlockedClass: selectedClass,
            unlockedMedium: selectedMedium,
            targetClassKey: currentClassKey,
            unlockedKey: currentClassKey,
            status: "GRANTED",
            grantedAt: new Date().toISOString(),
          });

          setUnlockedClassMediums((prev) => [...prev, currentClassKey]);
          setShowClassPaywallModal(false);
          toast.success(`🎉 ${className} (${mediumName}) यशस्वीरित्या अनलॉक झाले!`);
          setStep("subject");
        },
        onError: (err: any) => {
          toast.error("पेमेंट अयशस्वी: " + (err.message || err));
        },
      });
    } catch (err: any) {
      console.error("Payment error:", err);
      toast.error("पेमेंट प्रक्रिया सुरू करताना अडथळा: " + (err?.message || err));
    } finally {
      setPurchasingClass(false);
    }
  };

  // One-time School & Teacher Profile State for Planning Section
  const [schoolProfile, setSchoolProfile] = useState<UserSchoolProfile>({
    schoolName: "",
    kendraName: "",
    talukaName: "",
    districtName: "",
    udiseNumber: "",
    teacherName: "",
    headMasterName: "",
  });
  const [showSchoolForm, setShowSchoolForm] = useState<boolean>(false);
  const [isSavingSchoolProfile, setIsSavingSchoolProfile] = useState<boolean>(false);
  const [schoolFormData, setSchoolFormData] = useState<UserSchoolProfile>({
    schoolName: "",
    kendraName: "",
    talukaName: "",
    districtName: "",
    udiseNumber: "",
    teacherName: "",
    headMasterName: "",
  });

  useEffect(() => {
    const effectiveUserId = user?.uid || auth?.currentUser?.uid;
    const storageKey = effectiveUserId ? `user_planning_school_profile_${effectiveUserId}` : null;

    const blankProfile: UserSchoolProfile = {
      schoolName: "",
      kendraName: "",
      talukaName: "",
      districtName: "",
      udiseNumber: "",
      teacherName: "",
      headMasterName: "",
      isSavedByUser: false,
    };

    // Helper to validate genuine user-saved profile vs legacy/contaminated mock data
    const isGenuineUserSaved = (p: any): boolean => {
      if (!p || typeof p !== "object") return false;
      if (p.isSavedByUser === true) return true;
      // Reject legacy contaminated mock data
      if (
        p.schoolName === "z.p.school" ||
        p.udiseNumber === "2233445566778899"
      ) {
        return false;
      }
      return Boolean((p.schoolName && p.schoolName.trim() !== "") || (p.teacherName && p.teacherName.trim() !== ""));
    };

    const applyProfile = (data: Partial<UserSchoolProfile>) => {
      const merged: UserSchoolProfile = {
        schoolName: data.schoolName?.trim() || "",
        kendraName: data.kendraName?.trim() || "",
        talukaName: data.talukaName?.trim() || "",
        districtName: data.districtName?.trim() || "",
        udiseNumber: data.udiseNumber?.trim() || "",
        teacherName: data.teacherName?.trim() || "",
        headMasterName: data.headMasterName?.trim() || "",
        isSavedByUser: Boolean(data.isSavedByUser),
      };
      setSchoolProfile(merged);
      setSchoolFormData(merged);
      return merged;
    };

    // 1. Check local cache for this specific authenticated user
    let cachedFound = false;
    if (storageKey) {
      const cached = localStorage.getItem(storageKey);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (isGenuineUserSaved(parsed)) {
            applyProfile(parsed);
            cachedFound = true;
          } else {
            // Clean up legacy contaminated cache
            localStorage.removeItem(storageKey);
          }
        } catch (e) {}
      }
    }

    if (!cachedFound) {
      // Fallback to unified school profile first
      const unified = getUnifiedSchoolProfile();
      if (unified && (unified.schoolName || unified.teacherName || unified.udise)) {
        applyProfile({
          schoolName: unified.schoolName || "",
          kendraName: unified.kendra || unified.centerName || "",
          talukaName: unified.taluka || "",
          districtName: unified.jilha || unified.district || "",
          udiseNumber: unified.udise || "",
          teacherName: unified.teacherName || "",
          headMasterName: unified.headmaster || "",
          isSavedByUser: true,
        });
        cachedFound = true;
      } else {
        applyProfile(blankProfile);
      }
    }

    // 2. Fetch from Firestore for logged-in user
    const fetchSchoolProfile = async () => {
      if (db && effectiveUserId && effectiveUserId !== "guest_teacher") {
        try {
          // Check dedicated user_planning_school_profiles collection
          const docRef = doc(db, "user_planning_school_profiles", effectiveUserId);
          const snap = await getDoc(docRef);
          if (snap.exists()) {
            const data = snap.data() as UserSchoolProfile;
            if (isGenuineUserSaved(data)) {
              const merged = applyProfile({ ...data, isSavedByUser: true });
              if (storageKey) localStorage.setItem(storageKey, JSON.stringify(merged));
              return;
            }
          }

          // Fallback check: Did this user provide personal info when registering in 'users' collection?
          const userDocRef = doc(db, "users", effectiveUserId);
          const userSnap = await getDoc(userDocRef);
          if (userSnap.exists()) {
            const uData = userSnap.data();
            if (uData && (uData.schoolName || uData.fullName)) {
              const candidate = {
                schoolName: uData.schoolName || "",
                kendraName: uData.kendra || uData.centerName || "",
                talukaName: uData.taluka || "",
                districtName: uData.district || uData.jilha || "",
                udiseNumber: uData.udise || uData.udiseNumber || "",
                teacherName: uData.fullName || user?.displayName || "",
                headMasterName: uData.headmaster || "",
                isSavedByUser: true,
              };
              if (isGenuineUserSaved(candidate)) {
                const merged = applyProfile(candidate);
                if (storageKey) localStorage.setItem(storageKey, JSON.stringify(merged));
                return;
              }
            }
          }
        } catch (err) {
          console.warn("Planning school profile fetch notice:", err);
        }
      }
    };

    fetchSchoolProfile();
  }, [user?.uid]);

  useEffect(() => {
    const handleOpenSectionInfo = (e: Event) => {
      e.preventDefault();
      setShowSchoolForm(true);
    };
    window.addEventListener("open-section-school-info", handleOpenSectionInfo);
    return () => window.removeEventListener("open-section-school-info", handleOpenSectionInfo);
  }, []);

  const handleSaveSchoolProfile = async () => {
    try {
      setIsSavingSchoolProfile(true);
      const effectiveUserId = user?.uid || auth?.currentUser?.uid || "guest_teacher";
      const storageKey = `user_planning_school_profile_${effectiveUserId}`;

      const profileToSave: UserSchoolProfile = {
        schoolName: schoolFormData.schoolName.trim(),
        kendraName: schoolFormData.kendraName.trim(),
        talukaName: schoolFormData.talukaName.trim(),
        districtName: (schoolFormData.districtName || "").trim(),
        udiseNumber: schoolFormData.udiseNumber.trim(),
        teacherName: schoolFormData.teacherName.trim(),
        headMasterName: schoolFormData.headMasterName.trim(),
        isSavedByUser: true,
      };

      localStorage.setItem(storageKey, JSON.stringify(profileToSave));

      saveUnifiedSchoolProfile({
        schoolName: profileToSave.schoolName,
        kendra: profileToSave.kendraName,
        centerName: profileToSave.kendraName,
        taluka: profileToSave.talukaName,
        jilha: profileToSave.districtName,
        district: profileToSave.districtName,
        udise: profileToSave.udiseNumber,
        teacherName: profileToSave.teacherName,
        headmaster: profileToSave.headMasterName,
      });

      if (db && effectiveUserId && effectiveUserId !== "guest_teacher") {
        try {
          const docRef = doc(db, "user_planning_school_profiles", effectiveUserId);
          await setDoc(docRef, { ...profileToSave, updatedAt: new Date().toISOString() }, { merge: true });
        } catch (e) {
          console.warn("Firestore save planning school profile notice:", e);
        }
      }

      setSchoolProfile(profileToSave);
      setSchoolFormData(profileToSave);
      setShowSchoolForm(false);
      toast.success("🎉 शाळा व शिक्षक माहिती यशस्वीरित्या जतन झाली!");
    } catch (err) {
      console.error("Save school profile error:", err);
      toast.error("माहिती जतन करताना त्रुटी आली.");
    } finally {
      setIsSavingSchoolProfile(false);
    }
  };

  // Real-time planning files map: key -> PlanningFileRecord
  const [planningFiles, setPlanningFiles] = useState<Record<string, PlanningFileRecord>>(() => {
    try {
      const cached = localStorage.getItem("cce_academic_plannings_cache");
      if (cached) {
        const parsed = JSON.parse(cached);
        const validMap: Record<string, PlanningFileRecord> = {};
        Object.entries(parsed).forEach(([k, v]) => {
          const rec = v as PlanningFileRecord;
          if (rec && isValidPlanningRecord(rec)) {
            validMap[k] = rec;
          }
        });
        return validMap;
      }
    } catch {}
    return {};
  });
  const [loadingFiles, setLoadingFiles] = useState<boolean>(true);

  // Upload Modal State
  const [uploadModalOpen, setUploadModalOpen] = useState<boolean>(false);
  const [uploadingType, setUploadingType] = useState<"annual" | "monthly" | "question_bank">("annual");
  const [uploadingMedium, setUploadingMedium] = useState<string>("marathi");
  const [uploadingSubject, setUploadingSubject] = useState<string>("all");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);

  // View Preview Modal State
  const [viewModalFile, setViewModalFile] = useState<PlanningFileRecord | null>(null);
  // Ref to access current viewModalFile inside Firestore snapshot callback
  // without making it a useEffect dependency (which would cause the listener to
  // re-subscribe on every modal open/close and rebuild planningFiles repeatedly).
  const viewModalFileRef = React.useRef<PlanningFileRecord | null>(null);
  React.useEffect(() => { viewModalFileRef.current = viewModalFile; }, [viewModalFile]);
  const [isPdfFullscreen, setIsPdfFullscreen] = useState<boolean>(true);

  // Admin All Files Management Modal State
  const [showAllFilesModal, setShowAllFilesModal] = useState<boolean>(false);
  const [allFilesSearchQuery, setAllFilesSearchQuery] = useState<string>("");
  const [allFilesTypeFilter, setAllFilesTypeFilter] = useState<"all" | "annual" | "monthly" | "question_bank">("all");
  const [allFilesMediumFilter, setAllFilesMediumFilter] = useState<"all" | "marathi" | "semi">("all");
  const [allFilesClassFilter, setAllFilesClassFilter] = useState<string>("all");
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);

  // Annotation / PDF Edit States
  const [isAnnotating, setIsAnnotating] = useState<boolean>(false);
  const [annotationTool, setAnnotationTool] = useState<"draw" | "highlight" | "text" | "erase" | "whiteout">("draw");
  const [annotationColor, setAnnotationColor] = useState<string>("#ef4444");
  const [lineWidth, setLineWidth] = useState<number>(3);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [hasAnnotations, setHasAnnotations] = useState<boolean>(false);

  // Sync canvas size with container when annotating starts
  useEffect(() => {
    if (isAnnotating && canvasRef.current) {
      const canvas = canvasRef.current;
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
      }
    }
  }, [isAnnotating, isPdfFullscreen]);

  const handleStartDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (annotationTool === "text") {
      const input = prompt("खालील टीप किंवा नवीन माहिती टाइप करा (Type new text):");
      if (input && input.trim()) {
        ctx.font = "bold 16px sans-serif";
        ctx.fillStyle = annotationColor;
        ctx.fillText(input.trim(), x, y);
        setHasAnnotations(true);
      }
      return;
    }

    if (annotationTool === "whiteout") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x - 14, y - 10, 28, 20);
      setIsDrawing(true);
      setHasAnnotations(true);
      return;
    }

    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
  };

  const handleDraw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const clientX = "touches" in e ? e.touches[0].clientX : e.clientX;
    const clientY = "touches" in e ? e.touches[0].clientY : e.clientY;
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    if (annotationTool === "erase") {
      ctx.clearRect(x - 12, y - 12, 24, 24);
      return;
    }

    if (annotationTool === "whiteout") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x - 14, y - 10, 28, 20);
      setHasAnnotations(true);
      return;
    }

    ctx.strokeStyle = annotationColor;
    ctx.lineWidth = annotationTool === "highlight" ? 18 : lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.globalAlpha = annotationTool === "highlight" ? 0.35 : 1.0;
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasAnnotations(true);
  };

  const handleStopDrawing = () => {
    if (isDrawing) {
      setIsDrawing(false);
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) ctx.globalAlpha = 1.0;
      }
    }
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setHasAnnotations(false);
      toast.info("अॅनोटेशन्स साफ केले गेले.");
    }
  };

  const handleSaveAnnotatedPdf = async () => {
    if (
      !requirePdfProfileFields({
        schoolName: schoolProfile.schoolName,
        teacherName: schoolProfile.teacherName,
        headmasterName: schoolProfile.headMasterName,
        onMissing: () => setShowSchoolForm(true),
      })
    ) {
      return;
    }
    if (!viewModalFile) return;
    try {
      toast.info("संपादित फाईल जतन होत आहे...");
      const canvas = canvasRef.current;
      if (!canvas) return;

      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "portrait", unit: "px", format: "a4" });
      const imgData = canvas.toDataURL("image/png");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
      const pdfBlob = pdf.output("blob");

      const recordKey = viewModalFile.id;
      await saveFileToIndexedDB(recordKey, pdfBlob);
      const newBlobUrl = URL.createObjectURL(pdfBlob);

      const updatedRecord: PlanningFileRecord = {
        ...viewModalFile,
        fileUrl: viewModalFile.fileUrl && !viewModalFile.fileUrl.startsWith("blob:") ? viewModalFile.fileUrl : newBlobUrl,
        uploadedAt: new Date().toISOString(),
      };

      try {
        await setDoc(doc(db, "academic_plannings", recordKey), updatedRecord, { merge: true });
      } catch (e) { }

      setPlanningFiles((prev) => ({ ...prev, [recordKey]: updatedRecord }));
      setViewModalFile(updatedRecord);
      setIsAnnotating(false);
      toast.success("संपादित PDF यशस्वीरित्या जतन झाली!");
    } catch (err) {
      console.error("Save annotated PDF error:", err);
      toast.error("PDF जतन करताना अडथळा आला.");
    }
  };

  // Table Editor & Information Editing States
  const [isTableEditorOpen, setIsTableEditorOpen] = useState<boolean>(false);
  const [editingFileRecord, setEditingFileRecord] = useState<PlanningFileRecord | null>(null);
  const [tableRows, setTableRows] = useState<PlanningTableRow[]>(DEFAULT_ANNUAL_ROWS);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [isSavingTableData, setIsSavingTableData] = useState<boolean>(false);
  const printableTableRef = useRef<HTMLDivElement | null>(null);
  // Raw Excel editing states (exact Excel structure)
  const [rawEditorHeaders, setRawEditorHeaders] = useState<string[]>([]);
  const [rawEditorRows, setRawEditorRows] = useState<string[][]>([]);

  const handleSaveTableDataOnly = async () => {
    try {
      setIsSavingTableData(true);
      toast.info("वार्षिक नियोजन माहिती जतन होत आहे...");

      const recordKey = editingFileRecord
        ? editingFileRecord.id
        : getFileRecordKey(selectedPlanningType, selectedSubject);

      const fileNameStr = editingFileRecord?.fileName || `इयत्ता_${selectedClass}_वार्षिक_नियोजन_2026-27.pdf`;

      const updatedRecord: PlanningFileRecord = {
        ...(editingFileRecord || {}),
        id: recordKey,
        classId: selectedClass,
        mediumId: selectedMedium,
        subjectId: editingFileRecord?.subjectId || selectedSubject || "मराठी",
        planningType: editingFileRecord?.planningType || selectedPlanningType,
        fileName: fileNameStr,
        fileUrl: editingFileRecord?.fileUrl || "",
        fileSize: editingFileRecord?.fileSize || "0.5 MB",
        fileType: "application/pdf",
        uploadedBy: mode,
        uploadedAt: new Date().toISOString(),
        tableRows: tableRows,
        ...(rawEditorHeaders.length > 0 && { rawHeaders: rawEditorHeaders }),
        ...(rawEditorRows.length > 0 && { rawDataRows: rawEditorRows }),
      };

      try {
        await setDoc(doc(db, "academic_plannings", recordKey), updatedRecord, { merge: true });
      } catch (e) {
        console.warn("Firestore save notice:", e);
      }

      setPlanningFiles((prev) => ({ ...prev, [recordKey]: updatedRecord }));
      if (viewModalFile && viewModalFile.id === recordKey) {
        setViewModalFile(updatedRecord);
      }

      setIsSavingTableData(false);
      setIsTableEditorOpen(false);
      toast.success("🎉 वार्षिक नियोजन माहिती यशस्वीरित्या जतन झाली!");
    } catch (err) {
      console.error("Save table data error:", err);
      setIsSavingTableData(false);
      toast.error("माहिती सेव्ह करताना अडथळा आला.");
    }
  };

  const handleOpenTableEditor = (e: React.MouseEvent, rec?: PlanningFileRecord | null) => {
    e.stopPropagation();
    e.preventDefault();
    setEditingFileRecord(rec || null);
    if (rec && rec.rawHeaders && rec.rawHeaders.length > 0) {
      setRawEditorHeaders(rec.rawHeaders);
      setRawEditorRows(rec.rawDataRows ? rec.rawDataRows.map((r) => [...r]) : []);
      setTableRows([]);  // clear schema rows when using raw mode
    } else if (rec && rec.tableRows && rec.tableRows.length > 0) {
      setRawEditorHeaders([]);
      setRawEditorRows([]);
      setTableRows(rec.tableRows);
    } else {
      setRawEditorHeaders([]);
      setRawEditorRows([]);
      setTableRows(DEFAULT_ANNUAL_ROWS);
    }
    setIsTableEditorOpen(true);
  };

  const handleUpdateTableRow = (id: string, field: keyof PlanningTableRow, value: string) => {
    setTableRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r))
    );
  };

  const handleAddTableRow = () => {
    const isRawTable = rawEditorHeaders.length > 0 && !rawEditorHeaders.some((h) => isPdfNoiseLine(h)) && rawEditorRows.some((r) => !isPdfNoiseLine(r));
    if (isRawTable) {
      const numCols = rawEditorHeaders.length > 0 ? rawEditorHeaders.length : 6;
      const emptyRow = Array(numCols).fill("");
      setRawEditorRows((prev) => [...prev, emptyRow]);
      toast.success("तक्त्यात नवीन ओळ जोडली गेली.");
      return;
    }
    const newRow: PlanningTableRow = {
      id: Date.now().toString(),
      month: "नवीन महिना",
      subject: selectedSubject || "मराठी",
      weeks: "4",
      workingDays: "20",
      periods: "50",
      topics: "नवीन घटक / पाठ माहिती",
      outcomes: "अध्ययन निष्पत्ती माहिती",
    };
    setTableRows((prev) => [...prev, newRow]);
    toast.success("तक्त्यात नवीन ओळ जोडली गेली.");
  };

  const handleRemoveTableRow = (id: string) => {
    if (tableRows.length <= 1) {
      toast.error("किमान एक नोंद असणे आवश्यक आहे.");
      return;
    }
    setTableRows((prev) => prev.filter((r) => r.id !== id));
    toast.info("नोंद हटवली गेली.");
  };

  const handleGeneratePdfFromEditedTable = async () => {
    const container = document.getElementById("printable-pdf-container");
    try {
      setIsGeneratingPdf(true);
      toast.info("संपादित माहितीची नवीन PDF तयार होत आहे...");

      const printElement = printableTableRef.current;
      if (!printElement) {
        toast.error("प्रिंट घटक सापडला नाही.");
        setIsGeneratingPdf(false);
        return;
      }

      if (container) {
        container.style.position = "fixed";
        container.style.left = "-9999px";
        container.style.top = "0px";
        container.style.width = "275mm";
        container.style.margin = "0px";
        container.style.padding = "0px";
        container.style.display = "block";
        container.style.visibility = "visible";
        container.style.opacity = "1";
        container.style.zIndex = "99999";
      }

      const html2pdfModule = await import("html2pdf.js");
      const html2pdf = html2pdfModule.default || html2pdfModule;

      const toDevanagariDigits = (str: string | number): string => {
        const devanagariDigits = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
        return String(str).replace(/[0-9]/g, (w) => devanagariDigits[parseInt(w, 10)]);
      };

      const devYear = toDevanagariDigits("2026-27");
      const classNameMr = formatMarathiClassName(selectedClass);

      const getEditSubjectName = (): string => {
        const fromRecord = (editingFileRecord?.subjectId || (editingFileRecord as any)?.subject || "").trim();
        if (fromRecord && fromRecord !== "all" && fromRecord !== "सर्व विषय" && !fromRecord.includes("All Subjects") && !isMarathiMonth(fromRecord)) {
          return fromRecord;
        }
        const fromState = (selectedSubject || "").trim();
        if (fromState && fromState !== "all" && fromState !== "सर्व विषय" && !fromState.includes("All Subjects") && !isMarathiMonth(fromState)) {
          return fromState;
        }
        const fLower = String(editingFileRecord?.fileName || editingFileRecord?.title || "").toLowerCase();
        if (fLower.includes("कला") || fLower.includes("art")) return "कलाशिक्षण";
        if (fLower.includes("कार्य") || fLower.includes("work")) return "कार्यशिक्षण";
        if (fLower.includes("शारीरिक") || fLower.includes("pe") || fLower.includes("क्रीडा")) return "शारीरिक शिक्षण";
        if (fLower.includes("मराठी")) return "मराठी";
        if (fLower.includes("इंग्रजी") || fLower.includes("english")) return "इंग्रजी";
        if (fLower.includes("गणित") || fLower.includes("math")) return "गणित";
        if (fLower.includes("हिंदी") || fLower.includes("hindi")) return "हिंदी";
        if (fLower.includes("परिसर") || fLower.includes("evs")) return "परिसर अभ्यास";
        return "";
      };

      const realSubj = getEditSubjectName().replace(/\s+/g, "_");
      let fileNameStr = "";
      if (selectedPlanningType === "question_bank") {
        fileNameStr = realSubj
          ? `इयत्ता_${classNameMr}_${realSubj}_प्रश्नपेढी_${devYear}.pdf`
          : `इयत्ता_${classNameMr}_प्रश्नपेढी_${devYear}.pdf`;
      } else if (selectedPlanningType === "monthly") {
        fileNameStr = realSubj
          ? `इयत्ता_${classNameMr}_${realSubj}_मासिक_नियोजन_${devYear}.pdf`
          : `इयत्ता_${classNameMr}_संपूर्ण_मासिक_नियोजन_${devYear}.pdf`;
      } else {
        fileNameStr = realSubj
          ? `इयत्ता_${classNameMr}_${realSubj}_वार्षिक_नियोजन_${devYear}.pdf`
          : `इयत्ता_${classNameMr}_संपूर्ण_वार्षिक_नियोजन_${devYear}.pdf`;
      }


      const opt = {
        margin: [6, 6, 6, 6],
        filename: fileNameStr,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          logging: false,
          scrollX: 0,
          scrollY: 0,
          windowWidth: 1300,
          letterRendering: true,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
        pagebreak: { mode: ["avoid-all", "css"], avoid: ["tr", "td", "th", "div", "p", ".avoid-break"] },
      };

      const pdfBlob = await (html2pdf() as any).from(printElement).set(opt).output("blob");

      if (container) {
        container.style.display = "none";
        container.style.visibility = "hidden";
        container.style.opacity = "0";
      }

      if (!pdfBlob) throw new Error("PDF generation failed");

      const recordKey = editingFileRecord ? editingFileRecord.id : getFileRecordKey(selectedPlanningType, selectedSubject);
      await saveFileToIndexedDB(recordKey, pdfBlob);
      const newBlobUrl = URL.createObjectURL(pdfBlob);

      const fileSizeMb = (pdfBlob.size / (1024 * 1024)).toFixed(2);
      const updatedRecord: PlanningFileRecord = {
        ...(editingFileRecord || {}),
        id: recordKey,
        classId: selectedClass,
        mediumId: selectedMedium,
        subjectId: editingFileRecord?.subjectId || selectedSubject || "मराठी",
        planningType: editingFileRecord?.planningType || selectedPlanningType,
        fileName: editingFileRecord?.fileName || fileNameStr,
        fileUrl: (editingFileRecord?.fileUrl && !editingFileRecord.fileUrl.startsWith("blob:")) ? editingFileRecord.fileUrl : newBlobUrl,
        fileSize: `${fileSizeMb} MB`,
        fileType: "application/pdf",
        uploadedBy: mode,
        uploadedAt: new Date().toISOString(),
        tableRows: rawEditorHeaders.length > 0 ? tableRows : tableRows,
        ...(rawEditorHeaders.length > 0 && { rawHeaders: rawEditorHeaders }),
        ...(rawEditorRows.length > 0 && { rawDataRows: rawEditorRows }),
      };


      try {
        await setDoc(doc(db, "academic_plannings", recordKey), updatedRecord, { merge: true });
      } catch (e) { }

      setPlanningFiles((prev) => ({ ...prev, [recordKey]: updatedRecord }));
      setIsTableEditorOpen(false);
      setIsGeneratingPdf(false);

      // Trigger automatic browser download
      const a = document.createElement("a");
      a.href = newBlobUrl;
      a.download = fileNameStr;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      toast.success("🎉 संपादित तक्त्याची PDF यशस्वीरित्या तयार होऊन डाऊनलोड झाली!");
    } catch (err) {
      console.error("Generate PDF error:", err);
      if (container) {
        container.style.display = "none";
        container.style.visibility = "hidden";
        container.style.opacity = "0";
      }
      setIsGeneratingPdf(false);
      toast.error("PDF तयार करताना अडथळा आला.");
    }
  };



  // Upload progress & compression states
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [compressing, setCompressing] = useState<boolean>(false);

  /**
   * Fast client-side PDF compressor using pdf-lib object stream compression
   */
  const compressPdfFile = async (file: File): Promise<Blob> => {
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      return file;
    }
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      const compressedPdfBytes = await pdfDoc.save({ useObjectStreams: true });
      if (compressedPdfBytes.byteLength < file.size) {
        const exactBytes = new Uint8Array(compressedPdfBytes);
        return new Blob([exactBytes], { type: "application/pdf" });
      }
    } catch (err) {
      console.warn("PDF compression notice (using original):", err);
    }
    return file;
  };

  // Custom Subjects State
  const [customSubjectsMap, setCustomSubjectsMap] = useState<Record<string, any>>(() => {
    try {
      const cached = localStorage.getItem("cce_academic_custom_subjects_cache");
      return cached ? JSON.parse(cached) : {};
    } catch {
      return {};
    }
  });

  const [isAddSubjectOpen, setIsAddSubjectOpen] = useState<boolean>(false);
  const [isReorderModalOpen, setIsReorderModalOpen] = useState<boolean>(false);
  const [newSubjectName, setNewSubjectName] = useState<string>("");
  const [isSavingSubject, setIsSavingSubject] = useState<boolean>(false);

  // Cached fetch for custom subjects & arranged sequence (reduces Firestore reads)
  useEffect(() => {
    let active = true;
    const CUSTOM_SUBJ_TTL_KEY = "sgk_academic_custom_subjects_ttl_v1";
    const TTL_MS = 15 * 60 * 1000;

    const loadCustomSubjects = async () => {
      try {
        const raw = sessionStorage.getItem(CUSTOM_SUBJ_TTL_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.ts && Date.now() - parsed.ts < TTL_MS && parsed.data) {
            if (active) setCustomSubjectsMap(parsed.data);
            return;
          }
        }
      } catch {}

      try {
        const snapshot = await getDocs(collection(db, "academic_custom_subjects"));
        if (!active) return;
        const cMap: Record<string, any> = {};
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data();
          if (data) {
            cMap[docSnap.id] = {
              subjects: Array.isArray(data.subjects) ? data.subjects : [],
              orderedSubjects: Array.isArray(data.orderedSubjects)
                ? data.orderedSubjects
                : Array.isArray(data.subjects)
                  ? data.subjects
                  : undefined,
            };
          }
        });
        let finalMap = cMap;
        try {
          const cached = localStorage.getItem("cce_academic_custom_subjects_cache");
          if (cached) {
            finalMap = { ...JSON.parse(cached), ...cMap };
          }
        } catch {}
        setCustomSubjectsMap(finalMap);
        try {
          sessionStorage.setItem(CUSTOM_SUBJ_TTL_KEY, JSON.stringify({ ts: Date.now(), data: finalMap }));
        } catch {}
      } catch (err) {
        console.warn("Custom subjects fetch notice:", err);
      }
    };

    loadCustomSubjects();
    return () => {
      active = false;
    };
  }, []);

  // Scoped & sessionStorage-cached fetch for planning_files (filters by classId & medium)
  useEffect(() => {
    if (!selectedClass) return;
    let active = true;
    const scopeKey = `${selectedClass}_${selectedMedium || "all"}`;
    const CACHE_KEY = `sgk_academic_plannings_ttl_${scopeKey}`;
    const TTL_MS = 10 * 60 * 1000;

    const loadScopedPlannings = async () => {
      try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.ts && Date.now() - parsed.ts < TTL_MS && parsed.data) {
            if (active) {
              setPlanningFiles((prev) => ({ ...prev, ...parsed.data }));
              setLoadingFiles(false);
            }
            return;
          }
        }
      } catch {}

      setLoadingFiles(true);
      try {
        const constraints = [where("classId", "==", selectedClass)];
        if (selectedMedium) {
          constraints.push(where("medium", "==", selectedMedium));
        }
        const snapshot = await getDocs(query(collection(db, "academic_plannings"), ...constraints));
        if (!active) return;

        const filesMap: Record<string, PlanningFileRecord> = {};
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as PlanningFileRecord;
          const id = data.id || docSnap.id;
          const record = { ...data, id, docId: docSnap.id };

          if (!isValidPlanningRecord(record)) {
            return;
          }

          filesMap[id] = record;

          const currentModal = viewModalFileRef.current;
          if (currentModal && (currentModal.id === docSnap.id || currentModal.id === id) && data.uploadedAt !== currentModal.uploadedAt) {
            setViewModalFile(record);
          }
        });

        setPlanningFiles((prev) => {
          const merged = { ...prev, ...filesMap };
          try {
            localStorage.setItem("cce_academic_plannings_cache", JSON.stringify(merged));
          } catch {}
          return merged;
        });
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: filesMap }));
        } catch {}
      } catch (err) {
        console.warn("Planning files fetch notice:", err);
      } finally {
        if (active) setLoadingFiles(false);
      }
    };

    loadScopedPlannings();
    return () => {
      active = false;
    };
  }, [selectedClass, selectedMedium]); // Run once on mount — viewModalFile updates go through viewModalFileRef

  const customKey = `${selectedClass}_${selectedMedium}`;

  // Compute available subjects for selected class & medium (combining defaults + custom subjects / arranged sequence)
  const availableSubjects = React.useMemo<string[]>(() => {
    if (!selectedClass || !selectedMedium) return [];
    const defaults = getDefaultSubjectsForClass(selectedClass, selectedMedium);
    const stored = (customSubjectsMap as any)[customKey];

    if (stored) {
      if (Array.isArray(stored.orderedSubjects) && stored.orderedSubjects.length > 0) {
        return stored.orderedSubjects;
      }
      if (Array.isArray(stored) && stored.length > 0) {
        const combined = [...defaults];
        stored.forEach((cs: string) => {
          if (!combined.includes(cs)) {
            combined.push(cs);
          }
        });
        return combined;
      }
      if (Array.isArray(stored.subjects) && stored.subjects.length > 0) {
        const combined = [...defaults];
        stored.subjects.forEach((cs: string) => {
          if (!combined.includes(cs)) {
            combined.push(cs);
          }
        });
        return combined;
      }
    }
    return defaults;
  }, [selectedClass, selectedMedium, customSubjectsMap, customKey]);

  // Helper to persist subject sequence / list to Firestore & local cache
  const saveSubjectsList = async (newList: string[], successMsg?: string) => {
    const dataToSave = {
      orderedSubjects: newList,
      subjects: newList,
      updatedAt: new Date().toISOString(),
    };
    try {
      const docRef = doc(db, "academic_custom_subjects", customKey);
      await setDoc(docRef, dataToSave, { merge: true });

      const newMap = { ...customSubjectsMap, [customKey]: dataToSave };
      setCustomSubjectsMap(newMap);
      try {
        localStorage.setItem("cce_academic_custom_subjects_cache", JSON.stringify(newMap));
      } catch (e) { }

      if (successMsg) {
        toast.success(successMsg);
      }
    } catch (err: any) {
      console.error("Error saving subjects configuration:", err);
      const newMap = { ...customSubjectsMap, [customKey]: dataToSave };
      setCustomSubjectsMap(newMap);
      try {
        localStorage.setItem("cce_academic_custom_subjects_cache", JSON.stringify(newMap));
      } catch (e) { }

      if (successMsg) {
        toast.success(`${successMsg} (Local Cache)`);
      }
    }
  };

  // Handle Add Subject
  const handleAddSubject = async () => {
    const trimmed = newSubjectName.trim();
    if (!trimmed) {
      toast.error("कृपया विषयाचे नाव टाका!");
      return;
    }

    if (availableSubjects.includes(trimmed)) {
      toast.error("हा विषय आधीपासूनच उपलब्ध आहे!");
      return;
    }

    setIsSavingSubject(true);
    try {
      const updated = [...availableSubjects, trimmed];
      await saveSubjectsList(updated, `'${trimmed}' हा विषय यशस्वीरित्या जोडला!`);
      setNewSubjectName("");
      setIsAddSubjectOpen(false);
    } finally {
      setIsSavingSubject(false);
    }
  };

  // Handle Delete Subject
  const handleDeleteSubject = async (e: React.MouseEvent, subjToDelete: string) => {
    e.stopPropagation();
    if (!confirm(`'${subjToDelete}' हा विषय या इयत्तेतून हटवायचा आहे का?`)) return;

    try {
      const updated = availableSubjects.filter((s: string) => s !== subjToDelete);
      await saveSubjectsList(updated, `'${subjToDelete}' विषय हटवला गेला.`);
    } catch (err) {
      console.error("Error deleting subject:", err);
      toast.error("विषय हटवताना त्रुटी आली.");
    }
  };

  // Handle Move Subject Up / Down in sequence
  const handleMoveSubject = async (e: React.MouseEvent, index: number, direction: "up" | "down") => {
    e.stopPropagation();
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === availableSubjects.length - 1) return;

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    const newOrder = [...availableSubjects];
    const [moved] = newOrder.splice(index, 1);
    newOrder.splice(targetIndex, 0, moved);

    await saveSubjectsList(newOrder);
  };

  // Handle Reset to Default Subjects
  const handleResetDefaultSubjects = async () => {
    if (!confirm("मूळ विषय व क्रम पूर्ववत करायचा आहे का?")) return;
    const defaults = getDefaultSubjectsForClass(selectedClass, selectedMedium);
    await saveSubjectsList(defaults, "मूळ विषय व क्रम पूर्ववत केला!");
  };

  // Helper to normalize and match class IDs flexibly (e.g. '5th', '5', 'class 5', 'पाचवी')
  const matchClassId = (c1?: string, c2?: string): boolean => {
    const s1 = (c1 || "").trim().toLowerCase();
    const s2 = (c2 || "").trim().toLowerCase();
    if (!s1 || !s2) return false;
    if (s1 === s2) return true;
    const num1 = s1.replace(/\D/g, "");
    const num2 = s2.replace(/\D/g, "");
    if (num1 && num2 && num1 === num2) return true;
    const mrMap: Record<string, string> = {
      "1": "पहिली", "2": "दुसरी", "3": "तिसरी", "4": "चौथी",
      "5": "पाचवी", "6": "सहावी", "7": "सातवी", "8": "आठवी",
    };
    if (num1 && mrMap[num1] && (s2.includes(mrMap[num1]) || s2.includes(num1))) return true;
    if (num2 && mrMap[num2] && (s1.includes(mrMap[num2]) || s1.includes(num2))) return true;
    return false;
  };

  // Helper to match mediums flexibly
  const matchMediumId = (m1?: string, m2?: string): boolean => {
    const s1 = (m1 || "marathi").trim().toLowerCase();
    const s2 = (m2 || "marathi").trim().toLowerCase();
    const isSemi1 = s1 === "semi" || s1.includes("semi") || s1.includes("सेमी") || s1 === "english";
    const isSemi2 = s2 === "semi" || s2.includes("semi") || s2.includes("सेमी") || s2 === "english";
    return isSemi1 === isSemi2;
  };

  // Helper to match subjects flexibly with strict part 1 vs part 2 separation
  const matchSubjectId = (s1?: string, s2?: string): boolean => {
    const clean1 = (s1 || "").trim().toLowerCase();
    const clean2 = (s2 || "").trim().toLowerCase();
    if (!clean1 || !clean2) return false;
    if (clean1 === "all" || clean2 === "all") return false;
    if (clean1 === clean2) return true;

    const isPart1_1 = clean1.includes("भाग १") || clean1.includes("भाग 1") || clean1.includes("part 1");
    const isPart2_1 = clean1.includes("भाग २") || clean1.includes("भाग 2") || clean1.includes("part 2");
    const isPart1_2 = clean2.includes("भाग १") || clean2.includes("भाग 1") || clean2.includes("part 1");
    const isPart2_2 = clean2.includes("भाग २") || clean2.includes("भाग 2") || clean2.includes("part 2");

    if (isPart1_1 !== isPart1_2 || isPart2_1 !== isPart2_2) {
      if ((isPart1_1 || isPart2_1) && (isPart1_2 || isPart2_2)) return false;
    }

    if (areSubjectsEquivalent(clean1, clean2)) return true;

    const norm1 = normalizeSubjectName(clean1);
    const norm2 = normalizeSubjectName(clean2);
    if (norm1 === norm2) return true;

    return false;
  };

  // Helper to construct normalized deterministic record key:
  // academicYear_mediumId_classId_planningType_subjectId
  const getFileRecordKey = (
    pType: "annual" | "monthly" | "question_bank" = selectedPlanningType,
    subjName?: string,
    clsId?: string,
    medId?: string,
    yearStr?: string
  ) => {
    const year = (yearStr || selectedAcademicYear || "2026-27").trim();
    const rawMed = (medId || selectedMedium || "marathi").trim().toLowerCase();
    const med = (rawMed.includes("semi") || rawMed.includes("सेमी") || rawMed === "english") ? "semi" : "marathi";
    const cls = (clsId || selectedClass || "1st").trim().toLowerCase();
    const type = (pType || selectedPlanningType || "annual").trim().toLowerCase();
    const rawSubj = subjName !== undefined ? subjName : (selectedSubject || "all");
    const subj = (rawSubj || "all").trim().toLowerCase();

    return `${year}_${med}_${cls}_${type}_${subj}`;
  };

  // Reusable helper to lookup planning file record from state with strict medium isolation
  const getPlanningFile = (
    pType: "annual" | "monthly" | "question_bank" = selectedPlanningType,
    subjName?: string,
    clsId?: string,
    medId?: string,
    yearStr?: string
  ): PlanningFileRecord | undefined => {
    const targetCls = clsId || selectedClass || "1st";
    const targetMed = (medId || selectedMedium || "marathi").trim().toLowerCase();
    const isTargetSemi = targetMed === "semi" || targetMed.includes("semi") || targetMed.includes("सेमी") || targetMed === "english";
    const expectedMed: "semi" | "marathi" = isTargetSemi ? "semi" : "marathi";
    const rawSubj = subjName !== undefined ? subjName : (selectedSubject || "all");
    const targetType = pType || selectedPlanningType || "annual";

    const fileKey = getFileRecordKey(targetType, rawSubj, targetCls, expectedMed, yearStr);
    let fileRecord: PlanningFileRecord | undefined = planningFiles[fileKey];
    if (fileRecord && isValidPlanningRecord(fileRecord) && detectRecordMedium(fileRecord) === expectedMed) return fileRecord;

    // Fallback check for legacy record keys (e.g. classId_mediumId_subjectId_planningType)
    const cls = targetCls.trim().toLowerCase();
    const subj = (rawSubj || "all").trim().toLowerCase();
    const type = targetType.trim().toLowerCase();

    const legacyKey1 = `${cls}_${expectedMed}_${subj}_${type}`;
    const legacyKey2 = `${cls}_${expectedMed}_${subj}`;
    fileRecord = planningFiles[legacyKey1];
    if (fileRecord && isValidPlanningRecord(fileRecord) && detectRecordMedium(fileRecord) === expectedMed) return fileRecord;

    const candLegacy2 = planningFiles[legacyKey2];
    if (candLegacy2 && isValidPlanningRecord(candLegacy2) && detectRecordMedium(candLegacy2) === expectedMed) {
      const cType = (candLegacy2.planningType || (candLegacy2 as any).category || "").trim().toLowerCase();
      const isQB = cType === "question_bank" || cType === "prashnapedhi" || (candLegacy2.fileName || "").includes("प्रश्नपेढी");
      const isMo = cType === "monthly" || cType === "masik_niyojan" || (candLegacy2.fileName || "").includes("मासिक");
      if (type === "monthly" && isMo && !isQB) return candLegacy2;
      if (type === "question_bank" && isQB && !isMo) return candLegacy2;
      if (type === "annual" && !isMo && !isQB) return candLegacy2;
    }

    // Fallback check for normalized subject key (e.g. "मराठी" vs "प्रथम भाषा : मराठी")
    if (subj !== "all") {
      const normSubjName = normalizeSubjectName(rawSubj);
      const normKey = getFileRecordKey(targetType, normSubjName, targetCls, expectedMed, yearStr);
      if (planningFiles[normKey] && isValidPlanningRecord(planningFiles[normKey]) && detectRecordMedium(planningFiles[normKey]) === expectedMed) {
        return planningFiles[normKey];
      }
      const normLegacyKey = `${cls}_${expectedMed}_${normSubjName.toLowerCase()}_${type}`;
      if (planningFiles[normLegacyKey] && isValidPlanningRecord(planningFiles[normLegacyKey]) && detectRecordMedium(planningFiles[normLegacyKey]) === expectedMed) {
        return planningFiles[normLegacyKey];
      }
    }

    const allFiles = Object.values(planningFiles).filter(isValidPlanningRecord);

    // ==========================================
    // STRICT 1-TO-1 ISOLATION FOR MONTHLY PLANNING
    // ==========================================
    if (type === "monthly") {
      if (subj !== "all") {
        // STRICT: Each subject card gets ONLY its own file!
        // Never match by fileName, and NEVER fallback to "all" or general class files!
        return allFiles.find((f) => {
          if (!f) return false;
          if (detectRecordMedium(f) !== expectedMed) return false;
          if (!matchClassId(f.classId, targetCls)) return false;

          const fType = (f.planningType || (f as any).category || "").trim().toLowerCase();
          const isQB = fType === "question_bank" || fType === "prashnapedhi" || (f.fileName || "").includes("प्रश्नपेढी");
          const isMo = fType === "monthly" || fType === "masik_niyojan" || (f.fileName || "").includes("मासिक");
          if (!isMo || isQB) return false;

          const fSubj = (f.subjectId || "").trim();
          if (!fSubj || fSubj.toLowerCase() === "all") return false;

          return (
            fSubj.toLowerCase() === subj ||
            matchSubjectId(fSubj, rawSubj) ||
            areSubjectsEquivalent(fSubj, rawSubj)
          );
        });
      } else {
        // When explicitly searching for class-wide combined monthly file ("all")
        return allFiles.find((f) => {
          if (!f) return false;
          if (detectRecordMedium(f) !== expectedMed) return false;
          if (!matchClassId(f.classId, targetCls)) return false;
          const fType = (f.planningType || (f as any).category || "").trim().toLowerCase();
          const isMo = fType === "monthly" || fType === "masik_niyojan" || (f.fileName || "").includes("मासिक");
          const isQB = fType === "question_bank" || fType === "prashnapedhi" || (f.fileName || "").includes("प्रश्नपेढी");
          if (!isMo || isQB) return false;
          return f.subjectId === "all" || !f.subjectId;
        });
      }
    }

    // Fallback search across all files for Annual or Question Bank with strict medium isolation
    fileRecord = allFiles.find((f) => {
      if (!f) return false;
      if (detectRecordMedium(f) !== expectedMed) return false;

      const fType = (f.planningType || (f as any).category || "").trim().toLowerCase();
      const isQB = fType === "question_bank" || fType === "prashnapedhi" || (f.fileName || "").includes("प्रश्नपेढी");
      const isMo = fType === "monthly" || fType === "masik_niyojan" || (f.fileName || "").includes("मासिक");

      if (type === "question_bank" && (isMo || (!isQB && fType !== "question_bank"))) return false;
      if (type === "annual" && (isQB || isMo || (fType && fType !== "annual" && fType !== "varshik_niyojan"))) return false;

      if (!matchClassId(f.classId, targetCls)) return false;

      if (subj !== "all") {
        return (
          matchSubjectId(f.subjectId, rawSubj) ||
          areSubjectsEquivalent(f.subjectId || "", rawSubj)
        );
      }
      return f.subjectId === "all" || !f.subjectId;
    });
    if (fileRecord) return fileRecord;

    // For Question Bank: if looking for "all" and no exact "all" file exists,
    // find any question bank file uploaded for this class and medium so the user can access and view it
    if (type === "question_bank" && subj === "all") {
      fileRecord = allFiles.find((f) => {
        if (!f) return false;
        if (detectRecordMedium(f) !== expectedMed) return false;
        const fType = (f.planningType || (f as any).category || "").trim().toLowerCase();
        const isQB = fType === "question_bank" || fType === "prashnapedhi" || (f.fileName || "").includes("प्रश्नपेढी");
        const isMo = fType === "monthly" || fType === "masik_niyojan" || (f.fileName || "").includes("मासिक");
        if (!isQB || isMo) return false;
        return matchClassId(f.classId, targetCls);
      });
      if (fileRecord) return fileRecord;
    }

    // For Annual Planning: only fall back to combined file if looking for general/all
    if (type === "annual" && subj !== "all") {
      fileRecord = allFiles.find((f) => {
        if (!f) return false;
        if (detectRecordMedium(f) !== expectedMed) return false;
        const fType = (f.planningType || (f as any).category || "").trim().toLowerCase();
        if (fType && fType !== "annual" && fType !== "varshik_niyojan") return false;
        if (!matchClassId(f.classId, targetCls)) return false;
        return (
          areSubjectsEquivalent(f.subjectId || "", rawSubj) ||
          f.subjectId === "all" ||
          !f.subjectId ||
          (f.id && f.id.endsWith("_all"))
        );
      });
      if (fileRecord) return fileRecord;
    }

    return undefined;
  };

  // Handle File Select with Validations (Max 20MB, Allowed Formats: PDF, DOC, DOCX)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (max 20MB)
    const maxBytes = 20 * 1024 * 1024;
    if (file.size > maxBytes) {
      toast.error("फाइल खूप मोठी आहे! (कमाल मर्यादा: 20MB)");
      setSelectedFile(null);
      return;
    }

    // Validate type (PDF, DOC, DOCX, XLS, XLSX, CSV)
    const validTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/csv",
      "application/csv",
    ];
    const ext = file.name.split(".").pop()?.toLowerCase();
    const validExtensions = ["pdf", "doc", "docx", "xls", "xlsx", "csv"];
    if (!validTypes.includes(file.type) && !validExtensions.includes(ext || "")) {
      toast.error("केवळ PDF, Word (DOC/DOCX), किंवा Excel (XLS/XLSX) फाईल्स स्वीकारल्या जातात.");
      setSelectedFile(null);
      return;
    }

    setSelectedFile(file);
    toast.success(`फाईल निवडली: ${file.name}`);
  };

  // Submit / Save File Upload (PDF Compression + Reliable Multi-Provider Cloud Upload)
  const handleSaveFileUpload = async () => {
    if (!selectedFile) {
      toast.error("कृपया अपलोड करण्यासाठी फाईल निवडा.");
      return;
    }

    setUploading(true);
    setUploadProgress(10);
    setCompressing(true);

    try {
      const normYear = (selectedAcademicYear || "2026-27").trim();
      const rawUploadMed = (uploadingMedium || selectedMedium || "marathi").trim().toLowerCase();
      const normMed = (rawUploadMed.includes("semi") || rawUploadMed.includes("सेमी") || rawUploadMed === "english") ? "semi" : "marathi";
      const normCls = (selectedClass || "1st").trim().toLowerCase();
      const normType = (uploadingType || selectedPlanningType || "annual").trim().toLowerCase();

      // For monthly planning, MUST strictly be the specific subject (never "all")
      let targetSubj = (uploadingSubject || selectedSubject || "").trim();
      if (normType === "monthly" && (!targetSubj || targetSubj.toLowerCase() === "all")) {
        targetSubj = selectedSubject && selectedSubject.toLowerCase() !== "all" ? selectedSubject : "मराठी";
      } else if (!targetSubj) {
        targetSubj = "all";
      }

      const recordKey = getFileRecordKey(uploadingType, targetSubj, normCls, normMed, normYear);
      const ext = selectedFile.name.split(".").pop()?.toLowerCase() || "pdf";

      const originalSizeMb = (selectedFile.size / (1024 * 1024)).toFixed(2);

      let finalFileBlob: Blob = selectedFile;
      if (ext === "pdf" || selectedFile.type === "application/pdf") {
        toast.info("⚡ PDF फाईल कॉम्प्रेस होत आहे...");
        finalFileBlob = await compressPdfFile(selectedFile);
      } else {
        toast.info("⚡ फाईल जोडली जात आहे...");
      }
      setCompressing(false);
      setUploadProgress(30);

      const compressedSizeMb = (finalFileBlob.size / (1024 * 1024)).toFixed(2);

      // 1. Store binary Blob in local IndexedDB for instant zero-latency view
      await saveFileToIndexedDB(recordKey, finalFileBlob);
      await saveFileToIndexedDB(`plan_${normMed}_${normCls}_${normType}_${targetSubj.toLowerCase()}`, finalFileBlob);

      // 2. Upload file directly via uploadFileWithProgress (tries Bunny Storage CDN, then Firebase Storage)
      toast.info("⚡ सर्व्हरवर फाईल अपलोड होत आहे...");
      const fileToUpload =
        finalFileBlob instanceof File
          ? finalFileBlob
          : new File([finalFileBlob], selectedFile.name, {
              type: finalFileBlob.type || selectedFile.type || "application/octet-stream",
            });

      let uploadedFileUrl = "";
      try {
        const uploadResult = await uploadFileWithProgress(fileToUpload, {
          folderPath: `planning/${normYear}/${normMed}/${normCls}/${normType}`,
          onProgress: (pct) => {
            const currentPct = 30 + Math.round((pct / 100) * 55);
            setUploadProgress(Math.min(currentPct, 88));
          },
        });
        uploadedFileUrl = uploadResult.url;
      } catch (uploadErr) {
        console.warn("Cloud upload notice (using blob URL fallback):", uploadErr);
        uploadedFileUrl = URL.createObjectURL(finalFileBlob);
      }

      setUploadProgress(90);

      // 3. Extract structured table rows from uploaded file (PDF or Excel)
      toast.info("🔍 फाईलमधून तक्ता व माहिती एक्सट्रॅक्ट होत आहे...");
      let extractedRows: PlanningTableRow[] = [];
      let excelRawHeaders: string[] = [];
      let excelRawDataRows: string[][] = [];
      try {
        if (ext === "xls" || ext === "xlsx" || ext === "csv") {
          const excelResult = await parseExcelFile(fileToUpload);
          if (excelResult.gridData && excelResult.gridData.length > 0) {
            excelRawHeaders = excelResult.rawHeaders;
            excelRawDataRows = excelResult.gridData.map((row) =>
              row.map((cell) => cell.value || "")
            );
            extractedRows = excelResult.mappedRows;
          } else {
            const fallbackResult = await extractExcelData(fileToUpload);
            extractedRows = fallbackResult.mappedRows;
            excelRawHeaders = fallbackResult.rawHeaders;
            excelRawDataRows = fallbackResult.rawDataRows;
          }
        } else {
          extractedRows = await extractTableRowsFromPdf(fileToUpload);
        }
      } catch (exErr) {
        console.warn("File extraction notice:", exErr);
      }

      const rowsToSave =
        extractedRows.length > 0
          ? extractedRows
          : uploadingType === "annual"
            ? DEFAULT_ALL_SUBJECTS_ANNUAL_ROWS
            : DEFAULT_ANNUAL_ROWS;

      const fileSizeDisplay = `${compressedSizeMb} MB`;

      // 4. Store parsed rows directly in Firestore so mobile and all clients can display instantly without downloading
      // Keep payload under ~750KB (Firestore doc limit is 1MB = 1048KB)
      const rawDataJson = JSON.stringify(excelRawDataRows);
      const safeRawDataRows = rawDataJson.length < 750000 ? excelRawDataRows : [];
      const tableRowsJson = JSON.stringify(rowsToSave);
      const safeTableRows = tableRowsJson.length < 750000 ? rowsToSave : [];

      const newRecord: PlanningFileRecord = {
        id: recordKey,
        academicYear: normYear,
        classId: selectedClass,
        mediumId: normMed,
        subjectId: targetSubj,
        planningType: uploadingType,
        fileName: selectedFile.name,
        fileUrl: uploadedFileUrl,
        fileSize: fileSizeDisplay,
        fileType:
          selectedFile.type ||
          (ext === "pdf"
            ? "application/pdf"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
        uploadedBy: mode,
        uploadedAt: new Date().toISOString(),
        ...(safeTableRows.length > 0 && { tableRows: safeTableRows }),
        ...(excelRawHeaders.length > 0 && { rawHeaders: excelRawHeaders }),
        ...(rawDataJson.length < 750000 && { rowsJson: rawDataJson }),
        ...(safeRawDataRows.length > 0 && { cellRows: safeRawDataRows.map((r) => ({ c: r })) }),
      };

      // 5. Save metadata to Firestore with fallback for payload size safety
      try {
        await setDoc(doc(db, "academic_plannings", recordKey), newRecord, { merge: true });
      } catch (fsErr) {
        console.warn("Firestore save fallback notice:", fsErr);
        const slimRecord = { ...newRecord };
        delete (slimRecord as any).rawDataRows;
        delete (slimRecord as any).tableRows;
        await setDoc(doc(db, "academic_plannings", recordKey), slimRecord, { merge: true }).catch(
          () => {}
        );
      }

      setUploadProgress(100);

      // 6. Update local state and cache
      try {
        localStorage.setItem(`cce_meta_${recordKey}`, newRecord.uploadedAt || "");
      } catch (e) {}
      setPlanningFiles((prev) => {
        const updated = { ...prev, [recordKey]: newRecord };
        try {
          localStorage.setItem("cce_academic_plannings_cache", JSON.stringify(updated));
        } catch (e) {}
        return updated;
      });

      if (extractedRows.length > 0) {
        toast.success(
          `🎉 फाईलमधून ${extractedRows.length} तक्ता नोंदी एक्सट्रॅक्ट करून सेव्ह झाल्या!`
        );
      } else {
        toast.success(`🎉 फाईल यशस्वीरित्या जतन झाली! (${compressedSizeMb}MB)`);
      }

      setUploading(false);
      setUploadProgress(0);
      setSelectedFile(null);
      setUploadModalOpen(false);
    } catch (err: any) {
      console.error("Upload error:", err);
      toast.error("अपलोड अयशस्वी: " + (err?.message || "काहीतरी अडचण आली"));
      setUploading(false);
      setUploadProgress(0);
      setCompressing(false);
    }
  };

  // Handle Delete / Remove Existing Planning or Question Bank File (Admin only)
  const handleDeleteFile = async (rec: PlanningFileRecord) => {
    const targetDocId = rec?.id || (rec as any)?.docId;
    if (!rec || !targetDocId) {
      toast.error("हटवण्यासाठी फाईल नोंद सापडली नाही.");
      return;
    }

    const typeLabel =
      rec.planningType === "annual"
        ? "वार्षिक नियोजन (Annual)"
        : rec.planningType === "monthly"
          ? "मासिक नियोजन (Monthly)"
          : "प्रश्नपेढी (Question Bank)";

    const classLabel = CLASS_OPTIONS.find((c) => c.id === rec.classId)?.mr || `इयत्ता ${rec.classId}`;
    const subjName = rec.subjectId === "all" ? "सर्व विषय (All Subjects)" : (rec.subjectId || "हा विषय");
    const medLabel = rec.mediumId === "semi" ? "सेमी-इंग्रजी" : "मराठी";

    const confirmMsg = `तुम्हाला खात्री आहे का?\n\nफाईल: '${rec.fileName || "ही फाईल"}'\nमाध्यम: ${medLabel} | ${classLabel} | ${typeLabel}\nविषय: ${subjName}\n\nही फाईल कायमस्वरूपी हटवली जाईल (This file will be permanently removed).`;

    if (!window.confirm(confirmMsg)) return;

    try {
      setDeletingFileId(targetDocId);
      toast.info("⚡ फाईल हटवली जात आहे...");

      const keysToDelete = new Set<string>();
      if (rec.id) keysToDelete.add(rec.id);
      if ((rec as any).docId) keysToDelete.add((rec as any).docId);

      const year = (rec.academicYear || selectedAcademicYear || "2026-27").trim();
      const med = (rec.mediumId || selectedMedium || "marathi").trim().toLowerCase();
      const cls = (rec.classId || selectedClass || "1st").trim().toLowerCase();
      const type = (rec.planningType || selectedPlanningType || "annual").trim().toLowerCase();
      const subj = (rec.subjectId || selectedSubject || "all").trim().toLowerCase();
      const normSubj = normalizeSubjectName(subj).toLowerCase();

      keysToDelete.add(`${year}_${med}_${cls}_${type}_${subj}`);
      keysToDelete.add(`${year}_${med}_${cls}_${type}_${normSubj}`);
      keysToDelete.add(`${cls}_${med}_${subj}_${type}`);
      keysToDelete.add(`${cls}_${med}_${normSubj}_${type}`);

      // ONLY delete "all" keys if the record being deleted was explicitly an "all" file!
      // NEVER delete "_all_" when deleting a specific subject's file!
      if (subj === "all") {
        keysToDelete.add(`${year}_${med}_${cls}_${type}_all`);
        keysToDelete.add(`${cls}_${med}_all_${type}`);
      }

      // 1. Delete document from Firestore 'academic_plannings' for the target keys only
      await Promise.all(
        Array.from(keysToDelete).map(async (k) => {
          try {
            await deleteDoc(doc(db, "academic_plannings", k));
          } catch (e) {}
        })
      );

      // 2. Delete physical uploaded file from backend storage ONLY IF no other record uses it!
      const cloudUrl = rec.fileUrl || (rec as any).cloudUrl;
      if (cloudUrl && !cloudUrl.startsWith("blob:")) {
        const isUrlUsedElsewhere = Object.values(planningFiles).some(
          (other) =>
            other &&
            other.id !== rec.id &&
            (other as any).docId !== rec.id &&
            !keysToDelete.has(other.id) &&
            !keysToDelete.has((other as any).docId) &&
            (other.fileUrl === cloudUrl || (other as any).cloudUrl === cloudUrl)
        );
        if (!isUrlUsedElsewhere) {
          deleteUploadedFile(cloudUrl).catch(() => {});
        }
      }

      // 3. Also delete any user edits from 'academic_plannings_user_edits' so data never mixes!
      try {
        const editKeys: string[] = [];
        keysToDelete.forEach((k) => {
          editKeys.push(k, `annual_${k}`, `monthly_${k}`, `question_bank_${k}`);
        });
        editKeys.forEach((k) => {
          deleteDoc(doc(db, "academic_plannings_user_edits", k)).catch(() => {});
          if (user?.uid) {
            deleteDoc(doc(db, "academic_plannings_user_edits", `${user.uid}_${k}`)).catch(() => {});
            deleteDoc(doc(db, "academic_plannings_user_edits", `annual_${user.uid}_${k}`)).catch(() => {});
            deleteDoc(doc(db, "academic_plannings_user_edits", `monthly_${user.uid}_${k}`)).catch(() => {});
            deleteDoc(doc(db, "academic_plannings_user_edits", `question_bank_${user.uid}_${k}`)).catch(() => {});
          }
        });
      } catch (editDelErr) {
        console.warn("User edit deletion notice:", editDelErr);
      }

      // 4. Also remove from local IndexedDB if cached
      try {
        const dbReq = indexedDB.open("cce_file_store", 1);
        dbReq.onsuccess = () => {
          const idb = dbReq.result;
          if (idb.objectStoreNames.contains("files")) {
            const tx = idb.transaction("files", "readwrite");
            keysToDelete.forEach((k) => {
              try {
                tx.objectStore("files").delete(k);
              } catch (e) {}
            });
          }
        };
      } catch (idbErr) {
        console.warn("IndexedDB file deletion notice:", idbErr);
      }

      // 5. Clear all local storage entries associated with these file IDs
      try {
        Object.keys(localStorage).forEach((key) => {
          keysToDelete.forEach((k) => {
            if (key.includes(k)) {
              localStorage.removeItem(key);
            }
          });
        });
        localStorage.removeItem(`cce_meta_${targetDocId}`);
      } catch (e) {}

      // 6. Update local planningFiles state & cache instantly
      setPlanningFiles((prev) => {
        const updated = { ...prev };
        keysToDelete.forEach((k) => {
          delete updated[k];
        });
        Object.keys(updated).forEach((k) => {
          const existing = updated[k];
          if (!existing) {
            delete updated[k];
            return;
          }
          if (
            keysToDelete.has(existing.id) ||
            ((existing as any).docId && keysToDelete.has((existing as any).docId))
          ) {
            delete updated[k];
          } else if (
            existing.classId === rec.classId &&
            existing.mediumId === rec.mediumId &&
            existing.planningType === rec.planningType &&
            (existing.subjectId === rec.subjectId || (subj !== "all" && normalizeSubjectName(existing.subjectId || "").toLowerCase() === normSubj))
          ) {
            delete updated[k];
          }
        });
        try {
          localStorage.setItem("cce_academic_plannings_cache", JSON.stringify(updated));
        } catch (e) {}
        return updated;
      });

      // 7. If modal is currently open previewing this file, close it instantly
      if (viewModalFile && (keysToDelete.has(viewModalFile.id) || ((viewModalFile as any).docId && keysToDelete.has((viewModalFile as any).docId)))) {
        setViewModalFile(null);
        setIsAnnotating(false);
      }

      toast.success(`🎉 '${rec.fileName || "फाईल"}' (${classLabel}) यशस्वीरित्या हटवली गेली!`);
    } catch (err: any) {
      console.error("Error deleting planning file:", err);
      toast.error("फाईल हटवताना त्रुटी आली: " + (err?.message || "काहीतरी अडचण आली"));
    } finally {
      setDeletingFileId(null);
    }
  };

  // List of all unique uploaded planning and question bank files across all classes & mediums
  const allUploadedFilesList = React.useMemo(() => {
    const list = Object.values(planningFiles).filter(isValidPlanningRecord);
    const uniqueMap = new Map<string, PlanningFileRecord>();
    list.forEach((f) => {
      if (f && f.id && !uniqueMap.has(f.id)) {
        uniqueMap.set(f.id, f);
      }
    });
    return Array.from(uniqueMap.values()).sort((a, b) => {
      const timeA = a.uploadedAt ? new Date(a.uploadedAt).getTime() : 0;
      const timeB = b.uploadedAt ? new Date(b.uploadedAt).getTime() : 0;
      return timeB - timeA;
    });
  }, [planningFiles]);

  // Filtered files for the "All Files Management" modal
  const filteredUploadedFiles = React.useMemo(() => {
    return allUploadedFilesList.filter((f) => {
      const recMed = detectRecordMedium(f);
      if (allFilesMediumFilter !== "all" && recMed !== allFilesMediumFilter) {
        return false;
      }
      if (allFilesTypeFilter !== "all" && f.planningType !== allFilesTypeFilter) {
        return false;
      }
      if (allFilesClassFilter !== "all" && !matchClassId(f.classId, allFilesClassFilter)) {
        return false;
      }
      if (allFilesSearchQuery.trim()) {
        const q = allFilesSearchQuery.toLowerCase().trim();
        const matchName = (f.fileName || "").toLowerCase().includes(q);
        const matchSubj = (f.subjectId || "").toLowerCase().includes(q);
        const matchClass = (f.classId || "").toLowerCase().includes(q);
        const matchMedium = recMed.includes(q) || (f.mediumId || "").toLowerCase().includes(q);
        return matchName || matchSubj || matchClass || matchMedium;
      }
      return true;
    });
  }, [allUploadedFilesList, allFilesMediumFilter, allFilesTypeFilter, allFilesClassFilter, allFilesSearchQuery]);

  // Helper to trigger VIEW preview (checks IndexedDB for persistent blob across page refreshes)
  const handleViewFile = async (rec: PlanningFileRecord) => {
    if (!rec) return;

    // Check latest Firestore realtime doc to ensure user sees file replaced by Admin
    const latestRec = planningFiles[rec.id] || rec;
    let targetUrl = latestRec.fileUrl;

    // Prefer locally stored binary Blob from IndexedDB if available and genuine
    let blobFromDb = await getFileFromIndexedDB(latestRec.id);
    if (blobFromDb) {
      const candidateAb = await blobFromDb.arrayBuffer();
      if (isBufferValidBinary(candidateAb, false, false, true)) {
        targetUrl = URL.createObjectURL(blobFromDb);
      } else {
        blobFromDb = null;
        try {
          const { deleteFileFromIndexedDB } = await import("@/lib/indexedDbStorage");
          deleteFileFromIndexedDB(latestRec.id).catch(() => {});
        } catch (_) {}
      }
    }
    localStorage.setItem(`cce_meta_${latestRec.id}`, latestRec.uploadedAt || "");

    if (!targetUrl) {
      toast.error("अद्याप फाईल उपलब्ध नाही, कृपया फाईल निवडून पुन्हा अपलोड करा.");
      return;
    }

    // ── Auto-parse Excel structure if rawHeaders are missing ─────────────────
    // This handles records uploaded before the raw Excel parsing logic was added.
    // We fetch the blob from IndexedDB, re-parse it, and enrich the record.
    const isExcel = Boolean(
      rec.fileName?.match(/\.(xlsx?|csv)$/i) ||
      rec.fileUrl?.match(/\.(xlsx?|csv)$/i) ||
      rec.fileType?.includes("spreadsheet") ||
      rec.fileType?.includes("excel") ||
      rec.fileType?.includes("sheet") ||
      rec.fileType?.includes("csv") ||
      (rec.gridData && rec.gridData.length > 0) ||
      (rec.rawHeaders && rec.rawHeaders.length > 0)
    );

    const recAny = rec as any;
    const detectedMed = detectRecordMedium(rec);

    const rawType = String(rec.planningType || recAny?.category || "").toLowerCase();
    const rawTitle = String(rec.fileName || rec.title || "").toLowerCase();
    const isQB = rawType === "question_bank" || rawType === "prashnapedhi" || rawTitle.includes("प्रश्नपेढी") || rawTitle.includes("prashnapedhi");
    const isMo = rawType === "monthly" || rawType === "masik_niyojan" || rawTitle.includes("मासिक") || rawTitle.includes("monthly");

    const targetPlanningType: "annual" | "monthly" | "question_bank" = isQB
      ? "question_bank"
      : isMo
        ? "monthly"
        : (rec.planningType ||
          (selectedPlanningType === "monthly"
            ? "monthly"
            : selectedPlanningType === "question_bank"
              ? "question_bank"
              : "annual"));

    const targetCategory =
      targetPlanningType === "monthly"
        ? "masik_niyojan"
        : targetPlanningType === "question_bank"
          ? "question_bank"
          : "varshik_niyojan";

    let enrichedRec = {
      ...rec,
      mediumId: rec.mediumId || detectedMed,
      planningType: targetPlanningType,
      category: targetCategory,
      fileUrl: targetUrl,
      ...(isExcel && { fileType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
    };

    if (isExcel) {
      try {
        let binaryBlob = blobFromDb;
        if (!binaryBlob && targetUrl) {
          const buffer = await fetchBinaryFile(targetUrl);
          if (buffer) {
            binaryBlob = new Blob([buffer], {
              type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            });
          }
        }
        if (binaryBlob) {
          toast.info("📊 Excel ची संपूर्ण माहिती (All Rows) लोड होत आहे...", { duration: 2000 });
          const excelFile = new File([binaryBlob], rec.fileName || "file.xlsx", {
            type: binaryBlob.type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          });
          const excelResult = await parseExcelFile(excelFile);
          if (excelResult.htmlContent) {
            enrichedRec = {
              ...enrichedRec,
              htmlContent: excelResult.htmlContent,
              gridData: excelResult.gridData,
              rawHeaders: excelResult.rawHeaders,
              rawDataRows: excelResult.gridData.map((row) => row.map((cell) => cell.value || "")),
            };
          }
        }
      } catch (parseErr) {
        console.warn("Excel re-parse notice:", parseErr);
      }
    }

    setViewModalFile(enrichedRec);
  };


  // Helper to trigger Direct Full Screen PDF Editor
  const handleOpenDirectPdfEditor = async (
    e?: React.MouseEvent,
    rec?: PlanningFileRecord | null
  ) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (!rec) {
      toast.error("एडमिनने अद्याप या विषयाची PDF फाईल अपलोड केलेली नाही.");
      return;
    }

    let targetUrl = rec.fileUrl;
    const blobFromDb = await getFileFromIndexedDB(rec.id);
    if (blobFromDb) {
      targetUrl = URL.createObjectURL(blobFromDb);
    }

    if (!targetUrl) {
      toast.error("अद्याप फाईल उपलब्ध नाही, कृपया फाईल निवडून पुन्हा अपलोड करा.");
      return;
    }

    setViewModalFile({ ...rec, fileUrl: targetUrl });
    setIsAnnotating(true);
    setIsPdfFullscreen(true);
  };

  // Helper to trigger download / open (converts Excel/table data into PDF before downloading)
  const handleDownloadFile = async (rec: PlanningFileRecord) => {
    if (
      !requirePdfProfileFields({
        schoolName: schoolProfile.schoolName,
        teacherName: schoolProfile.teacherName,
        headmasterName: schoolProfile.headMasterName,
        onMissing: () => setShowSchoolForm(true),
      })
    ) {
      return;
    }
    if (!rec) return;

    // If rec has structured table data or Excel rows, convert to PDF and download
    if ((rec.rawHeaders && rec.rawHeaders.length > 0) || (rec.tableRows && rec.tableRows.length > 0) || (rec.rawDataRows && rec.rawDataRows.length > 0)) {
      if (rec.rawHeaders && rec.rawHeaders.length > 0) {
        setRawEditorHeaders(rec.rawHeaders);
        setRawEditorRows(rec.rawDataRows ? rec.rawDataRows.map((r) => [...r]) : []);
      } else if (rec.tableRows && rec.tableRows.length > 0) {
        setTableRows(rec.tableRows);
      }
      setEditingFileRecord(rec);
      setTimeout(() => {
        handleGeneratePdfFromEditedTable();
      }, 100);
      return;
    }

    let targetUrl = rec.fileUrl;
    const blobFromDb = await getFileFromIndexedDB(rec.id);
    if (blobFromDb) {
      targetUrl = URL.createObjectURL(blobFromDb);
    }

    if (!targetUrl) {
      toast.error("डाउनलोड करण्यासाठी फाईल उपलब्ध नाही.");
      return;
    }

    const toDevanagariDigits = (str: string | number): string => {
      const devanagariDigits = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
      return String(str).replace(/[0-9]/g, (w) => devanagariDigits[parseInt(w, 10)]);
    };

    const devYear = toDevanagariDigits("2026-27");
    const isMonthly = rec.planningType === "monthly" || (rec.fileName || "").includes("मासिक") || (rec.id || "").includes("monthly");
    const classNameMr = formatMarathiClassName(selectedClass || rec.classId);

    const getRecSubjectName = (): string => {
      const fromRecord = (rec.subjectId || (rec as any).subject || "").trim();
      if (fromRecord && fromRecord !== "all" && fromRecord !== "सर्व विषय" && !fromRecord.includes("All Subjects") && !isMarathiMonth(fromRecord)) {
        return fromRecord;
      }
      const fromState = (selectedSubject || "").trim();
      if (fromState && fromState !== "all" && fromState !== "सर्व विषय" && !fromState.includes("All Subjects") && !isMarathiMonth(fromState)) {
        return fromState;
      }
      const fLower = String(rec.fileName || rec.title || "").toLowerCase();
      if (fLower.includes("कला") || fLower.includes("art")) return "कलाशिक्षण";
      if (fLower.includes("कार्य") || fLower.includes("work")) return "कार्यशिक्षण";
      if (fLower.includes("शारीरिक") || fLower.includes("pe") || fLower.includes("क्रीडा")) return "शारीरिक शिक्षण";
      if (fLower.includes("मराठी")) return "मराठी";
      if (fLower.includes("इंग्रजी") || fLower.includes("english")) return "इंग्रजी";
      if (fLower.includes("गणित") || fLower.includes("math")) return "गणित";
      if (fLower.includes("हिंदी") || fLower.includes("hindi")) return "हिंदी";
      if (fLower.includes("परिसर") || fLower.includes("evs")) return "परिसर अभ्यास";
      return "";
    };

    const realSubj = getRecSubjectName().replace(/\s+/g, "_");
    const pdfName = isMonthly
      ? (realSubj
        ? `इयत्ता_${classNameMr}_${realSubj}_मासिक_नियोजन_${devYear}.pdf`
        : `इयत्ता_${classNameMr}_संपूर्ण_मासिक_नियोजन_${devYear}.pdf`)
      : (realSubj
        ? `इयत्ता_${classNameMr}_${realSubj}_वार्षिक_नियोजन_${devYear}.pdf`
        : `इयत्ता_${classNameMr}_संपूर्ण_वार्षिक_नियोजन_${devYear}.pdf`);



    const a = document.createElement("a");
    a.href = targetUrl;
    a.download = pdfName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success("PDF फाईल डाऊनलोड होत आहे...");
  };

  const stepsList = [
    { id: "medium", labelMr: "माध्यम", labelEn: "Medium" },
    { id: "class", labelMr: "इयत्ता", labelEn: "Class" },
    { id: "type", labelMr: "नियोजन प्रकार", labelEn: "Planning Type" },
    { id: "subject", labelMr: "विषय व फाईल", labelEn: "Subject & Files" },
  ];

  return (
    <div className="w-full min-h-screen bg-slate-50 text-slate-800 p-2 sm:p-4 md:p-6 font-sans">
      {/* Back to Teacher Dashboard Breadcrumb Button */}
      <div className="w-full flex items-center justify-between mb-3 px-1">
        <Link
          to={mode === "admin" ? "/admin" : "/teacher"}
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-200/90 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
        >
          <ArrowLeft className="size-4 text-amber-600" />
          <span>{mode === "admin" ? "← अ‍ॅडमिन डॅशबोर्डवर जा (Admin Dashboard)" : "← मुख्य डॅशबोर्ड (Back to Teacher Dashboard)"}</span>
        </Link>
      </div>

      {/* Top Header Bar */}
      <div className="w-full max-w-full mx-auto mb-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 text-white rounded-3xl p-6 shadow-xl border border-indigo-900/50 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            to={mode === "admin" ? "/admin" : "/teacher"}
            onClick={(e) => {
              if (onBack) {
                e.preventDefault();
                onBack();
              }
            }}
            className="p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer border border-white/10 active:scale-95 flex items-center justify-center shrink-0"
            title="डॅशबोर्डवर परत जा (Back to Dashboard)"
          >
            <ArrowLeft className="size-5 text-amber-300" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-400/30 text-[10px] font-black uppercase tracking-wider">
                {mode === "admin" ? "ADMIN MANAGEMENT" : "TEACHER SECTION"}
              </span>
            </div>
            <h1 className="text-xl md:text-2xl font-black tracking-tight flex items-center gap-2 mt-1">
              <BookCheck className="size-6 text-amber-400" />
              <span>वार्षिक व मासिक नियोजन प्रणाली (Academic Planning)</span>
            </h1>
            <p className="text-xs text-slate-300 font-medium">
              माध्यम, इयत्ता व विषयनिहाय वार्षिक नियोजन, मासिक नियोजन आणि प्रश्नपेढी
            </p>
          </div>
        </div>

        {/* Current Selections Summary Badge & School Info Edit Button */}
        <div className="flex items-center gap-3 flex-wrap justify-end">
          {mode === "admin" && (
            <button
              type="button"
              onClick={() => setShowAllFilesModal(true)}
              className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-indigo-700 hover:from-purple-500 hover:to-indigo-600 text-white px-3.5 py-2 rounded-2xl text-xs font-black shadow-md cursor-pointer transition-all active:scale-95 border border-purple-300/30 shrink-0"
              title="सर्व इयत्तांच्या अपलोड केलेल्या फाईल्स पहा व व्यवस्थापित करा"
            >
              <FolderOpen className="size-4 text-amber-300" />
              <span>📂 सर्व फाईल्स व्यवस्थापन ({allUploadedFilesList.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSchoolFormData(schoolProfile);
              setShowSchoolForm(true);
            }}
            className="flex items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white px-3.5 py-2 rounded-2xl text-xs font-black shadow-md cursor-pointer transition-all active:scale-95 border border-amber-300/30 shrink-0"
          >
            <School className="size-4 text-amber-100" />
            <span>🏫 शाळा माहिती {schoolProfile.schoolName ? "संपादन" : "भरा (Setup)"}</span>
          </button>

          {selectedMedium && (
            <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-white/15 text-xs font-bold">
              <div>
                <span className="text-slate-400 block text-[9px] uppercase">माध्यम:</span>
                <span className="text-teal-300">
                  {selectedMedium === "semi" ? "सेमी-इंग्रजी" : "मराठी"}
                </span>
              </div>
              {selectedClass && (
                <>
                  <div className="h-6 w-px bg-white/20" />
                  <div>
                    <span className="text-slate-400 block text-[9px] uppercase">इयत्ता:</span>
                    <span className="text-amber-300">{selectedClass}</span>
                  </div>
                </>
              )}
              {step === "subject" && (
                <>
                  <div className="h-6 w-px bg-white/20" />
                  <div>
                    <span className="text-slate-400 block text-[9px] uppercase">प्रकार:</span>
                    <span className="text-emerald-300">
                      {selectedPlanningType === "annual"
                        ? "वार्षिक नियोजन"
                        : selectedPlanningType === "monthly"
                          ? "मासिक नियोजन"
                          : "प्रश्नपेढी"}
                    </span>
                  </div>
                </>
              )}
              {selectedSubject && (
                <>
                  <div className="h-6 w-px bg-white/20" />
                  <div>
                    <span className="text-slate-400 block text-[9px] uppercase">विषय:</span>
                    <span className="text-purple-300">{selectedSubject}</span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Progress Breadcrumbs Stepper */}
      <div className="w-full max-w-full mx-auto mb-6 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
            <Layers className="size-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
              PLANNING PROGRESS / टप्पे
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              {step === "medium" && "१. माध्यम निवडा (Select Medium: मराठी / सेमी)"}
              {step === "class" && "२. इयत्ता निवडा (Select Class: 1st - 8th)"}
              {step === "type" && "३. नियोजन प्रकार निवडा (Select Type: वार्षिक / मासिक / प्रश्नपेढी)"}
              {step === "subject" && "४. विषय निवडा व नियोजन पहा/एडिट करा (Select Subject & Files)"}
            </p>
          </div>
        </div>

        {/* Step Circles */}
        <div className="flex items-center gap-3">
          {stepsList.map((s, idx) => {
            const stepsOrder = ["medium", "class", "type", "subject"];
            const currIdx = stepsOrder.indexOf(step);
            const thisIdx = stepsOrder.indexOf(s.id);
            const isCompleted = thisIdx < currIdx;
            const isActive = s.id === step;

            return (
              <React.Fragment key={s.id}>
                {idx > 0 && (
                  <div
                    className={`h-1 w-6 sm:w-10 rounded-full transition-all ${isCompleted ? "bg-indigo-600" : "bg-slate-200"
                      }`}
                  />
                )}
                <button
                  disabled={thisIdx > currIdx}
                  onClick={() => setStep(s.id as any)}
                  className={`size-10 rounded-2xl flex items-center justify-center text-xs font-black transition-all cursor-pointer ${isActive
                    ? "bg-indigo-600 text-white shadow-lg ring-4 ring-indigo-100 scale-110"
                    : isCompleted
                      ? "bg-slate-900 text-white hover:bg-slate-800"
                      : "bg-slate-100 text-slate-400 cursor-not-allowed"
                    }`}
                >
                  {isCompleted ? <CheckCircle2 className="size-4 text-emerald-400" /> : idx + 1}
                </button>
              </React.Fragment>
            );
          })}
        </div>
      </div>



      {/* Main Content Area */}
      <div className="w-full max-w-full mx-auto">
        <AnimatePresence mode="wait">
          {/* STEP 1: MEDIUM SELECTION */}
          {step === "medium" && (
            <motion.div
              key="step-medium"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6 w-full max-w-full mx-auto"
            >
              <div className="text-center space-y-1">
                <h2 className="text-2xl font-black text-slate-900">Select Medium / माध्यम निवडा</h2>
                <p className="text-xs text-slate-500 font-semibold">
                  वार्षिक व मासिक नियोजनासाठी प्रथम माध्यम निवडा (मराठी किंवा सेमी-इंग्रजी)
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {MEDIUM_OPTIONS.map((med) => {
                  const isSelected = selectedMedium === med.id;
                  return (
                    <button
                      key={med.id}
                      onClick={() => {
                        setSelectedMedium(med.id);
                        setStep("class");
                      }}
                      className={`p-8 rounded-3xl border text-left transition-all duration-300 cursor-pointer flex flex-col justify-between gap-6 relative overflow-hidden group ${isSelected
                        ? "bg-gradient-to-br from-indigo-700 to-purple-800 text-white border-indigo-700 shadow-2xl scale-102"
                        : "bg-white text-slate-800 border-slate-200 hover:border-indigo-400 hover:shadow-xl hover:scale-101"
                        }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <div
                          className={`size-14 rounded-2xl flex items-center justify-center font-black text-lg ${isSelected
                            ? "bg-white/20 text-white"
                            : "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors"
                            }`}
                        >
                          <Languages className="size-7" />
                        </div>
                        <span className={`text-xs font-bold px-3 py-1 rounded-full ${isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"}`}>
                          {med.id === "semi" ? "Semi English" : "Marathi"}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-xl font-black">{med.labelMr}</h3>
                        <p className={`text-xs font-semibold mt-1 ${isSelected ? "text-indigo-200" : "text-slate-500"}`}>
                          {med.labelEn}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-bold text-indigo-500 group-hover:text-indigo-600">
                        <span>इयत्ता निवडीसाठी पुढे जा</span>
                        <span>→</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* STEP 2: CLASS SELECTION */}
          {step === "class" && (
            <motion.div
              key="step-class"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-6"
            >
              <div className="text-center space-y-1">
                <h2 className="text-2xl font-black text-slate-900">Select Class / इयत्ता निवडा</h2>
                <p className="text-xs text-slate-500 font-semibold">
                  निवडलेले माध्यम: <span className="font-bold text-indigo-600">{selectedMedium === "semi" ? "सेमी-इंग्रजी माध्यम" : "मराठी माध्यम"}</span>
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {CLASS_OPTIONS.map((cls) => {
                  const isSelected = selectedClass === cls.id;
                  return (
                    <button
                      key={cls.id}
                      onClick={() => {
                        setSelectedClass(cls.id);
                        setStep("type");
                      }}
                      className={`p-6 rounded-3xl border text-center transition-all duration-300 cursor-pointer flex flex-col items-center gap-3 relative overflow-hidden group ${isSelected
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-xl shadow-indigo-200 scale-105"
                        : "bg-white text-slate-800 border-slate-200 hover:border-indigo-400 hover:shadow-lg hover:scale-102"
                        }`}
                    >
                      <div
                        className={`size-12 rounded-2xl flex items-center justify-center font-black text-base ${isSelected
                          ? "bg-white/20 text-white"
                          : "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors"
                          }`}
                      >
                        <GraduationCap className="size-6" />
                      </div>
                      <div>
                        <h4 className="font-black text-base">{cls.mr}</h4>
                        <p className={`text-[10px] font-bold ${isSelected ? "text-indigo-200" : "text-slate-400"}`}>
                          {cls.en}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-center pt-4">
                <button
                  onClick={() => setStep("medium")}
                  className="px-6 py-2.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  <ChevronLeft className="size-4" /> मागे जा (Back to Medium)
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: PLANNING TYPE SELECTION (ANNUAL PLANNING ALL SUBJECTS + MONTHLY/QB BY SUBJECT) */}
          {step === "type" && (
            <motion.div
              key="step-type"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-8"
            >
              <div className="text-center space-y-1">
                <h2 className="text-2xl font-black text-slate-900">
                  Select Planning Type / नियोजन प्रकार निवडा
                </h2>
                <p className="text-xs text-slate-500 font-semibold">
                  माध्यम: <span className="font-bold text-indigo-600">{selectedMedium === "semi" ? "सेमी-इंग्रजी" : "मराठी"}</span> | इयत्ता: <span className="font-bold text-indigo-600">{selectedClass}</span> साठी नियोजन पर्याय:
                </p>
              </div>

              {/* Pricing Policy Banner */}
              <div className="bg-amber-50/90 border border-amber-200/90 rounded-2xl p-4 sm:p-5 text-amber-950 max-w-4xl mx-auto shadow-xs">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-black text-sm text-amber-950">
                      <Sparkles className="size-4 text-amber-600" />
                      <span>नियोजन व प्रश्नपेढी ॲक्सेस धोरण:</span>
                    </div>
                    <p className="text-xs text-amber-800 leading-relaxed font-medium">
                      • <strong className="text-emerald-700 font-bold">वार्षिक नियोजन (Annual Planning):</strong> सर्व शिक्षकांसाठी १००% मोफत.<br />
                      • <strong className="text-indigo-800 font-bold">मासिक नियोजन व प्रश्नपेढी:</strong> फक्त ₹{currentClassPrice}/वर्ष (प्रति इयत्ता). एकदाच अनलॉक करा व वर्षभर वापरा.
                    </p>
                  </div>
                  {isCurrentClassUnlocked ? (
                    <span className="shrink-0 px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-black flex items-center gap-1.5 shadow-xs">
                      <CheckCircle2 className="size-4 text-emerald-600" />
                      इयत्ता {selectedClass} अनलॉक आहे
                    </span>
                  ) : (
                    <button
                      onClick={() => {
                        setSelectedPlanningType("monthly");
                        setShowClassPaywallModal(true);
                      }}
                      className="shrink-0 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-black text-xs shadow-md transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
                    >
                      <Lock className="size-3.5 text-slate-950" />
                      <span>₹{currentClassPrice} भरून अनलॉक करा</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-full mx-auto">
                {/* 1. Annual Planning Card (इयत्तानिहाय संपूर्ण वार्षिक नियोजन - Direct Class Action) */}
                {(() => {
                  const annualFile = getPlanningFile("annual", "all");
                  const isAnnualAvailable = isValidPlanningRecord(annualFile);
                  return (
                    <div className="bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-800 text-white rounded-[2.5rem] p-7 border border-indigo-500/30 shadow-xl flex flex-col justify-between gap-6 relative overflow-hidden group hover:shadow-2xl transition-all">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="size-14 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center">
                            <BookOpen className="size-7 text-amber-300" />
                          </div>
                          <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-xs">
                            <CheckCircle2 className="size-3" /> १००% मोफत
                          </span>
                        </div>

                        <div>
                          <h3 className="text-2xl font-black">Annual Planning</h3>
                          <p className="text-xs font-semibold text-indigo-100/90 mt-1">
                            (वार्षिक नियोजन - इयत्ता {selectedClass})
                          </p>
                          <p className="text-xs text-slate-200 mt-3 leading-relaxed font-medium">
                            {isAnnualAvailable && annualFile
                              ? `फाईल: ${annualFile.fileName}${annualFile.fileSize && annualFile.fileSize !== "undefined" ? ` (${annualFile.fileSize})` : ""}`
                              : `या इयत्तेसाठी (इयत्ता ${selectedClass}) वार्षिक नियोजन PDF उपलब्ध नाही.`}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-white/15">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isCurrentClassUnlocked) {
                              setSelectedPlanningType("annual");
                              setShowClassPaywallModal(true);
                              return;
                            }
                            if (isAnnualAvailable && annualFile) {
                              handleViewFile({
                                ...annualFile,
                                planningType: "annual",
                                category: "varshik_niyojan",
                              });
                            } else {
                              toast.error(`या इयत्तेसाठी (${selectedClass}) अद्याप वार्षिक नियोजनाची फाईल उपलब्ध नाही.`);
                            }
                          }}
                          className="w-full py-3.5 px-4 rounded-xl bg-white text-indigo-950 hover:bg-amber-300 text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-95"
                        >
                          {isCurrentClassUnlocked ? (
                            <>
                              <Eye className="size-4 text-indigo-700" /> VIEW PDF (पहा)
                            </>
                          ) : (
                            <>
                              <Lock className="size-4 text-amber-600" /> इयत्ता {selectedClass} अनलॉक करा
                            </>
                          )}
                        </button>

                        {/* Admin Upload / Replace Class File */}
                        {mode === "admin" && (
                          <button
                            onClick={() => {
                              setSelectedSubject("all");
                              setUploadingSubject("all");
                              setUploadingType("annual");
                              setUploadingMedium(selectedMedium || "marathi");
                              setUploadModalOpen(true);
                            }}
                            className="w-full py-2.5 px-3 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md mt-1"
                          >
                            <Upload className="size-4" />
                            {isAnnualAvailable ? `REPLACE ${selectedClass} ANNUAL PDF (बदला)` : `UPLOAD ${selectedClass} ANNUAL PDF (अपलोड)`}
                          </button>
                        )}

                        {/* Admin Remove Class File */}
                        {isAnnualAvailable && annualFile && mode === "admin" && (
                          <button
                            type="button"
                            disabled={deletingFileId === (annualFile.id || (annualFile as any).docId)}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteFile(annualFile);
                            }}
                            className="w-full py-2.5 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/30 text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm mt-1.5 active:scale-95 disabled:opacity-50"
                            title="ही फाईल कायमस्वरूपी हटवा (Remove File)"
                          >
                            {deletingFileId === (annualFile.id || (annualFile as any).docId) ? (
                              <Loader2 className="size-4 animate-spin text-rose-300" />
                            ) : (
                              <Trash2 className="size-4 text-rose-300" />
                            )}
                            <span>REMOVE FILE (फाईल हटवा)</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* 2. Monthly Planning Card (विषयनिहाय - Sub-selection) */}
                <div
                  onClick={() => {
                    setSelectedPlanningType("monthly");
                    if (!isCurrentClassUnlocked) {
                      setShowClassPaywallModal(true);
                    } else {
                      setStep("subject");
                    }
                  }}
                  className="bg-gradient-to-br from-teal-700 via-emerald-800 to-slate-900 text-white rounded-[2.5rem] p-7 border border-teal-500/30 shadow-xl flex flex-col justify-between gap-6 relative overflow-hidden group hover:shadow-2xl hover:scale-102 transition-all cursor-pointer"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="size-14 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center">
                        <Calendar className="size-7 text-amber-300" />
                      </div>
                      {isCurrentClassUnlocked ? (
                        <span className="px-3 py-1 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                          <CheckCircle2 className="size-3" /> अनलॉक (Unlocked)
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm">
                          <Lock className="size-3" /> ₹{currentClassPrice}/वर्ष
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-2xl font-black">Monthly Planning</h3>
                      <p className="text-xs font-semibold text-teal-100/90 mt-1">
                        (मासिक नियोजन - विषयानुसार)
                      </p>
                      <p className="text-xs text-slate-200 mt-3 leading-relaxed">
                        मराठी, गणित, इंग्रजी इत्यादी विषयानुसार मासिक घटक व पाठ नियोजनाची पत्रके पाहण्यासाठी
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/15 flex items-center justify-between font-black text-xs text-amber-300 group-hover:text-white transition-colors">
                    <span>{isCurrentClassUnlocked ? "विषय निवडा व नियोजन पहा" : `अनलॉक करा (₹${currentClassPrice}/वर्ष)`}</span>
                    <span>{isCurrentClassUnlocked ? "→" : "🔒"}</span>
                  </div>
                </div>

                {/* 3. Question Bank Card (विषयनिहाय - Sub-selection) */}
                <div
                  onClick={() => {
                    setSelectedPlanningType("question_bank");
                    if (!isCurrentClassUnlocked) {
                      setShowClassPaywallModal(true);
                    } else {
                      setStep("subject");
                    }
                  }}
                  className="bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 text-white rounded-[2.5rem] p-7 border border-indigo-500/30 shadow-xl flex flex-col justify-between gap-6 relative overflow-hidden group hover:shadow-2xl hover:scale-102 transition-all cursor-pointer"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="size-14 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center">
                        <FolderOpen className="size-7 text-amber-300" />
                      </div>
                      {isCurrentClassUnlocked ? (
                        <span className="px-3 py-1 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                          <CheckCircle2 className="size-3" /> अनलॉक (Unlocked)
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm">
                          <Lock className="size-3" /> ₹{currentClassPrice}/वर्ष
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="text-2xl font-black">Question Bank</h3>
                      <p className="text-xs font-semibold text-purple-200 mt-1">
                        (प्रश्नपेढी दालन - विषयानुसार)
                      </p>
                      <p className="text-xs text-slate-200 mt-3 leading-relaxed">
                        मराठी, गणित, इंग्रजी इत्यादी सर्व विषयांचे घटकनिहाय प्रश्न संच, सराव प्रश्न व मॉडेल उत्तरपत्रिका पाहण्यासाठी
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/15 flex items-center justify-between font-black text-xs text-amber-300 group-hover:text-white transition-colors">
                    <span>{isCurrentClassUnlocked ? "विषय निवडा व प्रश्नपेढी पहा" : `अनलॉक करा (₹${currentClassPrice}/वर्ष)`}</span>
                    <span>{isCurrentClassUnlocked ? "→" : "🔒"}</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-center pt-4">
                <button
                  onClick={() => setStep("class")}
                  className="px-6 py-2.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  <ChevronLeft className="size-4" /> मागे जा (Back to Class)
                </button>
              </div>
            </motion.div>
          )}

          {/* Class Paywall Modal for Monthly Planning & Question Bank */}
          <AnimatePresence>
            {showClassPaywallModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 15 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 15 }}
                  className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-[2.5rem] p-6 sm:p-10 border border-amber-500/30 shadow-2xl space-y-6 text-center max-w-lg w-full mx-auto relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 size-72 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
                  <div className="absolute bottom-0 left-0 size-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

                  <button
                    onClick={() => setShowClassPaywallModal(false)}
                    className="absolute top-5 right-5 size-9 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors z-10"
                    title="बंद करा"
                  >
                    <X className="size-5" />
                  </button>

                  <div className="size-16 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center mx-auto shadow-inner">
                    <Lock className="size-8 text-amber-300" />
                  </div>

                  <div className="space-y-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/30 text-amber-300 text-xs font-black uppercase tracking-wider">
                      <Sparkles className="size-3.5" /> मासिक नियोजन व प्रश्नपेढी
                    </span>
                    <h3 className="text-xl sm:text-2xl font-black text-white">
                      {CLASS_OPTIONS.find((c) => c.id === selectedClass)?.mr} ({selectedMedium === "semi" ? "सेमी-इंग्रजी" : "मराठी माध्यम"})
                    </h3>
                    <p className="text-slate-300 text-xs leading-relaxed max-w-sm mx-auto">
                      वार्षिक नियोजन सर्वांसाठी <strong>१००% मोफत</strong> आहे. या इयत्तेचे सर्व विषयांचे <strong>मासिक नियोजन</strong> व <strong>अद्ययावत प्रश्नपेढी</strong> अनलॉक करण्यासाठी खालील शुल्क भरा.
                    </p>
                  </div>

                  <div className="bg-white/5 backdrop-blur-md p-4 rounded-2xl border border-white/10 text-left text-xs font-medium text-slate-200 space-y-2">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />
                      <span>सर्व विषयांचे घटकनिहाय संपूर्ण मासिक नियोजन</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />
                      <span>अध्ययन निष्पत्तीसह सर्व विषयांची प्रश्नपेढी व उत्तरे</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />
                      <span>A4 HD PDF व्ह्यू व थेट डाऊनलोड</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />
                      <span>३१ मे अखेरपर्यंत अमर्यादित वार्षिक ॲक्सेस</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-white/10 space-y-3">
                    <div className="flex items-center justify-center gap-3">
                      <span className="text-slate-400 text-xs line-through font-bold">₹{Math.round(currentClassPrice * 1.6)}</span>
                      <span className="text-3xl font-black text-amber-300">₹{currentClassPrice}</span>
                      <span className="text-xs bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full font-black border border-emerald-500/30">
                        वार्षिक ॲक्सेस
                      </span>
                    </div>

                    <button
                      onClick={handleBuyClassAccess}
                      disabled={purchasingClass}
                      className="w-full py-3.5 px-6 bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 hover:from-amber-400 hover:to-orange-400 active:scale-95 text-slate-950 font-black text-sm rounded-xl shadow-xl shadow-amber-500/20 transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {purchasingClass ? (
                        <Loader2 className="size-5 animate-spin text-slate-950" />
                      ) : (
                        <CreditCard className="size-5 text-slate-950" />
                      )}
                      <span>
                        {purchasingClass
                          ? "पेमेंट प्रक्रिया सुरू आहे..."
                          : `₹${currentClassPrice} भरून आताच अनलॉक करा`}
                      </span>
                    </button>

                    <p className="text-[11px] text-slate-400">
                      Razorpay द्वारे सुरक्षित पेमेंट (GPay, PhonePe, Paytm, Cards, Netbanking)
                    </p>
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>



          {/* STEP 4: SUBJECT SELECTION & FILE ACTIONS FOR CHOSEN PLANNING TYPE */}
          {step === "subject" && (
            <motion.div
              key="step-subject"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="space-y-8"
            >
              {/* Dashboard Sub-Header */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight">
                    {selectedPlanningType === "question_bank"
                      ? "Select Subject & Access Question Bank / विषय निवडा व प्रश्नपेढी पहा"
                      : "Select Subject & Access Files / विषय व नियोजन फाईल्स"}
                  </h2>
                  <p className="text-xs font-bold text-indigo-600 uppercase tracking-wider mt-0.5">
                    MEDIUM: {selectedMedium === "semi" ? "Semi-English" : "Marathi"} | CLASS: {selectedClass} | TYPE: {selectedPlanningType === "annual" ? "वार्षिक नियोजन (Annual)" : selectedPlanningType === "monthly" ? "मासिक नियोजन (Monthly)" : "प्रश्नपेढी (Question Bank)"}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                  {(() => {
                    const combinedFile = getPlanningFile(selectedPlanningType, "all") || getPlanningFile(selectedPlanningType);
                    const isCombinedAvailable = isValidPlanningRecord(combinedFile);
                    return (
                      isCombinedAvailable && combinedFile && (
                        <button
                          onClick={() => {
                            handleViewFile({
                              ...combinedFile,
                              subjectId: "all",
                              planningType: selectedPlanningType,
                              category:
                                selectedPlanningType === "question_bank"
                                  ? "question_bank"
                                  : selectedPlanningType === "monthly"
                                    ? "masik_niyojan"
                                    : "varshik_niyojan",
                            });
                          }}
                          className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white text-xs font-black transition-all flex items-center gap-2 cursor-pointer shadow-md active:scale-95"
                        >
                          <Eye className="size-4 text-amber-300" />
                          <span>
                            {selectedPlanningType === "question_bank"
                              ? "🌐 संपूर्ण प्रश्नपेढी एकत्र उघडा (View All Lessons)"
                              : selectedPlanningType === "monthly"
                                ? "🌐 सर्व महिने एकत्र उघडा (View All Months)"
                                : "🌐 सर्व विषय एकत्र उघडा (View All Combined)"}
                          </span>
                        </button>
                      )
                    );
                  })()}

                  {mode === "admin" && (
                    <>
                      <button
                        onClick={() => setIsAddSubjectOpen(true)}
                        className="px-4 py-2.5 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer border border-indigo-200 shadow-xs active:scale-95"
                        title="नवीन विषय जोडा"
                      >
                        <Plus className="size-4" />
                        <span>+ विषय जोडा (Add Subject)</span>
                      </button>

                      <button
                        onClick={() => setIsReorderModalOpen(true)}
                        className="px-4 py-2.5 rounded-2xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer border border-amber-200 shadow-xs active:scale-95"
                        title="विषयांचा क्रम बदला"
                      >
                        <ArrowUpDown className="size-4" />
                        <span>विषयांचा क्रम लावा (Arrange Sequence)</span>
                      </button>
                    </>
                  )}

                  <button
                    onClick={() => setStep("type")}
                    className="px-5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer border border-slate-200"
                  >
                    <ChevronLeft className="size-4" /> &lt; BACK (प्रकार निवडीकडे)
                  </button>
                </div>
              </div>

              {/* Grid of Subjects with File Actions */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full max-w-full mx-auto">
                {availableSubjects.map((subjName: string, idx: number) => {
                  const fileRec = getPlanningFile(selectedPlanningType, subjName);
                  const isFileAvailable = isValidPlanningRecord(fileRec);
                  const rawCustom = (customSubjectsMap as any)[customKey];
                  const customList = Array.isArray(rawCustom)
                    ? rawCustom
                    : Array.isArray(rawCustom?.subjects)
                      ? rawCustom.subjects
                      : [];
                  const isCustom = customList.includes(subjName);

                  return (
                    <div
                      key={`${subjName}-${idx}`}
                      className="bg-white rounded-[2rem] p-6 border border-slate-200 shadow-md flex flex-col justify-between gap-6 hover:shadow-xl hover:border-indigo-300 transition-all relative group"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="size-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold shrink-0">
                              <BookOpen className="size-5" />
                            </div>
                            {mode === "admin" && (
                              <span
                                className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-black text-[11px] border border-slate-200 tracking-tight"
                                title={`विषय क्रम: #${idx + 1}`}
                              >
                                #{idx + 1}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap justify-end">
                            {/* Sequence Move Up / Down Buttons for Admin */}
                            {mode === "admin" && (
                              <div className="flex items-center bg-slate-100 rounded-xl p-0.5 border border-slate-200">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={(e) => handleMoveSubject(e, idx, "up")}
                                  className="p-1 rounded-lg text-slate-600 hover:bg-white hover:text-indigo-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-600 transition-colors cursor-pointer"
                                  title="विषय वर घ्या (Move Up)"
                                >
                                  <ChevronUp className="size-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === availableSubjects.length - 1}
                                  onClick={(e) => handleMoveSubject(e, idx, "down")}
                                  className="p-1 rounded-lg text-slate-600 hover:bg-white hover:text-indigo-600 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-600 transition-colors cursor-pointer"
                                  title="विषय खाली घ्या (Move Down)"
                                >
                                  <ChevronDown className="size-3.5" />
                                </button>
                              </div>
                            )}

                            {isFileAvailable ? (
                              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                                <CheckCircle2 className="size-3 text-emerald-600" /> Available
                              </span>
                            ) : (
                              <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-black uppercase tracking-wider">
                                Not Uploaded
                              </span>
                            )}
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-lg font-black text-slate-900 truncate">{subjName}</h3>
                            {isCustom && (
                              <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 shrink-0">
                                नवीन
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 font-semibold mt-1 truncate">
                            {isFileAvailable && fileRec && fileRec.fileName && fileRec.fileName !== "undefined"
                              ? `फाईल: ${fileRec.fileName}${fileRec.fileSize && fileRec.fileSize !== "undefined" ? ` (${fileRec.fileSize})` : ""}`
                              : `${selectedPlanningType === "annual" ? "वार्षिक नियोजन" : selectedPlanningType === "monthly" ? "मासिक नियोजन" : "प्रश्नपेढी"} पत्रक`}
                          </p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isFileAvailable && fileRec) {
                              handleViewFile({
                                ...fileRec,
                                subjectId: subjName || fileRec.subjectId || "मराठी",
                                planningType: selectedPlanningType,
                                category:
                                  selectedPlanningType === "question_bank"
                                    ? "question_bank"
                                    : selectedPlanningType === "monthly"
                                      ? "masik_niyojan"
                                      : "varshik_niyojan",
                              });
                            } else {
                              toast.error(`अद्याप ${subjName} ची फाईल उपलब्ध नाही.`);
                            }
                          }}
                          className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-95"
                        >
                          <Eye className="size-4 text-amber-300" />
                          {selectedPlanningType === "question_bank"
                            ? "VIEW QUESTION BANK (पहा)"
                            : selectedPlanningType === "monthly"
                              ? "VIEW MONTHLY (पहा)"
                              : "VIEW PDF"}
                        </button>

                        {/* Admin Upload / Replace Button */}
                        {mode === "admin" && (
                          <button
                            onClick={() => {
                              setSelectedSubject(subjName);
                              setUploadingSubject(subjName);
                              setUploadingType(selectedPlanningType);
                              setUploadingMedium(selectedMedium || "marathi");
                              setUploadModalOpen(true);
                            }}
                            className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm mt-1"
                          >
                            <Upload className="size-4" />
                            {isFileAvailable
                              ? `REPLACE ${subjName} ${selectedPlanningType === "question_bank" ? "QUESTION BANK" : "FILE"} (बदला)`
                              : `UPLOAD ${subjName} ${selectedPlanningType === "question_bank" ? "QUESTION BANK" : "FILE"} (अपलोड करा)`}
                          </button>
                        )}

                        {/* Admin Remove File Button */}
                        {isFileAvailable && fileRec && mode === "admin" && (
                          <button
                            type="button"
                            disabled={deletingFileId === (fileRec.id || (fileRec as any).docId)}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteFile({
                                ...fileRec,
                                subjectId: subjName,
                                classId: selectedClass,
                                mediumId: selectedMedium || "marathi",
                                planningType: selectedPlanningType,
                              });
                            }}
                            className="w-full py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-rose-200 mt-1.5 active:scale-95 disabled:opacity-50"
                            title="ही फाईल कायमस्वरूपी हटवा (Remove File)"
                          >
                            {deletingFileId === (fileRec.id || (fileRec as any).docId) ? (
                              <Loader2 className="size-3.5 animate-spin text-rose-600" />
                            ) : (
                              <Trash2 className="size-3.5 text-rose-600" />
                            )}
                            <span>REMOVE FILE (फाईल हटवा)</span>
                          </button>
                        )}

                        {/* Admin Remove Subject Button */}
                        {mode === "admin" && (
                          <button
                            type="button"
                            onClick={(e) => handleDeleteSubject(e, subjName)}
                            className="w-full py-2 px-3 rounded-xl bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-700 text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-slate-200 hover:border-rose-200 mt-1.5 active:scale-95"
                            title="हा विषय यादीतून हटवा (Remove Subject)"
                          >
                            <Trash2 className="size-3.5 text-rose-600" />
                            <span>REMOVE SUBJECT (विषय हटवा)</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* ADD NEW SUBJECT CARD (ADMIN ONLY) */}
                {mode === "admin" && (
                  <button
                    onClick={() => setIsAddSubjectOpen(true)}
                    className="p-6 rounded-[2rem] border-2 border-dashed border-indigo-300 bg-indigo-50/50 hover:bg-indigo-100/60 hover:border-indigo-500 text-indigo-700 transition-all duration-300 cursor-pointer flex flex-col justify-center items-center text-center gap-3 group hover:shadow-md"
                  >
                    <div className="size-12 rounded-2xl bg-indigo-100 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white flex items-center justify-center font-bold transition-colors">
                      <Plus className="size-6" />
                    </div>
                    <div>
                      <h4 className="font-black text-base text-indigo-900">+ नवीन विषय जोडा</h4>
                      <p className="text-[11px] font-bold text-indigo-600/80">
                        Add Custom Subject (Admin Only)
                      </p>
                    </div>
                  </button>
                )}
              </div>

              <div className="flex justify-center pt-4">
                <button
                  onClick={() => setStep("type")}
                  className="px-6 py-2.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  <ChevronLeft className="size-4" /> मागे जा (Back to Planning Type)
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* UPLOAD FILE MODAL (Steps 10, 11, 12 in flowchart) */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-100 text-left space-y-6"
          >
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                  <Upload className="size-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    Upload Planning File / फाईल अपलोड
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    {uploadingType === "annual"
                      ? "वार्षिक नियोजन"
                      : uploadingType === "monthly"
                        ? "मासिक नियोजन"
                        : "प्रश्नपेढी"}{" "}
                    | {CLASS_OPTIONS.find((c) => c.id === selectedClass)?.mr || selectedClass} | {uploadingMedium === "semi" ? "सेमी-इंग्रजी" : "मराठी माध्यम"}
                    {uploadingType === "monthly" && (
                      <span className="font-black text-indigo-700 ml-1">
                        | विषय: {uploadingSubject || selectedSubject || "मराठी"}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setUploadModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Subject Specific Banner for Monthly Planning */}
            {uploadingType === "monthly" && (
              <div className="p-3 bg-gradient-to-r from-indigo-50 to-teal-50 border border-indigo-200 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BookOpen className="size-4 text-indigo-600 shrink-0" />
                  <span className="text-xs font-black text-indigo-950">
                    विषय: <span className="text-indigo-700 underline">{uploadingSubject || selectedSubject || "मराठी"}</span>
                  </span>
                </div>
                <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                  फक्त हाच विषय (Specific Subject Only)
                </span>
              </div>
            )}

            {/* Medium Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black uppercase text-slate-700 tracking-wider">
                माध्यम निवडा (Choose Medium):
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setUploadingMedium("marathi")}
                  className={`py-2 px-3 rounded-xl text-xs font-black border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    uploadingMedium === "marathi"
                      ? "bg-amber-500 text-white border-amber-600 shadow-sm"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  मराठी माध्यम
                </button>
                <button
                  type="button"
                  onClick={() => setUploadingMedium("semi")}
                  className={`py-2 px-3 rounded-xl text-xs font-black border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    uploadingMedium === "semi"
                      ? "bg-teal-600 text-white border-teal-700 shadow-sm"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  सेमी-इंग्रजी माध्यम
                </button>
              </div>
            </div>



            {/* Dropzone File Input */}
            <div className="space-y-4">
              <label className="block text-xs font-black uppercase text-slate-700 tracking-wider">
                Select File (फाईल निवडा):
              </label>

              <div className="border-2 border-dashed border-indigo-200 hover:border-indigo-500 rounded-3xl p-6 text-center bg-indigo-50/40 hover:bg-indigo-50 transition-all cursor-pointer relative group">
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={handleFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10"
                />

                <div className="size-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                  <FileCheck className="size-6" />
                </div>

                {selectedFile ? (
                  <div className="space-y-1">
                    <p className="text-sm font-black text-indigo-900">{selectedFile.name}</p>
                    <p className="text-xs text-slate-500">
                      आकार: {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-sm font-bold text-slate-700">
                      इथे फाईल drag करा किंवा कॉम्प्युटरवरून निवडा
                    </p>
                    <p className="text-[11px] text-indigo-600 font-bold">
                      PDF, Word (.docx) किंवा Excel (.xlsx) फाईल (कमाल २०MB)
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Progress Bar & Compression Indicator */}
            {uploading && (
              <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-indigo-900">
                  <span className="flex items-center gap-1.5">
                    {compressing ? (
                      <>
                        <Sparkles className="size-4 text-amber-500 animate-bounce" />
                        <span>⚡ PDF कॉम्प्रेस व कॉम्पॅक्ट होत आहे...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="size-4 text-indigo-600 animate-spin" />
                        <span>अपलोड प्रगती (Uploading): {uploadProgress}%</span>
                      </>
                    )}
                  </span>
                  <span className="font-extrabold">{compressing ? "25%" : `${uploadProgress}%`}</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                  <div
                    className="bg-indigo-600 h-2.5 rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${compressing ? 25 : uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="px-5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                रद्द करा (Cancel)
              </button>

              <button
                type="button"
                disabled={!selectedFile || uploading}
                onClick={handleSaveFileUpload}
                className="px-6 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition-all cursor-pointer shadow-lg shadow-indigo-200 disabled:opacity-50 flex items-center gap-2"
              >
                {uploading ? (
                  <>
                    <RefreshCw className="size-4 animate-spin" />
                    अपलोड होत आहे...
                  </>
                ) : (
                  <>
                    <Upload className="size-4" />
                    SUBMIT & SAVE (जतन करा)
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* VIEW FILE PREVIEW MODAL */}
      {viewModalFile && (
        <div className="fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 pt-16 sm:pt-20">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`bg-white rounded-2xl sm:rounded-3xl w-full flex flex-col shadow-2xl overflow-hidden border border-slate-700/50 transition-all duration-300 ${isPdfFullscreen
              ? "h-full max-w-none max-h-none rounded-xl sm:rounded-2xl"
              : "max-w-5xl h-[82vh] max-h-[85vh] mt-10"
              }`}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-slate-900 text-white flex items-center justify-between shrink-0 border-b border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-9 rounded-xl bg-white/10 flex items-center justify-center text-amber-400 font-bold shrink-0">
                  <Eye className="size-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black tracking-tight">
                    {(() => {
                      const recAny = viewModalFile as any;
                      const pType = (recAny?.planningType || recAny?.category || selectedPlanningType || "").toLowerCase();
                      const titleStr = (recAny?.title || recAny?.name || recAny?.fileName || "").toLowerCase();

                      if (pType === "annual" || pType === "varshik" || titleStr.includes("वार्षिक") || titleStr.includes("annual")) {
                        return "वार्षिक नियोजन";
                      }
                      if (pType === "monthly" || pType === "masik" || titleStr.includes("मासिक") || titleStr.includes("monthly")) {
                        return "मासिक नियोजन";
                      }
                      if (pType === "question_bank" || pType === "prashnapedhi" || titleStr.includes("प्रश्नपेढी") || titleStr.includes("question")) {
                        return "प्रश्नपेढी";
                      }

                      return selectedPlanningType === "annual" ? "वार्षिक नियोजन" : selectedPlanningType === "monthly" ? "मासिक नियोजन" : "प्रश्नपेढी";
                    })()}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
                {/* Admin Delete File Button in Preview */}
                {mode === "admin" && viewModalFile && (
                  <button
                    type="button"
                    disabled={deletingFileId === viewModalFile.id}
                    onClick={() => handleDeleteFile(viewModalFile)}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 border border-rose-400/40 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    title="ही फाईल कायमस्वरूपी हटवा (Remove this file)"
                  >
                    {deletingFileId === viewModalFile.id ? (
                      <Loader2 className="size-3.5 animate-spin text-rose-300" />
                    ) : (
                      <Trash2 className="size-3.5 text-rose-300" />
                    )}
                    <span>हटवा (Delete File)</span>
                  </button>
                )}

                {/* CLOSE */}
                <button
                  onClick={() => {
                    setViewModalFile(null);
                    setIsAnnotating(false);
                  }}
                  className="p-2 rounded-xl text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Modal Preview Body */}
            <div className="flex-1 p-1 sm:p-4 overflow-hidden bg-slate-950/80 flex flex-col items-center justify-center relative">
              <div className="w-full h-full min-h-0 flex-1 relative rounded-xl sm:rounded-2xl overflow-y-auto bg-white shadow-2xl flex flex-col p-1.5 sm:p-4">
                {viewModalFile && (
                  <PlanningTableRenderer
                    record={viewModalFile as any}
                    fileUrl={viewModalFile.fileUrl}
                    mode={mode}
                    selectedSubject={viewModalFile.subjectId || selectedSubject || "मराठी"}
                    onDelete={() => handleDeleteFile(viewModalFile)}
                  />
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* ADD CUSTOM SUBJECT MODAL */}
      {isAddSubjectOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl bg-indigo-100 text-indigo-600">
                  <Plus className="size-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">नवीन विषय जोडा</h3>
                  <p className="text-xs font-semibold text-slate-500">
                    इयत्ता {selectedClass} ({selectedMedium === "semi" ? "सेमी-इंग्रजी" : "मराठी"})
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsAddSubjectOpen(false);
                  setNewSubjectName("");
                }}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                विषयाचे नाव (Subject Name): <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="उदा. संगणक / Computer / चित्रकला"
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-semibold text-slate-800"
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAddSubject();
                }}
                autoFocus
              />
              <p className="text-[11px] text-slate-400 font-medium">
                * जोडलेला विषय या इयत्ता आणि माध्यमासाठी सेव्ह होईल व सर्वांना दिसेल.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => {
                  setIsAddSubjectOpen(false);
                  setNewSubjectName("");
                }}
                className="px-5 py-2.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-bold transition-all cursor-pointer"
              >
                रद्द करा (Cancel)
              </button>
              <button
                onClick={handleAddSubject}
                disabled={isSavingSubject}
                className="px-6 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                {isSavingSubject ? (
                  <RefreshCw className="size-4 animate-spin" />
                ) : (
                  <Plus className="size-4" />
                )}
                <span>विषय जोडा (Add Subject)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ARRANGE SUBJECTS SEQUENCE MODAL (ADMIN ONLY) */}
      {isReorderModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in duration-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-2xl bg-amber-100 text-amber-700">
                  <ArrowUpDown className="size-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">विषयांचा क्रम लावा (Arrange Sequence)</h3>
                  <p className="text-xs font-semibold text-slate-500">
                    इयत्ता {selectedClass} ({selectedMedium === "semi" ? "सेमी-इंग्रजी" : "मराठी"}) - {availableSubjects.length} विषय
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsReorderModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 flex-1 pr-1">
              {availableSubjects.map((subj: string, idx: number) => (
                <div
                  key={`${subj}-${idx}`}
                  className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200 hover:border-indigo-300 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="size-7 rounded-xl bg-slate-200 text-slate-700 text-xs font-black flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{subj}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => handleMoveSubject(e, idx, "up")}
                      className="p-2 rounded-xl bg-white text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 border border-slate-200 disabled:opacity-30 disabled:hover:bg-white disabled:hover:text-slate-700 transition-colors cursor-pointer"
                      title="वर हलवा (Move Up)"
                    >
                      <ChevronUp className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === availableSubjects.length - 1}
                      onClick={(e) => handleMoveSubject(e, idx, "down")}
                      className="p-2 rounded-xl bg-white text-slate-700 hover:bg-indigo-50 hover:text-indigo-600 border border-slate-200 disabled:opacity-30 disabled:hover:bg-white disabled:hover:text-slate-700 transition-colors cursor-pointer"
                      title="खाली हलवा (Move Down)"
                    >
                      <ChevronDown className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteSubject(e, subj)}
                      className="p-2 rounded-xl bg-white text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer ml-1"
                      title="विषय हटवा (Remove Subject)"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={handleResetDefaultSubjects}
                className="px-4 py-2.5 rounded-2xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 text-xs font-bold transition-all cursor-pointer"
              >
                मूळ क्रम पूर्ववत करा (Reset)
              </button>
              <button
                type="button"
                onClick={() => setIsReorderModalOpen(false)}
                className="px-6 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition-all cursor-pointer shadow-md"
              >
                पूर्ण झाले (Done)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ALL UPLOADED FILES MANAGEMENT MODAL (ADMIN ONLY) */}
      {showAllFilesModal && (
        <div className="fixed inset-0 z-[110] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl w-full max-w-5xl h-[90vh] max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200"
          >
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-950 text-white flex items-center justify-between shrink-0 border-b border-indigo-900/50">
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-2xl bg-amber-400/20 border border-amber-400/30 text-amber-300 flex items-center justify-center font-bold">
                  <FolderOpen className="size-6" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight flex items-center gap-2">
                    <span>सर्व अपलोड केलेल्या फाईल्स व्यवस्थापन</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold border border-amber-400/30">
                      {allUploadedFilesList.length} फाईल्स
                    </span>
                  </h3>
                  <p className="text-xs text-slate-300 font-medium">
                    वार्षिक नियोजन, मासिक नियोजन आणि प्रश्नपेढीच्या सर्व फाईल्स व्यवस्थापित करा व हटवा.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowAllFilesModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <X className="size-6" />
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0">
              {/* Search */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
                <input
                  type="text"
                  value={allFilesSearchQuery}
                  onChange={(e) => setAllFilesSearchQuery(e.target.value)}
                  placeholder="इयत्ता, विषय किंवा फाईलचे नाव शोधा..."
                  className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Medium Filter Tabs */}
              <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-xl shrink-0 overflow-x-auto">
                {[
                  { id: "all", label: "सर्व माध्यम" },
                  { id: "marathi", label: "मराठी" },
                  { id: "semi", label: "सेमी" },
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setAllFilesMediumFilter(m.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      allFilesMediumFilter === m.id
                        ? "bg-white text-indigo-950 shadow-xs font-black"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Type Filter Tabs */}
              <div className="flex items-center gap-1 bg-slate-200/70 p-1 rounded-xl shrink-0 overflow-x-auto">
                {[
                  { id: "all", label: "सर्व प्रकार" },
                  { id: "annual", label: "वार्षिक" },
                  { id: "monthly", label: "मासिक" },
                  { id: "question_bank", label: "प्रश्नपेढी" },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setAllFilesTypeFilter(t.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                      allFilesTypeFilter === t.id
                        ? "bg-white text-indigo-950 shadow-xs font-black"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Class Filter Dropdown */}
              <select
                value={allFilesClassFilter}
                onChange={(e) => setAllFilesClassFilter(e.target.value)}
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 shrink-0 cursor-pointer"
              >
                <option value="all">सर्व इयत्ता (All Classes)</option>
                {CLASS_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.mr}
                  </option>
                ))}
              </select>
            </div>

            {/* Files List / Table Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
              {filteredUploadedFiles.length === 0 ? (
                <div className="flex flex-col items-center justify-center p-12 text-center space-y-3 text-slate-400">
                  <FolderOpen className="size-12 text-slate-300 stroke-1" />
                  <p className="text-sm font-bold text-slate-600">कोणतीही फाईल आढळली नाही.</p>
                  <p className="text-xs text-slate-400 max-w-sm">
                    शोधानुसार किंवा फिल्टरनुसार फाईल्स उपलब्ध नाहीत.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {filteredUploadedFiles.map((file) => {
                    const classLabel = CLASS_OPTIONS.find((c) => c.id === file.classId)?.mr || `इयत्ता ${file.classId}`;
                    const recMed = detectRecordMedium(file);
                    const medLabel = recMed === "semi" ? "सेमी-इंग्रजी" : "मराठी माध्यम";
                    const isDeleting = deletingFileId === file.id;

                    const typeBadgeColor =
                      file.planningType === "annual"
                        ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                        : file.planningType === "monthly"
                          ? "bg-teal-50 text-teal-700 border-teal-200"
                          : "bg-purple-50 text-purple-700 border-purple-200";

                    const typeLabel =
                      file.planningType === "annual"
                        ? "वार्षिक नियोजन"
                        : file.planningType === "monthly"
                          ? "मासिक नियोजन"
                          : "प्रश्नपेढी";

                    return (
                      <div
                        key={file.id}
                        className="bg-white border border-slate-200 hover:border-indigo-300 rounded-2xl p-4 shadow-xs hover:shadow-md transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                      >
                        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                          <div className="size-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 font-bold">
                            <FileText className="size-5 text-indigo-600" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${typeBadgeColor}`}>
                                {typeLabel}
                              </span>
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${recMed === "semi" ? "bg-teal-50 text-teal-800 border-teal-300" : "bg-amber-50 text-amber-800 border-amber-300"}`}>
                                {medLabel}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-700 border border-slate-200">
                                {classLabel}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
                                विषय: {file.subjectId === "all" ? "सर्व विषय (All)" : file.subjectId}
                              </span>
                            </div>
                            <h4 className="text-xs sm:text-sm font-black text-slate-900 truncate" title={file.fileName}>
                              {file.fileName}
                            </h4>
                            <p className="text-[10px] text-slate-400 font-semibold">
                              साईझ: {file.fileSize || "—"} | अपलोड दिनांक: {file.uploadedAt ? new Date(file.uploadedAt).toLocaleDateString("mr-IN") : "—"}
                            </p>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              handleViewFile(file);
                            }}
                            className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-black rounded-xl transition-all flex items-center gap-1 cursor-pointer border border-indigo-200"
                            title="ही फाईल पहा (View File)"
                          >
                            <Eye className="size-3.5" />
                            <span>पहा (View)</span>
                          </button>

                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDeleteFile(file)}
                            className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-black rounded-xl transition-all flex items-center gap-1 cursor-pointer border border-rose-200 disabled:opacity-50"
                            title="ही फाईल कायमस्वरूपी हटवा (Remove File)"
                          >
                            {isDeleting ? (
                              <Loader2 className="size-3.5 animate-spin text-rose-600" />
                            ) : (
                              <Trash2 className="size-3.5 text-rose-600" />
                            )}
                            <span>हटवा (Remove)</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs font-bold text-slate-600 shrink-0">
              <span>
                एकूण <strong>{filteredUploadedFiles.length}</strong> फाईल्स सापडल्या (एकूण उपलब्ध: {allUploadedFilesList.length})
              </span>
              <button
                type="button"
                onClick={() => setShowAllFilesModal(false)}
                className="px-5 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer transition-colors"
              >
                बंद करा (Close)
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* LIVE SITE DOCUMENT EDITOR MODAL */}
      {isTableEditorOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 pt-16 sm:pt-20">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl w-full max-w-[95vw] h-[84vh] max-h-[86vh] mt-10 flex flex-col shadow-2xl overflow-hidden border border-slate-200"
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-indigo-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between gap-3 shrink-0 border-b border-indigo-800/50">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-2xl bg-amber-400/20 border border-amber-400/30 text-amber-300 flex items-center justify-center font-bold">
                  <Edit3 className="size-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black tracking-tight">
                    वार्षिक नियोजन एडिट करा
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  onClick={handleSaveTableDataOnly}
                  disabled={isSavingTableData}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black flex items-center gap-2 transition-all cursor-pointer shadow-md disabled:opacity-50"
                >
                  {isSavingTableData ? (
                    <>
                      <RefreshCw className="size-4 animate-spin" /> जतन होत आहे...
                    </>
                  ) : (
                    <>
                      <Save className="size-4" /> जतन करा (Save)
                    </>
                  )}
                </button>

                <button
                  onClick={() => setIsTableEditorOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="size-5" />
                </button>
              </div>
            </div>

            {/* Table Body & Direct Cell Text Editors */}
            <div className="flex-1 p-3 sm:p-5 overflow-y-auto bg-slate-100 flex flex-col gap-4">
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 text-xs text-amber-900 font-medium flex items-center gap-2.5 shadow-xs">
                <Sparkles className="size-4 text-amber-600 shrink-0" />
                <span>
                  तक्त्यामधील कोणत्याही चौकटीत (महिना, तासिका, घटक विवरण, अध्ययन निष्पत्ती) थेट क्लिक करून माहिती वेबसाईटवर ऑनलाईन टाईप/संपादित करा. बदल पूर्ण झाल्यावर <b>"बदलांसह PDF डाऊनलोड करा"</b> वर क्लिक करा.
                </span>
              </div>

              {/* ═══ RAW EXCEL STRUCTURE EDITOR ═══ */}
              {rawEditorHeaders.length > 0 && !rawEditorHeaders.some((h) => isPdfNoiseLine(h)) && rawEditorRows.some((r) => !isPdfNoiseLine(r)) ? (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-sm bg-white flex-1">
                  <table className="w-full text-left border-collapse table-fixed min-w-[750px]">
                    <thead>
                      <tr className="bg-slate-200 text-slate-950 text-xs font-black border-b-2 border-slate-400">
                        {rawEditorHeaders.map((h, hi) => {
                          const style = getRawColumnWidthStyle(h, hi, rawEditorHeaders.length);
                          return (
                            <th key={hi} className="p-2 border-r border-slate-300 bg-slate-200 text-slate-950 font-black text-center text-xs" style={style}>
                              {getCleanHeaderName(h)}
                            </th>
                          );
                        })}
                        <th className="p-2 w-12 text-center bg-slate-200 text-slate-950 font-black text-xs">कृती</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {rawEditorRows.map((row, ri) => {
                        const numCols = rawEditorHeaders.length;
                        const rowType = detectRowType(row);

                        if (rowType === "signature") {
                          const leftTxt = row.find((c) => c && (c.includes("शिक्षक") || c.includes("वर्ग"))) || "विषय / वर्ग शिक्षक";
                          const rightTxt = row.find((c) => c && c.includes("मुख्याध्यापक")) || "मुख्याध्यापक";
                          const halfCols = Math.ceil(numCols / 2);
                          const remCols = numCols - halfCols;
                          return (
                            <tr key={ri} className="bg-amber-100/90 font-black border-t-2 border-b-2 border-amber-300">
                              <td colSpan={halfCols} className="p-2.5 text-left font-black text-xs text-amber-950 border-r border-amber-200">
                                <input
                                  type="text"
                                  value={leftTxt}
                                  onChange={(e) => {
                                    setRawEditorRows((prev) => {
                                      const updated = prev.map((r, idx) => idx === ri ? [...r] : r);
                                      updated[ri][0] = e.target.value;
                                      return updated;
                                    });
                                  }}
                                  className="w-full px-2 py-1 bg-amber-50 border border-amber-300 rounded font-black text-amber-950"
                                />
                              </td>
                              <td colSpan={remCols + 1} className="p-2.5 text-right font-black text-xs text-amber-950">
                                <input
                                  type="text"
                                  value={rightTxt}
                                  onChange={(e) => {
                                    setRawEditorRows((prev) => {
                                      const updated = prev.map((r, idx) => idx === ri ? [...r] : r);
                                      const lastIdx = numCols - 1;
                                      updated[ri][lastIdx] = e.target.value;
                                      return updated;
                                    });
                                  }}
                                  className="w-full px-2 py-1 bg-amber-50 border border-amber-300 rounded font-black text-amber-950 text-right"
                                />
                              </td>
                            </tr>
                          );
                        }

                        if (rowType === "title") {
                          const titleTxt = row.find((c) => c && c.trim() !== "") || "अभ्यासक्रमाचे मासिक व घटक नियोजन";
                          return (
                            <tr key={ri} className="bg-amber-100 font-bold border-b border-amber-200">
                              <td colSpan={numCols + 1} className="p-2 text-center align-middle">
                                <input
                                  type="text"
                                  value={titleTxt}
                                  onChange={(e) => {
                                    setRawEditorRows((prev) => {
                                      const updated = prev.map((r, idx) => idx === ri ? [...r] : r);
                                      const targetIdx = row.findIndex((c) => c && c.trim() !== "") >= 0 ? row.findIndex((c) => c && c.trim() !== "") : 0;
                                      updated[ri][targetIdx] = e.target.value;
                                      return updated;
                                    });
                                  }}
                                  className="w-full px-2 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 font-black text-xs text-center focus:ring-2 focus:ring-amber-500"
                                />
                              </td>
                            </tr>
                          );
                        }

                        if (rowType === "meta") {
                          const nonEmpties = row.filter((c) => c && c.trim() !== "");
                          const leftTxt = nonEmpties[0] || "";
                          const rightTxt = nonEmpties[1] || "";
                          const halfCols = Math.ceil(numCols / 2);
                          const remCols = numCols - halfCols;
                          return (
                            <tr key={ri} className="bg-amber-50/80 font-bold border-b border-amber-200">
                              <td colSpan={halfCols} className="p-2 text-left align-middle">
                                <input
                                  type="text"
                                  value={leftTxt}
                                  onChange={(e) => {
                                    setRawEditorRows((prev) => {
                                      const updated = prev.map((r, idx) => idx === ri ? [...r] : r);
                                      updated[ri][0] = e.target.value;
                                      return updated;
                                    });
                                  }}
                                  className="w-full px-2 py-1 rounded border border-amber-200 bg-white font-bold text-xs"
                                />
                              </td>
                              <td colSpan={remCols + 1} className="p-2 text-right align-middle">
                                <input
                                  type="text"
                                  value={rightTxt}
                                  onChange={(e) => {
                                    setRawEditorRows((prev) => {
                                      const updated = prev.map((r, idx) => idx === ri ? [...r] : r);
                                      const targetIdx = numCols - 1;
                                      updated[ri][targetIdx] = e.target.value;
                                      return updated;
                                    });
                                  }}
                                  className="w-full px-2 py-1 rounded border border-amber-200 bg-white font-bold text-xs text-right"
                                />
                              </td>
                            </tr>
                          );
                        }

                        if (rowType === "header_repeat") {
                          return (
                            <tr key={ri} className="bg-amber-200/90 font-black border-b-2 border-amber-400">
                              {rawEditorHeaders.map((h, ci) => {
                                const style = getRawColumnWidthStyle(h, ci, numCols);
                                return (
                                  <th key={ci} className="p-2 border-r border-amber-300 text-center text-xs font-black text-amber-950 bg-amber-200" style={style}>
                                    {getCleanHeaderName(h)}
                                  </th>
                                );
                              })}
                              <td className="p-1 text-center bg-amber-200"></td>
                            </tr>
                          );
                        }

                        return (
                          <tr key={ri} className="border-b border-slate-100 hover:bg-slate-50/90 transition-colors">
                            {rawEditorHeaders.map((h, ci) => {
                              const style = getRawColumnWidthStyle(h, ci, numCols);
                              const val = cleanCellContent(row[ci] ?? "");
                              const dynRows = getDynamicRows(val, false);
                              return (
                                <td key={ci} className="p-1 border-r border-slate-100 align-top" style={style}>
                                  <textarea
                                    rows={dynRows}
                                    value={val}
                                    onChange={(e) => {
                                      setRawEditorRows((prev) => {
                                        const updated = prev.map((r, idx) => idx === ri ? [...r] : r);
                                        updated[ri][ci] = e.target.value;
                                        return updated;
                                      });
                                    }}
                                    className="w-full px-1.5 py-1.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-xs overflow-hidden resize-none leading-relaxed text-slate-900 font-medium bg-white"
                                  />
                                </td>
                              );
                            })}
                            <td className="p-1 text-center align-middle">
                              <button
                                type="button"
                                onClick={() => setRawEditorRows((prev) => prev.filter((_, idx) => idx !== ri))}
                                className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                                title="ओळ हटवा (Delete Row)"
                              >
                                <Trash2 className="size-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-sm bg-white flex-1">
                  <table className="w-full text-left border-collapse min-w-[850px] table-fixed">
                    <thead>
                      <tr className="bg-slate-900 text-white text-xs font-black uppercase tracking-wider">
                        <th className="p-2.5 w-[7%] text-center border-r border-slate-800">महिना</th>
                        {(selectedPlanningType === "annual" || selectedSubject === "सर्व विषय" || selectedSubject === "all") && (
                          <th className="p-2.5 w-[10%] text-center border-r border-slate-800">विषय (Subject)</th>
                        )}
                        <th className="p-2.5 w-[5%] text-center border-r border-slate-800">आठवडा</th>
                        <th className="p-2.5 w-[7%] text-center border-r border-slate-800">कामाचे दिवस</th>
                        <th className="p-2.5 w-[7%] text-center border-r border-slate-800">प्राप्त तासिका</th>
                        <th className="p-2.5 w-[42%] border-r border-slate-800">पाठ / घटक</th>
                        <th className="p-2.5 w-[22%] border-r border-slate-800">अध्ययन निष्पत्ती</th>
                        <th className="p-2.5 w-12 text-center">कृती</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs">
                      {tableRows.map((row) => (
                        <tr key={row.id} className="hover:bg-slate-50/90 transition-colors">
                          <td className="p-1.5 border-r border-slate-200">
                            <input
                              type="text"
                              value={row.month}
                              onChange={(e) => handleUpdateTableRow(row.id, "month", e.target.value)}
                              className="w-full px-1.5 py-1 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 font-bold text-slate-800 text-center text-xs"
                            />
                          </td>
                          {(selectedPlanningType === "annual" || selectedSubject === "सर्व विषय" || selectedSubject === "all") && (
                            <td className="p-1.5 border-r border-slate-200">
                              <input
                                type="text"
                                value={row.subject || "मराठी"}
                                onChange={(e) => handleUpdateTableRow(row.id, "subject", e.target.value)}
                                className="w-full px-1.5 py-1 rounded-lg border border-indigo-200 bg-indigo-50/50 focus:ring-2 focus:ring-indigo-500 font-black text-indigo-900 text-center text-xs"
                              />
                            </td>
                          )}
                          <td className="p-1.5 border-r border-slate-200">
                            <input
                              type="text"
                              value={row.weeks}
                              onChange={(e) => handleUpdateTableRow(row.id, "weeks", e.target.value)}
                              className="w-full px-1.5 py-1 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-slate-800 text-center text-xs font-semibold"
                            />
                          </td>
                          <td className="p-1.5 border-r border-slate-200">
                            <input
                              type="text"
                              value={row.workingDays}
                              onChange={(e) => handleUpdateTableRow(row.id, "workingDays", e.target.value)}
                              className="w-full px-1.5 py-1 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-slate-800 text-center text-xs font-semibold"
                            />
                          </td>
                          <td className="p-1.5 border-r border-slate-200">
                            <input
                              type="text"
                              value={row.periods}
                              onChange={(e) => handleUpdateTableRow(row.id, "periods", e.target.value)}
                              className="w-full px-1.5 py-1 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-slate-800 text-center text-xs font-semibold"
                            />
                          </td>
                          <td className="p-1.5 border-r border-slate-200">
                            <textarea
                              rows={getDynamicRows(row.topics, false)}
                              value={row.topics}
                              onChange={(e) => handleUpdateTableRow(row.id, "topics", e.target.value)}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-slate-900 font-medium text-xs overflow-hidden resize-none leading-relaxed"
                            />
                          </td>
                          <td className="p-1.5 border-r border-slate-200">
                            <textarea
                              rows={getDynamicRows(row.outcomes, false)}
                              value={cleanCellContent(row.outcomes)}
                              onChange={(e) => handleUpdateTableRow(row.id, "outcomes", e.target.value)}
                              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 text-slate-900 font-medium text-xs overflow-hidden resize-none leading-relaxed"
                            />
                          </td>
                          <td className="p-1 text-center">
                            <button
                              onClick={() => handleRemoveTableRow(row.id)}
                              title="ओळ हटवा"
                              className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex justify-between items-center pt-2">
                <button
                  type="button"
                  onClick={handleAddTableRow}
                  className="px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-black transition-all cursor-pointer border border-indigo-200 flex items-center gap-2 shadow-xs active:scale-95"
                >
                  <Plus className="size-4" /> नवीन ओळ जोडा (Add Row)
                </button>

                <button
                  onClick={handleSaveTableDataOnly}
                  disabled={isSavingTableData}
                  className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-black transition-all cursor-pointer shadow-md flex items-center gap-2 disabled:opacity-50"
                >
                  {isSavingTableData ? (
                    <>
                      <RefreshCw className="size-4 animate-spin" /> जतन होत आहे...
                    </>
                  ) : (
                    <>
                      <Save className="size-4" /> बदलांसह सेव्ह करा (Save & Close)
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* PRINTABLE HTML CONTAINER FOR PDF GENERATION */}
      <div
        id="printable-pdf-container"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "190mm",
          height: "auto",
          zIndex: -9999,
          display: "none",
          visibility: "hidden",
          opacity: 0,
          pointerEvents: "none",
          backgroundColor: "#ffffff",
          padding: 0,
          margin: 0,
        }}
      >
        <style>{`
          #printable-pdf-container table {
            width: 100% !important;
            table-layout: fixed !important;
            border-collapse: collapse !important;
            page-break-inside: auto !important;
          }
          #printable-pdf-container tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            break-inside: avoid-page !important;
          }
          #printable-pdf-container td, #printable-pdf-container th {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            break-inside: avoid-page !important;
            word-wrap: break-word !important;
            overflow-wrap: break-word !important;
          }
        `}</style>
        <div
          ref={printableTableRef}
          className="bg-white text-slate-950 font-sans shadow-none"
          style={{ width: "190mm", boxSizing: "border-box", padding: "0px", margin: "0px" }}
        >
          <div className="text-center border-b-2 border-slate-900 pb-3 mb-4 space-y-1.5" style={{ pageBreakInside: "avoid", breakInside: "avoid" }}>
            {/* School Header Info */}
            <div className="text-center pb-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-950 uppercase tracking-wide">
                {schoolProfile.schoolName || "जिल्हा परिषद प्राथमिक शाळा"}
              </h1>
              <div className="flex justify-center items-center gap-4 text-xs font-bold text-slate-900 pt-1">
                {schoolProfile.kendraName && <span><b className="font-extrabold text-slate-950">केंद्र :</b> <span className="font-extrabold text-slate-950">{schoolProfile.kendraName}</span></span>}
                {schoolProfile.talukaName && <span><b className="font-extrabold text-slate-950">तालुका :</b> <span className="font-extrabold text-slate-950">{schoolProfile.talukaName}</span></span>}
                {schoolProfile.districtName && <span><b className="font-extrabold text-slate-950">जिल्हा :</b> <span className="font-extrabold text-slate-950">{schoolProfile.districtName}</span></span>}
                {schoolProfile.udiseNumber && <span><b className="font-extrabold text-slate-950">UDISE क्र. :</b> <span className="font-mono font-extrabold text-slate-950">{schoolProfile.udiseNumber}</span></span>}
              </div>
            </div>

            <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-950 uppercase border-t border-slate-300 pt-2">
              इयत्ता : {selectedClass === "1st" ? "1ली" : selectedClass === "2nd" ? "2री" : selectedClass === "3rd" ? "3री" : selectedClass === "4th" ? "4थी" : selectedClass === "5th" ? "5वी" : selectedClass === "6th" ? "6वी" : selectedClass === "7th" ? "7वी" : selectedClass === "8th" ? "8वी" : selectedClass} {selectedPlanningType === "annual" ? "संपूर्ण वार्षिक नियोजन (सर्व विषय एकत्र)" : selectedPlanningType === "monthly" ? "मासिक नियोजन" : "वार्षिक नियोजन"} सन :- 2026-27
            </h2>
            <div className="flex justify-between items-center text-xs font-bold text-slate-800 pt-1.5 border-t border-slate-300">
              <span>विषय : {selectedPlanningType === "annual" ? "सर्व विषय (All Subjects)" : (selectedSubject || "मराठी")}</span>
              <span>माध्यम : {selectedMedium === "semi" ? "सेमी-इंग्रजी" : "मराठी"}</span>
              <span>सन : 2026-27</span>
            </div>
          </div>

          {/* Printable table: use raw Excel structure / htmlContent when available */}
          {editingFileRecord?.htmlContent || viewModalFile?.htmlContent ? (
            <div className="overflow-x-auto min-w-full">
              <div
                dangerouslySetInnerHTML={{
                  __html: editingFileRecord?.htmlContent || viewModalFile?.htmlContent || "",
                }}
              />
            </div>
          ) : rawEditorHeaders.length > 0 && !rawEditorHeaders.some((h) => isPdfNoiseLine(h)) && rawEditorRows.some((r) => !isPdfNoiseLine(r)) ? (
            <div className="overflow-x-auto border border-slate-800 rounded-xl mb-4 pb-1">
              <table className="w-full min-w-[850px] border-collapse border border-slate-800 text-xs table-fixed">
                <thead>
                  <tr className="bg-slate-200 text-slate-950 font-black border-b-2 border-slate-900" style={{ pageBreakInside: "avoid", breakInside: "avoid" }}>
                    {rawEditorHeaders.map((h, hi) => {
                      const style = getRawColumnWidthStyle(h, hi, rawEditorHeaders.length);
                      return (
                        <th key={hi} className="border border-slate-800 bg-slate-200 text-slate-950 font-black p-2 text-center text-xs" style={style}>
                          {getCleanHeaderName(h)}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {rawEditorRows.filter((r) => !isPdfNoiseLine(r)).map((row, ri) => {
                    const numCols = rawEditorHeaders.length;
                    const rowType = detectRowType(row);

                    if (rowType === "signature") {
                      const leftTxt = row.find((c) => c && (c.includes("शिक्षक") || c.includes("वर्ग"))) || "विषय / वर्ग शिक्षक";
                      const rightTxt = row.find((c) => c && c.includes("मुख्याध्यापक")) || "मुख्याध्यापक";
                      const halfCols = Math.ceil(numCols / 2);
                      const remCols = numCols - halfCols;
                      return (
                        <tr key={ri} className="bg-slate-100 font-black border-t-2 border-b-2 border-slate-800" style={{ pageBreakInside: "avoid", breakInside: "avoid" }}>
                          <td colSpan={halfCols} className="border border-slate-800 p-3 text-left font-black text-xs text-slate-950">
                            {leftTxt}
                          </td>
                          <td colSpan={remCols} className="border border-slate-800 p-3 text-right font-black text-xs text-slate-950">
                            {rightTxt}
                          </td>
                        </tr>
                      );
                    }

                    if (rowType === "title") {
                      const titleTxt = row.find((c) => c && c.trim() !== "") || "अभ्यासक्रमाचे मासिक व घटक नियोजन";
                      return (
                        <tr key={ri} className="bg-slate-200 font-black border-t-2 border-b-2 border-slate-800" style={{ pageBreakInside: "avoid", breakInside: "avoid" }}>
                          <td colSpan={numCols} className="border border-slate-800 p-2.5 text-center font-black text-xs text-slate-950 uppercase tracking-wide">
                            {titleTxt}
                          </td>
                        </tr>
                      );
                    }

                    if (rowType === "meta") {
                      const nonEmpties = row.filter((c) => c && c.trim() !== "");
                      const leftTxt = nonEmpties[0] || "";
                      const rightTxt = nonEmpties[1] || "";
                      const halfCols = Math.ceil(numCols / 2);
                      const remCols = numCols - halfCols;
                      return (
                        <tr key={ri} className="bg-slate-50 font-bold border-b border-slate-800" style={{ pageBreakInside: "avoid", breakInside: "avoid" }}>
                          <td colSpan={halfCols} className="border border-slate-800 p-2 text-left font-bold text-xs text-slate-950">
                            {leftTxt}
                          </td>
                          <td colSpan={remCols} className="border border-slate-800 p-2 text-right font-bold text-xs text-slate-950">
                            {rightTxt}
                          </td>
                        </tr>
                      );
                    }

                    if (rowType === "header_repeat") {
                      return (
                        <tr key={ri} className="bg-slate-200 font-black border-b-2 border-slate-800" style={{ pageBreakInside: "avoid", breakInside: "avoid" }}>
                          {rawEditorHeaders.map((h, ci) => {
                            const style = getRawColumnWidthStyle(h, ci, numCols);
                            return (
                              <th key={ci} className="border border-slate-800 p-2 text-center text-xs font-black text-slate-950 bg-slate-200" style={style}>
                                {getCleanHeaderName(h)}
                              </th>
                            );
                          })}
                        </tr>
                      );
                    }

                    return (
                      <tr
                        key={ri}
                        className="border-b border-slate-800"
                        style={{ pageBreakInside: "avoid", breakInside: "avoid" }}
                      >
                        {rawEditorHeaders.map((h, ci) => {
                          const style = getRawColumnWidthStyle(h, ci, numCols);
                          return (
                            <td
                              key={ci}
                              className="border border-slate-800 p-1.5 whitespace-pre-line break-words align-top text-slate-950 text-xs font-normal"
                              style={style}
                            >
                              {cleanCellContent(row[ci] ?? "")}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-800 rounded-xl mb-4 pb-1">
              <table className="w-full min-w-[850px] border-collapse border border-slate-800 text-xs table-fixed">
                <thead>
                  <tr className="bg-slate-200 text-slate-950 font-black border-b-2 border-slate-900 text-center" style={{ pageBreakInside: "avoid", breakInside: "avoid" }}>
                    <th className="border border-slate-800 p-1.5 text-center" style={{ width: selectedPlanningType === "annual" ? "7%" : "8%" }}>महिना</th>
                    {(selectedPlanningType === "annual" || selectedSubject === "सर्व विषय" || selectedSubject === "all") && (
                      <th className="border border-slate-800 p-1.5 text-center" style={{ width: "10%" }}>विषय</th>
                    )}
                    <th className="border border-slate-800 p-1.5 text-center" style={{ width: selectedPlanningType === "annual" ? "5%" : "6%" }}>आठवडा</th>
                    <th className="border border-slate-800 p-1.5 text-center" style={{ width: selectedPlanningType === "annual" ? "6%" : "7%" }}>कामाचे दिवस</th>
                    <th className="border border-slate-800 p-1.5 text-center" style={{ width: selectedPlanningType === "annual" ? "6%" : "7%" }}>प्राप्त तासिका</th>
                    <th className="border border-slate-800 p-1.5 text-left" style={{ width: selectedPlanningType === "annual" ? "42%" : "46%" }}>पाठ / घटक</th>
                    <th className="border border-slate-800 p-1.5 text-left" style={{ width: selectedPlanningType === "annual" ? "24%" : "26%" }}>अध्ययन निष्पत्ती</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((r) => (
                    <tr key={r.id} className="border-b border-slate-800" style={{ pageBreakInside: "avoid", breakInside: "avoid" }}>
                      <td className="border border-slate-800 p-1.5 text-center font-bold break-words">{r.month}</td>
                      {(selectedPlanningType === "annual" || selectedSubject === "सर्व विषय" || selectedSubject === "all") && (
                        <td className="border border-slate-800 p-1.5 text-center font-black text-slate-950 bg-slate-50 break-words">{r.subject || "सर्व विषय"}</td>
                      )}
                      <td className="border border-slate-800 p-1.5 text-center break-words">{r.weeks}</td>
                      <td className="border border-slate-800 p-1.5 text-center break-words">{r.workingDays}</td>
                      <td className="border border-slate-800 p-1.5 text-center break-words">{r.periods}</td>
                      <td className="border border-slate-800 p-1.5 whitespace-pre-line break-words font-medium text-left">{r.topics}</td>
                      <td className="border border-slate-800 p-1.5 whitespace-pre-line break-words text-left">{cleanCellContent(r.outcomes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-between items-center pt-6 mt-4 text-xs font-bold text-slate-900 border-t border-slate-300" style={{ pageBreakInside: "avoid", breakInside: "avoid" }}>
            <div>शिक्षक स्वाक्षरी: {schoolProfile.teacherName ? `${schoolProfile.teacherName}` : "___________________"}</div>
            <div>मुख्याध्यापक स्वाक्षरी: {schoolProfile.headMasterName ? `${schoolProfile.headMasterName}` : "___________________"}</div>
          </div>
        </div>
      </div>

      {/* 🏫 ONE-TIME SCHOOL & TEACHER INFORMATION FORM MODAL */}
      {showSchoolForm && (
        <div className="fixed inset-0 z-[250] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl space-y-6 border border-slate-100 animate-in fade-in zoom-in duration-200 text-left">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                  <School className="size-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-950">शाळा व शिक्षक माहिती (School Details)</h3>
                  <p className="text-xs font-semibold text-slate-500">
                    ही माहिती १ वेळा नोंदवा, प्लॅनिंग डाक्यूमेंटच्या पहिल्या पानावर व PDF वर आपोआप दिसेल.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSchoolForm(false)}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-black text-slate-800">
                  शाळेचे नाव (School Name): <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={schoolFormData.schoolName}
                  onChange={(e) => setSchoolFormData({ ...schoolFormData, schoolName: e.target.value })}
                  placeholder="उदा. जि. प. प्राथमिक शाळा..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500 bg-slate-50"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-800">केंद्र (Kendra / Center):</label>
                <input
                  type="text"
                  value={schoolFormData.kendraName}
                  onChange={(e) => setSchoolFormData({ ...schoolFormData, kendraName: e.target.value })}
                  placeholder="उदा. केंद्र नाव"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500 bg-slate-50"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-800">तालुका (Taluka):</label>
                <input
                  type="text"
                  value={schoolFormData.talukaName}
                  onChange={(e) => setSchoolFormData({ ...schoolFormData, talukaName: e.target.value })}
                  placeholder="उदा. तालुका नाव"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500 bg-slate-50"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-800">जिल्हा (District):</label>
                <input
                  type="text"
                  value={schoolFormData.districtName || ""}
                  onChange={(e) => setSchoolFormData({ ...schoolFormData, districtName: e.target.value })}
                  placeholder="उदा. जिल्हा नाव"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500 bg-slate-50"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-800">UDISE नंबर (UDISE Number):</label>
                <input
                  type="text"
                  value={schoolFormData.udiseNumber}
                  onChange={(e) => setSchoolFormData({ ...schoolFormData, udiseNumber: e.target.value })}
                  placeholder="उदा. 27350800701"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:ring-2 focus:ring-indigo-500 bg-slate-50"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-800">वर्ग शिक्षकाचे नाव (Class Teacher):</label>
                <input
                  type="text"
                  value={schoolFormData.teacherName}
                  onChange={(e) => setSchoolFormData({ ...schoolFormData, teacherName: e.target.value })}
                  placeholder="उदा. वर्ग शिक्षकाचे नाव"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500 bg-slate-50"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-black text-slate-800">मुख्याध्यापकाचे नाव (Headmaster Name):</label>
                <input
                  type="text"
                  value={schoolFormData.headMasterName}
                  onChange={(e) => setSchoolFormData({ ...schoolFormData, headMasterName: e.target.value })}
                  placeholder="उदा. मुख्याध्यापकाचे नाव"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold focus:ring-2 focus:ring-indigo-500 bg-slate-50"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowSchoolForm(false)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                रद्द करा (Cancel)
              </button>
              <button
                type="button"
                disabled={isSavingSchoolProfile}
                onClick={handleSaveSchoolProfile}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-all cursor-pointer shadow-md disabled:opacity-50 flex items-center gap-2"
              >
                {isSavingSchoolProfile ? (
                  <>
                    <RefreshCw className="size-4 animate-spin" /> जतन होत आहे...
                  </>
                ) : (
                  <>
                    <Save className="size-4" /> SUBMIT & SAVE (जतन करा)
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
