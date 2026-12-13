import { useState, useMemo } from "react";
import { Layout } from "@/components/layout/Layout";
import { SEOHead } from "@/components/seo/SEOHead";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Smartphone, ArrowDownToLine, Info } from "lucide-react";
import { GhanaFlag } from "@/components/ui/ghana-flag";
import { VisitingGhanaLink } from "@/components/visit/VisitingGhanaLink";

// ---------------------------------------------------------------------------
// FEE RULES — checked 28 November 2026. E-Levy ABOLISHED (2 April 2025) -> no levy.
// Only numbers we can point to a source for. If a network does not publish a fee,
// the calculator says so instead of guessing (AT Money publishes no fee table at all).
//  - MTN cash-out: MTN's own sheet "Momo pricing and limit changes" (in force 1 March 2024):
//    under GHS 50 = GHS 0.50; GHS 50-2,000 = 1%; GHS 2,000 and above = GHS 20 flat.
//  - MTN send: free up to GHS 100 (MTN); 0.75% above, max GHS 7.50 = reported by Ghana
//    news/guide sites (MTN publishes no transfer table).
//  - Telecel Cash: Telecel's tariff page telecel.com.gh/personal/mobile/offers/tariffs/
//    (also reported by 3News, 24 Nov 2026). The page shows a second, older-looking list
//    with "GH 10 above GH 1,000" for withdrawals; we use the main table.
// Maintainer: update RATES_AS_OF + the bands if a network changes its fees.
// ---------------------------------------------------------------------------
const RATES_AS_OF = "28 November 2026";

type Band = { upTo: number; flat?: number; pct?: number };
type Action = "send" | "offnet" | "cashout";

interface Provider {
  id: string;
  name: string;
  emoji: string;
  /** null = the network does not publish this fee */
  fees: Record<Action, Band[] | null>;
  source: string;
  check: string;
}

// fee = first band whose upTo >= amount; flat OR pct of amount.
function feeFromBands(bands: Band[], amount: number): number {
  for (const b of bands) {
    if (amount <= b.upTo) {
      if (b.flat !== undefined) return b.flat;
      if (b.pct !== undefined) return amount * b.pct;
      return 0;
    }
  }
  const last = bands[bands.length - 1];
  return last.flat ?? (last.pct ? amount * last.pct : 0);
}

const PROVIDERS: Provider[] = [
  {
    id: "mtn",
    name: "MTN MoMo",
    emoji: "💛",
    fees: {
      send: [
        { upTo: 100, flat: 0 }, // free up to GHS 100 (MTN)
        { upTo: 999.99, pct: 0.0075 }, // 0.75% (reported)
        { upTo: Infinity, flat: 7.5 }, // max GHS 7.50 (reported)
      ],
      offnet: null,
      cashout: [
        { upTo: 49.99, flat: 0.5 },
        { upTo: 1999.99, pct: 0.01 },
        { upTo: Infinity, flat: 20 },
      ],
    },
    source: "Cash-out: MTN's own fee sheet. Sending: free up to GH₵100 says MTN; the fee above that is as reported by Ghana news sites, because MTN does not publish a table.",
    check: "Dial *170# and look at the fee shown before you confirm.",
  },
  {
    id: "telecel",
    name: "Telecel Cash",
    emoji: "❤️",
    fees: {
      send: [{ upTo: Infinity, flat: 0 }], // "Free P2P" in every band
      offnet: [
        { upTo: 100, flat: 0 },
        { upTo: 1000, pct: 0.005 },
        { upTo: Infinity, flat: 5 },
      ],
      cashout: [
        { upTo: 50, flat: 0.5 },
        { upTo: 2000, pct: 0.01 },
        { upTo: Infinity, flat: 20 },
      ],
    },
    source: "Telecel's own tariff page (telecel.com.gh). Sending to a person who is not registered on Telecel Cash costs 2%.",
    check: "Check the fee shown on your phone before you confirm.",
  },
  {
    id: "at",
    name: "AT Money",
    emoji: "💙",
    fees: { send: null, offnet: null, cashout: null },
    source: "AT does not publish its Money fees online. Its terms say the fees are in a user guide at AT shops and agents.",
    check: "Ask at an AT shop or agent, or call AT on 100.",
  },
];

const ACTIONS: { id: Action; label: string; short: string }[] = [
  { id: "send", label: "Send money (same network)", short: "send" },
  { id: "offnet", label: "Send to another network", short: "send to another network" },
  { id: "cashout", label: "Cash out (withdraw at agent)", short: "cash out" },
];

