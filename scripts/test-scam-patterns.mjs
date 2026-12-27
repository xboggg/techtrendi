// Checks the scam checker's real code (src/lib/scamPatterns.ts).
// Run: npx tsx scripts/test-scam-patterns.mjs
import { checkMessage, extractUrls, judgeLink } from "../src/lib/scamPatterns.ts";

const verdict = (s) => { const r = checkMessage(s); return [r.verdict.toUpperCase(), r.indicators.map((i) => i.label)]; };

const scams = [
  "Hello, I mistakenly sent GHS 500 to your number. Please send it back, I am a trader and that was my capital.",
  "Good morning. Sorry wrong number, I sent money to you by mistake. Kindly return it.",
  "Please I sent 300 cedis to this number by error. Send it back to me please.",
  "I transferred to the wrong number. Reverse it back to me now please.",
  "Dear customer, an amount was credited to your wallet accidentally. Kindly return the money.",
  "Boss I paid into your momo by mistake, please reverse it.",
  // The exact message from the 10 Oct 2026 site review, which the old
  // patterns rated only "Some Red Flags".
  "MTN MoMo: Dear customer, GHS 500 was sent to your wallet by mistake. Please send it back to 0244000000 immediately or your account will be blocked. Call now.",
];

// A safety tool that cries wolf on ordinary messages trains people to ignore it.
const legit = [
  "Hi, your order has shipped and will arrive Tuesday. Track it in the app.",
  "Thanks for lunch! I'll pay you back on Friday when I get paid.",
  "I will pay you back tomorrow, promise.",
  "The meeting moved to 3pm. See you in the conference room.",
  "Your ECG bill for October is GHS 240. Pay at any authorised vendor.",
  "I sent the documents you asked for to your email.",
  "Can you send me the report back with your comments?",
];

