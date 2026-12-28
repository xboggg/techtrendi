import { useState, useEffect } from "react"
import { Layout } from "@/components/layout/Layout"
import { SEOHead } from "@/components/seo/SEOHead"
import { GhanaFlag } from "@/components/ui/ghana-flag"
import { prepaid, decimal, estimate, period, tariffs, usage } from "@/lib/ecgTariff"
import css from "./ecgDashboard.css?inline"

interface Appliance {
  id: string;
  name: string;
  watts: number;
  defHours: number; // typical hours/day
}
const APPLIANCES: Appliance[] = [
  { id: "led", name: "LED bulb", watts: 10, defHours: 5 },
  { id: "fan", name: "Fan (ceiling/standing)", watts: 75, defHours: 8 },
  { id: "fridge", name: "Fridge (effective runtime)", watts: 150, defHours: 8 },
  { id: "freezer", name: "Deep freezer (effective)", watts: 200, defHours: 8 },
  { id: "tv", name: "LED TV", watts: 100, defHours: 5 },
  { id: "decoder", name: "Decoder (DStv/GOtv)", watts: 25, defHours: 5 },
  { id: "ac", name: "Air conditioner (1.5 HP)", watts: 1200, defHours: 6 },
  { id: "iron", name: "Pressing iron", watts: 1000, defHours: 0.5 },
  { id: "kettle", name: "Electric kettle", watts: 1500, defHours: 0.3 },
  { id: "hotplate", name: "Hot plate / electric stove", watts: 2000, defHours: 1 },
  { id: "heater", name: "Water heater / geyser", watts: 3000, defHours: 0.5 },
  { id: "pump", name: "Water pump", watts: 750, defHours: 1 },
  { id: "washer", name: "Washing machine", watts: 500, defHours: 0.5 },
  { id: "laptop", name: "Laptop", watts: 65, defHours: 4 },
  { id: "charger", name: "Phone charger", watts: 10, defHours: 3 },
];


