import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import React, { useEffect, useMemo, useState } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { db } from "@/lib/firebase";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Globe,
  History,
  Inbox,
  Loader2,
  MessageCircle,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Users,
  Webhook,
  XCircle,
} from "lucide-react";
import {
  WHATSAPP_TEMPLATES,
  WHATSAPP_TEMPLATE_LIST,
  WhatsAppTemplateName,
  deleteWhatsAppWebhook,
  fetchItplTemplates,
  fetchRegisteredWebhooks,
  fetchWhatsAppConversations,
  fetchWhatsAppMessageStatus,
  fetchWhatsAppMessages,
  formatWhatsAppDate,
  normalizeWhatsAppPhone,
  registerWhatsAppWebhook,
  renderTemplatePreview,
  sendBulkWhatsAppTemplate,
  sendWhatsAppTemplate,
  sendWhatsAppTextReply,
  verifyWhatsAppConnection,
} from "@/lib/whatsappService";

export const Route = createFileRoute("/admin/whatsapp")({
  head: () => ({
    meta: [{ title: "WhatsApp Automation Hub — Super Admin" }],
  }),
  component: AdminWhatsAppPage,
});

interface TeacherContact {
  id: string;
  name: string;
  phone: string;
  email: string;
  schoolName: string;
  expiringSection?: string;
  expiryDateIso?: string;
  isPaid?: boolean;
}

interface WhatsAppLogEntry {
  id: string;
  phone: string;
  recipientName?: string;
  templateName: string;
  language?: string;
  variables?: string[];
  success: boolean;
  messageId?: string;
  status?: string;
  error?: string;
  source?: string;
  createdAt?: string;
}

