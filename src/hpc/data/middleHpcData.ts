// =========================================================================
// MIDDLE STAGE (पूर्व-माध्यमिक स्तर — इयत्ता ६ वी ते ८ वी)
// Official PARAKH / NCERT HPC Structure & Teacher-Friendly Data
// =========================================================================

export const MIDDLE_4_SCALE_OPTIONS = [
  { value: "yes", label: "हो" },
  { value: "sometimes", label: "कधीकधी" },
  { value: "no", label: "नाही" },
  { value: "not_sure", label: "खात्री नाही" },
] as const;

export const MIDDLE_REFLECTION_SCALE_OPTIONS = [
  { value: "yes", label: "हो" },
  { value: "somewhat", label: "काही प्रमाणात" },
  { value: "no", label: "नाही" },
  { value: "not_sure", label: "खात्री नाही" },
] as const;

// भाग अ (१): आवड (मला यात रस आहे)
export const MIDDLE_INTERESTS_LIST = [
  "वाचन",
  "नृत्य किंवा गायन किंवा वाद्यवादन",
  "क्रीडा किंवा खेळ",
  "सर्जनशील लेखन",
  "बागकाम",
  "योगासने",
  "चित्रकला",
  "हस्तकला",
  "स्वयंपाक",
  "घरातील कामांत सहभाग",
] as const;

// भाग अ (२): माझ्याबद्दल सर्व काही!
export const MIDDLE_ABOUT_ME_PROMPTS = [
  { key: "livesWith", prefix: "मी माझ्या", suffix: "सोबत राहतो/राहते." },
  { key: "livesAt", prefix: "आम्ही", suffix: "येथे राहतो." },
  { key: "responsibleFor", prefix: "मी", suffix: "साठी जबाबदार आहे." },
  { key: "freeTime", prefix: "मोकळा वेळ मी", suffix: "करण्यात घालवतो/घालवते." },
  { key: "canImproveIn", prefix: "मला", suffix: "मध्ये अधिक चांगले करता येईल." },
  { key: "careForOthers", prefix: "मला इतरांची काळजी वाटते. मी ती", suffix: "करून दाखवतो/दाखवते." },
  { key: "proudWhen", prefix: "", suffix: "तेव्हा मला स्वतःचा अभिमान वाटतो." },
] as const;

// भाग अ (४): घरी उपलब्ध साधने
export const MIDDLE_HOME_RESOURCES = [
  { id: "books", label: "पुस्तके व नियतकालिके" },
  { id: "newspaper", label: "वृत्तपत्रे" },
  { id: "toys_sports", label: "खेळणी, खेळ व क्रीडा साहित्य" },
  { id: "phone_computer", label: "फोन व संगणक" },
  { id: "internet", label: "इंटरनेट" },
  { id: "radio", label: "रेडिओ" },
  { id: "broadcast", label: "प्रसारण" },
  { id: "tv", label: "दूरदर्शन (टी.व्ही.)" },
  { id: "cwsn_tools", label: "दिव्यांग विद्यार्थ्यांसाठी साधने" },
] as const;

// भाग अ (४): माझ्या मुलाला समजून घेणे (४ प्रश्न)
export const MIDDLE_PARENT_UNDERSTANDING_QUESTIONS = [
  { id: "q1", text: "१. माझे मूल शाळेत शिकलेल्या नवीन संकल्पनांबाबत शिकण्यास व त्यात सहभागी होण्यास प्रेरित वाटते." },
  { id: "q2", text: "२. माझे मूल घरी असे वेळापत्रक पाळते ज्यात अभ्यासक्रम व इतर उपक्रम, सामाजिक संपर्क आणि स्क्रीन टाइम यांचा समावेश असतो." },
  { id: "q3", text: "३. माझ्या मुलाला इयत्तेच्या स्तरावरील अभ्यासक्रम कठीण वाटतो व त्याला अतिरिक्त साहाय्याची गरज आहे." },
  { id: "q4", text: "४. माझे मूल इयत्तेनुसार चांगली प्रगती करत आहे." },
] as const;

