export type HpcStageId = "foundational" | "preparatory" | "middle";

export interface HpcStageInfo {
  id: HpcStageId;
  partNumber: number;
  partLabelMarathi: string;
  partLabelEnglish: string;
  titleMarathi: string;
  titleEnglish: string;
  classesLabelMarathi: string;
  classesLabelEnglish: string;
  classIds: string[];
  ageGroupMarathi: string;
  descriptionMarathi: string;
}

export interface HpcCurricularGoal {
  id: string; // e.g. "CG-1", "MCG-1", "R1CG-1"
  code: string;
  titleMarathi: string;
  titleEnglish?: string;
  stageId: HpcStageId;
  areaOrSubjectId: string; // "physical", "socio_emotional", "cognitive", "language", "arts", "habits", or subject id
}

export interface HpcCompetency {
  id: string; // e.g. "C-2.5", "C-4.1"
  code: string;
  titleMarathi: string;
  titleEnglish?: string;
  goalId: string;
  stageId: HpcStageId;
  applicableClassIds: string[];
  applicableSession?: "session1" | "session2" | "both";
  learningOutcomes?: string[]; // अध्ययन निष्पत्ती
}

export interface HpcRubricDescriptor {
  dimension: "awareness" | "sensitivity" | "creativity";
  dimensionLabelMarathi: string;
  levels: {
    levelKey: "beginner" | "proficient" | "advanced"; // Foundational: प्रवाह/पर्वत/आकाश; Prep & Middle: प्रारंभिक/प्रवीण/प्रगत
    labelMarathi: string;
    descriptionMarathi: string;
  }[];
}

// Student Personal Profile (Part A - Me and My Surroundings / Personal Development)
export interface HpcStudentProfile {
  studentId: string;
  academicYear: string;
  stageId: HpcStageId;
  classId: string;
  division?: string;
  
  // Part A(1) - School & Teacher Info
  schoolName?: string;
  schoolAddress?: string; // शाळेचा पत्ता
  villageOrWard?: string; // गाव/वॉर्ड
  brc?: string; // गट साधन केंद्र (BRC)
  crc?: string; // समूह साधन केंद्र (CRC)
  udiseNumber?: string;
  pincode?: string; // पिन कोड
  cluster?: string; // केंद्र
  taluka?: string; // तालुका
  district?: string; // जिल्हा
  state?: string; // राज्य
  headmasterName?: string; // मुख्याध्यापक
  teacherName?: string; // वर्गशिक्षक
  teacherPhone?: string; // वर्गशिक्षक मोबाईल
  teacherIdNumber?: string; // अंगणवाडी सेविका / शिक्षक आय.डी. / शिक्षक संकेतांक

  // Part A(1) - Student & Parent Details
  fullName?: string;
  englishName?: string; // विद्यार्थ्याचे नाव (इंग्रजी)
  rollNo?: string;
  grNo?: string; // जन. रजि. नं. (GR No)
  gender?: string;
  dob?: string;
  bloodGroup?: string;
  caste?: string;
  category?: string;
  saralId?: string;
  aadhaar?: string;
  aparId?: string;
  penNo?: string; // Student PEN (पेन क्रमांक)
  udidNo?: string; // UDID (दिव्यांग युडीआयडी)
  regNo?: string; // नोंदणी क्रमांक (Reg. No)

  // Part A - Physical Measurements (उंची व वजन सर्व सत्रे)
  term1Height?: string; // सत्र १ उंची (सें.मी.)
  term1Weight?: string; // सत्र १ वजन (कि.ग्रॅ.)
  term2Height?: string; // सत्र २ उंची (सें.मी.)
  term2Weight?: string; // सत्र २ वजन (कि.ग्रॅ.)

  // Part A - Social & Category Information (सामाजिक व वैयक्तिक माहिती)
  religion?: string; // धर्म
  minority?: string; // अल्पसंख्याक (होय / नाही)
  cwsn?: string; // दिव्यांग (होय / नाही)
  bpl?: string; // दारिद्र्यरेषेखालील (होय / नाही)
  birthPlace?: string; // जन्मगाव / ठिकाण
  studentTaluka?: string; // तालुका
  studentDistrict?: string; // जिल्हा

