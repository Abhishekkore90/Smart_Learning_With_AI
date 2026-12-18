import React, { useState } from "react";
import { Share2, Copy, Check } from "lucide-react";
import { shareUrlToWhatsApp, copyUrlToClipboard, getCurrentShareUrl } from "@/utils/shareLinkHelper";

interface ShareLinkBarProps {
  shareTitle?: string;
  customUrl?: string;
  compact?: boolean;
  className?: string;
}

export const ShareLinkBar: React.FC<ShareLinkBarProps> = ({
  shareTitle,
  customUrl,
  compact = false,
  className = "",
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyUrlToClipboard(customUrl || getCurrentShareUrl());
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleWhatsApp = () => {
    shareUrlToWhatsApp(customUrl || getCurrentShareUrl(), shareTitle);
  };

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <button
        type="button"
        onClick={handleWhatsApp}
        className={`inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm transition-all active:scale-95 cursor-pointer ${
          compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-xs sm:text-sm"
        }`}
      >
        <Share2 className="w-3.5 h-3.5" />
        <span>📲 WhatsApp वर शेअर करा</span>
      </button>

      <button
        type="button"
        onClick={handleCopy}
        className={`inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 font-bold shadow-xs transition-all active:scale-95 cursor-pointer ${
          compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-xs sm:text-sm"
        }`}
      >
        {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
        <span>{copied ? "कॉपी झाले ✓" : "🔗 लिंक कॉपी करा"}</span>
      </button>
    </div>
  );
};
