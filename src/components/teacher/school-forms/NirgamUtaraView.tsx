import { Building2, CheckCircle2, User } from "lucide-react";
import { useEffect, useState } from "react";
import {
  formatDateDDMMYYYY,
  formatDobInWords,
  getSavedSchoolDetails,
  getTodayISO,
} from "./shared";

export interface NirgamUtaraData {
  schoolName: string;
  kendra: string;
  taluka: string;
  district: string;
  udise: string;
  outwardNo: string;
  date: string;
  grNo: string;
  studentId: string;
  studentFullName: string;
  motherName: string;
  nationalityAndMotherTongue: string;
  religionCasteSubCaste: string;
  birthPlace: string;
  dob: string;
  previousSchoolAndClass: string;
  admissionDate: string;
  admittedClass: string;
  progress: string;
  conduct: string;
  leavingDate: string;
  leavingClassAndSinceWhen: string;
  reasonForLeaving: string;
  remarks: string;
  applicantName: string;
  applicationDate: string;
  extractReason: string;
  place: string;
}

export function createInitialNirgamState(profile: any): NirgamUtaraData {
  const school = getSavedSchoolDetails(profile);
  return {
    schoolName: school.schoolName,
    kendra: school.kendra || "",
    taluka: school.taluka,
    district: school.district,
    udise: school.schoolCode,
    outwardNo: "",
    date: getTodayISO(),
    grNo: "",
    studentId: "",
    studentFullName: "",
    motherName: "",
    nationalityAndMotherTongue: "भारतीय, मराठी",
    religionCasteSubCaste: "",
    birthPlace: "",
    dob: "",
    previousSchoolAndClass: "",
    admissionDate: "",
    admittedClass: "",
    progress: "चांगली",
    conduct: "चांगली",
    leavingDate: "",
    leavingClassAndSinceWhen: "",
    reasonForLeaving: "",
    remarks: "",
    applicantName: "",
    applicationDate: getTodayISO(),
    extractReason: "",
    place: school.taluka || "",
  };
}

interface Props {
  profile: any;
  previewRef: React.RefObject<HTMLDivElement | null>;
  resetSignal: number;
  onNameChange: (name: string) => void;
}

