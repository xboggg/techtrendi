// Ghana residential monthly energy, service and statutory levies for dwellings. Rates in millionths of GHS.
// PURC Q4 2026 decision p.13 and Q1 2027 decision Table 2, p.3.
export const tariffs = [
  { label: "Oct–Dec 2026", start: "2026-10-01", end: "2027-01-01",
    life: 899315n, lower: 2037509n, upper: 2692235n, service: 10730886n, lowService: 2130000n,
    source: "https://www.purc.com.gh/attachment/673633-20261117041107.pdf#page=13" },
  { label: "Jan–Mar 2027", start: "2027-01-01", end: "2027-04-01",
    life: 933506n, lower: 2114972n, upper: 2794590n, service: 10730886n, lowService: 2130000n,
    source: "https://www.purc.com.gh/attachment/68779-20261222111201.pdf#page=3" }
] as const

export function period(date: Date) {
  const iso = date.toISOString().slice(0,10) // Ghana uses UTC
  return tariffs.findIndex(t => t.start <= iso && iso < t.end)
}

// Exact decimal input. Returns an integer at the requested scale.
export function decimal(s: string, places: number, max: number) {
  if (!/^\d+(\.\d+)?$/.test(s) || s.length > 18) return null
  const [whole, frac = ""] = s.split(".")
  if (frac.length > places) return null
  const n = Number(whole + frac.padEnd(places, "0"))
  return Number.isSafeInteger(n) && n <= max * 10 ** places ? n : null
}

// 1 watt × 0.001 hour = 1 micro-kWh.
export function usage(watts: number, count: string, hours: string, days: number) {
  const q = decimal(count || "0", 0, 999)
  const h = decimal(hours, 3, 24)
  if (!Number.isInteger(days) || days < 1 || days > 31 ||
      !Number.isInteger(watts) || watts < 1 || watts > 100000 || q === null || h === null) return null
  return watts * q * h * days
}

const round = (n: bigint, d: bigint) => Number((n + d / 2n) / d)
const k = 1000000n
// No usage gives an empty state. Never infer that an idle account owes nothing.
export function estimate(microKwh: number, index: number, eligible = true) {
  const r = tariffs[index]
  if (!r || !Number.isSafeInteger(microKwh) || microKwh <= 0 || microKwh > 1e12) return null
  function bill(u: bigint, scale = 1n) {
    const base = k * scale
    const life = eligible && u <= 30n*base
    const high = u > 300n*base ? u - 300n*base : 0n
    const energy = (u-high)*(life ? r.life : r.lower) + high*r.upper
    const fee = life ? r.lowService : r.service
    // Act 1135 schedule. Neither fee nor levies enter the levy base.
    // Act 1151 First Schedule item 7. Dwelling electricity is exempt.
    const lightingRaw = energy * 3n
    const electrificationRaw = energy * 2n
    const raw = (energy + fee*base)*100n + lightingRaw + electrificationRaw
    const divisor = 10000n * base * 100n
    const lighting = round(lightingRaw, divisor)
    const electrification = round(electrificationRaw, divisor)
    const total = round(raw, divisor)
    const service = round(fee, 10000n)
    const charge = round(energy, 10000n*base)
    return { life, total, service, charge, lighting, electrification,
      vat: 0, nhil: 0, getFund: 0,
      rounding: total-service-charge-lighting-electrification,
      average: round(raw, u*10000n*100n) }
  }
  const u = BigInt(microKwh), result = bill(u)
  // Reprice across tiers even if the reduction crosses 30 or 300.
  return { ...result, saving: result.total - bill(9n*u, 10n).total }
}

// Reverse a single residential purchase. Money inputs are integer pesewas.
// Prior usage is in micro-kWh. No meter data is retrieved.
export function prepaid(amount:number, index:number, prior:number, serviceDue:boolean,
                        deductions:number, lifeline=false) {
  const rate=tariffs[index]
  if (!rate || ![amount,prior,deductions].every(Number.isSafeInteger) ||
      amount<=0 || amount>1e9 || deductions<0 || deductions>amount ||
      prior<0 || prior>1e12) return null
  const fee=serviceDue?(lifeline?rate.lowService:rate.service):0n
  const net=BigInt(amount-deductions)*10000n-fee
  const service=round(fee,10000n)
  if (net<=0n) return {status:"insufficient" as const, service}
  // Spend on the remaining standard block before using the upper rate.
  // Budget in micro-GHS times 100 times one million for fractional kWh.
  const budget=net*100n*k
  const used=BigInt(prior)
  const left=(lifeline?30n:300n)*k-used
  const price=(lifeline?rate.life:rate.lower)*105n
  const available=left>0n?left:0n
  const room=available*price
  if(lifeline && (left<=0n || round(budget,10000n*100n*k)>round(room,10000n*100n*k)))
    return {status:"lifelineLimit" as const}
  const first=budget<room?budget/price:available
  const extra=budget>room&&!lifeline?(budget-room)/(105n*rate.upper):0n
  const charge=round(net*100n,105n*10000n)
  const lighting=round(net*3n,105n*10000n)
  const electrification=round(net*2n,105n*10000n)
  return {status:"ok" as const, units:Number(first+extra)/1e6, high:Number(extra)/1e6,
    service, charge, lighting, electrification, deductions,
    rounding:amount-service-charge-lighting-electrification-deductions}
}

