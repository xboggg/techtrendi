import assert from "node:assert/strict"
import {analyze,inspectLink,phone,redact} from "./engine.ts"
let n=0
for(const [wanted,cases] of Object.entries({
high:[
  "Hello, I mistakenly sent GHS 500 to your number. Please send it back, I am a trader and that was my capital.",
  "Good morning. Sorry wrong number, I sent money to you by mistake. Kindly return it.",
  "Please I sent 300 cedis to this number by error. Send it back to me please.",
  "I transferred to the wrong number. Reverse it back to me now please.",
  "Dear customer, an amount was credited to your wallet accidentally. Kindly return the money.",
  "Boss I paid into your momo by mistake, please reverse it.",
  "MTN MoMo: Dear customer, GHS 500 was sent to your wallet by mistake. Please send it back to 0244000000 immediately or your account will be blocked. Call now.",
  "Pay a registration fee for this job offer",
  "You’ve won GHS 2,500! Send your MoMo PIN now to claim.",
  "Send your p.i.n",
  "send me your o​tp",
  "You don win! Send OTP",
  "Soma wo MoMo PIN",
  "Share your password",
  "Read out your verification code",
  "Never send your PIN. Now give me your PIN",
  "Your parcel is on hold. Pay GHS 5 at https://parcel.example",
  "Get free data! share to 5 groups",
  "Install AnyDesk to receive access",
  "https://mtn.com.gh.prize.example/bonus",
  "https://mtn.com.gh@bonus.example",
  "Pay before inspection for this apartment",
  "Your account is locked, click here https://app.example",
  "Send money or else I will leak your photos",
  "https://momo.reward.example/claim"
],
ordinary:[
  "Hi, your order has shipped and will arrive Tuesday. Track it in the app.",
  "Thanks for lunch! I'll pay you back on Friday when I get paid.",
  "I will pay you back tomorrow, promise.",
  "The meeting moved to 3pm. See you in the conference room.",
  "Your ECG bill for October is GHS 240. Pay at any authorised vendor.",
  "I sent the documents you asked for to your email.",
  "Can you send me the report back with your comments?",
  "Never send your MoMo PIN",
  "Please do not share your OTP",
  "Don't give out your password",
  "Your Pizzaman order is ready",
  "Your DHL parcel has arrived",
  "MTN",
  "Ghana won the match",
  "Wrong number, sorry",
  "Hi, your meeting starts now",
  "0244000000",
  "https://techtrendi.com",
  "Your OTP is 756231. Never share it.",
  "",
  "We are hiring. See our careers page."
]
})){
 for(const sample of cases){
 const r=analyze(sample)
 assert.ok(wanted==="high"?r.verdict==="high":["low","clear"].includes(r.verdict),JSON.stringify([sample,r.verdict,r.hits]))
 for(const h of r.hits)assert.ok(h.start>=0&&h.end<=r.text.length)
 n++
 }}
for(const [s,domain] of [["https://sub.mtn.com.gh/pay","mtn.com.gh"],["https://momo.reward.example/claim","reward.example"],["https://shop.user.github.io","user.github.io"],["https://good.example@bad.example","bad.example"],["hxxps://track[.]example","track.example"]])assert.equal(inspectLink(s).domain,domain)
for(const s of ["javascript:alert(1)","data:text/plain,foo","file:///tmp","localhost","","two words"])assert.equal(inspectLink(s),null)
assert.equal(inspectLink("bit.ly/xx").level,"medium")
assert.equal(inspectLink("https://example.com?user=abc").path,"/")
assert.equal(phone("024 400 0000"),"+233244000000")
const feed=[{kind:"host",value:"bad.example",slug:"sample",reviewed:"2020-01-01",expires:"2099-01-01"}]
assert.equal(inspectLink("bad.example",feed).level,"high")
assert.equal(inspectLink("notbad.example",feed).level,"low")
assert.equal(inspectLink("bad.example",[{...feed[0],expires:"2020-02-02"}]).level,"low")
assert.equal(analyze("0244000000",[{...feed[0],kind:"phone",value:"+233244000000"}]).verdict,"high")
assert.equal(analyze("X".repeat(6001)).limited,true)
assert.equal(analyze(Array.from({length:15},(_,i)=>"https://a"+i+".example").join(" ")).links.length,12)
assert.doesNotMatch(redact("Tel 0244000000 mail a@b.com https://a.example/test"),/024|a@|https/)
console.log("PASS",n,"messages plus URL, masking, input limit and reviewed-record checks")
