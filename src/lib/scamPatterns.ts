// Shared Ghana scam-detection logic: the one source used by both the full Ghana Scam
// Checker page and the quick checker on /security.
//
// Version 2 (27 Dec 2026). Version 1 missed most scams that carried no link (it warned on
// 11 of 50 test scams) and warned on 11 of 30 honest messages. What changed:
//   1. the text is tidied first (line breaks, "P.I.N", "w0n", hxxp, [.]), so tricks don't hide words;
//   2. honest safety lines ("never share your PIN") are taken out before the rules run;
//   3. each rule has a strength. ONE "strong" sign is enough for a scam answer, everyday words
//      ("urgent", "click here") are only a small sign;
//   4. links are judged by address, not by a short list of endings;
//   5. "nothing found" is never shown as "safe".
// Nothing typed here leaves the visitor's phone. Test: npx tsx scripts/test-scam-patterns.mjs

export interface ScamIndicator {
  label: string;
  risk: "high" | "medium" | "low";
  description: string;
}

export type ScamVerdict = "high" | "medium" | "low" | "clear";

type Strength = "strong" | "high" | "medium";
interface Rule {
  label: string;
  strength: Strength;
  description: string;
  test: (t: string) => boolean;
}

// ---------------------------------------------------------------- tidy the text

