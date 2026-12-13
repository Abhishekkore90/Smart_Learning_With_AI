import { db } from "@/lib/firebase";
import { addDoc, collection } from "firebase/firestore";

export type WhatsAppTemplateName =
  | "sgk_registration_done"
  | "payment_received_confirmation"
  | "password_reset"
  | "sgk_new_feature_ava"
  | "sgk_jun_planning"
  | "sgk_aug_test1"
  | "sgk_oct_term1"
  | "sgk_feb_test2"
  | "sgk_apr_result";

export interface TemplateVariableSpec {
  index: number;
  key: string;
  label: string;
  placeholder: string;
  autoFromRecipientName?: boolean;
}

export interface WhatsAppTemplateDefinition {
  name: WhatsAppTemplateName;
  title: string;
  marathiTitle: string;
  category: "utility";
  language: "mr";
  triggerKind: "auto" | "broadcast" | "reminder";
  description: string;
  warningNote?: string;
  body: string;
  variables: TemplateVariableSpec[];
}

export const WHATSAPP_TEMPLATES: Record<WhatsAppTemplateName, WhatsAppTemplateDefinition> = {
  sgk_registration_done: {
    name: "sgk_registration_done",
    title: "Registration Confirmation",
    marathiTitle: "नोंदणी पूर्ण स्वागत संदेश",
    category: "utility",
    language: "mr",
    triggerKind: "auto",
    description: "Sent automatically when a new teacher/user creates an SGK Brainova account.",
    body: "नमस्कार {{1}},\n\nSGK BRAINOVA ॲपमध्ये तुमची नोंदणी यशस्वीरीत्या पूर्ण झाली आहे.\n\nतुम्ही आता तुमच्या नोंदणीकृत खात्याद्वारे ॲप वापरू शकता. काही मदत हवी असल्यास या मेसेजला उत्तर द्या.\n\nधन्यवाद,",
    variables: [
      { index: 1, key: "name", label: "शिक्षक / वापरकर्ता नाव ({{1}})", placeholder: "राहुल पाटील", autoFromRecipientName: true },
    ],
  },
  payment_received_confirmation: {
    name: "payment_received_confirmation",
    title: "Payment Received Confirmation",
    marathiTitle: "पेमेंट पावती व पुष्टी संदेश",
    category: "utility",
    language: "mr",
    triggerKind: "auto",
    description: "Sent automatically after Razorpay payment succeeds or Admin confirms payment.",
    body: "नमस्कार {{1}},\n\nआपले पैसे यशस्वीरित्या प्राप्त झाले आहेत. धन्यवाद!\n\nविभाग: {{2}}\nशुल्क भरण्याची मुदत: {{3}}\nपावती क्रमांक: {{4}}\n\nकाही अडचण असल्यास कृपया या संदेशाला उत्तर द्या.",
    variables: [
      { index: 1, key: "name", label: "शिक्षकाचे नाव ({{1}})", placeholder: "राहुल पाटील", autoFromRecipientName: true },
      { index: 2, key: "sectionName", label: "विभागाचे नाव ({{2}})", placeholder: "CCE निकाल (CCE Result)" },
      { index: 3, key: "validityDate", label: "मुदत / वैधता दिनांक ({{3}})", placeholder: "31/05/2027" },
      { index: 4, key: "receiptNo", label: "पावती क्रमांक ({{4}})", placeholder: "pay_Rzp123456" },
    ],
  },
  password_reset: {
    name: "password_reset",
    title: "Section Expiry & Renewal Reminder",
    marathiTitle: "विभाग मुदत समाप्ती स्मरणपत्र",
    category: "utility",
    language: "mr",
    triggerKind: "reminder",
    description: "Reminds a teacher that their module/section access is expiring soon and should be renewed.",
    warningNote: "Meta template name is 'password_reset', but its approved Marathi text is a section expiry/renewal reminder.",
    body: "नमस्कार {{1}},\n\nतुमच्या {{2}} विभागाची मुदत {{3}} रोजी संपत आहे.\n\nवापर चालू ठेवायचा असल्यास त्यापूर्वी ॲपमध्ये नूतनीकरण करा. आधीच केले असल्यास या मेसेजकडे दुर्लक्ष करा.",
    variables: [
      { index: 1, key: "name", label: "शिक्षकाचे नाव ({{1}})", placeholder: "राहुल पाटील", autoFromRecipientName: true },
      { index: 2, key: "sectionName", label: "विभागाचे नाव ({{2}})", placeholder: "CCE निकाल" },
      { index: 3, key: "expiryDate", label: "मुदत समाप्ती दिनांक ({{3}})", placeholder: "31/05/2027" },
    ],
  },
  sgk_new_feature_ava: {
    name: "sgk_new_feature_ava",
    title: "New Feature Announcement",
    marathiTitle: "नवीन सुविधा उपलब्ध संदेश",
    category: "utility",
    language: "mr",
    triggerKind: "broadcast",
    description: "Announce a newly launched feature or module update to teachers.",
    body: "नमस्कार {{1}},\n\nतुमच्या SGK BRAINOVA ॲप खात्यात {{2}} ही सुविधा उपलब्ध करण्यात आली आहे.\n\nतपशील: {{3}}\n\nही माहिती तुमच्या खात्याच्या वापरासंदर्भात पाठविण्यात आली आहे.\n\nधन्यवाद,",
    variables: [
      { index: 1, key: "name", label: "शिक्षकाचे नाव ({{1}})", placeholder: "राहुल पाटील", autoFromRecipientName: true },
      { index: 2, key: "featureName", label: "सुविधेचे नाव ({{2}})", placeholder: "AI प्रश्नपत्रिका जनरेटर" },
      { index: 3, key: "details", label: "तपशील ({{3}})", placeholder: "आता सर्व वर्गांच्या प्रश्नपत्रिका काही सेकंदात तयार करा." },
    ],
  },
  sgk_jun_planning: {
    name: "sgk_jun_planning",
    title: "June Academic Planning",
    marathiTitle: "जून — वार्षिक नियोजन व वेळापत्रक",
    category: "utility",
    language: "mr",
    triggerKind: "broadcast",
    description: "Notify teachers that new academic year planning and timetable are live.",
    body: "नमस्कार {{1}},\n\nतुमच्या SGK BRAINOVA ॲप खात्यात नवीन शैक्षणिक वर्षाचे वार्षिक नियोजन आणि वेळापत्रक उपलब्ध करण्यात आले आहे.\n\nतुम्ही ते ॲपमधील संबंधित विभागात पाहू शकता.\n\nधन्यवाद,",
    variables: [
      { index: 1, key: "name", label: "शिक्षकाचे नाव ({{1}})", placeholder: "राहुल पाटील", autoFromRecipientName: true },
    ],
  },
  sgk_aug_test1: {
    name: "sgk_aug_test1",
    title: "August Test 1 Material",
    marathiTitle: "ऑगस्ट — चाचणी १ मूल्यमापन साहित्य",
    category: "utility",
    language: "mr",
    triggerKind: "broadcast",
    description: "Notify teachers that Test 1 formative & summative evaluation materials are ready.",
    body: "नमस्कार {{1}},\n\nचाचणी १ संदर्भात आकारिक व संकलित मूल्यमापन साहित्य तुमच्या SGK BRAINOVA ॲप खात्यात उपलब्ध करण्यात आले आहे.\n\nतुम्ही ते ॲपमधून आवश्यक बदल करून प्रिंट काढू शकता.\n\nधन्यवाद!",
    variables: [
      { index: 1, key: "name", label: "शिक्षकाचे नाव ({{1}})", placeholder: "राहुल पाटील", autoFromRecipientName: true },
    ],
  },
  sgk_oct_term1: {
    name: "sgk_oct_term1",
    title: "October Term 1 & CCE",
    marathiTitle: "ऑक्टोबर — प्रथम सत्र परीक्षा व CCE",
    category: "utility",
    language: "mr",
    triggerKind: "broadcast",
    description: "Notify teachers about Term 1 exam material and 5-student CCE result access.",
    body: "नमस्कार {{1}},\n\nप्रथम सत्र परीक्षेसंदर्भात आकारिक व संकलित मूल्यमापन साहित्य तुमच्या SGK BRAINOVA ॲप खात्यात उपलब्ध करण्यात आले आहे.\n\nतसेच ५ विद्यार्थ्यांचे CCE निकाल पाहण्याची सुविधा ॲपमध्ये उपलब्ध आहे.\n\nधन्यवाद,",
    variables: [
      { index: 1, key: "name", label: "शिक्षकाचे नाव ({{1}})", placeholder: "राहुल पाटील", autoFromRecipientName: true },
    ],
  },
  sgk_feb_test2: {
    name: "sgk_feb_test2",
    title: "February Test 2 Material",
    marathiTitle: "फेब्रुवारी — चाचणी २ मूल्यमापन साहित्य",
    category: "utility",
    language: "mr",
    triggerKind: "broadcast",
    description: "Notify teachers that Test 2 formative & summative evaluation materials are ready.",
    body: "नमस्कार {{1}},\n\nचाचणी २ संदर्भात आकारिक व संकलित मूल्यमापन साहित्य तुमच्या SGK BRAINOVA ॲप खात्यात उपलब्ध करण्यात आले आहे.\n\nतुम्ही ते ॲपमधून आवश्यक बदल करून प्रिंट काढू शकता.\n\nधन्यवाद !",
    variables: [
      { index: 1, key: "name", label: "शिक्षकाचे नाव ({{1}})", placeholder: "राहुल पाटील", autoFromRecipientName: true },
    ],
  },
  sgk_apr_result: {
    name: "sgk_apr_result",
    title: "April Annual CCE & HPC Result",
    marathiTitle: "एप्रिल — वार्षिक CCE व HPC कार्ड",
    category: "utility",
    language: "mr",
    triggerKind: "broadcast",
    description: "Notify teachers about annual 5-student CCE results and HPC cards.",
    body: "नमस्कार {{1}},\n\nवार्षिक निकालासंदर्भात ५ विद्यार्थ्यांचे CCE निकाल आणि HPC कार्ड तयार करण्याची सुविधा तुमच्या SGK BRAINOVA ॲप खात्यात उपलब्ध करण्यात आली आहे.\n\nतुम्ही ती ॲपमधील संबंधित विभागात पाहू शकता.\n\nधन्यवाद !",
    variables: [
      { index: 1, key: "name", label: "शिक्षकाचे नाव ({{1}})", placeholder: "राहुल पाटील", autoFromRecipientName: true },
    ],
  },
};

