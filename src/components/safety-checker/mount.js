import {redact} from './engine'
import {detect,inspectLink} from './detect'
export function mount(scope, options){
const feed=options.feed||[]

function inspect(raw) {
 const r=detect(raw,feed)
 const level=r.verdict==='high'?2:r.verdict==='clear'?0:1
 return {s:r.text,level,links:r.links,list:r.hits.map(h=>({i:h.start,len:h.end-h.start,id:h.id,name:h.label,help:h.description,w:h.risk==='high'?4:h.risk==='medium'?2:0}))}
}
const $=id=>scope.getElementById(id),msg=$('msg')
const mask=s=>s.replace(/[\w.+-]+@[\w.-]+/g,'[email]').replace(/\+?\d(?:[ ()-]*\d){3,}/g,'[number]')
const examples=['You’ve won GHS 2,500! Send your MoMo PIN now to claim.','Job offer! Pay a registration fee of GHS 150 to reserve your place.','Your parcel is on hold. Pay GHS 5 within 10 minutes at https://momo.reward.example/claim','Never send your MoMo PIN to anyone.']
function count(){$('count').textContent=msg.value.length+' / 6,000'}
msg.oninput=count
let generation=0,worker,reading=false
function busy(on){reading=on;msg.readOnly=on;for(let id of ['paste','upload','check'])$(id).disabled=on}
function clearInput(){cancelExtras();
 $('linkList').replaceChildren();generation++;worker?.terminate();worker=null;busy(false);msg.value='';count();$('notice').textContent='';$('reader').hidden=true;$('thumb').removeAttribute('src');$('file').value=''
 for(let id of ['evidence','issues','shareState'])$(id).replaceChildren()
}
$('clear').onclick=clearInput
scope.querySelectorAll('[data-ex]').forEach(b=>b.onclick=()=>{clearInput();msg.value=examples[b.dataset.ex];count();msg.focus()})
$('paste').onclick=async()=>{let key=generation;try{let s=await navigator.clipboard.readText();if(key!==generation)return;if(!s||s.length>6000)throw Error();msg.value=s;count();$('notice').textContent=''}catch{$('notice').textContent='Tap inside the box and paste directly. Limit 6,000 characters.'}msg.focus()}
function show(id){$('switch').hidden=id==='scan';for(let k of ['result','start','scan'])$(k).hidden=k!==id;}
$('edit').onclick=()=>{show('start');msg.focus()}
$('again').onclick=()=>{clearInput();show('start');msg.focus()}
$('check').onclick=()=>{
 if(!msg.value.trim()){$('notice').textContent='Paste a message or choose an image first.';return}
 const ticket=++generation;const {s,list,level,links}=inspect(msg.value)
 const masked=$('hide').checked;cancelExtras();$('aiText').value=redact(s)
 show('scan');inspectFound(links,masked)
 $('verdict').textContent=['No clear signs','Check further','Likely scam'][level];$('verdict').classList.toggle('high',level===2)
 $('advice').textContent=['This is inconclusive. Verify the sender independently.','Pause before acting. Check through a trusted channel.','Don’t reply, pay or share codes. Contact the organisation directly.'][level]
 $('title').textContent=list.length?'What we noticed':'Limited evidence'
 $('shareState').textContent=''
 $('result').querySelector('details').open=false
 const evidence=$('evidence'),issues=$('issues');issues.replaceChildren()
 function highlight(n){
   evidence.replaceChildren()
   const copy=masked?s.replace(/\d/g,'•'):s
   let start=0
   // Reasons can overlap: the one the visitor tapped always wins.
   const pick=list[n],clash=x=>pick?.len&&x!==pick&&x.i<pick.i+pick.len&&pick.i<x.i+x.len
   for(let x of list.filter(x=>x.len&&!clash(x)).sort((a,b)=>a.i-b.i)){
    if(x.i<start)continue
    evidence.append(copy.slice(start,x.i))
    let el=document.createElement('mark');el.textContent=copy.slice(x.i,x.i+x.len);el.classList.toggle('active',list[n]===x);evidence.append(el);start=x.i+x.len
   }
   evidence.append(copy.slice(start))
 }
 highlight(-1)
 list.forEach((x,i)=>{let b=document.createElement('button');b.className='reason';b.textContent=(i+1)+' · '+x.name;let d=document.createElement('small');d.textContent=masked?mask(x.help):x.help;b.append(d);b.onclick=()=>{highlight(i);evidence.querySelector('.active')?.scrollIntoView({block:'center'})};issues.append(b)})
 setTimeout(()=>{if(ticket!==generation)return;show('result');$('ink').focus({preventScroll:true})},matchMedia('(prefers-reduced-motion: reduce)').matches?0:820)
}
$('share').onclick=async()=>{
 const text='Pause before you pay. Never send your PIN or one-time code. Check a message at https://techtrendi.com/security'
 try{if(navigator.share)await navigator.share({text});else{await navigator.clipboard.writeText(text);$('shareState').textContent='General warning copied. Your message was excluded.'}}catch(e){if(e.name!=='AbortError')$('shareState').textContent=text}
}

$('upload').onclick=()=>$('file').click()
$('file').onchange=e=>readImage(e.target.files[0])
msg.onpaste=e=>{const f=e.clipboardData?.files[0];if(f){e.preventDefault();readImage(f)}}
async function readImage(file){
 if(!file||reading||$('check').disabled)return
 if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>8388608){$('notice').textContent='Use a PNG, JPG or WebP under 8 MB.';return}
 clearInput();const key=generation;busy(true)
 $('notice').textContent='Reading on this device… The first picture can take a minute on slow internet.'
 const timer=setTimeout(()=>{if(key===generation){clearInput();$('notice').textContent='Image reading timed out. Paste the text instead.'}},120000);let bitmap,source,local,qr='',txt=''
 try{
  bitmap=await createImageBitmap(file)
  if(key!==generation)return
  if(bitmap.width*bitmap.height>24000000)throw Error()
  let c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
  let ratio=Math.min(1,2200/Math.max(bitmap.width,bitmap.height))
  c.width=Math.round(bitmap.width*ratio);c.height=Math.round(bitmap.height*ratio)
  ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(bitmap,0,0,c.width,c.height)
  $('reader').hidden=false;$('thumb').src=c.toDataURL('image/jpeg',.78);$('imginfo').textContent='Review the extracted text before checking.'
  const data=ctx.getImageData(0,0,c.width,c.height)
  const {default:jsQR}=await import('jsqr');if(key!==generation)return;qr=jsQR(data.data,c.width,c.height)?.data||''
  const {createWorker}=await import('tesseract.js');if(key!==generation)return;local=await createWorker('eng',1,{workerPath:'/checker/worker.min.js',corePath:'/checker/tesseract-core-lstm.wasm.js',langPath:'/checker',workerBlobURL:false,cacheMethod:'none',errorHandler:()=>{}})
  if(key!==generation)return
  worker=local
  let {data:result}=await local.recognize(c);txt=result.text.trim()
 }catch{}finally{
  clearTimeout(timer);bitmap?.close();if(local)await local.terminate().catch(()=>{});if(source)URL.revokeObjectURL(source)
  if(key===generation){
    worker=null;busy(false)
    // Fewer than 3 real words means the picture was blurry or had no writing.
    if((txt.match(/[a-z]{3,}/gi)||[]).length<3)txt=''
    let text=[qr?'QR code: '+qr:'',txt].filter(Boolean).join('\n')
    msg.value=text.slice(0,6000);count()
    $('notice').textContent=text.length>6000?'Only the first 6,000 characters fit. Review before checking.':!text?'Could not read the image. Paste the text instead.':(qr?'QR code found. ':'')+(txt?'Review the extracted text for mistakes.':'No readable message text.')
  }
 }
}

