import React from "react";
import { FoundationalHpcPdf } from "./FoundationalHpcPdf";
import { StudentInfoSummary, matchHpcAreaSubject } from "../services/hpcService";
import {
  HpcStudentProfile,
  HpcSessionAssessment,
  HpcAnnualSummary,
  HpcDynamicRubric,
  HpcDynamicActivity,
  HpcAreaAssessment,
} from "../types/hpc";
import { MIDDLE_AREAS, HPC_CURRICULAR_GOALS, HPC_COMPETENCIES } from "../data/hpcCurricularGoals";
import { HPC_CORE_RUBRICS } from "../data/hpcRubrics";
import {
  MIDDLE_ABOUT_ME_PROMPTS,
  MIDDLE_HOME_RESOURCES,
  MIDDLE_PARENT_UNDERSTANDING_QUESTIONS,
  MIDDLE_PARENT_HELP_AREAS,
  MIDDLE_ACTIVITY_APPROACHES,
  MIDDLE_SUBJECT_RUBRIC_PREFIX,
  MIDDLE_SELF_REFLECTION_QUESTIONS,
  MIDDLE_SELF_PROGRESS_GRID,
  MIDDLE_PEER_QUESTIONS,
  MIDDLE_PEER_PROGRESS_GRID,
  MIDDLE_TEACHER_STRENGTHS,
  MIDDLE_TEACHER_BARRIERS,
  MIDDLE_CLASS_CREDIT_CONFIG,
  MIDDLE_CREDIT_SUBJECT_ROWS,
  computeLevelFromCount,
} from "../data/middleHpcData";