export const WHATSAPP_TEMPLATE_LIST: WhatsAppTemplateDefinition[] = Object.values(WHATSAPP_TEMPLATES);

export function renderTemplatePreview(templateName: WhatsAppTemplateName, variables: string[]): string {
  const tpl = WHATSAPP_TEMPLATES[templateName];
  if (!tpl) return "";
  let text = tpl.body;
  tpl.variables.forEach((v, idx) => {
    const val = (variables[idx] ?? "").trim() || v.placeholder;
    text = text.replaceAll(`{{${v.index}}}`, val);
  });
  return text;
}

export function normalizeWhatsAppPhone(rawPhone?: string | null): string {
  let digits = String(rawPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  if (digits.length === 10) {
    digits = `91${digits}`;
  }
  if (digits.length < 10 || digits.length > 15) {
    return "";
  }
  return digits;
}

export function resolveTeacherPhone(explicitPhone?: string | null): string {
  const direct = normalizeWhatsAppPhone(explicitPhone);
  if (direct) return direct;
  if (typeof window === "undefined") return "";

  const candidates = [
    localStorage.getItem("teacher_phone"),
    localStorage.getItem("user_phone"),
  ];

  try {
    const saved = localStorage.getItem("sqaaf_teacher_profile");
    if (saved) {
      const parsed = JSON.parse(saved);
      candidates.push(parsed?.phone, parsed?.mobile, parsed?.phoneNumber);
    }
  } catch {
    // ignore invalid localStorage JSON
  }

  for (const c of candidates) {
    const normalized = normalizeWhatsAppPhone(c);
    if (normalized) return normalized;
  }
  return "";
}

export function formatWhatsAppDate(dateInput?: string | Date | null): string {
  if (!dateInput) return "-";
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return String(dateInput);
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export interface SendTemplateParams {
  phone: string;
  templateName: WhatsAppTemplateName | string;
  variables: string[];
  language?: string;
  recipientName?: string;
  userId?: string;
  source?: string;
}

export interface SendTemplateResult {
  success: boolean;
  messageId?: string;
  status?: string;
  error?: string;
  raw?: any;
}

async function logWhatsAppActivity(entry: {
  phone: string;
  recipientName?: string;
  userId?: string;
  templateName: string;
  language: string;
  variables: string[];
  success: boolean;
  messageId?: string;
  status?: string;
  error?: string;
  source?: string;
}) {
  try {
    await addDoc(collection(db, "whatsapp_logs"), {
      ...entry,
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Logging must never block or fail primary user flows
  }
}

export async function sendWhatsAppTemplate(params: SendTemplateParams): Promise<SendTemplateResult> {
  const normalizedPhone = normalizeWhatsAppPhone(params.phone);
  if (!normalizedPhone) {
    return { success: false, error: "अवैध किंवा रिकामा मोबाईल नंबर." };
  }

  const tplDef = WHATSAPP_TEMPLATES[params.templateName as WhatsAppTemplateName];
  const language = params.language || tplDef?.language || "mr";
  const cleanVariables = params.variables.map((v) => {
    const s = v === null || v === undefined ? "" : String(v).trim();
    return s || "-";
  });

  try {
    const res = await fetch("/api/whatsapp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "send_template",
        phone: normalizedPhone,
        templateName: params.templateName,
        language,
        variables: cleanVariables,
      }),
    });

    const data = await res.json().catch(() => ({}));
    const ok = Boolean(res.ok && data?.success !== false);
    const messageId = data?.data?.message_id || data?.data?.id || data?.message_id || "";
    const status = data?.data?.status || (ok ? "sent" : "failed");
    const errorMsg = ok ? undefined : (data?.message || data?.error || `HTTP ${res.status}`);

    await logWhatsAppActivity({
      phone: normalizedPhone,
      recipientName: params.recipientName || cleanVariables[0] || "",
      userId: params.userId || "",
      templateName: params.templateName,
      language,
      variables: cleanVariables,
      success: ok,
      messageId,
      status,
      error: errorMsg || "",
      source: params.source || "app",
    });

    return {
      success: ok,
      messageId,
      status,
      error: errorMsg,
      raw: data,
    };
  } catch (err: any) {
    const errorMsg = err?.message || "WhatsApp API request failed";
    await logWhatsAppActivity({
      phone: normalizedPhone,
      recipientName: params.recipientName || cleanVariables[0] || "",
      userId: params.userId || "",
      templateName: params.templateName,
      language,
      variables: cleanVariables,
      success: false,
      status: "failed",
      error: errorMsg,
      source: params.source || "app",
    });
    return { success: false, error: errorMsg };
  }
}

export async function sendRegistrationConfirmationWhatsApp(opts: {
  phone?: string | null;
  name?: string | null;
  userId?: string;
}): Promise<SendTemplateResult> {
  const phone = resolveTeacherPhone(opts.phone);
  if (!phone) {
    return { success: false, error: "Phone number not available" };
  }
  const cleanName = (opts.name || "").trim() || "शिक्षक";
  return sendWhatsAppTemplate({
    phone,
    templateName: "sgk_registration_done",
    variables: [cleanName],
    recipientName: cleanName,
    userId: opts.userId,
    source: "auto_registration",
  });
}

export async function sendPaymentConfirmationWhatsApp(opts: {
  phone?: string | null;
  name?: string | null;
  sectionName: string;
  validityDate?: string | Date | null;
  receiptNo: string;
  userId?: string;
}): Promise<SendTemplateResult> {
  const phone = resolveTeacherPhone(opts.phone);
  if (!phone) {
    return { success: false, error: "Phone number not available" };
  }
  const cleanName = (opts.name || "").trim() || "शिक्षक";
  const formattedDate =
    typeof opts.validityDate === "string" && opts.validityDate.trim() && !opts.validityDate.includes("T")
      ? opts.validityDate.trim()
      : formatWhatsAppDate(opts.validityDate);

  return sendWhatsAppTemplate({
    phone,
    templateName: "payment_received_confirmation",
    variables: [
      cleanName,
      opts.sectionName || "SGK Brainova मॉड्यूल",
      formattedDate || "वार्षिक वैधता",
      opts.receiptNo || "-",
    ],
    recipientName: cleanName,
    userId: opts.userId,
    source: "auto_payment",
  });
}

export async function sendSectionExpiryReminderWhatsApp(opts: {
  phone?: string | null;
  name?: string | null;
  sectionName: string;
  expiryDate: string | Date;
  userId?: string;
}): Promise<SendTemplateResult> {
  const phone = resolveTeacherPhone(opts.phone);
  if (!phone) {
    return { success: false, error: "Phone number not available" };
  }
  const cleanName = (opts.name || "").trim() || "शिक्षक";
  const formattedDate =
    typeof opts.expiryDate === "string" && !opts.expiryDate.includes("T")
      ? opts.expiryDate
      : formatWhatsAppDate(opts.expiryDate);

  return sendWhatsAppTemplate({
    phone,
    templateName: "password_reset",
    variables: [cleanName, opts.sectionName || "SGK Brainova", formattedDate],
    recipientName: cleanName,
    userId: opts.userId,
    source: "expiry_reminder",
  });
}

export interface BulkRecipient {
  id?: string;
  name: string;
  phone: string;
  extra?: Record<string, string>;
}

export async function sendBulkWhatsAppTemplate(opts: {
  recipients: BulkRecipient[];
  templateName: WhatsAppTemplateName;
  buildVariables: (recipient: BulkRecipient) => string[];
  onProgress?: (done: number, total: number, lastResult: SendTemplateResult & { recipient: BulkRecipient }) => void;
  delayMs?: number;
  source?: string;
}): Promise<{
  total: number;
  sent: number;
  failed: number;
  results: Array<SendTemplateResult & { recipient: BulkRecipient }>;
}> {
  const results: Array<SendTemplateResult & { recipient: BulkRecipient }> = [];
  let sent = 0;
  let failed = 0;
  const total = opts.recipients.length;
  const delay = opts.delayMs ?? 150;

  for (let i = 0; i < total; i++) {
    const recipient = opts.recipients[i];
    const vars = opts.buildVariables(recipient);
    const res = await sendWhatsAppTemplate({
      phone: recipient.phone,
      templateName: opts.templateName,
      variables: vars,
      recipientName: recipient.name,
      userId: recipient.id,
      source: opts.source || "admin_bulk",
    });

    if (res.success) sent++;
    else failed++;

    const combined = { ...res, recipient };
    results.push(combined);
    opts.onProgress?.(i + 1, total, combined);

    if (i < total - 1 && delay > 0) {
      await new Promise((r) => setTimeout(r, delay));
    }
  }

  return { total, sent, failed, results };
}

export async function verifyWhatsAppConnection(): Promise<{ success: boolean; data?: any; message?: string }> {
  const res = await fetch("/api/whatsapp?action=verify");
  return res.json();
}

export async function fetchItplTemplates(status?: string): Promise<{ success: boolean; data?: any[]; message?: string }> {
  const qs = status ? `&status=${encodeURIComponent(status)}` : "";
  const res = await fetch(`/api/whatsapp?action=templates${qs}`);
  return res.json();
}

export async function fetchWhatsAppMessageStatus(messageId: string): Promise<{ success: boolean; data?: any; message?: string }> {
  const res = await fetch(`/api/whatsapp?action=status&messageId=${encodeURIComponent(messageId)}`);
  return res.json();
}

export async function fetchWhatsAppConversations(limit = 50): Promise<{ success: boolean; data?: any[]; message?: string }> {
  const res = await fetch(`/api/whatsapp?action=conversations&limit=${limit}`);
  return res.json();
}

export async function fetchWhatsAppMessages(conversationId: string, limit = 50): Promise<{ success: boolean; data?: any[]; message?: string }> {
  const res = await fetch(`/api/whatsapp?action=messages&conversationId=${encodeURIComponent(conversationId)}&limit=${limit}`);
  return res.json();
}

export async function sendWhatsAppTextReply(opts: { phone: string; message: string }): Promise<any> {
  const res = await fetch("/api/whatsapp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "send_text",
      phone: normalizeWhatsAppPhone(opts.phone),
      message: opts.message,
    }),
  });
  return res.json();
}

export async function fetchRegisteredWebhooks(): Promise<{ success: boolean; data?: any[]; message?: string }> {
  const res = await fetch("/api/whatsapp?action=webhooks");
  return res.json();
}

export async function registerWhatsAppWebhook(url: string, events = ["message.received", "message.status"]): Promise<any> {
  const res = await fetch("/api/whatsapp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "register_webhook",
      url,
      events,
    }),
  });
  return res.json();
}

export async function deleteWhatsAppWebhook(webhookId: string): Promise<any> {
  const res = await fetch("/api/whatsapp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "delete_webhook",
      webhookId,
    }),
  });
  return res.json();
}