export function normalise(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "")
    .toLowerCase()
    .replace(/ɛ/g, "e").replace(/ɔ/g, "o")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[‘’ʼ`´]/g, "'").replace(/[“”]/g, '"').replace(/[\u2010-\u2015]/g, "-")
    .replace(/\bh(?:xx|tt)ps?(?=:\/\/|\[:\])/g, (m) => (m.endsWith("s") ? "https" : "http"))
    .replace(/\[:\]/g, ":")
    .replace(/\s?(?:\[\.\]|\(\.\)|\[dot\]|\(dot\))\s?/g, ".")
    .replace(/\bp[\s.*_-]{1,2}i[\s.*_-]{1,2}n\b\.?/g, "pin")
    .replace(/\bm-?pin\b/g, "pin")
    .replace(/\bo[\s.*_-]{1,2}t[\s.*_-]{1,2}p\b\.?/g, "otp")
    .replace(/\bm[\s.*_-]{0,2}[o0][\s.*_-]{0,2}m[\s.*_-]{0,2}[o0]\b/g, "momo")
    .replace(/(?<=[a-z])0(?=[a-z])/g, "o")
    .replace(/(?:₵|gh¢|gh₵|gh\s?cedis?|ghc|ghs|gh\s?s)\s*(?=\d)/g, "ghs ")
    .replace(/(?<![\d#])[*_~]+(?![\d#])/g, "") // WhatsApp *bold* marks
    .replace(/[ \t]+/g, " ")
    .trim();
}

const SECRET_WORD = /\b(pin|otp|cvv|password|pass ?code|codes?|secret|card (number|details)|ghana card|login)\b/;
// "Do not share this code", "MTN will never ask for your PIN".
const SAFETY_LINE = /\b(never|do not|don'?t|dont|not to|must not|should not|shouldn'?t|will not|won'?t|avoid)\b.{0,30}\b(share|shar(e|ing)|give|giving|tell|disclose|reveal|ask(ed|ing)?|request|send|call you)\b|\b(beware of|be alert|protect yourself|report (it|scams?|fraud))\b/;
// ...unless the same line also tells you to hand it over ("don't tell anyone, just send it to me").
const HAND_OVER = /\b(send|forward|give|tell|reply|text|call|bring)\b.{0,20}\b(me|us|back to me|here|now)\b/;

function withoutSafetyLines(t: string): string {
  return t
    .split(/(?<=[.!?;])\s+|\n+/)
    .filter((s) => !(SAFETY_LINE.test(s) && (SECRET_WORD.test(s) || /\b(never|not) (ask|call|request)/.test(s) || /\b(beware|report)\b/.test(s)) && !HAND_OVER.test(s)))
    .join(" ")
    .replace(/\s+/g, " ");
}

// ---------------------------------------------------------------- words used by several rules

const MONEY = "(?:ghs|cedis?|naira|dollars?|\\$|usd|money|cash|amount|funds?|sika)";
const SUM = "(?:ghs ?\\d|\\d[\\d,.]* ?(?:cedis|ghs|k\\b)|\\$ ?\\d|₦ ?\\d|\\bn ?\\d{2,3},\\d{3}|\\d{1,3},\\d{3}|\\b\\d{3,}\\b)";
const ORG = "(?:mtn|momo|mobile money|telecel|vodafone|airteltigo|at money|gcb|ecobank|absa|stanbic|fidelity|calbank|zenith|cbg|bank of ghana|bank|ssnit|nhis|gra|nia|ecg|dvla|whatsapp|head office|customer (?:care|service))";
const PHONE = "(?:\\+?233|0)[25]\\d(?:[ -]?\\d){7}";
const ASK = "(?:send|give|share|tell|forward|read out|provide|confirm|enter|type|input|reply (?:with|by)|submit|verify|text|bring|drop|show|supply|need|want)";

const re = (s: string) => new RegExp(s, "i");
const has = (s: string | RegExp) => { const r = typeof s === "string" ? re(s) : s; return (t: string) => r.test(t); };
const all = (...x: (string | RegExp)[]) => { const f = x.map(has); return (t: string) => f.every((g) => g(t)); };
const any = (...x: (string | RegExp)[]) => { const f = x.map(has); return (t: string) => f.some((g) => g(t)); };

// A genuine one-time code message: it GIVES you a code and doesn't ask you to pass it on.
const GIVES_A_CODE = /\b(code|otp|pin|password)\b(?: is|:| for [\w ]{2,25}(?: is|:))? ?[:-]? ?\d{3}[ -]?\d{1,5}\b|\b\d{3}[ -]?\d{1,5}\b(?: is|:) (?:your|the)\b/;

// Somebody asks you for a sum of money ("I will send you 200" is an offer, so it doesn't count).
const ASKS_MONEY = `(?<!\\b(?:i|we|i'll|we'll|will|have|had|has|was|were|to|can|he|she|they|and) )\\b(?:send(?:ing)?|pay|transfer|momo|lend|borrow|dash|give me|need|deposit|make payment)\\b.{0,45}(?:${SUM}|\\bmoney\\b|\\bcash\\b)|\\bi (?:really |just |urgently )?need ${SUM}`;
// ...and somebody who says who they are first.
const SAYS_WHO = "\\b(?:this is|it'?s|i am|i'm|i be|na|dis (?:na|is|be))\\s+(?:your|ur|officer|inspector|sergeant|detective|pastor|rev|bishop|prophet|dr|barrister|lawyer|hr|mr|mrs|madam)\\b";

const RULES: Rule[] = [
  // ------------------------------------------------ secrets
  {
    label: "Asks for your PIN", strength: "strong",
    description: "Never give your MoMo or bank PIN to anyone, for any reason. MTN, Telecel, AT and the banks will never ask for it.",
    test: any(
      `\\b${ASK}\\b(?:\\W+\\w+){0,6}?\\W+(?:pin|pin ?code|secret (?:code|number)|pin number)\\b`,
      "\\b(?:what is|what's|whats) (?:your|ur|the) (?:\\w+ ){0,2}pin\\b",
      "\\b(?:your|ur) (?:\\w+ ){0,2}(?:pin|secret number|secret code)\\b.{0,30}\\b(?:to claim|to receive|to confirm|to verify|to activate|to complete|make i)\\b",
    ),
  },
  {
    label: "Asks for a code sent to your phone", strength: "strong",
    description: "A code sent to your phone is a key to your account. Anyone who asks you to read it out or forward it is trying to take over your WhatsApp, MoMo or bank account.",
    test: (t) => {
      const asks = any(
        `\\b(?:send|forward|give|share|tell|read|text|reply(?:ing)? with|bring|drop|type)\\b(?:\\W+\\w+){0,8}?\\W+(?:otp|one[- ]time (?:password|pin|code)|verification (?:code|number)|security code|activation code|(?:3|4|5|6|three|four|five|six)[- ]?digits?(?: \\w+){0,2}|passcode|password)\\b`,
        "\\b(?:send|forward|give|tell|share|read|bring|text|drop)\\b.{0,30}\\b(?:code|number|digits?|sms|message)\\b.{0,40}\\b(?:just )?(?:came|come|comes|sent to (?:you|your)|received|receive|entered|dropped|appear\\w*|got|(?:we|i) (?:have |just )*sent)\\b",
        "\\bsent (?:you )?.{0,25}\\b(?:code|digits?)\\b.{0,80}\\b(?:forward|send|give|read|tell|share)\\b.{0,12}\\b(?:it|me|us|back|them)\\b",
        "\\bcode\\b.{0,40}\\b(?:by mistake|mistakenly|to your (?:number|phone))\\b.{0,60}\\b(?:send|forward|give|share|tell)\\b",
      )(t);
      // "Enter 482913 to confirm" is how a real code arrives, so these verbs count only when no code is given.
      const softAsk = !GIVES_A_CODE.test(t)
        && /\b(?:provide|confirm|submit|enter|verify)\b(?:\W+\w+){0,4}?\W+(?:otp|verification code|security code|passcode|password|(?:4|5|6)[- ]?digit)\b/.test(t);
      return asks || softAsk;
    },
  },
  {
    label: "Asks for your card number", strength: "strong",
    description: "Nobody needs the numbers on your bank card, or the 3 digits on the back, to help you. With them, a stranger can spend your money online.",
    test: any(`\\b${ASK}\\b.{0,40}\\b(?:cvv|cvc|card number|card details|atm (?:card )?(?:number|details)|3 digits? (?:on|at) the back)\\b`),
  },
  {
    label: "“Allow cash out” or approve-a-prompt trick", strength: "strong",
    description: "Approving a prompt or allowing cash out lets someone take money from your wallet. Your network never needs you to do that to fix, stop or upgrade anything.",
    test: any(
      "\\ballow cash ?-?out\\b",
      "\\b(?:approve|accept|authori[sz]e)\\b.{0,30}\\b(?:prompt|pop ?-?up|request)\\b.{0,80}\\b(?:upgrade|update|reversal|reverse|refund|prize|receive|win|activate|stop|cancel|block|register|verify)",
      `\\bdial \\*\\d[\\d*#]*.{0,80}\\b(?:enter|choose|select|option|then|put)\\b.{0,60}${PHONE}`,
      "\\bdial \\*\\d[\\d*#]*.{0,80}\\b(?:to (?:stop|cancel|claim|reverse|receive your|unblock)|enter your pin)\\b",
    ),
  },
  // ------------------------------------------------ threats
  {
    label: "Blackmail with pictures or videos", strength: "strong",
    description: "This is blackmail. Don't pay: they usually ask again. Keep the messages, stop replying and report it to 292 or the police.",
    test: (t) => any("\\b(?:nudes?|naked|sex ?tape|private (?:video|photo|picture)s?|intimate|videos? of you|recorded you|screen ?record\\w*|your (?:video|photo|picture)s?)\\b")(t)
      && any("\\b(?:pay|send .{0,15}(?:ghs|\\d)|money|cedis)\\b")(t)
      && any("\\b(?:post|leak|expose|share|send (?:it|them|this) to|upload|viral|disgrace|release)\\b")(t),
  },
  {
    label: "Loan app threat", strength: "high",
    description: "Lenders are not allowed to shame you by messaging your contacts. Don't pay in fear. Report it to the Bank of Ghana or 292.",
    test: all("\\b(?:loan|repay\\w*|owe|debt|overdue)\\b", "\\b(?:contacts?|friends|family|gallery|photo|social media|references?)\\b", "\\b(?:disgrace|expose|shame|inform|message|post|call|circulate|criminal|thief|fraudster)\\b"),
  },
  {
    label: "Someone “arrested” or in an accident, and money needed now", strength: "strong",
    description: "Scammers invent an arrest or accident so you panic and pay. Hang up and call the person, or another family member, on the number you already have.",
    test: all("\\b(?:arrest\\w*|accident|police (?:station|cell|custody)|detained|custody|kidnap\\w*|bail)\\b", `\\b(?:send|pay|bring|need|momo|transfer|deposit|sending|paying)\\b.{0,60}(?:${SUM}|${MONEY})|(?:${SUM}).{0,40}\\b(?:bail|now|momo|release)\\b`),
  },
  {
    label: "Says you owe a fine, tax or bill", strength: "high",
    description: "Offices don't collect fines or taxes through a text message link or a personal MoMo number. Call the office on a number from its real website.",
    test: all("\\b(?:gra|tax|court|police|ecg|water|traffi?tech\\S*|traffic|dvla|fine|penalty|meter|customs|nhis|immigration)\\b", "\\b(?:you owe|owing|arrears|overdue|unpaid|outstanding|penalty|warrant|offen[cs]e|prosecut\\w*|disconnect\\w*|fine of|summon\\w*|legal action|violation)\\b", "\\b(?:pay|settle|click|call|clear it|link|contact)\\b"),
  },
  {
    label: "Says your account, wallet or line will be blocked", strength: "high",
    description: "Fear makes people act fast. Don't use the number or link in the message. Call your bank or network on the number you already know.",
    test: any("\\b(?:account|wallet|momo|card|sim|line|number|whatsapp|profile|meter)\\b.{0,45}\\b(?:suspend\\w*|block\\w*|deactivat\\w*|restrict\\w*|disabled?|terminat\\w*|locked|lock|on hold|barred|frozen|freeze|limited|de-?registered)\\b",
      "\\b(?:lose|losing) (?:access to )?your (?:account|number|whatsapp|wallet|money)\\b", "\\bwe(?:'ll| will| shall)? (?:freeze|block|suspend|close|deactivate)\\b", "\\b(?:unusual|suspicious) (?:activity|login|transaction)\\b", "\\baccount\\b.{0,30}\\bunder review\\b", "\\bunder investigation\\b", "\\bavoid (?:arrest|prosecution|jail)\\b", "\\bto avoid (?:closure|suspension|deactivation|block\\w*|losing|disconnection)\\b"),
  },
  {
    label: "Asks you to “update” or “verify” your details", strength: "medium",
    description: "Real companies ask you to do this in their own app or office, not through a message.",
    test: any("\\b(?:update|verify|validate|re-?register|re-?activate|link|submit|provide|confirm)\\b.{0,30}\\b(?:details|kyc|bvn|ghana card|account|information|identity|wallet|profile|registration|sim|id number|tin)\\b", "\\b(?:enter|fill in|submit|send|provide)\\b.{0,15}\\b(?:id number|ghana card|account number|bank details|date of birth)\\b", "\\bverify (?:now|here|at|on|within)\\b"),
  },
  // ------------------------------------------------ money sent by mistake
  {
    label: "Money sent to you “by mistake”", strength: "strong",
    description: "This is the MoMo reversal trick. Don't send anything back yourself. Check your balance, and tell the person to ask their network to reverse it.",
    test: (t) => {
      const mistake = /\b(mistake|mistakenly|accidentally|error|wrong(?:ly)?(?: number| person| wallet)?|(?:came|come|went|gone|entered|dropped) (?:to |in(?:to)? |come )?(?:you|your)|mfomso\w*|aba wo (?:phone|number|momo|account|wallet))\b/.test(t);
      const back = /\b(refund|return|reverse|revers(?:e|al)|send (?:\S+ ){0,3}back|give (?:\S+ ){0,3}back|pay (?:\S+ ){0,2}back|bring (?:\S+ ){0,2}back|resend|send am|return am|san (?:fa|mane)|fa (?:\S+ )?bre me)\b/.test(t);
      const money = re(`\\b(?:ghs|cedis?|money|momo|cash|amount|wallet|transfer\\w*|credited|sika)\\b|\\b\\d{2,}\\b`).test(t);
      return mistake && back && money && !/\bi(?:'ll| will) (?:refund|return|send|pay)/.test(t);
    },
  },
  {
    label: "A strange “I sent you money” message", strength: "high",
    description: "Check your real balance by dialling your network's own code. Fake alerts look just like real ones.",
    test: any("\\b(?:sent|transferr?ed|paid|credited)\\b.{0,50}\\b(?:by (?:mistake|error|accident)|mistakenly|accidentally|in error|wrongly|to (?:the|a) wrong)\\b",
      "\\b(?:mistakenly|accidentally|by mistake|in error)\\b.{0,40}\\b(?:sent|transferr?ed|paid|credited)\\b"),
  },
  {
    label: "Fake payment alert", strength: "high",
    description: "Don't release anything until the money shows in your own balance. A screenshot or text is not proof of payment.",
    test: any("\\b(?:payment|transfer|money|funds?)\\b.{0,40}\\b(?:on hold|will reflect|reflects? (?:soon|later|in)|is delay\\w*|network (?:issue|problem|delay))\\b",
      "\\b(?:i have paid|i('ve)? paid|check the (?:alert|screenshot)|payment (?:made|sent))\\b.{0,80}\\b(?:release|rider|give the item|hand over|dispatch)\\b"),
  },
  // ------------------------------------------------ prizes and giveaways
  {
    label: "Says you won or were picked for a prize", strength: "high",
    description: "You can't win a promotion you didn't enter. Networks announce winners on their own channels and never ask you to pay or share a PIN.",
    test: (t) => any("\\b(?:you|u|your (?:number|sim|line|name|phone|contact|account)|ur (?:number|sim|line))\\b.{0,30}\\b(?:won|win|winner|selected|picked|chosen|drawn|qualified?|entitled|eligible|nominated|awarded)\\b", "\\b(?:lucky winners?|congrat\\w*.{0,60}(?:won|winner|prize|award|selected|reward))\\b", "\\bwoadi nkonim\\b")(t)
      && re(`${SUM}|${MONEY}|\\b(?:prize|award|grants?|scholarship|funding|promo\\w*|gift|draw|lucky|reward|claim|iphone|car|laptop|airtime|data|bundle)\\b`).test(t)
      && !/\b(interview|shortlist\w*|admission|assessment)\b/.test(t),
  },
  {
    label: "Free money, data or gifts for everyone", strength: "high",
    description: "Companies and government don't give out money or data through forwarded messages. These links collect your details or trick you into sharing them.",
    test: any(
      "\\bfree\\s*\\d+\\s*(?:gb|mb)|\\bfree (?:data|internet|airtime|recharge|voucher|bundle|money|cash|laptops?|iphones?|phones?|hampers?|grants?|(?:\\w+ ){0,2}bonus)\\b",
      "\\b(?:giving (?:out|away)|give ?away|giveaway|dashing|sharing out|distributing)\\b.{0,60}(?:\\bfree\\b|\\bcash\\b|ghs|\\d ?gb|hampers?|phones?|everyone|all |laptops?|bags? of rice|airtime|vouchers?|₦)",
      "\\b(?:giving|dashing|give)\\b.{0,15}(?:ghs ?\\d|\\d[\\d,]* cedis|₦ ?\\d).{0,60}\\b(?:all|every|each|support|citizens?|ghanaians|users?|customers?|youth)\\b",
      `\\b(?:christmas|xmas|easter|ramadan|new year|independence|anniversary|birthday|valentine'?s?|festive|holiday)\\b.{0,30}\\b(?:bonus|grants?|cash|giveaway|gifts? (?:of|for)|support|relief|hampers?|package)\\b.{0,80}(?:${SUM}|\\b(?:claim|apply|click|register|link|here|free)\\b)`,
      `\\b(?:get|receive|claim|collect|grab|take)\\b.{0,15}\\b(?:instant|free|your)\\b.{0,15}(?:₦|\\bn ?\\d|ghs ?\\d|\\d ?gb)`,
      `\\b(?:government|president|presidency|mahama|bawumia|ministry|ngo|world bank|united nations|unicef)\\b.{0,60}\\b(?:grants?|support fund|relief|empowerment|stimulus|cash)\\b.{0,80}\\b(?:apply|register|claim|click|link|here|receive)\\b`,
    ),
  },
  {
    label: "“I just got mine” bait", strength: "high",
    description: "This line is written by the scammer to make the message look tested. Even if a friend sent it, they were tricked into forwarding it.",
    test: any("\\bi (?:just |have |already |also )*(?:got|received|claimed|collected) (?:mine|my own|it now)\\b", "\\bgot mine\\b", "\\bclaim yours\\b", "\\bget yours (?:below|now|here)\\b", "\\bthought it was (?:fake|a scam|a joke)\\b"),
  },
  {
    label: "Tells you to share it with many people first", strength: "high",
    description: "No real offer makes you forward it to groups. That is how the scam spreads.",
    test: any("\\b(?:share|send|forward|invite)\\b.{0,30}\\b\\d+ ?(?:\\w+ )?(?:groups?|friends|people|contacts?|persons?)\\b"),
  },
  {
    label: "“Call this number to get your money”", strength: "high",
    description: "Companies don't pay out prizes, refunds or blocked accounts through a personal phone number.",
    test: any(
      `\\b(?:call|contact|whatsapp|text|dm|inbox)\\b.{0,60}\\b(?:to )?(?:claim|collect|redeem|receive (?:your|the)|for your ghs|unblock|reactivate|activate)\\b`,
      `\\b${ORG}\\b.{0,160}\\b(?:call|contact|whatsapp|text)\\b.{0,25}${PHONE}`,
      `\\bcall\\b.{0,20}${PHONE}.{0,30}\\b(?:for your|claim|receive|collect)\\b`,
    ),
  },
  // ------------------------------------------------ money that grows
  {
    label: "Promises to grow your money fast", strength: "strong",
    description: "Nobody can double your money in hours or days. The first small payout is bait. Check any investment company with SEC Ghana before you pay.",
    test: any(
      "\\b(?:doubl\\w*|tripl\\w*|multipl\\w*)\\b.{0,15}\\b(?:your|ur|the)\\b.{0,10}\\b(?:money|investment|cash|capital|cedis|momo|deposit)\\b",
      `\\b(?:invest|pay|send|deposit|put(?: in)?|start with|join with|stake)\\b.{0,15}\\d[\\d,.]*.{0,40}\\b(?:get|receive|earn|withdraw|become|return\\w*|cash ?out|collect|make|take)\\b.{0,15}\\d[\\d,.]*`,
      `\\b(?:guaranteed|sure|100%) (?:profits?|returns?|income|winnings?)\\b|\\b\\d+ ?% (?:daily|weekly|monthly|profits?|returns?|roi|interest (?:daily|weekly))`,
      "\\b(?:fixed (?:match|game|odds)|sure odds)\\b",
    ),
  },
  {
    label: "Crypto or trading invitation", strength: "high",
    description: "Trading groups and 'mentors' who find you online are a common way to steal savings.",
    test: any("\\b(?:bitcoin|btc|usdt|crypto\\w*|forex|fx|binary|trading)\\b.{0,80}\\b(?:profits?|earn|mentor|sign ?up|join|invest\\w*|platform|teach you|admin|returns?|withdraw\\w*)\\b", "\\b(?:join|dm|inbox)\\b.{0,30}\\b(?:trading|investment|crypto|forex) (?:group|platform|team)\\b"),
  },
  // ------------------------------------------------ pay first
  {
    label: "Pay a fee first to get a job, loan, prize or grant", strength: "strong",
    description: "Real employers, lenders and prizes don't ask you to pay before you receive anything. Once you pay, another fee follows.",
    test: (t) => any("\\b(?:job|recruit\\w*|vacanc\\w*|employ\\w*|start date|cv|candidate|shortlist\\w*|loan|grant|prize|pension|enlist\\w*|protocol|slots?|scholarship|winnings?|benefit|compensation|inheritance|farm work|work permit|no interview)\\b")(t)
      && any(
        "\\b(?:pay|send|deposit|momo|bring|transfer)\\b.{0,60}\\b(?:fees?|charges?|deposit|processing|registration|clearance|forms?|medicals?|insurance|uniform|training|activation|tax|to start|first)\\b",
        "\\b(?:registration|processing|activation|application|insurance|commitment|training|clearance|facilitation|admin\\w*|service) (?:fee|charge|payment)s?\\b.{0,30}(?:ghs|\\d|only|first)",
        "(?:ghs ?\\d[\\d,.]*) (?:\\w+ )?(?:processing|registration|application|training|medical|clearance|insurance|admin\\w*) (?:fee|charge)", "\\b(?:fee|charge)s? of (?:ghs )?\\d",
        `\\bprotocol\\b.{0,80}(?:${SUM})`,
      )(t),
  },
  {
    label: "Job slot or recruitment for sale", strength: "high",
    description: "Government jobs are never sold through 'protocol' slots. People who pay lose the money.",
    test: any("\\b(?:protocol|slots?|connection|whom you know)\\b.{0,80}\\b(?:army|police|immigration|fire service|customs|prisons?|navy|cocobod|gra|teaching|nursing|recruit\\w*|enlist\\w*)\\b", "\\b(?:army|police|immigration|fire service|customs|prisons?|navy|gra|recruit\\w*|enlist\\w*)\\b.{0,80}\\b(?:protocol|slots?)\\b"),
  },
  {
    label: "Easy money job", strength: "high",
    description: "Jobs that pay a lot for liking videos or 'simple tasks' are bait. Later they ask you to pay to unlock your earnings.",
    test: any(
      "\\b(?:earn|make|paid|get)\\b.{0,25}(?:ghs ?\\d|\\$ ?\\d|\\d[\\d,]* ?(?:cedis|ghs)).{0,25}\\b(?:daily|weekly|a day|per day|every day|a week|per week|per task|per hour|an hour|/day|each day)\\b",
      "\\b(?:work(?:ing)? from (?:home|your phone|anywhere)|part[- ]time|online job|remote job)\\b.{0,80}(?:\\bearn\\b|\\bpaid\\b|ghs ?\\d|\\$ ?\\d|whatsapp|telegram|wa\\.me|t\\.me)",
      "\\blik(?:e|ing) (?:youtube |tiktok |facebook )?(?:videos?|posts?|pages?)\\b.{0,60}\\b(?:earn|paid|pay|ghs)\\b|\\b(?:earn|paid)\\b.{0,60}\\blik(?:e|ing) (?:youtube|tiktok|videos)",
      "\\bno (?:experience|interview|certificate|qualifications?) (?:needed|required|necessary)\\b",
    ),
  },
  {
    label: "Travel or visa offer", strength: "high",
    description: "Check every travel agent with the embassy or the Labour Department before paying anything.",
    test: any("\\bvisas?\\b.{0,60}\\b(?:available|guaranteed|sponsor\\w*|no interview|lottery|slots?|100%|without|fast|sure)\\b", "\\b(?:guaranteed|free|sure|work) visas?\\b.{0,60}\\b(?:pay|deposit|apply|register|agent|contact|inbox|processing)\\b", "\\b(?:canada|usa|america|uk|germany|dubai|qatar|poland|australia|europe|luxembourg)\\b.{0,60}\\b(?:no interview|job openings?|farm work|recruit\\w*|sponsorship|we help you travel)\\b"),
  },
  {
    label: "Quick loan with no checks", strength: "high",
    description: "Lenders that approve anyone in minutes are often fake, or use your contacts to shame you later. Check the lender with the Bank of Ghana.",
    test: any("\\bloans?\\b.{0,80}\\b(?:no collateral|without collateral|no guarantor|instant\\w*|in \\d+ (?:min\\w*|hours?)|pre-?approved|approved|within minutes|qualif\\w*)\\b", "\\b(?:instant|quick|fast|urgent|soft|easy) (?:\\w+ )?loans?\\b"),
  },
  {
    label: "Pay before you see it", strength: "high",
    description: "Don't pay for goods, a room or food you haven't seen from someone you don't know. Pay on delivery, or after viewing.",
    test: any(
      "\\b(?:pay|payment|deposit|money|send)\\b.{0,25}\\b(?:before|first|upfront|in advance)\\b.{0,40}\\b(?:deliver\\w*|view\\w*|inspect\\w*|see|ship\\w*|dispatch|keys?|come|reserve)\\b",
      "\\bpayment before (?:delivery|viewing|inspection)\\b|\\bno (?:inspection|viewing|contract)(?: \\w+)? ?(?:needed|required|necessary)?\\b|\\bbefore (?:we|i) (?:deliver|dispatch|ship)\\b",
      "\\b(?:pay|send|make|need|requires?)\\b.{0,20}\\b(?:half|deposit|part payment|advance|commitment fee|viewing fee|booking fee|inspection fee)\\b.{0,60}\\b(?:book|reserve|hold|secure|keep|deliver\\w*|view\\w*|momo|agent|before|now|today)\\b",
      "\\b(?:viewing|inspection) fee\\b",
      "\\b(?:landlord|owner|landlady)\\b.{0,30}\\b(?:abroad|travel\\w*|outside|overseas|not in ghana|in (?:the )?(?:uk|usa|london|canada|germany))\\b",
      "\\btransfer.{0,20}to reserve\\b",
    ),
  },
  {
    label: "Parcel waiting for a payment or a click", strength: "high",
    description: "Delivery companies don't send payment links or ask for MoMo by text. Check with the company you ordered from.",
    test: any("\\b(?:parcel|package|consignment|shipment|delivery|item|gift|goods)\\b.{0,100}\\b(?:customs|clearance|held|seized|could not|couldn'?t|unable|failed|warehouse|release|re-?delivery|reschedule|unpaid|incomplete address|on hold)\\b.{0,100}(?:\\b(?:fee|pay|charge|click|link|here|confirm|update|outstanding|needs?|release)\\b|ghs ?\\d|https?:|\\w\\.(?:com|cc|top|xyz|info|net)\\b)"),
  },
  // ------------------------------------------------ pretending to be someone
  {
    label: "Says who they are, then asks for money", strength: "high",
    description: "Anyone can type “this is your brother” or “this is Officer Mensah”. Call them on the number you already have before you pay.",
    test: all(SAYS_WHO, ASKS_MONEY),
  },
  {
    label: "Asks for money", strength: "medium",
    description: "Before you send anything, call the person on a number you already know and hear their voice.",
    test: any(ASKS_MONEY),
  },
  {
    label: "“New number” and a money request", strength: "strong",
    description: "Scammers pretend to be your child, relative or friend with a new number. Call the person on the OLD number before you send anything.",
    test: all("\\b(?:my new (?:number|line|contact)|new number|chang(?:ed|ing) my (?:number|line)|using (?:a |my )?(?:friend|colleague|someone)'?s?\\b.{0,15}(?:phone|number|line)|my (?:\\w+ )?phone (?:is |has |got |just |have )*(?:spoil\\w*|broke\\w*|fell|fallen|stolen|lost|damaged|stopped|dead|died|problem|faulty|been stolen)|lost my phone)\\b",
      `\\b(?:send|need|lend|borrow|momo|transfer|help me|pay|urgent\\w*|assist)\\b.{0,60}(?:${SUM}|${MONEY}|\\bmomo\\b)`),
  },
  {
    label: "Emergency and money in one message", strength: "high",
    description: "Call the person first, on a number you already have. Real family will understand why you checked.",
    test: all("\\b(?:hospital|emergency|surgery|admitted|stranded|theatre|operation|doctor says|dying)\\b", `\\b(?:send|need|lend|momo|transfer|pay|borrow)\\b.{0,50}(?:${SUM}|${MONEY})`),
  },
  {
    label: "Asks you to keep it secret", strength: "high",
    description: "Scammers want you alone. Tell someone you trust before you do anything.",
    test: any("\\b(?:do ?n[o']?t|never|no) (?:tell|inform|let|mention (?:it|this) to|discuss (?:it|this) with) (?:anyone|anybody|any one|your|my|mum|dad|the|others)\\b", "\\bkeep (?:this|it) (?:a )?(?:secret|between us|confidential|private)\\b", "\\bkeep (?:this )?confidential\\b"),
  },
  {
    label: "Asks for gift cards", strength: "strong",
    description: "No boss, office or company asks for gift card numbers. Once you send the numbers, the money is gone.",
    test: any("\\b(?:buy|get|purchase|send|need|scratch)\\b.{0,60}\\b(?:gift ?cards?|(?:google play|itunes|steam|apple|amazon|razer) cards?)\\b"),
  },
  {
    label: "Boss in a meeting asks for money", strength: "high",
    description: "Call your boss on their usual number before paying. A new number or 'I can't talk now' is a big warning.",
    test: all("\\b(?:in a meeting|can'?t (?:talk|call|pick)|cannot (?:talk|call|speak)|don'?t call|board meeting)\\b", `\\b(?:send|pay|transfer|momo|purchase|process)\\b.{0,60}(?:${SUM}|${MONEY}|vendor|supplier|account)`),
  },
  {
    label: "Love, army or inheritance story with money in it", strength: "high",
    description: "People you've never met who talk about gold, funds, parcels or love and then money are running a well-known scam.",
    test: (t) => any("\\b(?:my (?:dear|love|darling|sweet\\w*|heart|queen|king)|my honey|babe|beloved|widow\\w*|us army|army (?:doctor|officer|general)|military|soldier|marine|oil rig|syria|peacekeep\\w*|diplomat)\\b")(t)
      && any("\\b(?:gold|funds?|parcel|package|customs|inherit\\w*|\\$ ?\\d|dollars|flight|ticket|visa fee|\\d+ ?% )\\b", `\\b(?:send|need|help|lend)\\b.{0,50}(?:${SUM}|${MONEY})`)(t),
  },
  {
    label: "Inheritance or hidden fund offer", strength: "high",
    description: "Strangers don't share millions with people they don't know. There is no fund, only fees.",
    test: any("\\b(?:next of kin|inheritance|unclaimed (?:funds?|deposit)|late (?:client|husband|father)|beneficiary of|gold dust|move (?:my|the) funds|\\$ ?\\d+(?:\\.\\d+)? ?million)\\b"),
  },
  {
    label: "Friendly stranger with a “wrong number”", strength: "high",
    description: "Many investment and love scams begin with a polite 'sorry, wrong number' and then friendly chat.",
    test: any("\\bwrong number\\b.{0,100}\\b(?:friends?|nice to meet|your name|where are you|fate|kind person|chat|get to know)\\b"),
  },
  {
    label: "Copy of a famous food seller", strength: "medium",
    description: "Scammers copy popular food sellers such as Pizzaman and Chickenman, take payment first and vanish. Order from the seller's own number or app.",
    test: all("\\b(?:pizza ?man|chicken ?man|papa'?s pizza|kfc|eddy'?s)\\b", "\\b(?:pay|momo|send)\\b.{0,40}\\b(?:first|before|now|to confirm|here|this number)\\b"),
  },
  // ------------------------------------------------ Twi and Pidgin
  {
    label: "Asks for your PIN or code (Twi or Pidgin)", strength: "strong",
    description: "Nfa wo PIN mma obiara. Never give your PIN or code to anyone.",
    test: any("\\b(?:fa|kyere|ka|mane|soma|bra|ma)\\b.{0,20}\\b(?:pin|otp|code|secret number)\\b.{0,20}\\b(?:me|bre me|ma me|kyere me)\\b", "\\bmake (?:i|we|you)\\b.{0,30}\\b(?:pin|otp|secret (?:number|code))\\b", "\\b(?:pin|otp|secret (?:number|code))\\b.{0,20}\\bmake (?:i|we)\\b"),
  },
  {
    label: "Prize or money message in Twi or Pidgin", strength: "high",
    description: "A surprise prize in any language is a trick. Networks announce winners on their own channels.",
    test: any(`\\b(?:woadi nkonim|w'?anya|woanya|wo nsa aka|akyede)\\b.{0,80}(?:${SUM}|sika|ghs)`, `\\b(?:you|u) (?:don |do |dey )?win\\b.{0,50}(?:${SUM}|cedis|promo)`),
  },
  // ------------------------------------------------ small signs: alone they mean little
  {
    label: "Rushes you", strength: "medium",
    description: "Hurry is a trick to stop you thinking. A real offer or bill can wait until you check.",
    test: any("\\b(?:urgent(?:ly)?|act (?:now|fast)|last chance|hurry|ending soon|ends? (?:today|tonight|soon)|expires? (?:today|tonight|soon|in)|before (?:it (?:ends|closes|expires)|midnight)|limited (?:slots?|time|offer)|only \\d+ (?:slots?|left|spots?|remaining)|today only|final notice|asap|(?:send|pay|do|bring|act|reply|call) (?:it |am |me )?(?:quick(?:ly)?|fast|sharp|now now)|deadline|within (?:the next )?\\d+ ?(?:hours?|hrs?|minutes?|mins?))\\b", "\\bimmediately\\b.{0,30}\\b(?:or|to avoid|call|pay|click)\\b", "\\b(?:pay|call|send|click)\\b.{0,30}\\bimmediately\\b"),
  },
  {
    label: "Pushes you to a link", strength: "medium",
    description: "Don't tap links in messages you didn't expect. Type the company's address yourself.",
    test: any("\\b(?:click|tap|follow|open|visit|press)\\b.{0,20}\\b(?:here|link|below|button)\\b", "\\b(?:claim|apply|register|sign ?up|renew|verify|join) (?:it |yours )?(?:now|here|below|online)\\b"),
  },
  {
    label: "“Dear customer”: no name", strength: "medium",
    description: "Your bank and network usually know your name.",
    test: any("\\bdear (?:valued |esteemed )?(?:customer|user|subscriber|client|winner|beneficiary|applicant)\\b"),
  },
  {
    label: "Asks you to pay a personal number", strength: "medium",
    description: "Check the name that appears before you confirm, and call the person on a number you already know.",
    test: any(`\\b(?:send|pay|momo|transfer|deposit)\\b.{0,40}\\b(?:to|on|into|via)\\b.{0,20}${PHONE}`, `${PHONE}.{0,15}\\b(?:name|momo name)\\b`),
  },
  {
    label: "Curiosity bait", strength: "high",
    description: "“Is this you?” and “see who viewed your profile” messages steal your login.",
    test: any("\\bis this (?:really )?you\\b.{0,25}\\b(?:video|photo|picture|pic|in this)\\b", "\\bsee who (?:viewed|visited|blocked|checks?)\\b", "\\bwho (?:viewed|visited) your profile\\b"),
  },
  {
    label: "Asks you to approve a prompt", strength: "medium",
    description: "Only approve a payment prompt you started yourself. Read the name and amount first.",
    test: any("\\b(?:approve|accept|authori[sz]e|confirm)\\b.{0,30}\\bprompt\\b"),
  },
];

