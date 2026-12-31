import { Building2, CheckCircle2, User } from "lucide-react";
import { useEffect, useState } from "react";
import {
  formatDateDDMMYYYY,
  formatDobInWords,
  getSavedSchoolDetails,
  getTodayISO,
} from "./shared";

export interface AdmissionFormData {
  schoolName: string;
  kendra: string;
  taluka: string;
  district: string;
  udise: string;
  academicYear: string;
  applicationDate: string;
  applyingClass: string;
  studentFullName: string;
  motherName: string;
  gender: "मुलगा" | "मुलगी" | "इतर";
  dob: string;
  birthPlace: string;
  nationalityAndMotherTongue: string;
  religionCasteCategory: string;
  aadharNo: string;
  previousSchoolAndClass: string;
  previousLcNoAndDate: string;
  studentIdOrPen: string;
  disabilityType: string;
  parentNameAndRelation: string;
  parentOccupation: string;
  mobileNo: string;
  fullAddress: string;
  docBirthProof: boolean;
  docAadhar: boolean;
  docLc: boolean;
  docCaste: boolean;
  docPhoto: boolean;
  docOther: boolean;
  officeAdmissionStatus: "प्रवेश दिला" | "नाही" | "";
  officeClassAndDivision: string;
  officeDate: string;
  officeGrNo: string;
}

export function createInitialAdmissionState(profile: any): AdmissionFormData {
  const school = getSavedSchoolDetails(profile);
  return {
    schoolName: school.schoolName,
    kendra: school.kendra || "",
    taluka: school.taluka,
    district: school.district,
    udise: school.schoolCode,
    academicYear: "2026 - 27",
    applicationDate: getTodayISO(),
    applyingClass: "",
    studentFullName: "",
    motherName: "",
    gender: "मुलगा",
    dob: "",
    birthPlace: "",
    nationalityAndMotherTongue: "भारतीय, मराठी",
    religionCasteCategory: "",
    aadharNo: "",
    previousSchoolAndClass: "",
    previousLcNoAndDate: "",
    studentIdOrPen: "",
    disabilityType: "नाही",
    parentNameAndRelation: "",
    parentOccupation: "",
    mobileNo: "",
    fullAddress: "",
    docBirthProof: false,
    docAadhar: false,
    docLc: false,
    docCaste: false,
    docPhoto: false,
    docOther: false,
    officeAdmissionStatus: "",
    officeClassAndDivision: "",
    officeDate: "",
    officeGrNo: "",
  };
}

interface Props {
  profile: any;
  previewRef: React.RefObject<HTMLDivElement | null>;
  resetSignal: number;
  onNameChange: (name: string) => void;
}

