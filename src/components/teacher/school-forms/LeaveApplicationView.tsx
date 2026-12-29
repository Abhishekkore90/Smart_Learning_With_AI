import { Building2, CheckCircle2, User } from "lucide-react";
import { useEffect, useState } from "react";
import {
  formatDateDDMMYYYY,
  getSavedSchoolDetails,
  getTodayISO,
} from "./shared";

const LEAVE_TYPES = [
  "किरकोळ रजा (CL)",
  "अर्जित रजा (EL)",
  "अर्धपगारी रजा (HPL)",
  "वैद्यकीय कारणास्तव",
  "प्रसूती रजा",
  "पितृत्व रजा",
  "बालसंगोपन रजा",
  "इतर",
];

export interface LeaveApplicationData {
  date: string;
  recipient: "मुख्याध्यापक" | "केंद्रप्रमुख" | "गटशिक्षणाधिकारी";
  teacherFullName: string;
  designation: string;
  shalarthId: string;
  schoolKendraTaluka: string;
  leaveType: string;
  fromDate: string;
  toDate: string;
  totalDays: string;
  attachedHoliday: string;
  reason: string;
  leavingHeadquarter: "होय" | "नाही";
  leaveAddressAndMobile: string;
  alternateTeacher: string;
  attachedDocuments: string;
  balanceLeave: string;
  requestedLeave: string;
  recommendation: "करण्यात येते" | "येत नाही" | "";
  approvalStatus: "मंजूर" | "नामंजूर" | "";
  rejectionReason: string;
}

function calcDaysInclusive(from: string, to: string): string {
  if (!from || !to) return "";
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "";
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return diff > 0 ? String(diff) : "";
}

export function createInitialLeaveState(profile: any): LeaveApplicationData {
  const school = getSavedSchoolDetails(profile);
  const schoolLine = [school.schoolName, school.kendra, school.taluka]
    .filter(Boolean)
    .join(", ");
  return {
    date: getTodayISO(),
    recipient: "मुख्याध्यापक",
    teacherFullName: profile?.name || "",
    designation: "उपशिक्षक",
    shalarthId: "",
    schoolKendraTaluka: schoolLine,
    leaveType: "किरकोळ रजा (CL)",
    fromDate: getTodayISO(),
    toDate: getTodayISO(),
    totalDays: "1",
    attachedHoliday: "नाही",
    reason: "",
    leavingHeadquarter: "नाही",
    leaveAddressAndMobile: profile?.phone || "",
    alternateTeacher: "",
    attachedDocuments: "",
    balanceLeave: "",
    requestedLeave: "1",
    recommendation: "",
    approvalStatus: "",
    rejectionReason: "",
  };
}

interface Props {
  profile: any;
  previewRef: React.RefObject<HTMLDivElement | null>;
  resetSignal: number;
  onNameChange: (name: string) => void;
}

