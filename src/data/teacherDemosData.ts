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
        caption: "राष्ट्रगीत, राज्यगीत, प्रतिज्ञा, संविधान, प्रार्थना, पंचांग, सुविचार, बातम्या, बोधकथा व पसायदान",
      },
      {
        title: "मासिक परिपाठ (रजिस्टर PDF)",
        pdfUrl: "/demos/special-day/2.pdf",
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
        caption: "समित्यांचे मासिक अहवाल, उपस्थिती व ठराव इतिवृत्त PDF",
      },
    ],
  },
  "mdm-register": {
    moduleId: "mdm-register",
    title: "५. माध्यान्ह भोजन (MDM) — डेमो (९ PDF अहवाल)",
    slides: [
      {
        title: "१. धान्यादी मालाची मागणी पत्रक",
        pdfUrl: "/demos/mdm-register/1.pdf",
        caption: "मासिक धान्यादी मालाची मागणी पत्रक अहवाल PDF",
      },
      {
        title: "२. शालेय पोषण आहार उपयोगिता प्रमाणपत्र व मासिक 'ब' प्रपत्र",
        pdfUrl: "/demos/mdm-register/2.pdf",
        caption: "प्राथमिक व उच्च प्राथमिक उपयोगिता प्रमाणपत्र व मासिक 'ब' प्रपत्र PDF",
      },
      {
        title: "३. दैनंदिन तांदूळ खर्च नोंदवही (भाग १)",
        pdfUrl: "/demos/mdm-register/3.pdf",
        caption: "प्रधानमंत्री पोषण शक्ती निर्माण योजना — दैनंदिन तांदूळ खर्च नोंदवही PDF",
      },
      {
        title: "४. पोषण आहार दैनंदिन नोंदी",
        pdfUrl: "/demos/mdm-register/4.pdf",
        caption: "मासिक पोषण आहार दैनंदिन नोंदी अहवाल PDF",
      },
      {
        title: "५. मासिक तांदूळ अहवाल",
        pdfUrl: "/demos/mdm-register/5.pdf",
        caption: "तांदूळ शिजवून दिल्याचा मासिक अहवाल PDF",
      },
      {
        title: "६. मासिक साठा नोंदवही (प्रपत्र ब)",
        pdfUrl: "/demos/mdm-register/6.pdf",
        caption: "मासिक तांदूळ व धान्यादी मालाचा साठा नोंदवही अहवाल (प्रपत्र ब) PDF",
      },
      {
        title: "७. मासिक तांदूळ शिजवून दिल्याचे बिल",
        pdfUrl: "/demos/mdm-register/7.pdf",
        caption: "मासिक तांदूळ शिजवून दिल्याचे बिल अहवाल PDF",
      },
      {
        title: "८. वार्षिक उपयोगिता प्रमाणपत्र — धान्याची उपयोगिता",
        pdfUrl: "/demos/mdm-register/8.pdf",
        caption: "वार्षिक धान्यादी मालाची उपयोगिता प्रमाणपत्र अहवाल (किलोग्रॅम मध्ये) PDF",
      },
      {
        title: "९. वार्षिक उपयोगिता प्रमाणपत्र — तांदूळ उपयोगिता",
        pdfUrl: "/demos/mdm-register/9.pdf",
        caption: "वार्षिक तांदूळ उपयोगिता प्रमाणपत्र अहवाल (किलोग्रॅम मध्ये) PDF",
      },
    ],
  },
  "sqaf-register": {
    moduleId: "sqaf-register",
    title: "६. SQAAF मूल्यमापन — डेमो (३ PDF अहवाल)",
    slides: [
      {
        title: "१. स्वयं मूल्यांकन व बाह्य मूल्यांकन अहवाल",
        pdfUrl: "/demos/sqaf-register/1.pdf",
        caption: "तक्ता स्वरूपातील संपूर्ण स्वयं व बाह्य मूल्यमापन अहवाल PDF",
      },
      {
        title: "२. शाळा प्रतिसाद अहवाल",
        pdfUrl: "/demos/sqaf-register/2.pdf",
        caption: "मानकानुसार शाळा प्रतिसाद, पुरावे व विश्लेषण अहवाल PDF",
      },
      {
        title: "३. एकत्रित गुण अहवाल",
        pdfUrl: "/demos/sqaf-register/3.pdf",
        caption: "संपूर्ण क्षेत्रनिहाय एकत्रित गुण व श्रेणी अहवाल PDF",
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
        caption: "संपूर्ण सातत्यपूर्ण सर्वंकष मूल्यमापन नोंदवही, तेरीज व निकाल पत्रक PDF",
      },
      {
        title: "२. अध्ययन निष्पतीनिहाय संपादणूक प्रगतीदर्शक नोंदतक्ता",
        pdfUrl: "/demos/cce-result/2.pdf",
        caption: "विद्यार्थीनिहाय व विषयनिहाय अध्ययन निष्पती प्रगती चार्ट PDF",
      },
      {
        title: "३. प्रगती पत्रक (Progress Sheet)",
        pdfUrl: "/demos/cce-result/3.pdf",
        caption: "प्रथम व द्वितीय सत्र श्रेणी, वर्णनात्मक नोंदी व उपस्थितीसह प्रगती पत्रक PDF",
      },
      {
        title: "४. वार्षिक निकाल पत्रक",
        pdfUrl: "/demos/cce-result/4.pdf",
        caption: "संपूर्ण वर्गाचे ३० स्तंभीय वार्षिक निकाल पत्रक व श्रेणी संकलन PDF",
      },
      {
        title: "५. श्रेणीनिहाय निकाल संकलन प्रपत्र",
        pdfUrl: "/demos/cce-result/5.pdf",
        caption: "इयत्ता १ ते ८ चे श्रेणीनिहाय (अ-१ ते इ-२) निकाल संकलन प्रपत्र PDF",
      },
    ],
  },
  "hpc-card": {
    moduleId: "hpc-card",
    title: "८. Holistic Progress Card (HPC) — डेमो (३ स्तरनिहाय PDF)",
    slides: [
      {
        title: "१. पायाभूत स्तर (Foundational Stage — इयत्ता १ व २)",
        pdfUrl: "/demos/hpc-card/1.pdf",
        caption: "NEP 2020 व SCERT अनुसार पायाभूत स्तराचे संपूर्ण समग्र प्रगतिपत्रक (HPC) PDF",
      },
      {
        title: "२. पूर्वतयारी स्तर (Preparatory Stage — इयत्ता ३ ते ५)",
        pdfUrl: "/demos/hpc-card/2.pdf",
        caption: "NEP 2020 व PARAKH अनुसार पूर्वतयारी स्तराचे संपूर्ण समग्र प्रगतिपत्रक (HPC) PDF",
      },
      {
        title: "३. पूर्व माध्यमिक स्तर (Middle Stage — इयत्ता ६ ते ८)",
        pdfUrl: "/demos/hpc-card/3.pdf",
        caption: "NEP 2020 व PARAKH अनुसार पूर्व माध्यमिक स्तराचे संपूर्ण समग्र प्रगतिपत्रक (HPC) PDF",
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
        caption: "इयत्ता १ ते ८ साठी महिनानिहाय व तासिकांच्या विभागणीसह आदर्श वार्षिक नियोजन PDF",
      },
      {
        title: "२. मासिक नियोजन (Monthly Planning PDF)",
        pdfUrl: "/demos/annual-monthly-planning/2.pdf",
        caption: "दिवसनिहाय पाठ, अध्ययन निष्पत्ती, मुद्दे, अनुभव, साधन तंत्रे व साहित्यासह मासिक नियोजन PDF",
      },
      {
        title: "३. प्रश्नपेढी (Question Bank PDF)",
        pdfUrl: "/demos/annual-monthly-planning/3.pdf",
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
        caption: "विषयनिहाय प्रश्नपत्रिका PDF",
      },
    ],
  },
};
