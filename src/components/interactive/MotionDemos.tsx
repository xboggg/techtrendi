import { useState } from "react";
import "./motion-demos.css";

export type Slip = { label: string; title: string; detail: string };
const tips: Slip[] = [
  {label:"Chrome • Windows",title:"Reopen a closed tab",detail:"Ctrl + Shift + T"},
  {label:"Phone tip",title:"Stretch your battery",detail:"Lower screen brightness."},
  {label:"Online safety",title:"Unexpected sign-in code?",detail:"Keep it to yourself."},
  {label:"Chrome • Mac",title:"Find text on a page",detail:"⌘ + F"},
  {label:"Chrome • Windows",title:"Jump to the address bar",detail:"Ctrl + L"}
];
export function PocketPrinter({slips=tips}:{slips?:readonly Slip[]}) {
  const [turn,setTurn]=useState(0);
  const list=slips.length?slips:tips;
  const item=list[turn%list.length];
  function print(){setTurn(t=>t+1)}
  return <div className="ttx ttx-print" role="group" aria-label="Pocket tip printer">
      <svg className="ttx-floor" aria-hidden="true" viewBox="0 0 500 600" preserveAspectRatio="none">
        <g fill="none" stroke="currentColor">
          {Array.from({length:18},(_,i)=>{
            const x=130*i-740;
            const far=850+(x-850)*.4;
            return <path key={i} d={`M${far} 0 L${x} 600`} vectorEffect="non-scaling-stroke"/>;
          })}
          {[76,107,143,185,234,292,361,444,545].map(y=>
            <path key={y} d={`M0 ${y} l500 ${(y+400)*.052}`} vectorEffect="non-scaling-stroke"/>
          )}
        </g>
      </svg>
    <div className="ttx-machine">
      <div className="ttx-housing" key={turn} aria-hidden="true">
        <span className="ttx-plate">TT-01</span><i className="ttx-light"/><i className="ttx-screw"/>
      </div>
      <button className="ttx-key" onClick={print} type="button" aria-label="Print another tip on screen"><i key={turn}/></button>
      <div className="ttx-feed" aria-live="polite" aria-atomic="true">
        <div className="ttx-crop"><div className="ttx-slip" key={turn}>
          <span>TIP {String(turn%list.length+1).padStart(2,"0")}</span><strong>{item.title}</strong>
          <b>{item.detail.includes(" + ")?item.detail.split(" + ").map((key,i)=><span key={i}>{i>0?" + ":""}<kbd>{key}</kbd></span>):item.detail}</b>
          <small>{item.label}</small></div>
        </div>
      </div>
    </div>
    <button type="button" className="ttx-action" onClick={print}><span aria-hidden="true">↻</span> Print next tip</button>
  </div>
}

const cases = [
 ["MoMo","“You won GH₵2,500. Send your MoMo PIN to claim it.”","PIN request","Keep your PIN private. Don’t reply."],
 ["Delivery","“Parcel held. Pay now through this link or lose it.”","Pressure to pay","Open the courier’s official app to check the delivery."],
 ["Job offer","“You’re hired! Pay a deposit to secure the role.”","Upfront fee","Contact the employer through its official website before paying anything."],
 ["Account","“Support here. Read out the code we just sent you.”","Code request","Never share a sign-in code. Open the service directly to check your account."],
 ["MoMo","“I sent you money by mistake. Send it back now.”","Unverified transfer","Check your actual balance and contact your provider before acting."]
];
export function SafetyStamp(){
  const [step,setStep]=useState(0);
  const n=Math.floor(step/2)%cases.length, revealed=step%2===1;
  const [label,message,flag,advice]=cases[n];
  return <div className="ttx ttx-safety" role="group" aria-label="Spot the warning sign">
    <div className="ttx-desk">
      <div className="ttx-page" key={n}>
        <div className="ttx-meta">PRACTICE · {label} <span>{n+1} / {cases.length}</span></div>
        <strong>{message}</strong>
        <div className="ttx-mark">{revealed?<b>RED FLAG</b>:<span>What looks suspicious?</span>}</div>
      </div>
      <div key={step} aria-hidden="true" className={'ttx-tool'+(revealed?' ttx-impact':'')}><i/><b/><em/></div>
    </div>
    <div className="ttx-result" aria-live="polite" aria-atomic="true">{revealed?<><strong>{flag}. </strong>{advice}</>:<><span className="ttx-sr">{message}</span>Read the example, then check the warning sign.</>}</div>
    <button className="ttx-action" type="button" onClick={()=>setStep(s=>s+1)}>{revealed?(n===cases.length-1?'Practise again':'Next example →'):'Stamp to reveal'}</button>
  </div>
}
