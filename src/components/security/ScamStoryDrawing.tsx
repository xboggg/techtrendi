import {useState} from "react";
import css from "./safety-phone.css?inline";

export function ScamStoryDrawing({className=""}:{className?:string}){
 const [take,replay]=useState(0);
 return <div className={"ghphone "+className}>
   {/* In the page itself, not a late file: without it the drawing first shows at the wrong size and pushes the page around. */}
   <style dangerouslySetInnerHTML={{__html:css}}/>
   <div key={take} className="ghp-stage" role="img" aria-label="Scam example. A fake GHS 2,500 prize asks for your MoMo PIN. Stop. Never share your PIN.">
    <div aria-hidden="true" className="ghp-device">
     <i className="ghp-side"/><div className="ghp-glass">
      <div className="ghp-island"><i/></div>
      <div className="ghp-status"><svg width="30" height="12" viewBox="0 0 30 12" fill="white"><path d="M0 10V8h2v2zm3 0V6h2v4zm3 0V4h2v6zm3 0V2h2v8z"/><rect x="15" y="2" width="13" height="8" rx="2" stroke="white" fill="none"/><rect x="16.4" y="3.4" width="9" height="5.2" rx="1"/></svg></div>
      <svg className="ghp-lock" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.6"><path d="M6 11V8a6 6 0 0 1 12 0v3"/><rect x="3" y="10" width="18" height="13" rx="3" fill="white" stroke="none"/></svg>
      <div className="ghp-time">09:41</div>
      <div className="ghp-alert"><i>•••</i><b>Messages</b><span>now</span><strong>Unknown sender</strong></div>
      <div className="ghp-bottom"><span>ϟ</span><span>◉</span></div>
     </div>
    </div>
    <div className="ghp-bubble" aria-hidden="true"><div className="ghp-tag">EXAMPLE MESSAGE</div><strong>You’ve won GHS 2,500!</strong><div>Send your MoMo PIN to claim.</div></div>
    <div className="ghp-stamp" aria-hidden="true">STOP · SCAM</div>
    <div className="ghp-safe" aria-hidden="true"><svg viewBox="0 0 52 58" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round"><path fill="#10b98133" d="M26 3 48 11V26Q48 44 26 55Q4 44 4 26V11Z"/><path className="ghp-tick" pathLength="1" d="m15 28 8 8 15-17"/></svg><strong>Never share<br/>your MoMo PIN.</strong></div>
   </div>
   <button type="button" onClick={()=>replay(n=>n+1)} aria-label="Replay scam example"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/></svg>Replay</button>
 </div>
}