function AdminWhatsAppPage() {
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<"send" | "logs" | "inbox" | "settings">("send");
  const [connectionState, setConnectionState] = useState<{
    loading: boolean;
    connected: boolean;
    info?: any;
    error?: string;
  }>({ loading: true, connected: false });

  const [liveTemplates, setLiveTemplates] = useState<any[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  // Selected template & form state
  const [selectedTemplate, setSelectedTemplate] = useState<WhatsAppTemplateName>("sgk_jun_planning");
  const [sendMode, setSendMode] = useState<"single" | "bulk">("single");
  const [singlePhone, setSinglePhone] = useState("");
  const [varInputs, setVarInputs] = useState<string[]>([""]);
  const [sendingSingle, setSendingSingle] = useState(false);

  // Teachers / bulk recipients
  const [teachers, setTeachers] = useState<TeacherContact[]>([]);
  const [loadingTeachers, setLoadingTeachers] = useState(false);
  const [teacherFilter, setTeacherFilter] = useState<"all" | "expiring" | "paid">("all");
  const [teacherSearch, setTeacherSearch] = useState("");
  const [selectedTeacherIds, setSelectedTeacherIds] = useState<Set<string>>(new Set());
  const [bulkSending, setBulkSending] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number; sent: number; failed: number } | null>(null);

  // Logs
  const [logs, setLogs] = useState<WhatsAppLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [checkingMsgId, setCheckingMsgId] = useState<string | null>(null);
  const [liveStatusMap, setLiveStatusMap] = useState<Record<string, { status: string; error?: string }>>({});

  // Inbox
  const [conversations, setConversations] = useState<any[]>([]);
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [activeConv, setActiveConv] = useState<any | null>(null);
  const [convMessages, setConvMessages] = useState<any[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  // Webhooks
  const [webhooks, setWebhooks] = useState<any[]>([]);
  const [loadingWebhooks, setLoadingWebhooks] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [registeringWebhook, setRegisteringWebhook] = useState(false);

  const templateDef = WHATSAPP_TEMPLATES[selectedTemplate];

  useEffect(() => {
    const isAdmin = sessionStorage.getItem("is_super_admin");
    if (!isAdmin) {
      navigate({
        to: "/login",
        search: { redirect: "/admin/whatsapp", role: "admin" } as any,
      });
      return;
    }

    if (typeof window !== "undefined") {
      setWebhookUrl(`${window.location.origin}/api/whatsapp-webhook`);
    }

    void refreshConnectionAndTemplates();
    void loadTeachers();
    void loadLogs();
  }, [navigate]);

  useEffect(() => {
    const count = templateDef.variables.length;
    setVarInputs((prev) => Array.from({ length: count }, (_, idx) => prev[idx] || ""));
  }, [selectedTemplate, templateDef.variables.length]);

  const refreshConnectionAndTemplates = async () => {
    setConnectionState((prev) => ({ ...prev, loading: true }));
    setLoadingTemplates(true);
    try {
      const [meRes, tplRes] = await Promise.all([
        verifyWhatsAppConnection(),
        fetchItplTemplates(),
      ]);
      if (meRes?.success) {
        setConnectionState({ loading: false, connected: true, info: meRes.data });
      } else {
        setConnectionState({
          loading: false,
          connected: false,
          error: meRes?.message || "Could not verify ITPL Connect API key.",
        });
      }
      if (tplRes?.success && Array.isArray(tplRes.data)) {
        setLiveTemplates(tplRes.data);
      }
    } catch (err: any) {
      setConnectionState({
        loading: false,
        connected: false,
        error: err?.message || "Connection check failed.",
      });
    } finally {
      setLoadingTemplates(false);
    }
  };

  const WA_TEACHERS_CACHE_KEY = "sgk_admin_wa_teachers_cache_v1";
  const WA_TEACHERS_TTL_MS = 10 * 60 * 1000;

  const loadTeachers = async (forceRefresh = false) => {
    if (!forceRefresh && typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(WA_TEACHERS_CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.ts && Date.now() - parsed.ts < WA_TEACHERS_TTL_MS && Array.isArray(parsed.list)) {
            setTeachers(parsed.list);
            setLoadingTeachers(false);
            return;
          }
        }
      } catch {
        // ignore storage errors
      }
    }
    setLoadingTeachers(true);
    try {
      const [snapTeachers, snapUsers, snapLogged, snapPay, snapAccess] = await Promise.all([
        getDocs(query(collection(db, "teachers"), limit(500))),
        getDocs(query(collection(db, "users"), limit(500))),
        getDocs(query(collection(db, "logged_users"), limit(500))),
        getDocs(query(collection(db, "teacher_module_payments"), limit(500))),
        getDocs(query(collection(db, "teacher_module_access"), limit(500))),
      ]);

      const byPhoneOrEmail = new Map<string, TeacherContact>();
      const paidKeys = new Set<string>();
      const expiringByKey = new Map<string, { section: string; expiryIso: string }>();

      const now = Date.now();
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

      const recordExpiry = (key: string, section: string, expiryStr?: string) => {
        if (!key || !expiryStr) return;
        const ts = new Date(expiryStr).getTime();
        if (Number.isNaN(ts)) return;
        if (ts - now <= thirtyDaysMs && ts >= now - 7 * 24 * 60 * 60 * 1000) {
          expiringByKey.set(key.toLowerCase(), { section, expiryIso: expiryStr });
        }
      };

      snapPay.docs.forEach((d) => {
        const data = d.data();
        if (data?.status === "SUCCESS") {
          [data.teacherId, data.teacherEmail, normalizeWhatsAppPhone(data.teacherPhone)]
            .filter(Boolean)
            .forEach((k) => {
              const key = String(k).toLowerCase();
              paidKeys.add(key);
              recordExpiry(key, data.moduleTitle || data.moduleId || "SGK Brainova", data.expiresAt);
            });
        }
      });

      snapAccess.docs.forEach((d) => {
        const data = d.data();
        if (data?.status === "GRANTED") {
          [data.teacherId, data.teacherEmail]
            .filter(Boolean)
            .forEach((k) => {
              const key = String(k).toLowerCase();
              paidKeys.add(key);
              recordExpiry(key, data.moduleTitle || data.moduleId || "SGK Brainova", data.validTill);
            });
        }
      });

      const addRecord = (id: string, data: any) => {
        if (!data) return;
        const isStudent =
          data.role === "student" ||
          data.isStudent === true ||
          Boolean(data.teacherId) ||
          id.startsWith("student_");
        if (isStudent) return;

        const phone = normalizeWhatsAppPhone(data.phone || data.phoneNumber || data.mobile || data.teacherPhone);
        if (!phone) return;

        const email = String(data.email || "").trim();
        const name = String(
          data.fullName || data.teacherName || data.displayName || data.name || email.split("@")[0] || "शिक्षक"
        ).trim();
        const schoolName = String(data.schoolName || "").trim();
        const mapKey = phone;

        const lookupKeys = [id, email, phone].filter(Boolean).map((k) => String(k).toLowerCase());
        const isPaid = lookupKeys.some((k) => paidKeys.has(k));
        let expInfo: { section: string; expiryIso: string } | undefined;
        for (const k of lookupKeys) {
          if (expiringByKey.has(k)) {
            expInfo = expiringByKey.get(k);
            break;
          }
        }

        const existing = byPhoneOrEmail.get(mapKey);
        if (existing) {
          if ((!existing.name || existing.name === "शिक्षक") && name) existing.name = name;
          if (!existing.email && email) existing.email = email;
          if (!existing.schoolName && schoolName) existing.schoolName = schoolName;
          if (isPaid) existing.isPaid = true;
          if (expInfo && !existing.expiryDateIso) {
            existing.expiringSection = expInfo.section;
            existing.expiryDateIso = expInfo.expiryIso;
          }
          return;
        }

        byPhoneOrEmail.set(mapKey, {
          id,
          name,
          phone,
          email,
          schoolName,
          isPaid,
          expiringSection: expInfo?.section,
          expiryDateIso: expInfo?.expiryIso,
        });
      };

      snapTeachers.docs.forEach((d) => addRecord(d.id, d.data()));
      snapUsers.docs.forEach((d) => addRecord(d.id, d.data()));
      snapLogged.docs.forEach((d) => addRecord(d.id, d.data()));

      // Also include phone-only records from teacher_module_payments
      snapPay.docs.forEach((d) => {
        const data = d.data();
        if (data?.teacherPhone) {
          addRecord(data.teacherId || d.id, {
            fullName: data.teacherName,
            email: data.teacherEmail,
            phone: data.teacherPhone,
            role: "teacher",
          });
        }
      });

      const list = Array.from(byPhoneOrEmail.values()).sort((a, b) => a.name.localeCompare(b.name));
      setTeachers(list);
      try {
        sessionStorage.setItem(WA_TEACHERS_CACHE_KEY, JSON.stringify({ ts: Date.now(), list }));
      } catch {
        // ignore storage errors
      }
    } catch (err) {
      console.error("Failed loading teachers:", err);
      toast.error("शिक्षकांची यादी लोड करताना त्रुटी आली.");
    } finally {
      setLoadingTeachers(false);
    }
  };

  const loadLogs = async () => {
    setLoadingLogs(true);
    try {
      const q = query(collection(db, "whatsapp_logs"), orderBy("createdAt", "desc"), limit(100));
      const snap = await getDocs(q).catch(() => getDocs(query(collection(db, "whatsapp_logs"), limit(100))));
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as WhatsAppLogEntry[];
      items.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
      setLogs(items.slice(0, 100));
    } catch (err) {
      console.error("Failed loading logs:", err);
    } finally {
      setLoadingLogs(false);
    }
  };

  const loadConversations = async () => {
    setLoadingConversations(true);
    try {
      const res = await fetchWhatsAppConversations(50);
      if (res?.success && Array.isArray(res.data)) {
        setConversations(res.data);
      } else {
        toast.error(res?.message || "संभाषणे लोड होऊ शकली नाहीत.");
      }
    } catch (err: any) {
      toast.error(err?.message || "संभाषणे लोड करताना त्रुटी आली.");
    } finally {
      setLoadingConversations(false);
    }
  };

  const openConversation = async (conv: any) => {
    setActiveConv(conv);
    setLoadingMessages(true);
    try {
      const res = await fetchWhatsAppMessages(conv.id || conv._id);
      if (res?.success && Array.isArray(res.data)) {
        setConvMessages(res.data);
      } else {
        setConvMessages([]);
      }
    } catch {
      setConvMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  };

  const loadWebhooks = async () => {
    setLoadingWebhooks(true);
    try {
      const res = await fetchRegisteredWebhooks();
      if (res?.success && Array.isArray(res.data)) {
        setWebhooks(res.data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingWebhooks(false);
    }
  };

  const filteredTeachers = useMemo(() => {
    const q = teacherSearch.trim().toLowerCase();
    return teachers.filter((t) => {
      if (teacherFilter === "expiring" && !t.expiryDateIso) return false;
      if (teacherFilter === "paid" && !t.isPaid) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.phone.includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.schoolName.toLowerCase().includes(q)
      );
    });
  }, [teachers, teacherFilter, teacherSearch]);

  const handleToggleTeacher = (id: string) => {
    setSelectedTeacherIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    if (filteredTeachers.every((t) => selectedTeacherIds.has(t.id))) {
      setSelectedTeacherIds((prev) => {
        const next = new Set(prev);
        filteredTeachers.forEach((t) => next.delete(t.id));
        return next;
      });
    } else {
      setSelectedTeacherIds((prev) => {
        const next = new Set(prev);
        filteredTeachers.forEach((t) => next.add(t.id));
        return next;
      });
    }
  };

  const handleSingleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeWhatsAppPhone(singlePhone);
    if (!normalized) {
      toast.error("कृपया वैध १०-अंकी मोबाईल नंबर टाका (उदा. 9876543210).");
      return;
    }

    setSendingSingle(true);
    try {
      const res = await sendWhatsAppTemplate({
        phone: normalized,
        templateName: selectedTemplate,
        variables: templateDef.variables.map((v, idx) => (varInputs[idx] || "").trim() || v.placeholder),
        recipientName: varInputs[0] || "",
        source: "admin_single",
      });

      if (res.success) {
        toast.success(`WhatsApp मेसेज पाठवला! ID: ${res.messageId || "OK"}`);
        void loadLogs();
      } else {
        toast.error(`पाठवण्यात अडचण: ${res.error || "Unknown error"}`);
      }
    } finally {
      setSendingSingle(false);
    }
  };

  const handleBulkSend = async () => {
    const selected = teachers.filter((t) => selectedTeacherIds.has(t.id));
    if (selected.length === 0) {
      toast.error("कृपया किमान एक शिक्षक निवडा.");
      return;
    }

    if (!confirm(`${selected.length} शिक्षकांना '${templateDef.marathiTitle}' WhatsApp मेसेज पाठवायचा का?`)) {
      return;
    }

    setBulkSending(true);
    setBulkProgress({ done: 0, total: selected.length, sent: 0, failed: 0 });
    let sentCount = 0;
    let failedCount = 0;

    try {
      const summary = await sendBulkWhatsAppTemplate({
        recipients: selected.map((t) => ({
          id: t.id,
          name: t.name,
          phone: t.phone,
          extra: {
            expiringSection: t.expiringSection || "",
            expiryDate: t.expiryDateIso ? formatWhatsAppDate(t.expiryDateIso) : "",
          },
        })),
        templateName: selectedTemplate,
        buildVariables: (recipient) => {
          return templateDef.variables.map((v, idx) => {
            if (idx === 0 && v.autoFromRecipientName) {
              return recipient.name || "शिक्षक";
            }
            if (selectedTemplate === "password_reset") {
              if (idx === 1 && !(varInputs[1] || "").trim() && recipient.extra?.expiringSection) {
                return recipient.extra.expiringSection;
              }
              if (idx === 2 && !(varInputs[2] || "").trim() && recipient.extra?.expiryDate) {
                return recipient.extra.expiryDate;
              }
            }
            return (varInputs[idx] || "").trim() || v.placeholder;
          });
        },
        onProgress: (done, total, lastResult) => {
          if (lastResult.success) sentCount++;
          else failedCount++;
          setBulkProgress({ done, total, sent: sentCount, failed: failedCount });
        },
      });

      toast.success(`Broadcast पूर्ण! पाठवले: ${summary.sent}, अयशस्वी: ${summary.failed}`);
      void loadLogs();
    } finally {
      setBulkSending(false);
    }
  };

  const handleCheckMessageStatus = async (messageId: string) => {
    setCheckingMsgId(messageId);
    try {
      const res = await fetchWhatsAppMessageStatus(messageId);
      if (res?.success && res.data) {
        setLiveStatusMap((prev) => ({
          ...prev,
          [messageId]: {
            status: res.data.status || "unknown",
            error: res.data.error || "",
          },
        }));
      } else {
        toast.error(res?.message || "स्थिती तपासता आली नाही.");
      }
    } finally {
      setCheckingMsgId(null);
    }
  };

  const handleSendTextReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !replyText.trim()) return;
    const phone = activeConv.contact?.phone || activeConv.phone || "";
    if (!phone) {
      toast.error("संपर्काचा फोन नंबर सापडला नाही.");
      return;
    }
    setSendingReply(true);
    try {
      const res = await sendWhatsAppTextReply({ phone, message: replyText.trim() });
      if (res?.success) {
        toast.success("उत्तर पाठवले!");
        setReplyText("");
        void openConversation(activeConv);
      } else {
        toast.error(res?.message || "उत्तर पाठवता आले नाही (24 तासांची विंडो तपासा).");
      }
    } finally {
      setSendingReply(false);
    }
  };

  const handleRegisterWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webhookUrl.startsWith("https://")) {
      toast.error("ITPL साठी सार्वजनिक https:// URL आवश्यक आहे (उदा. Vercel production URL).");
      return;
    }
    setRegisteringWebhook(true);
    try {
      const res = await registerWhatsAppWebhook(webhookUrl);
      if (res?.success) {
        toast.success("Webhook यशस्वीरित्या नोंदवला गेला!");
        void loadWebhooks();
      } else {
        toast.error(res?.message || "Webhook नोंदणी अयशस्वी.");
      }
    } finally {
      setRegisteringWebhook(false);
    }
  };

  const handleDeleteWebhook = async (id: string) => {
    const res = await deleteWhatsAppWebhook(id);
    if (res?.success) {
      toast.success("Webhook काढला.");
      void loadWebhooks();
    } else {
      toast.error(res?.message || "Webhook काढता आला नाही.");
    }
  };

  const liveTemplateStatus = liveTemplates.find((t) => t.name === selectedTemplate);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 pb-24 space-y-6">
        {/* Top Bar */}
        <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-cyan-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-emerald-100 hover:text-white"
            >
              <ChevronLeft className="size-4" /> Back to Admin Hub
            </Link>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight flex items-center gap-3">
              <MessageCircle className="size-8 text-emerald-300" />
              SGK Brainova WhatsApp Hub
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100 font-medium max-w-2xl">
              ITPL Connect अधिकृत मराठी टेम्पलेट्स पाठवा, पेमेंट/नोंदणी संदेश तपासा आणि २४-तासांच्या सपोर्ट चॅट्स हाताळा.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl px-4 py-3 text-xs space-y-1">
              <div className="flex items-center gap-2 font-black">
                {connectionState.loading ? (
                  <Loader2 className="size-4 animate-spin text-amber-300" />
                ) : connectionState.connected ? (
                  <CheckCircle2 className="size-4 text-emerald-300" />
                ) : (
                  <XCircle className="size-4 text-rose-300" />
                )}
                <span>
                  {connectionState.loading
                    ? "ITPL API तपासत आहे..."
                    : connectionState.connected
                      ? "ITPL API Connected"
                      : "API Connection Issue"}
                </span>
              </div>
              <div className="text-[11px] text-emerald-100">
                Approved Templates: <b>{liveTemplates.filter((t) => t.status === "approved").length}</b> / 9 SGK
              </div>
              {connectionState.error && (
                <div className="text-[11px] text-rose-200 max-w-xs truncate">{connectionState.error}</div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => loadTeachers(true)}
                className="px-4 py-3 rounded-2xl bg-white/15 text-white hover:bg-white/25 border border-white/25 font-black text-xs flex items-center gap-2 shadow-md cursor-pointer transition-all"
                title="Firestore मधून शिक्षकांची यादी ताजी करा"
              >
                <RefreshCw className={`size-4 ${loadingTeachers ? "animate-spin" : ""}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={refreshConnectionAndTemplates}
                className="px-4 py-3 rounded-2xl bg-white text-emerald-800 hover:bg-emerald-50 font-black text-xs flex items-center gap-2 shadow-md cursor-pointer transition-all"
              >
                <RefreshCw className={`size-4 ${loadingTemplates ? "animate-spin" : ""}`} />
                <span>Sync API</span>
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("send")}
            className={`flex-1 min-w-[150px] py-3 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeTab === "send" ? "bg-emerald-600 text-white shadow-md" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Send className="size-4" />
            <span>टेम्पलेट पाठवा / Broadcast</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("logs");
              void loadLogs();
            }}
            className={`flex-1 min-w-[150px] py-3 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeTab === "logs" ? "bg-emerald-600 text-white shadow-md" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <History className="size-4" />
            <span>संदेश लॉग ({logs.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("inbox");
              void loadConversations();
            }}
            className={`flex-1 min-w-[150px] py-3 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeTab === "inbox" ? "bg-emerald-600 text-white shadow-md" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Inbox className="size-4" />
            <span>सपोर्ट इनबॉक्स</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("settings");
              void loadWebhooks();
            }}
            className={`flex-1 min-w-[150px] py-3 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-all ${
              activeTab === "settings" ? "bg-emerald-600 text-white shadow-md" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Webhook className="size-4" />
            <span>टेम्पलेट्स व Webhooks</span>
          </button>
        </div>

        {/* TAB 1: SEND & BROADCAST */}
        {activeTab === "send" && (
          <div className="grid lg:grid-cols-12 gap-6">
            {/* Left: Template Selector + Variable Inputs + Live Preview */}
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <Sparkles className="size-5 text-emerald-600" /> १. मराठी टेम्पलेट निवडा
                  </h2>
                  {liveTemplateStatus && (
                    <span
                      className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full ${
                        liveTemplateStatus.status === "approved"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      Meta: {liveTemplateStatus.status} ({liveTemplateStatus.language})
                    </span>
                  )}
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {WHATSAPP_TEMPLATE_LIST.map((tpl) => {
                    const active = tpl.name === selectedTemplate;
                    return (
                      <button
                        key={tpl.name}
                        type="button"
                        onClick={() => setSelectedTemplate(tpl.name)}
                        className={`w-full text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                          active
                            ? "border-emerald-600 bg-emerald-50/70 shadow-xs"
                            : "border-slate-100 hover:border-emerald-200 bg-slate-50/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-black text-sm text-slate-900">{tpl.marathiTitle}</span>
                          <span
                            className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                              tpl.triggerKind === "auto"
                                ? "bg-blue-100 text-blue-700"
                                : tpl.triggerKind === "reminder"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-purple-100 text-purple-700"
                            }`}
                          >
                            {tpl.triggerKind}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {tpl.name} • {tpl.variables.length} var{tpl.variables.length > 1 ? "s" : ""}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {templateDef.warningNote && (
                  <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-900 font-medium">
                    <AlertTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{templateDef.warningNote}</span>
                  </div>
                )}

                {/* Variables */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                    २. व्हेरिएबल्स भरा (Variables)
                  </h3>
                  {templateDef.variables.map((v, idx) => {
                    const isAutoBulkName = sendMode === "bulk" && idx === 0 && v.autoFromRecipientName;
                    return (
                      <div key={v.key} className="space-y-1">
                        <label className="text-xs font-bold text-slate-700 block">{v.label}</label>
                        {isAutoBulkName ? (
                          <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                            Bulk मोडमध्ये प्रत्येक शिक्षकाचे नाव आपोआप वापरले जाईल.
                          </div>
                        ) : (
                          <input
                            type="text"
                            value={varInputs[idx] || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setVarInputs((prev) => {
                                const next = [...prev];
                                next[idx] = val;
                                return next;
                              });
                            }}
                            placeholder={
                              sendMode === "bulk" && selectedTemplate === "password_reset" && idx > 0
                                ? `${v.placeholder} (किंवा रिकामा ठेवल्यास शिक्षकाच्या प्लॅनची मुदत वापरली जाईल)`
                                : v.placeholder
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-emerald-500"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Live Preview */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="text-xs font-black uppercase tracking-wider text-slate-500">
                    Live Marathi Preview
                  </div>
                  <div className="bg-[#E7FFDB] border border-emerald-200 rounded-2xl p-4 text-sm text-slate-900 whitespace-pre-wrap leading-relaxed shadow-inner">
                    {renderTemplatePreview(selectedTemplate, varInputs)}
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Single Send OR Bulk Teacher Broadcast */}
            <div className="lg:col-span-7 space-y-5">
              <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <Users className="size-5 text-emerald-600" /> ३. प्राप्तकर्ता निवडा (Recipients)
                  </h2>
                  <div className="inline-flex bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSendMode("single")}
                      className={`px-4 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-all ${
                        sendMode === "single" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600"
                      }`}
                    >
                      एक नंबर (Single)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSendMode("bulk")}
                      className={`px-4 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-all ${
                        sendMode === "bulk" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600"
                      }`}
                    >
                      सर्व शिक्षक (Bulk: {teachers.length})
                    </button>
                  </div>
                </div>

                {sendMode === "single" ? (
                  <form onSubmit={handleSingleSend} className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-700 block">
                        WhatsApp मोबाईल नंबर (उदा. 9876543210 किंवा 919876543210)
                      </label>
                      <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3.5 py-2.5 focus-within:border-emerald-500">
                        <Phone className="size-4 text-slate-400" />
                        <input
                          type="tel"
                          value={singlePhone}
                          onChange={(e) => setSinglePhone(e.target.value)}
                          placeholder="919876543210"
                          className="w-full text-sm font-bold outline-none bg-transparent"
                          required
                        />
                      </div>
                    </div>

                    {teachers.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[11px] font-bold text-slate-500 block">
                          किंवा नोंदणीकृत शिक्षकामधून निवडा:
                        </span>
                        <select
                          value=""
                          onChange={(e) => {
                            const found = teachers.find((t) => t.id === e.target.value);
                            if (found) {
                              setSinglePhone(found.phone);
                              setVarInputs((prev) => {
                                const next = [...prev];
                                next[0] = found.name;
                                if (selectedTemplate === "password_reset" && found.expiringSection) {
                                  next[1] = found.expiringSection;
                                }
                                if (selectedTemplate === "password_reset" && found.expiryDateIso) {
                                  next[2] = formatWhatsAppDate(found.expiryDateIso);
                                }
                                return next;
                              });
                            }
                          }}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50"
                        >
                          <option value="">-- शिक्षक निवडा --</option>
                          {teachers.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} ({t.phone}) {t.schoolName ? `- ${t.schoolName}` : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={sendingSingle}
                      className="w-full py-3.5 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
                    >
                      {sendingSingle ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                      <span>{sendingSingle ? "पाठवत आहे..." : "WhatsApp मेसेज पाठवा"}</span>
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-2 justify-between">
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { id: "all", label: `सर्व (${teachers.length})` },
                          { id: "paid", label: `Paid (${teachers.filter((t) => t.isPaid).length})` },
                          { id: "expiring", label: `Expiring Soon (${teachers.filter((t) => t.expiryDateIso).length})` },
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setTeacherFilter(f.id as any)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                              teacherFilter === f.id
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={handleSelectAllFiltered}
                        className="px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-black cursor-pointer"
                      >
                        {filteredTeachers.length > 0 && filteredTeachers.every((t) => selectedTeacherIds.has(t.id))
                          ? "Deselect All"
                          : `Select All (${filteredTeachers.length})`}
                      </button>
                    </div>

                    <div className="flex items-center gap-2 border border-slate-200 rounded-xl px-3.5 py-2">
                      <Search className="size-4 text-slate-400" />
                      <input
                        type="text"
                        value={teacherSearch}
                        onChange={(e) => setTeacherSearch(e.target.value)}
                        placeholder="शिक्षक नाव, फोन नंबर किंवा शाळा शोधा..."
                        className="w-full text-xs font-medium outline-none"
                      />
                    </div>

                    {loadingTeachers ? (
                      <div className="py-10 flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
                        <Loader2 className="size-4 animate-spin text-emerald-600" /> शिक्षकांची यादी लोड होत आहे...
                      </div>
                    ) : filteredTeachers.length === 0 ? (
                      <div className="py-10 text-center text-xs font-bold text-slate-500 bg-slate-50 rounded-2xl">
                        या फिल्टरमध्ये मोबाईल नंबर असलेले शिक्षक सापडले नाहीत.
                      </div>
                    ) : (
                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                        {filteredTeachers.map((t) => {
                          const checked = selectedTeacherIds.has(t.id);
                          return (
                            <label
                              key={t.id}
                              className={`flex items-center justify-between gap-3 p-3 cursor-pointer hover:bg-slate-50 ${
                                checked ? "bg-emerald-50/50" : ""
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleTeacher(t.id)}
                                  className="size-4 accent-emerald-600 rounded"
                                />
                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-slate-900 truncate">{t.name}</div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    +{t.phone} {t.schoolName ? `• ${t.schoolName}` : ""}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {t.isPaid && (
                                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                                    PAID
                                  </span>
                                )}
                                {t.expiryDateIso && (
                                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                    Exp: {formatWhatsAppDate(t.expiryDateIso)}
                                  </span>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}

                    {bulkProgress && (
                      <div className="p-3.5 rounded-2xl bg-slate-900 text-white text-xs space-y-2">
                        <div className="flex justify-between font-black">
                          <span>
                            प्रगती: {bulkProgress.done} / {bulkProgress.total}
                          </span>
                          <span>
                            पाठवले: {bulkProgress.sent} | अयशस्वी: {bulkProgress.failed}
                          </span>
                        </div>
                        <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 transition-all"
                            style={{ width: `${Math.round((bulkProgress.done / Math.max(1, bulkProgress.total)) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={bulkSending || selectedTeacherIds.size === 0}
                      onClick={handleBulkSend}
                      className="w-full py-3.5 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
                    >
                      {bulkSending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                      <span>
                        {bulkSending
                          ? "Broadcast सुरू आहे..."
                          : `निवडलेल्या ${selectedTeacherIds.size} शिक्षकांना Personalized मेसेज पाठवा`}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SENT LOGS & LIVE META STATUS */}
        {activeTab === "logs" && (
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                <History className="size-5 text-emerald-600" /> पाठवलेले WhatsApp संदेश (Logs)
              </h2>
              <button
                type="button"
                onClick={loadLogs}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-black flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`size-3.5 ${loadingLogs ? "animate-spin" : ""}`} /> Refresh
              </button>
            </div>

            {loadingLogs ? (
              <div className="py-12 flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
                <Loader2 className="size-4 animate-spin" /> लॉग्स लोड होत आहेत...
              </div>
            ) : logs.length === 0 ? (
              <div className="py-12 text-center text-sm font-bold text-slate-500">
                अजून कोणताही WhatsApp संदेश पाठवलेला नाही.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                      <th className="py-3 px-3">वेळ</th>
                      <th className="py-3 px-3">शिक्षक / नंबर</th>
                      <th className="py-3 px-3">टेम्पलेट</th>
                      <th className="py-3 px-3">व्हेरिएबल्स</th>
                      <th className="py-3 px-3">स्थिती</th>
                      <th className="py-3 px-3">Meta Live Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {logs.map((log) => {
                      const live = log.messageId ? liveStatusMap[log.messageId] : undefined;
                      return (
                        <tr key={log.id} className="hover:bg-slate-50">
                          <td className="py-3 px-3 whitespace-nowrap text-slate-500">
                            {log.createdAt ? new Date(log.createdAt).toLocaleString("en-IN") : "-"}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900">{log.recipientName || "-"}</div>
                            <div className="text-[11px] font-mono text-slate-500">+{log.phone}</div>
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-slate-800">
                            {log.templateName}
                            {log.source && (
                              <span className="block text-[10px] font-sans text-slate-400">{log.source}</span>
                            )}
                          </td>
                          <td className="py-3 px-3 max-w-xs truncate text-slate-600">
                            {Array.isArray(log.variables) ? log.variables.join(" | ") : "-"}
                          </td>
                          <td className="py-3 px-3">
                            {log.success ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-black text-[10px]">
                                <CheckCircle2 className="size-3" /> {log.status || "sent"}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-black text-[10px]">
                                <XCircle className="size-3" /> failed
                              </span>
                            )}
                            {log.error && <div className="text-[10px] text-rose-600 mt-1">{log.error}</div>}
                          </td>
                          <td className="py-3 px-3">
                            {log.messageId ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={checkingMsgId === log.messageId}
                                  onClick={() => handleCheckMessageStatus(log.messageId!)}
                                  className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-black text-[10px] cursor-pointer"
                                >
                                  {checkingMsgId === log.messageId ? "..." : "Check Status"}
                                </button>
                                {live && (
                                  <span className="text-[11px] font-black text-slate-800 uppercase">
                                    {live.status}
                                    {live.error ? ` (${live.error})` : ""}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: 24H SUPPORT INBOX */}
        {activeTab === "inbox" && (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <MessageSquare className="size-4 text-emerald-600" /> अलीकडील संभाषणे
                </h2>
                <button
                  type="button"
                  onClick={loadConversations}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-black cursor-pointer"
                >
                  <RefreshCw className={`size-3.5 ${loadingConversations ? "animate-spin" : ""}`} />
                </button>
              </div>

              {loadingConversations ? (
                <div className="py-10 text-center text-xs font-bold text-slate-500">लोड होत आहे...</div>
              ) : conversations.length === 0 ? (
                <div className="py-10 text-center text-xs font-bold text-slate-500">
                  कोणतीही संभाषणे सापडली नाहीत.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[500px] overflow-y-auto">
                  {conversations.map((c) => {
                    const cid = c.id || c._id;
                    const isSelected = (activeConv?.id || activeConv?._id) === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => openConversation(c)}
                        className={`w-full text-left p-3.5 hover:bg-slate-50 cursor-pointer rounded-xl ${
                          isSelected ? "bg-emerald-50" : ""
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <span className="font-black text-sm text-slate-900">
                            {c.contact?.name || c.contact_name || c.phone || "Contact"}
                          </span>
                          <span className="text-[10px] font-bold text-slate-400 uppercase">{c.status || "open"}</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {c.contact?.phone || c.phone || ""}
                        </div>
                        {c.last_message && (
                          <div className="text-xs text-slate-600 truncate mt-1">
                            {typeof c.last_message === "string" ? c.last_message : c.last_message?.body || ""}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-5 shadow-sm flex flex-col min-h-[450px]">
              {!activeConv ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-sm font-bold gap-2">
                  <Inbox className="size-10" />
                  <span>संदेश पाहण्यासाठी डावीकडून संभाषण निवडा</span>
                </div>
              ) : (
                <>
                  <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="font-black text-slate-900">
                        {activeConv.contact?.name || activeConv.contact_name || "Contact"}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {activeConv.contact?.phone || activeConv.phone}
                      </div>
                    </div>
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                      Free-form reply works within 24h of user message
                    </span>
                  </div>

                  <div className="flex-1 py-4 space-y-2.5 max-h-[340px] overflow-y-auto">
                    {loadingMessages ? (
                      <div className="text-center text-xs font-bold text-slate-500 py-8">Loading messages...</div>
                    ) : convMessages.length === 0 ? (
                      <div className="text-center text-xs font-bold text-slate-400 py-8">No messages yet.</div>
                    ) : (
                      convMessages.map((m, idx) => {
                        const outbound = m.direction === "outbound" || m.from_me === true;
                        return (
                          <div
                            key={m.id || idx}
                            className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                              outbound
                                ? "ml-auto bg-emerald-600 text-white"
                                : "mr-auto bg-slate-100 text-slate-900"
                            }`}
                          >
                            <div className="whitespace-pre-wrap">{m.body || m.text || m.template_name || "[Media]"}</div>
                            <div className={`text-[10px] mt-1 ${outbound ? "text-emerald-100" : "text-slate-400"}`}>
                              {m.status || ""}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <form onSubmit={handleSendTextReply} className="pt-3 border-t border-slate-100 flex gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="२४ तासांच्या आत उत्तर टाइप करा..."
                      className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-sm outline-none focus:border-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={sendingReply || !replyText.trim()}
                      className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer disabled:opacity-50"
                    >
                      {sendingReply ? "..." : "Send"}
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: TEMPLATES & WEBHOOKS */}
        {activeTab === "settings" && (
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Settings className="size-5 text-emerald-600" /> ITPL Live Meta Templates ({liveTemplates.length})
                </h2>
                <button
                  type="button"
                  onClick={refreshConnectionAndTemplates}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-black cursor-pointer"
                >
                  Sync
                </button>
              </div>
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                {liveTemplates.map((t) => (
                  <div key={t.id || t.name} className="p-3.5 rounded-2xl border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-black text-xs text-slate-900">{t.name}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          {t.language}
                        </span>
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                            t.status === "approved"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {t.status}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 whitespace-pre-wrap">{t.body}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Globe className="size-5 text-emerald-600" /> Webhook Registration
              </h2>
              <p className="text-xs text-slate-500 font-medium leading-relaxed">
                नोंदणी आणि पेमेंटचे मेसेज प्राप्त झाल्यावर वापरकर्त्यांचे रिप्लाय आणि डिलिव्हरी स्टेटस मिळवण्यासाठी तुमची Live HTTPS URL येथे नोंदवा.
              </p>

              <form onSubmit={handleRegisterWebhook} className="space-y-3">
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://your-domain.com/api/whatsapp-webhook"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono outline-none focus:border-emerald-500"
                  required
                />
                <button
                  type="submit"
                  disabled={registeringWebhook}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer disabled:opacity-50"
                >
                  {registeringWebhook ? "नोंदवत आहे..." : "Webhook नोंदवा (Register Webhook)"}
                </button>
              </form>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="text-xs font-black text-slate-700 flex items-center justify-between">
                  <span>Registered Webhooks ({webhooks.length})</span>
                  <button
                    type="button"
                    onClick={loadWebhooks}
                    className="text-[11px] text-emerald-700 font-bold cursor-pointer"
                  >
                    Reload
                  </button>
                </div>

                {loadingWebhooks ? (
                  <div className="text-xs text-slate-400">Loading...</div>
                ) : webhooks.length === 0 ? (
                  <div className="text-xs text-slate-400">कोणताही webhook नोंदवलेला नाही.</div>
                ) : (
                  <div className="space-y-2">
                    {webhooks.map((w) => (
                      <div
                        key={w.id || w._id}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-bold text-slate-800 truncate">{w.url}</div>
                          <div className="text-[10px] text-slate-500">
                            {Array.isArray(w.events) ? w.events.join(", ") : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteWebhook(w.id || w._id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete webhook"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