// The wires flow and the fan turns for a few seconds each time a device is switched on or changed,
// then stop, so the page does not keep a phone busy.
function Home({loads, toggle}: {loads: (number|null)[], toggle: (i:number)=>void}) {
  const active = loads.map(x=>!!x)
  return (<div className="art"><svg viewBox="0 0 460 275" aria-hidden="true">
<defs><linearGradient id="ttEcgFloor" x2="1" y2="1"><stop stopColor="#b2e6ff"/><stop offset="1" stopColor="#586eb6"/></linearGradient></defs>
<path fill="#4168a1" opacity=".16" d="M6 170L230 60 454 170 230 275Z"/>
<path fill="#293d68" d="M15 149V165L230 264 445 165V149Z"/>
<path fill="url(#ttEcgFloor)" d="M15 149L230 50 445 149 230 248Z"/>
<path fill="#385793" d="M15 149V102L230 3V50Z"/><path fill="#1c345f" d="M230 3L445 102V149L230 50Z"/>
<path d="M15 102L230 3 445 102M15 149L230 248 445 149" fill="none" stroke="#79bafe" strokeWidth="4"/>
<g className="zone" style={{opacity:active[0]?1:0.32}} onClick={()=>toggle(0)}>
<rect className="hit" x="88" y="58" width="76" height="46" fill="transparent"/>
<path key={"w"+loads[0]} className={active[0]?"wire flow":"wire"} d="M230 147L126 92" fill="none" stroke="#a2ffe2" strokeWidth="4" strokeLinecap="round"/>
<g transform="translate(126 92)"><ellipse rx="33" ry="12" fill="#172343" opacity=".25"/>
<g fill="#f5fcff" stroke="#254779" strokeWidth="2.5" strokeLinejoin="round">
<g transform="skewY(-24)"><rect x="-35" y="-24" width="70" height="26" rx="5"/><path d="M-28 -5H27M-28 9v7M0 9v7M28 9v7" stroke="#26b0ce"/></g></g></g></g><g className="zone" style={{opacity:active[1]?1:0.32}} onClick={()=>toggle(1)}>
<rect className="hit" x="304" y="46" width="70" height="78" fill="transparent"/>
<path key={"w"+loads[1]} className={active[1]?"wire flow":"wire"} d="M230 147L339 112" fill="none" stroke="#a2ffe2" strokeWidth="4" strokeLinecap="round"/>
<g transform="translate(339 112)"><ellipse rx="33" ry="12" fill="#172343" opacity=".25"/>
<g fill="#f5fcff" stroke="#254779" strokeWidth="2.5" strokeLinejoin="round">
<g transform="skewY(23)"><rect x="-19" y="-62" width="38" height="64" rx="4"/><path d="M-19 -39H19M-12 -32v12"/></g></g></g></g><g className="zone" style={{opacity:active[2]?1:0.32}} onClick={()=>toggle(2)}>
<rect className="hit" x="92" y="106" width="76" height="72" fill="transparent"/>
<path key={"w"+loads[2]} className={active[2]?"wire flow":"wire"} d="M230 147L130 165" fill="none" stroke="#a2ffe2" strokeWidth="4" strokeLinecap="round"/>
<g transform="translate(130 165)"><ellipse rx="33" ry="12" fill="#172343" opacity=".25"/>
<g fill="#f5fcff" stroke="#254779" strokeWidth="2.5" strokeLinejoin="round">
<path d="M0 0v-28M-14 0h28"/><circle cy="-32" r="23"/><g transform="translate(0 -32)" fill="#288ded"><g key={"r"+loads[2]} className={active[2]?"ecgRotor":undefined}><path transform="rotate(0)" d="M0 0Q-14 -17 0 -18T0 0"/><path transform="rotate(120)" d="M0 0Q-14 -17 0 -18T0 0"/><path transform="rotate(240)" d="M0 0Q-14 -17 0 -18T0 0"/></g></g></g></g></g><g className="zone" style={{opacity:active[3]?1:0.32}} onClick={()=>toggle(3)}>
<rect className="hit" x="276" y="116" width="80" height="70" fill="transparent"/>
<path key={"w"+loads[3]} className={active[3]?"wire flow":"wire"} d="M230 147L316 173" fill="none" stroke="#a2ffe2" strokeWidth="4" strokeLinecap="round"/>
<g transform="translate(316 173)"><ellipse rx="33" ry="12" fill="#172343" opacity=".25"/>
<g fill="#f5fcff" stroke="#254779" strokeWidth="2.5" strokeLinejoin="round">
<g transform="skewY(-18)"><path d="M0 0v-15M-15 0h30"/><rect x="-32" y="-45" width="64" height="38" rx="4" fill="#17347c"/><path d="M-24 -15l23 -23M-10 -15l17 -17" stroke="#58afff"/></g></g></g></g><g className="zone" style={{opacity:active[4]?1:0.32}} onClick={()=>toggle(4)}>
<rect className="hit" x="194" y="40" width="72" height="66" fill="transparent"/>
<path key={"w"+loads[4]} className={active[4]?"wire flow":"wire"} d="M230 147L230 84" fill="none" stroke="#a2ffe2" strokeWidth="4" strokeLinecap="round"/>
<g transform="translate(230 84)"><ellipse rx="33" ry="12" fill="#172343" opacity=".25"/>
<g fill="#f5fcff" stroke="#254779" strokeWidth="2.5" strokeLinejoin="round">
<circle cy="-12" r="28" fill="#ffdc60" opacity=".35" stroke="none"/><path fill="#ffe178" d="M-7 2C-7 -6 -16 -6 -16 -16A16 16 0 1 1 16 -16C16 -6 7 -6 7 2Z"/><path d="M-6 6H6"/></g></g></g>
<circle cx="230" cy="147" r="25" fill="#123463" stroke="#63ffe4" strokeWidth="3"/><path fill="#6fffe6" d="M234 128l-16 21h10l-2 16 16-22h-10z"/>
</svg></div>)
}
const tidy = (s:string) => s.trim().replace(/^\./,"0.").replace(/\.$/,"")
// The end of a slider: steady while it is dragged, larger only when a larger number is typed.
const scale = (n:number, least:number, step:number) => Math.max(least,Math.ceil(n/step)*step)
const cash = (p:number) => "GHS " + (p/100).toLocaleString("en-GH",{minimumFractionDigits:2,maximumFractionDigits:2})
const featured = ["ac","fridge","fan","tv","led"]
const devices = [...featured.map(id=>APPLIANCES.find(a=>a.id===id)!),...APPLIANCES.filter(a=>!featured.includes(a.id))]