function formatGHS(value: number): string {
  return `GHS ${value.toLocaleString("en-GH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function MoMoFeeCalculator() {
  const [providerId, setProviderId] = useState("mtn");
  const [action, setAction] = useState<Action>("send");
  const [amount, setAmount] = useState<string>("500");

  const result = useMemo(() => {
    const provider = PROVIDERS.find((p) => p.id === providerId)!;
    const amt = Math.max(0, parseFloat(amount) || 0);
    const bands = provider.fees[action];
    const fee = bands ? feeFromBands(bands, amt) : null;
    const total = amt + (fee ?? 0); // sender always pays the fee on top of the amount
    const effectivePct = amt > 0 && fee !== null ? (fee / amt) * 100 : 0;
    return { provider, amt, fee, total, effectivePct };
  }, [providerId, action, amount]);
  const actionInfo = ACTIONS.find((x) => x.id === action)!;

  return (
    <Layout>
      <SEOHead
        title="MoMo Fee Calculator Ghana 2026 - MTN, Telecel Cash & AT Money Charges"
        description="Work out MTN MoMo and Telecel Cash fees in Ghana: sending, sending to another network and cash-out at an agent. Fees from the networks' own pages, no E-Levy. Free, no sign-up."
        canonical="/tools/momo-fee-calculator"
        keywords={["momo fee calculator", "mtn momo charges ghana", "mobile money fees ghana", "telecel cash charges", "at money charges", "cash out fee ghana", "e-levy abolished"]}
      />

      <div className="min-h-screen bg-gradient-to-b from-background to-muted/30">
        <div className="container mx-auto max-w-3xl px-4 py-8 md:py-12">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-3">
              {/* Was a flag emoji, which Windows renders as the
                  letters "GH". The SVG renders everywhere. */}
              <GhanaFlag className="inline-block w-7 h-5 rounded align-[-0.1em] mr-1" />{" "}
              MoMo Fee Calculator
            </h1>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              See what MTN MoMo and Telecel Cash charge to send money or cash out
              in Ghana. Fees taken from the networks' own pages, with no E-Levy.
            </p>
          </div>

          {/* E-Levy banner */}
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-green-500/20 bg-green-500/10 p-4">
            <Info className="w-5 h-5 text-green-600 dark:text-green-400 shrink-0 mt-0.5" />
            <p className="text-sm text-foreground">
              <strong>No E-Levy.</strong> The 1% Electronic Transfer Levy was
              abolished on 2 April 2025, so it no longer applies to your MoMo
              transactions. Any calculator still adding it is out of date.
            </p>
          </div>

          {/* Inputs */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-xl">Your transaction</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="provider">Network</Label>
                  <Select value={providerId} onValueChange={setProviderId}>
                    <SelectTrigger id="provider">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROVIDERS.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.emoji} {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="action">Transaction</Label>
                  <Select value={action} onValueChange={(v) => setAction(v as Action)}>
                    <SelectTrigger id="action">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ACTIONS.map((x) => (
                        <SelectItem key={x.id} value={x.id}>{x.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Amount (GHS)</Label>
                <Input
                  id="amount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 500"
                  className="text-lg"
                />
              </div>
            </CardContent>
          </Card>

          {/* Result */}
          <Card className="border-primary/30 shadow-lg">
            <CardContent className="pt-6">
              <div className="text-center mb-6">
                <div className="flex items-center justify-center gap-2 text-muted-foreground mb-1">
                  {action === "cashout" ? (
                    <ArrowDownToLine className="w-4 h-4" />
                  ) : (
                    <Smartphone className="w-4 h-4" />
                  )}
                  <span className="text-sm">
                    Fee to {actionInfo.short} {formatGHS(result.amt)} on {result.provider.name}
                  </span>
                </div>
                {result.fee === null ? (
                  <div className="mx-auto max-w-md">
                    <div className="text-2xl font-bold">Not published</div>
                    <p className="text-sm text-muted-foreground mt-2">
                      {result.provider.name} does not show this fee on its website, so we won't guess it.{" "}
                      {result.provider.check}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="text-4xl md:text-5xl font-bold text-primary">
                      {formatGHS(result.fee)}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {result.fee === 0
                        ? "Free at this amount 🎉"
                        : `${result.effectivePct.toFixed(2)}% of the amount`}
                    </p>
                  </>
                )}
              </div>

              {result.fee !== null && (
                <div className="space-y-2 border-t border-border pt-4 text-sm">
                  <Row label="Amount" value={formatGHS(result.amt)} />
                  <Row label="Network fee" value={formatGHS(result.fee)} />
                  <Row label="E-Levy (abolished)" value={formatGHS(0)} muted />
                  {action === "cashout" ? (
                    <>
                      <Row label="Cash you receive" value={formatGHS(result.amt)} />
                      <Row label="Total taken from your wallet" value={formatGHS(result.total)} bold />
                    </>
                  ) : (
                    <>
                      <Row label="The other person gets" value={formatGHS(result.amt)} />
                      <Row label="Total you pay" value={formatGHS(result.total)} bold />
                    </>
                  )}
                </div>
              )}

              <p className="mt-4 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
                <strong className="text-foreground">Where this comes from:</strong> {result.provider.source}{" "}
                {result.fee !== null && result.provider.check}
              </p>
            </CardContent>
          </Card>

          {/* Disclaimer */}
          <p className="text-xs text-muted-foreground mt-4 text-center">
            Fees checked on {RATES_AS_OF}. MoMo-to-bank: the 0.75% fee MTN announced for
            1 June 2026 was suspended by the Bank of Ghana. Networks can change fees at any
            time, so always look at the fee on your phone before you confirm.
          </p>

          <VisitingGhanaLink className="mt-6" />
        </div>

      </div>
    </Layout>
  );
}

function Row({
  label,
  value,
  bold,
  muted,
}: {
  label: string;
  value: string;
  bold?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={muted ? "text-muted-foreground" : "text-foreground"}>{label}</span>
      <span
        className={
          bold
            ? "font-bold text-foreground"
            : muted
            ? "text-muted-foreground"
            : "font-medium text-foreground"
        }
      >
        {value}
      </span>
    </div>
  );
}
