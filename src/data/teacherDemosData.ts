export interface ModuleDemoSlide {
  title: string;
  pdfUrl?: string;
  imageUrl?: string;
  imageUrls?: string[];
  caption?: string;
}

export interface ModuleDemoConfig {
  moduleId: string;
  title: string;
  slides: ModuleDemoSlide[];
}

export const TEACHER_MODULE_DEMOS: Record<string, ModuleDemoConfig> = {
  timetable: {
    moduleId: "timetable",
    title: "१. वेळापत्रक (Timetable) — डेमो",
    slides: [
      {
        title: "वेळापत्रक विभाग (Class 1st PDF)",
        pdfUrl: "/demos/timetable/1.pdf",
        imageUrl: "/demos/timetable/1.png",
        caption: "इयत्ता १ ते ८ चे वर्गनिहाय दैनिक व साप्ताहिक वेळापत्रक PDF",
      },
    ],
  },
  templates: {
    moduleId: "templates",
    title: "२. टेम्पलेट (Templates) — डेमो",
    slides: [
      {
        title: "आकर्षक शुभेच्छा व सण टेम्पलेट्स",
        imageUrl: "/demos/templates/1.png",
        caption: "विद्यार्थ्यांच्या नावासह व फोटोसह तयार टेम्पलेट्स",
      },
    ],
  },
  "special-day": {
    moduleId: "special-day",
    title: "३. परिपाठ (Paripath) — डेमो",
    slides: [
      {
        title: "दैनिक परिपाठ (Daily Paripath PDF)",
        pdfUrl: "/demos/special-day/1.pdf",
        imageUrl: "/demos/special-day/1.png",
        caption: "राष्ट्रगीत, राज्यगीत, प्रतिज्ञा, संविधान, प्रार्थना, पंचांग, सुविचार, बातम्या, बोधकथा व पसायदान",
      },
      {
        title: "मासिक परिपाठ (रजिस्टर PDF)",
        pdfUrl: "/demos/special-day/2.pdf",
        imageUrl: "/demos/special-day/2.png",
        caption: "संपूर्ण महिन्याचे एकत्रित मासिक परिपाठ रजिस्टर (दिनांक १ ते ३१)",
      },
    ],
  },
  "meeting-register": {
    moduleId: "meeting-register",
    title: "४. मासिक सभा (Monthly Meeting) — डेमो",
    slides: [
      {
        title: "शाळा व्यवस्थापन समिती (SMC) इतिवृत्त PDF",
        pdfUrl: "/demos/meeting-register/1.pdf",
        imageUrl: "/demos/meeting-register/1.png",
        caption: "समित्यांचे मासिक अहवाल, उपस्थिती व ठराव इतिवृत्त PDF",
      },
    ],
  },
  "mdm-register": {
    moduleId: "mdm-register",
    title: "५. माध्यान्ह भोजन (MDM) — डेमो",
    slides: [
      {
        title: "१. दैनंदिन तांदूळ खर्च नोंदवही (भाग १)",
        imageUrls: ["/demos/mdm-register/1a.png", "/demos/mdm-register/1b.png"],
        caption: "प्रधानमंत्री पोषण शक्ती निर्माण योजना — दैनंदिन तांदूळ खर्च नोंदवही (संपूर्ण ३० दिवस व स्वाक्षरी)",
      },
      {
        title: "२. मासिक साठा नोंदवही (प्रपत्र ब)",
        imageUrls: ["/demos/mdm-register/2a.png", "/demos/mdm-register/2b.png"],
        caption: "मासिक तांदूळ व धान्यादी मालाचा साठा नोंदवही अहवाल (प्रपत्र ब)",
      },
    ],
  },
  "sqaf-register": {
    moduleId: "sqaf-register",
    title: "६. SQAAF मूल्यमापन — डेमो",
    slides: [
      {
        title: "SQAAF स्वयं व बाह्य मूल्यमापन अहवाल PDF",
        pdfUrl: "/demos/sqaf-register/1.pdf",
        imageUrl: "/demos/sqaf-register/1.png",
        caption: "मानकानुसार प्रतिसाद, पुरावे व शाळा श्रेणी अहवाल PDF",
      },
    ],
  },
  "cce-result": {
    moduleId: "cce-result",
    title: "७. CCE निकाल — डेमो (५ PDF अहवाल)",
    slides: [
      {
        title: "१. CCE मूल्यांकन नोंदवही",
        pdfUrl: "/demos/cce-result/1.pdf",
        imageUrl: "/demos/cce-result/1.png",
        caption: "संपूर्ण सातत्यपूर्ण सर्वंकष मूल्यमापन नोंदवही, तेरीज व निकाल पत्रक PDF",
      },
      {
        title: "२. अध्ययन निष्पतीनिहाय संपादणूक प्रगतीदर्शक नोंदतक्ता",
        pdfUrl: "/demos/cce-result/2.pdf",
        imageUrl: "/demos/cce-result/2.png",
        caption: "विद्यार्थीनिहाय व विषयनिहाय अध्ययन निष्पती प्रगती चार्ट PDF",
      },
      {
        title: "३. प्रगती पत्रक (Progress Sheet)",
        pdfUrl: "/demos/cce-result/3.pdf",
        imageUrl: "/demos/cce-result/3.png",
        caption: "प्रथम व द्वितीय सत्र श्रेणी, वर्णनात्मक नोंदी व उपस्थितीसह प्रगती पत्रक PDF",
      },
      {
        title: "४. वार्षिक निकाल पत्रक",
        pdfUrl: "/demos/cce-result/4.pdf",
        imageUrl: "/demos/cce-result/4.png",
        caption: "संपूर्ण वर्गाचे ३० स्तंभीय वार्षिक निकाल पत्रक व श्रेणी संकलन PDF",
      },
      {
        title: "५. श्रेणीनिहाय निकाल संकलन प्रपत्र",
        pdfUrl: "/demos/cce-result/5.pdf",
        imageUrl: "/demos/cce-result/5.png",
        caption: "इयत्ता १ ते ८ चे श्रेणीनिहाय (अ-१ ते इ-२) निकाल संकलन प्रपत्र PDF",
      },
    ],
  },
  "hpc-card": {
    moduleId: "hpc-card",
    title: "८. Holistic Progress Card (HPC) — डेमो",
    slides: [
      {
        title: "समग्र प्रगतिपत्रक (HPC) संपूर्ण PDF",
        pdfUrl: "/demos/hpc-card/1.pdf",
        imageUrl: "/demos/hpc-card/1.png",
        caption: "पायाभूत, पूर्वतयारी व पूर्व-माध्यमिक स्तराचे संपूर्ण HPC कार्ड PDF",
      },
    ],
  },
  "stats-teacher": {
    moduleId: "stats-teacher",
    title: "९. शिक्षक संचिका — डेमो",
    slides: [
      {
        title: "शिक्षक संचिका PDF",
        pdfUrl: "/demos/stats-teacher/1.pdf",
        imageUrl: "/demos/stats-teacher/1.png",
        caption: "शिक्षकांची संपूर्ण सेवा व वैयक्तिक माहिती संचिका PDF",
      },
    ],
  },
  "annual-monthly-planning": {
    moduleId: "annual-monthly-planning",
    title: "१०. वार्षिक नियोजन, मासिक नियोजन व प्रश्नपेढी — डेमो",
    slides: [
      {
        title: "१. वार्षिक नियोजन (Annual Planning PDF)",
        pdfUrl: "/demos/annual-monthly-planning/1.pdf",
        imageUrl: "/demos/annual-monthly-planning/1.png",
        caption: "इयत्ता १ ते ८ साठी महिनानिहाय व तासिकांच्या विभागणीसह आदर्श वार्षिक नियोजन PDF",
      },
      {
        title: "२. मासिक नियोजन (Monthly Planning PDF)",
        pdfUrl: "/demos/annual-monthly-planning/2.pdf",
        imageUrl: "/demos/annual-monthly-planning/2.png",
        caption: "दिवसनिहाय पाठ, अध्ययन निष्पत्ती, मुद्दे, अनुभव, साधन तंत्रे व साहित्यासह मासिक नियोजन PDF",
      },
      {
        title: "३. प्रश्नपेढी (Question Bank PDF)",
        pdfUrl: "/demos/annual-monthly-planning/3.pdf",
        imageUrl: "/demos/annual-monthly-planning/3.png",
        caption: "अध्ययन निष्पत्ती व सर्व पाठांच्या प्रश्नांसह संपूर्ण प्रश्नपेढी PDF",
      },
    ],
  },
  "teaching-record": {
    moduleId: "teaching-record",
    title: "११. टाचणवही (Teaching Diary) — डेमो",
    slides: [
      {
        title: "दैनंदिन पाठ टाचण PDF",
        pdfUrl: "/demos/teaching-record/1.pdf",
        imageUrl: "/demos/teaching-record/1.png",
        caption: "तारीखनिहाय व तासिकानिहाय भरलेले दैनंदिन पाठ टाचण PDF",
      },
    ],
  },
  "stats-student": {
    moduleId: "stats-student",
    title: "१२. विद्यार्थी संचिका — डेमो",
    slides: [
      {
        title: "विद्यार्थी संचिका PDF",
        pdfUrl: "/demos/stats-student/1.pdf",
        imageUrl: "/demos/stats-student/1.png",
        caption: "विद्यार्थ्यांची वैयक्तिक व शैक्षणिक माहिती संचिका PDF",
      },
    ],
  },
  homework: {
    moduleId: "homework",
    title: "१३. घरचा अभ्यास (Daily Homework) — डेमो",
    slides: [
      {
        title: "विषयनिहाय दैनंदिन गृहपाठ PDF",
        pdfUrl: "/demos/homework/1.pdf",
        imageUrl: "/demos/homework/1.png",
        caption: "इयत्ता १ ते ८ साठी विषयनिहाय गृहपाठ PDF",
      },
    ],
  },
  "question-paper": {
    moduleId: "question-paper",
    title: "१४. प्रश्नपत्रिका (Question Paper) — डेमो",
    slides: [
      {
        title: "घटक चाचणी व सत्र परीक्षा प्रश्नपत्रिका PDF",
        pdfUrl: "/demos/question-paper/1.pdf",
        imageUrl: "/demos/question-paper/1.png",
        caption: "विषयनिहाय प्रश्नपत्रिका PDF",
      },
    ],
  },
};