  // Part A - Family & Contact Details (कुटुंब व संपर्क माहिती)
  motherName?: string;
  motherEducation?: string;
  motherOccupation?: string;
  fatherName?: string;
  fatherEducation?: string;
  fatherOccupation?: string;
  guardianName?: string;
  guardianRelation?: string;
  siblingCount?: string;
  siblingAge?: string;
  addressLine1?: string;
  addressLine2?: string;
  fatherPhone?: string;
  motherPhone?: string;
  areaType?: string; // ग्रामीण / शहरी
  motherTongue?: string; // मातृभाषा
  mediumOfInstruction?: string; // शिक्षणाचे माध्यम

  // Part A - Bank Account Details (बँक खाते माहिती)
  bankName?: string;
  bankAccountNo?: string;
  bankIfscCode?: string;

  parentName?: string;
  parentPhone?: string;
  parentOccupation?: string;
  parentEducation?: string;

  // Part A(2) - Attendance Record (महिनानिहाय उपस्थिती)
  monthlyAttendance?: Record<string, number>;
  monthlyWorkingDays?: Record<string, number>;
  attendanceReason1?: string; // उपस्थिती कमी असल्यास कारण १ (HPC पान २)
  attendanceReason2?: string; // उपस्थिती कमी असल्यास कारण २ (HPC पान २)
  
  // Part A(2) - Basic personal details (मी व माझा परिसर)
  photoUrl?: string;
  age?: string;
  birthday?: string;
  homeAddress?: string;
  familyDescription?: string;
  ambition?: string; // मोठे होऊन मला व्हायचे आहे
  friends?: string[]; // हे माझे मित्र/मैत्रिणी आहेत
  bestFriend1?: string; // जवळचा मित्र/मैत्रीण १
  bestFriend2?: string; // जवळचा मित्र/मैत्रीण २
  bestFriend3?: string; // जवळचा मित्र/मैत्रीण ३
  
  // Favorites (माझा आवडता)
  favoriteColor?: string; // रंग
  favoriteFlower?: string; // फूल
  favoriteFood?: string; // अन्नपदार्थ
  favoriteGame?: string; // खेळ
  favoriteAnimal?: string; // प्राणी
  favoriteSubject?: string; // विषय
  
  // Hobbies / Interests (माझी आवड आहे - checkboxes)
  hobbies?: string[]; // "वाचन", "नृत्य", "गायन", "वादन", "क्रीडा किंवा खेळ", "सर्जनशील लेखन", "बागकाम", "योगाभ्यास", "कला", "हस्तकला", "पाककला", "इतर"
  otherHobby?: string;
  
  // Household chores with family
  regularHomeChores?: string; // इतर व्यक्तींसोबत घरातील खालील कामे नियमित करतो/करते
  
  // Self reflection
  studentSelfReflection?: string; // विद्यार्थी स्वतःच्या प्रगतीविषयी नोंदी
  parentCollaborationNotes?: string; // पालक-शिक्षक सहयोग

  // Preparatory Stage (पूर्वतयारी स्तर) Part A(2) - माझ्याबद्दलच्या गोष्टी
  familyPhotoUrl?: string; // माझे कुटुंब (फोटो/चित्र)
  goodAt?: string; // मला हे चांगले जमते...
  notGoodAt?: string; // मला हे फारसे जमत नाही...
  skillToImprove?: string; // मला हे कौशल्य सुधारायचे आहे...
  whatILike?: string; // मला हे आवडते...
  whatIDislike?: string; // मला हे आवडत नाही...
  favoriteFestival?: string; // आवडता सण-उत्सव
  roleModel?: string; // माझा आदर्श (मला प्रेरणा देणारी एक व्यक्ती)
  threeThingsToLearn?: string[]; // या शैक्षणिक वर्षात मला शिकायच्या तीन गोष्टी

  // Preparatory Stage Part A(3) - मला शाळेत कसे वाटते ? (७ विधाने)
  schoolFeelings?: Record<string, "yes" | "sometimes" | "no" | "not_sure" | "">;

