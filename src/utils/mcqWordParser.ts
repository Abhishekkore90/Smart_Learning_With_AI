import type { MCQQuestion } from "@/types/mcqHomework";

export interface ParsedMCQResult {
  title?: string;
  detectedClass?: string;
  detectedMedium?: "marathi" | "semi";
  detectedSubject?: string;
  detectedDate?: string;
  totalQuestions: number;
  sections: string[];
  questions: MCQQuestion[];
  sectionQuestions: Record<string, MCQQuestion[]>;
}

export function toWesternNum(str?: string): string {
  if (!str) return "";
  const map: Record<string, string> = {
    "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
    "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
  };
  return String(str).replace(/[०-९]/g, (d) => map[d] || d);
}

export function toDevanagariNum(num: number | string): string {
  const map: Record<string, string> = {
    "0": "०", "1": "१", "2": "२", "3": "३", "4": "४",
    "5": "५", "6": "६", "7": "७", "8": "८", "9": "९",
  };
  return String(num).replace(/[0-9]/g, (d) => map[d] || d);
}

const CLASS_DETECTION_RULES: Array<{ id: string; num: string; word: string; suffix: string; ord: string }> = [
  { id: "1st", num: "1", word: "पहिली", suffix: "ली", ord: "1st" },
  { id: "2nd", num: "2", word: "दुसरी", suffix: "री", ord: "2nd" },
  { id: "3rd", num: "3", word: "तिसरी", suffix: "री", ord: "3rd" },
  { id: "4th", num: "4", word: "चौथी", suffix: "थी", ord: "4th" },
  { id: "5th", num: "5", word: "पाचवी", suffix: "वी", ord: "5th" },
  { id: "6th", num: "6", word: "सहावी", suffix: "वी", ord: "6th" },
  { id: "7th", num: "7", word: "सातवी", suffix: "वी", ord: "7th" },
  { id: "8th", num: "8", word: "आठवी", suffix: "वी", ord: "8th" },
];

function detectClassFromText(text: string): string {
  const w = toWesternNum(text).toLowerCase();
  for (const rule of CLASS_DETECTION_RULES) {
    const pattern = new RegExp(
      `${rule.num}\\s*${rule.suffix}|\\b${rule.ord}\\b|\\b(?:class|std)\\s*[-:.]?\\s*${rule.num}\\b|इयत्ता\\s*[-:.–—]?\\s*${rule.num}\\b`
    );
    if (w.includes(rule.word) || pattern.test(w)) {
      return rule.id;
    }
  }
  return "";
}

function detectSubjectFromText(text: string): string {
  const t = text.toLowerCase();
  if (t.includes("मराठी")) return "मराठी";
  if (t.includes("इंग्रजी") || t.includes("english")) return "इंग्रजी";
  if (t.includes("गणित") || t.includes("math")) return "गणित";
  if (t.includes("विज्ञान") || t.includes("science")) return "विज्ञान";
  if (t.includes("सामाजिक") || t.includes("इतिहास") || t.includes("भूगोल") || t.includes("परिसर")) return "सामाजिक शास्त्रे";
  if (t.includes("सामान्य ज्ञान") || /\bgk\b/i.test(text)) return "सामान्य ज्ञान";
  if (t.includes("संगणक") || t.includes("computer")) return "संगणक";
  return "";
}