// भाग अ (४): शाळेत माझ्या मुलाला यामध्ये साहाय्याची गरज आहे
export const MIDDLE_PARENT_HELP_AREAS = [
  { id: "languages", label: "भाषा (R1, R2, R3)" },
  { id: "math", label: "गणित" },
  { id: "science", label: "विज्ञान" },
  { id: "social_science", label: "समाजशास्त्र" },
  { id: "confidence", label: "आत्मविश्वास व स्वावलंबन वाढवणे" },
  { id: "social_skills", label: "सामाजिक कौशल्ये व संघर्ष निराकरण विकसित करणे" },
  { id: "emotions", label: "राग यांसारख्या कठीण भावना हाताळणे" },
  { id: "time_management", label: "वेळेचे व्यवस्थापन यांसारखी प्रभावी अभ्यास कौशल्ये विकसित करणे" },
  { id: "digital_literacy", label: "कौशल्य मार्गदर्शन / डिजिटल साक्षरता" },
] as const;

// भाग ब: उपक्रमाचा दृष्टिकोन (९ पर्याय)
export const MIDDLE_ACTIVITY_APPROACHES = [
  "कला-एकात्मिक",
  "क्रीडा-एकात्मिक",
  "खेळणी-आधारित",
  "तंत्रज्ञान-एकात्मिक",
  "कौशल्य-आधारित अध्ययन",
  "अनुभवात्मक अध्ययन",
  "आंतरविषयक संकल्पना-एकात्मिक",
  "भारतीय ज्ञान प्रणाली-एकात्मिक",
] as const;

// विषयनिहाय मूल्यमापन रुब्रिक उपसर्ग
export const MIDDLE_SUBJECT_RUBRIC_PREFIX: Record<string, string> = {
  mid_r1: "साहित्यिक",
  mid_r2: "साहित्यिक",
  mid_r3: "साहित्यिक",
  mid_math: "गणितीय",
  mid_science: "वैज्ञानिक",
  mid_social_science: "सामाजिक",
  mid_arts: "सौंदर्यविषयक",
  mid_pe: "",
  mid_vocational: "",
};

// भाग ब: विद्यार्थ्याचे स्वयं-चिंतन (३ प्रश्न)
export const MIDDLE_SELF_REFLECTION_QUESTIONS = [
  { id: "q1", text: "मला माझा व माझ्या प्रयत्नांचा अभिमान वाटतो." },
  { id: "q2", text: "या उपक्रमातून मी जे शिकलो/शिकले ते प्रत्यक्ष जीवनातील प्रसंगांत वापरू शकेन." },
  { id: "q3", text: "या उपक्रमात समाविष्ट संकल्पनांबद्दल अधिक शिकण्यासाठी मी प्रेरित आहे." },
] as const;

