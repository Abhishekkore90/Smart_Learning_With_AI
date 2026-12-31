import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { getSavedSchoolDetails } from "./shared";

const CLASSES = ["१ ली", "२ री", "३ री", "४ थी", "५ वी", "६ वी", "७ वी", "८ वी"];
const CLASS_NAMES_FULL = [
  "पहिली",
  "दुसरी",
  "तिसरी",
  "चौथी",
  "पाचवी",
  "सहावी",
  "सातवी",
  "आठवी",
];

const SCHEMES = [
  "१) उपस्थिती भत्ता",
  "२) सावित्रीबाई फुले दत्तक पालक योजना",
  "३) पुस्तक पेढी लाभधारक",
  "४) गणवेश लेखन साहित्यधारक",
  "५) अपंग शिष्यवृती धारक",
  "६) शालेय पोषण आहार दुध/सुखदा",
  "७) वैद्यकिय तपासणी संख्या",
  "८) ६ ते १४ वयोगट संख्या",
  "९) ५ ते ६ वयोगट संख्या",
  "१०) पूर्व माध्यमिक शिष्यवृती",
];

const CASTES = [
  "अनुसूचित जाती",
  "अनुसूचित जमाती",
  "भटक्या जाती",
  "भटक्या जमाती",
  "विमुक्त जाती",
  "विमुक्त जमाती",
  "इतर मागास",
  "बिगर मागास",
];

interface BoysGirls {
  b: number;
  g: number;
}

interface ClassEnrollmentRow {
  prev: BoysGirls;
  newAdm: BoysGirls;
  left: BoysGirls;
  avg: BoysGirls;
}

interface TeacherRow {
  name: string;
  nativePlace: string;
  designation: string;
  qualification: string;
  status: string;
  caste: string;
  dob: string;
  continuousDate: string;
  talukaJoinDate: string;
  schoolJoinDate: string;
  retirementDate: string;
  training: string;
  spouseService: string;
  remarks: string;
}

export interface MasikPatrakData {
  zilhaParishad: string;
  schoolName: string;
  kendra: string;
  payBeat: string;
  taluka: string;
  medium: string;
  monthYear: string;
  academicYear: string;
  management: string;
  schoolType: string;
  classRange: string;
  maleTrained: number;
  maleUntrained: number;
  femaleTrained: number;
  femaleUntrained: number;
  enrollment: ClassEnrollmentRow[];
  schemes: BoysGirls[][];
  castes: BoysGirls[][];
  migratedOut: BoysGirls[];
  migratedIn: BoysGirls[];
  uthavPrevCash: number;
  uthavPrevKind: number;
  uthavCurrCash: number;
  uthavCurrKind: number;
  savingsPrev: [number, number, number, number];
  savingsCurr: [number, number, number, number];
  treesPrev: number;
  treesCurr: number;
  rooms: number[];
  teachers: TeacherRow[];
  balwadiName: string;
  balwadiTai: string;
  balwadiStartDate: string;
  balwadiQual: string;
  balwadiBoys: number;
  balwadiGirls: number;
  balwadiOwnBuilding: string;
  visits: [number, number, number, number, number, number];
  balwadiRemark: string;
  preparerName: string;
}

const SAVINGS_TYPES = ["७ वर्षीय", "इंदिरा विकास", "आर डी", "किसान विकास"] as const;
const BUILDING_TYPES = [
  "एसडी.एलबी",
  "जि.प.",
  "स्थानिक विकास",
  "एनआर इ.पी.",
  "९५",
  "५",
  "७५",
  "२५",
  "डोंगरी विकास",
  "जवाहर योजना",
  "खाजगी",
  "खडू फळा",
  "इतर",
] as const;

const emptyBG = (): BoysGirls => ({ b: 0, g: 0 });
const emptyClassGrid = (rows: number): BoysGirls[][] =>
  Array.from({ length: rows }, () => Array.from({ length: 8 }, emptyBG));

export function createInitialMasikPatrakState(profile: any): MasikPatrakData {
  const school = getSavedSchoolDetails(profile);
  return {
    zilhaParishad: `जिल्हा परिषद, ${school.district || "सांगली"}, (शिक्षण विभाग)`,
    schoolName: school.schoolName,
    kendra: school.kendra || "",
    payBeat: school.kendra || "",
    taluka: school.taluka,
    medium: "मराठी",
    monthYear: "जून २०२६",
    academicYear: "२०२६-२०२७",
    management: "जिल्हा परिषद",
    schoolType: "द्विशिक्षकी",
    classRange: "१ ते ४",
    maleTrained: 1,
    maleUntrained: 0,
    femaleTrained: 1,
    femaleUntrained: 0,
    enrollment: Array.from({ length: 8 }, () => ({
      prev: emptyBG(),
      newAdm: emptyBG(),
      left: emptyBG(),
      avg: emptyBG(),
    })),
    schemes: emptyClassGrid(SCHEMES.length),
    castes: emptyClassGrid(CASTES.length),
    migratedOut: Array.from({ length: 8 }, emptyBG),
    migratedIn: Array.from({ length: 8 }, emptyBG),
    uthavPrevCash: 0,
    uthavPrevKind: 0,
    uthavCurrCash: 0,
    uthavCurrKind: 0,
    savingsPrev: [0, 0, 0, 0],
    savingsCurr: [0, 0, 0, 0],
    treesPrev: 0,
    treesCurr: 0,
    rooms: Array.from({ length: BUILDING_TYPES.length }, () => 0),
    teachers: [
      {
        name: profile?.name || "",
        nativePlace: "",
        designation: "उपशिक्षक",
        qualification: "",
        status: "कायम",
        caste: "",
        dob: "",
        continuousDate: "",
        talukaJoinDate: "",
        schoolJoinDate: "",
        retirementDate: "",
        training: "-",
        spouseService: "नाही",
        remarks: "",
      },
    ],
    balwadiName: "",
    balwadiTai: "",
    balwadiStartDate: "",
    balwadiQual: "",
    balwadiBoys: 0,
    balwadiGirls: 0,
    balwadiOwnBuilding: "होय",
    visits: [0, 0, 0, 0, 0, 0],
    balwadiRemark: "-",
    preparerName: profile?.name || "",
  };
}

const STORAGE_KEY = "masik_patrak_draft_v1";

interface Props {
  profile: any;
  page1Ref: React.RefObject<HTMLDivElement | null>;
  page2Ref: React.RefObject<HTMLDivElement | null>;
  resetSignal: number;
  onNameChange: (name: string) => void;
}

