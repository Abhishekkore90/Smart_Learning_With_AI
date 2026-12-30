import { useEffect, useState } from "react";
import { getSavedSchoolDetails } from "./shared";

export interface PoshanAharData {
  monthYear: string;
  smcName: string;
  schoolName: string;
  cookName: string;
  pat1to5: number;
  days1to5: number;
  ben1to5: number;
  rateCenter1to5: number;
  rateState1to5: number;
  pat6to8: number;
  days6to8: number;
  ben6to8: number;
  rateCenter6to8: number;
  rateState6to8: number;
  cookCount: number;
  honorariumCenter: number;
  honorariumState: number;
  wednesdayCount: number;
  remarks: string;
}

export function createInitialPoshanAharState(profile: any): PoshanAharData {
  const school = getSavedSchoolDetails(profile);
  return {
    monthYear: "जून २०२६",
    smcName: school.kendra || "धोंडेवाडी (पेड)",
    schoolName: school.schoolName || "जि. प. शाळा",
    cookName: "",
    pat1to5: 24,
    days1to5: 12,
    ben1to5: 273,
    rateCenter1to5: 1.55,
    rateState1to5: 1.04,
    pat6to8: 0,
    days6to8: 0,
    ben6to8: 0,
    rateCenter6to8: 0,
    rateState6to8: 0,
    cookCount: 1,
    honorariumCenter: 600,
    honorariumState: 1900,
    wednesdayCount: 2,
    remarks: "",
  };
}

interface Props {
  profile: any;
  previewRef: React.RefObject<HTMLDivElement | null>;
  resetSignal: number;
  onNameChange: (name: string) => void;
}