// ---------------------------------------------------------------- links

// Real websites. Opened and confirmed 27 Dec 2026, except big worldwide names.
// Only add an address after opening it and checking who owns it.
export const TRUSTED_DOMAINS = [
  // government and regulators
  "gov.gh", "ecg.com.gh", "purc.com.gh", "ssnit.org.gh", "gna.org.gh", "waecgh.org", "ghanapost.com.gh", "mil.gh",
  // networks
  "mtn.com.gh", "mtn.com", "telecel.com.gh", "vodafone.com.gh", "airteltigo.com.gh",
  // banks and payments
  "absa.com.gh", "agricbank.com", "calbank.net", "cbg.com.gh", "ecobank.com", "expresspaygh.com", "fidelitybank.com.gh",
  "firstatlanticbank.com.gh", "gcbbank.com.gh", "gtbghana.com", "hubtel.com", "omnibsic.com.gh", "sc.com",
  "societegenerale.com.gh", "ubaghana.com", "zenithbank.com.gh", "paypal.com", "visa.com", "mastercard.com",
  // news
  "citinewsroom.com", "ghanaweb.com", "graphic.com.gh", "myjoyonline.com", "bbc.com", "bbc.co.uk", "3news.com",
  // shops, transport, delivery
  "bolt.eu", "yango.com", "uber.com", "jiji.com.gh", "jumia.com.gh", "tonaton.com", "dhl.com", "fedex.com", "ups.com", "kfc.com.gh", "amazon.com",
  // everyday worldwide sites
  "facebook.com", "instagram.com", "whatsapp.com", "youtube.com", "youtu.be", "twitter.com", "x.com", "tiktok.com", "linkedin.com",
  "google.com", "apple.com", "microsoft.com", "wikipedia.org", "zoom.us", "netflix.com", "spotify.com",
  "techtrendi.com", "trendimovies.com",
];