function detectDateFromText(text: string): string {
  const w = toWesternNum(text);
  const months: Record<string, string> = {
    जानेवारी: "01", january: "01", jan: "01",
    फेब्रुवारी: "02", february: "02", feb: "02",
    मार्च: "03", march: "03", mar: "03",
    एप्रिल: "04", april: "04", apr: "04",
    मे: "05", may: "05",
    जून: "06", june: "06", jun: "06",
    जुलै: "07", july: "07", jul: "07",
    ऑगस्ट: "08", august: "08", aug: "08",
    सप्टेंबर: "09", september: "09", sep: "09", sept: "09",
    ऑक्टोबर: "10", october: "10", oct: "10",
    नोव्हेंबर: "11", november: "11", nov: "11",
    डिसेंबर: "12", december: "12", dec: "12",
  };
  const mrMatch = w.match(/(\d{1,2})\s+([\u0900-\u097Fa-zA-Z]+)\s+(\d{4})/);
  if (mrMatch) {
    const mon = months[mrMatch[2].toLowerCase()];
    if (mon) {
      return `${mrMatch[3]}-${mon}-${mrMatch[1].padStart(2, "0")}`;
    }
  }
  const isoMatch = w.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  }
  const dmyMatch = w.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`;
  }
  return "";
}

function extractOptionsFromText(
  text: string,
  options?: { bracketedOnly?: boolean }
): { label: string; text: string }[] {
  const results: { label: string; text: string }[] = [];
  const cleanedText = text.replace(/\u00a0/g, " ").trim();
  const segments = cleanedText.includes("|")
    ? cleanedText.split("|").map((s) => s.trim()).filter(Boolean)
    : [cleanedText];

  for (const seg of segments) {
    // 1. Matches (1), (2), (3), (4) or (A), (B), (C), (D) or (अ), (ब), (क), (ड)
    const bracketRegex = /\(([1-4१-४A-Da-dअ-ड])\)\s*([\s\S]*?)(?=\s*\([1-4१-४A-Da-dअ-ड]\)|$)/g;
    let m: RegExpExecArray | null;
    let foundInSeg = false;
    while ((m = bracketRegex.exec(seg)) !== null) {
      const optText = m[2].trim();
      if (optText) {
        results.push({ label: m[1], text: optText });
        foundInSeg = true;
      }
    }

    // 2. If no bracketed options in segment (and not restricted to bracketed-only), try 1) opt1, 2) opt2 or अ) opt1, ब) opt2
    if (!foundInSeg && !options?.bracketedOnly) {
      // Avoid matching match-the-following rows like "अ) X — 1) Y" as two options
      if (/^[अ-ड]\)\s+.*[—–\-]\s*[1-4१-४]\)/.test(seg)) {
        continue;
      }
      const parenRegex = /(?:^|\s+)([1-4१-४A-Da-dअ-ड])\)\s+([\s\S]*?)(?=\s+[1-4१-४A-Da-dअ-ड]\)|$)/g;
      let m2: RegExpExecArray | null;
      while ((m2 = parenRegex.exec(seg)) !== null) {
        const optText = m2[2].trim();
        if (optText) {
          results.push({ label: m2[1], text: optText });
        }
      }
    }
  }

  return results;
}

function mapAnswerSymbolToIndex(rawAns: string): number {
  const w = toWesternNum(rawAns).trim();
  if (/^[1-4]$/.test(w)) return parseInt(w, 10) - 1;
  if (/^[A-Da-d]$/.test(w)) return w.toUpperCase().charCodeAt(0) - 65;
  if (w === "अ") return 0;
  if (w === "ब") return 1;
  if (w === "क") return 2;
  if (w === "ड") return 3;
  return 0;
}

const ANSWER_KEY_HEADER_REGEX =
  /(?:उत्तरसूची|उत्तरपत्रिका|(?:\(\s*)?उत्तरे(?:\s*\))?\s*[:\-–—]|Answers?\s*(?:\(\s*उत्तरे\s*\))?\s*[:\-–—]|Answer\s*Key|Question\s*No\.?\s*[-–—]?\s*Answer)/i;

const ANSWER_KEY_STRIP_REGEX =
  /^\|?\s*(?:उत्तरसूची|उत्तरपत्रिका|Answers?\s*(?:\(\s*उत्तरे\s*\))?|(?:\(\s*)?उत्तरे(?:\s*\))?|Answer\s*Key)\s*[:\-–—]?\s*(?:(?:प्रश्न\s*क्रमांक|Question\s*No\.?)\s*[-–—:]?\s*(?:उत्तर|Answer))?\s*[:\-–—|]?\s*/i;

function isAnswerKeyHeaderLine(line: string): boolean {
  const t = line.replace(/[|*_`]/g, " ").trim();
  return t.length > 0 && t.length < 160 && ANSWER_KEY_HEADER_REGEX.test(t);
}

function isIgnorableMetaLine(line: string): boolean {
  const t = line.replace(/[|]/g, " ").replace(/\s+/g, " ").trim();
  return (
    t.startsWith("सूचना") ||
    t.startsWith("विद्यार्थ्या") ||
    t.startsWith("हजेरी") ||
    t.startsWith("शाळा") ||
    t.startsWith("दिवस क्र") ||
    t.startsWith("दिनांक") ||
    t.startsWith("वार :") ||
    t.startsWith("वार:") ||
    t.startsWith("विषय :") ||
    t.startsWith("विषय:") ||
    t.startsWith("घटक :") ||
    t.startsWith("घटक:") ||
    t.startsWith("पाठ / घटक") ||
    t.startsWith("योग्य पर्याय निवडून") ||
    t.startsWith("पालकांची स्वाक्षरी") ||
    t.startsWith("वर्गशिक्षक स्वाक्षरी") ||
    t.startsWith("***") ||
    /\|\s*पान\s*[0-9०-९]*\s*$/i.test(line.trim()) ||
    /^पान\s*[:\-]?\s*[0-9०-९]*$/i.test(t) ||
    /^गुण\s*[:\-]/i.test(t)
  );
}

