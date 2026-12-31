export type Story = {
  id:string; number:number; title:string; category:string; content:string; emoji:string;
  created_at?:string; published_at?:string|null; is_published?:boolean; fresh?:boolean
}
const stamp=(x:Story)=> Date.parse(x.published_at ?? x.created_at ?? '') || 0
export function selectStories(rows:Story[],now:number) {
  const unique=new Map<string,Story>()
  for(const x of rows) {
    if(!x.id || x.is_published===false || ('content' in x && !x.content?.trim()) || !x.title?.trim() || stamp(x)>now) continue
    unique.set(x.id,{...x,fresh:stamp(x)>now-48*3600000})
  }
  const pool=[...unique.values()].sort((a,b)=>a.number-b.number||a.id.localeCompare(b.id))
  let seed=Math.floor(now/86400000)
  for(let i=pool.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const j=seed%(i+1)
    ;[pool[i],pool[j]]=[pool[j],pool[i]]
  }
  const out=pool.filter(x=>x.fresh).sort((a,b)=>stamp(b)-stamp(a)).slice(0,3)
  const topics=new Set(out.map(x=>x.category))
  const take=(x:Story)=>{out.push(x);topics.add(x.category)}
  let distinct=0
  for(const x of pool) if(distinct<4 && !topics.has(x.category)){take(x); distinct++}
  for(const older of [true,false]){
    let count=0
    while(out.length<10 && (!older||count<3)){
      const choices=pool.filter(x=>!out.includes(x)&&(!older||!x.fresh))
      const next=choices.find(x=>!topics.has(x.category))??choices[0]
      if(!next) break
      take(next); count++
    }
  }
  return out
}
export const topics=["Real-Life Scam Teardowns","Password & Account Fallacies","Smart Home & Physical Security","Travel & Public Space Safety","Identity & Data","Money & Banking Scams","Social Media & Romance Scams","Online Shopping & Marketplace Scams","Job & Investment Scams","Phishing & Fake Messages","Tech Support & Device Scams","AI-Powered Scams","Everyday Safety Habits"]
const ids:string[]=["d56ac9f6-c2c5-4d56-a891-93ab6eb4c623","e71435ec-fd02-41e9-b113-562759524217","06876688-2529-45f1-b83e-894dd000a5a5","9c8f28a5-b67a-4ca5-91e4-6f5ce6389846","3eb7a8da-4f7c-49e8-bab1-3cfc4ca286d8","6f1c9037-a08f-4532-9415-0195c6008acb","b8f226d9-8592-43a5-8355-3b89e8f3e491","bf621a68-6a72-44cb-9278-ed1318377bf2","1151c3e4-f4eb-44c5-8e9f-f0d602cd9b0e","1fc97fe4-3663-431a-a36b-c98427726803"]
const messages=['Incoming call…','Hi, is this Ama?','','Call now!','Please send it back!','Confirm payment','Verify now','','Parcel on hold','Is this you?']
// Optional local WebP basenames keyed by article UUID.
const custom: Record<string,string> = {}
export function art(x:Story){
  const n=ids.indexOf(x.id)
  const t=topics.indexOf(x.category)
  return {image:custom[x.id] ?? (n>=0?n:t>=0?t+10:23),message:n>=0?messages[n]:''}
}