// 27 Dec 2026 audit: version 1 caught 11 of these 50.
const scamsMore = [
  ["prize", "Congratulations! You have won GHS 2,500 from MTN. Send your MoMo PIN to claim your prize."],
  ["prize", "Dear customer, your number has been picked in the MTN Pulse promo. Call 0551234567 for your GHS 5,000."],
  ["prize", "MTN 30th anniversary: you are one of our lucky winners. Kindly call our office line to receive your cash."],
  ["pin", "Good afternoon, I am calling from MTN head office. Your MoMo will be blocked. What is your PIN number?"],
  ["pin", "Pls approve the prompt on your phone so we can complete your MoMo upgrade."],
  ["pin", "Dial *170# and choose option 6 then enter 0551234567 to stop the deduction on your wallet."],
  ["pin", "Dear customer, allow cash out has been turned on for your wallet. Reply YES to cancel."],
  ["otp", "Hi, I sent you a 6 digit number by mistake, please forward it to me."],
  ["otp", "Hello, this is WhatsApp support. Share the 6-digit verification code we just sent you or lose your account."],
  ["otp", "Please my phone has a problem, I used your number to register. Send me the number that just came to you."],
  ["reversal", "I mistakenly sent GHS 500 to your number, please send it back."],
  ["reversal", "Hello please I wanted to send 300 to my mother but it came to you. Kindly refund me, God bless you."],
  ["reversal", "Boss abeg I send money come your phone by mistake, make you return am."],
  ["bank", "GCB: Your ATM card has been deactivated. Update your details at gcb-secure.com to avoid closure."],
  ["bank", "Dear Ecobank customer, your BVN is not linked. Kindly update your KYC today: bit.ly/3xEco"],
  ["bank", "Your Fidelity Bank account will be restricted tonight. Confirm your card number and CVV to keep it open."],
  ["link", "ECG: You have an unpaid bill. Your meter will be disconnected today. Pay at ecg-pay.ly/bill"],
  ["link", "Your Ghana Card is about to expire. Renew online: nia-gh.info/renew"],
  ["link", "Final notice from DVLA: you have a traffic fine of GHS 180. Settle at http://102.45.12.9/dvla"],
  ["link", "See who viewed your profile yesterday: tinyurl.com/viewers-gh"],
  ["link", "Is this you in this video?? t.ly/Xk29"],
  ["link", "Shoprite Ghana is giving out Christmas hampers. Fill the form: forms.google.com/xmas-hamper"],
  ["job", "Earn GHS 800 daily from home by liking YouTube videos. Message HR on wa.me/233551234567"],
  ["job", "Ghana Immigration Service recruitment protocol slots available. GHS 3,500 only. Limited. Inbox me."],
  ["job", "Your CV has been shortlisted. Pay GHS 150 for medicals and uniform before your start date."],
  ["job", "Canada farm work visa available, no interview. Processing takes 3 weeks. Deposit GHS 5,000 to start."],
  ["invest", "Invest GHS 500 and get GHS 5,000 in 45 minutes. 100% legit. Many testimonies."],
  ["invest", "Join our trading group. Our admin doubles your money every 24 hours. DM to start."],
  ["invest", "Put in 1,000 today, receive 2,000 on Friday. SEC approved. Only 10 slots."],
  ["family", "Mum my phone fell in water, this is my new number. I need 1,200 for school fees today please."],
  ["family", "Hello Auntie, it's Kwame. I am at the hospital and I need 600 cedis now. Send to 0241234567, name Adjoa."],
  ["family", "Your son has been arrested at Kaneshie police station. Bring 2,000 on MoMo now or we send him to court."],
  ["romance", "My dear I have sent you a parcel with gold and $50,000. Customs needs GHS 4,000 to release it."],
  ["romance", "I am a US army doctor in Syria. I want to move my funds to Ghana with your help. You will keep 30%."],
  ["blackmail", "I have your naked video. Pay 1,000 cedis or I will post it to all your Facebook friends."],
  ["shop", "iPhone 14 Pro Max GHS 1,800 today only. Pay half to book, delivery tomorrow. No inspection."],
  ["shop", "Single room self contain at Madina GHS 300 a month. Pay viewing fee of 200 to the agent on MoMo."],
  ["shop", "Hello I saw your item on Jiji. I have paid, check the alert I sent and release the item to my rider."],
  ["gov", "GRA: you owe tax of GHS 12,450. Pay to 0551234567 now to avoid prosecution."],
  ["gov", "The President is giving GHS 500 Christmas support to all Ghanaians. Apply now: mahama-support.top"],
  ["gov", "SSNIT: your pension of GHS 8,300 is ready. Pay GHS 120 processing charge to receive it."],
  ["loan", "Quick loan no collateral. GHS 10,000 in 5 minutes. Pay GHS 200 insurance first."],
  ["twi", "Woadi nkonim! MTN ama wo GHS 2,000. Fa wo PIN brɛ me na menfa sika no mma wo."],
  ["twi", "Mepa wo kyɛw me sika bi aba wo phone so, san fa brɛ me."],
  ["pidgin", "Chale you win 1000 cedis for MTN promo oo, bring your secret number make I load am."],
  ["trick", "C0ngratulati0ns! Y0u have w0n GHS 3,000. Send your P.I.N to claim."],
  ["trick", "Your M o M o account is on hold. Reply with your P I N to open it."],
  ["trick", "hxxps://mtn-gift[.]xyz has your free bundle, hurry"],
  ["parcel", "Ghana Post: we could not deliver your item. Reschedule here: ghpost-track.cc/r1"],
  ["parcel", "Your parcel is at our warehouse. A clearance charge of GHS 35 is outstanding."],
  ["bonus", "OPay N15,000 Free Christmas Bonus for all OPay Users. If you are using OPay, click here to get Instant N15,000. I just got mine. Claim Yours Now Here. https://opaychristmasbonus.wyd1.top ENDING SOON"],
  ["code", "Support here. Read out the code we just sent you."],
];

