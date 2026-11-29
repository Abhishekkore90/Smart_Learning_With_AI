import React from "react";
import { Award, Zap, Check, Calculator, BookOpen } from "lucide-react";
import { HpcAreaDefinition } from "../data/hpcCurricularGoals";
import {
  PREP_CREDIT_ROWS,
  PREP_CLASS_CREDIT_CONFIG,
  PREP_SUBJECT_TEMPLATES,
} from "../data/preparatoryHpcData";
import { getHpcSessionAssessment } from "../services/hpcService";
import { toast } from "sonner";

type LevelKey = "beginner" | "proficient" | "advanced" | "";

interface PreparatoryAnnualSummarySectionProps {
  studentId: string;
  academicYear: string;
  classId: string;
  areas: HpcAreaDefinition[];
  areaSummaries: Record<string, any>;
  setAreaSummaries: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  overallCompetencyLevels: {
    awareness?: LevelKey;
    sensitivity?: LevelKey;
    creativity?: LevelKey;
  };
  setOverallCompetencyLevels: React.Dispatch<
    React.SetStateAction<{
      awareness?: LevelKey;
      sensitivity?: LevelKey;
      creativity?: LevelKey;
    }>
  >;
  overallObservationNote: string;
  setOverallObservationNote: (val: string) => void;
  earnedCredits: Record<string, number>;
  setEarnedCredits: React.Dispatch<React.SetStateAction<Record<string, number>>>;
}

const LEVELS: { key: "beginner" | "proficient" | "advanced"; label: string }[] = [
  { key: "beginner", label: "प्रारंभिक" },
  { key: "proficient", label: "प्रवीण" },
  { key: "advanced", label: "प्रगत" },
];

const DIMENSIONS = [
  { key: "awarenessLevel" as const, overallKey: "awareness" as const, label: "जाणीवजागृती" },
  { key: "sensitivityLevel" as const, overallKey: "sensitivity" as const, label: "संवेदनशीलता" },
  { key: "creativityLevel" as const, overallKey: "creativity" as const, label: "सर्जनशीलता" },
];

