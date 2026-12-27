// PURC residential electricity rates, in Ghana cedis. Each set starts at midnight Ghana time
// (Ghana is on UTC all year). Add the next quarter to the end of the list; the page changes by itself.
//
// Sources, both read on 27 Dec 2026:
//   Q4 2026: PURC gazetted tariffs, effective 1 October 2026 (same figures as July).
//   Q1 2027: PURC "2027 First Quarter Tariff Review Decision", 22 December 2026, Table 2.
// PURC prints pesewas (93.3506 GHp = GHS 0.933506). Lifeline is for homes using up to 30 units.

export interface Tariff {
  id: string;
  label: string;
  startsAt: number;
  startsLabel: string;
  lifeline: number;
  lifelineService: number;
  first300: number;
  above300: number;
  service: number;
}

export const TARIFFS: Tariff[] = [
  {
    id: "2026-q4", label: "PURC Q4 2026 (until 31 December 2026)", startsAt: Date.UTC(2026, 9, 1), startsLabel: "1 October 2026",
    lifeline: 0.899315, lifelineService: 2.13, first300: 2.037509, above300: 2.692235, service: 10.730886,
  },
  {
    id: "2027-q1", label: "PURC Q1 2027 (from 1 January 2027)", startsAt: Date.UTC(2027, 0, 1), startsLabel: "1 January 2027",
    lifeline: 0.933506, lifelineService: 2.13, first300: 2.114972, above300: 2.79459, service: 10.730886,
  },
];

export function tariffOn(now: number): Tariff {
  return [...TARIFFS].reverse().find((t) => now >= t.startsAt) ?? TARIFFS[0];
}

export function nextTariff(t: Tariff): Tariff | undefined {
  return TARIFFS[TARIFFS.indexOf(t) + 1];
}

export function computeBill(kwh: number, t: Tariff) {
  if (kwh <= 0) return { type: "—", energy: 0, service: 0, total: 0 };
  if (kwh <= 30) {
    const energy = kwh * t.lifeline;
    return { type: "Lifeline", energy, service: t.lifelineService, total: energy + t.lifelineService };
  }
  const energy = Math.min(kwh, 300) * t.first300 + Math.max(0, kwh - 300) * t.above300;
  return { type: "Residential", energy, service: t.service, total: energy + t.service };
}