  // Preparatory Stage - सहाध्यायी अभिप्राय (सहाध्यायी १ व २)
  peerFeedback1?: {
    myName?: string;
    friendName?: string;
    answers?: Record<string, "yes" | "sometimes" | "no" | "not_sure" | "">;
  };
  peerFeedback2?: {
    myName?: string;
    friendName?: string;
    answers?: Record<string, "yes" | "sometimes" | "no" | "not_sure" | "">;
  };

  // Preparatory Stage - तुमचे मूल महत्त्वाचे आहे ! (पालक अभिप्राय - भाग अ)
  homeResources?: string[]; // घरी उपलब्ध असलेली साधने
  homeResourcesOther?: string; // इतर काही (कृपया नमूद करा)
  parentChildQuestions?: Record<string, "yes" | "sometimes" | "no" | "not_sure" | "">; // ११ विधाने
  childNeedsHelpIn?: string[]; // माझ्या मुलाला यामध्ये साहाय्याची गरज आहे...
  childNeedsHelpOther?: string; // इतर विषय क्षेत्रे (नमूद करा)

  // Middle Stage (पूर्व-माध्यमिक स्तर - इयत्ता ६ ते ८) Part A Extensions
  middleAboutMe?: {
    livesWith?: string;
    livesAt?: string;
    responsibleFor?: string;
    freeTime?: string;
    canImproveIn?: string;
    careForOthers?: string;
    proudWhen?: string;
  };
  middleGoals?: {
    academicGoal?: string;
    academicWhy?: string;
    academicSteps?: string[];
    personalGoal?: string;
    personalWhy?: string;
    personalSteps?: string[];
  };
  middleLearning?: {
    inSchool?: string[];
    outOfSchool?: string[];
    helpWanted?: string;
    teachersShouldKnow?: string;
  };
  middleAmbition?: {
    ambition?: string;
    skills5?: string;
    waysToAchieve?: string;
    habits?: string;
    focusSubjects?: string;
    guidePerson?: string;
    howPersonHelps?: string;
    willLearnNew?: string;
    howIWillFeel?: string;
    howParentsWillFeel?: string;
  };
  middleParentDetails?: {
    understanding?: Record<string, string>;
    helpAreas?: string[];
    helpAreasOther?: string;
    homeSupportPlan?: string;
  };
  
  updatedAt?: string;
}

// 360-Degree Assessment Feedback
export interface Hpc360Assessment {
  selfAssessment: {
    likedActivity?: "yes" | "no" | "dont_know" | string; // मला हे काम करायला आवडले (होय / नाही / माहीत नाही)
    feltEasy?: "yes" | "no" | "dont_know" | string; // मला हे काम सोपे वाटले
    neededHelpFrom?: string[]; // वर्गमित्र, शिक्षक, पुस्तक, संगणक, यापैकी नाही
    customRemark?: string;
  };
  peerAssessment: {
    peerLiked?: "yes" | "no" | "dont_know" | string; // माझ्या मित्राला हे काम करायला आवडले
    peerFeltEasy?: "yes" | "no" | "dont_know" | string; // माझ्या मित्राला हे काम सोपे वाटले
    peerNeededHelpFrom?: string[];
    peerRemarks?: string;
  };
  parentFeedback: {
    learningResourcesAtHome?: string[]; // पुस्तके/मासिके, वृत्तपत्र, खेळणी/खेळ, फोन/संगणक, इंटरनेट (आंतरजाल)
    parentObservations?: string;
    parentExpectations?: string;
  };
  teacherRemarks: {
    observation: string;
    guidanceSuggestion?: string;
    level?: "nirjhar" | "parvat" | "aakash" | string;
  };
}

// Single area / subject assessment record
export interface HpcAreaAssessment {
  areaOrSubjectId: string;
  areaOrSubjectNameMarathi: string;
  selectedGoalIds: string[];
  selectedCompetencyIds: string[];
  
  // Activities & Questions
  activity1Title?: string;
  activity1Description?: string;
  activity1Outcome?: string; // निष्पत्ती
  activity2Title?: string;
  activity2Description?: string;
  activity2Outcome?: string; // निष्पत्ती
  