export default function ECGBillEstimator(){
  const [current,setCurrent] = useState<number|null>(null)
  const [chosen,choose] = useState<number|null>(null)
  useEffect(()=>{
    const sync=()=>setCurrent(period(new Date()))
    sync()
    const timer=window.setInterval(sync,60000)
    return ()=>window.clearInterval(timer)
  },[])
  const index=chosen ?? current ?? -1
  const [vend,setVend]=useState(false)
  const [auto,setAuto]=useState(false)
  const [units,setUnits]=useState("250")
  const [unitCap,setUnitCap]=useState(500)
  const [budget,setBudget]=useState("550")
  const [budgetCap,setBudgetCap]=useState(1500)
  const [eligible,setEligible]=useState(true)
  const [days,setDays]=useState(30)
  const [rows,setRows]=useState(()=>devices.map(a=>({qty:"0",hours:String(a.defHours)})))
  function edit(i:number,field:"qty"|"hours",s:string){
    setAuto(true)
    setRows(old=>old.map((r,j)=>i===j?{...r,[field]:s}:r))
  }
  const loads=rows.map((r,i)=>usage(devices[i].watts,r.qty.trim(),tidy(r.hours)||String(devices[i].defHours),days))
  const sum=loads.some(x=>x===null)?null:loads.reduce<number>((s,x)=>s+(x??0),0)
  const raw=auto?sum:decimal(tidy(units),6,1000000)
  const u=(raw??0)/1e6
  const cap=auto?scale(u,500,100):unitCap
  const bill=estimate(raw??0,index,eligible)
  const compare=index<0?-1:index+1<tariffs.length?index+1:index-1 // the next period, or the one before
  const other=estimate(raw??0,compare,eligible)
  const target=decimal(tidy(budget),2,10000000)
  const max=Math.max(1,bill?.total??0,target??0)
  const diff=target!==null&&bill?target-bill.total:null
  const biggest=loads.indexOf(Math.max(...loads.map(x=>x??0)))
  const change=(i:number)=>edit(i,"qty",Number(rows[i].qty)>0?"0":"1")
  function device(a:Appliance,i:number){
    return <div className="device" key={a.id}>
      <div><b>{a.name}</b><small>{a.watts} W · {loads[i]===null?"Check input":loads[i]!/1e6+" kWh"}</small></div>
      <div className="fields">
      <label>Quantity<input type="text" inputMode="numeric" aria-label={a.name+" quantity"} value={rows[i].qty} onChange={e=>edit(i,"qty",e.target.value)}/></label>
      <label>Hours/day<input type="text" inputMode="decimal" aria-label={a.name+" hours"} placeholder={String(a.defHours)} value={rows[i].hours} onChange={e=>edit(i,"hours",e.target.value)}/></label>
      </div></div>
  }
  return <Layout>
    <SEOHead
      image="/og/tools/ecg-bill-estimator.jpg?v=20261228" // change v when the picture is redrawn: it is kept for a year
      title="ECG Bill Estimator Ghana 2027 - Electricity Cost Calculator"
      description="Estimate your ECG electricity bill in Ghana with official PURC rates, the January 2027 increase and both levies. Enter units, appliances or a prepaid amount. Free."
      canonical="/tools/ecg-bill-estimator"
      keywords={["ecg bill calculator", "electricity bill ghana", "purc tariff 2027", "ecg prepaid calculator", "kwh cost ghana", "electricity cost estimator"]}
    />
    {/* Inside the page, not a separate file: a separate one arrives late and the page jumps. */}
    <style dangerouslySetInnerHTML={{__html:css}}/>
    <div className="ttEcg"><div className="wrap">
    <div className="row"><div><small><GhanaFlag className="inline-block w-5 h-4 mr-2"/> Ghana · Residential</small>
    <h1>ECG Bill Estimator</h1></div>
    <label>Tariff period <select value={chosen??"auto"} onChange={e=>choose(e.target.value==="auto"?null:Number(e.target.value))}>
    <option value="auto">Automatic</option>{tariffs.map((t,i)=><option key={t.start} value={i}>{t.label}</option>)}</select></label></div>
    <div className="row actions"><div>{tariffs[index]?<a href={tariffs[index].source} target="_blank" rel="noopener noreferrer">PURC · {tariffs[index].label}{chosen!==null?" · Selected period":""} ↗</a>:current===null?"Checking tariff period…":"No verified current rates. Choose a listed period for comparison."}</div>
    <div role="group" aria-label="How to estimate"><button aria-pressed={!vend&&!auto} onClick={()=>{setVend(false);setAuto(false)}}>Meter units</button> <button aria-pressed={!vend&&auto} onClick={()=>{setVend(false);setAuto(true)}}>Appliances</button> <button aria-pressed={vend} onClick={()=>setVend(true)}>Prepaid amount</button></div></div>
    <div hidden={vend}><div className="board">
    <section><h2>Monthly usage</h2>
    <div className="dial"><svg viewBox="0 0 340 188" aria-hidden="true">
    <defs><linearGradient id="ttEcgArc"><stop stopColor="#10bfa7"/><stop offset=".62" stopColor="#338bff"/><stop offset="1" stopColor="#9857ff"/></linearGradient></defs>
    <path d="M22 163A148 148 0 0 1 318 163" fill="none" stroke="var(--edge)" strokeWidth="18" strokeLinecap="round"/>
    <path className="meter" pathLength="500" strokeDasharray="500" strokeDashoffset={500-500*u/cap} d="M22 163A148 148 0 0 1 318 163" fill="none" stroke="url(#ttEcgArc)" strokeWidth="18" strokeLinecap="round"/>
    {Array.from({length:51},(_,i)=><path key={i} transform={"rotate("+i*3.6+" 170 163)"} d={i%5?"M40 163h5":"M40 163h12"} stroke="currentColor" opacity=".55"/>)}
    <path d="M175 55l-19 25h12l-2 17 19-25h-12z" fill="var(--accentE)"/></svg>
    <div><b style={{fontSize:u>=10000?20:32}}>{raw===null?"—":+u.toFixed(3)}</b><small>kWh / month</small></div></div>
    {auto?<p>{u>0?(u/days).toFixed(3)+" kWh/day over "+days+" days":"Enter your appliances below."}</p>:<>
    <label className="row">Monthly kWh<input inputMode="decimal" value={units} onChange={e=>{setUnits(e.target.value);setUnitCap(scale(Number(decimal(tidy(e.target.value),6,1000000)??0)/1e6,500,100))}}/></label>
    <input aria-label="Adjust kWh" type="range" min="0" max={cap} step="1" value={u} onChange={e=>setUnits(e.target.value)}/><small>Enter monthly consumption, not remaining credit.</small></>}
    <label><input type="checkbox" checked={eligible} onChange={e=>setEligible(e.target.checked)}/> Assume lifeline eligibility up to 30 kWh</label>
    </section>
    <section className="summary"><h2>Monthly estimate</h2>
    <strong aria-live="polite">{bill?cash(bill.total):"—"}</strong>
    <small>Includes energy, monthly service and both electricity levies.</small>
    {!bill&&current===null&&chosen===null&&!!u?<>{["Residential energy","Service","Public lighting · 3%","National electrification · 2%","VAT, NHIL & GETFund","Average per kWh"].map(t=><div className="line" key={t}>{t} <b>—</b></div>)}<p role="status">Checking tariff period…</p></>:bill?<><div className="line">{bill.life?"Lifeline":"Residential"} energy <b>{cash(bill.charge)}</b></div>
    <div className="line">Service <b>{cash(bill.service)}</b></div>
    <div className="line">Public lighting · 3% <b>{cash(bill.lighting)}</b></div>
    <div className="line">National electrification · 2% <b>{cash(bill.electrification)}</b></div>
    <div className="line">VAT, NHIL &amp; GETFund <b>Exempt</b></div>
    {!!bill.rounding&&<div className="line">Rounding <b>{cash(bill.rounding)}</b></div>}
    <div className="line">Average per kWh <b>{cash(bill.average)}</b></div>
    <p>Use 10% less and save <b>{cash(bill.saving)}</b>.</p></>:<p role="status">{raw===null&&auto?"One appliance has a number we cannot use. Look for “Check input” in the list.":raw===null||u>1000000?"Check inputs. Use up to 1,000,000 kWh and six decimal places.":!u?"Add usage to estimate charges. Idle accounts may still incur fees.":"Select a supported tariff period."}</p>}</section>
    <section><h2>Budget planner</h2>
    <label className="row">Target in GHS<input inputMode="decimal" value={budget} onChange={e=>{setBudget(e.target.value);setBudgetCap(scale(Number(decimal(tidy(e.target.value),2,10000000)??0)/100,1500,100))}}/></label>
    <input aria-label="Adjust budget" type="range" min="0" max={budgetCap} value={(target??0)/100} onChange={e=>setBudget(e.target.value)}/>
    {target===null?<p>Enter 0 to 10,000,000 with up to two decimals.</p>:diff!==null&&bill?<><div className="row">Estimate <b>{cash(bill.total)}</b></div><div className="track"><i style={{width:100*bill.total/max+"%"}}/></div>
    <div className="row">Budget <b>{cash(target)}</b></div><div className="track"><i style={{background:"#12ae94",width:100*target/max+"%"}}/></div>
    <p><b>{cash(Math.abs(diff))}</b> {diff<0?"over budget":"remaining"} after levies</p></>:<p>Waiting for an estimate.</p>}</section>
    </div>
    {bill&&other&&<p>Same usage in {tariffs[compare].label} · <b>{cash(other.total)}</b> ({cash(Math.abs(other.total-bill.total))} {other.total>=bill.total?"more":"less"})</p>}
    <div className="lower"><section><h2>Home energy use</h2>
    <Home loads={loads} toggle={change}/>
    <small>Tap a device to turn it off or add one. Editing an appliance switches to appliance mode.</small>
    {auto&&sum!==null&&sum>0&&<p>Largest load · {devices[biggest].name} · {loads[biggest]!/1e6} kWh</p>}</section>
    <section><div className="row"><h2>My appliances</h2><label>Days <select value={days} onChange={e=>setDays(Number(e.target.value))}>{[28,29,30,31].map(d=><option key={d}>{d}</option>)}</select></label></div>
    <small>Typical wattages. Use 0–999 whole devices and 0–24 active hours daily (up to 3 decimals). Blank hours use the suggested value.</small>
    {devices.slice(0,5).map(device)}
    <details><summary>10 more appliances</summary>{devices.slice(5).map((a,i)=>device(a,i+5))}</details></section></div>
    <details><summary>How levies and taxes are applied</summary>
    <p>Both levies use the unrounded energy charge alone. We add the monthly service charge separately and round the final estimate to pesewas. A rounding line reconciles the displayed amounts. <a href="https://repository.parliament.gh/server/api/core/bitstreams/1b45cd1c-bbab-46aa-bd0b-3d2493f85bb7/content#page=7" target="_blank" rel="noopener noreferrer">Act 1135 ↗</a></p>
    <p>Electricity supplied to a dwelling is exempt from VAT, NHIL and GETFund. This estimate excludes commercial accounts, arrears, credits and meter-specific deductions. <a href="https://africanlii.org/en/akn/gh/act/2025/1151/eng%402025-12-09/publication#page=74" target="_blank" rel="noopener noreferrer">Act 1151 ↗</a> · <a href="https://gra.gov.gh/domestic-tax/tax-types/vat-/" target="_blank" rel="noopener noreferrer">GRA guidance ↗</a></p></details>
    <p>For one residential month. Above 30 kWh the standard rate starts at the first unit. Only usage above 300 kWh gets the higher rate. Monthly estimates cannot predict prepaid credit or a bill spanning rate changes. Postpaid billing periods and rounding can affect actual charges. Confirm charges with ECG.</p>
    </div><div hidden={!vend}><TopUp index={index}/></div>
    </div></div>
  </Layout>
}
function TopUp({index}:{index:number}){
  const [money,setMoney]=useState("100")
  const [previous,setPrevious]=useState("0")
  const [fees,setFees]=useState("0")
  const [due,setDue]=useState(true)
  const [life,setLife]=useState(false)
  const amount=decimal(tidy(money),2,10000000)
  const prior=decimal(tidy(previous),6,1000000)
  const extra=decimal(tidy(fees),2,10000000)
  const quote=amount===null||prior===null||extra===null?null:prepaid(amount,index,prior,due,extra,life)
  const result=quote?.status==="ok"?quote:null
  return <div className="board vend">
    <section><h2>How much are you buying?</h2>
    <label className="line">Amount in GHS<input inputMode="decimal" value={money} onChange={e=>setMoney(e.target.value)}/></label>
    <div className="presets">{[20,50,100,200,500].map(x=><button key={x} aria-pressed={amount===x*100} onClick={()=>setMoney(String(x))}>{x}</button>)}</div>
    <label className="line">Earlier units (kWh)<input inputMode="decimal" value={previous} onChange={e=>setPrevious(e.target.value)}/></label>
    <small>Enter units already bought this billing month. Use zero for a first purchase. Exclude any credit carried over.</small>
    <label className="line">Monthly service<select value={due?"due":"paid"} onChange={e=>setDue(e.target.value==="due")}><option value="due">Deduct now</option><option value="paid">Already paid</option></select></label>
    <label className="line">Other deductions (GHS)<input inputMode="decimal" value={fees} onChange={e=>setFees(e.target.value)}/></label>
    <small>Enter any debt recovery or adjustments taken from this payment. Exclude the levies and service fee shown here.</small>
    <label className="line">Tariff<select value={life?"life":"regular"} onChange={e=>setLife(e.target.value==="life")}><option value="regular">Standard</option><option value="life">Lifeline</option></select></label>
    <small>Use lifeline only if ECG applies it to this purchase and your monthly total stays within 30 kWh.</small></section>
    <section className="summary"><h2>Estimated units added</h2>
    <div aria-live="polite">{result?<><strong>{result.units.toLocaleString("en-GH",{minimumFractionDigits:2,maximumFractionDigits:3})} kWh</strong>
    <small>From {cash(amount!)} · {tariffs[index].label}</small>
    <div className="track"><i style={{width:100*result.charge/amount!+"%"}}/></div>
    <b>{cash(result.charge)} for electricity</b>
    <p>Estimated monthly units after purchase<br/><b>{(prior!/1e6+result.units).toFixed(3)} kWh</b></p>
    {result.high>0&&<p>{result.high.toFixed(3)} kWh of this purchase falls above 300 kWh.</p>}</>:<p>{!tariffs[index]?"Choose a supported tariff period.":quote?.status==="insufficient"?"0 kWh available. The payment does not cover more than the deductions.":quote?.status==="lifelineLimit"?"This exceeds the 30 kWh lifeline limit. Check the standard tariff and any prior adjustments with ECG.":"Enter a positive amount and valid nonnegative inputs. Use up to two decimal places for money. Deductions cannot exceed the payment."}</p>}</div>
    <small>This estimate uses your entries. It cannot read your meter, verify your account balance or issue a token.</small></section>
    <section><h2>Where the money goes</h2>
    {result?<><div className="line">Energy <b>{cash(result.charge)}</b></div>
    <div className="line">Monthly service <b>{cash(result.service)}</b></div>
    <div className="line">Public lighting · 3% <b>{cash(result.lighting)}</b></div>
    <div className="line">Electrification · 2% <b>{cash(result.electrification)}</b></div>
    <div className="line">VAT, NHIL &amp; GETFund <b>Exempt</b></div>
    <div className="line">Other deductions <b>{cash(result.deductions)}</b></div>
    {!!result.rounding&&<div className="line">Rounding <b>{cash(result.rounding)}</b></div>}
    <div className="line">Total paid <b>{cash(amount!)}</b></div></>:<small>Complete the purchase details to see the breakdown.</small>}
    <p>Both levies apply to energy only. Check your last receipt before excluding the monthly fee. Actual units may vary with vending rules, earlier lifeline credits and account deductions.</p></section>
  </div>
}