// भाग ब: माझे प्रगती कोष्टक (१८ विधाने — ३ क्षमता x ६ विधाने)
export const MIDDLE_SELF_PROGRESS_GRID = {
  awareness: [
    { id: "aw1", text: "मला काहीतरी नवीन शिकता आले." },
    { id: "aw2", text: "मी उपक्रमाच्या प्रत्येक तपशिलाकडे लक्ष दिले." },
    { id: "aw3", text: "मला माझ्या भावना समजून घेऊन व्यक्त करता आल्या." },
    { id: "aw4", text: "अडचणीच्या वेळी मला स्वतःला व माझ्या सहाध्यायाला प्रेरित करता आले." },
    { id: "aw5", text: "उपक्रमादरम्यान नवीन गोष्टी शोधण्याची व शिकण्याची मला उत्सुकता होती." },
    { id: "aw6", text: "मला 'चौकटीबाहेरचे' उपाय सुचवता आले." },
  ],
  sensitivity: [
    { id: "se1", text: "मला उपक्रम समजला." },
    { id: "se2", text: "मला उपक्रमावर लक्ष केंद्रित करून त्यात गुंतता आले." },
    { id: "se3", text: "मला माझ्या सहाध्यायाच्या भावना समजल्या." },
    { id: "se4", text: "मला माझ्या सहाध्यायांकडून व शिक्षकांकडून साहाय्य मागता व घेता आले." },
    { id: "se5", text: "उपक्रम करण्याचे नवीन मार्ग मला सुचले." },
    { id: "se6", text: "उपक्रम करताना मला माझी सर्जनशीलता व्यक्त करता आली." },
  ],
  creativity: [
    { id: "cr1", text: "मला सूचनांचे पालन करता आले." },
    { id: "cr2", text: "मला उपक्रमात उद्देश व अर्थ सापडला." },
    { id: "cr3", text: "मला वैयक्तिकरीत्या किंवा गटाचा सदस्य म्हणून योगदान देता आले." },
    { id: "cr4", text: "मला काही प्रकारे इतरांना मदत करता आली." },
    { id: "cr5", text: "मला नवनवीन कल्पना निर्माण करता आल्या." },
    { id: "cr6", text: "मला मोजूनमापून जोखीम घेता आली." },
  ],
} as const;

// भाग ब: सहाध्यायी अभिप्राय (२ प्रश्न + १८ कोष्टक विधाने)
export const MIDDLE_PEER_QUESTIONS = [
  { id: "q1", text: "उपक्रमादरम्यान माझा सहाध्यायी गुंतलेला व प्रेरित होता." },
  { id: "q2", text: "उपक्रमादरम्यान माझ्या सहाध्यायाने आपले विचार व कल्पना प्रभावीपणे मांडल्या." },
] as const;

export const MIDDLE_PEER_PROGRESS_GRID = {
  awareness: [
    { id: "paw1", text: "माझ्या सहाध्यायाला काहीतरी नवीन शिकता आले." },
    { id: "paw2", text: "माझा सहाध्यायी उपक्रमाच्या प्रत्येक तपशिलाकडे लक्ष देत होता." },
    { id: "paw3", text: "माझा सहाध्यायी आपल्या भावना चांगल्या प्रकारे व्यक्त करू शकतो/शकते." },
    { id: "paw4", text: "माझा सहाध्यायी संपूर्ण उपक्रमात प्रेरित होता." },
    { id: "paw5", text: "माझा सहाध्यायी नवीन गोष्टी शिकण्यास उत्सुक होता." },
    { id: "paw6", text: "माझा सहाध्यायी 'चौकटीबाहेरचे' उपाय सुचवू शकला." },
  ],
  sensitivity: [
    { id: "pse1", text: "माझ्या सहाध्यायाला उपक्रम समजला." },
    { id: "pse2", text: "माझा सहाध्यायी उपक्रमावर लक्ष केंद्रित करू शकला." },
    { id: "pse3", text: "माझा सहाध्यायी माझ्या भावना चांगल्या प्रकारे समजून घेऊ शकतो/शकते." },
    { id: "pse4", text: "माझा सहाध्यायी माझ्याकडून किंवा शिक्षकांकडून मदत/साहाय्य मागू शकला." },
    { id: "pse5", text: "माझ्या सहाध्यायाला उपक्रम करण्याचे नवीन मार्ग सुचले." },
    { id: "pse6", text: "उपक्रमादरम्यान माझा सहाध्यायी आपली सर्जनशीलता व्यक्त करू शकला." },
  ],
  creativity: [
    { id: "pcr1", text: "माझ्या सहाध्यायाने सूचनांचे पालन केले." },
    { id: "pcr2", text: "माझ्या सहाध्यायाला हा उपक्रम अर्थपूर्ण वाटला." },
    { id: "pcr3", text: "माझ्या सहाध्यायाने उपक्रमाच्या यशात योगदान दिले." },
    { id: "pcr4", text: "माझा सहाध्यायी काही प्रकारे इतरांना मदत करू शकला." },
    { id: "pcr5", text: "माझा सहाध्यायी नवनवीन कल्पना निर्माण करू शकला." },
    { id: "pcr6", text: "माझा सहाध्यायी मोजूनमापून जोखीम घेऊ शकला." },
  ],
} as const;

