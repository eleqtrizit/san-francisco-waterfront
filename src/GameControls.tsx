import {useCallback,useEffect,useRef,useState,type PointerEvent as ReactPointerEvent} from 'react';

// On-screen controls for phones. They feed the same keyboard handlers that
// CityWorld already uses (WASD move, Q/E turn, F ferry, Enter talk; zoom, reset and
// pause already live in the toolbar) by dispatching key events at the scene element, so the
// renderer code stays untouched.
const scene=()=>document.querySelector<HTMLElement>('.world-scene');
const send=(type:'keydown'|'keyup',key:string)=>{
  const init={key,bubbles:true,cancelable:true};
  if(type==='keydown')scene()?.dispatchEvent(new KeyboardEvent('keydown',init));
  else window.dispatchEvent(new KeyboardEvent('keyup',init));
};
const tap=(key:string)=>{send('keydown',key);send('keyup',key);};

const RADIUS=52,DEAD=14,AXIS=.38;
const stickKeys=(dx:number,dy:number)=>{
  const dist=Math.hypot(dx,dy),keys=new Set<string>();
  if(dist<DEAD)return keys;
  const x=dx/dist,y=dy/dist;
  if(y<-AXIS)keys.add('w');else if(y>AXIS)keys.add('s');
  if(x<-AXIS)keys.add('a');else if(x>AXIS)keys.add('d');
  return keys;
};

function Stick(){
  const base=useRef<HTMLDivElement>(null);
  const held=useRef(new Set<string>());
  const [knob,setKnob]=useState({x:0,y:0});
  const apply=useCallback((next:Set<string>)=>{
    for(const k of held.current)if(!next.has(k))send('keyup',k);
    for(const k of next)if(!held.current.has(k))send('keydown',k);
    held.current=next;
  },[]);
  useEffect(()=>()=>apply(new Set()),[apply]);
  function move(e:ReactPointerEvent){
    const r=base.current!.getBoundingClientRect();
    let dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
    const d=Math.hypot(dx,dy);
    apply(stickKeys(dx,dy));
    if(d>RADIUS){dx*=RADIUS/d;dy*=RADIUS/d;}
    setKnob({x:dx,y:dy});
  }
  function end(e:ReactPointerEvent){
    if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
    apply(new Set());setKnob({x:0,y:0});
  }
  return <div className="game-stick" ref={base} role="group" aria-label="Move"
    onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);move(e);}}
    onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))move(e);}}
    onPointerUp={end} onPointerCancel={end} onLostPointerCapture={()=>{apply(new Set());setKnob({x:0,y:0});}}>
    <div className="game-stick-knob" style={{transform:`translate(${knob.x}px,${knob.y}px)`}}/>
  </div>;
}

function Hold({keyName,label,children}:{keyName:string;label:string;children:string}){
  const up=()=>send('keyup',keyName);
  return <button type="button" aria-label={label}
    onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);send('keydown',keyName);}}
    onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onContextMenu={e=>e.preventDefault()}>{children}</button>;
}
function Tap({keyName,label,children}:{keyName:string;label:string;children:string}){
  return <button type="button" aria-label={label} onClick={()=>tap(keyName)} onContextMenu={e=>e.preventDefault()}>{children}</button>;
}

function FullscreenButton(){
  const [on,setOn]=useState(!!document.fullscreenElement);
  useEffect(()=>{
    const change=()=>setOn(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange',change);
    return()=>document.removeEventListener('fullscreenchange',change);
  },[]);
  if(!document.fullscreenEnabled)return null;
  return <button type="button" aria-label={on?'Exit full screen':'Enter full screen'} aria-pressed={on}
    onClick={()=>{
      if(document.fullscreenElement)void document.exitFullscreen();
      else void document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{});
    }}>{on?'⤡':'⤢'}</button>;
}

export default function GameControls({ride}:{ride:boolean}){
  // Drive/streetcar rides use drag-to-look; the pad is for walking the waterfront.
  const forced=new URLSearchParams(location.search).has('touch');
  return <div className="game-controls" data-forced={forced} data-ride={ride}>
    <FullscreenButton/>
    {!ride&&<>
      <Stick/>
      <div className="game-turn"><Hold keyName="q" label="Turn left">↶</Hold><Hold keyName="e" label="Turn right">↷</Hold></div>
      <div className="game-actions">
                <Tap keyName="f" label="Find a ferry">⛴</Tap><Tap keyName="Enter" label="Talk to a passerby">💬</Tap>
      </div>
    </>}
  </div>;
}