export function AdmissionFormView({
  profile,
  previewRef,
  resetSignal,
  onNameChange,
}: Props) {
  const [data, setData] = useState<AdmissionFormData>(() =>
    createInitialAdmissionState(profile)
  );

  useEffect(() => {
    if (resetSignal > 0) {
      setData(createInitialAdmissionState(profile));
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

  const update = <K extends keyof AdmissionFormData>(
    key: K,
    value: AdmissionFormData[K]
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
            <h2 className="text-lg font-black text-slate-900">शाळा प्रवेश अर्ज</h2>
            <p className="text-xs text-slate-500 font-medium">
              माहिती भरा — उजव्या बाजूला अर्ज त्वरित तयार होईल.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <CheckCircle2 className="size-3" />
            Live Preview
          </span>
        </div>

        {/* School Details */}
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
              value={data.academicYear}
              onChange={(e) => update("academicYear", e.target.value)}
              placeholder="शैक्षणिक वर्ष (उदा. 2026 - 27)"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="date"
              value={data.applicationDate}
              onChange={(e) => update("applicationDate", e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>
          <input
            type="text"
            value={data.applyingClass}
            onChange={(e) => update("applyingClass", e.target.value)}
            placeholder="प्रवेशाची इयत्ता (उदा. १ ली)"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />
        </div>

        {/* Student Details */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase">
            <User className="size-3.5 text-indigo-600" />
            <span>विद्यार्थी व पालक माहिती</span>
          </div>

          <input
            type="text"
            value={data.studentFullName}
            onChange={(e) => update("studentFullName", e.target.value)}
            placeholder="विद्यार्थ्याचे संपूर्ण नाव (आडनाव, नाव, वडिलांचे नाव)"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.motherName}
              onChange={(e) => update("motherName", e.target.value)}
              placeholder="आईचे नाव"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <select
              value={data.gender}
              onChange={(e) => update("gender", e.target.value as any)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            >
              <option value="मुलगा">मुलगा</option>
              <option value="मुलगी">मुलगी</option>
              <option value="इतर">इतर</option>
            </select>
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
              value={data.religionCasteCategory}
              onChange={(e) => update("religionCasteCategory", e.target.value)}
              placeholder="धर्म, जात व प्रवर्ग"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.aadharNo}
              onChange={(e) => update("aadharNo", e.target.value)}
              placeholder="आधार क्रमांक (असल्यास)"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.studentIdOrPen}
              onChange={(e) => update("studentIdOrPen", e.target.value)}
              placeholder="विद्यार्थी आयडी / PEN"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.previousSchoolAndClass}
              onChange={(e) => update("previousSchoolAndClass", e.target.value)}
              placeholder="पूर्वीची शाळा व इयत्ता"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.previousLcNoAndDate}
              onChange={(e) => update("previousLcNoAndDate", e.target.value)}
              placeholder="पूर्वीच्या शाळेचा दाखला क्र. व दि."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.disabilityType}
              onChange={(e) => update("disabilityType", e.target.value)}
              placeholder="दिव्यांगत्व असल्यास प्रकार"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.parentNameAndRelation}
              onChange={(e) => update("parentNameAndRelation", e.target.value)}
              placeholder="पालकाचे नाव व नाते"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.parentOccupation}
              onChange={(e) => update("parentOccupation", e.target.value)}
              placeholder="पालकाचा व्यवसाय"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.mobileNo}
              onChange={(e) => update("mobileNo", e.target.value)}
              placeholder="मोबाईल क्रमांक"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <input
            type="text"
            value={data.fullAddress}
            onChange={(e) => update("fullAddress", e.target.value)}
            placeholder="संपूर्ण पत्ता"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />

          {/* Documents Checklist */}
          <div className="pt-1">
            <p className="text-xs font-bold text-slate-700 mb-1.5">
              सोबत जोडलेली कागदपत्रे:
            </p>
            <div className="grid grid-cols-2 gap-1.5 text-xs font-medium text-slate-700">
              {(
                [
                  ["docBirthProof", "जन्माचा पुरावा"],
                  ["docAadhar", "आधार प्रत"],
                  ["docLc", "शाळा सोडल्याचा दाखला"],
                  ["docCaste", "जातीचा दाखला"],
                  ["docPhoto", "फोटो"],
                  ["docOther", "इतर"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={data[key]}
                    onChange={(e) => update(key, e.target.checked)}
                    className="size-3.5 rounded border-slate-300 text-indigo-600"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Office Use */}
          <div className="bg-slate-50/80 p-3 rounded-2xl border border-slate-200/70 space-y-2">
            <p className="text-xs font-black text-slate-700">कार्यालयीन वापरासाठी</p>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={data.officeAdmissionStatus}
                onChange={(e) => update("officeAdmissionStatus", e.target.value as any)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              >
                <option value="">प्रवेश दिला / नाही</option>
                <option value="प्रवेश दिला">प्रवेश दिला</option>
                <option value="नाही">नाही</option>
              </select>
              <input
                type="text"
                value={data.officeClassAndDivision}
                onChange={(e) => update("officeClassAndDivision", e.target.value)}
                placeholder="इयत्ता व तुकडी"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              />
              <input
                type="date"
                value={data.officeDate}
                onChange={(e) => update("officeDate", e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              />
              <input
                type="text"
                value={data.officeGrNo}
                onChange={(e) => update("officeGrNo", e.target.value)}
                placeholder="ज. रजि. क्र."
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
            className="border-[3px] border-slate-900 bg-white text-slate-900 text-xs flex flex-col text-left"
          >
            {/* Official School Header */}
            <div className="px-5 pt-4 pb-3 bg-gradient-to-b from-slate-50 to-white border-b-2 border-slate-900 text-center space-y-1">
              <h1 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight">
                {data.schoolName || "शाळेचे नाव"}
              </h1>
              <p className="text-xs font-medium text-slate-700">
                <span className="font-bold">केंद्र :</span>{" "}
                {data.kendra || "________"}
                {"  |  "}
                <span className="font-bold">तालुका :</span>{" "}
                {data.taluka || "________"}
                {"  |  "}
                <span className="font-bold">जिल्हा :</span>{" "}
                {data.district || "________"}
              </p>
              <div className="pt-1 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-800">
                <span>
                  UDISE क्र. :{" "}
                  <span className="font-semibold">{data.udise || "________"}</span>
                </span>
                <span className="inline-block px-4 py-1 rounded-sm bg-slate-900 text-white text-xs sm:text-sm font-black tracking-wide">
                  शाळा प्रवेश अर्ज
                </span>
                <span>
                  शैक्षणिक वर्ष :{" "}
                  <span className="font-semibold">
                    {data.academicYear || "२०___ - २०___"}
                  </span>
                </span>
              </div>
            </div>

            {/* Body Container */}
            <div className="flex-1 flex flex-col p-4 sm:p-5 gap-3">
              {/* Application Date + Request Letter + Photo Box */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 space-y-1.5 text-xs leading-relaxed">
                  <div className="font-bold text-slate-800">
                    अर्ज दिनांक :{" "}
                    <span className="font-semibold">
                      {formatDateDDMMYYYY(data.applicationDate) || "____ / ____ / २०____"}
                    </span>
                  </div>
                  <p className="font-bold text-slate-950">प्रति, मा. मुख्याध्यापक,</p>
                  <p className="text-slate-800">
                    माझ्या पाल्यास आपल्या शाळेत इयत्ता{" "}
                    <span className="font-bold underline decoration-dotted px-1.5 text-slate-950">
                      {data.applyingClass || "________"}
                    </span>{" "}
                    मध्ये प्रवेश मिळावा, ही विनंती. पाल्याची सविस्तर माहिती खालीलप्रमाणे आहे:
                  </p>
                </div>

                {/* Passport Photo Slot */}
                <div className="shrink-0 w-20 h-24 rounded-md border border-dashed border-slate-500 bg-slate-50 flex flex-col items-center justify-center text-[10px] font-bold text-slate-500">
                  <User className="size-5 text-slate-400 mb-0.5" />
                  <span>फोटो</span>
                </div>
              </div>

              {/* Numbered Student & Parent Information Table */}
              <div className="flex-1 flex flex-col">
                <table className="w-full h-full table-fixed border-collapse text-xs">
                  <colgroup>
                    <col style={{ width: "7%" }} />
                    <col style={{ width: "42%" }} />
                    <col style={{ width: "51%" }} />
                  </colgroup>
                  <thead>
                    <tr className="bg-slate-900 text-white border border-slate-900">
                      <th
                        style={{ textAlign: "center" }}
                        className="px-1.5 py-1.5 font-black border-r border-slate-700"
                      >
                        अ.क्र.
                      </th>
                      <th
                        style={{ textAlign: "left" }}
                        className="px-2.5 py-1.5 font-black border-r border-slate-700"
                      >
                        तपशील
                      </th>
                      <th
                        style={{ textAlign: "left" }}
                        className="px-2.5 py-1.5 font-black"
                      >
                        विद्यार्थी / पालक माहिती
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      [
                        "विद्यार्थ्याचे संपूर्ण नाव (आडनाव, नाव, वडिलांचे नाव)",
                        data.studentFullName,
                      ],
                      ["आईचे नाव", data.motherName],
                      ["लिंग", data.gender],
                      ["जन्मदिनांक (अंकी)", dobNum],
                      ["जन्मदिनांक (अक्षरी)", dobWords],
                      ["जन्मस्थळ (गाव, तालुका, जिल्हा, राज्य)", data.birthPlace],
                      ["राष्ट्रीयत्व व मातृभाषा", data.nationalityAndMotherTongue],
                      ["धर्म, जात व प्रवर्ग", data.religionCasteCategory],
                      ["आधार क्रमांक (असल्यास)", data.aadharNo],
                      ["पूर्वीची शाळा व इयत्ता (असल्यास)", data.previousSchoolAndClass],
                      ["पूर्वीच्या शाळेचा दाखला क्रमांक व दिनांक", data.previousLcNoAndDate],
                      ["विद्यार्थी आयडी / PEN (असल्यास)", data.studentIdOrPen],
                      ["दिव्यांगत्व असल्यास प्रकार", data.disabilityType],
                      ["पालकाचे नाव व विद्यार्थ्यांशी नाते", data.parentNameAndRelation],
                      ["पालकाचा व्यवसाय", data.parentOccupation],
                      ["मोबाईल क्रमांक", data.mobileNo],
                      ["संपूर्ण पत्ता", data.fullAddress],
                    ].map(([label, val], i) => (
                      <tr
                        key={i}
                        className="border border-slate-800 even:bg-slate-50/70"
                      >
                        <td
                          style={{ textAlign: "center" }}
                          className="px-1.5 py-1.5 font-bold text-slate-700 border-r border-slate-800 align-middle"
                        >
                          {i + 1}
                        </td>
                        <td
                          style={{ textAlign: "left" }}
                          className="px-2.5 py-1.5 font-bold text-slate-950 border-r border-slate-800 align-middle"
                        >
                          {label}
                        </td>
                        <td
                          style={{ textAlign: "left" }}
                          className="px-2.5 py-1.5 font-medium text-slate-900 align-middle"
                        >
                          {val || ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Documents Checklist + Parent Declaration & Signature */}
              <div className="bg-slate-50/80 border border-slate-300 rounded-md px-3 py-2 text-[11px] space-y-1.5">
                <p>
                  <span className="font-bold">सोबत जोडलेली कागदपत्रे (✓ करा):</span>{" "}
                  {data.docBirthProof ? "☑" : "☐"} जन्माचा पुरावा{"   "}
                  {data.docAadhar ? "☑" : "☐"} आधार प्रत{"   "}
                  {data.docLc ? "☑" : "☐"} शाळा सोडल्याचा दाखला{"   "}
                  {data.docCaste ? "☑" : "☐"} जातीचा दाखला{"   "}
                  {data.docPhoto ? "☑" : "☐"} फोटो{"   "}
                  {data.docOther ? "☑" : "☐"} इतर
                </p>
                <div className="flex items-end justify-between gap-4 pt-3">
                  <p className="font-medium text-slate-800">
                    वरील नमूद केलेली सर्व माहिती माझ्या माहितीप्रमाणे खरी व बरोबर आहे.
                  </p>
                  <div className="shrink-0 text-center border-t border-slate-800 pt-1 px-4 font-bold">
                    पालकाची सही व नाव
                  </div>
                </div>
              </div>

              {/* Office Use Box */}
              <div className="border-2 border-slate-900 text-[11px]">
                <div className="bg-slate-200/80 border-b border-slate-900 px-3 py-1 font-black text-slate-950">
                  कार्यालयीन वापरासाठी (For Office Use Only)
                </div>
                <div className="p-2.5 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <span>
                      प्रवेश दिला / नाही:{" "}
                      <span className="font-bold">
                        {data.officeAdmissionStatus || "________"}
                      </span>
                    </span>
                    <span>
                      इयत्ता व तुकडी:{" "}
                      <span className="font-bold">
                        {data.officeClassAndDivision || "________"}
                      </span>
                    </span>
                    <span>
                      दिनांक:{" "}
                      <span className="font-bold">
                        {formatDateDDMMYYYY(data.officeDate) || "____/____/२०____"}
                      </span>
                    </span>
                    <span>
                      ज. रजि. क्र.:{" "}
                      <span className="font-bold">{data.officeGrNo || "________"}</span>
                    </span>
                  </div>

                  <div className="pt-5 flex justify-between items-end font-bold">
                    <div className="border-t border-slate-800 pt-1 px-4">
                      वर्गशिक्षकाची सही
                    </div>
                    <div className="border-t border-slate-800 pt-1 px-4">
                      मुख्याध्यापकाची सही व शिक्का
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
