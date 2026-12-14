import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  Search,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { getAcademicYearOptions, getInitialAcademicYear } from "@/hpc/utils/academicYear";
import { getClassLabelMarathi } from "@/lib/studentPromotionService";
import {
  ImportExcelStudentsResult,
  ParsedExcelResult,
  ParsedExcelStudent,
  importExcelStudentsToFirestore,
  parseStudentsExcelFile,
} from "@/lib/studentExcelImportService";
// @ts-ignore
import { getTeacherId } from "@/lib/teacherIsolationHelper";

export interface ExcelStudentImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultClass?: string;
  defaultYear?: string;
  defaultMedium?: string;
  onImported?: (result: ImportExcelStudentsResult) => void;
}

export function ExcelStudentImportModal({
  isOpen,
  onClose,
  defaultClass = "1st",
  defaultYear,
  defaultMedium = "marathi",
  onImported,
}: ExcelStudentImportModalProps) {
  const { user, profile } = useAuth();
  const teacherId = getTeacherId(user, profile);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const yearOptions = useMemo(() => getAcademicYearOptions(), []);

  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [fileName, setFileName] = useState("");
  const [parsed, setParsed] = useState<ParsedExcelResult | null>(null);

  const [classFilter, setClassFilter] = useState<string>(defaultClass || "all");
  const [medium, setMedium] = useState<"marathi" | "semi">(
    defaultMedium.toLowerCase().includes("semi") ? "semi" : "marathi"
  );
  const [academicYear, setAcademicYear] = useState<string>(defaultYear || getInitialAcademicYear());
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "update">("skip");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (isOpen) {
      setParsed(null);
      setFileName("");
      setProgress(null);
      setSearchQuery("");
      setSelectedRows(new Set());
      setClassFilter(defaultClass || "all");
      setMedium(defaultMedium.toLowerCase().includes("semi") ? "semi" : "marathi");
      setAcademicYear(defaultYear || getInitialAcademicYear());
    }
  }, [isOpen, defaultClass, defaultYear, defaultMedium]);

  const classScopeRows = useMemo(() => {
    if (!parsed) return [];
    if (classFilter === "all") return parsed.rows;
    return parsed.rows.filter((r) => r.classId === classFilter);
  }, [parsed, classFilter]);

  const displayedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return classScopeRows;
    return classScopeRows.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.penNo.toLowerCase().includes(q) ||
        r.fatherName.toLowerCase().includes(q) ||
        r.saralId.toLowerCase().includes(q)
    );
  }, [classScopeRows, searchQuery]);

  // Auto-select all rows matching the active classFilter whenever filter or file changes
  useEffect(() => {
    if (!parsed) return;
    setSelectedRows(new Set(classScopeRows.map((r) => r.rowNumber)));
  }, [parsed, classFilter]);

  if (!isOpen) return null;

  const handleFileSelected = async (file?: File | null) => {
    if (!file) return;
    setParsing(true);
    setFileName(file.name);
    try {
      const result = await parseStudentsExcelFile(file, defaultClass);
      setParsed(result);

      if (result.detectedAcademicYear && /^\d{4}-\d{4}$/.test(result.detectedAcademicYear)) {
        setAcademicYear(result.detectedAcademicYear);
      }

      // If defaultClass exists in the Excel, select it; otherwise select all classes in Excel
      const availableClasses = Object.keys(result.classCounts);
      if (defaultClass && result.classCounts[defaultClass]) {
        setClassFilter(defaultClass);
      } else if (availableClasses.length === 1) {
        setClassFilter(availableClasses[0]);
      } else {
        setClassFilter("all");
      }

      toast.success(`Excel मधून ${result.rows.length} विद्यार्थी वाचले गेले!`);
    } catch (err: any) {
      console.error("Excel parse error:", err);
      toast.error(err?.message || "Excel फाईल वाचताना त्रुटी आली.");
      setParsed(null);
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const toggleRow = (rowNum: number) => {
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (next.has(rowNum)) next.delete(rowNum);
      else next.add(rowNum);
      return next;
    });
  };

  const toggleAllDisplayed = () => {
    const allChecked = displayedRows.length > 0 && displayedRows.every((r) => selectedRows.has(r.rowNumber));
    setSelectedRows((prev) => {
      const next = new Set(prev);
      if (allChecked) {
        displayedRows.forEach((r) => next.delete(r.rowNumber));
      } else {
        displayedRows.forEach((r) => next.add(r.rowNumber));
      }
      return next;
    });
  };

  const chosenStudents: ParsedExcelStudent[] = classScopeRows.filter((r) =>
    selectedRows.has(r.rowNumber)
  );

  const handleImport = async () => {
    if (chosenStudents.length === 0) {
      toast.error("कृपया आयात करण्यासाठी किमान एक विद्यार्थी निवडा.");
      return;
    }

    setImporting(true);
    setProgress({ done: 0, total: chosenStudents.length });
    try {
      const result = await importExcelStudentsToFirestore({
        students: chosenStudents,
        teacherId,
        academicYear,
        medium,
        duplicateMode,
        onProgress: (done, total) => setProgress({ done, total }),
      });

      const parts: string[] = [];
      if (result.addedCount > 0) parts.push(`${result.addedCount} नवीन जोडले`);
      if (result.updatedCount > 0) parts.push(`${result.updatedCount} अपडेट केले`);
      if (result.skippedCount > 0) parts.push(`${result.skippedCount} आधीचे वगळले`);

      toast.success(`Excel Import पूर्ण: ${parts.join(", ") || "पूर्ण"}!`);

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("hpc_students_promoted", { detail: result }));
      }
      onImported?.(result);
      onClose();
    } catch (err: any) {
      console.error("Import error:", err);
      toast.error("विद्यार्थी आयात करताना त्रुटी आली: " + (err?.message || ""));
    } finally {
      setImporting(false);
    }
  };

  const allYearChoices = Array.from(
    new Set([...yearOptions.map((y) => y.value), academicYear])
  ).sort();

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[2rem] border border-slate-200 shadow-2xl max-w-5xl w-full p-4 sm:p-7 max-h-[92vh] overflow-y-auto space-y-5 font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-cyan-700 text-white rounded-3xl p-5 sm:p-6 flex items-center justify-between gap-4 shadow-md">
          <div className="flex items-center gap-3.5">
            <div className="size-12 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="size-6 text-emerald-200" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black tracking-tight">
                Excel मधून विद्यार्थी आयात करा (UDISE+ / School Excel Import)
              </h2>
              <p className="text-xs text-emerald-100 font-medium mt-0.5">
                तुमची UDISE+ SDMS &quot;List of All Students&quot; किंवा वर्गनिहाय Excel फाईल अपलोड करा — CCE आणि HPC दोन्हीमध्ये विद्यार्थी आपोआप जोडले जातील.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer shrink-0"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Upload Zone */}
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files?.[0];
            void handleFileSelected(f);
          }}
          className="border-2 border-dashed border-emerald-300 hover:border-emerald-500 bg-emerald-50/40 hover:bg-emerald-50/80 rounded-3xl p-6 text-center cursor-pointer transition-all space-y-2"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
            className="hidden"
          />
          {parsing ? (
            <div className="flex items-center justify-center gap-2 text-emerald-700 font-black text-sm py-3">
              <Loader2 className="size-5 animate-spin" />
              <span>Excel फाईल तपासत आहे...</span>
            </div>
          ) : (
            <>
              <div className="size-12 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <Upload className="size-6" />
              </div>
              <div className="text-sm font-black text-slate-900">
                {fileName ? `निवडलेली फाईल: ${fileName}` : "येथे क्लिक करा किंवा Excel फाईल ड्रॅग करा (.xlsx, .xls)"}
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Class (I, II, III, IV...), Section, Name, Gender, Student PEN, State Code, Father/Mother Name, Social Category, BPL, CWSN, AADHAAR, APAAR ID आपोआप वाचले जातात.
              </p>
            </>
          )}
        </div>

        {/* Parsed Preview & Controls */}
        {parsed && (
          <div className="space-y-4">
            {/* Detected Metadata & Class Pills */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-black text-slate-800">
                  <Sparkles className="size-4 text-emerald-600" />
                  <span>शीट: {parsed.sheetName}</span>
                  <span>• एकूण विद्यार्थी: {parsed.rows.length}</span>
                  {parsed.detectedUdise && <span>• UDISE: {parsed.detectedUdise}</span>}
                </div>
                {parsed.skippedRowsCount > 0 && (
                  <span className="text-[11px] font-bold text-amber-700">
                    ({parsed.skippedRowsCount} रिकाम्या/अवैध ओळी वगळल्या)
                  </span>
                )}
              </div>

              {/* Class Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-black text-slate-500 uppercase">इयत्ता निवडा:</span>
                <button
                  type="button"
                  onClick={() => setClassFilter("all")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                    classFilter === "all"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  सर्व इयत्ता ({parsed.rows.length})
                </button>
                {Object.entries(parsed.classCounts)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([cls, count]) => (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => setClassFilter(cls)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${
                        classFilter === cls
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {getClassLabelMarathi(cls)} ({count})
                    </button>
                  ))}
              </div>
            </div>

            {/* Import Options */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">शैक्षणिक वर्ष</label>
                <select
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-800 outline-none"
                >
                  {allYearChoices.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">माध्यम (Medium)</label>
                <select
                  value={medium}
                  onChange={(e) => setMedium(e.target.value as "marathi" | "semi")}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-800 outline-none"
                >
                  <option value="marathi">मराठी माध्यम (Marathi)</option>
                  <option value="semi">सेमी इंग्रजी (Semi-English)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">आधीचे विद्यार्थी (Duplicates)</label>
                <select
                  value={duplicateMode}
                  onChange={(e) => setDuplicateMode(e.target.value as "skip" | "update")}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-800 outline-none"
                >
                  <option value="skip">आधीपासून असलेले वगळा (Skip)</option>
                  <option value="update">UDISE माहिती अपडेट करा (Update)</option>
                </select>
              </div>
            </div>

            {/* Preview Table */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-black text-slate-800">
                  <Users className="size-4 text-emerald-600" />
                  <span>
                    आयात करण्यासाठी निवडलेले: {chosenStudents.length} / {classScopeRows.length} विद्यार्थी
                  </span>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="size-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="नाव, PEN किंवा वडिलांचे नाव शोधा..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold outline-none"
                  />
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-900 text-white sticky top-0 z-10">
                    <tr>
                      <th className="py-2.5 px-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={displayedRows.length > 0 && displayedRows.every((r) => selectedRows.has(r.rowNumber))}
                          onChange={toggleAllDisplayed}
                          className="size-4 accent-emerald-500 rounded cursor-pointer"
                        />
                      </th>
                      <th className="py-2.5 px-3">इयत्ता / तुकडी</th>
                      <th className="py-2.5 px-3">विद्यार्थ्याचे नाव</th>
                      <th className="py-2.5 px-3">लिंग</th>
                      <th className="py-2.5 px-3">आई / वडील</th>
                      <th className="py-2.5 px-3">PEN / प्रवर्ग</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayedRows.map((st) => {
                      const checked = selectedRows.has(st.rowNumber);
                      return (
                        <tr
                          key={st.rowNumber}
                          onClick={() => toggleRow(st.rowNumber)}
                          className={`cursor-pointer ${
                            checked ? "bg-emerald-50/40 hover:bg-emerald-50/70" : "hover:bg-slate-50"
                          }`}
                        >
                          <td className="py-2 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleRow(st.rowNumber)}
                              className="size-4 accent-emerald-600 rounded cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 font-black text-[11px]">
                              {getClassLabelMarathi(st.classId)} ({st.division})
                            </span>
                          </td>
                          <td className="py-2 px-3 font-bold text-slate-900">{st.fullName}</td>
                          <td className="py-2 px-3 text-slate-600">{st.gender}</td>
                          <td className="py-2 px-3 text-slate-600 text-[11px]">
                            {[st.fatherName, st.motherName].filter(Boolean).join(" / ") || "-"}
                          </td>
                          <td className="py-2 px-3 text-[11px] text-slate-500 font-mono">
                            {st.penNo || "-"} {st.category ? `• ${st.category}` : ""}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Progress Bar */}
            {progress && (
              <div className="p-3.5 rounded-2xl bg-slate-900 text-white text-xs space-y-1.5">
                <div className="flex justify-between font-black">
                  <span>विद्यार्थी जोडले जात आहेत...</span>
                  <span>
                    {progress.done} / {progress.total}
                  </span>
                </div>
                <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all"
                    style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }}
                  />
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={importing}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs cursor-pointer"
              >
                रद्द करा
              </button>
              <button
                type="button"
                disabled={importing || chosenStudents.length === 0}
                onClick={handleImport}
                className="w-full sm:w-auto px-7 py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs sm:text-sm shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {importing ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
                <span>
                  {importing ? "आयात होत आहे..." : `${chosenStudents.length} विद्यार्थी जतन करा (Import)`}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