const SHORTENERS = ["bit.ly", "tinyurl.com", "t.ly", "cutt.ly", "is.gd", "v.gd", "rb.gy", "ow.ly", "goo.gl", "shorturl.at", "s.id", "tiny.cc", "rebrand.ly", "lnkd.in", "bitly.ws", "short.gy", "t.co", "qr.ae", "linktr.ee"];
// Anyone can make a free page or form here in minutes, so the big name proves nothing.
const FREE_PAGES = /(^|\.)(forms\.gle|sites\.google\.com|forms\.google\.com|pages\.dev|workers\.dev|vercel\.app|netlify\.app|web\.app|firebaseapp\.com|lovable\.app|weebly\.com|wixsite\.com|blogspot\.com|wordpress\.com|github\.io|jotform\.com|typeform\.com|glitch\.me|herokuapp\.com|onrender\.com|surge\.sh|carrd\.co|replit\.app)$/;
const CHAT_LINKS = /^(wa\.me|chat\.whatsapp\.com|api\.whatsapp\.com|t\.me|telegram\.me)$/;
// Cheap endings that throwaway scam sites use again and again.
const RISKY_ENDINGS = /\.(top|xyz|buzz|icu|cyou|click|club|online|site|website|space|fun|rest|win|bid|vip|live|shop|store|link|work|loan|cc|tk|ml|ga|cf|gq|sbs|cfd|lol|quest|monster|pw|ru|su|ly)$/;
// Names scammers copy. Long names are looked for anywhere in the address, short ones only as a whole part.
const LONG_BRANDS = ["telecel", "vodafone", "airteltigo", "ecobank", "stanbic", "calbank", "zenithbank", "fidelitybank", "gcbbank", "ssnit", "ghanacard", "ghanapost", "melcom", "jumia", "shoprite", "whatsapp", "facebook", "instagram", "netflix", "paypal", "goldbod", "mahama", "bawumia", "momo", "opay", "microsoft"];
const SHORT_BRANDS = ["mtn", "gcb", "ecg", "gra", "nia", "dvla", "nhis", "bog", "dhl", "kfc", "absa", "cbg", "uba", "ghpost", "gh-post", "fedex", "apple", "google", "amazon"];

