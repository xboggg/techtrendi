import {useState,useEffect,useRef} from 'react'
import {MessageCircle,ArrowRight} from 'lucide-react'
import {CarouselControls,useCarousel} from '@/components/controls/Carousel'
import type {SupabaseClient} from '@supabase/supabase-js'
import {supabase} from '@/integrations/supabase/client'
import {art,selectStories,type Story} from './awarenessFeed'
import './awareness.css'

// The generated site types currently omit this existing table.
type FeedSchema={ public:{ Tables:{ cyber_awareness_posts:{
  Row: Omit<Story,'fresh'> & {is_published:boolean}
  Insert:never; Update:never; Relationships:[]
} }; Views:Record<never,never>; Functions:Record<never,never> } }
const client=supabase as unknown as SupabaseClient<FeedSchema>
const MINUTE=60000
async function readFeed(){
  // published_at is set by the database when an article is published; older rows fall back to created_at.
  const fields='id,number,title,category,emoji,created_at,published_at'
  const read=(start:number)=>client.from('cyber_awareness_posts')
    .select(fields).eq('is_published',true).order('number').order('id').range(start,start+499)
  const rows:Story[]=[]
  for(;;){
    const result=await read(rows.length)
    if(result.error) throw result.error
    const page=result.data as unknown as Story[]
    rows.push(...page)
    if(page.length<500) break
  }
  const selected=selectStories(rows,Date.now())
  if(!selected.length)return []
  const {data,error}=await client.from('cyber_awareness_posts').select('id,content')
    .eq('is_published',true).in('id',selected.map(x=>x.id))
  if(error) throw error
  return selected.map(x=>({...x,content:data.find(y=>y.id===x.id)?.content||''})).filter(x=>x.content.trim())
}

export function useAwareness(initial:Story[],enabled:boolean,open:boolean){
  const [stories,setStories]=useState(initial)
  const last=useRef(0)
  useEffect(()=>{
    if(!enabled||open)return
    let disposed=false,busy=false
    async function refresh(minAge:number){
      if(disposed||busy||document.hidden||Date.now()-last.current<minAge)return
      busy=true
      try{
        const next=await readFeed()
        last.current=Date.now()
        if(!disposed)setStories(old=>JSON.stringify(old)===JSON.stringify(next)?old:next)
      }catch{ /* retain last successful results on a connection failure */ }
      finally{busy=false}
    }
    // Closing the reader or flicking between tabs must not download the list again.
    const onReturn=()=>refresh(MINUTE)
    onReturn()
    const timer=setInterval(()=>refresh(0),5*MINUTE)
    document.addEventListener('visibilitychange',onReturn)
    return ()=>{disposed=true;clearInterval(timer);document.removeEventListener('visibilitychange',onReturn)}
  },[enabled,open])
  return stories
}

export function Awareness({posts,onOpen,open}:{posts:Story[];onOpen:(x:Story)=>void;open:boolean}){
  const carousel=useCarousel({ids:posts.map(x=>x.id),dwell:8000,glide:550,open})
  const {n,pos,index,rootProps,viewProps}=carousel
  const root=rootProps.ref
  // Cards per view once the section is close to the screen; 0 = load no pictures yet.
  const [near,setNear]=useState(0)
  const seen=useRef(new Set<string>())
  useEffect(()=>{
    const el=root.current!
    const loader=new IntersectionObserver(list=>{
      if(list.some(x=>x.isIntersecting))setNear(el.clientWidth>=1030?3:el.clientWidth>=680?2:1)
    },{rootMargin:'900px 0px'})
    loader.observe(el)
    const size=new ResizeObserver(()=>setNear(v=>v&&(el.clientWidth>=1030?3:el.clientWidth>=680?2:1)))
    size.observe(el)
    return ()=>{loader.disconnect();size.disconnect()}
  },[root])
  return <div {...rootProps} className="ttAware" aria-label="Cyber awareness stories">
    <div className="ttWindow" {...viewProps}>
      {posts.map((post,i)=>{
        const offset=(i-pos+n)%n
        const slot=offset===n-1&&n>3?-1:offset
        const a=art(post)
        if(near&&slot<=near)seen.current.add(post.id)
        return <button type="button" className="ttStory" key={post.id} data-slot={slot}
          style={{'--slot':slot} as React.CSSProperties}
          onClick={e=>{if(carousel.tapped(e))onOpen(post)}}>
          {near>0&&seen.current.has(post.id)&&<img alt="" decoding="async" width={620} height={410} src={'/awareness/'+a.image+'.webp'}
            onError={e=>{if(!e.currentTarget.src.endsWith('/23.webp'))e.currentTarget.src='/awareness/23.webp'}}/>}
          <span className="ttCopy">{post.fresh&&<small>NEW</small>}<strong>{post.title}</strong><b>Read <ArrowRight size={17} aria-hidden="true"/></b></span>
          {!slot&&a.message&&<span key={index} className="ttToast" aria-hidden="true"><MessageCircle size={15} fill="#10ac67" color="#10ac67"/>{a.message}</span>}
        </button>
      })}
    </div>
    <CarouselControls carousel={carousel} skin="tk-safety"/>
  </div>
}
