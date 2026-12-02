import React, { useEffect, useState } from "react";
import { FoundationalHpcPdf } from "./FoundationalHpcPdf";
import { SafePhoto } from "./SafePhoto";
import {
  StudentInfoSummary,
  getHpcCurricularGoals,
  getHpcCompetencies,
} from "../services/hpcService";
import {
  HpcStudentProfile,
  HpcSessionAssessment,
  HpcAnnualSummary,
  HpcDynamicRubric,
  HpcDynamicActivity,
  HpcAreaAssessment,
  HpcCurricularGoal,
  HpcCompetency,
} from "../types/hpc";
import {
  PREPARATORY_AREAS,
  HPC_CURRICULAR_GOALS,
  HPC_COMPETENCIES,
} from "../data/hpcCurricularGoals";
import {
  PREP_FOUR_SCALE_OPTIONS,
  PREP_THREE_SCALE_OPTIONS,
  PREP_SCHOOL_FEELINGS_QUESTIONS,
  PREP_PEER_FEEDBACK_QUESTIONS,
  PREP_HOME_RESOURCES,
  PREP_PARENT_CHILD_QUESTIONS,
  PREP_CHILD_HELP_AREAS,
  PREP_SELF_ASSESSMENT_QUESTIONS,
  PREP_SUBJECT_TEMPLATES,
  PREP_CREDIT_ROWS,
  PREP_CLASS_CREDIT_CONFIG,
} from "../data/preparatoryHpcData";

export interface PreparatoryHpcPdfProps {
  student: StudentInfoSummary;
  schoolSettings?: any;
  profile?: HpcStudentProfile | null;
  session1?: HpcSessionAssessment | null;
  session2?: HpcSessionAssessment | null;
  annualSummary?: HpcAnnualSummary | null;
  attendance?: any;
  academicYear?: string;
  stageRubrics?: HpcDynamicRubric[];
  stageActivities?: HpcDynamicActivity[];
}

const DEVANAGARI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
function toMarathiNum(n: number | string): string {
  return String(n).replace(/\d/g, (d) => DEVANAGARI_DIGITS[Number(d)] || d);
}

/**
 * Corner triangles and subtle warm editorial frame matching the PARAKH / NCERT Preparatory PDF.
 */
function PrepPageShell({
  pageNo,
  children,
  className = "",
}: {
  pageNo: number;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`pdf-page w-[794px] h-[1123px] max-h-[1123px] overflow-hidden px-8 pt-6 pb-5 mx-auto bg-gradient-to-b from-[#fffaf5] via-white to-[#fff8f2] border border-orange-200/80 shadow-md flex flex-col justify-between relative box-border text-[13px] font-sans text-slate-900 ${className}`}
    >
      {/* Top-left subtle accent strip */}
      <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#d9651a] via-[#f08c3a] to-[#d9651a] pointer-events-none" />

      {/* Top-right dual orange corner triangle */}
      <div
        className="absolute top-0 right-0 w-28 h-18 pointer-events-none"
        style={{
          background: "linear-gradient(225deg, #f3b178 45%, transparent 45%)",
        }}
      />
      <div
        className="absolute top-0 right-0 w-20 h-13 pointer-events-none"
        style={{
          background: "linear-gradient(225deg, #d9651a 50%, transparent 50%)",
        }}
      />

      {/* Bottom-left orange corner triangle */}
      <div
        className="absolute bottom-0 left-0 w-24 h-14 pointer-events-none"
        style={{
          background: "linear-gradient(45deg, #d9651a 50%, transparent 50%)",
        }}
      />
      {/* Bottom-right dual corner triangles */}
      <div
        className="absolute bottom-0 right-0 w-24 h-14 pointer-events-none"
        style={{
          background: "linear-gradient(315deg, #f3b178 45%, transparent 45%)",
        }}
      />
      <div
        className="absolute bottom-0 right-0 w-14 h-9 pointer-events-none"
        style={{
          background: "linear-gradient(315deg, #d9651a 50%, transparent 50%)",
        }}
      />

      <div className="relative z-10 flex-1 flex flex-col justify-between min-h-0">
        {children}
      </div>

      {/* Footer with subtle rule & centered Marathi page pill */}
      <div className="relative z-10 pt-2">
        <div className="w-full h-px bg-gradient-to-r from-transparent via-[#d9651a]/40 to-transparent mb-1.5" />
        <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 px-8">
          <span>समग्र प्रगतिपत्रक (HPC) • पूर्वतयारी स्तर</span>
          <span className="px-3 py-0.5 rounded-full bg-[#fdece0] text-[#b54809] font-black text-[11px] border border-[#d9651a]/30">
            पृष्ठ {toMarathiNum(pageNo)}
          </span>
          <span>PARAKH / NCERT</span>
        </div>
      </div>
    </div>
  );
}

/**
 * 4-option smiley scale used in भाग अ (३), सहाध्यायी १/२, and पालक अभिप्राय.
 */