export function LeaveApplicationView({
  profile,
  previewRef,
  resetSignal,
  onNameChange,
}: Props) {
  const [data, setData] = useState<LeaveApplicationData>(() =>
    createInitialLeaveState(profile)
  );

  useEffect(() => {
    if (resetSignal > 0) {
      setData(createInitialLeaveState(profile));
      onNameChange("");
    }
  }, [resetSignal, profile]);

  useEffect(() => {
    if (!profile) return;
    const school = getSavedSchoolDetails(profile);
    const schoolLine = [school.schoolName, school.kendra, school.taluka]
      .filter(Boolean)
      .join(", ");
    setData((prev) => ({
      ...prev,
      teacherFullName: prev.teacherFullName || profile.name || "",
      schoolKendraTaluka: prev.schoolKendraTaluka || schoolLine,
    }));
  }, [profile]);

  const update = <K extends keyof LeaveApplicationData>(
    key: K,
    value: LeaveApplicationData[K]
  ) => {
    setData((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "fromDate" || key === "toDate") {
        const autoDays = calcDaysInclusive(
          key === "fromDate" ? String(value) : prev.fromDate,
          key === "toDate" ? String(value) : prev.toDate
        );
        if (autoDays) {
          next.totalDays = autoDays;
          next.requestedLeave = autoDays;
        }
      }
      return next;
    });
    if (key === "teacherFullName") {
      onNameChange(String(value));
    }
  };

  const balNum = parseFloat(data.balanceLeave);
  const reqNum = parseFloat(data.requestedLeave);
  const remainingAfterApproval =
    !Number.isNaN(balNum) && !Number.isNaN(reqNum)
      ? String(Math.max(0, balNum - reqNum))
      : "";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Form */}
      <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-black text-slate-900">शिक्षक रजा अर्ज</h2>
            <p className="text-xs text-slate-500 font-medium">
              रजा कालावधी निवडताच एकूण दिवस व शिल्लक रजा आपोआप मोजली जाईल.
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
            <span>अर्ज व शिक्षक माहिती</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                अर्ज दिनांक
              </label>
              <input
                type="date"
                value={data.date}
                onChange={(e) => update("date", e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                प्रति (अधिकारी)
              </label>
              <select
                value={data.recipient}
                onChange={(e) => update("recipient", e.target.value as any)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              >
                <option value="मुख्याध्यापक">मुख्याध्यापक</option>
                <option value="केंद्रप्रमुख">केंद्रप्रमुख</option>
                <option value="गटशिक्षणाधिकारी">गटशिक्षणाधिकारी</option>
              </select>
            </div>
          </div>

          <input
            type="text"
            value={data.teacherFullName}
            onChange={(e) => update("teacherFullName", e.target.value)}
            placeholder="शिक्षकाचे संपूर्ण नाव"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.designation}
              onChange={(e) => update("designation", e.target.value)}
              placeholder="पदनाम (उदा. उपशिक्षक)"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.shalarthId}
              onChange={(e) => update("shalarthId", e.target.value)}
              placeholder="शालार्थ आयडी"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <input
            type="text"
            value={data.schoolKendraTaluka}
            onChange={(e) => update("schoolKendraTaluka", e.target.value)}
            placeholder="शाळा, केंद्र व तालुका"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black text-slate-700 uppercase">
            <User className="size-3.5 text-indigo-600" />
            <span>रजेचा तपशील</span>
          </div>

          <select
            value={data.leaveType}
            onChange={(e) => update("leaveType", e.target.value)}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          >
            {LEAVE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                रजा सुरु (पासून)
              </label>
              <input
                type="date"
                value={data.fromDate}
                onChange={(e) => update("fromDate", e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-0.5">
                रजा समाप्त (पर्यंत)
              </label>
              <input
                type="date"
                value={data.toDate}
                onChange={(e) => update("toDate", e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.totalDays}
              onChange={(e) => update("totalDays", e.target.value)}
              placeholder="एकूण दिवस"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.attachedHoliday}
              onChange={(e) => update("attachedHoliday", e.target.value)}
              placeholder="रजेला जोडून सुट्टी (असल्यास)"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <input
            type="text"
            value={data.reason}
            onChange={(e) => update("reason", e.target.value)}
            placeholder="रजेचे कारण"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={data.leavingHeadquarter}
              onChange={(e) => update("leavingHeadquarter", e.target.value as any)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            >
              <option value="नाही">मुख्यालय सोडणार: नाही</option>
              <option value="होय">मुख्यालय सोडणार: होय</option>
            </select>
            <input
              type="text"
              value={data.leaveAddressAndMobile}
              onChange={(e) => update("leaveAddressAndMobile", e.target.value)}
              placeholder="रजा काळातील पत्ता व मोबाईल"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={data.alternateTeacher}
              onChange={(e) => update("alternateTeacher", e.target.value)}
              placeholder="वर्गाची पर्यायी व्यवस्था (शिक्षक)"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
            <input
              type="text"
              value={data.attachedDocuments}
              onChange={(e) => update("attachedDocuments", e.target.value)}
              placeholder="जोडलेली कागदपत्रे"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          {/* Office Use */}
          <div className="bg-slate-50/80 p-3 rounded-2xl border border-slate-200/70 space-y-2">
            <p className="text-xs font-black text-slate-700">कार्यालयीन वापरासाठी</p>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={data.balanceLeave}
                onChange={(e) => update("balanceLeave", e.target.value)}
                placeholder="शिल्लक रजा (संख्या)"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              />
              <input
                type="number"
                value={data.requestedLeave}
                onChange={(e) => update("requestedLeave", e.target.value)}
                placeholder="मागणी केलेली रजा"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              />
              <select
                value={data.recommendation}
                onChange={(e) => update("recommendation", e.target.value as any)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              >
                <option value="">शिफारस</option>
                <option value="करण्यात येते">करण्यात येते</option>
                <option value="येत नाही">येत नाही</option>
              </select>
              <select
                value={data.approvalStatus}
                onChange={(e) => update("approvalStatus", e.target.value as any)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              >
                <option value="">रजा मंजूर / नामंजूर</option>
                <option value="मंजूर">मंजूर</option>
                <option value="नामंजूर">नामंजूर</option>
              </select>
            </div>
            {data.approvalStatus === "नामंजूर" && (
              <input
                type="text"
                value={data.rejectionReason}
                onChange={(e) => update("rejectionReason", e.target.value)}
                placeholder="नामंजूर असल्यास कारण"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl"
              />
            )}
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
              <h1 className="text-center text-lg sm:text-xl font-black text-slate-950 mb-2">
                शिक्षक रजा अर्ज
              </h1>

              <div className="text-right text-xs font-bold mb-2">
                दिनांक: {formatDateDDMMYYYY(data.date) || "____ / ____ / २०____"}
              </div>

              <div className="text-xs space-y-0.5 mb-3">
                <p className="font-bold">प्रति,</p>
                <p className="font-bold">मा. {data.recipient}</p>
                <p className="text-[11px] text-slate-600">
                  (मुख्याध्यापक / केंद्रप्रमुख / गटशिक्षणाधिकारी)
                </p>
              </div>

              <p className="text-center font-black text-xs mb-3">
                विषय: रजा मंजूर होणेबाबत
              </p>

              <div className="text-xs mb-3 space-y-0.5">
                <p>महोदय / महोदया,</p>
                <p>खालील तपशिलाप्रमाणे माझी रजा मंजूर करावी, ही विनंती.</p>
              </div>

              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-200/80 border border-slate-800">
                    <th className="w-[42%] px-2.5 py-1.5 text-left font-black border-r border-slate-800">
                      तपशील
                    </th>
                    <th className="px-2.5 py-1.5 text-left font-black">माहिती</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["शिक्षकाचे संपूर्ण नाव", data.teacherFullName],
                    ["पदनाम", data.designation],
                    ["शालार्थ आयडी", data.shalarthId],
                    ["शाळा, केंद्र व तालुका", data.schoolKendraTaluka],
                    ["रजेचा प्रकार", data.leaveType],
                    [
                      "रजेचा कालावधी",
                      `${formatDateDDMMYYYY(data.fromDate) || "____"} ते ${
                        formatDateDDMMYYYY(data.toDate) || "____"
                      }`,
                    ],
                    ["एकूण दिवस", data.totalDays],
                    ["रजेला जोडून सुट्टी (असल्यास)", data.attachedHoliday],
                    ["रजेचे कारण", data.reason],
                    ["मुख्यालय सोडणार का?", data.leavingHeadquarter],
                    ["रजा काळातील पत्ता व मोबाईल", data.leaveAddressAndMobile],
                    ["वर्गाची पर्यायी व्यवस्था (शिक्षकाचे नाव)", data.alternateTeacher],
                    ["जोडलेली कागदपत्रे", data.attachedDocuments],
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

              <div className="mt-8 flex justify-end">
                <div className="text-center border-t border-slate-800 pt-1 px-4 text-xs font-bold">
                  आपला / आपली विश्वासू
                  <span className="block text-[11px] font-medium">
                    ({data.teacherFullName || "सही व नाव"})
                  </span>
                </div>
              </div>
            </div>

            {/* Office Use Box */}
            <div className="mt-5 border border-slate-800 p-3 text-xs space-y-3">
              <p className="font-black">कार्यालयीन वापरासाठी</p>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-200/80 border border-slate-800">
                    <th className="px-2 py-1 text-left border-r border-slate-800">
                      रजेचा प्रकार
                    </th>
                    <th className="px-2 py-1 text-center border-r border-slate-800">
                      शिल्लक रजा
                    </th>
                    <th className="px-2 py-1 text-center border-r border-slate-800">
                      मागणी केलेली रजा
                    </th>
                    <th className="px-2 py-1 text-center">मंजुरीनंतर शिल्लक</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border border-slate-800">
                    <td className="px-2 py-1.5 border-r border-slate-800 font-medium">
                      {data.leaveType}
                    </td>
                    <td className="px-2 py-1.5 border-r border-slate-800 text-center">
                      {data.balanceLeave}
                    </td>
                    <td className="px-2 py-1.5 border-r border-slate-800 text-center">
                      {data.requestedLeave}
                    </td>
                    <td className="px-2 py-1.5 text-center font-bold">
                      {remainingAfterApproval}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="flex flex-wrap gap-4 text-xs">
                <span>
                  <span className="font-bold">शिफारस:</span>{" "}
                  {data.recommendation || "करण्यात येते / येत नाही"}
                </span>
                <span>
                  <span className="font-bold">रजा:</span>{" "}
                  {data.approvalStatus || "मंजूर / नामंजूर"}
                </span>
              </div>
              {data.approvalStatus === "नामंजूर" && (
                <p className="text-xs">
                  <span className="font-bold">नामंजूर असल्यास कारण:</span>{" "}
                  {data.rejectionReason}
                </p>
              )}

              <div className="pt-8 flex justify-between items-end font-bold">
                <div className="border-t border-slate-800 pt-1 px-3">
                  मुख्याध्यापकाची सही
                </div>
                <div className="border-t border-slate-800 pt-1 px-3">
                  सक्षम प्राधिकाऱ्याची सही व शिक्का
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