function parseAnswerKeyLines(answerKeyLines: string[]): Record<string, number> {
  const answerKeyMap: Record<string, number> = {};
  if (answerKeyLines.length === 0) return answerKeyMap;

  // Join lines so wrapped table cells like "10 -\n(3)" or "प्र. 1 → (2)" match cleanly
  const joined = answerKeyLines.join(" ").replace(/\u00a0/g, " ").replace(/\|/g, " ");
  const pairRegex = /([0-9०-९]+)\s*(?:[:.\-–—→⇒=]|->|=>)+\s*\(?\s*([1-4१-४A-Da-dअ-ड])\s*\)?/g;
  for (const m of joined.matchAll(pairRegex)) {
    const qNum = parseInt(toWesternNum(m[1]), 10);
    if (!isNaN(qNum) && qNum >= 1 && qNum <= 200) {
      answerKeyMap[`q_${qNum}`] = mapAnswerSymbolToIndex(m[2]);
    }
  }

  // Fallback for subject-row tables: | मराठी | 4 | 1 | 1 | ... |
  for (const aLine of answerKeyLines) {
    if (!aLine.includes("|")) continue;
    const cells = aLine.split("|").map((c) => c.trim()).filter(Boolean);
    if (cells.length > 2) {
      const subjectName = cells[0].replace(/[^a-zA-Z\u0900-\u097F]/g, "").trim();
      if (!subjectName || subjectName.includes("विषय") || subjectName.includes("प्रश्न") || subjectName.includes("उत्तरे")) continue;
      if (/^[0-9०-९]+\s*[:.\-–—]/.test(cells[0])) continue;

      for (let colIdx = 1; colIdx < cells.length; colIdx++) {
        const val = toWesternNum(cells[colIdx]).trim();
        if (/^[1-4]$/.test(val)) {
          answerKeyMap[`${subjectName}_${colIdx}`] = parseInt(val, 10) - 1;
          answerKeyMap[`col_${colIdx}`] = parseInt(val, 10) - 1;
        }
      }
    }
  }

  return answerKeyMap;
}

function matchQuestionLine(
  line: string,
  currentQ: { qNumber: number; options: string[]; bodyLines?: string[] } | null
): { qNum: number; text: string } | null {
  if (line.includes("विद्यार्थ्याचे") || line.includes("एकूण प्रश्न") || isIgnorableMetaLine(line)) {
    return null;
  }

  // If line has 2 or more options like "(1) opt1 (2) opt2", it is always an options line
  const optsOnLine = extractOptionsFromText(line);
  if (optsOnLine.length >= 2) {
    return null;
  }

  // Check "(1) Question..." or "1) Question..." or "1. Question..." or "प्र. 1) Question..."
  const bracketedQ = line.match(/^\(([0-9०-९]+)\)\s+(.+)/);
  if (bracketedQ) {
    const qNum = parseInt(toWesternNum(bracketedQ[1]), 10);
    if (isNaN(qNum) || qNum < 1) return null;

    if (currentQ && qNum >= 1 && qNum <= 4) {
      const slotAlreadyFilled = Boolean(currentQ.options[qNum - 1]);
      const filledCount = currentQ.options.filter(Boolean).length;
      const looksLikeQuestionText =
        /\?\s*$/.test(bracketedQ[2]) ||
        /रिकाम्या जागी|खालीलपैकी|कोणता|कोणती|कोणते|कोणी|कोणाच्या|कोठून|काय आहे|काय म्हणतात|अर्थ काय|कशी म्हणावी|Which|What|Who|Find/i.test(
          bracketedQ[2]
        );
      const isNextSequentialQuestion =
        qNum === currentQ.qNumber + 1 &&
        (filledCount >= 4 || slotAlreadyFilled || (filledCount >= 2 && looksLikeQuestionText));
      if (!slotAlreadyFilled && !isNextSequentialQuestion) {
        return null; // Treat as single option on its own line
      }
    }
    return { qNum, text: bracketedQ[2].trim() };
  }

  const prefixedQ = line.match(/^(?:प्र(?:श्न)?|Q(?:uestion)?)\s*[.:)\-]?\s*([0-9०-९]+)[\s.):\-]+(.+)/i);
  const plainQ = prefixedQ || line.match(/^([0-9०-९]+)(?:\)\s*|\.\s+|\s*[\-–—]\s+)(.+)/);
  if (plainQ) {
    const qNum = parseInt(toWesternNum(plainQ[1]), 10);
    if (!isNaN(qNum) && qNum >= 1) {
      // Prevent "1) opt" .. "4) opt" inside an active question from prematurely starting a new question
      if (currentQ && !prefixedQ && qNum >= 1 && qNum <= 4 && line.match(/^[0-9०-९]+\)/)) {
        const filledCount = currentQ.options.filter(Boolean).length;
        const hasBodyBracketed = (currentQ.bodyLines || []).some((l) => /^\([1-4१-४A-Da-dअ-ड]\)/.test(l));
        if (qNum !== currentQ.qNumber + 1 || (filledCount < 4 && !hasBodyBracketed)) {
          return null;
        }
      }
      return { qNum, text: plainQ[2].trim() };
    }
  }

  return null;
}