export function PreparatoryAnnualSummarySection({
  studentId,
  academicYear,
  classId,
  areas,
  areaSummaries,
  setAreaSummaries,
  overallCompetencyLevels,
  setOverallCompetencyLevels,
  overallObservationNote,
  setOverallObservationNote,
  earnedCredits,
  setEarnedCredits,
}: PreparatoryAnnualSummarySectionProps) {
  const creditConfig =
    PREP_CLASS_CREDIT_CONFIG[classId] || PREP_CLASS_CREDIT_CONFIG["3rd"];

  const setSubjectField = (areaId: string, field: string, value: any) => {
    setAreaSummaries((prev) => ({
      ...prev,
      [areaId]: {
        ...(prev[areaId] || {
          areaOrSubjectId: areaId,
          areaOrSubjectNameMarathi:
            areas.find((a) => a.id === areaId)?.nameMarathi || "",
          finalLevel: "proficient",
        }),
        [field]: value,
      },
    }));
  };

  const handleAutoFillFromPartB = async () => {
    try {
      const [s2, s1] = await Promise.all([
        getHpcSessionAssessment(studentId, academicYear, "session2"),
        getHpcSessionAssessment(studentId, academicYear, "session1"),
      ]);
      const src = s2 || s1;
      if (!src || !src.areaAssessments) {
        toast.info("भाग ब मधील सत्र मूल्यमापन अद्याप भरलेले नाही.");
        return;
      }

      const nextSummaries = { ...areaSummaries };
      const counts = { beginner: 0, proficient: 0, advanced: 0 };

      areas.forEach((area) => {
        const aData = src.areaAssessments[area.id];
        if (aData) {
          const aw = aData.awarenessLevel || "proficient";
          const se = aData.sensitivityLevel || "proficient";
          const cr = aData.creativityLevel || "proficient";
          [aw, se, cr].forEach((lvl) => {
            if (lvl === "beginner" || lvl === "proficient" || lvl === "advanced") {
              counts[lvl]++;
            }
          });
          nextSummaries[area.id] = {
            ...(nextSummaries[area.id] || {
              areaOrSubjectId: area.id,
              areaOrSubjectNameMarathi: area.nameMarathi,
            }),
            finalLevel: aw || se || cr || "proficient",
            awarenessLevel: aw,
            sensitivityLevel: se,
            creativityLevel: cr,
            observationNote:
              aData.threeSixty?.teacherRemarks?.observation ||
              nextSummaries[area.id]?.observationNote ||
              "",
          };
        }
      });

      setAreaSummaries(nextSummaries);

      // Compute overall mode
      const dominant: LevelKey =
        counts.advanced >= counts.proficient && counts.advanced >= counts.beginner
          ? "advanced"
          : counts.proficient >= counts.beginner
          ? "proficient"
          : "beginner";
      setOverallCompetencyLevels({
        awareness: dominant,
        sensitivity: dominant,
        creativity: dominant,
      });

      toast.success("भाग ब मधील कामगिरीवरून वार्षिक सारांश आपोआप भरला!");
    } catch {
      toast.error("भाग ब मधून माहिती आणताना त्रुटी आली.");
    }
  };

  const handleAutoCalculateCredits = () => {
    const nextCredits: Record<string, number> = {};
    PREP_CREDIT_ROWS.forEach((row) => {
      const maxPts = creditConfig.column4BySubject[row.id] || 0;
      const summary = areaSummaries[row.id] || {};
      const lvls = [
        summary.awarenessLevel,
        summary.sensitivityLevel,
        summary.creativityLevel,
      ].filter(Boolean);

      let multiplier = 0.85; // default proficient
      if (lvls.length > 0) {
        const scoreSum = lvls.reduce((acc, l) => {
          if (l === "advanced") return acc + 1.0;
          if (l === "proficient") return acc + 0.85;
          return acc + 0.7;
        }, 0);
        multiplier = scoreSum / lvls.length;
      }
      nextCredits[row.id] = Number((maxPts * multiplier).toFixed(2));
    });
    setEarnedCredits(nextCredits);
    toast.success("कामगिरी स्तरानुसार श्रेयांक-गुण गणना पूर्ण झाली!");
  };

  const totalEarnedCredits = PREP_CREDIT_ROWS.reduce(
    (sum, r) => sum + (Number(earnedCredits[r.id]) || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* =====================================================================
          भाग क: शैक्षणिक वर्षाचा सारांश (PDF पान २८-३०)
      ===================================================================== */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <BookOpen className="size-5 text-orange-600" />
              <span>भाग क: शैक्षणिक वर्षाचा सारांश (६ विषय + एकूण)</span>
            </h3>
            <p className="text-xs text-slate-500 font-semibold mt-0.5">
              प्रत्येक विषयासाठी जाणीवजागृती, संवेदनशीलता, सर्जनशीलता स्तर व निरीक्षण नोंद भरा.
            </p>
          </div>
          <button
            type="button"
            onClick={handleAutoFillFromPartB}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-black shadow-xs cursor-pointer shrink-0"
          >
            <Zap className="size-3.5" />
            <span>भाग ब वरून आपोआप भरा</span>
          </button>
        </div>

        <div className="space-y-4">
          {areas.map((area) => {
            const summary = areaSummaries[area.id] || {};
            return (
              <div
                key={area.id}
                className="p-4 sm:p-5 rounded-2xl border border-orange-200/80 bg-orange-50/20 space-y-3"
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-sm font-black text-slate-900">{area.nameMarathi}</span>
                  <span className="text-[11px] font-bold text-orange-800 bg-orange-100 px-2.5 py-0.5 rounded-full">
                    {area.code}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {DIMENSIONS.map((dim) => {
                    const currentVal = summary[dim.key] || "";
                    return (
                      <div
                        key={dim.key}
                        className="p-3 rounded-xl bg-white border border-slate-200 space-y-2"
                      >
                        <span className="text-xs font-black text-slate-700 block">
                          {dim.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {LEVELS.map((lvl) => {
                            const active = currentVal === lvl.key;
                            return (
                              <button
                                key={lvl.key}
                                type="button"
                                onClick={() => setSubjectField(area.id, dim.key, lvl.key)}
                                className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center justify-center gap-1 ${
                                  active
                                    ? "bg-orange-600 text-white border-orange-600 font-black shadow-2xs"
                                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-orange-50"
                                }`}
                              >
                                {active && <Check className="size-3 stroke-[3]" />}
                                <span>{lvl.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div>
                  <div className="flex items-center justify-between flex-wrap gap-1.5 mb-1">
                    <label className="text-[11px] font-bold text-slate-600">
                      निरीक्षण नोंद ({area.nameMarathi}):
                    </label>
                    <div className="flex flex-wrap gap-1">
                      {(PREP_SUBJECT_TEMPLATES[area.id]?.sampleAnnualObservations || []).map(
                        (obs, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setSubjectField(area.id, "observationNote", obs)}
                            className="px-2 py-0.5 rounded-full bg-orange-100/80 hover:bg-orange-200 text-[10px] font-bold text-orange-900 cursor-pointer"
                          >
                            + तयार नोंद {i + 1}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={summary.observationNote || ""}
                    onChange={(e) => setSubjectField(area.id, "observationNote", e.target.value)}
                    placeholder="संपूर्ण शैक्षणिक वर्षातील कामगिरीवर आधारित निरीक्षण नोंद..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>
            );
          })}

          {/* एकूण (Overall Summary - Page 34) */}
          <div className="p-5 rounded-2xl border-2 border-emerald-400 bg-emerald-50/40 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black text-emerald-950 flex items-center gap-2">
                <Award className="size-4 text-emerald-700" />
                <span>एकूण वार्षिक कामगिरी स्तर (Overall Summary)</span>
              </span>
              <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-700 text-white">
                पान ३०
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {DIMENSIONS.map((dim) => {
                const currentVal = overallCompetencyLevels?.[dim.overallKey] || "";
                return (
                  <div
                    key={dim.overallKey}
                    className="p-3 rounded-xl bg-white border border-emerald-200 space-y-2"
                  >
                    <span className="text-xs font-black text-slate-800 block">{dim.label}</span>
                    <div className="flex items-center gap-1.5">
                      {LEVELS.map((lvl) => {
                        const active = currentVal === lvl.key;
                        return (
                          <button
                            key={lvl.key}
                            type="button"
                            onClick={() =>
                              setOverallCompetencyLevels((prev) => ({
                                ...prev,
                                [dim.overallKey]: lvl.key,
                              }))
                            }
                            className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center justify-center gap-1 ${
                              active
                                ? "bg-emerald-700 text-white border-emerald-700 font-black"
                                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50"
                            }`}
                          >
                            {active && <Check className="size-3 stroke-[3]" />}
                            <span>{lvl.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-bold text-emerald-950 mb-1">
                एकूण वार्षिक निरीक्षण नोंद:
              </label>
              <textarea
                rows={3}
                value={overallObservationNote}
                onChange={(e) => setOverallObservationNote(e.target.value)}
                placeholder="संपूर्ण शैक्षणिक वर्षातील विद्यार्थ्याची सर्वांगीण प्रगती व विशेष नोंदी..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          HPC द्वारे मिळवलेले श्रेयांक (PDF पान ३१-३२)
      ===================================================================== */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Calculator className="size-5 text-indigo-600" />
              <span>HPC द्वारे मिळवलेले श्रेयांक — {creditConfig.classLabelMarathi}</span>
            </h3>
            <p className="text-xs text-slate-500 font-semibold mt-0.5">
              राष्ट्रीय श्रेयांक आराखडा स्तर: <b>{creditConfig.ncrfLevelMarathi}</b> | एकूण HPC श्रेयांक:{" "}
              <b>२३.१</b> | कमाल श्रेयांक-गुण: <b>{creditConfig.hpcTotalCreditPoints}</b>
            </p>
          </div>
          <button
            type="button"
            onClick={handleAutoCalculateCredits}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-xs cursor-pointer shrink-0"
          >
            <Zap className="size-3.5" />
            <span>कामगिरीनुसार श्रेयांक-गुण गणना करा</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-orange-600 text-white font-black">
                <th className="p-3 border-r border-orange-500">क्र.</th>
                <th className="p-3 border-r border-orange-500">अध्ययन मानक (स्तंभ १)</th>
                <th className="p-3 border-r border-orange-500 text-center">
                  HPC श्रेयांक (७०%) (स्तंभ २)
                </th>
                <th className="p-3 border-r border-orange-500 text-center">
                  NCrF स्तर (स्तंभ ३)
                </th>
                <th className="p-3 border-r border-orange-500 text-center">
                  श्रेयांक-गुण (स्तंभ ४)
                </th>
                <th className="p-3 text-center">विद्यार्थ्याने मिळवलेले श्रेयांक-गुण (स्तंभ ५)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {PREP_CREDIT_ROWS.map((row) => {
                const col4 = creditConfig.column4BySubject[row.id] ?? 0;
                const val = earnedCredits[row.id] ?? "";
                return (
                  <tr key={row.id} className="hover:bg-orange-50/30">
                    <td className="p-3 font-bold text-slate-700 border-r border-slate-200">
                      {row.srNoMarathi}
                    </td>
                    <td className="p-3 font-black text-slate-900 border-r border-slate-200">
                      {row.subjectMarathi}
                    </td>
                    <td className="p-3 text-center font-bold text-slate-700 border-r border-slate-200">
                      {row.hpcCredits}
                    </td>
                    <td className="p-3 text-center font-bold text-slate-700 border-r border-slate-200">
                      {creditConfig.ncrfLevel}
                    </td>
                    <td className="p-3 text-center font-bold text-slate-700 border-r border-slate-200">
                      {col4}
                    </td>
                    <td className="p-2 text-center">
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        max={col4}
                        value={val}
                        onChange={(e) => {
                          const num = e.target.value === "" ? 0 : parseFloat(e.target.value);
                          setEarnedCredits((prev) => ({ ...prev, [row.id]: num }));
                        }}
                        placeholder={`0 - ${col4}`}
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-indigo-300 bg-indigo-50/40 text-center font-black text-indigo-950 focus:outline-none focus:border-indigo-600"
                      />
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-slate-100 font-black text-slate-900">
                <td colSpan={4} className="p-3 text-right border-r border-slate-200">
                  एकूण श्रेयांक-गुण:
                </td>
                <td className="p-3 text-center border-r border-slate-200">
                  {creditConfig.hpcTotalCreditPoints}
                </td>
                <td className="p-3 text-center text-indigo-800 text-sm">
                  {totalEarnedCredits.toFixed(2)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
