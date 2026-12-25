import { MessageCircle, Phone } from "lucide-react";
import { trackEvents } from "@/lib/gtag";
import { recordSponsorClick, type Sponsor, type SponsorClickKind } from "@/data/sponsors";

const count = (s: Sponsor, kind: Extract<SponsorClickKind, "whatsapp" | "call">, pathname: string) => {
  trackEvents.sponsorClick(s.slug, kind, pathname);
  recordSponsorClick(s.slug, kind, pathname);
};
const base = "flex min-h-[52px] items-center justify-center gap-2 rounded-[14px] px-4 text-[17px] font-bold transition";

export function WhatsAppButton({ s, pathname, label, message, className = "" }: { s: Sponsor; pathname: string; label: string; message?: string; className?: string }) {
  return (
    <a
      href={`https://wa.me/${s.phone}?text=${encodeURIComponent(message || s.whatsappMessage)}`}
      target="_blank"
      rel="sponsored nofollow noopener noreferrer"
      onClick={() => count(s, "whatsapp", pathname)}
      className={`${base} bg-[#25D366] text-[#06281a] hover:brightness-105 ${className}`}
    >
      <MessageCircle aria-hidden className="h-5 w-5" /> {label}
    </a>
  );
}

export function CallButton({ s, pathname, className = "" }: { s: Sponsor; pathname: string; className?: string }) {
  return (
    <a
      href={`tel:+${s.phone}`}
      rel="sponsored nofollow"
      onClick={() => count(s, "call", pathname)}
      aria-label={`Call ${s.phoneDisplay}`}
      className={`${base} border-2 border-white text-white hover:bg-white/10 ${className}`}
    >
      <Phone aria-hidden className="h-5 w-5" /> {s.phoneDisplay}
    </a>
  );
}