export function PoshanAharPramanpatraView({
  profile,
  previewRef,
  resetSignal,
  onNameChange,
}: Props) {
  const [data, setData] = useState<PoshanAharData>(() =>
    createInitialPoshanAharState(profile)
  );
  const [activeTab, setActiveTab] = useState<"edit" | "preview">("edit");

  useEffect(() => {
    onNameChange(data.monthYear || "पोषण_आहार_प्रमाणपत्र");
  }, [data.monthYear]);

  useEffect(() => {
    if (resetSignal > 0) {
      setData(createInitialPoshanAharState(profile));
    }
  }, [resetSignal, profile]);

  const num = (v: string) => {
    const n = parseFloat(v);
    return Number.isNaN(n) || n < 0 ? 0 : n;
  };

  // Fuel/Veg calculations
  const grantCenter1to5 = data.ben1to5 * data.rateCenter1to5;
  const grantState1to5 = Math.round(data.ben1to5 * data.rateState1to5);
  const grantCenter6to8 = data.ben6to8 * data.rateCenter6to8;
  const grantState6to8 = Math.round(data.ben6to8 * data.rateState6to8);

  const totalPat = data.pat1to5 + data.pat6to8;
  const totalDays = data.days1to5 + data.days6to8;
  const totalBen = data.ben1to5 + data.ben6to8;
  const totalRate1to5 = data.rateCenter1to5 + data.rateState1to5;
  const totalGrant = Math.round(
    grantCenter1to5 + grantState1to5 + grantCenter6to8 + grantState6to8
  );
  const totalHonorarium = data.honorariumCenter + data.honorariumState;

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex items-center justify-between bg-white p-3 rounded-2xl border border-slate-200 shadow-xs flex-wrap gap-2">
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
            २. प्रमाणपत्र पहा (A4 Preview)
          </button>
        </div>
        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
          इंधन भाजीपाला व मानधन अनुदान आपोआप मोजले जाते
        </span>
      </div>

      {/* Part 1: Full-Width Data Entry */}
      {activeTab === "edit" && (
        <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                पोषण आहार प्रमाणपत्र माहिती
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                माहिती भरा आणि &ldquo;२. प्रमाणपत्र पहा&rdquo; वर क्लिक करून A4 प्रमाणपत्र पहा व PDF डाउनलोड करा.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">माहे</label>
                <input
                  type="text"
                  value={data.monthYear}
                  onChange={(e) => setData({ ...data, monthYear: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  शाळा व्यवस्थापन समिती (गाव)
                </label>
                <input
                  type="text"
                  value={data.smcName}
                  onChange={(e) => setData({ ...data, smcName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  शाळेचे नाव
                </label>
                <input
                  type="text"
                  value={data.schoolName}
                  onChange={(e) => setData({ ...data, schoolName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  स्वयंपाकी / मदतनीस नाव
                </label>
                <input
                  type="text"
                  value={data.cookName}
                  onChange={(e) => setData({ ...data, cookName: e.target.value })}
                  placeholder="श्रीम. ..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <p className="font-black text-slate-800">इयत्ता १ ते ५</p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-600 mb-0.5">पट</label>
                  <input
                    type="number"
                    value={data.pat1to5}
                    onChange={(e) => setData({ ...data, pat1to5: num(e.target.value) })}
                    className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-0.5">
                    शिजवलेले दिवस
                  </label>
                  <input
                    type="number"
                    value={data.days1to5}
                    onChange={(e) => setData({ ...data, days1to5: num(e.target.value) })}
                    className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-0.5">
                    प्रोग्रेसिव्ह लाभार्थी
                  </label>
                  <input
                    type="number"
                    value={data.ben1to5}
                    onChange={(e) => setData({ ...data, ben1to5: num(e.target.value) })}
                    className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-600 mb-0.5">
                    केंद्र दर (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={data.rateCenter1to5}
                    onChange={(e) =>
                      setData({ ...data, rateCenter1to5: num(e.target.value) })
                    }
                    className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-0.5">
                    राज्य दर (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={data.rateState1to5}
                    onChange={(e) =>
                      setData({ ...data, rateState1to5: num(e.target.value) })
                    }
                    className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <p className="font-black text-slate-800">इयत्ता ६ ते ८ (असल्यास)</p>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-600 mb-0.5">पट</label>
                  <input
                    type="number"
                    value={data.pat6to8}
                    onChange={(e) => setData({ ...data, pat6to8: num(e.target.value) })}
                    className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-0.5">
                    शिजवलेले दिवस
                  </label>
                  <input
                    type="number"
                    value={data.days6to8}
                    onChange={(e) => setData({ ...data, days6to8: num(e.target.value) })}
                    className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-0.5">
                    प्रोग्रेसिव्ह लाभार्थी
                  </label>
                  <input
                    type="number"
                    value={data.ben6to8}
                    onChange={(e) => setData({ ...data, ben6to8: num(e.target.value) })}
                    className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="block font-bold text-slate-600 mb-0.5">
                  बुधवार पूरक आहार वेळा
                </label>
                <input
                  type="number"
                  value={data.wednesdayCount}
                  onChange={(e) =>
                    setData({ ...data, wednesdayCount: num(e.target.value) })
                  }
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-0.5">
                  स्वयंपाकी संख्या
                </label>
                <input
                  type="number"
                  value={data.cookCount}
                  onChange={(e) => setData({ ...data, cookCount: num(e.target.value) })}
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-0.5">
                  केंद्र मानधन (₹)
                </label>
                <input
                  type="number"
                  value={data.honorariumCenter}
                  onChange={(e) =>
                    setData({ ...data, honorariumCenter: num(e.target.value) })
                  }
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-0.5">
                  राज्य मानधन (₹)
                </label>
                <input
                  type="number"
                  value={data.honorariumState}
                  onChange={(e) =>
                    setData({ ...data, honorariumState: num(e.target.value) })
                  }
                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {/* Live Totals Summary */}
            <div className="p-3.5 bg-indigo-50/70 rounded-xl border border-indigo-200/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-bold text-indigo-950">
              <div>एकूण पट: {totalPat}</div>
              <div>एकूण लाभार्थी: {totalBen}</div>
              <div>एकूण अनुदान: ₹{totalGrant}</div>
              <div>एकूण मानधन: ₹{totalHonorarium}</div>
            </div>
          </div>
        </div>
      )}

      {/* Part 2: Full-Width A4 Landscape Preview (always mounted for PDF capture) */}
      <div className={activeTab === "preview" ? "" : "sr-only"}>
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-3 sm:p-4 overflow-x-auto">
          <div
            ref={previewRef}
            className="bg-white p-5 text-slate-950 text-xs min-w-[980px] flex flex-col justify-between space-y-4 border border-slate-800"
          >
            <div className="space-y-3">
              <div className="text-center space-y-0.5">
                <h1 className="text-lg font-black">
                  प्रमाणपत्र (इयत्ता - १ ते ८)
                </h1>
                <p className="font-bold text-sm">माहे - {data.monthYear}</p>
              </div>

              <p className="leading-relaxed text-justify">
                अध्यक्ष / सचिव शाळा व्यवस्थापन समिती{" "}
                <span className="font-bold">{data.smcName}</span> कडून प्रमाणित करणेत
                येते की, <span className="font-bold">{data.schoolName}</span> या
                शाळेतील{" "}
                <span className="font-bold">
                  {data.cookName || "____________________"}
                </span>{" "}
                यांनी शालेय पोषण आहार योजने अंतर्गत माहे{" "}
                <span className="font-bold">{data.monthYear}</span> मध्ये इ. १ ली ते ५
                वी च्या विद्यार्थ्यांसाठी{" "}
                <span className="font-bold">{data.days1to5}</span> दिवस आणि इ. ६ वी ते
                ८ वी च्या विद्यार्थ्यांसाठी एकूण{" "}
                <span className="font-bold">{data.days6to8}</span> दिवस अन्न शिजवून
                देणेचे काम केले आहे. तसेच योग्य उष्मांकाचा व चविष्ठ पोषण आहार होणेसाठी
                दररोज इ. १ ली ते ५ वी साठी ५० ग्रॅम व इ. ६ वी ते ८ वी साठी ७५ ग्रॅम
                प्रमाणे विविध भाज्या वापरल्या आहेत आणि खोबरे, कांदा, लसूण इ. मसाल्यांचा
                योग्य प्रमाणात वापर केला आहे. सदर महिन्यात दर बुधवारी एकूण{" "}
                <span className="font-bold">{data.wednesdayCount}</span> वेळा शेंगदाणा
                चिक्की, राजगिरा लाडू, खजूर व केळी असा पुरक आहार दिलेला आहे. अन्न शिजवून
                देणेचे व महाराष्ट्र शासन, शालेय शिक्षण व क्रिडा विभागातील शासन निर्णय
                क्र.शापोआ/२०१०/प्र.क्र.१८/प्राशि४.दि.२.२.२०११ मधील बाब क्र. ९ नुसार शालेय
                पोषण आहाराचे सर्व कामकाज पूर्ण केले आहे.
              </p>

              <p className="font-semibold">
                सदर खालील प्रमाणे पट, लाभार्थी, दिवस यांची माहिती बरोबर असून त्यानुसार
                इंधन भाजीपाला तसेच स्वयंपाकी तथा मदतनीस मानधन अदा करणेस हरकत नाही म्हणून
                दिले असे प्रमाणपत्र.
              </p>

              <table className="w-full border-collapse text-[11px] text-center">
                <thead>
                  <tr className="border border-slate-800 bg-slate-100 font-black">
                    <th className="p-1.5 border-r border-slate-800">इयत्ता</th>
                    <th className="p-1.5 border-r border-slate-800">पट</th>
                    <th className="p-1.5 border-r border-slate-800">शिजवलेले दिवस</th>
                    <th className="p-1.5 border-r border-slate-800">
                      प्रोग्रेसिव्ह लाभार्थी
                    </th>
                    <th className="p-1.5 border-r border-slate-800">हिस्सा</th>
                    <th className="p-1.5 border-r border-slate-800">दर</th>
                    <th className="p-1.5 border-r border-slate-800">
                      इंधन भाजीपाला देय अनुदान
                    </th>
                    <th className="p-1.5 border-r border-slate-800">
                      स्वयंपाकी संख्या
                    </th>
                    <th className="p-1.5 border-r border-slate-800">
                      स्वयंपाकी मानधन
                    </th>
                    <th className="p-1.5">शेरा</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border border-slate-800">
                    <td rowSpan={2} className="p-1.5 border-r border-slate-800 font-bold">
                      १ ते ५
                    </td>
                    <td rowSpan={2} className="p-1.5 border-r border-slate-800">
                      {data.pat1to5}
                    </td>
                    <td rowSpan={2} className="p-1.5 border-r border-slate-800">
                      {data.days1to5}
                    </td>
                    <td rowSpan={2} className="p-1.5 border-r border-slate-800">
                      {data.ben1to5}
                    </td>
                    <td className="p-1 border-r border-slate-800">केंद्र</td>
                    <td className="p-1 border-r border-slate-800">
                      {data.rateCenter1to5.toFixed(2)}
                    </td>
                    <td className="p-1 border-r border-slate-800">
                      {grantCenter1to5.toFixed(2)}
                    </td>
                    <td rowSpan={4} className="p-1.5 border-r border-slate-800 font-bold">
                      {data.cookCount}
                    </td>
                    <td rowSpan={2} className="p-1 border-r border-slate-800">
                      केंद्र - {data.honorariumCenter}
                    </td>
                    <td rowSpan={4} className="p-1.5">
                      {data.remarks}
                    </td>
                  </tr>
                  <tr className="border border-slate-800">
                    <td className="p-1 border-r border-slate-800">राज्य</td>
                    <td className="p-1 border-r border-slate-800">
                      {data.rateState1to5.toFixed(2)}
                    </td>
                    <td className="p-1 border-r border-slate-800">{grantState1to5}</td>
                  </tr>
                  <tr className="border border-slate-800">
                    <td rowSpan={2} className="p-1.5 border-r border-slate-800 font-bold">
                      ६ ते ८
                    </td>
                    <td rowSpan={2} className="p-1.5 border-r border-slate-800">
                      {data.pat6to8 || "-"}
                    </td>
                    <td rowSpan={2} className="p-1.5 border-r border-slate-800">
                      {data.days6to8 || "-"}
                    </td>
                    <td rowSpan={2} className="p-1.5 border-r border-slate-800">
                      {data.ben6to8 || "-"}
                    </td>
                    <td className="p-1 border-r border-slate-800">केंद्र</td>
                    <td className="p-1 border-r border-slate-800">
                      {data.rateCenter6to8 ? data.rateCenter6to8.toFixed(2) : "-"}
                    </td>
                    <td className="p-1 border-r border-slate-800">
                      {grantCenter6to8 ? grantCenter6to8.toFixed(2) : "-"}
                    </td>
                    <td rowSpan={2} className="p-1 border-r border-slate-800">
                      राज्य - {data.honorariumState}
                    </td>
                  </tr>
                  <tr className="border border-slate-800">
                    <td className="p-1 border-r border-slate-800">राज्य</td>
                    <td className="p-1 border-r border-slate-800">
                      {data.rateState6to8 ? data.rateState6to8.toFixed(2) : "-"}
                    </td>
                    <td className="p-1 border-r border-slate-800">
                      {grantState6to8 || "-"}
                    </td>
                  </tr>
                  <tr className="border border-slate-800 bg-slate-100 font-black">
                    <td className="p-1.5 border-r border-slate-800">एकूण</td>
                    <td className="p-1.5 border-r border-slate-800">{totalPat}</td>
                    <td className="p-1.5 border-r border-slate-800">{totalDays}</td>
                    <td className="p-1.5 border-r border-slate-800">{totalBen}</td>
                    <td className="p-1.5 border-r border-slate-800" />
                    <td className="p-1.5 border-r border-slate-800">
                      {totalRate1to5.toFixed(2)}
                    </td>
                    <td className="p-1.5 border-r border-slate-800">{totalGrant}</td>
                    <td className="p-1.5 border-r border-slate-800">{data.cookCount}</td>
                    <td className="p-1.5 border-r border-slate-800">
                      {totalHonorarium}
                    </td>
                    <td className="p-1.5" />
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="pt-8 flex justify-between items-end text-xs font-bold">
              <div className="border-t border-slate-800 pt-1 px-4">
                अध्यक्ष (शाळा व्यवस्थापन समिती)
              </div>
              <div className="border-t border-slate-800 pt-1 px-4">
                मुख्याध्यापक / सचिव (शाळा व्यवस्थापन समिती)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