function drawURL(value,where,hideDigits=false) {
 const a=inspectLink(value,feed)
 if(!a)return false
 const article=document.createElement('article'),parts=document.createElement('div')
 parts.className='parts';article.append(parts)
 function part(type,val,label){
  if(!val)return
  const wrap=document.createElement('div'),b=document.createElement('b'),l=document.createElement('small')
  wrap.className='part '+type;b.textContent=hideDigits?val.replace(/\d/g,'•'):val;l.textContent=label;wrap.append(b,l);parts.append(wrap)
 }
 part('protocol',a.protocol,'Protocol')
 part('sub',a.sub?a.sub+'.':'','Subdomain')
 part('domain',a.domain,'Actual host or domain')
 part('path',a.port?':'+a.port:'','Port')
 part('path',a.path,'Path')
 const note=document.createElement('div');note.className='hostNote'
 note.textContent=a.reason;article.append(note);where.append(article);article.linkResult=a;return true
}
function assessment(el,note,words,caption){
 const a=el.linkResult, practice=a.host==='momo.reward.example'
 const title=practice?'Fake MoMo link':a.report?'Reviewed alert match':a.level==='high'?'Suspicious address':a.level==='medium'?'Check with caution':a.known?'Known address, page not checked':'Unverified link'
 const panel=document.createElement('div');panel.className='assessment'+(a.level==='high'?' danger':'')
 const label=document.createElement('div');label.className='kicker';label.textContent=practice?'PRACTICE EXAMPLE':'LINK ASSESSMENT'
 const heading=document.createElement('strong');heading.textContent=title
 const p=document.createElement('p');p.textContent=a.warnings.join(' ')||a.reason
 panel.append(label,heading,p)
 if(a.report){const link=document.createElement('a');link.href=a.report;link.textContent='Read alert';link.rel='noreferrer';panel.append(link)}
 el.prepend(panel)
 words.textContent=practice?'Never send your MoMo PIN or one-time code.':'Verify the address independently before entering personal details.'
 caption.textContent='Local address check only. Redirects and live reputation unverified. Query parameters and fragments omitted.'
 if(el.closest('#breakdown'))$('linkInfo').textContent=title+'. '+a.reason
}
function linkMode(on){
 $('direct').hidden=!on;$('start').hidden=on;$('result').hidden=true;$('scan').hidden=true
 $('openLink').classList.toggle('on',on);$('backMsg').classList.toggle('on',!on)
 if(on)$('address').focus()
}
$('openLink').onclick=()=>linkMode(true)
$('backMsg').onclick=()=>linkMode(false)
let checksRun=0
const linkButton=$('addressForm').querySelector('button')
linkButton.type='submit'
$('addressForm').noValidate=true
$('address').oninput=()=>{$('breakdown').replaceChildren();$('linkInfo').textContent='';linkButton.textContent='Inspect link'}
$('addressForm').onsubmit=e=>{
 e.preventDefault()
 $('address').oninput()
 const address=$('address').value.trim()
 if(!drawURL(address,$('breakdown'))){
   $('linkInfo').textContent='Enter one web address first, or select the MoMo example below the box.'
   $('address').focus()
   return
 }
 const box=$('breakdown')
 const domain=box.querySelector('.domain b').textContent
 const sample=domain==='reward.example'&&box.querySelector('.sub b')?.textContent==='momo.'
 $('linkInfo').textContent='✓ Address inspected · Check '+(++checksRun)
 linkButton.textContent='Inspect again'
 const headline=document.createElement('h3')
 headline.textContent=sample?'MoMo example · Misleading name':'Website address breakdown'
 box.prepend(headline)
 if(sample)box.querySelector('.hostNote').textContent='“momo” is only a subdomain. The domain is reward.example. This is a fictional practice address, not an official MoMo site. A familiar name at the start does not identify the owner.'
 const reset=document.createElement('button')
 reset.textContent='Check another link'
 reset.onclick=()=>{$('address').value='';$('address').oninput();$('address').focus()}
 box.append(reset)
 box.tabIndex=-1
 box.focus({preventScroll:true})
 void 0
}
$('trylink').onclick=()=>{
 $('address').value='https://momo.reward.example/claim'
 $('address').oninput()
 $('linkInfo').textContent='Example loaded. Select Inspect link to see which part is the domain.'
 linkButton.focus({preventScroll:true})
}
function inspectFound(links,masked){
 const box=$('linkList');box.replaceChildren()
 for(const x of links)drawURL(x,box,masked)
 $('found').hidden=$('goLink').hidden=!box.children.length
 $('goLink').textContent='View link breakdown ↓'
}
$('goLink').onclick=()=>$('found').scrollIntoView({block:'start'})
const icon='<svg viewBox="0 0 48 54" aria-hidden="true"><path fill="#ffbf05" stroke="#ffec95" stroke-width="2" d="M24 2L45 10Q44 43 24 52Q4 43 3 10Z"/><path stroke="#382000" stroke-width="5" stroke-linecap="round" d="M24 15v13M24 36v.1"/></svg>'
const clip=document.createElement('button')
clip.type='button';clip.className='clip';clip.setAttribute('aria-label','Paste link')
clip.innerHTML='<svg viewBox="0 0 24 26" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 4H3V24H21V4H17"/><rect x="7" y="1" width="10" height="6" rx="2"/></svg>'
$('addressForm').prepend(clip)
clip.onclick=async()=>{try{const val=await navigator.clipboard.readText();if(!val||val.length>2048)throw Error();$('address').value=val;$('address').oninput()}catch{$('linkInfo').classList.remove('done');$('linkInfo').textContent='Paste directly into the address box.'}$('address').focus()}
function fitParts(el){
 if(!el.clientWidth)return
 el.classList.remove('compact')
 const items=Array.from(el.children)
 const small=el.clientWidth<465||items.reduce((n,t)=>n+t.getBoundingClientRect().width,0)>el.clientWidth-4||items.some(t=>t.scrollWidth>el.clientWidth||t.classList.contains('sub')&&!el.querySelector('.protocol')&&t.offsetWidth<t.lastElementChild.offsetWidth)
 el.classList.toggle('compact',small)
}
function playLink(el){
 let parent=el.closest('.inspector')
 parent.classList.remove('active');el.classList.remove('run')
 fitParts(el.querySelector('.parts'));void el.offsetWidth
 parent.classList.add('active');el.classList.add('run')
}
function decorate(container){
 for(const el of container.querySelectorAll('article')){
 const note=el.querySelector('.hostNote'),caption=document.createElement('p')
 caption.className='caption';caption.textContent=note.textContent
 const sub=el.querySelector('.sub')
 const words=document.createElement('span')
 words.textContent=sub?'The name at the start can be misleading.':'Verify this address independently.'
 assessment(el,note,words,caption);note.innerHTML=icon;note.append(words)
 const reset=container.querySelector(':scope > button')
 if(reset){reset.className='reset';reset.textContent='Check another';note.append(reset)}
 el.querySelectorAll('.part').forEach((p,i)=>p.style.setProperty('--delay',(0.1+i*.16)+'s'))
 el.append(caption)
 const replay=document.createElement('button');replay.className='replay';replay.textContent='↻  Replay breakdown';replay.onclick=()=>playLink(el);el.append(replay)
 playLink(el)
 }
}
const observer=new ResizeObserver(()=>scope.querySelectorAll('.parts').forEach(fitParts));observer.observe(scope.querySelector('.toolBody'))
const oldInput=$('address').oninput
$('address').oninput=()=>{$('linkInfo').classList.remove('done');oldInput()}
const oldSubmit=$('addressForm').onsubmit
$('addressForm').onsubmit=e=>{
 oldSubmit(e)
 const box=$('breakdown')
 if(!box.querySelector('article'))return
 $('linkInfo').classList.add('done');box.querySelector('h3')?.remove()
 decorate(box);if(e.isTrusted&&box.getBoundingClientRect().top>innerHeight-185)box.scrollIntoView({block:'start'})
}
const originalFound=inspectFound
inspectFound=(...args)=>{originalFound(...args);decorate($('linkList'))}
$('goLink').onclick=()=>{$('found').scrollIntoView({block:'start'});$('found').querySelectorAll('article').forEach(playLink)}

