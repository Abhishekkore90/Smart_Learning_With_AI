import React, { useEffect, useState } from "react";

const MARATHI_DAYS = [
  "रविवार",
  "सोमवार",
  "मंगळवार",
  "बुधवार",
  "गुरुवार",
  "शुक्रवार",
  "शनिवार",
];

const MARATHI_MONTHS = [
  "जानेवारी",
  "फेब्रुवारी",
  "मार्च",
  "एप्रिल",
  "मे",
  "जून",
  "जुलै",
  "ऑगस्ट",
  "सप्टेंबर",
  "ऑक्टोबर",
  "नोव्हेंबर",
  "डिसेंबर",
];

const DEVANAGARI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];
function toMarathiDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => DEVANAGARI_DIGITS[Number(d)] || d);
}

function formatMarathiDateInfo(date: Date) {
  const dayName = MARATHI_DAYS[date.getDay()] || "शुक्रवार";
  const dd = toMarathiDigits(String(date.getDate()).padStart(2, "0"));
  const monthName = MARATHI_MONTHS[date.getMonth()] || "डिसेंबर";
  const yyyy = toMarathiDigits(date.getFullYear());
  return {
    fullDateStr: `${dayName}, ${dd} ${monthName} ${yyyy}`,
    dayMarathi: dayName,
  };
}

const TACHAN_ROWS = [
  {
    period: "१",
    subject: "इंग्रजी",
    topic: "3.2 Vehicles",
    mudda: "Word reading",
    outcome:
      "9.3.1.1 Engages in conversations, wait for his/her turn to speak and allow other to speak.",
    experience: "The teacher reads vehicle words.",
    technique: "Reading",
    aids: "Vehicle chart",
  },
  {
    period: "२",
    subject: "इंग्रजी",
    topic: "3.2 Vehicles",
    mudda: "Small talk",
    outcome:
      "9.3.1.1 Engages in conversations, wait for his/her turn to speak and allow other to speak.",
    experience: "The teacher chats about vehicles.",
    technique: "Conversation",
    aids: "Vehicle chart",
  },
  {
    period: "३",
    subject: "गणित",
    topic: "१६. माहिती समजून घेऊ",
    mudda: "माहिती तक्ता",
    outcome:
      "घरातील वस्तू/चित्रे यांची माहिती गोळा करतो, वर्गीकरण करतो, मोजतो, तक्त्यात मांडतो व साधे निष्कर्ष काढतो.",
    experience: "शिक्षक माहिती समजावून सांगतात.",
    technique: "प्रात्यक्षिक",
    aids: "वस्तू चित्र",
  },
  {
    period: "४",
    subject: "गणित",
    topic: "१६. माहिती समजून घेऊ",
    mudda: "तक्त्यावरून निष्कर्ष",
    outcome:
      "घरातील वस्तू/चित्रे यांची माहिती गोळा करतो, वर्गीकरण करतो, मोजतो, तक्त्यात मांडतो व साधे निष्कर्ष काढतो.",
    experience: "शिक्षक तक्ता पाहून कोणत्या छत्र्या जास्त आहेत ते विचारतात.",
    technique: "प्रश्नोत्तर",
    aids: "पाठ्यपुस्तक",
  },
  {
    period: "५",
    subject: "मराठी",
    topic: "२४. झोक्या रे झोक्या (कविता)",
    mudda: "खेळांची माहिती",
    outcome:
      "९.१ जास्त लांबीची अपरिचित गाणी, मोठ्या वाक्यांच्या गोष्टी (४ ते ८ वाक्ये) काळजीपूर्वक ऐकतो. त्याबद्दल संभाषण करतो आणि प्रश्न विचारतो.",
    experience: "शिक्षक वेगवेगळ्या खेळांची माहिती देतात.",
    technique: "स्पष्टीकरण",
    aids: "शब्दपट्ट्या",
  },
  {
    period: "६",
    subject: "मराठी",
    topic: "२४. झोक्या रे झोक्या (कविता)",
    mudda: "शब्दपट्ट्यांवरील खेळांची नावे",
    outcome:
      "९.१ जास्त लांबीची अपरिचित गाणी, मोठ्या वाक्यांच्या गोष्टी (४ ते ८ वाक्ये) काळजीपूर्वक ऐकतो. त्याबद्दल संभाषण करतो आणि प्रश्न विचारतो.",
    experience: "शिक्षक शब्दपट्ट्यांवरील खेळांची नावे वाचून घेतात.",
    technique: "उपक्रम",
    aids: "शब्दपट्ट्या",
  },
  {
    period: "७",
    subject: "आरोग्य शा.शि.",
    topic: "१६. कवायत संचलन",
    mudda: "कवायत नेतृत्व",
    outcome:
      "C.13.2.2 : वर्गामध्ये उद्भवणाऱ्या विविध परिस्थितीशी जुळवून घेतो आणि समायोजन साधतो, भावनांचे व्यवस्थापन करतो.",
    experience: "शिक्षक विद्यार्थ्यांना वर्ग कवायतींच्या वेळी नेतृत्व करण्यास सांगतात.",
    technique: "विद्यार्थी नेतृत्व",
    aids: "शिट्टी, मैदान",
  },
  {
    period: "८",
    subject: "मराठी",
    topic: "२४. झोक्या रे झोक्या (कविता)",
    mudda: "स्वाध्याय पूर्ण",
    outcome:
      "९.१ जास्त लांबीची अपरिचित गाणी, मोठ्या वाक्यांच्या गोष्टी (४ ते ८ वाक्ये) काळजीपूर्वक ऐकतो. त्याबद्दल संभाषण करतो आणि प्रश्न विचारतो.",
    experience: "शिक्षक विद्यार्थ्यांकडून स्वाध्याय पूर्ण करून घेतात.",
    technique: "कृती, उपक्रम",
    aids: "फलक",
  },
  {
    period: "९",
    subject: "AEP",
    topic: "3.2 Vehicles",
    mudda: "Vehicles - NIPUN practice",
    outcome:
      "9.3.1.1 Engages in conversations, wait for his/her turn to speak and allow other to speak.",
    experience: "Pupils practise 'Vehicles' level-wise using the NIPUN workbook.",
    technique: "Remedial teaching",
    aids: "NIPUN workbook",
  },
];