export function NirgamUtaraView({
  profile,
  previewRef,
  resetSignal,
  onNameChange,
}: Props) {
  const [data, setData] = useState<NirgamUtaraData>(() =>
    createInitialNirgamState(profile)
  );

  useEffect(() => {
    if (resetSignal > 0) {
      setData(createInitialNirgamState(profile));
      onNameChange("");
    }
  }, [resetSignal, profile]);

  useEffect(() => {
    if (!profile) return;
    const school = getSavedSchoolDetails(profile);
    setData((prev) => ({
      ...prev,
      schoolName: prev.schoolName || school.schoolName,
      kendra: prev.kendra || school.kendra || "",
      taluka: prev.taluka || school.taluka,
      district: prev.district || school.district,
      udise: prev.udise || school.schoolCode,
    }));
  }, [profile]);

  const update = <K extends keyof NirgamUtaraData>(
    key: K,
    value: NirgamUtaraData[K]
  ) => {
    setData((prev) => ({ ...prev, [key]: value }));
    if (key === "studentFullName") {
      onNameChange(String(value));
    }
  };

  const dobNum = formatDateDDMMYYYY(data.dob);
  const dobWords = formatDobInWords(data.dob);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Form */}
      <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-black text-slate-900">
              निर्गम उतारा (जनरल रजिस्टर)
            </h2>
            <p className="text-xs text-slate-500 font-medium">
              रजिस्टरमधील नोंदी भरा — उजव्या बाजूला उतारा त्वरित तयार होईल.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <CheckCircle2 className="size-3" />
            Live Preview
          </span>
        </div>

        <div className="space-y-2.5 bg-slate-50/80 p-3.5 rounded-2xl border border-slate-200/70">
          <div className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase">
            <Building2 className="size-3.5 text-indigo-600" />
            <span>शाळेची माहिती</span>
          </div>
          <input
            type="text"
            value={data.schoolName}
            onChange={(e) => update("schoolName", e.target.value)}
            placeholder="शाळेचे नाव"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.kendra}
              onChange={(e) => update("kendra", e.target.value)}
              placeholder="केंद्र"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.taluka}
              onChange={(e) => update("taluka", e.target.value)}
              placeholder="तालुका"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.district}
              onChange={(e) => update("district", e.target.value)}
              placeholder="जिल्हा"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.udise}
              onChange={(e) => update("udise", e.target.value)}
              placeholder="UDISE क्रमांक"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.outwardNo}
              onChange={(e) => update("outwardNo", e.target.value)}
              placeholder="जावक क्रमांक"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="date"
              value={data.date}
              onChange={(e) => update("date", e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase">
            <User className="size-3.5 text-indigo-600" />
            <span>रजिस्टरमधील नोंद</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.grNo}
              onChange={(e) => update("grNo", e.target.value)}
              placeholder="जनरल रजिस्टर क्रमांक"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.studentId}
              onChange={(e) => update("studentId", e.target.value)}
              placeholder="विद्यार्थी आयडी (असल्यास)"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <input
            type="text"
            value={data.studentFullName}
            onChange={(e) => update("studentFullName", e.target.value)}
            placeholder="विद्यार्थ्याचे संपूर्ण नाव"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />

          <input
            type="text"
            value={data.motherName}
            onChange={(e) => update("motherName", e.target.value)}
            placeholder="आईचे नाव"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.nationalityAndMotherTongue}
              onChange={(e) => update("nationalityAndMotherTongue", e.target.value)}
              placeholder="राष्ट्रीयत्व व मातृभाषा"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.religionCasteSubCaste}
              onChange={(e) => update("religionCasteSubCaste", e.target.value)}
              placeholder="धर्म, जात व पोटजात"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                जन्मदिनांक
              </label>
              <input
                type="date"
                value={data.dob}
                onChange={(e) => update("dob", e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                जन्मस्थळ
              </label>
              <input
                type="text"
                value={data.birthPlace}
                onChange={(e) => update("birthPlace", e.target.value)}
                placeholder="गाव, तालुका, जिल्हा, राज्य"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <input
            type="text"
            value={data.previousSchoolAndClass}
            onChange={(e) => update("previousSchoolAndClass", e.target.value)}
            placeholder="पूर्वीची शाळा व इयत्ता"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                शाळेत प्रवेश दिनांक
              </label>
              <input
                type="date"
                value={data.admissionDate}
                onChange={(e) => update("admissionDate", e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                प्रवेश घेतलेली इयत्ता
              </label>
              <input
                type="text"
                value={data.admittedClass}
                onChange={(e) => update("admittedClass", e.target.value)}
                placeholder="उदा. १ ली"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.progress}
              onChange={(e) => update("progress", e.target.value)}
              placeholder="अभ्यासातील प्रगती"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.conduct}
              onChange={(e) => update("conduct", e.target.value)}
              placeholder="वर्तणूक"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                शाळा सोडल्याचा दिनांक
              </label>
              <input
                type="date"
                value={data.leavingDate}
                onChange={(e) => update("leavingDate", e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                शाळा सोडताना इयत्ता व केव्हापासून
              </label>
              <input
                type="text"
                value={data.leavingClassAndSinceWhen}
                onChange={(e) => update("leavingClassAndSinceWhen", e.target.value)}
                placeholder="उदा. ७ वी (जून २०२५)"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.reasonForLeaving}
              onChange={(e) => update("reasonForLeaving", e.target.value)}
              placeholder="शाळा सोडण्याचे कारण"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.remarks}
              onChange={(e) => update("remarks", e.target.value)}
              placeholder="शेरा"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <div className="bg-slate-50/80 p-3 rounded-2xl border border-slate-200/70 space-y-2">
            <p className="text-xs font-black text-slate-700">अर्जाचा तपशील</p>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={data.applicantName}
                onChange={(e) => update("applicantName", e.target.value)}
                placeholder="अर्जदाराचे नाव (श्री./श्रीमती)"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              />
              <input
                type="date"
                value={data.applicationDate}
                onChange={(e) => update("applicationDate", e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.extractReason}
                onChange={(e) => update("extractReason", e.target.value)}
                placeholder="उतारा देण्याचे कारण"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.place}
                onChange={(e) => update("place", e.target.value)}
                placeholder="स्थळ"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Right A4 Preview */}
      <div className="lg:col-span-7">
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-3 sm:p-5">
          <div
            ref={previewRef}
            className="border border-slate-800 bg-white p-5 sm:p-6 text-slate-900 text-xs flex flex-col justify-between"
          >
            <div>
              <div className="text-center mb-3">
                <h1 className="text-lg sm:text-xl font-black text-slate-950">
                  निर्गम उतारा
                </h1>
                <p className="text-xs font-bold text-slate-700">
                  जनरल रजिस्टरचा उतारा
                </p>
              </div>

              <div className="space-y-1 text-xs mb-3">
                <div className="flex justify-between gap-4">
                  <span>
                    <span className="font-bold">शाळेचे नाव:</span>{" "}
                    {data.schoolName || "________________________"}
                  </span>
                  <span>
                    <span className="font-bold">केंद्र:</span>{" "}
                    {data.kendra || "________________"}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span>
                    <span className="font-bold">तालुका:</span>{" "}
                    {data.taluka || "____________"}
                  </span>
                  <span>
                    <span className="font-bold">जिल्हा:</span>{" "}
                    {data.district || "____________"}
                  </span>
                  <span>
                    <span className="font-bold">UDISE क्रमांक:</span>{" "}
                    {data.udise || "____________"}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span>
                    <span className="font-bold">जावक क्रमांक:</span>{" "}
                    {data.outwardNo || "____________"}
                  </span>
                  <span>
                    <span className="font-bold">दिनांक:</span>{" "}
                    {formatDateDDMMYYYY(data.date) || "____ / ____ / २०____"}
                  </span>
                </div>
              </div>

              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-200/80 border border-slate-800">
                    <th className="w-[42%] px-2.5 py-1.5 text-left font-black border-r border-slate-800">
                      तपशील
                    </th>
                    <th className="px-2.5 py-1.5 text-left font-black">
                      रजिस्टरमधील नोंद
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["जनरल रजिस्टर क्रमांक", data.grNo],
                    ["विद्यार्थी आयडी (असल्यास)", data.studentId],
                    ["विद्यार्थ्याचे संपूर्ण नाव", data.studentFullName],
                    ["आईचे नाव", data.motherName],
                    ["राष्ट्रीयत्व व मातृभाषा", data.nationalityAndMotherTongue],
                    ["धर्म, जात व पोटजात", data.religionCasteSubCaste],
                    ["जन्मस्थळ (गाव, तालुका, जिल्हा, राज्य)", data.birthPlace],
                    ["जन्मदिनांक (अंकी)", dobNum],
                    ["जन्मदिनांक (अक्षरी)", dobWords],
                    ["पूर्वीची शाळा व इयत्ता", data.previousSchoolAndClass],
                    ["शाळेत प्रवेश दिनांक", formatDateDDMMYYYY(data.admissionDate)],
                    ["प्रवेश घेतलेली इयत्ता", data.admittedClass],
                    ["अभ्यासातील प्रगती", data.progress],
                    ["वर्तणूक", data.conduct],
                    ["शाळा सोडल्याचा दिनांक", formatDateDDMMYYYY(data.leavingDate)],
                    ["शाळा सोडताना इयत्ता व केव्हापासून", data.leavingClassAndSinceWhen],
                    ["शाळा सोडण्याचे कारण", data.reasonForLeaving],
                    ["शेरा", data.remarks],
                  ].map(([label, val], i) => (
                    <tr key={i} className="border border-slate-800">
                      <td className="px-2.5 py-1.5 font-bold border-r border-slate-800 text-left align-top">
                        {label}
                      </td>
                      <td className="px-2.5 py-1.5 font-medium text-left align-top">
                        {val || ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <p className="mt-3 text-xs leading-relaxed">
                वरील उतारा या शाळेच्या जनरल रजिस्टर क्रमांक{" "}
                <span className="font-bold underline decoration-dotted px-1">
                  {data.grNo || "________"}
                </span>{" "}
                मधील नोंदीनुसार खरा व बरोबर आहे. हा उतारा श्री. / श्रीमती{" "}
                <span className="font-bold underline decoration-dotted px-1">
                  {data.applicantName || "____________________"}
                </span>{" "}
                यांच्या दिनांक{" "}
                <span className="font-bold underline decoration-dotted px-1">
                  {formatDateDDMMYYYY(data.applicationDate) || "____ / ____ / २०____"}
                </span>{" "}
                च्या अर्जानूसार{" "}
                <span className="font-bold underline decoration-dotted px-1">
                  {data.extractReason || "____________________"}
                </span>{" "}
                या कारणासाठी दिला आहे.
              </p>

              <p className="mt-2 text-xs">
                <span className="font-bold">स्थळ:</span>{" "}
                {data.place || "________________"}
              </p>
            </div>

            <div className="pt-10 flex justify-between items-end text-xs font-bold">
              <div className="border-t border-slate-800 pt-1 px-4">
                तयार करणाऱ्याची सही
              </div>
              <div className="border-t border-slate-800 pt-1 px-4">
                मुख्याध्यापकाची सही व शिक्का
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