export function MasikPatrakView({
  profile,
  page1Ref,
  page2Ref,
  resetSignal,
  onNameChange,
}: Props) {
  const [activeTab, setActiveTab] = useState<"edit" | "preview">("edit");
  const [data, setData] = useState<MasikPatrakData>(() => {
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed.rooms) && parsed.rooms.length < BUILDING_TYPES.length) {
            parsed.rooms = [
              ...parsed.rooms,
              ...Array.from({ length: BUILDING_TYPES.length - parsed.rooms.length }, () => 0),
            ];
          }
          return parsed;
        }
      } catch {
        // ignore
      }
    }
    return createInitialMasikPatrakState(profile);
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch {
        // ignore quota
      }
    }
    onNameChange(data.monthYear || "मासिक_पत्रक");
  }, [data]);

  useEffect(() => {
    if (resetSignal > 0) {
      const fresh = createInitialMasikPatrakState(profile);
      setData(fresh);
    }
  }, [resetSignal, profile]);

  const num = (v: string) => {
    const n = parseInt(v, 10);
    return Number.isNaN(n) || n < 0 ? 0 : n;
  };

  const updateEnrollment = (
    clsIdx: number,
    field: keyof ClassEnrollmentRow,
    gender: "b" | "g",
    val: string
  ) => {
    setData((prev) => {
      const next = [...prev.enrollment];
      next[clsIdx] = {
        ...next[clsIdx],
        [field]: { ...next[clsIdx][field], [gender]: num(val) },
      };
      return { ...prev, enrollment: next };
    });
  };

  const updateGrid = (
    key: "schemes" | "castes",
    rowIdx: number,
    clsIdx: number,
    gender: "b" | "g",
    val: string
  ) => {
    setData((prev) => {
      const grid = prev[key].map((r, ri) =>
        ri === rowIdx
          ? r.map((c, ci) => (ci === clsIdx ? { ...c, [gender]: num(val) } : c))
          : r
      );
      return { ...prev, [key]: grid };
    });
  };

  const updateTeacher = (idx: number, field: keyof TeacherRow, val: string) => {
    setData((prev) => {
      const teachers = prev.teachers.map((t, i) =>
        i === idx ? { ...t, [field]: val } : t
      );
      return { ...prev, teachers };
    });
  };

  // Auto-calculated Enrollment Balances & Totals
  const enrollmentComputed = data.enrollment.map((row) => {
    const balB = Math.max(0, row.prev.b + row.newAdm.b - row.left.b);
    const balG = Math.max(0, row.prev.g + row.newAdm.g - row.left.g);
    return {
      ...row,
      bal: { b: balB, g: balG },
    };
  });

  const enrollTotals = enrollmentComputed.reduce(
    (acc, r) => ({
      prevB: acc.prevB + r.prev.b,
      prevG: acc.prevG + r.prev.g,
      newB: acc.newB + r.newAdm.b,
      newG: acc.newG + r.newAdm.g,
      leftB: acc.leftB + r.left.b,
      leftG: acc.leftG + r.left.g,
      balB: acc.balB + r.bal.b,
      balG: acc.balG + r.bal.g,
      avgB: acc.avgB + r.avg.b,
      avgG: acc.avgG + r.avg.g,
    }),
    {
      prevB: 0,
      prevG: 0,
      newB: 0,
      newG: 0,
      leftB: 0,
      leftG: 0,
      balB: 0,
      balG: 0,
      avgB: 0,
      avgG: 0,
    }
  );

  const sumRowBG = (row: BoysGirls[]) =>
    row.reduce((a, c) => ({ b: a.b + c.b, g: a.g + c.g }), { b: 0, g: 0 });

  const sumColBG = (grid: BoysGirls[][], colIdx: number) =>
    grid.reduce(
      (a, r) => ({ b: a.b + (r[colIdx]?.b || 0), g: a.g + (r[colIdx]?.g || 0) }),
      { b: 0, g: 0 }
    );

  const totalMale = data.maleTrained + data.maleUntrained;
  const totalFemale = data.femaleTrained + data.femaleUntrained;
  const totalTrained = data.maleTrained + data.femaleTrained;
  const totalUntrained = data.maleUntrained + data.femaleUntrained;

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex items-center justify-between bg-white p-3 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("edit")}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "edit"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            १. माहिती भरा (Data Entry)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("preview")}
            className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "preview"
                ? "bg-indigo-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            २. मासिक पत्रक पहा (A4 Preview)
          </button>
        </div>
        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
          सर्व बेरीज आपोआप मोजली जाते (Auto-Calculated)
        </span>
      </div>

      {/* Data Entry Section */}
      {activeTab === "edit" && (
        <div className="space-y-5">
          {/* Header Info */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900">
              शाळा व महिना माहिती
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
              <input
                type="text"
                value={data.zilhaParishad}
                onChange={(e) => setData({ ...data, zilhaParishad: e.target.value })}
                placeholder="जिल्हा परिषद विभाग"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.schoolName}
                onChange={(e) => setData({ ...data, schoolName: e.target.value })}
                placeholder="शाळेचे नाव"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.kendra}
                onChange={(e) => setData({ ...data, kendra: e.target.value })}
                placeholder="केंद्र"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.payBeat}
                onChange={(e) => setData({ ...data, payBeat: e.target.value })}
                placeholder="पगार बीट"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.taluka}
                onChange={(e) => setData({ ...data, taluka: e.target.value })}
                placeholder="तालुका"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.medium}
                onChange={(e) => setData({ ...data, medium: e.target.value })}
                placeholder="माध्यम (उदा. मराठी)"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.management}
                onChange={(e) => setData({ ...data, management: e.target.value })}
                placeholder="व्यवस्थापन (उदा. जिल्हा परिषद)"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.monthYear}
                onChange={(e) => setData({ ...data, monthYear: e.target.value })}
                placeholder="माहे (उदा. जून २०२६)"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.academicYear}
                onChange={(e) => setData({ ...data, academicYear: e.target.value })}
                placeholder="सन (उदा. २०२६-२०२७)"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.schoolType}
                onChange={(e) => setData({ ...data, schoolType: e.target.value })}
                placeholder="प्रकार (उदा. द्विशिक्षकी)"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.classRange}
                onChange={(e) => setData({ ...data, classRange: e.target.value })}
                placeholder="इयत्ता (उदा. १ ते ४)"
                className="px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  पुरुष प्रशिक्षित
                </label>
                <input
                  type="number"
                  min={0}
                  value={data.maleTrained}
                  onChange={(e) =>
                    setData({ ...data, maleTrained: num(e.target.value) })
                  }
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  पुरुष अप्रशिक्षित
                </label>
                <input
                  type="number"
                  min={0}
                  value={data.maleUntrained}
                  onChange={(e) =>
                    setData({ ...data, maleUntrained: num(e.target.value) })
                  }
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  स्त्री प्रशिक्षित
                </label>
                <input
                  type="number"
                  min={0}
                  value={data.femaleTrained}
                  onChange={(e) =>
                    setData({ ...data, femaleTrained: num(e.target.value) })
                  }
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  स्त्री अप्रशिक्षित
                </label>
                <input
                  type="number"
                  min={0}
                  value={data.femaleUntrained}
                  onChange={(e) =>
                    setData({ ...data, femaleUntrained: num(e.target.value) })
                  }
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
          </div>

          {/* 1. Class Enrollment */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 overflow-x-auto">
            <h3 className="text-sm font-black text-slate-900 mb-3">
              १. इयत्तानिहाय पटसंख्या (शिल्लक आपोआप मोजली जाते)
            </h3>
            <table className="w-full table-fixed border-collapse text-xs min-w-[880px]">
              <colgroup>
                <col style={{ width: "110px" }} />
                {Array.from({ length: 11 }).map((_, i) => (
                  <col key={i} style={{ width: "70px" }} />
                ))}
              </colgroup>
              <thead>
                <tr className="bg-slate-100 border border-slate-300">
                  <th className="p-2 border-r border-slate-300" rowSpan={2}>
                    इयत्ता
                  </th>
                  <th className="p-1.5 border-r border-slate-300" colSpan={2}>
                    मागील अखेर पट
                  </th>
                  <th className="p-1.5 border-r border-slate-300" colSpan={2}>
                    माहे मजकुरी नवीन
                  </th>
                  <th className="p-1.5 border-r border-slate-300" colSpan={2}>
                    माहे मजकुरी कमी
                  </th>
                  <th className="p-1.5 border-r border-slate-300 bg-indigo-50" colSpan={3}>
                    माहे मजकुरी शिल्लक (Auto)
                  </th>
                  <th className="p-1.5" colSpan={2}>
                    सरासरी उपस्थिती
                  </th>
                </tr>
                <tr className="bg-slate-50 border border-slate-300">
                  {["मुले", "मुली", "मुले", "मुली", "मुले", "मुली", "मुले", "मुली", "एकूण", "मुले", "मुली"].map(
                    (h, i) => (
                      <th key={i} className="p-1 border-r border-slate-300 text-center">
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {enrollmentComputed.map((row, idx) => (
                  <tr key={idx} className="border border-slate-300">
                    <td className="p-1.5 font-bold border-r border-slate-300">
                      {CLASS_NAMES_FULL[idx]}
                    </td>
                    {(["prev", "newAdm", "left"] as const).map((field) =>
                      (["b", "g"] as const).map((g) => (
                        <td key={`${field}-${g}`} className="p-1 border-r border-slate-300">
                          <input
                            type="number"
                            min={0}
                            value={row[field][g]}
                            onChange={(e) =>
                              updateEnrollment(idx, field, g, e.target.value)
                            }
                            className="w-full px-1 py-1 text-center border border-slate-200 rounded"
                          />
                        </td>
                      ))
                    )}
                    <td className="p-1 text-center font-bold bg-indigo-50/50 border-r border-slate-300">
                      {row.bal.b}
                    </td>
                    <td className="p-1 text-center font-bold bg-indigo-50/50 border-r border-slate-300">
                      {row.bal.g}
                    </td>
                    <td className="p-1 text-center font-black bg-indigo-50 border-r border-slate-300">
                      {row.bal.b + row.bal.g}
                    </td>
                    {(["b", "g"] as const).map((g) => (
                      <td key={`avg-${g}`} className="p-1 border-r border-slate-300">
                        <input
                          type="number"
                          min={0}
                          value={row.avg[g]}
                          onChange={(e) =>
                            updateEnrollment(idx, "avg", g, e.target.value)
                          }
                          className="w-full px-1 py-1 text-center border border-slate-200 rounded"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 2. Schemes */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 overflow-x-auto">
            <h3 className="text-sm font-black text-slate-900 mb-3">
              २. शालेय योजना बाबतची माहिती
            </h3>
            <table className="w-full table-fixed border-collapse text-[11px] min-w-[1060px]">
              <colgroup>
                <col style={{ width: "210px" }} />
                {Array.from({ length: 18 }).map((_, i) => (
                  <col key={i} style={{ width: "47px" }} />
                ))}
              </colgroup>
              <thead>
                <tr className="bg-slate-100 border border-slate-300">
                  <th className="p-1.5 text-left border-r border-slate-300" rowSpan={2}>
                    योजना
                  </th>
                  {CLASSES.map((c) => (
                    <th key={c} colSpan={2} className="p-1 border-r border-slate-300 text-center">
                      {c}
                    </th>
                  ))}
                  <th colSpan={2} className="p-1 bg-indigo-50 text-center">
                    एकूण
                  </th>
                </tr>
                <tr className="bg-slate-50 border border-slate-300 text-[10px]">
                  {Array.from({ length: 9 }).map((_, ci) => (
                    <>
                      <th key={`sb-${ci}`} className="p-0.5 border-r border-slate-200 text-center">
                        मुले
                      </th>
                      <th
                        key={`sg-${ci}`}
                        className={`p-0.5 text-center ${ci < 8 ? "border-r border-slate-300" : ""}`}
                      >
                        मुली
                      </th>
                    </>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SCHEMES.map((scheme, ri) => {
                  const tot = sumRowBG(data.schemes[ri]);
                  return (
                    <tr key={ri} className="border border-slate-300">
                      <td className="p-1.5 font-bold border-r border-slate-300 truncate">
                        {scheme}
                      </td>
                      {CLASSES.map((_, ci) =>
                        (["b", "g"] as const).map((g) => (
                          <td
                            key={`${ci}-${g}`}
                            className={`p-1 ${g === "b" ? "border-r border-slate-200" : "border-r border-slate-300"}`}
                          >
                            <input
                              type="number"
                              min={0}
                              value={data.schemes[ri][ci][g]}
                              onChange={(e) =>
                                updateGrid("schemes", ri, ci, g, e.target.value)
                              }
                              className="w-full px-0.5 py-0.5 text-center border border-slate-200 rounded"
                            />
                          </td>
                        ))
                      )}
                      <td className="p-1 text-center font-bold bg-indigo-50 border-r border-slate-200">
                        {tot.b}
                      </td>
                      <td className="p-1 text-center font-bold bg-indigo-50">
                        {tot.g}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 3. Castes */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 overflow-x-auto">
            <h3 className="text-sm font-black text-slate-900 mb-3">३. जातवारी</h3>
            <table className="w-full table-fixed border-collapse text-[11px] min-w-[1060px]">
              <colgroup>
                <col style={{ width: "210px" }} />
                {Array.from({ length: 18 }).map((_, i) => (
                  <col key={i} style={{ width: "47px" }} />
                ))}
              </colgroup>
              <thead>
                <tr className="bg-slate-100 border border-slate-300">
                  <th className="p-1.5 text-left border-r border-slate-300" rowSpan={2}>
                    जात
                  </th>
                  {CLASSES.map((c) => (
                    <th key={c} colSpan={2} className="p-1 border-r border-slate-300 text-center">
                      {c}
                    </th>
                  ))}
                  <th colSpan={2} className="p-1 bg-indigo-50 text-center">
                    एकूण
                  </th>
                </tr>
                <tr className="bg-slate-50 border border-slate-300 text-[10px]">
                  {Array.from({ length: 9 }).map((_, ci) => (
                    <>
                      <th key={`cb-${ci}`} className="p-0.5 border-r border-slate-200 text-center">
                        मुले
                      </th>
                      <th
                        key={`cg-${ci}`}
                        className={`p-0.5 text-center ${ci < 8 ? "border-r border-slate-300" : ""}`}
                      >
                        मुली
                      </th>
                    </>
                  ))}
                </tr>
              </thead>
              <tbody>
                {CASTES.map((caste, ri) => {
                  const tot = sumRowBG(data.castes[ri]);
                  return (
                    <tr key={ri} className="border border-slate-300">
                      <td className="p-1.5 font-bold border-r border-slate-300 truncate">
                        {caste}
                      </td>
                      {CLASSES.map((_, ci) =>
                        (["b", "g"] as const).map((g) => (
                          <td
                            key={`${ci}-${g}`}
                            className={`p-1 ${g === "b" ? "border-r border-slate-200" : "border-r border-slate-300"}`}
                          >
                            <input
                              type="number"
                              min={0}
                              value={data.castes[ri][ci][g]}
                              onChange={(e) =>
                                updateGrid("castes", ri, ci, g, e.target.value)
                              }
                              className="w-full px-0.5 py-0.5 text-center border border-slate-200 rounded"
                            />
                          </td>
                        ))
                      )}
                      <td className="p-1 text-center font-bold bg-indigo-50 border-r border-slate-200">
                        {tot.b}
                      </td>
                      <td className="p-1 text-center font-bold bg-indigo-50">
                        {tot.g}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 3A. Migrated Students */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 overflow-x-auto">
            <h3 className="text-sm font-black text-slate-900 mb-3">
              ३अ. स्थलांतरीत पट
            </h3>
            <table className="w-full table-fixed border-collapse text-[11px] min-w-[1060px]">
              <colgroup>
                <col style={{ width: "210px" }} />
                {Array.from({ length: 18 }).map((_, i) => (
                  <col key={i} style={{ width: "47px" }} />
                ))}
              </colgroup>
              <thead>
                <tr className="bg-slate-100 border border-slate-300">
                  <th className="p-1.5 text-left border-r border-slate-300" rowSpan={2}>
                    तपशील
                  </th>
                  {CLASSES.map((c) => (
                    <th key={c} colSpan={2} className="p-1 border-r border-slate-300 text-center">
                      {c}
                    </th>
                  ))}
                  <th colSpan={2} className="p-1 bg-indigo-50 text-center">
                    एकूण
                  </th>
                </tr>
                <tr className="bg-slate-50 border border-slate-300 text-[10px]">
                  {Array.from({ length: 9 }).map((_, ci) => (
                    <>
                      <th key={`mb-${ci}`} className="p-0.5 border-r border-slate-200 text-center">
                        मुले
                      </th>
                      <th
                        key={`mg-${ci}`}
                        className={`p-0.5 text-center ${ci < 8 ? "border-r border-slate-300" : ""}`}
                      >
                        मुली
                      </th>
                    </>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["migratedOut", "स्थलांतर होऊन गेलेले"],
                    ["migratedIn", "स्थलांतर होऊन आलेले"],
                  ] as const
                ).map(([key, label]) => {
                  const row = data[key];
                  const tot = sumRowBG(row);
                  return (
                    <tr key={key} className="border border-slate-300">
                      <td className="p-1.5 font-bold border-r border-slate-300 truncate">
                        {label}
                      </td>
                      {CLASSES.map((_, ci) =>
                        (["b", "g"] as const).map((g) => (
                          <td
                            key={`${ci}-${g}`}
                            className={`p-1 ${g === "b" ? "border-r border-slate-200" : "border-r border-slate-300"}`}
                          >
                            <input
                              type="number"
                              min={0}
                              value={row[ci][g]}
                              onChange={(e) =>
                                setData((prev) => ({
                                  ...prev,
                                  [key]: prev[key].map((c, idx) =>
                                    idx === ci ? { ...c, [g]: num(e.target.value) } : c
                                  ),
                                }))
                              }
                              className="w-full px-0.5 py-0.5 text-center border border-slate-200 rounded"
                            />
                          </td>
                        ))
                      )}
                      <td className="p-1 text-center font-bold bg-indigo-50 border-r border-slate-200">
                        {tot.b}
                      </td>
                      <td className="p-1 text-center font-bold bg-indigo-50">
                        {tot.g}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 3B. Uthav, Savings, Trees, Building */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 text-xs">
            <h3 className="text-sm font-black text-slate-900">
              ३ब. शैक्षणिक उठाव, अल्पबचत, वृक्षारोपण व इमारत विषयक माहिती
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <p className="font-black text-slate-800">शैक्षणिक उठाव (₹)</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-600 mb-0.5">मागील रोख</label>
                    <input
                      type="number"
                      min={0}
                      value={data.uthavPrevCash}
                      onChange={(e) => setData({ ...data, uthavPrevCash: num(e.target.value) })}
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-0.5">मागील वस्तूरुपाने</label>
                    <input
                      type="number"
                      min={0}
                      value={data.uthavPrevKind}
                      onChange={(e) => setData({ ...data, uthavPrevKind: num(e.target.value) })}
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-0.5">चालू रोख</label>
                    <input
                      type="number"
                      min={0}
                      value={data.uthavCurrCash}
                      onChange={(e) => setData({ ...data, uthavCurrCash: num(e.target.value) })}
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-0.5">चालू वस्तूरुपाने</label>
                    <input
                      type="number"
                      min={0}
                      value={data.uthavCurrKind}
                      onChange={(e) => setData({ ...data, uthavCurrKind: num(e.target.value) })}
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                    />
                  </div>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <p className="font-black text-slate-800">वृक्षारोपण (रोपे संख्या)</p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-slate-600 mb-0.5">मागील रोपे</label>
                    <input
                      type="number"
                      min={0}
                      value={data.treesPrev}
                      onChange={(e) => setData({ ...data, treesPrev: num(e.target.value) })}
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-0.5">चालू रोपे</label>
                    <input
                      type="number"
                      min={0}
                      value={data.treesCurr}
                      onChange={(e) => setData({ ...data, treesCurr: num(e.target.value) })}
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 mb-0.5">एकूण रोपे</label>
                    <div className="px-2 py-1 bg-indigo-50 border border-indigo-200 rounded font-black text-center">
                      {data.treesPrev + data.treesCurr}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Small Savings */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <p className="font-black text-slate-800">अल्पबचत</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {SAVINGS_TYPES.map((label, idx) => (
                  <div key={label} className="bg-white p-2 rounded-lg border border-slate-200 space-y-1">
                    <p className="font-bold text-slate-800">{label}</p>
                    <div className="grid grid-cols-2 gap-1">
                      <input
                        type="number"
                        min={0}
                        placeholder="मागील"
                        value={data.savingsPrev[idx]}
                        onChange={(e) => {
                          const next = [...data.savingsPrev] as [number, number, number, number];
                          next[idx] = num(e.target.value);
                          setData({ ...data, savingsPrev: next });
                        }}
                        className="w-full px-1.5 py-1 border border-slate-200 rounded text-center"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="चालू"
                        value={data.savingsCurr[idx]}
                        onChange={(e) => {
                          const next = [...data.savingsCurr] as [number, number, number, number];
                          next[idx] = num(e.target.value);
                          setData({ ...data, savingsCurr: next });
                        }}
                        className="w-full px-1.5 py-1 border border-slate-200 rounded text-center"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Building Rooms */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <p className="font-black text-slate-800">इमारत विषयक माहिती (खोल्या संख्या)</p>
              <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-7 gap-2">
                {BUILDING_TYPES.map((bLabel, idx) => (
                  <div key={bLabel}>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-0.5 truncate">
                      {bLabel}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={data.rooms[idx]}
                      onChange={(e) => {
                        const next = [...data.rooms] as MasikPatrakData["rooms"];
                        next[idx] = num(e.target.value);
                        setData({ ...data, rooms: next });
                      }}
                      className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-center"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Teachers & Balwadi */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">
                ४. शिक्षक माहिती (एकदाच भरा — सेव्ह राहते)
              </h3>
              <button
                type="button"
                onClick={() =>
                  setData((prev) => ({
                    ...prev,
                    teachers: [
                      ...prev.teachers,
                      {
                        name: "",
                        nativePlace: "",
                        designation: "उपशिक्षक",
                        qualification: "",
                        status: "कायम",
                        caste: "",
                        dob: "",
                        continuousDate: "",
                        talukaJoinDate: "",
                        schoolJoinDate: "",
                        retirementDate: "",
                        training: "-",
                        spouseService: "नाही",
                        remarks: "",
                      },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>शिक्षक जोडा</span>
              </button>
            </div>

            {data.teachers.map((t, idx) => (
              <div
                key={idx}
                className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-slate-800">
                    शिक्षक #{idx + 1}
                  </span>
                  {data.teachers.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setData((prev) => ({
                          ...prev,
                          teachers: prev.teachers.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-rose-600 hover:text-rose-800 cursor-pointer"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={t.name}
                    onChange={(e) => updateTeacher(idx, "name", e.target.value)}
                    placeholder="शिक्षकाचे नाव"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.nativePlace}
                    onChange={(e) => updateTeacher(idx, "nativePlace", e.target.value)}
                    placeholder="मूळ गाव / तालुका"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.designation}
                    onChange={(e) => updateTeacher(idx, "designation", e.target.value)}
                    placeholder="हुद्दा"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.qualification}
                    onChange={(e) => updateTeacher(idx, "qualification", e.target.value)}
                    placeholder="शैक्षणिक पात्रता"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.caste}
                    onChange={(e) => updateTeacher(idx, "caste", e.target.value)}
                    placeholder="जात"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.dob}
                    onChange={(e) => updateTeacher(idx, "dob", e.target.value)}
                    placeholder="जन्मतारीख (DD.MM.YYYY)"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.continuousDate}
                    onChange={(e) => updateTeacher(idx, "continuousDate", e.target.value)}
                    placeholder="अखंड नेमणूक तारीख"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.talukaJoinDate}
                    onChange={(e) => updateTeacher(idx, "talukaJoinDate", e.target.value)}
                    placeholder="तालुक्यात सुरु तारीख"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.schoolJoinDate}
                    onChange={(e) => updateTeacher(idx, "schoolJoinDate", e.target.value)}
                    placeholder="या शाळेत सुरु तारीख"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.retirementDate}
                    onChange={(e) => updateTeacher(idx, "retirementDate", e.target.value)}
                    placeholder="सेवानिवृत्त तारीख"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.training}
                    onChange={(e) => updateTeacher(idx, "training", e.target.value)}
                    placeholder="सेवांतर्गत प्रशिक्षण"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.spouseService}
                    onChange={(e) => updateTeacher(idx, "spouseService", e.target.value)}
                    placeholder="पती/पत्नी सेवेत?"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={t.remarks}
                    onChange={(e) => updateTeacher(idx, "remarks", e.target.value)}
                    placeholder="शेरा"
                    className="px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            ))}

            <div className="pt-3 border-t border-slate-200 space-y-3 text-xs">
              <p className="font-black text-slate-800">
                ५. बालवाडी विषयक माहिती (जिल्हा परिषदेची असल्यास)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={data.balwadiName}
                  onChange={(e) => setData({ ...data, balwadiName: e.target.value })}
                  placeholder="बालवाडीचे नाव व ठिकाण"
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={data.balwadiTai}
                  onChange={(e) => setData({ ...data, balwadiTai: e.target.value })}
                  placeholder="बालवाडी ताईचे नाव"
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={data.balwadiStartDate}
                  onChange={(e) => setData({ ...data, balwadiStartDate: e.target.value })}
                  placeholder="सुरु झाल्याची तारीख"
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  value={data.balwadiQual}
                  onChange={(e) => setData({ ...data, balwadiQual: e.target.value })}
                  placeholder="शैक्षणिक पात्रता"
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
                <input
                  type="number"
                  min={0}
                  value={data.balwadiBoys}
                  onChange={(e) =>
                    setData({ ...data, balwadiBoys: num(e.target.value) })
                  }
                  placeholder="बालवाडी मुले"
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
                <input
                  type="number"
                  min={0}
                  value={data.balwadiGirls}
                  onChange={(e) =>
                    setData({ ...data, balwadiGirls: num(e.target.value) })
                  }
                  placeholder="बालवाडी मुली"
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
                <select
                  value={data.balwadiOwnBuilding}
                  onChange={(e) =>
                    setData({ ...data, balwadiOwnBuilding: e.target.value })
                  }
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="होय">स्वतंत्र इमारत: होय</option>
                  <option value="नाही">स्वतंत्र इमारत: नाही</option>
                </select>
                <input
                  type="text"
                  value={data.balwadiRemark}
                  onChange={(e) => setData({ ...data, balwadiRemark: e.target.value })}
                  placeholder="अभिप्राय"
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 space-y-1.5">
                <p className="font-bold text-slate-700">अधिकाऱ्यांच्या भेटी संख्या</p>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {(["शि.वि.अ.", "उ.शि.अ.", "ग.शि.अ.", "शि.अ.", "मु.का.अ.", "इतर"] as const).map(
                    (vLabel, vIdx) => (
                      <div key={vLabel}>
                        <label className="block text-[10.5px] font-bold text-slate-600 mb-0.5">
                          {vLabel}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={data.visits[vIdx]}
                          onChange={(e) => {
                            const next = [...data.visits] as MasikPatrakData["visits"];
                            next[vIdx] = num(e.target.value);
                            setData({ ...data, visits: next });
                          }}
                          className="w-full px-2 py-1 bg-white border border-slate-200 rounded text-center"
                        />
                      </div>
                    )
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={data.preparerName}
                  onChange={(e) => setData({ ...data, preparerName: e.target.value })}
                  placeholder="तयार करणाऱ्याचे नाव (सही खालील नाव)"
                  className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A4 Landscape Preview (always rendered in DOM for PDF capture, hidden visually when in edit tab) */}
      <div className={activeTab === "preview" ? "space-y-6" : "sr-only"}>
        {/* PAGE 1: मासिक पत्रक */}
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-3 overflow-x-auto">
          <div
            ref={page1Ref}
            className="border-[2.5px] border-slate-900 bg-white p-3 text-slate-950 text-[9.5px] min-w-[1060px] flex flex-col justify-between gap-2 text-left"
          >
            {/* Header Section */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between bg-slate-900 text-white px-3 py-1">
                <span className="text-[10px] font-bold">माहे : {data.monthYear}</span>
                <span className="text-sm font-black tracking-wide">
                  {data.zilhaParishad} — मासिक पत्रक
                </span>
                <span className="text-[10px] font-bold">सन : {data.academicYear}</span>
              </div>

              <div className="grid grid-cols-12 gap-2 items-stretch border border-slate-800 p-1.5 bg-slate-50/60 text-[9.5px]">
                <div className="col-span-4 space-y-0.5 border-r border-slate-300 pr-2">
                  <div>
                    <span className="font-bold">शाळेचे नाव :</span> {data.schoolName || "—"}
                  </div>
                  <div>
                    <span className="font-bold">केंद्र :</span> {data.kendra || "—"}{" "}
                    | <span className="font-bold">पगार बीट :</span> {data.payBeat || "—"}
                  </div>
                  <div>
                    <span className="font-bold">तालुका :</span> {data.taluka || "—"}
                  </div>
                </div>

                <div className="col-span-4 space-y-0.5 border-r border-slate-300 px-2">
                  <div>
                    <span className="font-bold">माध्यम :</span> {data.medium || "—"}
                  </div>
                  <div>
                    <span className="font-bold">व्यवस्थापन :</span> {data.management || "—"}
                  </div>
                  <div>
                    <span className="font-bold">प्रकार :</span> {data.schoolType || "—"}{" "}
                    ({data.classRange || "—"})
                  </div>
                </div>

                <div className="col-span-4 pl-1">
                  <table className="w-full border-collapse text-[8.5px] text-center bg-white">
                    <thead>
                      <tr className="bg-slate-200/80 border border-slate-800 font-bold">
                        <th className="px-1 py-0.5 border-r border-slate-800">शिक्षक</th>
                        <th className="px-1 py-0.5 border-r border-slate-800">प्रशिक्षित</th>
                        <th className="px-1 py-0.5 border-r border-slate-800">अप्रशिक्षित</th>
                        <th className="px-1 py-0.5">एकूण</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border border-slate-800">
                        <td className="px-1 py-0.5 font-bold border-r border-slate-800">पुरुष</td>
                        <td className="border-r border-slate-800">{data.maleTrained}</td>
                        <td className="border-r border-slate-800">{data.maleUntrained}</td>
                        <td className="font-bold">{totalMale}</td>
                      </tr>
                      <tr className="border border-slate-800">
                        <td className="px-1 py-0.5 font-bold border-r border-slate-800">स्त्री</td>
                        <td className="border-r border-slate-800">{data.femaleTrained}</td>
                        <td className="border-r border-slate-800">{data.femaleUntrained}</td>
                        <td className="font-bold">{totalFemale}</td>
                      </tr>
                      <tr className="border border-slate-800 bg-slate-100 font-black">
                        <td className="px-1 py-0.5 border-r border-slate-800">एकूण</td>
                        <td className="border-r border-slate-800">{totalTrained}</td>
                        <td className="border-r border-slate-800">{totalUntrained}</td>
                        <td>{totalMale + totalFemale}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* Side-by-side Enrollment & Schemes */}
            <div className="grid grid-cols-12 gap-2">
              <div className="col-span-5">
                <div className="font-black text-center bg-slate-200 border border-b-0 border-slate-800 py-0.5 text-[9.5px]">
                  इयत्तानिहाय पटसंख्या
                </div>
                <table className="w-full table-fixed border-collapse text-[8px]">
                  <colgroup>
                    <col style={{ width: "10%" }} />
                    {Array.from({ length: 15 }).map((_, i) => (
                      <col key={i} style={{ width: "6%" }} />
                    ))}
                  </colgroup>
                  <thead>
                    <tr className="border border-slate-800 bg-slate-100">
                      <th className="p-0.5 border-r border-slate-800" rowSpan={2}>
                        इयत्ता
                      </th>
                      <th className="p-0.5 border-r border-slate-800" colSpan={3}>
                        माहे गुदस्त अखेर
                      </th>
                      <th className="p-0.5 border-r border-slate-800" colSpan={3}>
                        मजकुरी नवीन
                      </th>
                      <th className="p-0.5 border-r border-slate-800" colSpan={3}>
                        मजकुरी कमी
                      </th>
                      <th className="p-0.5 border-r border-slate-800" colSpan={3}>
                        मजकुरी शिल्लक
                      </th>
                      <th className="p-0.5" colSpan={3}>
                        सरासरी उपस्थिती
                      </th>
                    </tr>
                    <tr className="border border-slate-800 bg-slate-50 text-[7px]">
                      {Array.from({ length: 5 }).map((_, gi) => (
                        <>
                          <th key={`b-${gi}`} className="border-r border-slate-300">मुले</th>
                          <th key={`g-${gi}`} className="border-r border-slate-300">मुली</th>
                          <th
                            key={`t-${gi}`}
                            className={gi < 4 ? "border-r border-slate-800 font-bold" : "font-bold"}
                          >
                            एकूण
                          </th>
                        </>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {enrollmentComputed.map((r, i) => (
                      <tr key={i} className="border border-slate-800 text-center even:bg-slate-50/60">
                        <td className="px-1 py-0.5 font-bold border-r border-slate-800 text-left">
                          {CLASSES[i]}
                        </td>
                        <td className="border-r border-slate-300">{r.prev.b}</td>
                        <td className="border-r border-slate-300">{r.prev.g}</td>
                        <td className="border-r border-slate-800 font-bold">
                          {r.prev.b + r.prev.g}
                        </td>
                        <td className="border-r border-slate-300">{r.newAdm.b}</td>
                        <td className="border-r border-slate-300">{r.newAdm.g}</td>
                        <td className="border-r border-slate-800 font-bold">
                          {r.newAdm.b + r.newAdm.g}
                        </td>
                        <td className="border-r border-slate-300">{r.left.b}</td>
                        <td className="border-r border-slate-300">{r.left.g}</td>
                        <td className="border-r border-slate-800 font-bold">
                          {r.left.b + r.left.g}
                        </td>
                        <td className="border-r border-slate-300">{r.bal.b}</td>
                        <td className="border-r border-slate-300">{r.bal.g}</td>
                        <td className="border-r border-slate-800 font-bold">
                          {r.bal.b + r.bal.g}
                        </td>
                        <td className="border-r border-slate-300">{r.avg.b}</td>
                        <td className="border-r border-slate-300">{r.avg.g}</td>
                        <td className="font-bold">{r.avg.b + r.avg.g}</td>
                      </tr>
                    ))}
                    <tr className="border border-slate-800 bg-slate-200/80 font-black text-center">
                      <td className="px-1 py-0.5 border-r border-slate-800 text-left">
                        एकूण
                      </td>
                      <td className="border-r border-slate-300">{enrollTotals.prevB}</td>
                      <td className="border-r border-slate-300">{enrollTotals.prevG}</td>
                      <td className="border-r border-slate-800">
                        {enrollTotals.prevB + enrollTotals.prevG}
                      </td>
                      <td className="border-r border-slate-300">{enrollTotals.newB}</td>
                      <td className="border-r border-slate-300">{enrollTotals.newG}</td>
                      <td className="border-r border-slate-800">
                        {enrollTotals.newB + enrollTotals.newG}
                      </td>
                      <td className="border-r border-slate-300">{enrollTotals.leftB}</td>
                      <td className="border-r border-slate-300">{enrollTotals.leftG}</td>
                      <td className="border-r border-slate-800">
                        {enrollTotals.leftB + enrollTotals.leftG}
                      </td>
                      <td className="border-r border-slate-300">{enrollTotals.balB}</td>
                      <td className="border-r border-slate-300">{enrollTotals.balG}</td>
                      <td className="border-r border-slate-800">
                        {enrollTotals.balB + enrollTotals.balG}
                      </td>
                      <td className="border-r border-slate-300">{enrollTotals.avgB}</td>
                      <td className="border-r border-slate-300">{enrollTotals.avgG}</td>
                      <td>{enrollTotals.avgB + enrollTotals.avgG}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="col-span-7">
                <div className="font-black text-center bg-slate-200 border border-b-0 border-slate-800 py-0.5 text-[9.5px]">
                  शालेय योजना बाबतची माहिती
                </div>
                <table className="w-full table-fixed border-collapse text-[8px]">
                  <colgroup>
                    <col style={{ width: "28%" }} />
                    {Array.from({ length: 18 }).map((_, i) => (
                      <col key={i} style={{ width: "4%" }} />
                    ))}
                  </colgroup>
                  <thead>
                    <tr className="border border-slate-800 bg-slate-100">
                      <th className="px-1 py-0.5 text-left border-r border-slate-800" rowSpan={2}>
                        योजना
                      </th>
                      {CLASSES.map((c) => (
                        <th
                          key={c}
                          colSpan={2}
                          className="p-0.5 border-r border-slate-800"
                        >
                          {c}
                        </th>
                      ))}
                      <th colSpan={2} className="p-0.5">
                        एकूण
                      </th>
                    </tr>
                    <tr className="border border-slate-800 bg-slate-50 text-[7px]">
                      {Array.from({ length: 9 }).map((_, ci) => (
                        <>
                          <th key={`sb-${ci}`} className="border-r border-slate-300">मु</th>
                          <th
                            key={`sg-${ci}`}
                            className={ci < 8 ? "border-r border-slate-800" : ""}
                          >
                            मुली
                          </th>
                        </>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {SCHEMES.map((s, ri) => {
                      const tot = sumRowBG(data.schemes[ri]);
                      return (
                        <tr key={ri} className="border border-slate-800 text-center even:bg-slate-50/60">
                          <td className="px-1 py-0.5 text-left font-bold border-r border-slate-800 whitespace-nowrap">
                            {s}
                          </td>
                          {data.schemes[ri].map((c, ci) => (
                            <>
                              <td key={`${ci}-b`} className="border-r border-slate-300">
                                {c.b}
                              </td>
                              <td key={`${ci}-g`} className="border-r border-slate-800">
                                {c.g}
                              </td>
                            </>
                          ))}
                          <td className="border-r border-slate-300 font-bold">
                            {tot.b}
                          </td>
                          <td className="font-bold">{tot.g}</td>
                        </tr>
                      );
                    })}
                    <tr className="border border-slate-800 bg-slate-200/80 font-black text-center">
                      <td className="px-1 py-0.5 text-left border-r border-slate-800">एकूण</td>
                      {CLASSES.map((_, ci) => {
                        const colT = sumColBG(data.schemes, ci);
                        return (
                          <>
                            <td key={`st-${ci}-b`} className="border-r border-slate-300">
                              {colT.b}
                            </td>
                            <td key={`st-${ci}-g`} className="border-r border-slate-800">
                              {colT.g}
                            </td>
                          </>
                        );
                      })}
                      <td className="border-r border-slate-300">
                        {data.schemes.reduce((a, r) => a + sumRowBG(r).b, 0)}
                      </td>
                      <td>{data.schemes.reduce((a, r) => a + sumRowBG(r).g, 0)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Grid: Castes + Migrated (Left) & Uthav + Savings + Trees + Building (Right) */}
            <div className="grid grid-cols-12 gap-2 items-start">
              {/* Left 6 cols: जातवारी & स्थलांतरीत पट */}
              <div className="col-span-6 space-y-2">
                <div>
                  <div className="font-black text-center bg-slate-200 border border-b-0 border-slate-800 py-0.5 text-[9.5px]">
                    जातवारी
                  </div>
                  <table className="w-full table-fixed border-collapse text-[8px]">
                    <colgroup>
                      <col style={{ width: "28%" }} />
                      {Array.from({ length: 18 }).map((_, i) => (
                        <col key={i} style={{ width: "4%" }} />
                      ))}
                    </colgroup>
                    <thead>
                      <tr className="border border-slate-800 bg-slate-100">
                        <th className="px-1 py-0.5 text-left border-r border-slate-800" rowSpan={2}>
                          जात
                        </th>
                        {CLASSES.map((c) => (
                          <th key={c} colSpan={2} className="p-0.5 border-r border-slate-800">
                            {c}
                          </th>
                        ))}
                        <th colSpan={2} className="p-0.5">एकूण</th>
                      </tr>
                      <tr className="border border-slate-800 bg-slate-50 text-[7px]">
                        {Array.from({ length: 9 }).map((_, ci) => (
                          <>
                            <th key={`cb-${ci}`} className="border-r border-slate-300">मु</th>
                            <th
                              key={`cg-${ci}`}
                              className={ci < 8 ? "border-r border-slate-800" : ""}
                            >
                              मुली
                            </th>
                          </>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {CASTES.map((caste, ri) => {
                        const tot = sumRowBG(data.castes[ri]);
                        return (
                          <tr key={ri} className="border border-slate-800 text-center even:bg-slate-50/60">
                            <td className="px-1 py-0.5 text-left font-bold border-r border-slate-800 whitespace-nowrap">
                              {caste}
                            </td>
                            {data.castes[ri].map((c, ci) => (
                              <>
                                <td key={`${ci}-b`} className="border-r border-slate-300">
                                  {c.b}
                                </td>
                                <td key={`${ci}-g`} className="border-r border-slate-800">
                                  {c.g}
                                </td>
                              </>
                            ))}
                            <td className="border-r border-slate-300 font-bold">{tot.b}</td>
                            <td className="font-bold">{tot.g}</td>
                          </tr>
                        );
                      })}
                      <tr className="border border-slate-800 bg-slate-200/80 font-black text-center">
                        <td className="px-1 py-0.5 text-left border-r border-slate-800">एकूण</td>
                        {CLASSES.map((_, ci) => {
                          const colT = sumColBG(data.castes, ci);
                          return (
                            <>
                              <td key={`ct-${ci}-b`} className="border-r border-slate-300">
                                {colT.b}
                              </td>
                              <td key={`ct-${ci}-g`} className="border-r border-slate-800">
                                {colT.g}
                              </td>
                            </>
                          );
                        })}
                        <td className="border-r border-slate-300">
                          {data.castes.reduce((a, r) => a + sumRowBG(r).b, 0)}
                        </td>
                        <td>{data.castes.reduce((a, r) => a + sumRowBG(r).g, 0)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-black text-center bg-slate-200 border border-b-0 border-slate-800 py-0.5 text-[9.5px]">
                    स्थलांतरीत पट
                  </div>
                  <table className="w-full table-fixed border-collapse text-[8px]">
                    <colgroup>
                      <col style={{ width: "28%" }} />
                      {Array.from({ length: 18 }).map((_, i) => (
                        <col key={i} style={{ width: "4%" }} />
                      ))}
                    </colgroup>
                    <thead>
                      <tr className="border border-slate-800 bg-slate-100">
                        <th className="px-1 py-0.5 text-left border-r border-slate-800" rowSpan={2}>
                          तपशील
                        </th>
                        {CLASSES.map((c) => (
                          <th key={c} colSpan={2} className="p-0.5 border-r border-slate-800">
                            {c}
                          </th>
                        ))}
                        <th colSpan={2} className="p-0.5">एकूण</th>
                      </tr>
                      <tr className="border border-slate-800 bg-slate-50 text-[7px]">
                        {Array.from({ length: 9 }).map((_, ci) => (
                          <>
                            <th key={`mb-${ci}`} className="border-r border-slate-300">मु</th>
                            <th
                              key={`mg-${ci}`}
                              className={ci < 8 ? "border-r border-slate-800" : ""}
                            >
                              मुली
                            </th>
                          </>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(
                        [
                          ["migratedOut", "स्थलांतर होऊन गेलेले"],
                          ["migratedIn", "स्थलांतर होऊन आलेले"],
                        ] as const
                      ).map(([k, label]) => {
                        const row = data[k];
                        const tot = sumRowBG(row);
                        return (
                          <tr key={k} className="border border-slate-800 text-center even:bg-slate-50/60">
                            <td className="px-1 py-0.5 text-left font-bold border-r border-slate-800 whitespace-nowrap">
                              {label}
                            </td>
                            {row.map((c, ci) => (
                              <>
                                <td key={`${ci}-b`} className="border-r border-slate-300">
                                  {c.b}
                                </td>
                                <td key={`${ci}-g`} className="border-r border-slate-800">
                                  {c.g}
                                </td>
                              </>
                            ))}
                            <td className="border-r border-slate-300 font-bold">{tot.b}</td>
                            <td className="font-bold">{tot.g}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Right 6 cols: शैक्षणिक उठाव, अल्पबचत, वृक्षारोपण, इमारत विषयक माहिती */}
              <div className="col-span-6 space-y-2">
                <div>
                  <div className="font-black text-center bg-slate-200 border border-b-0 border-slate-800 py-0.5 text-[9.5px]">
                    शैक्षणिक उठाव
                  </div>
                  <table className="w-full border-collapse text-[8px] text-center">
                    <thead>
                      <tr className="border border-slate-800 bg-slate-100">
                        <th colSpan={3} className="p-0.5 border-r border-slate-800">मागील महिनाअखेर</th>
                        <th colSpan={3} className="p-0.5 border-r border-slate-800">चालू महिनाअखेर</th>
                        <th colSpan={3} className="p-0.5">एकूण</th>
                      </tr>
                      <tr className="border border-slate-800 bg-slate-50 text-[7.5px]">
                        <th className="border-r border-slate-300">रोख</th>
                        <th className="border-r border-slate-300">वस्तू</th>
                        <th className="border-r border-slate-800">एकूण</th>
                        <th className="border-r border-slate-300">रोख</th>
                        <th className="border-r border-slate-300">वस्तू</th>
                        <th className="border-r border-slate-800">एकूण</th>
                        <th className="border-r border-slate-300">रोख</th>
                        <th className="border-r border-slate-300">वस्तू</th>
                        <th>एकूण</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border border-slate-800 font-bold">
                        <td className="py-0.5 border-r border-slate-300">{data.uthavPrevCash}</td>
                        <td className="border-r border-slate-300">{data.uthavPrevKind}</td>
                        <td className="border-r border-slate-800">
                          {data.uthavPrevCash + data.uthavPrevKind}
                        </td>
                        <td className="border-r border-slate-300">{data.uthavCurrCash}</td>
                        <td className="border-r border-slate-300">{data.uthavCurrKind}</td>
                        <td className="border-r border-slate-800">
                          {data.uthavCurrCash + data.uthavCurrKind}
                        </td>
                        <td className="border-r border-slate-300">{data.uthavPrevCash + data.uthavCurrCash}</td>
                        <td className="border-r border-slate-300">{data.uthavPrevKind + data.uthavCurrKind}</td>
                        <td>
                          {data.uthavPrevCash + data.uthavPrevKind + data.uthavCurrCash + data.uthavCurrKind}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-black text-center bg-slate-200 border border-b-0 border-slate-800 py-0.5 text-[9.5px]">
                    अल्पबचत
                  </div>
                  <table className="w-full border-collapse text-[7.5px] text-center">
                    <thead>
                      <tr className="border border-slate-800 bg-slate-100">
                        <th colSpan={4} className="p-0.5 border-r border-slate-800">मागील महिनाअखेर</th>
                        <th colSpan={4} className="p-0.5 border-r border-slate-800">चालू महिनाअखेर</th>
                        <th colSpan={4} className="p-0.5">एकूण</th>
                      </tr>
                      <tr className="border border-slate-800 bg-slate-50">
                        {["७व", "इं.वि.", "आरडी", "कि.वि.", "७व", "इं.वि.", "आरडी", "कि.वि.", "७व", "इं.वि.", "आरडी", "कि.वि."].map(
                          (h, idx) => (
                            <th
                              key={idx}
                              className={idx === 3 || idx === 7 ? "border-r border-slate-800" : "border-r border-slate-300"}
                            >
                              {h}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border border-slate-800 font-bold">
                        {data.savingsPrev.map((v, i) => (
                          <td key={`sp-${i}`} className={`py-0.5 ${i === 3 ? "border-r border-slate-800" : "border-r border-slate-300"}`}>
                            {v}
                          </td>
                        ))}
                        {data.savingsCurr.map((v, i) => (
                          <td key={`sc-${i}`} className={i === 3 ? "border-r border-slate-800" : "border-r border-slate-300"}>
                            {v}
                          </td>
                        ))}
                        {data.savingsPrev.map((v, i) => (
                          <td key={`st-${i}`} className={i < 3 ? "border-r border-slate-300" : ""}>
                            {v + data.savingsCurr[i]}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-black text-center bg-slate-200 border border-b-0 border-slate-800 py-0.5 text-[9.5px]">
                    वृक्षारोपण
                  </div>
                  <table className="w-full border-collapse text-[8px] text-center">
                    <thead>
                      <tr className="border border-slate-800 bg-slate-100">
                        <th className="p-0.5 border-r border-slate-800">मागील महिनाअखेरची रोपे</th>
                        <th className="p-0.5 border-r border-slate-800">चालू महिनाअखेरची रोपे</th>
                        <th className="p-0.5">एकूण रोपे</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border border-slate-800 font-bold">
                        <td className="p-0.5 border-r border-slate-800">{data.treesPrev}</td>
                        <td className="p-0.5 border-r border-slate-800">{data.treesCurr}</td>
                        <td className="p-0.5">{data.treesPrev + data.treesCurr}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div>
                  <div className="font-black text-center bg-slate-200 border border-b-0 border-slate-800 py-0.5 text-[9.5px]">
                    इमारत विषयक माहिती
                  </div>
                  <table className="w-full border-collapse text-[7.5px] text-center">
                    <thead>
                      <tr className="border border-slate-800 bg-slate-100">
                        <th className="p-0.5 border-r border-slate-800">प्रकार</th>
                        {BUILDING_TYPES.map((b) => (
                          <th key={b} className="p-0.5 border-r border-slate-300">
                            {b}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border border-slate-800 font-bold">
                        <td className="p-0.5 border-r border-slate-800">खोल्या संख्या</td>
                        {BUILDING_TYPES.map((_, idx) => (
                          <td key={idx} className="p-0.5 border-r border-slate-300">
                            {data.rooms[idx] || 0}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* PAGE 2: शिक्षक माहिती व बालवाडी */}
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-3 overflow-x-auto">
          <div
            ref={page2Ref}
            className="border-[2.5px] border-slate-900 bg-white p-4 text-slate-950 text-[10px] min-w-[1060px] flex flex-col justify-between space-y-4 text-left"
          >
            <div className="space-y-4">
              <div>
                <div className="font-black text-center bg-slate-900 text-white border border-slate-900 py-1 text-xs">
                  शिक्षक माहिती
                </div>
                <table className="w-full border-collapse text-[8.5px]">
                  <thead>
                    <tr className="border border-slate-800 bg-slate-100">
                      {[
                        "अ.नं.",
                        "शिक्षकाचे नाव",
                        "राहण्याचे मुळ गाव तालुका / जिल्हा",
                        "हुद्दा",
                        "शैक्षणिक पात्रता सन",
                        "कायम / हंगामी",
                        "जात",
                        "जन्मतारीख",
                        "अखंड नेमणूक तारीख",
                        "या तालुक्यात सुरु तारीख",
                        "या शाळेत सुरु तारीख",
                        "सेवानिवृत तारीख",
                        "सेवांतर्गत प्रशिक्षण",
                        "पती/पत्नी सेवेत?",
                        "शेरा",
                      ].map((h) => (
                        <th key={h} className="p-1 border-r border-slate-800">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.teachers.map((t, i) => (
                      <tr key={i} className="border border-slate-800 text-center even:bg-slate-50/60">
                        <td className="p-1 border-r border-slate-800">{i + 1}</td>
                        <td className="p-1 border-r border-slate-800 font-bold text-left">
                          {t.name || "—"}
                        </td>
                        <td className="p-1 border-r border-slate-800">{t.nativePlace || "—"}</td>
                        <td className="p-1 border-r border-slate-800">{t.designation || "—"}</td>
                        <td className="p-1 border-r border-slate-800">{t.qualification || "—"}</td>
                        <td className="p-1 border-r border-slate-800">{t.status || "—"}</td>
                        <td className="p-1 border-r border-slate-800">{t.caste || "—"}</td>
                        <td className="p-1 border-r border-slate-800">{t.dob || "—"}</td>
                        <td className="p-1 border-r border-slate-800">{t.continuousDate || "—"}</td>
                        <td className="p-1 border-r border-slate-800">{t.talukaJoinDate || "—"}</td>
                        <td className="p-1 border-r border-slate-800">{t.schoolJoinDate || "—"}</td>
                        <td className="p-1 border-r border-slate-800">{t.retirementDate || "—"}</td>
                        <td className="p-1 border-r border-slate-800">{t.training || "—"}</td>
                        <td className="p-1 border-r border-slate-800">{t.spouseService || "—"}</td>
                        <td className="p-1">{t.remarks || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <div className="font-black text-center bg-slate-900 text-white border border-slate-900 py-1 text-xs">
                  बालवाडी विषयक माहिती (जिल्हा परिषदेची असल्यास)
                </div>
                <table className="w-full border-collapse text-[9px] text-center">
                  <thead>
                    <tr className="border border-slate-800 bg-slate-100">
                      <th className="p-1 border-r border-slate-800" rowSpan={2}>
                        बालवाडीचे नाव व ठिकाण
                      </th>
                      <th className="p-1 border-r border-slate-800" rowSpan={2}>
                        बालवाडी ताईचे नाव
                      </th>
                      <th className="p-1 border-r border-slate-800" rowSpan={2}>
                        सुरु झाल्याची तारीख
                      </th>
                      <th className="p-1 border-r border-slate-800" rowSpan={2}>
                        शैक्षणिक पात्रता
                      </th>
                      <th className="p-1 border-r border-slate-800" colSpan={3}>
                        विद्यार्थी संख्या
                      </th>
                      <th className="p-1 border-r border-slate-800" rowSpan={2}>
                        स्वतंत्र इमारत आहे काय?
                      </th>
                      <th className="p-1 border-r border-slate-800" colSpan={6}>
                        अधिकाऱ्यांच्या भेटी
                      </th>
                      <th className="p-1" rowSpan={2}>
                        अभिप्राय
                      </th>
                    </tr>
                    <tr className="border border-slate-800 bg-slate-50 text-[8px]">
                      <th className="p-0.5 border-r border-slate-300">मुले</th>
                      <th className="p-0.5 border-r border-slate-300">मुली</th>
                      <th className="p-0.5 border-r border-slate-800">एकूण</th>
                      {["शि.वि.अ.", "उ.शि.अ.", "ग.शि.अ.", "शि.अ.", "मु.का.अ.", "इतर"].map(
                        (v, vi) => (
                          <th
                            key={v}
                            className={`p-0.5 ${vi < 5 ? "border-r border-slate-300" : "border-r border-slate-800"}`}
                          >
                            {v}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border border-slate-800">
                      <td className="p-1.5 border-r border-slate-800">{data.balwadiName || "—"}</td>
                      <td className="p-1.5 border-r border-slate-800">{data.balwadiTai || "—"}</td>
                      <td className="p-1.5 border-r border-slate-800">{data.balwadiStartDate || "—"}</td>
                      <td className="p-1.5 border-r border-slate-800">{data.balwadiQual || "—"}</td>
                      <td className="p-1.5 border-r border-slate-300">{data.balwadiBoys}</td>
                      <td className="p-1.5 border-r border-slate-300">{data.balwadiGirls}</td>
                      <td className="p-1.5 border-r border-slate-800 font-bold">
                        {data.balwadiBoys + data.balwadiGirls}
                      </td>
                      <td className="p-1.5 border-r border-slate-800">{data.balwadiOwnBuilding}</td>
                      {data.visits.map((v, vi) => (
                        <td
                          key={vi}
                          className={`p-1.5 ${vi < 5 ? "border-r border-slate-300" : "border-r border-slate-800"}`}
                        >
                          {v}
                        </td>
                      ))}
                      <td className="p-1.5">{data.balwadiRemark || "—"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pt-14 pb-2 px-4 flex justify-between items-end text-xs font-bold">
              <div className="text-center min-w-[160px]">
                <div className="border-t border-slate-800 pt-1 px-4">
                  तयार करणाऱ्याची सही
                </div>
                <span className="text-[10px] font-normal">{data.preparerName || "—"}</span>
              </div>
              <div className="text-center min-w-[180px]">
                <div className="border-t border-slate-800 pt-1 px-4">
                  मुख्याध्यापक सही व शिक्का
                </div>
                <span className="text-[10px] font-normal">{data.schoolName || "—"}</span>
              </div>
              <div className="text-center min-w-[180px]">
                <div className="border-t border-slate-800 pt-1 px-4">
                  शिक्षणविस्तार अधिकारी सही
                </div>
                <span className="text-[10px] font-normal">&nbsp;</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