function finalizeQuestionBody(
  initialQuestion: string,
  bodyLines: string[],
  existingOptions: string[]
): { question: string; options: string[] } {
  const hasBracketedOptions = bodyLines.some(
    (l) => extractOptionsFromText(l, { bracketedOnly: true }).length > 0
  );

  let questionText = initialQuestion.trim();
  const options = [...existingOptions];

  for (const raw of bodyLines) {
    const found = extractOptionsFromText(raw, { bracketedOnly: hasBracketedOptions });
    if (found.length > 0) {
      for (const fo of found) {
        const rawLabel = toWesternNum(fo.label);
        let optIdx = options.length;
        if (/[1-4]/.test(rawLabel)) optIdx = parseInt(rawLabel, 10) - 1;
        else if (/[A-Da-d]/.test(rawLabel)) optIdx = rawLabel.toUpperCase().charCodeAt(0) - 65;
        else if (rawLabel === "अ") optIdx = 0;
        else if (rawLabel === "ब") optIdx = 1;
        else if (rawLabel === "क") optIdx = 2;
        else if (rawLabel === "ड") optIdx = 3;
        options[optIdx] = fo.text;
      }
      continue;
    }

    // Only append to question text before real options start (preserves sub-statements अ) ब) क) ड) & match pairs)
    if (options.filter(Boolean).length === 0 && !isIgnorableMetaLine(raw)) {
      questionText += (questionText ? "\n" : "") + raw;
    }
  }

  return { question: questionText, options };
}

/**
 * Parses MCQs from browser DOM Document (produced by mammoth.convertToHtml)
 */
