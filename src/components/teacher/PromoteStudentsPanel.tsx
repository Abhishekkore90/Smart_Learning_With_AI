import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Loader2,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { getAcademicYearOptions, getInitialAcademicYear } from "@/hpc/utils/academicYear";
import {
  CLASS_OPTIONS,
  PromotableStudent,
  PromoteStudentsResult,
  TARGET_CLASS_OPTIONS,
  fetchPromotableStudents,
  getClassLabelMarathi,
  getNextAcademicYearString,
  getNextClassId,
  getStageForClass,
  getStageLabelMarathi,
  promoteStudentsBatch,
} from "@/lib/studentPromotionService";
// @ts-ignore
import { getTeacherId } from "@/lib/teacherIsolationHelper";

export interface PromoteStudentsPanelProps {
  initialClass?: string;
  initialYear?: string;
  initialMedium?: string;
  mode?: "inline" | "modal";
  isOpen?: boolean;
  onClose?: () => void;
  onPromoted?: (result: PromoteStudentsResult & { switchToNewClass: boolean }) => void;
}

export function PromoteStudentsPanel({
  initialClass = "1st",
  initialYear,
  initialMedium = "marathi",
  mode = "inline",
  isOpen = true,
  onClose,
  onPromoted,
}: PromoteStudentsPanelProps) {
  const { user, profile } = useAuth();
  const teacherId = getTeacherId(user, profile);

  const yearOptions = useMemo(() => getAcademicYearOptions(), []);
  const resolvedInitialYear = initialYear || getInitialAcademicYear();

  const [sourceClass, setSourceClass] = useState(initialClass);
  const [sourceYear, setSourceYear] = useState(resolvedInitialYear);
  const [medium, setMedium] = useState(initialMedium.toLowerCase().includes("semi") ? "semi" : "marathi");
  const [divisionFilter, setDivisionFilter] = useState("all");

  const [targetClass, setTargetClass] = useState(() => getNextClassId(initialClass));
  const [targetYear, setTargetYear] = useState(() => getNextAcademicYearString(resolvedInitialYear));
  const [targetDivision, setTargetDivision] = useState("");
  const [renumberRollNos, setRenumberRollNos] = useState(true);

  const [students, setStudents] = useState<PromotableStudent[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [promoting, setPromoting] = useState(false);
  const [lastResult, setLastResult] = useState<PromoteStudentsResult | null>(null);

  // Sync incoming props when modal re-opens or parent changes class/year
  useEffect(() => {
    if (mode === "modal" && !isOpen) return;
    setSourceClass(initialClass);
    setTargetClass(getNextClassId(initialClass));
    const yr = initialYear || getInitialAcademicYear();
    setSourceYear(yr);
    setTargetYear(getNextAcademicYearString(yr));
    setMedium(initialMedium.toLowerCase().includes("semi") ? "semi" : "marathi");
    setLastResult(null);
  }, [initialClass, initialYear, initialMedium, isOpen, mode]);

  const loadStudents = async () => {
    if (mode === "modal" && !isOpen) return;
    setLoading(true);
    try {
      const list = await fetchPromotableStudents({
        teacherId,
        classId: sourceClass,
        medium,
        division: divisionFilter,
      });
      setStudents(list);
      // Select entire class by default so teacher can promote all in one click
      setSelectedIds(new Set(list.map((s) => s.id)));
    } catch (err) {
      console.error("Failed loading students for promotion:", err);
      toast.error("विद्यार्थी यादी लोड करताना त्रुटी आली.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStudents();
  }, [sourceClass, medium, divisionFilter, teacherId, isOpen]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.rollNo.toLowerCase().includes(q) ||
        (s.saralId && s.saralId.toLowerCase().includes(q))
    );
  }, [students, searchQuery]);

  const selectedStudentsList = useMemo(
    () => students.filter((s) => selectedIds.has(s.id)),
    [students, selectedIds]
  );

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllFiltered = () => {
    const allChecked = filteredStudents.length > 0 && filteredStudents.every((s) => selectedIds.has(s.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allChecked) {
        filteredStudents.forEach((s) => next.delete(s.id));
      } else {
        filteredStudents.forEach((s) => next.add(s.id));
      }
      return next;
    });
  };

  const handlePromote = async () => {
    if (selectedStudentsList.length === 0) {
      toast.error("कृपया किमान एक विद्यार्थी निवडा!");
      return;
    }
    if (!targetClass) {
      toast.error("कृपया नवीन इयत्ता निवडा!");
      return;
    }

    const srcLabel = getClassLabelMarathi(sourceClass);
    const tgtLabel = getClassLabelMarathi(targetClass);

    if (
      !window.confirm(
        `${srcLabel} मधील निवडलेल्या ${selectedStudentsList.length} विद्यार्थ्यांना ${tgtLabel} (${targetYear}) मध्ये पदोन्नत करायचे का?\n\nमागील इयत्तेची जुनी माहिती सुरक्षित राहील आणि नवीन इयत्तेसाठी नवीन नोंदी सुरू होतील.`
      )
    ) {
      return;
    }

    setPromoting(true);
    try {
      const result = await promoteStudentsBatch({
        teacherId,
        sourceClass,
        sourceYear,
        targetClass,
        targetYear,
        targetDivision,
        renumberRollNos,
        medium,
        students: selectedStudentsList,
      });

      setLastResult(result);

      if (result.promotedCount > 0) {
        toast.success(
          `${result.promotedCount} विद्यार्थी यशस्वीरीत्या ${tgtLabel} (${targetYear}) मध्ये पदोन्नत झाले!`
        );
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("hpc_students_promoted", { detail: result }));
        }
        await loadStudents();
        onPromoted?.({ ...result, switchToNewClass: false });
      } else {
        toast.info("निवडलेले विद्यार्थी आधीच या नवीन वर्गात आहेत.");
      }
    } catch (err: any) {
      console.error("Promotion error:", err);
      toast.error("पदोन्नती करताना त्रुटी आली: " + (err?.message || ""));
    } finally {
      setPromoting(false);
    }
  };

  if (mode === "modal" && !isOpen) {
    return null;
  }

  const targetStageId = getStageForClass(targetClass === "Alumni" ? sourceClass : targetClass);
  const allYearChoices = Array.from(
    new Set([
      ...yearOptions.map((y) => y.value),
      sourceYear,
      targetYear,
      getNextAcademicYearString(sourceYear),
    ])
  ).sort();

  const content = (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-700 via-blue-700 to-emerald-700 text-white rounded-3xl p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="size-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center shrink-0">
            <GraduationCap className="size-6 text-amber-300" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              विद्यार्थी वर्ग पदोन्नती (Promote Class — CCE &amp; HPC)
            </h2>
            <p className="text-xs sm:text-sm text-blue-100 font-medium mt-0.5">
              संपूर्ण वर्गातील विद्यार्थी एका क्लिकवर पुढील इयत्तेत पाठवा व नवीन वर्गाची माहिती भरण्यासाठी तयार करा.
            </p>
          </div>
        </div>

        {mode === "modal" && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="self-end sm:self-center p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
          >
            <X className="size-5" />
          </button>
        )}
      </div>

      {/* Source -> Target Config Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-11 gap-4 items-stretch">
        {/* Source Class */}
        <div className="lg:col-span-5 bg-slate-50 rounded-3xl border border-slate-200 p-5 space-y-3.5">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
            १. सध्याचा वर्ग (Current Class)
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">सध्याची इयत्ता</label>
              <select
                value={sourceClass}
                onChange={(e) => {
                  const next = e.target.value;
                  setSourceClass(next);
                  setTargetClass(getNextClassId(next));
                  setLastResult(null);
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-800 outline-none focus:border-blue-500"
              >
                {CLASS_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">सध्याचे शैक्षणिक वर्ष</label>
              <select
                value={sourceYear}
                onChange={(e) => {
                  const yr = e.target.value;
                  setSourceYear(yr);
                  setTargetYear(getNextAcademicYearString(yr));
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-800 outline-none focus:border-blue-500"
              >
                {allYearChoices.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">माध्यम</label>
              <select
                value={medium}
                onChange={(e) => setMedium(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-800 outline-none focus:border-blue-500"
              >
                <option value="marathi">मराठी माध्यम</option>
                <option value="semi">सेमी इंग्रजी</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">तुकडी फिल्टर</label>
              <select
                value={divisionFilter}
                onChange={(e) => setDivisionFilter(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-black text-slate-800 outline-none focus:border-blue-500"
              >
                <option value="all">सर्व तुकड्या</option>
                <option value="अ">अ</option>
                <option value="ब">ब</option>
                <option value="क">क</option>
                <option value="ड">ड</option>
              </select>
            </div>
          </div>
        </div>

        {/* Arrow */}
        <div className="lg:col-span-1 flex items-center justify-center py-1">
          <div className="size-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-xs rotate-90 lg:rotate-0">
            <ArrowRight className="size-5" />
          </div>
        </div>

        {/* Target Class */}
        <div className="lg:col-span-5 bg-emerald-50/70 rounded-3xl border border-emerald-200 p-5 space-y-3.5">
          <h3 className="text-xs font-black uppercase tracking-wider text-emerald-800">
            २. नवीन वर्ग (Promote To)
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-emerald-900 block mb-1">नवीन इयत्ता</label>
              <select
                value={targetClass}
                onChange={(e) => setTargetClass(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-emerald-300 bg-white text-xs font-black text-emerald-900 outline-none focus:border-emerald-600"
              >
                {TARGET_CLASS_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-emerald-900 block mb-1">नवीन शैक्षणिक वर्ष</label>
              <select
                value={targetYear}
                onChange={(e) => setTargetYear(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-emerald-300 bg-white text-xs font-black text-emerald-900 outline-none focus:border-emerald-600"
              >
                {allYearChoices.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-emerald-900 block mb-1">नवीन तुकडी</label>
              <select
                value={targetDivision}
                onChange={(e) => setTargetDivision(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-emerald-300 bg-white text-xs font-black text-emerald-900 outline-none focus:border-emerald-600"
              >
                <option value="">सध्याचीच ठेवा (Keep Current)</option>
                <option value="अ">अ</option>
                <option value="ब">ब</option>
                <option value="क">क</option>
                <option value="ड">ड</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-2 p-2.5 rounded-xl bg-white border border-emerald-200 cursor-pointer w-full">
                <input
                  type="checkbox"
                  checked={renumberRollNos}
                  onChange={(e) => setRenumberRollNos(e.target.checked)}
                  className="size-4 accent-emerald-600"
                />
                <span className="text-[11px] font-bold text-slate-700 leading-tight">
                  रोल नं. १ पासून सेट करा
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Info Summary */}
      <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-blue-900">
        <Sparkles className="size-4 text-blue-600 shrink-0 mt-0.5" />
        <div className="space-y-1 font-medium leading-relaxed">
          <div>
            <b>CCE व HPC दोन्ही अपडेट होतात:</b> विद्यार्थी{" "}
            <b>{getClassLabelMarathi(targetClass)} ({targetYear})</b> मध्ये गेल्यावर{" "}
            <b>CCE</b> मध्ये नवीन वर्गाचे विषय, गुण, हजेरी व नोंदी कोऱ्या सुरू होतील, आणि{" "}
            <b>HPC</b> मध्ये <b>{getStageLabelMarathi(targetStageId)}</b> नुसार नवीन वर्षाचे Part A, B व C सुरू होईल (वैयक्तिक माहिती आपोआप भरेल व मागील वर्षाचा डेटा सुरक्षित राहील).
          </div>
          {sourceYear === targetYear && targetClass !== "Alumni" && (
            <div className="flex items-center gap-1.5 text-amber-800 font-bold pt-1">
              <AlertTriangle className="size-3.5 text-amber-600 shrink-0" />
              <span>
                टीप: तुम्ही एकाच वर्षात ({sourceYear}) पदोन्नती करत आहात. मागील वर्गाचे HPC मूल्यांकन Archive केले जाईल आणि नवीन वर्गासाठी नवीन HPC सुरू होईल.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Post-Promotion Quick Switch Banner */}
      {lastResult && lastResult.promotedCount > 0 && lastResult.targetClass !== "Alumni" && (
        <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-emerald-900 text-xs sm:text-sm font-black">
            <CheckCircle2 className="size-5 text-emerald-600 shrink-0" />
            <span>
              {lastResult.promotedCount} विद्यार्थी {getClassLabelMarathi(lastResult.targetClass)} ({lastResult.targetYear}) मध्ये गेले आहेत!
            </span>
          </div>
          {onPromoted && (
            <button
              type="button"
              onClick={() => onPromoted({ ...lastResult, switchToNewClass: true })}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-md cursor-pointer shrink-0"
            >
              <span>नवीन वर्गात जा व माहिती भरा</span>
              <ArrowRight className="size-4" />
            </button>
          )}
        </div>
      )}

      {/* Students Table */}
      <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <Users className="size-5 text-indigo-600" />
            <div>
              <h3 className="text-sm font-black text-slate-900">
                {getClassLabelMarathi(sourceClass)} मधील विद्यार्थी ({students.length})
              </h3>
              <p className="text-[11px] font-bold text-slate-500">
                निवडलेले: {selectedStudentsList.length} विद्यार्थी
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="size-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="नाव किंवा हजेरी क्र. शोधा..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
            <Loader2 className="size-5 animate-spin text-blue-600" /> विद्यार्थी लोड होत आहेत...
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="py-12 text-center text-xs font-bold text-slate-400">
            {getClassLabelMarathi(sourceClass)} ({medium === "semi" ? "सेमी इंग्रजी" : "मराठी"}) मध्ये कोणतेही विद्यार्थी सापडले नाहीत.
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-900 text-white sticky top-0 z-10">
                <tr>
                  <th className="py-3 px-4 w-12 text-center">
                    <input
                      type="checkbox"
                      checked={filteredStudents.length > 0 && filteredStudents.every((s) => selectedIds.has(s.id))}
                      onChange={toggleAllFiltered}
                      className="size-4 accent-emerald-500 rounded cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3">हजेरी क्र.</th>
                  <th className="py-3 px-3">विद्यार्थ्याचे नाव</th>
                  <th className="py-3 px-3">सध्याचा वर्ग</th>
                  <th className="py-3 px-3">नवीन वर्ग व हजेरी क्र.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((st, idx) => {
                  const checked = selectedIds.has(st.id);
                  const selectedIdx = selectedStudentsList.findIndex((x) => x.id === st.id);
                  const previewRoll = renumberRollNos && selectedIdx !== -1 ? String(selectedIdx + 1) : st.rollNo;
                  return (
                    <tr
                      key={st.id}
                      onClick={() => toggleOne(st.id)}
                      className={`cursor-pointer transition-colors ${
                        checked ? "bg-emerald-50/40 hover:bg-emerald-50/70" : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="py-2.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleOne(st.id)}
                          className="size-4 accent-emerald-600 rounded cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 px-3 font-black text-slate-600">{st.rollNo || idx + 1}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{st.fullName}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[11px]">
                          {getClassLabelMarathi(st.currentClass)} ({st.division})
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {checked ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black text-[11px]">
                            {getClassLabelMarathi(targetClass)} • क्र. {previewRoll}
                          </span>
                        ) : (
                          <span className="text-slate-400">निवडलेले नाही</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-end gap-3">
        {mode === "modal" && onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-xs cursor-pointer"
          >
            बंद करा
          </button>
        )}

        <button
          type="button"
          disabled={promoting || selectedStudentsList.length === 0}
          onClick={handlePromote}
          className="w-full sm:w-auto px-8 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-sm shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {promoting ? <Loader2 className="size-4 animate-spin" /> : <GraduationCap className="size-4" />}
          <span>
            {promoting
              ? "पदोन्नती होत आहे..."
              : `${selectedStudentsList.length} विद्यार्थ्यांना ${getClassLabelMarathi(targetClass)} मध्ये पाठवा`}
          </span>
        </button>
      </div>
    </div>
  );

  if (mode === "modal") {
    return (
      <div
        className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        onClick={onClose}
      >
        <div
          className="bg-white rounded-[2rem] border border-slate-200 shadow-2xl max-w-5xl w-full p-4 sm:p-7 max-h-[92vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          {content}
        </div>
      </div>
    );
  }

  return content;
}