// गुणांकन सूची: 0,1,2 -> प्रारंभिक | 3,4 -> प्रवीण | 5,6 -> प्रगत
export function computeLevelFromCount(count: number): "beginner" | "proficient" | "advanced" {
  if (count >= 5) return "advanced";
  if (count >= 3) return "proficient";
  return "beginner";
}

// भाग ब: शिक्षकांचा अभिप्राय — बलस्थाने व यशातील अडथळे
export const MIDDLE_TEACHER_STRENGTHS = [
  "सूचनांचे पालन",
  "सहकार्य",
  "स्वतंत्र काम",
  "जबाबदारी",
  "संवाद",
  "सर्जनशीलता",
  "उपायकेंद्री विचार",
  "सहानुभूती",
  "एकाग्रता",
  "संघटन व प्राधान्यक्रम",
] as const;

export const MIDDLE_TEACHER_BARRIERS = [
  "लक्ष न देणे",
  "सोबत्यांचा दबाव",
  "प्रेरणेचा अभाव",
  "अस्पष्ट ध्येये",
  "तयारीचा अभाव",
  "कौटुंबिक समस्या",
  "वर्गातील अयोग्य वर्तन",
  "गंभीर आजार किंवा दुखापत",
  "काहीही नाही",
] as const;

// पान ५१-५२: HPC द्वारे मिळवलेले श्रेयांक (Academic Credits)
export const MIDDLE_CLASS_CREDIT_CONFIG: Record<
  string,
  { labelMarathi: string; totalCredits: number; hpc70Credits: number; ncrfLevel: number; totalCreditPoints: number; hpc70CreditPoints: number }
> = {
  "6th": {
    labelMarathi: "इयत्ता ६ वी",
    totalCredits: 40,
    hpc70Credits: 28,
    ncrfLevel: 1.33,
    totalCreditPoints: 53,
    hpc70CreditPoints: 37,
  },
  "7th": {
    labelMarathi: "इयत्ता ७ वी",
    totalCredits: 40,
    hpc70Credits: 28,
    ncrfLevel: 1.67,
    totalCreditPoints: 67,
    hpc70CreditPoints: 47,
  },
  "8th": {
    labelMarathi: "इयत्ता ८ वी",
    totalCredits: 40,
    hpc70Credits: 28,
    ncrfLevel: 2.0,
    totalCreditPoints: 80,
    hpc70CreditPoints: 56,
  },
};

export const MIDDLE_CREDIT_SUBJECT_ROWS = [
  { id: "mid_r1", label: "भाषा शिक्षण (R1)", credits70: 1.51 },
  { id: "mid_r2", label: "भाषा शिक्षण (R2)", credits70: 1.63 },
  { id: "mid_r3", label: "भाषा शिक्षण (R3)", credits70: 1.75 },
  { id: "mid_math", label: "गणित शिक्षण", credits70: 2.68 },
  { id: "mid_science", label: "विज्ञान शिक्षण", credits70: 3.73 },
  { id: "mid_social_science", label: "समाजशास्त्र शिक्षण", credits70: 3.73 },
  { id: "mid_arts", label: "कला शिक्षण", credits70: 2.33 },
  { id: "mid_pe", label: "शारीरिक शिक्षण व कल्याण", credits70: 2.33 },
  { id: "mid_vocational", label: "कौशल्य शिक्षण", credits70: 2.56 },
] as const;