export function parseMCQFromDOM(doc: Document, fileName?: string): ParsedMCQResult {
  let title = "";
  let detectedClass = "";
  let detectedMedium: "marathi" | "semi" = "marathi";
  let detectedSubject = "";
  let detectedDate = "";

  // 1. Parse Answer Key from Tables or Blocks
  const answerKeyMap: Record<string, number> = {};

  // 2. Extract linear blocks: headings, paragraphs, and table rows/cells
  const allBlocks: string[] = [];

  function collectBlocks(node: Element) {
    if (!node) return;

    if (node.tagName === "TABLE") {
      const rows = Array.from(node.querySelectorAll("tr"));
      for (const row of rows) {
        const cellTexts = Array.from(row.querySelectorAll("td, th"))
          .map((td) => (td.textContent || "").replace(/\u00a0/g, " ").trim())
          .filter(Boolean);
        if (cellTexts.length === 0) continue;

        const hasOptionCells = cellTexts.some((c) => /^\(?[1-4१-४A-Da-dअ-ड]\)/.test(c));
        if (hasOptionCells) {
          cellTexts.forEach((c) => allBlocks.push(c));
        } else {
          allBlocks.push("| " + cellTexts.join(" | ") + " |");
        }
      }
      return;
    }

    if (["P", "H1", "H2", "H3", "H4", "LI"].includes(node.tagName)) {
      const t = (node.textContent || "").trim();
      if (t) allBlocks.push(t);
      return;
    }

    for (const child of Array.from(node.children)) {
      collectBlocks(child);
    }
  }

  collectBlocks(doc.body);

  // Separate question blocks from answer key blocks
  let inAnswerKeyMode = false;
  const blocks: string[] = [];
  const answerKeyBlocks: string[] = [];

  for (const b of allBlocks) {
    if (isAnswerKeyHeaderLine(b)) {
      inAnswerKeyMode = true;
      // Include anything after the header on the same line if present
      const afterHeader = b.replace(ANSWER_KEY_STRIP_REGEX, "").trim();
      if (afterHeader) answerKeyBlocks.push(afterHeader);
      continue;
    }
    if (inAnswerKeyMode) {
      answerKeyBlocks.push(b);
    } else {
      blocks.push(b);
    }
  }

  // Parse Answer Key from both blocks and any tables
  Object.assign(answerKeyMap, parseAnswerKeyLines(answerKeyBlocks));

  // 3. Process blocks into Questions
  const questions: (MCQQuestion & { section?: string; qNumber?: number })[] = [];
  const sectionQuestions: Record<string, MCQQuestion[]> = {};

  let currentSection = "सामान्य";
  let currentQ: (MCQQuestion & { section: string; qNumber: number; bodyLines: string[] }) | null = null;

  const flushCurrentQ = () => {
    if (currentQ && currentQ.question) {
      const finalized = finalizeQuestionBody(currentQ.question, currentQ.bodyLines, []);
      currentQ.question = finalized.question;
      currentQ.options = finalized.options;

      while (currentQ.options.length < 4) {
        currentQ.options.push("");
      }
      currentQ.options = currentQ.options.slice(0, 4);

      if (currentQ.correctIndex === undefined || currentQ.correctIndex < 0 || currentQ.correctIndex > 3) {
        const cleanSec = (currentQ.section || "").replace(/[^a-zA-Z\u0900-\u097F]/g, "").trim();
        let matchedAns = answerKeyMap[`${currentQ.section}_${currentQ.qNumber}`];
        if (matchedAns === undefined) {
          matchedAns = answerKeyMap[`${cleanSec}_${currentQ.qNumber}`];
        }
        if (matchedAns === undefined) {
          for (const k of Object.keys(answerKeyMap)) {
            if (k.endsWith(`_${currentQ.qNumber}`)) {
              const sub = k.split("_")[0];
              if (cleanSec.includes(sub) || sub.includes(cleanSec)) {
                matchedAns = answerKeyMap[k];
                break;
              }
            }
          }
        }
        if (matchedAns === undefined) {
          matchedAns = answerKeyMap[`q_${currentQ.qNumber}`];
        }
        currentQ.correctIndex = matchedAns !== undefined ? matchedAns : 0;
      }

      const qItem: MCQQuestion = {
        id: currentQ.id,
        question: currentQ.question.trim(),
        options: currentQ.options.map((o) => o.trim()),
        correctIndex: currentQ.correctIndex,
        explanation: currentQ.explanation?.trim() || "",
        marks: 1,
      };

      const isBlankOrDashes = (val: string) => !val || /^[\s\-–—_.|*•]+$/.test(val);
      const validOptionCount = qItem.options.filter((o) => !isBlankOrDashes(o)).length;
      if (!isBlankOrDashes(qItem.question) && validOptionCount >= 2) {
        questions.push({ ...qItem, section: currentQ.section, qNumber: currentQ.qNumber });

        if (!sectionQuestions[currentQ.section]) {
          sectionQuestions[currentQ.section] = [];
        }
        sectionQuestions[currentQ.section].push(qItem);
      }

      currentQ = null;
    }
  };

  for (let i = 0; i < blocks.length; i++) {
    const rawLine = blocks[i].replace(/\u00a0/g, " ").trim();
    if (!rawLine) continue;

    // Detect Title / Class / Medium / Subject / Date from top metadata
    if (!detectedDate && rawLine.includes("दिनांक")) {
      detectedDate = detectDateFromText(rawLine);
    }
    if (!detectedSubject && rawLine.includes("विषय")) {
      const subjMatch = rawLine.match(/विषय\s*[:\-–—]\s*([^|]+)/);
      if (subjMatch) {
        detectedSubject = detectSubjectFromText(subjMatch[1]) || subjMatch[1].trim();
      }
    }
    if (rawLine.includes("इयत्ता") || rawLine.includes("परीक्षा") || rawLine.includes("प्रश्नपत्रिका") || rawLine.includes("स्वाध्याय") || /mcq/i.test(rawLine)) {
      if (!title && !rawLine.includes("नाव") && !rawLine.includes("सूचना") && !rawLine.includes("गृहपाठ")) {
        title = rawLine.replace(/[|]/g, "").trim();
      }
      if (!detectedClass && (rawLine.includes("इयत्ता") || /\b(?:class|std)\b/i.test(rawLine))) {
        detectedClass = detectClassFromText(rawLine);
      }
      if (rawLine.includes("सेमी") || rawLine.toLowerCase().includes("semi")) {
        detectedMedium = "semi";
      }
    }

    // Detect Section Header: e.g. "| भाग 1 : मराठी |", "विभाग अ : भारतीय संविधान (25 गुण)"
    const secMatch = rawLine.match(/(?:\|?\s*(?:भाग|विभाग|विषय)\s*(?:[0-9०-९]+|[अ-डA-Da-d])?\s*[:\-–—]\s*([^|]+)\s*\|?)/i);
    if (secMatch && !rawLine.includes("विद्यार्थ्याचे") && !rawLine.includes("एकूण प्रश्न")) {
      flushCurrentQ();
      currentSection = secMatch[1].trim();
      continue;
    }

    // Check if line is Answer Key header or title — stop parsing further lines as questions
    if (isAnswerKeyHeaderLine(rawLine)) {
      flushCurrentQ();
      break;
    }

    // Check if line has inline answer: e.g. "उत्तर : (2) रवी" or "उत्तर : 2"
    const ansMatch = rawLine.match(/(?:उत्तर|Ans(?:wer)?|योग्य पर्याय)\s*[:=\-]\s*\(?([1-4१-४A-Da-dअ-ड])\)?(?:\s*(.*))?/i);
    if (ansMatch && currentQ) {
      const rawAns = toWesternNum(ansMatch[1]);
      let optIdx = 0;
      if (/[1-4]/.test(rawAns)) optIdx = parseInt(rawAns, 10) - 1;
      else if (/[A-Da-d]/.test(rawAns)) optIdx = rawAns.toUpperCase().charCodeAt(0) - 65;
      else if (rawAns === "अ") optIdx = 0;
      else if (rawAns === "ब") optIdx = 1;
      else if (rawAns === "क") optIdx = 2;
      else if (rawAns === "ड") optIdx = 3;

      currentQ.correctIndex = optIdx;
      if (ansMatch[2]) currentQ.explanation = ansMatch[2].trim();
      continue;
    }

    // Check if line starts with question number: e.g. "(1) ...", "1) ...", "1. ...", "Q.1 ..."
    const qMatch = matchQuestionLine(rawLine, currentQ);

    if (qMatch) {
      flushCurrentQ();
      currentQ = {
        id: `q_${Date.now()}_${questions.length + 1}`,
        qNumber: qMatch.qNum,
        section: currentSection,
        question: qMatch.text,
        bodyLines: [],
        options: [],
        correctIndex: -1,
        explanation: "",
        marks: 1,
      };
      continue;
    }

    if (currentQ) {
      // Eagerly track bracketed (1)..(4) options so sequential question matching remains accurate
      const bracketedOpts = extractOptionsFromText(rawLine, { bracketedOnly: true });
      if (bracketedOpts.length > 0) {
        for (const fo of bracketedOpts) {
          const rawLabel = toWesternNum(fo.label);
          let optIdx = currentQ.options.length;
          if (/[1-4]/.test(rawLabel)) optIdx = parseInt(rawLabel, 10) - 1;
          else if (/[A-Da-d]/.test(rawLabel)) optIdx = rawLabel.toUpperCase().charCodeAt(0) - 65;
          else if (rawLabel === "अ") optIdx = 0;
          else if (rawLabel === "ब") optIdx = 1;
          else if (rawLabel === "क") optIdx = 2;
          else if (rawLabel === "ड") optIdx = 3;
          currentQ.options[optIdx] = fo.text;
        }
      }
      if (!isIgnorableMetaLine(rawLine)) {
        currentQ.bodyLines.push(rawLine);
      }
      continue;
    }
  }

  flushCurrentQ();

  if (!title && fileName) {
    title = fileName.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");
  }

  return {
    title: title || "दैनिक MCQ सराव स्वाध्याय",
    detectedClass,
    detectedMedium,
    detectedSubject,
    detectedDate,
    totalQuestions: questions.length,
    sections: Object.keys(sectionQuestions),
    questions: questions.map(({ section, qNumber, ...rest }) => rest),
    sectionQuestions,
  };
}

