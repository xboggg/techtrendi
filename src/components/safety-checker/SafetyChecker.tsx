import {useEffect,useRef,useState,type ReactNode} from 'react'
import type {RecordMatch} from './engine'
import {mount} from './mount.js'
import markup from './view.html?raw'
import css from './checker.css?inline'
import paper from './Torn-Paper.webp'
import stamp from './Walnut-Stamp.webp'

type Extras={
  provider:string
  review?:(text:string,signal:AbortSignal)=>Promise<string>
  transcribe?:(audio:File,signal:AbortSignal)=>Promise<string>
  reverse?:(image:File,signal:AbortSignal)=>Promise<string>
}
type Props={fallback:ReactNode,feed?:readonly RecordMatch[],extras?:Extras}

// Keep feed and extras references stable. Server render and failure both use the legacy widget.
export default function SafetyChecker({fallback,feed,extras}:Props){
 const host=useRef<HTMLDivElement>(null)
 const [ready,setReady]=useState(false)
 useEffect(()=>{
  const el=host.current
  if(!el||!el.attachShadow||!window.ResizeObserver)return
  const root=el.shadowRoot||el.attachShadow({mode:'open'})
  const observer=new MutationObserver(sync)
  function sync(){root.querySelector('.surface')?.classList.toggle('dark',!!el?.closest('.dark'))}
  let destroy:(()=>void)|undefined
  try{
    const style=document.createElement('style')
    style.textContent=css
    const template=document.createElement('template')
    // Trusted markup from the package only. Render all user data with textContent.
    template.innerHTML=markup
    root.replaceChildren(style,template.content.cloneNode(true))
    ;(root.getElementById('paper') as HTMLImageElement).src=paper
    ;(root.getElementById('walnut') as HTMLImageElement).src=stamp
    sync()
    for(let p:HTMLElement|null=el;p;p=p.parentElement)observer.observe(p,{attributes:true,attributeFilter:['class']})
    destroy=mount(root,{...extras,feed,demo:false})
    setReady(true)
  }catch{
    observer.disconnect()
    root.replaceChildren()
    setReady(false)
  }
  return ()=>{observer.disconnect();destroy?.();root.replaceChildren()}
 },[feed,extras])
 return <><div ref={host} hidden={!ready}/>{!ready&&fallback}</>
}