function FourScaleCells({ selected }: { selected?: string }) {
  const cols = [
    { key: "yes", label: "हो", emoji: "😊👍", ring: "ring-emerald-500 bg-emerald-50 border-emerald-500" },
    { key: "sometimes", label: "कधीकधी", emoji: "😐👉", ring: "ring-amber-500 bg-amber-50 border-amber-500" },
    { key: "no", label: "नाही", emoji: "😟👎", ring: "ring-rose-500 bg-rose-50 border-rose-500" },
    { key: "not_sure", label: "खात्री नाही", emoji: "❓❓", ring: "ring-slate-500 bg-slate-100 border-slate-500" },
  ];
  return (
    <div className="grid grid-cols-4 gap-1.5 items-center py-1 px-1.5">
      {cols.map((c) => {
        const isSel = selected === c.key;
        return (
          <div key={c.key} className="flex flex-col items-center">
            <div
              className={`w-9 h-7 rounded-full border flex items-center justify-center text-[11px] leading-none relative ${
                isSel ? `${c.ring} ring-2 font-black` : "bg-white border-amber-400/80 text-slate-600"
              }`}
            >
              <span>{c.emoji}</span>
              {isSel && (
                <span className="absolute -top-1.5 -right-1.5 size-3.5 rounded-full bg-[#d9651a] text-white text-[8px] font-black flex items-center justify-center">
                  ✓
                </span>
              )}
            </div>
            <span className={`text-[10px] mt-0.5 leading-tight ${isSel ? "font-black text-[#b54809]" : "font-bold text-slate-700"}`}>
              {c.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * 3-option smiley scale used in स्वयं-मूल्यमापन (Pages 16, 19, 22, 25, 28, 31).
 */
function ThreeScaleCells({ selected }: { selected?: string }) {
  const opts = [
    { key: "yes", label: "हो", face: "😊" },
    { key: "no", label: "नाही", face: "😐" },
    { key: "dont_know", label: "माहीत नाही", face: "？ ？" },
  ];
  return (
    <div className="grid grid-cols-3 gap-2 items-center px-2">
      {opts.map((o) => {
        const isSel = selected === o.key;
        return (
          <div key={o.key} className="flex flex-col items-center">
            <div
              className={`size-8 rounded-full border flex items-center justify-center text-xs relative ${
                isSel
                  ? "bg-amber-100 border-[#d9651a] ring-2 ring-[#d9651a] font-black"
                  : "bg-white border-slate-400 text-slate-500"
              }`}
            >
              <span>{o.face}</span>
              {isSel && (
                <span className="absolute -top-1 -right-1 size-3.5 rounded-full bg-[#d9651a] text-white text-[8px] font-black flex items-center justify-center">
                  ✓
                </span>
              )}
            </div>
            <span className={`text-[10.5px] mt-0.5 ${isSel ? "font-black text-[#b54809]" : "font-semibold text-slate-700"}`}>
              {o.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Gauge icon for भाग क (प्रारंभिक / प्रवीण / प्रगत) matching PDF pages 32-34.
 */
function GaugeBadge({ level }: { level: "beginner" | "proficient" | "advanced" }) {
  const angle = level === "beginner" ? -45 : level === "proficient" ? 0 : 45;
  const label = level === "beginner" ? "प्रारंभिक" : level === "proficient" ? "प्रवीण" : "प्रगत";
  return (
    <div className="flex flex-col items-center justify-center py-0.5">
      <svg width="46" height="26" viewBox="0 0 60 34">
        <path d="M 8 30 A 22 22 0 0 1 22 10" fill="none" stroke="#f59e0b" strokeWidth="6" />
        <path d="M 22 10 A 22 22 0 0 1 38 10" fill="none" stroke="#84cc16" strokeWidth="6" />
        <path d="M 38 10 A 22 22 0 0 1 52 30" fill="none" stroke="#22c55e" strokeWidth="6" />
        <g transform={`translate(30, 30) rotate(${angle})`}>
          <line x1="0" y1="0" x2="0" y2="-18" stroke="#1e293b" strokeWidth="2" />
          <circle cx="0" cy="0" r="3" fill="#ffffff" stroke="#1e293b" strokeWidth="1.5" />
        </g>
      </svg>
      <span className="text-[9px] font-bold text-slate-800 leading-none">{label}</span>
    </div>
  );
}

export function PreparatoryHpcPdf(props: PreparatoryHpcPdfProps) {
  const {
    student,
    profile,
    session1,
    session2,
    annualSummary,
    stageRubrics = [],
    stageActivities = [],
  } = props;

  const [customGoals, setCustomGoals] = useState<HpcCurricularGoal[]>([]);
  const [customComps, setCustomComps] = useState<HpcCompetency[]>([]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      getHpcCurricularGoals("preparatory"),
      getHpcCompetencies("preparatory", undefined, student?.class),
    ])
      .then(([gList, cList]) => {
        if (mounted) {
          setCustomGoals(gList);
          setCustomComps(cList);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [student?.class]);

  const studentName = profile?.fullName || student?.fullName || student?.name || "";
  const studentAge = profile?.age || student?.age || "";
  const threeThings = profile?.threeThingsToLearn || [];

  const getAreaData = (areaId: string): HpcAreaAssessment | undefined => {
    const s1 = session1?.areaAssessments?.[areaId];
    const s2 = session2?.areaAssessments?.[areaId];
    if (!s1) return s2;
    if (!s2) return s1;

    const hasS1 = Boolean(
      s1.activity1Title ||
        s1.selectedGoalIds?.length ||
        s1.selectedLearningOutcomes?.length ||
        s1.assessmentQuestions?.some(Boolean) ||
        s1.awarenessLevel
    );
    const hasS2 = Boolean(
      s2.activity1Title ||
        s2.selectedGoalIds?.length ||
        s2.selectedLearningOutcomes?.length ||
        s2.assessmentQuestions?.some(Boolean) ||
        s2.awarenessLevel
    );
    if (!hasS1) return s2;
    if (!hasS2) return s1;

    // Merge both sessions so neither Term 1 nor Term 2 entries are lost
    return {
      ...s1,
      selectedGoalIds: Array.from(new Set([...(s1.selectedGoalIds || []), ...(s2.selectedGoalIds || [])])),
      selectedCompetencyIds: Array.from(
        new Set([...(s1.selectedCompetencyIds || []), ...(s2.selectedCompetencyIds || [])])
      ),
      selectedLearningOutcomes: Array.from(
        new Set([...(s1.selectedLearningOutcomes || []), ...(s2.selectedLearningOutcomes || [])])
      ),
      activity1Title: s1.activity1Title || s2.activity1Title,
      activity1Description: s1.activity1Description || s2.activity1Description,
      activity1Outcome: s1.activity1Outcome || s2.activity1Outcome,
      assessmentQuestions:
        (s1.assessmentQuestions || []).filter(Boolean).length > 0
          ? s1.assessmentQuestions
          : s2.assessmentQuestions,
      assessmentEvidence: [s1.assessmentEvidence, s2.assessmentEvidence].filter(Boolean).join(" | "),
      awarenessLevel: s2.awarenessLevel || s1.awarenessLevel,
      sensitivityLevel: s2.sensitivityLevel || s1.sensitivityLevel,
      creativityLevel: s2.creativityLevel || s1.creativityLevel,
      teacherChallenges: [s1.teacherChallenges, s2.teacherChallenges].filter(Boolean).join("\n"),
      teacherChallengesResolved: [s1.teacherChallengesResolved, s2.teacherChallengesResolved]
        .filter(Boolean)
        .join("\n"),
      prepSelfAssessment: { ...(s1.prepSelfAssessment || {}), ...(s2.prepSelfAssessment || {}) },
      threeSixty: {
        ...s1.threeSixty,
        teacherRemarks: {
          observation: [
            s1.threeSixty?.teacherRemarks?.observation,
            s2.threeSixty?.teacherRemarks?.observation,
          ]
            .filter(Boolean)
            .join("\n"),
          guidanceSuggestion:
            s2.threeSixty?.teacherRemarks?.guidanceSuggestion ||
            s1.threeSixty?.teacherRemarks?.guidanceSuggestion,
        },
      },
    };
  };

  const resolveGoalLabel = (goalId: string): string => {
    const clean = goalId.replace(/^CUSTOM[-_]/i, "").trim();
    const fromCustom = customGoals.find((g) => g.id === goalId || g.code === clean);
    if (fromCustom) return `${fromCustom.code}: ${fromCustom.titleMarathi}`;
    const fromAct = stageActivities.find((a) => a.goalCode === clean && a.goalTitle);
    if (fromAct) return `${fromAct.goalCode}: ${fromAct.goalTitle}`;
    const fromStatic = HPC_CURRICULAR_GOALS.find((g) => g.id === goalId || g.code === clean);
    if (fromStatic) return `${fromStatic.code}: ${fromStatic.titleMarathi}`;
    return clean;
  };

  const resolveCompLabel = (compId: string): string => {
    const clean = compId.replace(/^CUSTOM[-_]/i, "").trim();
    const fromCustom = customComps.find((c) => c.id === compId || c.code === clean);
    if (fromCustom) return `${fromCustom.code}: ${fromCustom.titleMarathi}`;
    const fromAct = stageActivities.find((a) => a.competencyCode === clean && a.competencyTitle);
    if (fromAct) return `${fromAct.competencyCode}: ${fromAct.competencyTitle}`;
    const fromStatic = HPC_COMPETENCIES.find((c) => c.id === compId || c.code === clean);
    if (fromStatic) return `${fromStatic.code}: ${fromStatic.titleMarathi}`;
    return clean;
  };

  const renderPartKSubjectBlock = (
    areaId: string,
    title: string,
    summaryData?: any
  ) => {
    const remarks = summaryData?.qualitativeRemarks || summaryData?.observationNote || "";
    const dims = [
      { key: "awarenessLevel", label: "जाणीवजागृती" },
      { key: "sensitivityLevel", label: "संवेदनशीलता" },
      { key: "creativityLevel", label: "सर्जनशीलता" },
    ] as const;

    return (
      <div key={areaId} className="space-y-2">
        <table className="w-full border-collapse border border-[#d9651a] text-[11px]">
          <thead>
            <tr>
              <th
                colSpan={2}
                rowSpan={2}
                style={{ backgroundColor: "#fdece0", color: "#0f172a" }}
                className="border border-[#d9651a] bg-[#fdece0] text-slate-900 font-black text-sm text-center w-[48%] px-2 py-2"
              >
                {title}
              </th>
              <th
                colSpan={3}
                style={{ backgroundColor: "#e07126", color: "#ffffff" }}
                className="border border-[#d9651a] bg-[#e07126] text-white font-black text-[11px] py-1 text-center"
              >
                कामगिरी स्तर वर्णके
              </th>
            </tr>
            <tr className="bg-white">
              <th style={{ backgroundColor: "#ffffff" }} className="border border-[#d9651a] py-1 px-1 w-[17.3%]">
                <GaugeBadge level="beginner" />
              </th>
              <th style={{ backgroundColor: "#ffffff" }} className="border border-[#d9651a] py-1 px-1 w-[17.3%]">
                <GaugeBadge level="proficient" />
              </th>
              <th style={{ backgroundColor: "#ffffff" }} className="border border-[#d9651a] py-1 px-1 w-[17.3%]">
                <GaugeBadge level="advanced" />
              </th>
            </tr>
          </thead>
          <tbody>
            {dims.map((d, idx) => {
              const selected = summaryData?.[d.key] || summaryData?.finalLevel || "";
              return (
                <tr key={d.key}>
                  {idx === 0 && (
                    <td
                      rowSpan={3}
                      className="border border-[#d9651a] bg-white font-black text-center w-[16%] text-slate-800"
                    >
                      क्षमता
                    </td>
                  )}
                  <td className="border border-[#d9651a] bg-[#fdece0] font-bold px-2.5 py-1.5 text-slate-900 w-[32%]">
                    {d.label}
                  </td>
                  {(["beginner", "proficient", "advanced"] as const).map((lvl) => (
                    <td key={lvl} className="border border-[#d9651a] text-center py-1">
                      <span className="inline-flex items-center justify-center size-4 border border-slate-700 bg-white text-[10px] font-black text-[#d9651a]">
                        {selected === lvl ? "✓" : ""}
                      </span>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* 4 ruled observation lines under each subject */}
        <div className="space-y-2.5 pt-1">
          {remarks ? (
            <div className="text-[11px] font-semibold text-slate-800 leading-[22px] border-b border-indigo-400/60 pb-0.5 min-h-[66px]">
              {remarks}
            </div>
          ) : (
            <>
              <div className="border-b border-indigo-400/70 h-4" />
              <div className="border-b border-indigo-400/70 h-4" />
              <div className="border-b border-indigo-400/70 h-4" />
              <div className="border-b border-indigo-400/70 h-4" />
            </>
          )}
        </div>
      </div>
    );
  };

  const renderCreditTable = (clsKey: "3rd" | "4th" | "5th", showEarned: boolean) => {
    const cfg = PREP_CLASS_CREDIT_CONFIG[clsKey];
    const earnedMap = annualSummary?.earnedCredits || {};
    return (
      <div className="space-y-2">
        <h3 className="text-center font-black text-sm text-[#d9651a]">{cfg.classLabelMarathi}</h3>
        <table className="w-full border-collapse border border-[#d9651a] text-[11px]">
          <thead>
            <tr className="bg-[#d9651a] text-white font-black text-center">
              <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] py-2 px-1.5 w-[7%]">क्र.</th>
              <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] py-2 px-2 text-left w-[27%]">
                <div>अध्ययन मानक</div>
                <div className="text-[10px] font-bold">स्तंभ १</div>
              </th>
              <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] py-2 px-1.5 w-[18%]">
                <div>HPC पूर्ण केल्याने मिळवलेले</div>
                <div>श्रेयांक (७०%)</div>
                <div className="text-[10px] font-bold">स्तंभ २</div>
              </th>
              <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] py-2 px-1.5 w-[16%]">
                <div>राष्ट्रीय श्रेयांक आराखडा स्तर</div>
                <div className="text-[10px] font-bold">स्तंभ ३</div>
              </th>
              <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] py-2 px-1.5 w-[16%]">
                <div>श्रेयांक-गुण</div>
                <div>स्तंभ ४</div>
                <div className="text-[9.5px] font-semibold">(स्तंभ २ x स्तंभ ३)</div>
              </th>
              <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] py-2 px-1.5 w-[16%]">
                <div>विद्यार्थ्याने मिळवलेले</div>
                <div>श्रेयांक-गुण</div>
                <div className="text-[10px] font-bold">स्तंभ ५</div>
              </th>
            </tr>
          </thead>
          <tbody>
            {PREP_CREDIT_ROWS.map((row) => {
              const col4 = cfg.column4BySubject[row.id];
              const earned = showEarned && earnedMap[row.id] !== undefined ? earnedMap[row.id] : "";
              return (
                <tr key={row.id} className="bg-white text-slate-900 font-semibold">
                  <td className="border border-[#d9651a] py-2 px-1.5 text-center">{row.srNoMarathi}</td>
                  <td className="border border-[#d9651a] py-2 px-2 font-bold">{row.subjectMarathi}</td>
                  <td className="border border-[#d9651a] py-2 px-1.5 text-center">{toMarathiNum(row.hpcCredits)}</td>
                  <td className="border border-[#d9651a] py-2 px-1.5 text-center">{cfg.ncrfLevelMarathi}</td>
                  <td className="border border-[#d9651a] py-2 px-1.5 text-center font-bold">{toMarathiNum(col4)}</td>
                  <td className="border border-[#d9651a] py-2 px-1.5 text-center font-black text-[#b54809]">
                    {earned !== "" ? toMarathiNum(earned) : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const studentClassStr = String(student?.class || "").toLowerCase();
  const isClass3 = studentClassStr.includes("3") || studentClassStr.includes("३");
  const isClass4 = studentClassStr.includes("4") || studentClassStr.includes("४");
  const isClass5 = studentClassStr.includes("5") || studentClassStr.includes("५");

  return (
    <div
      className="prep-hpc-pdf hpc-pdf-document space-y-6"
      style={{ WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
    >
      {/* Pages 1 & 2: Cover Page (Foundational Style with पूर्वतयारी स्तर) + भाग अ (१) Preparatory Fields */}
      <FoundationalHpcPdf {...props} stageId="preparatory" onlyCoverAndPartA1 />

      {/* =========================================================================
          PAGE 3 (PDF Page 8 / पृष्ठ ४): भाग अ (२) — माझ्याबद्दलच्या गोष्टी
      ========================================================================= */}
      <PrepPageShell pageNo={4}>
        <div className="space-y-4">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 bg-gradient-to-r from-[#d9651a] to-[#ea8c3d] text-white px-7 py-1 rounded-full text-sm font-black shadow-xs">
              <span>★</span>
              <span>भाग अ (२) — माझ्याबद्दलच्या गोष्टी</span>
              <span>★</span>
            </span>
          </div>

          {/* Top Row: Green Name Box + Family Photo Box */}
          <div className="grid grid-cols-12 gap-4 items-start">
            <div className="col-span-7 bg-gradient-to-br from-[#2ea342] to-[#1e7e2f] rounded-2xl p-4 text-white space-y-3 shadow-sm border border-emerald-700/30">
              <div className="text-xs font-black tracking-wide">माझे नाव :</div>
              <div className="bg-white text-slate-900 rounded-xl px-3.5 py-2 text-sm font-black min-h-[36px] flex items-center shadow-inner">
                {studentName}
              </div>
              <div className="bg-white/95 text-[#1f7a2e] rounded-xl px-3.5 py-1.5 text-xs font-black text-center shadow-2xs">
                मी {studentAge ? toMarathiNum(studentAge) : "…………"} वर्षांचा/ची आहे.
              </div>
            </div>

            <div className="col-span-5 relative pt-2">
              <div className="bg-[#f7f1e6] border-2 border-amber-300/80 rounded-2xl p-3 pt-4 shadow-sm">
                <div className="text-center font-black text-xs text-slate-800 mb-2">माझे कुटुंब</div>
                <div className="bg-gradient-to-br from-[#3d6068] to-[#294349] h-32 rounded-xl flex items-center justify-center overflow-hidden shadow-inner border border-slate-600/30">
                  {profile?.familyPhotoUrl ? (
                    <SafePhoto
                      src={profile.familyPhotoUrl}
                      alt="माझे कुटुंब"
                      className="w-full h-full object-cover"
                      fallback={
                        <span className="text-[11px] font-bold text-white/85 px-2 text-center">
                          {profile?.familyDescription || ""}
                        </span>
                      }
                    />
                  ) : (
                    <span className="text-[11px] font-bold text-white/85 px-2 text-center">
                      {profile?.familyDescription || ""}
                    </span>
                  )}
                </div>
              </div>
              <div className="absolute -top-1 -right-2 size-14 rounded-full bg-[#d9651a] text-white text-[9px] font-black flex flex-col items-center justify-center text-center leading-tight shadow-sm">
                <span>चित्र</span>
                <span>चिकटवा</span>
                <span>किंवा काढा</span>
              </div>
            </div>
          </div>

          {/* Middle Row: Hand Diagram (Left) + माझ्या आवडत्या गोष्टी (Right) */}
          <div className="grid grid-cols-12 gap-4 items-stretch">
            <div className="col-span-7 relative flex flex-col items-center justify-between">
              {/* Hand outline with 5 labeled fingers (text centered inside each finger) */}
              <div className="relative w-full h-[310px] flex items-center justify-center">
                <svg viewBox="0 0 300 300" className="w-full h-full">
                  {/* Hand shape */}
                  <path
                    d="M 88 262 L 88 202 L 32 152 Q 20 140 31 128 Q 42 117 55 128 L 95 164 L 84 62 Q 82 44 98 43 Q 114 42 116 60 L 126 142 L 134 32 Q 135 14 151 14 Q 167 14 167 32 L 164 142 L 184 52 Q 188 35 204 39 Q 219 43 215 60 L 194 152 L 228 92 Q 237 77 251 85 Q 264 93 255 108 L 210 198 L 206 262 Z"
                    fill="#fffaf5"
                    stroke="#d9651a"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />

                  {/* Finger 1: Thumb */}
                  <g transform="rotate(42 64 162)">
                    <text x="64" y="158" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#b54809">
                      मला हे चांगले जमते …
                    </text>
                    <text x="64" y="169" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0f172a">
                      {(profile?.goodAt || "").slice(0, 18)}
                    </text>
                  </g>

                  {/* Finger 2: Index */}
                  <g transform="rotate(-94 103 102)">
                    <text x="103" y="98" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#b54809">
                      मला हे फारसे जमत नाही …
                    </text>
                    <text x="103" y="109" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0f172a">
                      {(profile?.notGoodAt || "").slice(0, 22)}
                    </text>
                  </g>

                  {/* Finger 3: Middle */}
                  <g transform="rotate(-90 149 84)">
                    <text x="149" y="80" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#b54809">
                      मला हे कौशल्य सुधारायचे आहे …
                    </text>
                    <text x="149" y="91" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0f172a">
                      {(profile?.skillToImprove || "").slice(0, 24)}
                    </text>
                  </g>

                  {/* Finger 4: Ring */}
                  <g transform="rotate(-77 195 102)">
                    <text x="195" y="98" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#b54809">
                      मला हे आवडते …
                    </text>
                    <text x="195" y="109" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0f172a">
                      {(profile?.whatILike || "").slice(0, 20)}
                    </text>
                  </g>

                  {/* Finger 5: Little */}
                  <g transform="rotate(-61 228 139)">
                    <text x="228" y="135" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#b54809">
                      मला हे आवडत नाही …
                    </text>
                    <text x="228" y="146" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#0f172a">
                      {(profile?.whatIDislike || "").slice(0, 18)}
                    </text>
                  </g>

                  {/* Palm label box */}
                  <rect x="82" y="242" width="130" height="32" rx="6" fill="#ffffff" stroke="#d9651a" strokeWidth="2.2" />
                  <text x="147" y="262" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#0f172a">
                    माझ्याबद्दलच्या गोष्टी …
                  </text>
                </svg>
              </div>
            </div>

            <div className="col-span-5 bg-[#ffd633] border-2 border-slate-900 rounded-2xl p-3.5 shadow-[4px_4px_0_#0f172a] space-y-3 flex flex-col justify-between">
              <div className="font-black text-xs text-slate-900">माझ्या आवडत्या गोष्टी …</div>
              {[
                { label: "खाद्यपदार्थ :", val: profile?.favoriteFood || "" },
                { label: "खेळ :", val: profile?.favoriteGame || "" },
                { label: "सण-उत्सव :", val: profile?.favoriteFestival || "" },
              ].map((it) => (
                <div key={it.label} className="bg-white rounded-xl p-2.5 space-y-1.5">
                  <div className="text-[11px] font-black text-slate-800">{it.label}</div>
                  <div className="text-[11px] font-bold text-slate-900 border-b border-slate-400 min-h-[18px] pb-0.5">
                    {it.val}
                  </div>
                  <div className="border-b border-slate-300 h-2.5" />
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Row: Pencil Ambition + Ideal Person (Left) & Three Things to Learn (Right) */}
          <div className="grid grid-cols-12 gap-4 items-stretch pt-2">
            <div className="col-span-7 space-y-3">
              <div className="font-black text-xs text-slate-900">मी मोठा/मोठी झाल्यावर मला व्हायचे आहे …</div>
              {/* Yellow Pencil Card */}
              <div className="flex items-stretch h-20">
                <div className="w-8 bg-[#f29aa3] rounded-l-lg border border-r-0 border-rose-300" />
                <div className="flex-1 bg-[#ffd633] px-3 py-2 flex items-center">
                  <div className="bg-white w-full h-full rounded px-2.5 py-1.5 text-xs font-bold text-slate-900 flex items-center">
                    {profile?.ambition || ""}
                  </div>
                </div>
                <div
                  className="w-8 bg-[#f7d8b5]"
                  style={{ clipPath: "polygon(0 0, 100% 50%, 0 100%)" }}
                />
              </div>

              {/* माझा आदर्श */}
              <div className="flex items-center gap-3 pt-1">
                <div className="size-14 rounded-full bg-[#d9651a] text-white font-black text-[11px] flex flex-col items-center justify-center text-center shrink-0">
                  <span>माझा</span>
                  <span>आदर्श</span>
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="text-[10.5px] font-black text-slate-800">मला प्रेरणा देणारी एक व्यक्ती :</div>
                  <div className="bg-[#f8decb] rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 border-b border-slate-700 flex-1 min-h-[18px]">
                      {profile?.roleModel || ""}
                    </span>
                    <span className="size-6 rounded bg-[#e8a33a] text-white text-xs font-black flex items-center justify-center">
                      १
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-span-5 bg-[#f7d4da] rounded-2xl p-3.5 flex flex-col justify-between">
              <div className="font-black text-xs text-slate-900 mb-2">
                या शैक्षणिक वर्षात मला शिकायच्या तीन गोष्टी :
              </div>
              <div className="flex items-center gap-2 flex-1">
                <div className="bg-white rounded-xl p-2.5 flex-1 space-y-2.5 h-full flex flex-col justify-center">
                  {[0, 1, 2].map((i) => (
                    <div key={i} className="border-b border-rose-300 text-[11px] font-bold text-slate-900 min-h-[18px] pb-0.5">
                      {threeThings[i] || ""}
                    </div>
                  ))}
                </div>
                <div className="text-3xl shrink-0">⏰</div>
              </div>
            </div>
          </div>
        </div>
      </PrepPageShell>

      {/* =========================================================================
          PAGE 5: भाग अ (३) — मला शाळेत कसे वाटते ? + सहाध्यायी १
      ========================================================================= */}
      <PrepPageShell pageNo={5}>
        <div className="space-y-4">
          <div className="space-y-2.5">
            <div className="text-center space-y-1">
              <span className="inline-flex items-center gap-2 bg-gradient-to-r from-[#d9651a] to-[#ea8c3d] text-white px-7 py-1 rounded-full text-xs font-black shadow-xs">
                भाग अ (३)
              </span>
              <h2 className="text-lg font-black text-[#c5530e]">मला शाळेत कसे वाटते ?</h2>
            </div>
            <div className="text-xs font-black text-[#d9651a]">
              प्रत्येक वाक्यासाठी सर्वाधिक योग्य पर्यायाला गोल करा.
            </div>

            <table className="w-full border-collapse border border-[#d9651a] text-xs">
              <tbody>
                {PREP_SCHOOL_FEELINGS_QUESTIONS.map((q) => {
                  const selected = profile?.schoolFeelings?.[q.id] || "";
                  return (
                    <tr key={q.id} className="border-b border-[#d9651a]">
                      <td className="w-[54%] bg-[#fdece0] p-1.5 font-bold text-slate-900 border-r border-[#d9651a] leading-snug">
                        {q.text}
                      </td>
                      <td className="w-[46%] bg-white p-1">
                        <FourScaleCells selected={selected} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* सहाध्यायी अभिप्राय — सहाध्यायी १ */}
          <div className="space-y-2 pt-2 border-t-2 border-dashed border-[#d9651a]/30">
            <div className="flex items-center justify-between border-b border-[#d9651a]/30 pb-1.5">
              <h2 className="text-lg font-black text-[#c5530e]">सहाध्यायी अभिप्राय</h2>
              <span className="px-4 py-0.5 rounded-full bg-gradient-to-r from-[#d9651a] to-[#ea8c3d] text-white text-xs font-black shadow-xs">
                सहाध्यायी १
              </span>
            </div>
            <div className="text-xs font-black text-[#d9651a]">
              प्रत्येक वाक्यासाठी सर्वाधिक योग्य पर्यायाला गोल करा.
            </div>

            <div className="flex items-center justify-between gap-5 text-xs font-bold text-slate-900">
              <div className="flex items-center gap-2 flex-1">
                <span className="whitespace-nowrap">माझे नाव :</span>
                <span className="border-b border-black flex-1 min-h-[16px] px-1">
                  {profile?.peerFeedback1?.myName || ""}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-1">
                <span className="whitespace-nowrap">माझ्या मित्र/मैत्रिणीचे नाव :</span>
                <span className="border-b border-black flex-1 min-h-[16px] px-1">
                  {profile?.peerFeedback1?.friendName || studentName}
                </span>
              </div>
            </div>

            <table className="w-full border-collapse border border-[#d9651a] text-xs">
              <tbody>
                {PREP_PEER_FEEDBACK_QUESTIONS.map((q) => {
                  const selected = profile?.peerFeedback1?.answers?.[q.id] || "";
                  return (
                    <tr key={q.id} className="border-b border-[#d9651a]">
                      <td className="w-[54%] bg-[#fdece0] p-1.5 font-bold text-slate-900 border-r border-[#d9651a] leading-snug">
                        {q.text}
                      </td>
                      <td className="w-[46%] bg-white p-1">
                        <FourScaleCells selected={selected} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </PrepPageShell>

      {/* =========================================================================
          PAGE 6: सहाध्यायी २ + तुमचे मूल महत्त्वाचे आहे ! (Resources + Q1-Q3)
      ========================================================================= */}
      <PrepPageShell pageNo={6}>
        <div className="space-y-3">
          {/* सहाध्यायी अभिप्राय — सहाध्यायी २ */}
          <div className="space-y-2">
            <div className="flex items-center justify-between border-b border-[#d9651a]/30 pb-1.5">
              <h2 className="text-lg font-black text-[#c5530e]">सहाध्यायी अभिप्राय</h2>
              <span className="px-4 py-0.5 rounded-full bg-gradient-to-r from-[#d9651a] to-[#ea8c3d] text-white text-xs font-black shadow-xs">
                सहाध्यायी २
              </span>
            </div>
            <div className="text-xs font-black text-[#d9651a]">
              प्रत्येक वाक्यासाठी सर्वाधिक योग्य पर्यायाला गोल करा.
            </div>

            <div className="flex items-center justify-between gap-5 text-xs font-bold text-slate-900">
              <div className="flex items-center gap-2 flex-1">
                <span className="whitespace-nowrap">माझे नाव :</span>
                <span className="border-b border-black flex-1 min-h-[16px] px-1">
                  {profile?.peerFeedback2?.myName || ""}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-1">
                <span className="whitespace-nowrap">माझ्या मित्र/मैत्रिणीचे नाव :</span>
                <span className="border-b border-black flex-1 min-h-[16px] px-1">
                  {profile?.peerFeedback2?.friendName || studentName}
                </span>
              </div>
            </div>

            <table className="w-full border-collapse border border-[#d9651a] text-xs">
              <tbody>
                {PREP_PEER_FEEDBACK_QUESTIONS.map((q) => {
                  const selected = profile?.peerFeedback2?.answers?.[q.id] || "";
                  return (
                    <tr key={q.id} className="border-b border-[#d9651a]">
                      <td className="w-[54%] bg-[#fdece0] p-1.5 font-bold text-slate-900 border-r border-[#d9651a] leading-snug">
                        {q.text}
                      </td>
                      <td className="w-[46%] bg-white p-1">
                        <FourScaleCells selected={selected} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* तुमचे मूल महत्त्वाचे आहे ! */}
          <div className="space-y-2 pt-2 border-t-2 border-dashed border-[#d9651a]/30">
            <div className="text-center">
              <span className="inline-flex items-center gap-2 bg-gradient-to-r from-[#d9651a] to-[#ea8c3d] text-white px-6 py-1 rounded-full text-sm font-black shadow-xs">
                तुमचे मूल महत्त्वाचे आहे !
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-black text-[#d9651a]">
                तुमच्या मुलासाठी घरी उपलब्ध असलेल्या साधनांवर खूण (✓) करा.
              </div>
              <div className="grid grid-cols-9 gap-1.5">
                {PREP_HOME_RESOURCES.map((res) => {
                  const checked = (profile?.homeResources || []).includes(res.id);
                  const iconMap: Record<string, string> = {
                    books: "📚",
                    newspaper: "📰",
                    toys_sports: "⚽",
                    phone_computer: "💻",
                    internet: "🌐",
                    radio: "📻",
                    broadcast: "📣",
                    tv: "📺",
                    cwsn_tools: "🖐️",
                  };
                  return (
                    <div key={res.id} className="flex flex-col items-center text-center gap-0.5">
                      <div
                        className={`w-full h-9 rounded-lg border flex items-center justify-center text-lg shadow-2xs ${
                          checked
                            ? "border-[#d9651a] bg-gradient-to-b from-[#fff3e6] to-[#fde4cc]"
                            : "border-[#d9651a]/60 bg-[#fffaf5]"
                        }`}
                      >
                        {iconMap[res.id] || "📦"}
                      </div>
                      <span className="text-[9px] font-bold text-slate-800 leading-tight min-h-[20px] flex items-center">
                        {res.label}
                      </span>
                      <span
                        className={`size-3.5 rounded border inline-flex items-center justify-center text-[9px] font-black ${
                          checked
                            ? "border-[#d9651a] bg-[#d9651a] text-white"
                            : "border-slate-600 bg-white text-transparent"
                        }`}
                      >
                        {checked ? "✓" : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800 pt-0.5">
                <span>इतर काही (कृपया नमूद करा) :</span>
                <span className="border-b border-black flex-1 min-h-[16px] px-1">
                  {profile?.homeResourcesOther || ""}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <h3 className="text-center text-sm font-black text-[#d9651a]">
                मला तुमच्या मुलाला अधिक चांगले कसे जाणून घेता येईल ?
              </h3>
              <table className="w-full border-collapse border border-[#d9651a] text-xs">
                <tbody>
                  {PREP_PARENT_CHILD_QUESTIONS.slice(0, 3).map((q) => {
                    const selected = profile?.parentChildQuestions?.[q.id] || "";
                    return (
                      <tr key={q.id} className="border-b border-[#d9651a]">
                        <td className="w-[54%] bg-[#fdece0] p-1.5 font-bold text-slate-900 border-r border-[#d9651a] leading-snug">
                          {q.text}
                        </td>
                        <td className="w-[46%] bg-white p-1">
                          <FourScaleCells selected={selected} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </PrepPageShell>

      {/* =========================================================================
          PAGE 7: पालक अभिप्राय Q4-Q11 + साहाय्याची गरज
      ========================================================================= */}
      <PrepPageShell pageNo={7}>
        <div className="space-y-3.5">
          <table className="w-full border-collapse border border-[#d9651a] text-xs">
            <tbody>
              {PREP_PARENT_CHILD_QUESTIONS.slice(3).map((q) => {
                const selected = profile?.parentChildQuestions?.[q.id] || "";
                return (
                  <tr key={q.id} className="border-b border-[#d9651a]">
                    <td className="w-[54%] bg-[#fdece0] p-1.5 font-bold text-slate-900 border-r border-[#d9651a] leading-snug">
                      {q.text}
                    </td>
                    <td className="w-[46%] bg-white p-1">
                      <FourScaleCells selected={selected} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* माझ्या मुलाला यामध्ये साहाय्याची गरज आहे… */}
          <div className="border border-[#d9651a] overflow-hidden">
            <div className="bg-[#d9651a] text-white font-black text-center py-2 text-sm">
              माझ्या मुलाला यामध्ये साहाय्याची गरज आहे…
            </div>
            <div className="bg-[#fffaf5] p-3.5 grid grid-cols-2 gap-x-6 gap-y-2.5 text-xs font-bold text-slate-900">
              {PREP_CHILD_HELP_AREAS.map((area) => {
                const checked = (profile?.childNeedsHelpIn || []).includes(area.id);
                return (
                  <div key={area.id} className="flex items-center gap-2">
                    <span className="size-4 border border-slate-700 bg-white inline-flex items-center justify-center text-[10px] font-black text-[#d9651a] shrink-0">
                      {checked ? "✓" : ""}
                    </span>
                    <span>{area.label}</span>
                  </div>
                );
              })}
              <div className="col-span-2 flex items-center gap-2 pt-1">
                <span className="size-4 border border-slate-700 bg-white inline-flex items-center justify-center text-[10px] font-black text-[#d9651a] shrink-0">
                  {profile?.childNeedsHelpOther ? "✓" : ""}
                </span>
                <span>इतर विषय क्षेत्रे — नमूद करा :</span>
                <span className="border-b border-black flex-1 min-h-[18px] px-1">
                  {profile?.childNeedsHelpOther || ""}
                </span>
              </div>
            </div>
          </div>
        </div>
      </PrepPageShell>

      {/* =========================================================================
          PAGES 9–26 (PDF Pages 14–31 / पृष्ठ १०–२७): भाग ब — 6 Subjects × 3 Pages
      ========================================================================= */}
      {PREPARATORY_AREAS.map((area, areaIdx) => {
        const basePage = 8 + areaIdx * 2;
        const data = getAreaData(area.id);
        const tpl = PREP_SUBJECT_TEMPLATES[area.id] || PREP_SUBJECT_TEMPLATES.prep_r1;
        const isArtsOrPe = area.id === "prep_arts" || area.id === "prep_pe";
        const subjectTitle =
          area.id === "prep_arts"
            ? "अध्ययन मानक १ व २ : कला शिक्षण (AE)\nदृश्यकला (VA) / रंगभूमी (T) / संगीत (MU) / नृत्य व हालचाल (DM)"
            : area.id === "prep_pe"
            ? "अध्ययन मानक १ व २ : शारीरिक शिक्षण व कल्याण"
            : area.nameMarathi;

        const goalsText =
          (data?.selectedGoalIds || []).map(resolveGoalLabel).filter(Boolean).join("\n") || "-";
        const compsText =
          (data?.selectedCompetencyIds || []).map(resolveCompLabel).filter(Boolean).join("\n") || "-";
        const fallbackAct =
          (!data?.activity1Title || !(data?.assessmentQuestions || []).some(Boolean)) &&
          (data?.selectedCompetencyIds || []).length > 0
            ? stageActivities.find((a) => {
                const aComp = (a.competencyCode || "").replace(/^CUSTOM[-_]/i, "").trim().toLowerCase();
                const matchesComp = (data?.selectedCompetencyIds || []).some(
                  (cid) => cid.replace(/^CUSTOM[-_]/i, "").replace(/^(1st|2nd|3rd|4th|5th|6th|7th|8th)[-_]/i, "").trim().toLowerCase() === aComp
                );
                const matchesClass = !a.classId || a.classId === "all" || a.classId === student?.class;
                return matchesComp && matchesClass;
              })
            : undefined;

        const loText =
          [...(data?.selectedLearningOutcomes || []), data?.activity1Outcome]
            .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
            .join("\n") || "-";
        const activityText =
          [
            data?.activity1Title || fallbackAct?.activityTitle,
            data?.activity1Description || fallbackAct?.activityDescription,
          ]
            .filter(Boolean)
            .join("\n") || "-";
        const effectiveQuestions =
          (data?.assessmentQuestions || []).filter(Boolean).length > 0
            ? (data?.assessmentQuestions || []).filter(Boolean)
            : (fallbackAct?.questions || []).filter(Boolean);
        const assessmentText =
          [...effectiveQuestions, data?.assessmentEvidence].filter(Boolean).join("\n") || "-";

        const findRubricDesc = (dimKey: "awareness" | "sensitivity" | "creativity", lvl: "beginner" | "proficient" | "advanced") => {
          const customDesc = data?.rubricDescriptions?.[dimKey]?.[lvl];
          if (customDesc) return customDesc;
          const dimKeyword = dimKey === "awareness" ? "जाणीव" : dimKey === "sensitivity" ? "संवेदन" : "सर्जन";
          const actTitle = (data?.activity1Title || "").toLowerCase().slice(0, 15);
          const matched = stageRubrics.find(
            (r) =>
              (r.dimension || "").includes(dimKeyword) &&
              ((actTitle && (r.activityTitle || "").toLowerCase().includes(actTitle)) ||
                (data?.selectedCompetencyIds || []).some((cid) =>
                  (r.competencyCode || "").toLowerCase() === cid.replace(/^CUSTOM[-_]/i, "").toLowerCase()
                ))
          );
          if (matched && matched[lvl]) return matched[lvl];
          return tpl.rubrics[dimKey][lvl];
        };

        const dims = [
          { key: "awareness", field: "awarenessLevel", label: "जाणीवजागृती" },
          { key: "sensitivity", field: "sensitivityLevel", label: "संवेदनशीलता" },
          { key: "creativity", field: "creativityLevel", label: "सर्जनशीलता" },
        ] as const;

        return (
          <React.Fragment key={area.id}>
            {/* Subject Page 1: रचनात्मक मूल्यमापन आराखडा + मूल्यमापन रुब्रिक */}
            <PrepPageShell pageNo={basePage}>
              <div className="space-y-3">
                {areaIdx === 0 && (
                  <div className="text-center">
                    <span className="inline-flex items-center gap-2 bg-gradient-to-r from-[#d9651a] to-[#ea8c3d] text-white px-7 py-1 rounded-full text-sm font-black shadow-xs">
                      <span>★</span>
                      <span>भाग ब — रचनात्मक मूल्यमापन</span>
                      <span>★</span>
                    </span>
                  </div>
                )}

                <div>
                  <table className="w-full border-collapse border border-[#d9651a] text-xs">
                    <thead>
                      <tr>
                        <th
                          colSpan={2}
                          style={{ backgroundColor: "#d9651a", color: "#ffffff" }}
                          className="bg-[#d9651a] text-white font-black text-center py-1.5 text-sm"
                        >
                          रचनात्मक मूल्यमापन आराखडा
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="w-[28%] bg-[#fdece0] border border-[#d9651a] p-1.5 font-black align-top">विषय</td>
                        <td className="bg-[#fdece0] border border-[#d9651a] p-1.5 font-black whitespace-pre-line">
                          {subjectTitle}
                        </td>
                      </tr>
                      <tr>
                        <td className="bg-[#fdece0] border border-[#d9651a] p-1.5 font-black align-top">
                          <div>अभ्यासक्रमाची ध्येये</div>
                          <div className="text-[10.5px] font-semibold italic">(एक किंवा अधिक निवडता येतील)</div>
                        </td>
                        <td className="bg-white border border-[#d9651a] p-1.5 min-h-[34px] font-semibold whitespace-pre-line leading-snug">
                          {goalsText}
                        </td>
                      </tr>
                      <tr>
                        <td className="bg-[#fdece0] border border-[#d9651a] p-1.5 font-black align-top">
                          <div>क्षमता</div>
                          <div className="text-[10.5px] font-semibold italic">(एक किंवा अधिक निवडता येतील)</div>
                        </td>
                        <td className="bg-white border border-[#d9651a] p-1.5 min-h-[34px] font-semibold whitespace-pre-line leading-snug">
                          {compsText}
                        </td>
                      </tr>
                      <tr>
                        <td className="bg-[#fdece0] border border-[#d9651a] p-1.5 font-black align-top">अध्ययन निष्पत्ती</td>
                        <td className="bg-white border border-[#d9651a] p-1.5 min-h-[38px] font-semibold whitespace-pre-line leading-snug">
                          {loText}
                        </td>
                      </tr>
                      <tr>
                        <td className="bg-[#fdece0] border border-[#d9651a] p-1.5 font-black align-top">उपक्रम</td>
                        <td className="bg-white border border-[#d9651a] p-1.5 min-h-[76px] align-top font-semibold whitespace-pre-line leading-snug">
                          {activityText}
                        </td>
                      </tr>
                      <tr>
                        <td className="bg-[#fdece0] border border-[#d9651a] p-1.5 font-black align-top">मूल्यमापन</td>
                        <td className="bg-white border border-[#d9651a] p-1.5 min-h-[76px] align-top font-semibold whitespace-pre-line leading-snug">
                          {assessmentText}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <p className="text-[10.5px] font-bold text-slate-800 mt-1">
                    टीप : शिक्षकाने संबंधित स्तरासाठी नमूद केलेली अभ्यासक्रमाची क्षेत्रे, अभ्यासक्रमाची ध्येये, क्षमता व अध्ययन निष्पत्ती यांची दखल घेणे आवश्यक आहे.
                  </p>
                </div>

                <div>
                  <table className="w-full border-collapse border border-[#d9651a] text-[11.5px]">
                    <thead>
                      <tr>
                        <th
                          colSpan={4}
                          style={{ backgroundColor: "#d9651a", color: "#ffffff" }}
                          className="bg-[#d9651a] text-white font-black text-center py-1.5 text-sm"
                        >
                          मूल्यमापन रुब्रिक
                        </th>
                      </tr>
                      <tr className="bg-[#f3a86b] text-slate-900 font-black text-center">
                        <th style={{ backgroundColor: "#f3a86b", color: "#0f172a" }} className="border border-[#d9651a] py-1.5 px-2 w-[22%]">क्षमता</th>
                        <th style={{ backgroundColor: "#f3a86b", color: "#0f172a" }} className="border border-[#d9651a] py-1.5 px-2 w-[26%]">प्रारंभिक</th>
                        <th style={{ backgroundColor: "#f3a86b", color: "#0f172a" }} className="border border-[#d9651a] py-1.5 px-2 w-[26%]">प्रवीण</th>
                        <th style={{ backgroundColor: "#f3a86b", color: "#0f172a" }} className="border border-[#d9651a] py-1.5 px-2 w-[26%]">प्रगत</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dims.map((d) => {
                        const sel = data?.[d.field] || "";
                        return (
                          <tr key={d.key}>
                            <td className="bg-[#fdece0] border border-[#d9651a] p-2 font-black">{d.label}</td>
                            {(["beginner", "proficient", "advanced"] as const).map((lvl) => {
                              const desc = findRubricDesc(d.key, lvl);
                              const active = sel === lvl;
                              return (
                                <td
                                  key={lvl}
                                  className={`border border-[#d9651a] p-1.5 align-top text-[11px] leading-snug ${
                                    active ? "bg-amber-50 font-bold text-slate-900" : "bg-white text-slate-700"
                                  }`}
                                >
                                  {active && <span className="text-[#d9651a] font-black mr-1">✓</span>}
                                  {desc}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="text-[9.5px] font-bold text-slate-800 mt-1">
                    टीप : प्रत्येक विद्यार्थ्यांच्या या उपक्रमातील प्रत्येक क्षमतेसाठीच्या कामगिरीनुसार योग्य कामगिरी स्तरावर खूण (✓) करा.
                  </p>
                  {isArtsOrPe && (
                    <p className="text-[8.5px] text-slate-700 leading-tight mt-1">
                      टीप : “अध्ययन मानक १ मध्ये या अभ्यासक्रम क्षेत्रासाठीची अभ्यासक्रमाची ध्येये व क्षमता यांचा संपूर्ण परिघ दिलेला आहे. कला किंवा शारीरिक शिक्षणासाठी आवश्यक संसाधने उपलब्ध करून देणे शक्य होताच सर्व शाळांनी हे साध्य करावे. अध्ययन मानक १ मध्ये अध्ययन मानक २ हा उपसंच समाविष्ट आहे; तो या NCF च्या अंमलबजावणीच्या सुरुवातीपासूनच सर्व शाळांनी साध्य करणे शक्य आहे व केले पाहिजे.” (NCFSE, २०२३, १.५.१, परिच्छेद क)
                    </p>
                  )}
                </div>
              </div>
            </PrepPageShell>

            {/* Subject Page 2: शिक्षकांचा अभिप्राय + निरीक्षण नोंदी + आव्हाने व उपाय + स्वयं-मूल्यमापन */}
            <PrepPageShell pageNo={basePage + 1}>
              <div className="space-y-3">
                <div>
                  <table className="w-full border-collapse border border-[#d9651a] text-xs">
                    <thead>
                      <tr>
                        <th
                          colSpan={4}
                          style={{ backgroundColor: "#d9651a", color: "#ffffff" }}
                          className="bg-[#d9651a] text-white font-black text-center py-1 text-sm"
                        >
                          शिक्षकांचा अभिप्राय
                        </th>
                      </tr>
                      <tr className="bg-[#f3a86b] text-slate-900 font-black text-center">
                        <th rowSpan={2} style={{ backgroundColor: "#f3a86b", color: "#0f172a" }} className="border border-[#d9651a] py-1 px-2 w-[25%]">क्षमता</th>
                        <th colSpan={3} style={{ backgroundColor: "#f3a86b", color: "#0f172a" }} className="border border-[#d9651a] py-1 px-2">मुख्य कामगिरी स्तर वर्णके</th>
                      </tr>
                      <tr className="bg-[#fdece0] text-slate-900 font-black text-center">
                        <th style={{ backgroundColor: "#fdece0", color: "#0f172a" }} className="border border-[#d9651a] py-1 px-2 w-[25%]">प्रारंभिक</th>
                        <th style={{ backgroundColor: "#fdece0", color: "#0f172a" }} className="border border-[#d9651a] py-1 px-2 w-[25%]">प्रवीण</th>
                        <th style={{ backgroundColor: "#fdece0", color: "#0f172a" }} className="border border-[#d9651a] py-1 px-2 w-[25%]">प्रगत</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dims.map((d) => {
                        const sel = data?.[d.field] || "";
                        return (
                          <tr key={d.key}>
                            <td className="bg-[#fdece0] border border-[#d9651a] p-1.5 font-black">{d.label}</td>
                            {(["beginner", "proficient", "advanced"] as const).map((lvl) => (
                              <td key={lvl} className="bg-white border border-[#d9651a] p-1.5 text-center font-black text-sm text-[#d9651a]">
                                {sel === lvl ? "✔" : ""}
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="text-[10px] font-bold text-slate-800 mt-0.5">
                    *प्रत्येक क्षमतेचा कामगिरी स्तर दर्शवण्यासाठी (✔) खूण करा.
                  </p>
                </div>

                {/* निरीक्षण नोंदी */}
                <div className="border border-[#d9651a]">
                  <div className="bg-[#d9651a] text-white font-black px-3 py-1 text-xs">निरीक्षण नोंदी</div>
                  <div className="bg-white p-2 min-h-[54px] text-xs font-medium text-slate-800 whitespace-pre-line leading-snug">
                    {data?.threeSixty?.teacherRemarks?.observation || "-"}
                  </div>
                </div>

                {/* विद्यार्थ्याने कशी कामगिरी केली याचा विचार करा (शिक्षकांसाठी) */}
                <table className="w-full border-collapse border border-[#d9651a] text-xs">
                  <thead>
                    <tr>
                      <th
                        colSpan={2}
                        style={{ backgroundColor: "#d9651a", color: "#ffffff" }}
                        className="bg-[#d9651a] text-white font-black text-left px-3 py-1 text-xs"
                      >
                        विद्यार्थ्याने कशी कामगिरी केली याचा विचार करा (शिक्षकांसाठी)
                      </th>
                    </tr>
                    <tr className="bg-[#fff7f0] text-slate-900 font-black">
                      <th style={{ backgroundColor: "#fff7f0", color: "#0f172a" }} className="border border-[#d9651a] px-2.5 py-1 text-left w-1/2">
                        विद्यार्थ्याला कोणती आव्हाने आली ?
                      </th>
                      <th style={{ backgroundColor: "#fff7f0", color: "#0f172a" }} className="border border-[#d9651a] px-2.5 py-1 text-left w-1/2">
                        ती आव्हाने कशी दूर केली गेली ?
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-[#d9651a] p-2 min-h-[50px] align-top bg-white text-xs font-medium text-slate-800 whitespace-pre-line leading-snug">
                        {data?.teacherChallenges || "-"}
                      </td>
                      <td className="border border-[#d9651a] p-2 min-h-[50px] align-top bg-white text-xs font-medium text-slate-800 whitespace-pre-line leading-snug">
                        {data?.teacherChallengesResolved || "-"}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* स्वयं-मूल्यमापन (8 विधाने) */}
                <div className="border border-[#d9651a]">
                  <div className="bg-[#d9651a] text-white font-black px-3 py-1 text-xs flex items-center justify-between">
                    <span>स्वयं-मूल्यमापन</span>
                    <span className="text-[10px] font-semibold">प्रत्येक विधानासाठी इमोजीला रंग भरा</span>
                  </div>
                  <div className="divide-y divide-[#d9651a]">
                    {PREP_SELF_ASSESSMENT_QUESTIONS.map((q) => (
                      <div key={q.id} className="grid grid-cols-12 items-center bg-white py-1.5 px-2.5">
                        <div className="col-span-7 text-xs font-semibold text-slate-900 pr-2 leading-snug">{q.text}</div>
                        <div className="col-span-5">
                          <ThreeScaleCells selected={data?.prepSelfAssessment?.[q.id]} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </PrepPageShell>
          </React.Fragment>
        );
      })}

      {/* =========================================================================
          PAGES 27–28 (PDF Pages 32–33 / पृष्ठ २८–२९): भाग क — शैक्षणिक वर्षाचा सारांश
      ========================================================================= */}
      <PrepPageShell pageNo={20}>
        <div className="space-y-4">
          <div className="text-center space-y-1.5">
            <span className="inline-flex items-center gap-2 bg-gradient-to-r from-[#d9651a] to-[#ea8c3d] text-white px-7 py-1 rounded-full text-sm font-black shadow-xs">
              <span>★</span>
              <span>भाग क — शैक्षणिक वर्षाचा सारांश</span>
              <span>★</span>
            </span>
            <p className="text-[10px] font-semibold text-slate-700">
              योग्य कामगिरी स्तर वर्णकावर खूण करा आणि संपूर्ण शैक्षणिक वर्षातील कामगिरीच्या आधारे प्रत्येक प्रवर्गासाठी निरीक्षण नोंद लिहा.
            </p>
          </div>
          {renderPartKSubjectBlock("prep_r1", "भाषा शिक्षण (R1)", annualSummary?.areaSummaries?.prep_r1)}
          {renderPartKSubjectBlock("prep_r2", "भाषा शिक्षण (R2)", annualSummary?.areaSummaries?.prep_r2)}
          {renderPartKSubjectBlock("prep_math", "गणित शिक्षण", annualSummary?.areaSummaries?.prep_math)}
        </div>
      </PrepPageShell>

      <PrepPageShell pageNo={21}>
        <div className="space-y-5">
          {renderPartKSubjectBlock("prep_evs", "आपल्या भोवतालचे जग", annualSummary?.areaSummaries?.prep_evs)}
          {renderPartKSubjectBlock("prep_arts", "कला शिक्षण", annualSummary?.areaSummaries?.prep_arts)}
          {renderPartKSubjectBlock("prep_pe", "शारीरिक शिक्षण व कल्याण", annualSummary?.areaSummaries?.prep_pe)}
        </div>
      </PrepPageShell>

      {/* =========================================================================
          PAGE 29 (PDF Page 34 / पृष्ठ ३०): एकूण
      ========================================================================= */}
      <PrepPageShell pageNo={22}>
        <div className="space-y-5">
          <table className="w-full border-collapse border border-[#d9651a] text-xs">
            <thead>
              <tr>
                <th
                  colSpan={2}
                  rowSpan={2}
                  style={{ backgroundColor: "#fdece0", color: "#0f172a" }}
                  className="border border-[#d9651a] bg-[#fdece0] text-slate-900 font-black text-base text-center w-[48%] px-2 py-2"
                >
                  एकूण
                </th>
                <th
                  colSpan={3}
                  style={{ backgroundColor: "#e07126", color: "#ffffff" }}
                  className="border border-[#d9651a] bg-[#e07126] text-white font-black text-[11px] py-1 text-center"
                >
                  कामगिरी स्तर वर्णके
                </th>
              </tr>
              <tr className="bg-white">
                <th style={{ backgroundColor: "#ffffff" }} className="border border-[#d9651a] py-1 px-1 w-[17.3%]">
                  <GaugeBadge level="beginner" />
                </th>
                <th style={{ backgroundColor: "#ffffff" }} className="border border-[#d9651a] py-1 px-1 w-[17.3%]">
                  <GaugeBadge level="proficient" />
                </th>
                <th style={{ backgroundColor: "#ffffff" }} className="border border-[#d9651a] py-1 px-1 w-[17.3%]">
                  <GaugeBadge level="advanced" />
                </th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  { key: "awareness", label: "जाणीवजागृती" },
                  { key: "sensitivity", label: "संवेदनशीलता" },
                  { key: "creativity", label: "सर्जनशीलता" },
                ] as const
              ).map((d, idx) => {
                const selected = annualSummary?.overallCompetencyLevels?.[d.key] || "";
                return (
                  <tr key={d.key}>
                    {idx === 0 && (
                      <td rowSpan={3} className="border border-[#d9651a] bg-white font-black text-center w-[16%]">
                        क्षमता
                      </td>
                    )}
                    <td className="border border-[#d9651a] bg-[#fdece0] font-bold px-2.5 py-2 w-[32%]">
                      {d.label}
                    </td>
                    {(["beginner", "proficient", "advanced"] as const).map((lvl) => (
                      <td key={lvl} className="border border-[#d9651a] text-center py-1.5">
                        <span className="inline-flex items-center justify-center size-4 border border-slate-700 bg-white text-[10px] font-black text-[#d9651a]">
                          {selected === lvl ? "✓" : ""}
                        </span>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="space-y-4 pt-2">
            {annualSummary?.overallObservationNote || annualSummary?.finalTeacherRemarks ? (
              <div className="text-xs font-semibold text-slate-800 leading-[28px] border-b border-indigo-400/70 pb-2 whitespace-pre-line">
                {[annualSummary?.overallObservationNote, annualSummary?.finalTeacherRemarks, annualSummary?.recommendationsForNextClass]
                  .filter(Boolean)
                  .join("\n\n")}
              </div>
            ) : (
              Array.from({ length: 14 }).map((_, i) => (
                <div key={i} className="border-b border-indigo-400/70 h-5" />
              ))
            )}
          </div>
        </div>
      </PrepPageShell>

      {/* =========================================================================
          PAGE 30 (PDF Page 35 / पृष्ठ ३१): HPC द्वारे मिळवलेले श्रेयांक + इयत्ता ३ वी
      ========================================================================= */}
      <PrepPageShell pageNo={23}>
        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 bg-gradient-to-r from-[#d9651a] to-[#ea8c3d] text-white px-5 py-1 rounded-full text-sm font-black shadow-xs">
                HPC द्वारे मिळवलेले श्रेयांक
              </span>
              <span className="text-[10px] font-bold text-slate-600">राष्ट्रीय श्रेयांक आराखडा (NCrF)</span>
            </div>
            <table className="w-full border-collapse border border-[#d9651a] text-[11.5px] text-center">
              <thead>
                <tr className="bg-[#d9651a] text-white font-black">
                  <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] p-2">टप्पा / गट / शैक्षणिक कार्यक्रम</th>
                  <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] p-2">उत्तीर्ण शालेय इयत्ता / दरवर्षी मिळवलेले श्रेयांक</th>
                  <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] p-2">HPC पूर्ण केल्याने मिळवलेले श्रेयांक (७०%)</th>
                  <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] p-2">VET व कौशल्य पात्रतांच्या शैक्षणिक समतुल्यतेसाठी अतिरिक्त आवश्यकता</th>
                  <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] p-2">सामायिक राष्ट्रीय श्रेयांक आराखडा स्तर</th>
                  <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] p-2">मिळवलेले एकूण श्रेयांक-गुण</th>
                  <th style={{ backgroundColor: "#d9651a", color: "#ffffff" }} className="border border-[#d9651a] p-2">HPC पूर्ण केल्याने मिळवलेले श्रेयांक-गुण (७०%)</th>
                </tr>
              </thead>
              <tbody className="font-semibold text-slate-900 bg-white">
                <tr>
                  <td rowSpan={3} className="border border-[#d9651a] p-2 font-black bg-[#fff7f0]">
                    <div>इयत्ता ३, ४ व ५</div>
                    <div>१००० तास/वर्ष</div>
                  </td>
                  <td className="border border-[#d9651a] p-2">इयत्ता ३ / ३३</td>
                  <td rowSpan={3} className="border border-[#d9651a] p-2 font-black">२३.१</td>
                  <td rowSpan={3} className="border border-[#d9651a] p-2 text-[9.5px] leading-snug">
                    सक्षम प्राधिकरणाकडून इयत्ता ३ किंवा इयत्ता ५ च्या प्रमाणपत्रासाठी NSQF स्तर १/२ वरील पायाभूत साक्षरता व संख्याज्ञान
                  </td>
                  <td className="border border-[#d9651a] p-2">०.६</td>
                  <td className="border border-[#d9651a] p-2">२०</td>
                  <td className="border border-[#d9651a] p-2">१४</td>
                </tr>
                <tr>
                  <td className="border border-[#d9651a] p-2">इयत्ता ४ / ३३</td>
                  <td className="border border-[#d9651a] p-2">०.८</td>
                  <td className="border border-[#d9651a] p-2">२६</td>
                  <td className="border border-[#d9651a] p-2">१८</td>
                </tr>
                <tr>
                  <td className="border border-[#d9651a] p-2">इयत्ता ५ / ३३</td>
                  <td className="border border-[#d9651a] p-2">१.०</td>
                  <td className="border border-[#d9651a] p-2">३३</td>
                  <td className="border border-[#d9651a] p-2">२३</td>
                </tr>
              </tbody>
            </table>
            <p className="text-[10px] font-bold text-slate-800">
              टीप : प्रत्येक वर्षासाठीचे एकूण श्रेयांक NCF (राष्ट्रीय अभ्यासक्रम आराखडा) मध्ये नमूद केलेल्या तासांच्या प्रमाणात असणे आवश्यक आहे.
            </p>
          </div>

          {renderCreditTable("3rd", isClass3 || (!isClass4 && !isClass5))}
        </div>
      </PrepPageShell>

      {/* =========================================================================
          PAGE 31 (PDF Page 36 / पृष्ठ ३२): इयत्ता ४ वी व इयत्ता ५ वी श्रेयांक
      ========================================================================= */}
      <PrepPageShell pageNo={24}>
        <div className="space-y-8">
          {renderCreditTable("4th", isClass4)}
          {renderCreditTable("5th", isClass5)}
        </div>
      </PrepPageShell>
    </div>
  );
}