  // Selected Learning Outcomes (अध्ययन निष्पत्ती)
  selectedLearningOutcomes?: string[];
  learningOutcomeNotes?: string;
  
  assessmentQuestions?: string[];
  assessmentEvidence?: string;
  
  // Performance Rubric Level Selections
  awarenessLevel: "beginner" | "proficient" | "advanced" | ""; // जाणीवजागृती
  sensitivityLevel: "beginner" | "proficient" | "advanced" | ""; // संवेदनशीलता
  creativityLevel: "beginner" | "proficient" | "advanced" | ""; // सर्जनशीलता
  
  // Independent level selections for each and every rubric dimension / aspect
  rubricLevels?: Record<string, "beginner" | "proficient" | "advanced" | "">;
  rubricTexts?: Record<string, string>;
  savedRubrics?: Array<{
    id?: string;
    dimension: string;
    beginner: string;
    proficient: string;
    advanced: string;
  }>;
  
  // Optional custom text for dimensions if edited
  awarenessText?: string;
  sensitivityText?: string;
  creativityText?: string;
  
  // 360 Assessment
  threeSixty: Hpc360Assessment;

  // Preparatory Stage (पूर्वतयारी स्तर) Part B Extensions
  artSubDomain?: string; // कला शिक्षण: दृश्यकला (VA) / रंगभूमी (T) / संगीत (MU) / नृत्य व हालचाल (DM)
  assessmentPlan?: string; // मूल्यमापन (रचनात्मक मूल्यमापन आराखडा)
  rubricDescriptions?: {
    awareness?: { beginner?: string; proficient?: string; advanced?: string };
    sensitivity?: { beginner?: string; proficient?: string; advanced?: string };
    creativity?: { beginner?: string; proficient?: string; advanced?: string };
  };
  teacherChallenges?: string; // विद्यार्थ्याला कोणती आव्हाने आली ?
  teacherChallengesResolved?: string; // ती आव्हाने कशी दूर केली गेली ?
  prepSelfAssessment?: Record<string, "yes" | "no" | "dont_know" | "">; // स्वयं-मूल्यमापन ८ विधाने

  // Middle Stage (पूर्व-माध्यमिक स्तर) Part B Extensions
  activityApproaches?: string[]; // उपक्रमाचा दृष्टिकोन
  activityApproachesOther?: string;
  middleSelfReflection?: {
    answers?: Record<string, string>;
    gridChecked?: string[];
    learnedText?: string;
    mostInteresting?: string;
    needPracticeIn?: string;
    needHelpIn?: string;
  };
  middlePeerFeedback?: {
    myName?: string;
    peerName?: string;
    answers?: Record<string, string>;
    gridChecked?: string[];
    needPracticeIn?: string;
    needHelpIn?: string;
  };
  middleTeacherFeedback?: {
    strengths?: string[];
    strengthsOther?: string;
    barriers?: string[];
    barriersOther?: string;
    howToHelp?: string;
    observations?: string;
  };
}

// Session Assessment (Session 1 or Session 2)
export interface HpcSessionAssessment {
  studentId: string;
  academicYear: string;
  stageId: HpcStageId;
  classId: string;
  session: "session1" | "session2";
  status: "draft" | "completed";
  
  areaAssessments: Record<string, HpcAreaAssessment>;
  teacherGeneralRemarks?: string;
  
  updatedAt?: string;
  completedAt?: string;
}

// Annual Summary (Part C)
export interface HpcAnnualSummary {
  studentId: string;
  academicYear: string;
  stageId: HpcStageId;
  classId: string;
  
  areaSummaries: Record<
    string,
    {
      areaOrSubjectId: string;
      areaOrSubjectNameMarathi: string;
      finalLevel: "beginner" | "proficient" | "advanced" | "";
      awarenessLevel?: "beginner" | "proficient" | "advanced" | "";
      sensitivityLevel?: "beginner" | "proficient" | "advanced" | "";
      creativityLevel?: "beginner" | "proficient" | "advanced" | "";
      awarenessSummary?: string;
      sensitivitySummary?: string;
      creativitySummary?: string;
      qualitativeRemarks?: string;
      observationNote?: string; // प्रत्येक प्रवर्गासाठी निरीक्षण नोंद
    }
  >;
  
