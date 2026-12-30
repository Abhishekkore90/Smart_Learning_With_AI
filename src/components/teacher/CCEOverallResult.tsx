import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { ArrowLeft, ChevronRight } from "lucide-react";
// @ts-ignore
import { getTeacherId, matchStudentTeacherClassAndMedium } from "@/lib/teacherIsolationHelper";

interface Student { id: string; fullName?: string; name?: string; rollNo?: string; [key: string]: any; }

const EXAMS = ["test1", "test2", "semester1", "test3", "test4", "semester2"];
const EXAM_LABELS: Record<string, string> = {
  test1: "चाचणी १", test2: "चाचणी २", semester1: "सत्र १",
  test3: "चाचणी ३", test4: "चाचणी ४", semester2: "सत्र २",
};

const calculateGrade = (marks: number): string => {
  if (marks >= 91) return "A1";
  if (marks >= 81) return "A2";
  if (marks >= 71) return "B1";
  if (marks >= 61) return "B2";
  if (marks >= 51) return "C1";
  if (marks >= 41) return "C2";
  if (marks >= 33) return "D";
  return "E";
};

const gradeColor = (grade: string) => {
  if (grade.startsWith("A")) return { color: "#10b981", background: "#ecfdf5" };
  if (grade.startsWith("B")) return { color: "#2563eb", background: "#eff6ff" };
  if (grade.startsWith("C")) return { color: "#d97706", background: "#fffbeb" };
  if (grade.startsWith("D")) return { color: "#ea580c", background: "#fff5f5" };
  return { color: "#ef4444", background: "#fef2f2" };
};

const getSubjectKey = (subjectName: string): string => {
  const s = (subjectName || "").toLowerCase().trim();
  if (s.includes("मराठी") || s.includes("marathi")) return "marathi";
  if (s.includes("हिंदी") || s.includes("hindi")) return "hindi";
  if (s.includes("इंग्रजी") || s.includes("english")) return "english";
  if (s.includes("गणित") || s.includes("math")) return "math";
  if (s.includes("विज्ञान") || s.includes("science")) return "science";
  if (s.includes("सामाजिक") || s.includes("social") || s.includes("इतिहास") || s.includes("भूगोल") || s.includes("history") || s.includes("geography")) return "social_science";
  if (s.includes("कला") || s.includes("art")) return "art";
  if (s.includes("कार्यानुभव") || s.includes("कार्यशिक्षण") || s.includes("कार्य") || s.includes("work") || s.includes("व्यावसायिक")) return "work";
  if (s.includes("शारीरिक") || s.includes("pe") || s.includes("physical") || s.includes("आरोग्य")) return "pe";
  if (s.includes("परिसर") || s.includes("संभोवतालचे") || s.includes("evs")) return "evs";
  return s;
};

// Blue theme tokens
const T = {
  bg:       "#ffffff",
  border:   "#e2e8f0",
  divider:  "#f1f5f9",
  cardBg:   "#eff6ff",
  cardBdr:  "#bfdbfe",
  accent:   "#2563eb",
  accentDk: "#1d4ed8",
  text:     "#1e293b",
  muted:    "#64748b",
  hoverBg:  "#f8fafc",
  numBg:    "#f1f5f9",
  shadow:   "0 10px 25px -5px rgba(0,0,0,0.1)",
};