/**
 * Parses raw text extracted from Word or pasted by user
 */
export function parseMCQRawText(rawText: string, fileName?: string): ParsedMCQResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let title = "";
  let detectedClass = "";
  let detectedMedium: "marathi" | "semi" = "marathi";
  let detectedSubject = "";
  let detectedDate = "";

  for (let i = 0; i < Math.min(lines.length, 20); i++) {
    const l = lines[i];
    if (!title && (l.includes("परीक्षा") || l.includes("प्रश्नपत्रिका") || l.includes("स्वाध्याय") || l.includes("शिष्यवृत्ती") || /mcq/i.test(l))) {
      title = l.replace(/[|]/g, "").trim();
    }
    if (!detectedClass && l.includes("इयत्ता")) {
      detectedClass = detectClassFromText(l);
    }
    if (l.includes("सेमी") || l.toLowerCase().includes("semi")) {
      detectedMedium = "semi";
    }
    if (!detectedDate && l.includes("दिनांक")) {
      detectedDate = detectDateFromText(l) || detectDateFromText(lines[i + 1] || "");
    }
    if (!detectedSubject && l.includes("विषय")) {
      const m = l.match(/विषय\s*[:\-–—]\s*([^|]+)/);
      const candidate = m?.[1]?.trim() || lines[i + 1] || "";
      detectedSubject = detectSubjectFromText(candidate) || (candidate.length < 30 ? candidate : "");
    }
  }

  if (!title && fileName) {
    title = fileName.replace(/\.[^/.]+$/, "").replace(/[_-]/g, " ");
  }

  // Separate question lines from answer key lines
  const questionLines: string[] = [];
  const answerKeyLines: string[] = [];
  let inAnswerKey = false;

  for (const line of lines) {
    if (isAnswerKeyHeaderLine(line)) {
      inAnswerKey = true;
      const afterHeader = line.replace(ANSWER_KEY_STRIP_REGEX, "").trim();
      if (afterHeader) answerKeyLines.push(afterHeader);
      continue;
    }
    if (inAnswerKey) {
      answerKeyLines.push(line);
    } else {
      questionLines.push(line);
    }
  }

  // Parse Answer Key
  const answerKeyMap: Record<string, number> = parseAnswerKeyLines(answerKeyLines);

  // Parse Questions
  const questions: (MCQQuestion & { section?: string; qNumber?: number })[] = [];
  const sectionQuestions: Record<string, MCQQuestion[]> = {};

  let currentSection = "सामान्य";
  let currentQ: (MCQQuestion & { section: string; qNumber: number; bodyLines: string[] }) | null = null;

  const flushCurrentQ = () => {
    if (currentQ && currentQ.question) {
      const finalized = finalizeQuestionBody(currentQ.question, currentQ.bodyLines, []);
      currentQ.question = finalized.question;
      currentQ.options = finalized.options;

      while (currentQ.options.length < 4) {
        currentQ.options.push("");
      }
      currentQ.options = currentQ.options.slice(0, 4);

      if (currentQ.correctIndex === undefined || currentQ.correctIndex < 0 || currentQ.correctIndex > 3) {
        const cleanSec = (currentQ.section || "").replace(/[^a-zA-Z\u0900-\u097F]/g, "").trim();
        let matchedAns = answerKeyMap[`${currentQ.section}_${currentQ.qNumber}`];
        if (matchedAns === undefined) {
          matchedAns = answerKeyMap[`${cleanSec}_${currentQ.qNumber}`];
        }
        if (matchedAns === undefined) {
          for (const k of Object.keys(answerKeyMap)) {
            if (k.endsWith(`_${currentQ.qNumber}`)) {
              const sub = k.split("_")[0];
              if (cleanSec.includes(sub) || sub.includes(cleanSec)) {
                matchedAns = answerKeyMap[k];
                break;
              }
            }
          }
        }
        if (matchedAns === undefined) {
          matchedAns = answerKeyMap[`q_${currentQ.qNumber}`];
        }
        currentQ.correctIndex = matchedAns !== undefined ? matchedAns : 0;
      }

      const qItem: MCQQuestion = {
        id: currentQ.id,
        question: currentQ.question.trim(),
        options: currentQ.options.map((o) => o.trim()),
        correctIndex: currentQ.correctIndex,
        explanation: currentQ.explanation?.trim() || "",
        marks: 1,
      };

      const isBlankOrDashes = (val: string) => !val || /^[\s\-–—_.|*•]+$/.test(val);
      const validOptionCount = qItem.options.filter((o) => !isBlankOrDashes(o)).length;
      if (!isBlankOrDashes(qItem.question) && validOptionCount >= 2) {
        questions.push({ ...qItem, section: currentQ.section, qNumber: currentQ.qNumber });

        if (!sectionQuestions[currentQ.section]) {
          sectionQuestions[currentQ.section] = [];
        }
        sectionQuestions[currentQ.section].push(qItem);
      }

      currentQ = null;
    }
  };

  let skipNextMetaValue = false;
  for (let i = 0; i < questionLines.length; i++) {
    const line = questionLines[i];

    // If previous line was a standalone metadata label like "पाठ / घटक :", skip its value line (e.g. "१. माझ्या या दारातून (कविता)")
    if (skipNextMetaValue) {
      skipNextMetaValue = false;
      if (!/^\([0-9०-९]+\)/.test(line)) {
        continue;
      }
    }
    if (/^(?:दिवस क्र\.?|दिनांक|वार|विषय|पाठ\s*\/\s*घटक|पान|विद्यार्थ्याचे नाव|गुण)\s*[:\-–—]?\s*$/i.test(line)) {
      skipNextMetaValue = true;
      continue;
    }

    if (isAnswerKeyHeaderLine(line)) {
      flushCurrentQ();
      break;
    }

    const sectionMatch = line.match(/(?:\|?\s*(?:भाग|विभाग|विषय)\s*(?:[0-9०-९]+|[अ-डA-Da-d])?\s*[:\-–—]\s*([^|]+)\s*\|?)/i);
    if (sectionMatch && !line.includes("विद्यार्थ्याचे") && !line.includes("एकूण प्रश्न")) {
      flushCurrentQ();
      currentSection = sectionMatch[1].trim();
      continue;
    }

    const ansMatch = line.match(/(?:उत्तर|Ans(?:wer)?|योग्य पर्याय)\s*[:=\-]\s*\(?([1-4१-४A-Da-dअ-ड])\)?(?:\s*(.*))?/i);
    if (ansMatch && currentQ) {
      const rawAns = toWesternNum(ansMatch[1]);
      let optIdx = 0;
      if (/[1-4]/.test(rawAns)) optIdx = parseInt(rawAns, 10) - 1;
      else if (/[A-Da-d]/.test(rawAns)) optIdx = rawAns.toUpperCase().charCodeAt(0) - 65;
      else if (rawAns === "अ") optIdx = 0;
      else if (rawAns === "ब") optIdx = 1;
      else if (rawAns === "क") optIdx = 2;
      else if (rawAns === "ड") optIdx = 3;

      currentQ.correctIndex = optIdx;
      if (ansMatch[2]) currentQ.explanation = ansMatch[2].trim();
      continue;
    }

    const qMatch = matchQuestionLine(line, currentQ);

    if (qMatch) {
      flushCurrentQ();
      currentQ = {
        id: `q_${Date.now()}_${questions.length + 1}`,
        qNumber: qMatch.qNum,
        section: currentSection,
        question: qMatch.text,
        bodyLines: [],
        options: [],
        correctIndex: -1,
        explanation: "",
        marks: 1,
      };
      continue;
    }

    if (currentQ) {
      const bracketedOpts = extractOptionsFromText(line, { bracketedOnly: true });
      if (bracketedOpts.length > 0) {
        for (const fo of bracketedOpts) {
          const rawLabel = toWesternNum(fo.label);
          let optIdx = currentQ.options.length;
          if (/[1-4]/.test(rawLabel)) optIdx = parseInt(rawLabel, 10) - 1;
          else if (/[A-Da-d]/.test(rawLabel)) optIdx = rawLabel.toUpperCase().charCodeAt(0) - 65;
          else if (rawLabel === "अ") optIdx = 0;
          else if (rawLabel === "ब") optIdx = 1;
          else if (rawLabel === "क") optIdx = 2;
          else if (rawLabel === "ड") optIdx = 3;
          currentQ.options[optIdx] = fo.text;
        }
      }
      if (!isIgnorableMetaLine(line)) {
        currentQ.bodyLines.push(line);
      }
      continue;
    }
  }

  flushCurrentQ();

  return {
    title: title || "दैनिक MCQ सराव स्वाध्याय",
    detectedClass,
    detectedMedium,
    detectedSubject,
    detectedDate,
    totalQuestions: questions.length,
    sections: Object.keys(sectionQuestions),
    questions: questions.map(({ section, qNumber, ...rest }) => rest),
    sectionQuestions,
  };
}