  finalTeacherRemarks: string; // शिक्षकांचा अंतिम सर्वंकष वार्षिक अभिप्राय
  finalParentRemarks?: string; // पालकांचा अंतिम अभिप्राय
  specialAchievements?: string;
  recommendationsForNextClass?: string;

  // Preparatory Stage Part C (एकूण कामगिरी व श्रेयांक)
  overallCompetencyLevels?: {
    awareness?: "beginner" | "proficient" | "advanced" | "";
    sensitivity?: "beginner" | "proficient" | "advanced" | "";
    creativity?: "beginner" | "proficient" | "advanced" | "";
  };
  overallObservationNote?: string;
  earnedCredits?: Record<string, number>; // विषयनिहाय विद्यार्थ्याने मिळवलेले श्रेयांक-गुण (स्तंभ ५)
  
  attendanceSummary?: {
    term1WorkingDays: number;
    term1PresentDays: number;
    term2WorkingDays: number;
    term2PresentDays: number;
    totalWorkingDays: number;
    totalPresentDays: number;
    percentage: number;
  };
  
  status: "draft" | "completed";
  updatedAt?: string;
}

// ---------------------------------------------------------------------------
// Dynamic HPC Activities, Questions, Rubrics & Remarks (Managed via Admin Panel & Excel)
// ---------------------------------------------------------------------------

export interface HpcDynamicActivity {
  id: string;
  classId?: string; // e.g. "1st", "2nd", etc.
  stageId: HpcStageId;
  subjectOrArea: string; // उदा. प्रथम भाषा (R1), गणित, शारीरिक विकास
  goalCode: string; // उदा. L1CG1, CG-1
  goalTitle: string;
  competencyCode: string; // उदा. L1C1.1, C-1.1
  competencyTitle: string;
  activityNumber?: number; // 1 ते 5
  activityTitle: string; // उदा. आपल्या आवडत्या सणाबद्दल पाच वाक्यांत सलग बोला.
  activityDescription: string; // थोडक्यात कृती
  description?: string; // पर्यायी alias
  learningOutcomes?: string[]; // अध्ययन निष्पत्ती
  learningOutcomeText?: string;
  questions: string[]; // ५ प्रश्नांची यादी
  teacherFeedbackSample?: string; // शिक्षकांचा अभिप्राय
  parentFeedbackSample?: string; // पालकांचा अभिप्राय
  teacherFeedbackBank?: string[]; // स्वतंत्र शिक्षकांचे अभिप्राय
  parentFeedbackBank?: string[]; // स्वतंत्र पालकांचे अभिप्राय
  sheetSource?: string; // एक्सेल शीटचे नाव (Sheet Name)
  createdAt?: string;
  updatedAt?: string;
}

export interface HpcDynamicRubric {
  id: string;
  classId?: string;
  stageId: HpcStageId;
  goalCode?: string;
  competencyCode?: string;
  activityTitle?: string;
  dimension: string; // उदा. जाणीवजागृती, संवेदनशीलता, सर्जनशीलता
  beginner: string; // प्रारंभिक / निर्झर
  proficient: string; // प्रवीण / पर्वत
  advanced: string; // प्रगत / आकाश
  sheetSource?: string;
  createdAt?: string;
}

export interface HpcDynamicRemark {
  id: string;
  classId?: string;
  stageId?: HpcStageId;
  subjectOrArea: string; // विषय किंवा विकास क्षेत्र
  level: string; // प्रारंभिक / प्रवीण / प्रगत किंवा निर्झर / पर्वत / आकाश
  remarkText: string; // शिक्षकांचा अभिप्राय (वर्षाच्या शेवटी सारांश)
  recommendationText?: string; // पुढील इयत्तेसाठी मार्गदर्शन/शिफारस
  type?: string; // final_comprehensive किंवा next_class_recommendation
  sheetSource?: string;
  createdAt?: string;
}
