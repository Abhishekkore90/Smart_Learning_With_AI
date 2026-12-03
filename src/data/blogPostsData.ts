export interface BlogPostConfig {
  slug: string;
  title: string;
  description: string;
  h1: string;
  publishedDate: string;
  readTime: string;
  category: string;
  relatedFeatureSlug: string;
  relatedFeatureLabel: string;
  summary: string;
  sections: {
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }[];
}

export const BLOG_POSTS: BlogPostConfig[] = [
  {
    slug: "masik-sabha-itivrutta-kase-lihave",
    title: "मासिक सभा इतिवृत्त कसे लिहावे? नमुना व सोपी पद्धत | SGK Brainova Blog",
    description:
      "शाळेतील मासिक सभा, पालक सभा आणि SMC सभेचे इतिवृत्त (Masik Sabha Itivrutta Sample Marathi) अचूक कसे लिहावे? संपूर्ण मार्गदर्शन व तयार PDF नमुना.",
    h1: "मासिक सभा इतिवृत्त कसे लिहावे? (संपूर्ण मार्गदर्शन व नमुना)",
    publishedDate: "2026-12-01",
    readTime: "४ मिनिटे वाचन",
    category: "शाळा व्यवस्थापन",
    relatedFeatureSlug: "masik-sabha",
    relatedFeatureLabel: "मासिक सभा टॅब पहा",
    summary:
      "जिल्हा परिषद आणि अनुदानित शाळांमध्ये दर महिन्याला शिक्षक सभा, माता-पालक संघ व शालेय व्यवस्थापन समिती (SMC) सभांचे इतिवृत्त लिहावे लागते. अचूक इतिवृत्त कसे लिहावे ते पहा.",
    sections: [
      {
        heading: "मासिक सभेचे इतिवृत्त का महत्त्वाचे असते?",
        paragraphs: [
          "शाळेतील शैक्षणिक गुणवत्ता, शालेय पोषण आहार (MDM), उपस्थिती, भौतिक सुविधा आणि विविध उपक्रमांचे नियोजन करण्यासाठी दर महिन्याला सभा घेतल्या जातात. या सभांमध्ये घेतलेल्या निर्णयांची अधिकृत नोंद म्हणजे 'इतिवृत्त' (Minutes of Meeting).",
          "अनेक शिक्षक Google वर 'मासिक सभा इतिवृत्त नमुना PDF', 'masik sabha itivrutta kase lihave', 'SMC sabha tharav Marathi' असे शोधतात, कारण तपासणीच्या वेळी हे रजिस्टर तपासले जाते.",
        ],
      },
      {
        heading: "इतिवृत्त लिहिताना कोणते मुद्दे असावेत?",
        paragraphs: [
          "एक आदर्श सभेचे इतिवृत्त तयार करताना खालील क्रम पाळणे आवश्यक असते:",
        ],
        bullets: [
          "सभेचा प्रकार, दिनांक, वार, वेळ आणि सभेचे ठिकाण",
          "अध्यक्ष व उपस्थित सदस्यांची नावे व स्वाक्षरी",
          "मागील सभेचे इतिवृत्त वाचून कायम करणे (ठराव क्र. १)",
          "चालू महिन्यातील मुख्य विषय (उदा. विद्यार्थी उपस्थिती, अभ्यासक्रम, MDM, स्वच्छता)",
          "चर्चेअंती घेतलेले ठराव, सूचक व अनुमोदक यांची नावे आणि मुख्याध्यापकांची स्वाक्षरी",
        ],
      },
      {
        heading: "मोबाईलवरून १ मिनिटात मासिक सभा अहवाल कसा बनवावा?",
        paragraphs: [
          "हाताने लिहिण्याऐवजी तुम्ही SGK Brainova ॲपमधील 'मासिक सभा' टॅब वापरून महिनानिहाय तयार विषय आणि ठरावांसह अचूक PDF काही सेकंदांत तयार करू शकता. एकदा शाळेची माहिती भरली की सर्व अहवाल प्रिंट-रेडी मिळतात.",
        ],
      },
    ],
  },
  {
    slug: "sqaaf-128-manake-sampurna-mahiti",
    title: "SQAAF 128 मानके — संपूर्ण माहिती व स्वयंमूल्यमापन कसे करावे? | SGK Brainova Blog",
    description:
      "SQAAF (School Quality Assessment and Assurance Framework) मधील सर्व क्षेत्रे व 128 मानके मराठीत समजून घ्या. शाळा स्वयंमूल्यमापन PDF कसे तयार करावे ते वाचा.",
    h1: "SQAAF १२८ मानके — संपूर्ण माहिती आणि सोपी पद्धत",
    publishedDate: "2026-12-01",
    readTime: "५ मिनिटे वाचन",
    category: "SQAAF & NEP 2020",
    relatedFeatureSlug: "sqaaf",
    relatedFeatureLabel: "SQAAF टॅब पहा",
    summary:
      "राष्ट्रीय शैक्षणिक धोरण (NEP 2020) अंतर्गत प्रत्येक शाळेला SQAAF स्वयंमूल्यमापन करायचे आहे. सर्व क्षेत्रे व मानके सोप्या मराठीत कशी भरावीत ते जाणून घ्या.",
    sections: [
      {
        heading: "SQAAF म्हणजे काय?",
        paragraphs: [
          "SQAAF म्हणजे School Quality Assessment and Assurance Framework (शाळा गुणवत्ता मूल्यांकन आणि आश्वासन आराखडा). शाळेची शैक्षणिक गुणवत्ता, भौतिक सुविधा, समावेशक शिक्षण, प्रशासन आणि समुदाय सहभाग तपासण्यासाठी हा आराखडा तयार करण्यात आला आहे.",
          "इंग्रजीतील तांत्रिक शब्दांमुळे अनेक शिक्षक 'SQAAF 128 standards in Marathi', 'SQAAF self evaluation kase bharave', 'SQAAF Marathi PDF' असे शोधतात.",
        ],
      },
      {
        heading: "SQAAF मधील मुख्य क्षेत्रे (Domains)",
        paragraphs: [
          "SQAAF मध्ये शाळेच्या सर्वांगीण कामकाजाचे मूल्यमापन मुख्यतः खालील क्षेत्रांमध्ये केले जाते:",
        ],
        bullets: [
          "अभ्यासक्रम, अध्यापनशास्त्र आणि मूल्यमापन (Curriculum & Pedagogy)",
          "पायाभूत सुविधा व सुरक्षितता (Infrastructure & Safety)",
          "मानव संसाधन आणि नेतृत्व (Human Resources & Leadership)",
          "समावेशक पद्धती व लिंग समानता (Inclusive Practices)",
          "व्यवस्थापन, प्रशासन आणि लाभार्थी समाधान (Management & Community)",
        ],
      },
      {
        heading: "मराठीत SQAAF अहवाल कसा तयार करावा?",
        paragraphs: [
          "SGK Brainova मधील SQAAF टॅबमध्ये सर्व मानके सोप्या मराठीत समजावून सांगितली आहेत. तुम्ही टप्प्याटप्प्याने माहिती ड्राफ्ट म्हणून सेव्ह करू शकता आणि शेवटी शाळेच्या नावासह संपूर्ण स्वयंमूल्यमापन PDF डाउनलोड करू शकता.",
        ],
      },
    ],
  },
  {
    slug: "cce-nikal-mobile-var-kasa-tayar-karava",
    title: "CCE निकाल मोबाईलवर कसा तयार करावा? प्रगतिपत्रक PDF व HPC Card | SGK Brainova Blog",
    description:
      "इयत्ता 1 ली ते 8 वी चा CCE आकारिक व संकलित निकाल मोबाईलवरून कसा तयार करावा (CCE result kasa tayar karava)? प्रगतिपत्रक PDF व HPC Card ची सोपी पद्धत.",
    h1: "CCE निकाल मोबाईलवर कसा तयार करावा? (प्रगतिपत्रक व HPC)",
    publishedDate: "2026-12-01",
    readTime: "४ मिनिटे वाचन",
    category: "निकाल व मूल्यमापन",
    relatedFeatureSlug: "cce-nikal",
    relatedFeatureLabel: "CCE निकाल टॅब पहा",
    summary:
      "प्रथम व द्वितीय सत्राचा CCE निकाल, श्रेणी, टक्केवारी आणि प्रगतिपत्रक PDF मोबाईलवरून काही मिनिटांत कसे तयार करावे याची सविस्तर माहिती.",
    sections: [
      {
        heading: "हाताने CCE निकाल बनवताना येणाऱ्या अडचणी",
        paragraphs: [
          "इयत्ता १ ली ते ८ वी च्या प्रत्येक विद्यार्थ्याचे आकारिक व संकलित गुण एकत्र करणे, श्रेणी (Grade) काढणे आणि सर्व विषयांची बेरीज करून प्रगतिपत्रक लिहिणे यासाठी खूप वेळ लागतो. एका गुणाची चूक झाली तरी संपूर्ण पत्रक खोडावे लागते.",
        ],
      },
      {
        heading: "मोबाईलवरून CCE निकाल बनवण्याच्या सोप्या पायऱ्या",
        paragraphs: [
          "SGK Brainova ॲप किंवा वेबसाइटवरून तुम्ही घरबसल्या काही मिनिटांत संपूर्ण वर्गाचा निकाल तयार करू शकता:",
        ],
        bullets: [
          "SGK Brainova मध्ये 'CCE निकाल' टॅब उघडून तुमची इयत्ता निवडा.",
          "विद्यार्थ्यांची यादी आणि विषयनिहाय आकारिक व संकलित गुण भरा.",
          "श्रेणी (A1 ते E2), एकूण गुण आणि टक्केवारी आपोआप मोजली जाते.",
          "एक क्लिकमध्ये वैयक्तिक प्रगतिपत्रक PDF आणि एकत्रित निकाल पत्रक डाउनलोड करा.",
        ],
      },
      {
        heading: "दुहेरी फायदा: CCE डेटावरून आपोआप HPC Card तयार!",
        paragraphs: [
          "तुम्ही एकदा CCE निकाल टॅबमध्ये विद्यार्थ्यांची माहिती भरली की, तीच माहिती 'HPC Card' विभागात आपोआप वापरली जाते. त्यामुळे NEP 2020 नुसार Holistic Progress Card बनवण्यासाठी वेगळी मेहनत घ्यावी लागत नाही.",
        ],
      },
    ],
  },
];

export const BLOG_POSTS_BY_SLUG: Record<string, BlogPostConfig> = Object.fromEntries(
  BLOG_POSTS.map((p) => [p.slug, p])
);