/**
 * Extracts and parses MCQs from a PDF (.pdf) File using pdfjs-dist
 */
export async function parseMCQPdfFile(file: File): Promise<ParsedMCQResult> {
  const pdfjsLib = await import("pdfjs-dist");
  if (typeof window !== "undefined") {
    pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }

  const SUPERSCRIPTS: Record<string, string> = {
    "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
    "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
  };

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const allLines: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();
    const rows: { y: number; baseScale: number; items: { x: number; y: number; w: number; scale: number; str: string }[] }[] = [];

    for (const item of textContent.items as any[]) {
      const str = (item.str || "").replace(/\u00a0/g, " ");
      if (!str.trim()) continue;
      const x = item.transform?.[4] ?? 0;
      const y = item.transform?.[5] ?? 0;
      const scale = Math.abs(item.transform?.[0] ?? item.height ?? 10) || 10;
      const w = Math.max(0, Number(item.width) || 0);
      let row = rows.find((r) => Math.abs(r.y - y) <= 5);
      if (!row) {
        row = { y, baseScale: scale, items: [] };
        rows.push(row);
      } else if (scale > row.baseScale) {
        row.baseScale = scale;
      }
      row.items.push({ x, y, w, scale, str });
    }

    // Sort top-to-bottom (higher Y is higher on PDF page) and left-to-right
    rows.sort((a, b) => b.y - a.y);
    for (const row of rows) {
      row.items.sort((a, b) => a.x - b.x);
      let lineText = "";
      for (let idx = 0; idx < row.items.length; idx++) {
        const it = row.items[idx];
        let token = it.str;
        const isSup =
          idx > 0 &&
          it.scale < row.baseScale * 0.78 &&
          it.y > row.y + 1.5 &&
          /^[0-9]+$/.test(token.trim());
        if (isSup) {
          token = token.trim().replace(/[0-9]/g, (d) => SUPERSCRIPTS[d] || d);
          lineText += token;
          continue;
        }
        if (idx === 0) {
          lineText += token;
        } else {
          const prev = row.items[idx - 1];
          const gap = it.x - (prev.x + prev.w);
          const needsSpace = gap > 1.8 && !prev.str.endsWith(" ") && !token.startsWith(" ");
          lineText += (needsSpace ? " " : "") + token;
        }
      }
      const normalizedLine = lineText.replace(/\s+/g, " ").trim();
      if (normalizedLine) allLines.push(normalizedLine);
    }
  }

  const result = parseMCQRawText(allLines.join("\n"), file.name);
  if (result.questions.length > 0) return result;
  throw new Error("PDF फाईलमधून प्रश्न ओळखता आले नाहीत. कृपया फॉरमॅट तपासा.");
}