const sheet=$('sheet')
let lastText='',demo=true
function labelInk(text){$('inkText').textContent=text;$('ink').setAttribute('aria-label',text)}
function unstamp(){ if(!reading){generation++;busy(false);$('switch').hidden=false} 
 sheet.className='pending';labelInk('TO CHECK');$('reasonTag').textContent='Ready when you are'
 $('why').textContent='Check a message to see the result here.'
 $('result').hidden=true;$('deskRadar').hidden=true;$('sampleLabel').textContent='Message checker';demo=false
}
function imprint(){
 const {list,level}=inspect(msg.value)
 const key=list.find(x=>x.w>=4)||list.find(x=>x.w>0)
 sheet.className=level===2?'risk':''
 void sheet.offsetWidth;sheet.classList.add('impact')
 labelInk(['INCONCLUSIVE','CHECK FURTHER','LIKELY SCAM'][level])
 $('why').textContent=key?.name==='Asks for your PIN'&&/momo pin/i.test(msg.value)?'Requests your MoMo PIN':key?.name||(level?list[0]?.name:'')||'Too little evidence to decide'
 $('reasonTag').textContent='Reason'
 $('deskRadar').hidden=true
 lastText=msg.value
}
$('textTab').onclick=()=>msg.focus()
$('getHelp').onclick=()=>{$('help').open=true;$('help').scrollIntoView({block:'center'})}
const prevCount=count
count=()=>{prevCount();cancelExtras();unstamp()};msg.oninput=count
$('hide').onchange=unstamp
const prevShow=show
show=id=>{
 prevShow(id)
 if(id==='scan'||id==='result'){
  $('start').hidden=false;$('scan').hidden=true
  busy(id==='scan');reading=false
  if(id==='scan'){
   lastText=msg.value;sheet.className='reading';$('deskRadar').hidden=false
  }else if(msg.value!==lastText||reading){unstamp()}else{
   imprint()
   if(!demo&&sheet.getBoundingClientRect().bottom>innerHeight)sheet.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
 }
}
const oldMode=linkMode
linkMode=on=>{oldMode(on);if(!on&&!sheet.classList.contains('pending')&&!reading)$('result').hidden=false}


let task, seq=0
function cancelExtras(){
 seq++;task?.abort()
 $('aiText').value='';$('aiOK').checked=false;$('aiResult').textContent='';$('aiRun').disabled=false
 $('voiceFile').value='';$('extraInfo').textContent=''
}
$('aiBlock').hidden=!options.review
$('voiceLabel').hidden=!options.transcribe
$('reverse').hidden=!options.reverse
$('aiRun').onclick=async()=>{
 const text=$('aiText').value.trim()
 if(!$('aiOK').checked||!text){$('aiResult').textContent='Review your text and give permission first.';return}
 const n=++seq;task?.abort();task=new AbortController()
 $('aiRun').disabled=true;$('aiOK').checked=false;$('aiResult').textContent='Reviewing masked text…'
 try{
  const response=await options.review(text,task.signal)
  if(n===seq)$('aiResult').textContent=response
 }catch{if(n===seq)$('aiResult').textContent='Review unavailable. The local check still applies.'}
 finally{if(n===seq)$('aiRun').disabled=false}
}
$('aiText').oninput=()=>{$('aiOK').checked=false}
async function media(type,file){
 if(!file||!options[type])return
 if(file.size>8388608){$('extraInfo').textContent='Use a file under 8 MB.';return}
 if(!confirm('Share this file with '+options.provider+' for '+(type==='reverse'?'reverse image search':'transcription')+'? Remove private details first.'))return
 clearInput()
 const n=++seq;task=new AbortController();$('extraInfo').textContent='Working…'
 try{
  const response=await options[type](file,task.signal)
  if(n!==seq)return
  if(type==='transcribe'){msg.value=String(response).slice(0,6000);count();$('extraInfo').textContent='Review the transcript before checking.'}
  else $('extraInfo').textContent=String(response).slice(0,1200)
 }catch{if(n===seq)$('extraInfo').textContent='Service unavailable. Try text instead.'}
}
$('voiceFile').onchange=e=>media('transcribe',e.target.files[0])
$('reverseFile').onchange=e=>media('reverse',e.target.files[0])
$('aiProvider').textContent=options.provider||''
$('address').addEventListener('keydown',e=>{if(e.key==='Escape'){$('address').value='';$('address').oninput()}})
$('phoneMode').onclick=()=>{clearInput();linkMode(false);msg.placeholder='Enter the phone number with country code';msg.focus()}
$('textTab').addEventListener('click',()=>{msg.placeholder='Paste or type your message here…'})

msg.onfocus=()=>{if(demo)msg.select()};
if(options.demo){msg.value="You’ve won GHS 2,500! Send your MoMo PIN to claim."
prevCount();$('check').click()}else unstamp()


return ()=>{generation++;seq++;task?.abort();observer.disconnect();worker?.terminate()}
}
