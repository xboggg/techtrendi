import {parse} from "tldts"

export type Severity = "high"|"medium"|"low"|"clear"
export type Hit = {id:string, label:string, description:string, risk:Exclude<Severity,"clear">, start:number, end:number}
export type RecordMatch = {kind:"host"|"phone", value:string, reviewed:string, expires:string, slug:string}
export type Address = {
  host:string, domain:string, sub:string, path:string, protocol:string, port:string,
  warnings:string[], report:string|null, level:Severity, reason:string
}
export const MAX=6000
export function normalize(s:string){
  return s.normalize("NFKC").replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g,"")
    .replace(/\[\.\]|\(\.\)/g,".").replace(/\bhxxp(s?):\/\//gi,"http$1://").replace(/[’‘]/g,"'")
}
export function phone(s:string){
  const x=s.trim().replace(/[\s().-]/g,"")
  if(/^0[235]\d{8}$/.test(x))return "+233"+x.slice(1)
  if(/^233[235]\d{8}$/.test(x))return "+"+x
  return /^\+[1-9]\d{7,14}$/.test(x)?x:""
}
// Only approved indicators, never unmoderated reports or links copied from alert text.
function lookup(feed:readonly RecordMatch[],kind:RecordMatch["kind"],value:string){
  if(!value)return null
  const now=Date.now()
  const row=feed.find(x=>x.kind===kind && x.value===value && /^[a-z0-9-]{1,80}$/.test(x.slug)
    && Date.parse(x.reviewed)<=now && Date.parse(x.expires)>now)
  return row?"/scam-alerts/"+row.slug:null
}
const short=new Set(["bit.ly","tinyurl.com","t.co","is.gd","cutt.ly","rb.gy","shorturl.at","goo.gl","ow.ly","tiny.cc"])
const known=["mtn.com.gh","telecel.com.gh","ecg.com.gh","ghana.gov.gh","gra.gov.gh","bog.gov.gh","csa.gov.gh","techtrendi.com"]
export function inspectLink(input:string,feed:readonly RecordMatch[]=[]):Address|null{
  if(input.length>2048)return null
  const s=normalize(input).trim()
  // eslint-disable-next-line no-control-regex
  if(!s||/[\s\\\u0000-\u001f]/u.test(s)||/^[a-z][a-z0-9+.-]*:/i.test(s)&&!/^https?:\/\//i.test(s)&&!/^[^/:]+\.\w+:\d+(?:\/|$)/.test(s))return null
  const explicit=/^https?:\/\//i.test(s)
  let u:URL
  try{u=new URL(explicit?s:"https://"+s)}catch{return null}
  if(!/^https?:$/.test(u.protocol))return null
  const host=u.hostname.toLowerCase().replace(/\.$/,"")
  const p=parse(host,{allowPrivateDomains:true})
  if(!p.isIp&&(!p.domain||host.split(".").some(x=>!x||x.length>63||!/^[a-z0-9-]+$/.test(x))))return null
  const domain=p.domain||host, sub=p.subdomain||""
  const report=lookup(feed,"host",host)
  const warnings:string[]=[]
  let high=false
  if(report){warnings.push("This website is in our scam alerts.");high=true}
  if(u.username||u.password){warnings.push("The words before @ hide the real website. Don't sign in here.");high=true}
  if(known.some(d=>host.includes(d+".")&&!host.endsWith("."+d))){
    warnings.push("A name you know is placed in front of somebody else's website.");high=true
  }
  if(host==="momo.reward.example"){warnings.push("This is a made-up example. It starts with “momo”, but the real website is reward.example, not MoMo.");high=true}
  if(p.isIp)warnings.push("This address is only numbers. Real companies use a name.")
  if(short.has(host.replace(/^www\./,"")))warnings.push("Shortened link. The final destination is hidden.")
  if(host.includes("xn--"))warnings.push("This address uses unusual letters that can look like normal ones.")
  if(u.protocol==="http:")warnings.push("This link is not secure (no https). Don't type anything private there.")
  if(u.port)warnings.push("This link has an extra number after the name. That is unusual.")
  if(/\b(?:momo|mtn|telecel|ecg|ghana-card)\b/i.test(host.replace(/[-.]/g," "))&&
     !known.some(d=>host===d||host.endsWith("."+d))&&!high)
    warnings.push("A familiar brand name is present. Ownership has not been verified.")
  if(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/.test(input))warnings.push("This link has hidden characters in it.")
  return {host,domain,sub,path:u.pathname,port:u.port,protocol:explicit?u.protocol+"//":"",warnings,report,
    level:high?"high":warnings.length?"medium":"low",
    reason:warnings[0]||(sub?"The first word can be anything. The highlighted name is the real website.":"The address alone can't tell us if the website is real.")}
}
export const LINK=/(?:https?:\/\/|www\.)[^\s<>"']+|(?:[\p{L}\p{N}-]{1,63}\.)+[\p{L}]{2,63}(?::\d+)?(?:[/?#][^\s<>"']*)?/giu
type Rule = [string,RegExp,string,string,number]
const secret=String.raw`(?:p[\s.-]*i[\s.-]*n|o[\s.-]*t[\s.-]*p|password|passcode|verification code|security code|one[ -]time (?:code|password)|cvv|seed phrase|recovery phrase)`
const rules:Rule[]=[
 ["secret",new RegExp("\\b(?:send|share|give|forward|reply with|provide|enter|submit|tell|read out|text|type|confirm|drop|gimme|soma|kyɛ|fa|ma me)\\b[^.!?;\\n]{0,55}?\\b"+secret+"\\b","iu"),"Asks for a private code","Never give your PIN, password or code to anyone.",5],
 ["secret2",new RegExp("\\b"+secret+"\\s+(?:to me|to us|required to claim|na mehia|to receive)\\b","iu"),"Asks for a private code","Never give your PIN, password or code to anyone.",5],
 ["mistake",/\b(?:mistakenly|by mistake|wrong (?:number|account|wallet|transfer)|accidentally|by error|in error|sent in error)\b/i,"Claim of a mistaken transfer","Check the actual balance and transaction history in your provider’s app.",1],
 ["return",/\b(?:send|return|reverse|refund|transfer|pay|give)\s+(?:it|the (?:money|payment|funds|amount|cash|transfer)|my money|momo|me the money)(?:\s+back)?\b|\b(?:send|reverse|pay|transfer)\s+(?:money )?back\b|soma .{0,30}?san/i,"Request to return funds","Have the provider verify any reversal. Do not rely on a forwarded receipt.",1],
 ["money",/\b(?:wallet|cedis|ghs|momo|transfer(?:red)?|money|sent\s+\d+|credited|paid into)\b|GH₵/i,"Money involved","Verify the transaction independently.",0],
 ["prize",/\b(?:you(?:'ve| have| don)?\s+won|winner|claim (?:your )?(?:reward|prize|bonus)|won a prize|lottery claim|woadi nkonim|woanya (?:sika|bonus)|free\s*(?:\d+\s*)?(?:mb|gb|data|airtime|internet|voucher)|free gift|giveaway)\b/i,"Surprise prize","Check in the company's own app.",2],
 ["fee",/\b(?:pay\b[^.!?\n]{0,36}?(?:ghs|cedis|fee|deposit|before|first|to release)|send (?:me )?(?:money|ghs|cash|momo)|transfer (?:money|ghs)|(?:registration|processing|customs|delivery|redelivery|activation|release|clearance|application|interview|upfront) fee|advance payment|refundable deposit|soma sika|pay small money)\b|pay\s*GH₵/i,"Asks you to pay","Call the person or company on a number you already know before you pay.",2],
 ["job",/\b(?:job offer|work from home|hiring|recruitment|job vacancy|selected for (?:a )?job|employment offer|shortlisted|earn.{0,16}daily|part.time job)\b/i,"Employment offer","Confirm vacancies directly with the employer.",0],
 ["goods",/\b(?:landlord|apartment|house rent|jiji|pizzaman|chickenman|vendor|laptop|iphone|phone for sale|order|delivery|parcel|package|courier|ghana post|dhl|fedex|customs)\b/i,"About an order, rent or delivery","Check with the seller or delivery company yourself.",0],
 ["advance",/\b(?:before (?:delivery|inspection|viewing)|pay first|pay in advance|before you (?:see|view|inspect)|to reserve|to confirm (?:your )?order|to release (?:it|your parcel))\b/i,"Pay before you see it","Don't pay for something you haven't seen.",1],
 ["threat",/(?:account|wallet|card|sim|parcel|package).{0,38}(?:block|suspend|lock|hold|deactivat|held|expir)|failed delivery|verify your account|update your payment/i,"Says something is blocked or on hold","Check in the company's own app, not through this message.",2],
 ["time",/\b(?:immediately|urgent(?:ly)?|act now|within \d+ (?:min\w*|hours?)|expires? (?:soon|today)|now to claim|last chance|final warning|quick quick|ntɛm)\b/iu,"Rushes you","Stop and check first.",1],
 ["action",/\b(?:click|tap|visit|register|claim|sign up|verify)\s+(?:(?:on |the |this )?link|here|now|below)|(?:tap|click) (?:on )?(?:this |the )?(?:button|url)/i,"Pushes you to tap a link","Type the company's address yourself.",1],
 ["transaction",/approve (?:the |this )?(?:prompt|request|payment|transaction)|dial\s*\*\d+[^#\s]{0,32}#|authori[sz]e (?:a |the )?transfer/i,"Asks you to approve or dial something","Check in the official app first.",2],
 ["profit",/guaranteed (?:income|return|profit)|double your (?:money|investment)|daily (?:returns|profit)|risk.free investment|\d+%\s*(?:profit|per day|daily|in \d+ hours)/i,"Guaranteed returns","Verify the investment and provider independently.",3],
 ["chain",/forward (?:this |it )?to|share (?:it |this )?(?:with|to) (?:\d+|friends|contacts|groups)|broadcast to/i,"Request to spread a message","Do not forward an unverified promotion.",1],
 ["social",/i (?:just |already |actually )?got mine|claim yours|get yours (?:now|here)|i thought it was fake|government.{0,30}partner|all network operators|to everyone/i,"Promotional claim","A testimonial or an official name is not proof.",0],
 ["remote",/(?:install|download|open).{0,35}(?:anydesk|teamviewer|remote access|\\.apk)|share (?:your )?screen.{0,30}(?:bank|momo|payment)/i,"Wants to control your phone or computer","Never let a stranger into your phone or computer.",4],
 ["blackmail",/(?:pay|send money).{0,36}(?:or (?:i|we)|or else|leak|expose)|(?:leak|publish|expose).{0,30}(?:photos|video|nudes)/i,"Threat or blackmail","Don't pay. Keep the messages and tell someone you trust.",4],
 ["identity",/(?:send|upload|provide).{0,25}(?:ghana card|passport|id card|card details|bank details)/i,"Asks for your ID or bank details","Don't send your Ghana Card, passport or bank details in a message.",2],
]

export function analyze(raw:string,feed:readonly RecordMatch[]=[]){
  const text=normalize(raw.slice(0,MAX)).slice(0,MAX)
  const limited=raw.length>MAX||normalize(raw.slice(0,MAX)).length>MAX
  const hits:Hit[]=[],links:Address[]=[]
  const tags=new Set<string>()
  let score=0
  function add(id:string,label:string,description:string,start:number,end:number,weight:number){
    hits.push({id,label,description,start,end,risk:weight>=4?"high":weight>=1?"medium":"low"})
    score+=weight
  }
  const pending=new Map<string,[string,string,number,number,number]>()
  for(const [id,re,label,help,w] of rules){
    for(const m of text.matchAll(new RegExp(re.source,"giu"))){
      const start=m.index!,before=text.slice(Math.max(0,start-70),start)
      if(/(?:\bnever|\bdon't|\bdo not|\bno go|\bmust not|\bavoid|\bwon't|\bwill not|\bshouldn't|\bmma)\s+(?:[\p{L}]+\s+){0,3}$/iu.test(before))continue
      if(id==="return"&&!/return|refund|reverse|back|san/i.test(m[0]))continue
      if(id==="secret"&&/\b(?:do not|never|don't)\s+(?:share|send)/i.test(m[0]))continue
      tags.add(id)
      pending.set(id,[label,help,start,start+m[0].length,w]);break
    }
  }
  const has=(...ids:string[])=>ids.some(id=>tags.has(id))
  for(const [id,args] of pending){
    if(id==="money")continue
    if(id==="return"&&!has("money","mistake"))continue
    if(id==="mistake"&&!has("money","return"))continue
    if(!args[4]&&!has("fee","advance","prize","identity","chain"))continue
    add(id,...args)
  }
  if(has("mistake")&&has("return")||has("fee")&&has("job","advance","goods","prize")||
    has("prize")&&has("chain","transaction")||has("threat")&&has("transaction"))score=Math.max(score,4)
  const seen=new Set<string>()
  let overflow=false
  for(const m of text.matchAll(LINK)){
    const s=m[0].replace(/[.,;!)]+$/,""),i=m.index!
    if(text[i-1]==="@"||seen.has(s))continue
    if(seen.size>=12){overflow=true;break}
    seen.add(s)
    const a=inspectLink(s,feed)
    if(!a){add("invalid","Address not parsed","Verify this address independently.",i,i+s.length,1);continue}
    links.push(a)
    const w=a.level==="high"?4:a.level==="medium"?2:0
    add("link",w?"Link warning":"Link found",a.reason,i,i+s.length,w)
  }
  if(links.length&&has("threat","prize","identity")&&has("action","time","fee","chain","social"))score=Math.max(score,4)
  if(links.length&&has("fee","threat","prize"))score=Math.max(score,2)
  if(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/.test(raw))
    add("hidden","Hidden characters","The message had hidden characters. Scammers use them to fool checkers.",0,0,1)
  for(const m of text.matchAll(/(?:\+?233|0|\+[1-9])(?:[ -]?\d){8,13}\b/g)){
    const record=lookup(feed,"phone",phone(m[0]))
    if(record){add("report","Number in our scam alerts","This number is in one of our scam alerts.",m.index!,m.index!+m[0].length,4);break}
  }
  if(phone(text)&&!hits.some(h=>h.id==="report"))add("phone","Number alone is inconclusive","A prefix or absence of reports cannot verify a caller.",0,text.length,0)
  if(limited||overflow)add("limit","Only part was checked","This message is very long. Check it in smaller pieces.",0,0,2)
  hits.sort((a,b)=>({high:2,medium:1,low:0}[b.risk]-{high:2,medium:1,low:0}[a.risk]))
  const verdict:Severity=score>=4?"high":score>=2?"medium":hits.length?"low":"clear"
  return {text,hits,links,verdict,limited:limited||overflow}
}
export const checkMessage=(s:string)=>{const r=analyze(s);return {verdict:r.verdict,indicators:r.hits}}
export function redact(s:string){
 return s.replace(/[\w.+-]+@[\w.-]+/g,"[email]").replace(LINK,"[link]").replace(/\d/g,"•")
}