export function PathTachanLivePreview() {
  // Deterministic initial value for SSR; updates to current local date & Marathi day on mount
  const [dateInfo, setDateInfo] = useState({
    fullDateStr: "शुक्रवार, ०४ डिसेंबर २०२६",
    dayMarathi: "शुक्रवार",
  });

  useEffect(() => {
    setDateInfo(formatMarathiDateInfo(new Date()));
  }, []);

  return (
    <div className="bg-white text-slate-900 p-4 sm:p-6 rounded-xl border border-slate-300 shadow-inner max-w-4xl mx-auto text-[11px] sm:text-xs leading-snug">
      <div className="border-b border-slate-400 pb-2 mb-3">
        <h3 className="text-center text-base sm:text-lg font-black text-slate-900">
          दैनंदिन पाठ टाचण
        </h3>
      </div>

      {/* Header Info Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 border border-slate-400 rounded-md overflow-hidden mb-3 text-center">
        <div className="p-2 border-b sm:border-r border-slate-400">
          <div className="text-[10.5px] font-semibold text-slate-600">दिनांक</div>
          <div className="font-black text-slate-900">{dateInfo.fullDateStr}</div>
        </div>
        <div className="p-2 border-b sm:border-r border-slate-400">
          <div className="text-[10.5px] font-semibold text-slate-600">वार</div>
          <div className="font-black text-slate-900">{dateInfo.dayMarathi}</div>
        </div>
        <div className="p-2 border-b border-slate-400">
          <div className="text-[10.5px] font-semibold text-slate-600">वर्गशिक्षक</div>
          <div className="font-black text-slate-900">श्री. बाळासाहेब रामकिशन केंद्रे</div>
        </div>
        <div className="p-2 border-b sm:border-b-0 sm:border-r border-slate-400">
          <div className="text-[10.5px] font-semibold text-slate-600">शाळा</div>
          <div className="font-black text-slate-900">जि. प. शाळा धोंडेवाडी पेड</div>
        </div>
        <div className="p-2 border-b sm:border-b-0 sm:border-r border-slate-400">
          <div className="text-[10.5px] font-semibold text-slate-600">इयत्ता</div>
          <div className="font-black text-slate-900">पहिली</div>
        </div>
        <div className="p-2">
          <div className="text-[10.5px] font-semibold text-slate-600">सत्र</div>
          <div className="font-black text-slate-900">२०२६-२७</div>
        </div>
      </div>

      {/* Suvichar Pill */}
      <div className="bg-amber-50 border border-amber-300 rounded-md py-1.5 px-3 text-center font-bold text-slate-800 mb-3">
        आजचा सुविचार : &ldquo;मित्र म्हणजे आपण स्वतः निवडलेला भाऊ.&rdquo;
      </div>

      {/* Main Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-slate-800 text-[10px] sm:text-[11px]">
          <thead>
            <tr className="bg-slate-100 font-black text-center">
              <th className="border border-slate-800 px-1.5 py-1.5 w-[9%]">तासिका/विषय</th>
              <th className="border border-slate-800 px-1.5 py-1.5 w-[13%]">पाठ / घटक</th>
              <th className="border border-slate-800 px-1.5 py-1.5 w-[13%]">अध्ययन मुद्दा</th>
              <th className="border border-slate-800 px-1.5 py-1.5 w-[27%]">अध्ययन निष्पत्ती</th>
              <th className="border border-slate-800 px-1.5 py-1.5 w-[20%]">अध्ययन अनुभवाचे स्वरूप</th>
              <th className="border border-slate-800 px-1.5 py-1.5 w-[9%]">साधन तंत्र</th>
              <th className="border border-slate-800 px-1.5 py-1.5 w-[9%]">शैक्षणिक साहित्य</th>
            </tr>
          </thead>
          <tbody>
            {TACHAN_ROWS.map((row) => (
              <tr key={row.period}>
                <td className="border border-slate-800 px-1.5 py-1.5 text-center font-bold">
                  <div>{row.period}</div>
                  <div>{row.subject}</div>
                </td>
                <td className="border border-slate-800 px-1.5 py-1.5 font-semibold">{row.topic}</td>
                <td className="border border-slate-800 px-1.5 py-1.5 font-semibold">{row.mudda}</td>
                <td className="border border-slate-800 px-1.5 py-1.5 font-semibold">{row.outcome}</td>
                <td className="border border-slate-800 px-1.5 py-1.5 font-semibold">{row.experience}</td>
                <td className="border border-slate-800 px-1.5 py-1.5 text-center font-semibold">{row.technique}</td>
                <td className="border border-slate-800 px-1.5 py-1.5 text-center font-semibold">{row.aids}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="mt-4 space-y-5 text-[10.5px] font-bold text-slate-900">
        <div className="flex items-end gap-2">
          <span className="whitespace-nowrap">दिवसभरातील वैशिष्टपूर्ण बाबी:</span>
          <span className="flex-1 border-b border-dotted border-slate-500" />
        </div>
        <div className="flex items-center justify-between pt-2">
          <span>वर्गशिक्षक स्वाक्षरी</span>
          <span>मुख्याध्यापक स्वाक्षरी</span>
        </div>
      </div>
    </div>
  );
}