/**
 * Extracts and parses MCQs from a Word (.docx) or PDF (.pdf) File
 */
export async function parseMCQWordFile(file: File): Promise<ParsedMCQResult> {
  if (file.name.toLowerCase().endsWith(".pdf")) {
    return parseMCQPdfFile(file);
  }
  const arrayBuffer = await file.arrayBuffer();
  const mammoth = await import("mammoth");

  let htmlResult: any = null;
  let textResult: any = null;

  try {
    htmlResult = await mammoth.convertToHtml({ arrayBuffer });
  } catch (err) {
    console.warn("mammoth convertToHtml failed", err);
  }

  try {
    textResult = await mammoth.extractRawText({ arrayBuffer });
  } catch (err) {
    console.warn("mammoth extractRawText failed", err);
  }

  let fromDOM: ParsedMCQResult | null = null;
  if (htmlResult?.value && typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    try {
      const dom = new DOMParser().parseFromString(htmlResult.value, "text/html");
      fromDOM = parseMCQFromDOM(dom, file.name);
    } catch (e) {
      console.warn("DOM parsing error", e);
    }
  }

  let fromText: ParsedMCQResult | null = null;
  if (textResult?.value) {
    try {
      fromText = parseMCQRawText(textResult.value, file.name);
    } catch (e) {
      console.warn("Raw text parsing error", e);
    }
  }

  // Prefer DOM parse when it yields complete 4-option questions (table options/answers stay cleaner)
  if (fromDOM && fromText) {
    const score = (res: ParsedMCQResult) => {
      const completeOpts = res.questions.filter((q) => q.options.filter((o) => o && !o.includes("|")).length === 4).length;
      const distinctAns = new Set(res.questions.map((q) => q.correctIndex)).size;
      return completeOpts * 10 + (distinctAns > 1 ? 50 : 0) + res.questions.length;
    };
    return score(fromDOM) >= score(fromText) ? fromDOM : fromText;
  }
  if (fromDOM && fromDOM.questions.length > 0) return fromDOM;
  if (fromText && fromText.questions.length > 0) return fromText;

  throw new Error("Word फाईलमधून प्रश्न ओळखता आले नाहीत. कृपया फॉरमॅट तपासा.");
}

/**
 * Convenience method for direct pasted text
 */
export function parseMCQPastedText(pastedText: string): ParsedMCQResult {
  return parseMCQRawText(pastedText);
}
