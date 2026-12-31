import {useState,useEffect,useRef} from 'react'
import {ChevronLeft,ChevronRight,Pause,Play,MessageCircle,ArrowRight} from 'lucide-react'
import {useReducedMotion} from 'framer-motion'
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
  const root=useRef<HTMLDivElement>(null)
  const [index,setIndex]=useState(0)
  const [visible,setVisible]=useState(false)
  // Cards per view once the section is close to the screen; 0 = load no pictures yet.
  const [near,setNear]=useState(0)
  const seen=useRef(new Set<string>())
  const [hover,setHover]=useState(false)
  const [focused,setFocused]=useState(false)
  const reduced=useReducedMotion()
  const [paused,setPaused]=useState<boolean|null>(null)
  const stopped=paused??!!reduced
  const running=visible&&!open&&!hover&&!focused&&!stopped&&posts.length>1
  const touch=useRef<[number,number]|undefined>(undefined)
  const blockClick=useRef(0)
  const refocus=useRef(false)
  const move=(step:number)=>setIndex(i=>i+step)
  useEffect(()=>{
    const el=root.current!
    let inside=false
    const update=()=>setVisible(inside&&!document.hidden)
    const io=new IntersectionObserver(list=>{inside=list[list.length-1].isIntersecting;update()})
    io.observe(el)
    const loader=new IntersectionObserver(list=>{
      if(list.some(x=>x.isIntersecting))setNear(el.clientWidth>=1030?3:el.clientWidth>=680?2:1)
    },{rootMargin:'900px 0px'})
    loader.observe(el)
    const size=new ResizeObserver(()=>setNear(v=>v&&(el.clientWidth>=1030?3:el.clientWidth>=680?2:1)))
    size.observe(el)
    document.addEventListener('visibilitychange',update)
    return ()=>{io.disconnect();loader.disconnect();size.disconnect();document.removeEventListener('visibilitychange',update)}
  },[])
  useEffect(()=>{setIndex(0)},[posts])
  // The focused card slides away on an arrow key, so focus follows to the new first card.
  useEffect(()=>{
    if(!refocus.current)return
    refocus.current=false
    root.current?.querySelector<HTMLElement>('[data-slot="0"]')?.focus()
  },[index])
  const n=posts.length
  const pos=((index%n)+n)%n
  return <div ref={root} className="ttAware" role="region" aria-label="Cyber awareness stories"
    aria-roledescription="carousel" data-run={running} onKeyDown={e=>{
      if(open)return // the reader has its own arrow keys
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();refocus.current=!!(e.target as HTMLElement).closest('.ttWindow');move(e.key==='ArrowRight'?1:-1)}
    }}>
    <div className="ttWindow" onMouseEnter={()=>{if(matchMedia('(hover:hover)').matches)setHover(true)}} onMouseLeave={()=>setHover(false)}
      onFocus={e=>setFocused(e.target.matches(':focus-visible'))} onBlur={()=>setFocused(false)}
      onTouchStart={e=>{touch.current=[e.touches[0].clientX,e.touches[0].clientY];setHover(true)}}
      onTouchCancel={()=>{touch.current=undefined;setHover(false)}}
      onTouchEnd={e=>{
        setHover(false)
        if(!touch.current)return
        const dx=e.changedTouches[0].clientX-touch.current[0],dy=e.changedTouches[0].clientY-touch.current[1]
        touch.current=undefined
        if(Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)){blockClick.current=Date.now()+320;move(dx<0?1:-1)}
      }}>
      {posts.map((post,i)=>{
        const offset=(i-pos+n)%n
        const slot=offset===n-1&&n>3?-1:offset
        const a=art(post)
        if(near&&slot<=near)seen.current.add(post.id)
        return <button type="button" className="ttStory" key={post.id} data-slot={slot}
          style={{'--slot':slot} as React.CSSProperties} aria-label={post.title}
          onClick={e=>{if(!e.detail||Date.now()>blockClick.current)onOpen(post)}}>
          {near>0&&seen.current.has(post.id)&&<img alt="" decoding="async" width={620} height={410} src={'/awareness/'+a.image+'.webp'}
            onError={e=>{if(!e.currentTarget.src.endsWith('/23.webp'))e.currentTarget.src='/awareness/23.webp'}}/>}
          <span className="ttCopy">{post.fresh&&<small>NEW</small>}<strong>{post.title}</strong><b>Read <ArrowRight size={17}/></b></span>
          {!slot&&a.message&&<span key={index} className="ttToast" aria-hidden="true"><MessageCircle size={15} fill="#10ac67" color="#10ac67"/>{a.message}</span>}
        </button>
      })}
    </div>
    {n>1&&<div className="ttControls">
      <button type="button" aria-label="Previous article" onClick={()=>move(-1)}><ChevronLeft/></button>
      <span className="ttMeter"><i key={index+':'+posts[pos].id} onAnimationEnd={e=>{if(e.animationName==='ttClock')move(1)}}/></span>
      <button type="button" aria-label={stopped?'Play carousel':'Pause carousel'} onClick={()=>setPaused(!stopped)}>{stopped?<Play/>:<Pause/>}</button>
      <button type="button" aria-label="Next article" onClick={()=>move(1)}><ChevronRight/></button>
    </div>}
  </div>
}