export function CCEOverallResult({
  selectedClass,
  academicYear,
  selectedMedium: propMedium,
  onBack,
}: {
  selectedClass: string;
  academicYear: string;
  selectedMedium?: string;
  onBack: () => void;
}) {
  const currentMedium = propMedium || localStorage.getItem("cce_selected_medium") || "marathi";
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [allMarks, setAllMarks] = useState<Record<string, any>>({});
  const [weightages, setWeightages] = useState<any>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(collection(db, "users"), where("role", "==", "student"));
    const unsub = onSnapshot(q, (snap) => {
      const teacherId = getTeacherId();
      const raw = snap.docs.map(d => ({ id: d.id, ...d.data() })) as Student[];
      const filtered = raw.filter(s => matchStudentTeacherClassAndMedium(s, teacherId, selectedClass, currentMedium));
      setStudents(filtered.sort((a, b) => parseInt(a.rollNo || "999") - parseInt(b.rollNo || "999")));
    });
    return () => unsub();
  }, [selectedClass, currentMedium]);

  useEffect(() => {
    const loadAll = async () => {
      setLoading(true);
      const result: Record<string, any> = {};
      const currentTeacherId = getTeacherId();
      for (const examKey of EXAMS) {
        try {
          const docIds = (
            currentTeacherId
              ? [
                  currentMedium === "semi"
                    ? `${currentTeacherId}_${selectedClass}_${currentMedium}_${academicYear}_${examKey}`
                    : null,
                  `${currentTeacherId}_${selectedClass}_${academicYear}_${examKey}`,
                  `${currentTeacherId}_${selectedClass}_${currentMedium}_${academicYear}_${examKey}`,
                ]
              : [
                  currentMedium === "semi" ? `${selectedClass}_${currentMedium}_${academicYear}_${examKey}` : null,
                  `${selectedClass}_${academicYear}_${examKey}`,
                ]
          ).filter(Boolean) as string[];

          let recs: any = {};
          for (const dId of docIds) {
            const ref = doc(db, "cce_marks_v2", dId);
            const snap = await getDoc(ref);
            if (snap.exists() && (snap.data().records || snap.data().marksData)) {
              recs = snap.data().records || snap.data().marksData || {};
              break;
            }
          }
          result[examKey] = recs;
        } catch { result[examKey] = {}; }
      }
      setAllMarks(result);
      setLoading(false);
    };
    loadAll();
  }, [selectedClass, academicYear, currentMedium]);

  useEffect(() => {
    const currentTeacherId = getTeacherId();
    const docIds = [
      currentTeacherId && currentMedium === "semi" ? `${currentTeacherId}_${selectedClass}_${currentMedium}_${academicYear}` : null,
      currentMedium === "semi" ? `${selectedClass}_${currentMedium}_${academicYear}` : null,
      currentTeacherId ? `${currentTeacherId}_${selectedClass}_${academicYear}` : null,
      `${selectedClass}_${academicYear}`,
    ].filter(Boolean) as string[];

    for (const dId of docIds) {
      try {
        const cached = localStorage.getItem(`cce_weightage_cache_${dId}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && (parsed.semester1 || parsed.semester2 || parsed.data)) {
            setWeightages(parsed.data || parsed);
            break;
          }
        }
      } catch (e) {}
    }

    const loadWeightages = async () => {
      for (const dId of docIds) {
        try {
          const snap = await getDoc(doc(db, "cce_weightage_v2", dId));
          if (snap.exists() && (snap.data().data || snap.data().semester1)) {
            const fresh = snap.data().data || snap.data();
            setWeightages(fresh);
            try {
              localStorage.setItem(`cce_weightage_cache_${dId}`, JSON.stringify(fresh));
            } catch (e) {}
            break;
          }
        } catch (e) {}
      }
    };
    loadWeightages();
  }, [selectedClass, academicYear, currentMedium]);

  const findSubjectWeightage = (subjectsObj: Record<string, any>, subjectName: string) => {
    if (!subjectsObj) return null;
    if (subjectsObj[subjectName]) return subjectsObj[subjectName];

    const normTarget = subjectName.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, "");
    for (const key of Object.keys(subjectsObj)) {
      const normKey = key.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]/g, "");
      if (normKey === normTarget || (normKey && normTarget && (normKey.includes(normTarget) || normTarget.includes(normKey)))) {
        return subjectsObj[key];
      }
    }
    const lower = String(subjectName).toLowerCase().trim();
    for (const [sKey, sVal] of Object.entries(subjectsObj)) {
      const sLower = String(sKey).toLowerCase().trim();
      if (
        ((lower.includes("मराठी") || lower.includes("marathi")) && (sLower.includes("मराठी") || sLower.includes("marathi"))) ||
        ((lower.includes("इंग्रजी") || lower.includes("english")) && (sLower.includes("इंग्रजी") || sLower.includes("english"))) ||
        ((lower.includes("हिंदी") || lower.includes("hindi")) && (sLower.includes("हिंदी") || sLower.includes("hindi"))) ||
        ((lower.includes("गणित") || lower.includes("math")) && (sLower.includes("गणित") || sLower.includes("math"))) ||
        ((lower.includes("विज्ञान") || lower.includes("science")) && (sLower.includes("विज्ञान") || sLower.includes("science"))) ||
        ((lower.includes("सामाजिक") || lower.includes("social") || lower.includes("इतिहास") || lower.includes("भूगोल")) && (sLower.includes("सामाजिक") || sLower.includes("social") || sLower.includes("इतिहास") || sLower.includes("भूगोल"))) ||
        ((lower.includes("कला") || lower.includes("art")) && (sLower.includes("कला") || sLower.includes("art"))) ||
        (((lower.includes("कार्यानुभव") || lower.includes("कार्यशिक्षण") || lower.includes("कार्य") || lower.includes("व्यावसायिक") || lower.includes("work"))) &&
         ((sLower.includes("कार्यानुभव") || sLower.includes("कार्यशिक्षण") || sLower.includes("कार्य") || sLower.includes("व्यावसायिक") || sLower.includes("work")))) ||
        ((lower.includes("शारीरिक") || lower.includes("pe") || lower.includes("physical") || lower.includes("आरोग्य")) &&
         ((sLower.includes("शारीरिक") || sLower.includes("pe") || sLower.includes("physical") || sLower.includes("आरोग्य")))) ||
        ((lower.includes("परिसर") || lower.includes("संभोवतालचे") || lower.includes("evs")) &&
         ((sLower.includes("परिसर") || sLower.includes("संभोवतालचे") || sLower.includes("evs"))))
      ) {
        return sVal;
      }
    }
    const subKey = getSubjectKey(subjectName);
    if (subjectsObj[subKey]) return subjectsObj[subKey];
    for (const [sKey, sVal] of Object.entries(subjectsObj)) {
      if (getSubjectKey(sKey) === subKey) return sVal;
    }
    return null;
  };

  const getSubjectPercentage = (rollNoStr: string, subjectName: string, examKey: string, record: any) => {
    if (!record) return 0;
    const rollNo = parseInt(rollNoStr);
    const isSem1 = ["test1", "test2", "semester1"].includes(examKey);
    const semesterKey = isSem1 ? "semester1" : "semester2";

    const defaultWeights: Record<string, number> = {
      tondiKaam: 20,
      upakramKriti: 15,
      chaachaniLekhi: 20,
      swadhyayVargakarya: 15,
      sankalitTondi: 10,
      sankalitLekhi: 20,
    };

    let weights = defaultWeights;

    if (weightages) {
      const items = weightages[semesterKey] || weightages.data?.[semesterKey] || [];
      let assignedItem = items.find((item: any) =>
        item.studentIds?.some((id: any) => String(id) === String(rollNoStr) || String(id) === String(rollNo))
      );
      if (!assignedItem && items.length > 0) assignedItem = items[0];

      if (assignedItem && assignedItem.subjects) {
        const sw = findSubjectWeightage(assignedItem.subjects, subjectName);
        if (sw) {
          weights = {
            tondiKaam: parseInt(sw.tondiKaam) || 0,
            pratyakshikPrayog: parseInt(sw.pratyakshikPrayog) || 0,
            upakramKriti: parseInt(sw.upakramKriti) || 0,
            prakalpa: parseInt(sw.prakalpa) || 0,
            chaachaniLekhi: parseInt(sw.chaachaniLekhi) || 0,
            swadhyayVargakarya: parseInt(sw.swadhyayVargakarya) || 0,
            itar: parseInt(sw.itar) || 0,
            sankalitTondi: parseInt(sw.sankalitTondi) || 0,
            sankalitPratyakshik: parseInt(sw.sankalitPratyakshik) || 0,
            sankalitLekhi: parseInt(sw.sankalitLekhi) || 0,
          };
        }
      }
    }

    let obtainedSum = 0;
    let maxSum = 0;

    const getValue = (key: string) => {
      if (key === "upakramKriti") return record.upakramKriti ?? record.upakram ?? 0;
      if (key === "chaachaniLekhi") return record.chaachaniLekhi ?? record.chaachani ?? 0;
      if (key === "swadhyayVargakarya") return record.swadhyayVargakarya ?? record.swadhyay ?? 0;
      return record[key] ?? 0;
    };

    Object.keys(weights).forEach(key => {
      const w = weights[key];
      if (w > 0) {
        obtainedSum += parseInt(getValue(key) as any) || 0;
        maxSum += w;
      }
    });

    return maxSum > 0 ? (obtainedSum / maxSum) * 100 : 0;
  };

  const getStudentOverall = (student: Student) => {
    let totalPct = 0;
    let count = 0;

    for (const examKey of EXAMS) {
      const examRecords = allMarks[examKey] || {};
      const studentRecord = examRecords[student.id];
      if (!studentRecord) continue;

      let subjectCount = 0;
      let subjectPctSum = 0;

      Object.keys(studentRecord).forEach(subjectName => {
        const pct = getSubjectPercentage(student.rollNo || "", subjectName, examKey, studentRecord[subjectName]);
        if (pct > 0) {
          subjectPctSum += pct;
          subjectCount++;
        }
      });

      if (subjectCount > 0) {
        totalPct += subjectPctSum / subjectCount;
        count++;
      }
    }

    return count > 0 ? Math.round(totalPct / count) : 0;
  };

  const containerStyle = {
    fontFamily: "'Inter', 'Noto Sans Devanagari', sans-serif",
    background: T.bg,
    borderColor: T.border,
    boxShadow: T.shadow,
  };

  // ── STUDENT DETAIL VIEW ──
  if (selectedStudentId) {
    const student = students.find(s => s.id === selectedStudentId);
    const overall = student ? getStudentOverall(student) : 0;
    const overallGrade = calculateGrade(overall);
    const overallGC = gradeColor(overallGrade);

    return (
      <div
        className="text-white rounded-[2.5rem] border shadow-2xl min-h-[600px] flex flex-col"
        style={containerStyle}
      >
        {/* Header */}
        <div className="flex items-center gap-4 px-5 py-4" style={{ borderBottom: `1px solid ${T.divider}` }}>
          <button
            onClick={() => setSelectedStudentId(null)}
            className="p-1.5 rounded-full transition-colors cursor-pointer"
            style={{ color: T.text }}
          >
            <ArrowLeft className="size-5" />
          </button>
          <h2 className="text-lg font-bold" style={{ color: T.text }}>
            {student?.fullName || student?.name || "-"}
          </h2>
        </div>

        {/* Exam-wise marks */}
        <div className="flex-1 px-4 py-3 space-y-1">
          {EXAMS.map(examKey => {
            const studentRecord = allMarks[examKey]?.[selectedStudentId];
            let subjectCount = 0;
            let subjectPctSum = 0;

            if (studentRecord) {
              Object.keys(studentRecord).forEach(subjectName => {
                const pct = getSubjectPercentage(student?.rollNo || "", subjectName, examKey, studentRecord[subjectName]);
                if (pct > 0) {
                  subjectPctSum += pct;
                  subjectCount++;
                }
              });
            }

            const avg = subjectCount > 0 ? Math.round(subjectPctSum / subjectCount) : 0;
            const grade = calculateGrade(avg);
            const gc = gradeColor(grade);
            return (
              <div
                key={examKey}
                className="flex items-center justify-between px-4 py-3.5 rounded-xl transition-colors"
                style={{ cursor: "default" }}
              >
                <span className="text-[15px] font-medium" style={{ color: T.text }}>
                  {EXAM_LABELS[examKey]}
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-sm" style={{ color: T.muted }}>
                    {avg > 0 ? `${avg}%` : "—"}
                  </span>
                  {avg > 0 && (
                    <span
                      className="px-2.5 py-1 rounded-lg text-xs font-bold"
                      style={{ color: gc.color, background: gc.background }}
                    >
                      {grade}
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {/* Overall summary card */}
          <div
            className="mt-4 rounded-2xl p-4 flex items-center justify-between"
            style={{ background: T.cardBg, border: `1px solid ${T.cardBdr}` }}
          >
            <span className="font-bold" style={{ color: T.text }}>एकत्रित सरासरी</span>
            <div className="flex items-center gap-3">
              <span className="text-lg font-bold" style={{ color: T.accent }}>{overall}%</span>
              <span
                className="px-2.5 py-1 rounded-lg text-xs font-bold"
                style={{ color: overallGC.color, background: overallGC.background }}
              >
                {overallGrade}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── MAIN LIST VIEW ──
  return (
    <div
      className="text-white rounded-[2.5rem] border shadow-2xl min-h-[600px] flex flex-col relative"
      style={containerStyle}
    >
      {/* Header */}
      <div className="flex items-center gap-4 px-5 py-4" style={{ borderBottom: `1px solid ${T.divider}` }}>
        <button
          onClick={onBack}
          className="p-1.5 rounded-full transition-colors cursor-pointer flex items-center justify-center"
          style={{ color: T.text }}
        >
          <ArrowLeft className="size-5" />
        </button>
        <h2 className="text-lg font-bold tracking-tight" style={{ color: T.text }}>
          एकत्रित निकाल
        </h2>
      </div>

      {/* Student list */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div
              className="animate-spin rounded-full h-8 w-8"
              style={{ borderBottom: `2px solid ${T.accent}` }}
            />
            <span className="text-xs font-bold" style={{ color: T.muted }}>लोड होत आहे...</span>
          </div>
        ) : students.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <p className="text-sm" style={{ color: T.muted }}>विद्यार्थी सापडले नाहीत</p>
          </div>
        ) : (
          <div className="space-y-0.5">
            {students.map((student, idx) => {
              const overall = getStudentOverall(student);
              const grade = calculateGrade(overall);
              const gc = gradeColor(grade);

              // Progress bar width
              const barWidth = overall > 0 ? `${overall}%` : "0%";

              return (
                <div
                  key={student.id}
                  onClick={() => setSelectedStudentId(student.id)}
                  className="px-3 py-3.5 rounded-xl transition-colors cursor-pointer"
                  style={{ borderBottom: `1px solid ${T.divider}` }}
                  onMouseEnter={e => (e.currentTarget.style.background = T.hoverBg)}
                  onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-full font-bold text-sm flex items-center justify-center flex-shrink-0"
                        style={{ background: T.numBg, color: T.accent, border: `1px solid ${T.cardBdr}` }}
                      >
                        {student.rollNo || idx + 1}
                      </div>
                      <div>
                        <p className="text-[15px] font-medium" style={{ color: T.text }}>
                          {student.fullName || student.name || "-"}
                        </p>
                        {overall > 0 && (
                          <p className="text-xs mt-0.5" style={{ color: T.muted }}>
                            सरासरी: {overall}%
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {overall > 0 && (
                        <span
                          className="px-2.5 py-1 rounded-lg text-xs font-bold"
                          style={{ color: gc.color, background: gc.background }}
                        >
                          {grade}
                        </span>
                      )}
                      <ChevronRight className="size-4" style={{ color: T.muted }} />
                    </div>
                  </div>

                  {/* Progress bar */}
                  {overall > 0 && (
                    <div
                      className="h-1 rounded-full ml-12 overflow-hidden"
                      style={{ background: "#e2e8f0" }}
                    >
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: barWidth,
                          background: `linear-gradient(90deg, ${T.accentDk}, ${T.accent})`,
                        }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