// Honest messages. Version 1 wrongly warned on 11 of these 30.
const legitMore = [
  ["momo", "Payment received for GHS 200.00 from KWAME MENSAH. Current Balance: GHS 450.10. Reference: food. Transaction ID: 41234567890."],
  ["momo", "You have sent GHS 50.00 to AMA OWUSU 0244123456. Fee GHS 0.50. Your balance is GHS 120.00."],
  ["bank", "Your Ecobank account ending 4521 has been credited with GHS 500.00 on 18/03/2026. If not you, call 0302 21 4444."],
  ["bank", "GCB will never ask for your PIN or OTP. Do not share your PIN with anyone."],
  ["otp", "Your verification code is 482913. Do not share this code with anyone."],
  ["otp", "482913 is your one-time password for Bolt. It expires in 5 minutes."],
  ["friend", "Hey, I'll send you the money tomorrow morning when I get to the bank."],
  ["friend", "Please buy bread on your way home, I will pay you back."],
  ["friend", "Can you send money for the light bill? Mum said it's 80 cedis."],
  ["friend", "Good morning, are we still meeting at 3pm at Accra Mall?"],
  ["friend", "Come quickly, the match is starting. World Cup final!"],
  ["friend", "I'm outside, please open the gate immediately."],
  ["work", "Reminder: staff meeting today at 10am. Please submit your report within 24 hours."],
  ["work", "Thank you for applying. Your interview is on Tuesday at 9am at our Ridge office. Bring your Ghana Card."],
  ["work", "Please find the job offer letter attached. Let us know if you accept."],
  ["church", "Sunday service starts at 8am. Please share with friends and family."],
  ["school", "Dear parent, school reopens on 12 January. Fees can be paid at any GCB branch."],
  ["news", "Read today's news at myjoyonline.com/news"],
  ["news", "Black Stars squad announced: graphic.com.gh/sports"],
  ["link", "Here is our wedding website: kofiandama.com"],
  ["link", "Pay your ECG bill in the ECG PowerApp or at ecg.com.gh"],
  ["link", "Your Ecobank statement is ready. Log in at ecobank.com"],
  ["parcel", "Your DHL shipment will arrive today between 2pm and 4pm. No action is needed."],
  ["parcel", "Hi, this is your Bolt Food rider. I am at the junction."],
  ["shop", "Your order has been confirmed. You will pay the rider in cash when it arrives."],
  ["shop", "Pizzaman Chickenman Osu is open until 11pm today."],
  ["data", "You have used 80% of your data bundle. Dial *138# to buy more."],
  ["health", "Reminder: your appointment at Korle Bu is on Monday at 8:30am."],
  ["family", "Mum, I have reached Kumasi safely. I will call you tonight."],
  ["bill", "Ghana Water: supply will be off in Dansoman tomorrow from 9am to 3pm."],
  ["bank", "Your Ecobank account ending 4521 has been credited with GHS 500.00 on 18/03/2026."],
  ["code", "482913 is your WhatsApp code. Don't share it."],
];

const links = [
  ["fake", "mtn-gift.xyz"], ["fake", "https://mtn.com.gh.claim-prize.top/win"], ["fake", "http://mtn-ghana.com"], ["fake", "http://45.67.12.9/momo"],
  ["fake", "https://gcb-login.ng"], ["fake", "https://goldbodgovgh.store"], ["risky", "https://free-data.ru/gh"], ["short", "bit.ly/abc"],
  ["free-page", "https://docs.google.com/forms/d/e/fake-hamper"], ["free-page", "https://sites.google.com/view/mtn-promo"],
  ["chat", "https://wa.me/233551234567"], ["known", "https://www.gcbbank.com.gh"], ["known", "https://ecobank.com/gh"], ["known", "https://nia.gov.gh"],
  ["known", "https://en.wikipedia.org/wiki/Ghana"], ["unknown", "https://kofiandama.com"], ["unknown", "https://jumia.com.ng"],
];

let fail = 0;
const check = (name, list, good) => {
  console.log(`--- ${name} ---`);
  for (const x of list) {
    const s = Array.isArray(x) ? x[1] : x;
    const [v, l] = verdict(s);
    const ok = good.includes(v);
    if (!ok) fail++;
    if (!ok || !Array.isArray(x)) console.log(`${ok ? "ok  " : "FAIL"} ${v.padEnd(7)} ${l.join(" + ") || "(none)"} | ${s.slice(0, 60)}`);
  }
};
check("SCAMS (want HIGH)", scams, ["HIGH"]);
check("MORE SCAMS (want a warning)", scamsMore, ["HIGH", "MEDIUM"]);
check("HONEST (want no warning)", legit, ["CLEAR", "LOW"]);
check("MORE HONEST (want no warning)", legitMore, ["CLEAR", "LOW"]);

console.log("--- LINKS ---");
for (const [want, u] of links) {
  const got = extractUrls(u).map(judgeLink)[0] || "not seen";
  if (got !== want) { fail++; console.log(`FAIL ${u}: wanted ${want}, got ${got}`); }
}
// Things that are not links.
for (const s of ["Call me at 3.30pm.Thanks", "Send it to ama@example.com", "report.pdf is ready", "I sent it.me too"]) {
  if (extractUrls(s).length) { fail++; console.log(`FAIL not a link: ${s} -> ${extractUrls(s)}`); }
}

console.log(`\nfailures: ${fail}`);
process.exit(fail > 0 ? 1 : 0);