// A bare "word.word" is only a link if the ending is a real one people use; with http:// or www. any ending counts.
const PLAIN_ENDINGS = /\.(com|org|net|gh|info|xyz|online|site|club|top|live|app|co|io|buzz|click|fun|rest|win|bid|work|link|dev|icu|cyou|shop|store|website|space|host|cc|tk|ml|ga|cf|gq|ly|gd|gy|gl|vip|loan|sbs|cfd|lol|quest|ng|ke|za|uk|ru|cn|eu|biz|page|tech|news|africa|pro|mobi|tv|edu|gov|int|gle|pw|su|digital|agency|world|life|today|cash|money|finance|bank|promo|gift|gifts|web|page|health|jobs|careers)$/;
// Real words too ("sent it.me"), so these need a path, http:// or www. before they count.
const WORD_ENDINGS = /\.(me|at|be|in|is|it|no|so|to|am|us|my|id|de|fr|ws|ae)$/;

// Pull links out of any text (pasted or read from a screenshot).
export function extractUrls(text: string): string[] {
  const t = text
    .replace(/h(?:xx|XX)p(s?)(?=:\/\/)/g, "http$1")
    .replace(/\s?(?:\[\.\]|\(\.\)|\[dot\]|\(dot\))\s?/gi, ".")
    .replace(/\S+@\S+\.\S+/g, (m) => (/^https?:\/\//i.test(m) ? m : " ")); // e-mail addresses are not links
  const found: string[] = [];
  const rx = /(https?:\/\/)?((?:[a-z0-9_-]+(?:@|\.))+[a-z]{2,24}|\d{1,3}(?:\.\d{1,3}){3})(:\d+)?([/?#][^\s<>"']*)?/gi;
  for (const m of t.matchAll(rx)) {
    const [whole, scheme, host, , path] = m;
    const h = host.toLowerCase();
    const isIp = /^\d+(\.\d+){3}$/.test(h);
    const sure = !!scheme || /^www\./.test(h);
    const ok = sure || (isIp ? !!path : PLAIN_ENDINGS.test(h) || (WORD_ENDINGS.test(h) && !!path));
    if (ok) found.push(whole.replace(/[.,)!?;:'"\]]+$/, ""));
  }
  return Array.from(new Set(found));
}

export function domainOf(url: string): string {
  try {
    const host = new URL(/^https?:\/\//i.test(url) ? url : `http://${url}`).hostname.toLowerCase();
    return host.replace(/^www\./, "");
  } catch {
    return url.toLowerCase();
  }
}

export function isTrusted(domain: string): boolean {
  return TRUSTED_DOMAINS.some((t) => domain === t || domain.endsWith(`.${t}`));
}

export type LinkKind = "fake" | "risky" | "short" | "free-page" | "chat" | "unknown" | "known";

export function judgeLink(url: string): LinkKind {
  const d = domainOf(url);
  if (/^\d+(\.\d+){3}$/.test(d) || d.includes("xn--") || /^https?:\/\/[^/]*@/i.test(url)) return "fake";
  if (SHORTENERS.includes(d)) return "short";
  if (CHAT_LINKS.test(d)) return "chat";
  if (FREE_PAGES.test(d) || (/^docs\.google\.com$/.test(d) && /\/forms\//i.test(url))) return "free-page";
  if (isTrusted(d)) return "known";
  // "mtn.com.gh.claim-prize.top": a real-looking name in front of somebody else's address
  if (/(^|[.-])(com|gov|org|edu)[.-]gh[.-]/.test(d)) return "fake";
  const labels = d.split(".");
  const parts = labels.slice(0, -1).join(".").split(/[.-]/);
  // The brand's own name in another country (jumia.com.ng) is not a copy, just a site we don't know.
  const ownName = [...LONG_BRANDS, ...SHORT_BRANDS].includes(labels[0]) && !RISKY_ENDINGS.test(d) && labels.length <= 3;
  const copies = LONG_BRANDS.some((b) => d.replace(/-/g, "").includes(b))
    || SHORT_BRANDS.some((b) => parts.some((p) => p === b || new RegExp(`^${b}(gh|ghana|promo|gift|bonus|free|pay|win|data|cash|online|claim|reward|offer)`).test(p)));
  if (copies && !ownName) return "fake";
  if (RISKY_ENDINGS.test(d)) return "risky";
  return "unknown";
}

const LINK_BAIT = /\b(?:claim|won|winner|prize|reward|grants?|bonus|eligible|approved|verify|verification|update your|login|log in|id number|pin|suspend\w*|blocked?|penalt\w*|unpaid|overdue|fine|loan|earn|invest\w*|refund|recruit\w*|hiring|visa|unlock|unusual|deactivat\w*|expire[sd]?)\b/;

export const LINK_SIGNS: Record<Exclude<LinkKind, "known">, { label: string; strength: Strength | "note"; description: string }> = {
  fake: { label: "Link made to look like a real company", strength: "strong", description: "This address copies a known name, or hides where it goes. Don't open it. Type the company's real address yourself." },
  risky: { label: "Link on a throwaway-type address", strength: "high", description: "This kind of cheap address is used a lot by scam pages. Never enter your number, PIN, code or card on it." },
  short: { label: "Shortened link: you can't see where it goes", strength: "medium", description: "Short links hide the real address. If you didn't expect it, don't open it." },
  "free-page": { label: "Link to a free form or page anyone can make", strength: "medium", description: "A big name in the address proves nothing here: anyone can make this page in minutes. Never enter a PIN, code or Ghana Card number on it." },
  chat: { label: "Link that opens a chat", strength: "note", description: "This opens a private chat or group. Be careful with strangers who move you to WhatsApp or Telegram." },
  unknown: { label: "We don't know this website", strength: "note", description: "It may be fine, but it isn't on our list of known sites. If you didn't expect this link, check with the company first." },
};

// ---------------------------------------------------------------- phone numbers

export const NUMBER_PATTERNS = [
  // Ghana mobile ranges (checked 28 Nov 2026: Wikipedia "Telephone numbers in Ghana",
  // NCA numbering plan). People can move numbers between networks, so the first
  // network is only a hint. A normal Ghana number is NOT a warning sign by itself.
  { pattern: /^(\+?233|0)(24|25|53|54|55|59)\d{7}$/, label: "Ordinary Ghana mobile number (first given to MTN)", risk: "low" as const, ghana: true, description: "This is a normal Ghana mobile number. That does NOT prove the person is honest: scammers use ordinary local numbers too. Judge the message, not the number." },
  { pattern: /^(\+?233|0)(20|50)\d{7}$/, label: "Ordinary Ghana mobile number (first given to Telecel)", risk: "low" as const, ghana: true, description: "This is a normal Ghana mobile number (Telecel was called Vodafone before 2024). That does NOT prove the person is honest: scammers use ordinary local numbers too." },
  { pattern: /^(\+?233|0)(26|27|56|57)\d{7}$/, label: "Ordinary Ghana mobile number (first given to AT)", risk: "low" as const, ghana: true, description: "This is a normal Ghana mobile number (AT was called AirtelTigo before). That does NOT prove the person is honest: scammers use ordinary local numbers too." },
  { pattern: /^\+?44\d{10}$/, label: "UK international number", risk: "medium" as const, ghana: false, description: "International number from UK. Use caution with unexpected contact from overseas numbers." },
  { pattern: /^\+?1\d{10}$/, label: "US/Canada number", risk: "medium" as const, ghana: false, description: "North American number. Scammers frequently spoof or use US numbers." },
  { pattern: /^\+?(234)\d{10}$/, label: "Nigerian number", risk: "medium" as const, ghana: false, description: "Nigerian number. Many legitimate Ghanaians have Nigerian contacts, but verify identity independently." },
];

// ---------------------------------------------------------------- the answer

export function checkMessage(input: string): { indicators: ScamIndicator[]; verdict: ScamVerdict } {
  const text = withoutSafetyLines(normalise(input));
  const signs: { label: string; strength: Strength | "note"; description: string }[] = RULES.filter((r) => r.test(text));

  const byKind = new Map<LinkKind, string[]>();
  for (const u of extractUrls(input)) {
    const k = judgeLink(u);
    const d = domainOf(u);
    const list = byKind.get(k) || [];
    if (!list.includes(d)) byKind.set(k, [...list, d]);
  }
  for (const [k, list] of byKind) {
    if (k === "known") continue;
    const s = LINK_SIGNS[k];
    signs.push({ ...s, label: `${s.label}: ${list.slice(0, 3).join(", ")}` });
  }

  // A site we don't know is only a note, until the same message talks about money, prizes or your details.
  if ((byKind.has("unknown") || byKind.has("short") || byKind.has("free-page") || byKind.has("chat")) && LINK_BAIT.test(text)) {
    signs.push({ label: "Unknown link plus money, a prize or your details", strength: "high", description: "This is how most scam messages work: a promise or a scare, then a link. Don't open it. Go to the company's real website or app yourself." });
  }

  const n = (s: Strength | "note") => signs.filter((x) => x.strength === s).length;
  const verdict: ScamVerdict =
    n("strong") > 0 || n("high") >= 2 || (n("high") === 1 && n("medium") >= 2) ? "high"
    : n("high") === 1 || n("medium") >= 2 ? "medium"
    : signs.length > 0 ? "low"
    : "clear";

  const order = { strong: 0, high: 1, medium: 2, note: 3 };
  const risk = { strong: "high", high: "high", medium: "medium", note: "low" } as const;
  const indicators = [...signs]
    .sort((a, b) => order[a.strength] - order[b.strength])
    .map((s) => ({ label: s.label, risk: risk[s.strength], description: s.description }));
  return { indicators, verdict };
}