export interface MiddleHpcPdfProps {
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

const PDF_SUBJECT_TITLE: Record<string, string> = {
  mid_r1: "भाषा शिक्षण (R1)",
  mid_r2: "भाषा शिक्षण (R2)",
  mid_r3: "भाषा शिक्षण (R3)",
  mid_math: "गणित शिक्षण",
  mid_science: "विज्ञान शिक्षण",
  mid_social_science: "समाजशास्त्र शिक्षण",
  mid_arts: "कला शिक्षण",
  mid_pe: "शारीरिक शिक्षण व कल्याण",
  mid_vocational: "कौशल्य शिक्षण",
};

function MiddlePageShell({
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
      className={`pdf-page w-[794px] h-[1123px] max-h-[1123px] overflow-hidden px-8 pt-6 pb-5 mx-auto bg-white border border-orange-200/80 shadow-md flex flex-col justify-between relative box-border text-[11.5px] font-sans text-slate-900 ${className}`}
    >
      {/* Top-right dual orange corner triangle matching official PDF */}
      <div
        className="absolute top-0 right-0 w-24 h-14 pointer-events-none"
        style={{ background: "linear-gradient(225deg, #f3b178 45%, transparent 45%)" }}
      />
      <div
        className="absolute top-0 right-0 w-16 h-10 pointer-events-none"
        style={{ background: "linear-gradient(225deg, #d9651a 50%, transparent 50%)" }}
      />
      {/* Bottom-left orange corner triangle */}
      <div
        className="absolute bottom-0 left-0 w-20 h-12 pointer-events-none"
        style={{ background: "linear-gradient(45deg, #d9651a 48%, transparent 48%)" }}
      />
      {/* Bottom-right soft peach accent */}
      <div
        className="absolute bottom-0 right-0 w-24 h-12 pointer-events-none"
        style={{ background: "linear-gradient(315deg, #fde4cf 48%, transparent 48%)" }}
      />

      <div className="flex-1 flex flex-col min-h-0 relative z-10">{children}</div>

      <div className="pt-1 text-center text-[10.5px] font-bold text-slate-700 relative z-10">
        {toMarathiNum(pageNo)}
      </div>
    </div>
  );
}

/**
 * 4-option smiley scale used in भाग अ (४) & सहाध्यायी अभिप्राय (हो / कधीकधी / नाही / खात्री नाही)
 * and स्वयं-चिंतन (हो / काही प्रमाणात / नाही / खात्री नाही).
 */
function FourEmojiScale({
  selected,
  secondLabel = "कधीकधी",
  secondValue = "sometimes",
}: {
  selected?: string;
  secondLabel?: string;
  secondValue?: string;
}) {
  const opts = [
    { key: "yes", label: "हो", emoji: "👍", ring: "border-emerald-500 bg-emerald-50 text-emerald-700" },
    { key: secondValue, label: secondLabel, emoji: "😐", ring: "border-amber-500 bg-amber-50 text-amber-700" },
    { key: "no", label: "नाही", emoji: "👎", ring: "border-rose-500 bg-rose-50 text-rose-700" },
    { key: "not_sure", label: "खात्री नाही", emoji: "??", ring: "border-slate-500 bg-slate-100 text-slate-700" },
  ];
  return (
    <div className="grid grid-cols-4 gap-1.5 items-center py-0.5 px-1">
      {opts.map((o) => {
        const isSel = selected === o.key;
        return (
          <div key={o.key} className="flex flex-col items-center">
            <div
              className={`size-7 rounded-full border flex items-center justify-center text-[11px] leading-none relative ${
                isSel ? `${o.ring} ring-2 font-black` : "bg-white border-amber-400/80 text-slate-600"
              }`}
            >
              <span>{o.emoji}</span>
              {isSel && (
                <span className="absolute -top-1 -right-1 size-3.5 rounded-full bg-[#d9651a] text-white text-[8px] font-black flex items-center justify-center">
                  ✓
                </span>
              )}
            </div>
            <span className={`text-[9px] mt-0.5 leading-tight text-center ${isSel ? "font-black text-[#b54809]" : "font-semibold text-slate-700"}`}>
              {o.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Speedometer gauge icon for भाग क (प्रारंभिक / प्रवीण / प्रगत) matching PDF pages 47-50.
 */
function GaugeHeader({ level }: { level: "beginner" | "proficient" | "advanced" }) {
  const angle = level === "beginner" ? -45 : level === "proficient" ? 0 : 45;
  const label = level === "beginner" ? "प्रारंभिक" : level === "proficient" ? "प्रवीण" : "प्रगत";
  return (
    <div className="flex flex-col items-center justify-center py-0.5">
      <svg width="46" height="25" viewBox="0 0 60 34">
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

/**
 * Official 360-Degree Progress Wheel (विद्यार्थ्याचे प्रगती चक्र) matching PDF Page 14, 18, 22...
 */
function ProgressWheelSvg({
  teacherLevels,
  selfLevels,
  peerLevels,
}: {
  teacherLevels: { awareness: string; sensitivity: string; creativity: string };
  selfLevels: { awareness: string; sensitivity: string; creativity: string };
  peerLevels: { awareness: string; sensitivity: string; creativity: string };
}) {
  const levelToRing = (lvl: string) =>
    lvl === "advanced" ? 3 : lvl === "proficient" ? 2 : lvl === "beginner" ? 1 : 0;

  const sectors = [
    {
      label: "जाणीवजागृती",
      color: "#e11d48",
      startAngle: 150,
      assessors: [
        { name: "शिक्षक", ring: levelToRing(teacherLevels.awareness) },
        { name: "विद्यार्थी", ring: levelToRing(selfLevels.awareness) },
        { name: "सहाध्यायी", ring: levelToRing(peerLevels.awareness) },
      ],
    },
    {
      label: "संवेदनशीलता",
      color: "#16a34a",
      startAngle: -90,
      assessors: [
        { name: "शिक्षक", ring: levelToRing(teacherLevels.sensitivity) },
        { name: "विद्यार्थी", ring: levelToRing(selfLevels.sensitivity) },
        { name: "सहाध्यायी", ring: levelToRing(peerLevels.sensitivity) },
      ],
    },
    {
      label: "सर्जनशीलता",
      color: "#0284c7",
      startAngle: 30,
      assessors: [
        { name: "शिक्षक", ring: levelToRing(teacherLevels.creativity) },
        { name: "विद्यार्थी", ring: levelToRing(selfLevels.creativity) },
        { name: "सहाध्यायी", ring: levelToRing(peerLevels.creativity) },
      ],
    },
  ];

  const cx = 175;
  const cy = 175;
  const radii = [42, 74, 106, 138, 162];

  const arcPath = (r1: number, r2: number, a1Deg: number, a2Deg: number) => {
    const rad = Math.PI / 180;
    const x1 = cx + r2 * Math.cos(a1Deg * rad);
    const y1 = cy + r2 * Math.sin(a1Deg * rad);
    const x2 = cx + r2 * Math.cos(a2Deg * rad);
    const y2 = cy + r2 * Math.sin(a2Deg * rad);
    const x3 = cx + r1 * Math.cos(a2Deg * rad);
    const y3 = cy + r1 * Math.sin(a2Deg * rad);
    const x4 = cx + r1 * Math.cos(a1Deg * rad);
    const y4 = cy + r1 * Math.sin(a1Deg * rad);
    return `M ${x1} ${y1} A ${r2} ${r2} 0 0 1 ${x2} ${y2} L ${x3} ${y3} A ${r1} ${r1} 0 0 0 ${x4} ${y4} Z`;
  };

  const polar = (r: number, deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  };

  return (
    <svg viewBox="0 0 350 350" className="w-[330px] h-[330px] shrink-0">
      {sectors.map((sec, sIdx) =>
        sec.assessors.map((asr, aIdx) => {
          const a1 = sec.startAngle + aIdx * 40;
          const a2 = a1 + 40;
          const mid = (a1 + a2) / 2;
          const outerPos = polar(150, mid);
          return (
            <g key={`${sIdx}-${aIdx}`}>
              {[1, 2, 3].map((ringNum) => {
                const filled = asr.ring >= ringNum;
                const rMid = (radii[ringNum - 1] + radii[ringNum]) / 2;
                const tPos = polar(rMid, mid);
                const ringText = ringNum === 1 ? "प्रारंभिक" : ringNum === 2 ? "प्रवीण" : "प्रगत";
                return (
                  <g key={ringNum}>
                    <path
                      d={arcPath(radii[ringNum - 1], radii[ringNum], a1, a2)}
                      fill={filled ? sec.color : "#ffffff"}
                      fillOpacity={filled ? (ringNum === 1 ? 0.35 : ringNum === 2 ? 0.6 : 0.88) : 1}
                      stroke="#475569"
                      strokeWidth="0.9"
                    />
                    <text
                      x={tPos.x}
                      y={tPos.y + 3}
                      textAnchor="middle"
                      fontSize="7.5"
                      fontWeight={filled ? "bold" : "normal"}
                      fill={filled && ringNum === 3 ? "#ffffff" : "#1e293b"}
                    >
                      {ringText}
                    </text>
                  </g>
                );
              })}
              <path
                d={arcPath(radii[3], radii[4], a1, a2)}
                fill={sec.color}
                fillOpacity={0.85}
                stroke="#ffffff"
                strokeWidth="1"
              />
              <text
                x={outerPos.x}
                y={outerPos.y + 3}
                textAnchor="middle"
                fontSize="8.5"
                fontWeight="bold"
                fill="#ffffff"
              >
                {asr.name}
              </text>
            </g>
          );
        })
      )}
      <circle cx={cx} cy={cy} r={42} fill="#fffaf5" stroke="#475569" strokeWidth="1.2" />
      <text x={cx} y={cy - 4} textAnchor="middle" fontSize="12" fontWeight="bold" fill="#0f172a">
        प्रगती
      </text>
      <text x={cx} y={cy + 12} textAnchor="middle" fontSize="12" fontWeight="bold" fill="#0f172a">
        पातळी
      </text>
    </svg>
  );
}

export function MiddleHpcPdf(props: MiddleHpcPdfProps) {
  const { student, profile, session1, session2, annualSummary, stageActivities = [], stageRubrics = [] } = props;
  const activeSession = session2 || session1;

  const findAreaAssessment = (
    session: HpcSessionAssessment | null | undefined,
    subject: { id?: string; code?: string; nameMarathi?: string; nameEnglish?: string }
  ): HpcAreaAssessment | undefined => {
    if (!session?.areaAssessments || !subject.id) return undefined;
    if (session.areaAssessments[subject.id]) return session.areaAssessments[subject.id];
    const entries = Object.entries(session.areaAssessments);
    const matched = entries.find(
      ([key, val]) =>
        matchHpcAreaSubject(subject, val?.areaOrSubjectId || val?.areaOrSubjectNameMarathi || key)
    );
    return matched?.[1];
  };

  const getSessionsForArea = (
    subject: { id?: string; code?: string; nameMarathi?: string; nameEnglish?: string }
  ): { sessionLabel: string; data: HpcAreaAssessment | undefined }[] => {
    const s1 = findAreaAssessment(session1, subject);
    const s2 = findAreaAssessment(session2, subject);
    return [
      { sessionLabel: "सत्र १", data: s1 },
      { sessionLabel: "सत्र २", data: s2 },
    ];
  };

  const resolveGoalText = (goalId: string): string => {
    const clean = goalId.replace(/^CUSTOM[-_]/i, "").trim();
    const fromStatic = HPC_CURRICULAR_GOALS.find((g) => g.id === goalId || g.code === clean);
    if (fromStatic) return fromStatic.titleMarathi;
    const fromAct = stageActivities.find((a) => a.goalCode === clean && a.goalTitle);
    if (fromAct?.goalTitle) return fromAct.goalTitle;
    return clean;
  };

  const resolveCompText = (compId: string): string => {
    const clean = compId.replace(/^CUSTOM[-_]/i, "").trim();
    const fromStatic = HPC_COMPETENCIES.find((c) => c.id === compId || c.code === clean);
    if (fromStatic) return fromStatic.titleMarathi;
    const fromAct = stageActivities.find((a) => a.competencyCode === clean && a.competencyTitle);
    if (fromAct?.competencyTitle) return fromAct.competencyTitle;
    return clean;
  };

  const classRaw = student.class || profile?.classId || "8th";
  const classKey =
    classRaw.includes("6")
      ? "6th"
      : classRaw.includes("7")
        ? "7th"
        : "8th";

  const getGridCount = (checked: string[] = [], prefix: string) =>
    checked.filter((id) => id.startsWith(prefix)).length;

  const renderPartKSubjectBlock = (areaId: string, title: string) => {
    const summaryData = annualSummary?.areaSummaries?.[areaId];
    const assessData = activeSession?.areaAssessments?.[areaId];
    const dims = [
      { key: "awarenessLevel", label: "जाणीवजागृती" },
      { key: "sensitivityLevel", label: "संवेदनशीलता" },
      { key: "creativityLevel", label: "सर्जनशीलता" },
    ] as const;
    const obsNote = summaryData?.observationNote || summaryData?.qualitativeRemarks || "";

    return (
      <div key={areaId} className="space-y-2">
        <table className="w-full border-collapse border border-[#d9651a] text-[11px]">
          <thead>
            <tr>
              <th
                colSpan={2}
                rowSpan={2}
                className="border border-[#d9651a] bg-[#fdece0] text-slate-900 font-black text-sm text-center w-[48%] px-2 py-2"
              >
                {title}
              </th>
              <th
                colSpan={3}
                className="border border-[#d9651a] bg-[#e07126] text-white font-black text-[11px] py-1 text-center"
              >
                कामगिरी स्तर वर्णके
              </th>
            </tr>
            <tr className="bg-white">
              <th className="border border-[#d9651a] py-1 px-1 w-[17.3%]">
                <GaugeHeader level="beginner" />
              </th>
              <th className="border border-[#d9651a] py-1 px-1 w-[17.3%]">
                <GaugeHeader level="proficient" />
              </th>
              <th className="border border-[#d9651a] py-1 px-1 w-[17.3%]">
                <GaugeHeader level="advanced" />
              </th>
            </tr>
          </thead>
          <tbody>
            {dims.map((d, idx) => {
              const selected =
                summaryData?.[d.key] ||
                summaryData?.finalLevel ||
                (assessData as any)?.[d.key] ||
                "";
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
                    <td key={lvl} className="border border-[#d9651a] text-center py-1 bg-white">
                      <span className="w-4 h-4 border border-slate-500 inline-flex items-center justify-center text-[11px] font-black text-[#c85a17]">
                        {selected === lvl ? "✓" : ""}
                      </span>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        {/* 4 lined rows below each subject table matching PDF pp. 47-49 */}
        <div className="space-y-2.5 pt-1">
          {[0, 1, 2, 3].map((lineIdx) => (
            <div key={lineIdx} className="border-b border-sky-300 min-h-[16px] text-[10.5px] text-slate-800 px-1">
              {lineIdx === 0 ? obsNote : ""}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderCreditClassTable = (targetClassKey: "6th" | "7th" | "8th", tableTitle: string) => {
    const cfg = MIDDLE_CLASS_CREDIT_CONFIG[targetClassKey];
    const showEarned = classKey === targetClassKey;
    return (
      <div className="space-y-1.5">
        <div className="text-center font-black text-[#d9651a] text-[13px]">{cfg.labelMarathi}</div>
        <div className="text-[11px] font-bold text-slate-700">{tableTitle}</div>
        <table className="w-full border-collapse border border-[#d9651a] text-[10.5px]">
          <thead>
            <tr className="bg-[#d9651a] text-white font-black text-center">
              <th className="border border-orange-200 py-1.5 px-1 w-[6%]">क्र.</th>
              <th className="border border-orange-200 py-1.5 px-2 text-left w-[26%]">
                <div>अध्ययन मानक</div>
                <div className="text-[9.5px] font-normal">स्तंभ १</div>
              </th>
              <th className="border border-orange-200 py-1.5 px-1 w-[18%]">
                <div>HPC पूर्ण केल्याने मिळवलेले</div>
                <div>श्रेयांक (७०%) स्तंभ २</div>
              </th>
              <th className="border border-orange-200 py-1.5 px-1 w-[16%]">
                <div>राष्ट्रीय श्रेयांक आराखडा</div>
                <div>स्तर स्तंभ ३</div>
              </th>
              <th className="border border-orange-200 py-1.5 px-1 w-[17%]">
                <div>श्रेयांक-गुण स्तंभ ४</div>
                <div className="text-[9px] font-normal">(स्तंभ २ x स्तंभ ३)</div>
              </th>
              <th className="border border-orange-200 py-1.5 px-1 w-[17%]">
                <div>विद्यार्थ्याने मिळवलेले</div>
                <div>श्रेयांक-गुण स्तंभ ५</div>
              </th>
            </tr>
          </thead>
          <tbody>
            {MIDDLE_CREDIT_SUBJECT_ROWS.map((row, idx) => {
              const maxPts = (row.credits70 * cfg.ncrfLevel).toFixed(2);
              const earned = showEarned ? annualSummary?.earnedCredits?.[row.id] : undefined;
              return (
                <tr key={row.id} className={idx % 2 === 1 ? "bg-[#fdece0]/60" : "bg-white"}>
                  <td className="border border-[#d9651a]/60 py-1.5 px-1 text-center font-bold">
                    {toMarathiNum(idx + 1)}.
                  </td>
                  <td className="border border-[#d9651a]/60 py-1.5 px-2 font-bold">{row.label}</td>
                  <td className="border border-[#d9651a]/60 py-1.5 px-1 text-center">{toMarathiNum(row.credits70)}</td>
                  <td className="border border-[#d9651a]/60 py-1.5 px-1 text-center">{toMarathiNum(cfg.ncrfLevel)}</td>
                  <td className="border border-[#d9651a]/60 py-1.5 px-1 text-center font-bold">{toMarathiNum(maxPts)}</td>
                  <td className="border border-[#d9651a]/60 py-1.5 px-1 text-center font-black text-[#c85a17]">
                    {earned !== undefined ? toMarathiNum(earned) : ""}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  let pageCounter = 4;

  return (
    <div
      className="middle-hpc-pdf hpc-pdf-document space-y-6 print:space-y-0"
      style={{ WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
    >
      {/* Pages 1 & 2 (Cover Page + भाग अ (१)): Identical to Foundational & Preparatory stages */}
      <FoundationalHpcPdf {...props} stageId="middle" onlyCoverAndPartA1 />

      {/* ================= PRINTED PAGE ४ (PDF p. 8): भाग अ (२) ================= */}
      <MiddlePageShell pageNo={pageCounter++}>
        <div className="space-y-4">
          <div className="text-center font-black text-[#d9651a] text-base">भाग अ (२)</div>

          {/* माझ्याबद्दल सर्व काही ! */}
          <div className="border-2 border-[#f5b700] rounded-lg overflow-hidden">
            <div className="bg-[#f5b700] text-slate-900 text-center py-1">
              <div className="font-black text-[13px]">माझ्याबद्दल सर्व काही !</div>
              <div className="text-[10px] font-bold">(शिक्षकांच्या मार्गदर्शनाखाली भरावे)</div>
            </div>
            <div className="p-4 bg-[#fffdf2] flex items-center gap-4">
              <div className="flex-1 space-y-2.5 text-[11.5px]">
                {MIDDLE_ABOUT_ME_PROMPTS.map((p) => {
                  const val = (profile?.middleAboutMe as any)?.[p.key] || "";
                  return (
                    <div key={p.key} className="flex items-end gap-1.5">
                      {p.prefix && <span className="whitespace-nowrap">{p.prefix}</span>}
                      <span className="flex-1 border-b border-slate-700 px-2 font-bold text-[#c85a17] min-h-[16px]">
                        {val}
                      </span>
                      <span className="whitespace-nowrap">{p.suffix}</span>
                    </div>
                  );
                })}
              </div>
              <div className="w-28 h-24 rounded-[50%] border-2 border-[#e07126] bg-white flex flex-col items-center justify-center shrink-0 p-2 text-center">
                <span className="text-[10px] font-bold text-slate-500">नाव</span>
                <span className="text-[11px] font-black text-slate-900 leading-tight mt-0.5">
                  {profile?.fullName || student.name}
                </span>
              </div>
            </div>
          </div>

          {/* माझे ध्येय निश्चिती */}
          <div className="border-2 border-[#d9651a] rounded-lg overflow-hidden">
            <div className="bg-[#d9651a] text-white text-center py-1">
              <div className="font-black text-[13px]">माझे ध्येय निश्चिती</div>
              <div className="text-[10px]">(शिक्षकांच्या मार्गदर्शनाखाली भरावे)</div>
            </div>
            <div className="p-3 bg-[#fdece0]/60 space-y-3 text-[11px]">
              {/* शैक्षणिक ध्येय */}
              <div className="flex items-stretch gap-3">
                <div className="w-36 rounded-2xl border border-slate-700 bg-[#a9ccf5] p-2.5 flex flex-col justify-center text-center shrink-0">
                  <div className="font-black text-[11.5px] text-slate-900">माझे शैक्षणिक ध्येय</div>
                  <div className="text-[10.5px] font-bold text-slate-800 mt-1">
                    {profile?.middleGoals?.academicGoal || ""}
                  </div>
                </div>
                <div className="flex-1 space-y-1.5 py-1">
                  <div>
                    हे ध्येय माझ्यासाठी महत्त्वाचे आहे कारण{" "}
                    <span className="border-b border-slate-700 inline-block min-w-[200px] px-1 font-bold text-[#c85a17]">
                      {profile?.middleGoals?.academicWhy || ""}
                    </span>
                  </div>
                  <div className="font-semibold">हे ध्येय साध्य करण्यासाठी मी पुढील गोष्टी करीन :</div>
                  <div>१. <span className="border-b border-slate-700 inline-block w-[90%] px-1 font-bold">{profile?.middleGoals?.academicSteps?.[0] || ""}</span></div>
                  <div>२. <span className="border-b border-slate-700 inline-block w-[90%] px-1 font-bold">{profile?.middleGoals?.academicSteps?.[1] || ""}</span></div>
                </div>
              </div>

              {/* वैयक्तिक ध्येय */}
              <div className="flex items-stretch gap-3">
                <div className="flex-1 space-y-1.5 py-1">
                  <div>
                    हे ध्येय माझ्यासाठी महत्त्वाचे आहे कारण{" "}
                    <span className="border-b border-slate-700 inline-block min-w-[200px] px-1 font-bold text-[#c85a17]">
                      {profile?.middleGoals?.personalWhy || ""}
                    </span>
                  </div>
                  <div className="font-semibold">हे ध्येय साध्य करण्यासाठी मी पुढील गोष्टी करीन :</div>
                  <div>१. <span className="border-b border-slate-700 inline-block w-[90%] px-1 font-bold">{profile?.middleGoals?.personalSteps?.[0] || ""}</span></div>
                  <div>२. <span className="border-b border-slate-700 inline-block w-[90%] px-1 font-bold">{profile?.middleGoals?.personalSteps?.[1] || ""}</span></div>
                </div>
                <div className="w-36 rounded-2xl border border-slate-700 bg-[#f0aae8] p-2.5 flex flex-col justify-center text-center shrink-0">
                  <div className="font-black text-[11.5px] text-slate-900">माझे वैयक्तिक ध्येय</div>
                  <div className="text-[10.5px] font-bold text-slate-800 mt-1">
                    {profile?.middleGoals?.personalGoal || ""}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* माझे शिकणे */}
          <div className="border-2 border-[#0284c7] rounded-lg overflow-hidden">
            <div className="bg-[#0284c7] text-white text-center py-1">
              <div className="font-black text-[13px]">माझे शिकणे</div>
              <div className="text-[10px]">(शिक्षकांच्या मार्गदर्शनाखाली भरावे)</div>
            </div>
            <div className="p-3 bg-[#bae6fd]/60 grid grid-cols-2 gap-6 text-[11px]">
              <div className="space-y-2">
                <div className="font-bold">शाळेत मी शिकलेल्या नवीन गोष्टी :</div>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-end gap-1.5">
                    <span>{toMarathiNum(i + 1)}.</span>
                    <span className="flex-1 border-b border-slate-700 px-1 font-bold min-h-[16px]">
                      {profile?.middleLearning?.inSchool?.[i] || ""}
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <div className="font-bold">शाळेबाहेर मी शिकलेल्या नवीन गोष्टी :</div>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-end gap-1.5">
                    <span>{toMarathiNum(i + 1)}.</span>
                    <span className="flex-1 border-b border-slate-700 px-1 font-bold min-h-[16px]">
                      {profile?.middleLearning?.outOfSchool?.[i] || ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* माझ्या शिक्षकांसाठी */}
          <div className="border-2 border-[#16a34a] rounded-lg overflow-hidden">
            <div className="bg-[#16a34a] text-white text-center py-1 font-black text-[13px]">
              माझ्या शिक्षकांसाठी
            </div>
            <div className="p-3.5 bg-[#4ade80]/30 space-y-4 text-[11px]">
              <div className="flex items-end gap-1.5">
                <span className="whitespace-nowrap">माझ्या शिक्षकांनी मला</span>
                <span className="flex-1 border-b border-slate-700 px-2 font-bold min-h-[16px]">
                  {profile?.middleLearning?.helpWanted || ""}
                </span>
                <span className="whitespace-nowrap">मध्ये मदत करावी असे मला वाटते.</span>
              </div>
              <div className="flex items-end gap-1.5">
                <span className="whitespace-nowrap">माझ्या शिक्षकांना हे कळावे असे मला वाटते</span>
                <span className="flex-1 border-b border-slate-700 px-2 font-bold min-h-[16px]">
                  {profile?.middleLearning?.teachersShouldKnow || ""}
                </span>
              </div>
            </div>
          </div>
        </div>
      </MiddlePageShell>

      {/* ================= PRINTED PAGE ५ (PDF p. 9): भाग अ (३) माझे महत्त्वाकांक्षा पत्रक ================= */}
      <MiddlePageShell pageNo={pageCounter++}>
        <div className="space-y-5 flex-1 flex flex-col justify-between py-2">
          <div className="space-y-4">
            <div className="text-center space-y-1">
              <div className="font-black text-[#d9651a] text-base">भाग अ (३)</div>
              <div className="font-black text-slate-900 text-sm">माझे महत्त्वाकांक्षा पत्रक</div>
            </div>

            <div className="flex items-end gap-2 text-[12px] border-b-2 border-slate-800 pb-2">
              <span className="font-black whitespace-nowrap">माझी महत्त्वाकांक्षा :</span>
              <span className="font-bold text-[#c85a17] px-2">
                {profile?.middleAmbition?.ambition || profile?.ambition || ""}
              </span>
            </div>

            <div className="grid grid-cols-12 gap-4 pt-2">
              <div className="col-span-4 rounded-2xl border border-[#e07126] bg-[#fdece0] p-3.5 min-h-[175px]">
                <div className="font-black text-[11.5px] text-slate-900 mb-2">
                  माझी महत्त्वाकांक्षा साध्य करण्यासाठी आवश्यक ५ कौशल्ये
                </div>
                <div className="text-[11px] text-slate-800 whitespace-pre-line">
                  {profile?.middleAmbition?.skills5 || ""}
                </div>
              </div>
              <div className="col-span-8 rounded-2xl border border-[#e07126] bg-[#fdece0] p-3.5 min-h-[175px]">
                <div className="font-black text-[11.5px] text-slate-900 mb-2">
                  मी माझी महत्त्वाकांक्षा पुढील मार्गांनी साध्य करीन
                </div>
                <div className="text-[11px] text-slate-800 whitespace-pre-line">
                  {profile?.middleAmbition?.waysToAchieve || ""}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-4 pt-2">
              <div className="col-span-7 rounded-2xl border border-[#e07126] bg-[#fdece0] p-3.5 min-h-[185px]">
                <div className="font-black text-[11.5px] text-slate-900 mb-2">
                  माझी महत्त्वाकांक्षा साध्य करण्यासाठी माझ्या सवयी अशा असायला हव्यात
                </div>
                <div className="text-[11px] text-slate-800 whitespace-pre-line">
                  {profile?.middleAmbition?.habits || ""}
                </div>
              </div>
              <div className="col-span-5 rounded-2xl border border-[#e07126] bg-[#fdece0] p-3.5 min-h-[185px]">
                <div className="font-black text-[11.5px] text-slate-900 mb-2">
                  मला ज्या विषयांवर लक्ष केंद्रित करायचे आहे
                </div>
                <div className="text-[11px] text-slate-800 whitespace-pre-line">
                  {profile?.middleAmbition?.focusSubjects || ""}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3 pb-4">
            <div className="bg-[#f3b178] text-slate-900 font-black text-center py-1 text-[13px]">
              मी करीन ...
            </div>
            <div className="space-y-3.5 text-[11px] px-1">
              <div className="flex items-end gap-1.5">
                <span className="whitespace-nowrap">माझी महत्त्वाकांक्षा साध्य करण्यासाठी मी</span>
                <span className="flex-1 border-b border-slate-700 px-2 font-bold text-[#c85a17]">
                  {profile?.middleAmbition?.guidePerson || ""}
                </span>
                <span className="whitespace-nowrap">यांचे मार्गदर्शन घेईन.</span>
              </div>
              <div className="flex items-end gap-1.5">
                <span className="whitespace-nowrap">मला वाटते, ही व्यक्ती मला</span>
                <span className="flex-1 border-b border-slate-700 px-2 font-bold text-[#c85a17]">
                  {profile?.middleAmbition?.howPersonHelps || ""}
                </span>
                <span className="whitespace-nowrap">या प्रकारे मदत करेल.</span>
              </div>
              <div className="flex items-end gap-1.5">
                <span className="whitespace-nowrap">मी नवीन</span>
                <span className="flex-1 border-b border-slate-700 px-2 font-bold text-[#c85a17]">
                  {profile?.middleAmbition?.willLearnNew || ""}
                </span>
                <span className="whitespace-nowrap">शिकेन.</span>
              </div>
              <div className="flex items-end gap-1.5">
                <span className="whitespace-nowrap">माझी महत्त्वाकांक्षा साध्य झाल्यावर मला</span>
                <span className="flex-1 border-b border-slate-700 px-2 font-bold text-[#c85a17]">
                  {profile?.middleAmbition?.howIWillFeel || ""}
                </span>
                <span className="whitespace-nowrap">वाटेल.</span>
              </div>
              <div className="flex items-end gap-1.5">
                <span className="whitespace-nowrap">माझी महत्त्वाकांक्षा साध्य झाल्यावर माझ्या पालकांना</span>
                <span className="flex-1 border-b border-slate-700 px-2 font-bold text-[#c85a17]">
                  {profile?.middleAmbition?.howParentsWillFeel || ""}
                </span>
                <span className="whitespace-nowrap">वाटेल.</span>
              </div>
            </div>
          </div>
        </div>
      </MiddlePageShell>

      {/* ================= PRINTED PAGE ६ (PDF p. 10): भाग अ (४) पालक–शिक्षक भागीदारी पत्रक ================= */}
      <MiddlePageShell pageNo={pageCounter++}>
        <div className="space-y-3.5">
          <div className="text-center space-y-0.5">
            <div className="font-black text-[#d9651a] text-base">भाग अ (४)</div>
            <div className="font-black text-slate-900 text-sm">पालक–शिक्षक भागीदारी पत्रक</div>
          </div>

          <div className="space-y-2">
            <div className="font-black text-[11.5px]">तुमच्या मुलासाठी घरी उपलब्ध असलेल्या साधनांवर खूण (✓) करा.</div>
            <div className="grid grid-cols-9 gap-1.5 text-center text-[9.5px]">
              {MIDDLE_HOME_RESOURCES.map((res) => {
                const checked = (profile?.homeResources || []).includes(res.id);
                return (
                  <div key={res.id} className="flex flex-col items-center justify-between gap-1">
                    <div className="w-full h-14 border border-orange-300 rounded bg-orange-50/50 flex items-center justify-center p-1 font-bold text-slate-800 leading-tight">
                      {res.label}
                    </div>
                    <span className="w-4 h-4 border border-slate-700 inline-flex items-center justify-center text-[10px] font-black text-[#c85a17]">
                      {checked ? "✓" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="text-[11px] flex items-end gap-1.5">
              <span className="font-bold whitespace-nowrap">इतर काही (कृपया नमूद करा) :</span>
              <span className="flex-1 border-b border-slate-700 px-2 font-semibold">
                {profile?.homeResourcesOther || ""}
              </span>
            </div>
          </div>

          {/* माझ्या मुलाला समजून घेणे */}
          <div className="border-2 border-[#d9651a] rounded-lg overflow-hidden">
            <div className="bg-[#d9651a] text-white font-black text-center py-1 text-[12px]">
              माझ्या मुलाला समजून घेणे
            </div>
            <div className="bg-[#fdece0] px-3 py-1 text-[10.5px] font-bold border-b border-[#d9651a]">
              तुमच्या मुलासाठी सर्वाधिक योग्य पर्यायाला गोल करा.
            </div>
            <table className="w-full border-collapse text-[11px]">
              <tbody>
                {MIDDLE_PARENT_UNDERSTANDING_QUESTIONS.map((q) => (
                  <tr key={q.id} className="border-b border-[#d9651a]/60 last:border-b-0">
                    <td className="p-2.5 w-[58%] bg-white font-semibold">{q.text}</td>
                    <td className="p-1.5 w-[42%] bg-[#fdece0]/40 border-l border-[#d9651a]/60">
                      <FourEmojiScale
                        selected={profile?.middleParentDetails?.understanding?.[q.id]}
                        secondLabel="कधीकधी"
                        secondValue="sometimes"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* शाळेत माझ्या मुलाला यामध्ये साहाय्याची गरज आहे */}
          <div className="border-2 border-[#d9651a] rounded-lg overflow-hidden">
            <div className="bg-[#d9651a] text-white font-black px-3 py-1 text-[11.5px]">
              शाळेत माझ्या मुलाला यामध्ये साहाय्याची गरज आहे :
            </div>
            <div className="p-3 bg-white grid grid-cols-2 gap-y-2 gap-x-4 text-[10.5px]">
              {MIDDLE_PARENT_HELP_AREAS.map((area) => {
                const checked = (profile?.middleParentDetails?.helpAreas || []).includes(area.id);
                return (
                  <div key={area.id} className="flex items-center gap-2">
                    <span className="w-3.5 h-3.5 border border-slate-700 inline-flex items-center justify-center text-[9px] font-black text-[#c85a17] shrink-0">
                      {checked ? "✓" : ""}
                    </span>
                    <span>{area.label}</span>
                  </div>
                );
              })}
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 border border-slate-700 inline-flex items-center justify-center text-[9px] font-black text-[#c85a17] shrink-0">
                  {profile?.middleParentDetails?.helpAreasOther ? "✓" : ""}
                </span>
                <span>इतर : {profile?.middleParentDetails?.helpAreasOther || "____________"}</span>
              </div>
            </div>
          </div>

          {/* शिक्षकांशी झालेल्या चर्चेनुसार... */}
          <div className="border-2 border-[#d9651a] rounded-lg overflow-hidden">
            <div className="bg-[#d9651a] text-white font-black px-3 py-1 text-[11.5px]">
              शिक्षकांशी झालेल्या चर्चेनुसार, मी घरी माझ्या मुलाला पुढीलप्रकारे साहाय्य करीन :
            </div>
            <div className="p-3 bg-white min-h-[70px] text-[11px] whitespace-pre-line">
              {profile?.middleParentDetails?.homeSupportPlan || profile?.parentCollaborationNotes || ""}
            </div>
          </div>

          <p className="text-[9.5px] italic text-slate-600 leading-snug">
            (तुमच्या मुलाच्या समग्र विकासासाठी पालक–शिक्षक भागीदारी मजबूत असणे आवश्यक आहे. शिक्षक शाळेत साहाय्य करतात; घरी तुम्ही आपल्या मुलाला अतिरिक्त साहाय्य कसे करू शकता हे लिहिण्यासाठी या जागेचा वापर करा.)
          </p>
        </div>
      </MiddlePageShell>

      {/* ================= भाग ब: 9 SUBJECTS × (सत्र १ & सत्र २) × 4 PAGES EACH ================= */}
      {MIDDLE_AREAS.map((subject, sIdx) => {
        const subjTitle = PDF_SUBJECT_TITLE[subject.id] || subject.nameMarathi;
        const prefix = MIDDLE_SUBJECT_RUBRIC_PREFIX[subject.id] || "";
        const prefixStr = prefix ? `${prefix} ` : "";
        const sessionEntries = getSessionsForArea(subject);

        return sessionEntries.map(({ sessionLabel, data: sessData }, sessIdx) => {
          const ass: Partial<HpcAreaAssessment> = sessData || {};

          const selfChecked = ass.middleSelfReflection?.gridChecked || [];
          const peerChecked = ass.middlePeerFeedback?.gridChecked || [];

          const selfCounts = {
            aw: getGridCount(selfChecked, "aw"),
            se: getGridCount(selfChecked, "se"),
            cr: getGridCount(selfChecked, "cr"),
          };
          const peerCounts = {
            paw: getGridCount(peerChecked, "paw"),
            pse: getGridCount(peerChecked, "pse"),
            pcr: getGridCount(peerChecked, "pcr"),
          };

          const selfLevels = {
            awareness: computeLevelFromCount(selfCounts.aw),
            sensitivity: computeLevelFromCount(selfCounts.se),
            creativity: computeLevelFromCount(selfCounts.cr),
          };
          const peerLevels = {
            awareness: computeLevelFromCount(peerCounts.paw),
            sensitivity: computeLevelFromCount(peerCounts.pse),
            creativity: computeLevelFromCount(peerCounts.pcr),
          };
          const teacherLevels = {
            awareness: ass.awarenessLevel || "proficient",
            sensitivity: ass.sensitivityLevel || "proficient",
            creativity: ass.creativityLevel || "proficient",
          };

          const subjectBanner = (
            <div className="flex items-center justify-between gap-2 bg-[#fdece0] border border-[#d9651a] rounded-xl px-3.5 py-1.5">
              <span className="text-sm font-black text-[#b54809]">{subjTitle}</span>
              <span className="inline-block bg-[#d9651a] text-white text-[11px] font-black px-3 py-0.5 rounded-full">
                {sessionLabel}
              </span>
            </div>
          );

          return (
            <React.Fragment key={`${subject.id}-${sessionLabel}`}>
              {/* Subject Page 1: रचनात्मक मूल्यमापन आराखडा + उपक्रम + मूल्यमापन रुब्रिक */}
              <MiddlePageShell pageNo={pageCounter++}>
                <div className="space-y-2.5">
                  {sIdx === 0 && sessIdx === 0 && (
                    <div className="text-center font-black text-[#d9651a] text-base">भाग ब</div>
                  )}

                  {subjectBanner}

                  <table className="w-full border-collapse border-2 border-[#d9651a] text-[11px]">
                    <thead>
                      <tr className="bg-[#e07126] text-white">
                        <th colSpan={2} className="py-1.5 text-center font-black text-[13px]">
                          रचनात्मक मूल्यमापन आराखडा ({sessionLabel})
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-[#d9651a] bg-[#fdece0] font-black px-3 py-2 w-[32%]">
                          विषय –
                        </td>
                        <td className="border border-[#d9651a] bg-[#fdece0]/60 font-black px-3 py-2 text-sm text-[#b54809]">
                          {subjTitle}
                        </td>
                      </tr>
                    <tr>
                      <td className="border border-[#d9651a] bg-[#fdece0] px-3 py-4 align-top">
                        <div className="font-black">अभ्यासक्रमाची ध्येये</div>
                        <div className="text-[9.5px] italic">(एक किंवा अधिक निवडा)</div>
                      </td>
                      <td className="border border-[#d9651a] bg-white px-3 py-3 align-top min-h-[70px] font-semibold whitespace-pre-line leading-snug">
                        {(ass.selectedGoalIds || []).map(resolveGoalText).filter(Boolean).join("\n")}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-[#d9651a] bg-[#fdece0] px-3 py-4 align-top">
                        <div className="font-black">क्षमता</div>
                        <div className="text-[9.5px] italic">(एक किंवा अधिक निवडा)</div>
                      </td>
                      <td className="border border-[#d9651a] bg-white px-3 py-3 align-top min-h-[70px] font-semibold whitespace-pre-line leading-snug">
                        {(ass.selectedCompetencyIds || []).map(resolveCompText).filter(Boolean).join("\n")}
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-[#d9651a] bg-[#fdece0] px-3 py-4 align-top font-black">
                        अध्ययन निष्पत्ती
                      </td>
                      <td className="border border-[#d9651a] bg-white px-3 py-3 align-top min-h-[60px] font-semibold whitespace-pre-line leading-snug">
                        {[ass.learningOutcomeNotes, ...(ass.selectedLearningOutcomes || []), ass.activity1Outcome]
                          .filter((v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx)
                          .join("\n")}
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={2} className="border border-[#d9651a] bg-white text-center font-black text-[#d9651a] py-1.5 text-[12.5px]">
                        उपक्रम
                      </td>
                    </tr>
                    <tr>
                      <td colSpan={2} className="border border-[#d9651a] bg-white px-3 py-2.5 space-y-2">
                        <div className="text-[10.5px]">
                          <span className="font-black">उपक्रमाचा दृष्टिकोन :</span>{" "}
                          <span className="italic">(लागू असलेल्या सर्वांवर ✓ करा)</span>
                        </div>
                        <div className="grid grid-cols-3 gap-y-1.5 gap-x-2 text-[10.5px]">
                          {MIDDLE_ACTIVITY_APPROACHES.map((ap) => {
                            const has = (ass.activityApproaches || []).includes(ap);
                            return (
                              <div key={ap} className="flex items-center gap-1.5">
                                <span className="w-3.5 h-3.5 border border-slate-700 inline-flex items-center justify-center text-[9px] font-black text-[#c85a17]">
                                  {has ? "✓" : ""}
                                </span>
                                <span>{ap}</span>
                              </div>
                            );
                          })}
                          <div className="flex items-center gap-1.5">
                            <span className="w-3.5 h-3.5 border border-slate-700 inline-flex items-center justify-center text-[9px] font-black text-[#c85a17]">
                              {ass.activityApproachesOther ? "✓" : ""}
                            </span>
                            <span>इतर {ass.activityApproachesOther || "__________"}</span>
                          </div>
                        </div>
                      </td>
                    </tr>
                    <tr>
                      <td className="border border-[#d9651a] bg-white px-3 py-2 align-top min-h-[145px] h-[145px]">
                        <div className="font-black mb-1">उपक्रम :</div>
                        <div className="text-[11px]">{ass.activity1Title || ""}</div>
                        <div className="text-[10px] text-slate-600 mt-1">{ass.activity1Description || ""}</div>
                      </td>
                      <td className="border border-[#d9651a] bg-white px-3 py-2 align-top min-h-[145px] h-[145px]">
                        <div className="font-black mb-1">मूल्यमापन :</div>
                        <div className="text-[11px]">{ass.assessmentPlan || ""}</div>
                      </td>
                    </tr>
                  </tbody>
                </table>

                <p className="text-[9.5px] font-semibold text-slate-700">
                  टीप : शिक्षकाने संबंधित स्तरासाठी नमूद केलेली अभ्यासक्रमाची क्षेत्रे, अभ्यासक्रमाची ध्येये, क्षमता व अध्ययन निष्पत्ती यांची दखल घेणे आवश्यक आहे.
                </p>

                {/* मूल्यमापन रुब्रिक */}
                <table className="w-full border-collapse border-2 border-[#d9651a] text-[11px]">
                  <thead>
                    <tr className="bg-[#e07126] text-white">
                      <th colSpan={4} className="py-1.5 text-center font-black text-[13px]">
                        मूल्यमापन रुब्रिक
                      </th>
                    </tr>
                    <tr className="bg-[#e07126] text-white font-black text-center">
                      <th className="border border-orange-200 py-1 px-2 w-[25%]">क्षमता</th>
                      <th className="border border-orange-200 py-1 px-2 w-[25%]">प्रारंभिक</th>
                      <th className="border border-orange-200 py-1 px-2 w-[25%]">प्रवीण</th>
                      <th className="border border-orange-200 py-1 px-2 w-[25%]">प्रगत</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(
                      [
                        { key: "awareness", label: `${prefixStr}जाणीवजागृती`, sel: ass.awarenessLevel },
                        { key: "sensitivity", label: `${prefixStr}संवेदनशीलता`, sel: ass.sensitivityLevel },
                        { key: "creativity", label: `${prefixStr}सर्जनशीलता`, sel: ass.creativityLevel },
                      ] as const
                    ).map((dim) => (
                      <tr key={dim.key}>
                        <td className="border border-[#d9651a] bg-[#fdece0] font-black px-2.5 py-4 text-left">
                          {dim.label}
                        </td>
                        {(["beginner", "proficient", "advanced"] as const).map((lvl) => {
                          const isSel = dim.sel === lvl;
                          const dimKeyword = dim.key === "awareness" ? "जाणीव" : dim.key === "sensitivity" ? "संवेदन" : "सर्जन";
                          const savedMatch = (ass.savedRubrics || []).find((r) => (r.dimension || "").includes(dimKeyword));
                          const stageMatch = stageRubrics.find(
                            (r) =>
                              (r.dimension || "").includes(dimKeyword) &&
                              ((ass.selectedCompetencyIds || []).some(
                                (cid) => (r.competencyCode || "").toLowerCase() === cid.replace(/^CUSTOM[-_]/i, "").toLowerCase()
                              ) ||
                                (ass.activity1Title && (r.activityTitle || "").toLowerCase().includes(ass.activity1Title.toLowerCase().slice(0, 15))))
                          );
                          const coreDesc = HPC_CORE_RUBRICS[dim.key]?.levels?.[lvl]?.shortDesc;
                          const desc =
                            ass.rubricDescriptions?.[dim.key]?.[lvl] ||
                            savedMatch?.[lvl] ||
                            stageMatch?.[lvl] ||
                            coreDesc ||
                            "";
                          return (
                            <td
                              key={lvl}
                              className={`border border-[#d9651a] px-2 py-2 align-top text-[10px] ${
                                isSel ? "bg-emerald-50 font-bold text-emerald-900" : "bg-white"
                              }`}
                            >
                              {isSel && <div className="text-[#c85a17] font-black mb-0.5">✓ निवडलेला स्तर</div>}
                              <div>{desc}</div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[9.5px] font-semibold text-slate-700">
                  टीप : या उपक्रमातील प्रत्येक क्षमतेसाठी विद्यार्थ्यांच्या वैयक्तिक कामगिरीनुसार योग्य कामगिरी स्तरावर खूण (✓) करा.
                </p>
              </div>
            </MiddlePageShell>

            {/* Subject Page 2: विद्यार्थ्याचे स्वयं-चिंतन */}
            <MiddlePageShell pageNo={pageCounter++}>
              <div className="space-y-2.5">
                {subjectBanner}
                <div className="bg-[#e07126] text-white font-black text-center py-1.5 rounded text-[13px]">
                  विद्यार्थ्याचे स्वयं-चिंतन ({sessionLabel})
                </div>

                <div className="text-[11px] font-bold">
                  उपक्रमातील तुमच्या अनुभवाच्या आधारे लागू असलेल्या प्रतिसादाला गोल करा.
                </div>

                <table className="w-full border-collapse border border-[#d9651a] text-[10.5px]">
                  <tbody>
                    {MIDDLE_SELF_REFLECTION_QUESTIONS.map((q) => (
                      <tr key={q.id} className="border-b border-[#d9651a]/60 last:border-b-0">
                        <td className="p-2.5 w-[58%] bg-white font-semibold">{q.text}</td>
                        <td className="p-1 w-[42%] bg-[#fdece0]/40 border-l border-[#d9651a]/60">
                          <FourEmojiScale
                            selected={ass.middleSelfReflection?.answers?.[q.id]}
                            secondLabel="काही प्रमाणात"
                            secondValue="somewhat"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="bg-[#f3b178] text-slate-900 font-black text-center py-1 text-[12.5px]">
                  माझे प्रगती कोष्टक
                </div>
                <div className="text-[10.5px] font-bold">
                  खाली काही विधाने दिली आहेत. प्रत्येक विधान काळजीपूर्वक वाचा आणि उपक्रमातील तुमच्या कामगिरीनुसार जी विधाने खरी आहेत त्यांना गोल करा.
                </div>

                <table className="w-full border-collapse border border-slate-700 text-[9.5px] text-center">
                  <thead>
                    <tr>
                      <th colSpan={2} className="border border-slate-700 py-1.5 bg-[#f7b2bd] font-black text-slate-900 w-1/3">
                        जाणीवजागृती
                      </th>
                      <th colSpan={2} className="border border-slate-700 py-1.5 bg-[#b7e4c7] font-black text-slate-900 w-1/3">
                        संवेदनशीलता
                      </th>
                      <th colSpan={2} className="border border-slate-700 py-1.5 bg-[#bae6fd] font-black text-slate-900 w-1/3">
                        सर्जनशीलता
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[0, 2, 4].map((rowStart) => (
                      <tr key={rowStart}>
                        {[
                          MIDDLE_SELF_PROGRESS_GRID.awareness[rowStart],
                          MIDDLE_SELF_PROGRESS_GRID.awareness[rowStart + 1],
                          MIDDLE_SELF_PROGRESS_GRID.sensitivity[rowStart],
                          MIDDLE_SELF_PROGRESS_GRID.sensitivity[rowStart + 1],
                          MIDDLE_SELF_PROGRESS_GRID.creativity[rowStart],
                          MIDDLE_SELF_PROGRESS_GRID.creativity[rowStart + 1],
                        ].map((item) => {
                          const isSel = selfChecked.includes(item.id);
                          return (
                            <td
                              key={item.id}
                              className={`border border-slate-700 p-2 align-middle h-[58px] ${
                                isSel ? "bg-amber-100 font-black text-[#b54809] ring-1 ring-inset ring-[#d9651a]" : "bg-white"
                              }`}
                            >
                              {isSel && <span className="inline-block mr-1 text-[#c85a17]">●</span>}
                              {item.text}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={6} className="border border-slate-700 py-1 font-black bg-slate-50">
                        (केवळ शिक्षकांच्या वापरासाठी)
                      </td>
                    </tr>
                    <tr className="text-left">
                      <td colSpan={2} className="border border-slate-700 p-2 font-bold">
                        गोल केलेल्या विधानांची संख्या<br />
                        जाणीवजागृती : <span className="text-[#c85a17] font-black text-xs">{toMarathiNum(selfCounts.aw)}</span>
                      </td>
                      <td colSpan={2} className="border border-slate-700 p-2 font-bold">
                        गोल केलेल्या विधानांची संख्या<br />
                        संवेदनशीलता : <span className="text-[#c85a17] font-black text-xs">{toMarathiNum(selfCounts.se)}</span>
                      </td>
                      <td colSpan={2} className="border border-slate-700 p-2 font-bold">
                        गोल केलेल्या विधानांची संख्या<br />
                        सर्जनशीलता : <span className="text-[#c85a17] font-black text-xs">{toMarathiNum(selfCounts.cr)}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* माझे शिकणे */}
                <div className="space-y-3 pt-1">
                  <div className="bg-[#f3b178] text-slate-900 font-black text-center py-1 text-[12.5px]">
                    माझे शिकणे
                  </div>
                  <div className="space-y-2.5 text-[11px]">
                    <div className="flex items-end gap-1.5">
                      <span className="font-bold whitespace-nowrap">हा उपक्रम केल्याने मी शिकलो/शिकले :</span>
                      <span className="flex-1 border-b border-slate-700 px-2 font-bold text-[#c85a17] min-h-[18px]">
                        {ass.middleSelfReflection?.learnedText || ""}
                      </span>
                    </div>
                    <div className="border-b border-slate-700 min-h-[16px]" />
                    <div className="text-[9.5px] italic text-slate-600 text-center">
                      (या उपक्रमातून मिळालेले तुमचे विचार/अंतर्दृष्टी लिहिण्यासाठी या जागेचा वापर करा.)
                    </div>
                    <div className="flex items-end gap-1.5">
                      <span className="font-bold whitespace-nowrap">या उपक्रमातील सर्वात रंजक गोष्ट</span>
                      <span className="flex-1 border-b border-slate-700 px-2 font-bold text-[#c85a17]">
                        {ass.middleSelfReflection?.mostInteresting || ""}
                      </span>
                      <span className="font-bold whitespace-nowrap">ही होती.</span>
                    </div>
                    <div className="flex items-end gap-1.5 flex-wrap">
                      <span className="font-bold">मला</span>
                      <span className="min-w-[180px] flex-1 border-b border-slate-700 px-2 font-bold text-[#c85a17]">
                        {ass.middleSelfReflection?.needPracticeIn || ""}
                      </span>
                      <span className="font-bold">चा सराव करण्याची गरज आहे. मला</span>
                      <span className="min-w-[160px] flex-1 border-b border-slate-700 px-2 font-bold text-[#c85a17]">
                        {ass.middleSelfReflection?.needHelpIn || ""}
                      </span>
                      <span className="font-bold">मध्ये मदतीची गरज आहे.</span>
                    </div>
                  </div>
                </div>
              </div>
            </MiddlePageShell>

            {/* Subject Page 3: सहाध्यायी अभिप्राय */}
            <MiddlePageShell pageNo={pageCounter++}>
              <div className="space-y-2.5">
                {subjectBanner}
                <div className="bg-[#e07126] text-white font-black text-center py-1.5 rounded text-[13px]">
                  सहाध्यायी अभिप्राय ({sessionLabel})
                </div>

                <div className="flex items-end gap-4 text-[11px] font-bold">
                  <div className="flex-1 flex items-end gap-1.5">
                    <span className="whitespace-nowrap">माझे नाव</span>
                    <span className="flex-1 border-b border-slate-700 px-2 text-[#c85a17]">
                      {ass.middlePeerFeedback?.myName || ""}
                    </span>
                  </div>
                  <div className="flex-1 flex items-end gap-1.5">
                    <span className="whitespace-nowrap">माझ्या सहाध्यायाचे नाव</span>
                    <span className="flex-1 border-b border-slate-700 px-2 text-[#c85a17]">
                      {ass.middlePeerFeedback?.peerName || student.name}
                    </span>
                  </div>
                </div>

                <div className="text-[11px] font-bold">
                  उपक्रमातील तुमच्या अनुभवाच्या आधारे लागू असलेल्या प्रतिसादाला गोल करा.
                </div>

                <table className="w-full border-collapse border border-[#d9651a] text-[10.5px]">
                  <tbody>
                    {MIDDLE_PEER_QUESTIONS.map((q) => (
                      <tr key={q.id} className="border-b border-[#d9651a]/60 last:border-b-0">
                        <td className="p-2.5 w-[58%] bg-white font-semibold">{q.text}</td>
                        <td className="p-1 w-[42%] bg-[#fdece0]/40 border-l border-[#d9651a]/60">
                          <FourEmojiScale
                            selected={ass.middlePeerFeedback?.answers?.[q.id]}
                            secondLabel="कधीकधी"
                            secondValue="sometimes"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="bg-[#f3b178] text-slate-900 font-black text-center py-1 text-[12.5px]">
                  माझ्या सहाध्यायाचे प्रगती कोष्टक
                </div>
                <div className="text-[10.5px] font-bold">
                  उपक्रमातील तुमच्या सहाध्यायाच्या सहभागाच्या आधारे, तुमच्या सहाध्यायासाठी जी विधाने खरी आहेत असे तुम्हाला वाटते त्यांना गोल करा.
                </div>

                <table className="w-full border-collapse border border-slate-700 text-[9.5px] text-center">
                  <thead>
                    <tr>
                      <th colSpan={2} className="border border-slate-700 py-1.5 bg-[#f7b2bd] font-black text-slate-900 w-1/3">
                        जाणीवजागृती
                      </th>
                      <th colSpan={2} className="border border-slate-700 py-1.5 bg-[#b7e4c7] font-black text-slate-900 w-1/3">
                        संवेदनशीलता
                      </th>
                      <th colSpan={2} className="border border-slate-700 py-1.5 bg-[#bae6fd] font-black text-slate-900 w-1/3">
                        सर्जनशीलता
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[0, 2, 4].map((rowStart) => (
                      <tr key={rowStart}>
                        {[
                          MIDDLE_PEER_PROGRESS_GRID.awareness[rowStart],
                          MIDDLE_PEER_PROGRESS_GRID.awareness[rowStart + 1],
                          MIDDLE_PEER_PROGRESS_GRID.sensitivity[rowStart],
                          MIDDLE_PEER_PROGRESS_GRID.sensitivity[rowStart + 1],
                          MIDDLE_PEER_PROGRESS_GRID.creativity[rowStart],
                          MIDDLE_PEER_PROGRESS_GRID.creativity[rowStart + 1],
                        ].map((item) => {
                          const isSel = peerChecked.includes(item.id);
                          return (
                            <td
                              key={item.id}
                              className={`border border-slate-700 p-2 align-middle h-[56px] ${
                                isSel ? "bg-sky-100 font-black text-sky-900 ring-1 ring-inset ring-sky-600" : "bg-white"
                              }`}
                            >
                              {isSel && <span className="inline-block mr-1 text-sky-700">●</span>}
                              {item.text}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                    <tr>
                      <td colSpan={6} className="border border-slate-700 py-1 font-black bg-slate-50">
                        (केवळ शिक्षकांच्या वापरासाठी)
                      </td>
                    </tr>
                    <tr className="text-left">
                      <td colSpan={2} className="border border-slate-700 p-2 font-bold">
                        गोल केलेल्या विधानांची संख्या<br />
                        जाणीवजागृती : <span className="text-sky-700 font-black text-xs">{toMarathiNum(peerCounts.paw)}</span>
                      </td>
                      <td colSpan={2} className="border border-slate-700 p-2 font-bold">
                        गोल केलेल्या विधानांची संख्या<br />
                        संवेदनशीलता : <span className="text-sky-700 font-black text-xs">{toMarathiNum(peerCounts.pse)}</span>
                      </td>
                      <td colSpan={2} className="border border-slate-700 p-2 font-bold">
                        गोल केलेल्या विधानांची संख्या<br />
                        सर्जनशीलता : <span className="text-sky-700 font-black text-xs">{toMarathiNum(peerCounts.pcr)}</span>
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="text-[10.5px] font-bold flex items-end gap-1.5 flex-wrap">
                  <span>माझ्या सहाध्यायाला</span>
                  <span className="flex-1 min-w-[160px] border-b border-slate-700 px-2 text-sky-800">
                    {ass.middlePeerFeedback?.needPracticeIn || ""}
                  </span>
                  <span>चा सराव करण्याची गरज आहे. माझ्या सहाध्यायाला</span>
                  <span className="flex-1 min-w-[140px] border-b border-slate-700 px-2 text-sky-800">
                    {ass.middlePeerFeedback?.needHelpIn || ""}
                  </span>
                  <span>मध्ये मदतीची गरज आहे.</span>
                </div>

                {/* समग्र प्रगती सारांश कसा तयार करावा ? */}
                <div className="border-2 border-[#d9651a] rounded-lg overflow-hidden">
                  <div className="bg-[#f3b178] text-slate-900 font-black text-center py-1 text-[11.5px]">
                    समग्र प्रगती सारांश कसा तयार करावा ? (केवळ शिक्षकांच्या वापरासाठी)
                  </div>
                  <div className="grid grid-cols-12 bg-[#fdece0]/60 text-[9.5px]">
                    <div className="col-span-8 p-2.5 leading-relaxed border-r border-[#d9651a]">
                      शिक्षकांचा अभिप्राय फॉर्म भरण्यापूर्वी, विद्यार्थ्याचे स्वयं-चिंतन पत्रक व सहाध्यायी अभिप्राय पत्रक यांद्वारे मूल्यमापन होत असलेल्या तीन क्षमतांचे गुण कृपया काढा. प्रत्येक क्षमतेसाठी, म्हणजे अ (जाणीवजागृती), सं (संवेदनशीलता) आणि स (सर्जनशीलता), सहा उप-घटक तपासले जातात. विद्यार्थ्याने स्वयं-चिंतन पत्रकात आणि सहाध्यायाने सहाध्यायी अभिप्राय पत्रकात गोल केलेल्या विधानांची संख्या मोजा. विद्यार्थ्याच्या प्रत्येक क्षमतेतील कामगिरीचा स्तर ठरवण्यासाठी येथे दिलेली गुणांकन सूची वापरा. विद्यार्थी व सहाध्यायी मूल्यमापन पत्रकांतून दिसून आलेला कामगिरीचा स्तर शिक्षकांच्या अभिप्राय पत्रकातील विद्यार्थ्यांच्या प्रगती चक्रात नोंदवा.
                    </div>
                    <div className="col-span-4 p-2.5 flex flex-col items-center justify-center bg-white text-center">
                      <div className="font-black text-[10.5px] mb-1">गुणांकन सूची</div>
                      <div className="font-bold">प्रारंभिक – ०, १, २</div>
                      <div className="font-bold">प्रवीण – ३, ४</div>
                      <div className="font-bold">प्रगत – ५, ६</div>
                    </div>
                  </div>
                </div>
              </div>
            </MiddlePageShell>

            {/* Subject Page 4: शिक्षकांचा अभिप्राय (प्रगती चक्र) */}
            <MiddlePageShell pageNo={pageCounter++}>
              <div className="space-y-2 flex-1 flex flex-col min-h-0">
                {subjectBanner}
                <div className="border-2 border-[#d9651a] rounded-lg overflow-hidden flex-1 flex flex-col justify-between bg-white">
                  <div className="bg-[#e07126] text-white font-black text-center py-1.5 text-[13px]">
                    शिक्षकांचा अभिप्राय ({sessionLabel})
                  </div>

                <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                  <div className="text-center font-black text-[13px] text-slate-900">
                    विद्यार्थ्याचे प्रगती चक्र
                  </div>

                  <div className="flex items-center justify-between gap-4 px-2">
                    <ProgressWheelSvg
                      teacherLevels={teacherLevels}
                      selfLevels={selfLevels}
                      peerLevels={peerLevels}
                    />
                    <div className="w-[240px] space-y-2">
                      <div className="text-center font-black text-[11px]">सूची</div>
                      <table className="w-full border-collapse border border-slate-700 text-[10px] text-center">
                        <thead>
                          <tr>
                            <th colSpan={3} className="border border-slate-700 py-1 bg-[#f7b2bd] font-black">
                              जाणीवजागृती
                            </th>
                          </tr>
                          <tr className="bg-[#e11d48] text-white font-bold">
                            <th className="border border-slate-700 py-1">शिक्षक</th>
                            <th className="border border-slate-700 py-1">विद्यार्थी</th>
                            <th className="border border-slate-700 py-1">सहाध्यायी</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="border border-slate-700 py-1">प्रगत</td>
                            <td className="border border-slate-700 py-1">प्रगत</td>
                            <td className="border border-slate-700 py-1">प्रगत</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 py-1">प्रवीण</td>
                            <td className="border border-slate-700 py-1">प्रवीण</td>
                            <td className="border border-slate-700 py-1">प्रवीण</td>
                          </tr>
                          <tr>
                            <td className="border border-slate-700 py-1">प्रारंभिक</td>
                            <td className="border border-slate-700 py-1">प्रारंभिक</td>
                            <td className="border border-slate-700 py-1">प्रारंभिक</td>
                          </tr>
                          <tr>
                            <td colSpan={3} className="border border-slate-700 py-1 font-black bg-slate-50">
                              प्रगती पातळी
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-700 leading-snug px-1">
                    <span className="font-black">प्रगती चक्र कसे वापरावे ?</span><br />
                    विद्यार्थी व सहाध्यायी यांनी भरलेल्या प्रगती कोष्टकांतून तसेच उपक्रमातील विद्यार्थ्यांच्या कामगिरीबाबतच्या शिक्षकांच्या मूल्यमापनातून प्रत्येक क्षमतेसाठी विद्यार्थ्याची कामगिरी सर्वोत्तम दर्शवणारा वर्तुळाचा भाग रंगवा. क्षमतांचे स्तर चक्राच्या मध्यापासून बाहेरच्या दिशेने अधिक बळकट होत जातात.
                  </div>

                  <div className="grid grid-cols-3 border-t border-b border-[#d9651a] text-[10px]">
                    <div className="p-2 border-r border-[#d9651a] space-y-1">
                      <div className="font-black">बलस्थाने (लागू असलेल्या सर्वांवर ✓ करा)</div>
                      {MIDDLE_TEACHER_STRENGTHS.map((st) => {
                        const has = (ass.middleTeacherFeedback?.strengths || []).includes(st);
                        return (
                          <div key={st} className="flex items-center gap-1.5">
                            <span className="w-3 h-3 border border-slate-700 inline-flex items-center justify-center text-[8px] font-black text-[#c85a17]">
                              {has ? "✓" : ""}
                            </span>
                            <span>{st}</span>
                          </div>
                        );
                      })}
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 border border-slate-700 inline-flex items-center justify-center text-[8px] font-black text-[#c85a17]">
                          {ass.middleTeacherFeedback?.strengthsOther ? "✓" : ""}
                        </span>
                        <span>इतर {ass.middleTeacherFeedback?.strengthsOther || "________"}</span>
                      </div>
                    </div>

                    <div className="p-2 border-r border-[#d9651a] space-y-1">
                      <div className="font-black">यशातील अडथळे (लागू असलेल्या सर्वांवर ✓ करा)</div>
                      {MIDDLE_TEACHER_BARRIERS.map((br) => {
                        const has = (ass.middleTeacherFeedback?.barriers || []).includes(br);
                        return (
                          <div key={br} className="flex items-center gap-1.5">
                            <span className="w-3 h-3 border border-slate-700 inline-flex items-center justify-center text-[8px] font-black text-[#c85a17]">
                              {has ? "✓" : ""}
                            </span>
                            <span>{br}</span>
                          </div>
                        );
                      })}
                      <div className="flex items-center gap-1.5">
                        <span className="w-3 h-3 border border-slate-700 inline-flex items-center justify-center text-[8px] font-black text-[#c85a17]">
                          {ass.middleTeacherFeedback?.barriersOther ? "✓" : ""}
                        </span>
                        <span>इतर {ass.middleTeacherFeedback?.barriersOther || "________"}</span>
                      </div>
                    </div>

                    <div className="p-2 space-y-2">
                      <div className="font-black">विद्यार्थ्याला पुढे प्रगती करण्यासाठी मी कशी मदत करू शकतो/शकते ?</div>
                      <div className="text-[10.5px] text-slate-800 whitespace-pre-line">
                        {ass.middleTeacherFeedback?.howToHelp || ass.threeSixty?.teacherRemarks?.guidanceSuggestion || ""}
                      </div>
                    </div>
                  </div>

                  <div className="p-2 min-h-[75px] text-[10.5px]">
                    <div className="font-black mb-1">शिक्षकांची निरीक्षणे व शिफारशी</div>
                    <div className="text-slate-800 whitespace-pre-line">
                      {ass.middleTeacherFeedback?.observations || ass.threeSixty?.teacherRemarks?.observation || ""}
                    </div>
                  </div>
                </div>
                </div>
              </div>
            </MiddlePageShell>
          </React.Fragment>
          );
        });
      })}

      {/* ================= भाग क: शैक्षणिक वर्षाचा सारांश (4 EXACT PAGES, PDF pp. 47–50) ================= */}
      {/* Page ४३: R1, R2, R3 */}
      <MiddlePageShell pageNo={pageCounter++}>
        <div className="space-y-4">
          <div className="text-center space-y-0.5">
            <div className="font-black text-[#d9651a] text-base">भाग क</div>
            <div className="font-black text-slate-900 text-sm">शैक्षणिक वर्षाचा सारांश</div>
            <div className="text-[10px] font-semibold text-slate-700">
              योग्य कामगिरी स्तर वर्णकावर खूण करा आणि संपूर्ण शैक्षणिक वर्षातील कामगिरीच्या आधारे प्रत्येक प्रवर्गासाठी निरीक्षण नोंद लिहा.
            </div>
          </div>
          {renderPartKSubjectBlock("mid_r1", "भाषा शिक्षण (R1)")}
          {renderPartKSubjectBlock("mid_r2", "भाषा शिक्षण (R2)")}
          {renderPartKSubjectBlock("mid_r3", "भाषा शिक्षण (R3)")}
        </div>
      </MiddlePageShell>

      {/* Page ४४: Math, Science, Social Science */}
      <MiddlePageShell pageNo={pageCounter++}>
        <div className="space-y-5 pt-2">
          {renderPartKSubjectBlock("mid_math", "गणित शिक्षण")}
          {renderPartKSubjectBlock("mid_science", "विज्ञान शिक्षण")}
          {renderPartKSubjectBlock("mid_social_science", "समाजशास्त्र शिक्षण")}
        </div>
      </MiddlePageShell>

      {/* Page ४५: Arts, PE, Vocational */}
      <MiddlePageShell pageNo={pageCounter++}>
        <div className="space-y-5 pt-2">
          {renderPartKSubjectBlock("mid_arts", "कला शिक्षण")}
          {renderPartKSubjectBlock("mid_pe", "शारीरिक शिक्षण व कल्याण")}
          {renderPartKSubjectBlock("mid_vocational", "कौशल्य शिक्षण")}
        </div>
      </MiddlePageShell>

      {/* Page ४६: एकूण (Overall) + Full-page Observation Lines */}
      <MiddlePageShell pageNo={pageCounter++}>
        <div className="space-y-4 pt-2">
          <table className="w-full border-collapse border border-[#d9651a] text-[11px]">
            <thead>
              <tr>
                <th
                  colSpan={2}
                  rowSpan={2}
                  className="border border-[#d9651a] bg-[#fdece0] text-slate-900 font-black text-base text-center w-[48%] px-2 py-2"
                >
                  एकूण
                </th>
                <th
                  colSpan={3}
                  className="border border-[#d9651a] bg-[#e07126] text-white font-black text-[11px] py-1 text-center"
                >
                  कामगिरी स्तर वर्णके
                </th>
              </tr>
              <tr className="bg-white">
                <th className="border border-[#d9651a] py-1 px-1 w-[17.3%]"><GaugeHeader level="beginner" /></th>
                <th className="border border-[#d9651a] py-1 px-1 w-[17.3%]"><GaugeHeader level="proficient" /></th>
                <th className="border border-[#d9651a] py-1 px-1 w-[17.3%]"><GaugeHeader level="advanced" /></th>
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
                    <td className="border border-[#d9651a] bg-[#fdece0] font-bold px-2.5 py-1.5 w-[32%]">{d.label}</td>
                    {(["beginner", "proficient", "advanced"] as const).map((lvl) => (
                      <td key={lvl} className="border border-[#d9651a] text-center py-1 bg-white">
                        <span className="w-4 h-4 border border-slate-500 inline-flex items-center justify-center text-[11px] font-black text-[#c85a17]">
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
            {[
              annualSummary?.finalTeacherRemarks || annualSummary?.overallObservationNote || "",
              annualSummary?.recommendationsForNextClass ? `पुढील इयत्तेसाठी शिफारस : ${annualSummary.recommendationsForNextClass}` : "",
              ...Array.from({ length: 14 }).map(() => ""),
            ]
              .slice(0, 16)
              .map((lineText, idx) => (
                <div key={idx} className="border-b border-sky-300 min-h-[20px] text-[11px] text-slate-800 px-1">
                  {lineText}
                </div>
              ))}
          </div>
        </div>
      </MiddlePageShell>

      {/* ================= PRINTED PAGE ४७ (PDF p. 51): HPC द्वारे मिळवलेले श्रेयांक (तक्ता १ व तक्ता २) ================= */}
      <MiddlePageShell pageNo={pageCounter++}>
        <div className="space-y-4">
          <div className="font-black text-[#d9651a] text-base">HPC द्वारे मिळवलेले श्रेयांक</div>

          <div className="space-y-1.5">
            <div className="font-bold text-[11px]">तक्ता १</div>
            <table className="w-full border-collapse border border-[#d9651a] text-[9px] text-center">
              <thead>
                <tr className="bg-[#d9651a] text-white font-black">
                  <th className="border border-orange-200 p-1">टप्पा / गट / शैक्षणिक कार्यक्रम</th>
                  <th className="border border-orange-200 p-1">उत्तीर्ण शालेय इयत्ता / दरवर्षी मिळवलेले श्रेयांक</th>
                  <th className="border border-orange-200 p-1">HPC पूर्ण केल्याने मिळवलेले श्रेयांक (७०%)</th>
                  <th className="border border-orange-200 p-1 w-[26%]">व्यावसायिक शिक्षण व प्रशिक्षण / कौशल्य कार्यक्रम (अल्पकालीन) : प्रवेश निकष / मिळवलेले श्रेयांक</th>
                  <th className="border border-orange-200 p-1 w-[20%]">VET व कौशल्य पात्रतांच्या शैक्षणिक समतुल्यतेसाठी अतिरिक्त आवश्यकता</th>
                  <th className="border border-orange-200 p-1">सामायिक राष्ट्रीय श्रेयांक आराखडा स्तर</th>
                  <th className="border border-orange-200 p-1">मिळवलेले एकूण श्रेयांक-गुण</th>
                  <th className="border border-orange-200 p-1">HPC पूर्ण केल्याने मिळवलेले श्रेयांक-गुण (७०%)</th>
                </tr>
              </thead>
              <tbody>
                {(["6th", "7th", "8th"] as const).map((ck, idx) => {
                  const cfg = MIDDLE_CLASS_CREDIT_CONFIG[ck];
                  return (
                    <tr key={ck} className={ck === classKey ? "bg-amber-50 font-bold" : "bg-[#fdece0]/40"}>
                      {idx === 0 && (
                        <td rowSpan={3} className="border border-[#d9651a]/60 p-1 font-bold bg-[#fdece0]">
                          माध्यमिक शाळा<br />१२०० तास/वर्ष
                        </td>
                      )}
                      <td className="border border-[#d9651a]/60 p-1">इयत्ता {toMarathiNum(idx + 6)} / ४०</td>
                      <td className="border border-[#d9651a]/60 p-1">२८</td>
                      {idx === 0 && (
                        <>
                          <td rowSpan={3} className="border border-[#d9651a]/60 p-1.5 text-left leading-tight bg-white">
                            • औपचारिक शिक्षण नाही किंवा वाचता-लिहिता येणे; जिथे कामासाठी आवश्यक असेल तिथे एका वर्षाचा अनुभव आणि • २१०–२७० तास व्यावसायिक शिक्षण व प्रशिक्षण / कौशल्य शिक्षण किंवा • NSQF स्तर १ सह १ वर्षाचा अनुभव व २१०–२७० तास व्यावसायिक शिक्षण किंवा • ७५० तासांची शिकाऊ उमेदवारी
                          </td>
                          <td rowSpan={3} className="border border-[#d9651a]/60 p-1.5 text-left leading-tight bg-white">
                            सक्षम प्राधिकरणाकडून इयत्ता ५ वी किंवा इयत्ता ८ वी च्या प्रमाणपत्रासाठी NSQF स्तर २ किंवा ३ वरील प्रगत साक्षरता व संख्याज्ञान कौशल्ये
                          </td>
                        </>
                      )}
                      <td className="border border-[#d9651a]/60 p-1">{toMarathiNum(cfg.ncrfLevel)}</td>
                      <td className="border border-[#d9651a]/60 p-1">{toMarathiNum(cfg.totalCreditPoints)}</td>
                      <td className="border border-[#d9651a]/60 p-1">{toMarathiNum(cfg.hpc70CreditPoints)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {renderCreditClassTable("6th", "तक्ता २")}
        </div>
      </MiddlePageShell>

      {/* ================= PRINTED PAGE ४८ (PDF p. 52): तक्ता ३ (इयत्ता ७ वी) व तक्ता ४ (इयत्ता ८ वी) ================= */}
      <MiddlePageShell pageNo={pageCounter++}>
        <div className="space-y-4">
          {renderCreditClassTable("7th", "तक्ता ३")}
          {renderCreditClassTable("8th", "तक्ता ४")}

          <div className="space-y-1 text-[10px] text-slate-800 pt-1">
            <div className="font-black">टीप :</div>
            <ul className="list-disc list-inside space-y-0.5">
              <li>प्रत्येक वर्षाचे एकूण श्रेयांक NCF (राष्ट्रीय अभ्यासक्रम आराखडा) मध्ये नमूद केलेल्या तासांच्या प्रमाणात असणे आवश्यक आहे.</li>
              <li>स्तंभ २ मधील एकूण श्रेयांक २२.२५ होतात, तर तक्ता १ मध्ये &quot;HPC पूर्ण केल्याने मिळवलेले श्रेयांक (७०%)&quot; या शीर्षकाखाली ते २८ असणे आवश्यक आहे.</li>
              <li>उर्वरित श्रेयांक दप्तराविना दिवसांत (बॅगलेस डेज) घेतलेल्या उपक्रमांसाठी द्यावयाचे आहेत.</li>
            </ul>
          </div>
        </div>
      </MiddlePageShell>
    </div>
  );
}
