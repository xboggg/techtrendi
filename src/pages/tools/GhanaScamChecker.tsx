import { useState, useRef, useCallback } from "react";
import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { HelpCircle, Shield, ShieldAlert, ShieldCheck, AlertTriangle, Search, Upload, ImageIcon, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { VisitingGhanaLink } from "@/components/visit/VisitingGhanaLink";
import { SafetyCheckerSlot } from "@/components/safety-checker/SafetyCheckerSlot";
import { SAFETY_CHECKER_ON } from "@/config/safetyChecker";
import { checkMessage, NUMBER_PATTERNS, type ScamIndicator } from "@/lib/scamPatterns";

// The original checker. Also the fallback for the new one (see SafetyCheckerSlot).
function ExistingChecker() {
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<"message" | "number">("message");
  const [checked, setChecked] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrImage, setOcrImage] = useState<string | null>(null);
  // Shown when a picture gives no usable words. It must never go into the box: the checker
  // would then "check" our own sentence and answer as if the picture were fine.
  const [ocrProblem, setOcrProblem] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const runOCR = useCallback(async (imageFile: File | Blob) => {
    setOcrLoading(true);
    setOcrProblem(false);
    setChecked(false);
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng");
      const imageUrl = URL.createObjectURL(imageFile);
      setOcrImage(imageUrl);
      const { data: { text } } = await worker.recognize(imageFile);
      await worker.terminate();
      const cleaned = text.replace(/\n{3,}/g, "\n\n").trim();
      // Fewer than 3 real words means the picture was blurry or had no writing.
      const readable = (cleaned.match(/[a-z]{3,}/gi) || []).length >= 3;
      setInput(readable ? cleaned : "");
      setOcrProblem(!readable);
      setMode("message");
    } catch {
      setInput("");
      setOcrProblem(true);
    }
    setOcrLoading(false);
  }, []);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith("image/")) runOCR(file);
  };

  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        e.preventDefault();
        const blob = item.getAsFile();
        if (blob) runOCR(blob);
        return;
      }
    }
  }, [runOCR]);

  const clearImage = () => {
    setOcrImage(null);
    setOcrProblem(false);
    setInput("");
    setChecked(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  let indicators: ScamIndicator[] = [];
  let verdict: "high" | "medium" | "low" | "clear" | null = null;
  if (checked && input.trim()) {
    if (mode === "message") {
      ({ indicators, verdict } = checkMessage(input));
    } else {
      for (const p of NUMBER_PATTERNS) {
        if (p.pattern.test(input.replace(/\s/g, ""))) {
          indicators.push({ label: p.label, risk: p.risk, description: p.description });
        }
      }
      const highCount = indicators.filter(i => i.risk === "high").length;
      const medCount = indicators.filter(i => i.risk === "medium").length;
      // An ordinary Ghana number is not a warning sign, so it never raises the verdict.
      const warnings = indicators.filter(i => i.risk !== "low").length;
      verdict = highCount >= 2 ? "high" : highCount === 1 || medCount >= 2 ? "medium" : warnings > 0 ? "low" : "clear";
    }
  }

  const RISK_CONFIG = {
    high: { icon: ShieldAlert, color: "text-red-600", bg: "bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-800/40", label: "This looks like a scam", msg: "Do not send money, tap any link, or share your PIN or code. Report it: call or text 292 (Cyber Security Authority, free, day and night)." },
    medium: { icon: AlertTriangle, color: "text-amber-600", bg: "bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800/40", label: "Be careful: some warning signs", msg: "Before you do anything, check with the person or company another way, for example on a number you already know." },
    low: { icon: AlertTriangle, color: "text-blue-600", bg: "bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-800/40", label: "Check this first", msg: "We saw one small thing. Call the person or company on a number you already know before you pay or tap." },
    clear: { icon: HelpCircle, color: "text-slate-600 dark:text-slate-200", bg: "bg-slate-100 border-slate-300 dark:bg-slate-800/40 dark:border-slate-600/50", label: "We can't tell", msg: "We didn't find the usual scam signs, but that doesn't prove it is real. Before you pay or share anything, call the person or company on a number you already know." },
  };

  return (
    <>
      {/* Mode toggle */}
      <div className="flex gap-2 mb-5">
        {(["message", "number"] as const).map(m => (
          <button
            key={m}
            onClick={() => { setMode(m); setChecked(false); setInput(""); setOcrImage(null); setOcrProblem(false); }}
            className={cn(
              "flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all",
              mode === m ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:border-primary"
            )}
          >
            {m === "message" ? "Check a Message" : "Check a Number"}
          </button>
        ))}
      </div>

      {/* Input area */}
      <div className="bg-card border border-border rounded-2xl p-5 mb-4">
        {mode === "message" ? (
          <>
            {/* Screenshot upload area */}
            <div className="flex gap-2 mb-3">
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={ocrLoading}
                className="flex items-center gap-2 px-4 py-2 bg-muted border border-dashed border-border rounded-xl text-sm text-muted-foreground hover:border-primary hover:text-primary transition-all"
              >
                {ocrLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {ocrLoading ? "Reading screenshot..." : "Upload screenshot"}
              </button>
              <span className="text-xs text-muted-foreground self-center">or paste image (Ctrl+V)</span>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
            </div>

            {/* OCR preview */}
            {ocrImage && (
              <div className="relative mb-3 rounded-xl overflow-hidden border border-border">
                <img src={ocrImage} alt="Uploaded screenshot" className="w-full max-h-48 object-contain bg-muted" />
                <button onClick={clearImage} className="absolute top-2 right-2 p-1 bg-background/80 rounded-full hover:bg-background">
                  <X className="w-4 h-4 text-foreground" />
                </button>
                {ocrLoading && (
                  <div className="absolute inset-0 bg-background/70 flex items-center justify-center gap-2">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <span className="text-sm font-medium">Extracting text from image...</span>
                  </div>
                )}
              </div>
            )}

            {ocrProblem && (
              <p role="alert" className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-900 dark:border-amber-700/50 dark:bg-amber-950/30 dark:text-amber-200">
                We couldn't read the words in this picture. Try a clearer screenshot, or type the message in the box below.
              </p>
            )}

            <textarea
              value={input}
              onChange={e => { setInput(e.target.value); setChecked(false); setOcrProblem(false); }}
              onPaste={handlePaste}
              placeholder="Paste the suspicious message here, or upload/paste a screenshot above..."
              rows={5}
              className="w-full bg-muted rounded-xl p-4 text-sm border border-border focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />

            {!ocrImage && (
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                <ImageIcon className="w-3.5 h-3.5" />
                You can also paste a screenshot directly into the text area (Ctrl+V / Cmd+V)
              </p>
            )}
          </>
        ) : (
          <input
            type="tel"
            value={input}
            onChange={e => { setInput(e.target.value); setChecked(false); }}
            placeholder="e.g. 0244123456 or +233244123456"
            className="w-full bg-muted rounded-xl px-4 py-4 text-base border border-border focus:outline-none focus:ring-2 focus:ring-primary"
          />
        )}

        <button
          onClick={() => setChecked(true)}
          disabled={!input.trim() || ocrLoading}
          className="mt-4 w-full flex items-center justify-center gap-2 py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
        >
          <Search className="w-4 h-4" />
          Check for Scam Patterns
        </button>
      </div>

      {/* Result */}
      {verdict && (() => {
        const cfg = RISK_CONFIG[verdict];
        const Icon = cfg.icon;
        return (
          <div className={cn("rounded-2xl border p-5 mb-4", cfg.bg)}>
            <div className="flex items-center gap-3 mb-3">
              <Icon className={cn("w-6 h-6", cfg.color)} />
              <h2 className={cn("text-lg font-bold", cfg.color)}>{cfg.label}</h2>
            </div>
            <p className="text-sm text-foreground mb-4">{cfg.msg}</p>

            {indicators.length > 0 && (
              <div className="space-y-3">
                {indicators.map((ind, i) => (
                  <div key={i} className="bg-background/60 rounded-xl p-3 border border-border/50">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full",
                        ind.risk === "high" ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                        : ind.risk === "medium" ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                        : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300")}>
                        {ind.risk === "high" ? "BIG SIGN" : ind.risk === "medium" ? "SMALL SIGN" : "NOTE"}
                      </span>
                      <span className="text-sm font-semibold text-foreground">{ind.label}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{ind.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}
    </>
  );
}

export default function GhanaScamChecker() {
  return (
    <Layout>
      <SEOHead
        title="Ghana Scam Pattern Checker — Spot MoMo Fraud, Fake Vendors & SMS Scams"
        description="Upload a screenshot or paste a suspicious message to check for Ghana scam patterns. Covers MoMo fraud, fake food vendors, advance payment scams, and more."
        canonical="/tools/ghana-scam-checker"
        keywords={["Ghana scam checker", "mobile money scam Ghana", "MoMo fraud detector", "fake Pizzaman scam", "SMS scam Ghana", "online shop scam Ghana"]}
      />

      <div className={cn("container mx-auto px-4 py-16 md:py-20", SAFETY_CHECKER_ON ? "max-w-5xl" : "max-w-2xl")}>
        <div className="text-center mb-10">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-red-500 to-orange-600 flex items-center justify-center mx-auto mb-5">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
            Ghana Scam Pattern Checker
          </h1>
          <p className="text-muted-foreground text-lg">
            Paste a message, upload a screenshot, or enter a number to check for known scam patterns.
          </p>
        </div>

        <div className="mb-5 flex items-start gap-3 rounded-xl border border-green-500/20 bg-green-500/10 p-4">
          <ShieldCheck className="w-5 h-5 text-green-600 dark:text-green-400 shrink-0 mt-0.5" />
          <p className="text-sm text-foreground">
            <strong>Made to protect you.</strong> Paste a suspicious message <em>you have received</em> to check it against known scam patterns — we do not keep your messages. This tool is for your own safety, not for creating or testing scams.
          </p>
        </div>

        <SafetyCheckerSlot legacy={<ExistingChecker />} />

        {/* Scam types */}
        <div className="bg-card border border-border rounded-2xl p-5">
          <h3 className="font-semibold text-foreground mb-3">Common Ghana Scam Types to Know</h3>
          <div className="space-y-2 text-sm text-muted-foreground">
            {[
              ["🍕 Fake Food Vendor", "Scammers use names like 'Pizzaman Ghana' or 'Chickenman Delivery' on WhatsApp and social media. They collect advance payment then disappear or deliver nothing."],
              ["📦 Advance Payment Trap", "Any seller asking you to pay before delivery or inspection — especially for electronics, phones, clothing, or house rentals — is high risk. Inspect before you pay."],
              ["📲 MoMo Reversal", "Someone sends you money 'by mistake' and asks you to return it. The original transfer later reverses."],
              ["💸 Fake Delivery Fee", "SMS claiming your package needs a small fee (GHS 3–10) to be released. Link steals your card details."],
              ["🎰 Lottery/Telecom Prize", "You've 'won' a prize from MTN, Telecel or AT. Requires a fee to claim. There is no prize."],
              ["🐷 Pig Butchering", "Friendly 'wrong number' contact that builds trust before introducing a guaranteed crypto investment."],
              ["💼 Fake Job Offer", "Work-from-home job requiring an upfront payment for 'registration' or 'training materials.'"],
              ["🔑 OTP Phishing", "Caller claims to be your bank and needs the code sent to your phone to 'verify' your account."],
            ].map(([title, desc]) => (
              <div key={String(title)} className="flex gap-2 py-2 border-b border-border/50 last:border-0">
                <div><strong className="text-foreground">{title}:</strong> {desc}</div>
              </div>
            ))}
          </div>
        </div>

        <VisitingGhanaLink className="mt-5" />

        <p className="text-xs text-muted-foreground mt-4 text-center">
          Report scams to the Cyber Security Authority: call or text 292 · WhatsApp 0501603111. Police: 18555 or 191
        </p>
      </div>
    </Layout>
  );
}
