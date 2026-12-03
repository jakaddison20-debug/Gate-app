import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { createClient } from '@supabase/supabase-js';
import { Analytics } from "@vercel/analytics/react";
// ---- Signal: is Rivl reaching its servers? (drives the "No signal" pill) ----
var NET={ok:true,subs:new Set(),lastTap:0,saved:0};
function setNetOk(ok){
  if(ok){const n=Date.now();if(n-NET.saved>30000){NET.saved=n;try{localStorage.setItem('rivl_last_online',String(n));}catch(e){}}}
  if(NET.ok===ok)return;NET.ok=ok;NET.subs.forEach(f=>f(ok));
  if(ok)try{window.dispatchEvent(new Event('online'));}catch(e){} // existing listeners refresh stages/leaderboards and upload saved runs
}
function netFetch(input,init){
  const method=String((init&&init.method)||(input&&input.method)||'GET').toUpperCase();
  return fetch(input,init).then(r=>{setNetOk(!r.headers.get('x-rivl-offline'));return r;},err=>{
    if(!(init&&init.signal&&init.signal.aborted)){
      setNetOk(false);
      if(method!=='GET'&&method!=='HEAD'&&Date.now()-NET.lastTap<4000)try{window.dispatchEvent(new Event('rivl-need-signal'));}catch(e){}
    }
    throw err;
  });
}
if(typeof window!=='undefined'){
  window.addEventListener('pointerdown',()=>{NET.lastTap=Date.now();},true);
  window.addEventListener('offline',()=>setNetOk(false));
}
function useNet(){const [ok,setOk]=useState(NET.ok);useEffect(()=>{const f=v=>setOk(v);NET.subs.add(f);setOk(NET.ok);return()=>{NET.subs.delete(f);};},[]);return ok;}
function savedAtText(){try{const t=Number(localStorage.getItem('rivl_last_online'));if(!t)return "";return new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});}catch(e){return "";}}
// logged-in user kept on the phone, so Rivl still opens when the sign-in can't be refreshed with no signal
function storedAuthUser(){try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&/^sb-.*-auth-token$/.test(k)){const v=JSON.parse(localStorage.getItem(k));const u=v&&(v.user||(v.currentSession&&v.currentSession.user));if(u)return u;}}}catch(e){}return null;}
function NetStatus({tab}){
  const ok=useNet();
  const [back,setBack]=useState(false);
  const [need,setNeed]=useState(false);
  const was=useRef(ok),needT=useRef(null);
  useEffect(()=>{if(ok&&!was.current){setBack(true);const t=setTimeout(()=>setBack(false),3000);was.current=ok;return()=>clearTimeout(t);}was.current=ok;},[ok]);
  useEffect(()=>{const f=()=>{setNeed(true);clearTimeout(needT.current);needT.current=setTimeout(()=>setNeed(false),3500);};window.addEventListener('rivl-need-signal',f);return()=>{window.removeEventListener('rivl-need-signal',f);clearTimeout(needT.current);};},[]);
  useEffect(()=>{ // while there's no signal, check every 15 s if it's back
    if(ok)return;
    const ping=()=>fetch(import.meta.env.VITE_SUPABASE_URL+'/auth/v1/health',{headers:{apikey:import.meta.env.VITE_SUPABASE_ANON_KEY}}).then(()=>setNetOk(true)).catch(()=>{});
    const iv=setInterval(ping,15000);return()=>clearInterval(iv);
  },[ok]);
  const offIc=<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 2l20 20"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M2 8.8a15 15 0 0 1 4.2-2.6"/><path d="M10.7 5.1A15 15 0 0 1 22 8.8"/><path d="M5 12.6a10 10 0 0 1 5.2-2.7"/><path d="M15.4 10.5A10 10 0 0 1 19 12.6"/><circle cx="12" cy="20" r="1"/></svg>;
  const tick=<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10"/></svg>;
  return(<>
    {(!ok||back)&&<div style={{position:"fixed",left:"50%",transform:"translateX(-50%)",bottom:"calc(env(safe-area-inset-bottom, 0px) + 88px)",zIndex:55,display:"inline-flex",alignItems:"center",gap:7,background:back?"#F0FDF4":"rgba(255,255,255,0.96)",border:`1.5px solid ${back?"#BBF7D0":"#E2E2DE"}`,borderRadius:999,padding:"7px 13px",fontSize:12.5,fontWeight:700,color:back?"#15803D":C.text,boxShadow:"0 4px 14px rgba(0,0,0,0.12)",whiteSpace:"nowrap",pointerEvents:"none"}}>
      {back?<>{tick}Back online <span style={{fontWeight:500,color:"#15803D"}}>· everything updated</span></>:<>{offIc}No signal <span style={{fontWeight:500,color:C.muted}}>· using what's saved on your phone</span></>}
    </div>}
    {!ok&&tab==="map"&&<div style={{position:"fixed",left:"50%",transform:"translateX(-50%)",top:"calc(env(safe-area-inset-top, 0px) + 64px)",zIndex:55,background:"rgba(255,255,255,0.92)",border:`1px solid ${C.border}`,borderRadius:12,padding:"8px 12px",fontSize:12,color:"#4A4A4A",boxShadow:"0 2px 8px rgba(0,0,0,0.08)",whiteSpace:"nowrap",pointerEvents:"none"}}>The map needs signal · your stages still show</div>}
    {need&&<div style={{position:"fixed",left:14,right:14,bottom:"calc(env(safe-area-inset-bottom, 0px) + 132px)",zIndex:9600,background:"#1A1A1A",color:"#fff",borderRadius:16,padding:"12px 14px",display:"flex",gap:12,alignItems:"center",boxShadow:"0 8px 28px rgba(0,0,0,0.3)",pointerEvents:"none"}}>
      <div style={{width:34,height:34,borderRadius:10,background:"rgba(255,255,255,0.12)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{offIc}</div>
      <div><div style={{fontSize:14,fontWeight:700}}>You need signal for that</div><div style={{fontSize:12.5,color:"rgba(255,255,255,0.7)"}}>Try again when you're back online. Racing still works.</div></div>
    </div>}
  </>);
}
const supabase=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY,{global:{fetch:netFetch}});

const DEFAULT_CENTER={lat:53.4919264,lng:-0.3294266};

const FAT_GATE_RADIUS=10;
const FINISH_GATE_RADIUS=30;
const START_NEAR_M=40;
const START_ARM_MIN_M=20;
const FEED_TYPES=['stage_record','personal_best','course_finish','stage_created','course_created','day_recap','h2h_result'];

function haversine(a,b){const R=6371000,dLat=((b.lat-a.lat)*Math.PI)/180,dLng=((b.lng-a.lng)*Math.PI)/180,s=Math.sin(dLat/2)**2+Math.cos((a.lat*Math.PI)/180)*Math.cos((b.lat*Math.PI)/180)*Math.sin(dLng/2)**2;return R*2*Math.atan2(Math.sqrt(s),Math.sqrt(1-s));}
function metersOffset(from,to){const latRad=from.lat*Math.PI/180;return{x:(to.lng-from.lng)*111320*Math.cos(latRad),y:(to.lat-from.lat)*110540};}
function segmentCrossesGate(prevPos,currPos,gate,radius){if(!prevPos)return false;const a=metersOffset(gate,prevPos);const b=metersOffset(gate,currPos);const dx=b.x-a.x,dy=b.y-a.y;const lenSq=dx*dx+dy*dy;let t=lenSq===0?0:-(a.x*dx+a.y*dy)/lenSq;t=Math.max(0,Math.min(1,t));const cx=a.x+t*dx,cy=a.y+t*dy;return Math.sqrt(cx*cx+cy*cy)<=radius;}
function gateCrossT(prevPos,currPos,gate){const a=metersOffset(gate,prevPos);const b=metersOffset(gate,currPos);const dx=b.x-a.x,dy=b.y-a.y;const lenSq=dx*dx+dy*dy;let t=lenSq===0?0:-(a.x*dx+a.y*dy)/lenSq;return Math.max(0,Math.min(1,t));}
const GATE_FIT_M=35;        // use GPS fixes within 35 m either side of the gate
const GATE_AFTER_FIXES=1;   // decide at the first fix past the gate
const FINISH_NEAR_M=40;     // safety net: came within 60 m of the finish pin...
const FINISH_LEAVE_M=25;    // ...then got 25 m further away than the closest point...
const FINISH_END_M=90;      // ...while in the last 90 m of the stage line...
const FINISH_MIN_MS=10000;  // ...and at least 10 s after the start
const HAND_NEAR_M=60;       // "Finish here" button: you got within 60 m of the finish pin while riding...
const HAND_CP_R=35;         // ...and passed 9 of the 10 checkpoints along the stage line, in order
const GATE_MOVING_MS=2;     // ignore fixes slower than 2 m/s (standing waiting at the start)
const START_FIT_M=20;       // shorter window at the start, where you're still speeding up
const START_GATE_RADIUS=20; // start gate detection radius (timing no longer depends on it)
const GPS_MAX_ACC_M=50;    // ignore fixes the phone says are worse than 50 m (guesses from wifi/phone masts)
const FINISH_STOP_M=15;     // stopped within 15 m of the finish pin at the end of the stage...
const FINISH_STOP_MS=3000;  // ...for 3 s = you've finished (phones often send no GPS at all while you stand still)
const GPS_ROUGH_ACC_M=80;  // rough fixes (50-80 m) still count for the finish safety net when good GPS has dropped out
const GPS_MAX_SPEED_MS=30; // ignore jumps faster than 30 m/s (67 mph)...
const GPS_MAX_REJECTS=3;   // ...unless it keeps happening, then trust the new position
function segClosest(prevPos,currPos,gate){
  if(!prevPos)return{d:haversine(currPos,gate),ts:currPos.ts};
  const t=gateCrossT(prevPos,currPos,gate);
  const a=metersOffset(gate,prevPos),b=metersOffset(gate,currPos);
  return{d:Math.hypot(a.x+t*(b.x-a.x),a.y+t*(b.y-a.y)),ts:prevPos.ts+t*(currPos.ts-prevPos.ts)};
}
function unitVec(from,to){const o=metersOffset(from,to),L=Math.hypot(o.x,o.y);return L>3?{x:o.x/L,y:o.y/L}:null;}
// direction the trail runs through the gate, from the stage line (null if no line)
function lineDirAt(line,gate){
  if(!line||line.length<2)return null;
  let k=0,bd=Infinity;line.forEach((p,i)=>{const d=haversine(p,gate);if(d<bd){bd=d;k=i;}});
  let a=k,b=k;
  while(a>0&&haversine(line[a],line[k])<10)a--;
  while(b<line.length-1&&haversine(line[b],line[k])<10)b++;
  return unitVec(line[a],line[b]);
}
// metres of stage line left after the point nearest pos (null if no line)
// 10 checkpoints along the stage line (5%, 15% ... 95%), used by the "Finish here" button
function stageCheckpoints(line){
  if(!line||line.length<2)return null;
  const cum=[0];for(let i=1;i<line.length;i++)cum.push(cum[i-1]+haversine(line[i-1],line[i]));
  const L=cum[cum.length-1];if(L<50)return null;
  const cps=[];let j=0;
  for(let n=0;n<10;n++){const want=L*(0.05+n*0.1);while(j<line.length-2&&cum[j+1]<want)j++;const f=Math.min(1,Math.max(0,(want-cum[j])/Math.max(0.01,cum[j+1]-cum[j])));cps.push({lat:line[j].lat+(line[j+1].lat-line[j].lat)*f,lng:line[j].lng+(line[j+1].lng-line[j].lng)*f});}
  return cps;
}
// Stage guide: live mini map on the race screen + "Off the stage" alert
const GUIDE_OFF_M=30;      // more than 30 m from the stage line...
const GUIDE_OFF_MS=3000;   // ...for 3 s = off the stage
const GUIDE_BACK_M=20;     // back within 20 m = back on
const GUIDE_REPEAT_MS=10000; // repeat the alert every 10 s while off
// closest point on the stage line; prefers the part of the line near where you were last (so hairpins don't jump ahead)
function stageLineNear(line,pos,prevAlong){
  if(!line||line.length<2)return null;
  const kx=111320*Math.cos(pos.lat*Math.PI/180),ky=110540;
  const segs=[];let acc=0;
  for(let i=0;i<line.length-1;i++){
    const a=line[i],b=line[i+1];
    const ax=(a.lng-pos.lng)*kx,ay=(a.lat-pos.lat)*ky,bx=(b.lng-pos.lng)*kx,by=(b.lat-pos.lat)*ky;
    const dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy,len=Math.sqrt(l2);
    const t=l2?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l2)):0;
    const x=ax+t*dx,y=ay+t*dy;
    segs.push({d:Math.sqrt(x*x+y*y),along:acc+len*t,t,pt:{lat:a.lat+(b.lat-a.lat)*t,lng:a.lng+(b.lng-a.lng)*t}});
    acc+=len;
  }
  const bestD=Math.min(...segs.map(s=>s.d));
  const best=segs.find(s=>s.d===bestD);const cand=segs.filter(s=>s===best||(s.d<=bestD+10&&s.t>0&&s.t<1)); // only real crossings of another part of the line (hairpins), not the ends of the next bit of line
  const pick=prevAlong==null?cand.reduce((p,s)=>s.d<p.d?s:p):cand.reduce((p,s)=>Math.abs(s.along-prevAlong)<Math.abs(p.along-prevAlong)?s:p);
  return{...pick,total:acc};
}
function stageLineSlice(line,along){
  const out=[[line[0].lng,line[0].lat]];let acc=0;
  for(let i=1;i<line.length;i++){
    const seg=haversine(line[i-1],line[i]);
    if(acc+seg>=along){const f=seg?(along-acc)/seg:0;out.push([line[i-1].lng+(line[i].lng-line[i-1].lng)*f,line[i-1].lat+(line[i].lat-line[i-1].lat)*f]);return out;}
    acc+=seg;out.push([line[i].lng,line[i].lat]);
  }
  return out;
}
let guideCtx=null;
function unlockGuideAudio(){ // call from a tap (Arm Start Gate) so iPhone lets the alert play later
  try{if(!guideCtx)guideCtx=new(window.AudioContext||window.webkitAudioContext)();if(guideCtx.state==="suspended")guideCtx.resume();const o=guideCtx.createOscillator(),g=guideCtx.createGain();g.gain.value=0.0001;o.connect(g);g.connect(guideCtx.destination);o.start();o.stop(guideCtx.currentTime+0.05);}catch(e){}
  try{if(window.speechSynthesis){const u=new SpeechSynthesisUtterance(" ");u.volume=0;window.speechSynthesis.speak(u);}}catch(e){}
}
function guideTone(f,ms,at){
  try{if(!guideCtx)guideCtx=new(window.AudioContext||window.webkitAudioContext)();if(guideCtx.state==="suspended")guideCtx.resume();
    const t=guideCtx.currentTime+(at||0),o=guideCtx.createOscillator(),g=guideCtx.createGain();o.type="sine";o.frequency.value=f;
    g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.35,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+ms/1000);
    o.connect(g);g.connect(guideCtx.destination);o.start(t);o.stop(t+ms/1000+0.02);}catch(e){}
}
function guideSay(text){try{if(!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(text);u.lang="en-GB";u.rate=1.05;window.speechSynthesis.cancel();window.speechSynthesis.speak(u);}catch(e){}}
function guideOffAlert(){guideTone(440,160);guideTone(440,160,0.24);setTimeout(()=>guideSay("Off the stage"),520);}
function guideBackAlert(){guideTone(1320,180);}
function RaceGuideMap({stage,guide,ghostMeta}){
  const box=useRef(null),map=useRef(null),mk=useRef({}),ready=useRef(false),gRef=useRef(guide);
  gRef.current=guide;
  const line=stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish];
  const total=useMemo(()=>{let t=0;for(let i=1;i<line.length;i++)t+=haversine(line[i-1],line[i]);return t;},[stage.id]);
  const none={type:'FeatureCollection',features:[]};
  const draw=()=>{
    const m=map.current,g=gRef.current,M=mk.current;if(!ready.current||!m||!M.me)return;
    if(!g||!g.pos){M.me.getElement().style.display="none";return;}
    M.me.setLngLat([g.pos.lng,g.pos.lat]);M.me.getElement().style.display="block";
    if(M.ghost){if(g.ghost&&g.ghost.pos){M.ghost.setLngLat([g.ghost.pos.lng,g.ghost.pos.lat]);M.ghost.getElement().style.display="flex";}else M.ghost.getElement().style.display="none";}
    if(m.getSource('g-done'))m.getSource('g-done').setData(g.along>1?{type:'Feature',geometry:{type:'LineString',coordinates:stageLineSlice(line,g.along)}}:none);
    if(g.off){M.leave.setLngLat([g.off.at.lng,g.off.at.lat]);M.leave.getElement().style.display="block";if(m.getSource('g-off'))m.getSource('g-off').setData({type:'Feature',geometry:{type:'LineString',coordinates:[[g.pos.lng,g.pos.lat],[g.off.at.lng,g.off.at.lat]]}});}
    else{M.leave.getElement().style.display="none";if(m.getSource('g-off'))m.getSource('g-off').setData(none);}
    if(total>1500)m.easeTo({center:[g.pos.lng,g.pos.lat],zoom:16,duration:800}); // long stages: follow you
  };
  useEffect(()=>{
    const token=import.meta.env.VITE_MAPBOX_TOKEN;if(!token)return;let dead=false;
    import('https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js').then(()=>{
      if(dead||!box.current)return;
      const mb=window.mapboxgl;mb.accessToken=token;
      const m=new mb.Map({container:box.current,style:'mapbox://styles/mapbox/outdoors-v12',center:[stage.start.lng,stage.start.lat],zoom:15,interactive:false,attributionControl:false});
      map.current=m;
      const dot=css=>{const el=document.createElement('div');el.style.cssText=css;return el;};
      m.on('load',()=>{
        const ll=line.map(c=>[c.lng,c.lat]),col=courseDiffColor(stage);
        m.addSource('g-line',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:ll}}});
        m.addLayer({id:'g-case',type:'line',source:'g-line',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':9}});
        m.addLayer({id:'g-line',type:'line',source:'g-line',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':col,'line-width':5}});
        m.addSource('g-done',{type:'geojson',data:none});
        m.addLayer({id:'g-done',type:'line',source:'g-done',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':5,'line-opacity':0.55}});
        m.addSource('g-off',{type:'geojson',data:none});
        m.addLayer({id:'g-off',type:'line',source:'g-off',paint:{'line-color':'#DC2626','line-width':2,'line-dasharray':[2,2]}});
        mk.current.start=new mb.Marker({element:dot(`width:16px;height:16px;border-radius:50%;background:${col};border:3px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.3);`)}).setLngLat(ll[0]).addTo(m);
        mk.current.finish=new mb.Marker({element:dot('width:16px;height:16px;border-radius:50%;background:#fff;border:3px solid #1A1A1A;box-shadow:0 1px 3px rgba(0,0,0,0.3);')}).setLngLat(ll[ll.length-1]).addTo(m);
        mk.current.leave=new mb.Marker({element:dot('width:18px;height:18px;border-radius:50%;border:3px solid #DC2626;background:rgba(255,255,255,0.6);display:none;')}).setLngLat(ll[0]).addTo(m);
        if(ghostMeta){const L=GHOST_LOOK[ghostMeta.kind]||GHOST_LOOK.riv;const el=dot(`width:24px;height:24px;border-radius:50%;background:${ghostMeta.kind==="goal"?"#fff":L.col};border:3px solid ${L.ring};opacity:0.85;display:none;color:#fff;font:800 9px Inter,sans-serif;align-items:center;justify-content:center;box-shadow:0 1px 4px rgba(0,0,0,0.3);`);el.textContent=ghostMeta.kind==="goal"?"":(ghostMeta.ini||"");if(ghostMeta.kind==="goal")el.innerHTML='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" stroke-width="2.6"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></svg>';mk.current.ghost=new mb.Marker({element:el}).setLngLat(ll[0]).addTo(m);}
        mk.current.me=new mb.Marker({element:dot('width:18px;height:18px;border-radius:50%;background:#2563EB;border:3.5px solid #fff;box-shadow:0 0 0 12px rgba(37,99,235,0.18);display:none;')}).setLngLat(ll[0]).addTo(m);
        const lats=line.map(c=>c.lat),lngs=line.map(c=>c.lng);
        m.fitBounds([[Math.min(...lngs),Math.min(...lats)],[Math.max(...lngs),Math.max(...lats)]],{padding:{top:52,bottom:24,left:28,right:28},duration:0});
        ready.current=true;draw();
      });
    });
    return()=>{dead=true;ready.current=false;mk.current={};if(map.current){map.current.remove();map.current=null;}};
  },[stage.id]);
  useEffect(()=>{draw();},[guide]);
  const off=guide&&guide.off,back=guide&&guide.back&&!off;
  const ic=d=><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
  const banner=(bg,icon,t,s)=><div style={{position:"absolute",left:10,right:10,top:10,display:"flex",alignItems:"center",gap:10,background:bg,color:"#fff",borderRadius:14,padding:"10px 12px",boxShadow:"0 4px 14px rgba(0,0,0,0.25)"}}><div style={{width:32,height:32,borderRadius:10,background:"rgba(255,255,255,0.18)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{icon}</div><div style={{minWidth:0}}><div style={{fontSize:14,fontWeight:800}}>{t}</div><div style={{fontSize:12,opacity:0.85,marginTop:1}}>{s}</div></div></div>;
  const toGo=guide&&guide.rem!=null?formatDist(Math.max(10,Math.round(guide.rem/10)*10)):null;
  return(<>
    <div style={{position:"relative",margin:"0 16px",height:"min(250px, 30vh)",borderRadius:18,overflow:"hidden",border:`2px solid ${off?"#F87171":"rgba(255,255,255,0.12)"}`,background:C.mapBase,flexShrink:0}}>
      <link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet"/>
      <div ref={box} style={{width:"100%",height:"100%"}}/>
      {ghostMeta&&!off&&!back&&<div style={{position:"absolute",top:10,right:10,display:"inline-flex",alignItems:"center",gap:6,background:"rgba(255,255,255,0.94)",color:C.text,borderRadius:999,padding:"4px 10px 4px 4px",fontSize:12,fontWeight:700,boxShadow:"0 2px 8px rgba(0,0,0,0.18)",maxWidth:"55%"}}><span style={{width:22,height:22,borderRadius:"50%",background:ghostMeta.kind==="goal"?"#fff":(GHOST_LOOK[ghostMeta.kind]||GHOST_LOOK.riv).col,boxShadow:`0 0 0 2px ${(GHOST_LOOK[ghostMeta.kind]||GHOST_LOOK.riv).ring}`,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:8.5,fontWeight:800,flexShrink:0}}>{ghostMeta.kind==="goal"?<TargetIcon size={15}/>:ghostMeta.ini}</span><span style={{whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{ghostMeta.who} · {formatTime(ghostMeta.ms)}</span></div>}
      {off?banner("#DC2626",ic(<><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></>),"Off the stage",`${Math.round(off.d)} m off the line · head back to the red circle`)
      :back?banner("#16A34A",ic(<path d="M5 12l5 5 9-10"/>),"Back on the stage",toGo?`Keep going · ${toGo} to go`:"Keep going")
      :<div style={{position:"absolute",top:10,left:10,display:"inline-flex",alignItems:"center",gap:6,background:"rgba(255,255,255,0.94)",color:C.text,borderRadius:999,padding:"6px 11px",fontSize:13,fontWeight:800,boxShadow:"0 2px 8px rgba(0,0,0,0.18)",fontVariantNumeric:"tabular-nums"}}>{toGo?<>{toGo} <span style={{fontWeight:600,color:C.muted}}>to go</span></>:<span style={{fontWeight:600,color:C.muted}}>Finding you…</span>}</div>}
    </div>
    {off&&<div style={{position:"fixed",inset:0,pointerEvents:"none",zIndex:101,boxShadow:"inset 0 0 0 6px rgba(220,38,38,0.85)"}}/>}
  </>);
}
// ---- Ghost racing + goal times ----
// ghost = {kind:'rec'|'pb'|'goal'|'riv', who, ini, ms (time to race), srcMs (time of the saved run), points:[[t,lat,lng],...]}
function ghostTrack(gh,line){
  if(!gh||!line||line.length<2||!gh.ms)return null;
  const total=stageLineNear(line,line[line.length-1],null).total;
  let ts=[0],al=[0];
  if(Array.isArray(gh.points)&&gh.points.length>=5){
    let prev=null,best=0;
    gh.points.forEach(p=>{
      const n=stageLineNear(line,{lat:p[1],lng:p[2]},prev);if(!n)return;
      if(n.d>40)return; // GPS wander off the line: skip
      prev=n.along;best=Math.max(best,n.along);
      if(p[0]>ts[ts.length-1]){ts.push(p[0]);al.push(best);}
    });
    const end=gh.srcMs||gh.ms;
    if(end>ts[ts.length-1]){ts.push(end);al.push(total);}else{al[al.length-1]=total;}
    const k=gh.srcMs?gh.ms/gh.srcMs:1; // goal: your PB run sped up/slowed down to the goal time
    if(k!==1)ts=ts.map(t=>t*k);
  }else{ts.push(gh.ms);al.push(total);} // no saved run: steady pace
  return{ts,al,total};
}
function ghostAlongAt(gt,t){
  const{ts,al}=gt;if(t<=0)return 0;if(t>=ts[ts.length-1])return gt.total;
  let i=1;while(i<ts.length&&ts[i]<t)i++;
  const f=(t-ts[i-1])/Math.max(1,ts[i]-ts[i-1]);return al[i-1]+(al[i]-al[i-1])*f;
}
function ghostTimeAt(gt,a){
  const{ts,al}=gt;if(a<=0)return 0;if(a>=gt.total)return ts[ts.length-1];
  let i=1;while(i<al.length&&al[i]<a)i++;if(i>=al.length)return ts[ts.length-1];
  const f=(a-al[i-1])/Math.max(0.01,al[i]-al[i-1]);return ts[i-1]+(ts[i]-ts[i-1])*f;
}
const GHOST_LOOK={rec:{col:"#0F766E",ring:"#C9A227",short:"the record"},pb:{col:"#2563EB",ring:"#2563EB",short:"your PB"},goal:{col:"#7C3AED",ring:"#7C3AED",short:"your goal"},riv:{col:"#B45309",ring:"#B45309",short:null}};
const ghostShort=g=>g.kind==="riv"?g.who:GHOST_LOOK[g.kind].short;
const initials=n=>String(n||"R").split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0].toUpperCase()).join("");
const TargetIcon=({size=22,color="#7C3AED"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill={color}/></svg>;
const GhostIcon=({size=22,color="#15803D"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round"><path d="M5 21V10a7 7 0 0 1 14 0v11l-2.3-1.6L14.3 21 12 19.4 9.7 21l-2.4-1.6z"/><circle cx="9.5" cy="10.5" r="1" fill={color}/><circle cx="14.5" cy="10.5" r="1" fill={color}/></svg>;
async function loadBestTrace(stageId,userId){
  try{const{data}=await supabase.from('run_traces').select('time_ms,points').eq('user_id',userId).eq('stage_id',String(stageId)).maybeSingle();return data||null;}catch(e){return null;}
}
// "Race against" sheet: record / PB / goal / rival / no ghost
function GhostPicker({stage,user,lb,myAttempts,goalMs,onPick,onClose}){
  const others=(lb||[]).filter(e=>e.user_id!==user.id);
  const recE=(lb||[])[0]||null;
  const pbMs=myAttempts&&myAttempts.length?Math.min(...myAttempts.map(a=>a.time_ms)):null;
  const pbDate=pbMs!=null?(myAttempts.find(a=>a.time_ms===pbMs)||{}).created_at:null;
  const myPos=(lb||[]).findIndex(e=>e.user_id===user.id);
  const defRiv=myPos>0?(lb[myPos-1].user_id!==user.id?lb[myPos-1]:null):others[0]||null;
  const [rivId,setRivId]=useState(defRiv?defRiv.user_id:null);
  const [choosingRiv,setChoosingRiv]=useState(false);
  const recIsMe=!!(recE&&recE.user_id===user.id);
  const [sel,setSel]=useState(recE&&!recIsMe?"rec":pbMs!=null?"pb":recE?"rec":"none");
  const [busy,setBusy]=useState(false);
  const riv=others.find(e=>e.user_id===rivId)||null;
  const day=d=>d?new Date(d).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}):"";
  const go=async()=>{
    if(sel==="none"){onPick(null);return;}
    setBusy(true);
    let g=null;
    if(sel==="rec"&&recE){const tr=await loadBestTrace(stage.id,recE.user_id);g={kind:"rec",who:recIsMe?"You":recE.name,ini:recIsMe?"ME":initials(recE.name),ms:recE.time,srcMs:tr?tr.time_ms:null,points:tr?tr.points:null};}
    else if(sel==="pb"&&pbMs!=null){const tr=await loadBestTrace(stage.id,user.id);g={kind:"pb",who:"Your PB",ini:"PB",ms:pbMs,srcMs:tr?tr.time_ms:null,points:tr?tr.points:null};}
    else if(sel==="goal"&&goalMs){const tr=pbMs!=null?await loadBestTrace(stage.id,user.id):null;g={kind:"goal",who:`Goal ${formatTime(goalMs)}`,ini:"",ms:goalMs,srcMs:tr?tr.time_ms:null,points:tr?tr.points:null};}
    else if(sel==="riv"&&riv){const tr=await loadBestTrace(stage.id,riv.user_id);g={kind:"riv",who:riv.name,ini:initials(riv.name),ms:riv.time,srcMs:tr?tr.time_ms:null,points:tr?tr.points:null};}
    setBusy(false);onPick(g);
  };
  const row=(key,icon,title,sub,time,disabled,onTap)=>(
    <div key={key} className="tap" onClick={()=>{if(disabled)return;if(onTap)onTap();else setSel(key);}} style={{display:"flex",alignItems:"center",gap:12,padding:12,border:`1.5px solid ${sel===key?C.blue:C.border}`,background:sel===key?"#F5F8FF":"#fff",borderRadius:14,marginBottom:8,opacity:disabled?0.45:1,cursor:disabled?"default":"pointer"}}>
      {icon}
      <div style={{flex:1,minWidth:0}}><div style={{fontSize:14.5,fontWeight:700,color:C.text,display:"flex",alignItems:"center",gap:5}}>{title}</div><div style={{fontSize:12,color:C.muted,marginTop:1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{sub}</div></div>
      {time&&<div style={{fontSize:15,fontWeight:800,color:C.text,fontVariantNumeric:"tabular-nums"}}>{time}</div>}
    </div>
  );
  const dot=(bg,ring,content)=><div style={{width:40,height:40,borderRadius:"50%",background:bg,boxShadow:ring?`0 0 0 3px ${ring}`:"none",display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:12,fontWeight:800,flexShrink:0}}>{content}</div>;
  return(
    <div onClick={onClose} style={{position:"fixed",inset:0,zIndex:9000,background:"rgba(0,0,0,0.4)",display:"flex",alignItems:"flex-end"}}>
      <div onClick={e=>e.stopPropagation()} style={{width:"100%",maxHeight:"85vh",overflowY:"auto",background:"#fff",borderRadius:"24px 24px 0 0",padding:"12px 16px calc(env(safe-area-inset-bottom,0px) + 24px)"}}>
        <div style={{width:36,height:5,borderRadius:3,background:"#DADAD6",margin:"0 auto 14px"}}/>
        {!choosingRiv?<>
          <div style={{fontSize:19,fontWeight:800,color:C.text}}>Race against</div>
          <div style={{fontSize:13,color:C.muted,margin:"4px 0 14px"}}>A ghost rides the stage with you, so you can see live if you're up or down.</div>
          {recE&&row("rec",dot(GHOST_LOOK.rec.col,GHOST_LOOK.rec.ring,recIsMe?"ME":initials(recE.name)),<>The record <GoldCrown size={13}/></>,`${recIsMe?"You":recE.name} · ${recE.date||""}`,formatTime(recE.time))}
          {row("pb",dot(GHOST_LOOK.pb.col,null,"PB"),"Your PB",pbMs!=null?day(pbDate):"Ride it once to race your PB",pbMs!=null?formatTime(pbMs):null,pbMs==null)}
          {row("goal",dot("#F3F0FF",null,<TargetIcon size={24}/>),"Your goal",goalMs?`Goal ${formatTime(goalMs)}`:"Set a goal on the stage page first",goalMs?formatTime(goalMs):null,!goalMs)}
          {others.length>0&&row("riv",dot(GHOST_LOOK.riv.col,null,riv?initials(riv.name):"?"),"A rival",riv?`${riv.name} · tap to change`:"Pick a rider",riv?formatTime(riv.time):null,false,()=>{if(sel==="riv")setChoosingRiv(true);else{setSel("riv");if(!riv)setChoosingRiv(true);}})}
          <div className="tap" onClick={()=>setSel("none")} style={{textAlign:"center",fontSize:13,fontWeight:sel==="none"?800:600,color:sel==="none"?C.blue:C.muted,margin:"6px 0 10px",cursor:"pointer"}}>No ghost</div>
          <button className="tap" disabled={busy} onClick={go} style={{width:"100%",border:"none",borderRadius:14,padding:15,background:C.blue,color:"#fff",fontSize:15,fontWeight:800,opacity:busy?0.7:1}}>{busy?"Loading the ghost…":"Next: get to the start"}</button>
        </>:<>
          <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}><button className="tap" onClick={()=>setChoosingRiv(false)} style={{background:"none",border:"none",padding:0,color:C.blue,fontSize:14,fontWeight:600}}>← Back</button><div style={{fontSize:17,fontWeight:800,color:C.text}}>Pick a rival</div></div>
          {others.map(e=><div key={e.user_id} className="tap" onClick={()=>{setRivId(e.user_id);setSel("riv");setChoosingRiv(false);}} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 12px",border:`1px solid ${rivId===e.user_id?C.blue:C.border}`,borderRadius:10,marginBottom:6,cursor:"pointer"}}>
            <div style={{width:30}}><PositionBadge pos={e.pos} size={28}/></div><Avatar size={32} url={e.avatarUrl}/>
            <div style={{flex:1,minWidth:0,fontSize:13.5,fontWeight:600,color:C.text}}>{e.name}</div>
            <div style={{fontSize:15,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(e.time)}</div>
          </div>)}
        </>}
      </div>
    </div>
  );
}
// Goal card on the stage page
function StageGoalCard({stage,user,lb,myAttempts,onGoal}){
  const [goal,setGoal]=useState(undefined); // undefined = loading, null = none
  const [edit,setEdit]=useState(false);
  const [custom,setCustom]=useState("");
  useEffect(()=>{
    let off=false;setGoal(undefined);
    if(!user)return;
    supabase.from('stage_goals').select('goal_ms').eq('user_id',user.id).eq('stage_id',String(stage.id)).maybeSingle().then(({data})=>{if(!off){const g=data?data.goal_ms:null;setGoal(g);onGoal&&onGoal(g);}},()=>{if(!off)setGoal(null);});
    return()=>{off=true;};
  },[stage.id,user&&user.id]);
  const runs=myAttempts||[];
  const pb=runs.length?Math.min(...runs.map(a=>a.time_ms)):null;
  const first=runs.length?runs[0].time_ms:null;
  const others=(lb||[]).filter(e=>e.user_id!==user.id);
  const rec=(lb||[])[0]||null;
  const sugg=[];
  if(pb!=null)sugg.push({l:"Beat your PB",ms:Math.floor((pb-500)/100)*100});
  const third=(lb||[])[2];if(third&&third.user_id!==user.id&&(pb==null||third.time<pb))sugg.push({l:"Top 3",ms:third.time-10});
  if(rec&&rec.user_id!==user.id)sugg.push({l:"The record",ms:rec.time-10});
  const save=async ms=>{
    if(!ms||ms<1000)return;
    setGoal(ms);onGoal&&onGoal(ms);setEdit(false);
    await supabase.from('stage_goals').upsert({user_id:user.id,stage_id:String(stage.id),goal_ms:ms,updated_at:new Date().toISOString()},{onConflict:'user_id,stage_id'});
  };
  const clear=async()=>{setGoal(null);onGoal&&onGoal(null);setEdit(false);await supabase.from('stage_goals').delete().eq('user_id',user.id).eq('stage_id',String(stage.id));};
  const parse=s=>{const m=String(s).trim().match(/^(?:(\d+):)?(\d{1,2})(?:\.(\d{1,2}))?$/);if(!m)return null;return((+(m[1]||0))*60+(+m[2]))*1000+(m[3]?+(m[3].padEnd(2,"0"))*10:0);};
  if(goal===undefined)return null;
  const hit=goal&&pb!=null&&pb<=goal;
  const toGo=goal&&pb!=null?(pb-goal)/1000:null;
  const posIf=goal?others.filter(e=>e.time<goal).length+1:null;
  const sub=!goal?"Pick a time to chase on this stage":hit?"Goal smashed. Set a new one?":toGo!=null?`${toGo.toFixed(2)} s to go`:"Ride it to start chasing it";
  const pct=(goal&&first!=null&&pb!=null&&first>goal)?Math.max(0,Math.min(1,(first-pb)/(first-goal))):hit?1:0;
  return(
    <div style={{margin:"16px 16px 0",background:C.surface,borderRadius:16,border:`1px solid ${C.border}`,overflow:"hidden"}}>
      <div style={{display:"flex",alignItems:"center",gap:16,padding:"18px 16px"}}>
        <div style={{width:56,height:56,borderRadius:16,background:"#fff",border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><TargetIcon size={28}/></div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:16,fontWeight:700,color:C.text}}>Your goal</div>
          <div style={{fontSize:13,color:C.muted,marginTop:2}}>{goal&&<b style={{color:C.text}}>{formatTime(goal)} · </b>}{sub}</div>
        </div>
        <button className="tap" onClick={()=>setEdit(e=>!e)} style={{background:"none",border:"none",padding:0,color:C.blue,fontSize:13,fontWeight:700}}>{edit?"Close":goal?"Edit":"Set"}</button>
      </div>
      {(goal||edit)&&<div style={{background:"#fff",borderTop:`1px solid ${C.border}`,padding:"14px 16px"}}>
        {edit?<>
          <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:8}}>Pick a goal</div>
          {sugg.map(s=><div key={s.l} className="tap" onClick={()=>save(s.ms)} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"11px 12px",border:`1px solid ${C.border}`,borderRadius:10,marginBottom:6,cursor:"pointer"}}><span style={{fontSize:13.5,fontWeight:600,color:C.text}}>{s.l}</span><span style={{fontSize:15,fontWeight:800,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(s.ms)}</span></div>)}
          <div style={{display:"flex",gap:8,marginTop:4}}>
            <input value={custom} onChange={e=>setCustom(e.target.value)} placeholder="Your own, e.g. 1:00.00" inputMode="decimal" style={{flex:1,minWidth:0,border:`1px solid ${C.border}`,borderRadius:10,padding:"11px 12px",fontSize:14,fontFamily:"inherit"}}/>
            <button className="tap" onClick={()=>{const ms=parse(custom);if(ms)save(ms);}} style={{border:"none",borderRadius:10,padding:"0 16px",background:C.blue,color:"#fff",fontSize:14,fontWeight:700}}>Save</button>
          </div>
          {goal&&<button className="tap" onClick={clear} style={{display:"block",margin:"10px auto 0",background:"none",border:"none",color:C.red,fontSize:13,fontWeight:600}}>Remove goal</button>}
        </>:<>
          {first!=null&&<>
            <div style={{position:"relative",height:8,borderRadius:4,background:"#ECECEA",margin:"10px 0 6px"}}>
              <div style={{position:"absolute",left:0,top:0,bottom:0,width:`${pct*100}%`,borderRadius:4,background:"linear-gradient(90deg,#C4B5FD,#7C3AED)"}}/>
              {[[0,"#AEB2B8"],[pct,C.blue],[1,"#7C3AED"]].map(([p,c],i)=><div key={i} style={{position:"absolute",top:-5,left:`calc(${p*100}% - 9px)`,width:18,height:18,borderRadius:"50%",background:c,border:"3px solid #fff",boxShadow:"0 1px 4px rgba(0,0,0,0.25)"}}/>)}
            </div>
            <div style={{display:"flex",justifyContent:"space-between",fontSize:11,fontWeight:600}}><span style={{color:C.muted}}>First run {formatTime(first)}</span><span style={{color:C.blue}}>PB {formatTime(pb)}</span><span style={{color:"#7C3AED"}}>Goal {formatTime(goal)}</span></div>
          </>}
          <div style={{marginTop:12,fontSize:12.5,color:"#4A4A4A",lineHeight:1.4,background:"#F7F7F5",border:"1px solid #EFEFEC",borderRadius:10,padding:"10px 12px"}}>
            {first!=null&&pb!=null&&first>pb?`You've taken ${((first-pb)/1000).toFixed(1)} s off since your first run. `:""}
            {posIf===1?"Hitting it would beat the record.":`Hitting it would put you P${posIf} on the leaderboard.`} Race it as a ghost from Race Stage.
          </div>
        </>}
      </div>}
    </div>
  );
}
// Finish screen: how you did against the ghost
function GhostResult({gh,total,gaps}){
  const d=total-gh.ms,up=d<0;
  const L=GHOST_LOOK[gh.kind];
  let title,sub,col,bg,bd,icon;
  if(up&&gh.kind==="rec"&&gh.who!=="You"){title=`You beat ${gh.who}`;sub=`${(Math.abs(d)/1000).toFixed(2)} s faster than the old record. The crown is yours.`;col="#92400E";bg="#FFFBEB";bd="#F5E3A3";icon=<GoldCrown size={26}/>;}
  else if(up&&gh.kind==="goal"){title="Goal smashed";sub=`${(Math.abs(d)/1000).toFixed(2)} s under your goal. Set a new one?`;col="#6D28D9";bg="#F5F3FF";bd="#DDD6FE";icon=<TargetIcon size={26} color="#6D28D9"/>;}
  else if(up){title=`You beat ${gh.kind==="pb"?"your PB":gh.kind==="rec"?"your record":gh.who}`;sub=`${(Math.abs(d)/1000).toFixed(2)} s ahead at the finish.`;col="#15803D";bg="#F0FDF4";bd="#BBF7D0";icon=<GhostIcon size={26} color="#15803D"/>;}
  else{
    const lastAhead=(gaps||[]).filter(x=>x.g<0).pop();
    title=`${(d/1000).toFixed(2)} s ${gh.kind==="goal"?"off your goal":`behind ${gh.kind==="pb"?"your PB":gh.kind==="rec"&&gh.who==="You"?"your record":gh.who}`}`;
    sub=lastAhead&&gaps.length?`You were ahead until about ${formatDist(Math.max(10,Math.round((gaps[gaps.length-1].a-lastAhead.a)/10)*10))} from the end.`:"Have another go.";
    col="#4A4A4A";bg="#F7F7F5";bd=C.border;icon=<GhostIcon size={26} color={C.muted}/>;
  }
  const g=(gaps||[]).filter(x=>x.a>15);
  let chart=null;
  if(g.length>=4){
    const W=350,H=70,maxA=g[g.length-1].a||1,maxG=Math.max(1000,...g.map(x=>Math.abs(x.g)));
    const pts=g.map(x=>`${(x.a/maxA*W).toFixed(1)},${(H/2+x.g/maxG*(H/2-4)).toFixed(1)}`).join(" ");
    chart=<>
      <div style={{fontSize:13,fontWeight:600,color:C.text,margin:"16px 0 6px",textAlign:"left"}}>Gap to the ghost along the stage</div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{display:"block"}}><line x1="0" y1={H/2} x2={W} y2={H/2} stroke="#E6E6E6" strokeWidth="1.5" strokeDasharray="4 4"/><polyline points={pts} fill="none" stroke={up?C.green:C.red} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg>
      <div style={{display:"flex",justifyContent:"space-between",fontSize:10.5,color:"#9A9A98",marginTop:2}}><span>Start</span><span>ahead ↑ · behind ↓</span><span>Finish</span></div>
    </>;
  }
  return(
    <div style={{textAlign:"left",margin:"16px 0 4px"}}>
      <div style={{display:"flex",alignItems:"center",gap:12,borderRadius:16,padding:14,border:`1px solid ${bd}`,background:bg,color:col}}>
        {icon}<div style={{flex:1}}><div style={{fontSize:15,fontWeight:800}}>{title}</div><div style={{fontSize:12.5,marginTop:2}}>{sub}</div></div>
      </div>
      {chart}
    </div>
  );
}
function stageRemainingM(line,pos){
  if(!line||line.length<2)return null;
  let k=0,bd=Infinity;line.forEach((p,i)=>{const d=haversine(p,pos);if(d<bd){bd=d;k=i;}});
  let rem=0;for(let i=k;i<line.length-1;i++)rem+=haversine(line[i],line[i+1]);
  return rem;
}
function makeGpsFilter(){
  let last=null,rejects=0;
  return function ok(loc){
    if(last&&loc.ts<=last.ts)return false; // same fix twice
    if(typeof loc.acc==="number"&&loc.acc>GPS_MAX_ACC_M)return false;
    if(last){
      const dt=(loc.ts-last.ts)/1000;
      if(haversine(last,loc)/dt>GPS_MAX_SPEED_MS&&rejects<GPS_MAX_REJECTS){rejects++;return false;}
    }
    rejects=0;last=loc;return true;
  };
}
// Feed it every GPS fix {lat,lng,ts}. Returns null until it has decided, then {ts,how}.
// Times the moment you pass the gate by fitting a straight line through the moving fixes either side of it.
// strict=true (start): never guesses; if it can't fit a clean pass it resets and keeps watching.
function makeGateTracker(gate,radius,dir,fitM=GATE_FIT_M,strict=false){
  const buf=[];let detected=false,closest=null,sinceDet=0;
  return function push(loc){
    buf.push(loc);
    if(buf.length<2)return null;
    const c=segClosest(buf[buf.length-2],loc,gate);
    if(!detected){
      if(c.d>radius){if(buf.length>12)buf.shift();return null;}
      detected=true;
    }
    const q0=buf[buf.length-2],dt0=(loc.ts-q0.ts)/1000;
    if(dt0>0&&haversine(loc,q0)/dt0>=GATE_MOVING_MS)sinceDet++;
    const mv0=dt0>0&&haversine(loc,q0)/dt0>=GATE_MOVING_MS; // only fixes where you're still moving can set the finish moment
    if(!closest||(mv0&&(!closest.mv||c.d<closest.d))){closest=c;closest.mv=mv0;}
    const u=dir||unitVec(buf[0],loc)||{x:0,y:1};
    const along=p=>{const o=metersOffset(gate,p);return o.x*u.x+o.y*u.y;};
    const pre=[],post=[];
    buf.forEach((p,i)=>{
      if(i===0)return;
      const q=buf[i-1],dt=(p.ts-q.ts)/1000;
      if(!(dt>0)||haversine(p,q)/dt<GATE_MOVING_MS)return; // skip fixes where you weren't moving
      const s=along(p);
      if(s<=0){if(s>=-fitM&&!post.length)pre.push({t:p.ts,s,acc:p.acc});}
      else if(post.length<GATE_AFTER_FIXES&&s<=fitM)post.push({t:p.ts,s,acc:p.acc});
    });
    const leaving=haversine(loc,gate)>=closest.d+15;
    if(post.length<GATE_AFTER_FIXES&&sinceDet<10&&!leaving)return null;
    const pts=pre.concat(post);
    const reset=()=>{detected=false;closest=null;sinceDet=0;while(buf.length>12)buf.shift();return null;};
    const approachOk=()=>{if(pts.length>=3)return true;const rc=buf.filter(p=>p.ts>=loc.ts-6000).map(p=>({t:p.ts,s:along(p)}));if(rc.length<4)return false;const mt=rc.reduce((a,p)=>a+p.t,0)/rc.length,ms=rc.reduce((a,p)=>a+p.s,0)/rc.length;let sxy=0,sxx=0;rc.forEach(p=>{sxy+=(p.t-mt)*(p.s-ms);sxx+=(p.t-mt)**2;});return sxx>0&&sxy/sxx>=0.0025;};
    if(pts.length>=(strict?2:3)&&post.length&&approachOk()){
      const n=pts.length,mt=pts.reduce((a,p)=>a+p.t,0)/n,ms=pts.reduce((a,p)=>a+p.s,0)/n;
      let sxy=0,sxx=0;pts.forEach(p=>{sxy+=(p.t-mt)*(p.s-ms);sxx+=(p.t-mt)**2;});
      const v=sxx?sxy/sxx:0; // metres per ms
      const ts=mt-ms/v;
      if(v>0.0005&&ts>=pts[0].t-1000&&ts<=pts[n-1].t+1000)return{ts,how:'fit'};
    }
    if(strict)return reset();
    
    return{ts:closest.ts,how:'closest'};
  };
}

function formatTime(ms){if(!ms)return"—";const m=Math.floor(ms/60000),s=Math.floor((ms%60000)/1000),cs=Math.floor((ms%1000)/10);return`${m}:${String(s).padStart(2,"0")}.${String(cs).padStart(2,"0")}`;}
function formatDist(m){return m>=1000?`${(m/1000).toFixed(1)}km`:`${Math.round(m)}m`;}
function timeAgo(iso){const s=(Date.now()-new Date(iso).getTime())/1000;if(s<60)return'just now';if(s<3600)return`${Math.floor(s/60)}m ago`;if(s<86400)return`${Math.floor(s/3600)}h ago`;if(s<604800)return`${Math.floor(s/86400)}d ago`;return new Date(iso).toLocaleDateString('en-GB',{day:'numeric',month:'short'});}
function playBeep(freq=880,duration=150){try{const ctx=new(window.AudioContext||window.webkitAudioContext)();const osc=ctx.createOscillator();const gain=ctx.createGain();osc.connect(gain);gain.connect(ctx.destination);osc.frequency.value=freq;osc.type='sine';gain.gain.setValueAtTime(0.3,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+duration/1000);osc.start();osc.stop(ctx.currentTime+duration/1000);}catch(e){console.log(e);}}
function logEvent(userId,type,message,stageId=null,context=null){if(!userId)return Promise.resolve();return supabase.from('app_events').insert({user_id:userId,event_type:type,message,stage_id:stageId?String(stageId):null,context}).then(()=>{}).catch(err=>console.log('logEvent failed:',err?.message||err));}
async function saveStageTime({stage_id,stage_name,user_id,time_ms,created_at,bike_id,trace,challenge_ids,client_id}){
  const overallRes=await supabase.from('stage_times').select('time_ms').eq('stage_id',stage_id).order('time_ms',{ascending:true}).limit(1);
  const ownRes=await supabase.from('stage_times').select('time_ms').eq('stage_id',stage_id).eq('user_id',user_id).order('time_ms',{ascending:true}).limit(1);
  if(overallRes.error)throw overallRes.error;if(ownRes.error)throw ownRes.error; // bad signal: try again later rather than guess records
  const prevBest=overallRes.data&&overallRes.data[0]?overallRes.data[0].time_ms:null;
  const ownPrevBest=ownRes.data&&ownRes.data[0]?ownRes.data[0].time_ms:null;
  const payload={stage_id,user_id,time_ms};if(client_id)payload.client_id=client_id;
  if(created_at)payload.created_at=created_at;
  if(bike_id)payload.bike_id=bike_id;
  if(challenge_ids&&challenge_ids.length)payload.challenge_ids=challenge_ids;
  let{error}=await supabase.from('stage_times').insert(payload);
  if(error&&error.code==='23505'&&client_id)return{dup:true}; // this run already went up on an earlier try
  if(error&&client_id&&/client_id/.test(error.message||"")){delete payload.client_id;({error}=await supabase.from('stage_times').insert(payload));} // SQL not run yet
  if(error)throw error;
  // Keep the GPS path of your best run on this stage (powers the speed/gap charts). Never fails the save.
  if(trace&&trace.length>=3&&(ownPrevBest===null||time_ms<ownPrevBest)){
    try{
      const{error:traceErr}=await supabase.from('run_traces').upsert({user_id,stage_id:String(stage_id),time_ms,points:trace},{onConflict:'user_id,stage_id'});
      if(traceErr)console.log('trace save failed',traceErr.message);
    }catch(e){console.log('trace save failed',e);}
  }
  // Keep a trace of every run (your own only) so any past run can be compared later. Never fails the save.
  if(trace&&trace.length>=3){
    try{
      const{error:histErr}=await supabase.from('run_trace_history').insert({user_id,stage_id:String(stage_id),time_ms,created_at:created_at||undefined,points:trace});
      if(histErr){console.log('trace history save failed',histErr.message);logEvent(user_id,'trace_error',histErr.message,String(stage_id),{code:histErr.code});}
    }catch(e){console.log('trace history save failed',e);}
  }
  const out={record:prevBest===null||time_ms<prevBest,pb:ownPrevBest!==null&&time_ms<ownPrevBest};
  if(out.record)logEvent(user_id,'stage_record',`set a new record on ${stage_name} · ${formatTime(time_ms)}`,stage_id,{time_ms});
  else if(out.pb)logEvent(user_id,'personal_best',`set a new personal best on ${stage_name} · ${formatTime(time_ms)}`,stage_id,{time_ms});
  return out;
  if(false){
    logEvent(user_id,'stage_record',`set a new record on ${stage_name} · ${formatTime(time_ms)}`,stage_id,{time_ms});
  } else if(ownPrevBest!==null&&time_ms<ownPrevBest){
    logEvent(user_id,'personal_best',`set a new personal best on ${stage_name} · ${formatTime(time_ms)}`,stage_id,{time_ms});
  }
}
function getOfflineTimesQueue(){try{return JSON.parse(localStorage.getItem('gate_offline_times')||'[]');}catch(e){return [];}}
function saveOfflineTimesQueue(q){try{localStorage.setItem('gate_offline_times',JSON.stringify(q));}catch(e){}}
function queueOfflineTime(entry){const q=getOfflineTimesQueue();q.push(entry);saveOfflineTimesQueue(q);}
function newClientId(){try{if(crypto&&crypto.randomUUID)return crypto.randomUUID();}catch(e){}return Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,12);}
const withTimeout=(p,ms)=>Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),ms))]);
async function saveCourseResult(e){
  let rq=supabase.from('course_results').select('total_time_ms').eq('course_id',e.course_id);if(e.day_no)rq=rq.eq('day_no',e.day_no);const recQ=await rq.order('total_time_ms',{ascending:true}).limit(1);
  if(recQ.error)throw recQ.error;
  const rec=recQ.data;
  const record=!rec||!rec.length||e.total_time_ms<rec[0].total_time_ms;
  const base={course_id:e.course_id,user_id:e.user_id,total_time_ms:e.total_time_ms,mode:e.mode};
  const payload={...base,splits:e.splits,client_id:e.client_id,day:e.day||null,day_no:e.day_no||null};
  let res;
  for(let k=0;k<4;k++){ // if a column hasn't been added in Supabase yet, save without it
    res=await supabase.from('course_results').insert(payload).select('id').single();
    if(!res.error||res.error.code==='23505')break;
    const m=String(res.error.message||"");
    const bad=["day","client_id","splits","day_no"].find(f=>f in payload&&(m.includes(`'${f}'`)||m.includes(`"${f}"`)));
    if(!bad)break;
    delete payload[bad];
  }
  if(res.error&&res.error.code==='23505')return{dup:true}; // already went up on an earlier try
  if(res.error)throw res.error;
  const prevBest=e.prev_best_ms;
  logEvent(e.user_id,'course_finish',`finished ${e.course_name} · ${formatTime(e.total_time_ms)}`,null,{course_id:e.course_id,course_name:e.course_name,result_id:res.data?.id||null,total_time_ms:e.total_time_ms,stage_count:e.stage_count,splits:e.splits,record,pb_delta_ms:prevBest==null?null:e.total_time_ms-prevBest,mode:e.mode,finished_at:e.created_at});
  return{record,pb:prevBest!=null&&e.total_time_ms<prevBest};
}
// Runs are saved on the phone first, then uploaded one at a time. Only one upload pass runs at once.
let syncBusy=null;
function syncOfflineTimes(){
  if(syncBusy)return syncBusy;
  syncBusy=(async()=>{
    let q0=getOfflineTimesQueue();
    if(q0.some(x=>!x.client_id)){q0=q0.map(x=>x.client_id?x:{...x,client_id:newClientId()});saveOfflineTimesQueue(q0);}
    const tried=new Set(),up=[];
    for(;;){
      if(navigator.onLine===false)break;
      const q=getOfflineTimesQueue();
      const x=q.find(r=>!tried.has(r.client_id));
      if(!x)break;
      tried.add(x.client_id);
      try{
        const r=await withTimeout(x.kind==='course'?saveCourseResult(x):saveStageTime(x),25000);
        saveOfflineTimesQueue(getOfflineTimesQueue().filter(r2=>r2.client_id!==x.client_id));
        const{trace,...lite}=x;up.push({...lite,record:!!(r&&r.record),pb:!!(r&&r.pb)});
      }catch(err){console.log('upload failed, will retry later',err?.message||err);}
    }
    if(up.length){try{window.dispatchEvent(new CustomEvent('rivl-synced',{detail:{runs:up}}));}catch(e){}}
    return{synced:up.length,remaining:getOfflineTimesQueue().length};
  })().finally(()=>{syncBusy=null;});
  return syncBusy;
}
// "Saved on your phone" box on the finish screens, shown only while this run is still waiting to upload
function SavedOnPhoneBox({cid,style}){
  const [show,setShow]=useState(false);
  useEffect(()=>{
    if(!cid)return;
    const t0=Date.now();
    const tick=()=>{const waiting=getOfflineTimesQueue().some(x=>x.client_id===cid);setShow(waiting&&(navigator.onLine===false||Date.now()-t0>4000));};
    tick();const iv=setInterval(tick,1500);return()=>clearInterval(iv);
  },[cid]);
  if(!show)return null;
  return(
    <div style={{display:"flex",alignItems:"center",gap:10,background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,padding:"12px 14px",fontSize:13,lineHeight:1.4,color:"#4A4A4A",...(style||{})}}>
      <div style={{width:34,height:34,borderRadius:10,background:"#fff",border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg></div>
      <div><div style={{fontSize:13.5,fontWeight:700,color:C.text}}>Saved on your phone</div>It'll upload by itself when you've got signal.</div>
    </div>
  );
}
async function syncOfflineTimesV1(){
  const q=getOfflineTimesQueue();
  if(q.length===0)return{synced:0,remaining:0};
  const remaining=[];
  let synced=0;
  for(const entry of q){
    try{await saveStageTime(entry);synced++;}
    catch(err){console.log('offline sync failed, will retry later',err);remaining.push(entry);}
  }
  saveOfflineTimesQueue(remaining);
  return{synced,remaining:remaining.length};
}
const VAPID_PUBLIC_KEY="BADsQA8MkAdC8BjhzkkUJtTZm50ivtVAN_c1ZRnc33-Y-Kmn7QoskwxjtjS0asRgTOH_OJ5_BjQrLhKYrZVGshY";
function urlBase64ToUint8Array(b64){const pad="=".repeat((4-b64.length%4)%4);const base=(b64+pad).replace(/-/g,"+").replace(/_/g,"/");const raw=atob(base);const out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;}
function pushSupported(){return typeof window!=='undefined'&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;}
function isStandalone(){return (window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||window.navigator.standalone===true;}
function isIOS(){return /iphone|ipad|ipod/i.test(navigator.userAgent);}
async function savePushSubscription(){
  const reg=await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  let sub=await reg.pushManager.getSubscription();
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:urlBase64ToUint8Array(VAPID_PUBLIC_KEY)});
  const j=sub.toJSON();
  const{error}=await supabase.rpc('save_push_subscription',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_ua:navigator.userAgent.slice(0,200)});
  if(error)throw error;
}
async function enablePush(){
  const perm=await Notification.requestPermission();
  if(perm!=='granted')return{ok:false,reason:perm};
  try{await savePushSubscription();return{ok:true};}
  catch(e){return{ok:false,reason:(e&&e.message)||String(e)};}
}
function getMonday(d){const date=new Date(d);const day=date.getDay();const diff=(day===0?-6:1-day);date.setDate(date.getDate()+diff);date.setHours(0,0,0,0);return date;}
function project(coord,center,zoom,w,h){const scale=Math.pow(2,zoom)*256,mercY=c=>Math.log(Math.tan(Math.PI/4+(c*Math.PI)/360)),cx=(center.lng+180)/360,cy=(1-mercY(center.lat)/Math.PI)/2;return{x:((coord.lng+180)/360-cx)*scale+w/2,y:((1-mercY(coord.lat)/Math.PI)/2-cy)*scale+h/2};}
function unproject(x,y,center,zoom,w,h){const scale=Math.pow(2,zoom)*256,mercY=c=>Math.log(Math.tan(Math.PI/4+(c*Math.PI)/360)),cx=(center.lng+180)/360,cy=(1-mercY(center.lat)/Math.PI)/2,lng=((x-w/2)/scale+cx)*360-180,lat=((Math.atan(Math.exp(((1-2*((y-h/2)/scale+cy))*Math.PI)))*2-Math.PI/2)*180)/Math.PI;return{lat,lng};}

function gateMarkerScale(zoom){
  const stops=[[8,0.4],[11,0.55],[14,0.75],[17,1]];
  if(zoom<=stops[0][0])return stops[0][1];
  if(zoom>=stops[stops.length-1][0])return stops[stops.length-1][1];
  for(let i=0;i<stops.length-1;i++){
    const z0=stops[i][0],s0=stops[i][1],z1=stops[i+1][0],s1=stops[i+1][1];
    if(zoom>=z0&&zoom<=z1)return s0+(s1-s0)*((zoom-z0)/(z1-z0));
  }
  return 1;
}

const C={orange:"#F59E0B",orangeL:"#FFF8E7",bg:"#FFFFFF",surface:"#F5F5F5",border:"#E6E6E6",text:"#1A1A1A",muted:"#6B6B6B",mutedL:"#C4C4C4",blue:"#2563EB",green:"#15803D",red:"#DC2626",yellow:"#B45309",mapBase:"#EAE6DF",mapWater:"#A8D3E8",mapWaterDark:"#8BBDD4",mapPark:"#D4E8D0",mapParkDark:"#BDDBB7",mapBuilding:"#D9D5CC",mapBuildingBorder:"#C8C4BB",mapHighwayBorder:"#C0B89A",mapHighway:"#F5D490",mapMajorRoad:"#FFFFFF",mapMajorBorder:"#C8C0A4",mapMinorRoad:"#FFFFFF",mapMinorBorder:"#D4CDB8",mapLabel:"#5A5A5A"};

const SAMPLE_STAGES=[];

const LEADERBOARD_DATA={};
const SAMPLE_COURSES_DONE=[];
const SAMPLE_FEED=[];


// Default settings
const DEFAULT_SETTINGS={
  displayName:"Your Name",
  category:"none",
  avatarUrl:null,
  units:"metric",
  heightUnit:"ft",
  gpsAccuracy:"high",
  notifications:{newLeaderboard:true,sessionInvite:true,courseRecord:true,weeklyDigest:false},
  privacy:{defaultStagePrivacy:"private",showOnLeaderboard:true,shareActivity:true},
  strava:{connected:false,handle:""},
instagram:{connected:false,handle:""},
bikeName:"",
riderWeight:"",
tireDryFront:"",
tireDryRear:"",
tireWetFront:"",
tireWetRear:"",
shockMode:"psi",
shockPsi:"",
shockSpringRate:"",
shockLsc:"",
shockHsc:"",
shockLsr:"",
shockHsr:"",
shockHsb:"",
shockTokens:"",
shockSag:"",
forkMode:"psi",
forkPsi:"",
forkSpringRate:"",
forkLsc:"",
forkHsc:"",
forkLsr:"",
forkHsr:"",
forkHsb:"",
forkTokens:"",
forkSag:"",
bikeNotes:"",
forkNotes:"",
shockNotes:"",
};

// ── Icons ─────────────────────────────────────────────────────────────────────
const Icon={
  Home:({size=24,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12L12 4l9 8"/><path d="M5 10v9a1 1 0 001 1h4v-5h4v5h4a1 1 0 001-1v-9"/></svg>,
  Map:({size=24,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>,
  Lightning:({size=24,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>,
  User:({size=24,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  Plus:({size=20,color="#fff"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  Bell:({size=22,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/></svg>,
  Users:({size=22,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>,
  Location:({size=20,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="10" r="3"/><path d="M12 2a8 8 0 018 8c0 5.25-8 13-8 13S4 15.25 4 10a8 8 0 018-8z"/></svg>,
  Bike:({size=24,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="5.5" cy="17.5" r="3.5"/><circle cx="18.5" cy="17.5" r="3.5"/><path d="M15 6a1 1 0 100-2 1 1 0 000 2z" fill={color} stroke="none"/><path d="M12 17.5V14l-3-3 4-3 2 3h3"/></svg>,
  ChevronRight:({size=16,color="#C4C4C4"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>,
  ChevronDown:({size=18,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>,
  ChevronUp:({size=18,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="18 15 12 9 6 15"/></svg>,
  Lock:({size=14,color="#8A8A8A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>,
  Globe:({size=14,color="#8A8A8A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>,
  Crown:({size=14,color="#92400E"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 19h20M2 19l3-10 5 5 2-8 2 8 5-5 3 10"/></svg>,
  Search:({size=18,color="#8A8A8A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
  Flag:({size=20,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>,
  Trophy:({size=20,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="8 21 12 17 16 21"/><line x1="12" y1="17" x2="12" y2="11"/><path d="M7 4H4a2 2 0 000 4c0 2.5 2 4 4 4"/><path d="M17 4h3a2 2 0 010 4c0 2.5-2 4-4 4"/><rect x="7" y="2" width="10" height="9" rx="1"/></svg>,
  Check:({size=20,color="#15803D"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
  Settings:({size=24,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/></svg>,
  Strava:({size=20,color="#FC4C02"})=><svg width={size} height={size} viewBox="0 0 24 24" fill={color}><path d="M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169"/></svg>,   Close:({size=18,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  BarChart:({size=24,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="6" y1="20" x2="6" y2="14"/><line x1="12" y1="20" x2="12" y2="8"/><line x1="18" y1="20" x2="18" y2="11"/></svg>,
  Image:({size=24,color="#1A1A1A"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>,
  };

// ── Course modes ──────────────────────────────────────────────────────────────
const COURSE_MODES=[
  {id:"race",label:"Race",Ic:Icon.Flag,desc:"One timed run. Times go to the leaderboard."},
  {id:"mashup",label:"Mashup",Ic:Icon.Lightning,desc:"Unlimited runs. Best time on each stage combined into your total."},
];

const STYLES=`
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');
  *{box-sizing:border-box;margin:0;padding:0;}
  :root{--app-h:100vh;}
  @supports (height:100dvh){:root{--app-h:100dvh;}}
  html,body{overflow:hidden;overscroll-behavior:none;}
  body{background:#fff;font-family:'Inter',sans-serif;}
  ::-webkit-scrollbar{display:none;}
  @keyframes fadeUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
  @keyframes fadeIn{from{opacity:0}to{opacity:1}}
  @keyframes slideUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
  @keyframes recPulse{0%,100%{box-shadow:0 0 0 0 rgba(252,76,2,0.35)}50%{box-shadow:0 0 0 10px rgba(252,76,2,0)}}
  @keyframes gateGlow{0%,100%{opacity:0.4}50%{opacity:1}}
  @keyframes mashupPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.03)}}
  .fade-up{animation:fadeUp 0.25s ease;}
  .fade-in{animation:fadeIn 0.2s ease;}
  .slide-up{animation:slideUp 0.3s cubic-bezier(0.32,0.72,0,1);}
  .tap{transition:opacity 0.12s;} .tap:active{opacity:0.65;}
  .newPill{display:flex!important;align-items:center!important;gap:7px!important;background:rgba(250,250,248,0.95)!important;border:1.5px solid #E2E2DE!important;border-radius:14px!important;padding:7px 14px!important;color:#1A1A1A!important;font-size:14px!important;font-weight:700!important;box-shadow:0 2px 8px rgba(0,0,0,0.06)!important;}
  button{cursor:pointer;border:none;font-family:'Inter',sans-serif;} .segrow:last-child .segdiv{display:none;} .segrow>svg:last-child{opacity:.75;}
  *{-webkit-tap-highlight-color:transparent;} button:focus{outline:none;}
  input,textarea{font-family:'Inter',sans-serif;}
  .feedItem>div{border-bottom:none!important;padding:7px 16px!important}
  input::placeholder,textarea::placeholder{color:#C4C4C4;}
  input:focus,textarea:focus{outline:none;} textarea{resize:none;}
`;

// ── Toggle switch ─────────────────────────────────────────────────────────────
function Toggle({value,onChange}){
  return(
    <div onClick={()=>onChange(!value)} style={{width:46,height:26,borderRadius:13,background:value?C.blue:"#DDD",position:"relative",cursor:"pointer",transition:"background 0.2s",flexShrink:0}}>
      <div style={{position:"absolute",top:3,left:value?22:3,width:20,height:20,borderRadius:"50%",background:"white",boxShadow:"0 1px 4px rgba(0,0,0,0.2)",transition:"left 0.2s"}}/>
    </div>
  );
}
function OfflineBanner(){
  const [q,setQ]=useState(()=>getOfflineTimesQueue());
  const [done,setDone]=useState(null); // runs that just uploaded
  useEffect(()=>{
    let lastTry=0,hide=null;
    const check=()=>{const cur=getOfflineTimesQueue();setQ(cur);if(cur.length&&navigator.onLine!==false&&Date.now()-lastTry>30000){lastTry=Date.now();syncOfflineTimes();}};
    const onSynced=ev=>{setQ(getOfflineTimesQueue());const runs=(ev.detail&&ev.detail.runs)||[];if(runs.length){setDone(runs);clearTimeout(hide);hide=setTimeout(()=>setDone(null),8000);}};
    check();
    const iv=setInterval(check,5000);
    window.addEventListener('online',check);document.addEventListener('visibilitychange',check);window.addEventListener('rivl-synced',onSynced);
    return()=>{clearInterval(iv);clearTimeout(hide);window.removeEventListener('online',check);document.removeEventListener('visibilitychange',check);window.removeEventListener('rivl-synced',onSynced);};
  },[]);
  const nameOf=x=>x.kind==='course'?x.course_name:x.stage_name;
  const when=x=>{const d=new Date(x.created_at||Date.now());const t=d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});return new Date().toDateString()===d.toDateString()?`Today ${t}`:`${d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})} ${t}`;};
  const list=(rows,up)=>(
    <div style={{margin:"10px 16px 0",border:`1px solid ${C.border}`,borderRadius:16,overflow:"hidden",background:"#fff"}}>
      {rows.slice(0,5).map((x,i)=>(
        <div key={x.client_id||i} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,padding:"12px 14px",borderBottom:i<Math.min(rows.length,5)-1?`1px solid ${C.border}`:"none"}}>
          <div style={{minWidth:0}}>
            <div style={{fontSize:13.5,fontWeight:600,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{nameOf(x)}</div>
            <div style={{fontSize:12,color:C.muted,marginTop:2}}>{when(x)} · {formatTime(x.kind==='course'?x.total_time_ms:x.time_ms)}{up&&x.record?" · new record":up&&x.pb?" · new PB":""}</div>
          </div>
          <span style={{fontSize:11.5,fontWeight:600,borderRadius:999,padding:"4px 9px",whiteSpace:"nowrap",color:up?"#15803D":C.muted,background:up?"#F0FDF4":"#F5F5F5"}}>{up?"Uploaded":"Waiting"}</span>
        </div>
      ))}
      {rows.length>5&&<div style={{padding:"10px 14px",fontSize:12,color:C.muted,borderTop:`1px solid ${C.border}`}}>and {rows.length-5} more</div>}
    </div>
  );
  if(q.length){
    const n=q.length;
    return(
      <div>
        <div style={{margin:"10px 16px 0",border:`1px solid ${C.border}`,borderRadius:16,padding:14,display:"flex",gap:12,alignItems:"center",background:"#fff"}}>
          <div style={{width:36,height:36,borderRadius:"50%",background:"#EFF6FF",color:C.blue,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:800,fontSize:15,flexShrink:0}}>{n}</div>
          <div><div style={{fontSize:14.5,fontWeight:700,color:C.text}}>{n} run{n===1?"":"s"} saved on your phone</div><div style={{fontSize:12.5,color:C.muted,marginTop:2,lineHeight:1.35}}>{n===1?"It'll upload by itself":"They'll upload by themselves"} when you've got signal. Don't delete the app.</div></div>
        </div>
        {list(q,false)}
      </div>
    );
  }
  if(!done)return null;
  const n=done.length,star=done.find(x=>x.record)||done.find(x=>x.pb);
  return(
    <div>
      <div style={{position:"fixed",left:12,right:12,top:"calc(env(safe-area-inset-top, 0px) + 8px)",zIndex:260,background:C.text,color:"#fff",borderRadius:16,padding:"12px 14px",display:"flex",gap:12,alignItems:"center",boxShadow:"0 8px 28px rgba(0,0,0,0.25)"}}>
        <div style={{width:34,height:34,borderRadius:10,background:"rgba(255,255,255,0.12)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>
        <div style={{minWidth:0}}><div style={{fontSize:14,fontWeight:700}}>{n} run{n===1?"":"s"} uploaded</div>{star&&<div style={{fontSize:12.5,color:"rgba(255,255,255,0.7)"}}>Including a new {star.record?"record":"PB"} on {nameOf(star)}</div>}</div>
      </div>
      <div style={{margin:"10px 16px 0",border:"1px solid #BBF7D0",borderRadius:16,padding:14,display:"flex",gap:12,alignItems:"center",background:"#F0FDF4"}}>
        <div style={{width:36,height:36,borderRadius:"50%",background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#15803D" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>
        <div><div style={{fontSize:14.5,fontWeight:700,color:C.text}}>All runs uploaded</div><div style={{fontSize:12.5,color:C.muted,marginTop:2}}>{n===1?"Your run is":`Your ${n} runs are`} on the leaderboards.</div></div>
      </div>
      {list(done,true)}
    </div>
  );
}
function OfflineBannerV1(){
  const [count,setCount]=useState(0);
  const [syncing,setSyncing]=useState(false);
  useEffect(()=>{
    const check=()=>setCount(getOfflineTimesQueue().length);
    check();
    const interval=setInterval(check,5000);
    window.addEventListener('online',check);
    document.addEventListener('visibilitychange',check);
    return()=>{clearInterval(interval);window.removeEventListener('online',check);document.removeEventListener('visibilitychange',check);};
  },[]);
  const retry=async()=>{
    setSyncing(true);
    await syncOfflineTimes();
    setCount(getOfflineTimesQueue().length);
    setSyncing(false);
  };
  if(count===0)return null;
  return(
    <div style={{margin:"10px 16px 0",background:C.orangeL,border:`1px solid ${C.orange}`,borderRadius:10,padding:"10px 12px",display:"flex",alignItems:"center",gap:10}}>
      <div style={{flex:1,fontSize:12,color:"#92400E",fontWeight:600}}>{count} time{count===1?'':'s'} waiting to sync</div>
      <button className="tap" onClick={retry} disabled={syncing} style={{background:"#fff",border:`1px solid ${C.orange}`,borderRadius:8,padding:"5px 10px",color:C.orange,fontSize:11,fontWeight:700}}>{syncing?"…":"Retry"}</button>
    </div>
  );
}

// ── Settings Screen ───────────────────────────────────────────────────────────

const Section=({title,children})=>(
  <div style={{marginBottom:24}}>
    <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:1,textTransform:"uppercase",marginBottom:8,paddingHorizontal:16}}>{title}</div>
    <div style={{background:"white",borderRadius:14,border:`1px solid ${C.border}`,overflow:"hidden"}}>{children}</div>
  </div>
);

const Row=({label,sub,right,noBorder=false,onClick})=>(
  <div className={onClick?"tap":undefined} onClick={onClick} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 16px",borderBottom:noBorder?"none":`1px solid ${C.border}`,cursor:onClick?"pointer":undefined}}>
    <div style={{flex:1,marginRight:12}}>
      <div style={{fontSize:14,fontWeight:500,color:C.text}}>{label}</div>
      {sub&&<div style={{fontSize:12,color:C.muted,marginTop:2}}>{sub}</div>}
    </div>
    {right}
  </div>
);

const SegControl=({options,value,onChange})=>(
  <div style={{display:"flex",background:C.surface,borderRadius:8,padding:2,gap:2}}>
    {options.map(o=>(
      <button key={o.val} onClick={()=>onChange(o.val)} style={{padding:"5px 10px",borderRadius:6,background:value===o.val?"white":"none",border:"none",fontSize:12,fontWeight:value===o.val?600:400,color:value===o.val?C.text:C.muted,boxShadow:value===o.val?"0 1px 3px rgba(0,0,0,0.1)":"none",transition:"all 0.15s"}}>{o.label}</button>
    ))}
  </div>
);

function SettingsScreen({settings,onSave,onBack,onHowTo}){
const [showPw,setShowPw]=useState(false);
const [acct,setAcct]=useState(null);
const [legal,setLegal]=useState(null);
const [s,setS]=useState(settings);
const [uploading,setUploading]=useState(false);
useEffect(()=>{setS(settings);},[settings]);
const handleAvatarUpload=async(e)=>{alert("handler fired");try{const file=e.target.files[0];if(!file){alert("No file selected");return;}setUploading(true);const{data:{user},error:userError}=await supabase.auth.getUser();if(userError||!user){alert("Auth error: "+(userError?.message||"no user"));setUploading(false);return;}const ext=file.name.split('.').pop();const path=`${user.id}/avatar.${ext}`;const{error:uploadError}=await supabase.storage.from('avatars').upload(path,file,{upsert:true});if(uploadError){alert("Upload error: "+uploadError.message);setUploading(false);return;}const{data:urlData}=supabase.storage.from('avatars').getPublicUrl(path);const publicUrl=urlData.publicUrl+'?t='+Date.now();const{error:updateError}=await supabase.from('profiles').update({avatar_url:publicUrl}).eq('id',user.id);if(updateError){alert("Save error: "+updateError.message);setUploading(false);return;}update("avatarUrl",publicUrl);alert("Success!");setUploading(false);}catch(err){alert("Unexpected error: "+err.message);setUploading(false);}};

  const update=(path,val)=>{

    setS(prev=>{
      const next={...prev};
      const keys=path.split(".");
      let obj=next;
      for(let i=0;i<keys.length-1;i++){obj[keys[i]]={...obj[keys[i]]};obj=obj[keys[i]];}
      obj[keys[keys.length-1]]=val;
      return next;
    });
  };

  
  return(
    <div style={{height:"calc(var(--app-h) - 44px)",overflowY:"auto",background:C.surface}}>
      
      {/* Header */}

      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,position:"sticky",top:0,zIndex:5,display:"flex",alignItems:"center",gap:12}}>
        <button className="tap" onClick={()=>{onSave(s);onBack();}} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>Settings</div>
        <button className="tap" onClick={()=>{onSave(s);onBack();}} style={{background:C.blue,border:"none",borderRadius:8,padding:"6px 14px",color:"white",fontSize:13,fontWeight:600}}>Save</button>
      </div>

      <div style={{padding:"20px 16px"}}>

        {/* Profile */}
        <Section title="Profile">
          <Row label="Display Name" sub="Shown on leaderboards and in sessions" right={
            <input value={s.displayName} onChange={e=>update("displayName",e.target.value)}
              style={{border:`1px solid ${C.border}`,borderRadius:8,padding:"6px 10px",fontSize:14,color:C.text,width:140,textAlign:"right",background:C.surface}}/>
          }/>
          <Row label="Category" sub="Used for the Men and Women leaderboards. Optional." right={
            <SegControl options={[{val:"men",label:"Men"},{val:"women",label:"Women"},{val:"none",label:"None"}]} value={s.category||"none"} onChange={v=>update("category",v)}/>
          }/>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 16px"}}>
          <div style={{flex:1,marginRight:12}}>
            <div style={{fontSize:14,fontWeight:500,color:C.text}}>Profile Photo</div>
            <div style={{fontSize:12,color:C.muted,marginTop:2}}>{uploading?"Uploading...":"Tap to change"}</div>
          </div>
          <div style={{position:"relative",width:40,height:40,borderRadius:"50%",overflow:"hidden",background:C.blue,display:"flex",alignItems:"center",justifyContent:"center"}}>
        <input type="file" accept="image/*" onChange={handleAvatarUpload} style={{position:"absolute",inset:0,width:"100%",height:"100%",opacity:0,cursor:"pointer",zIndex:2}}/>
        {s.avatarUrl?<img src={s.avatarUrl} style={{width:"100%",height:"100%",objectFit:"cover",zIndex:1,position:"relative",pointerEvents:"none"}}/>:<Icon.User size={20} color="white"/>}
        </div>

        </div>


        
        </Section>

        {/* Units */}
        <Section title="Units & Display">
          <Row label="Distance & Speed" right={
            <SegControl options={[{val:"metric",label:"km"},{val:"imperial",label:"mi"}]} value={s.units} onChange={v=>update("units",v)}/>
          }/>
          <Row label="Height" sub="Descent on stages" right={
            <SegControl options={[{val:"m",label:"m"},{val:"ft",label:"ft"}]} value={s.heightUnit||"ft"} onChange={v=>update("heightUnit",v)}/>
          }/>
          <Row label="GPS Accuracy" sub={s.gpsAccuracy==="high"?"Best accuracy, more battery":"Balanced accuracy and battery"} noBorder right={
            <SegControl options={[{val:"high",label:"High"},{val:"balanced",label:"Balanced"}]} value={s.gpsAccuracy} onChange={v=>update("gpsAccuracy",v)}/>
          }/>
        </Section>

        {/* Notifications */}
        <Section title="Notifications">
          {[
            {key:"newLeaderboard",label:"Leaderboard changes",sub:"When someone beats your time"},
            {key:"sessionInvite",label:"Session invites",sub:"When a mate creates a session"},
            {key:"courseRecord",label:"Course records",sub:"When you set a new CR"},
            {key:"ridesOnMine",label:"Rides on your stages",sub:"A daily summary when others ride your stages"},
            {key:"newFollower",label:"New followers",sub:"When someone follows you"},
            {key:"weeklyDigest",label:"Weekly digest",sub:"Summary of your activity",last:true},
          ].map(({key,label,sub,last})=>(
            <Row key={key} label={label} sub={sub} noBorder={last} right={
              <Toggle value={s.notifications[key]!==false} onChange={v=>update(`notifications.${key}`,v)}/>
            }/>
          ))}
        </Section>

        {/* Privacy */}
        <Section title="Privacy">
          <Row label="Default Stage Privacy" right={
            <SegControl options={[{val:"private",label:"Private"},{val:"group",label:"Group"},{val:"public",label:"Public"}]} value={s.privacy.defaultStagePrivacy} onChange={v=>update("privacy.defaultStagePrivacy",v)}/>
          }/>
          <Row label="Show on leaderboards" sub="Others can see your times" right={
            <Toggle value={s.privacy.showOnLeaderboard} onChange={v=>update("privacy.showOnLeaderboard",v)}/>
          }/>
          <Row label="Share activity to feed" sub="Your rides appear in mates' feeds" noBorder right={
            <Toggle value={s.privacy.shareActivity} onChange={v=>update("privacy.shareActivity",v)}/>
          }/>
        </Section>

        {/* Help */}
        <Section title="Help">
          <button className="tap" onClick={onHowTo} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"14px 16px",background:"none",border:"none",textAlign:"left"}}>
            <Icon.Lightning size={18} color={C.blue}/>
            <div style={{flex:1,fontSize:14,fontWeight:500,color:C.text}}>How Rivl works</div>
            <Icon.ChevronRight/>
          </button>
        </Section>

        {/* Danger zone */}
        <Section title="Legal">
          {[["terms","Terms of use"],["privacy","Privacy policy"]].map(([k,l],i)=>(
            <button key={k} className="tap" onClick={()=>setLegal(k)} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 16px",background:"none",border:"none",borderBottom:i<1?`1px solid ${C.border}`:"none",textAlign:"left"}}>
              <div style={{fontSize:14,fontWeight:500,color:C.text}}>{l}</div>
              <Icon.ChevronRight/>
            </button>
          ))}
        </Section>

        <Section title="Account">
          <button className="tap" onClick={()=>setShowPw(true)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"14px 16px",background:"none",border:"none",borderBottom:`1px solid ${C.border}`,textAlign:"left"}}>
            <div style={{flex:1}}><div style={{fontSize:14,fontWeight:500,color:C.text}}>Change password</div><div style={{fontSize:12,color:C.muted,marginTop:2}}>Set a new password for your account</div></div>
            <Icon.ChevronRight/>
          </button>
          <Row label="Export my data" sub="Download everything Rivl holds about you" onClick={()=>setAcct("export")} right={<Icon.ChevronRight/>}/>
          <Row label="Clear all times" sub="Remove all your stage times" right={<Icon.ChevronRight/>}/>
          <Row label="Delete account" sub="Permanently delete everything" noBorder onClick={()=>setAcct("delete")} right={
            <div style={{fontSize:13,fontWeight:600,color:C.red}}>Delete</div>
          }/>
        </Section>

        <div style={{textAlign:"center",padding:"8px 0 32px"}}>
          <div style={{fontSize:12,color:C.muted}}>Rivl v1.0.0 · Made for mountain bikers</div>
        {showPw&&<NewPasswordScreen onDone={()=>setShowPw(false)} onCancel={()=>setShowPw(false)}/>}
        {acct==="export"&&<ExportDataScreen onBack={()=>setAcct(null)}/>}
        {acct==="delete"&&<DeleteAccountScreen onBack={()=>setAcct(null)} onExport={()=>setAcct("export")}/>}
        {legal&&<LegalScreen kind={legal} onBack={()=>setLegal(null)}/>}
        </div>
      </div>
    </div>
  );
}

function MapboxStyleMap({center,zoom,flyToTrigger,width:W,height:H,stages=[],courses=[],userPos,userHeading,onStagePress,diffFilter,visibleIds}){
  const mapContainer=useRef(null);
  const map=useRef(null);
  const gateMarkersRef=useRef([]);
  const markerStagesRef=useRef([]);
  const diffFilterRef=useRef(diffFilter);
  const visibleIdsRef=useRef(visibleIds);
  const userMarkerRef=useRef(null);
  const userMarkerInnerRef=useRef(null);
  const onStagePressRef=useRef(onStagePress);
  useEffect(()=>{onStagePressRef.current=onStagePress;},[onStagePress]);

  useEffect(()=>{
    if(map.current)return;
    const token=import.meta.env.VITE_MAPBOX_TOKEN;
    if(!token)return;
    import('https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js').then(()=>{
      const mapboxgl=window.mapboxgl;
      mapboxgl.accessToken=token;
      map.current=new mapboxgl.Map({
        container:mapContainer.current,
        style:'mapbox://styles/mapbox/outdoors-v12',
        center:[center.lng,center.lat],
        zoom:zoom,
      });
            map.current.on('load',()=>{
        const pinCanvas=document.createElement('canvas');
pinCanvas.width=24;pinCanvas.height=24;
const ctx=pinCanvas.getContext('2d');
ctx.fillStyle='#2563EB';
ctx.beginPath();
ctx.moveTo(13,2);
ctx.lineTo(3,14);
ctx.lineTo(12,14);
ctx.lineTo(11,22);
ctx.lineTo(21,10);
ctx.lineTo(12,10);
ctx.closePath();
ctx.fill();
map.current.addImage('stage-pin',ctx.getImageData(0,0,24,24));

                // Add stages as lines
        const midpointFeatures=[];
        gateMarkersRef.current=[];markerStagesRef.current=[];

                stages.forEach(stage=>{

          const diffColors={blue:'#2563EB',blue2:'#2563EB',red:'#DC2626',red2:'#DC2626',black:'#1A1A1A',black2:'#1A1A1A'};
          const stageColor=diffColors[stage.difficulty]||'#2563EB';
          const startEl=document.createElement('div');startEl.innerHTML=`<div style="width:18px;height:18px;transform-origin:center;transition:transform 0.1s ease;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.35));"><svg width="14" height="18" viewBox="0 0 18 24" style="display:block;margin:0 auto;overflow:visible"><path d="M9 1L17 12 9 23 1 12z" fill="${stageColor}" stroke="white" stroke-width="2.6" stroke-linejoin="round"/></svg></div>`;
          new mapboxgl.Marker({element:startEl}).setLngLat([stage.start.lng,stage.start.lat]).addTo(map.current);
          gateMarkersRef.current.push(startEl.firstElementChild);markerStagesRef.current.push({el:startEl,id:String(stage.id),difficulty:stage.difficulty||'blue'});
          const finishEl=document.createElement('div');finishEl.innerHTML='<div style="width:18px;height:18px;border-radius:50%;background:white;border:2px solid #1A1A1A;box-shadow:0 2px 6px rgba(0,0,0,0.3);overflow:hidden;transform-origin:center;transition:transform 0.1s ease;"><svg width="14" height="14" viewBox="0 0 8 8"><rect width="2" height="2" fill="#1A1A1A"/><rect x="4" width="2" height="2" fill="#1A1A1A"/><rect x="2" y="2" width="2" height="2" fill="#1A1A1A"/><rect x="6" y="2" width="2" height="2" fill="#1A1A1A"/><rect y="4" width="2" height="2" fill="#1A1A1A"/><rect x="4" y="4" width="2" height="2" fill="#1A1A1A"/><rect x="2" y="6" width="2" height="2" fill="#1A1A1A"/><rect x="6" y="6" width="2" height="2" fill="#1A1A1A"/></svg></div>';
          new mapboxgl.Marker({element:finishEl}).setLngLat([stage.finish.lng,stage.finish.lat]).addTo(map.current);
          gateMarkersRef.current.push(finishEl.firstElementChild);markerStagesRef.current.push({el:finishEl,id:String(stage.id),difficulty:stage.difficulty||'blue'});

                              let midLat,midLng;
                if(stage.line_coords&&stage.line_coords.length>1){
            const raw=stage.line_coords;
            const coords=[raw[0]];
            for(let i=1;i<raw.length;i++){
              if(haversine(coords[coords.length-1],raw[i])<100){coords.push(raw[i]);}
            }
            if(coords.length<2)coords.push(raw[raw.length-1]);
            let totalLen=0;

            const segLens=[];
            for(let i=0;i<coords.length-1;i++){const d=haversine(coords[i],coords[i+1]);segLens.push(d);totalLen+=d;}
            const halfLen=totalLen/2;
            let acc=0,midPoint=coords[0];
            for(let i=0;i<segLens.length;i++){
              if(acc+segLens[i]>=halfLen){
                const remain=halfLen-acc;
                const frac=segLens[i]>0?remain/segLens[i]:0;
                midPoint={lat:coords[i].lat+(coords[i+1].lat-coords[i].lat)*frac,lng:coords[i].lng+(coords[i+1].lng-coords[i].lng)*frac};
                break;
              }
              acc+=segLens[i];
            }
            midLat=midPoint.lat;
            midLng=midPoint.lng;
          } else {
            midLat=(stage.start.lat+stage.finish.lat)/2;
            midLng=(stage.start.lng+stage.finish.lng)/2;
          }

          midpointFeatures.push({type:'Feature',properties:{stageId:String(stage.id),name:stage.name,difficulty:stage.difficulty||'blue'},geometry:{type:'Point',coordinates:[midLng,midLat]}});

                    if(stage.line_coords&&stage.line_coords.length>1){

            const id='line-'+stage.id;
            map.current.addSource(id,{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:stage.line_coords.map(c=>[c.lng,c.lat])}}});
            map.current.addLayer({id,type:'line',source:id,paint:{'line-color':stageColor,'line-width':3,'line-opacity':0.9}});
          }
        });

        const updateGateMarkerScale=()=>{
          const scale=gateMarkerScale(map.current.getZoom());
          gateMarkersRef.current.forEach(el=>{if(el)el.style.transform=`scale(${scale})`;});
        };
        map.current.on('zoom',updateGateMarkerScale);
        updateGateMarkerScale();

              if(midpointFeatures.length>0){
          map.current.addSource('stage-midpoints',{type:'geojson',data:{type:'FeatureCollection',features:midpointFeatures}});
          map.current.addLayer({id:'stage-midpoints-icon',type:'symbol',source:'stage-midpoints',layout:{'icon-image':'stage-pin','icon-size':['interpolate',['linear'],['zoom'],10,0.35,14,0.55,18,0.85],'icon-anchor':'center','icon-allow-overlap':true,'text-field':['get','name'],'text-size':['interpolate',['linear'],['zoom'],10,9,14,12,18,15],'text-offset':[1.1,0],'text-anchor':'left','text-allow-overlap':true},paint:{'text-color':'#1A1A1A','text-halo-color':'#ffffff','text-halo-width':1.4}});
                    map.current.on('click','stage-midpoints-icon',e=>{
            const stageId=e.features[0].properties.stageId;
            const stage=stages.find(s=>String(s.id)===stageId);
            if(stage&&onStagePressRef.current)onStagePressRef.current(stage);
          });
        }
        applyDiffFilter(diffFilterRef.current);
        // User dot (direction-aware)
        if(userPos){
          const userEl=document.createElement('div');
          userEl.style.cssText='width:34px;height:34px;';
          const inner=document.createElement('div');
          inner.style.cssText='width:100%;height:100%;transition:transform 0.3s ease;';
          inner.innerHTML='<svg width="34" height="34" viewBox="0 0 34 34"><polygon points="17,2 25,17 17,12 9,17" fill="#2563EB" opacity="0.85"/><circle cx="17" cy="17" r="7" fill="#2563EB" stroke="white" stroke-width="3"/></svg>';
          userEl.appendChild(inner);
          userMarkerRef.current=new mapboxgl.Marker({element:userEl}).setLngLat([userPos.lng,userPos.lat]).addTo(map.current);
          userMarkerInnerRef.current=inner;
        }
     
      });
    });
  },[]);
  

    const applyDiffFilter=(f)=>{
    const m=map.current;
    if(!m)return;
    const keys=Object.keys(f||{});
    const vis=visibleIdsRef.current;
    const show=(d,sid)=>(keys.length===0||!!(f&&f[d||'blue']))&&(!vis||vis.includes(String(sid)));
    stages.forEach(s=>{const id='line-'+s.id;if(m.getLayer(id))m.setLayoutProperty(id,'visibility',show(s.difficulty,s.id)?'visible':'none');});
    markerStagesRef.current.forEach(x=>{x.el.style.display=show(x.difficulty,x.id)?'':'none';});
    if(m.getLayer('stage-midpoints-icon')){const conds=[];if(keys.length)conds.push(['in',['get','difficulty'],['literal',keys]]);if(vis)conds.push(vis.length?['in',['get','stageId'],['literal',vis]]:['==',['get','stageId'],'__none__']);m.setFilter('stage-midpoints-icon',conds.length===0?null:conds.length===1?conds[0]:['all',...conds]);}
  };
  const visKey=visibleIds?visibleIds.join('|'):null;
  useEffect(()=>{diffFilterRef.current=diffFilter;visibleIdsRef.current=visibleIds;applyDiffFilter(diffFilter);},[diffFilter,visKey]);
  useEffect(()=>{if(map.current&&flyToTrigger)map.current.flyTo({center:[center.lng,center.lat],zoom:zoom,essential:true});},[flyToTrigger]);

  useEffect(()=>{
    if(!userMarkerRef.current||!userPos)return;
    userMarkerRef.current.setLngLat([userPos.lng,userPos.lat]);
    if(userMarkerInnerRef.current)userMarkerInnerRef.current.style.transform=`rotate(${userHeading||0}deg)`;
  },[userPos,userHeading]);


  return(
    <div style={{position:"absolute",inset:0}}>
      <link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet"/>
      <div ref={mapContainer} style={{width:"100%",height:"100%"}}/>
    </div>
  );
}



// ── Avatar ────────────────────────────────────────────────────────────────────
function Avatar({size=40,url=null}){return <div style={{width:size,height:size,borderRadius:"50%",background:C.surface,border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,overflow:"hidden"}}>{url?<img src={url} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<Icon.User size={size*0.5} color={C.muted}/>}</div>;
}

// ── Sections ──────────────────────────────────────────────────────────────────
// A section is a piece of a stage line (start + finish point on the line). No leaderboard: you see your own
// times through it, worked out from the GPS traces of your runs (run_traces / run_trace_history).
const SEC_MUTED="#9A9CA4";
function lineCum(coords){const c=[0];for(let i=1;i<coords.length;i++)c.push(c[i-1]+haversine(coords[i-1],coords[i]));return c;}
function lineAt(coords,cum,m){
  const tot=cum[cum.length-1];m=Math.max(0,Math.min(tot,m));
  let i=1;while(i<cum.length-1&&cum[i]<m)i++;
  const a=coords[i-1],b=coords[i],seg=cum[i]-cum[i-1],f=seg>0?(m-cum[i-1])/seg:0;
  return{lat:a.lat+(b.lat-a.lat)*f,lng:a.lng+(b.lng-a.lng)*f};
}
function lineSlice(coords,cum,m0,m1){
  const out=[lineAt(coords,cum,m0)];
  for(let i=0;i<coords.length;i++)if(cum[i]>m0&&cum[i]<m1)out.push(coords[i]);
  out.push(lineAt(coords,cum,m1));return out;
}
// metres along the line of the point on the line nearest pt
function lineDistOf(coords,cum,pt){
  let best=Infinity,at=0;
  for(let i=1;i<coords.length;i++){
    const a=metersOffset(pt,coords[i-1]),b=metersOffset(pt,coords[i]);
    const dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;
    let t=l2?-(a.x*dx+a.y*dy)/l2:0;t=Math.max(0,Math.min(1,t));
    const d=Math.hypot(a.x+t*dx,a.y+t*dy);
    if(d<best){best=d;at=cum[i-1]+t*(cum[i]-cum[i-1]);}
  }
  return at;
}
// time (ms) a saved run spent between a section's start and finish; null if the trace doesn't pass both
function sectionTimeFromTrace(points,sec){
  if(!Array.isArray(points)||points.length<3)return null;
  const P=points.map(p=>({ts:p[0],lat:p[1],lng:p[2]}));
  const S={lat:sec.start_lat,lng:sec.start_lng},F={lat:sec.finish_lat,lng:sec.finish_lng};
  const pass=(gate,from)=>{let best=null;for(let i=Math.max(1,from);i<P.length;i++){const c=segClosest(P[i-1],P[i],gate);if(!best||c.d<best.d)best={d:c.d,ts:c.ts,i};}return best;};
  const s=pass(S,1);if(!s||s.d>40)return null;
  const f=pass(F,s.i);if(!f||f.d>40)return null;
  const ms=Math.round(f.ts-s.ts);
  return ms>500?ms:null;
}
function fmtSecDist(m,units){if(m===null||m===undefined)return"—";return units==="imperial"?`${Math.round(m*3.28084)} ft`:m>=1000?`${(m/1000).toFixed(2)} km`:`${Math.round(m)} m`;}
function fmtSecDelta(ms){return`${ms>0?"+":"−"}${(Math.abs(ms)/1000).toFixed(2)}`;}
function secRunDate(iso){if(!iso)return"Best run";const d=new Date(iso);return d.toDateString()===new Date().toDateString()?"Today":d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});}
const SEC_BOLT='<svg width="19" height="19" viewBox="0 0 24 24" style="display:block"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="#2563EB" stroke="#fff" stroke-width="4.5" stroke-linejoin="round" paint-order="stroke"/></svg>';
const SEC_DOT_S='<div style="width:13px;height:13px;border-radius:50%;background:#fff;border:2.5px solid #2563EB;box-sizing:border-box"></div>';
const SEC_DOT_F='<div style="width:13px;height:13px;border-radius:50%;background:#2563EB;border:2px solid #fff;box-sizing:border-box"></div>';
// small, non-interactive Mapbox map of the stage (grey line). Resolves to the map, or null if it can't load.
function secMapInit(container,coords){
  const token=import.meta.env.VITE_MAPBOX_TOKEN;
  if(!token||!container)return Promise.resolve(null);
  return import('https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js').then(()=>{
    const mapboxgl=window.mapboxgl;mapboxgl.accessToken=token;
    const lats=coords.map(c=>c.lat),lngs=coords.map(c=>c.lng);
    const map=new mapboxgl.Map({container,style:'mapbox://styles/mapbox/outdoors-v12',interactive:false,bounds:[[Math.min(...lngs),Math.min(...lats)],[Math.max(...lngs),Math.max(...lats)]],fitBoundsOptions:{padding:38}});
    return new Promise(res=>map.on('load',()=>{
      map.addSource('sec-line',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:coords.map(c=>[c.lng,c.lat])}}});
      map.addLayer({id:'sec-line-case',type:'line',source:'sec-line',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#fff','line-width':5,'line-opacity':0.8}});
      map.addLayer({id:'sec-line-base',type:'line',source:'sec-line',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#6F7680','line-width':2.5}});
      res(map);
    }));
  }).catch(()=>null);
}
const secMarkerEl=html=>{const d=document.createElement('div');d.innerHTML=html;return d.firstChild;};

// Builder map: grey stage line, blue section, Rivl bolt follows the slider
function SectionBuilderMap({stage,coords,cum,step,startM,pos,units}){
  const box=useRef(null),mapRef=useRef(null),mk=useRef({});
  const [ready,setReady]=useState(false);
  useEffect(()=>{
    let dead=false;
    secMapInit(box.current,coords).then(map=>{
      if(!map)return;
      if(dead){map.remove();return;}
      const g=window.mapboxgl;
      map.addSource('sec-hi',{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:[]}}});
      map.addLayer({id:'sec-hi-layer',type:'line',source:'sec-hi',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':C.blue,'line-width':5}});
      const p0=[coords[0].lng,coords[0].lat];
      mk.current={bolt:new g.Marker({element:secMarkerEl(SEC_BOLT)}).setLngLat(p0),s:new g.Marker({element:secMarkerEl(SEC_DOT_S)}).setLngLat(p0),f:new g.Marker({element:secMarkerEl(SEC_DOT_F)}).setLngLat(p0)};
      mapRef.current=map;setReady(true);
    });
    return()=>{dead=true;if(mapRef.current){mapRef.current.remove();mapRef.current=null;}};
  },[]);
  useEffect(()=>{
    const map=mapRef.current;if(!ready||!map)return;
    const m=mk.current,hi=map.getSource('sec-hi'),ll=d=>{const p=lineAt(coords,cum,d);return[p.lng,p.lat];};
    if(step===1||startM===null){hi.setData({type:'Feature',geometry:{type:'LineString',coordinates:[]}});m.s.remove();}
    else{hi.setData({type:'Feature',geometry:{type:'LineString',coordinates:lineSlice(coords,cum,startM,pos).map(p=>[p.lng,p.lat])}});m.s.setLngLat(ll(startM)).addTo(map);}
    if(step===3){m.bolt.remove();m.f.setLngLat(ll(pos)).addTo(map);}
    else{m.f.remove();m.bolt.setLngLat(ll(pos)).addTo(map);}
  },[ready,step,startM,pos]);
  return(
    <div style={{position:"relative",width:"100%",height:236,borderRadius:22,overflow:"hidden",background:"#E3EAE0",boxShadow:"inset 0 0 0 1px rgba(0,0,0,0.06)"}}>
      <link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet"/>
      <div ref={box} style={{position:"absolute",inset:0}}/>
      <div style={{position:"absolute",left:12,top:12,zIndex:2,display:"flex",alignItems:"center",gap:7,padding:"7px 11px 7px 9px",borderRadius:999,background:"rgba(255,255,255,0.82)",WebkitBackdropFilter:"blur(10px) saturate(1.4)",backdropFilter:"blur(10px) saturate(1.4)",boxShadow:"0 1px 3px rgba(0,0,0,0.12)",fontSize:12,fontWeight:600,color:C.text,whiteSpace:"nowrap",maxWidth:"calc(100% - 24px)"}}>
        <svg width="12" height="12" viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill={C.blue}/></svg>
        <span style={{overflow:"hidden",textOverflow:"ellipsis"}}>{stage.name}</span><span style={{color:"#55565C",fontWeight:500}}>{fmtSecDist(cum[cum.length-1],units)}</span>
      </div>
    </div>
  );
}

// The slider: black grip handle, thin rail, blue fill from the start point to the handle
function SectionSlider({value,total,fillFrom,onChange}){
  const box=useRef(null);
  const [drag,setDrag]=useState(false);
  const fromX=x=>{const r=box.current.getBoundingClientRect();onChange(Math.max(0,Math.min(1,(x-r.left)/r.width))*total);};
  const pc=v=>`${Math.max(0,Math.min(100,v/total*100))}%`;
  return(
    <div tabIndex={0} role="slider" aria-label="Position along the stage" aria-valuemin={0} aria-valuemax={total} aria-valuenow={Math.round(value)}
      onKeyDown={e=>{if(e.key==="ArrowLeft"){e.preventDefault();onChange(value-5);}if(e.key==="ArrowRight"){e.preventDefault();onChange(value+5);}}}
      style={{margin:"0 2px",touchAction:"none",cursor:drag?"grabbing":"grab",userSelect:"none",WebkitUserSelect:"none",outline:"none"}}>
      <div ref={box} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);setDrag(true);fromX(e.clientX);}} onPointerMove={e=>{if(drag)fromX(e.clientX);}} onPointerUp={()=>setDrag(false)} onPointerCancel={()=>setDrag(false)} style={{position:"relative",height:36,margin:"0 12px"}}>
        <div style={{position:"absolute",left:-12,right:-12,top:16,height:4,borderRadius:2,background:"#E4E6EB"}}/>
        {fillFrom!==null&&<div style={{position:"absolute",top:16,height:4,borderRadius:2,background:C.blue,left:pc(fillFrom),width:`${Math.max(0,(value-fillFrom)/total*100)}%`}}/>}
        <div style={{position:"absolute",top:9,left:pc(value),width:24,height:18,marginLeft:-12,borderRadius:9,background:"#111",display:"flex",alignItems:"center",justifyContent:"center",transform:drag?"scale(1.1)":"none",transition:"transform .12s ease"}}>
          {[0,1,2].map(k=><i key={k} style={{display:"block",width:2,height:8,borderRadius:1,background:"#fff",margin:"0 1.5px"}}/>)}
        </div>
      </div>
      <div style={{display:"flex",justifyContent:"space-between",margin:"3px 12px 0",fontSize:10,fontWeight:500,letterSpacing:0.2,color:SEC_MUTED}}><span>Start</span><span>Finish</span></div>
    </div>
  );
}

// Section builder (opens from "Add section" on the stage's Sections card)
function SectionsSheet({stage,user,units,onClose}){
  const coords=useMemo(()=>stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish],[stage]);
  const cum=useMemo(()=>lineCum(coords),[coords]);
  const total=Math.max(30,Math.round(cum[cum.length-1]));
  const [step,setStep]=useState(1);
  const [startM,setStartM]=useState(null);
  const [pos,setPos]=useState(()=>Math.round(total*0.35/5)*5);
  const [name,setName]=useState("");
  const [focus,setFocus]=useState(false);
  const [saving,setSaving]=useState(false);
  const lo=step===1?0:(startM||0)+10,hi=step===1?total-10:total;
  const setP=m=>setPos(Math.max(lo,Math.min(hi,Math.round(m/5)*5)));
  const canGo=step<3||(name.trim().length>0&&!saving);
  const go=async()=>{
    if(step===1){setStartM(pos);setPos(Math.min(total,pos+20));setStep(2);return;}
    if(step===2){setStep(3);return;}
    const nm=name.trim();if(!nm||saving)return;
    const p0=lineAt(coords,cum,startM),p1=lineAt(coords,cum,pos);
    setSaving(true);
    const{error}=await supabase.from('stage_sections').insert({stage_id:stage.id,name:nm,start_lat:p0.lat,start_lng:p0.lng,finish_lat:p1.lat,finish_lng:p1.lng,created_by:user.id});
    setSaving(false);
    if(error){alert("Couldn't save section: "+error.message);return;}
    onClose();
  };
  const again=()=>{setStep(1);setPos(startM===null?pos:startM);setName("");};
  const vStart=startM!==null?startM:step===1?pos:null;
  const vFin=step>=2?pos:null;
  const vLen=vStart!==null&&vFin!==null?vFin-vStart:null;
  const cells=[["Start",vStart,step===1],["Finish",vFin,step===2],["Length",vLen,false]];
  return(
    <div style={{padding:"0 20px 40px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0 14px"}}>
        <div style={{fontSize:12,fontWeight:600,letterSpacing:1.1,textTransform:"uppercase",color:SEC_MUTED}}>{step===3?"New section":`New section · ${step} of 2`}</div>
        <button className="tap" onClick={onClose} style={{background:C.surface,border:"none",borderRadius:999,padding:"8px 15px",color:C.text,fontSize:13,fontWeight:600}}>Done</button>
      </div>
      <SectionBuilderMap stage={stage} coords={coords} cum={cum} step={step} startM={startM} pos={pos} units={units}/>
      <div style={{marginTop:14,display:"grid",gridTemplateColumns:"1fr 1fr 1fr",background:C.surface,borderRadius:18,padding:"10px 0"}}>
        {cells.map(([l,v,on],k)=>(
          <div key={l} style={{padding:"0 14px",position:"relative"}}>
            {k>0&&<div style={{position:"absolute",left:0,top:3,bottom:3,width:1,background:"#E3E4E8"}}/>}
            <div style={{fontSize:9,fontWeight:600,letterSpacing:0.9,textTransform:"uppercase",color:on?C.blue:SEC_MUTED}}>{l}</div>
            <div style={{marginTop:3,fontSize:13,fontWeight:600,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap",color:v!==null?C.text:SEC_MUTED}}>{fmtSecDist(v,units)}</div>
          </div>
        ))}
      </div>
      {step<3?(
        <div style={{marginTop:18}}>
          <div style={{textAlign:"center",fontSize:13,fontWeight:600,letterSpacing:-0.1,color:C.blue,marginBottom:2}}>{step===1?"← Drag for start →":"← Drag for finish →"}</div>
          <SectionSlider value={pos} total={total} fillFrom={step===2?startM:null} onChange={setP}/>
        </div>
      ):(
        <div style={{marginTop:20}}>
          <div style={{fontSize:10,fontWeight:600,letterSpacing:1,textTransform:"uppercase",color:SEC_MUTED,margin:"0 2px 8px"}}>Name</div>
          <input value={name} maxLength={40} onChange={e=>setName(e.target.value)} onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} placeholder="e.g. Sprint 2" autoComplete="off" style={{width:"100%",boxSizing:"border-box",border:"none",borderRadius:16,padding:"16px 18px",fontSize:17,fontWeight:500,letterSpacing:-0.2,color:C.text,background:focus?"#fff":C.surface,boxShadow:`inset 0 0 0 1.5px ${focus?C.blue:"transparent"}`,outline:"none"}}/>
        </div>
      )}
      <button className="tap" onClick={go} disabled={!canGo} style={{width:"100%",marginTop:22,height:54,borderRadius:17,border:"none",fontSize:16,fontWeight:600,letterSpacing:-0.2,background:canGo?"#fff":C.surface,color:canGo?C.blue:SEC_MUTED,boxShadow:canGo?`inset 0 0 0 1.5px ${C.blue}`:"none"}}>{step===1?"Place start":step===2?"Place finish":saving?"Saving…":"Save section"}</button>
      {step>1&&<button className="tap" onClick={again} style={{display:"block",margin:"12px auto 0",background:"none",border:"none",color:"#55565C",fontSize:14,fontWeight:500,padding:"4px 10px"}}>Start again</button>}
    </div>
  );
}

// Map of the stage with each section picked out in blue and a numbered pin; tap a pin to pick a section
function SectionsOverviewMap({coords,cum,secs,sel,onSelect}){
  const box=useRef(null),mapRef=useRef(null),pins=useRef([]),selRef=useRef(onSelect);
  const [ready,setReady]=useState(false);
  useEffect(()=>{selRef.current=onSelect;});
  useEffect(()=>{
    let dead=false;
    secMapInit(box.current,coords).then(map=>{
      if(!map)return;
      if(dead){map.remove();return;}
      const g=window.mapboxgl;
      map.addSource('sec-all',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
      map.addLayer({id:'sec-all-layer',type:'line',source:'sec-all',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':C.blue,'line-width':5,'line-opacity':['case',['==',['get','dim'],1],0.3,1]}});
      pins.current=secs.map((s,i)=>{
        const el=document.createElement('div');
        el.style.cssText='width:24px;height:24px;border-radius:50%;background:#2563EB;border:2px solid #fff;color:#fff;font:700 12px/20px -apple-system,BlinkMacSystemFont,sans-serif;text-align:center;box-sizing:border-box;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.25)';
        el.textContent=String(i+1);
        el.addEventListener('click',e=>{e.stopPropagation();selRef.current(i);});
        const p=lineAt(coords,cum,(s.a+s.b)/2);
        return new g.Marker({element:el,offset:[0,-16]}).setLngLat([p.lng,p.lat]).addTo(map);
      });
      mapRef.current=map;setReady(true);
    });
    return()=>{dead=true;if(mapRef.current){mapRef.current.remove();mapRef.current=null;}};
  },[]);
  useEffect(()=>{
    const map=mapRef.current;if(!ready||!map)return;
    map.getSource('sec-all').setData({type:'FeatureCollection',features:secs.map((s,i)=>({type:'Feature',properties:{dim:sel>=0&&sel!==i?1:0},geometry:{type:'LineString',coordinates:lineSlice(coords,cum,s.a,s.b).map(p=>[p.lng,p.lat])}}))});
    pins.current.forEach((m,i)=>{m.getElement().style.opacity=sel<0||sel===i?"1":"0.35";});
  },[ready,sel]);
  return(
    <div style={{position:"relative",width:"100%",height:210,borderRadius:16,overflow:"hidden",background:"#E3EAE0",boxShadow:"inset 0 0 0 1px rgba(0,0,0,0.06)"}}>
      <link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet"/>
      <div ref={box} style={{position:"absolute",inset:0}}/>
    </div>
  );
}

let sectionsCardOpenFor=null; // keeps the card open when you come back from the builder
// Stage details card: map of the sections + a drop-down box per section with your own times
function StageSectionsCard({stage,user,units,onAdd}){
  const [open,setOpen]=useState(sectionsCardOpenFor===stage.id);
  const [rows,setRows]=useState(null);
  const [runs,setRuns]=useState(null);
  const [sel,setSel]=useState(-1);
  const isCreator=!!(user&&stage.created_by&&stage.created_by===user.id);
  const coords=useMemo(()=>stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish],[stage]);
  const cum=useMemo(()=>lineCum(coords),[coords]);
  useEffect(()=>{
    let off=false;
    supabase.from('stage_sections').select('*').eq('stage_id',stage.id).then(({data})=>{if(!off)setRows(data||[]);});
    return()=>{off=true;};
  },[stage.id]);
  const secs=useMemo(()=>(rows||[]).map(s=>{
    const x=lineDistOf(coords,cum,{lat:s.start_lat,lng:s.start_lng}),y=lineDistOf(coords,cum,{lat:s.finish_lat,lng:s.finish_lng});
    const a=Math.min(x,y),b=Math.max(x,y),p0=lineAt(coords,cum,a),p1=lineAt(coords,cum,b);
    return{id:s.id,name:s.name,a,b,len:b-a,start_lat:p0.lat,start_lng:p0.lng,finish_lat:p1.lat,finish_lng:p1.lng};
  }).sort((p,q)=>p.a-q.a),[rows,coords,cum]);
  const n=secs.length;
  const wantRuns=open&&n>0&&!!user;
  useEffect(()=>{
    if(!wantRuns||runs)return;
    let off=false;
    (async()=>{
      let list=[];
      try{const{data}=await supabase.from('run_trace_history').select('time_ms,created_at,points').eq('user_id',user.id).eq('stage_id',String(stage.id)).order('created_at',{ascending:false}).limit(20);list=data||[];}catch(e){}
      try{const{data}=await supabase.from('run_traces').select('time_ms,points').eq('user_id',user.id).eq('stage_id',String(stage.id)).maybeSingle();if(data&&!list.some(r=>r.time_ms===data.time_ms))list.push({time_ms:data.time_ms,created_at:null,points:data.points});}catch(e){}
      if(!off)setRuns(list);
    })();
    return()=>{off=true;};
  },[wantRuns,stage.id]);
  const splits=useMemo(()=>secs.map(sec=>{
    const all=(runs||[]).map(r=>({created_at:r.created_at,ms:sectionTimeFromTrace(r.points,sec)})).filter(x=>x.ms!==null);
    const dated=all.filter(x=>x.created_at).sort((p,q)=>new Date(q.created_at)-new Date(p.created_at));
    return{best:all.length?Math.min(...all.map(x=>x.ms)):null,latest:dated.length?dated[0].ms:null,recent:dated.slice(0,5)};
  }),[secs,runs]);
  const r=22,circ=2*Math.PI*r;
  const toggle=()=>{setOpen(o=>!o);};
  const add=()=>{sectionsCardOpenFor=stage.id;onAdd&&onAdd();};
  return(
    <div style={{margin:"16px 16px 0",background:C.surface,borderRadius:16,border:`1px solid ${C.border}`,overflow:"hidden"}}>
      <button className="tap" onClick={toggle} style={{width:"100%",display:"flex",alignItems:"center",gap:16,padding:"18px 16px",background:C.surface,border:"none",textAlign:"left"}}>
        <div style={{position:"relative",width:56,height:56,flexShrink:0}}>
          <svg width="56" height="56" viewBox="0 0 56 56" style={{transform:"rotate(-90deg)"}}>
            <circle cx="28" cy="28" r={r} fill="none" stroke={n>0?C.blue:C.border} strokeWidth="6"/>
          </svg>
          <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:17,fontWeight:800,letterSpacing:-0.5,color:C.text}}>{n}</div>
        </div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:16,fontWeight:700,color:C.text}}>Sections</div>
          <div style={{fontSize:12,color:C.muted,marginTop:4}}>{rows===null?"":n>0?`${n} section${n===1?"":"s"} · your times`:"No sections yet"}</div>
        </div>
        {open?<Icon.ChevronUp size={16} color={C.mutedL}/>:<Icon.ChevronDown size={16} color={C.mutedL}/>}
      </button>
      {open&&(
        <div style={{padding:"0 12px 12px"}}>
          {n>0&&<SectionsOverviewMap coords={coords} cum={cum} secs={secs} sel={sel} onSelect={i=>setSel(s=>s===i?-1:i)}/>}
          {n===0&&<div style={{background:"#fff",borderRadius:16,padding:"22px 16px",textAlign:"center",fontSize:13,color:C.muted,lineHeight:1.5}}>{isCreator?"Split this stage up into sections, like a sprint or a rock garden.":"This stage has no sections yet."}</div>}
          <div style={{marginTop:n>0?10:0,display:"flex",flexDirection:"column",gap:8}}>
            {secs.map((s,i)=>{
              const on=sel===i,sp=splits[i];
              const dif=sp.best!==null&&sp.latest!==null?sp.latest-sp.best:null;
              const isBest=dif!==null&&dif<5;
              return(
                <div key={s.id} style={{background:"#fff",borderRadius:16,boxShadow:`0 1px 2px rgba(20,24,40,0.05), inset 0 0 0 1.5px ${on?C.blue:"transparent"}`}}>
                  <button className="tap" onClick={()=>setSel(on?-1:i)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"13px 14px",background:"none",border:"none",textAlign:"left"}}>
                    <div style={{width:26,height:26,borderRadius:"50%",background:C.surface,color:SEC_MUTED,fontSize:12,fontWeight:600,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{i+1}</div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:15,fontWeight:600,letterSpacing:-0.2,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{s.name}</div>
                      <div style={{fontSize:12,color:SEC_MUTED}}>{fmtSecDist(s.len,units)}</div>
                    </div>
                    <div style={{textAlign:"right"}}>
                      <div style={{fontSize:16,fontWeight:600,letterSpacing:-0.3,color:C.text,fontVariantNumeric:"tabular-nums"}}>{sp.best!==null?formatTime(sp.best):"—"}</div>
                      <div style={{fontSize:11,color:SEC_MUTED}}>Best</div>
                    </div>
                    {on?<Icon.ChevronUp size={16} color={C.mutedL}/>:<Icon.ChevronDown size={16} color={C.mutedL}/>}
                  </button>
                  {on&&(
                    <div style={{padding:"0 14px 14px"}}>
                      {sp.best===null?(
                        <div style={{background:C.surface,borderRadius:12,padding:"14px",fontSize:12,color:C.muted,lineHeight:1.5,textAlign:"center"}}>{runs===null&&user?"Loading your times…":"Ride this stage with the timer on and your times through this section show up here."}</div>
                      ):(
                        <>
                          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",background:C.surface,borderRadius:12,padding:"10px 0"}}>
                            {[["Best",formatTime(sp.best),C.text],["Latest",sp.latest!==null?formatTime(sp.latest):"—",C.text],["Difference",dif===null?"—":isBest?"Best":fmtSecDelta(dif),dif===null?C.text:isBest?C.green:C.red]].map(([l,v,c],k)=>(
                              <div key={l} style={{padding:"0 12px",position:"relative"}}>
                                {k>0&&<div style={{position:"absolute",left:0,top:2,bottom:2,width:1,background:"#E3E4E8"}}/>}
                                <div style={{fontSize:9,fontWeight:600,letterSpacing:0.9,textTransform:"uppercase",color:SEC_MUTED}}>{l}</div>
                                <div style={{marginTop:3,fontSize:14,fontWeight:600,letterSpacing:-0.2,color:c,fontVariantNumeric:"tabular-nums"}}>{v}</div>
                              </div>
                            ))}
                          </div>
                          {sp.recent.length>0&&<div style={{fontSize:10,fontWeight:600,letterSpacing:1,textTransform:"uppercase",color:SEC_MUTED,margin:"14px 2px 4px"}}>Recent runs</div>}
                          {sp.recent.map((x,k)=>{const d=x.ms-sp.best,b=d<5;return(
                            <div key={k} style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",padding:"8px 2px",borderTop:k?`1px solid ${C.border}`:"none",fontVariantNumeric:"tabular-nums"}}>
                              <span style={{fontSize:13,color:SEC_MUTED}}>{secRunDate(x.created_at)}</span>
                              <span><span style={{fontSize:14,fontWeight:600,color:C.text}}>{formatTime(x.ms)}</span><span style={{display:"inline-block",minWidth:46,textAlign:"right",marginLeft:10,fontSize:12,fontWeight:600,color:b?C.green:C.red}}>{b?"Best":fmtSecDelta(d)}</span></span>
                            </div>
                          );})}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {isCreator&&<button className="tap" onClick={add} style={{width:"100%",marginTop:10,height:44,borderRadius:14,background:"#fff",border:`1.5px solid ${C.blue}`,color:C.blue,fontSize:14,fontWeight:600}}>Add section</button>}
        </div>
      )}
    </div>
  );
}

const PROGRESS_COLORS=["#2563EB","#15803D","#7C3AED","#0891B2","#DB2777"];
const PROGRESS_PLOT_LEFT=70,PROGRESS_PLOT_RIGHT=255,PROGRESS_PLOT_TOP=6,PROGRESS_PLOT_BOTTOM=108,PROGRESS_LABEL_GAP=13;

function resolveLabelCollisions(items){
  const sorted=[...items].sort((a,b)=>a.y-b.y).map(it=>({...it,labelY:it.y}));
  for(let i=1;i<sorted.length;i++){
    if(sorted[i].labelY<sorted[i-1].labelY+PROGRESS_LABEL_GAP)sorted[i].labelY=sorted[i-1].labelY+PROGRESS_LABEL_GAP;
  }
  return sorted;
}

function pbSeriesFromRuns(runs){
  let best=Infinity;const points=[];
  runs.forEach(r=>{if(r.time_ms<best){best=r.time_ms;points.push({time_ms:r.time_ms,date:r.created_at});}});
  return points;
}

// ── Consistency ───────────────────────────────────────────────────────────────
// Score = how close your recent runs are to your best. Uses your last 5 runs on a stage (min 3).
// Average gap to your best, as a % of your best time; 0% off = 100, 15%+ off = 0.
function consistencyLabel(score){return score>=90?"Locked in":score>=75?"Solid":score>=55?"Variable":"Scattered";}
function consistencyColor(score){return score>=90?C.green:score>=75?C.blue:score>=55?C.yellow:C.red;}
const wetKey=iso=>{const d=new Date(iso);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;};
// Days you marked as wet (table wet_days: user_id, day). Consistency and fatigue compare like with like.
function useWetDays(user){
  const [wet,setWet]=useState(()=>new Set());
  useEffect(()=>{if(!user)return;supabase.from('wet_days').select('day').eq('user_id',user.id).then(({data,error})=>{if(!error&&Array.isArray(data))setWet(new Set(data.map(r=>r.day)));});},[user&&user.id]);
  const toggle=async day=>{
    const on=wet.has(day);
    const{error}=on?await supabase.from('wet_days').delete().eq('user_id',user.id).eq('day',day):await supabase.from('wet_days').insert({user_id:user.id,day});
    if(error){alert(error.message);return;}
    setWet(prev=>{const n=new Set(prev);if(on)n.delete(day);else n.add(day);return n;});
  };
  return{wet,toggle};
}
const medianOf=a=>{const v=[...a].sort((x,y)=>x-y),m=Math.floor(v.length/2);return v.length%2?v[m]:(v[m-1]+v[m])/2;};
// Uses your last 5 runs in the same conditions (wet or dry) as your latest run, min 3. Typical run = the median, and one run more than 10% slower than the rest is left out.
// Consistency v2: the average of your last 5 runs, and how far each run lands from it (as a % of that average).
// 0% → 100, 1.5% → 90, 3% → 75, 5% → 55, 8%+ → 0. A run over 10% slower than the middle run is left out as a mistake.
// Last 3 kept runs each 0.3 s+ faster = 100 "Getting faster". Needs 5 runs in the same conditions; stages under 30 s aren't scored.
const CONS_RUNS=5,CONS_MIN_MS=30000;
// ---- Run conditions: Dry / Damp / Wet for each of your runs, from the weather at the stage on the day you rode (Open-Meteo history). Saved on this device so each run is only looked up once. ----
const RC_KEY='rivl_rc1';
function rcLoad(){try{const o=JSON.parse(localStorage.getItem(RC_KEY)||'{}');return o&&typeof o==='object'?o:{};}catch(e){return {};}}
function rcSave(o){try{localStorage.setItem(RC_KEY,JSON.stringify(o));}catch(e){}}
// hourly rain, temperature and wind (mph) around the stage, from `fromMs` to `toMs`. Returns Map(hour in ms -> [rain mm, temp C, wind mph]) or null.
function rcHourly(lat,lng,fromMs,toMs){
  const day=864e5,now=Date.now(),iso=ms=>new Date(ms).toISOString().slice(0,10);
  const q='latitude='+lat.toFixed(2)+'&longitude='+lng.toFixed(2)+'&hourly=precipitation,temperature_2m,wind_speed_10m&wind_speed_unit=mph&timezone=UTC';
  const get=u=>fetch(u).then(r=>r.ok?r.json():null).catch(()=>null);
  const jobs=[];
  if(fromMs<now-85*day&&fromMs<=now-5*day)jobs.push(get('https://archive-api.open-meteo.com/v1/archive?'+q+'&start_date='+iso(fromMs)+'&end_date='+iso(Math.min(toMs,now-5*day))));
  if(toMs>now-85*day)jobs.push(get('https://api.open-meteo.com/v1/forecast?'+q+'&past_days=92&forecast_days=1'));
  return Promise.all(jobs).then(rs=>{
    const m=new Map();
    rs.forEach(j=>{if(!j||!j.hourly||!j.hourly.time)return;const H=j.hourly;H.time.forEach((t,i)=>{const ms=Date.parse(t+'Z');if(H.precipitation[i]==null&&m.has(ms))return;m.set(ms,[H.precipitation[i]||0,H.temperature_2m[i],H.wind_speed_10m[i]]);});});
    return m.size?m:null;
  });
}
// same Dry / Damp / Wet rule as the Trail conditions card, worked out for the hour you rode
function rcVerdict(m,t){
  const HR=36e5,at=Math.floor(t/HR)*HR,w=m.get(at);
  if(!w)return null;
  const rain=[];for(let i=-120;i<=2;i++){const v=m.get(at+i*HR);rain.push(v?v[0]:0);}
  const temp=w[1]==null?10:w[1],wind=w[2]==null?0:w[2];
  const {score}=trailScore(rain,120,temp,wind);
  const near=rain.slice(118,122).reduce((a,b)=>a+b,0);
  let v=score<0.7?"dry":score<7?"damp":"wet";
  if(near>=1&&v==="dry")v="damp";
  if(near>=1&&score>=5)v="wet";
  return v;
}
// stages: one stage or a list of stages. runs: your runs (created_at, plus stage_id when there is more than one stage).
// Returns {kinds: Map(created_at -> "dry"|"damp"|"wet"), wet: Set(created_at of damp or wet runs)}
function useRunConditions(stages,runs){
  const list=Array.isArray(stages)?stages:(stages?[stages]:[]);
  const sig=list.map(s=>s.id+":"+(s.start?s.start.lat+","+s.start.lng:"")).join(";");
  const [store,setStore]=useState(rcLoad);
  const sidOf=r=>String(r.stage_id!=null?r.stage_id:(list[0]?list[0].id:""));
  useEffect(()=>{
    if(!runs||!runs.length)return;
    let off=false;
    const byId={};list.forEach(s=>{if(s&&s.start&&s.start.lat!=null&&s.start.lng!=null)byId[String(s.id)]=s;});
    const have=rcLoad(),cells={};
    runs.forEach(r=>{
      const sid=sidOf(r),st=byId[sid],k=sid+"|"+r.created_at,t=Date.parse(r.created_at);
      if(!st||have[k]||!(t>0))return;
      const ck=st.start.lat.toFixed(1)+","+st.start.lng.toFixed(1);
      (cells[ck]=cells[ck]||{lat:st.start.lat,lng:st.start.lng,items:[]}).items.push({k,t});
    });
    const cks=Object.keys(cells);
    if(!cks.length)return;
    (async()=>{
      const cur=rcLoad();let dirty=false;
      for(let i=0;i<cks.length;i+=3){
        await Promise.all(cks.slice(i,i+3).map(async ck=>{
          const c=cells[ck],ts=c.items.map(x=>x.t);
          const m=await rcHourly(c.lat,c.lng,Math.min(...ts)-6*864e5,Math.max(...ts)+864e5);
          if(!m)return;
          c.items.forEach(x=>{const v=rcVerdict(m,x.t);if(v){cur[x.k]=v==="dry"?"d":v==="damp"?"m":"w";dirty=true;}});
        }));
        if(dirty){rcSave(cur);if(!off)setStore({...cur});}
      }
    })();
    return()=>{off=true;};
  },[runs,sig]);
  return useMemo(()=>{
    const kinds=new Map(),wet=new Set();
    (runs||[]).forEach(r=>{
      const v=store[sidOf(r)+"|"+r.created_at];
      if(!v)return;
      kinds.set(r.created_at,v==="d"?"dry":v==="m"?"damp":"wet");
      if(v!=="d")wet.add(r.created_at);
    });
    return{kinds,wet};
  },[store,runs,sig]);
}
// Consistency using the weather. Damp and wet runs are compared together, dry runs together. If neither group has 5 runs yet, your last 5 runs of any conditions are used ("mixed").
function consistencyFromRunsC(runs,kinds){
  if(!runs||runs.length===0)return null;
  const sorted=[...runs].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  if(medianOf(sorted.map(r=>r.time_ms))<CONS_MIN_MS)return{tooShort:true};
  const kd=r=>(kinds&&kinds.get(r.created_at))||null;
  const isWet=r=>{const k=kd(r);return k==="damp"||k==="wet";};
  const latestWet=isWet(sorted[sorted.length-1]);
  const same=sorted.filter(r=>isWet(r)===latestWet),other=sorted.filter(r=>isWet(r)!==latestWet);
  let pool,basis;
  if(same.length>=CONS_RUNS){pool=same;basis=latestWet?"wet":"dry";}
  else if(other.length>=CONS_RUNS){pool=other;basis=latestWet?"dry":"wet";}
  else if(sorted.length>=CONS_RUNS){pool=sorted;basis="mixed";}
  else return{notYet:true,have:sorted.length};
  const lastRuns=pool.slice(-CONS_RUNS),last=lastRuns.map(r=>r.time_ms);
  if(!lastRuns.some(r=>kd(r)))basis="any";
  const med=medianOf(last);
  const out=last.map(t=>t>med*1.1);
  const kept=last.filter((t,i)=>!out[i]);
  const mean=kept.reduce((a,b)=>a+b,0)/kept.length;
  const avgDevMs=kept.reduce((a,t)=>a+Math.abs(t-mean),0)/kept.length;
  const pct=avgDevMs/mean*100;
  const m=kept.length;
  const improving=m>=3&&kept[m-3]-kept[m-2]>=300&&kept[m-2]-kept[m-1]>=300;
  const score=improving?100:Math.round(consistencyPctScore(pct));
  return{score,label:improving?"Getting faster":consistencyLabel(score),improving,avgDevMs,pct,mean,best:Math.min(...kept),worst:Math.max(...kept),runs:lastRuns.map((r,i)=>({t:last[i],out:out[i],k:kd(r),at:r.created_at})),runsUsed:m,totalRuns:runs.length,dropped:last.length-m,basis,avgGapMs:avgDevMs,avg:mean};
}
// The run list inside the Consistency card: newest first, with the weather condition of each run
function ConsistencyRunList({res,foot}){
  const n=res.runs.length,b=res.basis;
  const intro=b==="dry"?`Your last ${n} dry runs`:b==="wet"?`Your last ${n} damp or wet runs`:b==="mixed"?`Your last ${n} runs, wet and dry mixed,`:`Your last ${n} runs`;
  const rows=res.runs.map((x,i)=>({...x,i})).reverse();
  const dayOf=iso=>new Date(iso).toLocaleDateString("en-GB",{day:"numeric",month:"short"});
  return(
    <>
      <div style={{fontSize:12,color:C.muted,margin:"0 0 8px",lineHeight:1.4}}>{intro} against your average of {fmtRun(res.mean)}.</div>
      <div style={{background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}>
        {rows.map((x,j)=>{
          const isBest=!x.out&&x.t===res.best,d=(x.t-res.mean)/1000,lk=x.k?TRAIL_LOOK[x.k]:null;
          return(
            <div key={x.i} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 12px",borderTop:j?`1px solid ${C.border}`:"none",opacity:x.out?0.7:1}}>
              <div style={{width:46,fontSize:13,fontWeight:600,color:C.text}}>{dayOf(x.at)}</div>
              {lk&&<span style={{display:"inline-flex",alignItems:"center",fontSize:11,fontWeight:700,padding:"2px 8px",borderRadius:999,border:`1px solid ${lk.bd}`,background:lk.bg,color:lk.c}}>{lk.l}</span>}
              <div style={{flex:1,textAlign:"right",fontSize:14,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{fmtRun(x.t)}</div>
              {x.out
                ?<span style={{minWidth:62,textAlign:"center",fontSize:12,fontWeight:600,color:"#9A9A9A",border:"1px dashed #D6D6D6",borderRadius:999,padding:"2px 8px",background:"#fff"}}>Left out</span>
                :<span style={{minWidth:62,textAlign:"center",fontSize:12,fontWeight:700,padding:"3px 8px",borderRadius:999,background:isBest?"#EFF6FF":C.surface,color:isBest?C.blue:C.text}}>{d>=0?"+":"−"}{Math.abs(d).toFixed(1)}s{isBest?" · best":""}</span>}
            </div>
          );
        })}
      </div>
      {res.dropped>0&&<div style={{fontSize:11,color:"#9A9A98",lineHeight:1.4,marginTop:8}}>Left out: more than 10% slower than usual.</div>}
      {b==="mixed"&&<div style={{display:"flex",gap:8,alignItems:"flex-start",background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,padding:"9px 11px",marginTop:10,fontSize:11.5,color:C.muted,lineHeight:1.4}}>
        <div style={{display:"flex",gap:3,marginTop:4}}><i style={{width:7,height:7,borderRadius:"50%",background:TRAIL_LOOK.dry.c,display:"block"}}/><i style={{width:7,height:7,borderRadius:"50%",background:TRAIL_LOOK.wet.c,display:"block"}}/></div>
        <div>Not enough runs in the same conditions yet. Once you have 5 dry runs or 5 damp or wet runs, only those count.</div>
      </div>}
      {foot&&<div style={{display:"flex",gap:7,alignItems:"flex-start",marginTop:12,fontSize:11.5,color:C.muted,lineHeight:1.4}}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0,marginTop:1}}><path d="M17.5 19a4.5 4.5 0 1 0-1.4-8.8A6 6 0 1 0 6 13.5a3 3 0 0 0 .5 5.5h11z"/></svg>
        <div>Conditions come from the weather at this stage on the day you rode.</div>
      </div>}
    </>
  );
}
function consistencyPctScore(p){const P=[[0,100],[1.5,90],[3,75],[5,55],[8,0]];if(p>=8)return 0;for(let i=1;i<P.length;i++){if(p<=P[i][0]){const a=P[i-1],b=P[i];return a[1]+(b[1]-a[1])*(p-a[0])/(b[0]-a[0]);}}return 0;}
const fmtRun=ms=>{const s=Math.round(ms/100)/10,m=Math.floor(s/60),r=s-m*60;return m?`${m}:${r<10?"0":""}${r.toFixed(1)}`:r.toFixed(1);};
function consistencyFromRuns(runs,wet){
  if(!runs||runs.length===0)return null;
  const sorted=[...runs].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  if(medianOf(sorted.map(r=>r.time_ms))<CONS_MIN_MS)return{tooShort:true};
  const isWet=r=>!!(wet&&wet.has(wetKey(r.created_at)));
  const latestWet=isWet(sorted[sorted.length-1]);
  let isWetBasis=latestWet,same=sorted.filter(r=>isWet(r)===latestWet);
  const other=sorted.filter(r=>isWet(r)!==latestWet);
  if(same.length<CONS_RUNS&&other.length>=CONS_RUNS){isWetBasis=!latestWet;same=other;}
  if(same.length<CONS_RUNS)return{notYet:true,have:Math.max(same.length,other.length)};
  const last=same.slice(-CONS_RUNS).map(r=>r.time_ms);
  const med=medianOf(last);
  const out=last.map(t=>t>med*1.1);
  const kept=last.filter((t,i)=>!out[i]);
  const mean=kept.reduce((a,b)=>a+b,0)/kept.length;
  const avgDevMs=kept.reduce((a,t)=>a+Math.abs(t-mean),0)/kept.length;
  const pct=avgDevMs/mean*100;
  const m=kept.length;
  const improving=m>=3&&kept[m-3]-kept[m-2]>=300&&kept[m-2]-kept[m-1]>=300;
  const score=improving?100:Math.round(consistencyPctScore(pct));
  return{score,label:improving?"Getting faster":consistencyLabel(score),improving,avgDevMs,pct,mean,best:Math.min(...kept),worst:Math.max(...kept),runs:last.map((t,i)=>({t,out:out[i]})),runsUsed:m,totalRuns:runs.length,dropped:last.length-m,wet:isWetBasis,avgGapMs:avgDevMs,avg:mean};
}
// Your last 5 runs as chips: how far each was from your average
function ConsistencyRunChips({res}){
  return(
    <>
      <div style={{fontSize:12,color:C.muted,margin:"0 0 8px",lineHeight:1.4}}>Your last {res.runs.length} {res.wet?"wet ":""}runs against your average of {fmtRun(res.mean)}, oldest to newest{res.dropped?". A run over 10% slower than usual is left out as a mistake.":"."}</div>
      <div style={{display:"flex",gap:6}}>
        {res.runs.map((x,i)=>{
          if(x.out)return(<div key={i} style={{flex:1,minWidth:0,background:"#fff",border:`1px dashed ${C.border}`,borderRadius:10,padding:"8px 0 7px",textAlign:"center"}}><div style={{fontSize:12,fontWeight:600,color:"#9A9A9A"}}>Left out</div><div style={{fontSize:10.5,color:"#9A9A9A",marginTop:2}}>{fmtRun(x.t)}</div></div>);
          const isBest=x.t===res.best,d=(x.t-res.mean)/1000;
          return(<div key={i} style={{flex:1,minWidth:0,background:isBest?"#fff":C.surface,border:`1px solid ${isBest?C.blue:C.border}`,borderRadius:10,padding:"8px 0 7px",textAlign:"center"}}><div style={{fontSize:13,fontWeight:700,color:isBest?C.blue:C.text}}>{d>=0?"+":"−"}{Math.abs(d).toFixed(1)}s</div><div style={{fontSize:10.5,color:C.muted,marginTop:2}}>{fmtRun(x.t)}{isBest?" · best":""}</div></div>);
        })}
      </div>
    </>
  );
}
function consistencyFromRunsV1(runs,wet){
  if(!runs||runs.length<3)return null;
  const sorted=[...runs].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  const isWet=r=>!!(wet&&wet.has(wetKey(r.created_at)));
  const latestWet=isWet(sorted[sorted.length-1]);
  let isWetBasis=latestWet,same=sorted.filter(r=>isWet(r)===latestWet);
  if(same.length<3){isWetBasis=!latestWet;same=sorted.filter(r=>isWet(r)===isWetBasis);}
  if(same.length<3)return null;
  let last=same.slice(-5).map(r=>r.time_ms),dropped=0;
  if(last.length>=4){
    const slow=Math.max(...last),rest=last.filter((t,i)=>i!==last.indexOf(slow));
    if(slow>medianOf(rest)*1.1){last=rest;dropped=1;}
  }
  const best=Math.min(...last);
  const worst=Math.max(...last);
  const typical=medianOf(last);
  const avgGapMs=typical-best;
  const score=Math.max(0,Math.min(100,Math.round(100*(1-(avgGapMs/best)/0.15))));
  return{score,label:consistencyLabel(score),avgGapMs,best,avg:typical,worst,runsUsed:last.length,totalRuns:runs.length,dropped,wet:isWetBasis};
}
const fmtSecs=ms=>(ms/1000).toFixed(1)+"s";
function ConsistencyRing({score,size=54,stroke=5,fontSize=18,label,color:ringColor}){
  const r=(size-stroke)/2,c=2*Math.PI*r,color=ringColor||consistencyColor(score);
  return(
    <div style={{position:"relative",width:size,height:size,flexShrink:0}}>
      <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#E6E6E6" strokeWidth={stroke}/>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c*score/100} ${c}`}/>
      </svg>
      <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
        <span style={{fontSize,fontWeight:800,color:C.text,lineHeight:1}}>{score}</span>
        {label&&<span style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:1,marginTop:4}}>{label}</span>}
      </div>
    </div>
  );
}
function StageConsistencyCard({runs,cond,wet,onToggleWet}){
  const [open,setOpen]=useState(false);
  if(!runs||runs.length===0)return null;
  const res=consistencyFromRunsC(runs,cond);
  if(!res||res.tooShort||res.notYet){const left=CONS_RUNS-((res&&res.have)||0);return(
    <div style={{margin:"16px 16px 0",background:C.surface,borderRadius:14,padding:"14px 16px",border:`1px solid ${C.border}`,fontSize:13,color:C.muted}}>{res&&res.tooShort?"Consistency is only scored on stages over 30 seconds":`Ride this stage ${left} more time${left===1?"":"s"} to get your consistency score`}</div>
  );}
  return(
    <div style={{margin:"16px 16px 0",background:C.surface,borderRadius:14,border:`1px solid ${C.border}`,overflow:"hidden"}}>
      <button className="tap" onClick={()=>setOpen(o=>!o)} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:"14px 16px",background:"none",border:"none",textAlign:"left"}}>
        <ConsistencyRing score={res.score} color={C.blue}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:700,color:C.text}}>Consistency</div>
          <div style={{fontSize:12,color:C.muted,marginTop:2}}><span style={{color:C.text,fontWeight:600}}>{res.label}</span> · {res.improving?"each run faster":`${fmtSecs(res.avgDevMs)} from your average`}</div>
        </div>
        <div style={{transform:open?"rotate(180deg)":"none",transition:"transform 0.15s",display:"flex"}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.mutedL} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg></div>
      </button>
      {open&&(
        <div style={{padding:"0 16px 14px"}}>
<ConsistencyRunList res={res} foot/>
          {onToggleWet&&(()=>{const days=[];[...runs].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).forEach(r=>{const k=wetKey(r.created_at);if(!days.includes(k))days.push(k);});return(<div style={{marginTop:12}}><div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:6}}>Mark wet days</div><div style={{display:"flex",flexWrap:"wrap",gap:6}}>{days.slice(0,6).map(k=>{const on=wet&&wet.has(k);const[yy,mm,dd]=k.split("-").map(Number);return <button key={k} className="tap" onClick={()=>onToggleWet(k)} style={{padding:"6px 10px",borderRadius:10,border:`1px solid ${on?C.blue:C.border}`,background:on?"#EFF6FF":"#fff",fontSize:12,fontWeight:600,color:on?C.blue:C.muted}}>{new Date(yy,mm-1,dd).toLocaleDateString("en-GB",{day:"numeric",month:"short"})}{on?" · Wet":""}</button>;})}</div></div>);})()}
        </div>
      )}
    </div>
  );
}
function StageConsistencyCardV1({runs,wet,onToggleWet}){
  const [open,setOpen]=useState(false);
  if(!runs||runs.length===0)return null;
  const res=consistencyFromRuns(runs,wet);
  if(!res)return(
    <div style={{margin:"16px 16px 0",background:C.surface,borderRadius:14,padding:"14px 16px",border:`1px solid ${C.border}`,fontSize:13,color:C.muted}}>Ride this stage 3 times to get your consistency score</div>
  );
  const color=consistencyColor(res.score);
  return(
    <div style={{margin:"16px 16px 0",background:C.surface,borderRadius:14,border:`1px solid ${C.border}`,overflow:"hidden"}}>
      <button className="tap" onClick={()=>setOpen(o=>!o)} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:"14px 16px",background:"none",border:"none",textAlign:"left"}}>
        <ConsistencyRing score={res.score}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:700,color:C.text}}>Consistency</div>
          <div style={{fontSize:12,color:C.muted,marginTop:2}}><span style={{color,fontWeight:600}}>{res.label}</span> · last {res.runsUsed} {res.wet?"wet ":""}runs</div>
        </div>
        <div style={{transform:open?"rotate(180deg)":"none",transition:"transform 0.15s",display:"flex"}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.mutedL} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg></div>
      </button>
      {open&&(
        <div style={{padding:"0 16px 14px"}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
            {[{l:"Best",v:formatTime(res.best)},{l:"Typical",v:formatTime(Math.round(res.avg))},{l:"Slowest",v:formatTime(res.worst)}].map(x=>(
              <div key={x.l} style={{background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,padding:"8px 6px",textAlign:"center"}}>
                <div style={{fontSize:13,fontWeight:700,color:C.text}}>{x.v}</div>
                <div style={{fontSize:10,color:C.muted,marginTop:2}}>{x.l}</div>
              </div>
            ))}
          </div>
          <div style={{fontSize:12,color:C.muted,marginTop:10,lineHeight:1.45}}>Your typical {res.wet?"wet ":""}run is {fmtSecs(res.avgGapMs)} off your best. Closer to your best every run means a higher score.{res.dropped?" One much slower run was left out.":""}</div>
          {onToggleWet&&(()=>{const days=[];[...runs].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).forEach(r=>{const k=wetKey(r.created_at);if(!days.includes(k))days.push(k);});return(<div style={{marginTop:12}}><div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:6}}>Mark wet days</div><div style={{display:"flex",flexWrap:"wrap",gap:6}}>{days.slice(0,6).map(k=>{const on=wet&&wet.has(k);const[yy,mm,dd]=k.split("-").map(Number);return <button key={k} className="tap" onClick={()=>onToggleWet(k)} style={{padding:"6px 10px",borderRadius:10,border:`1px solid ${on?C.blue:C.border}`,background:on?"#EFF6FF":"#fff",fontSize:12,fontWeight:600,color:on?C.blue:C.muted}}>{new Date(yy,mm-1,dd).toLocaleDateString("en-GB",{day:"numeric",month:"short"})}{on?" · Wet":""}</button>;})}</div></div>);})()}
        </div>
      )}
    </div>
  );
}

// ── Time delta ────────────────────────────────────────────────────────────────
// Your best vs the fastest rider (or the rider behind you if you hold P1).
// Green + when you're ahead, red - when you're behind. Ring is full at 10% of their time.
function fmtDelta(ms){const s=Math.abs(ms)/1000;if(s<100)return s.toFixed(2);const m=Math.floor(s/60);return`${m}:${String(Math.floor(s%60)).padStart(2,"0")}`;}
function DeltaRing({fraction,color,text,size=54,stroke=5}){
  const r=(size-stroke)/2,c=2*Math.PI*r;
  const f=Math.max(0.04,Math.min(1,fraction));
  return(
    <div style={{position:"relative",width:size,height:size,flexShrink:0}}>
      <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#E6E6E6" strokeWidth={stroke}/>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap={f>=1?"butt":"round"} strokeDasharray={`${c*f} ${c}`}/>
      </svg>
      <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:text.length>6?11:text.length>5?12:14,fontWeight:800,color:C.text,letterSpacing:-0.3}}>{text}</div>
    </div>
  );
}

// ── Run traces (GPS path of your best run, saved to the run_traces table) ─────
const TRACE_MAX_POINTS=600;
const PROFILE_N=100;
function compactTrace(samples){
  let s=(samples||[]).filter((p,i,a)=>i===0||p.t>a[i-1].t);
  if(s.length>TRACE_MAX_POINTS){const step=s.length/TRACE_MAX_POINTS;const out=[];for(let i=0;i<TRACE_MAX_POINTS-1;i++)out.push(s[Math.floor(i*step)]);out.push(s[s.length-1]);s=out;}
  return s.map(p=>[Math.round(p.t),+p.lat.toFixed(6),+p.lng.toFixed(6)]);
}
// points: [[t_ms,lat,lng],...] -> time and speed sampled evenly along the distance travelled
// Cleans a saved GPS trace before any speed is worked out from it (speed numbers and charts only, never timing).
// 1) drops fixes that would need an impossible jump (over 45 mph) from the last good one, 2) smooths the GPS wobble.
function tidyTrace(points){
  if(!Array.isArray(points)||points.length<5)return points;
  const kept=[points[0]];let skipped=0;
  for(let i=1;i<points.length;i++){
    const last=kept[kept.length-1],p=points[i],dt=(p[0]-last[0])/1000;
    if(dt<=0)continue;
    if(haversine({lat:last[1],lng:last[2]},{lat:p[1],lng:p[2]})/dt>20&&skipped<2){skipped++;continue;}
    skipped=0;kept.push(p);
  }
  if(kept.length<5)return points;
  return kept.map((q,i)=>{
    const a=Math.max(0,i-2),b=Math.min(kept.length-1,i+2);let la=0,ln=0;
    for(let k=a;k<=b;k++){la+=kept[k][1];ln+=kept[k][2];}
    return[q[0],la/(b-a+1),ln/(b-a+1)];
  });
}
function traceProfile(points){
  points=tidyTrace(points);
  if(!points||points.length<3)return null;
  const cum=[0];
  for(let i=1;i<points.length;i++)cum.push(cum[i-1]+haversine({lat:points[i-1][1],lng:points[i-1][2]},{lat:points[i][1],lng:points[i][2]}));
  const total=cum[cum.length-1];
  if(total<20)return null;
  const N=PROFILE_N;
  const times=[];
  let j=1;
  for(let k=0;k<=N;k++){
    const d=total*k/N;
    while(j<points.length-1&&cum[j]<d)j++;
    const d0=cum[j-1],d1=cum[j];
    const f=d1>d0?(d-d0)/(d1-d0):0;
    times.push(points[j-1][0]+Math.max(0,Math.min(1,f))*(points[j][0]-points[j-1][0]));
  }
  const span=Math.max(2,Math.round(N*0.05));
  const speeds=times.map((_,k)=>{
    const a=Math.max(0,k-span),b=Math.min(N,k+span);
    const dt=times[b]-times[a];
    return dt>0?Math.min(20,((b-a)/N*total)/(dt/1000)):0; // never show more than 45 mph
  });
  return{total,times,speeds};
}
function niceCeil(v,steps){
  const raw=(v||1)/steps;const mag=Math.pow(10,Math.floor(Math.log10(raw)));const n=raw/mag;
  const step=(n<=1?1:n<=2?2:n<=5?5:10)*mag;
  const max=Math.max(step,Math.ceil(v/step)*step);
  const ticks=[];for(let x=step;x<=max+1e-9;x+=step)ticks.push(Math.round(x*100)/100);
  return{max,ticks};
}
// ── Terrain under a stage: elevation (m) and gradient (%) at PROFILE_N+1 points along the line ──
const elevProfCache={};
async function stageElevProfile(stage){
  const line=stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish];
  if(!line||line.length<2||!line[0]||!line[line.length-1])return null;
  const cum=[0];for(let i=1;i<line.length;i++)cum.push(cum[i-1]+haversine(line[i-1],line[i]));
  const total=cum[cum.length-1];
  if(total<20)return null;
  const key=`${stage.id}:${line.length}:${Math.round(total)}`;
  if(elevProfCache[key])return elevProfCache[key];
  const N=PROFILE_N,raw=[];
  for(let k=0,seg=0;k<=N;k++){
    const d=total*k/N;
    while(seg<line.length-2&&cum[seg+1]<d)seg++;
    const span=cum[seg+1]-cum[seg],u=span>0?Math.min(1,(d-cum[seg])/span):0;
    const e=await elevationAt(line[seg].lat+(line[seg+1].lat-line[seg].lat)*u,line[seg].lng+(line[seg+1].lng-line[seg].lng)*u);
    if(e===null)return null;
    raw.push(e);
  }
  const elev=raw.map((_,i)=>{const a=Math.max(0,i-2),b=Math.min(N,i+2);let s=0;for(let j=a;j<=b;j++)s+=raw[j];return s/(b-a+1);});
  const step=total/N,w=5;
  const grade=elev.map((_,i)=>{const a=Math.max(0,i-w),b=Math.min(N,i+w);return(elev[b]-elev[a])/((b-a)*step)*100;}); // negative = downhill
  return(elevProfCache[key]={elev,grade});
}

// One row in the "compare with" lists
function DeltaPickRow({title,time,pos,on,pb,onClick}){
  const col=on?C.blue:C.text;
  return(
    <button className="tap" onClick={onClick} style={{width:"100%",height:46,flexShrink:0,display:"flex",alignItems:"center",gap:10,padding:"0 12px",marginBottom:6,borderRadius:10,textAlign:"left",scrollSnapAlign:"start",border:`1px solid ${on?C.blue:pb?"#F0CF8F":C.border}`,background:on?"#EFF4FF":pb?"#FFFBF2":"#fff"}}>
      <span style={{flex:1,minWidth:0,fontSize:14,fontWeight:700,color:col,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{title}{pos&&<span style={{fontSize:12,fontWeight:600,color:on?C.blue:C.muted,marginLeft:6}}>{pos}</span>}</span>
      <span style={{fontSize:14,fontWeight:800,color:col}}>{time}</span>
      {pb&&<span style={{fontSize:10,fontWeight:800,color:"#B45309",background:"#FFF1D6",border:"1px solid #F0CF8F",borderRadius:5,padding:"2px 6px",letterSpacing:0.5}}>PB</span>}
      {on&&<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><polyline points="5 12 10 17 19 7"/></svg>}
    </button>
  );
}

// Stacked charts (speed, terrain, gap) with one draggable bar through all of them
function RunStackCharts({mine,theirs,name,units,heightUnit,terrain}){
  const [idx,setIdx]=useState(null);
  const drag=useRef(false);
  const N=PROFILE_N;
  const imperial=units==="imperial";
  const spd=v=>v*(imperial?2.23694:3.6);
  const spdUnit=imperial?"mph":"km/h",distUnit=imperial?"ft":"m";
  const hu=heightUnit==="m"?"m":"ft",hk=hu==="ft"?M_TO_FT:1;
  const L=mine.total*(imperial?3.28084:1);
  const mySp=mine.speeds.map(spd),thSp=theirs?theirs.speeds.map(spd):null;
  const gap=theirs?mine.times.map((t,k)=>theirs.times[k]-t):null; // ms, + = you're ahead
  const W=320,PL=30,PR=8,PH=54,TH=14,SP=8;
  const x=k=>PL+k/N*(W-PL-PR);
  const panels=[];
  const sc=niceCeil(Math.max(...mySp,...(thSp||[]),1),3);
  panels.push({key:"speed",title:`SPEED (${spdUnit.toUpperCase()})`,min:0,max:sc.max,ticks:[0,...sc.ticks]});
  if(terrain){
    const el=terrain.elev.map(v=>v*hk);
    const lo0=Math.min(...el),hi0=Math.max(...el),range=Math.max(hi0-lo0,hu==="ft"?20:6);
    const rw=range/3,mag=Math.pow(10,Math.floor(Math.log10(rw))),nn=rw/mag,stp=(nn<=1?1:nn<=2?2:nn<=5?5:10)*mag;
    const lo=Math.floor(lo0/stp)*stp,hi=Math.max(Math.ceil(hi0/stp)*stp,lo+stp);
    panels.push({key:"terrain",title:`TERRAIN (${hu.toUpperCase()})`,min:lo,max:hi,ticks:[lo,(lo+hi)/2,hi],vals:el});
  }
  panels.push({key:"pwr",title:"POWER (W)",min:0,max:500,ticks:[0,250,500],nodata:true});
  panels.push({key:"hr",title:"HEART RATE (BPM)",min:100,max:200,ticks:[100,150,200],nodata:true});
  let gapM=1;
  if(gap){
    gapM=Math.max(1,Math.ceil(Math.max(...gap.map(g=>Math.abs(g)))/1000));
    panels.push({key:"gap",title:`GAP TO ${name.toUpperCase()}`,sub:"up = you're ahead",min:-gapM,max:gapM,ticks:[-gapM,0,gapM],vals:gap.map(g=>g/1000)});
  }
  let yy=0;
  panels.forEach(p=>{p.y0=yy+TH;p.y1=p.y0+PH;p.ys=v=>p.y1-(v-p.min)/(p.max-p.min)*PH;yy=p.y1+SP;});
  const axY=yy-SP+12,HY=axY+22,totalH=HY+14;
  const path=(p,arr)=>arr.map((v,k)=>`${k?"L":"M"}${x(k).toFixed(1)},${p.ys(v).toFixed(1)}`).join(" ");
  const step=L>1000?100:50;
  const xLabels=[0,1/3,2/3,1].map(f=>({f,t:(f===1?Math.round(L):Math.round(L*f/step)*step).toLocaleString()+(f===1?" "+distUnit:"")}));
  const pick=e=>{
    const r=e.currentTarget.getBoundingClientRect();
    const px=(e.clientX-r.left)/r.width*W;
    setIdx(Math.max(0,Math.min(N,Math.round((px-PL)/(W-PL-PR)*N))));
  };
  // where the gap changes most (only when comparing)
  let insight=null;
  if(gap){
    const win=Math.round(N*0.15);let bestK=0,bestChange=0;
    for(let k=0;k+win<=N;k++){const ch=gap[k+win]-gap[k];if(Math.abs(ch)>Math.abs(bestChange)){bestChange=ch;bestK=k;}}
    const rd=d=>Math.round(d/step)*step;
    const d1=rd(L*bestK/N),d2=rd(L*(bestK+win)/N);
    insight=Math.abs(bestChange)<300?"Your runs are almost identical, with no single section that stands out."
      :bestChange<0?`${name} pulls away by ${(Math.abs(bestChange)/1000).toFixed(1)}s between ${d1.toLocaleString()} and ${d2.toLocaleString()} ${distUnit}. Look there first.`
      :`You pull away by ${(bestChange/1000).toFixed(1)}s between ${d1.toLocaleString()} and ${d2.toLocaleString()} ${distUnit}. That's where you gain.`;
  }
  const lbl={fontSize:9,fill:C.mutedL};
  const hx=x(idx===null?Math.round(N/2):idx);
  const g=idx!==null&&terrain?terrain.grade[idx]:null;
  const cell=(label,a,b)=>(
    <div style={{flex:1,textAlign:"center"}}>
      <div style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.6}}>{label}</div>
      <div style={{marginTop:3,fontSize:14,fontWeight:800,color:C.blue}}>{a}</div>
      {b!==null&&<div style={{fontSize:13,fontWeight:700,color:C.text}}>{b}</div>}
    </div>
  );
  return(
    <div>
      <div style={{display:"flex",gap:16,marginTop:12,fontSize:13,fontWeight:700,color:C.text}}>
        <span style={{display:"flex",alignItems:"center",gap:6}}><span style={{width:16,height:3,borderRadius:2,background:C.blue}}/>You</span>
        {theirs&&<span style={{display:"flex",alignItems:"center",gap:6}}><span style={{width:16,height:3,borderRadius:2,background:"#1A1A1A"}}/>{name}</span>}
      </div>
      <div style={{marginTop:10,padding:"10px 12px",background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,minHeight:theirs?96:80}}>
        {idx===null?<div style={{fontSize:13,color:C.mutedL,lineHeight:1.5}}>Drag the bar along the track to read your run{theirs?` against ${name}`:""}</div>:<>
          <div style={{fontSize:11,fontWeight:600,color:C.muted,marginBottom:6}}>{Math.round(L*idx/N).toLocaleString()} {distUnit}{g!==null&&<> · gradient <b style={{color:C.text}}>{g>0?"+":""}{Math.round(g)}%</b></>}</div>
          <div style={{display:"flex"}}>
            {cell(spdUnit.toUpperCase(),mySp[idx].toFixed(1),thSp?thSp[idx].toFixed(1):null)}
            {cell("WATTS","–",thSp?"–":null)}
            {cell("BPM","–",thSp?"–":null)}
            {gap&&cell("GAP S",(gap[idx]>=0?"+":"-")+(Math.abs(gap[idx])/1000).toFixed(2),"")}
          </div>
        </>}
      </div>
      <svg viewBox={`0 0 ${W} ${totalH}`} width="100%" style={{display:"block",marginTop:12,touchAction:"pan-y",userSelect:"none",WebkitUserSelect:"none"}}
        onPointerDown={e=>{drag.current=true;try{e.currentTarget.setPointerCapture(e.pointerId);}catch(_){}pick(e);}}
        onPointerMove={e=>{if(drag.current)pick(e);}}
        onPointerUp={()=>{drag.current=false;}} onPointerCancel={()=>{drag.current=false;}}>
        {panels.map(p=>(
          <g key={p.key}>
            <text x={PL} y={p.y0-5} style={{fontSize:10,fontWeight:600,fill:C.muted,letterSpacing:0.8}}>{p.title}</text>
            {p.sub&&<text x={W-PR} y={p.y0-5} textAnchor="end" style={{fontSize:10,fill:C.muted}}>{p.sub}</text>}
            {p.ticks.map(t=>{const base=t===p.min||(p.key==="gap"&&t===0);return<g key={t}><line x1={PL} x2={W-PR} y1={p.ys(t)} y2={p.ys(t)} stroke={base?"#CFCFCF":"#E6E6E6"} strokeDasharray={base?undefined:"2 3"}/><text x={PL-5} y={p.ys(t)+3} textAnchor="end" style={lbl}>{Math.round(t*10)/10}</text></g>;})}
            {p.key==="speed"&&<>
              {thSp&&<path d={path(p,thSp)} fill="none" stroke="#1A1A1A" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>}
              <path d={path(p,mySp)} fill="none" stroke={C.blue} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
            </>}
            {p.key==="terrain"&&<>
              <path d={`${path(p,p.vals)} L${x(N)},${p.y1} L${x(0)},${p.y1} Z`} fill="#C9C8C3"/>
              <path d={path(p,p.vals)} fill="none" stroke="#9A9993" strokeWidth="1.2"/>
            </>}
            {p.nodata&&<>
              {thSp&&<line x1={PL} x2={W-PR} y1={p.y1-6} y2={p.y1-6} stroke="#1A1A1A" strokeWidth="2" strokeDasharray="1 4" strokeLinecap="round" opacity="0.55"/>}
              <line x1={PL} x2={W-PR} y1={p.y1-2} y2={p.y1-2} stroke={C.blue} strokeWidth="2" strokeDasharray="1 4" strokeLinecap="round" opacity="0.55"/>
              <text x={W-PR} y={p.y0-5} textAnchor="end" style={{fontSize:10,fill:C.muted}}>No data yet</text>
            </>}
            {p.key==="gap"&&(()=>{
              const z=p.ys(0),col=gap[N]>=0?C.green:C.red,l=path(p,p.vals),area=`${l} L${x(N)},${z} L${x(0)},${z} Z`;
              return<>
                <defs><clipPath id="gapUpClip"><rect x={PL} y={p.y0} width={W-PL-PR} height={Math.max(0,z-p.y0)}/></clipPath><clipPath id="gapDownClip"><rect x={PL} y={z} width={W-PL-PR} height={Math.max(0,p.y1-z)}/></clipPath></defs>
                <path d={area} fill={`${C.green}30`} clipPath="url(#gapUpClip)"/><path d={area} fill={`${C.red}30`} clipPath="url(#gapDownClip)"/>
                <path d={l} fill="none" stroke={col} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
              </>;
            })()}
          </g>
        ))}
        {xLabels.map(l=><text key={l.f} x={l.f===0?PL:l.f===1?W-PR:x(l.f*N)} y={axY} textAnchor={l.f===0?"start":l.f===1?"end":"middle"} style={lbl}>{l.t}</text>)}
        {idx!==null&&<>
          <line x1={x(idx)} x2={x(idx)} y1={TH} y2={HY-10} stroke="#1A1A1A" strokeWidth="1.2"/>
          {panels.map(p=>{
            if(p.key==="speed")return<g key={p.key}>{thSp&&<circle cx={x(idx)} cy={p.ys(thSp[idx])} r="3.3" fill="#1A1A1A" stroke="#fff" strokeWidth="1.2"/>}<circle cx={x(idx)} cy={p.ys(mySp[idx])} r="3.3" fill={C.blue} stroke="#fff" strokeWidth="1.2"/></g>;
            if(p.nodata)return null;
            return<circle key={p.key} cx={x(idx)} cy={p.ys(p.vals[idx])} r="3.3" fill={p.key==="gap"?(gap[N]>=0?C.green:C.red):C.muted} stroke="#fff" strokeWidth="1.2"/>;
          })}
        </>}
        <g style={{cursor:"grab",touchAction:"none"}} opacity={idx===null?0.55:1}>
          <rect x={hx-18} y={HY-14} width="36" height="30" fill="transparent"/>
          <rect x={hx-11} y={HY-9} width="22" height="18" rx="9" fill="#1A1A1A"/>
          <g stroke="#fff" strokeWidth="1.4" strokeLinecap="round"><line x1={hx-4} y1={HY-3} x2={hx-4} y2={HY+3}/><line x1={hx} y1={HY-3} x2={hx} y2={HY+3}/><line x1={hx+4} y1={HY-3} x2={hx+4} y2={HY+3}/></g>
        </g>
      </svg>
      {insight&&<div style={{marginTop:8,padding:"10px 12px",background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,fontSize:13,color:C.text,lineHeight:1.5}}>{insight}</div>}
    </div>
  );
}

function StageTimeDeltaCard({stage,lb,all,myAttempts,user,units,heightUnit}){
  const [open,setOpen]=useState(false);
  const [mode,setMode]=useState("me");           // "me" = your own runs, "lb" = the leaderboard
  const [runSel,setRunSel]=useState(null);        // created_at of the past run you picked (null = none)
  const [lbSel,setLbSel]=useState(undefined);     // rider you picked (undefined = the leader, null = cleared)
  const [ownTr,setOwnTr]=useState(null);          // {key, map:{time_ms:points}} traces of your own runs
  const [riderTr,setRiderTr]=useState(null);      // {id, time_ms, points} best-run trace of the rider
  const [terrain,setTerrain]=useState(undefined); // undefined = loading, null = unavailable
  const runs=myAttempts||[];
  const myId=user?user.id:null;
  const have=!!(myId&&runs.length>0);
  const latest=have?runs[runs.length-1]:null;
  const pbRun=have?runs.reduce((m,a)=>a.time_ms<m.time_ms?a:m,runs[0]):null;
  const pbIsLatest=have&&latest===pbRun;
  const pool=((all&&all.length?all:lb)||[]).filter(e=>e.user_id!==myId);
  const target=mode==="lb"?(lbSel===null?null:(lbSel===undefined?pool[0]||null:pool.find(e=>e.user_id===lbSel)||null)):null;
  const targetId=target?target.user_id:null;
  const youRun=mode==="lb"?pbRun:latest;
  const selRun=mode==="me"&&runSel?runs.find(a=>a.created_at===runSel)||null:null;
  const ownTimes=have?[youRun.time_ms,...(selRun?[selRun.time_ms]:[])]:[];
  const ownKey=ownTimes.join(",");

  useEffect(()=>{
    if(!open||!myId||!ownKey)return;
    let off=false;
    const times=ownKey.split(",").map(Number);
    (async()=>{
      const map={};
      try{
        const{data}=await supabase.from('run_trace_history').select('time_ms,created_at,points').eq('user_id',myId).eq('stage_id',String(stage.id)).in('time_ms',times).order('created_at',{ascending:true});
        (data||[]).forEach(r=>{map[r.time_ms]=r.points;});
      }catch(e){}
      try{   // your best run's trace from before every run was saved
        const{data}=await supabase.from('run_traces').select('time_ms,points').eq('user_id',myId).eq('stage_id',String(stage.id)).maybeSingle();
        if(data&&times.includes(data.time_ms)&&!map[data.time_ms])map[data.time_ms]=data.points;
      }catch(e){}
      let fb=null;   // your fastest run that has speed data (used when your best is older than speed data)
      try{const{data}=await supabase.from('run_trace_history').select('time_ms,points').eq('user_id',myId).eq('stage_id',String(stage.id)).order('time_ms',{ascending:true}).limit(1);if(data&&data[0])fb=data[0];}catch(e){}
      if(!off)setOwnTr({key:ownKey,map,fb});
    })();
    return()=>{off=true;};
  },[open,myId,stage.id,ownKey]);

  useEffect(()=>{
    if(!open||mode!=="lb"||!targetId)return;
    let off=false;
    (async()=>{
      let row=null;
      try{const{data}=await supabase.from('run_traces').select('time_ms,points').eq('user_id',targetId).eq('stage_id',String(stage.id)).maybeSingle();row=data;}catch(e){}
      let fb=false;   // their best is older than speed data: use their fastest run that has it
      if(!row||!row.points||(target&&Math.abs(row.time_ms-target.time)>1)){try{const{data}=await supabase.from('run_trace_history').select('time_ms,points').eq('user_id',targetId).eq('stage_id',String(stage.id)).order('time_ms',{ascending:true}).limit(1);if(data&&data[0]){row=data[0];fb=true;}}catch(e){}}
      if(!off)setRiderTr({id:targetId,time_ms:row?row.time_ms:null,points:row?row.points:null,fb});
    })();
    return()=>{off=true;};
  },[open,mode,targetId,stage.id]);

  useEffect(()=>{
    if(!open)return;
    let off=false;
    stageElevProfile(stage).then(p=>{if(!off)setTerrain(p||null);}).catch(()=>{if(!off)setTerrain(null);});
    return()=>{off=true;};
  },[open,stage.id]);

  if(!have)return null;
  const dateOf=a=>new Date(a.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
  const runLabel=a=>{const d=dateOf(a);const dup=runs.filter(r=>dateOf(r)===d).length>1;return dup?`${d} · ${new Date(a.created_at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}`:d;};
  const youTime=youRun.time_ms;
  const otherTime=mode==="lb"?(target?target.time:null):(selRun?selRun.time_ms:null);
  const shortName=mode==="lb"?(target?target.name:""):(selRun?(selRun===pbRun?"PB":runLabel(selRun)):"");
  const phrase=mode==="lb"?(target?target.name:""):(selRun?(selRun===pbRun?"your PB":`your ${runLabel(selRun)} run`):"");
  const delta=otherTime!==null?otherTime-youTime:null; // + = you're ahead
  const ahead=delta>0,level=delta===0;
  const color=delta===null?C.blue:level?C.muted:ahead?C.green:C.red;
  const ringText=delta===null?`${Math.floor(youTime/60000)}:${String(Math.floor((youTime%60000)/1000)).padStart(2,"0")}`:level?"0.00":(ahead?"+":"-")+fmtDelta(delta);
  const ringFrac=delta===null||level?0:Math.abs(delta)/otherTime/0.10;
  const sub=mode==="me"
    ?(selRun?(selRun===pbRun?`vs your PB · ${runLabel(selRun)}`:`vs your ${runLabel(selRun)} run`):`Latest run · ${runLabel(latest)} · ${formatTime(latest.time_ms)}`)
    :(target?`vs ${target.name} · P${target.pos}`:`Personal best · ${formatTime(pbRun.time_ms)}`);

  const ownReady=!!(ownTr&&ownTr.key===ownKey);
  const riderReady=mode!=="lb"||!target||!!(riderTr&&riderTr.id===targetId);
  const mineSrc=ownReady?(ownTr.map[youTime]?{t:youTime,p:ownTr.map[youTime]}:(mode==="lb"&&ownTr.fb?{t:ownTr.fb.time_ms,p:ownTr.fb.points,fb:true}:null)):null;
  const mineProf=mineSrc?traceProfile(mineSrc.p):null;
  let theirProf=null;
  if(ownReady&&riderReady){
    if(mode==="me"&&selRun&&ownTr.map[selRun.time_ms])theirProf=traceProfile(ownTr.map[selRun.time_ms]);
    if(mode==="lb"&&target&&riderTr.points&&riderTr.time_ms!==null&&(riderTr.fb||Math.abs(riderTr.time_ms-target.time)<=1))theirProf=traceProfile(riderTr.points);
  }
  const note=t=><div style={{fontSize:12,color:C.muted,marginTop:14,padding:"10px 12px",background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,lineHeight:1.5}}>{t}</div>;
  let chart;
  if(!ownReady||!riderReady)chart=<div style={{fontSize:12,color:C.mutedL,marginTop:14}}>Loading speed data…</div>;
  else if(!mineProf)chart=note(mode==="me"?"No speed data was saved for this run. Runs you record from now on will have it.":"No speed data saved for your best run yet. Beat it to record one.");
  else chart=<>
    <RunStackCharts mine={mineProf} theirs={theirProf} name={shortName} units={units} heightUnit={heightUnit} terrain={terrain||null}/>
    {mineSrc&&mineSrc.fb&&note(`Your best time here is from before speed data was saved, so the chart uses your ${formatTime(mineSrc.t)} run.`)}{mode==="lb"&&theirProf&&riderTr&&riderTr.fb&&note(`${target.name}'s best time is from before speed data was saved, so the chart uses their ${formatTime(riderTr.time_ms)} run.`)}{otherTime!==null&&!theirProf&&note(mode==="me"?"No speed data was saved for that run, so only yours is shown.":`No speed data for ${target.name}'s best run yet, so only yours is shown.`)}
  </>;

  const others=runs.slice().reverse().filter(a=>a!==latest&&a!==pbRun);
  const scrollBox=(count,children)=>(
    <div style={{position:"relative",marginTop:8}}>
      <div style={{maxHeight:5*52-6,overflowY:"auto",scrollSnapType:"y mandatory",scrollbarWidth:"none",WebkitOverflowScrolling:"touch"}}>{children}</div>
      {count>5&&<div style={{position:"absolute",left:0,right:0,bottom:0,height:22,background:"linear-gradient(rgba(245,245,245,0),#F5F5F5)",pointerEvents:"none"}}/>}
    </div>
  );
  const hdr=(t,right)=><div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginTop:14}}><span style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.8}}>{t}</span>{right&&<span style={{fontSize:11,color:C.muted}}>{right}</span>}</div>;
  const toggleRun=a=>setRunSel(runSel===a.created_at?null:a.created_at);
  let picker;
  if(mode==="me"){
    picker=<>
      {!pbIsLatest&&<>{hdr("PERSONAL BEST")}<div style={{marginTop:8}}><DeltaPickRow pb title={`Personal best · ${runLabel(pbRun)}`} time={formatTime(pbRun.time_ms)} on={runSel===pbRun.created_at} onClick={()=>toggleRun(pbRun)}/></div></>}
      {others.length>0&&<>{hdr("OTHER RUNS · NEWEST FIRST",others.length)}{scrollBox(others.length,others.map(a=><DeltaPickRow key={a.created_at} title={`Your run · ${runLabel(a)}`} time={formatTime(a.time_ms)} on={runSel===a.created_at} onClick={()=>toggleRun(a)}/>))}</>}
    </>;
  }else if(pool.length===0){
    picker=<div style={{fontSize:12,color:C.muted,marginTop:14,lineHeight:1.45}}>No other riders have a time on this stage yet.</div>;
  }else{
    picker=<>{hdr("COMPARE WITH A RIDER",`Fastest first · ${pool.length}`)}{scrollBox(pool.length,pool.map(e=><DeltaPickRow key={e.user_id} title={e.name} pos={`P${e.pos}`} time={formatTime(e.time)} on={e.user_id===targetId} onClick={()=>setLbSel(e.user_id===targetId?null:e.user_id)}/>))}</>;
  }
  const headline=delta===null
    ?<div style={{fontSize:18,fontWeight:800,color:C.text,marginTop:14}}>{mode==="me"?`Latest run · ${runLabel(latest)}${pbIsLatest?" · PB":""}`:"Your personal best"} · {formatTime(youTime)}</div>
    :<div style={{fontSize:18,fontWeight:800,color,marginTop:14}}>{level?`Level with ${phrase}`:`${fmtDelta(delta)}s ${ahead?"ahead of":"behind"} ${phrase}`}</div>;
  const onlyRun=mode==="me"&&pbIsLatest&&others.length===0;
  const blurb=delta===null
    ?onlyRun?"Your only run on this stage so far.":`Tap a time below to compare it with ${mode==="me"?"this run":"your best"}. Tap it again to clear.`
    :mode==="me"?`Your latest run compared with ${phrase}.`:`Your personal best compared with ${target.name}'s fastest time on this stage.`;
  return(
    <div style={{margin:"16px 16px 0",background:C.surface,borderRadius:14,border:`1px solid ${C.border}`,overflow:"hidden"}}>
      <button className="tap" onClick={()=>setOpen(o=>!o)} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:"14px 16px",background:"none",border:"none",textAlign:"left"}}>
        <DeltaRing fraction={ringFrac} color={color} text={ringText}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:700,color:C.text}}>Time delta</div>
          <div style={{fontSize:12,color:C.muted,marginTop:2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{sub}</div>
        </div>
        <div style={{transform:open?"rotate(180deg)":"none",transition:"transform 0.15s",display:"flex"}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.mutedL} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg></div>
      </button>
      {open&&(
        <div style={{padding:"0 16px 14px"}}>
          <div style={{display:"flex",background:"#E9E9E9",borderRadius:8,padding:2,gap:2}}>
            {[["me","My time"],["lb","Leaderboard"]].map(([v,l])=>(
              <button key={v} className="tap" onClick={()=>setMode(v)} style={{flex:1,padding:"6px 10px",borderRadius:6,background:mode===v?"#fff":"none",border:"none",fontSize:12,fontWeight:mode===v?600:400,color:mode===v?C.text:C.muted,boxShadow:mode===v?"0 1px 3px rgba(0,0,0,0.1)":"none"}}>{l}</button>
            ))}
          </div>
          {headline}
          <div style={{fontSize:12,color:C.muted,marginTop:4,lineHeight:1.45}}>{blurb}</div>
          {picker}
          {chart}
        </div>
      )}
    </div>
  );
}

function StageProgressCard({stage,user,lb,myAttempts}){
  const [view,setView]=useState('you');
  const [topSeries,setTopSeries]=useState(null);
  const [tappedIdx,setTappedIdx]=useState(null);

  const top5Ids=useMemo(()=>(lb||[]).slice(0,5).map(e=>e.user_id).join(','),[lb]);

  useEffect(()=>{
    const top5=(lb||[]).slice(0,5);
    if(top5.length===0){setTopSeries([]);return;}
    const userIds=top5.map(e=>e.user_id);
    supabase.from('stage_times').select('user_id,time_ms,created_at').eq('stage_id',stage.id).in('user_id',userIds).order('created_at',{ascending:true}).then(({data})=>{
      if(!data)return;
      const byUser={};
      data.forEach(t=>{(byUser[t.user_id]=byUser[t.user_id]||[]).push(t);});
      setTopSeries(top5.map((e,i)=>{
        const isYou=user&&e.user_id===user.id;
        return{user_id:e.user_id,name:isYou?'You':e.name,color:isYou?C.orange:PROGRESS_COLORS[i%PROGRESS_COLORS.length],points:pbSeriesFromRuns(byUser[e.user_id]||[])};
      }).filter(r=>r.points.length>0));
    });
  },[top5Ids,stage.id]);

  if((!myAttempts||myAttempts.length===0)&&(!lb||lb.length===0))return null;

  const Header=(
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
      <div style={{fontSize:14,fontWeight:700,color:C.text}}>Progress</div>
      <SegControl options={[{val:'you',label:'You'},{val:'top5',label:'Top 5'}]} value={view} onChange={v=>{setView(v);setTappedIdx(null);}}/>
    </div>
  );

  if(view==='you'){
    if(!myAttempts||myAttempts.length<2)return(
      <div style={{margin:"16px 16px 0",background:"#fff",borderRadius:12,padding:"14px",border:`1px solid ${C.border}`}}>
        {Header}
        <div style={{textAlign:"center",padding:"20px",color:C.mutedL,fontSize:13}}>Ride this stage again to see your progress</div>
      </div>
    );
    const W=320,H=100,PAD=10;
    const times=myAttempts.map(a=>a.time_ms);
    const min=Math.min(...times),max=Math.max(...times);
    const range=max-min||1;
    const pts=myAttempts.map((a,i)=>({
      x:PAD+(i/((myAttempts.length-1)||1))*(W-PAD*2),
      y:PAD+((a.time_ms-min)/range)*(H-PAD*2),
      time_ms:a.time_ms,
      date:a.created_at
    }));
    const path=pts.map((p,i)=>`${i===0?'M':'L'}${p.x},${p.y}`).join(' ');
    return(
      <div style={{margin:"16px 16px 0",background:"#fff",borderRadius:12,padding:"14px",border:`1px solid ${C.border}`}}>
        {Header}
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{overflow:"visible"}}>
          <path d={path} fill="none" stroke={C.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          {pts.map((p,i)=>{
            const active=tappedIdx===i;
            return(
              <g key={i}>
                <circle cx={p.x} cy={p.y} r={active?6:i===pts.length-1?4:2.5} fill={active||i===pts.length-1?C.blue:"#fff"} stroke={C.blue} strokeWidth="1.5"/>
                <circle cx={p.x} cy={p.y} r="10" fill="transparent" style={{cursor:"pointer"}} onClick={()=>setTappedIdx(active?null:i)}/>
              </g>
            );
          })}
        </svg>
                <div style={{marginTop:10,padding:"10px 12px",background:C.surface,borderRadius:8,fontSize:12,color:tappedIdx!==null?C.text:C.mutedL}}>
          {tappedIdx!==null
            ?<>{new Date(pts[tappedIdx].date).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})} &middot; <span style={{fontWeight:800}}>{formatTime(pts[tappedIdx].time_ms)}</span></>
            :"Tap a point to see that run"}
        </div>
        <div style={{display:"flex",justifyContent:"space-between",marginTop:8}}>
          <div style={{fontSize:10,color:C.mutedL}}>First: {formatTime(myAttempts[0].time_ms)}</div>
          <div style={{fontSize:10,color:C.mutedL}}>Latest: {formatTime(myAttempts[myAttempts.length-1].time_ms)}</div>
        </div>
      </div>
    );
  }

  if(topSeries===null)return(
    <div style={{margin:"16px 16px 0",background:"#fff",borderRadius:12,padding:"14px",border:`1px solid ${C.border}`}}>
      {Header}
      <div style={{textAlign:"center",padding:"20px",color:C.muted,fontSize:13}}>Loading…</div>
    </div>
  );

  const allPoints=topSeries.flatMap(s=>s.points);
  if(allPoints.length===0)return(
    <div style={{margin:"16px 16px 0",background:"#fff",borderRadius:12,padding:"14px",border:`1px solid ${C.border}`}}>
      {Header}
      <div style={{textAlign:"center",padding:"20px",color:C.mutedL,fontSize:13}}>Nothing here yet</div>
    </div>
  );

    const dates=allPoints.map(p=>new Date(p.date).getTime());
  const minDate=Math.min(...dates),maxDate=Math.max(...dates,Date.now());
  const recentTimes=topSeries.filter(s=>s.points.length>0).map(s=>s.points[s.points.length-1].time_ms);
  let domMin=Math.min(...recentTimes),domMax=Math.max(...recentTimes);
  if(domMax===domMin){domMin-=1000;domMax+=1000;}
  const domPad=(domMax-domMin)*0.6;
  domMin-=domPad;domMax+=domPad;
  const xScale=d=>PROGRESS_PLOT_LEFT+(maxDate===minDate?(PROGRESS_PLOT_RIGHT-PROGRESS_PLOT_LEFT)/2:((new Date(d).getTime()-minDate)/(maxDate-minDate))*(PROGRESS_PLOT_RIGHT-PROGRESS_PLOT_LEFT));
  const yScale=t=>{const clamped=Math.min(Math.max(t,domMin),domMax);return PROGRESS_PLOT_TOP+((clamped-domMin)/(domMax-domMin))*(PROGRESS_PLOT_BOTTOM-PROGRESS_PLOT_TOP);};
  const isClamped=t=>t>domMax||t<domMin;
  const buildPath=(points)=>{
    if(points.length===0)return "";
    let d=`M${xScale(points[0].date)},${yScale(points[0].time_ms)}`;
    for(let i=1;i<points.length;i++){
      d+=` L${xScale(points[i].date)},${yScale(points[i-1].time_ms)} L${xScale(points[i].date)},${yScale(points[i].time_ms)}`;
    }
    d+=` L${PROGRESS_PLOT_RIGHT},${yScale(points[points.length-1].time_ms)}`;
    return d;
  };

  const tickCount=6;
  const ticks=Array.from({length:tickCount},(_,i)=>minDate+(maxDate-minDate)*(i/(tickCount-1)));
  const rightLabels=resolveLabelCollisions(topSeries.filter(s=>s.points.length>0).map(s=>({key:s.user_id,y:yScale(s.points[s.points.length-1].time_ms),color:s.color,label:formatTime(s.points[s.points.length-1].time_ms),isYou:s.name==='You'})));
  const leftLabels=resolveLabelCollisions(topSeries.filter(s=>s.points.length>0).map(s=>({key:s.user_id+'_l',y:yScale(s.points[0].time_ms),color:s.color,label:s.name})));

  return(
    <div style={{margin:"16px 16px 0",background:"#fff",borderRadius:12,padding:"14px",border:`1px solid ${C.border}`}}>
      {Header}
      <svg viewBox="0 0 340 130" width="100%" height="130">
        {ticks.map((t,i)=>(
          <line key={i} x1={xScale(t)} y1={PROGRESS_PLOT_TOP} x2={xScale(t)} y2={PROGRESS_PLOT_BOTTOM} stroke="#EDEDED" strokeWidth="1" strokeDasharray="2,3"/>
        ))}
                {topSeries.map(s=>s.points.length>0&&(
          <path key={s.user_id} d={buildPath(s.points)} fill="none" stroke={s.color} strokeWidth={s.name==='You'?2.5:1.5} strokeLinecap="round" strokeLinejoin="round" opacity={s.name==='You'?1:0.85}/>
        ))}
        {topSeries.map(s=>{
          if(s.points.length===0||!isClamped(s.points[0].time_ms))return null;
          const x=xScale(s.points[0].date);
          return <line key={s.user_id+'_stub'} x1={x} y1={PROGRESS_PLOT_BOTTOM} x2={x} y2={PROGRESS_PLOT_BOTTOM-6} stroke={s.color} strokeWidth="1.5" strokeDasharray="1,2.5" opacity="0.5"/>;
        })}
        {topSeries.map(s=>s.points.length>0&&(
          <circle key={s.user_id+'_dot'} cx={PROGRESS_PLOT_RIGHT} cy={yScale(s.points[s.points.length-1].time_ms)} r={s.name==='You'?3:2.5} fill={s.color}/>
        ))}
        {rightLabels.map(l=>(
          <g key={l.key}>
            {Math.abs(l.labelY-l.y)>3&&<line x1={PROGRESS_PLOT_RIGHT+1} y1={l.y} x2={PROGRESS_PLOT_RIGHT+4} y2={l.labelY} stroke={l.color} strokeWidth="1" opacity="0.4"/>}
            <text x={PROGRESS_PLOT_RIGHT+6} y={l.labelY+3} fontSize={l.isYou?11:10} fontWeight={l.isYou?800:700} fill={l.color}>{l.label}</text>
          </g>
        ))}
        {leftLabels.map(l=>(
          <text key={l.key} x={PROGRESS_PLOT_LEFT-8} y={l.labelY+4} fontSize="11" fontWeight={l.label==='You'?700:500} fill={l.color} textAnchor="end">{l.label}</text>
        ))}
        {ticks.map((t,i)=>(
          <text key={'tick'+i} x={xScale(t)} y={122} fontSize="9" fill="#C4C4C4" textAnchor={i===0?"start":i===ticks.length-1?"end":"middle"}>{new Date(t).toLocaleDateString('en-GB',{month:'short'})}</text>
        ))}
      </svg>
    </div>
  );
}


// ── Stage Detail Sheet ────────────────────────────────────────────────────────
// ── Improvement ───────────────────────────────────────────────────────────────
// Small shared pieces used by the Improvement tile and screen
function InsightRing({pct,color,size=54,r,stroke=5,children}){
  const rr=r||(size-stroke)/2,c=2*Math.PI*rr,f=pct>0?Math.max(0.03,Math.min(1,pct)):0;
  return(
    <div style={{position:"relative",width:size,height:size,flexShrink:0}}>
      <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
        <circle cx={size/2} cy={size/2} r={rr} fill="none" stroke="#E6E6E6" strokeWidth={stroke}/>
        {f>0&&<circle cx={size/2} cy={size/2} r={rr} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c*f} ${c}`}/>}
      </svg>
      <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",textAlign:"center"}}>{children}</div>
    </div>
  );
}
function InsightTile({open,onToggle,title,sub,ring,children}){
  return(
    <div style={{margin:"16px 16px 0",background:C.surface,borderRadius:14,border:`1px solid ${C.border}`,overflow:"hidden"}}>
      <button className="tap" onClick={onToggle} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:"14px 16px",background:"none",border:"none",textAlign:"left"}}>
        {ring}
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:700,color:C.text}}>{title}</div>
          <div style={{fontSize:12,color:C.muted,marginTop:2}}>{sub}</div>
        </div>
        <div style={{transform:open?"rotate(180deg)":"none",transition:"transform 0.15s",display:"flex"}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.mutedL} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg></div>
      </button>
      {open&&<div style={{padding:"0 16px 14px"}}>{children}</div>}
    </div>
  );
}
const MiniLabel=({children})=><div style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.8}}>{children}</div>;
const TipBox=({children})=><div style={{marginTop:12,padding:"10px 12px",background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,fontSize:13,color:C.text,lineHeight:1.5}}>{children}</div>;

// --- Improvement maths ---
const fmtPct=v=>(v>=0?'+':'-')+Math.abs(v).toFixed(1)+'%';
const fmtShort=ms=>Math.floor(ms/60000)+':'+String(Math.round((ms%60000)/1000)).padStart(2,'0');
const monthIndex=d=>{const x=new Date(d);return x.getFullYear()*12+x.getMonth();};
const monthName=(idx,style='long')=>{const n=new Date(Math.floor(idx/12),idx%12,1).toLocaleDateString('en-GB',{month:'long'});return style==='short'?n.slice(0,3):n;};

const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
// Compares two sets of runs by average run time. Needs 2+ runs in each.
function impBuild(a,b,lab){
  if(a.length<2||b.length<2)return null;
  const avg=arr=>arr.reduce((s,r)=>s+r.time_ms,0)/arr.length;
  const bestOf=arr=>Math.min(...arr.map(r=>r.time_ms));
  const pa=avg(a),ca=avg(b);
  return{prevAvg:pa,curAvg:ca,prevBest:bestOf(a),curBest:bestOf(b),prevRuns:a,curRuns:b,prevCount:a.length,curCount:b.length,
    diffMs:pa-ca,pct:((pa-ca)/pa)*100,...lab};
}
// This calendar month vs last calendar month
function calcImprovementMonth(runs,now=new Date()){
  const cur=monthIndex(now),prev=cur-1;
  return impBuild(runs.filter(r=>monthIndex(r.created_at)===prev),runs.filter(r=>monthIndex(r.created_at)===cur),
    {mode:'month',prevLong:monthName(prev),curLong:monthName(cur),prevShort:monthName(prev,'short'),curShort:monthName(cur,'short'),inPrev:'in '+monthName(prev),inCur:'in '+monthName(cur)});
}
// Last 7 days vs the 7 days before
function calcImprovementWeek(runs,now=new Date()){
  const D=86400000,t=now.getTime(),at=r=>new Date(r.created_at).getTime();
  return impBuild(runs.filter(r=>at(r)>t-14*D&&at(r)<=t-7*D),runs.filter(r=>at(r)>t-7*D&&at(r)<=t),
    {mode:'week',prevLong:'last week',curLong:'this week',prevShort:'Last wk',curShort:'This wk',inPrev:'last week',inCur:'this week'});
}
// mode 'month' or 'week' forces one. No mode = month if you have it, otherwise the weekly one.
function calcImprovement(runs,now=new Date(),mode){
  if(!runs)return null;
  if(mode==='month')return calcImprovementMonth(runs,now);
  if(mode==='week')return calcImprovementWeek(runs,now);
  return calcImprovementMonth(runs,now)||calcImprovementWeek(runs,now);
}

// --- Improvement stage-sheet card ---
function StageImprovementCard({myAttempts,defaultOpen=false}){
  const [open,setOpen]=useState(defaultOpen);
  const im=calcImprovement(myAttempts);
  if(!im){
    if(!myAttempts||myAttempts.length===0)return null;
    const cur=monthIndex(new Date()),prev=cur-1;
    const nCur=myAttempts.filter(r=>monthIndex(r.created_at)===cur).length,nPrev=myAttempts.filter(r=>monthIndex(r.created_at)===prev).length;
    return(
      <InsightTile
        open={open} onToggle={()=>setOpen(o=>!o)} title="Improvement" sub="Needs 2+ runs in each of the last 2 weeks"
        ring={<InsightRing pct={0} color={C.green}><span style={{fontSize:11,fontWeight:800,color:C.text}}>–</span></InsightRing>}>
        <div style={{fontSize:12,color:C.muted,lineHeight:1.5}}>Ride this stage at least twice in each of the last 2 weeks to see how your average run is changing.</div>
      </InsightTile>
    );
  }
  const up=im.diffMs>=0,color=up?C.green:C.red;
  const ringPct=Math.min(1,Math.abs(im.pct)/3);
  const all=[...im.prevRuns,...im.curRuns].map(r=>r.time_ms);
  const mn=Math.min(...all),mx=Math.max(...all),pad=Math.max(1000,(mx-mn)*0.15);
  const lo=mn-pad,hi=mx+pad,XL=34,XR=312;
  const xs=t=>XL+((t-lo)/(hi-lo))*(XR-XL);
  const ticks=[lo,(lo+hi)/2,hi];
  const xa=xs(im.prevAvg),xb=xs(im.curAvg);
  const bestDrop=(Math.min(...im.prevRuns.map(r=>r.time_ms))-Math.min(...im.curRuns.map(r=>r.time_ms)))/1000;
  const tip=`You rode ${im.curCount} times ${im.inCur} against ${im.prevCount} ${im.inPrev}, and your best ${bestDrop>=0?'dropped by ':'is '}${Math.abs(bestDrop).toFixed(1)}s${bestDrop>=0?'.':' slower.'}`;
  const card=(name,avg,best,count)=>(
    <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:12}}>
      <MiniLabel>{name.toUpperCase()}</MiniLabel>
      <div style={{fontSize:18,fontWeight:800,marginTop:6,color:C.text}}>{formatTime(Math.round(avg))}</div>
      <div style={{fontSize:11,color:C.muted,marginTop:2}}>average run</div>
      <div style={{fontSize:11,color:C.muted,marginTop:6}}>Best {formatTime(best)} &middot; {count} runs</div>
    </div>
  );
  return(
    <InsightTile
      open={open} onToggle={()=>setOpen(o=>!o)} title="Improvement" sub={`${cap(im.curLong)} vs ${im.prevLong}`}
      ring={<InsightRing pct={ringPct} color={color}><span style={{fontSize:11,letterSpacing:-0.4,fontWeight:800,color:C.text}}>{fmtPct(im.pct)}</span></InsightRing>}>
      <div style={{fontSize:17,fontWeight:800,color}}>{Math.abs(im.diffMs/1000).toFixed(1)}s {up?'faster':'slower'} than {im.prevLong}</div>
      <div style={{fontSize:12,color:C.muted,lineHeight:1.45,marginTop:6}}>Your average run {im.inCur} against your average run {im.inPrev}.</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:10,marginTop:12}}>
        {card(im.prevLong,im.prevAvg,im.prevBest,im.prevCount)}
        {card(im.curLong,im.curAvg,im.curBest,im.curCount)}
      </div>
      <div style={{display:"flex",justifyContent:"space-between",marginTop:16,marginBottom:4}}>
        <MiniLabel>{im.mode==='week'?'EVERY RUN, BY WEEK':'EVERY RUN, BY MONTH'}</MiniLabel><div style={{fontSize:10,color:C.muted}}>left = faster</div>
      </div>
      <svg viewBox="0 0 320 112" width="100%" height="112" style={{display:"block"}}>
        <line x1={XL} y1="32" x2={XR} y2="32" stroke="#EDEDED" strokeWidth="1"/>
        <line x1={XL} y1="82" x2={XR} y2="82" stroke="#EDEDED" strokeWidth="1"/>
        <text x="28" y="35" fill={C.muted} fontSize="9" textAnchor="end">{im.prevShort}</text>
        <text x="28" y="85" fill={C.muted} fontSize="9" textAnchor="end">{im.curShort}</text>
        <line x1={xa} y1="57" x2={xb} y2="57" stroke={color} strokeWidth="2" strokeLinecap="round"/>
        <text x={(xa+xb)/2} y="49" fill={color} fontSize="10" fontWeight="700" textAnchor="middle">{(up?'-':'+')+Math.abs(im.diffMs/1000).toFixed(1)+'s'}</text>
        {im.prevRuns.map((r,i)=><circle key={'p'+i} cx={xs(r.time_ms)} cy="32" r="4.5" fill="#9CA3AF" stroke="#fff" strokeWidth="1.5"/>)}
        {im.curRuns.map((r,i)=><circle key={'c'+i} cx={xs(r.time_ms)} cy="82" r="4.5" fill={C.blue} stroke="#fff" strokeWidth="1.5"/>)}
        <rect x={xa-1} y="22" width="2" height="20" rx="1" fill={C.text}/>
        <rect x={xb-1} y="72" width="2" height="20" rx="1" fill={C.text}/>
        {ticks.map((t,i)=><text key={i} x={xs(t)} y="108" fill="#C4C4C4" fontSize="9" textAnchor={i===0?"start":i===2?"end":"middle"}>{fmtShort(t)}</text>)}
      </svg>
      <div style={{fontSize:10,color:C.mutedL,marginTop:4,textAlign:"center"}}>dots = your runs &middot; bar = {im.mode} average</div>
      <TipBox>{tip}</TipBox>
    </InsightTile>
  );
}

// --- Improvement Statistics pieces ---
function improvementRows(grouped,stages){
  if(!grouped)return null;
  const now=new Date(),D=86400000,cur=monthIndex(now);
  // month vs month once you have it, otherwise the last 7 days vs the 7 before
  const mode=Object.keys(grouped).some(id=>calcImprovement(grouped[id],now,'month'))?'month':'week';
  return Object.keys(grouped).map(id=>{
    const stage=stages.find(s=>String(s.id)===String(id));
    if(!stage)return null;
    const im=calcImprovement(grouped[id],now,mode);
    const runsThisMonth=grouped[id].filter(r=>mode==='month'?monthIndex(r.created_at)===cur:new Date(r.created_at).getTime()>now.getTime()-7*D).length;
    if(!im&&runsThisMonth===0)return null;
    return{stage,im,runsThisMonth,mode};
  }).filter(Boolean);
}

function InsightHubTile({ring,title,onClick}){
  return(
    <button className="tap" onClick={onClick} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:12,background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:"18px 16px 16px",minWidth:0}}>
      <div style={{width:70,height:70,display:"flex",alignItems:"center",justifyContent:"center"}}><div style={{transform:"scale(1.25)"}}>{ring}</div></div>
      <div style={{fontSize:14,fontWeight:600,color:C.text}}>{title}</div>
    </button>
  );
}

function ImprovementHubTile({rows,onClick}){
  const scored=rows?rows.filter(r=>r.im):[];
  if(rows===null||scored.length===0)return <InsightHubTile onClick={onClick} title="Improvement" sub={rows===null?"Loading…":"Needs 2+ runs in each of the last 2 weeks"} ring={<InsightRing pct={0} color={C.green}><span style={{fontSize:11,fontWeight:800,color:C.text}}>–</span></InsightRing>}/>;
  const overall=scored.reduce((a,r)=>a+r.im.pct,0)/scored.length;
  const up=overall>=0;
  const ex=scored[0].im;
  return <InsightHubTile onClick={onClick} title="Improvement" sub={`${up?'Faster':'Slower'} · ${ex.curShort} vs ${ex.prevShort}`} ring={<InsightRing pct={Math.min(1,Math.abs(overall)/3)} color={up?C.green:C.red}><span style={{fontSize:11,letterSpacing:-0.4,fontWeight:800,color:C.text}}>{fmtPct(overall)}</span></InsightRing>}/>;
}

const EmptyNote=({children})=><div style={{textAlign:"center",padding:"40px 20px",color:C.muted,fontSize:13}}>{children}</div>;
const StageDiamond=({stage})=><DifficultyDiamond color={(DIFFICULTIES.find(d=>d.val===(stage.difficulty||'blue'))||DIFFICULTIES[0]).color} size={16}/>;

function ImprovementScreen({rows}){
  const [sort,setSort]=useState('best');
  const [explain,setExplain]=useState(false);
  if(rows===null)return <EmptyNote>Loading…</EmptyNote>;
  const scored=rows.filter(r=>r.im);
  if(scored.length===0)return <EmptyNote>Ride the same stage at least twice in each of the last 2 weeks to see your improvement here.</EmptyNote>;
  const overall=scored.reduce((a,r)=>a+r.im.pct,0)/scored.length;
  const up=overall>=0,oColor=up?C.green:C.red;
  const byPct=scored.slice().sort((a,b)=>b.im.pct-a.im.pct);
  const top=byPct[0],low=byPct[byPct.length-1];
  const ordered=scored.slice().sort((a,b)=>sort==='best'?b.im.pct-a.im.pct:a.im.pct-b.im.pct).concat(rows.filter(r=>!r.im));
  const ex=scored[0].im;
  return(
    <div>
      <div style={{padding:"24px 16px 20px",textAlign:"center",borderBottom:`1px solid ${C.border}`}}>
        <div style={{margin:"0 auto",width:132}}>
          <InsightRing size={132} r={56} stroke={10} pct={Math.min(1,Math.abs(overall)/3)} color={oColor}>
            <div><div style={{fontSize:28,fontWeight:800,lineHeight:1,color:C.text}}>{fmtPct(overall)}</div><div style={{fontSize:10,fontWeight:600,color:C.muted,marginTop:6,letterSpacing:0.6}}>{ex.curShort.toUpperCase()}<br/>VS {ex.prevShort.toUpperCase()}</div></div>
          </InsightRing>
        </div>
        <div style={{fontSize:20,fontWeight:800,color:oColor,marginTop:14}}>{up?'Getting faster':'Slowing down'}</div>
        <div style={{fontSize:13,color:C.muted,marginTop:4,lineHeight:1.45}}>Your average run {ex.mode==='week'?'this week against last week':'this month against last month'}, across {scored.length} stage{scored.length===1?'':'s'} you rode in both.</div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:10,padding:"16px 16px 0"}}>
        <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:12}}><MiniLabel>MOST IMPROVED</MiniLabel><div style={{fontSize:14,fontWeight:700,marginTop:6,color:C.text}}>{top.stage.name}</div><div style={{fontSize:12,color:top.im.pct>=0?C.green:C.red,fontWeight:600,marginTop:2}}>{fmtPct(top.im.pct)}</div></div>
        <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:12}}><MiniLabel>{low.im.pct<0?'SLIPPING':'LEAST IMPROVED'}</MiniLabel><div style={{fontSize:14,fontWeight:700,marginTop:6,color:C.text}}>{low.stage.name}</div><div style={{fontSize:12,color:low.im.pct<0?C.red:C.yellow,fontWeight:600,marginTop:2}}>{fmtPct(low.im.pct)}</div></div>
      </div>
      <div style={{padding:"20px 16px 0"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
          <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase"}}>By stage</div>
          <button onClick={()=>setSort(s=>s==='best'?'worst':'best')} style={{background:"none",border:"none",padding:0,fontSize:12,fontWeight:600,color:C.blue}}>Sort: {sort==='best'?'Most improved':'Least improved'} ▾</button>
        </div>
        {ordered.map(({stage,im,runsThisMonth})=>{
          const steady=im&&Math.abs(im.pct)<0.5,upS=im&&im.pct>=0;
          const col=!im?C.mutedL:steady?C.muted:upS?C.green:C.red;
          const w=im?Math.min(50,(Math.abs(im.pct)/4)*50):0;
          return(
            <div key={stage.id} style={{padding:"12px 0",borderBottom:`1px solid ${C.border}`}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <StageDiamond stage={stage}/>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:14,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{stage.name}</div>
                  <div style={{fontSize:12,color:C.muted,marginTop:1}}>{im?`${im.curCount} runs ${im.mode==='week'?'this week':'this month'} · avg ${Math.abs(im.diffMs/1000).toFixed(1)}s ${upS?'faster':'slower'}`:(ex.mode==='week'?'Needs 2+ runs in each of the last 2 weeks':'Needs 2+ runs in both months')}</div>
                </div>
                <div style={{textAlign:"right"}}><div style={{fontSize:18,fontWeight:800,color:col}}>{im?fmtPct(im.pct):'-'}</div><div style={{fontSize:10,fontWeight:600,color:col}}>{!im?'Not enough runs':steady?'Steady':upS?'Faster':'Slower'}</div></div>
              </div>
              <div style={{position:"relative",height:4,background:"#F0F0F0",borderRadius:2,marginTop:9}}>
                <div style={{position:"absolute",top:0,left:`${im&&!upS?50-w:50}%`,width:`${w}%`,height:4,background:col,borderRadius:2}}/>
                <div style={{position:"absolute",top:-2,left:"50%",width:1,height:8,background:C.mutedL}}/>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{margin:"20px 16px 24px",border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}>
        <button onClick={()=>setExplain(e=>!e)} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",padding:"13px 14px",background:"#fff",border:"none",textAlign:"left",fontSize:14,fontWeight:600,color:C.text}}>How it's measured<span style={{color:C.muted,fontSize:12}}>{explain?'Hide':'Show'}</span></button>
        {explain&&<div style={{padding:"0 14px 14px",background:C.surface,fontSize:12,lineHeight:1.55,color:C.text}}>
          <div style={{paddingTop:12}}>{ex.mode==='week'?"We take your average run time on a stage over the last 7 days and compare it with the 7 days before. Once you have runs in two calendar months, it switches to this month against last month.":"We take your average run time on a stage this calendar month and compare it with your average last month."}</div>
          <div style={{marginTop:8}}>The percentage is how much quicker (or slower) that average is. Using percentages lets short and long stages be compared fairly.</div>
          <div style={{marginTop:10,color:C.muted}}>Needs at least 2 runs on the stage in each {ex.mode==='week'?'week':'month'} to count.</div>
        </div>}
      </div>
    </div>
  );
}

// ── Leaderboard wedge (stage sheet) ───────────────────────────────────────────
function LbSeg({options,value,onChange,full}){
  return(
    <div style={{display:"flex",background:C.surface,borderRadius:8,padding:2,gap:2,...(full?{width:"100%",boxSizing:"border-box"}:{})}}>
      {options.map(o=>(
        <button key={o.val} className="tap" onClick={()=>onChange(o.val)} style={{flex:full?1:"none",padding:"5px 10px",borderRadius:6,background:value===o.val?"white":"none",border:"none",fontSize:12,fontWeight:value===o.val?600:400,color:value===o.val?C.text:C.muted,boxShadow:value===o.val?"0 1px 3px rgba(0,0,0,0.1)":"none",whiteSpace:"nowrap"}}>{o.label}</button>
      ))}
    </div>
  );
}
function StageLeaderboardCard({lb,rank,user,stage,period="all",onPeriod,cat="all",onCat}){
  const netOk=useNet();
  const [open,setOpen]=useState(false);
  const{rows:tRows}=useRivlTitles(user);
  const r=22,circ=2*Math.PI*r;
  const filtered=period!=="all"||cat!=="all";
  const frac=rank.myPos&&rank.myPos<=3?1:rank.myPos&&rank.total?Math.max(0,Math.min(1,(rank.total-rank.myPos+1)/rank.total)):0;
  const lead=lb[0];
  const leadMe=!!(lead&&user&&lead.user_id===user.id);
  const sub=lead?`${leadMe?"You lead":lead.name+" leads"} · ${formatTime(lead.time)}`:(filtered?"No times for this filter":"No times yet");
  const centre=rank.myPos?`P${rank.myPos}`:"–";
  return(
    <div style={{margin:"16px 16px 0",background:C.surface,borderRadius:16,border:`1px solid ${C.border}`,overflow:"hidden"}}>
      <button className="tap" onClick={()=>setOpen(o=>!o)} style={{width:"100%",display:"flex",alignItems:"center",gap:16,padding:"18px 16px",background:C.surface,border:"none",textAlign:"left"}}>
        <div style={{position:"relative",width:56,height:56,flexShrink:0}}>
          <svg width="56" height="56" viewBox="0 0 56 56" style={{transform:"rotate(-90deg)"}}>
            <circle cx="28" cy="28" r={r} fill="none" stroke={C.border} strokeWidth="6"/>
            <circle cx="28" cy="28" r={r} fill="none" stroke={frac>0?(rank.myPos===1?"#C9A227":rank.myPos===2?"#9AA0A6":rank.myPos===3?"#AD8158":C.text):"transparent"} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${(frac*circ).toFixed(1)} ${circ.toFixed(1)}`}/>
          </svg>
          <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:rank.myPos>=100?12:17,fontWeight:800,letterSpacing:-0.5,color:C.text}}>{centre}</div>
        </div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:16,fontWeight:700,color:C.text}}>Leaderboard</div>
          <div style={{fontSize:12,color:C.muted,marginTop:4}}>{sub}</div>
        </div>
        {open?<Icon.ChevronUp size={16} color={C.mutedL}/>:<Icon.ChevronDown size={16} color={C.mutedL}/>}
      </button>
      {open&&(
        <div style={{padding:"14px 14px 8px",borderTop:`1px solid ${C.border}`,background:"#fff"}}>
          {!netOk&&<div style={{display:"flex",alignItems:"center",gap:6,fontSize:11.5,color:C.muted,lineHeight:1.35,marginBottom:8}}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>{savedAtText()?`Saved on your phone at ${savedAtText()}`:"Saved on your phone"} · new times show when you're back online</div>}
          {onPeriod&&<div style={{marginBottom:8}}><LbSeg full value={period} onChange={onPeriod} options={[{val:"all",label:"All time"},{val:"year",label:"Past year"},{val:"2m",label:"Past 2 months"}]}/></div>}
          <div style={{display:"flex",alignItems:"center",justifyContent:onCat?"space-between":"flex-end",marginBottom:onCat?12:10}}>
            {onCat&&<LbSeg value={cat} onChange={onCat} options={[{val:"all",label:"All"},{val:"men",label:"Men"},{val:"women",label:"Women"}]}/>}
            <div style={{fontSize:11,color:C.muted,background:C.surface,borderRadius:6,padding:"3px 8px",border:`1px solid ${C.border}`}}>Free · Top 10</div>
          </div>
          {lb.length===0?<div style={{textAlign:"center",padding:"20px",color:C.muted,fontSize:13}}>{filtered?"No riders in this filter yet.":"No times yet — be the first!"}</div>:lb.map((entry,i)=>{
            const isMe=!!(user&&entry.user_id===user.id);
            const gap=i===0?0:entry.time-lb[0].time;
            const mph=avgMph(stage,entry.time);
            return(
              <div key={i} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 12px",background:isMe?C.orangeL:"white",borderRadius:10,marginBottom:6,border:`1px solid ${isMe?C.orange:C.border}`}}>
                <div style={{width:34}}><PositionBadge pos={entry.pos} size={30}/></div>
                <Avatar size={32} url={entry.avatarUrl}/>
                <div style={{flex:1}}><div style={{fontSize:13,fontWeight:isMe?700:500,color:C.text,display:"flex",alignItems:"center"}}>{isMe?"You":entry.name}{titlesOf(tRows,entry.user_id).filter(t=>t.title==="active").map(t=><span key={t.title} style={{display:"inline-flex",marginLeft:6}}><TitleCoin size={24} rank={t.rank} k={TITLE_DEFS[t.title].key}/></span>)}</div><div style={{fontSize:11,color:C.muted}}>{entry.date}{mph!==null?` · ${mph.toFixed(1)} mph`:""}</div></div>
                <div style={{textAlign:"right"}}>
                  <div style={{fontSize:15,fontWeight:700,color:isMe?C.orange:C.text}}>{formatTime(entry.time)}</div>
                  {gap>0&&<div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:3,marginTop:2}}><svg width="7" height="7" viewBox="0 0 10 10"><path d="M1 1 L9 1 L5 9 Z" fill={C.muted}/></svg><span style={{fontSize:10,fontWeight:700,color:C.muted}}>{formatTime(gap)}</span></div>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Speed ─────────────────────────────────────────────────────────────────────
const MPS_TO_MPH=2.23694;

// Length of a stage in metres (along its line if it has one)
function stageLengthM(stage){
  const line=stage&&stage.line_coords&&stage.line_coords.length>1?stage.line_coords:(stage&&stage.start&&stage.finish?[stage.start,stage.finish]:null);
  if(!line)return 0;
  let t=0;for(let i=1;i<line.length;i++)t+=haversine(line[i-1],line[i]);
  return t;
}
// Average speed in mph for a run: stage length over time. null if it can't be worked out.
function avgMph(stage,ms){
  const len=stageLengthM(stage);
  return len>0&&ms>0?len/(ms/1000)*MPS_TO_MPH:null;
}
// Top speed in mph from a saved GPS trace ([[t_ms,lat,lng],...]): the fastest ~150 ft (46 m) stretch. null if there is no usable trace.
function topMphFromTrace(points){
  points=tidyTrace(points);
  if(!Array.isArray(points)||points.length<8)return null;
  const cum=[0];
  for(let i=1;i<points.length;i++)cum.push(cum[i-1]+haversine({lat:points[i-1][1],lng:points[i-1][2]},{lat:points[i][1],lng:points[i][2]}));
  if(cum[cum.length-1]<100)return null;
  let top=0,j=0;
  for(let i=0;i<points.length-1;i++){
    if(j<=i)j=i+1;
    while(j<points.length-1&&(cum[j]-cum[i]<46||points[j][0]-points[i][0]<8000))j++;
    const d=cum[j]-cum[i],dt=(points[j][0]-points[i][0])/1000;
    if(d>=46&&dt>=6){const v=d/dt*MPS_TO_MPH;if(v>top)top=v;}
  }
  return top>0&&top<45?top:null; // anything faster is a GPS glitch, not a rider
}

// Speed wedge on the stage sheet
function StageSpeedCard({stage,user,defaultOpen=false}){
  const [open,setOpen]=useState(defaultOpen);
  const [runs,setRuns]=useState(null);      // [{time_ms,created_at,top}] oldest → newest
  const [sel,setSel]=useState(null);
  const [descent,setDescent]=useState(null);
  const uid=user?user.id:null;
  useEffect(()=>{
    if(!uid)return;
    let off=false;
    (async()=>{
      const {data,error}=await supabase.from('stage_times').select('time_ms,created_at').eq('stage_id',stage.id).eq('user_id',uid).order('created_at',{ascending:true});
      let top=null;   // only the run that set your best has a saved GPS trace
      try{
        const {data:tr}=await supabase.from('run_traces').select('time_ms,points').eq('stage_id',String(stage.id)).eq('user_id',uid).maybeSingle();
        if(tr)top={ms:tr.time_ms,v:topMphFromTrace(tr.points)};
      }catch(e){}
      if(off)return;
      setRuns(error||!data?[]:data.map(r=>({time_ms:r.time_ms,created_at:r.created_at,top:top&&top.ms===r.time_ms?top.v:null})));
    })();
    return()=>{off=true;};
  },[stage.id,uid]);
  useEffect(()=>{
    if(typeof stageDescentFt!=='function')return;
    let off=false;
    stageDescentFt(stage).then(ft=>{if(!off)setDescent(ft);}).catch(()=>{});
    return()=>{off=true;};
  },[stage.id]);
  const scrollRef=useRef(null);
  useEffect(()=>{const el=scrollRef.current;if(el)el.scrollLeft=el.scrollWidth;},[open,runs&&runs.length]);
  const len=stageLengthM(stage);
  if(!runs||runs.length===0||!(len>0))return null;
  const n=runs.length,lastI=n-1;
  const mphOf=r=>len/(r.time_ms/1000)*MPS_TO_MPH;
  let bestI=0;runs.forEach((r,i)=>{if(r.time_ms<runs[bestI].time_ms)bestI=i;});
  const si=sel!==null&&sel<n?sel:lastI,cur=runs[si],last=runs[lastI];
  const off0=0,shown=runs,scroll=n>8,col=scroll?{flex:"0 0 40px"}:{flex:1};
  const avgs=shown.map(mphOf);
  const lo=Math.min(...avgs)-1,hi=Math.max(...avgs)+0.1;
  const bars=shown.map((r,k)=>{const i=off0+k;return{i,h:Math.round(8+((avgs[k]-lo)/(hi-lo))*48),color:i===si?'#1E3A8A':(i===bestI?C.green:C.blue),avg:avgs[k].toFixed(1),avgFg:i===si?C.text:C.muted,top:r.top===null?'–':r.top.toFixed(1),topFg:r.top===null?C.mutedL:C.text};});
  const dShort=d=>new Date(d).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
  const segVal=si===lastI?'latest':(si===bestI?'best':'');
  const blurb=si===bestI?'Your best run on this stage.':(si===lastI?'Your latest run on this stage.':'A past run on this stage.');
  const tip=cur.top===null?"Top speed isn't available for this run. It comes from the GPS trace saved with your best run on a stage, so other runs don't have one.":'Average speed is the stage length over your time. Top speed is the fastest point your phone recorded.';
  const sbox=(label,value,sub,color)=>(
    <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"12px 10px"}}>
      <MiniLabel>{label}</MiniLabel>
      <div style={{fontSize:18,fontWeight:800,marginTop:6,color:color||C.text}}>{value}</div>
      <div style={{fontSize:11,color:C.muted,marginTop:2}}>{sub}</div>
    </div>
  );
  return(
    <InsightTile
      open={open} onToggle={()=>setOpen(o=>!o)} title="Speed"
      sub={last.top===null?'mph average · latest run':`Top ${last.top.toFixed(1)} mph · latest run`}
      ring={<InsightRing pct={Math.min(1,mphOf(last)/mphOf(runs[bestI]))} color={C.blue}><span style={{fontSize:16,fontWeight:800,color:C.text,letterSpacing:-0.3}}>{mphOf(last).toFixed(1)}</span></InsightRing>}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div style={{fontSize:17,fontWeight:800,color:C.text}}>{dShort(cur.created_at)} · {formatTime(cur.time_ms)}</div>
        <SegControl options={[{val:'latest',label:'Latest'},{val:'best',label:'Best'}]} value={segVal} onChange={v=>setSel(v==='best'?bestI:lastI)}/>
      </div>
      <div style={{fontSize:12,color:C.muted,lineHeight:1.45,marginTop:6}}>{blurb}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8,marginTop:12}}>
        {sbox('AVERAGE',mphOf(cur).toFixed(1),'mph')}
        {sbox('TOP',cur.top===null?'–':cur.top.toFixed(1),cur.top===null?'not recorded':'mph',cur.top===null?C.mutedL:C.text)}
        {sbox('DESCENT',descent?fatCommas(descent):'–','ft')}
      </div>
      <div style={{marginTop:16}}>
        <div style={{display:"flex",justifyContent:"space-between",marginBottom:8}}>
          <MiniLabel>AVERAGE SPEED, PER RUN</MiniLabel><div style={{fontSize:10,color:C.muted}}>{scroll?'tap a run · swipe for older':'tap a run'}</div>
        </div>
        <div ref={scrollRef} style={{overflowX:"auto",paddingBottom:2}}>
          <div style={{width:scroll?"max-content":"100%"}}>
            <div style={{display:"flex",alignItems:"flex-end",gap:6,height:64}}>
              {bars.map(b=>(
                <div key={b.i} onClick={()=>setSel(b.i)} style={{...col,display:"flex",flexDirection:"column",justifyContent:"flex-end",alignItems:"center",height:"100%",cursor:"pointer"}}>
                  <div style={{width:"100%",height:b.h,background:b.color,borderRadius:"3px 3px 0 0",minHeight:3}}/>
                </div>
              ))}
            </div>
            <div style={{height:1,background:C.border}}/>
            <div style={{display:"flex",gap:6,marginTop:5}}>
              {bars.map(b=><div key={b.i} style={{...col,textAlign:"center",fontSize:10,fontWeight:700,color:b.avgFg}}>{b.avg}</div>)}
            </div>
            <div style={{position:"sticky",left:0,display:"inline-block",marginTop:14,marginBottom:4}}><MiniLabel>TOP SPEED, PER RUN (MPH)</MiniLabel></div>
            <div style={{display:"flex",gap:6}}>
              {bars.map(b=><div key={b.i} style={{...col,textAlign:"center",fontSize:10,fontWeight:700,color:b.topFg}}>{b.top}</div>)}
            </div>
          </div>
        </div>
      </div>
      <TipBox>{tip}</TipBox>
    </InsightTile>
  );
}

// Slim row: distance (along the stage line), descent, gradient (steepest 50 m).
// ---- Trail conditions: live weather for the stage's start (Open-Meteo, Met Office UK model) ----
function wxFetch(stage,units){
  const p=new URLSearchParams({latitude:stage.start.lat.toFixed(4),longitude:stage.start.lng.toFixed(4),hourly:'precipitation',current:'temperature_2m,wind_speed_10m,precipitation,weather_code',daily:'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,sunset',past_days:'3',forecast_days:'7',timezone:'auto',wind_speed_unit:units==="imperial"?'mph':'kmh'});
  const get=m=>fetch('https://api.open-meteo.com/v1/forecast?'+p.toString()+(m?'&models='+m:'')).then(r=>r.ok?r.json():Promise.reject(new Error('wx '+r.status)));
  const ok=j=>j&&j.hourly&&j.hourly.precipitation&&j.hourly.precipitation.some(v=>v!=null)&&j.daily&&j.daily.weather_code&&j.daily.weather_code.some(v=>v!=null);
  return get('ukmo_seamless').then(j=>ok(j)?j:get('')).catch(()=>get(''));
}
function wxKind(code){ // WMO weather codes -> icon + words
  const c=code==null?3:code;
  if(c===0)return{k:"sun",t:"Sunny"};if(c<=2)return{k:"part",t:"Sunny spells"};if(c===3)return{k:"cloud",t:"Cloudy"};
  if(c===45||c===48)return{k:"fog",t:"Fog"};if(c>=51&&c<=57)return{k:"rain",t:"Drizzle"};
  if(c===61)return{k:"rain",t:"Light rain"};if(c>=62&&c<=64)return{k:"rain",t:"Rain"};if(c>=65&&c<=67)return{k:"rain",t:"Heavy rain"};
  if(c>=71&&c<=77)return{k:"snow",t:"Snow"};if(c>=80&&c<=82)return{k:"showers",t:"Showers"};if(c===85||c===86)return{k:"snow",t:"Snow showers"};
  if(c>=95)return{k:"storm",t:"Thunderstorms"};return{k:"cloud",t:"Cloudy"};
}
function WxIcon({k,size=30}){
  const sun=<><circle cx="12" cy="12" r="4.6" fill="#F5A524"/><g stroke="#F5A524" strokeWidth="1.9" strokeLinecap="round"><path d="M12 2.2v2.2M12 19.6v2.2M2.2 12h2.2M19.6 12h2.2M5.1 5.1l1.5 1.5M17.4 17.4l1.5 1.5M5.1 18.9l1.5-1.5M17.4 6.6l1.5-1.5"/></g></>;
  const cloud=<path d="M7.2 18.5h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.3 3.4 3.4 0 0 0 .1 6.7z" fill="#C3C7CE"/>;
  const drops=<g stroke="#3B82F6" strokeWidth="1.8" strokeLinecap="round"><path d="M8.5 20.5l-.8 2"/><path d="M12.5 20.5l-.8 2"/><path d="M16.5 20.5l-.8 2"/></g>;
  const flakes=<g fill="#93C5FD"><circle cx="8" cy="21.3" r="1.1"/><circle cx="12" cy="22" r="1.1"/><circle cx="16" cy="21.3" r="1.1"/></g>;
  const inner=k==="sun"?sun
    :k==="part"?<><g transform="translate(5 -3) scale(.62)">{sun}</g><g transform="translate(0 -1)">{cloud}</g></>
    :k==="cloud"?<g transform="translate(0 -1)">{cloud}</g>
    :k==="fog"?<><g transform="translate(0 -4)">{cloud}</g><g stroke="#B8BCC4" strokeWidth="1.8" strokeLinecap="round"><path d="M5 18.5h14"/><path d="M7 21.5h10"/></g></>
    :k==="showers"?<><g transform="translate(5 -3) scale(.62)">{sun}</g><g transform="translate(0 -3)">{cloud}</g>{drops}</>
    :k==="snow"?<><g transform="translate(0 -3)">{cloud}</g>{flakes}</>
    :k==="storm"?<><g transform="translate(0 -3)">{cloud}</g><path d="M12.6 16.2l-2.4 3.6h2.2l-1.2 3.2 3.4-4.4h-2.3l1.3-2.4z" fill="#F5A524"/></>
    :<><g transform="translate(0 -3)">{cloud}</g>{drops}</>;
  return <svg width={size} height={size} viewBox="0 0 24 24" style={{flexShrink:0}}>{inner}</svg>;
}
const TRAIL_LOOK={dry:{l:"Dry",c:"#15803D",bg:"#F0FDF4",bd:"#BBF7D0",i:0},damp:{l:"Damp",c:"#CA8A04",bg:"#FEFCE8",bd:"#FDE68A",i:1},wet:{l:"Wet",c:"#DC2626",bg:"#FEF2F2",bd:"#FECACA",i:2}};
// how wet the ground is at hour index `at`: recent rain counts more, cold still air dries slower
function trailScore(rain,at,temp,windMph){
  let hl=30;if(temp>=12)hl*=0.7;else if(temp<8)hl*=1.25;if(windMph>=12)hl*=0.8;
  let score=0,last=null,r48=0;
  for(let i=at-1,age=0;i>=0&&age<120;i--,age++){score+=rain[i]*Math.pow(0.5,age/hl);if(age<48)r48+=rain[i];if(last===null&&rain[i]>=0.2)last=age;}
  return{score,last,r48};
}
function trailDays(j){
  const H=j.hourly,Dy=j.daily,rain=H.precipitation.map(v=>v||0);
  const kmh=j.current_units&&j.current_units.wind_speed_10m==="km/h";
  const toMph=w=>kmh?w/1.609:w;
  const nowT=Date.parse(j.current.time)||Date.now();
  let nowI=H.time.findIndex(x=>Date.parse(x)>nowT);if(nowI<0)nowI=rain.length;nowI=Math.max(1,nowI);
  const today=j.current.time.slice(0,10);
  const mm=x=>x<1?x.toFixed(1):String(Math.round(x));
  const hourIdx=(day,h)=>H.time.indexOf(`${day}T${String(h).padStart(2,"0")}:00`);
  const out=[];
  Dy.time.forEach((day,di)=>{
    if(day<today)return;
    const isToday=day===today;
    const temp=isToday?j.current.temperature_2m:Dy.temperature_2m_max[di];
    const windMph=toMph(isToday?j.current.wind_speed_10m:(Dy.wind_speed_10m_max[di]||0));
    const at=isToday?nowI:Math.max(1,hourIdx(day,12));
    const {score,last,r48}=trailScore(rain,at,temp,windMph);
    const s0=hourIdx(day,0),dayRain=s0>=0?rain.slice(s0,s0+24):[];
    const dayTot=Dy.precipitation_sum[di]!=null?Dy.precipitation_sum[di]:dayRain.reduce((a,v)=>a+v,0);
    const morning=s0>=0?rain.slice(s0+6,s0+12).reduce((a,v)=>a+v,0):0,afternoon=s0>=0?rain.slice(s0+12,s0+20).reduce((a,v)=>a+v,0):0;
    const next12=rain.slice(nowI,nowI+12).reduce((a,v)=>a+v,0);
    const rainingNow=isToday?(j.current.precipitation||0)>=0.3:rain.slice(Math.max(0,at-2),at+2).reduce((a,v)=>a+v,0)>=1;
    let v=score<0.7?"dry":score<7?"damp":"wet";
    if(rainingNow&&v==="dry")v="damp";
    if(rainingNow&&score>=5)v="wet";
    const goEarly=morning<0.3&&afternoon>=1?" Go early for the driest runs.":"";
    let why;
    if(isToday){
      why=v==="dry"?`No rain ${last===null||last>=48?`for ${last===null?"5+":Math.floor(last/24)} days`:`for ${last} hours`}${next12>=0.5?`, but ${mm(next12)} mm is due in the next 12 hours`:" and none due"}. Expect fast, dry trails.`
        :v==="damp"?(rainingNow?`${mm(r48)} mm in the last 48 hours and it's raining now. Expect damp corners and slippy roots.`
          :last!==null&&last>=12&&next12<0.5?`${mm(r48)} mm in the last 48 hours, dry for ${last} hours${windMph>=12?" with a breeze":""}, so it's drying out. Roots and rocks may still be greasy.`
          :`${mm(r48)} mm in the last 48 hours${temp<8&&windMph<10?" and cool, still air, so it's drying slowly":""}. Expect damp corners and slippy roots.`)
        :`${mm(r48)} mm of rain in the last 48 hours${next12>=1?`, and ${mm(next12)} mm more due in the next 12 hours`:""}. Expect mud and standing water; you might not beat your best today.`;
    }else{
      why=v==="dry"?(dayTot<0.2?"Dry all day and the ground should have dried out. A good day to chase a time.":`Only ${mm(dayTot)} mm due and the ground should be dry. A good day to chase a time.`)+goEarly
        :v==="damp"?(dayTot>=0.5?`${mm(dayTot)} mm of rain due. Expect damp corners and slippy roots.${goEarly}`:`Dry, but the ground will still be soft from earlier rain, so it's drying out. Roots will be greasy.`)
        :`${mm(dayTot)} mm of rain due${r48>=5?" on top of already wet ground":""}. Expect mud and standing water.${goEarly}`;
    }
    const kind=wxKind(isToday&&j.current.weather_code!=null?j.current.weather_code:Dy.weather_code[di]);
    out.push({day,isToday,label:isToday?"Today":new Date(day+"T12:00:00").toLocaleDateString('en-GB',{weekday:'short'}),v,why,kind,
      t:Math.round(isToday?j.current.temperature_2m:Dy.temperature_2m_max[di]),hi:Math.round(Dy.temperature_2m_max[di]),lo:Math.round(Dy.temperature_2m_min[di]),
      rain:dayTot,wind:Math.round(isToday?j.current.wind_speed_10m:(Dy.wind_speed_10m_max[di]||0)),sunset:Dy.sunset&&Dy.sunset[di]?Dy.sunset[di].slice(11,16):null,dayRain});
  });
  const h12=t=>{const h=new Date(Date.parse(t)).getHours();return h===0?"12am":h<12?`${h}am`:h===12?"12pm":`${h-12}pm`;};
  const lab=(arr,start)=>arr.map((_,i)=>i%6===0&&H.time[start+i]?h12(H.time[start+i]):"");
  const last24=rain.slice(Math.max(0,nowI-24),nowI),next24=rain.slice(nowI,nowI+24);
  return{days:out,last24,last24Labels:lab(last24,Math.max(0,nowI-24)),next24,next24Labels:lab(next24,nowI).map((l,i)=>i===0?"now":l),windUnit:kmh?"km/h":"mph"};
}
function StageConditionsCard({stage,units}){
  const key='rivl_wx2_'+stage.id+'_'+(units==="imperial"?'i':'m');
  const [wx,setWx]=useState(null);
  const [err,setErr]=useState(false);
  const [sel,setSel]=useState(0);
  const [rt,setRt]=useState("next");
  useEffect(()=>{
    let off=false;setErr(false);setSel(0);
    let cached=null;try{cached=JSON.parse(localStorage.getItem(key)||'null');}catch(e){}
    setWx(cached&&cached.j?cached:null);
    if(cached&&cached.j&&Date.now()-cached.at<30*60*1000)return; // fresh enough (weather updates hourly)
    wxFetch(stage,units).then(j=>{if(off)return;const o={j,at:Date.now()};setWx(o);try{localStorage.setItem(key,JSON.stringify(o));}catch(e){}}).catch(()=>{if(!off)setErr(true);});
    return()=>{off=true;};
  },[stage.id,units]);
  let T=null;try{T=wx?trailDays(wx.j):null;}catch(e){T=null;}
  const updated=wx?new Date(wx.at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):"";
  const card={margin:"16px 16px 0",background:C.surface,borderRadius:16,border:`1px solid ${C.border}`,overflow:"hidden"};
  if(!T||!T.days.length)return(
    <div style={{...card,display:"flex",alignItems:"center",gap:16,padding:"18px 16px"}}>
      <div style={{width:56,height:56,borderRadius:16,background:"#fff",border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><WxIcon k="cloud" size={30}/></div>
      <div><div style={{fontSize:16,fontWeight:700,color:C.text}}>Trail conditions</div><div style={{fontSize:13,color:C.muted,marginTop:2}}>{err?"Weather unavailable right now":"Checking the weather…"}</div></div>
    </div>
  );
  const d=T.days[Math.min(sel,T.days.length-1)],look=TRAIL_LOOK[d.v];
  const segCols=[TRAIL_LOOK.dry.c,TRAIL_LOOK.damp.c,TRAIL_LOOK.wet.c];
  const arr=d.isToday?(rt==="last"?T.last24:T.next24):d.dayRain;
  const labels=d.isToday?(rt==="last"?T.last24Labels:T.next24Labels):["12am","","","","","","6am","","","","","","12pm","","","","","","6pm","","","","",""];
  const tot=arr.reduce((a,v)=>a+v,0),max=Math.max(1,...arr);
  const line={borderTop:"1px solid #EFEFEC",background:"#fff"};
  const mm=x=>x<1?x.toFixed(1):String(Math.round(x));
  return(
    <div style={card}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 16px 12px"}}>
        <div style={{fontSize:16,fontWeight:700,color:C.text}}>Trail conditions</div>
        <div style={{fontSize:11.5,color:"#9A9A98"}}>Updated {updated}</div>
      </div>
      <div style={{display:"flex",gap:6,overflowX:"auto",padding:"0 12px 14px",scrollbarWidth:"none"}}>
        {T.days.map((x,i)=><button key={x.day} className="tap" onClick={()=>setSel(i)} style={{flex:"0 0 auto",width:62,borderRadius:14,padding:"9px 0 8px",display:"flex",flexDirection:"column",alignItems:"center",gap:5,border:`1.5px solid ${i===sel?C.text:"transparent"}`,background:i===sel?"#fff":"transparent",boxShadow:i===sel?"0 2px 8px rgba(0,0,0,0.06)":"none"}}>
          <span style={{fontSize:12.5,fontWeight:700,color:C.text}}>{x.label}</span>
          <WxIcon k={x.kind.k} size={30}/>
          <span style={{fontSize:12,fontWeight:700,color:C.text}}>{x.hi}° <span style={{color:"#9A9A98",fontWeight:500}}>{x.lo}°</span></span>
          <span style={{width:22,height:4,borderRadius:2,background:TRAIL_LOOK[x.v].c}}/>
        </button>)}
      </div>
      <div style={{borderTop:`1px solid ${C.border}`,background:"#fff",padding:"16px 16px 14px"}}>
        <div style={{display:"flex",alignItems:"center",gap:12}}>
          <div style={{fontSize:18,fontWeight:800,borderRadius:12,padding:"6px 14px",border:`1px solid ${look.bd}`,background:look.bg,color:look.c,flexShrink:0}}>{look.l}</div>
          <div style={{flex:1,minWidth:0,fontSize:12.5,lineHeight:1.4,color:"#4A4A4A"}}>{d.why}</div>
        </div>
        <div style={{display:"flex",gap:3,marginTop:14}}>{[0,1,2].map(i=><div key={i} style={{flex:1,height:6,borderRadius:3,background:i<=look.i?segCols[i]:"#ECECEA",opacity:i<look.i?0.35:1}}/>)}</div>
        <div style={{display:"flex",marginTop:5}}>{["Dry","Damp","Wet"].map((x,i)=><span key={x} style={{flex:1,fontSize:9.5,fontWeight:i===look.i?800:600,color:i===look.i?C.text:"#9A9A98",textAlign:i===0?"left":i===2?"right":"center"}}>{x}</span>)}</div>
      </div>
      <div style={{...line,display:"flex",alignItems:"center",gap:12,padding:"12px 16px"}}>
        <WxIcon k={d.kind.k} size={34}/>
        <div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,color:C.text}}>{d.kind.t}</div><div style={{fontSize:12,color:C.muted}}>Low {d.lo}° · High {d.hi}°</div></div>
        <div style={{fontSize:30,fontWeight:800,letterSpacing:-1,color:C.text}}>{d.t}°</div>
      </div>
      <div style={{...line,display:"grid",gridTemplateColumns:"repeat(3,1fr)"}}>
        {[[<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2.7s6 6.6 6 11.3a6 6 0 0 1-12 0c0-4.7 6-11.3 6-11.3z"/></svg>,`${mm(d.rain)} mm`,"rain"],
          [<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2" strokeLinecap="round"><path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/></svg>,`${d.wind} ${T.windUnit}`,""],
          [<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>,d.sunset||"—","dark"]].map(([ic,v,s],i)=>
          <div key={i} style={{padding:"10px 6px",display:"flex",alignItems:"center",justifyContent:"center",gap:6,fontSize:12.5,fontWeight:700,color:C.text,borderLeft:i?"1px solid #EFEFEC":"none"}}>{ic}{v}{s&&<span style={{fontWeight:500,color:C.muted,fontSize:11.5}}>{s}</span>}</div>)}
      </div>
      <div style={{...line,padding:"12px 14px"}}>
        {d.isToday
          ?<div style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}><div style={{flex:1}}><LbSeg full value={rt} onChange={setRt} options={[{val:"last",label:"Last 24h"},{val:"next",label:"Next 24h"}]}/></div><div style={{fontSize:13,fontWeight:800,color:C.text,whiteSpace:"nowrap"}}>{tot.toFixed(1)} mm</div></div>
          :<div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}><div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase"}}>Rain on {d.label}, by hour</div><div style={{fontSize:13,fontWeight:800,color:C.text}}>{tot.toFixed(1)} mm</div></div>}
        <div style={{display:"flex",alignItems:"flex-end",gap:2,height:56}}>{arr.map((v,i)=><div key={i} style={{flex:1,height:Math.max(3,Math.round(v/max*56)),background:v<0.05?"#E6E6E6":"#60A5FA",borderRadius:"3px 3px 0 0"}}/>)}</div>
        <div style={{display:"flex",gap:2,marginTop:4}}>{labels.map((l,i)=><div key={i} style={{flex:1,fontSize:9.5,color:"#9A9A98",whiteSpace:"nowrap",overflow:"visible"}}>{l}</div>)}</div>
      </div>
      <div style={{...line,display:"flex",justifyContent:"space-between",gap:8,fontSize:11,color:"#9A9A98",padding:"10px 14px 12px"}}><span>For this stage's start</span><span>Weather: Open-Meteo · Met Office</span></div>
    </div>
  );
}
function StageInfoRow({stage,units,heightUnit}){
  const [descFt,setDescFt]=useState(undefined); // undefined = loading, null = unavailable
  const [steep,setSteep]=useState(undefined);
  useEffect(()=>{
    let off=false;
    setDescFt(undefined);setSteep(undefined);
    stageDescentFt(stage).then(v=>{if(!off)setDescFt(v||null);}).catch(()=>{if(!off)setDescFt(null);});
    stageSteepPct(stage).then(v=>{if(!off)setSteep(v);}).catch(()=>{if(!off)setSteep(null);});
    return()=>{off=true;};
  },[stage.id]);
  const len=stageLengthM(stage);
  const imperial=units==="imperial";
  const miles=len/1609.34;
  const distVal=len<=0?"—":imperial?miles.toFixed(miles<1?2:1):(len<1000?String(Math.round(len)):(len/1000).toFixed(1));
  const distUnit=len<=0?"":imperial?"mi":(len<1000?"m":"km");
  const useFt=heightUnit!=="m";
  const descVal=typeof descFt!=="number"?"—":(useFt?fatCommas(descFt):String(Math.round(descFt/M_TO_FT)));
  const steepVal=typeof steep!=="number"?"—":String(steep);
  const cell=(label,val,unit,first)=>(
    <div style={{display:"flex",alignItems:"baseline",justifyContent:"center",gap:5,padding:"10px 4px",borderLeft:first?"none":`1px solid ${C.border}`}}>
      <span style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.6}}>{label}</span>
      <span style={{fontSize:14,fontWeight:800,color:C.text,letterSpacing:-0.3}}>{val}{unit&&val!=="—"&&<span style={{fontSize:11,fontWeight:600,color:C.muted,marginLeft:1}}>{unit}</span>}</span>
    </div>
  );
  return(
    <div style={{margin:"12px 16px 0",background:C.surface,borderRadius:12,border:`1px solid ${C.border}`,display:"grid",gridTemplateColumns:"1fr 1fr 1fr",overflow:"hidden"}}>
      {cell("DISTANCE",distVal,distUnit,true)}
      {cell("DESCENT",descVal,useFt?"ft":"m")}
      {cell("GRADIENT",steepVal,"%")}
    </div>
  );
}

    function StageDetailSheet({stage,onClose,onRace,onOpenSections,user,onRename,units,heightUnit,onDelete}){
    const [lb,setLb]=useState([]);
    const [lbAll,setLbAll]=useState([]);
const [rank,setRank]=useState({total:0,myPos:0});
    const [lbRaw,setLbRaw]=useState([]);
    const [lbPeriod,setLbPeriod]=useState("all");
    const [lbCat,setLbCat]=useState("all");
const [myAttempts,setMyAttempts]=useState([]);
const [ghostPick,setGhostPick]=useState(false);
const [goalMs,setGoalMs]=useState(null);
const runCond=useRunConditions(stage,myAttempts);
const [editingName,setEditingName]=useState(false);
const [nameVal,setNameVal]=useState(stage.name);
const [savingName,setSavingName]=useState(false);
const [difficulty,setDifficulty]=useState(stage.difficulty||'blue');
const [editingDifficulty,setEditingDifficulty]=useState(false);
const [builtBy,setBuiltBy]=useState(stage.built_by||'');
const [editingBuiltBy,setEditingBuiltBy]=useState(false);
const [builtByVal,setBuiltByVal]=useState(stage.built_by||'');
const saveBuiltBy=async()=>{
  const trimmed=builtByVal.trim().slice(0,60);
  const{error}=await supabase.from('stages').update({built_by:trimmed||null}).eq('id',stage.id);
  if(error){alert(error.message);return;}
  stage.built_by=trimmed||null;
  setBuiltBy(trimmed);setBuiltByVal(trimmed);setEditingBuiltBy(false);
};
const saveDifficulty=async(val)=>{
  setDifficulty(val);setEditingDifficulty(false);stage.difficulty=val;
  const{error}=await supabase.from('stages').update({difficulty:val}).eq('id',stage.id);
  if(error)alert(error.message);
};
 
    useEffect(()=>{supabase.from('stage_times').select('time_ms,user_id,created_at,profiles(display_name,avatar_url,category)').eq('stage_id',stage.id).order('time_ms',{ascending:true}).then(({data})=>{if(data){setLbRaw(data);const seen={};const best=data.filter(t=>{const id=t.user_id;if(seen[id])return false;seen[id]=true;return true;});setLb(best.slice(0,10).map((t,i)=>({pos:i+1,name:t.profiles?.display_name||'Rider',avatarUrl:t.profiles?.avatar_url||null,time:t.time_ms,date:new Date(t.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'}),user_id:t.user_id})));setLbAll(best.map((t,i)=>({pos:i+1,name:t.profiles?.display_name||'Rider',time:t.time_ms,user_id:t.user_id})));setRank({total:best.length,myPos:user?(best.findIndex(t=>t.user_id===user.id)+1):0});}});},[stage.id,user]);

 useEffect(()=>{if(!user)return;supabase.from('stage_times').select('time_ms,created_at').eq('stage_id',stage.id).eq('user_id',user.id).order('created_at',{ascending:true}).then(({data})=>{if(data)setMyAttempts(data);});},[stage.id,user]);
const isCreator=!!(user&&stage.created_by&&stage.created_by===user.id);
const saveName=async()=>{const trimmed=nameVal.trim();if(!trimmed||trimmed===stage.name){setEditingName(false);setNameVal(stage.name);return;}setSavingName(true);const{error}=await supabase.from('stages').update({name:trimmed}).eq('id',stage.id);setSavingName(false);if(error){alert(error.message);return;}onRename&&onRename(stage.id,trimmed);setEditingName(false);};
const dist=haversine(stage.start,stage.finish);
const saveEdits=async()=>{
  const nm=nameVal.trim()||stage.name;
  const bb=builtByVal.trim().slice(0,60);
  setSavingName(true);
  const{error}=await supabase.from('stages').update({name:nm,built_by:bb||null,difficulty}).eq('id',stage.id);
  setSavingName(false);
  if(error){alert(error.message);return;}
  const renamed=nm!==stage.name;
  stage.built_by=bb||null;stage.difficulty=difficulty;
  setNameVal(nm);setBuiltBy(bb);setBuiltByVal(bb);
  if(renamed&&onRename)onRename(stage.id,nm);
  setEditingName(false);
};
const myEntry=lb.find(e=>user&&e.user_id===user.id);

const lbFiltered=lbPeriod!=="all"||lbCat!=="all";
let lbView={lb,rank};
if(lbFiltered){
  const cutoff=lbPeriod==="year"?Date.now()-365*86400000:lbPeriod==="2m"?Date.now()-61*86400000:0;
  const seenV={};
  const bestV=lbRaw.filter(t=>{
    if(cutoff&&new Date(t.created_at).getTime()<cutoff)return false;
    if(lbCat!=="all"&&(t.profiles&&t.profiles.category)!==lbCat)return false;
    if(seenV[t.user_id])return false;seenV[t.user_id]=true;return true;
  });
  lbView={
    lb:bestV.slice(0,10).map((t,i)=>({pos:i+1,name:t.profiles?.display_name||'Rider',avatarUrl:t.profiles?.avatar_url||null,time:t.time_ms,date:new Date(t.created_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'}),user_id:t.user_id})),
    rank:{total:bestV.length,myPos:user?(bestV.findIndex(t=>t.user_id===user.id)+1):0}
  };
}
  const myPos=rank.myPos||null;
  const medalColor=pos=>pos===1?"#FFD700":pos===2?"#C0C0C0":pos===3?"#CD7F32":null;
  return(
    <div style={{padding:"0 0 40px"}}>
<div style={{background:"#fff",padding:"16px 16px 4px",borderBottom:`1px solid ${C.border}`}}>
<div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:16}}>
<div style={{flex:1,marginRight:12,minWidth:0}}>
<div style={{display:"flex",alignItems:"center",gap:8}}>
<div style={{fontSize:20,fontWeight:800,color:C.text}}>{nameVal}</div>
{isCreator&&!editingName&&<button className="tap" onClick={()=>setEditingName(true)} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:6,padding:"3px 8px",color:C.muted,fontSize:11,fontWeight:600}}>Edit</button>}
</div>
<div style={{display:"flex",alignItems:"center",gap:8,marginTop:5,fontSize:12,color:C.muted,flexWrap:"wrap"}}>
<span style={{display:"inline-flex",alignItems:"center",gap:5}}>
<TallDiamond color={DIFFICULTIES.find(d=>d.val===difficulty)?.color} size={15}/>
<span style={{fontWeight:600,color:DIFFICULTIES.find(d=>d.val===difficulty)?.color}}>{DIFFICULTIES.find(d=>d.val===difficulty)?.label}</span>
</span>
{stage.privacy&&stage.privacy!=="public"&&<><span style={{color:C.mutedL}}>·</span><span style={{display:"inline-flex",alignItems:"center",gap:4}}>{stage.privacy==="private"?<Icon.Lock size={11} color={C.muted}/>:<Icon.Users size={12} color={C.muted}/>}{stage.privacy==="private"?"Private":"Group"}</span></>}
{builtBy&&<><span style={{color:C.mutedL}}>·</span><span>Built by <span style={{fontWeight:600,color:C.text}}>{builtBy}</span></span></>}
</div>
</div>
<button className="tap" onClick={onClose} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,padding:"6px 12px",color:C.text,fontSize:13}}>Close</button>
</div>
{editingName&&isCreator&&(
<div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:12,marginBottom:16}}>
<div style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.6,marginBottom:6}}>NAME</div>
<input value={nameVal} onChange={e=>setNameVal(e.target.value)} style={{width:"100%",boxSizing:"border-box",fontSize:15,fontWeight:700,color:C.text,border:`1.5px solid ${C.blue}`,borderRadius:8,padding:"8px 10px",background:"#fff"}}/>
<div style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.6,margin:"12px 0 6px"}}>DIFFICULTY</div>
<div style={{display:"flex",gap:8}}>
{DIFFICULTIES.map(d=>{const on=difficulty===d.val;return(
d.val==="blue"?<div key="dp" style={{width:"100%"}}><DifficultyPicker value={difficulty} onChange={setDifficulty}/></div>:null
);})}
</div>
<div style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.6,margin:"12px 0 6px"}}>TRAIL BUILT BY</div>
<input value={builtByVal} maxLength={60} onChange={e=>setBuiltByVal(e.target.value)} placeholder="Who built this trail? (optional)" style={{width:"100%",boxSizing:"border-box",fontSize:13,color:C.text,border:`1px solid ${C.border}`,borderRadius:8,padding:"8px 10px",background:"#fff"}}/>
<div style={{display:"flex",alignItems:"center",gap:8,marginTop:12}}>
<button className="tap" onClick={saveEdits} disabled={savingName} style={{flex:1,background:C.blue,border:"none",borderRadius:8,padding:"9px 12px",color:"#fff",fontSize:13,fontWeight:700}}>{savingName?"…":"Save"}</button>
<button className="tap" onClick={()=>{setEditingName(false);setNameVal(stage.name);setBuiltByVal(builtBy);setDifficulty(stage.difficulty||'blue');}} style={{background:"none",border:"none",color:C.muted,fontSize:13,padding:"0 8px"}}>Cancel</button>
</div>
</div>
)}
<div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:16}}>
<div style={{background:C.surface,borderRadius:10,padding:"10px 8px",textAlign:"center",border:`1px solid ${C.border}`}}>
<div style={{fontSize:14,fontWeight:700,color:C.green}}>{stage.time?formatTime(stage.time):"—"}</div>
<div style={{fontSize:10,color:C.muted,marginTop:2}}>Your Best</div>
</div>
<div style={{background:C.surface,borderRadius:10,padding:"10px 8px 8px",textAlign:"center",border:`1px solid ${C.border}`}}>
<div style={{display:"flex",justifyContent:"center",marginBottom:4}}>{myPos?<PositionBadge pos={myPos} size={40}/>:<div style={{fontSize:14,fontWeight:700,color:C.text}}>—</div>}</div>
<div style={{fontSize:10,color:C.muted,marginTop:2}}>Position</div>
</div>
<div style={{background:C.surface,borderRadius:10,padding:"10px 8px",textAlign:"center",border:`1px solid ${C.border}`}}>
<div style={{fontSize:14,fontWeight:700,color:C.text}}>{rank.total||lb.length}</div>
<div style={{fontSize:10,color:C.muted,marginTop:2}}>Riders</div>
</div>
</div>
</div>

    
            <StageInfoRow stage={stage} units={units} heightUnit={heightUnit}/>
            <StageLeaderboardCard lb={lbView.lb} rank={lbView.rank} user={user} stage={stage} period={lbPeriod} onPeriod={setLbPeriod} cat={lbCat} onCat={setLbCat}/>
            {user&&<StageGoalCard stage={stage} user={user} lb={lbAll&&lbAll.length?lbAll:lb} myAttempts={myAttempts} onGoal={setGoalMs}/>}
            <StageConditionsCard stage={stage} units={units}/>
<StageSectionsCard stage={stage} user={user} units={units} onAdd={onOpenSections}/>
            <StageProgressCard stage={stage} user={user} lb={lb} myAttempts={myAttempts}/>
<StageConsistencyCard runs={myAttempts} cond={runCond.kinds}/>
<StageTimeDeltaCard stage={stage} lb={lb} all={lbAll} myAttempts={myAttempts} user={user} units={units} heightUnit={heightUnit}/>
<StageSpeedCard stage={stage} user={user}/>
<StageImprovementCard myAttempts={myAttempts}/>
<div style={{padding:"16px 16px 0"}}>
        
                <button className="tap" onClick={()=>setGhostPick(true)} style={{width:"100%",background:"#fff",border:`1.5px solid ${C.blue}`,borderRadius:10,padding:"12px 16px",color:C.blue,fontSize:14,fontWeight:700,marginBottom:12,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}><Icon.Flag size={16} color={C.blue}/>Race Stage</button>
        {ghostPick&&user&&<GhostPicker stage={stage} user={user} lb={lb} myAttempts={myAttempts} goalMs={goalMs} onClose={()=>setGhostPick(false)} onPick={g=>{setGhostPick(false);onRace(g);}}/>}
        {isCreator&&onDelete&&<button className="tap" onClick={()=>onDelete(stage.id)} style={{width:"100%",background:"none",border:"none",padding:"8px 0 12px",color:C.red,fontSize:13,fontWeight:600}}>Delete stage</button>}

                <button className="tap" style={{width:"100%",height:38,background:"#fff",border:`1px solid ${C.border}`,borderRadius:11,display:"flex",alignItems:"center",justifyContent:"center",gap:7,boxShadow:"0 1px 2px rgba(0,0,0,0.04)",marginTop:8}}>
          <svg width="13" height="13" viewBox="0 0 24 24"><polygon points="13,2 3,14 12,14 11,22 21,10 12,10" fill={C.blue}/></svg>
          <span style={{fontSize:14,fontWeight:700,color:C.text}}>Upgrade</span>
        </button>
      </div>
    </div>
  );
}

function stageRouteThumb(stage,w,h,pad){
  const raw=stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish];
  const lats=raw.map(c=>c.lat),lngs=raw.map(c=>c.lng);
  const minLat=Math.min(...lats),maxLat=Math.max(...lats),minLng=Math.min(...lngs),maxLng=Math.max(...lngs);
  const latRange=maxLat-minLat||0.0001,lngRange=maxLng-minLng||0.0001;
  const pts=raw.map(c=>({x:pad+((c.lng-minLng)/lngRange)*(w-pad*2),y:pad+(1-(c.lat-minLat)/latRange)*(h-pad*2)}));
  const d=pts.map((p,i)=>`${i===0?'M':'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  return{d,start:pts[0],end:pts[pts.length-1]};
}
function RouteThumbSvg({stage,height=90}){
  const W=320,H=height,PAD=14;
  const{d,start,end}=stageRouteThumb(stage,W,H,PAD);
  return(
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{display:"block"}}>
      <rect width={W} height={H} fill={C.mapPark}/>
      <path d={d} fill="none" stroke={C.orange} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx={start.x} cy={start.y} r="6.5" fill={C.orange} stroke="#fff" strokeWidth="2"/>
      <circle cx={end.x} cy={end.y} r="6.5" fill="#fff" stroke={C.text} strokeWidth="2"/>
    </svg>
  );
}
function RouteThumbnail({stage}){
  return(
    <div style={{borderRadius:10,overflow:"hidden",border:`1px solid ${C.border}`,marginTop:10}}>
      <RouteThumbSvg stage={stage}/>
    </div>
  );
}
function ShareStageSheet({stage,onShare,onDismiss}){
  const dist=haversine(stage.start,stage.finish);
  return(
    <div style={{padding:"0 20px 20px"}}>
      <div style={{fontSize:17,fontWeight:700,color:C.text,marginBottom:4}}>Share to feed?</div>
      <div style={{fontSize:13,color:C.muted,marginBottom:14}}>Other riders on Rivl will see this in their feed.</div>
      <div style={{borderRadius:12,overflow:"hidden",border:`1px solid ${C.border}`,marginBottom:16}}>
        <RouteThumbSvg stage={stage}/>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"10px 12px",background:C.surface}}>
          <div style={{fontSize:14,fontWeight:700,color:C.text}}>{stage.name}</div>
          <div style={{display:"flex",alignItems:"center",gap:5,fontSize:12,color:C.muted}}>
            <span>{formatDist(dist)}</span><span>·</span>
            {stage.privacy==="public"?<Icon.Globe size={11} color={C.mutedL}/>:<Icon.Users size={11} color={C.mutedL}/>}
            <span>{stage.privacy}</span>
          </div>
        </div>
      </div>
      <div style={{display:"flex",gap:10}}>
        <button className="tap" onClick={onDismiss} style={{flex:1,background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,padding:13,color:C.muted,fontSize:14,fontWeight:600}}>Not now</button>
        <button className="tap" onClick={onShare} style={{flex:2,background:C.blue,border:"none",borderRadius:12,padding:13,color:"#fff",fontSize:14,fontWeight:700}}>Share to Feed</button>
      </div>
    </div>
  );
}

// ── Activity Card ─────────────────────────────────────────────────────────────
// ── Feed: stage created / record / PB cards (same look as the recap card) ──
function feedRoutePts(stage,W,H,pad){
  const raw=stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish];
  if(!raw||raw.length<2||!raw[0]||!raw[raw.length-1])return null;
  const wx=lng=>(lng+180)/360*512;
  const wy=lat=>{const s=Math.sin(lat*Math.PI/180);return(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*512;};
  const P=raw.map(c=>[wx(c.lng),wy(c.lat)]);
  const xs=P.map(p=>p[0]),ys=P.map(p=>p[1]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const rx=Math.max(x1-x0,1e-9),ry=Math.max(y1-y0,1e-9);
  const s=Math.min((W-pad*2)/rx,(H-pad*2)/ry);
  const ox=(W-rx*s)/2,oy=(H-ry*s)/2;
  return P.map(p=>[ox+(p[0]-x0)*s,oy+(p[1]-y0)*s]);
}
function feedSmoothPath(pts){
  const t=[pts[0]];
  for(let i=1;i<pts.length-1;i++){const l=t[t.length-1];if(Math.hypot(pts[i][0]-l[0],pts[i][1]-l[1])>=1.6)t.push(pts[i]);}
  t.push(pts[pts.length-1]);
  if(t.length<3)return"M"+t.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join("L");
  let d=`M${t[0][0].toFixed(1)},${t[0][1].toFixed(1)}`;
  for(let i=1;i<t.length-1;i++){const mx=(t[i][0]+t[i+1][0])/2,my=(t[i][1]+t[i+1][1])/2;d+=`Q${t[i][0].toFixed(1)},${t[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;}
  const l=t[t.length-1];
  return d+`L${l[0].toFixed(1)},${l[1].toFixed(1)}`;
}
function FeedStageCard({item,stage,onViewStage,units}){
  const color=(DIFFICULTIES.find(d=>d.val===stage.difficulty)||DIFFICULTIES[0]).color;
  const isNew=item.event_type==="stage_created";
  const isPb=item.event_type==="personal_best";
  const[steep,setSteep]=useState(undefined);
  useEffect(()=>{
    if(!isNew)return;
    let off=false;
    stageSteepPct(stage).then(v=>{if(!off)setSteep(v);}).catch(()=>{});
    return()=>{off=true;};
  },[stage.id,isNew]);
  const W=334,H=160;
  const mapPaths=isNew?recapMapPaths([{n:1,line:stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish]}]):[];
  const mapUrl=mapPaths.length?recapMapUrl(mapPaths):null;
  const recapLike={map:mapPaths,stages:[{diff:stage.difficulty}]};
  const pts=isNew?feedRoutePts(stage,W,H,24):null;
  const d=pts?feedSmoothPath(pts):"";
  const st=pts&&pts[0],en=pts&&pts[pts.length-1];
  const lenM=stageLengthM(stage);
  const miles=lenM/1609.34;
  const lenTxt=lenM<=0?"":units==="imperial"?`${miles.toFixed(miles<1?2:1)}mi`:`${(lenM/1000).toFixed(lenM<1000?2:1)}km`;
  const gradeTxt=typeof steep==="number"?`${steep}% grade`:"";
  const tm=item.context&&item.context.time_ms;
  const timeTxt=tm?formatTime(tm):((item.message||"").split(" · ")[1]||"");
  const text=isNew?"created a new stage":isPb?"set a new personal best":"set a new record";
  const chip=isNew?{bg:`${C.blue}15`,ic:<Icon.Lightning size={15} color={C.blue}/>}:isPb?{bg:"#EFF6FF",ic:<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>}:{bg:"#FFFBEB",ic:<Icon.Crown size={15} color="#92400E"/>};
  const go=()=>onViewStage&&onViewStage(item.stage_id);
  if(!isNew)return(
    <div style={{padding:"7px 16px"}}>
      <button className="tap" onClick={go} style={{width:"100%",display:"flex",alignItems:"center",gap:12,background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:"12px 14px",textAlign:"left"}}>
        <Avatar size={38} url={item.avatarUrl}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:12,color:C.muted,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}><span style={{fontWeight:700,color:C.text}}>{item.userName}</span> · {item.ago}</div>
          <div style={{display:"flex",alignItems:"center",gap:7,margin:"3px 0 2px"}}><TallDiamond color={color} size={13}/><span style={{fontSize:15,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{stage.name}</span></div>
          <div style={{display:"flex",alignItems:"center",gap:5,fontSize:11,fontWeight:700,color:isPb?C.blue:"#92400E"}}>{isPb?<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>:<GoldCrown size={12}/>}{isPb?"Personal best":"Course record"}</div>
        </div>
        <span style={{fontSize:20,fontWeight:800,letterSpacing:-0.5,color:C.text,fontVariantNumeric:"tabular-nums",flexShrink:0}}>{timeTxt}</span>
        <span style={{fontSize:12,fontWeight:700,color:C.blue}}>→</span>
      </button>
    </div>
  );
  return(
    <div style={{padding:"14px 16px",borderBottom:`1px solid ${C.border}`}}>
      <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,overflow:"hidden"}}>
        <div style={{display:"flex",alignItems:"flex-start",gap:12,padding:"14px 14px 12px"}}>
          <Avatar size={38} url={item.avatarUrl}/>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,color:C.text,lineHeight:1.4}}><span style={{fontWeight:700}}>{item.userName}</span> {text}</div><div style={{fontSize:11,color:C.muted,marginTop:2}}>{item.ago}</div></div>
          <div style={{width:30,height:30,borderRadius:8,background:chip.bg,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{chip.ic}</div>
        </div>
        {isNew&&mapPaths.length>0&&<div style={{margin:"0 12px",borderRadius:12,overflow:"hidden",border:`1px solid ${C.border}`,background:C.mapPark,aspectRatio:"16 / 9",position:"relative"}}>
          {mapUrl&&<img src={mapUrl} alt="" style={{width:"100%",height:"100%",display:"block",objectFit:"cover"}} onError={e=>{e.currentTarget.style.display="none";}}/>}
          <RecapMapOverlay recap={recapLike} noNum/>
        </div>}
        <button className="tap" onClick={go} style={{display:"flex",alignItems:"center",gap:10,width:"calc(100% - 24px)",margin:12,background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,padding:"12px 14px",textAlign:"left"}}>
          <span style={{display:"flex",flexShrink:0}}><TallDiamond color={color} size={16}/></span>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:15,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{stage.name}</div>
            {isNew?<div style={{fontSize:12,color:C.muted,marginTop:2}}>{lenTxt}{lenTxt&&gradeTxt?" · ":""}{gradeTxt}</div>
                  :<div style={{fontSize:12,fontWeight:600,color:isPb?C.blue:"#92400E",marginTop:2}}>{isPb?"Personal best":"Course record"}</div>}
          </div>
          {isNew?<span style={{fontSize:12,fontWeight:700,color:C.blue,flexShrink:0}}>View stage →</span>
                :<><span style={{fontSize:22,fontWeight:800,letterSpacing:-0.5,color:C.text,fontVariantNumeric:"tabular-nums"}}>{timeTxt}</span><span style={{fontSize:12,fontWeight:700,color:C.blue}}>→</span></>}
        </button>
      </div>
    </div>
  );
}
const FeedCrown=({size=15})=><GoldCrown size={size}/>;
function H2hFeedCard({item,canOpen,onOpen}){
  const x=item.context||{};
  const sum={meWins:x.me_wins||0,themWins:x.them_wins||0,winner:x.winner||"draw",both:x.both||0,gap:x.gap_ms||0};
  const other=x.other_name||"Rider";
  const title=sum.winner==="me"?`${item.userName} won`:sum.winner==="them"?`${other} won`:"Draw";
  const said=(item.message||"").split(" · ")[0];
  return(
    <div style={{padding:"7px 16px"}}>
      <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,overflow:"hidden"}}>
        <div style={{display:"flex",alignItems:"flex-start",gap:12,padding:"14px 14px 12px"}}>
          <Avatar size={38} url={item.avatarUrl}/>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,color:C.text,lineHeight:1.4}}><span style={{fontWeight:700}}>{item.userName}</span> {said}</div><div style={{fontSize:11,color:C.muted,marginTop:2}}>{item.ago}</div></div>
          <div style={{width:30,height:30,borderRadius:8,background:"#FFFBEB",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><GoldCrown size={16}/></div>
        </div>
        <div style={{margin:"0 12px 12px",background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}>
          <div style={{padding:"16px 14px 10px",textAlign:"center"}}>
            <div style={{fontSize:22,fontWeight:800,color:C.text,marginBottom:3}}>{title}</div>
            {sum.both>0&&<><div style={{fontSize:13,color:C.muted,marginBottom:9}}>Stages won {sum.meWins}–{sum.themWins}</div><H2hPill d={sum.gap}/></>}
          </div>
          <H2hPodium sum={sum} otherName={other} meName={item.userName} meAvatar={item.avatarUrl} otherAvatar={x.other_avatar} bare/>
          {canOpen&&<button className="tap" onClick={onOpen} style={{width:"100%",display:"flex",alignItems:"center",gap:10,background:"#fff",border:"none",borderTop:`1px solid ${C.border}`,padding:"13px 14px",textAlign:"left"}}>
            <div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:700,color:C.text}}>Head to head</div><div style={{fontSize:12,color:C.muted,marginTop:2}}>{sum.both} stage{sum.both===1?"":"s"} · stage by stage times</div></div>
            <span style={{fontSize:12,fontWeight:700,color:C.blue,flexShrink:0}}>View details →</span>
          </button>}
        </div>
      </div>
    </div>
  );
}
function FeedCard({item,stage,onViewStage,units,onOpenH2h,h2hIds}){
if(stage&&["stage_created","stage_record","personal_best"].includes(item.event_type))return <FeedStageCard item={item} stage={stage} onViewStage={onViewStage} units={units}/>;
if(item.event_type==='h2h_result'&&item.context&&item.context.winner)return <H2hFeedCard item={item} canOpen={!!onOpenH2h&&!!item.context.challenge_id&&(h2hIds||[]).includes(item.context.challenge_id)} onOpen={()=>onOpenH2h(item.context.challenge_id)}/>;
if(item.event_type==='day_recap'&&item.context&&item.context.stages){
  const n=item.context.stages.length;
  return(<div style={{padding:"14px 16px",borderBottom:`1px solid ${C.border}`}}><DayRecapCard recap={item.context} head={{name:item.userName,avatarUrl:item.avatarUrl,ago:item.ago,text:`rode ${n} stage${n===1?"":"s"} today`}}/></div>);
}
const icons={stage_record:{Ic:FeedCrown,color:"#C9A227",bg:"#FFFBEB"},personal_best:{kind:"up",color:C.blue,bg:"#EFF6FF"},course_finish:{Ic:Icon.Flag,color:C.orange,bg:C.orangeL},stage_created:{Ic:Icon.Lightning,color:C.blue,bg:`${C.blue}15`},course_created:{Ic:Icon.Flag,color:C.blue,bg:`${C.blue}15`},day_recap:{Ic:Icon.BarChart,color:C.green,bg:`${C.green}15`},h2h_result:{Ic:FeedCrown,color:"#C9A227",bg:"#FFFBEB"}};
const cfg=icons[item.event_type]||{Ic:Icon.Lightning,color:C.muted,bg:C.surface};
const showViewStage=item.stage_id&&['stage_record','personal_best','stage_created'].includes(item.event_type);
return(
<div style={{padding:"14px 16px",borderBottom:`1px solid ${C.border}`}}>
<div style={{display:"flex",alignItems:"flex-start",gap:12}}>
<Avatar size={38} url={item.avatarUrl}/>
<div style={{flex:1}}>
<div style={{fontSize:13,color:C.text,lineHeight:1.4}}><span style={{fontWeight:700}}>{item.userName}</span> {item.message}</div>
<div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:4}}>
<div style={{fontSize:11,color:C.muted}}>{item.ago}</div>
{showViewStage&&<button className="tap" onClick={()=>onViewStage&&onViewStage(item.stage_id)} style={{background:"none",border:"none",padding:0,display:"flex",alignItems:"center",gap:3,fontSize:12,fontWeight:700,color:C.blue}}>View Stage →</button>}
</div>
</div>
<div style={{width:30,height:30,borderRadius:8,background:cfg.bg,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{cfg.kind==='up'?<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={cfg.color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>:<cfg.Ic size={15} color={cfg.color}/>}</div>
</div>
{item.event_type==='stage_created'&&stage&&<RouteThumbnail stage={stage}/>}
</div>
);
}
function ActivityCard({item}){

  const [kudosed,setKudosed]=useState(false);
  const colors=["#FC4C02","#2563EB","#15803D","#7C3AED","#B45309"];
  const bg=colors[item.id%colors.length];
  return(
    <div style={{background:"#fff",borderBottom:`1px solid ${C.border}`,paddingBottom:16}}>
      <div style={{display:"flex",alignItems:"center",gap:12,padding:"16px 16px 12px"}}><Avatar initials={item.avatar} bg={bg}/><div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:C.text}}>{item.user}</div><div style={{fontSize:12,color:C.muted,marginTop:1}}>{item.type} · {item.ago}</div></div></div>
      <div style={{fontSize:16,fontWeight:700,color:C.text,padding:"0 16px 12px"}}>{item.name}</div>
      <div style={{height:120,margin:"0 16px 12px",borderRadius:12,overflow:"hidden",background:C.mapBase,position:"relative"}}>
        <svg width="100%" height="100%"><rect width="100%" height="100%" fill={C.mapBase}/><ellipse cx="60%" cy="60%" rx="80" ry="45" fill={C.mapPark} opacity="0.7"/><path d="M20,90 C35,86 48,88 60,84" fill="none" stroke={C.orange} strokeWidth="3" strokeLinecap="round" strokeDasharray="5 3"/><path d="M60,84 C80,76 110,78 150,58 C180,42 220,44 260,28" fill="none" stroke="#3B82F6" strokeWidth="3" strokeLinecap="round"/><path d="M260,28 C272,24 282,22 290,20" fill="none" stroke={C.orange} strokeWidth="3" strokeLinecap="round" strokeDasharray="5 3"/><circle cx="20" cy="90" r="5" fill="white" stroke={C.green} strokeWidth="1.5"/><circle cx="20" cy="90" r="3" fill={C.green}/><circle cx="290" cy="20" r="5" fill="white" stroke={C.red} strokeWidth="1.5"/><rect x="287" y="17" width="6" height="6" rx="1" fill={C.red}/></svg>
        {item.stage&&<div style={{position:"absolute",bottom:8,left:8,background:"white",borderRadius:6,padding:"3px 8px",fontSize:10,fontWeight:600,color:C.blue,boxShadow:"0 1px 4px rgba(0,0,0,0.12)"}}>⚡ {item.stage}</div>}
      </div>
      <div style={{display:"flex",padding:"0 16px",marginBottom:12}}>
        {[{l:"Distance",v:item.dist},{l:"Elev Gain",v:item.elev},{l:"Moving Time",v:item.time}].map(({l,v},i)=>(
          <div key={l} style={{flex:1,borderRight:i<2?`1px solid ${C.border}`:"none",paddingRight:i<2?12:0,paddingLeft:i>0?12:0}}>
            <div style={{fontSize:11,color:C.muted,marginBottom:3}}>{l}</div><div style={{fontSize:15,fontWeight:700,color:C.text}}>{v}</div>
          </div>
        ))}
      </div>
      {item.stage&&<div style={{margin:"0 16px 12px",background:item.cr?"#FFFBEB":C.surface,borderRadius:10,padding:"10px 14px",border:`1px solid ${item.cr?"#FDE68A":C.border}`,display:"flex",alignItems:"center",gap:10}}>{item.cr&&<Icon.Crown size={16} color="#92400E"/>}<div style={{flex:1}}><div style={{fontSize:11,color:C.muted,marginBottom:1}}>{item.stage}</div><div style={{fontSize:14,fontWeight:700,color:item.cr?"#92400E":C.text}}>{item.stageTime}</div></div>{item.cr&&<div style={{fontSize:11,fontWeight:700,color:"#92400E",background:"#FEF3C7",borderRadius:5,padding:"2px 7px"}}>Course Record</div>}</div>}
      <div style={{display:"flex",gap:8,padding:"0 16px"}}>
        <button className="tap" onClick={()=>setKudosed(k=>!k)} style={{display:"flex",alignItems:"center",gap:6,background:kudosed?C.orangeL:"none",border:`1px solid ${kudosed?C.orange:C.border}`,borderRadius:8,padding:"7px 14px",color:kudosed?C.orange:C.muted,fontSize:13,fontWeight:600,transition:"all 0.15s"}}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill={kudosed?C.orange:"none"} stroke={kudosed?C.orange:C.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3H14z"/><path d="M7 22H4a2 2 0 01-2-2v-7a2 2 0 012-2h3"/></svg>
          {item.kudos+(kudosed?1:0)}
        </button>
        <button className="tap" style={{display:"flex",alignItems:"center",gap:6,background:"none",border:`1px solid ${C.border}`,borderRadius:8,padding:"7px 14px",color:C.muted,fontSize:13}}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>Comment
        </button>
      </div>
    </div>
  );
}

// ── Segment Row ───────────────────────────────────────────────────────────────
function TallDiamond({color,size=20,halo=false}){
  const w=Math.round(size*0.82);
  const one=(h,ml)=><svg width={w} height={size} viewBox="0 0 18 24" style={{overflow:"visible",display:"block",marginLeft:ml||0}}><path d="M9 1L17 12 9 23 1 12z" fill={color} stroke={h?"#fff":"none"} strokeWidth={h?3.2:0} strokeLinejoin="round" paintOrder="stroke"/></svg>;
  if(DOUBLE_COLORS.includes(color))return <span style={{display:"flex",alignItems:"center"}}>{one(halo)}{one(true,-Math.round(size*0.33))}</span>;
  return one(halo);
}
function MapPinIcon({size=16,color="#1A1A1A"}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>;
}
function SegmentRow({stage,onPress,saved,onSave}){
  const dist=haversine(stage.start,stage.finish);
  const dcolor=(DIFFICULTIES.find(d=>d.val===stage.difficulty)||DIFFICULTIES[0]).color;
  const privIcon=stage.privacy==="public"?<Icon.Globe size={12} color={C.mutedL}/>:stage.privacy==="group"?<Icon.Users size={12} color={C.mutedL}/>:<Icon.Lock size={12} color={C.mutedL}/>;
  return(
    <button className="tap segrow" onClick={()=>onPress&&onPress(stage)} style={{position:"relative",width:"100%",display:"flex",alignItems:"center",gap:14,padding:"14px 16px",background:"white",textAlign:"left"}}>
      <div className="segdiv" style={{position:"absolute",left:76,right:16,bottom:0,height:1,background:"#EDEDEA"}}/><div style={{position:"relative",width:46,height:46,flexShrink:0}}>
        <div style={{width:46,height:46,borderRadius:14,background:"#fff",border:"1px solid #E4E4E1",boxSizing:"border-box",display:"flex",alignItems:"center",justifyContent:"center"}}><Icon.Lightning size={21} color={C.blue}/></div>
        <div style={{position:"absolute",right:-5,bottom:-7,display:"flex"}}><TallDiamond color={dcolor} size={20} halo/></div>
      </div>
      <div style={{flex:1,minWidth:0}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}><div style={{fontSize:15.5,fontWeight:650,letterSpacing:-0.15,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{stage.name}</div>{stage.cr&&<span style={{fontSize:10,background:"#FEF3C7",color:"#92400E",borderRadius:5,padding:"2px 6px",fontWeight:800,flexShrink:0}}>CR</span>}</div>
        <div style={{display:"flex",alignItems:"center",gap:5,marginTop:3,fontSize:12.5,color:"#7A7A78"}}>{privIcon}<span>{formatDist(dist)}</span></div>
      </div>
      <div style={{textAlign:"right",flexShrink:0}}>
        {stage.time?<div style={{fontSize:16,fontWeight:700,letterSpacing:-0.2,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(stage.time)}</div>:onSave?<span role="button" aria-label={saved?"Remove from To ride":"Add to To ride"} onClick={e=>{e.stopPropagation();onSave(stage);}} style={{width:40,height:40,marginRight:-8,display:"flex",alignItems:"center",justifyContent:"center"}}><BookmarkIcon on={saved} size={22}/></span>:<div style={{fontSize:13,color:C.mutedL}}>—</div>}
        {(stage.time||!onSave)&&<div style={{fontSize:11,color:"#A0A09E",marginTop:2}}>best</div>}
      </div>
      <Icon.ChevronRight size={16} color={C.mutedL}/>
    </button>
  );
}
// ---------- To ride list: bookmark stages you want to ride ----------
function BookmarkIcon({on,size=22}){return <svg width={size} height={size} viewBox="0 0 24 24" fill={on?C.blue:"none"} stroke={on?C.blue:"#8A8A88"} strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round"><path d="M6.5 3.5h11a1 1 0 0 1 1 1V20.5L12 16.4 5.5 20.5V4.5a1 1 0 0 1 1-1z"/></svg>;}
const TR_COND={dry:["#15803D","Dry"],damp:["#B45309","Damp"],wet:["#DC2626","Wet"]};
function ToRideSheet({stages,userPos,units,onClose,onToggle,onOpen}){
  const {conds}=useStageConds(stages,true);
  const away=s=>{const m=haversine(userPos,s.start);return units==="imperial"?(m/1609.344).toFixed(1)+" mi away":(m/1000).toFixed(1)+" km away";};
  const list=[...stages].sort((a,b)=>haversine(userPos,a.start)-haversine(userPos,b.start));
  return <>
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.32)",zIndex:9000}} onClick={onClose}/>
    <div className="slide-up" style={{position:"fixed",left:0,right:0,bottom:0,top:"calc(env(safe-area-inset-top, 0px) + 54px)",background:"#fff",borderRadius:"24px 24px 0 0",boxShadow:"0 -8px 30px rgba(0,0,0,0.18)",zIndex:9001,display:"flex",flexDirection:"column"}}>
      <div style={{flexShrink:0,display:"flex",alignItems:"center",justifyContent:"space-between",padding:"20px 17px 4px"}}>
        <div><div style={{fontSize:22,fontWeight:800,letterSpacing:-0.3,color:C.text}}>To ride</div><div style={{fontSize:13.5,color:"#8A8A88",marginTop:3}}>{list.length?`${list.length} stage${list.length===1?"":"s"} · nearest first`:"Stages you want to ride"}</div></div>
        <button className="tap" onClick={onClose} aria-label="Close" style={{width:34,height:34,borderRadius:17,background:C.surface,border:"none",display:"flex",alignItems:"center",justifyContent:"center",padding:0}}><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#555" strokeWidth="1.9" strokeLinecap="round"><path d="M2 2l10 10M12 2L2 12"/></svg></button>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"10px 0 24px"}}>
        {list.length===0?<div style={{padding:"56px 36px",textAlign:"center",color:C.muted,fontSize:14,lineHeight:1.5}}><div style={{width:58,height:58,borderRadius:18,background:C.surface,display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 14px"}}><BookmarkIcon size={28}/></div><div style={{fontSize:17,fontWeight:700,color:C.text,marginBottom:5}}>Nothing saved yet</div>Tap the bookmark on any stage you haven't ridden and it lands here.</div>
        :list.map(s=>{
          const dcolor=(DIFFICULTIES.find(d=>d.val===s.difficulty)||DIFFICULTIES[0]).color,c=TR_COND[conds[s.id]];
          return <div key={s.id} className="tap segrow" role="button" onClick={()=>onOpen(s)} style={{position:"relative",display:"flex",alignItems:"center",gap:14,padding:"14px 16px",background:"white"}}>
            <div style={{position:"absolute",left:76,right:16,bottom:0,height:1,background:"#EDEDEA"}}/>
            <div style={{position:"relative",width:46,height:46,flexShrink:0}}>
              <div style={{width:46,height:46,borderRadius:14,background:"#fff",border:"1px solid #E4E4E1",boxSizing:"border-box",display:"flex",alignItems:"center",justifyContent:"center"}}><Icon.Lightning size={21} color={C.blue}/></div>
              <div style={{position:"absolute",right:-5,bottom:-7,display:"flex"}}><TallDiamond color={dcolor} size={20} halo/></div>
            </div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:15.5,fontWeight:650,letterSpacing:-0.15,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{s.name}</div>
              <div style={{display:"flex",alignItems:"center",gap:5,marginTop:3,fontSize:12.5,color:"#7A7A78",whiteSpace:"nowrap"}}>{c&&<><span style={{width:7,height:7,borderRadius:4,background:c[0],flexShrink:0}}/><span style={{color:c[0],fontWeight:600}}>{c[1]}</span><span>·</span></>}<span>{away(s)} · {formatDist(haversine(s.start,s.finish))}</span></div>
            </div>
            <button className="tap" aria-label="Remove from To ride" onClick={e=>{e.stopPropagation();onToggle(s);}} style={{width:40,height:40,flexShrink:0,marginRight:-8,background:"none",border:"none",display:"flex",alignItems:"center",justifyContent:"center",padding:0}}><BookmarkIcon on size={22}/></button>
            <Icon.ChevronRight size={16} color={C.mutedL}/>
          </div>;})}
      </div>
    </div>
  </>;
}
function PositionBadge({pos,size=32}){const crownColor=pos===1?"#C9A227":pos===2?"#AEB2B8":pos===3?"#AD8158":null;return(<div style={{display:"flex",flexDirection:"column",alignItems:"center"}}>{crownColor&&<svg width={size*0.5} height={size*0.4} viewBox="0 0 24 20" style={{marginBottom:-size*0.06}}><path d="M3 19l-1.5-10L7 13l5-9 5 9 5.5-4L20 19H3z" fill={crownColor} stroke={crownColor} strokeLinejoin="round" strokeWidth="1"/><rect x="3" y="17" width="17" height="2.6" rx="1" fill={crownColor}/></svg>}<span style={{fontSize:size*0.44,fontWeight:800,color:C.text,letterSpacing:-0.5}}>P{pos}</span></div>);}
const DIFFICULTIES=[{val:"blue",label:"Blue",color:C.blue},{val:"blue2",label:"Double blue",color:"#2563EC"},{val:"red",label:"Red",color:C.red},{val:"red2",label:"Double red",color:"#DC2627"},{val:"black",label:"Black",color:"#1A1A1A"},{val:"black2",label:"Double black",color:"#1A1A1B"}];
// the three double levels use a colour one step off the single one, so the diamond knows to draw two
const DOUBLE_COLORS=["#2563EC","#DC2627","#1A1A1B"];
function DifficultyDiamond({color,size=20}){
  return <TallDiamond color={color} size={size}/>;
}
function DifficultyPicker({value,onChange}){
  return(
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
      {DIFFICULTIES.map(d=>(
        <button key={d.val} className="tap" onClick={()=>onChange(d.val)} style={{background:value===d.val?`${d.color}15`:C.surface,border:`1.5px solid ${value===d.val?d.color:C.border}`,borderRadius:10,padding:"12px 8px",textAlign:"center",transition:"all 0.15s"}}>
          <div style={{display:"flex",justifyContent:"center",marginBottom:6}}><DifficultyDiamond color={d.color}/></div>
          <div style={{fontSize:12,fontWeight:value===d.val?700:400,color:value===d.val?d.color:C.text}}>{d.label}</div>
        </button>
      ))}
    </div>
  );
}
// ---------- Map filters: Filters button + drop-down panel on the Map tab ----------
const MF_DEFAULT={len:[0,1],seen:"all",cond:"any"};
const MF_CACHE={};
const mfLenMax=units=>units==="imperial"?3:5;
const mfActiveCount=(diff,mf)=>(Object.keys(diff).length?1:0)+((mf.len[0]>0||mf.len[1]<1)?1:0)+(mf.seen!=="all"?1:0)+(mf.cond!=="any"?1:0);
function mfMatch(s,mf,conds,units){
  if(mf.len[0]>0||mf.len[1]<1){
    const f=stageLengthM(s)/(units==="imperial"?1609.344:1000)/mfLenMax(units);
    if(f<mf.len[0]-0.0005)return false;
    if(mf.len[1]<1&&f>mf.len[1]+0.0005)return false;
  }
  if(mf.seen==="new"&&s.time)return false;
  if(mf.seen==="ridden"&&!s.time)return false;
  if(mf.seen==="crown"&&!s.cr)return false;
  if(mf.cond!=="any"){const v=conds[s.id];if(v){if(mf.cond==="dry"&&v!=="dry")return false;if(mf.cond==="notwet"&&v==="wet")return false;}}
  return true;
}
// Same Dry / Damp / Wet rule as the stage page conditions card, for "right now"
function mfVerdict(j){
  try{
    const H=j.hourly,c=j.current,rain=H.precipitation.map(v=>v||0);
    const nowT=Date.parse(c.time)||Date.now();
    let nowI=H.time.findIndex(x=>Date.parse(x)>nowT);if(nowI<0)nowI=rain.length;nowI=Math.max(1,nowI);
    const kmh=j.current_units&&j.current_units.wind_speed_10m==="km/h";
    const wind=kmh?c.wind_speed_10m/1.609:c.wind_speed_10m;
    const {score}=trailScore(rain,nowI,c.temperature_2m,wind);
    const raining=(c.precipitation||0)>=0.3;
    let v=score<0.7?"dry":score<7?"damp":"wet";
    if(raining&&v==="dry")v="damp";
    if(raining&&score>=5)v="wet";
    return v;
  }catch(e){return null;}
}
// one weather request for many places at once (Open-Meteo takes a list of locations)
function mfWeather(ks){
  const p=new URLSearchParams({latitude:ks.map(k=>k.split(",")[0]).join(","),longitude:ks.map(k=>k.split(",")[1]).join(","),hourly:"precipitation",current:"temperature_2m,wind_speed_10m,precipitation",past_days:"3",forecast_days:"1",timezone:"UTC",wind_speed_unit:"mph"});
  const get=m=>fetch("https://api.open-meteo.com/v1/forecast?"+p.toString()+(m?"&models="+m:"")).then(r=>r.ok?r.json():Promise.reject(new Error("wx "+r.status)));
  const good=j=>(Array.isArray(j)?j:[j]).every(x=>x&&x.hourly&&x.hourly.precipitation&&x.hourly.precipitation.some(v=>v!=null)&&x.current);
  return get("ukmo_seamless").then(j=>good(j)?j:get("")).catch(()=>get("")).then(j=>(Array.isArray(j)?j:[j]).map(mfVerdict));
}
// Looks up the weather for every stage start (grouped into ~7 mile squares), only while the Conditions filter is on
function useStageConds(stages,on){
  const [conds,setConds]=useState({});
  const [st,setSt]=useState("idle");
  const key=on?stages.map(s=>s.id).join(","):"";
  useEffect(()=>{
    if(!on||!stages.length)return;
    let dead=false;
    const cells={};
    stages.forEach(s=>{if(!s.start||s.start.lat==null||s.start.lng==null)return;const k=(Math.round(s.start.lat*10)/10).toFixed(1)+","+(Math.round(s.start.lng*10)/10).toFixed(1);(cells[k]=cells[k]||[]).push(s.id);});
    const keys=Object.keys(cells),res={},now=Date.now();
    const need=keys.filter(k=>{const c=MF_CACHE[k];if(c&&now-c.at<30*60*1000){res[k]=c.v;return false;}return true;});
    const apply=()=>{if(dead)return;const o={};keys.forEach(k=>{if(res[k])cells[k].forEach(id=>{o[id]=res[k];});});setConds(o);};
    apply();
    if(!need.length){setSt("ok");return;}
    setSt("loading");
    const chunks=[];for(let i=0;i<need.length;i+=40)chunks.push(need.slice(i,i+40));
    Promise.all(chunks.map(ch=>mfWeather(ch).then(out=>{ch.forEach((k,i)=>{if(out[i]){MF_CACHE[k]={at:Date.now(),v:out[i]};res[k]=out[i];}});}).catch(()=>{}))).then(()=>{if(dead)return;apply();setSt(need.some(k=>res[k])||keys.some(k=>res[k])?"ok":"fail");});
    return()=>{dead=true;};
  },[key]);
  return{conds,st};
}
function MfSeg({options,value,onChange}){
  return(
    <div style={{display:"flex",background:C.surface,borderRadius:8,padding:2,gap:2,width:"100%",boxSizing:"border-box"}}>
      {options.map(o=>(
        <button key={o.val} className="tap" onClick={()=>onChange(o.val)} style={{flex:1,padding:"6px 4px",borderRadius:6,background:value===o.val?"#fff":"none",border:"none",fontSize:12,fontWeight:value===o.val?600:400,color:value===o.val?C.text:C.muted,boxShadow:value===o.val?"0 1px 3px rgba(0,0,0,0.1)":"none",whiteSpace:"nowrap"}}>{o.label}</button>
      ))}
    </div>
  );
}
function MapFilters({diff,setDiff,mf,setMf,count,units,cst,inline}){
  const [open,setOpen]=useState(false);
const keys=Object.keys(diff),n=mfActiveCount(diff,mf);
  const [pos,setPos]=useState(null);const btnRef=useRef(null);
  const toggleOpen=()=>{if(inline&&!open&&btnRef.current)setPos(btnRef.current.getBoundingClientRect().bottom+8);setOpen(!open);};
  const imp=units==="imperial",mx=mfLenMax(units),N=mx*10,uLab=imp?"mi":"km";
  const lo=Math.round(mf.len[0]*N),hi=Math.round(mf.len[1]*N);
  const setLen=(a,b)=>setMf({...mf,len:[a/N,b/N]});
  const toggle=d=>{if(d==="all"){setDiff({});return;}const next={...diff};if(next[d])delete next[d];else next[d]=true;setDiff(next);};
  const lenTxt=(lo/10).toFixed(1)+" – "+(hi>=N?mx+"+":(hi/10).toFixed(1))+" "+uLab;
  const dot=on=>({width:38,height:38,flexShrink:0,padding:0,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",background:on?"#fff":"rgba(255,255,255,0.78)",border:on?`1.5px solid ${C.text}`:"1px solid rgba(0,0,0,0.1)",boxShadow:on?"0 2px 8px rgba(0,0,0,0.16)":"0 2px 8px rgba(0,0,0,0.1)",fontSize:12,fontWeight:700,color:on?C.text:C.muted});
  const h4={margin:"0 0 7px",fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",display:"flex",justifyContent:"space-between",alignItems:"center"};
  const sec={marginBottom:14};
  return(
    <>
      <style>{`@keyframes mfdrop{from{opacity:0;transform:translateY(-8px) scale(.98)}to{opacity:1;transform:none}}
.mfr{position:absolute;left:0;top:0;width:100%;height:30px;margin:0;background:none;pointer-events:none;-webkit-appearance:none;appearance:none}
.mfr::-webkit-slider-runnable-track{background:none;height:30px}
.mfr::-moz-range-track{background:none;height:30px}
.mfr::-webkit-slider-thumb{pointer-events:auto;-webkit-appearance:none;width:22px;height:22px;border-radius:50%;background:#fff;border:none;box-shadow:0 1px 4px rgba(0,0,0,.3);margin-top:4px;cursor:pointer}
.mfr::-moz-range-thumb{pointer-events:auto;width:22px;height:22px;border-radius:50%;background:#fff;border:none;box-shadow:0 1px 4px rgba(0,0,0,.3);cursor:pointer}`}</style>
<button className="tap" ref={btnRef} onClick={toggleOpen} aria-label="Filters" style={{...(inline?{position:"relative",flexShrink:0}:{position:"absolute",left:2,top:0}),height:38,display:"flex",alignItems:"center",gap:7,padding:"0 14px 0 12px",borderRadius:19,background:open||inline?"#fff":"rgba(255,255,255,0.78)",backdropFilter:open||inline?"none":"blur(18px)",WebkitBackdropFilter:open||inline?"none":"blur(18px)",border:open?`1.5px solid ${C.text}`:inline?"1px solid #E4E4E1":"1px solid rgba(0,0,0,0.1)",boxShadow:open?"0 2px 8px rgba(0,0,0,0.16)":inline?"none":"0 2px 8px rgba(0,0,0,0.1)",fontSize:13,fontWeight:700,color:open?C.text:C.muted,zIndex:2}}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>Filters
        {n>0&&<span style={{minWidth:18,height:18,borderRadius:9,background:C.blue,color:"#fff",fontSize:11,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",padding:"0 5px"}}>{n}</span>}
      </button>
{open&&<div onClick={()=>setOpen(false)} style={{position:"fixed",inset:0,zIndex:inline?59:0}}/>}
      {open&&(
        <div style={{...(inline?{position:"fixed",left:16,right:16,top:pos==null?150:pos,zIndex:60}:{position:"absolute",left:0,right:0,top:46,zIndex:2}),background:"rgba(255,255,255,0.95)",backdropFilter:"blur(22px)",WebkitBackdropFilter:"blur(22px)",border:"1px solid rgba(0,0,0,0.08)",borderRadius:20,boxShadow:"0 12px 32px rgba(0,0,0,0.2)",padding:"14px 14px 12px",transformOrigin:"top left",animation:"mfdrop .16s ease-out",maxHeight:inline?`calc(100vh - ${(pos||150)+90}px)`:"calc(100vh - 230px)",overflowY:"auto"}}>
          <div style={sec}>
            <div style={h4}>Difficulty</div>
            <div style={{display:"flex",gap:6,overflowX:"auto"}}>
              <button className="tap" onClick={()=>toggle("all")} style={dot(keys.length===0)}>All</button>
              {DIFFICULTIES.map(d=>(
                <button key={d.val} className="tap" aria-label={d.label} onClick={()=>toggle(d.val)} style={dot(!!diff[d.val])}><TallDiamond color={d.color} size={15}/></button>
              ))}
            </div>
          </div>
          <div style={sec}>
            <div style={h4}>Length<span style={{letterSpacing:0,textTransform:"none",fontSize:12,color:C.text,fontWeight:700}}>{lenTxt}</span></div>
            <div style={{position:"relative",height:30}}>
              <div style={{position:"absolute",left:11,right:11,top:13,height:4,borderRadius:2,background:"#E6E6E6"}}/>
              <div style={{position:"absolute",top:13,height:4,borderRadius:2,background:C.blue,left:`calc(11px + (100% - 22px) * ${lo/N})`,width:`calc((100% - 22px) * ${(hi-lo)/N})`}}/>
              <input className="mfr" type="range" min={0} max={N} step={1} value={lo} onChange={e=>setLen(Math.min(+e.target.value,hi),hi)} style={{zIndex:lo>N/2?3:1}}/>
              <input className="mfr" type="range" min={0} max={N} step={1} value={hi} onChange={e=>setLen(lo,Math.max(+e.target.value,lo))} style={{zIndex:2}}/>
            </div>
            <div style={{display:"flex",justifyContent:"space-between",fontSize:10.5,color:"#9A9A98",padding:"0 2px",marginTop:-2}}>
              {Array.from({length:mx+1},(_,i)=><span key={i}>{i===mx?mx+"+ "+uLab:i}</span>)}
            </div>
          </div>
          <div style={sec}>
            <div style={h4}>Show me</div>
            <MfSeg value={mf.seen} onChange={v=>setMf({...mf,seen:v})} options={[{val:"all",label:"All"},{val:"new",label:"Not ridden yet"},{val:"ridden",label:"Ridden"},{val:"crown",label:"My crowns"}]}/>
          </div>
          <div style={{...sec,marginBottom:12}}>
            <div style={h4}>Conditions right now</div>
            <MfSeg value={mf.cond} onChange={v=>setMf({...mf,cond:v})} options={[{val:"any",label:"Any"},{val:"dry",label:"Dry"},{val:"notwet",label:"Dry or damp"}]}/>
            <div style={{fontSize:11,color:"#9A9A98",marginTop:6,lineHeight:1.4}}>{mf.cond!=="any"&&cst==="loading"?"Checking the weather…":mf.cond!=="any"&&cst==="fail"?"Couldn't get the weather, so all stages are showing.":"Live weather at the start of each stage."}</div>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:2,paddingTop:12,borderTop:`1px solid ${C.border}`}}>
            <button className="tap" onClick={()=>{setDiff({});setMf(MF_DEFAULT);}} style={{background:"none",border:"none",padding:"6px 2px",fontSize:13,fontWeight:600,color:C.muted}}>Reset</button>
            <button className="tap" onClick={()=>setOpen(false)} style={{background:C.blue,color:"#fff",border:"none",borderRadius:12,padding:"11px 20px",fontSize:14,fontWeight:700}}>Show {count} stage{count===1?"":"s"}</button>
          </div>
        </div>
      )}
    </>
  );
}
// Small chips under the Stages filter row showing what is switched on (tap one to drop it)
function MfChips({diff,setDiff,mf,setMf,units}){
  if(!mfActiveCount(diff,mf))return null;
  const keys=Object.keys(diff),mx=mfLenMax(units),N=mx*10,lo=Math.round(mf.len[0]*N),hi=Math.round(mf.len[1]*N);
  const lenTxt=(lo/10).toFixed(1)+" – "+(hi>=N?mx+"+":(hi/10).toFixed(1))+" "+(units==="imperial"?"mi":"km");
  const chip={flex:"none",display:"flex",alignItems:"center",gap:6,height:28,padding:"0 8px 0 11px",borderRadius:14,background:C.surface,border:`1px solid ${C.border}`,fontSize:12.5,fontWeight:500,color:C.text,whiteSpace:"nowrap"};
  const x=<span style={{color:"#9A9A98",fontSize:15,lineHeight:1,marginTop:-1}}>×</span>;
  const items=[];
  if(keys.length)items.push(<button key="d" className="tap" onClick={()=>setDiff({})} style={chip}>{DIFFICULTIES.filter(d=>diff[d.val]).map(d=><TallDiamond key={d.val} color={d.color} size={13}/>)}{x}</button>);
  if(mf.len[0]>0||mf.len[1]<1)items.push(<button key="l" className="tap" onClick={()=>setMf({...mf,len:[0,1]})} style={chip}>{lenTxt}{x}</button>);
  if(mf.seen!=="all")items.push(<button key="s" className="tap" onClick={()=>setMf({...mf,seen:"all"})} style={chip}>{({new:"Not ridden yet",ridden:"Ridden",crown:"My crowns"})[mf.seen]}{x}</button>);
  if(mf.cond!=="any")items.push(<button key="c" className="tap" onClick={()=>setMf({...mf,cond:"any"})} style={chip}>{({dry:"Dry",notwet:"Dry or damp"})[mf.cond]}{x}</button>);
  return(
    <div style={{width:"100%",display:"flex",alignItems:"center",gap:6,overflowX:"auto",marginTop:8}}>
      {items}
      <button className="tap" onClick={()=>{setDiff({});setMf(MF_DEFAULT);}} style={{flex:"none",background:"none",border:"none",fontSize:12.5,fontWeight:600,color:C.muted,padding:"0 6px"}}>Clear</button>
    </div>
  );
}
let TC_ID=0;
let TITLE_CACHE={rows:null,ts:0};
const TC_TIER={3:{l:"#FFF0A0",m:"#E3B93C",d:"#946806",g:"245,166,35"},2:{l:"#FAFBFC",m:"#BCC2C8",d:"#6B7279",g:"159,180,214"},1:{l:"#F6D5B0",m:"#C48E5E",d:"#7A4B26",g:"224,123,57"}};
const TITLE_DEFS={fast:{name:"Fastest Rider",key:"crown",unit:"record"},active:{name:"Most Active",key:"flame",unit:"run"},long:{name:"Longest Stage",key:"ruler"}};
function TitleCoin({size=64,rank=1,k="crown"}){
  const id=useMemo(()=>"tc"+(++TC_ID),[]),sm=size<44,tier=4-Math.min(3,Math.max(1,rank)),t=TC_TIER[tier],edge="rgba(255,255,255,.45)";
  const g=`url(#${id}ic)`,gl=`url(#${id}il)`,gd=`url(#${id}id)`;
  const icon=k==="crown"?(()=>{const s=sm?2.5:2.3;return <g transform={`translate(${50-11.75*s} ${(sm?50:46)-11.8*s}) scale(${s})`} strokeLinejoin="round"><polygon points="3,19 1.5,9 7,13 12,4 12,19" fill={gl} stroke={edge} strokeWidth=".45"/><polygon points="12,4 17,13 22.5,9 20,19 12,19" fill={gd} stroke={edge} strokeWidth=".45"/><rect x="3" y="17" width="17" height="2.6" rx="1" fill={g} stroke={edge} strokeWidth=".4"/></g>;})()
  :k==="flame"?<svg x={sm?27:30} y={sm?20:22} width={sm?46:40} height={sm?46:40} viewBox="0 0 24 24"><path d="M12 22.5c4.2 0 7.2-2.9 7.2-7.2 0-3.1-1.9-5.2-3.6-7.2-.4 2.1-1.5 3.1-2.8 3.5C13.5 8 12.4 4.7 9.5 1.8c.1 4.1-4.7 6.8-4.7 13.5 0 4.3 3 7.2 7.2 7.2z" fill={g} stroke={edge} strokeWidth=".5"/><path d="M12 20.5c2.6 0 4.4-1.8 4.4-4.4 0-1.8-1.1-3-2.2-4.2-.3 1.1-.9 1.7-1.7 2-.6-1.8-1.3-3.4-2.7-5 0 3.2-2.5 4.6-2.5 8.1 0 2.6 1.8 3.5 4.7 3.5z" fill="#fff" opacity=".18"/></svg>
  :k==="tally"?<g>{[31,42,53,64].map(x=><rect key={x} x={x} y="28" width="6" height="40" rx="3" fill={g} stroke={edge} strokeWidth=".6"/>)}<rect x="24" y="46" width="52" height="6" rx="3" fill={gl} stroke={edge} strokeWidth=".6" transform="rotate(-26 50 49)"/></g>
  :k==="arrow"?<g><rect x="45" y="44" width="10" height="30" rx="3" fill={gd} stroke={edge} strokeWidth=".6"/><polygon points="50,23 73,48 27,48" fill={gl} stroke={edge} strokeWidth=".7" strokeLinejoin="round"/><polygon points="50,23 73,48 50,48" fill="#000" opacity=".14"/></g>
  :k==="star"?<g><polygon points="50.0,26.0 55.9,40.9 71.9,41.9 59.5,52.1 63.5,67.6 50.0,59.0 36.5,67.6 40.5,52.1 28.1,41.9 44.1,40.9" fill={g} stroke={edge} strokeWidth=".8" strokeLinejoin="round"/></g>
  :k==="pin"?<g><path d="M50 74C41 62 31 54 31 43a19 19 0 0 1 38 0c0 11-10 19-19 31z" fill={g} stroke={edge} strokeWidth=".8" strokeLinejoin="round"/><path d="M50 24a19 19 0 0 1 19 19c0 11-10 19-19 31z" fill="#000" opacity=".16"/><circle cx="50" cy="43" r="7" fill="#27231F"/></g>
  :k==="cal"?<g><rect x="29" y="31" width="42" height="38" rx="6" fill={g} stroke={edge} strokeWidth=".8"/><rect x="29" y="31" width="42" height="11" rx="5" fill={gd}/><rect x="38" y="25" width="5" height="11" rx="2.2" fill={gl} stroke={edge} strokeWidth=".5"/><rect x="57" y="25" width="5" height="11" rx="2.2" fill={gl} stroke={edge} strokeWidth=".5"/><path d="M39 56l7 7 15-15" fill="none" stroke="#27231F" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/></g>
  :k==="flag"?<g><rect x="33" y="25" width="6" height="50" rx="2.4" fill={gd} stroke={edge} strokeWidth=".6"/><polygon points="39,27 71,38 39,51" fill={g} stroke={edge} strokeWidth=".7" strokeLinejoin="round"/><polygon points="39,39 71,38 39,51" fill="#000" opacity=".16"/></g>
  :k==="bolt"?<svg x={sm?24:27} y={sm?19:20} width={sm?52:46} height={sm?52:46} viewBox="0 0 24 24"><polygon points="13,2 3,14 12,14 11,22 21,10 12,10" fill={g} stroke={edge} strokeWidth=".5" strokeLinejoin="round"/><polygon points="13,2 12,10 21,10" fill="#fff" opacity=".2"/></svg>
  :k==="stopwatch"?<g><rect x="45" y={sm?27:25} width="10" height="5" rx="1.5" fill={g} stroke={edge} strokeWidth=".6"/><circle cx="50" cy={sm?52:50} r={sm?19:17} fill="none" stroke={g} strokeWidth="5.5"/><circle cx="50" cy={sm?52:50} r={sm?19:17} fill="none" stroke={edge} strokeWidth=".6"/><rect x="48" y={sm?41:40} width="4" height={sm?13:12} rx="2" fill={gl}/><rect x="59" y={sm?31:29} width="6" height="4" rx="1.4" fill={gd} transform={`rotate(40 62 ${sm?33:31})`}/></g>
  :k==="compass"?<g><circle cx="50" cy={sm?50:48} r={sm?20:18} fill="none" stroke={g} strokeWidth="5"/><circle cx="50" cy={sm?50:48} r={sm?20:18} fill="none" stroke={edge} strokeWidth=".6"/><g transform={`rotate(40 50 ${sm?50:48})`}><polygon points={`50,${sm?33:32} 56.5,${sm?50:48} 43.5,${sm?50:48}`} fill={gl} stroke={edge} strokeWidth=".5"/><polygon points={`50,${sm?67:64} 56.5,${sm?50:48} 43.5,${sm?50:48}`} fill={gd} stroke={edge} strokeWidth=".5"/></g><circle cx="50" cy={sm?50:48} r="2.4" fill="#27231F"/></g>:<g transform={`rotate(-35 50 ${sm?50:46})`}><rect x="26" y={sm?42:39} width="48" height={sm?17:15} rx="2.2" fill={g} stroke={edge} strokeWidth=".8"/>{[0,1,2,3,4,5].map(i=><rect key={i} x={31+i*7.6} y={sm?42:39} width="2.4" height={i%2?7:5} fill={t.d} opacity=".9"/>)}</g>;
  return <svg width={size} height={size} viewBox="0 0 100 100" style={{overflow:"visible",flexShrink:0,filter:`drop-shadow(0 0 ${sm?2:5}px rgba(${t.g},.5)) drop-shadow(0 2px 2px rgba(0,0,0,.28))`}}>
    <defs>
      <linearGradient id={id+"rim"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={t.l}/><stop offset=".28" stopColor={t.m}/><stop offset=".5" stopColor={t.d}/><stop offset=".72" stopColor={t.m}/><stop offset="1" stopColor={t.l}/></linearGradient>
      <linearGradient id={id+"ri"} x1="1" y1="1" x2="0" y2="0"><stop offset="0" stopColor={t.l}/><stop offset=".5" stopColor={t.d}/><stop offset="1" stopColor={t.m}/></linearGradient>
      <radialGradient id={id+"fc"} cx=".5" cy=".3" r=".8"><stop offset="0" stopColor="#4D4742"/><stop offset=".6" stopColor="#27231F"/><stop offset="1" stopColor="#110F0C"/></radialGradient>
      <linearGradient id={id+"ic"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.l}/><stop offset=".55" stopColor={t.m}/><stop offset="1" stopColor={t.d}/></linearGradient>
      <linearGradient id={id+"il"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={t.l}/><stop offset="1" stopColor={t.m}/></linearGradient>
      <linearGradient id={id+"id"} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={t.m}/><stop offset="1" stopColor={t.d}/></linearGradient>
      <linearGradient id={id+"mt"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={t.m}/><stop offset="1" stopColor={t.d}/></linearGradient>
      <linearGradient id={id+"bv"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity=".55"/><stop offset=".5" stopColor="#000" stopOpacity="0"/><stop offset="1" stopColor="#fff" stopOpacity=".22"/></linearGradient>
      <clipPath id={id+"c"}><circle cx="50" cy="50" r="37.5"/></clipPath>
      <filter id={id+"n"} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .7  0 0 0 0 .66  0 0 0 0 .6  0 0 0 .55 0"/></filter>
    </defs>
    <circle cx="50" cy="50" r="46" fill={`url(#${id}rim)`}/><circle cx="50" cy="50" r="46" fill="none" stroke="rgba(0,0,0,.4)" strokeWidth=".9"/>
    <circle cx="50" cy="50" r="41.2" fill={`url(#${id}ri)`}/><circle cx="50" cy="50" r="41.2" fill="none" stroke="rgba(255,255,255,.45)" strokeWidth=".7"/>
    <circle cx="50" cy="50" r="38" fill={`url(#${id}fc)`}/>
    {!sm&&<g clipPath={`url(#${id}c)`}><rect width="100" height="100" filter={`url(#${id}n)`} opacity=".32"/></g>}
    {!sm&&<g clipPath={`url(#${id}c)`}><polygon points="8,92 26,68 35,75 47,57 58,72 66,65 92,92" fill={t.d} opacity=".55"/><polygon points="14,92 30,72 39,79 49,62 60,78 70,70 88,92" fill={`url(#${id}mt)`}/><polygon points="49,62 60,78 52,92 41,92 39,79" fill="#000" opacity=".28"/><polygon points="30,72 39,79 33,92 14,92" fill="#000" opacity=".22"/></g>}
    {icon}
    <circle cx="50" cy="50" r="37.5" fill="none" stroke={`url(#${id}bv)`} strokeWidth="2.2"/>
  </svg>;
}
function useRivlTitles(user){
  const[rows,setRows]=useState(TITLE_CACHE.rows);
  const load=useCallback((force)=>{if(!user)return;if(force!==true&&TITLE_CACHE.rows&&Date.now()-TITLE_CACHE.ts<60000){setRows(TITLE_CACHE.rows);return;}supabase.rpc("rivl_titles").then(({data,error})=>{if(!error&&data){TITLE_CACHE={rows:data,ts:Date.now()};setRows(data);}});},[user]);
  useEffect(()=>{load();},[load]);
  return{rows,reload:()=>load(true)};
}
function titlesOf(rows,uid){
  if(!rows||!uid)return[];
  return rows.filter(r=>r.user_id===uid&&(r.title==="long"?r.rank===1:r.rank<=3)).map(r=>({title:r.title,rank:r.rank,val:Number(r.val)})).sort((a,b)=>["fast","active","long"].indexOf(a.title)-["fast","active","long"].indexOf(b.title));
}

const BADGE_COL={1:"#C9A227",2:"#9AA0A6",3:"#AD8158"};
const badgeOrd=n=>n+(["th","st","nd","rd"][(n%100>10&&n%100<14)?0:(n%10<4?n%10:0)]);
function LockedCoin({size=80,k="crown"}){
  return <svg width={size} height={size} viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" fill="#fff" stroke={C.mutedL} strokeWidth="2.4" strokeDasharray="5 4"/><svg x="34" y="34" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={C.mutedL} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{k==="crown"?<path d="M2 19h20M2 19l3-10 5 5 2-8 2 8 5-5 3 10"/>:k==="flame"?<path d="M12 22c4 0 7-2.8 7-7 0-3-1.8-5-3.5-7-.4 2-1.5 3-2.7 3.4C13.4 8 12.3 4.8 9.5 2 9.6 6 5 8.6 5 15c0 4.2 3 7 7 7z" fill={C.mutedL}/>:k==="tally"?<path d="M6 5v14M10 5v14M14 5v14M18 5v14M3 17L21 7"/>:k==="arrow"?<path d="M12 20V6M6 12l6-6 6 6"/>:k==="star"?<polygon points="12,3 14.7,9 21,9.5 16.2,13.7 17.7,20 12,16.7 6.3,20 7.8,13.7 3,9.5 9.3,9"/>:k==="pin"?<><path d="M12 22c-4-5-7-8-7-12a7 7 0 0 1 14 0c0 4-3 7-7 12z"/><circle cx="12" cy="10" r="2.4"/></>:k==="cal"?<><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4M9 15l2 2 4-4"/></>:k==="flag"?<path d="M5 21V4M5 4h13l-3 4 3 4H5"/>:k==="bolt"?<polygon points="13,2 3,14 12,14 11,22 21,10 12,10"/>:k==="stopwatch"?<><circle cx="12" cy="14" r="7"/><path d="M12 14v-4M9.5 3h5"/></>:k==="compass"?<><circle cx="12" cy="12" r="9"/><polygon points="16,8 14,14 8,16 10,10"/></>:<><rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M6 8v3M10 8v4M14 8v3M18 8v4"/></>}</svg></svg>;
}
function BadgesScreen({user,rows,onBack,bare}){
  const[sel,setSel]=useState(null);
  const info=id=>{
    const all=(rows||[]).filter(r=>r.title===id);
    const top=all.filter(r=>id==="long"?r.rank===1:r.rank<=3).sort((a,b)=>a.rank-b.rank);
    const me=all.find(r=>r.user_id===user.id)||null;
    const held=!!me&&top.some(r=>r.user_id===user.id);
    return{top,me,held,rank:held?me.rank:0};
  };
  const fmt=(id,v)=>id==="long"?`${(Number(v)/1000).toFixed(1)} km`:`${Number(v)} ${TITLE_DEFS[id].unit}${Number(v)===1?"":"s"}`;
  const nameOf=r=>r.user_id===user.id?"You":(r.display_name||"Rider");
  const cell=id=>{
    const d=TITLE_DEFS[id],i=info(id),col=BADGE_COL[i.rank];
    const sub=id==="long"
      ?(i.held?<><span style={{color:col,fontWeight:700}}>You hold it</span> <span style={{color:C.mutedL}}>·</span> {fmt(id,i.me.val)}</>:(i.top[0]?<span>{nameOf(i.top[0])} · {fmt(id,i.top[0].val)}</span>:"No one yet"))
      :(i.held?<><span style={{color:col,fontWeight:700}}>{badgeOrd(i.rank)}</span> <span style={{color:C.mutedL}}>·</span> {Number(i.me.val)}</>:(i.me?`You're ${badgeOrd(i.me.rank)}`:"Not ranked"));
    return <button key={id} className="tap" onClick={()=>setSel(id)} style={{background:"none",border:"none",padding:0,display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center"}}>
      <div style={{height:84,display:"flex",alignItems:"center",justifyContent:"center"}}>{i.held?<TitleCoin size={80} rank={i.rank} k={d.key}/>:<LockedCoin size={80} k={d.key}/>}</div>
      <div style={{fontSize:12,fontWeight:700,color:i.held?C.text:C.muted,marginTop:6,lineHeight:1.2}}>{d.name}</div>
      <div style={{fontSize:11,color:C.muted,marginTop:2}}>{sub}</div>
    </button>;
  };
  const sheet=()=>{
    const id=sel,d=TITLE_DEFS[id],i=info(id),col=BADGE_COL[i.rank];
    const desc=id==="fast"?"Hold the most stage records right now. Times on different stages can't be compared, so records are what count.":id==="active"?"Time the most runs in the last 30 days.":(i.held?"You created the longest stage on Rivl.":i.top[0]?`Create a stage longer than ${(Number(i.top[0].val)/1000).toFixed(1)} km to take the title.`:"Create the longest stage on Rivl.");
    const head=i.held?<span style={{color:col}}>{badgeOrd(i.rank)} on Rivl</span>:<span style={{color:C.muted}}>{id==="long"?(i.top[0]?"Held by "+nameOf(i.top[0]):"Nobody yet"):(i.me?`You're ${badgeOrd(i.me.rank)}`:"Not ranked yet")}</span>;
    const row=(r,pos)=><div key={pos+"-"+r.user_id} style={{border:r.user_id===user.id?`1.5px solid ${C.blue}`:`1px solid ${C.border}`,borderRadius:12,padding:"8px 14px",display:"flex",alignItems:"center",gap:12,marginBottom:8}}>
      <div style={{width:38,display:"flex",justifyContent:"center"}}>{pos<=3?<TitleCoin size={38} rank={pos} k={d.key}/>:<div style={{fontSize:13,fontWeight:800,color:C.muted}}>{badgeOrd(pos)}</div>}</div>
      <div style={{flex:1,minWidth:0,fontSize:14,fontWeight:700,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{nameOf(r)}</div>
      <div style={{fontSize:12,fontWeight:700,color:C.muted}}>{fmt(id,r.val)}</div>
    </div>;
    return <>
      <div style={{position:bare?"fixed":"absolute",inset:0,background:"rgba(26,26,26,0.4)",zIndex:bare?9000:39}} onClick={()=>setSel(null)}/>
      <div className="slide-up" style={{position:bare?"fixed":"absolute",bottom:0,left:0,right:0,background:"#fff",borderRadius:"20px 20px 0 0",zIndex:bare?9001:40,maxHeight:"88%",overflowY:"auto",padding:"10px 16px 30px"}}>
        <div style={{width:38,height:4,borderRadius:2,background:C.border,margin:"0 auto 14px"}}/>
        <div style={{display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center",marginBottom:14}}>
          <div style={{height:130,display:"flex",alignItems:"center"}}>{i.held?<TitleCoin size={130} rank={i.rank} k={d.key}/>:<LockedCoin size={130} k={d.key}/>}</div>
          <div style={{fontSize:21,fontWeight:800,color:C.text,marginTop:6}}>{d.name}</div>
          <div style={{fontSize:12,fontWeight:700,marginTop:3,textTransform:"uppercase",letterSpacing:0.8}}>{head}</div>
          <div style={{fontSize:13,color:C.muted,marginTop:8,maxWidth:300,lineHeight:1.4}}>{desc}</div>
        </div>
        {i.top.map((r,n)=>row(r,r.rank))}
        {!i.held&&i.me&&(id==="long"
          ?<div style={{border:`1.5px solid ${C.blue}`,borderRadius:12,padding:"10px 14px",display:"flex",justifyContent:"space-between",fontSize:14,fontWeight:700,color:C.text,marginBottom:8}}><span>You</span><span style={{color:C.muted,fontSize:12}}>{fmt(id,i.me.val)}{i.top[0]?` · ${((Number(i.top[0].val)-Number(i.me.val))/1000).toFixed(1)} km to go`:""}</span></div>
          :row(i.me,i.me.rank))}
        <div style={{fontSize:11,color:C.muted,textAlign:"center",margin:"4px 0 12px"}}>Titles move when someone passes you.</div>
        <button className="tap" onClick={()=>setSel(null)} style={{width:"100%",background:C.surface,border:"none",borderRadius:12,padding:13,fontSize:14,fontWeight:700,color:C.text}}>Done</button>
      </div>
    </>;
  };
  if(bare)return(<>
    <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:12}}>Badges · live</div>
    {!rows?<div style={{padding:20,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>
    :<><div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"16px 6px"}}>{["fast","active","long"].map(cell)}</div>
    <div style={{fontSize:11,color:C.muted,marginTop:14,lineHeight:1.4}}>Held by the top riders on Rivl. They move when someone passes you.</div></>}
    {sel&&sheet()}
  </>);
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff",position:"relative",overflow:"hidden"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>Badges</div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"18px 16px 28px"}}>
        <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.8,marginBottom:12}}>Top riders · live</div>
        {!rows?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>
        :<><div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"16px 6px"}}>{["fast","active","long"].map(cell)}</div>
        <div style={{fontSize:11,color:C.muted,marginTop:14,lineHeight:1.4}}>Held by the top riders on Rivl. They move when someone passes you.</div></>}
      </div>
      {sel&&sheet()}
    </div>
  );
}

const EARNED_DEFS=[
  {id:"first",name:"First Run",key:"stopwatch",one:true,desc:"Time your first stage."},
  {id:"hunter",name:"Stage Hunter",key:"bolt",steps:[10,50,100],unit:"stage",desc:"Ride new stages. A stage counts the first time you time it."},
  {id:"explorer",name:"Explorer",key:"compass",steps:[3,6,12],unit:"area",desc:"Ride stages in different places. An area is about 10 km across."},
  {id:"creator",name:"Creator",key:"pin",steps:[1,5,15],unit:"stage",desc:"Create public stages for other riders to race."},
  {id:"streak",name:"Week Streak",key:"cal",steps:[13,26,52],unit:"week",desc:"Ride every week without missing one. A quarter of a year is Bronze, half a year Silver, a full year Gold. Your best run counts."},
  {id:"conq",name:"Course Conqueror",key:"flag",steps:[1,5,20],unit:"course",desc:"Finish a course by riding every stage of it in one go. Each different course counts once."},
  {id:"tally",name:"Run Tally",key:"tally",steps:[25,100,250],unit:"run",desc:"Time runs. Every saved run counts."},
  {id:"pbs",name:"Personal Best",key:"arrow",steps:[1,10,50],unit:"personal best",desc:"Beat your own best time on a stage. Your first run on a stage doesn't count."},
  {id:"rec",name:"Record Breaker",key:"star",steps:[1,5,15],unit:"record",desc:"Take stage records from other riders on public stages. Each time you take one counts, even if someone takes it back."}
];
const TIER_NAMES=["","Bronze","Silver","Gold"];
const EARNED_FIELD={hunter:"stages",explorer:"areas",creator:"created",streak:"streak",conq:"courses",tally:"runs",pbs:"pbs",rec:"records"};
function useRivlEarned(user){
  const[d,setD]=useState(null);
  useEffect(()=>{if(!user)return;let off=false;Promise.all([supabase.rpc("rivl_earned"),supabase.from("stages").select("id",{count:"exact",head:true}).eq("created_by",user.id).eq("privacy","public"),supabase.rpc("my_weekly_streak",{p_tz:Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC"}),supabase.from("course_results").select("course_id").eq("user_id",user.id)]).then(([a,c,w,k])=>{if(off||a.error)return;const r=(a.data&&(Array.isArray(a.data)?a.data[0]:a.data))||{first_run:null,stages:0,areas:0};const sr=w.data&&(Array.isArray(w.data)?w.data[0]:w.data);setD({...r,created:c.count||0,streak:sr?Number(sr.best_streak||0):0,courses:new Set((k.data||[]).map(x=>x.course_id)).size});});return()=>{off=true;};},[user]);
  return d;
}
function earnedState(e,d){
  const cur=e.one?(d.first_run?1:0):Number(d[EARNED_FIELD[e.id]]||0);
  const lvl=e.one?(cur>0?1:0):e.steps.filter(x=>cur>=x).length;
  const nextIdx=e.one||lvl>=e.steps.length?-1:lvl;
  const prev=nextIdx>=0&&lvl?e.steps[lvl-1]:0,nxt=nextIdx>=0?e.steps[nextIdx]:0;
  return{cur,lvl,nextIdx,nxt,frac:nextIdx>=0?Math.max(0,Math.min(1,(cur-prev)/(nxt-prev))):null};
}
function EarnedCoin({size,e,st}){
  const ring=st.frac!==null,inner=ring?Math.round(size*0.8):size,rank=e.one?3:4-st.lvl;
  const coin=st.lvl?<TitleCoin size={inner} rank={rank} k={e.key}/>:<LockedCoin size={inner} k={e.key}/>;
  if(!ring)return coin;
  const R=47,CC=2*Math.PI*R,col=BADGE_COL[4-(st.lvl+1)];
  return <div style={{position:"relative",width:size,height:size,display:"flex",alignItems:"center",justifyContent:"center"}}>
    <svg width={size} height={size} viewBox="0 0 100 100" style={{position:"absolute",inset:0,transform:"rotate(-90deg)"}}>
      <circle cx="50" cy="50" r={R} fill="none" stroke={C.border} strokeWidth="4.5"/>
      {st.frac>0&&<circle cx="50" cy="50" r={R} fill="none" stroke={col} strokeWidth="4.5" strokeLinecap="round" strokeDasharray={`${(st.frac*CC).toFixed(1)} ${CC.toFixed(1)}`}/>}
    </svg>{coin}
  </div>;
}
function EarnedBadges({user}){
  const d=useRivlEarned(user);
  const[sel,setSel]=useState(null);
  const plural=(n,u)=>`${n} ${u}${n===1?"":"s"}`;
  const firstDate=d&&d.first_run?new Date(d.first_run).toLocaleDateString("en-GB",{day:"numeric",month:"short"}):"";
  const cell=e=>{
    const st=earnedState(e,d),col=BADGE_COL[4-st.lvl];
    const sub=e.one?(st.lvl?<><span style={{color:BADGE_COL[3],fontWeight:700}}>Earned</span> <span style={{color:C.mutedL}}>·</span> {firstDate}</>:"Time a stage")
      :st.lvl?<><span style={{color:col,fontWeight:700}}>{TIER_NAMES[st.lvl]}</span> <span style={{color:C.mutedL}}>·</span> {st.cur}</>
      :`${st.cur} / ${plural(e.steps[0],e.unit)}`;
    return <button key={e.id} className="tap" onClick={()=>setSel(e.id)} style={{background:"none",border:"none",padding:0,display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center"}}>
      <div style={{height:88,display:"flex",alignItems:"center",justifyContent:"center"}}><EarnedCoin size={88} e={e} st={st}/></div>
      <div style={{fontSize:12,fontWeight:700,color:st.lvl?C.text:C.muted,marginTop:6,lineHeight:1.2}}>{e.name}</div>
      <div style={{fontSize:11,color:C.muted,marginTop:2}}>{sub}</div>
    </button>;
  };
  const sheet=()=>{
    const e=EARNED_DEFS.find(x=>x.id===sel),st=earnedState(e,d),col=BADGE_COL[4-st.lvl];
    const head=e.one?(st.lvl?<span style={{color:BADGE_COL[3]}}>Earned {firstDate}</span>:<span style={{color:C.muted}}>Not yet earned</span>)
      :st.lvl?<span style={{color:col}}>{TIER_NAMES[st.lvl]} · {plural(st.cur,e.unit)}</span>
      :<span style={{color:C.muted}}>Locked · {st.cur} / {plural(e.steps[0],e.unit)}</span>;
    const bar=st.frac!==null&&!e.one?<div style={{margin:"2px 0 14px"}}>
      <div style={{display:"flex",justifyContent:"space-between",fontSize:12,fontWeight:600,color:C.muted,marginBottom:6}}><span>{plural(st.cur,e.unit)}</span><span>{st.nxt-st.cur} more for {TIER_NAMES[st.nextIdx+1]}</span></div>
      <div style={{height:8,borderRadius:4,background:C.surface,overflow:"hidden"}}><div style={{width:Math.round(st.frac*100)+"%",height:"100%",borderRadius:4,background:BADGE_COL[4-(st.lvl+1)]}}/></div>
    </div>:null;
    const ladder=e.one?null:e.steps.map((n,i)=>{const done=st.cur>=n;return <div key={n} style={{border:`1px solid ${C.border}`,borderRadius:12,padding:"8px 14px",display:"flex",alignItems:"center",gap:12,marginBottom:8}}>
      <div style={{width:38,display:"flex",justifyContent:"center"}}>{done?<TitleCoin size={38} rank={3-i} k={e.key}/>:<LockedCoin size={38} k={e.key}/>}</div>
      <div style={{flex:1,fontSize:14,fontWeight:700,color:done?C.text:C.muted}}>{TIER_NAMES[i+1]}</div>
      <div style={{fontSize:12,fontWeight:700,color:done?C.green:C.muted}}>{done?"✓ ":""}{plural(n,e.unit)}</div>
    </div>;});
    return <>
      <div style={{position:"fixed",inset:0,background:"rgba(26,26,26,0.4)",zIndex:9000}} onClick={()=>setSel(null)}/>
      <div className="slide-up" style={{position:"fixed",bottom:0,left:0,right:0,background:"#fff",borderRadius:"20px 20px 0 0",zIndex:9001,maxHeight:"88%",overflowY:"auto",padding:"10px 16px 30px"}}>
        <div style={{width:38,height:4,borderRadius:2,background:C.border,margin:"0 auto 14px"}}/>
        <div style={{display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center",marginBottom:14}}>
          <div style={{height:156,display:"flex",alignItems:"center"}}><EarnedCoin size={156} e={e} st={st}/></div>
          <div style={{fontSize:21,fontWeight:800,color:C.text,marginTop:6}}>{e.name}</div>
          <div style={{fontSize:12,fontWeight:700,marginTop:3,textTransform:"uppercase",letterSpacing:0.8}}>{head}</div>
          <div style={{fontSize:13,color:C.muted,marginTop:8,maxWidth:300,lineHeight:1.4}}>{e.desc}</div>
        </div>
        {bar}{ladder}
        <button className="tap" onClick={()=>setSel(null)} style={{width:"100%",background:C.surface,border:"none",borderRadius:12,padding:13,fontSize:14,fontWeight:700,color:C.text,marginTop:6}}>Done</button>
      </div>
    </>;
  };
  return <div style={{marginBottom:22}}>
    <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:12}}>Badges · earned</div>
    {!d?<div style={{padding:20,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>
    :<div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"16px 6px"}}>{EARNED_DEFS.map(cell)}</div>}
    {sel&&d&&sheet()}
  </div>;
}

function GoldCrown({size=20}){
  return <svg width={size} height={size*0.85} viewBox="0 0 24 20" style={{flexShrink:0}}><path d="M3 19l-1.5-10L7 13l5-9 5 9 5.5-4L20 19H3z" fill="#C9A227" stroke="#C9A227" strokeLinejoin="round" strokeWidth="1"/><rect x="3" y="17" width="17" height="2.6" rx="1" fill="#C9A227"/></svg>;
}

function NotificationsScreen({notifications,onBack,onMarkAll,onOpen}){
  const unread=notifications.filter(n=>!n.read_at).length;
  const describe=n=>{
    const who=<span style={{fontWeight:700}}>{n.actor_name}</span>;
    if(n.kind==='record_lost')return{icon:<GoldCrown size={16}/>,bg:"#FFFBEB",main:<>{who} took your record on {n.subject_name}</>,sub:`${formatTime(n.new_time_ms)} · you had ${formatTime(n.old_time_ms)}`};
    if(n.kind==='course_record_lost')return{icon:<GoldCrown size={16}/>,bg:"#FFFBEB",main:<>{who} took your course record on {n.subject_name}</>,sub:`${formatTime(n.new_time_ms)} · you had ${formatTime(n.old_time_ms)}`};
    if(n.kind==='time_beaten')return{icon:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>,bg:"#EFF6FF",main:<>{who} beat your time on {n.subject_name}</>,sub:`${formatTime(n.new_time_ms)}${n.new_position?` · you're now P${n.new_position}`:""}`};
    if(n.kind==='new_follower')return{icon:<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M19 8v6M16 11h6"/></svg>,bg:"#EFF6FF",main:<>{who} started following you</>,sub:"Tap to see your followers"};
    const rides=n.ride_count||1,riders=(n.rider_ids||[]).length||1;
    return{icon:<Icon.Lightning size={16} color={C.muted}/>,bg:C.surface,main:<><span style={{fontWeight:700}}>{rides} ride{rides===1?"":"s"}</span> on your stage {n.subject_name}</>,sub:`${riders} rider${riders===1?"":"s"}`};
  };
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>Notifications</div>
        {unread>0&&<button className="tap" onClick={onMarkAll} style={{background:"none",border:"none",color:C.blue,fontSize:12,fontWeight:600}}>Mark all read</button>}
      </div>
      <div style={{flex:1,overflowY:"auto"}}>
        {notifications.length===0?(
          <div style={{textAlign:"center",padding:"56px 24px",color:C.muted}}>
            <Icon.Bell size={34} color={C.mutedL}/>
            <div style={{fontSize:15,fontWeight:500,marginTop:12,marginBottom:4,color:C.text}}>Nothing yet</div>
            <div style={{fontSize:13,color:C.mutedL,lineHeight:1.5}}>You'll see an alert here when someone beats your time or takes your record.</div>
          </div>
        ):notifications.map(n=>{
          const d=describe(n);
          const isUnread=!n.read_at;
          return(
            <button key={n.id} className="tap" onClick={()=>onOpen(n)} style={{width:"100%",display:"flex",alignItems:"flex-start",gap:12,padding:"14px 16px",borderBottom:"1px solid #F0F0F0",background:isUnread?"#F8FAFF":"#fff",textAlign:"left"}}>
              <div style={{width:34,height:34,borderRadius:9,background:d.bg,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{d.icon}</div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:13,color:C.text,lineHeight:1.4}}>{d.main}</div>
                <div style={{fontSize:12,color:C.muted,marginTop:2}}>{d.sub}</div>
                <div style={{fontSize:11,color:"#9A9A9A",marginTop:4}}>{timeAgo(n.created_at)}</div>
              </div>
              <div style={{width:8,height:8,borderRadius:"50%",background:isUnread?C.blue:"transparent",marginTop:6,flexShrink:0}}/>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DifficultyChips({value,onChange,shadow=false,dots=false,frost=false}){
  const keys=Object.keys(value);
  const toggle=d=>{
    if(d==='all'){onChange({});return;}
    const next={...value};
    if(next[d])delete next[d];else next[d]=true;
    onChange(next);
  };
  const dotStyle=active=>({width:36,height:36,flexShrink:0,padding:0,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",background:active?"#fff":"transparent",border:active?`1.5px solid ${C.text}`:"1px solid #E4E4E1",boxShadow:active?"0 1px 3px rgba(0,0,0,0.1)":"none",fontSize:12,fontWeight:700,color:active?C.text:"#8A8A88"});
  const frostStyle=active=>({width:38,height:38,flexShrink:0,padding:0,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",background:active?"#fff":"rgba(255,255,255,0.78)",backdropFilter:active?"none":"blur(18px)",WebkitBackdropFilter:active?"none":"blur(18px)",border:active?`1.5px solid ${C.text}`:"1px solid rgba(0,0,0,0.1)",boxShadow:active?"0 2px 8px rgba(0,0,0,0.16)":"0 2px 8px rgba(0,0,0,0.1)",fontSize:12,fontWeight:700,color:active?C.text:"#6B6B6B"});
  const chipStyle=(active,color)=>frost?frostStyle(active):dots?dotStyle(active):({display:"flex",alignItems:"center",gap:6,padding:"7px 12px",borderRadius:20,fontSize:13,whiteSpace:"nowrap",background:active?`${color}15`:C.surface,border:`1px solid ${active?color:C.border}`,color:active?color:C.text,fontWeight:active?600:400,boxShadow:shadow?"0 2px 8px rgba(0,0,0,0.12)":"none"});
  return(
    <div style={{display:"flex",gap:frost?8:dots?6:8,overflowX:"auto",padding:frost?"2px 4px 10px 2px":0}}>
      <button className="tap" onClick={()=>toggle('all')} style={chipStyle(keys.length===0,C.blue)}>All</button>
      {DIFFICULTIES.map(d=>(
        <button key={d.val} className="tap" aria-label={d.label} onClick={()=>toggle(d.val)} style={chipStyle(!!value[d.val],d.color)}><TallDiamond color={d.color} size={dots?15:14}/>{dots?null:d.label}</button>
      ))}
    </div>
  );
}
function popularMapView(stage,W,H){
  const raw=stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish];
  if(!raw||raw.length<2||!raw[0]||!raw[raw.length-1])return null;
  const wx=lng=>(lng+180)/360*512;
  const wy=lat=>{const s=Math.sin(lat*Math.PI/180);return(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*512;};
  const P=raw.map(c=>[wx(c.lng),wy(c.lat)]);
  const xs=P.map(p=>p[0]),ys=P.map(p=>p[1]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const padX=14,top=26,bot=12;
  const availW=W-padX*2,availH=H-top-bot;
  const bw=Math.max(x1-x0,1e-9),bh=Math.max(y1-y0,1e-9);
  const zoom=Math.max(10,Math.min(17,Math.log2(Math.min(availW/bw,availH/bh))));
  const sc=Math.pow(2,zoom);
  const mcx=(x0+x1)/2,mcy=(y0+y1)/2-((top+availH/2)-H/2)/sc;
  const lng=mcx/512*360-180;
  const n=Math.PI-2*Math.PI*mcy/512;
  const lat=180/Math.PI*Math.atan(0.5*(Math.exp(n)-Math.exp(-n)));
  const pts=P.map(p=>[(p[0]-mcx)*sc+W/2,(p[1]-mcy)*sc+H/2]);
  return{lat,lng,zoom,pts};
}
function smoothRoutePath(pts){
  const t=[pts[0]];
  for(let i=1;i<pts.length-1;i++){const l=t[t.length-1];if(Math.hypot(pts[i][0]-l[0],pts[i][1]-l[1])>=1.6)t.push(pts[i]);}
  t.push(pts[pts.length-1]);
  if(t.length<3)return"M"+t.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join("L");
  let d=`M${t[0][0].toFixed(1)},${t[0][1].toFixed(1)}`;
  for(let i=1;i<t.length-1;i++){const mx=(t[i][0]+t[i+1][0])/2,my=(t[i][1]+t[i+1][1])/2;d+=`Q${t[i][0].toFixed(1)},${t[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;}
  const l=t[t.length-1];
  return d+`L${l[0].toFixed(1)},${l[1].toFixed(1)}`;
}
function PopularStageCard({stage,rank,rides,units,onPress}){
  const color=(DIFFICULTIES.find(d=>d.val===stage.difficulty)||DIFFICULTIES[0]).color;
  const W=156,H=92;
  const[steep,setSteep]=useState(undefined);
  const[imgOk,setImgOk]=useState(true);
  useEffect(()=>{
    let off=false;
    setSteep(undefined);
    stageSteepPct(stage).then(v=>{if(!off)setSteep(v);}).catch(()=>{if(!off)setSteep(null);});
    return()=>{off=true;};
  },[stage.id]);
  const m=popularMapView(stage,W,H);
  const d=m?smoothRoutePath(m.pts):"";
  const token=import.meta.env.VITE_MAPBOX_TOKEN;
  const imgUrl=token&&m?`https://api.mapbox.com/styles/v1/mapbox/outdoors-v12/static/${m.lng.toFixed(5)},${m.lat.toFixed(5)},${m.zoom.toFixed(2)}/${W}x${H}@2x?access_token=${token}`:null;
  const lenM=stageLengthM(stage);
  const miles=lenM/1609.34;
  const lenTxt=lenM<=0?"":units==="imperial"?`${miles.toFixed(miles<1?2:1)}mi`:`${(lenM/1000).toFixed(lenM<1000?2:1)}km`;
  const gradeTxt=typeof steep==="number"?`${steep}% grade`:"";
  const st=m&&m.pts[0],en=m&&m.pts[m.pts.length-1];
  return(
    <button className="tap" onClick={()=>onPress(stage)} style={{flex:"0 0 156px",background:"#fff",border:"1px solid #ECECE9",borderRadius:16,overflow:"hidden",textAlign:"left",padding:0}}>
      <div style={{position:"relative",width:W,height:H,background:"radial-gradient(circle at 50% 50%,#fff 0%,#DCE3D8 100%)"}}>
        {imgUrl&&imgOk&&<img src={imgUrl} alt="" width={W} height={H} onError={()=>setImgOk(false)} style={{position:"absolute",left:0,top:0,width:W,height:H,display:"block"}}/>}
        {m&&<svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{position:"absolute",left:0,top:0,display:"block"}}>
          <path d={d} fill="none" stroke="#000" strokeOpacity="0.18" strokeWidth="5.2" strokeLinecap="round" strokeLinejoin="round" transform="translate(0,0.8)"/>
          <path d={d} fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
          <path d={d} fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx={st[0]} cy={st[1]} r="4.6" fill={color} stroke="#fff" strokeWidth="1.8"/>
          <circle cx={st[0]} cy={st[1]} r="1.5" fill="#fff"/>
          <circle cx={en[0]} cy={en[1]} r="4.6" fill="#fff" stroke={C.text} strokeWidth="1.8"/>
          <circle cx={en[0]} cy={en[1]} r="1.6" fill={C.text}/>
        </svg>}
        <div style={{position:"absolute",top:6,left:6,background:"#fff",borderRadius:6,padding:"2px 7px",fontSize:11,fontWeight:800,color:C.text,boxShadow:"0 1px 3px rgba(0,0,0,0.15)"}}>#{rank}</div>
      </div>
      <div style={{padding:"10px 12px 12px"}}>
        <div style={{display:"flex",alignItems:"center",gap:6}}><span style={{display:"flex",flexShrink:0}}><TallDiamond color={color} size={15}/></span><span style={{fontSize:13.5,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{stage.name}</span></div>
        <div style={{fontSize:11.5,color:C.muted,marginTop:4,minHeight:14}}>{lenTxt}{lenTxt&&gradeTxt?" · ":""}{gradeTxt}</div>
        <div style={{fontSize:11.5,color:"#9A9A98",marginTop:1}}>{rides} ride{rides===1?"":"s"}</div>
      </div>
    </button>
  );
}
function ProgressChart({attempts}){
  const W=280,H=100,PAD=10;
  const times=attempts.map(a=>a.time_ms);
  const min=Math.min(...times),max=Math.max(...times);
  const range=max-min||1;
  const points=attempts.map((a,i)=>({
    x:PAD+(i/((attempts.length-1)||1))*(W-PAD*2),
    y:PAD+((a.time_ms-min)/range)*(H-PAD*2),
  }));
  const path=points.map((p,i)=>`${i===0?'M':'L'}${p.x},${p.y}`).join(' ');
  return(
    <svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} style={{overflow:"visible"}}>
      <path d={path} fill="none" stroke={C.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
      {points.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={i===points.length-1?4:2.5} fill={i===points.length-1?C.blue:"#fff"} stroke={C.blue} strokeWidth="1.5"/>)}
    </svg>
  );
}

function ProgressSheet({stages,user}){
  const [grouped,setGrouped]=useState(null);
  const [expandedId,setExpandedId]=useState(null);
  useEffect(()=>{
    supabase.from('stage_times').select('stage_id,time_ms,created_at').eq('user_id',user.id).order('created_at',{ascending:true}).then(({data})=>{
      if(!data)return setGrouped({});
      const byStage={};
      data.forEach(t=>{(byStage[t.stage_id]=byStage[t.stage_id]||[]).push(t);});
      setGrouped(byStage);
    });
  },[user.id]);

  if(grouped===null)return <div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>;

  const progressStages=Object.keys(grouped).filter(id=>grouped[id].length>=2).map(id=>({
    stage:stages.find(s=>String(s.id)===String(id)),
    attempts:grouped[id],
  })).filter(x=>x.stage);

    if(progressStages.length===0)return <div style={{padding:"0 16px 40px"}}><div style={{textAlign:"center",padding:"20px",color:C.muted,fontSize:13}}>Ride the same stage a couple of times to see your progress here.</div></div>;

   return(
    <div style={{padding:"0 16px 40px"}}>
      {progressStages.map(({stage,attempts})=>{
        const best=Math.min(...attempts.map(a=>a.time_ms));
        const isOpen=expandedId===stage.id;
        return(
          <div key={stage.id} style={{marginBottom:10,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}>
            <button className="tap" onClick={()=>setExpandedId(isOpen?null:stage.id)} style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"12px 14px",background:"#fff",border:"none",textAlign:"left"}}>
              <div style={{width:36,height:36,borderRadius:8,background:`${C.blue}12`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Lightning size={16} color={C.blue}/></div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14,fontWeight:600,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{stage.name}</div>
                <div style={{fontSize:11,color:C.muted}}>{attempts.length} attempts</div>
              </div>
              <div style={{fontSize:15,fontWeight:700,color:C.text}}>{formatTime(best)}</div>
              {isOpen?<Icon.ChevronUp size={16} color={C.mutedL}/>:<Icon.ChevronDown size={16} color={C.mutedL}/>}
            </button>
            {isOpen&&<div style={{padding:"4px 14px 16px",background:C.surface}}>
              <ProgressChart attempts={attempts}/>
              <div style={{display:"flex",justifyContent:"space-between",marginTop:4}}>
                <div style={{fontSize:10,color:C.mutedL}}>First: {formatTime(attempts[0].time_ms)}</div>
                <div style={{fontSize:10,color:C.mutedL}}>Latest: {formatTime(attempts[attempts.length-1].time_ms)}</div>
              </div>
            </div>}
          </div>
        );
      })}
    </div>
  );
}

function CourseProgressSheet({courses,user}){
  const [grouped,setGrouped]=useState(null);
  const [expandedId,setExpandedId]=useState(null);
  useEffect(()=>{
    supabase.from('course_results').select('course_id,total_time_ms,completed_at').eq('user_id',user.id).order('completed_at',{ascending:true}).then(({data})=>{
      if(!data)return setGrouped({});
      const byCourse={};
      data.forEach(r=>{(byCourse[r.course_id]=byCourse[r.course_id]||[]).push(r);});
      setGrouped(byCourse);
    });
  },[user.id]);

  if(grouped===null)return <div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>;

  const progressCourses=Object.keys(grouped).filter(id=>grouped[id].length>=2).map(id=>({
    course:courses.find(c=>String(c.id)===String(id)),
    attempts:grouped[id],
  })).filter(x=>x.course);

  if(progressCourses.length===0)return <div style={{padding:"0 16px 40px"}}><div style={{textAlign:"center",padding:"20px",color:C.muted,fontSize:13}}>Complete the same course a couple of times to see your progress here.</div></div>;

  return(
    <div style={{padding:"0 16px 40px"}}>
      {progressCourses.map(({course,attempts})=>{
        const best=Math.min(...attempts.map(a=>a.total_time_ms));
        const isOpen=expandedId===course.id;
        return(
          <div key={course.id} style={{marginBottom:10,border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}>
            <button className="tap" onClick={()=>setExpandedId(isOpen?null:course.id)} style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"12px 14px",background:"#fff",border:"none",textAlign:"left"}}>
              <div style={{width:36,height:36,borderRadius:8,background:`${C.blue}12`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Flag size={16} color={C.blue}/></div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14,fontWeight:600,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{course.name}</div>
                <div style={{fontSize:11,color:C.muted}}>{attempts.length} completions</div>
              </div>
              <div style={{fontSize:15,fontWeight:700,color:C.text}}>{formatTime(best)}</div>
              {isOpen?<Icon.ChevronUp size={16} color={C.mutedL}/>:<Icon.ChevronDown size={16} color={C.mutedL}/>}
            </button>
            {isOpen&&<div style={{padding:"4px 14px 16px",background:C.surface}}>
              <ProgressChart attempts={attempts.map(a=>({time_ms:a.total_time_ms}))}/>
              <div style={{display:"flex",justifyContent:"space-between",marginTop:4}}>
                <div style={{fontSize:10,color:C.mutedL}}>First: {formatTime(attempts[0].total_time_ms)}</div>
                <div style={{fontSize:10,color:C.mutedL}}>Latest: {formatTime(attempts[attempts.length-1].total_time_ms)}</div>
              </div>
            </div>}
          </div>
        );
      })}
    </div>
  );
}

function UnitField({label,unit,value,onChange,placeholder}){
return(
<div>
<div style={{fontSize:10,fontWeight:700,color:C.muted,marginBottom:4,letterSpacing:0.4,textTransform:"uppercase"}}>{label}</div>
<div style={{position:"relative"}}>
<input type="number" inputMode="decimal" value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:8,padding:unit?"8px 34px 8px 8px":"8px",fontSize:13,color:C.text,background:C.surface,boxSizing:"border-box"}}/>
{!!unit&&<span style={{position:"absolute",right:8,top:"50%",transform:"translateY(-50%)",fontSize:10,color:C.mutedL,fontWeight:700,pointerEvents:"none"}}>{unit}</span>}
</div>
</div>
);
}
const SUSPENSION_FIELDS=[{key:"psi",label:"PSI",unit:"psi"},{key:"lsc",label:"LSC",unit:"clicks"},{key:"hsc",label:"HSC",unit:"clicks"},{key:"lsr",label:"LSR",unit:"clicks"},{key:"hsr",label:"HSR",unit:"clicks"},{key:"hsb",label:"HSB",unit:"clicks"},{key:"tokens",label:"Tokens",unit:""},{key:"sag",label:"SAG",unit:"%"}];
const COIL_FIELDS=[{key:"springRate",label:"Spring Rate",unit:"lbs/in"},{key:"lsc",label:"LSC",unit:"clicks"},{key:"hsc",label:"HSC",unit:"clicks"},{key:"lsr",label:"LSR",unit:"clicks"},{key:"hsr",label:"HSR",unit:"clicks"},{key:"hsb",label:"HSB",unit:"clicks"},{key:"sag",label:"SAG",unit:"%"}];
function ModeToggle({mode,onChange}){
return(
<div style={{display:"flex",background:C.surface,borderRadius:8,padding:2,marginBottom:10}}>
{["psi","lbs"].map(m=>(
<button key={m} className="tap" onClick={()=>onChange(m)} style={{flex:1,border:"none",borderRadius:6,padding:"5px 0",background:mode===m?C.blue:"transparent",color:mode===m?"#fff":C.muted,fontSize:11,fontWeight:700}}>{m.toUpperCase()}</button>
))}
</div>
);
}
function SuspensionColumn({title,prefix,s,setField}){
const mode=s[prefix+"Mode"];
const fields=mode==="lbs"?COIL_FIELDS:SUSPENSION_FIELDS;
return(
<div style={{background:"white",border:`1px solid ${C.border}`,borderRadius:16,padding:"14px 10px",flex:1,minWidth:0}}>
<div style={{fontSize:14,fontWeight:700,color:C.text,textAlign:"center",marginBottom:8}}>{title}</div>
<ModeToggle mode={mode} onChange={m=>setField(prefix+"Mode",m)}/>
<div style={{display:"flex",flexDirection:"column",gap:8}}>
{fields.map(f=>{
const key=prefix+f.key.charAt(0).toUpperCase()+f.key.slice(1);
return <UnitField key={f.key} label={f.label} unit={f.unit} value={s[key]} onChange={v=>setField(key,v)}/>;
})}
</div>
</div>
);
}
function NotesField({label,value,onChange}){
return(
<div style={{marginBottom:14}}>
<div style={{fontSize:11,fontWeight:700,color:C.muted,marginBottom:6,letterSpacing:0.3,textTransform:"uppercase"}}>{label}</div>
<textarea value={value} onChange={e=>onChange(e.target.value)} rows={2} style={{width:"100%",border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 12px",fontSize:13,color:C.text,background:C.surface,boxSizing:"border-box",resize:"none"}}/>
</div>
);
}
function BikeSetupScreen({settings,onSave,onBack}){
const [s,setS]=useState(settings);
useEffect(()=>{setS(settings);},[settings]);
const setField=(key,val)=>setS(prev=>({...prev,[key]:val}));
const saveAndClose=async()=>{
onSave(s);
const{data:{user}}=await supabase.auth.getUser();
if(user){
const{error}=await supabase.from('profiles').update({bike_name:s.bikeName,rider_weight:s.riderWeight,tire_dry_front:s.tireDryFront,tire_dry_rear:s.tireDryRear,tire_wet_front:s.tireWetFront,tire_wet_rear:s.tireWetRear,shock_mode:s.shockMode,shock_psi:s.shockPsi,shock_spring_rate:s.shockSpringRate,shock_lsc:s.shockLsc,shock_hsc:s.shockHsc,shock_lsr:s.shockLsr,shock_hsr:s.shockHsr,shock_hsb:s.shockHsb,shock_tokens:s.shockTokens,shock_sag:s.shockSag,fork_mode:s.forkMode,fork_psi:s.forkPsi,fork_spring_rate:s.forkSpringRate,fork_lsc:s.forkLsc,fork_hsc:s.forkHsc,fork_lsr:s.forkLsr,fork_hsr:s.forkHsr,fork_hsb:s.forkHsb,fork_tokens:s.forkTokens,fork_sag:s.forkSag,bike_notes:s.bikeNotes,fork_notes:s.forkNotes,shock_notes:s.shockNotes}).eq('id',user.id);
if(error){alert("Couldn't save bike setup: "+error.message);return;}
}
onBack();
};
return(
<div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
<div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
<button className="tap" onClick={saveAndClose} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
<div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>Bike Setup</div>
</div>
<div style={{flex:1,overflowY:"auto",padding:"20px 16px 40px"}}>
<div style={{background:"white",border:`1px solid ${C.border}`,borderRadius:16,padding:"16px",marginBottom:16}}>
<img src="/bike-setup.jpeg" alt="Bike" style={{width:"100%",height:"auto",display:"block",margin:"0 auto 14px"}}/>
<input value={s.bikeName} onChange={e=>setField("bikeName",e.target.value)} placeholder="Name your bike" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"12px 14px",fontSize:16,fontWeight:700,color:C.text,background:C.surface,marginBottom:12,boxSizing:"border-box",textAlign:"center"}}/>
<div style={{marginBottom:14}}>
<UnitField label="Rider weight — with gear" unit="kg" value={s.riderWeight} onChange={v=>setField("riderWeight",v)}/>
</div>
<div style={{fontSize:10,fontWeight:700,color:C.mutedL,letterSpacing:0.6,textTransform:"uppercase",marginBottom:6}}>Dry</div>
<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:14}}>
<UnitField label="Tire — Rear" unit="psi" value={s.tireDryRear} onChange={v=>setField("tireDryRear",v)}/>
<UnitField label="Tire — Front" unit="psi" value={s.tireDryFront} onChange={v=>setField("tireDryFront",v)}/>
</div>
<div style={{fontSize:10,fontWeight:700,color:C.mutedL,letterSpacing:0.6,textTransform:"uppercase",marginBottom:6}}>Wet</div>
<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
<UnitField label="Tire — Rear" unit="psi" value={s.tireWetRear} onChange={v=>setField("tireWetRear",v)}/>
<UnitField label="Tire — Front" unit="psi" value={s.tireWetFront} onChange={v=>setField("tireWetFront",v)}/>
</div>
</div>
<div style={{display:"flex",gap:10,marginBottom:16}}>
<SuspensionColumn title="Shock" prefix="shock" s={s} setField={setField}/>
<SuspensionColumn title="Fork" prefix="fork" s={s} setField={setField}/>
</div>
<NotesField label="Bike notes" value={s.bikeNotes} onChange={v=>setField("bikeNotes",v)}/>
<NotesField label="Fork notes" value={s.forkNotes} onChange={v=>setField("forkNotes",v)}/>
<NotesField label="Shock notes" value={s.shockNotes} onChange={v=>setField("shockNotes",v)}/>
</div>
</div>
);
}

let ACTIVE_BIKE_ID=null;
const BIKE_KEYS=["riderWeight","tireDryFront","tireDryRear","tireWetFront","tireWetRear","shockMode","shockPsi","shockSpringRate","shockLsc","shockHsc","shockLsr","shockHsr","shockHsb","shockTokens","shockSag","forkMode","forkPsi","forkSpringRate","forkLsc","forkHsc","forkLsr","forkHsr","forkHsb","forkTokens","forkSag","bikeNotes","forkNotes","shockNotes"];
function pickBike(s){const o={};BIKE_KEYS.forEach(k=>{o[k]=s[k]??DEFAULT_SETTINGS[k]??"";});return o;}
function bikeSettings(b){return{...pickBike(DEFAULT_SETTINGS),...(b.setup||{}),bikeName:b.name||""};}
function profileBikeUpdate(s){return{bike_name:s.bikeName,rider_weight:s.riderWeight,tire_dry_front:s.tireDryFront,tire_dry_rear:s.tireDryRear,tire_wet_front:s.tireWetFront,tire_wet_rear:s.tireWetRear,shock_mode:s.shockMode,shock_psi:s.shockPsi,shock_spring_rate:s.shockSpringRate,shock_lsc:s.shockLsc,shock_hsc:s.shockHsc,shock_lsr:s.shockLsr,shock_hsr:s.shockHsr,shock_hsb:s.shockHsb,shock_tokens:s.shockTokens,shock_sag:s.shockSag,fork_mode:s.forkMode,fork_psi:s.forkPsi,fork_spring_rate:s.forkSpringRate,fork_lsc:s.forkLsc,fork_hsc:s.forkHsc,fork_lsr:s.forkLsr,fork_hsr:s.forkHsr,fork_hsb:s.forkHsb,fork_tokens:s.forkTokens,fork_sag:s.forkSag,bike_notes:s.bikeNotes,fork_notes:s.forkNotes,shock_notes:s.shockNotes};}

const BIKE_TYPES=[{val:"enduro",label:"Enduro"},{val:"dh",label:"DH"},{val:"ebike",label:"E-bike"}];
function BikeTypePicker({value,onChange}){
  return(
    <div style={{marginBottom:14}}>
      <div style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.8,marginBottom:6}}>BIKE TYPE</div>
      <div style={{display:"flex",gap:8}}>
        {BIKE_TYPES.map(t=>{const on=value===t.val;return(
          <button key={t.val} className="tap" onClick={()=>onChange(t.val)} style={{flex:1,padding:"11px 0",borderRadius:10,border:on?`1.5px solid ${C.blue}`:`1.5px solid ${C.border}`,background:on?`${C.blue}15`:C.surface,fontSize:13,fontWeight:on?700:500,color:on?C.blue:C.text}}>{t.label}</button>
        );})}
      </div>
      <div style={{fontSize:11,color:C.muted,marginTop:8,lineHeight:1.4}}>Runs on this bike count under {(BIKE_TYPES.find(t=>t.val===value)||BIKE_TYPES[0]).label} in your week on Profile.</div>
    </div>
  );
}
function BikeDetailsScreen({user,bike,isActive,settings,setSettings,onSaved,onBack}){
  const [s,setS]=useState(()=>bikeSettings(bike));
  const [bt,setBt]=useState(bike.bike_type||"enduro");
  const [saving,setSaving]=useState(false);
  const setField=(key,val)=>setS(prev=>({...prev,[key]:val}));
  const saveAndClose=async()=>{
    if(saving)return;
    setSaving(true);
    const name=(s.bikeName||"").trim()||"My bike";
    const{data,error}=await supabase.from('bikes').update({name,setup:pickBike(s),bike_type:bt}).eq('id',bike.id).select().single();
    if(error){setSaving(false);alert("Couldn't save bike: "+error.message);return;}
    if(isActive){
      const merged={...settings,...s,bikeName:name};
      const{error:e2}=await supabase.from('profiles').update(profileBikeUpdate(merged)).eq('id',user.id);
      if(e2){setSaving(false);alert("Couldn't save bike: "+e2.message);return;}
      setSettings(merged);
    }
    onSaved(data);
    setSaving(false);
    onBack();
  };
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={saveAndClose} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>Bike details</div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"20px 16px 40px"}}>
        <div style={{background:"white",border:`1px solid ${C.border}`,borderRadius:16,padding:"16px",marginBottom:16}}>
          <img src="/bike-setup.jpeg" alt="Bike" style={{width:"100%",height:"auto",display:"block",margin:"0 auto 14px"}}/>
          <input value={s.bikeName} onChange={e=>setField("bikeName",e.target.value)} placeholder="Name your bike" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"12px 14px",fontSize:16,fontWeight:700,color:C.text,background:C.surface,marginBottom:12,boxSizing:"border-box",textAlign:"center"}}/>
          <div style={{marginBottom:14}}>
            <BikeTypePicker value={bt} onChange={setBt}/>
            <UnitField label="Rider weight — with gear" unit="kg" value={s.riderWeight} onChange={v=>setField("riderWeight",v)}/>
          </div>
          <div style={{fontSize:10,fontWeight:700,color:C.mutedL,letterSpacing:0.6,textTransform:"uppercase",marginBottom:6}}>Dry</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:14}}>
            <UnitField label="Tire — Rear" unit="psi" value={s.tireDryRear} onChange={v=>setField("tireDryRear",v)}/>
            <UnitField label="Tire — Front" unit="psi" value={s.tireDryFront} onChange={v=>setField("tireDryFront",v)}/>
          </div>
          <div style={{fontSize:10,fontWeight:700,color:C.mutedL,letterSpacing:0.6,textTransform:"uppercase",marginBottom:6}}>Wet</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            <UnitField label="Tire — Rear" unit="psi" value={s.tireWetRear} onChange={v=>setField("tireWetRear",v)}/>
            <UnitField label="Tire — Front" unit="psi" value={s.tireWetFront} onChange={v=>setField("tireWetFront",v)}/>
          </div>
        </div>
        <div style={{display:"flex",gap:10,marginBottom:16}}>
          <SuspensionColumn title="Shock" prefix="shock" s={s} setField={setField}/>
          <SuspensionColumn title="Fork" prefix="fork" s={s} setField={setField}/>
        </div>
        <NotesField label="Bike notes" value={s.bikeNotes} onChange={v=>setField("bikeNotes",v)}/>
        <NotesField label="Fork notes" value={s.forkNotes} onChange={v=>setField("forkNotes",v)}/>
        <NotesField label="Shock notes" value={s.shockNotes} onChange={v=>setField("shockNotes",v)}/>
      </div>
    </div>
  );
}

function GarageScreen({user,settings,setSettings,bikes,setBikes,activeBikeId,setActiveBikeId,onBack}){
  const [detailId,setDetailId]=useState(null);
  const [counts,setCounts]=useState({});
  const [busy,setBusy]=useState(false);

  useEffect(()=>{
    if(!user)return;
    supabase.from('stage_times').select('stage_id,bike_id').eq('user_id',user.id).not('bike_id','is',null).then(({data})=>{
      const m={};
      (data||[]).forEach(t=>{(m[t.bike_id]=m[t.bike_id]||new Set()).add(t.stage_id);});
      const c={};
      Object.keys(m).forEach(k=>{c[k]=m[k].size;});
      setCounts(c);
    });
  },[user]);

  const chooseBike=async(b)=>{
    if(!user||busy)return;
    setBusy(true);
    const s={...settings,...bikeSettings(b)};
    const{error}=await supabase.from('profiles').update({active_bike_id:b.id,...profileBikeUpdate(s)}).eq('id',user.id);
    setBusy(false);
    if(error){alert("Couldn't switch bike: "+error.message);return;}
    setSettings(s);
    setActiveBikeId(b.id);
  };

  const addBike=async()=>{
    if(!user||busy)return;
    setBusy(true);
    const{data,error}=await supabase.from('bikes').insert({user_id:user.id,name:"New bike",setup:pickBike(DEFAULT_SETTINGS)}).select().single();
    setBusy(false);
    if(error){alert("Couldn't add bike: "+error.message);return;}
    setBikes(prev=>[...prev,data]);
    if(!activeBikeId)await chooseBike(data);
    setDetailId(data.id);
  };

  const detailBike=bikes.find(b=>b.id===detailId);
  if(detailBike)return(
    <BikeDetailsScreen
      key={detailBike.id}
      user={user}
      bike={detailBike}
      isActive={detailBike.id===activeBikeId}
      settings={settings}
      setSettings={setSettings}
      onSaved={nb=>setBikes(prev=>prev.map(x=>x.id===nb.id?nb:x))}
      onBack={()=>setDetailId(null)}
    />
  );

  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>Garage</div>
        <button className="tap newPill" onClick={addBike} style={{display:"flex",alignItems:"center",gap:6,background:"#fff",border:`1.5px solid ${C.blue}`,borderRadius:10,padding:"7px 12px",color:C.blue,fontSize:13,fontWeight:600}}><Icon.Plus size={17} color={C.blue}/>Add bike</button>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"18px 16px 40px"}}>
        <div style={{fontSize:13,color:C.muted,marginBottom:18}}>Your stage times save to the bike you are using.</div>
        {bikes.length===0&&<div style={{fontSize:13,color:C.mutedL}}>Add your first bike</div>}
        {bikes.map(b=>{
          const on=b.id===activeBikeId;
          const n=counts[b.id]||0;
          return(
            <div key={b.id} style={{padding:"12px 14px",background:on?"#EFF6FF":"#fff",border:on?`1.5px solid ${C.blue}`:`1px solid ${C.border}`,borderRadius:12,marginBottom:8}}>
              <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:12}}>
                <div style={{width:40,height:40,borderRadius:10,background:"rgba(37,99,235,0.07)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Bike size={22} color={C.blue}/></div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:14,fontWeight:600,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{b.name}</div>
                  <div style={{fontSize:12,color:C.muted,marginTop:2}}>{n} stage{n===1?"":"s"} ridden</div>
                </div>
                {on&&<div style={{padding:"4px 9px",borderRadius:999,background:`${C.green}1F`,color:C.green,fontSize:11,fontWeight:800}}>Riding</div>}
              </div>
              <div style={{display:"flex",gap:8}}>
                {on
                  ?<div style={{flex:1,background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,padding:10,textAlign:"center",fontSize:13,fontWeight:600,color:C.mutedL}}>Using this bike</div>
                  :<button className="tap" onClick={()=>chooseBike(b)} disabled={busy} style={{flex:1,background:"rgba(37,99,235,0.10)",border:`1.5px solid ${C.blue}`,borderRadius:10,padding:10,fontSize:13,fontWeight:700,color:C.text}}>Use bike</button>}
                <button className="tap" onClick={()=>setDetailId(b.id)} style={{flex:1,background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,padding:10,fontSize:13,fontWeight:600,color:C.text}}>Bike details</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TeamLinkIcon({size=20,color}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color||C.blue} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></svg>;
}
function teamRowSub(g){
  const n=g.memberCount;
  const base=`${n} member${n===1?"":"s"}`;
  if(n<3)return `${base} · needs 3 riders to enter the monthly contest`;
  return base;
}
function GroupRow({group,onPress}){
  return(
    <button className="tap" onClick={()=>onPress(group)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"12px 14px",border:`1px solid ${C.border}`,borderRadius:14,background:"white",textAlign:"left"}}>
      <div style={{width:40,height:40,borderRadius:12,background:"#EFF4FF",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><TeamLinkIcon size={20}/></div>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:15,fontWeight:600,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{group.name}</div>
        <div style={{fontSize:13,color:C.muted,marginTop:2}}>{teamRowSub(group)}</div>
      </div>
      <Icon.ChevronRight size={16} color={C.mutedL}/>
    </button>
  );
}
function GroupsScreen({user,onBack,onOpenGroup,h2h,onOpenH2h}){
  const [groups,setGroups]=useState(null);
  const [view,setView]=useState('list');
  const [newName,setNewName]=useState("");
  const [creating,setCreating]=useState(false);
  const [joinCode,setJoinCode]=useState("");
  const [joinPreview,setJoinPreview]=useState(null);
  const [joinError,setJoinError]=useState("");
  const [joining,setJoining]=useState(false);
  const [openT,setOpenT]=useState(false);
  const [openG,setOpenG]=useState(false);

  const loadGroupsOld=()=>{
    supabase.from('groups').select('id,name,code,created_by,group_members(count)').then(({data,error})=>{
      if(error){console.log(error);setGroups([]);return;}
      setGroups((data||[]).map(g=>({id:g.id,name:g.name,code:g.code,created_by:g.created_by,memberCount:g.group_members?.[0]?.count||0,runs:null,rank:null})));
    });
  };
  const loadGroups=()=>{
    supabase.rpc('my_teams').then(({data,error})=>{
      if(error||!Array.isArray(data)){loadGroupsOld();return;}
      setGroups(data.map(g=>({id:g.id,name:g.name,code:g.code,created_by:g.created_by,memberCount:g.member_count,runs:g.runs,rank:g.rank,teams:g.teams})));
    });
  };
  useEffect(()=>{loadGroups();},[]);

  const createGroup=async()=>{
    const trimmed=newName.trim();
    if(!trimmed)return;
    setCreating(true);
    const code=Math.random().toString(36).substring(2,8).toUpperCase();
    const{data,error}=await supabase.from('groups').insert({name:trimmed,code,created_by:user.id}).select().single();
    if(error){alert(error.message);setCreating(false);return;}
    const{error:memberError}=await supabase.from('group_members').insert({group_id:data.id,user_id:user.id});
    if(memberError){alert(memberError.message);setCreating(false);return;}
    setCreating(false);setNewName("");setView('list');loadGroups();
  };

  const lookupCode=async()=>{
    const code=joinCode.trim().toUpperCase();
    if(code.length!==6)return;
    setJoinError("");
    const{data,error}=await supabase.rpc('preview_group_by_code',{p_code:code});
    if(error||!data||data.length===0){setJoinError("No team found with that code");setJoinPreview(null);return;}
    setJoinPreview(data[0]);
  };

  const confirmJoin=async()=>{
    setJoining(true);
    const{error}=await supabase.rpc('join_group_by_code',{p_code:joinCode.trim().toUpperCase()});
    setJoining(false);
    if(error){alert(error.message);return;}
    setJoinCode("");setJoinPreview(null);setView('list');loadGroups();
  };

  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={()=>view==='list'?onBack():setView('list')} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>{view==='list'?'':view==='create'?'New Team':'Join Team'}</div>
        {view==='list'&&<button className="tap newPill" onClick={()=>setView('create')} style={{display:"flex",alignItems:"center",gap:6,background:"#fff",border:`1.5px solid ${C.blue}`,borderRadius:12,padding:"9px 16px",color:C.blue,fontSize:15,fontWeight:700}}><Icon.Plus size={16} color={C.blue}/>New</button>}
      </div>
      <div style={{flex:1,overflowY:"auto"}}>
        {false&&view==='list'&&onOpenH2h&&(
          <button className="tap" onClick={onOpenH2h} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"14px 16px",borderBottom:`1px solid ${C.border}`,background:"white",textAlign:"left"}}>
            <ChallengeIcon type="h2h" size={40}/>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:14,fontWeight:600,color:C.text}}>Challenges</div>
              <div style={{fontSize:12,color:C.muted,marginTop:2}}>{h2h&&(h2h.requests||h2h.active)?`${h2h.requests} request${h2h.requests===1?"":"s"} · ${h2h.active} active`:"Head to head and group rides"}</div>
            </div>
            {h2h&&h2h.requests>0&&<div style={{minWidth:20,height:20,padding:"0 6px",borderRadius:10,background:C.blue,color:"#fff",fontSize:11,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center"}}>{h2h.requests}</div>}
            <Icon.ChevronRight size={16} color={C.mutedL}/>
          </button>
        )}
        {view==='list'&&(groups===null?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:(
          <div style={{padding:"16px 16px 0",display:"flex",flexDirection:"column",gap:14}}>
            <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:20,overflow:"hidden",flexShrink:0}}>
              <button className="tap" onClick={()=>setOpenT(o=>!o)} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:"18px 16px",background:"none",border:"none",textAlign:"left"}}>
                <div style={{width:52,height:52,borderRadius:16,background:"#EFF6FF",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><TeamLinkIcon size={26}/></div>
                <div style={{flex:1,minWidth:0}}><div style={{fontSize:20,fontWeight:800,letterSpacing:-0.3,color:C.text}}>Teams</div><div style={{fontSize:13,color:C.muted,marginTop:3}}>{groups.length===0?"No teams yet":`${groups.length} team${groups.length===1?"":"s"}`}</div></div>
                <div style={{display:"flex",transform:openT?"rotate(180deg)":"none",transition:"transform 0.2s"}}><Icon.ChevronDown size={20} color={C.muted}/></div>
              </button>
              {openT&&<div style={{padding:"0 12px 12px",display:"flex",flexDirection:"column",gap:8}}>
                {groups.length===0?<div style={{background:"#fff",border:`1px dashed ${C.border}`,borderRadius:14,padding:16,textAlign:"center",fontSize:13,color:C.muted,lineHeight:1.4}}>No teams yet. Tap New to create one, or join with a code.</div>:groups.map(g=><GroupRow key={g.id} group={g} onPress={onOpenGroup}/>)}
              </div>}
            </div>
            <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:20,overflow:"hidden",flexShrink:0}}>
              <button className="tap" onClick={()=>setOpenG(o=>!o)} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:"18px 16px",background:"none",border:"none",textAlign:"left"}}>
                <div style={{width:52,height:52,borderRadius:16,background:"#EFF6FF",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Users size={26} color={C.blue}/></div>
                <div style={{flex:1,minWidth:0}}><div style={{fontSize:20,fontWeight:800,letterSpacing:-0.3,color:C.text}}>Groups</div><div style={{fontSize:13,color:C.muted,marginTop:3}}>None yet</div></div>
                <div style={{display:"flex",transform:openG?"rotate(180deg)":"none",transition:"transform 0.2s"}}><Icon.ChevronDown size={20} color={C.muted}/></div>
              </button>
              {openG&&<div style={{padding:"0 12px 12px"}}>
                <div style={{background:"#fff",border:`1px dashed ${C.border}`,borderRadius:14,padding:16,textAlign:"center",fontSize:13,color:C.muted,lineHeight:1.4}}>Groups for chilled riding crews are coming soon.</div>
              </div>}
            </div>
          </div>
        ))}
        {view==='list'&&(
          <div style={{padding:"16px"}}>
            <button className="tap" onClick={()=>setView('join')} style={{width:"100%",background:C.surface,border:`1px dashed ${C.border}`,borderRadius:10,padding:12,fontSize:13,color:C.muted,fontWeight:500}}>Have a code? Join a team</button>
          </div>
        )}
        {view==='create'&&(
          <div style={{padding:"20px 16px"}}>
            <input value={newName} onChange={e=>setNewName(e.target.value)} placeholder="Team name e.g. Sunday Grinders" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"13px 14px",fontSize:15,color:C.text,background:C.surface,marginBottom:16,boxSizing:"border-box"}}/>
            <button className="tap" onClick={createGroup} disabled={!newName.trim()||creating} style={{width:"100%",background:newName.trim()?C.blue:C.surface,border:"none",borderRadius:12,padding:15,color:newName.trim()?"#fff":C.muted,fontSize:15,fontWeight:700}}>{creating?"Creating…":"Create Team"}</button>
          </div>
        )}
        {view==='join'&&(
          <div style={{padding:"20px 16px"}}>
            <div style={{fontSize:13,color:C.muted,marginBottom:12}}>Enter the 6-character code your mate shared</div>
            <input value={joinCode} onChange={e=>{setJoinCode(e.target.value.toUpperCase());setJoinPreview(null);setJoinError("");}} placeholder="ABC123" maxLength={6} style={{width:"100%",border:`1.5px solid ${joinCode.length===6?C.blue:C.border}`,borderRadius:12,padding:"18px",fontSize:28,fontWeight:800,color:C.blue,textAlign:"center",letterSpacing:6,background:C.surface,marginBottom:14,boxSizing:"border-box"}}/>
            {joinError&&<div style={{fontSize:13,color:C.red,textAlign:"center",marginBottom:14}}>{joinError}</div>}
            {!joinPreview?(
              <button className="tap" onClick={lookupCode} disabled={joinCode.length!==6} style={{width:"100%",background:joinCode.length===6?C.blue:C.surface,border:"none",borderRadius:12,padding:15,color:joinCode.length===6?"#fff":C.muted,fontSize:15,fontWeight:700}}>Find Team</button>
            ):(
              <>
                <div style={{background:C.surface,borderRadius:12,padding:"14px",border:`1px solid ${C.border}`,marginBottom:14,textAlign:"center"}}>
                  <div style={{fontSize:15,fontWeight:700,color:C.text}}>{joinPreview.name}</div>
                  <div style={{fontSize:12,color:C.muted,marginTop:2}}>{joinPreview.member_count} member{joinPreview.member_count===1?"":"s"}</div>
                </div>
                <button className="tap" onClick={confirmJoin} disabled={joining} style={{width:"100%",background:C.blue,border:"none",borderRadius:12,padding:15,color:"#fff",fontSize:15,fontWeight:700}}>{joining?"Joining…":"Join Team"}</button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}


const CAL_MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const CAL_DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const calHM=d=>d.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"});
function calNextLabel(next){
  if(!next)return "Plan a ride";
  const d=new Date(next.starts_at);
  return `${CAL_DAYS[d.getDay()]} ${d.getDate()} ${CAL_MONTHS[d.getMonth()].slice(0,3)} · ${calHM(d)}`;
}
function TeamCalendarScreen({group,user,stages,onBack}){
  const [rides,setRides]=useState(null);
  const [err,setErr]=useState(null);
  const [view,setView]=useState(()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),1);});
  const [plan,setPlan]=useState(false);
  const load=()=>{
    supabase.rpc("team_rides",{p_group_id:group.id}).then(({data,error})=>{
      if(error||!data){setErr(error?error.message:"No data came back");return;}
      setErr(null);setRides(data);
    });
  };
  useEffect(()=>{load();},[group.id]);
  const rsvp=(r,status)=>{
    const next=r.mine===status?null:status;
    setRides(rs=>rs.map(x=>x.id!==r.id?x:{...x,mine:next,cant:x.cant+(next==="no"?1:0)-(x.mine==="no"?1:0),going:next==="going"?[...x.going.filter(g=>g.user_id!==user.id),{user_id:user.id,name:null,avatar_url:null}]:x.going.filter(g=>g.user_id!==user.id)}));
    supabase.rpc("team_ride_rsvp",{p_ride_id:r.id,p_status:next}).then(({error})=>{if(error)alert(error.message);load();});
  };
  const cancel=r=>{
    if(!window.confirm("Cancel this ride?"))return;
    supabase.rpc("team_ride_delete",{p_ride_id:r.id}).then(({error})=>{if(error)alert(error.message);load();});
  };
  const y=view.getFullYear(),mo=view.getMonth();
  const first=(new Date(y,mo,1).getDay()+6)%7;
  const dim=new Date(y,mo+1,0).getDate();
  const byDay={};
  (rides||[]).forEach(r=>{const d=new Date(r.starts_at);if(d.getFullYear()===y&&d.getMonth()===mo){(byDay[d.getDate()]=byDay[d.getDate()]||[]).push(r);}});
  const upcoming=(rides||[]).filter(r=>new Date(r.starts_at).getTime()>=Date.now()-3*3600*1000);
  const chev=(pts)=><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points={pts}/></svg>;
  const small=p=><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{p}</svg>;
  const cells=[];
  for(let i=0;i<first;i++)cells.push(<div key={"b"+i}/>);
  for(let d=1;d<=dim;d++){
    const rs=byDay[d]||[];
    const has=rs.length>0,mine=rs.some(r=>r.mine==="going");
    cells.push(
      <div key={d} style={{height:38,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:has?700:500,color:has?C.text:C.muted}}>
        <div style={{width:30,height:30,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",background:mine?C.blue:"transparent",color:mine?"#fff":"inherit"}}>{d}</div>
        {has&&!mine&&<div style={{width:5,height:5,borderRadius:"50%",background:C.blue,marginTop:-3}}/>}
      </div>
    );
  }
  const card=r=>{
    const d=new Date(r.starts_at);
    const g=r.mine==="going",no=r.mine==="no";
    const going=r.going||[];
    const st=r.stages||[];
    const canCancel=r.created_by===user.id||group.created_by===user.id;
    const hasPin=r.place_lat!=null&&r.place_lng!=null;
    return(
      <div key={r.id} style={{border:g?`1.5px solid ${C.blue}`:`1px solid ${C.border}`,borderRadius:14,padding:"13px 14px",marginBottom:10}}>
        <div style={{display:"flex",gap:12,alignItems:"center"}}>
          <div style={{width:46,borderRadius:10,background:`${C.blue}12`,textAlign:"center",padding:"6px 0",flexShrink:0}}>
            <div style={{fontSize:10,fontWeight:800,color:C.blue,letterSpacing:0.5}}>{CAL_MONTHS[d.getMonth()].slice(0,3).toUpperCase()}</div>
            <div style={{fontSize:20,fontWeight:800,lineHeight:1.1,color:C.text}}>{d.getDate()}</div>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:15,fontWeight:700,color:C.text}}>{r.title}</div>
            <div style={{fontSize:12,color:C.muted,marginTop:3,display:"flex",alignItems:"center",gap:5}}>{small(<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>)}{CAL_DAYS[d.getDay()]} · {calHM(d)}</div>
            {(r.place||hasPin)&&(hasPin
              ?<a href={`https://www.google.com/maps/search/?api=1&query=${r.place_lat},${r.place_lng}`} target="_blank" rel="noopener noreferrer" style={{fontSize:12,color:C.blue,marginTop:2,display:"flex",alignItems:"center",gap:5,textDecoration:"none",fontWeight:600}}>{small(<><path d="M12 21.5s-6.5-5.6-6.5-10.8a6.5 6.5 0 0113 0c0 5.2-6.5 10.8-6.5 10.8z"/><circle cx="12" cy="10.5" r="2.4"/></>)}{r.place||"Pinned location"}</a>
              :<div style={{fontSize:12,color:C.muted,marginTop:2,display:"flex",alignItems:"center",gap:5}}>{small(<><path d="M12 21.5s-6.5-5.6-6.5-10.8a6.5 6.5 0 0113 0c0 5.2-6.5 10.8-6.5 10.8z"/><circle cx="12" cy="10.5" r="2.4"/></>)}{r.place}</div>)}
            {st.length>0&&<div style={{fontSize:12,color:C.muted,marginTop:2,display:"flex",alignItems:"center",gap:5,minWidth:0}}><Icon.Lightning size={12} color={C.muted}/><span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{st.map(s=>s.name).join(" · ")}</span></div>}
          </div>
        </div>
        {r.note&&<div style={{fontSize:12,color:C.muted,marginTop:10,lineHeight:1.4,whiteSpace:"pre-wrap"}}>{r.note}</div>}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:12,gap:8}}>
          <div style={{display:"flex",alignItems:"center",minWidth:0}}>
            {going.slice(0,4).map((m,i)=><div key={m.user_id} style={{marginLeft:i?-8:0,borderRadius:"50%",boxShadow:"0 0 0 2px #fff"}}><Avatar size={26} url={m.avatar_url}/></div>)}
            <span style={{fontSize:12,color:C.muted,marginLeft:going.length?8:0,whiteSpace:"nowrap"}}>{going.length?`${going.length} going`:"Nobody yet"}</span>
          </div>
          <div style={{display:"flex",gap:8,flexShrink:0}}>
            <button className="tap" onClick={()=>rsvp(r,"no")} style={{border:`1px solid ${C.border}`,background:no?C.text:"#fff",color:no?"#fff":C.muted,borderRadius:999,padding:"6px 12px",fontSize:12,fontWeight:700}}>Can't go</button>
            <button className="tap" onClick={()=>rsvp(r,"going")} style={{border:g?"none":`1.5px solid ${C.blue}`,background:g?C.green:"#fff",color:g?"#fff":C.blue,borderRadius:999,padding:"6px 13px",fontSize:12,fontWeight:700}}>{g?"Going ✓":"Going"}</button>
          </div>
        </div>
        {canCancel&&<button className="tap" onClick={()=>cancel(r)} style={{marginTop:10,background:"none",border:"none",padding:0,fontSize:12,color:C.muted}}>Cancel ride</button>}
      </div>
    );
  };
  return(
    <div style={{position:"relative",height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>Calendar</div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 100px"}}>
        {err?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Could not load the calendar. {String(err)}</div>
        :!rides?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>
        :(<>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
            <div style={{fontSize:16,fontWeight:800,color:C.text}}>{CAL_MONTHS[mo]} {y}</div>
            <div style={{display:"flex",gap:6}}>
              <button className="tap" onClick={()=>setView(new Date(y,mo-1,1))} style={{width:30,height:30,border:`1px solid ${C.border}`,borderRadius:8,background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",padding:0}}>{chev("15 18 9 12 15 6")}</button>
              <button className="tap" onClick={()=>setView(new Date(y,mo+1,1))} style={{width:30,height:30,border:`1px solid ${C.border}`,borderRadius:8,background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",padding:0}}>{chev("9 18 15 12 9 6")}</button>
            </div>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",textAlign:"center",fontSize:11,fontWeight:600,color:C.mutedL,marginBottom:2}}>{["M","T","W","T","F","S","S"].map((x,i)=><div key={i}>{x}</div>)}</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",textAlign:"center",marginBottom:20}}>{cells}</div>
          <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Upcoming</div>
          {upcoming.length===0
            ?<div style={{padding:"28px 20px",textAlign:"center",color:C.muted}}>
               <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={C.mutedL} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
               <div style={{fontSize:15,fontWeight:500,marginTop:12,marginBottom:4,color:C.text}}>No rides planned</div>
               <div style={{fontSize:13,color:C.mutedL}}>Tap Plan a ride to get the team out</div>
             </div>
            :upcoming.map(card)}
        </>)}
      </div>
      <div style={{position:"absolute",left:0,right:0,bottom:0,padding:"12px 16px 24px",background:"linear-gradient(rgba(255,255,255,0),#fff 35%)"}}>
        <button className="tap" onClick={()=>setPlan(true)} style={{width:"100%",background:C.blue,border:"none",borderRadius:14,padding:15,color:"#fff",fontSize:15,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}><Icon.Plus size={18} color="#fff"/>Plan a ride</button>
      </div>
      {plan&&<PlanRideSheet group={group} stages={stages} onClose={()=>setPlan(false)} onPosted={()=>{setPlan(false);load();}}/>}
    </div>
  );
}
function MyCalendarCard({user,stages}){
  const [items,setItems]=useState(null);
  const [teams,setTeams]=useState([]);
  const [view,setView]=useState(()=>{const n=new Date();return new Date(n.getFullYear(),n.getMonth(),1);});
  const [open,setOpen]=useState(false);
  const [selDay,setSelDay]=useState(null);
  const [plan,setPlan]=useState(false);
  const load=async()=>{
    try{
      const [tm,mine]=await Promise.all([supabase.rpc("my_teams"),supabase.from("my_rides").select("*")]);
      const ts=Array.isArray(tm.data)?tm.data:[];
      setTeams(ts.map(g=>({id:g.id,name:g.name})));
      const lists=await Promise.all(ts.map(g=>supabase.rpc("team_rides",{p_group_id:g.id}).then(r=>({g,rides:Array.isArray(r.data)?r.data:[]}))));
      const map={};
      lists.forEach(({g,rides})=>rides.forEach(r=>{
        if(r.mine==="no")return;
        if(r.mine!=="going"&&r.created_by!==user.id)return;
        const k=`${r.created_by}|${r.starts_at}|${r.title}`;
        const it=map[k]||(map[k]={key:k,kind:"team",title:r.title,starts_at:r.starts_at,place:r.place,place_lat:r.place_lat,place_lng:r.place_lng,note:r.note,stages:r.stages||[],tags:[],ids:[],created:r.created_by===user.id});
        it.tags.push(g.name);it.ids.push(r.id);
      }));
      const arr=Object.values(map);
      (mine.data||[]).forEach(r=>arr.push({key:"me|"+r.id,kind:"me",id:r.id,title:r.title,starts_at:r.starts_at,place:r.place,place_lat:r.place_lat,place_lng:r.place_lng,note:r.note,stages:r.stages||[],tags:[],ids:[],created:true}));
      arr.sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at));
      setItems(arr);
    }catch(e){console.log(e);setItems([]);}
  };
  useEffect(()=>{load();},[]);
  const HR=3600000;
  const future=(items||[]).filter(x=>new Date(x.starts_at).getTime()>=Date.now()-3*HR);
  const clashOf=it=>{
    const t=new Date(it.starts_at).getTime();
    if(t<Date.now()-3*HR)return null;
    return future.find(x=>x!==it&&Math.abs(new Date(x.starts_at).getTime()-t)<2*HR)||null;
  };
  const cancelIt=it=>{
    if(it.kind==="me"){
      if(!window.confirm("Delete this ride?"))return;
      supabase.from("my_rides").delete().eq("id",it.id).then(()=>load());
    }else if(it.created){
      if(!window.confirm("Cancel this ride for everyone?"))return;
      Promise.all(it.ids.map(id=>supabase.rpc("team_ride_delete",{p_ride_id:id}))).then(()=>load());
    }else{
      Promise.all(it.ids.map(id=>supabase.rpc("team_ride_rsvp",{p_ride_id:id,p_status:"no"}))).then(()=>load());
    }
  };
  const y=view.getFullYear(),mo=view.getMonth();
  const now=new Date();
  const isNowMonth=now.getFullYear()===y&&now.getMonth()===mo;
  const first=(new Date(y,mo,1).getDay()+6)%7;
  const dim=new Date(y,mo+1,0).getDate();
  const inMonth=(items||[]).filter(it=>{const d=new Date(it.starts_at);return d.getFullYear()===y&&d.getMonth()===mo;});
  const byDay={};
  inMonth.forEach(it=>{const d=new Date(it.starts_at).getDate();(byDay[d]=byDay[d]||[]).push(it);});
  const shown=selDay?(byDay[selDay]||[]):inMonth;
  const n=shown.length;
  const title=selDay?`${n} event${n===1?"":"s"} on ${CAL_DAYS[new Date(y,mo,selDay).getDay()]} ${selDay} ${CAL_MONTHS[mo].slice(0,3)}`:`${n} event${n===1?"":"s"}`;
  const sub=selDay?"Tap the day again to see the whole month":inMonth.length?`${isNowMonth?"This month":CAL_MONTHS[mo]} · tap to see them all`:`Nothing planned ${isNowMonth?"this month":"in "+CAL_MONTHS[mo]}`;
  const svg=(p,c,s,w)=><svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={w||2} strokeLinecap="round" strokeLinejoin="round">{p}</svg>;
  const linkP=<><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/></>;
  const meP=<><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0116 0"/></>;
  const warnC="#D97706";
  const cells=[];
  for(let i=0;i<first;i++)cells.push(<div key={"b"+i}/>);
  for(let d=1;d<=dim;d++){
    const rs=byDay[d]||[];
    const has=rs.length>0,cl=rs.some(r=>clashOf(r));
    const today=isNowMonth&&d===now.getDate();
    const sel=selDay===d;
    cells.push(
      <button key={d} className="tap" onClick={()=>{setSelDay(sel?null:d);if(has)setOpen(true);}} style={{height:38,display:"flex",alignItems:"center",justifyContent:"center",background:"none",border:"none",padding:0,fontSize:13,fontWeight:has?700:500,color:has?C.text:C.muted}}>
        <div style={{width:30,height:30,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",background:has?(cl?warnC:C.blue):"transparent",color:has?"#fff":"inherit",boxShadow:today?(has?`0 0 0 2px #fff inset,0 0 0 2px ${C.text}`:`0 0 0 2px ${C.text} inset`):"none",outline:sel?`2px solid ${C.blue}`:"none",outlineOffset:2}}>{d}</div>
      </button>
    );
  }
  const nav=(dir,pts)=><button className="tap" onClick={()=>{setView(new Date(y,mo+dir,1));setSelDay(null);}} style={{width:30,height:30,border:`1px solid ${C.border}`,borderRadius:8,background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",padding:0}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.text} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points={pts}/></svg></button>;
  const card=it=>{
    const d=new Date(it.starts_at);
    const cl=clashOf(it);
    const hasPin=it.place_lat!=null&&it.place_lng!=null;
    const st=it.stages||[];
    return(
      <div key={it.key} style={{background:"#fff",border:`1px solid ${cl?"#F3D8A8":C.border}`,borderRadius:14,padding:"12px 13px"}}>
        <div style={{display:"flex",gap:12,alignItems:"center"}}>
          <div style={{width:46,borderRadius:10,background:`${C.blue}12`,textAlign:"center",padding:"6px 0",flexShrink:0}}>
            <div style={{fontSize:10,fontWeight:800,color:C.blue,letterSpacing:0.5}}>{CAL_MONTHS[d.getMonth()].slice(0,3).toUpperCase()}</div>
            <div style={{fontSize:20,fontWeight:800,lineHeight:1.1,color:C.text}}>{d.getDate()}</div>
          </div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:15,fontWeight:700,color:C.text}}>{it.title}</div>
            <div style={{fontSize:12,color:C.muted,marginTop:3,display:"flex",alignItems:"center",gap:5}}>{svg(<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,C.muted,12)}{CAL_DAYS[d.getDay()]} · {calHM(d)}</div>
            {(it.place||hasPin)&&(hasPin
              ?<a href={`https://www.google.com/maps/search/?api=1&query=${it.place_lat},${it.place_lng}`} target="_blank" rel="noopener noreferrer" style={{fontSize:12,color:C.blue,marginTop:2,display:"flex",alignItems:"center",gap:5,textDecoration:"none",fontWeight:600}}>{svg(<><path d="M12 21.5s-6.5-5.6-6.5-10.8a6.5 6.5 0 0113 0c0 5.2-6.5 10.8-6.5 10.8z"/><circle cx="12" cy="10.5" r="2.4"/></>,C.blue,12)}{it.place||"Pinned location"}</a>
              :<div style={{fontSize:12,color:C.muted,marginTop:2,display:"flex",alignItems:"center",gap:5}}>{svg(<><path d="M12 21.5s-6.5-5.6-6.5-10.8a6.5 6.5 0 0113 0c0 5.2-6.5 10.8-6.5 10.8z"/><circle cx="12" cy="10.5" r="2.4"/></>,C.muted,12)}{it.place}</div>)}
            {st.length>0&&<div style={{fontSize:12,color:C.muted,marginTop:2,display:"flex",alignItems:"center",gap:5,minWidth:0}}><Icon.Lightning size={12} color={C.muted}/><span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{st.map(s=>s.name).join(" · ")}</span></div>}
          </div>
        </div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:11,gap:8}}>
          <div style={{display:"flex",flexWrap:"wrap",gap:6,minWidth:0}}>
            {it.kind==="me"
              ?<span style={{display:"inline-flex",alignItems:"center",gap:5,borderRadius:999,padding:"3px 9px",fontSize:11,fontWeight:700,background:"#F0F0F0",color:C.muted}}>{svg(meP,C.muted,11)}Just me</span>
              :it.tags.map(t=><span key={t} style={{display:"inline-flex",alignItems:"center",gap:5,borderRadius:999,padding:"3px 9px",fontSize:11,fontWeight:700,background:`${C.blue}12`,color:C.blue}}>{svg(linkP,C.blue,11)}{t}</span>)}
          </div>
          <span style={{fontSize:11,fontWeight:700,color:it.created?C.muted:C.green,flexShrink:0}}>{it.created?"Created by you":"Going ✓"}</span>
        </div>
        {cl&&<div style={{display:"flex",gap:7,alignItems:"flex-start",background:"#FFF7E8",border:"1px solid #F3D8A8",borderRadius:10,padding:"8px 10px",marginTop:9,fontSize:12,color:"#92400E",lineHeight:1.35}}>{svg(<><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18.2v.1"/></>,warnC,14)}<span>Clashes with <b>{cl.title}</b>, {calHM(new Date(cl.starts_at))}</span></div>}
        <button className="tap" onClick={()=>cancelIt(it)} style={{marginTop:10,background:"none",border:"none",padding:0,fontSize:12,color:C.muted}}>{it.kind==="me"?"Delete":it.created?"Cancel ride":"Can't go"}</button>
      </div>
    );
  };
  return(
    <div style={{padding:"26px 16px 0"}}>
      <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:8}}>My calendar</div>
      <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:14}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
          <div style={{fontSize:16,fontWeight:800,color:C.text}}>{CAL_MONTHS[mo]} {y}</div>
          <button className="tap" onClick={()=>setPlan(true)} style={{display:"flex",alignItems:"center",gap:7,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,padding:"7px 14px",color:C.text,fontSize:14,fontWeight:700,boxShadow:"0 2px 8px rgba(0,0,0,0.06)"}}><Icon.Plus size={17} color={C.blue}/>Ride</button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",textAlign:"center",fontSize:11,fontWeight:600,color:C.mutedL,marginBottom:2}}>{["M","T","W","T","F","S","S"].map((x,i)=><div key={i}>{x}</div>)}</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",textAlign:"center"}}>{cells}</div>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:8}}>{nav(-1,"15 18 9 12 15 6")}{nav(1,"9 18 15 12 9 6")}</div>
        <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,overflow:"hidden",marginTop:14}}>
          <button className="tap" onClick={()=>setOpen(o=>!o)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:14,background:"none",border:"none",textAlign:"left"}}>
            <div style={{width:40,height:40,borderRadius:12,background:`${C.blue}12`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{svg(<><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></>,C.blue,20,1.8)}</div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:16,fontWeight:800,color:C.text}}>{items?title:"Loading…"}</div>
              <div style={{fontSize:12,color:C.muted,marginTop:2}}>{items?sub:""}</div>
            </div>
            <span style={{display:"flex",transform:open?"rotate(180deg)":"none",transition:"transform .2s"}}>{svg(<polyline points="6 9 12 15 18 9"/>,C.muted,20)}</span>
          </button>
          {open&&items&&(
            <div style={{padding:"0 12px 12px",display:"flex",flexDirection:"column",gap:8}}>
              {shown.length===0
                ?<div style={{background:"#fff",border:"1px dashed #D0D0D0",borderRadius:14,padding:16,textAlign:"center",fontSize:13,color:C.muted,lineHeight:1.4}}>Nothing here yet. Tap Ride to plan one.</div>
                :shown.map(card)}
            </div>
          )}
        </div>
      </div>
      {plan&&<PlanRideSheet teams={teams} existing={future} stages={stages||[]} onClose={()=>setPlan(false)} onPosted={()=>{setPlan(false);setOpen(true);load();}}/>}
    </div>
  );
}
function PlanRideSheet({group,teams,existing,stages,onClose,onPosted}){
  const pad=n=>String(n).padStart(2,"0");
  const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const [title,setTitle]=useState("");
  const [date,setDate]=useState(()=>{const d=new Date();d.setDate(d.getDate()+((6-d.getDay()+7)%7||7));return ymd(d);});
  const [time,setTime]=useState("10:00");
  const [place,setPlace]=useState("");
  const [lat,setLat]=useState(null);
  const [lng,setLng]=useState(null);
  const [locBusy,setLocBusy]=useState(false);
  const [pickedIds,setPickedIds]=useState([]);
  const [picking,setPicking]=useState(false);
  const [q,setQ]=useState("");
  const [note,setNote]=useState("");
  const [busy,setBusy]=useState(false);
  const [err,setErr]=useState("");
  const picked=pickedIds.map(id=>stages.find(s=>s.id===id)).filter(Boolean);
  const [picks,setPicks]=useState([]);
  const whenT=new Date(`${date}T${time}`).getTime();
  const clash=!group?(existing||[]).find(x=>Math.abs(new Date(x.starts_at).getTime()-whenT)<2*3600000):null;
  const dd=new Date(date+"T12:00:00");
  const dateLabel=isNaN(dd.getTime())?"Pick a date":`${CAL_DAYS[dd.getDay()]} ${dd.getDate()} ${CAL_MONTHS[dd.getMonth()].slice(0,3)}`;
  const dcol=s=>(DIFFICULTIES.find(d=>d.val===(s.difficulty||"blue"))||DIFFICULTIES[0]).color;
  const tog=id=>setPickedIds(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id]);
  const here=()=>{
    if(!navigator.geolocation){setErr("Location is not available on this device");return;}
    setLocBusy(true);setErr("");
    navigator.geolocation.getCurrentPosition(p=>{setLat(p.coords.latitude);setLng(p.coords.longitude);setLocBusy(false);setPlace(v=>v.trim()?v:"Pinned location");},()=>{setLocBusy(false);setErr("Could not get your location");},{enableHighAccuracy:true,timeout:10000});
  };
  const post=()=>{
    if(!title.trim()||busy)return;
    const when=new Date(`${date}T${time}`);
    if(isNaN(when.getTime())){setErr("Pick a date and time");return;}
    setBusy(true);setErr("");
    if(!group){
      const sp=picked.map(s=>({id:s.id,name:s.name,difficulty:s.difficulty||"blue"}));
      const base={p_title:title.trim(),p_starts_at:when.toISOString(),p_place:place.trim()||null,p_lat:lat,p_lng:lng,p_note:note.trim()||null,p_stages:sp};
      const jobs=picks.length===0
        ?[supabase.from("my_rides").insert({title:title.trim(),starts_at:when.toISOString(),place:place.trim()||null,place_lat:lat,place_lng:lng,note:note.trim()||null,stages:sp})]
        :picks.map(gid=>supabase.rpc("team_ride_create",{...base,p_group_id:gid}));
      Promise.all(jobs).then(rs=>{setBusy(false);const bad=rs.find(r=>r&&r.error);if(bad){setErr(bad.error.message);return;}onPosted(null);});
      return;
    }
    supabase.rpc("team_ride_create",{p_group_id:group.id,p_title:title.trim(),p_starts_at:when.toISOString(),p_place:place.trim()||null,p_lat:lat,p_lng:lng,p_note:note.trim()||null,p_stages:picked.map(s=>({id:s.id,name:s.name,difficulty:s.difficulty||"blue"}))}).then(({data,error})=>{
      setBusy(false);
      if(error){setErr(error.message);return;}
      onPosted(data);
    });
  };
  const lab=t=><div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:7}}>{t}</div>;
  const fld={width:"100%",border:`1px solid ${C.border}`,borderRadius:12,padding:"13px 14px",fontSize:16,outline:"none",background:"#fff",color:C.text,fontFamily:"inherit"};
  const hdr=(t,back)=>(
    <div style={{padding:"16px 16px 12px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
      <button className="tap" onClick={back} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
      <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>{t}</div>
    </div>
  );
  const svg=(p,c,s)=><svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{p}</svg>;
  const shell={position:group?"absolute":"fixed",inset:0,zIndex:group?60:200,background:"#fff",display:"flex",flexDirection:"column"};
  if(picking){
    const list=stages.filter(s=>!q.trim()||s.name.toLowerCase().includes(q.trim().toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));
    return(
      <div className="slide-up" style={shell}>
        {hdr("Add stages",()=>setPicking(false))}
        <div style={{padding:"12px 16px 4px"}}><div style={{display:"flex",alignItems:"center",gap:10,background:C.surface,borderRadius:12,padding:"11px 14px"}}><Icon.Search size={18} color={C.mutedL}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search your stages" style={{flex:1,minWidth:0,border:"none",background:"none",outline:"none",fontSize:16,color:C.text,fontFamily:"inherit"}}/></div></div>
        <div style={{flex:1,overflowY:"auto"}}>
          {list.length===0&&<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>No stages found</div>}
          {list.map(s=>{const on=pickedIds.includes(s.id);return(
            <button key={s.id} className="tap" onClick={()=>tog(s.id)} style={{width:"100%",background:"none",border:"none",borderBottom:`1px solid ${C.border}`,padding:"13px 16px",display:"flex",alignItems:"center",gap:12,textAlign:"left"}}>
              <DifficultyDiamond color={dcol(s)} size={16}/>
              <div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:600,color:C.text}}>{s.name}</div><div style={{fontSize:12,color:C.muted,marginTop:1}}>{formatDist(stageLengthM(s))}</div></div>
              <div style={{width:24,height:24,borderRadius:"50%",background:on?C.blue:"#fff",border:on?"none":`1.5px solid ${C.mutedL}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{on&&<Icon.Check size={14} color="#fff"/>}</div>
            </button>
          );})}
        </div>
        <div style={{padding:"12px 16px 24px",borderTop:`1px solid ${C.border}`,background:"#fff"}}><button className="tap" onClick={()=>setPicking(false)} style={{width:"100%",background:C.blue,border:"none",borderRadius:14,padding:15,color:"#fff",fontSize:15,fontWeight:700}}>Done · {pickedIds.length} selected</button></div>
      </div>
    );
  }
  return(
    <div className="slide-up" style={shell}>
      <style>{`.rfld:focus{border-color:${C.blue}!important}`}</style>
      {hdr("Plan a ride",onClose)}
      <div style={{flex:1,overflowY:"auto",padding:"18px 16px 28px"}}>
        <div style={{marginBottom:18}}>{lab("Ride name")}<input className="rfld" value={title} onChange={e=>setTitle(e.target.value)} maxLength={80} placeholder="e.g. Saturday laps" style={fld}/></div>
        <div style={{marginBottom:18}}>{lab("Date and time")}
          <div style={{display:"flex",gap:10}}>
            <label style={{position:"relative",flex:1.25,display:"flex",alignItems:"center",gap:10,border:`1px solid ${C.border}`,borderRadius:12,padding:"13px 14px",fontSize:15,fontWeight:600,color:C.text}}>{svg(<><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></>,C.blue,19)}{dateLabel}<input type="date" value={date} min={ymd(new Date())} onChange={e=>e.target.value&&setDate(e.target.value)} style={{position:"absolute",inset:0,width:"100%",height:"100%",opacity:0,fontSize:16}}/></label>
            <label style={{position:"relative",flex:1,display:"flex",alignItems:"center",gap:10,border:`1px solid ${C.border}`,borderRadius:12,padding:"13px 14px",fontSize:15,fontWeight:600,color:C.text}}>{svg(<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,C.blue,19)}{time}<input type="time" value={time} onChange={e=>e.target.value&&setTime(e.target.value)} style={{position:"absolute",inset:0,width:"100%",height:"100%",opacity:0,fontSize:16}}/></label>
          </div>
        </div>
        {clash&&<div style={{display:"flex",gap:8,alignItems:"flex-start",background:"#FFF7E8",border:"1px solid #F3D8A8",borderRadius:10,padding:"9px 11px",marginTop:-6,marginBottom:18,fontSize:12,color:"#92400E",lineHeight:1.35}}><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0,marginTop:1}}><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18.2v.1"/></svg><span>You already have <b>{clash.title}</b> at {calHM(new Date(clash.starts_at))} around then.</span></div>}
        <div style={{marginBottom:18}}>{lab("Meeting place")}
          <div style={{position:"relative"}}><span style={{position:"absolute",left:14,top:"50%",transform:"translateY(-50%)",display:"flex"}}>{svg(<><path d="M12 21.5s-6.5-5.6-6.5-10.8a6.5 6.5 0 0113 0c0 5.2-6.5 10.8-6.5 10.8z"/><circle cx="12" cy="10.5" r="2.4"/></>,C.muted,18)}</span><input className="rfld" value={place} onChange={e=>setPlace(e.target.value)} maxLength={120} placeholder="Car park, cafe, trail head" style={{...fld,paddingLeft:42}}/></div>
          {lat==null
            ?<button className="tap" onClick={here} style={{background:"none",border:"none",color:C.blue,fontSize:13,fontWeight:600,padding:"8px 2px 0"}}>{locBusy?"Finding you…":"Use my current location"}</button>
            :<div style={{display:"flex",alignItems:"center",gap:12,padding:"8px 2px 0"}}><span style={{fontSize:13,fontWeight:600,color:C.green}}>✓ Location pinned</span><button className="tap" onClick={()=>{setLat(null);setLng(null);}} style={{background:"none",border:"none",color:C.muted,fontSize:13,padding:0}}>Remove</button></div>}
        </div>
        {!group&&(
          <div style={{marginBottom:18}}>{lab("Who can see it · pick as many as you like")}
            <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
              {[
                {id:"me",label:"Just me",on:picks.length===0,press:()=>setPicks([])},
                ...((teams||[]).length>1?[{id:"all",label:"All my teams",on:picks.length===teams.length,press:()=>setPicks(picks.length===teams.length?[]:teams.map(t=>t.id))}]:[]),
                ...(teams||[]).map(t=>({id:"t"+t.id,label:t.name,on:picks.includes(t.id),tick:true,press:()=>setPicks(p=>p.includes(t.id)?p.filter(x=>x!==t.id):[...p,t.id])})),
              ].map(c=>(
                <button key={c.id} className="tap" onClick={c.press} style={{border:`1px solid ${c.on?C.blue:C.border}`,background:c.on?`${C.blue}14`:"#fff",color:c.on?C.blue:C.muted,borderRadius:999,padding:"8px 13px",fontSize:13,fontWeight:600}}>{c.label}{c.on&&c.tick?" ✓":""}</button>
              ))}
            </div>
          </div>
        )}
        <div style={{marginBottom:18}}>{lab("Stages to ride · optional")}
          <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
            {picked.map(s=>(
              <div key={s.id} style={{display:"flex",alignItems:"center",gap:7,border:`1px solid ${C.border}`,borderRadius:999,padding:"7px 8px 7px 11px",fontSize:13,fontWeight:600,color:C.text}}>
                <DifficultyDiamond color={dcol(s)} size={13}/>{s.name}
                <button className="tap" onClick={()=>tog(s.id)} style={{background:"none",border:"none",padding:0,display:"flex"}}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={C.mutedL} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
              </div>
            ))}
            <button className="tap" onClick={()=>setPicking(true)} style={{display:"flex",alignItems:"center",gap:6,border:`1.5px dashed ${C.mutedL}`,background:"#fff",borderRadius:999,padding:"7px 13px",fontSize:13,fontWeight:600,color:C.muted}}><Icon.Plus size={15} color={C.muted}/>Add stages</button>
          </div>
        </div>
        <div style={{marginBottom:22}}>{lab("Note · optional")}<textarea className="rfld" value={note} onChange={e=>setNote(e.target.value)} maxLength={500} rows={3} placeholder="Anything to bring?" style={{...fld,resize:"none",lineHeight:1.4}}/></div>
        <button className="tap" onClick={post} style={{width:"100%",background:C.blue,border:"none",borderRadius:14,padding:16,color:"#fff",fontSize:15,fontWeight:700,opacity:title.trim()&&!busy?1:0.4}}>{busy?"Posting…":group?"Post to team":picks.length===0?"Add to my calendar":picks.length===(teams||[]).length?"Post to all":`Post to ${picks.length} team${picks.length>1?"s":""}`}</button>
        {err&&<div style={{fontSize:12,color:C.red,textAlign:"center",marginTop:10}}>{err}</div>}
        <div style={{fontSize:12,color:C.muted,textAlign:"center",marginTop:10,lineHeight:1.4}}>{group?<>Goes on the team calendar. You're marked as going.<br/>Everyone else taps Going or Can't go.</>:picks.length===0?"Only you will see this ride.":"Everyone in the teams you picked will see it. It goes on your calendar too."}</div>
      </div>
    </div>
  );
}
function trophyOrd(n){const s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);}
function trophySub(m){
  if(!m)return "Monthly league";
  const p=[];
  if(m.gold)p.push(`${m.gold} gold`);
  if(m.silver)p.push(`${m.silver} silver`);
  if(m.bronze)p.push(`${m.bronze} bronze`);
  return p.length?p.slice(0,2).join(" · "):"Monthly league";
}
function TeamTrophiesScreen({group,user,onBack}){
  const [d,setD]=useState(null);
  const [err,setErr]=useState(null);
  useEffect(()=>{
    supabase.rpc("team_trophies",{p_group_id:group.id}).then(({data,error})=>{
      if(error||!data){setErr(error?error.message:"No data came back");return;}
      setD(data);
    });
  },[group.id]);
  const label=t=><div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>{t}</div>;
  const medal=(pos,n,big)=>{
    const m=TROPHY_MEDAL[pos],has=n>0,sz=big?52:44;
    return(
      <div key={pos} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",paddingTop:big?0:6}}>
        <div style={{width:sz,height:sz,borderRadius:"50%",border:has?`2.5px solid ${m.col}`:`1.5px dashed ${C.mutedL}`,background:has?m.bg:"#fff",display:"flex",alignItems:"center",justifyContent:"center"}}><TrophyCrown size={big?24:20} color={has?m.col:C.mutedL}/></div>
        <div style={{display:"flex",alignItems:"baseline",gap:5,marginTop:7}}>
          <span style={{fontSize:big?18:16,fontWeight:800,color:has?C.text:C.mutedL,lineHeight:1}}>{n}</span>
          <span style={{fontSize:10,fontWeight:600,color:has?C.muted:C.mutedL}}>{m.name}</span>
        </div>
      </div>
    );
  };
  const monthName=s=>{const dt=new Date(s+"T12:00:00");const nm=CAL_MONTHS[dt.getMonth()];return dt.getFullYear()===new Date().getFullYear()?nm:`${nm} ${dt.getFullYear()}`;};
  const thisMonth=CAL_MONTHS[new Date().getMonth()];
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>Team trophies</div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 28px"}}>
        {err?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Could not load the trophies. {String(err)}</div>
        :!d?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>
        :(<>
          <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:"18px 10px 16px",display:"flex",alignItems:"flex-end",marginBottom:22}}>
            {medal(2,d.medals.silver)}{medal(1,d.medals.gold,true)}{medal(3,d.medals.bronze)}
          </div>
          {label(`Most stage runs · ${thisMonth}`)}
          <div style={{fontSize:12,color:C.muted,margin:"-4px 0 10px"}}>Every timed stage run counts. Resets on the 1st. Teams need 3 riders to enter.</div>
          <div style={{border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden",marginBottom:22}}>
            {d.table.length===0&&<div style={{padding:"18px 14px",textAlign:"center",color:C.muted,fontSize:13}}>No teams in the league yet</div>}
            {d.table.map((t,i)=>(
              <div key={t.id} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 14px",borderTop:i?`1px solid ${C.border}`:"none",background:t.you?`${C.blue}0F`:"transparent"}}>
                <div style={{width:22,fontSize:14,fontWeight:800,color:t.runs>0&&t.rank<=3?C.text:C.muted,textAlign:"center"}}>{t.runs>0?t.rank:"–"}</div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:14,fontWeight:t.you?800:600,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.name}{t.you&&<span style={{color:C.blue,fontWeight:700}}> · you</span>}</div>
                  <div style={{fontSize:12,color:C.muted,marginTop:1}}>{t.riders} riders</div>
                </div>
                <div style={{fontSize:15,fontWeight:800,color:C.text}}>{t.runs}</div>
              </div>
            ))}
            {!d.table.some(t=>t.you)&&<div style={{padding:"12px 14px",textAlign:"center",background:C.surface,borderTop:d.table.length?`1px solid ${C.border}`:"none",color:C.muted,fontSize:12}}>{group.name} needs 3 riders to enter the league</div>}
          </div>
          {label("Past months")}
          <div style={{border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}>
            {d.past.length===0&&<div style={{padding:"18px 14px",textAlign:"center",color:C.muted,fontSize:13}}>No finished months yet. Your first result lands on the 1st.</div>}
            {d.past.map((p,i)=>(
              <div key={p.month} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",borderTop:i?`1px solid ${C.border}`:"none"}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:14,fontWeight:600,color:C.text}}>{monthName(p.month)}</div>
                  <div style={{fontSize:12,color:C.muted,marginTop:1}}>{trophyOrd(p.place)} · {p.runs} runs</div>
                </div>
                {p.place<=3&&<TrophyDot pos={p.place}/>}
              </div>
            ))}
          </div>
        </>)}
      </div>
    </div>
  );
}
function ChatStageCard({m,stages,onToggle,onView}){
  const st=m.stage||{};
  const full=(stages||[]).find(s=>String(s.id)===String(st.id));
  const col=(DIFFICULTIES.find(d=>d.val===(st.difficulty||"blue"))||DIFFICULTIES[0]).color;
  const len=full?formatDist(stageLengthM(full)):null;
  const best=st.best;
  return(
    <div style={{display:"inline-block",textAlign:"left",background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,padding:"10px 12px",minWidth:220,maxWidth:"100%"}}>
      <div onClick={onToggle}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <DifficultyDiamond color={col} size={14}/>
          <div style={{fontSize:14,fontWeight:700,color:C.text,flex:1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{st.name||"Stage"}</div>
          <Icon.Lightning size={15} color={C.blue}/>
        </div>
        {len&&<div style={{fontSize:12,color:C.muted,marginTop:4}}>{len}</div>}
        <div style={{fontSize:12,color:C.muted,marginTop:2}}>{best?`Fastest: ${best.name||"Rider"} ${formatTime(best.time_ms)}`:"No times yet"}</div>
      </div>
      <div style={{marginTop:8,borderTop:`1px solid ${C.border}`,paddingTop:8}}>
        <button className="tap" onClick={onView} style={{background:"none",border:"none",padding:0,fontSize:13,fontWeight:700,color:C.blue,fontFamily:"inherit"}}>View stage ›</button>
      </div>
    </div>
  );
}
function ChatRideCard({m,onToggle,onRsvp}){
  const r=m.ride;
  if(!r)return <div onClick={onToggle} style={{display:"inline-block",textAlign:"left",background:C.surface,borderRadius:12,padding:"10px 12px",fontSize:13,color:C.muted}}>This ride was cancelled</div>;
  const d=new Date(r.starts_at);
  const past=d.getTime()<Date.now();
  const going=r.mine==="going";
  const n=Number(r.going)||0;
  return(
    <div style={{display:"inline-block",textAlign:"left",background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,padding:"10px 12px",minWidth:230,maxWidth:"100%"}}>
      <div onClick={onToggle} style={{display:"flex",alignItems:"center",gap:10}}>
        <div style={{width:36,flexShrink:0,borderRadius:8,background:"#EFF4FF",textAlign:"center",padding:"4px 0"}}>
          <div style={{fontSize:9,fontWeight:800,color:C.blue,letterSpacing:0.5}}>{CAL_MONTHS[d.getMonth()].slice(0,3).toUpperCase()}</div>
          <div style={{fontSize:16,fontWeight:800,color:C.text,lineHeight:1.1}}>{d.getDate()}</div>
        </div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:14,fontWeight:700,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.title}</div>
          <div style={{fontSize:12,color:C.muted,marginTop:1}}>{CAL_DAYS[d.getDay()]} · {calHM(d)}{r.place?` · ${r.place}`:""}</div>
        </div>
      </div>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginTop:9,borderTop:`1px solid ${C.border}`,paddingTop:9}}>
        <div style={{fontSize:12,color:C.muted}}>{n} going</div>
        {!past&&<button className="tap" onClick={onRsvp} style={{border:going?"none":`1.5px solid ${C.blue}`,background:going?C.green:"#fff",color:going?"#fff":C.blue,borderRadius:999,padding:"5px 13px",fontSize:12,fontWeight:700,fontFamily:"inherit"}}>{going?"Going ✓":"I'm in"}</button>}
      </div>
    </div>
  );
}
function ChatStagePicker({user,stages,onClose,onPick}){
  const [ids,setIds]=useState(null);
  const [q,setQ]=useState("");
  useEffect(()=>{
    let dead=false;
    supabase.from("stage_times").select("stage_id").eq("user_id",user.id).limit(3000).then(({data,error})=>{
      if(dead)return;
      setIds(new Set(error||!data?[]:data.map(r=>String(r.stage_id))));
    });
    return()=>{dead=true;};
  },[user.id]);
  const dcol=s=>(DIFFICULTIES.find(d=>d.val===(s.difficulty||"blue"))||DIFFICULTIES[0]).color;
  const list=ids?stages
    .filter(s=>(s.privacy||"public")!=="private"&&(s.created_by===user.id||ids.has(String(s.id))))
    .filter(s=>!q.trim()||s.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a,b)=>a.name.localeCompare(b.name)):[];
  return(
    <div className="slide-up" style={{position:"absolute",inset:0,zIndex:60,background:"#fff",display:"flex",flexDirection:"column"}}>
      <div style={{padding:"16px 16px 12px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onClose} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>Share a stage</div>
      </div>
      <div style={{padding:"12px 16px 4px"}}><div style={{display:"flex",alignItems:"center",gap:10,background:C.surface,borderRadius:12,padding:"11px 14px"}}><Icon.Search size={18} color={C.mutedL}/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search your stages" style={{flex:1,minWidth:0,border:"none",background:"none",outline:"none",fontSize:16,color:C.text,fontFamily:"inherit"}}/></div></div>
      <div style={{flex:1,overflowY:"auto"}}>
        {!ids&&<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>}
        {ids&&list.length===0&&<div style={{padding:"40px 24px",textAlign:"center",color:C.muted,fontSize:13,lineHeight:1.4}}>{q.trim()?"No stages found":"Ride or make a public stage and it will show up here."}</div>}
        {list.map(s=>(
          <button key={s.id} className="tap" onClick={()=>onPick(s)} style={{width:"100%",background:"none",border:"none",borderBottom:`1px solid ${C.border}`,padding:"13px 16px",display:"flex",alignItems:"center",gap:12,textAlign:"left"}}>
            <DifficultyDiamond color={dcol(s)} size={16}/>
            <div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:600,color:C.text}}>{s.name}</div><div style={{fontSize:12,color:C.muted,marginTop:1}}>{formatDist(stageLengthM(s))}</div></div>
            <Icon.Lightning size={18} color={C.mutedL}/>
          </button>
        ))}
      </div>
    </div>
  );
}

function chatDayLabel(iso){
  const d=new Date(iso),n=new Date(),y=new Date();
  y.setDate(n.getDate()-1);
  const k=x=>x.getFullYear()*10000+x.getMonth()*100+x.getDate();
  if(k(d)===k(n))return "Today";
  if(k(d)===k(y))return "Yesterday";
  return `${CAL_DAYS[d.getDay()]} ${d.getDate()} ${CAL_MONTHS[d.getMonth()].slice(0,3)}`;
}
function chatSub(n){return n>0?`${n} new message${n===1?"":"s"}`:"Say something";}
function TeamChatScreen({group,user,stages,onBack,onViewStage}){
  const [plusOpen,setPlusOpen]=useState(false);
  const [sharing,setSharing]=useState(false);
  const [planning,setPlanning]=useState(false);
  const [msgs,setMsgs]=useState(null);
  const [err,setErr]=useState(null);
  const [text,setText]=useState("");
  const [sending,setSending]=useState(false);
  const [openId,setOpenId]=useState(null);
  const lastId=useRef(0);
  const busy=useRef(false);
  const box=useRef(null);
  const stick=useRef(true);
  const fetchMsgs=async initial=>{
    if(busy.current)return;
    busy.current=true;
    try{
      const {data,error}=await supabase.rpc("team_chat",{p_group_id:group.id,p_after:initial?null:(lastId.current||null)});
      if(error||!data){if(initial)setErr(error?error.message:"No data came back");return;}
      if(initial)setMsgs(data);
      else if(data.length)setMsgs(m=>{const have=new Set((m||[]).map(x=>x.id));return [...(m||[]),...data.filter(x=>!have.has(x.id))];});
      if(data.length)lastId.current=Math.max(lastId.current,data[data.length-1].id);
    }catch(e){if(initial)setErr(String(e&&e.message||e));}
    finally{busy.current=false;}
  };
  useEffect(()=>{
    fetchMsgs(true);
    const t=setInterval(()=>{if(!document.hidden)fetchMsgs(false);},3000);
    const vis=()=>{if(!document.hidden)fetchMsgs(false);};
    document.addEventListener("visibilitychange",vis);
    return()=>{clearInterval(t);document.removeEventListener("visibilitychange",vis);};
  },[group.id]);
  useEffect(()=>{const el=box.current;if(el&&stick.current)el.scrollTop=el.scrollHeight;},[msgs]);
  const send=()=>{
    const t=text.trim();
    if(!t||sending)return;
    setSending(true);
    supabase.rpc("team_chat_send",{p_group_id:group.id,p_body:t}).then(({error})=>{
      setSending(false);
      if(error){alert(error.message);return;}
      setText("");stick.current=true;fetchMsgs(false);
    });
  };
  const del=m=>{
    if(!window.confirm("Delete this message?"))return;
    setMsgs(l=>l.filter(x=>x.id!==m.id));setOpenId(null);
    supabase.rpc("team_chat_delete",{p_message_id:m.id}).then(({error})=>{if(error)alert(error.message);});
  };
  const report=m=>{
    if(!window.confirm("Report this message to Rivl?"))return;
    setOpenId(null);
    supabase.rpc("team_chat_report",{p_message_id:m.id,p_reason:null}).then(({error})=>{alert(error?error.message:"Reported. Thanks.");});
  };
  const sendKind=args=>{
    stick.current=true;
    supabase.rpc("team_chat_send",{p_group_id:group.id,...args}).then(({error})=>{
      if(error){alert(error.message);return;}
      fetchMsgs(false);
    });
  };
  const shareStage=s=>{setSharing(false);sendKind({p_stage_id:String(s.id)});};
  const postedRide=id=>{setPlanning(false);if(id)sendKind({p_ride_id:id});};
  const rsvp=m=>{
    const r=m.ride;if(!r)return;
    const was=r.mine,next=was==="going"?null:"going",delta=next==="going"?1:-1;
    const bump=(mine,d)=>setMsgs(l=>(l||[]).map(x=>x.id===m.id&&x.ride?{...x,ride:{...x.ride,mine,going:Math.max(0,Number(x.ride.going||0)+d)}}:x));
    bump(next,delta);
    supabase.rpc("team_ride_rsvp",{p_ride_id:r.id,p_status:next}).then(({error})=>{
      if(error){alert(error.message);bump(was,-delta);}
    });
  };
  const list=msgs||[];
  const rows=[];
  let lastDay="";
  list.forEach((m,i)=>{
    const day=chatDayLabel(m.created_at);
    if(day!==lastDay){rows.push(<div key={"d"+m.id} style={{textAlign:"center",fontSize:11,fontWeight:600,color:C.muted,margin:"4px 0 12px"}}>{day}</div>);lastDay=day;}
    const mine=m.user_id===user.id;
    const prev=list[i-1],next=list[i+1];
    const near=(a,b)=>a&&b&&a.user_id===b.user_id&&chatDayLabel(a.created_at)===chatDayLabel(b.created_at)&&Math.abs(new Date(b.created_at)-new Date(a.created_at))<5*60000;
    const first=!near(prev,m),last=!near(m,next);
    const open=openId===m.id;
    const canDelete=mine||group.created_by===user.id;
    const bubble=m.kind==="stage"?<ChatStageCard m={m} stages={stages} onToggle={()=>setOpenId(open?null:m.id)} onView={()=>onViewStage&&onViewStage(m.stage&&m.stage.id)}/>:m.kind==="ride"?<ChatRideCard m={m} onToggle={()=>setOpenId(open?null:m.id)} onRsvp={()=>rsvp(m)}/>:(
      <div onClick={()=>setOpenId(open?null:m.id)} style={{display:"inline-block",textAlign:"left",background:mine?C.blue:C.surface,color:mine?"#fff":C.text,borderRadius:mine?"16px 16px 4px 16px":"16px 16px 16px 4px",padding:"9px 13px",fontSize:14,lineHeight:1.35,whiteSpace:"pre-wrap",wordBreak:"break-word"}}>{m.body}</div>
    );
    const actions=open&&(
      <div style={{display:"flex",alignItems:"center",gap:12,margin:"4px 4px 0",justifyContent:mine?"flex-end":"flex-start",fontSize:11,color:C.muted}}>
        <span>{calHM(new Date(m.created_at))}</span>
        {canDelete&&<button className="tap" onClick={()=>del(m)} style={{background:"none",border:"none",padding:0,fontSize:11,fontWeight:600,color:C.red}}>Delete</button>}
        {!mine&&<button className="tap" onClick={()=>report(m)} style={{background:"none",border:"none",padding:0,fontSize:11,fontWeight:600,color:C.muted}}>Report</button>}
      </div>
    );
    rows.push(mine?(
      <div key={m.id} style={{display:"flex",justifyContent:"flex-end",marginBottom:last?10:3}}>
        <div style={{maxWidth:"78%",textAlign:"right"}}>{bubble}{actions}</div>
      </div>
    ):(
      <div key={m.id} style={{display:"flex",gap:8,alignItems:"flex-end",marginBottom:last?10:3}}>
        <div style={{width:28,flexShrink:0}}>{last&&<Avatar size={28} url={m.avatar_url}/>}</div>
        <div style={{maxWidth:"78%"}}>
          {first&&<div style={{fontSize:11,color:C.muted,margin:"0 0 3px 4px",fontWeight:600}}>{m.name||"Rider"}</div>}
          {bubble}{actions}
        </div>
      </div>
    ));
  });
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:19,fontWeight:700,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{group.name}</div>
          <div style={{fontSize:12,color:C.muted}}>Team chat</div>
        </div>
      </div>
      <div ref={box} onScroll={e=>{const el=e.currentTarget;stick.current=el.scrollHeight-el.scrollTop-el.clientHeight<80;}} style={{flex:1,overflowY:"auto",padding:"14px 14px 10px"}}>
        {err?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Could not load the chat. {String(err)}</div>
        :!msgs?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>
        :list.length===0?(
          <div style={{padding:"60px 20px",textAlign:"center",color:C.muted}}>
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke={C.mutedL} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
            <div style={{fontSize:15,fontWeight:500,marginTop:12,marginBottom:4,color:C.text}}>No messages yet</div>
            <div style={{fontSize:13,color:C.mutedL}}>Say hello to the team</div>
          </div>
        ):rows}
      </div>
      {planning&&<PlanRideSheet group={group} stages={stages||[]} onClose={()=>setPlanning(false)} onPosted={postedRide}/>}
      {sharing&&<ChatStagePicker user={user} stages={stages||[]} onClose={()=>setSharing(false)} onPick={shareStage}/>}
      <div style={{position:"relative",borderTop:`1px solid ${C.border}`,padding:"10px 12px calc(env(safe-area-inset-bottom, 0px) + 12px)",display:"flex",alignItems:"center",gap:10,background:"#fff",flexShrink:0}}>
        {plusOpen&&(
          <>
            <div onClick={()=>setPlusOpen(false)} style={{position:"fixed",inset:0,background:"rgba(26,26,26,0.25)",zIndex:20,animation:"fadeIn .15s"}}/>
            <div style={{position:"absolute",left:12,right:12,bottom:"calc(100% + 8px)",zIndex:21,background:"#fff",borderRadius:16,boxShadow:"0 8px 30px rgba(0,0,0,0.18)",overflow:"hidden"}}>
              {[{k:"stage",t:"Share a stage",s:"Pick one you have ridden or made",go:()=>{setPlusOpen(false);setSharing(true);}},{k:"ride",t:"Plan a ride",s:"Date, time and meeting place",go:()=>{setPlusOpen(false);setPlanning(true);}}].map((r,i)=>(
                <button key={r.k} className="tap" onClick={r.go} style={{width:"100%",background:"none",border:"none",...(i?{borderTop:`1px solid ${C.border}`}:{}),padding:"13px 14px",display:"flex",alignItems:"center",gap:12,textAlign:"left",fontFamily:"inherit"}}>
                  <div style={{width:36,height:36,borderRadius:10,background:"#EFF4FF",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                    {r.k==="stage"?<Icon.Lightning size={19} color={C.blue}/>:<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>}
                  </div>
                  <div><div style={{fontSize:14,fontWeight:700,color:C.text}}>{r.t}</div><div style={{fontSize:12,color:C.muted,marginTop:1}}>{r.s}</div></div>
                </button>
              ))}
            </div>
          </>
        )}
        <button className="tap" onMouseDown={e=>e.preventDefault()} onClick={()=>setPlusOpen(o=>!o)} style={{width:38,height:38,borderRadius:"50%",background:plusOpen?C.text:C.surface,border:"none",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Plus size={19} color={plusOpen?"#fff":C.text}/></button>
        <input value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();send();}}} onBlur={()=>window.scrollTo(0,0)} maxLength={1000} enterKeyHint="send" placeholder="Message team" style={{flex:1,minWidth:0,background:C.surface,border:"none",borderRadius:20,padding:"10px 14px",fontSize:16,color:C.text,outline:"none",fontFamily:"inherit"}}/>
        <button onMouseDown={e=>e.preventDefault()} onClick={send} style={{width:38,height:38,borderRadius:"50%",background:C.blue,border:"none",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,opacity:text.trim()&&!sending?1:0.45}}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg></button>
      </div>
    </div>
  );
}
// ── Team invite links: rivl.uk/?join=CODE ──
const INVITE_KEY="gate_invite";
function inviteRead(){
  try{
    const u=new URL(window.location.href);
    const p=u.searchParams.get("join");
    if(p){
      u.searchParams.delete("join");
      window.history.replaceState(null,"",u.pathname+u.search+u.hash);
      if(/^[A-Za-z0-9]{6}$/.test(p))localStorage.setItem(INVITE_KEY,JSON.stringify({c:p.toUpperCase(),t:Date.now()}));
    }
    const v=JSON.parse(localStorage.getItem(INVITE_KEY)||"null");
    if(v&&v.c&&Date.now()-v.t<7*86400000)return v.c;
    localStorage.removeItem(INVITE_KEY);
  }catch(e){}
  return null;
}
function inviteClear(){try{localStorage.removeItem(INVITE_KEY);}catch(e){}}
function InviteToast({msg,onDone}){
  useEffect(()=>{const t=setTimeout(onDone,3200);return()=>clearTimeout(t);},[msg]);
  return(
    <div style={{position:"fixed",left:16,right:16,top:"calc(env(safe-area-inset-top, 0px) + 70px)",zIndex:400,background:C.text,color:"#fff",borderRadius:14,padding:"13px 14px",display:"flex",alignItems:"center",gap:10,boxShadow:"0 8px 28px rgba(0,0,0,0.25)",animation:"gateToast .35s cubic-bezier(.32,.72,0,1)"}}>
      <style>{"@keyframes gateToast{from{transform:translateY(-120%);opacity:0}to{transform:translateY(0);opacity:1}}"}</style>
      <div style={{width:22,height:22,borderRadius:"50%",background:C.green,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Check size={13} color="#fff"/></div>
      <div style={{fontSize:14,fontWeight:600}}>{msg}</div>
    </div>
  );
}
function TeamInviteSheet({code,onClose,onOpenTeam}){
  const [st,setSt]=useState("loading");
  const [info,setInfo]=useState(null);
  const [busy,setBusy]=useState(false);
  const [msg,setMsg]=useState("");
  const load=()=>{
    setSt("loading");
    supabase.rpc("team_invite_preview",{p_code:code}).then(({data,error})=>{
      if(error){setSt("err");return;}
      if(!data){setSt("bad");return;}
      if(data.joined&&data.group){onOpenTeam(data.group,`You're already in ${data.name}`);return;}
      setInfo(data);setSt("ready");
    });
  };
  useEffect(()=>{load();},[code]);
  const join=()=>{
    if(busy)return;
    setBusy(true);setMsg("");
    supabase.rpc("join_group_by_code",{p_code:code}).then(({error})=>{
      if(error){setBusy(false);setMsg(error.message);return;}
      supabase.rpc("team_invite_preview",{p_code:code}).then(({data})=>{
        setBusy(false);
        if(data&&data.group)onOpenTeam(data.group,`You joined ${data.name}`);
        else onClose();
      });
    });
  };
  if(st==="loading")return null;
  const n=info?info.member_count:0;
  return(
    <>
      <div onClick={onClose} style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.3)",zIndex:300,animation:"fadeIn .2s"}}/>
      <div className="slide-up" style={{position:"absolute",left:0,right:0,bottom:0,zIndex:301,background:"#fff",borderRadius:"16px 16px 0 0",padding:"0 20px max(34px, env(safe-area-inset-bottom, 0px))",boxShadow:"0 -8px 30px rgba(0,0,0,0.12)"}}>
        <div style={{display:"flex",justifyContent:"center",padding:"10px 0 14px"}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div>
        {st==="ready"?(
          <>
            <div style={{display:"inline-block",background:"#EFF4FF",color:C.blue,fontSize:11,fontWeight:800,letterSpacing:0.6,padding:"5px 10px",borderRadius:999}}>TEAM INVITE</div>
            <div style={{fontSize:26,fontWeight:800,color:C.text,marginTop:12,letterSpacing:-0.3}}>Join {info.name}?</div>
            <div style={{display:"flex",alignItems:"center",gap:12,margin:"16px 0 8px"}}>
              <div style={{display:"flex"}}>{(info.members||[]).slice(0,4).map((m,i)=><div key={i} style={{marginLeft:i?-10:0,border:"2px solid #fff",borderRadius:"50%",display:"flex"}}><Avatar size={44} url={m.avatar_url}/></div>)}</div>
              <div style={{flex:1,fontSize:14,color:C.muted,lineHeight:1.35}}>{n} rider{n===1?"":"s"} so far. Your stage runs count towards the team's monthly total.</div>
            </div>
            <div style={{margin:"14px 0 18px",borderTop:`1px solid ${C.border}`}}/>
            <button className="tap" onClick={join} style={{width:"100%",background:C.blue,border:"none",borderRadius:14,padding:16,color:"#fff",fontSize:15,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",minHeight:52,fontFamily:"inherit"}}>
              {busy?<span style={{width:18,height:18,border:"2.5px solid rgba(255,255,255,0.4)",borderTopColor:"#fff",borderRadius:"50%",display:"inline-block",animation:"gateSpin .7s linear infinite"}}/>:"Join team"}
            </button>
            {msg&&<div style={{fontSize:12,color:C.red,textAlign:"center",marginTop:10}}>{msg}</div>}
            <button className="tap" onClick={onClose} style={{width:"100%",background:"none",border:"none",padding:"14px 0 0",color:C.muted,fontSize:14,fontWeight:600,fontFamily:"inherit"}}>Not now</button>
          </>
        ):(
          <>
            <div style={{width:48,height:48,borderRadius:14,background:C.surface,display:"flex",alignItems:"center",justifyContent:"center"}}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 007.07 0l3-3a5 5 0 00-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 00-7.07 0l-3 3a5 5 0 007.07 7.07l1.5-1.5"/></svg></div>
            <div style={{fontSize:24,fontWeight:800,color:C.text,marginTop:14,letterSpacing:-0.3}}>{st==="bad"?"This invite isn't valid":"Couldn't open this invite"}</div>
            <div style={{fontSize:14,color:C.muted,marginTop:6,lineHeight:1.4}}>{st==="bad"?"The link may be wrong, or the team no longer exists. Ask for a fresh link, or type the 6-letter code under Teams.":"Check your connection and try again."}</div>
            <button className="tap" onClick={st==="bad"?onClose:load} style={{width:"100%",background:C.blue,border:"none",borderRadius:14,padding:16,color:"#fff",fontSize:15,fontWeight:700,marginTop:22,fontFamily:"inherit"}}>{st==="bad"?"Got it":"Try again"}</button>
            {st==="err"&&<button className="tap" onClick={onClose} style={{width:"100%",background:"none",border:"none",padding:"14px 0 0",color:C.muted,fontSize:14,fontWeight:600,fontFamily:"inherit"}}>Not now</button>}
          </>
        )}
      </div>
    </>
  );
}

function TeamHomeScreen({group,user,onBack,onOpenMap,onOpenCal,onOpenTroph,onOpenChat,toast,onToastDone}){
  const [d,setD]=useState(null);
  const [err,setErr]=useState(false);
  useEffect(()=>{
    supabase.rpc("team_month",{p_group_id:group.id}).then(({data,error})=>{
      if(error||!data){console.log(error);setErr(error?error.message:"No data came back");return;}
      setD(data);
    });
  },[group.id]);
  const ord=n=>{const s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);};
  const shareTeam=()=>{
    const shareText=`Join ${group.name} on Rivl. Ride stages, plan rides and take on other teams. ${window.location.origin}/?join=${group.code}`;
    if(navigator.share){navigator.share({title:group.name,text:shareText}).catch(()=>{});}
    else if(navigator.clipboard){navigator.clipboard.writeText(shareText).then(()=>alert("Invite link copied"));}
  };
  const copyCode=()=>{if(navigator.clipboard)navigator.clipboard.writeText(group.code).then(()=>alert("Code copied"));};
  const members=d?d.members:[];
  const topId=members.length>0&&members[0].runs>0?members[0].user_id:null;
  const maxRuns=Math.max(1,...members.map(m=>m.runs));
  const tiles=[
    {key:"chat",title:"Chat",sub:chatSub(d&&d.chat_unread),badge:d?d.chat_unread:0,icon:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>,onPress:onOpenChat},
    {key:"cal",title:"Calendar",sub:calNextLabel(d&&d.next_ride),icon:<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>,onPress:onOpenCal},
    {key:"map",title:"Team map",sub:"Where your team has ridden",icon:<Icon.Map size={20} color={C.blue}/>,onPress:onOpenMap},
    {key:"troph",title:"Trophies",sub:trophySub(d&&d.medals),icon:<TrophyCrown size={21} color={C.blue}/>,onPress:onOpenTroph}
  ];
  const label=t=><div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>{t}</div>;
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:19,fontWeight:700,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{group.name}</div>
          <div style={{fontSize:12,color:C.muted}}>{d?d.riders:"…"} member{d&&d.riders===1?"":"s"}</div>
        </div>
        <button className="tap" onClick={shareTeam} style={{background:"none",border:"none",padding:6}}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg></button>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 28px"}}>
        {toast&&<InviteToast msg={toast} onDone={onToastDone}/>}
        {err?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Could not load the team. {String(err)}</div>
        :!d?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>
        :(<>
          <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:14,marginBottom:12}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
              <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5}}>This month</div>
              <div style={{fontSize:11,color:C.muted}}>{d.days_left<=1?"Resets tomorrow":`Resets in ${d.days_left} days`}</div>
            </div>
            <div style={{display:"flex",alignItems:"flex-end",justifyContent:"space-between",marginTop:8,gap:8}}>
              <div><span style={{fontSize:34,fontWeight:800,color:C.text,lineHeight:1}}>{d.runs}</span><span style={{fontSize:13,color:C.muted,marginLeft:6}}>stage run{d.runs===1?"":"s"}</span></div>
              <div style={{padding:"5px 11px",borderRadius:999,background:d.rank?`${C.blue}14`:C.surface,color:d.rank?C.blue:C.muted,fontSize:12,fontWeight:800,whiteSpace:"nowrap"}}>{d.rank?`${ord(d.rank)} of ${d.teams} teams`:"Needs 3 riders"}</div>
            </div>
            {d.rank&&d.lead_runs>0?(
              <>
                <div style={{height:6,borderRadius:3,background:C.surface,marginTop:12,overflow:"hidden"}}><div style={{width:`${Math.min(100,d.runs/d.lead_runs*100)}%`,height:"100%",background:C.blue,borderRadius:3}}/></div>
                <div style={{fontSize:12,color:C.muted,marginTop:7}}>{d.rank===1?"You are leading this month":`${d.lead_name} lead with ${d.lead_runs} · you need ${d.lead_runs-d.runs+1} more`}</div>
              </>
            ):!d.rank?(
              <div style={{fontSize:12,color:C.muted,marginTop:10}}>A team needs 3 riders to enter the monthly contest</div>
            ):null}
          </div>
          {d.riders<3&&(
            <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:"12px 14px",marginBottom:12,display:"flex",alignItems:"center",gap:12}}>
              <div style={{display:"flex",alignItems:"center"}}>
                {members.slice(0,3).map((m,i)=><div key={m.user_id} style={{marginLeft:i?-8:0,border:"2px solid #fff",borderRadius:"50%",display:"flex"}}><Avatar size={34} url={m.avatar_url}/></div>)}
                <div style={{width:34,height:34,borderRadius:"50%",border:`1.5px dashed ${C.mutedL}`,marginLeft:members.length?-8:0,display:"flex",alignItems:"center",justifyContent:"center",background:"#fff"}}><Icon.Plus size={16} color={C.mutedL}/></div>
              </div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14,fontWeight:700,color:C.text}}>Invite {3-d.riders} more rider{3-d.riders===1?"":"s"}</div>
                <div style={{fontSize:12,color:C.muted,marginTop:1}}>{d.riders} of 3 riders needed</div>
              </div>
              <button className="tap" onClick={shareTeam} style={{background:C.blue,border:"none",borderRadius:999,padding:"8px 16px",color:"#fff",fontSize:13,fontWeight:700,fontFamily:"inherit"}}>Invite</button>
            </div>
          )}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:22}}>
            {tiles.map(t=>(
              <button key={t.key} className="tap" onClick={t.onPress} style={{position:"relative",background:"#fff",border:`1px solid ${C.border}`,borderRadius:14,padding:14,textAlign:"left",display:"flex",flexDirection:"column",gap:10}}>
                <div style={{width:36,height:36,borderRadius:10,background:`${C.blue}12`,display:"flex",alignItems:"center",justifyContent:"center"}}>{t.icon}</div>
                <div><div style={{fontSize:15,fontWeight:700,color:C.text}}>{t.title}</div><div style={{fontSize:12,color:C.muted,marginTop:2}}>{t.sub}</div></div>
                {t.badge>0&&<div style={{position:"absolute",top:12,right:12,minWidth:20,height:20,borderRadius:10,background:C.blue,color:"#fff",fontSize:11,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",padding:"0 6px"}}>{t.badge>9?"9+":t.badge}</div>}
              </button>
            ))}
          </div>
          {label("Members · runs this month")}
          <div style={{border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden",marginBottom:22}}>
            {members.map((m,i)=>(
              <div key={m.user_id} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 14px",borderTop:i?`1px solid ${C.border}`:"none"}}>
                <Avatar size={34} url={m.avatar_url}/>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:14,fontWeight:600,color:C.text}}>{m.name||"Rider"}{m.user_id===user.id&&<span style={{color:C.muted,fontWeight:500}}> (you)</span>}</div>
                  <div style={{height:5,borderRadius:3,background:C.surface,marginTop:6,overflow:"hidden"}}><div style={{width:`${m.runs/maxRuns*100}%`,height:"100%",background:m.user_id===user.id?C.blue:"#93B4F5",borderRadius:3}}/></div>
                </div>
                <div style={{fontSize:14,fontWeight:800,color:C.text,minWidth:26,textAlign:"right"}}>{m.runs}</div>
                <div style={{width:16,display:"flex",justifyContent:"center"}}>{m.user_id===topId&&<TrophyCrown size={16} color="#C9A227"/>}</div>
              </div>
            ))}
          </div>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",background:C.surface,border:`1px dashed ${C.border}`,borderRadius:12,padding:"12px 14px"}}>
            <div>
              <div style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.6,textTransform:"uppercase"}}>Team code</div>
              <div style={{fontSize:20,fontWeight:800,color:C.text,letterSpacing:3,marginTop:2}}>{group.code}</div>
            </div>
            <button className="tap" onClick={copyCode} style={{background:"none",border:"none",padding:6}}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg></button>
          </div>
        </>)}
      </div>
    </div>
  );
}

function GroupDetailScreen({group,user,onBack,onOpenMap}){
  const [members,setMembers]=useState(null);
  const [groupStageIds,setGroupStageIds]=useState(null);
  const [times,setTimes]=useState(null);
  const [subView,setSubView]=useState(null);

  useEffect(()=>{
    supabase.from('group_members').select('user_id,profiles(display_name,avatar_url)').eq('group_id',group.id).then(({data})=>{
      setMembers((data||[]).map(m=>({user_id:m.user_id,name:m.profiles?.display_name||'Rider',avatarUrl:m.profiles?.avatar_url||null})));
    });
    supabase.from('group_stages').select('stage_id').eq('group_id',group.id).then(({data})=>{
      setGroupStageIds((data||[]).map(s=>s.stage_id));
    });
  },[group.id]);

  useEffect(()=>{
    if(!members||!groupStageIds)return;
    if(groupStageIds.length===0||members.length===0){setTimes([]);return;}
    const memberIds=members.map(m=>m.user_id);
    supabase.from('stage_times').select('stage_id,user_id,time_ms').in('stage_id',groupStageIds).in('user_id',memberIds).then(({data})=>{
      setTimes(data||[]);
    });
  },[members,groupStageIds]);

  const{stagesRidden,records,fastest}=useMemo(()=>{
    if(!members||!times)return{stagesRidden:[],records:[],fastest:[]};
    const bestMap={};
    times.forEach(t=>{
      const key=t.stage_id+'_'+t.user_id;
      if(!(key in bestMap)||t.time_ms<bestMap[key])bestMap[key]=t.time_ms;
    });
    const stagesCount={};
    Object.keys(bestMap).forEach(key=>{
      const userId=key.split('_')[1];
      stagesCount[userId]=(stagesCount[userId]||0)+1;
    });
    const bestPerStage={};
    Object.keys(bestMap).forEach(key=>{
      const idx=key.lastIndexOf('_');
      const stageId=key.substring(0,idx),userId=key.substring(idx+1);
      if(!bestPerStage[stageId]||bestMap[key]<bestPerStage[stageId].time){bestPerStage[stageId]={userId,time:bestMap[key]};}
    });
    const recordsCount={};
    Object.values(bestPerStage).forEach(({userId})=>{recordsCount[userId]=(recordsCount[userId]||0)+1;});
    const winsCount={};
    (groupStageIds||[]).forEach(stageId=>{
      const entries=members.map(m=>({userId:m.user_id,time:bestMap[stageId+'_'+m.user_id]})).filter(e=>e.time!==undefined);
      for(let i=0;i<entries.length;i++){
        for(let j=i+1;j<entries.length;j++){
          const winner=entries[i].time<entries[j].time?entries[i].userId:entries[j].userId;
          winsCount[winner]=(winsCount[winner]||0)+1;
        }
      }
    });
    const toRanked=(countMap)=>members.map(m=>({...m,value:countMap[m.user_id]||0})).filter(m=>m.value>0).sort((a,b)=>b.value-a.value);
    return{stagesRidden:toRanked(stagesCount),records:toRanked(recordsCount),fastest:toRanked(winsCount)};
  },[members,times,groupStageIds]);

  const shareGroup=()=>{
    const shareText=`Join my Rivl team "${group.name}" — code: ${group.code}`;
    if(navigator.share){navigator.share({title:group.name,text:shareText}).catch(()=>{});}
    else if(navigator.clipboard){navigator.clipboard.writeText(group.code).then(()=>alert('Code copied to clipboard'));}
  };
  const copyCode=()=>{if(navigator.clipboard)navigator.clipboard.writeText(group.code).then(()=>alert('Code copied'));};

  const loading=members===null||groupStageIds===null||times===null;
  const noStages=groupStageIds!==null&&groupStageIds.length===0;

  if(subView){
    const dataMap={stages:{title:'Stages ridden',data:stagesRidden,fmt:v=>v},records:{title:'Records',data:records,fmt:v=>v},fastest:{title:'Fastest overall',data:fastest,fmt:v=>`${v} win${v===1?'':'s'}`}};
    const cfg=dataMap[subView];
    return(
      <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
        <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
          <button className="tap" onClick={()=>setSubView(null)} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
          <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>{cfg.title}</div>
        </div>
        <div style={{flex:1,overflowY:"auto",padding:"16px"}}>
          {cfg.data.length===0?<div style={{textAlign:"center",padding:"40px 20px",color:C.muted,fontSize:13}}>Nothing here yet</div>:cfg.data.map((m,i)=>(
            <div key={m.user_id} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 12px",background:m.user_id===user.id?C.orangeL:"white",borderRadius:10,marginBottom:6,border:`1px solid ${m.user_id===user.id?C.orange:C.border}`}}>
              <PositionBadge pos={i+1} size={30}/>
              <Avatar size={30} url={m.avatarUrl}/>
              <div style={{flex:1,fontSize:13,fontWeight:m.user_id===user.id?700:500,color:C.text}}>{m.user_id===user.id?"You":m.name}</div>
              <div style={{fontSize:14,fontWeight:700,color:m.user_id===user.id?C.orange:C.text}}>{cfg.fmt(m.value)}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:17,fontWeight:700,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{group.name}</div>
          <div style={{fontSize:12,color:C.muted}}>{members?members.length:'…'} members</div>
        </div>
        <button className="tap" onClick={shareGroup} style={{background:"none",border:"none",padding:6}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="10.6" x2="15.4" y2="6.4"/><line x1="8.6" y1="13.4" x2="15.4" y2="17.6"/></svg></button>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px"}}>
        {loading?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:noStages?(
          <div style={{textAlign:"center",padding:"32px 20px",color:C.muted}}>
            <Icon.Flag size={32} color={C.mutedL}/>
            <div style={{fontSize:15,fontWeight:500,marginBottom:4,marginTop:12,color:C.text}}>No stages in this group yet</div>
            <div style={{fontSize:13,color:C.mutedL}}>Leaderboards fill in once stages are added</div>
          </div>
        ):(
          <>
            {[{key:'stages',title:'Stages ridden',data:stagesRidden,fmt:v=>v},{key:'records',title:'Records',data:records,fmt:v=>v},{key:'fastest',title:'Fastest overall',data:fastest,fmt:v=>`${v} win${v===1?'':'s'}`}].map(section=>(
              <div key={section.key} style={{marginBottom:20}}>
                <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>{section.title}</div>
                {section.data.length===0?(
                  <div style={{fontSize:13,color:C.mutedL,padding:"8px 0"}}>Nothing here yet</div>
                ):(
                  <>
                    {section.data.slice(0,3).map((m,i)=>(
                      <div key={m.user_id} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 12px",background:m.user_id===user.id?C.orangeL:"white",borderRadius:10,marginBottom:6,border:`1px solid ${m.user_id===user.id?C.orange:C.border}`}}>
                        <PositionBadge pos={i+1} size={30}/>
                        <Avatar size={30} url={m.avatarUrl}/>
                        <div style={{flex:1,fontSize:13,fontWeight:m.user_id===user.id?700:500,color:C.text}}>{m.user_id===user.id?"You":m.name}</div>
                        <div style={{fontSize:14,fontWeight:700,color:m.user_id===user.id?C.orange:C.text}}>{section.fmt(m.value)}</div>
                      </div>
                    ))}
                    {section.data.length>3&&<button className="tap" onClick={()=>setSubView(section.key)} style={{background:"none",border:"none",color:C.blue,fontSize:12,fontWeight:600,padding:"4px 0"}}>See more →</button>}
                  </>
                )}
              </div>
            ))}
          </>
        )}
                <button className="tap" onClick={onOpenMap} style={{width:"100%",background:"#fff",border:`1.5px solid ${C.blue}`,borderRadius:10,padding:"11px 16px",color:C.blue,fontSize:13,fontWeight:600,marginBottom:12,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}><Icon.Map size={15} color={C.blue}/>Group Map</button>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",background:C.surface,border:`1px dashed ${C.border}`,borderRadius:10,padding:"12px 14px",marginTop:8}}>
          <div>
            <div style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.6,textTransform:"uppercase"}}>Group code</div>
            <div style={{fontSize:16,fontWeight:800,color:C.text,letterSpacing:2,marginTop:2}}>{group.code}</div>
          </div>
          <button className="tap" onClick={copyCode} style={{background:"none",border:"none",padding:6}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg></button>
        </div>
      </div>
    </div>
  );
}

// ── Head to head ──────────────────────────────────────────────────────────────
const h2hDelta=ms=>`${ms<0?"-":"+"}${(Math.abs(ms)/1000).toFixed(2)}s`;
function h2hLeft(iso){const ms=new Date(iso).getTime()-Date.now();if(ms<=0)return"Ended";const h=Math.floor(ms/3600000),m=Math.floor((ms%3600000)/60000);return h>0?`Ends in ${h}h ${m}m`:`Ends in ${m}m`;}
function H2hPill({d}){const c=d<0?C.green:C.red;return <div style={{display:"inline-flex",alignItems:"center",gap:5,padding:"4px 9px",borderRadius:999,background:`${c}26`,color:c,fontSize:12,fontWeight:800}}><svg width="11" height="11" viewBox="0 0 12 12"><polygon points={d<0?"1,3 11,3 6,10":"1,9 11,9 6,2"} fill={c}/></svg>{h2hDelta(d)}</div>;}

function h2hSummarise(runs,meId){
  const by={};
  (runs||[]).forEach(r=>{
    const o=by[r.stage_id]||(by[r.stage_id]={stageId:r.stage_id,name:r.stage_name||"Stage",me:null,them:null});
    if(r.user_id===meId)o.me=r;else o.them=r;
  });
  // a stage scores once both riders have a run on it (each rider's best added run counts)
  const stages=Object.values(by).map(o=>({...o,ready:!!(o.me&&o.them)})).sort((a,b)=>(b.ready?1:0)-(a.ready?1:0)||a.name.localeCompare(b.name));
  let meWins=0,themWins=0,gap=0,both=0;
  stages.forEach(s=>{if(s.ready){both++;gap+=s.me.time_ms-s.them.time_ms;if(s.me.time_ms<s.them.time_ms)meWins++;else if(s.them.time_ms<s.me.time_ms)themWins++;}});
  const winner=meWins>themWins?"me":themWins>meWins?"them":gap<0?"me":gap>0?"them":"draw";
  return{stages,meWins,themWins,gap,both,winner};
}

function H2hGapGraph({me,them}){
  const idRef=useRef("g"+Math.random().toString(36).slice(2,8));
  const a=Array.isArray(me.splits)?me.splits:[],b=Array.isArray(them.splits)?them.splits:[];
  const n=Math.min(a.length,b.length);
  if(n<2)return <div style={{fontSize:12,color:C.mutedL,padding:"8px 0"}}>No split data for this stage</div>;
  const pts=[0];
  for(let i=0;i<n;i++)pts.push((Number(a[i])-Number(b[i]))/1000);
  pts.push((me.time_ms-them.time_ms)/1000);
  const W=318,H=104,x0=6,x1=W-6,z=H/2;
  const maxAbs=Math.max(0.3,...pts.map(Math.abs));
  const sc=(H/2-12)/maxAbs;
  const P=pts.map((d,i)=>[x0+(x1-x0)*i/(pts.length-1),z+d*sc]);
  const path=P.map(p=>`${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area=`${x0},${z} ${path} ${x1},${z}`;
  const id=idRef.current,last=P[P.length-1],endC=pts[pts.length-1]<0?C.green:C.red;
  return(
    <div>
      <div style={{position:"relative"}}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{width:"100%",height:"auto",display:"block"}}>
          <defs>
            <clipPath id={id+"u"}><rect x="0" y="0" width={W} height={z}/></clipPath>
            <clipPath id={id+"d"}><rect x="0" y={z} width={W} height={z}/></clipPath>
          </defs>
          <polygon points={area} fill={C.green} fillOpacity="0.16" clipPath={`url(#${id}u)`}/>
          <polygon points={area} fill={C.red} fillOpacity="0.16" clipPath={`url(#${id}d)`}/>
          <line x1="0" y1={z} x2={W} y2={z} stroke={C.mutedL} strokeWidth="1" strokeDasharray="3 3"/>
          <polyline points={path} fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round"/>
          <circle cx={last[0]} cy={last[1]} r="4" fill={endC} stroke="#fff" strokeWidth="2"/>
        </svg>
        <div style={{position:"absolute",left:2,top:0,fontSize:10,fontWeight:700,color:C.green}}>AHEAD</div>
        <div style={{position:"absolute",left:2,bottom:0,fontSize:10,fontWeight:700,color:C.red}}>BEHIND</div>
      </div>
      <div style={{display:"flex",justifyContent:"space-between",marginTop:4,fontSize:11,color:C.muted}}><span>Start</span><span>Finish</span></div>
    </div>
  );
}

// Real time delta (same charts as the stage Time delta) for one stage of a head to head
function H2hTimeDelta({c,s,otherName,units,heightUnit}){
  const [tr,setTr]=useState(undefined);       // undefined = loading, null = none
  const [terrain,setTerrain]=useState(undefined);
  useEffect(()=>{
    let off=false;
    supabase.rpc("get_challenge_traces",{p_id:c.id,p_stage:String(s.stageId)}).then(({data,error})=>{if(!off)setTr(error?null:data);});
    (async()=>{
      try{
        const{data}=await supabase.from("stages").select("id,start_lat,start_lng,finish_lat,finish_lng,line_coords").eq("id",s.stageId).maybeSingle();
        if(!data){if(!off)setTerrain(null);return;}
        const st={id:data.id,start:{lat:data.start_lat,lng:data.start_lng},finish:{lat:data.finish_lat,lng:data.finish_lng},line_coords:data.line_coords||null};
        const p=await stageElevProfile(st);
        if(!off)setTerrain(p||null);
      }catch(e){if(!off)setTerrain(null);}
    })();
    return()=>{off=true;};
  },[c.id,s.stageId]);
  const note=t=><div style={{fontSize:12,color:C.muted,padding:"10px 12px",background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,lineHeight:1.5}}>{t}</div>;
  if(tr===undefined||terrain===undefined)return <div style={{fontSize:12,color:C.mutedL}}>Loading speed data…</div>;
  const mine=tr&&tr.mine?traceProfile(tr.mine):null;
  const theirs=tr&&tr.theirs?traceProfile(tr.theirs):null;
  if(!mine)return note("No speed data was saved for your run on this stage. Runs you record from now on will have it.");
  return <>
    <RunStackCharts mine={mine} theirs={theirs} name={otherName} units={units} heightUnit={heightUnit} terrain={terrain||null}/>
    {!theirs&&<div style={{marginTop:14}}>{note(`No speed data was saved for ${otherName}'s run, so only yours is shown.`)}</div>}
  </>;
}

function H2hStageCard({c,s,otherName,user,units,heightUnit}){
  const [open,setOpen]=useState(false);
  const lab={fontSize:10,color:C.muted,fontWeight:600};
  if(s.me&&s.them&&!s.ready){
    const mr=Number(s.me.runs||1),tr=Number(s.them.runs||1);
    const col=(who,t,n)=><div style={{flex:1}}><div style={lab}>{who}</div><div style={{fontSize:16,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(t)}</div><div style={{fontSize:11,color:C.mutedL,marginTop:1}}>{n} run{n===1?"":"s"} added</div></div>;
    return(
      <div style={{border:`1px dashed ${C.border}`,borderRadius:12,padding:"12px 14px",marginBottom:8}}>
        <div style={{fontSize:14,fontWeight:600,color:C.text,marginBottom:8}}>{s.name}</div>
        <div style={{display:"flex"}}>{col("YOU",s.me.time_ms,mr)}{col(otherName.toUpperCase(),s.them.time_ms,tr)}</div>
        <div style={{fontSize:12,color:C.muted,marginTop:8}}>Counts once you've both added the same number of runs</div>
      </div>
    );
  }
  if(!s.them||!s.me){
    const mine=!!s.me,t=mine?s.me:s.them;
    return(
      <div style={{border:`1px dashed ${C.border}`,borderRadius:12,padding:"12px 14px",marginBottom:8}}>
        <div style={{fontSize:14,fontWeight:600,color:C.text,marginBottom:8}}>{s.name}</div>
        <div style={{display:"flex"}}>
          <div style={{flex:1}}><div style={lab}>YOU</div>{mine?<div style={{fontSize:16,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(t.time_ms)}</div>:<div style={{fontSize:14,color:C.mutedL,fontStyle:"italic",marginTop:2}}>Not ridden yet</div>}</div>
          <div style={{flex:1}}><div style={lab}>{otherName.toUpperCase()}</div>{!mine?<div style={{fontSize:16,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(t.time_ms)}</div>:<div style={{fontSize:14,color:C.mutedL,fontStyle:"italic",marginTop:2}}>Waiting for {otherName}…</div>}</div>
        </div>
      </div>
    );
  }
  const d=s.me.time_ms-s.them.time_ms;
  const ca=d<0?C.green:C.red,cb=d<0?C.red:C.green;
  return(
    <div style={{border:`${open?1.5:1}px solid ${open?C.blue:C.border}`,borderRadius:12,padding:"12px 14px",marginBottom:8}}>
      <button className="tap" onClick={()=>setOpen(o=>!o)} style={{width:"100%",background:"none",border:"none",padding:0,textAlign:"left"}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
          <div style={{flex:1,fontSize:14,fontWeight:600,color:C.text}}>{s.name}</div>
          <H2hPill d={d}/>
          {open?<Icon.ChevronUp size={16} color={C.muted}/>:<Icon.ChevronDown size={16} color={C.mutedL}/>}
        </div>
        <div style={{display:"flex"}}>
          <div style={{flex:1}}><div style={lab}>YOU</div><div style={{fontSize:16,fontWeight:700,color:ca,fontVariantNumeric:"tabular-nums"}}>{formatTime(s.me.time_ms)}</div></div>
          <div style={{flex:1}}><div style={lab}>{otherName.toUpperCase()}</div><div style={{fontSize:16,fontWeight:700,color:cb,fontVariantNumeric:"tabular-nums"}}>{formatTime(s.them.time_ms)}</div></div>
        </div>
      </button>
      {open&&(
        <div style={{borderTop:`1px solid ${C.border}`,marginTop:12,paddingTop:12}}>
          <H2hTimeDelta c={c} s={s} otherName={otherName} units={units} heightUnit={heightUnit}/>
        </div>
      )}
    </div>
  );
}

function H2hPodium({sum,otherName,meName,meAvatar,otherAvatar,bare}){
  const draw=sum.winner==="draw";
  const meFirst=sum.winner!=="them";
  const col=(name,pos,wins,me,av)=>{
    const ring=pos===1?"#C9A227":"#AEB2B8",size=pos===1?60:48,h=pos===1?118:84;
    return(
      <div key={name+pos} style={{display:"flex",flexDirection:"column",alignItems:"center"}}>
        <div style={{borderRadius:"50%",border:`3px solid ${ring}`,marginBottom:8,lineHeight:0}}><Avatar size={size} url={av}/></div>
        <div style={{fontSize:14,fontWeight:me?700:500,color:C.text}}>{name}</div>
        <div style={{fontSize:12,color:C.muted,margin:"2px 0 10px"}}>{wins} stage{wins===1?"":"s"}</div>
        <div style={{width:140,height:h,background:pos===1?"#FFFBEB":C.surface,border:`1px solid ${pos===1?"#F3E3B0":C.border}`,borderBottom:"none",borderRadius:"12px 12px 0 0",display:"flex",alignItems:"center",justifyContent:"center"}}><PositionBadge pos={pos} size={pos===1?44:38}/></div>
      </div>
    );
  };
  const mePos=draw||meFirst?1:2,thPos=draw||!meFirst?1:2;
  const mine=col(meName||"You",mePos,sum.meWins,true,meAvatar),theirs=col(otherName,thPos,sum.themWins,false,otherAvatar);
  return <div style={{display:"flex",justifyContent:"center",alignItems:"flex-end",gap:6,padding:"8px 16px 0",borderBottom:bare?"none":`1px solid ${C.border}`}}>{mePos<=thPos?<>{mine}{theirs}</>:<>{theirs}{mine}</>}</div>;
}

function H2hDetail({c,user,meAvatar,onBack,onReload,onActivity,units,heightUnit}){
  const [runs,setRuns]=useState(null);
  const [confirming,setConfirming]=useState(false);
  const [busy,setBusy]=useState(false);
  const [shared,setShared]=useState(false);
  const done=c.status==="finished";
  const name=c.other_name||"Rider";
  const load=useCallback(()=>{supabase.rpc("get_challenge_runs",{p_id:c.id}).then(({data,error})=>{if(!error&&Array.isArray(data))setRuns(data);else if(error)setRuns(r=>r||[]);});},[c.id]);
  useEffect(()=>{load();if(done)return;const t=setInterval(load,20000);return()=>clearInterval(t);},[load,done]);
  const sum=useMemo(()=>h2hSummarise(runs,user.id),[runs,user.id]);

  const finish=async()=>{
    setBusy(true);
    const{error}=await supabase.rpc("finish_challenge",{p_id:c.id});
    setBusy(false);setConfirming(false);
    if(error){alert(error.message);return;}
    onReload();
  };
  const rematch=async()=>{
    const{error}=await supabase.rpc("create_challenge",{p_opponent:c.other_id});
    if(error){alert(error.message);return;}
    onReload();onBack();
  };
  const scoreText=`${sum.meWins}–${sum.themWins}`;
  const shareToFeed=()=>{
    const tail=sum.gap!==0?` · ${h2hDelta(sum.gap)}`:"";
    const msg=sum.winner==="me"?`beat ${name} ${scoreText} in a head to head${tail}`:sum.winner==="them"?`lost ${scoreText} to ${name} in a head to head`:`drew ${scoreText} with ${name} in a head to head`;
    logEvent(user.id,"h2h_result",msg,null,{challenge_id:c.id,other_name:name,other_avatar:c.other_avatar||null,me_wins:sum.meWins,them_wins:sum.themWins,both:sum.both,gap_ms:sum.gap,winner:sum.winner});
    setShared(true);onActivity&&onActivity();
  };
  const shareText=()=>{
    const t=`Rivl head to head: me ${scoreText} ${name}`;
    if(navigator.share){navigator.share({title:"Rivl head to head",text:t}).catch(()=>{});}
    else if(navigator.clipboard){navigator.clipboard.writeText(t).then(()=>alert("Copied"));}
  };
  const leadPill=sum.both>0?<H2hPill d={sum.gap}/>:null;
  const soft={width:"100%",background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:14,color:C.text,fontSize:14,fontWeight:600};
  const main={width:"100%",background:"rgba(37,99,235,0.10)",border:`1.5px solid ${C.blue}`,borderRadius:12,padding:14,color:C.text,fontSize:14,fontWeight:700};

  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff",position:"relative"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:17,fontWeight:700,color:C.text}}>You vs {name}</div>
          <div style={{fontSize:12,color:C.muted}}>{done?"Finished":h2hLeft(c.ends_at)}</div>
        </div>
        {!done&&<button className="tap" onClick={shareText} style={{background:"none",border:"none",padding:6}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.6" y1="10.6" x2="15.4" y2="6.4"/><line x1="8.6" y1="13.4" x2="15.4" y2="17.6"/></svg></button>}
      </div>

      <div style={{flex:1,overflowY:"auto"}}>
        {runs===null?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:done?(
          <>
            <div style={{padding:"18px 20px 10px",textAlign:"center"}}>
              <div style={{fontSize:28,fontWeight:800,color:C.text,marginBottom:4}}>{sum.winner==="me"?"You won":sum.winner==="them"?`${name} won`:"Draw"}</div>
              <div style={{fontSize:14,color:C.muted,marginBottom:10}}>{sum.both>0?`Stages won ${scoreText}`:"No stages ridden by both"}</div>
              {leadPill}
            </div>
            <H2hPodium sum={sum} otherName={name} meAvatar={meAvatar} otherAvatar={c.other_avatar}/>
            <div style={{padding:"14px 16px 16px"}}>
              <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:10}}>Stages</div>
              {sum.stages.length===0?<div style={{fontSize:13,color:C.mutedL}}>No runs were saved</div>:sum.stages.map(s=><H2hStageCard key={s.stageId} c={c} s={s} otherName={name} user={user} units={units} heightUnit={heightUnit}/>)}
            </div>
          </>
        ):(
          <div style={{padding:"16px 16px 16px"}}>
            <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:"16px 14px 14px",marginBottom:18}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 22px"}}>
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}><Avatar size={34} url={meAvatar}/><div style={{fontSize:12,fontWeight:700,color:C.text}}>You</div></div>
                <div style={{display:"flex",alignItems:"center",gap:14}}>
                  <div style={{fontSize:42,fontWeight:800,color:C.text,lineHeight:1}}>{sum.meWins}</div>
                  <div style={{fontSize:24,fontWeight:300,color:C.mutedL}}>–</div>
                  <div style={{fontSize:42,fontWeight:800,color:C.text,lineHeight:1}}>{sum.themWins}</div>
                </div>
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4}}><Avatar size={34} url={c.other_avatar}/><div style={{fontSize:12,fontWeight:500,color:C.text}}>{name}</div></div>
              </div>
              <div style={{textAlign:"center",fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.5,textTransform:"uppercase",marginTop:12}}>Stages won</div>
              {sum.both>0&&<div style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,marginTop:10,paddingTop:10,borderTop:`1px solid ${C.border}`}}>{leadPill}<div style={{fontSize:12,color:C.muted}}>on the {sum.both} stage{sum.both===1?"":"s"} you both rode</div></div>}
            </div>
            <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:10}}>Stages</div>
            {sum.stages.length===0?(
              <div style={{textAlign:"center",padding:"28px 20px",color:C.muted}}>
                <Icon.Flag size={32} color={C.mutedL}/>
                <div style={{fontSize:15,fontWeight:500,marginTop:12,marginBottom:4,color:C.text}}>No runs yet</div>
                <div style={{fontSize:13,color:C.mutedL}}>Tap Add to current challenge before a run and it shows up here.</div>
              </div>
            ):sum.stages.map(s=><H2hStageCard key={s.stageId} c={c} s={s} otherName={name} user={user} units={units} heightUnit={heightUnit}/>)}
          </div>
        )}
      </div>

      <div style={{padding:"12px 16px 34px",borderTop:`1px solid ${C.border}`,background:"#fff",flexShrink:0}}>
        {done?(
          <>
            <button className="tap" onClick={shareToFeed} disabled={shared} style={{...main,marginBottom:10,opacity:shared?0.6:1}}>{shared?"Shared ✓":"Share to feed"}</button>
            <button className="tap" onClick={rematch} style={soft}>Rematch</button>
          </>
        ):(
          <button className="tap" onClick={()=>setConfirming(true)} style={soft}>Finish challenge</button>
        )}
      </div>

      {confirming&&(
        <>
          <div style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.3)",zIndex:5}} onClick={()=>setConfirming(false)}/>
          <div style={{position:"absolute",left:0,right:0,bottom:0,background:"#fff",borderRadius:"16px 16px 0 0",padding:"10px 20px 36px",zIndex:6}}>
            <div style={{display:"flex",justifyContent:"center",paddingBottom:14}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div>
            <div style={{fontSize:18,fontWeight:700,color:C.text,marginBottom:6}}>Finish with {name}?</div>
            <div style={{fontSize:13,color:C.muted,lineHeight:1.5,marginBottom:18}}>Results are final. No more runs will count.</div>
            <button className="tap" onClick={finish} disabled={busy} style={{...main,marginBottom:10}}>{busy?"Finishing…":"Finish challenge"}</button>
            <button className="tap" onClick={()=>setConfirming(false)} style={soft}>Keep riding</button>
          </div>
        </>
      )}
    </div>
  );
}

function GroupRideDetail({id,user,onBack,onReload,onRideAgain}){
  const [d,setD]=useState(null);
  const [open,setOpen]=useState(null);
  const [more,setMore]=useState(false);
  const [busy,setBusy]=useState(false);
  const load=useCallback(()=>{
    supabase.rpc("get_group_ride",{p_id:id}).then(({data,error})=>{if(!error&&data)setD(data);});
  },[id]);
  useEffect(()=>{load();const t=setInterval(load,20000);return()=>clearInterval(t);},[load]);

  const head=(sub)=>(
    <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
      <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:17,fontWeight:700,color:C.text}}>Group ride</div>
        {sub&&<div style={{fontSize:12,color:C.muted}}>{sub}</div>}
      </div>
    </div>
  );
  if(!d)return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      {head(null)}
      <div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>
    </div>
  );

  const me=user.id;
  const joined=(d.members||[]).filter(m=>m.status==="joined");
  const byId={};(d.members||[]).forEach(m=>{byId[m.user_id]=m;});
  const nameOf=uid=>uid===me?"You":(byId[uid]?.display_name||"Rider");
  const creator=byId[d.creator_id];
  const isCreator=d.creator_id===me;
  const stages=d.stages||[];
  const stand=d.standings||[];
  const notDone=stages.filter(s=>!s.counted);
  const ready=stages.length>0&&notDone.length===0;
  const finished=d.status==="finished";
  const ringOf=r=>r<=3?TROPHY_MEDAL[r].col:null;
  const gapTxt=ms=>`+${fmtDelta(ms)}${ms<100000?"s":""}`;
  const mx=Math.max(1,...stand.map(r=>Number(r.gap_ms)));
  const sub=finished?`Finished · ${joined.length} riders`:`${h2hLeft(d.ends_at)} · ${joined.length} riders`;

  const doFinish=async()=>{
    setBusy(true);
    const{error}=await supabase.rpc("finish_group_ride",{p_id:id});
    setBusy(false);
    if(error){alert(error.message);return;}
    load();onReload&&onReload();
  };
  const tick=<div style={{width:22,height:22,borderRadius:"50%",background:C.green,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></div>;

  if(finished){
    const nCounted=stages.filter(s=>s.counted).length;
    if(stand.length===0)return(
      <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
        {head(sub)}
        <div style={{flex:1,textAlign:"center",padding:"60px 24px",color:C.muted}}>
          <Icon.Users size={36} color={C.mutedL}/>
          <div style={{fontSize:15,fontWeight:500,marginTop:12,marginBottom:4,color:C.text}}>No result</div>
          <div style={{fontSize:13,color:C.mutedL}}>No stage was ridden by everyone</div>
        </div>
      </div>
    );
    const win=stand[0];
    const medalBadge=(pos,size)=><div style={{width:size,height:size,borderRadius:"50%",background:TROPHY_MEDAL[pos].bg,border:`2px solid ${TROPHY_MEDAL[pos].col}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><TrophyCrown size={size*0.5} color={TROPHY_MEDAL[pos].col}/></div>;
    const podCol=(r,pos)=>{
      const big=pos===1,size=big?60:48,h=big?118:pos===2?92:76;
      return(
        <div key={r.user_id} style={{display:"flex",flexDirection:"column",alignItems:"center",width:112}}>
          <div style={{marginBottom:8,lineHeight:0,borderRadius:"50%",boxShadow:`0 0 0 3px #fff,0 0 0 5px ${TROPHY_MEDAL[pos].col}`}}><Avatar size={size} url={byId[r.user_id]?.avatar_url}/></div>
          <div style={{fontSize:13,fontWeight:r.user_id===me?700:500,color:C.text,maxWidth:104,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{nameOf(r.user_id)}</div>
          <div style={{fontSize:11,color:C.muted,margin:"2px 0 8px",fontVariantNumeric:"tabular-nums"}}>{pos===1?formatTime(Number(r.total_ms)):gapTxt(Number(r.gap_ms))}</div>
          <div style={{width:"100%",height:h,background:pos===1?"#FFFBEB":C.surface,border:`1px solid ${pos===1?"#F3E3B0":C.border}`,borderBottom:"none",borderRadius:"12px 12px 0 0",display:"flex",alignItems:"center",justifyContent:"center"}}>{medalBadge(pos,big?44:38)}</div>
        </div>
      );
    };
    const podium=[[stand[1],2],[stand[0],1],[stand[2],3]].filter(x=>x[0]);
    const rest=stand.slice(3);
    const shown=more?rest:rest.slice(0,3);
    const tile=(v,l)=><div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:"6px 4px",textAlign:"center"}}><div style={{fontSize:14,fontWeight:700,lineHeight:1.2,color:C.text}}>{v}</div><div style={{fontSize:10,color:C.muted}}>{l}</div></div>;
    return(
      <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
        {head(sub)}
        <div style={{flex:1,overflowY:"auto"}}>
          <div style={{padding:"18px 20px 10px",textAlign:"center"}}>
            <div style={{fontSize:28,fontWeight:800,color:C.text,marginBottom:4}}>{win.user_id===me?"You won":`${nameOf(win.user_id)} won`}</div>
            <div style={{fontSize:14,color:C.muted}}>Total time over {nCounted} stage{nCounted===1?"":"s"}</div>
          </div>
          <div style={{display:"flex",justifyContent:"center",alignItems:"flex-end",gap:6,padding:"8px 12px 0",borderBottom:`1px solid ${C.border}`}}>
            {podium.map(([r,pos])=>podCol(r,pos))}
          </div>
          <div style={{padding:16}}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:18}}>
              {tile(nCounted,"Stages")}{tile(stand.length,"Riders")}{tile(formatTime(Number(win.total_ms)),"Winning time")}
            </div>
            {rest.length>0&&<>
              <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,margin:"0 0 8px"}}>Results</div>
              <div style={{marginBottom:18}}>
                {shown.map((r,i)=>(
                  <div key={r.user_id} style={{display:"flex",alignItems:"center",gap:10,border:`1px solid ${C.border}`,borderRadius:12,padding:"8px 12px",marginBottom:6}}>
                    <div style={{width:22,height:22,borderRadius:"50%",background:C.surface,border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:C.muted,flexShrink:0}}>{i+4}</div>
                    <Avatar size={26} url={byId[r.user_id]?.avatar_url}/>
                    <div style={{flex:1,fontSize:13,fontWeight:r.user_id===me?700:600,color:C.text}}>{nameOf(r.user_id)}</div>
                    <div style={{fontSize:12,fontWeight:700,color:C.red}}>{gapTxt(Number(r.gap_ms))}</div>
                  </div>
                ))}
                {rest.length>3&&<button className="tap" onClick={()=>setMore(m=>!m)} style={{width:"100%",background:"none",border:"none",padding:"8px 0 2px",color:C.blue,fontSize:13,fontWeight:600,display:"flex",alignItems:"center",justifyContent:"center",gap:4}}>{more?"Show less":`See ${rest.length-3} more`}<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={more?"M6 15l6-6 6 6":"M6 9l6 6 6-6"}/></svg></button>}
              </div>
            </>}
            <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,margin:"0 0 8px"}}>Stages</div>
            {stages.map(st=>{
              const isOpen=open===st.stage_id;
              const runs=st.runs||[];
              const first=runs[0]?Number(runs[0].time_ms):0;
              return(
                <div key={st.stage_id} style={{border:`${isOpen?1.5:1}px solid ${isOpen?C.blue:C.border}`,borderRadius:12,padding:"12px 14px",marginBottom:8}}>
                  <button className="tap" onClick={()=>setOpen(isOpen?null:st.stage_id)} style={{width:"100%",background:"none",border:"none",padding:0,display:"flex",alignItems:"center",gap:10,textAlign:"left"}}>
                    <div style={{flex:1,fontSize:14,fontWeight:600,color:C.text}}>{st.name}</div>
                    {st.counted?tick:<div style={{fontSize:12,fontWeight:700,color:C.muted,flexShrink:0}}>{runs.length}/{joined.length}</div>}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isOpen?C.muted:C.mutedL} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={isOpen?"M6 15l6-6 6 6":"M6 9l6 6 6-6"}/></svg>
                  </button>
                  {isOpen&&<div style={{borderTop:`1px solid ${C.border}`,marginTop:12,paddingTop:6}}>
                    {runs.map((r,i)=>(
                      <div key={r.user_id} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 0"}}>
                        <Avatar size={26} url={byId[r.user_id]?.avatar_url}/>
                        <div style={{flex:1,fontSize:13,fontWeight:r.user_id===me?700:500,color:C.text}}>{nameOf(r.user_id)}</div>
                        <div style={{textAlign:"right",fontVariantNumeric:"tabular-nums"}}>
                          <div style={{fontSize:14,fontWeight:700,color:i===0?C.green:C.text}}>{formatTime(Number(r.time_ms))}</div>
                          {i>0&&<div style={{fontSize:10,color:C.red,fontWeight:600}}>{gapTxt(Number(r.time_ms)-first)}</div>}
                        </div>
                      </div>
                    ))}
                  </div>}
                </div>
              );
            })}
          </div>
        </div>
        {onRideAgain&&<div style={{padding:"12px 16px 36px",borderTop:`1px solid ${C.border}`}}>
          <button className="tap" onClick={onRideAgain} style={{width:"100%",background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:14,color:C.text,fontSize:14,fontWeight:600}}>Ride again</button>
        </div>}
      </div>
    );
  }

  const waitTxt=notDone.map(s=>{
    const have=new Set((s.runs||[]).map(r=>r.user_id));
    const miss=joined.filter(m=>!have.has(m.user_id)).map(m=>nameOf(m.user_id));
    return `${miss.join(", ")} on ${s.name}`;
  }).join(" · ");

  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      {head(sub)}
      <div style={{flex:1,overflowY:"auto",padding:16}}>
        {stages.length===0?(
          <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:"36px 20px",textAlign:"center"}}>
            <div style={{display:"flex",justifyContent:"center",marginBottom:10}}><Icon.Users size={34} color={C.mutedL}/></div>
            <div style={{fontSize:15,fontWeight:600,color:C.text,marginBottom:4}}>{isCreator?"Ride a stage to start the list":`Waiting for ${creator?.display_name||"the host"} to ride a stage`}</div>
            <div style={{fontSize:13,color:C.mutedL,lineHeight:1.45}}>{isCreator?"Every stage you ride goes on the list. Everyone else rides the same ones.":"Stages you need to ride show up here."}</div>
          </div>
        ):(
          <>
            {stand.length>0&&<>
              <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:"14px 14px 6px"}}>
                {stand.map(r=>{
                  const m=byId[r.user_id];
                  const len=100-(Number(r.gap_ms)/mx)*58;
                  const isMe=r.user_id===me;
                  const ring=ringOf(r.rank);
                  return(
                    <div key={r.user_id} style={{display:"flex",alignItems:"center",gap:10,marginBottom:12}}>
                      <div style={{width:44,fontSize:12,fontWeight:isMe?800:600,color:isMe?C.text:C.muted,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{nameOf(r.user_id)}</div>
                      <div style={{flex:1,position:"relative",height:36}}>
                        <div style={{position:"absolute",left:0,top:16,right:0,height:4,borderRadius:2,background:"#F0F0F0"}}/>
                        <div style={{position:"absolute",left:0,top:16,width:`calc(${len}% - 18px)`,height:4,borderRadius:2,background:isMe?C.blue:C.mutedL}}/>
                        <div style={{position:"absolute",top:0,left:`calc(${len}% - 36px)`,lineHeight:0,borderRadius:"50%",boxShadow:ring?`0 0 0 3px #fff,0 0 0 5px ${ring}`:"none"}}><Avatar size={36} url={m?.avatar_url}/></div>
                      </div>
                      <div style={{width:58,textAlign:"right",fontVariantNumeric:"tabular-nums"}}>{r.rank===1?<div style={{fontSize:12,fontWeight:800,color:C.green}}>Leader</div>:<div style={{fontSize:12,fontWeight:700,color:C.red}}>{gapTxt(Number(r.gap_ms))}</div>}</div>
                    </div>
                  );
                })}
              </div>
              <div style={{fontSize:11,color:C.muted,margin:"8px 2px 18px"}}>Gaps count the stages everyone has ridden.</div>
            </>}
            <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,margin:"0 0 8px"}}>Stages</div>
            {stages.map(st=>{
              const isOpen=open===st.stage_id;
              const runs=st.runs||[];
              const have=new Set(runs.map(r=>r.user_id));
              const missing=joined.filter(m=>!have.has(m.user_id));
              const first=runs[0]?Number(runs[0].time_ms):0;
              return(
                <div key={st.stage_id} style={{border:`${isOpen?1.5:1}px solid ${isOpen?C.blue:C.border}`,borderRadius:12,padding:"12px 14px",marginBottom:8}}>
                  <button className="tap" onClick={()=>setOpen(isOpen?null:st.stage_id)} style={{width:"100%",background:"none",border:"none",padding:0,display:"flex",alignItems:"center",gap:10,textAlign:"left"}}>
                    <div style={{flex:1,fontSize:14,fontWeight:600,color:C.text}}>{st.name}</div>
                    {st.counted?tick:<div style={{fontSize:12,fontWeight:700,color:C.muted,flexShrink:0}}>{runs.length}/{joined.length}</div>}
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={isOpen?C.muted:C.mutedL} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={isOpen?"M6 15l6-6 6 6":"M6 9l6 6 6-6"}/></svg>
                  </button>
                  {isOpen&&<div style={{borderTop:`1px solid ${C.border}`,marginTop:12,paddingTop:6}}>
                    {runs.map((r,i)=>(
                      <div key={r.user_id} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 0"}}>
                        <Avatar size={26} url={byId[r.user_id]?.avatar_url}/>
                        <div style={{flex:1,fontSize:13,fontWeight:r.user_id===me?700:500,color:C.text}}>{nameOf(r.user_id)}</div>
                        <div style={{textAlign:"right",fontVariantNumeric:"tabular-nums"}}>
                          <div style={{fontSize:14,fontWeight:700,color:i===0?C.green:C.text}}>{formatTime(Number(r.time_ms))}</div>
                          {i>0&&<div style={{fontSize:10,color:C.red,fontWeight:600}}>{gapTxt(Number(r.time_ms)-first)}</div>}
                        </div>
                      </div>
                    ))}
                    {missing.map(m=>(
                      <div key={m.user_id} style={{display:"flex",alignItems:"center",gap:10,padding:"7px 0",opacity:0.5}}>
                        <Avatar size={26} url={m.avatar_url}/>
                        <div style={{flex:1,fontSize:13,color:C.text}}>{nameOf(m.user_id)}</div>
                        <div style={{fontSize:14,color:C.mutedL}}>–</div>
                      </div>
                    ))}
                  </div>}
                </div>
              );
            })}
          </>
        )}
      </div>
      {!finished&&(
        stages.length===0
          ?<div style={{padding:"14px 16px 36px",borderTop:`1px solid ${C.border}`,textAlign:"center",fontSize:12,color:C.muted}}>{isCreator?"Ride a stage to add it":`${creator?.display_name||"The host"} picks the stages by riding them`}</div>
          :isCreator
            ?<div style={{padding:"12px 16px 36px",borderTop:`1px solid ${C.border}`}}>
              {ready
                ?<><div style={{textAlign:"center",fontSize:12,color:C.green,fontWeight:600,marginBottom:8}}>Everyone has ridden every stage</div>
                  <button className="tap" onClick={doFinish} disabled={busy} style={{width:"100%",background:"rgba(37,99,235,0.10)",border:`1.5px solid ${C.blue}`,borderRadius:12,padding:14,color:C.text,fontSize:14,fontWeight:700}}>{busy?"Finishing…":"Finish ride"}</button></>
                :<><div style={{textAlign:"center",fontSize:12,color:C.muted,marginBottom:8,lineHeight:1.4}}>Waiting for {waitTxt}</div>
                  <button className="tap" disabled style={{width:"100%",background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:14,color:C.mutedL,fontSize:14,fontWeight:600}}>Finish ride</button></>}
            </div>
            :<div style={{padding:"14px 16px 36px",borderTop:`1px solid ${C.border}`,textAlign:"center",fontSize:12,color:C.muted}}>{creator?.display_name||"The host"} finishes the ride once everyone has ridden every stage</div>
      )}
    </div>
  );
}

function ChallengeIcon({type,count,bg,size=44}){
  const h=type==="h2h";
  return(
    <div style={{position:"relative",flexShrink:0,lineHeight:0}}>
      <div style={{width:size,height:size,borderRadius:12,background:bg||(h?"#FFFBEB":"#EFF6FF"),display:"flex",alignItems:"center",justifyContent:"center"}}>
        {h
          ?<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#92400E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="3"/><circle cx="16" cy="16" r="3"/><path d="M10.5 10.5l3 3"/></svg>
          :<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.4"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 14.6c2.8 0 5 1.8 5 4.4"/></svg>}
      </div>
      {count>2&&<div style={{position:"absolute",right:-5,bottom:-5,minWidth:20,height:20,borderRadius:10,background:C.text,border:"2px solid #fff",color:"#fff",fontSize:11,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",padding:"0 4px",lineHeight:1}}>{count}</div>}
    </div>
  );
}

// ── Rivals: everyone you've gone head to head with, built from your finished head to heads
const RIVAL_CACHE="rivl_h2h_sums_v1"; // finished head to heads never change, so their results are kept on the phone
function readRivalCache(uid){try{const all=JSON.parse(localStorage.getItem(RIVAL_CACHE)||"{}");return all[uid]||{};}catch(e){return {};}}
function writeRivalCache(uid,m){try{const all=JSON.parse(localStorage.getItem(RIVAL_CACHE)||"{}");all[uid]=m;localStorage.setItem(RIVAL_CACHE,JSON.stringify(all));}catch(e){}}
function compactSum(s){return{meWins:s.meWins,themWins:s.themWins,gap:s.gap,both:s.both,winner:s.winner,stages:s.stages.filter(x=>x.ready).map(x=>({id:x.stageId,name:x.name,me:x.me.time_ms,them:x.them.time_ms}))};}
function buildRivals(list,sums,meId){
  const by={};
  (list||[]).filter(c=>c.status==="finished"&&sums[c.id]).forEach(c=>{
    const oid=c.challenger_id===meId?c.opponent_id:c.challenger_id;
    const r=by[oid]||(by[oid]={id:oid,w:0,l:0,d:0,battles:[]});
    const s=sums[c.id];
    if(s.winner==="me")r.w++;else if(s.winner==="them")r.l++;else r.d++;
    r.battles.push({c,s,at:new Date(c.finished_at||c.ends_at).getTime()});
  });
  return Object.values(by).map(r=>{
    r.battles.sort((a,b)=>b.at-a.at);
    r.last=r.battles[0].at;r.first=r.battles[r.battles.length-1].at;
    r.name=r.battles[0].c.other_name||"Rider";r.avatar=r.battles[0].c.other_avatar||null;
    return r;
  }).sort((a,b)=>(b.battles.length-a.battles.length)||(b.last-a.last));
}
const rivalFirst=n=>(n||"Rider").split(" ")[0];
// Rivl Pro is free for everyone until launch. At launch set this to false and Pro comes from the rider's subscription.
const PRO_FOR_EVERYONE=true;
function rivalDeep(r){
  let sw=0,sl=0,close=null,big=null;const st={};
  r.battles.forEach(({s})=>{
    sw+=s.meWins;sl+=s.themWins;
    (s.stages||[]).forEach(x=>{
      const g=Math.abs(x.me-x.them);
      if(x.me!==x.them&&(!close||g<close.ms))close={ms:g,name:x.name};
      if(x.me<x.them&&(!big||x.them-x.me>big.ms))big={ms:x.them-x.me,name:x.name};
      const o=st[x.id]||(st[x.id]={id:x.id,name:x.name,w:0,l:0,me:Infinity,them:Infinity,n:0});
      o.n++;if(x.me<x.them)o.w++;else if(x.them<x.me)o.l++;
      o.me=Math.min(o.me,x.me);o.them=Math.min(o.them,x.them);
    });
  });
  // streak counts back from the most recent battle
  const who=r.battles[0]?r.battles[0].s.winner:null;let streak=0;
  if(who&&who!=="draw")for(const b of r.battles){if(b.s.winner===who)streak++;else break;}
  return{sw,sl,close,big,streak,who,stages:Object.values(st).sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name))};
}
function RivalPro({r,onOpenBattle,isPro}){
  const [diff,setDiff]=useState({});
  const [asked,setAsked]=useState(false);
  const d=useMemo(()=>rivalDeep(r),[r]);
  useEffect(()=>{
    const ids=d.stages.map(s=>s.id).filter(Boolean);if(!ids.length)return;
    supabase.from('stages').select('id,difficulty').in('id',ids).then(({data})=>{if(data){const m={};data.forEach(x=>{m[x.id]=x.difficulty;});setDiff(m);}});
  },[d]);
  const first=rivalFirst(r.name);
  const sec=ms=>`${(ms/1000).toFixed(1)}s`;
  const lab=t=><div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>{t}</div>;
  const tile=(t,b,sub)=>(
    <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"11px 12px",minWidth:0}}>
      <div style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.6,textTransform:"uppercase"}}>{t}</div>
      <div style={{fontSize:15,fontWeight:700,color:C.text,marginTop:4}}>{b}</div>
      <div style={{fontSize:11.5,color:C.muted,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{sub}</div>
    </div>
  );
  const crown=<svg width="14" height="14" viewBox="0 0 24 24" fill="#fff"><path d="M3 18h18l-1.5-9-4.5 4-3-7-3 7-4.5-4z"/></svg>;
  const streakSub=d.streak>1?`${d.who==="me"?"You've":`${first}'s`} won the last ${d.streak}`:d.who==="draw"?"Last one was a draw":d.who==="me"?"You won the last one":`${first} won the last one`;
  const deep=(
    <div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:18}}>
        {tile("Stages won",`${d.sw} – ${d.sl}`,"Across every battle")}
        {tile("Streak",d.streak>1?`${d.streak} in a row`:"—",streakSub)}
        {tile("Closest",d.close?sec(d.close.ms):"—",d.close?d.close.name:"No stage battles yet")}
        {tile("Biggest win",d.big?sec(d.big.ms):"—",d.big?d.big.name:"Not yet")}
      </div>
      {d.stages.length>0&&<>
        {lab("Your battle stages")}
        <div style={{border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden",marginBottom:18}}>
          {d.stages.map((s,i)=>(
            <div key={s.id||i} style={{display:"flex",alignItems:"center",gap:10,padding:"12px 14px",borderBottom:i<d.stages.length-1?`1px solid ${C.border}`:"none"}}>
              <TallDiamond color={(DIFFICULTIES.find(x=>x.val===diff[s.id])||{color:"#C4C4C4"}).color} size={13}/>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{s.name}</div>
                <div style={{fontSize:12,color:C.muted}}>You won {s.w} · {first} won {s.l}</div>
              </div>
              <div style={{textAlign:"right"}}><H2hPill d={s.me-s.them}/><div style={{fontSize:10.5,color:"#9A9A9A",marginTop:3}}>best vs best</div></div>
            </div>
          ))}
        </div>
      </>}
      {lab("History")}
      {r.battles.map(({c,s})=>{
        const won=s.winner==="me",lost=s.winner==="them";
        return(
          <button key={c.id} className="tap" onClick={()=>onOpenBattle(c.id)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,marginBottom:8,textAlign:"left"}}>
            <div style={{width:26,height:26,borderRadius:"50%",background:won?"#E2B13C":"#AEB4BE",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{crown}</div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:14,fontWeight:600,color:C.text}}>{won?"You won":lost?`${first} won`:"Draw"} {s.meWins}–{s.themWins}</div>
              <div style={{fontSize:12,color:C.muted,marginTop:2}}>{new Date(c.finished_at||c.ends_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}</div>
            </div>
            <Icon.ChevronRight size={16} color={C.mutedL}/>
          </button>
        );
      })}
    </div>
  );
  if(PRO_FOR_EVERYONE||isPro)return deep;
  return(
    <div style={{position:"relative"}}>
      <div style={{filter:"blur(5px)",opacity:0.55,pointerEvents:"none",userSelect:"none"}}>{deep}</div>
      <div style={{position:"absolute",left:8,right:8,top:40,background:"#fff",border:`1px solid ${C.border}`,borderRadius:16,padding:16,textAlign:"center",boxShadow:"0 10px 30px rgba(0,0,0,0.12)"}}>
        <span style={{display:"inline-flex",background:C.blue,color:"#fff",fontSize:10.5,fontWeight:800,letterSpacing:"0.06em",borderRadius:6,padding:"3px 7px"}}>PRO</span>
        <div style={{fontSize:16,fontWeight:700,color:C.text,marginTop:10}}>See the whole rivalry</div>
        <div style={{fontSize:13,color:C.muted,lineHeight:1.45,marginTop:6}}>Stages won, streaks, your closest battles, best vs best on every stage and every head to head you've had with {first}.</div>
        <button className="tap" onClick={()=>setAsked(true)} style={{marginTop:14,width:"100%",background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,padding:11,fontSize:14,fontWeight:700,color:C.text}}>{asked?"Rivl Pro is coming soon":"Try Pro free for a month"}</button>
      </div>
    </div>
  );
}
function RivalHeader({title,sub,onBack}){
  return(
    <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
      <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:17,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{title}</div>
        {sub&&<div style={{fontSize:12,color:C.muted}}>{sub}</div>}
      </div>
    </div>
  );
}
function RivalsList({rivals,onBack,onOpen}){
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <RivalHeader title="Rivals" sub="Everyone you've gone head to head with" onBack={onBack}/>
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 30px"}}>
        <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Most battles</div>
        {rivals.map(r=>{
          const n=r.battles.length,col=r.w>r.l?C.green:r.l>r.w?C.red:C.muted;
          return(
            <button key={r.id} className="tap" onClick={()=>onOpen(r.id)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,marginBottom:8,textAlign:"left"}}>
              <Avatar size={40} url={r.avatar}/>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.name}</div>
                <div style={{fontSize:12,color:C.muted,marginTop:2}}>{n} head to head{n===1?"":"s"} · last {timeAgo(new Date(r.last).toISOString())}</div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:17,fontWeight:800,color:C.text,fontVariantNumeric:"tabular-nums"}}>{r.w} – {r.l}</div>
                <div style={{fontSize:11,fontWeight:600,color:col,marginTop:2}}>{r.w>r.l?"You lead":r.l>r.w?`${rivalFirst(r.name)} leads`:"Level"}</div>
              </div>
            </button>
          );
        })}
        <div style={{fontSize:12,color:C.muted,textAlign:"center",marginTop:10,lineHeight:1.5}}>Your record counts head to heads won.<br/>Draws show in each rival's record.</div>
      </div>
    </div>
  );
}
function RivalRecord({r,meAvatar,live,onBack,onOpenLive,onChallenge,children}){
  const [sent,setSent]=useState(false);
  const [busy,setBusy]=useState(false);
  const n=r.battles.length;
  const f=new Date(r.first);
  const since=f.toLocaleDateString('en-GB',f.getFullYear()===new Date().getFullYear()?{month:'long'}:{month:'long',year:'numeric'});
  const challenge=async()=>{if(busy)return;setBusy(true);const ok=await onChallenge();setBusy(false);if(ok)setSent(true);};
  const pill={display:"inline-flex",alignItems:"center",gap:6,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,padding:"7px 14px",fontSize:14,fontWeight:700,color:C.text};
  const bolt=<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>;
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <RivalHeader title={`You vs ${r.name}`} sub="Rival record" onBack={onBack}/>
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 30px"}}>
        <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:"16px 14px 14px",marginBottom:16}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 10px"}}>
            <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4,width:70}}><Avatar size={38} url={meAvatar}/><div style={{fontSize:12,fontWeight:700,color:C.text}}>You</div></div>
            <div style={{display:"flex",alignItems:"center",gap:14}}>
              <div style={{fontSize:44,fontWeight:800,lineHeight:1,color:C.text}}>{r.w}</div>
              <div style={{fontSize:24,fontWeight:300,color:"#C4C4C4"}}>–</div>
              <div style={{fontSize:44,fontWeight:800,lineHeight:1,color:C.text}}>{r.l}</div>
            </div>
            <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4,width:70}}><Avatar size={38} url={r.avatar}/><div style={{fontSize:12,fontWeight:500,color:C.text,maxWidth:70,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{rivalFirst(r.name)}</div></div>
          </div>
          <div style={{textAlign:"center",fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.5,textTransform:"uppercase",marginTop:12}}>Head to heads won</div>
          <div style={{textAlign:"center",fontSize:12.5,color:C.muted,marginTop:4}}>{n} battle{n===1?"":"s"} since {since}{r.d?` · ${r.d} draw${r.d===1?"":"s"}`:""}</div>
          <div style={{display:"flex",justifyContent:"center",marginTop:12,paddingTop:12,borderTop:`1px solid ${C.border}`}}>
            {live&&live.status==="active"?<button className="tap" onClick={onOpenLive} style={pill}>{bolt}Head to head on · Open</button>
            :live||sent?<div style={{...pill,color:C.muted}}>Challenge sent</div>
            :<button className="tap" onClick={challenge} disabled={busy} style={pill}>{bolt}{busy?"Sending…":"Challenge again"}</button>}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

function H2hScreen({user,onBack,onActivity,units,heightUnit,startId}){
  const [list,setList]=useState(null);
  const [view,setView]=useState(startId?{name:"detail",id:startId}:{name:"home"});
  const [meAvatar,setMeAvatar]=useState(null);
  const [sums,setSums]=useState({});
  const [mates,setMates]=useState(null);
  const [picked,setPicked]=useState(null);
  const [sending,setSending]=useState(false);
  const [groups,setGroups]=useState([]);
  const [sheet,setSheet]=useState(false);
  const [gPicked,setGPicked]=useState([]);
  const [gMates,setGMates]=useState(null);
  const [gQuery,setGQuery]=useState("");
  const [gSending,setGSending]=useState(false);
  const openGroupPick=()=>{
    setGPicked([]);setGMates(null);setGQuery("");setView({name:"gpick"});
    supabase.rpc("list_connections").then(({data})=>setGMates(Array.isArray(data?.following)?data.following:[]));
  };
  const sendGroup=async()=>{
    if(!gPicked.length)return;
    setGSending(true);
    const{error}=await supabase.rpc("create_group_ride",{p_members:gPicked});
    setGSending(false);
    if(error){alert(error.message);return;}
    reload();setView({name:"home"});
  };

  const reload=useCallback(()=>{
    supabase.rpc("list_group_rides").then(({data,error})=>{if(!error&&Array.isArray(data))setGroups(data);});
    supabase.rpc("list_challenges").then(({data,error})=>{if(error){console.log(error);setList(l=>l||[]);return;}setList(Array.isArray(data)?data:[]);});
    onActivity&&onActivity();
  },[onActivity]);
  useEffect(()=>{reload();supabase.from("profiles").select("avatar_url").eq("id",user.id).single().then(({data})=>{if(data)setMeAvatar(data.avatar_url||null);});},[user.id]);

  // rivals: results of every finished head to head (kept on the phone once fetched)
  const [rsums,setRsums]=useState(()=>readRivalCache(user.id));
  useEffect(()=>{
    if(!list)return;
    const need=list.filter(c=>c.status==="finished"&&!rsums[c.id]).slice(0,40);
    if(!need.length)return;
    let off=false;
    Promise.all(need.map(c=>supabase.rpc("get_challenge_runs",{p_id:c.id}).then(({data,error})=>(!error&&Array.isArray(data))?[c.id,compactSum(h2hSummarise(data,user.id))]:null,()=>null))).then(res=>{
      if(off)return;
      setRsums(prev=>{const m={...prev};res.forEach(x=>{if(x)m[x[0]]=x[1];});writeRivalCache(user.id,m);return m;});
    });
    return()=>{off=true;};
  },[list,user.id]);
  const rivals=useMemo(()=>buildRivals(list,rsums,user.id),[list,rsums,user.id]);

  // lead text for active + finished rows
  useEffect(()=>{
    if(!list)return;
    list.filter(c=>c.status==="active"||c.status==="finished").slice(0,12).forEach(c=>{
      supabase.rpc("get_challenge_runs",{p_id:c.id}).then(({data,error})=>{if(!error&&Array.isArray(data))setSums(s=>({...s,[c.id]:h2hSummarise(data,user.id)}));});
    });
  },[list,user.id]);

  const respond=async(c,accept)=>{
    const{error}=await supabase.rpc("respond_challenge",{p_id:c.id,p_accept:accept});
    if(error){alert(error.message);return;}
    reload();
  };
  const openPick=()=>{
    setPicked(null);setMates(null);setView({name:"pick"});
    supabase.rpc("list_connections").then(({data})=>setMates(Array.isArray(data?.following)?data.following:[]));
  };
  const send=async()=>{
    if(!picked)return;
    setSending(true);
    const{error}=await supabase.rpc("create_challenge",{p_opponent:picked});
    setSending(false);
    if(error){alert(error.message);return;}
    reload();setView({name:"home"});
  };

  const header=(title,right,back)=>(
    <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
      <button className="tap" onClick={back} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
      <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>{title}</div>
      {right}
    </div>
  );
  const label=(t,mt=0)=><div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,margin:`${mt}px 0 8px`}}>{t}</div>;
  const row=(c,sub,right,opts={})=>(
    <button key={c.id} className="tap" disabled={opts.noPress} onClick={opts.noPress?undefined:()=>setView({name:"detail",id:c.id})} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:"#fff",border:`1px ${opts.dashed?"dashed":"solid"} ${C.border}`,borderRadius:12,marginBottom:8,textAlign:"left"}}>
      <Avatar size={40} url={c.other_avatar}/>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:14,fontWeight:600,color:C.text}}>{c.other_name||"Rider"}</div>
        <div style={{fontSize:12,color:C.muted,marginTop:2}}>{sub}</div>
      </div>
      {right}
      {!opts.noPress&&<Icon.ChevronRight size={16} color={C.mutedL}/>}
    </button>
  );
  const leadText=(c,s)=>{
    if(!s)return <div style={{fontSize:12,color:C.mutedL}}>…</div>;
    const sc=`${s.meWins}–${s.themWins}`;
    if(c.status==="finished")return s.winner==="me"?<div style={{fontSize:13,fontWeight:700,color:C.green}}>Won {sc}</div>:s.winner==="them"?<div style={{fontSize:13,fontWeight:700,color:C.red}}>Lost {sc}</div>:<div style={{fontSize:13,fontWeight:700,color:C.muted}}>Draw</div>;
    return s.winner==="me"&&s.both>0?<div style={{fontSize:13,fontWeight:700,color:C.green}}>You lead {sc}</div>:s.winner==="them"?<div style={{fontSize:13,fontWeight:700,color:C.red}}>{c.other_name} leads {sc}</div>:<div style={{fontSize:13,fontWeight:700,color:C.muted}}>All square</div>;
  };

  // ── rivals list + rival record
  if(view.name==="rivals")return <RivalsList rivals={rivals} onBack={()=>setView({name:"home"})} onOpen={id=>setView({name:"rival",id})}/>;
  if(view.name==="rival"){
    const r=rivals.find(x=>x.id===view.id);
    if(r){
      const live=(list||[]).find(c=>(c.status==="active"||c.status==="pending")&&(c.challenger_id===r.id||c.opponent_id===r.id));
      return <RivalRecord r={r} meAvatar={meAvatar} live={live} onBack={()=>setView({name:"rivals"})} onOpenLive={()=>live&&setView({name:"detail",id:live.id,from:r.id})} onChallenge={async()=>{const{error}=await supabase.rpc("create_challenge",{p_opponent:r.id});if(error){alert(error.message);return false;}reload();return true;}}><RivalPro r={r} onOpenBattle={id=>setView({name:"detail",id,from:r.id})}/></RivalRecord>;
    }
  }

  // ── detail
  if(view.name==="detail"&&list){
    const c=list.find(x=>x.id===view.id);
    if(c)return <H2hDetail c={c} user={user} units={units} heightUnit={heightUnit} meAvatar={meAvatar} onBack={()=>setView(view.from?{name:"rival",id:view.from}:{name:"home"})} onReload={reload} onActivity={onActivity}/>;
  }

  // ── pick a mate
  if(view.name==="pick")return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      {header("Challenge a mate",null,()=>setView({name:"home"}))}
      <div style={{flex:1,overflowY:"auto",padding:"20px 16px"}}>
        <div style={{fontSize:13,color:C.muted,marginBottom:18}}>Pick a rider. Once they accept, you have 24 hours.</div>
        {label("People you follow")}
        {mates===null?<div style={{padding:30,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:mates.length===0?(
          <div style={{textAlign:"center",padding:"32px 20px",color:C.muted}}>
            <Icon.Users size={34} color={C.mutedL}/>
            <div style={{fontSize:15,fontWeight:500,marginTop:12,marginBottom:4,color:C.text}}>No one to challenge yet</div>
            <div style={{fontSize:13,color:C.mutedL}}>Follow a rider first</div>
          </div>
        ):mates.map(m=>{
          const sel=picked===m.user_id;
          return(
            <button key={m.user_id} className="tap" onClick={()=>setPicked(m.user_id)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:sel?"#EFF6FF":"#fff",border:`${sel?1.5:1}px solid ${sel?C.blue:C.border}`,borderRadius:12,marginBottom:8,textAlign:"left"}}>
              <Avatar size={40} url={m.avatar_url}/>
              <div style={{flex:1,minWidth:0,fontSize:14,fontWeight:600,color:C.text}}>{m.display_name||"Rider"}{m.follows_me&&<span style={{display:"inline-block",marginLeft:8,padding:"2px 7px",borderRadius:6,background:C.surface,border:`1px solid ${C.border}`,color:C.muted,fontSize:10,fontWeight:600,verticalAlign:1}}>Follows you</span>}</div>
              <div style={{width:22,height:22,borderRadius:"50%",border:`2px solid ${sel?C.blue:C.mutedL}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{sel&&<div style={{width:10,height:10,borderRadius:"50%",background:C.blue}}/>}</div>
            </button>
          );
        })}
      </div>
      <div style={{padding:"16px 20px 36px"}}>
        <button className="tap" onClick={send} disabled={!picked||sending} style={{width:"100%",background:picked?"rgba(37,99,235,0.10)":C.surface,border:`1.5px solid ${picked?C.blue:C.border}`,borderRadius:12,padding:14,color:picked?C.text:C.muted,fontSize:14,fontWeight:700}}>{sending?"Sending…":"Send challenge"}</button>
      </div>
    </div>
  );

  // ── group ride detail
  if(view.name==="group")return <GroupRideDetail id={view.id} user={user} onBack={()=>{setView({name:"home"});reload();}} onReload={reload} onRideAgain={openGroupPick}/>;

  // ── pick riders for a group ride
  if(view.name==="gpick"){
    const q=gQuery.trim().toLowerCase();
    const shown=(gMates||[]).filter(m=>(m.display_name||"Rider").toLowerCase().includes(q));
    const n=gPicked.length;
    const toggle=id=>setGPicked(p=>p.includes(id)?p.filter(x=>x!==id):(p.length>=6?p:[...p,id]));
    return(
      <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
        {header("Start a group ride",null,()=>setView({name:"home"}))}
        <div style={{flex:1,overflowY:"auto",padding:"16px"}}>
          <div style={{display:"flex",alignItems:"center",gap:10,background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,padding:"0 14px",marginBottom:14}}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.mutedL} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
            <input value={gQuery} onChange={e=>setGQuery(e.target.value)} placeholder="Search people you follow" style={{flex:1,border:"none",outline:"none",background:"none",padding:"13px 0",fontSize:14,fontFamily:"inherit",color:C.text}}/>
          </div>
          {label("People you follow")}
          {gMates===null?<div style={{padding:30,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:gMates.length===0?(
            <div style={{textAlign:"center",padding:"32px 20px",color:C.muted}}>
              <Icon.Users size={34} color={C.mutedL}/>
              <div style={{fontSize:15,fontWeight:500,marginTop:12,marginBottom:4,color:C.text}}>No one to ride with yet</div>
              <div style={{fontSize:13,color:C.mutedL}}>Follow some riders first</div>
            </div>
          ):shown.length===0?<div style={{textAlign:"center",fontSize:13,color:C.mutedL,padding:"30px 0"}}>No one found</div>
          :shown.map(m=>{
            const sel=gPicked.includes(m.user_id);
            return(
              <button key={m.user_id} className="tap" onClick={()=>toggle(m.user_id)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:sel?"#EFF6FF":C.surface,border:`${sel?1.5:1}px solid ${sel?C.blue:C.border}`,borderRadius:12,marginBottom:8,textAlign:"left"}}>
                <Avatar size={42} url={m.avatar_url}/>
                <div style={{flex:1,minWidth:0,fontSize:14,fontWeight:700,color:C.text}}>{m.display_name||"Rider"}</div>
                <div style={{width:24,height:24,borderRadius:"50%",border:`2px solid ${sel?C.blue:C.mutedL}`,background:sel?C.blue:"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{sel&&<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>}</div>
              </button>
            );
          })}
        </div>
        <div style={{padding:"12px 20px 36px",borderTop:`1px solid ${C.border}`}}>
          <div style={{textAlign:"center",fontSize:12,color:C.muted,marginBottom:8}}>{n} picked · up to 7 riders</div>
          <button className="tap" onClick={sendGroup} disabled={!n||gSending} style={{width:"100%",background:n?"rgba(37,99,235,0.10)":C.surface,border:`1.5px solid ${n?C.blue:C.border}`,borderRadius:12,padding:14,color:n?C.text:C.muted,fontSize:14,fontWeight:700}}>{gSending?"Sending…":`Send invites${n?` (${n})`:""}`}</button>
        </div>
      </div>
    );
  }

  // ── home (Challenges: head to head + group rides)
  if(view.name==="home"){
    const me=user.id;
    const gInv=groups.filter(g=>g.my_status==="invited");
    const gAct=groups.filter(g=>g.my_status==="joined"&&g.status==="active");
    const gSent=groups.filter(g=>g.my_status==="joined"&&g.status==="pending");
    const gFin=groups.filter(g=>g.my_status==="joined"&&g.status==="finished");
    const hReq=(list||[]).filter(c=>c.status==="pending"&&c.opponent_id===me);
    const hSent=(list||[]).filter(c=>c.status==="pending"&&c.challenger_id===me);
    const hAct=(list||[]).filter(c=>c.status==="active");
    const hFin=(list||[]).filter(c=>c.status==="finished");
    const inRide=groups.some(g=>g.my_status==="joined"&&(g.status==="pending"||g.status==="active"));
    const ord=n=>n+(["th","st","nd","rd"][(n%100>10&&n%100<14)?0:(n%10<4?n%10:0)]);
    const gTitle=g=>g.creator_id===me?"Your group ride":`${g.creator_name||"Rider"}'s group ride`;
    const gRight=g=>{
      if(!g.my_rank)return null;
      if(g.status==="finished"&&g.my_rank===1)return <div style={{fontSize:13,fontWeight:700,color:C.green}}>Won</div>;
      return <div style={{fontSize:13,fontWeight:700,color:C.muted}}>{ord(g.my_rank)}</div>;
    };
    const respondG=async(g,accept)=>{
      const{error}=await supabase.rpc("respond_group_ride",{p_id:g.id,p_accept:accept});
      if(error){alert(error.message);return;}
      reload();
    };
    const box=(key,type,count,title,sub,right,opts={})=>(
      <button key={key} className="tap" disabled={opts.noPress} onClick={opts.onPress} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:"#fff",border:`1px ${opts.dashed?"dashed":"solid"} ${C.border}`,borderRadius:12,marginBottom:8,textAlign:"left"}}>
        <ChallengeIcon type={type} count={count}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:14,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{title}</div>
          <div style={{fontSize:12,color:C.muted,marginTop:3}}>{sub}</div>
        </div>
        {right}
        {!opts.noPress&&<Icon.ChevronRight size={16} color={C.mutedL}/>}
      </button>
    );
    const invite=(key,type,count,title,sub,onYes,onNo,locked)=>(
      <div key={key} style={{background:"#EFF6FF",border:"1px solid #BFD3F8",borderRadius:12,padding:"12px 14px",marginBottom:8}}>
        <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:12}}>
          <ChallengeIcon type={type} count={count} bg="#fff"/>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:600,color:C.text}}>{title}</div><div style={{fontSize:12,color:C.muted,marginTop:3}}>{sub}</div></div>
        </div>
        <div style={{display:"flex",gap:8}}>
          <button className="tap" disabled={locked} onClick={onYes} style={{flex:1,background:locked?C.surface:"rgba(37,99,235,0.10)",border:locked?`1px solid ${C.border}`:`1.5px solid ${C.blue}`,borderRadius:10,padding:10,fontSize:13,fontWeight:700,color:locked?C.mutedL:C.text}}>{type==="h2h"?"Accept":"Join"}</button>
          <button className="tap" onClick={onNo} style={{flex:1,background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,padding:10,fontSize:13,fontWeight:600,color:C.text}}>Decline</button>
        </div>
        {locked&&<div style={{fontSize:11,color:C.muted,marginTop:8,textAlign:"center"}}>Finish your current group ride to join</div>}
      </div>
    );
    const nInv=gInv.length+hReq.length;
    const nAct=gAct.length+hAct.length;
    const nSent=gSent.length+hSent.length;
    const nFin=gFin.length+hFin.length;
    return(
      <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
        {sheet&&(<>
          <div onClick={()=>setSheet(false)} style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.35)",zIndex:60}}/>
          <div style={{position:"absolute",left:0,right:0,bottom:0,background:"#fff",borderRadius:"20px 20px 0 0",padding:"10px 16px 34px",zIndex:61,boxShadow:"0 -8px 30px rgba(0,0,0,0.15)"}}>
            <div style={{width:36,height:4,borderRadius:2,background:C.border,margin:"0 auto 14px"}}/>
            <div style={{fontSize:17,fontWeight:700,color:C.text,marginBottom:14}}>Start a challenge</div>
            <button className="tap" onClick={()=>{setSheet(false);openPick();}} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:14,background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,marginBottom:8,textAlign:"left"}}>
              <ChallengeIcon type="h2h"/>
              <div style={{flex:1}}><div style={{fontSize:15,fontWeight:700,color:C.text}}>Head to head</div><div style={{fontSize:12,color:C.muted,marginTop:2}}>You against one rider</div></div>
              <Icon.ChevronRight size={16} color={C.mutedL}/>
            </button>
            <button className="tap" disabled={inRide} onClick={()=>{setSheet(false);openGroupPick();}} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:14,background:inRide?"#fff":C.surface,border:`1px ${inRide?"dashed":"solid"} ${C.border}`,borderRadius:12,textAlign:"left",opacity:inRide?0.7:1}}>
              <ChallengeIcon type="group"/>
              <div style={{flex:1}}><div style={{fontSize:15,fontWeight:700,color:C.text}}>Group ride</div><div style={{fontSize:12,color:C.muted,marginTop:2}}>{inRide?"You already have one on. Finish it first.":"2 to 7 riders · ranked on total time"}</div></div>
              {!inRide&&<Icon.ChevronRight size={16} color={C.mutedL}/>}
            </button>
          </div>
        </>)}
        {header("Challenges",<button className="tap newPill" onClick={()=>setSheet(true)} style={{display:"flex",alignItems:"center",gap:6,background:"#fff",border:`1.5px solid ${C.blue}`,borderRadius:10,padding:"7px 12px",color:C.blue,fontSize:13,fontWeight:600}}><Icon.Plus size={17} color={C.blue}/>Start</button>,onBack)}
        <div style={{flex:1,overflowY:"auto",padding:"18px 16px"}}>
          {list===null?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:(nInv+nAct+nSent+nFin)===0?(
            <div style={{textAlign:"center",padding:"48px 20px",color:C.muted}}>
              <Icon.Users size={36} color={C.mutedL}/>
              <div style={{fontSize:15,fontWeight:500,marginBottom:4,marginTop:12,color:C.text}}>No challenges yet</div>
              <div style={{fontSize:13,color:C.mutedL}}>Challenge a mate and ride for 24 hours</div>
            </div>
          ):(
            <>
              {rivals.length>0&&(()=>{const tw=rivals.reduce((a,r)=>a+r.w,0),tl=rivals.reduce((a,r)=>a+r.l,0);return(
                <button className="tap" onClick={()=>setView({name:"rivals"})} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:14,background:"#fff",border:`1px solid ${C.border}`,borderRadius:16,marginBottom:18,textAlign:"left"}}>
                  <div style={{display:"flex"}}>{rivals.slice(0,3).map((r,i)=><div key={r.id} style={{marginLeft:i?-10:0,border:"2px solid #fff",borderRadius:"50%",display:"flex"}}><Avatar size={32} url={r.avatar}/></div>)}</div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:14,fontWeight:600,color:C.text}}>Your rivals</div>
                    <div style={{fontSize:12,color:C.muted,marginTop:2}}>{rivals.length} rider{rivals.length===1?"":"s"} · {tw} won · {tl} lost</div>
                  </div>
                  <Icon.ChevronRight size={16} color={C.mutedL}/>
                </button>
              );})()}
              {nInv>0&&<>{label("Invites")}
                {gInv.map(g=>invite(g.id,"group",g.rider_count+g.invited_count,gTitle(g),`${g.rider_count} joined`,()=>respondG(g,true),()=>respondG(g,false),inRide))}
                {hReq.map(c=>invite(c.id,"h2h",2,`${c.other_name||"Rider"} challenged you`,"24 hours to ride",()=>respond(c,true),()=>respond(c,false),false))}
              </>}
              {nAct>0&&<>{label("Active",nInv?14:0)}
                {gAct.map(g=>box(g.id,"group",g.rider_count,gTitle(g),h2hLeft(g.ends_at),gRight(g),{onPress:()=>setView({name:"group",id:g.id})}))}
                {hAct.map(c=>box(c.id,"h2h",2,`You vs ${c.other_name||"Rider"}`,h2hLeft(c.ends_at),leadText(c,sums[c.id]),{onPress:()=>setView({name:"detail",id:c.id})}))}
              </>}
              {nSent>0&&<>{label("Sent",(nInv||nAct)?14:0)}
                {gSent.map(g=>box(g.id,"group",g.rider_count+g.invited_count,"Waiting for riders",`${g.invited_count} haven't joined yet`,<div style={{fontSize:12,color:C.mutedL,fontWeight:600}}>Sent</div>,{dashed:true,noPress:true}))}
                {hSent.map(c=>box(c.id,"h2h",2,`You vs ${c.other_name||"Rider"}`,"Waiting for them to accept",<div style={{fontSize:12,color:C.mutedL,fontWeight:600}}>Sent</div>,{dashed:true,noPress:true}))}
              </>}
              {nFin>0&&<>{label("Finished",(nInv||nAct||nSent)?14:0)}
                {gFin.map(g=>box(g.id,"group",g.rider_count,gTitle(g),timeAgo(g.finished_at||g.ends_at),gRight(g),{onPress:()=>setView({name:"group",id:g.id})}))}
                {hFin.map(c=>box(c.id,"h2h",2,`You vs ${c.other_name||"Rider"}`,timeAgo(c.finished_at||c.ends_at),leadText(c,sums[c.id]),{onPress:()=>setView({name:"detail",id:c.id})}))}
              </>}
            </>
          )}
        </div>
      </div>
    );
  }

  // ── home (old, now unused)
  const reqs=(list||[]).filter(c=>c.status==="pending"&&c.opponent_id===user.id);
  const sent=(list||[]).filter(c=>c.status==="pending"&&c.challenger_id===user.id);
  const act=(list||[]).filter(c=>c.status==="active");
  const fin=(list||[]).filter(c=>c.status==="finished");
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      {header("Head to head",<button className="tap" onClick={openPick} style={{display:"flex",alignItems:"center",gap:6,background:"#fff",border:`1.5px solid ${C.blue}`,borderRadius:10,padding:"7px 12px",color:C.blue,fontSize:13,fontWeight:600}}><Icon.Plus size={14} color={C.blue}/>Challenge</button>,onBack)}
      <div style={{flex:1,overflowY:"auto",padding:"18px 16px"}}>
        {list===null?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:list.length===0?(
          <div style={{textAlign:"center",padding:"48px 20px",color:C.muted}}>
            <Icon.Users size={36} color={C.mutedL}/>
            <div style={{fontSize:15,fontWeight:500,marginBottom:4,marginTop:12,color:C.text}}>No head to heads yet</div>
            <div style={{fontSize:13,color:C.mutedL}}>Challenge a mate and ride for 24 hours</div>
          </div>
        ):(
          <>
            {reqs.length>0&&<>{label("Requests")}{reqs.map(c=>(
              <div key={c.id} style={{background:"#EFF6FF",border:"1px solid #BFD3F8",borderRadius:12,padding:"12px 14px",marginBottom:8}}>
                <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:12}}>
                  <Avatar size={40} url={c.other_avatar}/>
                  <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:C.text}}>{c.other_name||"Rider"}</div><div style={{fontSize:12,color:C.muted,marginTop:2}}>Wants a head to head</div></div>
                </div>
                <div style={{display:"flex",gap:8}}>
                  <button className="tap" onClick={()=>respond(c,true)} style={{flex:1,background:"rgba(37,99,235,0.10)",border:`1.5px solid ${C.blue}`,borderRadius:10,padding:10,fontSize:13,fontWeight:700,color:C.text}}>Accept</button>
                  <button className="tap" onClick={()=>respond(c,false)} style={{flex:1,background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,padding:10,fontSize:13,fontWeight:600,color:C.text}}>Decline</button>
                </div>
              </div>
            ))}</>}
            {act.length>0&&<>{label("Active",reqs.length?14:0)}{act.map(c=>row(c,h2hLeft(c.ends_at),leadText(c,sums[c.id])))}</>}
            {sent.length>0&&<>{label("Sent",14)}{sent.map(c=>row(c,"Waiting for them to accept",<div style={{fontSize:12,color:C.mutedL,fontWeight:600}}>Sent</div>,{dashed:true,noPress:true}))}</>}
            {fin.length>0&&<>{label("Finished",14)}{fin.map(c=>row(c,timeAgo(c.finished_at||c.ends_at),leadText(c,sums[c.id])))}</>}
          </>
        )}
      </div>
    </div>
  );
}

// Strip for the Race complete screen
// Feed strip: your live head to heads, who is leading, tap to open
function H2hLiveStrip({user,list,onOpen}){
  const act=(list||[]).filter(c=>c.status==="active"&&new Date(c.ends_at)>new Date());
  const key=act.map(c=>c.id).join(",");
  const [sums,setSums]=useState({});
  useEffect(()=>{
    if(!key)return;
    let off=false;
    const go=()=>act.forEach(c=>supabase.rpc("get_challenge_runs",{p_id:c.id}).then(({data,error})=>{if(!off&&!error&&Array.isArray(data))setSums(s=>({...s,[c.id]:h2hSummarise(data,user.id)}));}));
    go();
    const t=setInterval(go,30000);
    return()=>{off=true;clearInterval(t);};
  },[key,user.id]);
  if(!act.length)return null;
  return(
    <div style={{padding:"0 16px"}}>
      <style>{"@keyframes h2hpulse{0%{box-shadow:0 0 0 0 rgba(21,128,61,.5)}70%{box-shadow:0 0 0 6px rgba(21,128,61,0)}100%{box-shadow:0 0 0 0 rgba(21,128,61,0)}}"}</style>
      {act.map(c=>{
        const s=sums[c.id];
        let txt="",col=C.muted;
        if(s){
          if(s.both>0){if(s.winner==="me"){txt="Leading";col=C.green;}else if(s.winner==="them"){txt="Behind";col=C.red;}else txt="Level";}
          else txt=s.stages.length?"In progress":"No runs yet";
        }
        return(
          <button key={c.id} className="tap" onClick={()=>onOpen(c.id)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"10px 12px",marginBottom:12,background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,textAlign:"left"}}>
            <div style={{width:36,height:36,borderRadius:10,background:"#FFFBEB",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#92400E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="3"/><circle cx="16" cy="16" r="3"/><path d="M10.5 10.5l3 3"/></svg>
            </div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{display:"flex",alignItems:"center",gap:6,fontSize:14,fontWeight:700,color:C.text}}><span style={{width:7,height:7,borderRadius:"50%",background:C.green,animation:"h2hpulse 1.8s infinite",flexShrink:0}}/>You vs {c.other_name||"Rider"}</div>
              <div style={{fontSize:12,color:C.muted,marginTop:2}}>{h2hLeft(c.ends_at).replace("Ends in ","")} left</div>
            </div>
            {txt&&<span style={{fontSize:13,fontWeight:700,color:col}}>{txt}</span>}
            <Icon.ChevronRight size={16} color={C.mutedL}/>
          </button>
        );
      })}
    </div>
  );
}

// Shown on the course results screen: says whether the runs counted in your head to head
function H2hSaveStrip({live,count}){
  if(!live||live.length===0)return null;
  const where=live.length===1?(live[0].group?"the group ride":`your head to head with ${live[0].other_name||"your mate"}`):"your challenges";
  const on=count>0;
  return(
    <div style={{padding:"0 20px 4px"}}>
      <div style={{background:on?"#EFF6FF":C.surface,border:`1px solid ${on?"#BFD3F8":C.border}`,borderRadius:12,padding:"12px 14px"}}>
        <div style={{fontSize:10,fontWeight:800,color:on?C.blue:C.muted,letterSpacing:0.8}}>HEAD TO HEAD</div>
        <div style={{fontSize:14,fontWeight:600,color:C.text,marginTop:2}}>{on?`${count} run${count===1?"":"s"} added to ${where}`:`No runs added to ${where}`}</div>
      </div>
    </div>
  );
}

function H2hSaveStripOld({user}){
  const [name,setName]=useState(null);
  useEffect(()=>{
    if(!user)return;
    supabase.rpc("list_challenges").then(({data})=>{
      const a=(Array.isArray(data)?data:[]).filter(c=>c.status==="active");
      if(a.length)setName(a.length===1?(a[0].other_name||"your mate"):`${a.length} mates`);
    });
  },[user]);
  if(!name)return null;
  return(
    <div style={{padding:"0 20px 4px"}}>
      <div style={{background:"#EFF6FF",border:"1px solid #BFD3F8",borderRadius:12,padding:"12px 14px"}}>
        <div style={{fontSize:10,fontWeight:800,color:C.blue,letterSpacing:0.8}}>HEAD TO HEAD</div>
        <div style={{fontSize:14,fontWeight:600,color:C.text,marginTop:2}}>Saves to your head to head with {name}</div>
      </div>
    </div>
  );
}

function FollowBtn({following,label,busy,onClick}){
  const base={borderRadius:10,fontSize:13,flexShrink:0,opacity:busy?0.6:1};
  return following
    ?<button className="tap" disabled={busy} onClick={onClick} style={{...base,background:C.surface,border:`1px solid ${C.border}`,padding:"8px 14px",fontWeight:600,color:C.text}}>{label||"Following"}</button>
    :<button className="tap" disabled={busy} onClick={onClick} style={{...base,background:"rgba(37,99,235,0.10)",border:`1.5px solid ${C.blue}`,padding:"7px 14px",fontWeight:700,color:C.text}}>{label||"Follow"}</button>;
}

function FollowRow({p,chip,right}){
  return(
    <div style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,marginBottom:8}}>
      <Avatar size={40} url={p.avatar_url}/>
      <div style={{flex:1,minWidth:0,fontSize:14,fontWeight:600,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
        {p.display_name||"Rider"}
        {chip&&<span style={{display:"inline-block",marginLeft:8,padding:"2px 7px",borderRadius:6,background:C.surface,border:`1px solid ${C.border}`,color:C.muted,fontSize:10,fontWeight:600,verticalAlign:1}}>Follows you</span>}
      </div>
      {right}
    </div>
  );
}

function FollowScreen({user,onBack,onChanged,startTab}){
  const [view,setView]=useState("list");
  const [tab,setTab]=useState(startTab||"Followers");
  const [data,setData]=useState(null);
  const [q,setQ]=useState("");
  const [results,setResults]=useState(null);
  const [busyId,setBusyId]=useState(null);

  const load=useCallback(()=>{
    supabase.rpc("list_connections").then(({data:d,error})=>{
      if(error){console.log(error);setData(x=>x||{followers:[],following:[]});return;}
      setData({followers:d?.followers||[],following:d?.following||[]});
    });
  },[]);
  useEffect(()=>{load();},[load]);

  useEffect(()=>{
    if(view!=="find")return;
    const term=q.trim();
    if(term.length<2){setResults(null);return;}
    const t=setTimeout(()=>{
      supabase.rpc("search_riders",{p_q:term}).then(({data:d,error})=>{if(!error&&Array.isArray(d))setResults(d);else setResults([]);});
    },250);
    return()=>clearTimeout(t);
  },[q,view]);

  const toggle=async(id,isFollowing)=>{
    setBusyId(id);
    const{error}=await supabase.rpc(isFollowing?"unfollow_user":"follow_user",{p_id:id});
    setBusyId(null);
    if(error){alert(error.message);return;}
    setResults(r=>r?r.map(x=>x.user_id===id?{...x,i_follow:!isFollowing}:x):r);
    load();onChanged&&onChanged();
  };

  const header=(title,right,back)=>(
    <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
      <button className="tap" onClick={back} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
      <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>{title}</div>
      {right}
    </div>
  );

  // ── find riders
  if(view==="find")return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      {header("Find riders",null,()=>{setView("list");setQ("");setResults(null);})}
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 24px"}}>
        <div style={{display:"flex",alignItems:"center",gap:10,border:`1.5px solid ${C.blue}`,borderRadius:10,padding:"12px 14px",background:C.surface,marginBottom:16}}>
          <Icon.Search size={18}/>
          <input autoFocus value={q} onChange={e=>setQ(e.target.value)} style={{flex:1,minWidth:0,border:"none",outline:"none",background:"transparent",fontSize:15,color:C.text}}/>
        </div>
        {results===null?null:results.length===0?(
          <div style={{textAlign:"center",padding:"32px 20px",fontSize:13,color:C.mutedL}}>No riders found</div>
        ):results.map(p=>(
          <FollowRow key={p.user_id} p={p} right={<FollowBtn following={p.i_follow} busy={busyId===p.user_id} onClick={()=>toggle(p.user_id,p.i_follow)}/>}/>
        ))}
      </div>
    </div>
  );

  // ── followers / following
  const list=data?(tab==="Followers"?data.followers:data.following):[];
  const left=data?(tab==="Followers"?`${data.followers.length} follower${data.followers.length===1?"":"s"}`:`${data.following.length} following`):"";
  const find=<button className="tap" onClick={()=>setView("find")} style={{display:"flex",alignItems:"center",gap:6,background:"#fff",border:`1.5px solid ${C.blue}`,borderRadius:10,padding:"7px 12px",color:C.blue,fontSize:13,fontWeight:600}}><Icon.Plus size={14} color={C.blue}/>Find</button>;
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      {header("Followers",find,onBack)}
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 24px"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
          <div style={{fontSize:12,fontWeight:600,color:C.text}}>{left}</div>
          <div style={{display:"flex",background:C.surface,borderRadius:8,padding:2,gap:2}}>
            {["Followers","Following"].map(n=>{
              const on=tab===n;
              return <button key={n} className="tap" onClick={()=>setTab(n)} style={{padding:"5px 10px",borderRadius:6,background:on?"#fff":"transparent",border:"none",fontSize:12,fontWeight:on?600:400,color:on?C.text:C.muted,boxShadow:on?"0 1px 4px rgba(0,0,0,0.08)":"none"}}>{n}</button>;
            })}
          </div>
        </div>
        {data===null?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:list.length===0?(
          <div style={{textAlign:"center",padding:"48px 20px",color:C.muted}}>
            <Icon.Users size={36} color={C.mutedL}/>
            <div style={{fontSize:15,fontWeight:500,marginTop:12,marginBottom:4,color:C.text}}>{tab==="Followers"?"No followers yet":"Not following anyone yet"}</div>
            <div style={{fontSize:13,color:C.mutedL}}>{tab==="Followers"?"Riders who follow you show up here":"Tap Find to follow a rider"}</div>
          </div>
        ):list.map(p=>tab==="Followers"
          ?<FollowRow key={p.user_id} p={p} right={<FollowBtn following={p.i_follow} label={p.i_follow?"Following":"Follow back"} busy={busyId===p.user_id} onClick={()=>toggle(p.user_id,p.i_follow)}/>}/>
          :<FollowRow key={p.user_id} p={p} chip={p.follows_me} right={<FollowBtn following={true} busy={busyId===p.user_id} onClick={()=>toggle(p.user_id,true)}/>}/>
        )}
      </div>
    </div>
  );
}

const TROPHY_MEDAL={
  1:{name:"Gold",col:"#C9A227",bg:"#FFFBEB"},
  2:{name:"Silver",col:"#9AA0A6",bg:"#F4F5F6"},
  3:{name:"Bronze",col:"#AD8158",bg:"#FBF3EC"},
};
function TrophyCrown({size,color}){
  return <svg width={size} height={size*20/24} viewBox="0 0 24 20"><path d="M3 19l-1.5-10L7 13l5-9 5 9 5.5-4L20 19H3z" fill={color} stroke={color} strokeLinejoin="round" strokeWidth="1"/><rect x="3" y="17" width="17" height="2.6" rx="1" fill={color}/></svg>;
}
function TrophyMedal({pos,count}){
  const m=TROPHY_MEDAL[pos],has=count>0;
  return(
    <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center"}}>
      <div style={{width:64,height:64,borderRadius:"50%",border:has?`3px solid ${m.col}`:`1.5px dashed ${C.mutedL}`,background:has?m.bg:"#fff",display:"flex",alignItems:"center",justifyContent:"center"}}><TrophyCrown size={30} color={has?m.col:C.mutedL}/></div>
      <div style={{fontSize:26,fontWeight:800,color:has?C.text:C.mutedL,lineHeight:1,marginTop:10}}>{count}</div>
      <div style={{fontSize:11,fontWeight:600,color:has?C.muted:C.mutedL,marginTop:3}}>{m.name}</div>
    </div>
  );
}
function TrophyDot({pos}){
  const m=TROPHY_MEDAL[pos];
  return <div style={{width:22,height:22,borderRadius:"50%",background:m.bg,border:`2px solid ${m.col}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><TrophyCrown size={11} color={m.col}/></div>;
}

function TrophyRow({r,meAvatar}){
  const [open,setOpen]=useState(false);
  const won=r.result==="won",lost=r.result==="lost";
  const pos=lost?2:1;
  const score=`${r.me_wins}–${r.them_wins}`;
  const label=won?`Won ${score}`:lost?`Lost ${score}`:`Draw ${score}`;
  const col=won?C.green:lost?C.red:C.muted;
  const sum={meWins:r.me_wins,themWins:r.them_wins,winner:won?"me":lost?"them":"draw"};
  return(
    <div style={{border:`${open?1.5:1}px solid ${open?C.blue:C.border}`,borderRadius:12,marginBottom:8,overflow:"hidden"}}>
      <button className="tap" onClick={()=>setOpen(o=>!o)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:"none",border:"none",textAlign:"left"}}>
        <Avatar size={40} url={r.other_avatar}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:14,fontWeight:600,color:C.text}}>You vs {r.other_name}</div>
          <div style={{fontSize:12,color:C.muted,marginTop:2}}>{timeAgo(r.ended_at)}</div>
        </div>
        <div style={{fontSize:13,fontWeight:700,color:col}}>{label}</div>
        <TrophyDot pos={pos}/>
        {open?<Icon.ChevronUp size={16} color={C.muted}/>:<Icon.ChevronDown size={16} color={C.mutedL}/>}
      </button>
      {open&&(
        <div style={{borderTop:`1px solid ${C.border}`,paddingTop:6}}>
          <H2hPodium sum={sum} otherName={r.other_name} meAvatar={meAvatar} otherAvatar={r.other_avatar} bare/>
        </div>
      )}
    </div>
  );
}

function TrophyCabinetScreen({user,onBack}){
  const [rows,setRows]=useState(null);
  const [meAvatar,setMeAvatar]=useState(null);
  useEffect(()=>{
    supabase.rpc("list_trophy_h2h").then(({data,error})=>{if(error){console.log(error);setRows([]);return;}setRows(Array.isArray(data)?data:[]);});
    supabase.from("profiles").select("avatar_url").eq("id",user.id).single().then(({data})=>{if(data)setMeAvatar(data.avatar_url||null);});
  },[user.id]);
  const list=rows||[];
  const gold=list.filter(r=>r.result!=="lost").length;
  const silver=list.filter(r=>r.result==="lost").length;
  const{rows:titleRows}=useRivlTitles(user);
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>Trophy cabinet</div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 24px"}}>
        <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:"18px 10px 16px",display:"flex",marginBottom:18}}>
          <TrophyMedal pos={2} count={silver}/>
          <TrophyMedal pos={1} count={gold}/>
          <TrophyMedal pos={3} count={0}/>
        </div>
        <div style={{marginBottom:22}}><BadgesScreen bare user={user} rows={titleRows}/></div>
        <EarnedBadges user={user}/>
        <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Head to head</div>
        {rows===null?<div style={{padding:30,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:list.length===0?(
          <div style={{textAlign:"center",padding:"32px 20px",color:C.muted}}>
            <div style={{fontSize:15,fontWeight:500,marginBottom:4,color:C.text}}>No medals yet</div>
            <div style={{fontSize:13,color:C.mutedL}}>Finish a head to head to earn one</div>
          </div>
        ):list.map(r=><TrophyRow key={r.id} r={r} meAvatar={meAvatar}/>)}
      </div>
    </div>
  );
}

const HOWTO_KEY=uid=>`gate_howto_seen_${uid||"anon"}`;
function TouchLock({title,sub,label,foot,dim,onUnlock}){
  const timer=useRef(null);
  const [holding,setHolding]=useState(false);
  const begin=e=>{e.preventDefault();setHolding(true);clearTimeout(timer.current);timer.current=setTimeout(()=>{setHolding(false);onUnlock&&onUnlock();},1500);};
  const end=()=>{setHolding(false);clearTimeout(timer.current);};
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  return(
    <div onContextMenu={e=>e.preventDefault()} style={{position:"fixed",inset:0,zIndex:9000,background:dim?"rgba(26,26,26,0.18)":"transparent",display:"flex",flexDirection:"column",justifyContent:"flex-end",padding:"0 12px calc(env(safe-area-inset-bottom, 0px) + 34px)",touchAction:"none",userSelect:"none",WebkitUserSelect:"none",WebkitTouchCallout:"none"}}>
      <div style={{background:"#262626",border:"1px solid rgba(255,255,255,0.14)",borderRadius:20,padding:16,boxShadow:"0 10px 30px rgba(0,0,0,0.35)"}}>
        <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:14}}>
          <div style={{width:42,height:42,borderRadius:12,background:"rgba(255,255,255,0.1)",border:"1px solid rgba(255,255,255,0.16)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
          </div>
          <div>
            <div style={{fontSize:16,fontWeight:800,color:"#fff"}}>{title}</div>
            <div style={{fontSize:12,color:"rgba(255,255,255,0.6)",marginTop:2,lineHeight:1.35}}>{sub}</div>
          </div>
        </div>
        <div onPointerDown={begin} onPointerUp={end} onPointerLeave={end} onPointerCancel={end} style={{position:"relative",overflow:"hidden",width:"100%",background:"rgba(255,255,255,0.12)",border:"1px solid rgba(255,255,255,0.24)",borderRadius:12,padding:14,color:"#fff",fontSize:14,fontWeight:700,textAlign:"center",touchAction:"none"}}>
          <div style={{position:"absolute",left:0,top:0,bottom:0,width:holding?"100%":"0%",background:"rgba(255,255,255,0.28)",transition:holding?"width 1.5s linear":"none"}}/>
          <span style={{position:"relative"}}>{label||"Hold to unlock"}</span>
        </div>
        {foot&&<div style={{fontSize:11,color:"rgba(255,255,255,0.45)",textAlign:"center",marginTop:10}}>{foot}</div>}
      </div>
    </div>
  );
}

function HoldCancelBtn({onCancel}){
  const timer=useRef(null);
  const [holding,setHolding]=useState(false);
  const begin=e=>{e.preventDefault();setHolding(true);clearTimeout(timer.current);timer.current=setTimeout(()=>{setHolding(false);onCancel&&onCancel();},1500);};
  const end=()=>{setHolding(false);clearTimeout(timer.current);};
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  return(
    <div onContextMenu={e=>e.preventDefault()} style={{userSelect:"none",WebkitUserSelect:"none",WebkitTouchCallout:"none"}}>
      <div onPointerDown={begin} onPointerUp={end} onPointerLeave={end} onPointerCancel={end} style={{position:"relative",overflow:"hidden",width:"100%",background:"transparent",border:"1.5px solid rgba(248,113,113,0.7)",borderRadius:14,padding:15,color:"#F87171",fontSize:15,fontWeight:700,textAlign:"center",touchAction:"none"}}>
        <div style={{position:"absolute",left:0,top:0,bottom:0,width:holding?"100%":"0%",background:"rgba(248,113,113,0.28)",transition:holding?"width 1.5s linear":"none"}}/>
        <span style={{position:"relative"}}>Hold to cancel run</span>
      </div>
      <div style={{textAlign:"center",fontSize:11,color:"rgba(255,255,255,0.45)",marginTop:9}}>Nothing is saved if you cancel</div>
    </div>
  );
}

function HowItWorksScreen({onClose}){
  const steps=[
    {Ic:Icon.Location,t:"Make a stage",b:"Stand at the top and tap Place Start Gate. Ride the trail, then tap Place Finish Gate at the bottom. Name it and tap Create Stage."},
    {Ic:Icon.Flag,t:"Race it",b:"Open a stage and tap Race Stage. Get 30–40 m from the start gate, no closer, then tap Arm Start Gate."},
    {Ic:Icon.Lightning,t:"Ride through the gates",b:"Your time starts when you cross the start gate and stops at the finish. No tapping needed."}
  ];
  return(
    <div style={{position:"fixed",inset:0,zIndex:9999,background:"#fff",display:"flex",flexDirection:"column",overflowY:"auto"}}>
      <div style={{padding:"calc(env(safe-area-inset-top, 0px) + 40px) 20px 0",display:"flex",alignItems:"center",gap:7}}>
        <svg width="18" height="18" viewBox="0 0 24 24"><polygon points="13,2 3,14 12,14 11,22 21,10 12,10" fill={C.blue}/></svg>
        <span style={{fontSize:17,fontWeight:800,letterSpacing:1.5,color:C.text}}>Rivl</span>
      </div>
      <div style={{padding:"22px 20px 0"}}>
        <div style={{fontSize:26,fontWeight:800,color:C.text}}>How Rivl works</div>
        <div style={{fontSize:14,color:C.muted,marginTop:6}}>Make a stage, then race it.</div>
      </div>
      <div style={{padding:"22px 20px 0",display:"flex",flexDirection:"column",gap:12}}>
        {steps.map((s,i)=>(
          <div key={i} style={{display:"flex",gap:14,background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,padding:16}}>
            <div style={{width:44,height:44,borderRadius:12,background:`${C.blue}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><s.Ic size={22} color={C.blue}/></div>
            <div style={{flex:1}}>
              <div style={{fontSize:11,fontWeight:800,color:C.blue}}>STEP {i+1}</div>
              <div style={{fontSize:16,fontWeight:700,color:C.text,marginTop:2}}>{s.t}</div>
              <div style={{fontSize:13,color:C.muted,marginTop:4,lineHeight:1.45}}>{s.b}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{marginTop:"auto",padding:"24px 20px calc(env(safe-area-inset-bottom, 0px) + 28px)"}}>
        <button className="tap" onClick={onClose} style={{width:"100%",background:C.blue,border:"none",borderRadius:14,padding:15,color:"#fff",fontSize:15,fontWeight:700}}>Got it</button>
      </div>
    </div>
  );
}

const GPS_GOOD_M=10,GPS_FAIR_M=25;
// ── Location: is the phone letting Rivl use GPS? Shared by the map, race screen and setup sheets
const LOC_KEY="rivl_loc"; // "asked" once we've asked for location, "skipped" if they tapped Not now
const locStore={state:null,subs:new Set()}; // null = fine (or not known yet), "blocked", "skipped"
function setLocState(s){if(locStore.state===s)return;locStore.state=s;locStore.subs.forEach(f=>f(s));}
function useLocState(){const [s,setS]=useState(locStore.state);useEffect(()=>{locStore.subs.add(setS);setS(locStore.state);return()=>{locStore.subs.delete(setS);};},[]);return s;}
function locAsk(){
  try{localStorage.setItem(LOC_KEY,"asked");}catch(e){}
  return new Promise(res=>{
    if(!navigator.geolocation){res(false);return;}
    navigator.geolocation.getCurrentPosition(()=>{setLocState(null);res(true);},err=>{setLocState(err&&err.code===1?"blocked":locStore.state==="skipped"?null:locStore.state);res(false);},{enableHighAccuracy:true,timeout:15000,maximumAge:0});
  });
}
const locSheetBg={position:"fixed",inset:0,zIndex:9600,background:"rgba(0,0,0,0.45)",display:"flex",alignItems:"flex-end"};
const locSheet={width:"100%",maxHeight:"92%",overflowY:"auto",background:"#fff",color:C.text,borderRadius:"24px 24px 0 0",padding:"12px 20px calc(26px + env(safe-area-inset-bottom))"};
const locGrab=<div style={{width:36,height:5,borderRadius:3,background:"#DADAD6",margin:"0 auto 14px"}}/>;
const locBtn={marginTop:20,width:"100%",border:"none",borderRadius:14,padding:15,fontSize:15,fontWeight:800,background:C.blue,color:"#fff"};
const locGhost={marginTop:10,width:"100%",border:"1.5px solid #E2E2DE",background:"#fff",borderRadius:14,padding:13,fontSize:14,fontWeight:700,color:C.text};
// First open: explain why, then let the phone ask
function LocIntroSheet({onDone}){
  const [busy,setBusy]=useState(false);
  const tick=t=><div style={{display:"flex",gap:10,alignItems:"flex-start",fontSize:13.5,lineHeight:1.4}}><span style={{width:22,height:22,borderRadius:"50%",background:"#F0FDF4",color:"#15803D",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:800,flexShrink:0}}>✓</span><span>{t}</span></div>;
  return(
    <div style={locSheetBg}>
      <div style={locSheet}>
        {locGrab}
        <div style={{width:64,height:64,borderRadius:20,background:"#EFF6FF",display:"flex",alignItems:"center",justifyContent:"center",margin:"6px auto 14px"}}><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/></svg></div>
        <div style={{fontSize:20,fontWeight:800,textAlign:"center"}}>Turn on your location</div>
        <div style={{fontSize:14,color:C.muted,lineHeight:1.45,textAlign:"center",margin:"8px auto 0",maxWidth:300}}>Rivl uses your phone's GPS to time your runs and show stages near you.</div>
        <div style={{margin:"18px 0 0",display:"flex",flexDirection:"column",gap:10}}>{tick("Starts and stops the timer at the gates")}{tick("Shows where you are on the map")}{tick("Only used while Rivl is open")}</div>
        <button className="tap" disabled={busy} onClick={async()=>{setBusy(true);onDone(true);await locAsk();}} style={locBtn}>Allow location</button>
        <button className="tap" onClick={()=>{try{localStorage.setItem(LOC_KEY,"skipped");}catch(e){}setLocState("skipped");onDone(false);}} style={locGhost}>Not now</button>
        <div style={{fontSize:12,color:"#9A9A9A",textAlign:"center",marginTop:12}}>Your phone will ask next. Tap <b>Allow</b>.</div>
      </div>
    </div>
  );
}
// Location blocked: step by step for their phone
function LocFixSheet({onClose}){
  const [os,setOs]=useState(()=>/android/i.test(navigator.userAgent||"")?"and":"ios");
  const [busy,setBusy]=useState(false);
  const [msg,setMsg]=useState("");
  const path=t=><span style={{display:"inline-block",background:"#F5F5F5",border:"1px solid #E6E6E6",borderRadius:6,padding:"1px 6px",fontSize:12.5,fontWeight:600,marginTop:4}}>{t}</span>;
  const steps=os==="ios"?[
    <>Open <b>Settings</b> and go to<br/>{path("Privacy & Security › Location Services")}</>,
    <>Scroll down, tap <b>Safari Websites</b> and choose <b>While Using the App</b><br/>Make sure <b>Precise Location</b> is on, so your times are accurate</>,
    <>Come back here and tap <b>Try again</b></>
  ]:[
    <>Tap the <b>lock</b> or <b>settings</b> icon left of the web address</>,
    <>Tap <b>Permissions</b> (or Site settings)<br/>{path("Location › Allow")}</>,
    <>Check location is on for the phone<br/>{path("Settings › Location › On")}</>,
    <>Come back here and tap <b>Try again</b></>
  ];
  const tab=(k,t)=><button className="tap" onClick={()=>setOs(k)} style={{flex:1,border:"none",borderRadius:9,padding:8,fontSize:13,fontWeight:600,background:os===k?"#fff":"transparent",color:os===k?C.text:C.muted,boxShadow:os===k?"0 1px 3px rgba(0,0,0,0.1)":"none"}}>{t}</button>;
  const retry=async()=>{setBusy(true);setMsg("");const ok=await locAsk();setBusy(false);if(ok)onClose();else setMsg("Still blocked. Check the steps above. If you've changed it, close Rivl fully and open it again.");};
  return(
    <div style={locSheetBg} onClick={onClose}>
      <div style={locSheet} onClick={e=>e.stopPropagation()}>
        {locGrab}
        <div style={{fontSize:20,fontWeight:800,textAlign:"center"}}>Turn location on</div>
        <div style={{fontSize:14,color:C.muted,lineHeight:1.45,textAlign:"center",margin:"8px auto 0",maxWidth:300}}>Your phone is blocking location for Rivl. It takes about a minute to fix.</div>
        <div style={{display:"flex",background:"#F2F2F0",borderRadius:12,padding:3,margin:"16px 0 14px"}}>{tab("ios","iPhone")}{tab("and","Android")}</div>
        <div style={{border:"1px solid #E6E6E6",borderRadius:14,overflow:"hidden"}}>
          {steps.map((s,i)=>(
            <div key={i} style={{display:"flex",gap:12,padding:"12px 14px",borderBottom:i<steps.length-1?"1px solid #E6E6E6":"none",fontSize:13.5,lineHeight:1.4}}>
              <div style={{width:24,height:24,borderRadius:"50%",background:C.blue,color:"#fff",fontSize:12,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{i+1}</div>
              <div>{s}</div>
            </div>
          ))}
        </div>
        {msg&&<div style={{fontSize:13,color:C.red,textAlign:"center",marginTop:12}}>{msg}</div>}
        <button className="tap" disabled={busy} onClick={retry} style={locBtn}>{busy?"Checking…":"Try again"}</button>
        <button className="tap" onClick={onClose} style={locGhost}>Close</button>
      </div>
    </div>
  );
}
// "Location is off" banner (map + race screen). Shows nothing when location is fine.
function LocOffBanner({style}){
  const s=useLocState();
  const [fix,setFix]=useState(false);
  if(!s)return null;
  const skipped=s==="skipped";
  return(
    <>
      <div style={{background:"#fff",borderRadius:14,padding:"11px 12px",display:"flex",gap:10,alignItems:"center",boxShadow:"0 4px 18px rgba(0,0,0,0.14)",fontSize:13,lineHeight:1.35,textAlign:"left",...(style||{})}}>
        <div style={{width:34,height:34,borderRadius:10,background:"#FEF2F2",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s7-6.2 7-12a7 7 0 0 0-11.5-5.4"/><path d="M5.2 7.5A7 7 0 0 0 5 10c0 5.8 7 12 7 12"/><path d="M3 3l18 18"/></svg></div>
        <div style={{flex:1,minWidth:0}}><div style={{fontSize:13.5,fontWeight:700,color:C.text}}>Location is off</div><div style={{color:C.muted}}>The map can't find you or time runs</div></div>
        <button className="tap" onClick={()=>skipped?locAsk():setFix(true)} style={{background:C.blue,color:"#fff",border:"none",borderRadius:10,padding:"8px 12px",fontSize:13,fontWeight:700,flexShrink:0}}>{skipped?"Turn on":"Fix it"}</button>
      </div>
      {fix&&<LocFixSheet onClose={()=>setFix(false)}/>}
    </>
  );
}
function GpsPill({acc}){
  const ls=useLocState();
  if(ls)return <LocOffBanner style={{marginBottom:16,maxWidth:340,boxShadow:"none",border:`1px solid ${C.border}`}}/>;
  return <GpsPillV1 acc={acc}/>;
}
function GpsPillV1({acc}){
  if(typeof acc!=="number")return null;
  const lvl=acc<=GPS_GOOD_M?{c:C.green,t:"GPS good"}:acc<=GPS_FAIR_M?{c:"#D97706",t:"GPS settling"}:{c:C.red,t:"GPS weak"};
  return(
    <div style={{display:"inline-flex",alignItems:"center",gap:8,background:`${lvl.c}12`,border:`1px solid ${lvl.c}55`,borderRadius:999,padding:"7px 14px",marginBottom:20}}>
      <div style={{width:8,height:8,borderRadius:"50%",background:lvl.c,boxShadow:`0 0 0 4px ${lvl.c}22`}}/>
      <div style={{fontSize:13,fontWeight:600,color:lvl.c}}>{lvl.t}</div>
      {null}
    </div>
  );
}
function GroupMapScreen({group,stages,user,units,onBack,onAddStages}){
  const [tm,setTm]=useState(null);   // team_map: every stage the team has ridden, and who rode it
  useEffect(()=>{
    let off=false;
    supabase.rpc('team_map',{p_group_id:group.id}).then(({data,error})=>{
      if(off)return;
      setTm(!error&&data&&Array.isArray(data.stages)?data:{members:[],stages:[]});
    });
    return()=>{off=true;};
  },[group.id]);
  const [groupStageIds,setGroupStageIds]=useState(null);
  const isCreator=group.created_by===user.id;
  const [riderSel,setRiderSel]=useState(null);   // null = everyone, else a member's user id
  useEffect(()=>{
    supabase.from('group_stages').select('stage_id').eq('group_id',group.id).then(({data})=>{
      setGroupStageIds((data||[]).map(s=>s.stage_id));
    });
  },[group.id]);
  const allIds=groupStageIds&&tm?[...new Set([...groupStageIds.map(String),...tm.stages.map(x=>String(x.stage_id))])]:null;
  const groupStages=allIds?stages.filter(s=>allIds.includes(String(s.id))):[];
  const riderIdsOf=s=>{const x=tm&&tm.stages.find(y=>String(y.stage_id)===String(s.id));return x?x.riders:[];};
  const memberName=id=>{const m=tm&&tm.members.find(y=>y.user_id===id);return m&&m.name?m.name:"A rider";};
  const sel=riderSel&&tm&&tm.members.some(m=>m.user_id===riderSel)?riderSel:null;
  const shownStages=sel?groupStages.filter(s=>riderIdsOf(s).includes(sel)):groupStages;
  const chipMembers=tm?[...tm.members].sort((a,b)=>(b.user_id===user.id)-(a.user_id===user.id)):[];
  const chipName=m=>m.user_id===user.id?"You":(m.name||"Rider");
  const selMember=sel?tm.members.find(m=>m.user_id===sel):null;
  const totalM=shownStages.reduce((a,s)=>a+stageLengthM(s),0);
  const totalTxt=units==="imperial"?`${(totalM/1609.34).toFixed(1)} mi`:`${(totalM/1000).toFixed(1)} km`;
  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>{group.name} · Map</div>
        {isCreator&&<button className="tap" onClick={onAddStages} style={{display:"flex",alignItems:"center",gap:6,background:"#fff",border:`1.5px solid ${C.blue}`,borderRadius:10,padding:"7px 12px",color:C.blue,fontSize:13,fontWeight:600}}><Icon.Plus size={14} color={C.blue}/>Add</button>}
      </div>
      <div style={{flex:1,position:"relative"}}>
        {(groupStageIds===null||tm===null)?(
          <div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>
        ):groupStages.length===0?(
          <div style={{padding:"48px 20px",textAlign:"center",color:C.muted}}>
            <Icon.Map size={32} color={C.mutedL}/>
            <div style={{fontSize:15,fontWeight:500,marginTop:12,marginBottom:4,color:C.text}}>No stages yet</div>
            <div style={{fontSize:13,color:C.mutedL}}>{isCreator?"Stages show up here when anyone in the team rides them, or tap Add to pick one":"Stages show up here when anyone in the team rides them"}</div>
          </div>
        ):(
          <>
            <MapboxStyleMap center={groupStages[0].start} zoom={12} stages={groupStages} visibleIds={sel?shownStages.map(s=>String(s.id)):null} onStagePress={s=>{const names=riderIdsOf(s).map(memberName);alert(`${s.name}\n${formatDist(haversine(s.start,s.finish))}${names.length?`\nRidden by ${names.join(", ")}`:""}`);}}/>
            {chipMembers.length>1&&<div style={{position:"absolute",top:12,left:0,right:0,zIndex:5,padding:"0 12px",display:"flex",gap:8,overflowX:"auto",scrollbarWidth:"none",pointerEvents:"none"}}>
              {[{user_id:null},...chipMembers].map(m=>{const on=m.user_id===sel;return <button key={m.user_id||"all"} className="tap" onClick={()=>setRiderSel(m.user_id)} style={{pointerEvents:"auto",flexShrink:0,border:on?"none":`1px solid ${C.border}`,background:on?C.blue:"#fff",color:on?"#fff":C.text,borderRadius:999,padding:"7px 14px",fontSize:13,fontWeight:700,boxShadow:"0 1px 4px rgba(0,0,0,0.12)"}}>{m.user_id?chipName(m):"All"}</button>;})}
            </div>}
            <div style={{position:"absolute",left:12,right:12,bottom:24,zIndex:5,background:"#fff",borderRadius:16,padding:"14px 16px",boxShadow:"0 4px 18px rgba(0,0,0,0.16)",display:"flex",alignItems:"center",gap:14}}>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5}}>{selMember?`Ridden by ${chipName(selMember)}`:"Everywhere the team has ridden"}</div>
                <div style={{marginTop:3}}><span style={{fontSize:22,fontWeight:800,color:C.text}}>{shownStages.length}</span><span style={{fontSize:13,color:C.muted,marginLeft:6}}>{shownStages.length===1?"stage":"stages"}{totalM>0?` · ${totalTxt}`:""}</span></div>
              </div>
              <div style={{display:"flex"}}>{(selMember?[selMember]:(tm?tm.members:[]).slice(0,4)).map((m,i)=><div key={m.user_id} style={{marginLeft:i?-8:0,border:"2px solid #fff",borderRadius:"50%",display:"flex"}}><Avatar size={32} url={m.avatar_url}/></div>)}</div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Fatigue ───────────────────────────────────────────────────────────────────
const FADE_MIN_DAYS=4;
const FADE_SLOW_PCT=1;
const DEM_ZOOM=14;
const M_TO_FT=3.28084;

const fatCommas=v=>String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const fatSigned=v=>(v>=0?'+':'-')+Math.abs(v).toFixed(1)+'%';

const demHeight=(r,g,b)=>-10000+((r*65536+g*256+b)*0.1);

function lngLatToTile(lng,lat,z){
  const n=2**z,s=Math.sin(lat*Math.PI/180);
  return{x:(lng+180)/360*n,y:(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n};
}

function descentFromProfile(elev,win=3){
  if(!elev||elev.length<3)return 0;
  const sm=elev.map((_,i)=>{const w=Math.min(win,i,elev.length-1-i);let s=0,c=0;for(let k=i-w;k<=i+w;k++){s+=elev[k];c++;}return s/c;});
  let down=0;
  for(let i=1;i<sm.length;i++){const d=sm[i]-sm[i-1];if(d<0)down-=d;}
  return down;
}

const demTiles={};
function demTile(z,x,y){
  const key=`${z}/${x}/${y}`;
  if(!demTiles[key]){
    demTiles[key]=new Promise(res=>{
      const img=new Image();img.crossOrigin='anonymous';
      img.onload=()=>{try{const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;const cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(img,0,0);res(cx.getImageData(0,0,img.width,img.height));}catch(e){res(null);}};
      img.onerror=()=>res(null);
      img.src=`https://api.mapbox.com/v4/mapbox.mapbox-terrain-dem-v1/${key}.pngraw?access_token=${import.meta.env.VITE_MAPBOX_TOKEN}`;
    });
  }
  return demTiles[key];
}

async function elevationAt(lat,lng){
  const t=lngLatToTile(lng,lat,DEM_ZOOM),tx=Math.floor(t.x),ty=Math.floor(t.y);
  const img=await demTile(DEM_ZOOM,tx,ty);
  if(!img)return null;
  const sz=img.width,px=(t.x-tx)*sz-0.5,py=(t.y-ty)*sz-0.5;
  const x0=Math.max(0,Math.min(sz-2,Math.floor(px))),y0=Math.max(0,Math.min(sz-2,Math.floor(py)));
  const ax=Math.max(0,Math.min(1,px-x0)),ay=Math.max(0,Math.min(1,py-y0));
  const h=(xx,yy)=>{const i=(yy*sz+xx)*4;return demHeight(img.data[i],img.data[i+1],img.data[i+2]);};
  return h(x0,y0)*(1-ax)*(1-ay)+h(x0+1,y0)*ax*(1-ay)+h(x0,y0+1)*(1-ax)*ay+h(x0+1,y0+1)*ax*ay;
}

const DESC_KEY='gate_descent_ft_v1';
const readDescCache=()=>{try{return JSON.parse(localStorage.getItem(DESC_KEY)||'{}');}catch(e){return {};}};
const writeDescCache=o=>{try{localStorage.setItem(DESC_KEY,JSON.stringify(o));}catch(e){}};

async function stageDescentFt(stage){
  const line=stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish];
  if(!line||line.length<2||!line[0]||!line[line.length-1])return null;
  const cum=[0];for(let i=1;i<line.length;i++)cum.push(cum[i-1]+haversine(line[i-1],line[i]));
  const total=cum[cum.length-1];
  if(total<20)return null;
  const sig=`${line.length}:${Math.round(total)}`;
  const cache=readDescCache(),hit=cache[stage.id];
  if(hit&&hit.sig===sig)return hit.ft;
  const step=Math.max(12,total/400),pts=[];
  for(let d=0,seg=0;d<=total;d+=step){
    while(seg<line.length-2&&cum[seg+1]<d)seg++;
    const span=cum[seg+1]-cum[seg],u=span>0?(d-cum[seg])/span:0;
    pts.push({lat:line[seg].lat+(line[seg+1].lat-line[seg].lat)*u,lng:line[seg].lng+(line[seg+1].lng-line[seg].lng)*u});
  }
  const elev=[];
  for(const p of pts){const e=await elevationAt(p.lat,p.lng);if(e===null)return null;elev.push(e);}
  const ft=Math.round(descentFromProfile(elev)*M_TO_FT/10)*10;
  cache[stage.id]={ft,sig};writeDescCache(cache);
  return ft;
}

const STEEP_WINDOW_M=50; // "gradient" = the steepest stretch of this length
const STEEP_KEY='gate_steep_pct_v1';
const readSteepCache=()=>{try{return JSON.parse(localStorage.getItem(STEEP_KEY)||'{}');}catch(e){return {};}};
const writeSteepCache=o=>{try{localStorage.setItem(STEEP_KEY,JSON.stringify(o));}catch(e){}};
// Steepest downhill gradient (%) over any 50 m stretch of the stage line. null if it can't be worked out.
async function stageSteepPct(stage){
  const line=stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish];
  if(!line||line.length<2||!line[0]||!line[line.length-1])return null;
  const cum=[0];for(let i=1;i<line.length;i++)cum.push(cum[i-1]+haversine(line[i-1],line[i]));
  const total=cum[cum.length-1];
  if(total<STEEP_WINDOW_M)return null;
  const sig=`${line.length}:${Math.round(total)}`;
  const cache=readSteepCache(),hit=cache[stage.id];
  if(hit&&hit.sig===sig)return hit.pct;
  const step=Math.max(10,total/500),pts=[];
  for(let d=0,seg=0;d<=total;d+=step){
    while(seg<line.length-2&&cum[seg+1]<d)seg++;
    const span=cum[seg+1]-cum[seg],u=span>0?(d-cum[seg])/span:0;
    pts.push({d,lat:line[seg].lat+(line[seg+1].lat-line[seg].lat)*u,lng:line[seg].lng+(line[seg+1].lng-line[seg].lng)*u});
  }
  const elev=[];
  for(const p of pts){const e=await elevationAt(p.lat,p.lng);if(e===null)return null;elev.push(e);}
  const sm=elev.map((_,i)=>{const a=Math.max(0,i-1),b=Math.min(elev.length-1,i+1);let s=0;for(let k=a;k<=b;k++)s+=elev[k];return s/(b-a+1);});
  let best=0;
  for(let i=0,j=0;i<pts.length;i++){
    if(j<i)j=i;
    while(j<pts.length-1&&pts[j].d-pts[i].d<STEEP_WINDOW_M)j++;
    const run=pts[j].d-pts[i].d;
    if(run<STEEP_WINDOW_M*0.9)break;
    const g=(sm[i]-sm[j])/run*100;
    if(g>best)best=g;
  }
  const pct=Math.round(best);
  cache[stage.id]={pct,sig};writeSteepCache(cache);
  return pct;
}

function useStageDescents(grouped,stages){
  const [map,setMap]=useState(null);
  const ids=grouped?Object.keys(grouped).sort().join(','):'';
  useEffect(()=>{
    if(!grouped)return;
    let off=false;
    (async()=>{
      const out={};
      for(const id of Object.keys(grouped)){
        const s=stages.find(x=>String(x.id)===String(id));
        if(!s)continue;
        let ft=null;try{ft=await stageDescentFt(s);}catch(e){}
        if(off)return;
        if(ft)out[id]=ft;
      }
      setMap(out);
    })();
    return()=>{off=true;};
  },[ids,stages.length]);
  return map;
}

const dayStart=d=>{const x=new Date(d);return new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime();};
const weekStart=d=>{const x=new Date(d),dow=(x.getDay()+6)%7;return new Date(x.getFullYear(),x.getMonth(),x.getDate()-dow).getTime();};

function fatigueModel(grouped,descents,mode='day'){
  if(!grouped||!descents)return null;
  const keyOf=mode==='week'?weekStart:dayStart,buckets={};
  Object.keys(grouped).forEach(id=>{
    const ft=descents[id];if(!ft)return;
    const runs=grouped[id],avg=runs.length>=3?runs.reduce((s,r)=>s+r.time_ms,0)/runs.length:null;
    runs.forEach(r=>{
      const k=keyOf(r.created_at),b=buckets[k]||(buckets[k]={t:k,ft:0,offs:[]});
      b.ft+=ft;if(avg)b.offs.push((r.time_ms-avg)/avg*100);
    });
  });
  const all=Object.values(buckets).sort((a,b)=>a.t-b.t).map(b=>({t:b.t,ft:Math.round(b.ft),off:b.offs.length?b.offs.reduce((s,v)=>s+v,0)/b.offs.length:null}));
  const scored=all.filter(b=>b.off!==null);
  if(scored.length<FADE_MIN_DAYS)return{ready:false,count:scored.length,mode};
  const byFt=scored.slice().sort((a,b)=>a.ft-b.ft),half=byFt.slice(0,Math.ceil(byFt.length/2));
  const base=half.reduce((s,b)=>s+b.off,0)/half.length;
  // fade = slower than your own average by more than 1%; a fast "fresh" baseline never lowers that bar
  const slowDays=byFt.filter(b=>b.off>Math.max(FADE_SLOW_PCT,base+FADE_SLOW_PCT));
  // a slow day only counts as fatigue if you never held up on a day with as much or more descent
  const bad=slowDays.filter(b=>!byFt.some(o=>o!==b&&o.ft>=b.ft&&!slowDays.includes(o)));
  let line;
  if(bad.length===0)line=byFt[byFt.length-1].ft;
  else{
    const lowestBad=Math.min(...bad.map(b=>b.ft)),ok=byFt.filter(b=>b.ft<lowestBad&&!slowDays.includes(b));
    line=ok.length?ok[ok.length-1].ft:lowestBad*0.8;
  }
  line=Math.max(500,Math.round(line/100)*100);
  const items=all.slice(-6),cur=all[all.length-1];
  const prev=scored.filter(b=>b!==cur).slice(-5);
  const usual=prev.length?prev.reduce((s,b)=>s+b.off,0)/prev.length:0;
  const load=cur.ft/line,slower=cur.off!==null&&cur.off-usual>FADE_SLOW_PCT;
  const status=load<0.7?{label:'Room to ride more',color:C.blue}:load<=1.1?{label:'On target',color:C.green}:slower?{label:'Over-riding',color:C.red}:{label:'Pushing it',color:C.yellow};
  return{ready:true,mode,items,line,cur,load,status,count:scored.length};
}

const barColour=(ft,off,line)=>ft/line<=1.1?C.green:(off!==null&&off>FADE_SLOW_PCT?C.red:C.yellow);
const dateLabel=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'});

function FatigueRing({size=56,r=22,stroke=6,load,children}){
  const circ=2*Math.PI*r,over=load>1;
  const dash=f=>`${(Math.max(0,Math.min(1,f))*circ).toFixed(1)} ${circ.toFixed(1)}`;
  const cx=size/2;
  return(
    <div style={{position:"relative",width:size,height:size,flexShrink:0}}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{transform:"rotate(-90deg)"}}>
        <circle cx={cx} cy={cx} r={r} fill="none" stroke={size>100?"#F0F0F0":C.border} strokeWidth={stroke}/>
        <circle cx={cx} cy={cx} r={r} fill="none" stroke={over||load<=0?"transparent":C.green} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={dash(over?0:load)}/>
        <circle cx={cx} cy={cx} r={r} fill="none" stroke={over?C.red:"transparent"} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={dash(over?load-1:0)}/>
      </svg>
      <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>{children}</div>
    </div>
  );
}

function FatigueHubTile({model,loading,onClick}){
  const body=(ring)=>(
    <button className="tap" onClick={onClick} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:12,background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:"18px 16px 16px",minWidth:0}}>
      <div style={{width:70,height:70,display:"flex",alignItems:"center",justifyContent:"center"}}><div style={{transform:"scale(1.25)"}}>{ring}</div></div>
      <div style={{fontSize:14,fontWeight:600,color:C.text}}>Fatigue</div>
    </button>
  );
  if(loading||!model)return body(<FatigueRing load={0}><span style={{fontSize:12,fontWeight:800,color:C.text}}>–</span></FatigueRing>,"Loading…");
  if(!model.ready)return body(<FatigueRing load={0}><span style={{fontSize:12,fontWeight:800,color:C.text}}>–</span></FatigueRing>,`Needs ${FADE_MIN_DAYS}+ days of riding · ${model.count} so far`);
  return body(
    <FatigueRing load={model.load}><span style={{fontSize:12,letterSpacing:-0.3,fontWeight:800,color:C.text}}>{Math.round(model.load*100)}%</span></FatigueRing>,
    `${model.status.label} · ${fatCommas(model.cur.ft)} ft last ${model.mode}`
  );
}

function FatigueScreen({grouped,descents}){
  const [mode,setMode]=useState('day');
  const [explain,setExplain]=useState(false);
  const model=useMemo(()=>fatigueModel(grouped,descents,mode),[grouped,descents,mode]);
  const dayModel=useMemo(()=>fatigueModel(grouped,descents,'day'),[grouped,descents]);
  if(!grouped||!descents)return <EmptyNote>Working out your descent…</EmptyNote>;
  if(!dayModel||!dayModel.ready)return <EmptyNote>Ride on {FADE_MIN_DAYS} different days to see your fade line. So far: {dayModel?dayModel.count:0}.</EmptyNote>;
  if(!model.ready)return(
    <div>
      <div style={{display:"flex",justifyContent:"flex-end",padding:"16px 16px 0"}}><SegControl options={[{val:'day',label:'Day'},{val:'week',label:'Week'}]} value={mode} onChange={setMode}/></div>
      <EmptyNote>Ride in {FADE_MIN_DAYS} different weeks to see your weekly fade line. So far: {model.count}.</EmptyNote>
    </div>
  );
  const {items,line,cur,load,status}=model,unit=mode;
  const maxFt=Math.max(line,...items.map(i=>i.ft))*1.02;
  const barH=ft=>Math.round(ft/maxFt*84),lineBottom=Math.round(line/maxFt*84);
  return(
    <div>
      <div style={{padding:"24px 16px 20px",textAlign:"center",borderBottom:`1px solid ${C.border}`}}>
        <div style={{margin:"0 auto",width:132}}>
          <FatigueRing size={132} r={56} stroke={10} load={load}>
            <div><div style={{fontSize:26,fontWeight:800,lineHeight:1,letterSpacing:-0.5,color:C.text}}>{fatCommas(cur.ft)}</div><div style={{fontSize:10,fontWeight:600,color:C.muted,marginTop:6,letterSpacing:0.6}}>FT, LAST {unit.toUpperCase()}</div></div>
          </FatigueRing>
        </div>
        <div style={{fontSize:20,fontWeight:800,color:status.color,marginTop:14}}>{status.label}</div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:10,padding:"16px 16px 0"}}>
        <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:12}}><div style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.8}}>FADE STARTS AFTER</div><div style={{fontSize:14,fontWeight:700,marginTop:6,color:C.text}}>{fatCommas(line)} ft</div><div style={{fontSize:12,color:C.muted,fontWeight:600,marginTop:2}}>of descent in a {unit}</div></div>
        <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:12}}><div style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.8}}>BUILT FROM</div><div style={{fontSize:14,fontWeight:700,marginTop:6,color:C.text}}>{model.count} {unit}{model.count===1?'':'s'}</div><div style={{fontSize:12,color:C.muted,fontWeight:600,marginTop:2}}>needs {FADE_MIN_DAYS} to start</div></div>
      </div>
      <div style={{padding:"22px 16px 0"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <div style={{display:"flex",alignItems:"center",gap:8,fontSize:12,fontWeight:600,color:C.text}}><div style={{width:22,height:0,borderTop:`2px dashed ${C.muted}`}}/><span>Fade line: {fatCommas(line)} ft</span></div>
          <SegControl options={[{val:'day',label:'Day'},{val:'week',label:'Week'}]} value={mode} onChange={setMode}/>
        </div>
        <div style={{position:"relative"}}>
          <div style={{display:"flex",alignItems:"flex-end",gap:10,height:86}}>
            {items.map((b,i)=>(
              <div key={i} style={{flex:1,display:"flex",flexDirection:"column",justifyContent:"flex-end",alignItems:"center",height:"100%"}}>
                <div style={{width:"100%",height:barH(b.ft),background:barColour(b.ft,b.off,line),borderRadius:"3px 3px 0 0"}}/>
              </div>
            ))}
          </div>
          <div style={{position:"absolute",left:0,right:0,bottom:lineBottom,borderTop:`1px dashed ${C.muted}`,height:0}}/>
        </div>
        <div style={{height:1,background:C.border}}/>
        <div style={{display:"flex",gap:10,marginTop:5}}>{items.map((b,i)=><div key={i} style={{flex:1,textAlign:"center",fontSize:10,fontWeight:600,color:C.muted}}>{dateLabel(b.t)}</div>)}</div>
        <div style={{display:"flex",gap:10,marginTop:3}}>{items.map((b,i)=><div key={i} style={{flex:1,textAlign:"center",fontSize:12,fontWeight:800,color:C.text}}>{fatCommas(b.ft)}</div>)}</div>
        <div style={{display:"flex",justifyContent:"space-between",marginTop:14,marginBottom:4}}>
          <div style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.8}}>OFF YOUR AVERAGE TIME</div><div style={{fontSize:10,color:C.muted}}>minus = faster, plus = slower</div>
        </div>
        <div style={{display:"flex",gap:10}}>{items.map((b,i)=><div key={i} style={{flex:1,textAlign:"center",fontSize:12,fontWeight:800,color:b.off===null?C.mutedL:b.off>FADE_SLOW_PCT?C.red:b.off<-0.2?C.green:C.muted}}>{b.off===null?'–':fatSigned(b.off)}</div>)}</div>
      </div>
      <div style={{margin:"20px 16px 24px",border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}>
        <button onClick={()=>setExplain(e=>!e)} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"space-between",padding:"13px 14px",background:"#fff",border:"none",textAlign:"left",fontSize:14,fontWeight:600,color:C.text}}>How it's worked out<span style={{color:C.muted,fontSize:12}}>{explain?'Hide':'Show'}</span></button>
        {explain&&<div style={{padding:"0 14px 14px",background:C.surface,fontSize:12,lineHeight:1.55,color:C.text}}>
          <div style={{paddingTop:12}}><b>Descent</b> is the height you drop on the stages you record, added up for each day or week. Climbs and transfers aren't recorded, so it counts the stage work only.</div>
          <div style={{marginTop:8}}><b>Off your average time:</b> each run is compared with your average time on that stage, then averaged for the day or week. Your average is steadier than your best, so one lucky run doesn't skew it.</div>
          <div style={{marginTop:8}}><b>The fade line:</b> the amount of descent after which your times start running more than 1% slower than normal, worked out from your own history. It improves the more you ride.</div>
          <div style={{marginTop:10,display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:"6px 12px",color:C.muted}}>
            <div><span style={{fontWeight:700,color:C.blue}}>Under 70%</span> of the line: Room to ride more</div><div><span style={{fontWeight:700,color:C.green}}>70-110%</span> On target</div>
            <div><span style={{fontWeight:700,color:C.yellow}}>Over 110%</span> Pushing it</div><div><span style={{fontWeight:700,color:C.red}}>Over 110%</span> and slower than usual: Over-riding</div>
          </div>
          <div style={{marginTop:10,color:C.muted}}>Needs {FADE_MIN_DAYS}+ days (or weeks) of riding to start. Track conditions and weather change times too, so treat it as a guide.</div>
        </div>}
      </div>
    </div>
  );
}

function ConsistencyView({data}){
  const [sortBest,setSortBest]=useState(true);
  const [showAll,setShowAll]=useState(false);
  const [openId,setOpenId]=useState(null);
  const [how,setHow]=useState(false);
  if(data===null)return <div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>;
  const rows=[...data.rows].sort((a,b)=>sortBest?b.score-a.score:a.score-b.score);
  const shown=showAll?rows:rows.slice(0,5);
  const unscored=[...(data.unscored||[])].sort((a,b)=>b.have-a.have);
  const avgSec=rows.length?rows.reduce((a,r)=>a+r.avgDevMs,0)/rows.length/1000:0;
  const chev=(deg,col)=><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={col} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0,transform:`rotate(${deg}deg)`,transition:"transform 0.2s"}}><path d="M6 9l6 6 6-6"/></svg>;
  const box={margin:"0 16px",border:`1px solid ${C.border}`,borderRadius:16,overflow:"hidden"};
  const head=(t,right,pt)=><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:`${pt||24}px 16px 6px`}}><span style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase"}}>{t}</span>{right}</div>;
  const dcol=d=>(DIFFICULTIES.find(x=>x.val===d)||DIFFICULTIES[0]).color;
  return(
    <div style={{paddingBottom:40}}>
      {data.overall===null?(
        <div style={{textAlign:"center",padding:"48px 24px 16px",color:C.muted,fontSize:13,lineHeight:1.5}}>No score yet. Ride a stage that's over 30 seconds 5 times and your consistency will show up here.</div>
      ):(
        <div style={{padding:"26px 24px 20px",textAlign:"center"}}>
          <div style={{display:"flex",justifyContent:"center"}}><ConsistencyRing score={data.overall} size={140} stroke={8} fontSize={44} label="OUT OF 100" color={C.blue}/></div>
          <div style={{fontSize:24,fontWeight:800,color:C.text,marginTop:14}}>{consistencyLabel(data.overall)}</div>
          <div style={{fontSize:14,color:C.muted,lineHeight:1.45,margin:"8px auto 0",maxWidth:290}}>Your runs usually land about {avgSec.toFixed(1)}s either side of your average time.</div>
        </div>
      )}
      {rows.length>0&&<>
        {head("Your stages",<button className="tap" onClick={()=>setSortBest(v=>!v)} style={{background:"none",border:"none",padding:0,fontSize:12,fontWeight:600,color:C.blue}}>Sort: {sortBest?"Best":"Worst"} first ▾</button>)}
        <div style={box}>
          {shown.map((r,i)=>{const open=openId===r.id;return(
            <div key={r.id} style={{borderBottom:i<shown.length-1?`1px solid ${C.border}`:"none",background:"#fff"}}>
              <button className="tap" onClick={()=>setOpenId(open?null:r.id)} style={{width:"100%",background:"none",border:"none",padding:"13px 14px",display:"flex",alignItems:"center",gap:11,textAlign:"left",color:C.text}}>
                <DifficultyDiamond color={dcol(r.difficulty)} size={14}/>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:14.5,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.name}</div>
                  <div style={{fontSize:12,color:C.muted,marginTop:2}}>{r.totalRuns} runs · {r.improving?"each one faster":`${fmtSecs(r.avgDevMs)} from your average`}</div>
                </div>
                <div style={{textAlign:"right"}}><div style={{fontSize:19,fontWeight:800,lineHeight:1}}>{r.score}</div><div style={{fontSize:11,fontWeight:600,color:C.muted,marginTop:3}}>{r.label}</div></div>
                {chev(open?180:0,C.mutedL)}
              </button>
{open&&<div style={{padding:"0 14px 14px"}}><ConsistencyRunList res={r}/></div>}
            </div>
          );})}
        </div>
        {rows.length>5&&<button className="tap" onClick={()=>setShowAll(v=>!v)} style={{display:"flex",alignItems:"center",justifyContent:"center",gap:6,width:"calc(100% - 32px)",margin:"10px 16px 0",background:"#fff",border:"1.5px solid #E2E2DE",borderRadius:14,padding:11,fontSize:14,fontWeight:700,color:C.blue}}>{showAll?"Show less":`Show ${rows.length-5} more stage${rows.length-5===1?"":"s"}`}{chev(showAll?180:0,C.blue)}</button>}
      </>}
      {unscored.length>0&&<>
        {head("Not scored yet",null,20)}
        <div style={box}>
          {unscored.map((s,i)=>(
            <div key={s.id} style={{borderBottom:i<unscored.length-1?`1px solid ${C.border}`:"none",background:"#fff",padding:"13px 14px",display:"flex",alignItems:"center",gap:11}}>
              <DifficultyDiamond color={dcol(s.difficulty)} size={14}/>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:14.5,fontWeight:600,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{s.name}</div>
                <div style={{fontSize:12,color:C.muted,marginTop:2}}>{s.have} of {CONS_RUNS} runs</div>
              </div>
              <div style={{fontSize:12,fontWeight:600,color:C.muted}}>{CONS_RUNS-s.have} more run{CONS_RUNS-s.have===1?"":"s"}</div>
            </div>
          ))}
        </div>
      </>}
      <button className="tap" onClick={()=>setHow(v=>!v)} style={{display:"flex",justifyContent:"space-between",alignItems:"center",width:"calc(100% - 32px)",margin:"14px 16px 0",background:"#fff",border:`1px solid ${C.border}`,borderRadius:14,padding:"14px 16px",fontSize:14,fontWeight:700,color:C.text,textAlign:"left"}}>How it works{chev(how?180:0,C.muted)}</button>
      {how&&(
        <div style={{margin:"8px 16px 0",background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,padding:"14px 16px"}}>
          <div style={{fontSize:13,color:"#4A4A4A",lineHeight:1.5,marginBottom:12}}>On each stage we take the average time of your last 5 runs and see how far each run lands from it. The closer your runs bunch together, the higher your score. If your last 3 runs each get clearly faster, that stage scores 100. A run that's over 10% slower than your usual is left out as a mistake. Runs are compared in the same conditions where we can, using the weather at the stage on the day you rode (dry, or damp and wet together). A stage needs 5 runs, and to be over 30 seconds, to be scored.</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6}}>
            {[["90+","Locked in"],["75+","Solid"],["55+","Variable"],["<55","Scattered"]].map(([n,l])=>(
              <div key={l} style={{background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,padding:"8px 2px",textAlign:"center",fontSize:10.5,color:C.muted,fontWeight:500}}><div style={{fontSize:14,fontWeight:800,color:C.text,marginBottom:2}}>{n}</div>{l}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function StatisticsScreen({stages,courses,user,onBack,crCount,courseCRCount,stagesRiddenCount,coursesCompleteCount,courseCRList}){
  const [view,setView]=useState('hub');
  const [expandedCRCourse,setExpandedCRCourse]=useState(null);
  const titles={hub:"Statistics",stages:"Stages",courses:"Courses",fastest:"Stage records",records:"Course Records",myStages:"Your Stages",myCourses:"Your Courses",consistency:"Consistency",improvement:"Improvement",fatigue:"Fatigue"};
  const [myRuns,setMyRuns]=useState(null);
const runCond=useRunConditions(stages,myRuns);const wetDays=runCond.wet;
  const [consistencySort,setConsistencySort]=useState('most');
  const [showHowScored,setShowHowScored]=useState(false);
  useEffect(()=>{
    let cancelled=false;
    supabase.from('stage_times').select('stage_id,time_ms,created_at').eq('user_id',user.id).order('created_at',{ascending:true}).then(({data})=>{if(!cancelled)setMyRuns(data||[]);});
    return()=>{cancelled=true;};
  },[user.id]);
  const runsByStage=useMemo(()=>{
    if(!myRuns)return null;
    const by={};
    myRuns.forEach(t=>{(by[t.stage_id]=by[t.stage_id]||[]).push(t);});
    return by;
  },[myRuns]);
  const impRows=useMemo(()=>improvementRows(runsByStage,stages),[runsByStage,stages]);
  const descents=useStageDescents(runsByStage,stages);
const dryByStage=useMemo(()=>{if(!runsByStage)return null;const o={};Object.keys(runsByStage).forEach(id=>{o[id]=runsByStage[id].filter(r=>!wetDays.has(r.created_at));});return o;},[runsByStage,wetDays]);
  const fatModel=useMemo(()=>fatigueModel(dryByStage,descents,'day'),[dryByStage,descents]);
  const consistency=useMemo(()=>{const unscored=[];
    if(!myRuns)return null;
    const byStage={};
    myRuns.forEach(t=>{(byStage[t.stage_id]=byStage[t.stage_id]||[]).push(t);});
    const rows=[];
    Object.keys(byStage).forEach(id=>{
      const stage=stages.find(s=>String(s.id)===String(id));
const res=consistencyFromRunsC(byStage[id],runCond.kinds);
      if(!stage||!res||res.tooShort)return;if(res.notYet){unscored.push({id:stage.id,name:stage.name,difficulty:stage.difficulty||'blue',have:res.have});return;}
      rows.push({id:stage.id,name:stage.name,difficulty:stage.difficulty||'blue',...res});
    });
    if(rows.length===0)return{rows,unscored,overall:null};
    const overall=Math.round(rows.reduce((s,r)=>s+r.score,0)/rows.length);
    return{rows,unscored,overall};
},[myRuns,stages,runCond]);
  const myStages=useMemo(()=>stages.filter(s=>s.created_by===user.id),[stages,user.id]);
  const myCourses=useMemo(()=>courses.filter(c=>c.created_by===user.id),[courses,user.id]);
  const [creatorStats,setCreatorStats]=useState(null);
  const myStageKey=myStages.map(s=>s.id).join(',');
  const myCourseKey=myCourses.map(c=>c.id).join(',');
  useEffect(()=>{
    let cancelled=false;
    const load=async()=>{
      const stageRides={},stageRiders={},courseRides={},courseRiders={};
      const allStageRiders=new Set(),allCourseRiders=new Set();
      let stageTotal=0,courseTotal=0;
      if(myStages.length>0){
        const{data}=await supabase.from('stage_times').select('stage_id,user_id').in('stage_id',myStages.map(s=>s.id)).neq('user_id',user.id);
        (data||[]).forEach(t=>{stageTotal++;stageRides[t.stage_id]=(stageRides[t.stage_id]||0)+1;(stageRiders[t.stage_id]=stageRiders[t.stage_id]||new Set()).add(t.user_id);allStageRiders.add(t.user_id);});
      }
      if(myCourses.length>0){
        const{data}=await supabase.from('course_results').select('course_id,user_id').in('course_id',myCourses.map(c=>c.id)).neq('user_id',user.id);
        (data||[]).forEach(r=>{courseTotal++;courseRides[r.course_id]=(courseRides[r.course_id]||0)+1;(courseRiders[r.course_id]=courseRiders[r.course_id]||new Set()).add(r.user_id);allCourseRiders.add(r.user_id);});
      }
      if(cancelled)return;
      setCreatorStats({
        stageTotal,stageRiders:allStageRiders.size,courseTotal,courseRiders:allCourseRiders.size,
        stageRows:myStages.map(s=>({id:s.id,name:s.name,difficulty:s.difficulty||'blue',rides:stageRides[s.id]||0,riders:stageRiders[s.id]?stageRiders[s.id].size:0})).sort((a,b)=>b.rides-a.rides),
        courseRows:myCourses.map(c=>({id:c.id,name:c.name,rides:courseRides[c.id]||0,riders:courseRiders[c.id]?courseRiders[c.id].size:0})).sort((a,b)=>b.rides-a.rides),
      });
    };
    load();
    return()=>{cancelled=true;};
  },[myStageKey,myCourseKey,user.id]);
  const ridesIcon=<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>;
  const fmtStat=v=>v===null||v===undefined?"—":String(v);
  const creatorTiles=[
    {key:'stagesCreated',onClick:()=>setView('myStages'),icon:<Icon.Lightning size={20} color={C.muted}/>,value:String(myStages.length),label:"Stages created"},
    {key:'stageRides',onClick:()=>setView('myStages'),icon:ridesIcon,value:fmtStat(creatorStats&&creatorStats.stageTotal),label:"Rides on your stages"},
    {key:'coursesCreated',onClick:()=>setView('myCourses'),icon:<Icon.Flag size={20} color={C.muted}/>,value:String(myCourses.length),label:"Courses created"},
    {key:'courseRides',onClick:()=>setView('myCourses'),icon:ridesIcon,value:fmtStat(creatorStats&&creatorStats.courseTotal),label:"Rides on your courses"},
  ];
  const tiles=[
    {key:'cr',onClick:()=>setView('fastest'),content:<>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}><svg width="20" height="17" viewBox="0 0 24 20"><path d="M3 19l-1.5-10L7 13l5-9 5 9 5.5-4L20 19H3z" fill="#C9A227" stroke="#C9A227" strokeLinejoin="round" strokeWidth="1"/><rect x="3" y="17" width="17" height="2.6" rx="1" fill="#C9A227"/></svg><Icon.ChevronRight size={16} color={C.mutedL}/></div>
      <div><div style={{fontSize:28,fontWeight:800,color:C.text,lineHeight:1}}>{crCount}</div><div style={{fontSize:13,color:C.muted,marginTop:4}}>Stage records</div></div>
    </>},
    {key:'courseCr',onClick:()=>setView('records'),content:<>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}><svg width="20" height="17" viewBox="0 0 24 20"><path d="M3 19l-1.5-10L7 13l5-9 5 9 5.5-4L20 19H3z" fill="#C9A227" stroke="#C9A227" strokeLinejoin="round" strokeWidth="1"/><rect x="3" y="17" width="17" height="2.6" rx="1" fill="#C9A227"/></svg><Icon.ChevronRight size={16} color={C.mutedL}/></div>
      <div><div style={{fontSize:28,fontWeight:800,color:C.text,lineHeight:1}}>{courseCRCount}</div><div style={{fontSize:13,color:C.muted,marginTop:4}}>Course records</div></div>
    </>},
    {key:'stages',onClick:()=>setView('stages'),content:<>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}><Icon.Lightning size={20} color={C.muted}/><Icon.ChevronRight size={16} color={C.mutedL}/></div>
      <div><div style={{fontSize:16,fontWeight:700,color:C.text}}>Stages</div><div style={{fontSize:12,color:C.muted,marginTop:4}}>{stagesRiddenCount} ridden</div></div>
    </>},
    {key:'courses',onClick:()=>setView('courses'),content:<>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}><Icon.Flag size={20} color={C.muted}/><Icon.ChevronRight size={16} color={C.mutedL}/></div>
      <div><div style={{fontSize:16,fontWeight:700,color:C.text}}>Courses</div><div style={{fontSize:12,color:C.muted,marginTop:4}}>{coursesCompleteCount} completed</div></div>
    </>},
  ];
  const crStages=stages.filter(s=>s.cr);
  return(
    <div style={{width:"100%",height:"var(--app-h)",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={()=>view==='hub'?onBack():setView('hub')} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>{titles[view]}</div>
      </div>
      <div style={{flex:1,overflowY:"auto"}}>
        {view==='hub'&&(
          <div style={{padding:16,display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
            {tiles.map(t=>(
              <button key={t.key} className="tap" onClick={t.onClick} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:"18px 16px",minHeight:118,display:"flex",flexDirection:"column",justifyContent:"space-between",textAlign:"left"}}>
                {t.content}
              </button>
            ))}
          </div>
        )}
        {view==='hub'&&(
          <div style={{padding:"0 16px 32px"}}>
            <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",margin:"6px 0 10px"}}>Your creations</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
              {[creatorTiles[0],creatorTiles[2],creatorTiles[1],creatorTiles[3]].map(t=>(t.key==='stageRides'||t.key==='courseRides')?(
                <div key={t.key} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:"18px 16px",minHeight:118,display:"flex",flexDirection:"column",justifyContent:"space-between",textAlign:"left"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>{t.icon}</div>
                  <div><div style={{fontSize:28,fontWeight:800,color:C.text,lineHeight:1}}>{t.value}</div><div style={{fontSize:13,color:C.muted,marginTop:4}}>{t.label}</div></div>
                </div>
              ):(
                <button key={t.key} className="tap" onClick={t.onClick} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,padding:"18px 16px",minHeight:118,display:"flex",flexDirection:"column",justifyContent:"space-between",textAlign:"left"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>{t.icon}<Icon.ChevronRight size={16} color={C.mutedL}/></div>
                  <div><div style={{fontSize:28,fontWeight:800,color:C.text,lineHeight:1}}>{t.value}</div><div style={{fontSize:13,color:C.muted,marginTop:4}}>{t.label}</div></div>
                </button>
              ))}
            </div>
          </div>
        )}
        {view==='hub'&&(
          <div style={{padding:"0 16px 32px"}}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginTop:12}}>
              <InsightHubTile onClick={()=>setView('consistency')} title="Consistency" ring={consistency&&consistency.overall!==null?<ConsistencyRing score={consistency.overall} size={54}/>:<div style={{width:54,height:54,borderRadius:"50%",border:"5px solid #E6E6E6",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:800,color:C.mutedL,flexShrink:0}}>{consistency===null?"…":"—"}</div>}/>
              <ImprovementHubTile rows={impRows} onClick={()=>setView('improvement')}/>
              <FatigueHubTile model={fatModel} loading={!descents} onClick={()=>setView('fatigue')}/>
            </div>
          </div>
        )}
        {view==='consistency'&&<ConsistencyView data={consistency}/>}
        {false&&(
          <div style={{paddingBottom:40}}>
            {consistency===null?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:consistency.overall===null?(
              <div style={{textAlign:"center",padding:"48px 24px",color:C.muted,fontSize:13,lineHeight:1.5}}>No score yet. Ride a stage at least 3 times and your consistency will show up here.</div>
            ):(()=>{
              const rows=[...consistency.rows].sort((a,b)=>consistencySort==='most'?b.score-a.score:a.score-b.score);
              const best=[...consistency.rows].sort((a,b)=>b.score-a.score)[0];
              const worst=[...consistency.rows].sort((a,b)=>a.score-b.score)[0];
              const overallColor=consistencyColor(consistency.overall);
              return(
                <>
                  <div style={{padding:"28px 24px 22px",textAlign:"center",borderBottom:`1px solid ${C.border}`}}>
                    <div style={{display:"flex",justifyContent:"center"}}><ConsistencyRing score={consistency.overall} size={150} stroke={9} fontSize={46} label="OUT OF 100"/></div>
                    <div style={{fontSize:24,fontWeight:800,color:overallColor,marginTop:14}}>{consistencyLabel(consistency.overall)}</div>
                    <div style={{fontSize:13,color:C.muted,marginTop:6,lineHeight:1.45}}>Average across {consistency.rows.length} stage{consistency.rows.length===1?"":"s"} with 3+ runs, using your last 5 on each.</div>
                  </div>
                  <div style={{padding:"16px 16px 0"}}>
                    {consistency.rows.length>1&&(
                      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
                        {[{k:"MOST CONSISTENT",r:best,c:C.green},{k:"ROOM TO TIGHTEN",r:worst,c:C.yellow}].map(x=>(
                          <div key={x.k} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"12px 14px"}}>
                            <div style={{fontSize:10,fontWeight:600,color:C.muted,letterSpacing:0.8}}>{x.k}</div>
                            <div style={{fontSize:15,fontWeight:700,color:C.text,marginTop:5,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{x.r.name}</div>
                            <div style={{fontSize:12,fontWeight:600,color:x.c,marginTop:3}}>{fmtSecs(x.r.avgGapMs)} spread</div>
                          </div>
                        ))}
                      </div>
                    )}
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",margin:"22px 0 6px"}}>
                      <span style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase"}}>By stage</span>
                      <button className="tap" onClick={()=>setConsistencySort(m=>m==='most'?'least':'most')} style={{background:"none",border:"none",padding:0,fontSize:12,fontWeight:600,color:C.blue}}>Sort: {consistencySort==='most'?'Most consistent':'Least consistent'} ▾</button>
                    </div>
                    {rows.map(r=>{
                      const dc=(DIFFICULTIES.find(d=>d.val===r.difficulty)||DIFFICULTIES[0]).color;
                      const col=consistencyColor(r.score);
                      return(
                        <div key={r.id} style={{padding:"13px 0",borderBottom:`1px solid ${C.border}`}}>
                          <div style={{display:"flex",alignItems:"center",gap:10}}>
                            <DifficultyDiamond color={dc} size={14}/>
                            <div style={{flex:1,minWidth:0}}>
                              <div style={{fontSize:14,fontWeight:600,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.name}</div>
                              <div style={{fontSize:12,color:C.muted,marginTop:1}}>{r.totalRuns} runs · {fmtSecs(r.avgGapMs)} off your best on average</div>
                            </div>
                            <div style={{textAlign:"right"}}><div style={{fontSize:18,fontWeight:800,color:C.text,lineHeight:1}}>{r.score}</div><div style={{fontSize:11,fontWeight:600,color:col,marginTop:2}}>{r.label}</div></div>
                          </div>
                          <div style={{height:4,background:"#F0F0F0",borderRadius:2,marginTop:9}}><div style={{width:`${Math.max(r.score,3)}%`,height:4,background:col,borderRadius:2}}/></div>
                        </div>
                      );
                    })}
                    <button className="tap" onClick={()=>setShowHowScored(v=>!v)} style={{width:"100%",marginTop:18,background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,padding:"14px 16px",display:"flex",justifyContent:"space-between",alignItems:"center",fontSize:14,fontWeight:700,color:C.text,textAlign:"left"}}>
                      How it's scored<span style={{fontSize:13,fontWeight:500,color:C.muted}}>{showHowScored?"Hide":"Show"}</span>
                    </button>
                    {showHowScored&&(
                      <div style={{fontSize:13,color:C.muted,lineHeight:1.55,padding:"12px 4px 0"}}>
                        For each stage with 3 or more runs, we take your last 5 and measure how far they are from your best of those runs, on average, as a share of your best time. 0% off scores 100 and 15% or more off scores 0. Your overall score is the average across your stages.
                        <div style={{marginTop:8}}><b style={{color:C.green}}>90+</b> Locked in · <b style={{color:C.blue}}>75+</b> Solid · <b style={{color:C.yellow}}>55+</b> Variable · <b style={{color:C.red}}>under 55</b> Scattered</div>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}
        {view==='improvement'&&<ImprovementScreen rows={impRows}/>}
        {view==='fatigue'&&<FatigueScreen grouped={dryByStage} descents={descents}/>}
        {view==='myStages'&&(
          <div style={{padding:"16px 16px 40px"}}>
            {creatorStats===null?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:creatorStats.stageRows.length===0?(
              <div style={{textAlign:"center",padding:"32px 20px",color:C.muted,fontSize:13}}>You haven't created any stages yet</div>
            ):(
              <>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:6}}>
                  <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:12,textAlign:"center"}}><div style={{fontSize:20,fontWeight:800,color:C.text}}>{creatorStats.stageTotal}</div><div style={{fontSize:11,color:C.muted,marginTop:2}}>Total rides</div></div>
                  <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:12,textAlign:"center"}}><div style={{fontSize:20,fontWeight:800,color:C.text}}>{creatorStats.stageRiders}</div><div style={{fontSize:11,color:C.muted,marginTop:2}}>Different riders</div></div>
                </div>
                <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",margin:"16px 0 4px"}}>Most popular</div>
                {creatorStats.stageRows.map(r=>{
                  const color=(DIFFICULTIES.find(d=>d.val===r.difficulty)||DIFFICULTIES[0]).color;
                  const max=creatorStats.stageRows[0].rides||1;
                  return(
                    <div key={r.id} style={{padding:"12px 0",borderBottom:`1px solid ${C.border}`}}>
                      <div style={{display:"flex",alignItems:"center",gap:10}}>
                        <TallDiamond color={color} size={16}/>
                        <div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:600,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.name}</div><div style={{fontSize:12,color:C.muted,marginTop:1}}>{r.riders} rider{r.riders===1?"":"s"}</div></div>
                        <div style={{textAlign:"right"}}><div style={{fontSize:16,fontWeight:800,color:C.text}}>{r.rides}</div><div style={{fontSize:10,color:C.muted}}>ride{r.rides===1?"":"s"}</div></div>
                      </div>
                      <div style={{height:4,background:"#F0F0F0",borderRadius:2,marginTop:9}}><div style={{width:`${r.rides>0?Math.max((r.rides/max)*100,4):0}%`,height:4,background:color,borderRadius:2}}/></div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}
        {view==='myCourses'&&(
          <div style={{padding:"16px 16px 40px"}}>
            {creatorStats===null?<div style={{padding:40,textAlign:"center",color:C.muted,fontSize:13}}>Loading…</div>:creatorStats.courseRows.length===0?(
              <div style={{textAlign:"center",padding:"32px 20px",color:C.muted,fontSize:13}}>You haven't created any courses yet</div>
            ):(
              <>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:6}}>
                  <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:12,textAlign:"center"}}><div style={{fontSize:20,fontWeight:800,color:C.text}}>{creatorStats.courseTotal}</div><div style={{fontSize:11,color:C.muted,marginTop:2}}>Total rides</div></div>
                  <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:12,textAlign:"center"}}><div style={{fontSize:20,fontWeight:800,color:C.text}}>{creatorStats.courseRiders}</div><div style={{fontSize:11,color:C.muted,marginTop:2}}>Different riders</div></div>
                </div>
                <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",margin:"16px 0 4px"}}>Most popular</div>
                {creatorStats.courseRows.map(r=>{
                  const max=creatorStats.courseRows[0].rides||1;
                  return(
                    <div key={r.id} style={{padding:"12px 0",borderBottom:`1px solid ${C.border}`}}>
                      <div style={{display:"flex",alignItems:"center",gap:10}}>
                        <Icon.Flag size={16} color={C.blue}/>
                        <div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:600,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.name}</div><div style={{fontSize:12,color:C.muted,marginTop:1}}>{r.riders} rider{r.riders===1?"":"s"}</div></div>
                        <div style={{textAlign:"right"}}><div style={{fontSize:16,fontWeight:800,color:C.text}}>{r.rides}</div><div style={{fontSize:10,color:C.muted}}>ride{r.rides===1?"":"s"}</div></div>
                      </div>
                      <div style={{height:4,background:"#F0F0F0",borderRadius:2,marginTop:9}}><div style={{width:`${r.rides>0?Math.max((r.rides/max)*100,4):0}%`,height:4,background:C.blue,borderRadius:2}}/></div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}
        {view==='stages'&&<ProgressSheet stages={stages} user={user}/>}
        {view==='courses'&&<CourseProgressSheet courses={courses} user={user}/>}
        {view==='fastest'&&(
          <div style={{padding:"0 16px 40px"}}>
            {crStages.length===0?<div style={{textAlign:"center",padding:"20px",color:C.muted,fontSize:13}}>No stage records yet</div>:crStages.map(s=>(
              <div key={s.id} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 0",borderBottom:`1px solid ${C.border}`}}>
                <GoldCrown size={20}/>
                <div style={{flex:1,fontSize:14,fontWeight:600,color:C.text}}>{s.name}</div>
                <div style={{fontSize:14,fontWeight:700,color:"#92400E"}}>{formatTime(s.time)}</div>
              </div>
            ))}
          </div>
        )}
        {view==='records'&&(
          <div style={{padding:"16px 16px 40px"}}>
            {(!courseCRList||courseCRList.length===0)?<div style={{textAlign:"center",padding:"20px",color:C.muted,fontSize:13}}>No course records yet</div>:courseCRList.map(c=>{
              const isOpen=expandedCRCourse===c.id;
              const trackNames=(c.stageIds||[]).map(id=>stages.find(s=>s.id===id)?.name).filter(Boolean);
              return(
                <div key={c.id} style={{marginBottom:8,border:`1px solid ${C.border}`,borderRadius:10,overflow:"hidden"}}>
                  <button className="tap" onClick={()=>setExpandedCRCourse(isOpen?null:c.id)} style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"11px 12px",background:"#fff",border:"none",textAlign:"left"}}>
                    <GoldCrown size={20}/>
                    <div style={{flex:1,fontSize:14,fontWeight:600,color:C.text}}>{c.name}</div>
                    <div style={{fontSize:14,fontWeight:700,color:"#92400E"}}>{formatTime(c.totalTime)}</div>
                    {isOpen?<Icon.ChevronUp size={14} color={C.mutedL}/>:<Icon.ChevronDown size={14} color={C.mutedL}/>}
                  </button>
                  {isOpen&&<div style={{padding:"8px 12px 12px",background:C.surface,display:"flex",flexDirection:"column"}}>
                    <RecordRunButton course={c} stages={stages}/>{trackNames.length===0?<div style={{fontSize:12,color:C.muted}}>No stages found</div>:trackNames.map((name,i)=>(
                      <div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0"}}>
                        <Icon.Lightning size={13} color={C.blue}/>
                        <div style={{fontSize:13,color:C.text}}>{i+1}. {name}</div>
                      </div>
                    ))}
                  </div>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Profile ───────────────────────────────────────────────────────────────────
function SparkBolt({color,size=38}){
  return <svg width={size} height={size} viewBox="0 0 36 36" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z" transform="translate(7,4) scale(1.05)"/><path d="M5 9l3 2M3 17h4M6 25l3-2M31 9l-3 2M33 17h-4M30 25l-3-2"/></svg>;
}
function StreakCard({streak}){
  const cur=streak.cur||0,best=streak.best||0,rode=!!streak.rode;
  const wk=n=>`${n} week${n===1?"":"s"}`;
  const title=cur>0?`${cur} week streak`:(best>0?"No streak":"No streak yet");
  const sub=rode
    ?(cur>1&&cur>=best?"Your longest yet":best>cur?`Best ${wk(best)}`:"Keep it going")
    :(cur>0?`Ride this week to make it ${cur+1}`:(best>0?`Best ${wk(best)} · ride this week to start one`:"Ride this week to start one"));
  return(
    <div style={{padding:"26px 16px 0"}}>
      <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:14,display:"flex",alignItems:"center",gap:12}}>
        <div style={{width:38,height:38,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><SparkBolt color={rode?C.blue:C.mutedL}/></div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:15,fontWeight:800,color:cur>0?C.text:C.muted}}>{title}</div>
          <div style={{fontSize:12,color:C.muted,marginTop:1}}>{sub}</div>
        </div>
        {!rode&&cur>0&&<div style={{padding:"4px 9px",borderRadius:999,background:"#FFFBEB",color:"#92400E",fontSize:11,fontWeight:800,whiteSpace:"nowrap"}}>Ride by Sunday</div>}
      </div>
    </div>
  );
}
function ProfileTrophyCard({counts,onOpen,titles}){
  const c=counts||{gold:0,silver:0,bronze:0};
  const medal=(pos,n,big)=>{
    const m=TROPHY_MEDAL[pos],has=n>0,sz=big?52:44;
    return(
      <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",paddingTop:big?0:6}}>
        <div style={{width:sz,height:sz,borderRadius:"50%",border:has?`2.5px solid ${m.col}`:`1.5px dashed ${C.mutedL}`,background:has?m.bg:"#fff",display:"flex",alignItems:"center",justifyContent:"center"}}><TrophyCrown size={big?24:20} color={has?m.col:C.mutedL}/></div>
        <div style={{display:"flex",alignItems:"baseline",gap:5,marginTop:7}}>
          <span style={{fontSize:big?18:16,fontWeight:800,color:has?C.text:C.mutedL,lineHeight:1}}>{n}</span>
          <span style={{fontSize:10,fontWeight:600,color:has?C.muted:C.mutedL}}>{m.name}</span>
        </div>
      </div>
    );
  };
  return(
    <div style={{padding:"26px 16px 0"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:8}}>
        <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase"}}>Trophy cabinet</div>
        <button className="tap" onClick={onOpen} style={{background:"none",border:"none",padding:0,fontSize:12,color:C.muted}}>View all ›</button>
      </div>
      <button className="tap" onClick={onOpen} style={{width:"100%",background:"none",border:`1px solid ${C.border}`,borderRadius:14,padding:"12px 10px",display:"block",textAlign:"left"}}><div style={{display:"flex",alignItems:"flex-end"}}>
        {medal(2,c.silver)}{medal(1,c.gold,true)}{medal(3,c.bronze)}</div>{titles&&titles.length>0&&<div style={{borderTop:`1px solid ${C.border}`,margin:"12px 4px 0",paddingTop:12,display:"flex"}}>{["fast","active","long"].map(id=>titles.find(t=>t.title===id)).filter(Boolean).map(t=><div key={t.title} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center"}}><TitleCoin size={46} rank={t.rank} k={TITLE_DEFS[t.title].key}/><div style={{fontSize:10,fontWeight:600,color:C.muted,marginTop:5}}>{TITLE_DEFS[t.title].name}</div></div>)}</div>}
      </button>
    </div>
  );
}

function ProfileScreen({user,trophyCounts,streak,stages,settings,courseResults,pastWeeks,weekByType,onSettingsPress,onGoToStages,onGoToCourses,onOpenProgress,onOpenBikeSetup,followerCount,onOpenFollowers,onOpenTrophies,titles,followingCount,onOpenFollowing}){
  const [selectedWeek,setSelectedWeek]=useState(pastWeeks.length-1);
  const stagesRidden=stages.filter(s=>s.time).length;
  const coursesComplete=courseResults.length;
  const [rideType,setRideType]=useState("all");
  const weeks=(weekByType&&weekByType[rideType])||pastWeeks;
  const w=weeks[selectedWeek]||{stages:0,runs:0,mins:0,pbs:0,days:[false,false,false,false,false,false,false]};
  const weeksAgo=pastWeeks.length-1-selectedWeek;
  const weekLabel=weeksAgo===0?"This week":weeksAgo===1?"1 week ago":`${weeksAgo} weeks ago`;
  const fmtMins=m=>m>=60?`${Math.floor(m/60)}h ${m%60}m`:`${m}m`;
  const weekMax=Math.max(...weeks.map(x=>x.mins),1);
  const dayLabels=["M","T","W","T","F","S","S"];
  const stats=[{label:"Stages",value:String(w.stages)},{label:"Runs",value:String(w.runs)},{label:"Time",value:fmtMins(w.mins)},{label:"New PBs",value:String(w.pbs),green:w.pbs>0}];
  return(
    <div>
      <div style={{background:"#fff",padding:"30px 16px 26px",borderBottom:`1px solid ${C.border}`}}>
        <div style={{display:"flex",alignItems:"center",gap:18,marginBottom:26}}>
          <div style={{width:76,height:76,borderRadius:"50%",background:C.surface,border:`2px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",flexShrink:0}}>{settings.avatarUrl?<img src={settings.avatarUrl} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<Icon.User size={32} color={C.muted}/>}</div>
          <div style={{flex:1}}><div style={{fontSize:24,fontWeight:800,color:C.text}}>{settings.displayName}</div></div>
          <button className="tap" onClick={onSettingsPress} style={{width:36,height:36,borderRadius:9,background:C.surface,border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center"}}><Icon.Settings size={18} color={C.muted}/></button>
        </div>
        <div style={{display:"flex",gap:40}}>
          {[{label:"Followers",value:followerCount==null?"—":String(followerCount),onClick:onOpenFollowers},{label:"Following",value:followingCount==null?"—":String(followingCount),onClick:onOpenFollowing}].map(s=>(
            <button key={s.label} className="tap" onClick={s.onClick||undefined} style={{background:"none",border:"none",padding:0,textAlign:"left"}}>
              <div style={{fontSize:20,fontWeight:800,color:C.text,lineHeight:1.1}}>{s.value}</div>
              <div style={{fontSize:11,color:C.muted,marginTop:2}}>{s.label}</div>
            </button>
          ))}
        </div>
      </div>

      <ProfileTrophyCard counts={trophyCounts} onOpen={onOpenTrophies} titles={titles}/>
      {streak&&<StreakCard streak={streak}/>}
      <div style={{padding:"26px 16px 0"}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline",marginBottom:8}}>
          <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase"}}>Your week</div>
          <div style={{fontSize:12,color:C.muted}}>{weekLabel}</div>
        </div>
        <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:14}}>
          <div style={{marginBottom:14}}><LbSeg full options={[{val:"all",label:"All"},{val:"enduro",label:"Enduro"},{val:"dh",label:"DH"},{val:"ebike",label:"E-bike"}]} value={rideType} onChange={setRideType}/></div>
          <div style={{display:"flex",gap:24,marginBottom:14}}>
            {stats.map(s=>(
              <div key={s.label}>
                <div style={{fontSize:20,fontWeight:800,color:s.green?C.green:C.text,lineHeight:1.1}}>{s.value}</div>
                <div style={{fontSize:11,color:C.muted,marginTop:2}}>{s.label}</div>
              </div>
            ))}
          </div>
          <div style={{display:"flex",gap:5}}>
            {dayLabels.map((l,i)=>(
              <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:5}}>
                <div style={{width:"100%",height:5,borderRadius:3,background:w.days[i]?C.blue:"#F0F0F0"}}/>
                <div style={{fontSize:9,color:C.muted,fontWeight:500}}>{l}</div>
              </div>
            ))}
          </div>
          <div style={{borderTop:`1px solid ${C.border}`,marginTop:14,paddingTop:12}}>
            <div style={{display:"flex",alignItems:"flex-end",gap:3,height:40,marginBottom:6}}>
              {weeks.map((x,i)=>{
                const pct=x.mins>0?Math.max((x.mins/weekMax)*100,10):6;
                const on=i===selectedWeek;
                return(
                  <button key={i} onClick={()=>setSelectedWeek(i)} style={{flex:1,height:"100%",display:"flex",alignItems:"flex-end",background:"none",border:"none",padding:0,cursor:"pointer"}}>
                    <div style={{width:"100%",boxSizing:"border-box",height:`${pct}%`,background:on?`${C.blue}22`:C.mutedL,border:on?`1.5px solid ${C.blue}`:"none",borderRadius:2,minHeight:3}}/>
                  </button>
                );
              })}
            </div>
            <div style={{display:"flex",justifyContent:"space-between"}}>
              <div style={{fontSize:9,color:C.muted}}>12 wks ago</div>
              <div style={{fontSize:9,color:C.muted}}>Now</div>
            </div>
          </div>
        </div>
      </div>

      <MyCalendarCard user={user} stages={stages}/>

      <div style={{padding:"18px 16px 24px"}}>
        {[
          {label:"Statistics",Ic:Icon.BarChart,onClick:onOpenProgress},
          {label:"Stages",Ic:Icon.Lightning,onClick:onGoToStages},
          {label:"Courses",Ic:Icon.Flag,onClick:onGoToCourses},
          {label:"Garage",Ic:Icon.Bike,onClick:onOpenBikeSetup},
          {label:"Posts",Ic:Icon.Image,onClick:null},
        ].map((item,i,arr)=>(
          <button key={item.label} className="tap" onClick={item.onClick||undefined} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"13px 0",background:"none",border:"none",borderBottom:i<arr.length-1?`1px solid ${C.border}`:"none",textAlign:"left"}}>
            <item.Ic size={18} color={C.muted}/>
            <div style={{flex:1,fontSize:14,fontWeight:600,color:C.text}}>{item.label}</div>
            <Icon.ChevronRight size={16} color={C.mutedL}/>
          </button>
        ))}
      </div>

      <div style={{padding:"0 16px 60px"}}>
        <button className="tap" onClick={onSettingsPress} style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 0",borderBottom:`1px solid ${C.border}`,background:"none",color:C.text,fontSize:14,fontWeight:500}}>
          Settings<Icon.ChevronRight/>
        </button>
        {["Connected Apps","Privacy"].map((item,i)=>(
          <button key={item} className="tap" style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 0",borderBottom:i<1?`1px solid ${C.border}`:"none",background:"none",color:C.text,fontSize:14,fontWeight:500}}>
            {item}<Icon.ChevronRight/>
          </button>
        ))}
        <button className="tap" onClick={async()=>{try{if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration();const sub=reg&&await reg.pushManager.getSubscription();if(sub)await supabase.rpc('remove_push_subscription',{p_endpoint:sub.endpoint});}}catch(e){}supabase.auth.signOut();}} style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 0",background:"none",color:C.red,fontSize:14,fontWeight:500,border:"none"}}>Sign Out<Icon.ChevronRight/></button>
      </div>
    </div>
  );
}

function ProfileView({stages,settings,courseResults,weeklyActivity,pastWeeks,courseCRCount,onSettingsPress,onStatPress,onGoToStages,onGoToCourses,onOpenProgress,onOpenBikeSetup}){
  const [selectedWeek,setSelectedWeek]=useState(pastWeeks.length-1);
  const stagesRidden=stages.filter(s=>s.time).length;
  const coursesComplete=courseResults.length;
  const crCount=stages.filter(s=>s.cr).length;
  const dayMax=Math.max(...weeklyActivity.meters,1);
  const weekMaxMins=Math.max(...pastWeeks.map(w=>w.mins),1);
  const weekLabel=weeksAgo=>weeksAgo===0?"This Week":weeksAgo===1?"1 Week Ago":`${weeksAgo} Weeks Ago`;
  const selectedMins=pastWeeks[selectedWeek].mins;

  return(
    <div>
      <div style={{background:"#fff",padding:"16px 20px 18px",borderBottom:`1px solid ${C.border}`}}>
        <div style={{display:"flex",alignItems:"center",gap:16,marginBottom:20}}>
          <div style={{width:60,height:60,borderRadius:"50%",background:C.surface,border:`2px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"}}>{settings.avatarUrl?<img src={settings.avatarUrl} style={{width:"100%",height:"100%",objectFit:"cover"}}/>:<Icon.User size={28} color={C.muted}/>}</div>
          <div style={{flex:1}}><div style={{fontSize:20,fontWeight:800,color:C.text}}>{settings.displayName}</div></div>
          <button className="tap" onClick={onSettingsPress} style={{width:36,height:36,borderRadius:9,background:C.surface,border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center"}}><Icon.Settings size={18} color={C.muted}/></button>
        </div>

        <div style={{display:"flex",gap:28}}>
          {[
            {label:"Followers",value:"—"},
            {label:"Stages Ridden",value:String(stagesRidden)},
            {label:"Courses Complete",value:String(coursesComplete)},
          ].map(s=>(
            <div key={s.label}>
              <div style={{fontSize:11,color:C.muted,fontWeight:500}}>{s.label}</div>
              <div style={{fontSize:17,color:C.text,fontWeight:700,marginTop:3}}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{padding:"14px 16px 0"}}>
        <div style={{fontSize:12,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Activity This Week</div>
        <div style={{display:"flex",alignItems:"flex-end",gap:4,height:30,marginBottom:5}}>
          {weeklyActivity.meters.map((m,i)=>{
            const pct=m>0?Math.max((m/dayMax)*100,10):4;
            return(
              <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
                <div style={{width:"100%",height:`${pct}%`,background:m>0?C.blue:"#F0F0F0",borderRadius:2,minHeight:2}}/>
                <div style={{fontSize:8,color:C.muted,fontWeight:500}}>{weeklyActivity.dayLabels[i]}</div>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{padding:"18px 16px 0"}}>
        <div style={{fontSize:12,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:10}}>{weekLabel(pastWeeks.length-1-selectedWeek)}</div>

        <div style={{display:"flex",gap:28,marginBottom:16}}>
          <div>
            <div style={{fontSize:13,color:C.muted}}>Stages</div>
            <div style={{fontSize:18,fontWeight:800,color:C.text,marginTop:3}}>{pastWeeks[selectedWeek].stages}</div>
          </div>
          <div>
            <div style={{fontSize:13,color:C.muted}}>Time</div>
            <div style={{fontSize:18,fontWeight:800,color:C.text,marginTop:3}}>{selectedMins>=60?`${Math.floor(selectedMins/60)}h ${selectedMins%60}m`:`${selectedMins}m`}</div>
          </div>
          <div>
            <div style={{fontSize:13,color:C.muted}}>Descent</div>
            <div style={{fontSize:18,fontWeight:800,color:C.text,marginTop:3}}>—</div>
          </div>
        </div>

        <div style={{display:"flex",alignItems:"flex-end",gap:3,height:44,marginBottom:6}}>
          {pastWeeks.map((w,i)=>{
            const pct=w.mins>0?Math.max((w.mins/weekMaxMins)*100,10):6;
            const isSelected=i===selectedWeek;
            return(
              <button key={i} onClick={()=>setSelectedWeek(i)} style={{flex:1,height:"100%",display:"flex",alignItems:"flex-end",background:"none",border:"none",padding:0,cursor:"pointer"}}>
                <div style={{width:"100%",boxSizing:"border-box",height:`${pct}%`,background:isSelected?`${C.blue}22`:C.mutedL,border:isSelected?`1.5px solid ${C.blue}`:"none",borderRadius:2,minHeight:3}}/>
              </button>
            );
          })}
        </div>
        <div style={{display:"flex",justifyContent:"space-between"}}>
          <div style={{fontSize:9,color:C.muted}}>12 wks ago</div>
          <div style={{fontSize:9,color:C.muted}}>Now</div>
        </div>
      </div>

      <div style={{padding:"0 16px 24px"}}>
               {[
          {label:"Statistics",Ic:Icon.BarChart,onClick:onOpenProgress},
          {label:"Stages",Ic:Icon.Lightning,onClick:onGoToStages},
         {label:"Courses",Ic:Icon.Flag,onClick:onGoToCourses},
         {label:"Garage",Ic:Icon.Bike,onClick:onOpenBikeSetup},
          {label:"Posts",Ic:Icon.Image,onClick:null},
        ].map((item,i,arr)=>(
          <button key={item.label} className="tap" onClick={item.onClick||undefined} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"13px 0",background:"none",border:"none",borderBottom:i<arr.length-1?`1px solid ${C.border}`:"none",textAlign:"left"}}>
            <item.Ic size={18} color={C.muted}/>
            <div style={{flex:1,fontSize:14,fontWeight:600,color:C.text}}>{item.label}</div>
            <Icon.ChevronRight size={16} color={C.mutedL}/>
          </button>
        ))}
      </div>

      <div style={{padding:"0 16px 60px"}}>
        <button className="tap" onClick={onSettingsPress} style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 0",borderBottom:`1px solid ${C.border}`,background:"none",color:C.text,fontSize:14,fontWeight:500}}>
          Settings<Icon.ChevronRight/>
        </button>
        {["Connected Apps","Privacy"].map((item,i)=>(
          <button key={item} className="tap" style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 0",borderBottom:i<1?`1px solid ${C.border}`:"none",background:"none",color:C.text,fontSize:14,fontWeight:500}}>
            {item}<Icon.ChevronRight/>
          </button>
        ))}
        <button className="tap" onClick={async()=>{try{if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration();const sub=reg&&await reg.pushManager.getSubscription();if(sub)await supabase.rpc('remove_push_subscription',{p_endpoint:sub.endpoint});}}catch(e){}supabase.auth.signOut();}} style={{width:"100%",display:"flex",justifyContent:"space-between",alignItems:"center",padding:"14px 0",background:"none",color:C.red,fontSize:14,fontWeight:500,border:"none"}}>Sign Out<Icon.ChevronRight/></button>
      </div>
    </div>
  );
}

// ── Stage Builder ─────────────────────────────────────────────────────────────
  function pointAtDistance(coords,targetDist){
 if(!coords||coords.length<2)return coords&&coords[0]?coords[0]:null;
 let acc=0;
 for(let i=0;i<coords.length-1;i++){
 const a=coords[i],b=coords[i+1];
 const segDist=haversine(a,b);
 if(acc+segDist>=targetDist){
 const remain=targetDist-acc;
 const frac=segDist===0?0:remain/segDist;
 return{lat:a.lat+(b.lat-a.lat)*frac,lng:a.lng+(b.lng-a.lng)*frac};
 }
 acc+=segDist;
 } 
 return coords[coords.length-1];
 }
 // New stage: cut the end of the recording back to where you were last riding, not where you stopped,
// stood around and unlocked your phone (that GPS mess made the finish pin land where everyone stops).
function cleanStageEnd(pts,loc){
  const p=pts.filter(x=>!(typeof x.acc==="number"&&x.acc>30));
  let last=-1;
  for(let i=p.length-1;i>0;i--){if(!p[i].ts||!p[i-1].ts)continue;const dt=(p[i].ts-p[i-1].ts)/1000;if(dt>0&&haversine(p[i],p[i-1])/dt>=2.5){last=i;break;}}
  const out=last>0?p.slice(0,last+1):[...pts,loc];
  return out.map(x=>({lat:x.lat,lng:x.lng}));
}
function trimLineFromEnd(coords,targetDist){
  if(!coords||coords.length<2)return coords||[];
  return trimLineFromStart([...coords].reverse(),targetDist).reverse();
}
function trimLineFromStart(coords,targetDist){
 if(!coords||coords.length<2)return coords||[];
 let acc=0;
 for(let i=0;i<coords.length-1;i++){
 const a=coords[i],b=coords[i+1];
 const segDist=haversine(a,b);
 if(acc+segDist>=targetDist){
 const remain=targetDist-acc;
 const frac=segDist===0?0:remain/segDist;
 const point={lat:a.lat+(b.lat-a.lat)*frac,lng:a.lng+(b.lng-a.lng)*frac};
 return[point,...coords.slice(i+1)];
 }
 acc+=segDist;
 }
 return[coords[coords.length-1]];
 }
 function StageBuilderSheet({onClose,onSave}){
  const [name,setName]=useState("");
  const [difficulty,setDifficulty]=useState("blue");
  const [builtBy,setBuiltBy]=useState("");
  const [privacy,setPrivacy]=useState("private");
  const [start,setStart]=useState(null);
  const [finish,setFinish]=useState(null);
  const [recording,setRecording]=useState(false);
  const [lineCoords,setLineCoords]=useState([]);
  const trackRef=useRef(null);
  const simulatePlace=()=>{if(!navigator.geolocation){alert("GPS not available");return;}navigator.geolocation.getCurrentPosition(pos=>{const loc={lat:pos.coords.latitude,lng:pos.coords.longitude};if(!start){setStart(loc);setLineCoords([loc]);setRecording(true);trackRef.current=navigator.geolocation.watchPosition(p=>setLineCoords(prev=>[...prev,{lat:p.coords.latitude,lng:p.coords.longitude,ts:p.timestamp,acc:p.coords.accuracy}]),err=>console.log(err),{enableHighAccuracy:true,maximumAge:0});}else if(!finish){const rawLine=cleanStageEnd(lineCoords,loc);let rawTotal=0;for(let i=0;i<rawLine.length-1;i++)rawTotal+=haversine(rawLine[i],rawLine[i+1]);const endTrim=rawTotal>60?trimLineFromEnd(rawLine,15):null;setFinish(endTrim&&endTrim.length?endTrim[endTrim.length-1]:loc);setRecording(false);navigator.geolocation.clearWatch(trackRef.current);const fullLine=endTrim&&endTrim.length?endTrim:[...lineCoords,loc];let total=0;for(let i=0;i<fullLine.length-1;i++)total+=haversine(fullLine[i],fullLine[i+1]);if(total>25){const trimmed=trimLineFromStart(fullLine,25);if(trimmed&&trimmed.length>0){setStart(trimmed[0]);setLineCoords(trimmed);}else{setLineCoords(fullLine);}}else{setLineCoords(fullLine);}}},err=>alert("Could not get location — make sure GPS is on"),{enableHighAccuracy:true,timeout:10000});};

    const canSave=name.trim()&&start&&finish;
  const dist=start&&finish?haversine(start,finish):null;
  return(
    <div style={{padding:"0 16px 60px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"4px 0 18px"}}>
        <div style={{fontSize:17,fontWeight:700,color:C.text}}>New Stage</div>
        <button className="tap" onClick={onClose} style={{background:C.surface,borderRadius:8,padding:"6px 14px",color:C.text,fontSize:13,fontWeight:500,border:`1px solid ${C.border}`}}>Cancel</button>
      </div>
      <input value={name} onChange={e=>setName(e.target.value)} placeholder="Stage name" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"13px 14px",fontSize:15,color:C.text,background:C.surface,marginBottom:16}}/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:12}}>
        {[{label:"Start Gate",color:C.green,gate:start},{label:"Finish Gate",color:C.red,gate:finish}].map(({label,color,gate})=>(
          <div key={label} style={{background:gate?`${color}10`:C.surface,border:`1.5px solid ${gate?color:C.border}`,borderRadius:12,padding:"13px 12px"}}>
            <div style={{fontSize:10,fontWeight:600,color:gate?color:C.muted,letterSpacing:0.8,marginBottom:4}}>{label.toUpperCase()}</div>
            {gate?<div style={{fontSize:11,color,fontWeight:500}}>{gate.lat.toFixed(4)}, {gate.lng.toFixed(4)}</div>:<div style={{fontSize:12,color:C.muted}}>Not placed</div>}
          </div>
        ))}
      </div>
      <button className="tap" onClick={simulatePlace} style={{width:"100%",background:C.surface,border:`1px dashed ${C.border}`,borderRadius:10,padding:"11px",fontSize:13,color:C.muted,marginBottom:dist?8:16,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
        <Icon.Location size={16} color={C.muted}/>{!start?"Place Start Gate":!finish?"Place Finish Gate":"Both gates placed ✓"}
      </button>
      {dist&&<div style={{textAlign:"center",fontSize:13,color:C.blue,marginBottom:16,fontWeight:600}}>Stage length: {formatDist(dist)}</div>}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:16}}>
        {[{val:"private",label:"Private",Icon:Icon.Lock},{val:"group",label:"Group",Icon:Icon.Users},{val:"public",label:"Public",Icon:Icon.Globe}].map(({val,label,Icon:Ic})=>(
          <button key={val} className="tap" onClick={()=>setPrivacy(val)} style={{background:privacy===val?C.orangeL:C.surface,border:`1.5px solid ${privacy===val?C.orange:C.border}`,borderRadius:10,padding:"12px 8px",textAlign:"center",transition:"all 0.15s"}}>
            <div style={{display:"flex",justifyContent:"center",marginBottom:4}}><Ic size={16} color={privacy===val?C.orange:C.muted}/></div>
            <div style={{fontSize:12,fontWeight:privacy===val?600:400,color:privacy===val?C.orange:C.text}}>{label}</div>
          </button>
        ))}
      </div>
      <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:10}}>Difficulty</div>
      <div style={{marginBottom:16}}><DifficultyPicker value={difficulty} onChange={setDifficulty}/></div>
      <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:10}}>Trail built by <span style={{textTransform:"none",letterSpacing:0,fontWeight:400}}>(optional)</span></div>
      <input value={builtBy} onChange={e=>setBuiltBy(e.target.value)} maxLength={60} placeholder="Give the builders credit" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"12px 14px",fontSize:14,color:C.text,background:C.surface,marginBottom:16}}/>
       <button className="tap" onClick={()=>canSave&&onSave({id:Date.now(),name:name.trim(),start,finish,privacy,difficulty,builtBy:builtBy.trim(),time:null,cr:false,crHolder:null,crDate:null,lineCoords})}
        style={{width:"100%",background:canSave?C.orange:C.surface,border:"none",borderRadius:12,padding:15,color:canSave?"#fff":C.muted,fontSize:15,fontWeight:700,transition:"all 0.2s"}}>
        {canSave?"Create Stage":"Complete all fields"}
      </button>
    </div>
  );
}

function GateDot({kind,color}){
  if(kind==="start")return <div style={{width:26,height:26,borderRadius:"50%",background:color,border:"3px solid #fff",boxShadow:`0 0 0 1.5px ${color}`,display:"flex",alignItems:"center",justifyContent:"center"}}><div style={{width:8,height:8,borderRadius:"50%",background:"#fff"}}/></div>;
  if(kind==="finish")return <div style={{width:26,height:26,borderRadius:"50%",background:"#fff",border:"3px solid #1A1A1A",display:"flex",alignItems:"center",justifyContent:"center"}}><div style={{width:8,height:8,borderRadius:"50%",background:"#1A1A1A"}}/></div>;
  return <div style={{width:26,height:26,borderRadius:"50%",background:"#fff",border:`2px dashed ${C.mutedL}`}}/>;
}
const STAGE_PRIVACY_SUB={private:"Only you can see and ride this stage",group:"Shared with the riders in your group",public:"Anyone can find, ride and time this stage"};
function NewStageSheet({onClose,onSave}){
  const [name,setName]=useState("");
  const [difficulty,setDifficulty]=useState("blue");
  const [builtBy,setBuiltBy]=useState("");
  const [showCredit,setShowCredit]=useState(false);
  const [privacy,setPrivacy]=useState("private");
  const [start,setStart]=useState(null);
  const [finish,setFinish]=useState(null);
  const [recording,setRecording]=useState(false);
  const [lineCoords,setLineCoords]=useState([]);
  const trackRef=useRef(null);
  const simulatePlace=()=>{if(!navigator.geolocation){alert("GPS not available");return;}navigator.geolocation.getCurrentPosition(pos=>{const loc={lat:pos.coords.latitude,lng:pos.coords.longitude};if(!start){setStart(loc);setLineCoords([loc]);setRecording(true);trackRef.current=navigator.geolocation.watchPosition(p=>setLineCoords(prev=>[...prev,{lat:p.coords.latitude,lng:p.coords.longitude,ts:p.timestamp,acc:p.coords.accuracy}]),err=>console.log(err),{enableHighAccuracy:true,maximumAge:0});}else if(!finish){const rawLine=cleanStageEnd(lineCoords,loc);let rawTotal=0;for(let i=0;i<rawLine.length-1;i++)rawTotal+=haversine(rawLine[i],rawLine[i+1]);const endTrim=rawTotal>60?trimLineFromEnd(rawLine,15):null;setFinish(endTrim&&endTrim.length?endTrim[endTrim.length-1]:loc);setRecording(false);navigator.geolocation.clearWatch(trackRef.current);const fullLine=endTrim&&endTrim.length?endTrim:[...lineCoords,loc];let total=0;for(let i=0;i<fullLine.length-1;i++)total+=haversine(fullLine[i],fullLine[i+1]);if(total>25){const trimmed=trimLineFromStart(fullLine,25);if(trimmed&&trimmed.length>0){setStart(trimmed[0]);setLineCoords(trimmed);}else{setLineCoords(fullLine);}}else{setLineCoords(fullLine);}}},err=>alert("Could not get location — make sure GPS is on"),{enableHighAccuracy:true,timeout:10000});};
  const redoGates=()=>{if(trackRef.current!==null&&navigator.geolocation)navigator.geolocation.clearWatch(trackRef.current);trackRef.current=null;setStart(null);setFinish(null);setLineCoords([]);setRecording(false);};
  const [gateLocked,setGateLocked]=useState(false);
  useEffect(()=>{if(start&&!finish)setGateLocked(true);},[start]);
  const canSave=!!(name.trim()&&start&&finish);
  const dist=start&&finish?haversine(start,finish):null;
  let live=0;for(let i=0;i<lineCoords.length-1;i++)live+=haversine(lineCoords[i],lineCoords[i+1]);
  const missing=[];if(!name.trim())missing.push("add a name");if(!start)missing.push("place both gates");else if(!finish)missing.push("place the finish gate");
  const dcolor=(DIFFICULTIES.find(d=>d.val===difficulty)||DIFFICULTIES[0]).color;
  const lab=(t,extra)=><div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:8}}>{t}{extra}</div>;
  const gateRow=(kind,title,done)=>(
    <div style={{display:"flex",alignItems:"center",gap:12}}>
      <div style={{width:26,display:"flex",justifyContent:"center",flexShrink:0}}><GateDot kind={done?kind:"empty"} color={dcolor}/></div>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:14,fontWeight:700,color:C.text}}>{title}</div>
        <div style={{fontSize:12,color:done?C.green:C.muted,marginTop:1}}>{done?"Placed":"Not placed"}</div>
      </div>
      {done&&<div style={{width:20,height:20,borderRadius:"50%",background:C.green,display:"flex",alignItems:"center",justifyContent:"center"}}><Icon.Check size={11} color="#fff"/></div>}
    </div>
  );
  return(
    <div style={{padding:"0 16px 74px"}}>
      <style>{"@keyframes gatePulse{0%{box-shadow:0 0 0 0 rgba(37,99,235,.45)}100%{box-shadow:0 0 0 9px rgba(37,99,235,0)}}"}</style>
      {gateLocked&&<TouchLock dim title="Start gate placed" sub="Screen locked while you ride the trail, so rain can't move anything." label="Hold to unlock and place finish gate" onUnlock={()=>setGateLocked(false)}/>}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"4px 0 16px"}}>
        <div style={{fontSize:19,fontWeight:800,letterSpacing:-0.3,color:C.text}}>New Stage</div>
        <button className="tap" onClick={onClose} style={{background:C.surface,borderRadius:8,padding:"6px 14px",color:C.text,fontSize:13,fontWeight:500,border:`1px solid ${C.border}`}}>Cancel</button>
      </div>
      <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,padding:14,marginBottom:20}}>
        {gateRow("start","Start gate",!!start)}
        <div style={{display:"flex",alignItems:"stretch",gap:12,margin:"4px 0"}}>
          <div style={{width:26,display:"flex",justifyContent:"center",flexShrink:0}}><div style={{width:0,borderLeft:finish?`2px solid ${C.text}`:`2px dashed ${C.mutedL}`,minHeight:30}}/></div>
          <div style={{flex:1,display:"flex",alignItems:"center",fontSize:12,fontWeight:600,color:recording?C.blue:C.muted}}>
            {recording&&<><span style={{width:8,height:8,borderRadius:"50%",background:C.blue,marginRight:8,animation:"gatePulse 1.3s infinite"}}/>Recording · {formatDist(live)}</>}
            {finish&&dist!==null&&<>Stage length · {formatDist(dist)}</>}
          </div>
        </div>
        {gateRow("finish","Finish gate",!!finish)}
        {!finish?(
          <>
            <button className="tap" onClick={simulatePlace} style={{width:"100%",marginTop:14,background:C.blue,border:"none",borderRadius:12,padding:13,color:"#fff",fontSize:14,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
              <Icon.Location size={16} color="#fff"/>{!start?"Place Start Gate":"Place Finish Gate"}
            </button>
            <div style={{textAlign:"center",fontSize:11,color:C.muted,marginTop:8}}>{!start?"Stand at the top of the trail":"Ride down, then place it at the bottom"}</div>
          </>
        ):(
          <button className="tap" onClick={redoGates} style={{marginTop:12,background:"none",border:"none",color:C.muted,fontSize:12,fontWeight:600,padding:0}}>Redo gates</button>
        )}
      </div>
      {lab("Name")}
      <input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Rock Garden" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:12,padding:14,fontSize:16,fontWeight:600,color:C.text,background:C.surface,marginBottom:20}}/>
      {lab("Difficulty")}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:20}}>
        {DIFFICULTIES.map(d=>{const on=difficulty===d.val;return(
          <button key={d.val} className="tap" onClick={()=>setDifficulty(d.val)} style={{background:on?`${d.color}15`:C.surface,border:`1.5px solid ${on?d.color:C.border}`,borderRadius:12,padding:"11px 6px",display:"flex",flexDirection:"column",alignItems:"center",gap:6}}>
            <div style={{height:22,display:"flex",alignItems:"center"}}><TallDiamond color={d.color} size={22}/></div>
            <div style={{fontSize:12,fontWeight:on?700:500,color:on?d.color:C.text}}>{d.label}</div>
          </button>
        );})}
      </div>
      {lab("Who can see it")}
      <div style={{display:"flex",background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:3,gap:2}}>
        {[{val:"private",label:"Private",Ic:Icon.Lock},{val:"group",label:"Group",Ic:Icon.Users},{val:"public",label:"Public",Ic:Icon.Globe}].map(({val,label,Ic})=>{const on=privacy===val;return(
          <button key={val} className="tap" onClick={()=>setPrivacy(val)} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:6,padding:"9px 0",borderRadius:9,border:"none",background:on?"#fff":"transparent",boxShadow:on?"0 1px 3px rgba(0,0,0,0.12)":"none",fontSize:13,fontWeight:on?700:500,color:on?C.blue:C.muted}}>
            <Ic size={14} color={on?C.blue:C.muted}/>{label}
          </button>
        );})}
      </div>
      <div style={{fontSize:12,color:C.muted,margin:"8px 2px 20px"}}>{STAGE_PRIVACY_SUB[privacy]}</div>
      {lab("Trail built by",<span style={{textTransform:"none",letterSpacing:0,fontWeight:400}}> (optional)</span>)}
      <div style={{marginBottom:6}}>
        {showCredit||builtBy?(
          <input value={builtBy} onChange={e=>setBuiltBy(e.target.value)} maxLength={60} placeholder="Who built this trail?" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"12px 14px",fontSize:14,color:C.text,background:C.surface}}/>
        ):(
          <button className="tap" onClick={()=>setShowCredit(true)} style={{background:"none",border:"none",padding:0,color:C.blue,fontSize:13,fontWeight:600,display:"flex",alignItems:"center",gap:6}}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>Credit the trail builders
          </button>
        )}
      </div>
      <div style={{position:"sticky",bottom:74,margin:"0 -16px",background:"#fff",borderTop:`1px solid ${C.border}`,padding:"12px 16px"}}>
        {missing.length>0&&<div style={{textAlign:"center",fontSize:12,color:C.muted,marginBottom:8}}>To create: {missing.join(" and ")}</div>}
        <button className="tap" onClick={()=>canSave&&onSave({id:Date.now(),name:name.trim(),start,finish,privacy,difficulty,builtBy:builtBy.trim(),time:null,cr:false,crHolder:null,crDate:null,lineCoords})}
          style={{width:"100%",background:canSave?C.orange:C.surface,border:canSave?"none":`1px solid ${C.border}`,borderRadius:12,padding:15,color:canSave?"#fff":C.mutedL,fontSize:15,fontWeight:700,transition:"all 0.2s"}}>
          Create Stage
        </button>
      </div>
    </div>
  );
}

// ── Course Builder Sheet ──────────────────────────────────────────────────────
 function courseDiffColor(stage){return(DIFFICULTIES.find(d=>d.val===stage.difficulty)||DIFFICULTIES[0]).color;}
function coursePinHtml(n,done,s=30){const c=done?"#15803D":"#2563EB";return `<svg width="${s}" height="${Math.round(s*38/30)}" viewBox="-26 -62 52 66" style="display:block;overflow:visible"><path d="M0,0 C-6,-12 -22,-22 -22,-36 A22,22 0 1 1 22,-36 C22,-22 6,-12 0,0 Z" fill="${c}" fill-opacity="0.16" stroke="${c}" stroke-width="5" stroke-linejoin="round"/><text x="0" y="-27" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="27" fill="${c}" stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke">${n}</text></svg>`;}
function coursePinEl(n,done){const el=document.createElement('div');el.style.cssText='width:22px;height:28px;';el.innerHTML=coursePinHtml(n,done,22);return el;}
function CourseRunChip({record}){return record?<span style={{display:"inline-flex",alignItems:"center",gap:6,fontSize:12.5,fontWeight:700,color:"#92400E",background:"#FFFBEB",border:"1px solid #F5E3A3",borderRadius:999,padding:"4px 11px"}}><GoldCrown size={14}/>Course record</span>:<span style={{display:"inline-flex",alignItems:"center",gap:6,fontSize:12.5,fontWeight:700,color:C.blue,background:`${C.blue}12`,border:`1px solid ${C.blue}40`,borderRadius:999,padding:"4px 11px"}}>New PB</span>;}
// One course run: total, crown/PB and every stage split. Opened from the feed post or Course Records.
function CourseRunScreen({run,stages,onClose,onOpenCourse}){
  const sp=Array.isArray(run.splits)?run.splits:null;
  const st=id=>stages.find(s=>String(s.id)===String(id));
  const dist=sp?sp.reduce((a,x)=>{const s=st(x.stage_id);return a+(s?haversine(s.start,s.finish):0);},0):0;
  const mode=({race:"Race",mashup:"Mashup",practice:"Practice"})[run.mode||"race"]||"Race";
  const when=run.finished_at?new Date(run.finished_at).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}):"";
  const n=sp?sp.length:(run.stage_count||0);
  const better=run.pb_delta_ms!=null&&run.pb_delta_ms<0;
  return(
    <div style={{position:"fixed",inset:0,background:"#fff",zIndex:160,display:"flex",flexDirection:"column"}}>
      <div style={{padding:"calc(env(safe-area-inset-top,0px) + 16px) 16px 12px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onClose} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:17,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{run.course_name||"Course"}</div>
          <div style={{fontSize:12,color:C.muted}}>{[mode,when,n?`${n} stages`:null].filter(Boolean).join(" · ")}</div>
        </div>
      </div>
      <div style={{flex:1,overflowY:"auto",paddingBottom:24}}>
        <div style={{textAlign:"center",padding:"22px 20px 18px",borderBottom:`1px solid ${C.border}`}}>
          {run.record?<CourseRunChip record/>:better?<CourseRunChip/>:null}
          <div style={{fontSize:46,fontWeight:800,color:C.text,marginTop:10,fontVariantNumeric:"tabular-nums",letterSpacing:"-0.02em"}}>{formatTime(run.total_time_ms)}</div>
          {dist>0&&<div style={{fontSize:13,color:C.muted,marginTop:4}}>{formatDist(dist)} · {n} stages</div>}
          {run.pb_delta_ms!=null&&<div style={{marginTop:10,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}><H2hPill d={run.pb_delta_ms}/><span style={{fontSize:12,color:C.muted}}>vs previous best</span></div>}
        </div>
        <div style={{padding:"16px 16px 0"}}>
          <div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5,marginBottom:8}}>Splits</div>
          {!sp?<div style={{fontSize:13,color:C.muted,lineHeight:1.5,padding:"8px 0"}}>Splits weren't saved for this run. Course runs from now on keep every stage split.</div>:(
            <div style={{border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}>
              {sp.map((x,i)=>{const s=st(x.stage_id);const col=s?courseDiffColor(s):C.mutedL;return(
                <div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"12px 14px",borderBottom:i<sp.length-1?`1px solid ${C.border}`:"none"}}>
                  <div style={{width:22,height:22,borderRadius:"50%",background:C.surface,fontSize:11,fontWeight:700,color:C.muted,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{i+1}</div>
                  <svg width="10" height="13" viewBox="0 0 18 24" style={{flexShrink:0}}><path d="M9 1L17 12 9 23 1 12z" fill={col}/></svg>
                  <div style={{flex:1,minWidth:0,fontSize:14,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{x.name||(s&&s.name)||"Stage"}</div>
                  <div style={{textAlign:"right",flexShrink:0}}>
                    <div style={{fontSize:14,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(x.time_ms)}</div>
                    <div style={{marginTop:3}}>{x.prev_best_ms?<H2hPill d={x.time_ms-x.prev_best_ms}/>:<span style={{fontSize:11,color:C.mutedL}}>First run</span>}</div>
                  </div>
                </div>);})}
            </div>
          )}
          {sp&&<div style={{fontSize:11.5,color:C.mutedL,marginTop:8,textAlign:"center"}}>Pills compare each stage with the rider's previous best on it</div>}
        </div>
      </div>
      {onOpenCourse&&<div style={{padding:"12px 16px calc(env(safe-area-inset-bottom,0px) + 16px)",borderTop:`1px solid ${C.border}`,background:"#fff",flexShrink:0}}><button className="tap newPill" onClick={onOpenCourse} style={{width:"100%",justifyContent:"center"}}><Icon.Flag size={16} color={C.blue}/>Race it again</button></div>}
    </div>
  );
}
// Feed post for a finished course: map with every stage, time, crown/PB, and all the splits on tap.
function CourseFinishFeedCard({item,stages,courses,onOpenCourse}){
  const [open,setOpen]=useState(false);
  const ctx=item.context||{};
  const sp=Array.isArray(ctx.splits)?ctx.splits:[];
  const cs=sp.map(x=>stages.find(s=>String(s.id)===String(x.stage_id))).filter(Boolean);
  const map=useMemo(()=>recapMapPaths(cs.map((s,i)=>({n:i+1,line:s.line_coords&&s.line_coords.length>1?s.line_coords:[s.start,s.finish]}))),[item.id,cs.length]);
  const recap={map,stages:cs.map(s=>({diff:s.difficulty}))};
  const url=cs.length?recapMapUrl(map,400,500):null;
  const dist=cs.reduce((a,s)=>a+haversine(s.start,s.finish),0);
  const course=(courses||[]).find(c=>String(c.id)===String(ctx.course_id));
  const better=ctx.pb_delta_ms!=null&&ctx.pb_delta_ms<0;
  const box=(v,l)=><div style={{background:"#fff",borderRadius:10,padding:"10px 8px",textAlign:"center",border:`1px solid ${C.border}`}}><div style={{fontSize:14,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{v}</div><div style={{fontSize:10,color:C.muted,marginTop:2}}>{l}</div></div>;
  return(
    <div style={{padding:"14px 16px",borderBottom:`1px solid ${C.border}`}}>
      <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,overflow:"hidden"}}>
        <div style={{display:"flex",alignItems:"flex-start",gap:12,padding:"14px 14px 12px"}}>
          <Avatar size={38} url={item.avatarUrl}/>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,color:C.text,lineHeight:1.4}}><span style={{fontWeight:700}}>{item.userName}</span> finished a course</div><div style={{fontSize:11,color:C.muted,marginTop:2}}>{item.ago}</div></div>
          <div style={{width:30,height:30,borderRadius:8,background:`${C.green}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Flag size={15} color={C.green}/></div>
        </div>
        {cs.length>0&&<div className="tap" onClick={()=>setOpen(true)} style={{margin:"0 12px",borderRadius:12,overflow:"hidden",border:`1px solid ${C.border}`,background:C.mapPark,aspectRatio:"4 / 5",position:"relative",cursor:"pointer"}}>
          {url&&<img src={url} alt="" style={{width:"100%",height:"100%",display:"block",objectFit:"cover"}} onError={e=>{e.currentTarget.style.display="none";}}/>}
          <RecapMapOverlay recap={recap} w={400} h={500} pinColor={C.green}/>
        </div>}
        <div style={{padding:"12px 14px 0",display:"flex",alignItems:"center",gap:8}}>
          <div style={{flex:1,minWidth:0,fontSize:16,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{ctx.course_name||(course&&course.name)||"Course"}</div>
          {ctx.record?<CourseRunChip record/>:better?<CourseRunChip/>:null}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,padding:"10px 12px 0"}}>{box(formatTime(ctx.total_time_ms),"Time")}{box(sp.length||ctx.stage_count||"-","Stages")}{box(dist>0?formatDist(dist):"-","Distance")}</div>
        <button className="tap" onClick={()=>setOpen(true)} style={{margin:12,width:"calc(100% - 24px)",background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,display:"flex",alignItems:"center",gap:10,padding:"13px 14px",fontSize:14,fontWeight:700,color:C.text,textAlign:"left"}}><span style={{flex:1}}>See all {sp.length} splits</span><Icon.ChevronRight size={16}/></button>
      </div>
      {open&&<CourseRunScreen run={ctx} stages={stages} onClose={()=>setOpen(false)} onOpenCourse={course&&onOpenCourse?()=>{setOpen(false);onOpenCourse(course);}:null}/>}
    </div>
  );
}
// "View record run" on Course Records: loads the fastest run for the course and opens it.
function RecordRunButton({course,stages}){
  const [run,setRun]=useState(null);
  const [busy,setBusy]=useState(false);
  const open=async()=>{
    if(busy)return;setBusy(true);
    const{data}=await supabase.from('course_results').select('total_time_ms,splits,mode,completed_at').eq('course_id',course.id).order('total_time_ms',{ascending:true}).limit(1);
    setBusy(false);
    const r=data&&data[0];
    if(r)setRun({course_id:course.id,course_name:course.name,total_time_ms:r.total_time_ms,splits:r.splits||null,record:true,mode:r.mode,finished_at:r.completed_at,pb_delta_ms:null});
  };
  return(<>
    <button className="tap" onClick={open} style={{order:2,marginTop:8,width:"100%",background:"#fff",border:`1px solid ${C.border}`,borderRadius:10,padding:"11px 12px",display:"flex",alignItems:"center",fontSize:14,fontWeight:700,color:C.blue}}><span style={{flex:1,textAlign:"left"}}>{busy?"Loading…":"View record run"}</span><Icon.ChevronRight size={16} color={C.blue}/></button>
    {run&&<CourseRunScreen run={run} stages={stages} onClose={()=>setRun(null)}/>}
  </>);
}
function CourseFeedCard({item,course,stages,onOpen}){
  const cs=course.stageIds.map(id=>stages.find(s=>s.id===id)).filter(Boolean);
  const map=useMemo(()=>recapMapPaths(cs.map((s,i)=>({n:i+1,line:s.line_coords&&s.line_coords.length>1?s.line_coords:[s.start,s.finish]}))),[course.id,cs.length]);
  const recap={map,stages:cs.map(s=>({diff:s.difficulty}))};
  const url=recapMapUrl(map);
  const total=cs.reduce((a,s)=>a+haversine(s.start,s.finish),0);
  const mode=({race:"Race",mashup:"Mashup",practice:"Practice"})[course.mode||"race"]||"Race";
  const box=(v,l)=><div style={{background:"#fff",borderRadius:10,padding:"10px 8px",textAlign:"center",border:`1px solid ${C.border}`}}><div style={{fontSize:14,fontWeight:700,color:C.text}}>{v}</div><div style={{fontSize:10,color:C.muted,marginTop:2}}>{l}</div></div>;
  return(
    <div style={{padding:"14px 16px",borderBottom:`1px solid ${C.border}`}}>
      <div className="tap" onClick={()=>onOpen&&onOpen(course)} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,overflow:"hidden",cursor:"pointer"}}>
        <div style={{display:"flex",alignItems:"flex-start",gap:12,padding:"14px 14px 12px"}}>
          <Avatar size={38} url={item.avatarUrl}/>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,color:C.text,lineHeight:1.4}}><span style={{fontWeight:700}}>{item.userName}</span> created a new course</div><div style={{fontSize:11,color:C.muted,marginTop:2}}>{item.ago}</div></div>
          <div style={{width:30,height:30,borderRadius:8,background:`${C.blue}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Flag size={15} color={C.blue}/></div>
        </div>
        <div style={{margin:"0 12px",borderRadius:12,overflow:"hidden",border:`1px solid ${C.border}`,background:C.mapPark,aspectRatio:"16 / 9",position:"relative"}}>
          {url&&<img src={url} alt="" style={{width:"100%",height:"100%",display:"block",objectFit:"cover"}} onError={e=>{e.currentTarget.style.display="none";}}/>}
          <RecapMapOverlay recap={recap}/>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,padding:"12px 12px 0"}}>{box(cs.length,"Stages")}{box(formatDist(total),"Distance")}{box(mode,"Mode")}</div>
        <div style={{margin:12,background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,display:"flex",alignItems:"center",gap:12,padding:"13px 14px"}}>
          <div style={{width:40,height:40,borderRadius:12,background:`${C.blue}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Flag size={18} color={C.blue}/></div>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{course.name}</div><div style={{fontSize:12,color:C.muted,marginTop:2}}>Tap to open the course</div></div>
          <span style={{fontSize:12,fontWeight:700,color:C.blue,flexShrink:0}}>View course →</span>
        </div>
      </div>
    </div>
  );
}
function CourseStagesMap({courseStages,height=170}){
  const mapContainer=useRef(null);
  const map=useRef(null);
  const layerIdsRef=useRef([]);
  const markersRef=useRef([]);
  const stageIdsKey=courseStages.map(s=>s.id).join(',');

  const drawStages=()=>{
    if(!map.current||!map.current.isStyleLoaded())return;
    layerIdsRef.current.forEach(id=>{
      if(map.current.getLayer(id))map.current.removeLayer(id);
      if(map.current.getSource(id))map.current.removeSource(id);
    });
    layerIdsRef.current=[];
    markersRef.current.forEach(m=>m.remove());
    markersRef.current=[];
    if(courseStages.length===0)return;
    const boundsPoints=[];
    courseStages.forEach((stage,i)=>{
      const coords=stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish];
      coords.forEach(c=>boundsPoints.push([c.lng,c.lat]));
      const id='course-line-'+stage.id;
      map.current.addSource(id,{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:coords.map(c=>[c.lng,c.lat])}}});
      map.current.addLayer({id,type:'line',source:id,paint:{'line-color':'#2563EB','line-width':4,'line-opacity':0.9}});
      layerIdsRef.current.push(id);
      const el=document.createElement('div');
      el.style.cssText='width:24px;height:24px;border-radius:50%;background:#2563EB;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;font-family:Inter,sans-serif;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.3);';
      el.textContent=String(i+1);
      map.current.setPaintProperty(id,'line-color',courseDiffColor(stage));const marker=new window.mapboxgl.Marker({element:coursePinEl(i+1,false),anchor:'bottom'}).setLngLat([stage.start.lng,stage.start.lat]).addTo(map.current);
      markersRef.current.push(marker);
    });
    if(boundsPoints.length>0){
      const lats=boundsPoints.map(p=>p[1]),lngs=boundsPoints.map(p=>p[0]);
      map.current.fitBounds([[Math.min(...lngs),Math.min(...lats)],[Math.max(...lngs),Math.max(...lats)]],{padding:{top:64,bottom:30,left:40,right:40},duration:400});
    }
  };

  useEffect(()=>{
    if(map.current)return;
    const token=import.meta.env.VITE_MAPBOX_TOKEN;
    if(!token)return;
    import('https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js').then(()=>{
      const mapboxgl=window.mapboxgl;
      mapboxgl.accessToken=token;
      map.current=new mapboxgl.Map({container:mapContainer.current,style:'mapbox://styles/mapbox/outdoors-v12',center:[DEFAULT_CENTER.lng,DEFAULT_CENTER.lat],zoom:11});
      map.current.on('load',()=>{drawStages();});
    });
  },[]);

  useEffect(()=>{if(map.current&&map.current.isStyleLoaded())drawStages();},[stageIdsKey]);

  return(
    <div style={{position:"relative",width:"100%",height,borderRadius:12,overflow:"hidden",border:`1px solid ${C.border}`}}>
      <link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet"/>
      <div ref={mapContainer} style={{width:"100%",height:"100%"}}/>
    </div>
  );
}
function CourseStagePickerMap({stages,selectedIds,onToggle}){
  const mapContainer=useRef(null);
  const map=useRef(null);
  const markersRef=useRef([]);
  const onToggleRef=useRef(onToggle);
  useEffect(()=>{onToggleRef.current=onToggle;},[onToggle]);

  const midpoint=(stage)=>{
    if(stage.line_coords&&stage.line_coords.length>1){
      const raw=stage.line_coords;
      const coords=[raw[0]];
      for(let i=1;i<raw.length;i++){if(haversine(coords[coords.length-1],raw[i])<100){coords.push(raw[i]);}}
      if(coords.length<2)coords.push(raw[raw.length-1]);
      let totalLen=0;const segLens=[];
      for(let i=0;i<coords.length-1;i++){const d=haversine(coords[i],coords[i+1]);segLens.push(d);totalLen+=d;}
      const halfLen=totalLen/2;let acc=0,midPoint=coords[0];
      for(let i=0;i<segLens.length;i++){if(acc+segLens[i]>=halfLen){const remain=halfLen-acc;const frac=segLens[i]>0?remain/segLens[i]:0;midPoint={lat:coords[i].lat+(coords[i+1].lat-coords[i].lat)*frac,lng:coords[i].lng+(coords[i+1].lng-coords[i].lng)*frac};break;}acc+=segLens[i];}
      return midPoint;
    }
    return{lat:(stage.start.lat+stage.finish.lat)/2,lng:(stage.start.lng+stage.finish.lng)/2};
  };

  const rebuildMarkers=()=>{
    if(!map.current)return;
    markersRef.current.forEach(m=>m.remove());
    markersRef.current=[];
    stages.forEach(stage=>{
      const idx=selectedIds.indexOf(stage.id);try{const lid='pick-line-'+stage.id;const co=stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish];const gj={type:'Feature',geometry:{type:'LineString',coordinates:co.map(c=>[c.lng,c.lat])}};if(map.current.getSource(lid)){map.current.getSource(lid).setData(gj);}else{map.current.addSource(lid,{type:'geojson',data:gj});map.current.addLayer({id:lid,type:'line',source:lid,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':courseDiffColor(stage),'line-width':4}});}map.current.setPaintProperty(lid,'line-opacity',idx>=0?1:0.55);}catch(e){}
      const on=idx>=0;
      const pt=midpoint(stage);
      const el=document.createElement('div');
      el.style.cssText='display:flex;flex-direction:column;align-items:center;cursor:pointer;';
      el.innerHTML=on
        ?`${coursePinHtml(idx+1,false)}<div style="margin-top:2px;font-size:10px;font-weight:600;color:#1A1A1A;background:rgba(255,255,255,0.9);border-radius:4px;padding:1px 5px;white-space:nowrap;">${stage.name}</div>`
        :`<div style="width:26px;height:26px;border-radius:50%;background:#fff;border:2px solid #C4C4C4;box-shadow:0 2px 6px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;"><svg width="13" height="13" viewBox="0 0 24 24"><polygon points="13,2 3,14 12,14 11,22 21,10 12,10" fill="#8A8A8A"/></svg></div><div style="margin-top:2px;font-size:10px;font-weight:600;color:#6B6B6B;background:rgba(255,255,255,0.9);border-radius:4px;padding:1px 5px;white-space:nowrap;">${stage.name}</div>`;
      el.addEventListener('click',()=>onToggleRef.current(stage.id));
      const marker=new window.mapboxgl.Marker(on?{element:el,anchor:'bottom',offset:[0,18]}:{element:el}).setLngLat([pt.lng,pt.lat]).addTo(map.current);
      markersRef.current.push(marker);
    });
  };

  useEffect(()=>{
    if(map.current)return;
    const token=import.meta.env.VITE_MAPBOX_TOKEN;
    if(!token)return;
    import('https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js').then(()=>{
      const mapboxgl=window.mapboxgl;
      mapboxgl.accessToken=token;
      const opts={container:mapContainer.current,style:'mapbox://styles/mapbox/outdoors-v12'};
      if(stages.length>0){
        const pts=stages.map(s=>midpoint(s));
        const lats=pts.map(p=>p.lat),lngs=pts.map(p=>p.lng);
        opts.bounds=[[Math.min(...lngs),Math.min(...lats)],[Math.max(...lngs),Math.max(...lats)]];
        opts.fitBoundsOptions={padding:60};
      } else {
        opts.center=[DEFAULT_CENTER.lng,DEFAULT_CENTER.lat];
        opts.zoom=12;
      }
      map.current=new mapboxgl.Map(opts);
      map.current.on('load',()=>{rebuildMarkers();});
    });
  },[]);

  useEffect(()=>{if(map.current&&map.current.loaded())rebuildMarkers();},[selectedIds,stages]);

  return(
    <div style={{position:"relative",width:"100%",height:"100%"}}>
      <link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet"/>
      <div ref={mapContainer} style={{width:"100%",height:"100%"}}/>
    </div>
  );
}
// ── Feed stops: pinned on a course by its creator, riders get a nudge when they reach one
const GEL_PATHS='<g transform="rotate(38 12 12) translate(12 12) scale(1.02) translate(-12 -12)"><path d="M8 21.8V6.2L7.3 2.4h3.9l1.3 2.4 1.4-2.4h3.7l-.6 3.8v15.6z"/><path d="M8 9.2h9"/><path d="M8 18.8h9"/></g>';
function feedPinEl(){const el=document.createElement('div');el.style.cssText='width:30px;height:30px;border-radius:9px;background:#F59E0B;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.3);border:2px solid #fff;';el.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">'+GEL_PATHS+'</svg>';return el;}
// which ride a stop is on: the transfer (finish of stage k-1 → start of stage k) it sits closest to. Returns k (0-based stage it leads to)
function feedStopLeg(p,courseStages){
  if(!courseStages||courseStages.length<2)return 0;
  const segD=(a,b)=>{const kx=111320*Math.cos(p.lat*Math.PI/180),ky=110540;const ax=(a.lng-p.lng)*kx,ay=(a.lat-p.lat)*ky,bx=(b.lng-p.lng)*kx,by=(b.lat-p.lat)*ky;const dx=bx-ax,dy=by-ay,l2=dx*dx+dy*dy;const t=l2?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/l2)):0;const x=ax+t*dx,y=ay+t*dy;return Math.sqrt(x*x+y*y);};
  let best=1,bd=Infinity;
  for(let k=1;k<courseStages.length;k++){const a=courseStages[k-1],b=courseStages[k];if(!a||!b||!a.finish||!b.start)continue;const d=segD(a.finish,b.start);if(d<bd){bd=d;best=k;}}
  return best;
}
function FeedStopPicker({courseStages,onAdd,onCancel}){
  const box=useRef(null),map=useRef(null);
  const [name,setName]=useState("");
  useEffect(()=>{
    const token=import.meta.env.VITE_MAPBOX_TOKEN;if(!token)return;
    import('https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js').then(()=>{
      const mapboxgl=window.mapboxgl;mapboxgl.accessToken=token;
      const pts=[];courseStages.forEach(st=>{const cs=st.line_coords&&st.line_coords.length>1?st.line_coords:[st.start,st.finish];cs.forEach(c=>pts.push([c.lng,c.lat]));});
      const opts={container:box.current,style:'mapbox://styles/mapbox/outdoors-v12'};
      if(pts.length){const la=pts.map(p=>p[1]),ln=pts.map(p=>p[0]);opts.bounds=[[Math.min(...ln),Math.min(...la)],[Math.max(...ln),Math.max(...la)]];opts.fitBoundsOptions={padding:50};}else{opts.center=[DEFAULT_CENTER.lng,DEFAULT_CENTER.lat];opts.zoom=13;}
      map.current=new mapboxgl.Map(opts);
      map.current.on('load',()=>{courseStages.forEach((st,i)=>{const cs=st.line_coords&&st.line_coords.length>1?st.line_coords:[st.start,st.finish];const id='fs-line-'+i;map.current.addSource(id,{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:cs.map(c=>[c.lng,c.lat])}}});map.current.addLayer({id,type:'line',source:id,paint:{'line-color':courseDiffColor(st),'line-width':4,'line-opacity':0.9}});new mapboxgl.Marker({element:coursePinEl(i+1,false),anchor:'bottom'}).setLngLat([st.start.lng,st.start.lat]).addTo(map.current);});});
    });
    return()=>{try{map.current&&map.current.remove();}catch(e){}map.current=null;};
  },[]);
  const add=()=>{if(!map.current||!name.trim())return;const c=map.current.getCenter();onAdd({lat:c.lat,lng:c.lng,name:name.trim()});};
  return(
    <div style={{position:"fixed",inset:0,zIndex:400,background:"#fff",display:"flex",flexDirection:"column"}}>
      <div style={{padding:"calc(env(safe-area-inset-top, 0px) + 16px) 16px 12px",borderBottom:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div><div style={{fontSize:17,fontWeight:700,color:C.text}}>Add feed stop</div><div style={{fontSize:12,color:C.muted,marginTop:2}}>Move the map to place the pin</div></div>
        <button className="tap" onClick={onCancel} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,padding:"6px 12px",color:C.text,fontSize:13}}>Cancel</button>
      </div>
      <div style={{position:"relative",flex:1}}>
        <div ref={box} style={{position:"absolute",inset:0}}/>
        <div style={{position:"absolute",left:12,right:12,top:12,background:"#fff",borderRadius:12,padding:"10px 12px",fontSize:12.5,color:"#4A4A4A",boxShadow:"0 4px 14px rgba(0,0,0,0.12)",textAlign:"center",pointerEvents:"none"}}>Drag the map so the pin sits on the feed stop</div>
        <div style={{position:"absolute",left:"50%",top:"50%",transform:"translate(-50%,-100%)",display:"flex",flexDirection:"column",alignItems:"center",pointerEvents:"none"}}>
          <div style={{width:40,height:40,borderRadius:12,background:"#F59E0B",display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 6px 16px rgba(0,0,0,0.25)"}} dangerouslySetInnerHTML={{__html:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+GEL_PATHS+'</svg>'}}/>
          <div style={{width:3,height:12,background:"#F59E0B",borderRadius:2}}/>
          <div style={{width:8,height:8,borderRadius:"50%",background:"rgba(0,0,0,0.35)"}}/>
        </div>
      </div>
      <div style={{padding:"14px 16px calc(26px + env(safe-area-inset-bottom))",borderTop:`1px solid ${C.border}`}}>
        <input value={name} onChange={e=>setName(e.target.value)} placeholder="Name e.g. Café hut" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"12px 14px",fontSize:15,color:C.text,background:C.surface}}/>
        <div style={{display:"flex",gap:8,marginTop:10}}>
          <button className="tap" onClick={onCancel} style={{flex:1,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:12,padding:12,fontSize:14,fontWeight:700,color:C.text}}>Cancel</button>
          <button className="tap" onClick={add} style={{flex:1,background:name.trim()?C.blue:"#C4C4C4",border:"none",borderRadius:12,padding:12,fontSize:14,fontWeight:700,color:"#fff"}}>Add stop</button>
        </div>
      </div>
    </div>
  );
}
function FeedStopNudge({stop,stageNo,onEaten,onLater}){
  useEffect(()=>{playBeep(660,200);try{navigator.vibrate&&navigator.vibrate([200,100,200]);}catch(e){}},[]);
  return(
    <div style={{position:"fixed",left:12,right:12,top:"calc(env(safe-area-inset-top, 0px) + 12px)",zIndex:300,background:"#fff",border:`1px solid ${C.border}`,borderRadius:16,padding:14,boxShadow:"0 10px 30px rgba(17,24,39,0.16)",textAlign:"left"}}>
      <div style={{display:"flex",gap:12,alignItems:"flex-start"}}>
        <div style={{width:38,height:38,borderRadius:12,background:"#FFF8E7",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><GEL_ICON/></div>
        <div style={{minWidth:0}}>
          <div style={{fontSize:15,fontWeight:700,color:C.text}}>You're at {stop.name}</div>
          <div style={{fontSize:13,color:C.muted,lineHeight:1.4,marginTop:2}}>Feed stop · grab something to eat and drink before Stage {stageNo}.</div>
        </div>
      </div>
      <div style={{display:"flex",gap:8,marginTop:12}}>
        <button className="tap" onClick={onLater} style={{flex:1,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:12,padding:10,fontSize:13.5,fontWeight:700,color:C.text}}>Not now</button>
        <button className="tap" onClick={onEaten} style={{flex:1,background:C.blue,border:"none",borderRadius:12,padding:10,fontSize:13.5,fontWeight:700,color:"#fff"}}>Eaten</button>
      </div>
    </div>
  );
}

function CourseBuilderSheet({stages,course,onClose,onSave}){
  const [name,setName]=useState(course?.name||"");
  const [privacy,setPrivacy]=useState(course?.privacy==="group"?"private":(course?.privacy||"public"));
  const [eventDate,setEventDate]=useState(course?.eventDate||"");
  const [len,setLen]=useState(course&&Array.isArray(course.days)&&course.days.length?"multi":"single");
  const [days,setDays]=useState(course&&Array.isArray(course.days)&&course.days.length?course.days.map(d=>({date:d.date||"",ids:d.stageIds||[]})):[{date:"",ids:[]},{date:"",ids:[]}]);
  const [activeDay,setActiveDay]=useState(0);
  const [singleIds,setSingleIds]=useState(course&&!(Array.isArray(course.days)&&course.days.length)?(course.stageIds||[]):[]);
  const pickRef=useRef(null);
  const multi=len==="multi";
  const selectedIds=multi?((days[activeDay]||{}).ids||[]):singleIds;
  const setSelectedIds=fn=>multi?setDays(ds=>ds.map((d,i)=>i===activeDay?{...d,ids:typeof fn==="function"?fn(d.ids):fn}:d)):setSingleIds(fn);
  const pickLen=v=>{if(v===len)return;if(v==="multi"){setPrivacy("private");setDays(ds=>ds.map((d,i)=>i===0&&!d.ids.length&&!d.date?{date:eventDate||"",ids:singleIds}:d));setActiveDay(0);}setLen(v);};
  const [mode,setMode]=useState(course?.mode||"race");
  const [pickMode,setPickMode]=useState("list");
  const [feedStops,setFeedStops]=useState(course?.feedStops||[]);
  const [addingStop,setAddingStop]=useState(false);
  const toggle=id=>setSelectedIds(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id]);
  const moveUp=i=>{if(i===0)return;setSelectedIds(prev=>{const a=[...prev];[a[i-1],a[i]]=[a[i],a[i-1]];return a;});};
  const moveDown=i=>setSelectedIds(prev=>{if(i===prev.length-1)return prev;const a=[...prev];[a[i],a[i+1]]=[a[i+1],a[i]];return a;});
  const totalDist=selectedIds.reduce((acc,id)=>{const s=stages.find(x=>x.id===id);return s?acc+haversine(s.start,s.finish):acc;},0);
  const allIds=multi?days.flatMap(d=>d.ids):selectedIds;
  const sortedDays=[...days].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const canSave=name.trim()&&(multi?(days.every(d=>d.date&&d.ids.length>=2)&&new Set(allIds).size>=2):selectedIds.length>=2);
  const rootRef=useRef(null);
  useEffect(()=>{const hd=rootRef.current;const el=hd&&hd.parentElement,sc=hd&&hd.nextElementSibling;if(!el||!sc)return;let y0=0;const ts=e=>{y0=e.touches[0].clientY;};const tm=e=>{const t=e.target;if(t.closest&&t.closest('.mapboxgl-map'))return;const dy=e.touches[0].clientY-y0;if(!sc.contains(t)){e.preventDefault();return;}if((sc.scrollTop<=0&&dy>0)||(sc.scrollTop+sc.clientHeight>=sc.scrollHeight-1&&dy<0))e.preventDefault();};el.addEventListener('touchstart',ts,{passive:true});el.addEventListener('touchmove',tm,{passive:false});return()=>{el.removeEventListener('touchstart',ts);el.removeEventListener('touchmove',tm);};},[]);

  return(
    <div style={{height:"100%",display:"flex",flexDirection:"column",background:"#fff"}}>
      <div ref={rootRef} style={{padding:"16px 16px 12px",background:"white",borderBottom:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between",alignItems:"center",flexShrink:0}}>
        <div>
          <div style={{fontSize:17,fontWeight:700,color:C.text}}>{course?"Edit Course":"Build Course"}</div>
          <div style={{fontSize:12,color:C.muted,marginTop:2}}>{course?"Rename, add or remove stages":"String stages into a race"}</div>
        </div>
        <button className="tap" onClick={onClose} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,padding:"6px 12px",color:C.text,fontSize:13}}>Close</button>
      </div>

      <div style={{flex:1,overflowY:"auto",padding:"16px"}}>

        <input value={name} onChange={e=>setName(e.target.value)} placeholder="Course name e.g. Sunday Enduro" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"13px 14px",fontSize:15,color:C.text,background:C.surface,marginBottom:20}}/>
        <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:6}}>Length</div>
        <div style={{display:"flex",background:"#F0F0EE",borderRadius:12,padding:3,height:40,marginBottom:6}}>
          {[{val:"single",label:"Single day"},{val:"multi",label:"Multi-day"}].map(p=>(
            <button key={p.val} className="tap" onClick={()=>pickLen(p.val)} style={{flex:1,borderRadius:9,background:len===p.val?"#fff":"none",border:"none",color:len===p.val?C.text:"#7A7A78",fontSize:14,fontWeight:len===p.val?600:500,boxShadow:len===p.val?"0 1px 3px rgba(0,0,0,0.12)":"none",transition:"all 0.15s"}}>{p.label}</button>
          ))}
        </div>
        <div style={{fontSize:12,color:C.muted,lineHeight:1.4,marginBottom:20}}>{multi?"Several days, different stages each day. Day results plus an overall total.":"One set of stages, ridden in one go."}</div>
        {multi&&(
          <div style={{marginBottom:20}}>
            <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:10}}>Days</div>
            {days.map((d,i)=>(
              <div key={i} style={{border:`1.5px solid ${activeDay===i?C.blue:C.border}`,borderRadius:14,padding:12,marginBottom:10,background:"#fff"}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
                  <div style={{fontSize:14,fontWeight:700,color:C.text,flex:1}}>Day {i+1}</div>
                  <input type="date" value={d.date} min={new Date().toISOString().slice(0,10)} onChange={e=>{const v=e.target.value;setDays(ds=>ds.map((x,j)=>j===i?{...x,date:v}:x));}} style={{boxSizing:"border-box",minWidth:0,width:150,border:`1.5px solid ${C.border}`,borderRadius:10,padding:"8px 10px",fontSize:13.5,color:C.text,background:C.surface}}/>
                  {days.length>2&&<button className="tap" onClick={()=>{setDays(ds=>ds.filter((_,j)=>j!==i));setActiveDay(0);}} style={{width:28,height:28,borderRadius:6,background:C.surface,border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",color:C.muted,fontSize:15,flexShrink:0}}>×</button>}
                </div>
                {d.ids.map((id,j)=>{const st=stages.find(s=>s.id===id);return st?(
                  <div key={id} style={{display:"flex",alignItems:"center",gap:10,padding:"5px 0"}}>
                    <div style={{width:26,height:26,borderRadius:"50%",background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",boxShadow:"0 1px 4px rgba(0,0,0,0.06)",color:C.blue,fontSize:12,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{j+1}</div>
                    <div style={{fontSize:13.5,fontWeight:500,color:C.text}}>{st.name}</div>
                  </div>):null;})}
                <button className="tap" onClick={()=>{setActiveDay(i);setTimeout(()=>{pickRef.current&&pickRef.current.scrollIntoView({behavior:"smooth",block:"start"});},60);}} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:7,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:12,padding:10,fontSize:13.5,fontWeight:700,color:C.text,marginTop:d.ids.length?6:0}}><span style={{color:C.blue,fontSize:17,lineHeight:1}}>+</span>{d.ids.length?"Edit stages":"Add stages"}</button>
              </div>
            ))}
            {days.length<7&&<button className="tap" onClick={()=>{setDays(ds=>[...ds,{date:"",ids:[]}]);setActiveDay(days.length);}} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:7,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:12,padding:11,fontSize:14,fontWeight:700,color:C.text}}><span style={{color:C.blue,fontSize:18,lineHeight:1}}>+</span>Add day</button>}
            <div ref={pickRef}/>
          </div>
        )}

        {!multi&&<div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:10}}>Course Mode</div>}
        <div style={{display:multi?"none":"flex",flexDirection:"column",gap:8,marginBottom:20}}>
          {COURSE_MODES.map(m=>(
            <button key={m.id} className="tap" onClick={()=>setMode(m.id)} style={{display:"flex",alignItems:"flex-start",gap:12,background:mode===m.id?`${C.blue}10`:C.surface,border:`1.5px solid ${mode===m.id?C.blue:C.border}`,borderRadius:14,padding:"14px 16px",textAlign:"left",transition:"all 0.15s"}}>
              <div style={{width:24,flexShrink:0,display:"flex",alignItems:"center"}}><m.Ic size={20} color={mode===m.id?C.blue:C.muted}/></div>
              <div style={{flex:1}}>
                <div style={{fontSize:14,fontWeight:700,color:mode===m.id?C.blue:C.text,marginBottom:2}}>{m.label}</div>
                <div style={{fontSize:12,color:C.muted,lineHeight:1.4}}>{m.desc}</div>
              </div>
              {mode===m.id&&<Icon.Check size={18} color={C.blue}/>}
            </button>
          ))}
        </div>

        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
          <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase"}}>{multi?`Day ${activeDay+1} stages`:"Select Stages"} ({selectedIds.length} selected)</div>
          <div style={{display:"flex",background:C.surface,borderRadius:8,padding:2}}>
            {["list","map"].map(m=>(
              <button key={m} className="tap" onClick={()=>setPickMode(m)} style={{padding:"5px 10px",borderRadius:6,background:pickMode===m?"#fff":"none",border:"none",fontSize:11,fontWeight:pickMode===m?600:400,color:pickMode===m?C.text:C.muted,boxShadow:pickMode===m?"0 1px 3px rgba(0,0,0,0.1)":"none"}}>{m==="list"?"List":"Map"}</button>
            ))}
          </div>
        </div>

        {pickMode==="list"?stages.map(stage=>{
          const on=selectedIds.includes(stage.id),pos=selectedIds.indexOf(stage.id);
          return(
            <button key={stage.id} className="tap" onClick={()=>toggle(stage.id)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,background:on?`${C.blue}0D`:C.surface,border:`1px solid ${on?C.blue:C.border}`,borderRadius:12,padding:"12px 14px",marginBottom:8,textAlign:"left",transition:"all 0.15s"}}>
              <div style={{width:28,height:28,borderRadius:"50%",background:on?C.blue:"#E0E0E0",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:on?"white":"#999",flexShrink:0}}>{on?pos+1:"·"}</div>
              <div style={{flex:1}}>
                <div style={{fontSize:14,fontWeight:500,color:on?C.text:C.muted}}>{stage.name}</div>
                <div style={{fontSize:11,color:C.muted,marginTop:2}}>{formatDist(haversine(stage.start,stage.finish))} · {stage.privacy}</div>
              </div>
              {on&&<Icon.Check size={18} color={C.blue}/>}
            </button>
          );
        }):(
          <div style={{marginBottom:16}}>
            <div style={{textAlign:"center",fontSize:12,fontWeight:600,color:C.blue,background:`${C.blue}10`,borderRadius:8,padding:"8px",marginBottom:8}}>
              {selectedIds.length===0?"Tap a stage to add it as Stage 1":`Tap a stage to add it as Stage ${selectedIds.length+1}`}
            </div>
            <div style={{width:"100%",height:420,borderRadius:12,overflow:"hidden",border:`1px solid ${C.border}`}}>
              <CourseStagePickerMap stages={stages} selectedIds={selectedIds} onToggle={toggle}/>
            </div>
          </div>
        )}

        {selectedIds.length>0&&(
          <div style={{marginBottom:16}}>
            <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:10}}>Route Preview</div>
            <CourseStagesMap courseStages={selectedIds.map(id=>stages.find(s=>s.id===id)).filter(Boolean)}/>
          </div>
        )}

        {selectedIds.length>=2&&(
          <div style={{marginTop:4,marginBottom:16}}>
            <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:10}}>Stage Order</div>
            {selectedIds.map((id,i)=>{
              const stage=stages.find(s=>s.id===id);
              if(!stage)return null;
              return(
                <div key={id} style={{display:"flex",alignItems:"center",gap:10,background:"white",border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 12px",marginBottom:6}}>
                  <div style={{width:26,height:26,borderRadius:"50%",background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",boxShadow:"0 1px 4px rgba(0,0,0,0.06)",color:C.blue,fontSize:12,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{i+1}</div>
                  <div style={{flex:1,fontSize:13,fontWeight:500,color:C.text}}>{stage.name}</div>
                  <div style={{display:"flex",gap:4}}>
                    <button className="tap" onClick={e=>{e.stopPropagation();moveUp(i);}} style={{width:28,height:28,borderRadius:6,background:C.surface,border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center"}}><Icon.ChevronUp size={14} color={i===0?C.mutedL:C.text}/></button>
                    <button className="tap" onClick={e=>{e.stopPropagation();moveDown(i);}} style={{width:28,height:28,borderRadius:6,background:C.surface,border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center"}}><Icon.ChevronDown size={14} color={i===selectedIds.length-1?C.mutedL:C.text}/></button>
                  </div>
                </div>
              );
            })}
            {totalDist>0&&<div style={{textAlign:"center",fontSize:13,color:C.blue,fontWeight:600,marginTop:8}}>Total: {formatDist(totalDist)}</div>}
            {(()=>{const cs=selectedIds.map(id=>stages.find(s=>s.id===id)).filter(Boolean);return(
              <div style={{marginTop:20}}>
                <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:6}}>Feed stops · optional</div>
                <div style={{fontSize:12,color:C.muted,lineHeight:1.4,marginBottom:10}}>Pin where riders can grab food or water. They'll get a nudge when they reach it.</div>
                {feedStops.map((f,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:10,background:"white",border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 12px",marginBottom:6}}>
                    <div style={{width:30,height:30,borderRadius:9,background:"#FFF8E7",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><GEL_ICON size={18}/></div>
                    <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:600,color:C.text}}>{f.name}</div><div style={{fontSize:11.5,color:C.muted}}>On the ride to Stage {feedStopLeg(f,cs)+1}</div></div>
                    <button className="tap" onClick={()=>setFeedStops(p=>p.filter((_,j)=>j!==i))} style={{width:28,height:28,borderRadius:6,background:C.surface,border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",color:C.muted,fontSize:15}}>×</button>
                  </div>
                ))}
                <button className="tap" onClick={()=>setAddingStop(true)} style={{width:"100%",display:"flex",alignItems:"center",justifyContent:"center",gap:7,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:12,padding:11,fontSize:14,fontWeight:700,color:C.text}}><span style={{color:C.blue,fontSize:18,lineHeight:1}}>+</span>Add feed stop</button>
                {addingStop&&<FeedStopPicker courseStages={cs} onCancel={()=>setAddingStop(false)} onAdd={f=>{setFeedStops(p=>[...p,f]);setAddingStop(false);}}/>}
              </div>
            );})()}
          </div>
        )}

        {!multi&&<div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:6}}>Date · optional</div>}
        {!multi&&<input type="date" value={eventDate} min={new Date().toISOString().slice(0,10)} onChange={e=>setEventDate(e.target.value)} style={{width:"100%",boxSizing:"border-box",display:"block",minWidth:0,border:`1.5px solid ${C.border}`,borderRadius:10,padding:"12px 14px",fontSize:15,color:C.text,background:C.surface,marginBottom:6}}/>}
        {!multi&&<div style={{fontSize:12,color:C.muted,lineHeight:1.4,marginBottom:20}}>Add a date and it shows under Planned, and mates can add it to their calendar.</div>}
        <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:6}}>Who can join</div>
        <div style={{fontSize:12,color:C.muted,lineHeight:1.4,marginBottom:8}}>{privacy==="private"?(multi?"Multi-day events are private for now. ":"")+"Only people with your join code can see it. The code is made when you create it.":"Shows in Courses for everyone."}</div>
        <div style={{display:"flex",background:"#F0F0EE",borderRadius:12,padding:3,height:40,marginBottom:20}}>
          {[{val:"public",label:"Public"},{val:"private",label:"Private"}].map(p=>(
            <button key={p.val} className="tap" onClick={()=>{if(multi&&p.val==="public")return;setPrivacy(p.val);}} style={{opacity:multi&&p.val==="public"?0.4:1,flex:1,borderRadius:9,background:privacy===p.val?"#fff":"none",border:"none",color:privacy===p.val?C.text:"#7A7A78",fontSize:14,fontWeight:privacy===p.val?600:500,boxShadow:privacy===p.val?"0 1px 3px rgba(0,0,0,0.12)":"none",transition:"all 0.15s"}}>{p.label}</button>
          ))}
        </div>

      </div>

      <div style={{padding:"12px 16px",borderTop:`1px solid ${C.border}`,flexShrink:0}}>
        <button className="tap" onClick={()=>canSave&&onSave({id:course?.id||Date.now(),name:name.trim(),stageIds:multi?[...new Set(allIds)]:selectedIds,privacy:multi?"private":privacy,eventDate:multi?((sortedDays[0]||{}).date||null):(eventDate||null),days:multi?sortedDays.map(d=>({date:d.date,stageIds:d.ids})):null,mode:multi?"race":mode,times:{},bestPerStage:{},feedStops:(multi?[]:feedStops).map(f=>({...f,to:feedStopLeg(f,selectedIds.map(id=>stages.find(x=>x.id===id)).filter(Boolean))}))})} style={{width:"100%",background:canSave?"rgba(250,250,248,0.95)":C.surface,border:`1.5px solid ${canSave?"#E2E2DE":C.border}`,borderRadius:14,boxShadow:canSave?"0 2px 8px rgba(0,0,0,0.06)":"none",padding:15,color:canSave?C.text:C.muted,fontSize:15,fontWeight:700,transition:"all 0.2s"}}>
          {canSave?(course?"Save Changes":`Create ${privacy==="private"?"private ":""}${multi?"event":"course"}`):(multi?"Every day needs a date and 2 stages":"Select at least 2 stages")}
        </button>
      </div>
    </div>
  );
}

// ── Race Map Overlay ──────────────────────────────────────────────────────────
function RaceMapOverlay({courseStages,onClose,doneCount=0,feedStops=[]}){
  useEffect(()=>{ // feed stop pins, added once the map is ready
    if(!feedStops.length)return;
    const t=setInterval(()=>{if(map.current&&window.mapboxgl){clearInterval(t);feedStops.forEach(f=>{try{new window.mapboxgl.Marker({element:feedPinEl()}).setLngLat([f.lng,f.lat]).addTo(map.current);}catch(e){}});}},300);
    return()=>clearInterval(t);
  },[]);
  const mapContainer=useRef(null);
  const map=useRef(null);
  const userMarkerRef=useRef(null);
  const userMarkerInnerRef=useRef(null);
  const [userPos,setUserPos]=useState(null);

  useEffect(()=>{
    if(!navigator.geolocation)return;
    const id=navigator.geolocation.watchPosition(pos=>{
      setUserPos({lat:pos.coords.latitude,lng:pos.coords.longitude,heading:pos.coords.heading});
    },err=>console.log(err),{enableHighAccuracy:true,maximumAge:2000,timeout:10000});
    return()=>navigator.geolocation.clearWatch(id);
  },[]);

  useEffect(()=>{
    if(map.current)return;
    const token=import.meta.env.VITE_MAPBOX_TOKEN;
    if(!token)return;
    import('https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.js').then(()=>{
      const mapboxgl=window.mapboxgl;
      mapboxgl.accessToken=token;
      const boundsPoints=[];
      courseStages.forEach(stage=>{
        const coords=stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish];
        coords.forEach(c=>boundsPoints.push([c.lng,c.lat]));
      });
      const opts={container:mapContainer.current,style:'mapbox://styles/mapbox/outdoors-v12'};
      if(boundsPoints.length>0){
        const lats=boundsPoints.map(p=>p[1]),lngs=boundsPoints.map(p=>p[0]);
        opts.bounds=[[Math.min(...lngs),Math.min(...lats)],[Math.max(...lngs),Math.max(...lats)]];
        opts.fitBoundsOptions={padding:60};
      } else {
        opts.center=[DEFAULT_CENTER.lng,DEFAULT_CENTER.lat];
        opts.zoom=13;
      }
      map.current=new mapboxgl.Map(opts);
      map.current.on('load',()=>{
        courseStages.forEach((stage,i)=>{
          const coords=stage.line_coords&&stage.line_coords.length>1?stage.line_coords:[stage.start,stage.finish];
          const id='race-line-'+stage.id;
          map.current.addSource(id,{type:'geojson',data:{type:'Feature',geometry:{type:'LineString',coordinates:coords.map(c=>[c.lng,c.lat])}}});
          map.current.addLayer({id,type:'line',source:id,paint:{'line-color':'#2563EB','line-width':4,'line-opacity':0.9}});
          const el=document.createElement('div');
          el.style.cssText='width:26px;height:26px;border-radius:50%;background:#2563EB;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;font-family:Inter,sans-serif;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.3);';
          el.textContent=String(i+1);
          map.current.setPaintProperty(id,'line-color',courseDiffColor(stage));new mapboxgl.Marker({element:coursePinEl(i+1,i<doneCount),anchor:'bottom'}).setLngLat([stage.start.lng,stage.start.lat]).addTo(map.current);
        });
      });
    });
  },[]);

  useEffect(()=>{
    if(!userPos||!map.current)return;
    if(!userMarkerRef.current){
      const el=document.createElement('div');
      el.style.cssText='width:34px;height:34px;';
      const inner=document.createElement('div');
      inner.style.cssText='width:100%;height:100%;transition:transform 0.3s ease;';
      inner.innerHTML='<svg width="34" height="34" viewBox="0 0 34 34"><polygon points="17,2 25,17 17,12 9,17" fill="#2563EB" opacity="0.85"/><circle cx="17" cy="17" r="7" fill="#2563EB" stroke="white" stroke-width="3"/></svg>';
      el.appendChild(inner);
      userMarkerRef.current=new window.mapboxgl.Marker({element:el}).setLngLat([userPos.lng,userPos.lat]).addTo(map.current);
      userMarkerInnerRef.current=inner;
    } else {
      userMarkerRef.current.setLngLat([userPos.lng,userPos.lat]);
      if(userMarkerInnerRef.current&&typeof userPos.heading==='number'&&!isNaN(userPos.heading))userMarkerInnerRef.current.style.transform=`rotate(${userPos.heading}deg)`;
    }
  },[userPos]);

  return(
    <div style={{position:"fixed",inset:0,background:"#fff",zIndex:150,display:"flex",flexDirection:"column"}}>
      <div style={{position:"absolute",top:52,left:16,right:16,zIndex:10,display:"flex",justifyContent:"flex-end"}}>
        <button className="tap" onClick={onClose} style={{background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,padding:"7px 14px",color:C.text,fontSize:14,fontWeight:700,boxShadow:"0 2px 8px rgba(0,0,0,0.06)",display:"flex",alignItems:"center",gap:7}}><Icon.Close size={14} color={C.blue}/>Close Map</button>
      </div>
      <link href="https://api.mapbox.com/mapbox-gl-js/v3.3.0/mapbox-gl.css" rel="stylesheet"/>
      <div ref={mapContainer} style={{width:"100%",height:"100%"}}/>
    </div>
  );
}

// ── Race / Practice / Mashup Screen ──────────────────────────────────────────
// ── Race screens (Race mode): Stage complete + Race complete ─────────────────
const RACE_GOLD='#C9A227';
const RaceCrown=({size=16,color=RACE_GOLD})=><svg width={size} height={Math.round(size*20/24)} viewBox="0 0 24 20" aria-hidden="true"><path d="M3 19l-1.5-10L7 13l5-9 5 9 5.5-4L20 19H3z" fill={color} stroke={color} strokeLinejoin="round" strokeWidth="1"/></svg>;
const raceDelta=d=>(d<0?'-':'+')+(Math.abs(d)/1000).toFixed(2)+'s';

// base = bests as they were BEFORE this run started (see raceBase in RaceScreen), so saving a time can't change the comparison.
function stageOutcome(base,stageId,timeMs){
  const prev=base.stageBest[stageId]??null,rec=base.stageRecord[stageId];
  return{
    prev,
    delta:prev===null?null:timeMs-prev,
    pb:prev!==null&&timeMs<prev,
    record:rec!==undefined&&(rec===null||timeMs<rec)      // rec undefined = lookup not back yet, so no crown
  };
}

function RaceBadge({kind}){
  if(!kind)return null;
  const rec=kind==='record';
  return(
    <>
      <div style={{width:76,height:76,borderRadius:"50%",background:rec?"#FFFBEB":"#EFF6FF",border:`1px solid ${rec?"#F3E3B0":"#BFD3F8"}`,display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 10px"}}>
        {rec?<RaceCrown size={40}/>:<span style={{fontSize:26,fontWeight:800,color:C.blue,letterSpacing:-0.5}}>PB</span>}
      </div>
      <div style={{fontSize:12,fontWeight:800,letterSpacing:1,color:rec?"#92400E":C.blue,marginBottom:8}}>{rec?"NEW RECORD":"PERSONAL BEST"}</div>
    </>
  );
}

// delta === null means first run (no comparison)
function RaceDeltaPill({delta,vs}){
  if(delta===null)return <div style={{fontSize:12,color:C.muted,marginTop:10}}>{vs}</div>;
  const col=delta<0?C.green:C.red;
  return(
    <>
      <div style={{display:"flex",justifyContent:"center",marginTop:10}}>
        <div style={{display:"inline-flex",alignItems:"center",gap:6,padding:"6px 12px",borderRadius:999,background:`${col}26`,color:col,fontSize:15,fontWeight:800}}>
          <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><polygon points={delta<0?"1,3 11,3 6,10":"1,9 11,9 6,2"} fill={col}/></svg>{raceDelta(delta)}
        </div>
      </div>
      <div style={{fontSize:12,color:C.muted,marginTop:8}}>{vs}</div>
    </>
  );
}

function RaceRow({i,name,time,out}){
  const first=out.prev===null,col=first?C.text:(out.delta<0?C.green:C.red);
  const sub=first?'First run':(out.delta<0?'Previous best ':'Best ')+formatTime(out.prev);
  return(
    <div style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:C.surface,borderRadius:12,marginBottom:8,border:`1px solid ${C.border}`}}>
      <div style={{width:32,height:32,borderRadius:"50%",background:"#fff",border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:C.text,flexShrink:0}}>{i+1}</div>
      <div style={{flex:1,minWidth:0}}><div style={{fontSize:14,fontWeight:600,color:C.text}}>{name}</div><div style={{fontSize:11,color:C.muted,marginTop:1}}>{sub}</div></div>
      {out.record?<div style={{display:"flex",alignItems:"center",marginRight:2}}><RaceCrown/></div>:(out.pb&&<span style={{fontSize:10,fontWeight:800,color:C.blue,background:"#EFF6FF",borderRadius:4,padding:"2px 5px"}}>PB</span>)}
      <div style={{textAlign:"right"}}><div style={{fontSize:16,fontWeight:700,color:col}}>{formatTime(time)}</div>{!first&&<div style={{fontSize:11,fontWeight:700,color:col,marginTop:1}}>{raceDelta(out.delta)}</div>}</div>
    </div>
  );
}

const RaceNextBtn=({onClick,children})=>(
  <div style={{padding:"16px 20px 36px"}}>
    <button className="tap" onClick={onClick} style={{width:"100%",background:"rgba(37,99,235,0.10)",border:`1.5px solid ${C.blue}`,borderRadius:12,padding:14,color:C.text,fontSize:14,fontWeight:700}}>{children}</button>
  </div>
);

// Between stages (Race mode)
function RaceStageComplete({base,splits,courseStages,stageIndex,totalStages,isLast,onNext}){
  const last=splits[splits.length-1];
  const out=stageOutcome(base,last.stageId,last.time);
  const kind=out.record?'record':out.pb?'pb':null;
  const col=out.prev===null?C.text:(out.delta<0?C.green:C.red);
  const nextName=!isLast&&courseStages[stageIndex+1]?courseStages[stageIndex+1].name:null;
  return(
    <div style={{position:"fixed",inset:0,background:"#fff",zIndex:100,display:"flex",flexDirection:"column"}}>
      <div style={{padding:`${kind?56:92}px 20px 24px`,textAlign:"center"}}>
        <RaceBadge kind={kind}/>
        <div style={{fontSize:28,fontWeight:800,color:C.text,marginBottom:4}}>{last.name}</div>
        <div style={{fontSize:14,color:C.muted}}>Stage {stageIndex+1} of {totalStages} complete</div>
      </div>
      <div style={{padding:"24px 20px 22px",textAlign:"center",borderTop:`1px solid ${C.border}`,borderBottom:`1px solid ${C.border}`}}>
        <div style={{fontSize:12,color:C.muted,fontWeight:600,letterSpacing:1,marginBottom:6}}>STAGE TIME</div>
        <div style={{fontSize:52,fontWeight:800,color:col,fontVariantNumeric:"tabular-nums",lineHeight:1.1}}>{formatTime(last.time)}</div>
        <RaceDeltaPill delta={out.delta} vs={out.prev===null?"First run on this stage":`vs your best ${formatTime(out.prev)}`}/>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px"}}>
        <SavedOnPhoneBox cid={last.cid} style={{marginBottom:16}}/>
        <div style={{fontSize:13,fontWeight:600,color:C.text,marginBottom:12}}>Splits so far</div>
        {splits.map((s,i)=><RaceRow key={i} i={i} name={s.name} time={s.time} out={stageOutcome(base,s.stageId,s.time)}/>)}
        {nextName&&<div style={{textAlign:"center",padding:"10px 0 0",fontSize:13,color:C.muted}}>Next: <span style={{fontWeight:600,color:C.text}}>{nextName}</span></div>}
      </div>
      <RaceNextBtn onClick={onNext}>{isLast?"See Results →":"Next Stage →"}</RaceNextBtn>
    </div>
  );
}

// Race complete (Race mode)
// ── Race day results: podium, overall standings, your place on each stage, and your whole day
const ordinal=n=>{const s=["th","st","nd","rd"],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);};
const hhmm=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const durTxt=ms=>{const m=Math.round(ms/60000);return m>=60?`${Math.floor(m/60)}h ${m%60}m`:`${m} min`;};
// Race day share image (same look as the ride recap image)
async function drawCourseImage(d){
  const W=1080,P=60,F='Inter, -apple-system, "Helvetica Neue", Arial, sans-serif',mapW=W-P*2,rowH=118;
  const rows=d.stages.slice(0,6);
  const H=P+110+64+50+40+330+30+(d.win?110:0)+170*2+24+30+rows.length*rowH+30+60+P/2;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
  const fit=(t,max)=>{if(ctx.measureText(t).width<=max)return t;while(t.length>1&&ctx.measureText(t+'…').width>max)t=t.slice(0,-1);return t+'…';};
  let y=P;
  // header: bolt + Rivl, date
  ctx.save();ctx.translate(P,y);ctx.scale(2.4,2.4);ctx.beginPath();[[13,2],[3,14],[12,14],[11,22],[21,10],[12,10]].forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.fillStyle=C.blue;ctx.fill();ctx.restore();
  ctx.textBaseline='alphabetic';ctx.fillStyle=C.text;ctx.font=`800 46px ${F}`;if('letterSpacing' in ctx)ctx.letterSpacing='4px';ctx.fillText('Rivl',P+72,y+46);if('letterSpacing' in ctx)ctx.letterSpacing='0px';
  ctx.textAlign='right';ctx.fillStyle=C.muted;ctx.font=`600 32px ${F}`;ctx.fillText(d.date,W-P,y+44);ctx.textAlign='left';
  y+=110;
  ctx.fillStyle=C.text;ctx.font=`800 64px ${F}`;ctx.fillText(fit(d.course,mapW),P,y+50);y+=64;
  ctx.fillStyle=C.muted;ctx.font=`500 32px ${F}`;ctx.fillText(`Race day · ${d.count} stages`,P,y+34);y+=50+40;
  // result box
  rrect(ctx,P,y,mapW,330,28);ctx.fillStyle=C.surface;ctx.fill();ctx.strokeStyle=C.border;ctx.lineWidth=2;ctx.stroke();
  const pp=d.n<2?1:d.pos,pt=`P${pp}`,cc=pp===1?'#C9A227':pp===2?'#AEB2B8':pp===3?'#AD8158':null;ctx.font=`800 170px ${F}`;const ptw=ctx.measureText(pt).width;if(cc){ctx.save();ctx.translate(P+44+ptw/2-11.5*2.6,y+18);ctx.scale(2.6,2.6);ctx.fillStyle=cc;ctx.fill(new Path2D('M3 19l-1.5-10L7 13l5-9 5 9 5.5-4L20 19H3z'));ctx.fillRect(3,17,17,2.6);ctx.restore();}ctx.fillStyle=C.text;ctx.fillText(pt,P+44,y+215);
  const pw=ctx.measureText(pt).width;ctx.fillStyle=C.muted;ctx.font=`600 36px ${F}`;ctx.fillText(d.n<2?'first on the course':`of ${d.n} riders`,P+44+4,y+285);
  ctx.textAlign='right';ctx.fillStyle=C.muted;ctx.font=`600 26px ${F}`;if('letterSpacing' in ctx)ctx.letterSpacing='2px';ctx.fillText('TOTAL TIME',P+mapW-44,y+110);if('letterSpacing' in ctx)ctx.letterSpacing='0px';
  ctx.fillStyle=C.text;ctx.font=`800 72px ${F}`;ctx.fillText(formatTime(d.total),P+mapW-44,y+190);
  if(d.gap!=null){const good=d.gap<0,col=good?C.green:C.red,txt=`${good?'−':'+'}${(Math.abs(d.gap)/1000).toFixed(2)}s`;ctx.font=`800 32px ${F}`;const tw=ctx.measureText(txt).width+70;const gx=P+mapW-44-tw;rrect(ctx,gx,y+222,tw,56,28);ctx.fillStyle=col+'26';ctx.fill();ctx.fillStyle=col;ctx.beginPath();if(good){ctx.moveTo(gx+22,y+240);ctx.lineTo(gx+44,y+240);ctx.lineTo(gx+33,y+258);}else{ctx.moveTo(gx+22,y+260);ctx.lineTo(gx+44,y+260);ctx.lineTo(gx+33,y+242);}ctx.closePath();ctx.fill();ctx.textAlign='left';ctx.fillText(txt,gx+54,y+262);}
  ctx.textAlign='left';y+=330+30;
  // stage win chip
  if(d.win){ctx.font=`700 34px ${F}`;const txt=fit(`Stage win · ${d.win}`,mapW-120);const tw=ctx.measureText(txt).width+110;rrect(ctx,P,y,tw,80,20);ctx.fillStyle='#FFFBEB';ctx.fill();ctx.strokeStyle='#F3E3B0';ctx.stroke();ctx.save();ctx.translate(P+26,y+20);ctx.scale(1.7,1.7);ctx.fillStyle='#C9A227';ctx.fill(new Path2D('M3 19l-1.5-10L7 13l5-9 5 9 5.5-4L20 19H3z'));ctx.restore();ctx.fillStyle='#9A6B00';ctx.fillText(txt,P+86,y+52);y+=110;}
  // stats 2x2
  const sw=(mapW-24)/2;
  d.stats.forEach(([v,l],i)=>{const x=P+(i%2)*(sw+24),yy=y+Math.floor(i/2)*(170+24);rrect(ctx,x,yy,sw,170,24);ctx.fillStyle=C.surface;ctx.fill();ctx.strokeStyle=C.border;ctx.stroke();ctx.textAlign='center';ctx.fillStyle=C.text;ctx.font=`700 52px ${F}`;ctx.fillText(v,x+sw/2,yy+84);ctx.fillStyle=C.muted;ctx.font=`400 28px ${F}`;ctx.fillText(l,x+sw/2,yy+128);});
  ctx.textAlign='left';y+=170*2+24+30;
  // stage rows
  const listH=rows.length*rowH;
  rrect(ctx,P,y,mapW,listH,28);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle=C.border;ctx.stroke();
  rows.forEach((s,i)=>{
    const ry=y+i*rowH;
    if(i){ctx.beginPath();ctx.moveTo(P,ry);ctx.lineTo(P+mapW,ry);ctx.strokeStyle=C.border;ctx.stroke();}
    const col=(DIFFICULTIES.find(x=>x.val===s.diff)||DIFFICULTIES[0]).color;
    ctx.save();ctx.translate(P+44,ry+rowH/2);ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(14,0);ctx.lineTo(0,17);ctx.lineTo(-14,0);ctx.closePath();ctx.fill();ctx.restore();
    ctx.fillStyle=C.text;ctx.font=`600 38px ${F}`;ctx.fillText(fit(`${i+1} · ${s.name}`,mapW-380),P+86,ry+54);
    ctx.fillStyle=C.muted;ctx.font=`400 28px ${F}`;ctx.fillText(s.pos?`P${s.pos} on the stage`:'',P+86,ry+90);
    ctx.textAlign='right';ctx.fillStyle=C.text;ctx.font=`700 42px ${F}`;ctx.fillText(s.time!=null?formatTime(s.time):'—',P+mapW-36,ry+rowH/2+15);ctx.textAlign='left';
  });
  y+=listH+30;
  ctx.textAlign='center';ctx.fillStyle=C.mutedL;ctx.font=`600 28px ${F}`;ctx.fillText(window.location.host||'rivl.uk',W/2,y+40);
  return cv;
}
async function shareCourseImage(d){
  const cv=await drawCourseImage(d);
  const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
  if(!blob)return;
  const file=new File([blob],'rivl-race-day.png',{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file],title:'My Rivl race day'});return;}catch(e){if(e&&e.name==='AbortError')return;}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='rivl-race-day.png';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}

function CourseResults({course,courseStages,splits,user,day,savedCid,liveChallenges,addedRuns,onDone}){
  const [tab,setTab]=useState("overall");
  const [res,setRes]=useState(null);
  const [sharing,setSharing]=useState(false);
  const [finishedAt]=useState(()=>Date.now());
  const myTotal=splits.reduce((a,s)=>a+s.time,0);
  useEffect(()=>{
    (async()=>{
      const{data}=await supabase.from('course_results').select('user_id,total_time_ms,splits').eq('course_id',course.id);
      const rows=[...(data||[]),{user_id:user.id,total_time_ms:myTotal,splits:splits.map(s=>({stage_id:s.stageId,time_ms:s.time}))}]; // this run, even if it hasn't uploaded yet
      const best={},stageBest={};
      rows.forEach(r=>{
        if(!best[r.user_id]||r.total_time_ms<best[r.user_id])best[r.user_id]=r.total_time_ms;
        (Array.isArray(r.splits)?r.splits:[]).forEach(x=>{if(!x||x.time_ms==null)return;const k=String(x.stage_id);stageBest[k]=stageBest[k]||{};if(!stageBest[k][r.user_id]||x.time_ms<stageBest[k][r.user_id])stageBest[k][r.user_id]=x.time_ms;});
      });
      const ids=Object.keys(best);
      const{data:profs}=await supabase.from('profiles').select('id,display_name,avatar_url').in('id',ids);
      const who={};(profs||[]).forEach(p=>{who[p.id]=p;});
      const nm=id=>id===user.id?"You":((who[id]&&who[id].display_name)||"Rider");
      const overall=ids.map(id=>({id,name:nm(id),avatar:who[id]?.avatar_url||null,time:best[id]})).sort((a,b)=>a.time-b.time);
      const stagesOut=courseStages.map((st,i)=>{
        const b=stageBest[String(st.id)]||{};const mine=splits[i]?splits[i].time:null;
        if(mine!=null&&(!b[user.id]||mine<b[user.id]))b[user.id]=mine;
        const board=Object.keys(b).map(id=>({id,time:b[id]})).sort((x,y)=>x.time-y.time);
        const pos=board.findIndex(x=>x.id===user.id)+1;
        const w=board[0],second=board[1];
        return{stage:st,mine,pos,winner:w?{name:nm(w.id),time:w.time,me:w.id===user.id}:null,gap:mine==null||!w?null:(w.id===user.id?(second?mine-second.time:null):mine-w.time)};
      });
      setRes({overall,stages:stagesOut});
    })();
  },[]);
  const me=res?res.overall.findIndex(r=>r.id===user.id):-1;
  const n=res?res.overall.length:0;
  const pill=!res||n<2?null:(me===0?myTotal-res.overall[1].time:myTotal-res.overall[0].time);
  const diffCol=st=>(DIFFICULTIES.find(x=>x.val===st.difficulty)||DIFFICULTIES[0]).color;
  const lab=t=><div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",margin:"18px 0 10px"}}>{t}</div>;
  const row=(key,left,body,right,isMe)=>(
    <div key={key} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 12px",background:isMe?C.orangeL:"white",borderRadius:10,marginBottom:6,border:`1px solid ${isMe?C.orange:C.border}`}}>
      <div style={{width:34,flexShrink:0}}>{left}</div>
      <div style={{flex:1,minWidth:0}}>{body}</div>
      <div style={{textAlign:"right"}}>{right}</div>
    </div>
  );
  // the day: transfers + stages
  const tr=(day&&day.transfers)||[];
  const startTs=day&&day.started?Date.parse(day.started):null;
  const stageLen=courseStages.reduce((a,s)=>a+stageLengthM(s),0);
  const dist=tr.reduce((a,t)=>a+(t.dist_m||0),0)+stageLen;
  const climbs=tr.filter(t=>t.climb_m!=null);
  const climb=climbs.length?climbs.reduce((a,t)=>a+t.climb_m,0):null;
  const out=startTs?finishedAt-startTs:null;
  const moving=tr.reduce((a,t)=>a+(t.moving_ms||0),0)+myTotal;
  const tops=splits.map(s=>s.top).filter(v=>v);
  const doneStops=((day&&day.stopsDone)||[]).map(i=>(course.feedStops||[])[i]).filter(Boolean).map(f=>({...f,to:feedStopLeg(f,courseStages)}));
  const conn=(k,t,feed)=>(
    <div key={"c"+k} style={{display:"flex",gap:12,padding:"2px 12px"}}>
      <div style={{width:34,display:"flex",justifyContent:"center",flexShrink:0}}><div style={{borderLeft:"2px dashed #C4C4C4",minHeight:"100%"}}/></div>
      <div style={{flex:1,minWidth:0,padding:"10px 0",display:"flex",alignItems:"center",gap:10}}>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:13,fontWeight:600,color:"#4A4A4A"}}>Ride to Stage {k+1}</div>
          <div style={{fontSize:11.5,color:C.muted}}>{t?`${formatDist(t.dist_m||0)}${t.climb_m!=null?` · ${t.climb_m} m up`:""}`:"Not recorded"}</div>
          {feed.map((f,j)=><div key={j} style={{marginTop:4,display:"inline-flex",background:"#FFF8E7",border:"1px solid #FDE7B0",color:"#9A6B00",borderRadius:8,padding:"4px 8px",fontSize:11.5,fontWeight:600,marginRight:6}}>Feed stop · {f.name}</div>)}
        </div>
        {t&&<div style={{fontSize:13,fontWeight:700,color:"#4A4A4A",whiteSpace:"nowrap"}}>{durTxt(t.ms)}</div>}
      </div>
    </div>
  );
  const end=(col,label,sub)=><div style={{display:"flex",alignItems:"center",gap:12,padding:"8px 12px"}}><div style={{width:34,display:"flex",justifyContent:"center",flexShrink:0}}><div style={{width:12,height:12,borderRadius:"50%",background:col}}/></div><span style={{fontSize:13,fontWeight:700,color:C.text}}>{label}</span><span style={{fontSize:12,color:C.muted}}>{sub}</span></div>;
  const podCol=(r,pos)=>{if(!r)return null;const ring=pos===1?"#C9A227":"#AEB2B8",size=pos===1?60:48,h=pos===1?118:pos===2?84:64;return(
    <div key={pos} style={{display:"flex",flexDirection:"column",alignItems:"center"}}>
      <div style={{borderRadius:"50%",border:`3px solid ${ring}`,marginBottom:8,lineHeight:0}}><Avatar size={size} url={r.avatar}/></div>
      <div style={{fontSize:14,fontWeight:r.id===user.id?700:500,color:C.text,maxWidth:100,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.name}</div>
      <div style={{fontSize:12,color:C.muted,margin:"2px 0 10px",fontVariantNumeric:"tabular-nums"}}>{formatTime(r.time)}</div>
      <div style={{width:100,height:h,background:pos===1?"#FFFBEB":C.surface,border:`1px solid ${pos===1?"#F3E3B0":C.border}`,borderBottom:"none",borderRadius:"12px 12px 0 0",display:"flex",alignItems:"center",justifyContent:"center"}}><PositionBadge pos={pos} size={pos===1?40:32}/></div>
    </div>
  );};
  return(
    <div style={{position:"fixed",inset:0,background:"#fff",zIndex:100,display:"flex",flexDirection:"column"}}>
      <div style={{padding:"calc(env(safe-area-inset-top, 0px) + 14px) 16px 10px",borderBottom:`1px solid ${C.border}`}}>
        <div style={{fontSize:16,fontWeight:700,color:C.text}}>{course.name}</div>
        <div style={{fontSize:12,color:C.muted}}>Results · {new Date(finishedAt).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})} · {courseStages.length} stages</div>
      </div>
      <div style={{flex:1,overflowY:"auto"}}>
        {!res?<div style={{padding:60,textAlign:"center",color:C.muted,fontSize:13}}>Loading results…</div>:<>
          <div style={{padding:"18px 20px 10px",textAlign:"center"}}>
            <div style={{fontSize:28,fontWeight:800,color:C.text,marginBottom:4}}>{n<2?"Course complete":`You finished ${ordinal(me+1)}`}</div>
            <div style={{fontSize:14,color:C.muted,marginBottom:pill!=null?10:0}}>{n<2?`First on this course · ${formatTime(myTotal)}`:`of ${n} riders · ${formatTime(myTotal)}`}</div>
            {pill!=null&&<H2hPill d={pill}/>}
          </div>
          <div style={{display:"flex",justifyContent:"center",alignItems:"flex-end",gap:6,padding:"8px 16px 0",borderBottom:`1px solid ${C.border}`}}>
            {podCol(res.overall[1],2)}{podCol(res.overall[0],1)}{podCol(res.overall[2],3)}
          </div>
          <div style={{position:"sticky",top:0,zIndex:4,background:"#fff",padding:"14px 14px 10px"}}>
            <LbSeg full value={tab} onChange={setTab} options={[{val:"overall",label:"Overall"},{val:"stages",label:"Stages"},{val:"day",label:"Your day"}]}/>
          </div>
          <div style={{padding:"0 14px 16px"}}>
            {tab==="overall"&&<>
              {res.overall.map((r,i)=>row(r.id,<PositionBadge pos={i+1} size={30}/>,
                <div style={{display:"flex",alignItems:"center",gap:10}}><Avatar size={32} url={r.avatar}/><div style={{fontSize:13,fontWeight:r.id===user.id?700:500,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.name}</div></div>,
                <><div style={{fontSize:15,fontWeight:700,color:r.id===user.id?C.orange:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(r.time)}</div>{i>0&&<div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:3,marginTop:2}}><svg width="7" height="7" viewBox="0 0 10 10"><path d="M1 1 L9 1 L5 9 Z" fill={C.muted}/></svg><span style={{fontSize:10,color:C.muted,fontWeight:700}}>+{((r.time-res.overall[0].time)/1000).toFixed(2)}</span></div>}</>,
                r.id===user.id))}
              <div style={{fontSize:12,color:C.muted,textAlign:"center",marginTop:6}}>Best full run from each rider on this course</div>
            </>}
            {tab==="stages"&&<>
              {res.stages.map((x,i)=>row(i,x.pos?<PositionBadge pos={x.pos} size={30}/>:null,
                <><div style={{display:"flex",alignItems:"center",gap:7,fontSize:13,fontWeight:600,color:C.text}}><DifficultyDiamond color={diffCol(x.stage)} size={12}/><span style={{whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{i+1} · {x.stage.name}</span></div>
                <div style={{fontSize:11.5,color:C.muted,marginTop:3}}>{x.winner&&x.winner.me?"Fastest on the course":x.winner?`Winner: ${x.winner.name} ${formatTime(x.winner.time)}`:""}</div></>,
                <><div style={{fontSize:15,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{x.mine!=null?formatTime(x.mine):"—"}</div>{x.gap!=null&&<div style={{marginTop:4}}><H2hPill d={x.gap}/></div>}</>,false))}
              <div style={{fontSize:12,color:C.muted,textAlign:"center",marginTop:6}}>Your place on each stage · gap to the stage winner</div>
            </>}
            {tab==="day"&&<>
              <div style={{marginTop:4}}><CourseStagesMap courseStages={courseStages}/></div>
              <div style={{marginTop:12,border:`1px solid ${C.border}`,borderRadius:16,display:"grid",gridTemplateColumns:"repeat(3,1fr)"}}>
                {[[formatDist(dist),"Distance"],[climb!=null?`${climb} m`:"—","Climbing"],[out!=null?durTxt(out):"—","Out on the hill"]].map(([v,l],i)=>(
                  <div key={l} style={{padding:"12px 8px",textAlign:"center",borderLeft:i?`1px solid ${C.border}`:"none"}}><div style={{fontSize:18,fontWeight:800,color:C.text,fontVariantNumeric:"tabular-nums"}}>{v}</div><div style={{fontSize:11,color:C.muted,fontWeight:600}}>{l}</div></div>
                ))}
              </div>
              <div style={{display:"flex",justifyContent:"space-around",marginTop:10,fontSize:12.5,color:C.muted}}>
                <span>Moving <b style={{color:C.text}}>{durTxt(moving)}</b></span>
                {out!=null&&<span>Stopped <b style={{color:C.text}}>{durTxt(Math.max(0,out-moving))}</b></span>}
                {tops.length>0&&<span>Top <b style={{color:C.text}}>{Math.round(Math.max(...tops))} mph</b></span>}
              </div>
              {lab("Your day")}
              {startTs&&end("#C4C4C4","Set off",hhmm(startTs))}
              {courseStages.map((st,k)=>{const t=tr.find(x=>x.to===k);const sr=res.stages[k];return(
                <div key={k}>
                  {conn(k,t,doneStops.filter(f=>f.to===k))}
                  {row("s"+k,sr&&sr.pos?<PositionBadge pos={sr.pos} size={30}/>:null,<div style={{display:"flex",alignItems:"center",gap:7,fontSize:13,fontWeight:600,color:C.text}}><DifficultyDiamond color={diffCol(st)} size={12}/><span style={{whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>Stage {k+1} · {st.name}</span></div>,<div style={{fontSize:15,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{splits[k]?formatTime(splits[k].time):"—"}</div>,false)}
                </div>
              );})}
              {end("#16A34A","Finished",`${hhmm(finishedAt)}${out!=null?` · ${durTxt(out)} out on the hill`:""}`)}
            </>}
          </div>
        </>}
      </div>
      <SavedOnPhoneBox cid={savedCid} style={{margin:"0 20px 12px"}}/>
      <H2hSaveStrip live={liveChallenges} count={addedRuns}/>
      <div style={{padding:"16px 20px 36px",display:"flex",gap:10}}>
        <button className="tap" disabled={!res||sharing} onClick={async()=>{
          setSharing(true);
          try{
            const win=res.stages.find(x=>x.winner&&x.winner.me);
            const stats=[[formatDist(dist),"Distance"],[climb!=null?`${climb} m`:"—","Climbing"],[out!=null?durTxt(out):"—","Out on the hill"],[tops.length?`${Math.round(Math.max(...tops))} mph`:"—","Top speed"]];
            await shareCourseImage({course:course.name,date:new Date(finishedAt).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}),count:courseStages.length,pos:me+1,n,total:myTotal,gap:pill,win:win?win.stage.name:null,stats,stages:res.stages.map(x=>({name:x.stage.name,diff:x.stage.difficulty,pos:x.pos,time:x.mine}))});
          }catch(e){console.log('share failed',e);}
          setSharing(false);
        }} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:7,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:12,padding:14,color:C.text,fontSize:14,fontWeight:700,opacity:res?1:0.5}}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>{sharing?"Making image…":"Share"}
        </button>
        <button className="tap" onClick={onDone} style={{flex:1,background:"rgba(37,99,235,0.10)",border:`1.5px solid ${C.blue}`,borderRadius:12,padding:14,color:C.text,fontSize:14,fontWeight:700}}>Done</button>
      </div>
    </div>
  );
}

// New personal best share card (story size, 1080 x 1920)
async function drawPbImage(d){
  const W=1080,H=1920,F='Inter, -apple-system, "Helvetica Neue", Arial, sans-serif',P=80;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
  ctx.textBaseline='top';
  const sp=v=>{if('letterSpacing' in ctx)ctx.letterSpacing=v+'px';};
  const fit=(t,max)=>{if(ctx.measureText(t).width<=max)return t;while(t.length>1&&ctx.measureText(t+'…').width>max)t=t.slice(0,-1);return t+'…';};
  // header: bolt + Rivl, date
  ctx.save();ctx.translate(P,246);ctx.scale(70/24,70/24);ctx.beginPath();[[13,2],[3,14],[12,14],[11,22],[21,10],[12,10]].forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.fillStyle=C.blue;ctx.fill();ctx.restore();
  ctx.fillStyle=C.text;ctx.font=`800 58px ${F}`;sp(5);ctx.fillText('Rivl',P+90,252);sp(0);
  ctx.textAlign='right';ctx.fillStyle=C.muted;ctx.font=`600 38px ${F}`;ctx.fillText(d.date,W-P,258);ctx.textAlign='left';
  // label, stage name, sub line
  ctx.fillStyle=C.blue;ctx.font=`700 36px ${F}`;sp(6);ctx.fillText('NEW PERSONAL BEST',P,384);sp(0);
  const dcol=(DIFFICULTIES.find(x=>x.val===d.diff)||DIFFICULTIES[0]),dsz=96;
  ctx.fillStyle=C.text;ctx.font=`800 108px ${F}`;sp(-2);
  const nm=fit(d.name,W-P*2-dsz-60);ctx.fillText(nm,P,452);const nw=ctx.measureText(nm).width;sp(0);
  const dx=P+nw+30,dy=452+6;ctx.fillStyle=dcol.color;ctx.beginPath();ctx.moveTo(dx+dsz*0.41,dy);ctx.lineTo(dx+dsz*0.82,dy+dsz/2);ctx.lineTo(dx+dsz*0.41,dy+dsz);ctx.lineTo(dx,dy+dsz/2);ctx.closePath();ctx.fill();
  ctx.fillStyle=C.muted;ctx.font=`500 42px ${F}`;ctx.fillText(`${formatDist(d.len)} · ${dcol.label}`,P,586);
  // route panel
  const px=P,py=670,pw=W-P*2,ph=590;
  rrect(ctx,px,py,pw,ph,44);ctx.fillStyle=C.surface;ctx.fill();
  ctx.save();rrect(ctx,px,py,pw,ph,44);ctx.clip();
  ctx.strokeStyle='#E2E2DE';ctx.lineWidth=2;ctx.beginPath();[1,2,3].forEach(i=>{const gy=py+ph*i/4;ctx.moveTo(px,gy);ctx.lineTo(px+pw,gy);});[1,2,3].forEach(i=>{const gx=px+pw*i/4;ctx.moveTo(gx,py);ctx.lineTo(gx,py+ph);});ctx.stroke();
  let pts=d.line&&d.line.length>1?d.line:(d.start&&d.finish?[d.start,d.finish]:null);
  if(pts){
    if(pts.length>400){const step=Math.ceil(pts.length/400);pts=pts.filter((_,i)=>i%step===0||i===pts.length-1);}
    const k=Math.cos(pts[0].lat*Math.PI/180),xy=pts.map(q=>[q.lng*k,-q.lat]);
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;xy.forEach(([x,y])=>{x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);});
    const pad=90,sw=Math.max(x1-x0,1e-9),sh=Math.max(y1-y0,1e-9),sc=Math.min((pw-pad*2)/sw,(ph-pad*2)/sh);
    const ox=px+(pw-sw*sc)/2,oy=py+(ph-sh*sc)/2,T=([x,y])=>[ox+(x-x0)*sc,oy+(y-y0)*sc];
    ctx.strokeStyle=C.blue;ctx.lineWidth=14;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();xy.forEach((q,i)=>{const [a,b]=T(q);i?ctx.lineTo(a,b):ctx.moveTo(a,b);});ctx.stroke();
    const [sx,sy]=T(xy[0]),[fx,fy]=T(xy[xy.length-1]);
    ctx.beginPath();ctx.arc(sx,sy,22,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=10;ctx.strokeStyle=C.blue;ctx.stroke();
    ctx.beginPath();ctx.arc(fx,fy,22,0,Math.PI*2);ctx.fillStyle=C.blue;ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle=C.border;ctx.lineWidth=3;rrect(ctx,px,py,pw,ph,44);ctx.stroke();
  // time (left) and gap (right)
  ctx.fillStyle=C.muted;ctx.font=`700 32px ${F}`;sp(5);ctx.fillText('TIME',P,1336);sp(0);
  ctx.fillStyle=C.text;ctx.font=`800 128px ${F}`;sp(-3);ctx.fillText(formatTime(d.time),P,1376);sp(0);
  if(d.prev!=null){
    const gap=`−${(Math.abs(d.time-d.prev)/1000).toFixed(2)}s`;
    ctx.font=`800 50px ${F}`;const gw=ctx.measureText(gap).width+80,gx=W-P-gw,gy=1380;
    rrect(ctx,gx,gy,gw,88,44);ctx.fillStyle='#E7F4EC';ctx.fill();
    ctx.fillStyle=C.green;ctx.textAlign='center';ctx.fillText(gap,gx+gw/2,gy+19);
    ctx.textAlign='right';ctx.fillStyle=C.muted;ctx.font=`600 34px ${F}`;ctx.fillText(`was ${formatTime(d.prev)}`,W-P,gy+88+16);ctx.textAlign='left';
  }
  // footer
  ctx.font=`600 40px ${F}`;const a='Time your rides at ',b='rivl.uk';
  const aw=ctx.measureText(a).width;ctx.font=`800 40px ${F}`;const bw=ctx.measureText(b).width;
  const fx0=(W-aw-bw)/2;ctx.font=`600 40px ${F}`;ctx.fillStyle=C.muted;ctx.fillText(a,fx0,1606);ctx.font=`800 40px ${F}`;ctx.fillStyle=C.text;ctx.fillText(b,fx0+aw,1606);
  return cv;
}
async function sharePbImage(d){
  const cv=await drawPbImage(d);
  const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
  if(!blob)return;
  const file=new File([blob],'rivl-pb.png',{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file],title:'New PB on Rivl'});return;}catch(e){if(e&&e.name==='AbortError')return;}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='rivl-pb.png';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
function RaceComplete({base,course,splits,courseStages,totalStages,onSave,user,liveChallenges,addedRuns,savedCid}){
  const [sharing,setSharing]=useState(false);
  const total=splits.reduce((a,s)=>a+s.time,0);
  const prevTotal=totalStages>1?(base.courseBest===undefined?null:base.courseBest):(base.stageBest[splits[0].stageId]??null);
  const delta=prevTotal===null?null:total-prevTotal;
  const gh=totalStages===1&&course.ghost?course.ghost:null; // ghost racing
  const anyRecord=splits.some(s=>stageOutcome(base,s.stageId,s.time).record);
  const kind=anyRecord?'record':(delta!==null&&delta<0?'pb':null);
  const col=delta===null?C.text:(delta<0?C.green:C.red);
  const dist=formatDist(courseStages.reduce((a,s)=>a+haversine(s.start,s.finish),0));
  
  return(
    <div style={{position:"fixed",inset:0,background:"#fff",zIndex:100,display:"flex",flexDirection:"column"}}>
      <div style={{padding:`${kind?56:92}px 20px 24px`,textAlign:"center"}}>
        <RaceBadge kind={kind}/>
        <div style={{fontSize:28,fontWeight:800,color:C.text,marginBottom:4}}>{course.name}</div>
        <div style={{fontSize:14,color:C.muted}}>Race complete · {totalStages} stage{totalStages===1?"":"s"}</div>
      </div>
      <div style={{padding:"24px 20px 0",textAlign:"center",borderTop:`1px solid ${C.border}`,borderBottom:`1px solid ${C.border}`}}>
        <div style={{fontSize:12,color:C.muted,fontWeight:600,letterSpacing:1,marginBottom:6}}>TOTAL TIME</div>
        <div style={{fontSize:52,fontWeight:800,color:col,fontVariantNumeric:"tabular-nums",lineHeight:1.1}}>{formatTime(total)}</div>
        {gh?<RaceDeltaPill delta={total-gh.ms} vs={`vs ${gh.kind==="goal"?"your goal":gh.kind==="pb"?"your best":gh.who} ${formatTime(gh.ms)}`}/>:<RaceDeltaPill delta={delta} vs={prevTotal===null?"First run on this course":`vs your best ${formatTime(prevTotal)}`}/>}
        {gh&&<GhostResult gh={gh} total={total} gaps={splits[0]&&splits[0].ghostGaps}/>}
        <div style={{fontSize:13,color:C.muted,margin:"14px 0 20px"}}>{dist} timed</div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px"}}>
        <div style={{fontSize:13,fontWeight:600,color:C.text,marginBottom:12}}>Stage Breakdown</div>
        {splits.map((s,i)=><RaceRow key={i} i={i} name={s.name} time={s.time} out={stageOutcome(base,s.stageId,s.time)}/>)}
      </div>
      <SavedOnPhoneBox cid={savedCid||(totalStages===1&&splits[0]?splits[0].cid:null)} style={{margin:"0 20px 12px"}}/>
      <H2hSaveStrip live={liveChallenges} count={addedRuns}/>
      {totalStages===1&&delta!==null&&delta<0?<div style={{padding:"16px 20px 36px",display:"flex",gap:10}}>
        <button className="tap" disabled={sharing} onClick={async()=>{
          setSharing(true);
          try{
            const st=courseStages[0]||{};
            await sharePbImage({name:splits[0].name,diff:st.difficulty||"blue",len:stageLengthM(st),line:st.line_coords||st.lineCoords||null,start:st.start,finish:st.finish,time:total,prev:prevTotal,date:new Date().toLocaleDateString('en-GB',{day:'numeric',month:'short'})});
          }catch(e){console.log('share failed',e);}
          setSharing(false);
        }} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:7,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:12,padding:14,color:C.text,fontSize:14,fontWeight:700}}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>{sharing?"Making image…":"Share"}
        </button>
        <button className="tap" onClick={onSave} style={{flex:1,background:"rgba(37,99,235,0.10)",border:`1.5px solid ${C.blue}`,borderRadius:12,padding:14,color:C.text,fontSize:14,fontWeight:700}}>Done</button>
      </div>:<RaceNextBtn onClick={onSave}>Done</RaceNextBtn>}
    </div>
  );
}

// "Add to current challenge" on the arm screen: each rider opts a run in themselves
function AddToChallengeBtn({list,ids,onToggle}){
  if(!list||list.length===0)return null;
  const one=list.length===1,g1=!!list[0].group,nm=(list[0].other_name||"Rider");
  const anyOn=ids.length>0;
  return(
    <div style={{width:"100%",maxWidth:300,display:"flex",flexDirection:"column",alignItems:"center",marginBottom:16}}>
      {list.map(c=>{
        const on=ids.includes(c.id),lab=c.group?"group ride":`challenge vs ${c.other_name||"Rider"}`;
        return(
          <button key={c.id} className="tap" onClick={()=>onToggle(c.id)} style={{width:"100%",height:46,borderRadius:14,marginBottom:list.length>1?8:0,background:on?"rgba(37,99,235,0.08)":"#fff",border:`1.5px solid ${C.blue}`,color:C.blue,fontSize:14,fontWeight:600,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
            {on
              ?<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>
              :<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>}
            {one?(on?"Added to your challenge":"Add to current challenge"):(on?`Added · ${lab}`:`Add to ${lab}`)}
          </button>
        );
      })}
      <div style={{marginTop:7,fontSize:12,color:C.muted}}>{one?(anyOn?`This run counts in ${g1?"the group ride":`You vs ${nm}`}`:`${g1?"Group ride":`You vs ${nm}`} · not counted unless added`):(anyOn?"This run counts in what you added":"Not counted unless added")}</div>
    </div>
  );
}

// Race day: "Time for a snack" every 45 min while a course is running
const GEL_ICON=({size=20,color="#B45309"})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><g transform="rotate(38 12 12) translate(12 12) scale(1.02) translate(-12 -12)"><path d="M8 21.8V6.2L7.3 2.4h3.9l1.3 2.4 1.4-2.4h3.7l-.6 3.8v15.6z"/><path d="M8 9.2h9"/><path d="M8 18.8h9"/></g></svg>;
function GelReminder({stageNo,onEaten}){
  useEffect(()=>{playBeep(660,200);try{navigator.vibrate&&navigator.vibrate([200,100,200]);}catch(e){}},[]);
  return(
    <div style={{position:"fixed",left:12,right:12,top:"calc(env(safe-area-inset-top, 0px) + 12px)",zIndex:300,background:"#fff",border:`1px solid ${C.border}`,borderRadius:16,padding:14,boxShadow:"0 10px 30px rgba(17,24,39,0.16)",textAlign:"left"}}>
      <div style={{display:"flex",gap:12,alignItems:"flex-start"}}>
        <div style={{width:38,height:38,borderRadius:12,background:"#FFF8E7",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><GEL_ICON/></div>
        <div style={{minWidth:0}}>
          <div style={{fontSize:15,fontWeight:700,color:C.text}}>Time for a snack</div>
          <div style={{fontSize:13,color:C.muted,lineHeight:1.4,marginTop:2}}>It's been 45 min since your last one. Grab something before Stage {stageNo}.</div>
        </div>
      </div>
      <button className="tap" onClick={onEaten} style={{marginTop:12,width:"100%",background:C.blue,border:"none",borderRadius:12,padding:10,fontSize:13.5,fontWeight:700,color:"#fff"}}>Eaten</button>
      <div style={{fontSize:11.5,color:"#9A9A9A",textAlign:"center",marginTop:8}}>Next reminder in 45 min</div>
    </div>
  );
}

function RaceScreen({course,stages,user,onFinish,onActivity,liveChallenges}){

  const courseStages=course.stageIds.map(id=>stages.find(s=>s.id===id)).filter(Boolean);
  const isPractice=course.mode==="practice";
  const isMashup=course.mode==="mashup";

  const progressKey=`gate_progress_${course.id}${course.day_no?"_d"+course.day_no:""}_${user.id}`;
  const dayKey=progressKey+"_day"; // race day: the rides between stages, kept on the phone until the course is saved
  const savedProgress=(()=>{try{const s=JSON.parse(localStorage.getItem(progressKey));if(s&&Date.now()-s.savedAt<12*3600*1000)return s;}catch(e){}return null;})();

  const [stageIndex,setStageIndex]=useState(savedProgress?savedProgress.stageIndex:0);
  const [phase,setPhase]=useState(savedProgress?"transfer":"modeIntro"); // modeIntro | transfer | countdown | racing | split | done
  const [countdown,setCountdown]=useState(3);
  const [timerMs,setTimerMs]=useState(0);
  const timerMsRef=useRef(0);
    const [splits,setSplits]=useState(savedProgress?savedProgress.splits:[]); // current run splits
  const courseSavedRef=useRef(!!(savedProgress&&savedProgress.courseSaved)); // course result already saved and posted
  const [courseCid,setCourseCid]=useState(null); // id of this course result while it waits to upload
  const [bestPerStage,setBestPerStage]=useState(savedProgress?savedProgress.bestPerStage:{}); // mashup: best time per stage id
  const [runCount,setRunCount]=useState(savedProgress?savedProgress.runCount:0); // how many full runs completed
  const [gateStatus,setGateStatus]=useState("waiting");
  const [cancelToast,setCancelToast]=useState(false);
  const [distToGate,setDistToGate]=useState(null); const [armed,setArmed]=useState(false); const [touchLocked,setTouchLocked]=useState(false); const [gpsAcc,setGpsAcc]=useState(null); const timerRef=useRef(null); const finishTimeoutRef=useRef(null);
  const countRef=useRef(null);
  const gpsRef=useRef(null);
  const startTimeRef=useRef(0);
  const [addedIds,setAddedIds]=useState([]);const addedRef=useRef([]);const [addedRuns,setAddedRuns]=useState(0);
  const toggleChallenge=id=>{const n=addedRef.current.includes(id)?addedRef.current.filter(x=>x!==id):[...addedRef.current,id];addedRef.current=n;setAddedIds(n);};
  
  const prevGpsRef=useRef(null);
  const handRef=useRef(null); // "Finish here": saves the run, only set when it's allowed
  const [hand,setHand]=useState(null); // {ok,msg,ms} for the Finish here button
  const [guide,setGuide]=useState(null); // stage guide: where you are on the stage line, off the stage or not
  const gapSeriesRef=useRef([]); // ghost racing: gap to the ghost along the stage, for the finish screen
  const [handAsk,setHandAsk]=useState(null); // time shown in the "Save this run?" sheet
  const traceRef=useRef([]);
    const [introDist,setIntroDist]=useState(null);
  const [showRaceMap,setShowRaceMap]=useState(false);

    const currentStage=courseStages[stageIndex];
  const totalStages=courseStages.length;
  const isLastStage=stageIndex===totalStages-1;

  useEffect(()=>{
    if(phase==="modeIntro")return;
    try{localStorage.setItem(progressKey,JSON.stringify({stageIndex,splits,bestPerStage,runCount,courseSaved:courseSavedRef.current,savedAt:Date.now()}));}catch(e){}
  },[stageIndex,splits,bestPerStage,runCount,phase]);

  const quitRace=()=>{try{localStorage.removeItem(progressKey);localStorage.removeItem(dayKey);}catch(e){}onFinish();};
  // ── Race day: record the ride between stages (distance, climbing, time)
  const dayRef=useRef((()=>{if(!savedProgress)return null;try{return JSON.parse(localStorage.getItem(dayKey))||null;}catch(e){return null;}})());
  const [legView,setLegView]=useState(null); // {dist,climb,ms} shown on the transfer screen
  const saveDay=()=>{try{localStorage.setItem(dayKey,JSON.stringify(dayRef.current));}catch(e){}};
  const endLeg=ts=>{
    const d=dayRef.current;if(!d||!d.leg)return;
    const l=d.leg;
    d.transfers=[...(d.transfers||[]).filter(t=>t.to!==l.to),{to:l.to,stage_id:l.stage_id,dist_m:Math.round(l.dist),climb_m:l.altOk?Math.round(l.climb):null,ms:Math.max(0,ts-l.startTs),moving_ms:Math.round(l.moving),started_at:new Date(l.startTs).toISOString()}];
    d.leg=null;saveDay();
  };
  useEffect(()=>{
    if(phase!=="transfer"||isPractice||!currentStage)return;
    if(!dayRef.current)dayRef.current={started:new Date().toISOString(),transfers:[],leg:null};
    const d=dayRef.current;
    if(!d.leg||d.leg.to!==stageIndex){d.leg={to:stageIndex,stage_id:currentStage.id,startTs:Date.now(),dist:0,climb:0,moving:0,altOk:false,last:null,altBase:null};saveDay();}
    const stops=(course.feedStops||[]).map((f,i)=>({...f,i,to:feedStopLeg(f,courseStages)})).filter(f=>f.to===stageIndex);
    const show=()=>{
      const l=dayRef.current&&dayRef.current.leg;if(!l)return;
      const done=(dayRef.current.stopsDone||[]);
      let stop=null;
      if(l.pos)stops.filter(f=>!done.includes(f.i)).forEach(f=>{const dd=haversine(l.pos,f);if(!stop||dd<stop.d)stop={...f,d:dd};});
      setLegView({dist:l.dist,climb:l.altOk?l.climb:null,ms:Date.now()-l.startTs,stop});
    };
    show();
    const tick=setInterval(show,1000);
    let id=null;
    if(navigator.geolocation)id=navigator.geolocation.watchPosition(pos=>{
      const l=dayRef.current&&dayRef.current.leg;if(!l)return;
      const c=pos.coords;if(typeof c.accuracy==="number"&&c.accuracy>30)return; // rough fixes would add fake distance
      const p={lat:c.latitude,lng:c.longitude,ts:pos.timestamp||Date.now()};
      if(typeof c.altitude==="number"&&(c.altitudeAccuracy==null||c.altitudeAccuracy<=20)){
        if(l.altBase==null)l.altBase=c.altitude;
        else if(c.altitude-l.altBase>=3){l.climb+=c.altitude-l.altBase;l.altBase=c.altitude;} // only count real climbs, not GPS wobble
        else if(l.altBase-c.altitude>=3)l.altBase=c.altitude;
        l.altOk=true;
      }
      l.pos=p;
      if(!l.last){l.last=p;saveDay();return;}
      const step=haversine(l.last,p),dt=(p.ts-l.last.ts)/1000;
      if(dt<=0)return;
      if(step/dt>25){l.last=p;return;} // GPS jump
      if(step<5)return; // standing still or jitter
      l.dist+=step;if(step/dt>=1)l.moving+=dt*1000;l.last=p;saveDay();
    },()=>{},{enableHighAccuracy:true,maximumAge:0,timeout:15000});
    return()=>{clearInterval(tick);if(id!==null)navigator.geolocation.clearWatch(id);};
  },[phase,stageIndex]);
  const dayForSave=()=>{const d=dayRef.current;return d?{started_at:d.started,finished_at:new Date().toISOString(),transfers:d.transfers||[],snacks:d.eats||0}:null;};
  // snack reminder: 45 min after the course started, then 45 min after each "Eaten"
  const EAT_MS=45*60000;
  const eatDue=!isPractice&&!!dayRef.current&&Date.now()-(dayRef.current.lastEat||Date.parse(dayRef.current.started)||Date.now())>=EAT_MS;
  const ateNow=()=>{if(dayRef.current){dayRef.current.lastEat=Date.now();dayRef.current.eats=(dayRef.current.eats||0)+1;saveDay();}setLegView(v=>v?{...v}:v);};
  const stopDone=i=>{if(dayRef.current){dayRef.current.stopsDone=[...(dayRef.current.stopsDone||[]),i];saveDay();}setLegView(v=>v?{...v,stop:null}:v);};
  const fmtLeg=ms=>{const t=Math.floor(ms/1000),h=Math.floor(t/3600),m=Math.floor(t/60)%60,sec=t%60;return h?`${h}:${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`:`${m}:${String(sec).padStart(2,"0")}`;};
  useEffect(()=>{
    if(phase!=="modeIntro")return;
    if(!navigator.geolocation)return;
    const gate=courseStages[0]?.start;
    if(!gate)return;
    const id=navigator.geolocation.watchPosition(pos=>{
      const loc={lat:pos.coords.latitude,lng:pos.coords.longitude};
      setIntroDist(Math.round(haversine(loc,gate)));
    },err=>console.log(err),{enableHighAccuracy:true,maximumAge:2000,timeout:10000});
    return()=>navigator.geolocation.clearWatch(id);
  },[phase]);

  useEffect(()=>{
    if(phase!=="transfer"||armed||!navigator.geolocation)return;
    const id=navigator.geolocation.watchPosition(pos=>{setLocState(null);setGpsAcc(pos.coords.accuracy);},err=>{if(err&&err.code===1)setLocState("blocked");},{enableHighAccuracy:true,maximumAge:0,timeout:10000});
    return()=>navigator.geolocation.clearWatch(id);
  },[phase,armed]);

  // Simulate GPS toward gate
        useEffect(()=>{
  if(phase!=="transfer"||!armed)return;
  if(!navigator.geolocation)return;
  const gate=currentStage.start;
  const line=currentStage.line_coords||currentStage.lineCoords||null;
  const tracker=makeGateTracker(gate,START_GATE_RADIUS,lineDirAt(line,gate),START_FIT_M,true);
  let prev=null,done=false,id=null;
  const gpsOk=makeGpsFilter();
  prevGpsRef.current=null;
  id=navigator.geolocation.watchPosition(pos=>{
    if(done)return;
    const loc={lat:pos.coords.latitude,lng:pos.coords.longitude,ts:pos.timestamp,acc:pos.coords.accuracy};
    if(prev&&loc.ts<=prev.ts)return; // same fix delivered twice
    const good=gpsOk(loc);
    if(good){prev=loc;prevGpsRef.current=loc;}
    const dist=haversine(loc,gate);
    setDistToGate(Math.round(dist));
    setGpsAcc(loc.acc);
    const hit=good?tracker(loc):null;
    if(hit){
      done=true;navigator.geolocation.clearWatch(id);
      setGateStatus("entered");
      
      setTimeout(()=>startCountdown(hit.ts),300);
    }
    else if(dist<=50)setGateStatus("near");
    else setGateStatus("waiting");
  },err=>{console.log(err);logEvent(user?.id,"gps_error_transfer",err.message||String(err),currentStage?.id,{code:err.code});},{enableHighAccuracy:true,maximumAge:0,timeout:10000});
  return()=>{done=true;navigator.geolocation.clearWatch(id);};
},[phase,stageIndex,armed]);

useEffect(()=>{if(!armed||phase==="split"||phase==="done"||phase==="modeIntro")setTouchLocked(false);},[armed,phase]);
const armCheckRef=useRef(false);
const tryArm=()=>{
  const go=()=>{unlockGuideAudio();setGateStatus("waiting");setDistToGate(null);setArmed(true);setTouchLocked(true);};
  if(armCheckRef.current)return;
  if(!navigator.geolocation||!currentStage||!currentStage.start){go();return;}
  armCheckRef.current=true;
  navigator.geolocation.getCurrentPosition(pos=>{
    armCheckRef.current=false;
    const d=haversine({lat:pos.coords.latitude,lng:pos.coords.longitude},currentStage.start);
    if(d<START_ARM_MIN_M){alert(`You're ${Math.round(d)}m from the start gate. Move back to at least ${START_ARM_MIN_M}m, then tap Arm Start Gate.`);return;}
    go();
  },()=>{armCheckRef.current=false;go();},{enableHighAccuracy:true,maximumAge:0,timeout:8000});
};
const startCountdown=(crossTs=null)=>{endLeg(crossTs||Date.now());playBeep(880,150);setGateStatus("waiting");startTimeRef.current=crossTs||Date.now();timerMsRef.current=Date.now()-startTimeRef.current;setTimerMs(timerMsRef.current);setPhase("racing");timerRef.current=setInterval(()=>{timerMsRef.current=Date.now()-startTimeRef.current;setTimerMs(timerMsRef.current);},10);clearTimeout(finishTimeoutRef.current);finishTimeoutRef.current=setTimeout(()=>{finishTimeoutRef.current=null;if(timerRef.current){clearInterval(timerRef.current);setPhase("transfer");setTimerMs(0);logEvent(user?.id,"finish_timeout","Finish gate not reached within 10 minutes",currentStage?.id);alert("Run cancelled — finish gate not reached in time");}},600000);};    
  const stopStage=(saveTime=false,crossTs=null)=>{
playBeep(440,250);
clearInterval(timerRef.current);clearTimeout(finishTimeoutRef.current);finishTimeoutRef.current=null;
const finalTime=Math.round(crossTs?Math.max(0,crossTs-startTimeRef.current):timerMsRef.current);  
const cid=newClientId();const newSplit={stageId:currentStage.id,name:currentStage.name,time:finalTime,cid,top:(()=>{try{return topMphFromTrace(compactTrace(traceRef.current));}catch(e){return null;}})(),ghostGaps:gapSeriesRef.current.slice()};
setSplits(prev=>[...prev,newSplit]);
// Mashup: update best per stage
if(isMashup){
setBestPerStage(prev=>{
const current=prev[currentStage.id];
return{...prev,[currentStage.id]:(!current||finalTime<current)?finalTime:current};
});
}
setPhase("split");
if(saveTime&&!isPractice){
  const entry={stage_id:currentStage.id,stage_name:currentStage.name,user_id:user.id,time_ms:finalTime,created_at:new Date(crossTs||Date.now()).toISOString(),bike_id:ACTIVE_BIKE_ID,trace:compactTrace(traceRef.current),challenge_ids:addedRef.current.length?addedRef.current.slice():undefined};
  if(addedRef.current.length)setAddedRuns(n=>n+1);
  addedRef.current=[];setAddedIds([]);
  entry.client_id=cid;
  queueOfflineTime(entry); // saved on the phone first, so it can't be lost
  syncOfflineTimes().then(()=>onActivity&&onActivity());
}
};

             useEffect(()=>{
  if(phase!=="racing")return;
  if(!navigator.geolocation)return;
  const gate=currentStage.finish;
  const line=currentStage.line_coords||currentStage.lineCoords||null;
  const tracker=makeGateTracker(gate,FINISH_GATE_RADIUS,lineDirAt(line,gate));
  setGuide(null);
  const gh=(totalStages===1&&course.ghost)?course.ghost:null;
  const gtk=gh?ghostTrack(gh,line):null; // ghost racing
  gapSeriesRef.current=[];const gSaid={half:false,end:false};
  let prev=null,near=null,done=false,id=null;
  const gs={fixes:0,rough:0,junk:0,closest:null,lastTs:null};
  let lastMoveTs=Date.now(),nearMv=null; // last time you were moving, and your closest moving point to the finish
  const cps=stageCheckpoints(line);let cpNext=0,cpHit=0,hNear=null; // Finish here: checkpoints passed in order + closest moving point within 60 m
  let gAlong=null,gOnPt=null,gOffSince=null,gOff=null,gLastAlert=0,gBackUntil=0; // stage guide
  const guideStep=loc=>{
    const n=stageLineNear(line,loc,gAlong);
    if(!n){setGuide({pos:{lat:loc.lat,lng:loc.lng},along:0,rem:haversine(loc,gate),off:null,back:false});return;}
    const now=Date.now();
    if(!gOff){
      if(n.d>GUIDE_OFF_M){if(gOffSince===null)gOffSince=now;if(now-gOffSince>=GUIDE_OFF_MS){gOff={at:gOnPt||n.pt};gLastAlert=now;guideOffAlert();logEvent(user?.id,"guide_off","Off the stage",currentStage?.id,{d:Math.round(n.d)});}}
      else gOffSince=null;
    }else if(n.d<=GUIDE_BACK_M){gOff=null;gOffSince=null;gBackUntil=now+3000;guideBackAlert();}
    else if(now-gLastAlert>=GUIDE_REPEAT_MS){gLastAlert=now;guideOffAlert();}
    if(n.d<=GUIDE_OFF_M){gAlong=n.along;gOnPt=n.pt;}
    const al=gAlong===null?0:gAlong;
    let gst=null;
    if(gtk){
      const el=loc.ts-startTimeRef.current;
      const ga=ghostAlongAt(gtk,el),gp=stageLineSlice(line,ga).slice(-1)[0];
      gst={pos:{lat:gp[1],lng:gp[0]},gap:null};
      if(al>15&&!gOff){
        const gap=el-ghostTimeAt(gtk,al);gst.gap=gap;
        const ser=gapSeriesRef.current;if(!ser.length||al-ser[ser.length-1].a>=5)ser.push({a:Math.round(al),g:Math.round(gap)});
        const say=()=>guideSay(`${gap<0?"Up":"Down"} ${Math.abs(gap/1000).toFixed(1)} seconds`);
        if(!gSaid.half&&al>=0.5*n.total){gSaid.half=true;say();}
        else if(!gSaid.end&&al>=0.85*n.total){gSaid.end=true;say();}
      }
    }
    setGuide({pos:{lat:loc.lat,lng:loc.lng},along:al,rem:Math.max(0,n.total-al),off:gOff?{d:n.d,at:gOff.at}:null,back:now<gBackUntil,ghost:gst});
  };
  const handState=()=>{
    if(done)return;
    const lf=prevGpsRef.current;
    const remNow=lf?(stageRemainingM(line,lf)??haversine(lf,gate)):null;
    const followed=cps?cpHit>=9:(!!hNear&&hNear.d<=FINISH_GATE_RADIUS);
    const ok=!!hNear&&followed&&(hNear.left||Date.now()-lastMoveTs>=FINISH_STOP_MS);
    let ms=null,msg;
    if(ok){const extraM=Math.min(HAND_NEAR_M,hNear.rem),v=Math.min(12,Math.max(2,hNear.v||0));ms=Math.ceil((hNear.ts+extraM/v*1000-startTimeRef.current)/10)*10;msg="Looks like you've stopped at the finish. Tap below to save your time.";}
    else if(!hNear)msg=`Finish here unlocks near the end of the stage${remNow!=null?` · ${formatDist(Math.max(10,Math.round(remNow/10)*10))} to go`:""}`;
    else if(!followed)msg="GPS missed part of this stage, so Finish here can't be used on this run.";
    else msg="Stop at the finish to use Finish here.";
    setHand(h=>(h&&h.ok===ok&&h.msg===msg&&h.ms===ms)?h:{ok,msg,ms});
    handRef.current=ok?()=>finish(startTimeRef.current+ms,"hand",{closest_m:Math.round(hNear.d),extra_m:Math.round(Math.min(HAND_NEAR_M,hNear.rem)),cps:cpHit}):null;
  };
  const stopTimer=setInterval(()=>{if(done)return;handState();if(!nearMv)return;if(Date.now()-lastMoveTs>=FINISH_STOP_MS)finish(nearMv.ts,"stopped_at_finish",{closest_m:Math.round(nearMv.d)});},1000);
  const gpsOk=makeGpsFilter();
  prevGpsRef.current=null;
  traceRef.current=[{t:0,lat:currentStage.start.lat,lng:currentStage.start.lng}];
  const finish=(ts,how,extra)=>{
    if(done)return;done=true;clearInterval(stopTimer);handRef.current=null;setHand(null);setHandAsk(null);
    if(id!==null)navigator.geolocation.clearWatch(id);
    logEvent(user?.id,"finish_"+how,`Finish timed by ${how}`,currentStage?.id,{...(extra||{}),fixes:gs.fixes,rough:gs.rough,junk:gs.junk});
    
    
    const endTs=Math.max(ts,startTimeRef.current+1000);
    const gt=endTs-startTimeRef.current;
    traceRef.current=traceRef.current.filter(p=>p.t===0||p.t<gt-1500); // drop GPS points in the last 1.5 s so the finish point can't make a fake speed spike
    traceRef.current.push({t:gt,lat:gate.lat,lng:gate.lng});
    stopStage(true,endTs);
  };
  id=navigator.geolocation.watchPosition(pos=>{
    if(done)return;
    const loc={lat:pos.coords.latitude,lng:pos.coords.longitude,ts:pos.timestamp,acc:pos.coords.accuracy};
    gs.lastTs=loc.ts;
    const dG=haversine(loc,gate);if(gs.closest===null||dG<gs.closest)gs.closest=dG;
    if(typeof loc.acc==="number"&&loc.acc>GPS_MAX_ACC_M){
      gs.rough++;
      // rough fix: only used for the finish safety net, and only when good GPS has dropped out for 3 s+
      if(loc.acc<=GPS_ROUGH_ACC_M&&loc.ts-startTimeRef.current>=FINISH_MIN_MS&&(!prev||loc.ts-prev.ts>3000)){
        const rem=stageRemainingM(line,loc);
        if(dG<=FINISH_NEAR_M&&(rem===null||rem<=FINISH_END_M)&&!near)near={d:dG,ts:loc.ts};
        if(near&&dG>=near.d+FINISH_LEAVE_M)finish(near.ts,"safety_net_rough",{closest_m:Math.round(near.d),acc:Math.round(loc.acc)});
      }
      return;
    }
    if(!gpsOk(loc)){gs.junk++;return;} // skip repeated or impossible fixes
    gs.fixes++;
    if(loc.ts>startTimeRef.current)traceRef.current.push({t:loc.ts-startTimeRef.current,lat:loc.lat,lng:loc.lng});
    const hit=tracker(loc);
    if(hit){finish(hit.ts,hit.how);return;}
    // safety net: never got inside the finish gate, but came close at the end of the stage, then rode away
    const c=segClosest(prev,loc,gate);
    const mvN=!!prev&&loc.ts>prev.ts&&haversine(loc,prev)/((loc.ts-prev.ts)/1000)>=GATE_MOVING_MS; // standing around after the finish must not move the finish time later
    if(cps){for(let j=cpNext;j<Math.min(cps.length,cpNext+3);j++){if(haversine(loc,cps[j])<=HAND_CP_R){cpHit++;cpNext=j+1;j=cpNext-1;}}} // checkpoints in order (can miss one)
    if(mvN&&c.d<=HAND_NEAR_M&&c.ts-startTimeRef.current>=FINISH_MIN_MS&&(!hNear||(!hNear.left&&c.d<hNear.d))){const r=stageRemainingM(line,loc);if(r===null||r<=FINISH_END_M)hNear={d:c.d,ts:c.ts,rem:r===null?c.d:r,v:haversine(loc,prev)/((loc.ts-prev.ts)/1000)};}
    if(hNear&&!hNear.left&&haversine(loc,gate)>hNear.d+15)hNear.left=true; // first pass only
    if(c.d<=FINISH_NEAR_M&&c.ts-startTimeRef.current>=FINISH_MIN_MS){
      const rem=stageRemainingM(line,loc);
      if((rem===null||rem<=FINISH_END_M)&&(!near||(mvN&&c.d<near.d)))near=c;
    }
    
    prev=loc;prevGpsRef.current=loc;
    guideStep(loc);
    if(mvN){lastMoveTs=loc.ts;if(c.d<=FINISH_STOP_M&&c.ts-startTimeRef.current>=FINISH_MIN_MS){const remS=stageRemainingM(line,loc);if((remS===null||remS<=FINISH_END_M)&&(!nearMv||(!nearMv.left&&c.d<nearMv.d)))nearMv={d:c.d,ts:c.ts};}if(nearMv&&!nearMv.left&&haversine(loc,gate)>nearMv.d+10)nearMv.left=true;} // first pass only: riding back towards the pin later can't move your time
    if(near&&haversine(loc,gate)>=near.d+FINISH_LEAVE_M)finish(near.ts,"safety_net",{closest_m:Math.round(near.d)});
    handState();
  },err=>{console.log(err);logEvent(user?.id,"gps_error_racing",err.message||String(err),currentStage?.id,{code:err.code});},{enableHighAccuracy:true,maximumAge:0,timeout:10000});
  return()=>{
    if(!done)logEvent(user?.id,"race_quit_gps","Run ended before the finish",currentStage?.id,{fixes:gs.fixes,rough:gs.rough,junk:gs.junk,closest_m:gs.closest===null?null:Math.round(gs.closest),last_fix_s_ago:gs.lastTs?Math.round((Date.now()-gs.lastTs)/1000):null,run_s:Math.round((Date.now()-startTimeRef.current)/1000),screen:document.visibilityState});
    clearInterval(stopTimer);done=true;if(id!==null)navigator.geolocation.clearWatch(id);handRef.current=null;setHand(null);setHandAsk(null);
  };
},[phase,stageIndex]);
           

  const nextStage=()=>{
if(isLastStage){
setRunCount(r=>r+1);
if(isPractice){setPhase("done");}
else if(isMashup){setPhase("mashupBetween");}
else{setPhase("done");}
} else {
setStageIndex(i=>i+1);setPhase("transfer");setArmed(false);
}
};

  const startAnotherRun=()=>{
setStageIndex(0);setSplits([]);setPhase("transfer");setArmed(false);
};

  const cancelRun=()=>{
    clearInterval(timerRef.current);timerRef.current=null;
    clearTimeout(finishTimeoutRef.current);finishTimeoutRef.current=null;
    const lf=prevGpsRef.current;
    logEvent(user?.id,"run_cancelled","Cancelled a run",currentStage?.id,{ms:Math.round(timerMsRef.current),to_finish_m:lf?Math.round(haversine(lf,currentStage.finish)):null,acc_m:lf?Math.round(lf.acc):null});
    traceRef.current=[];
    timerMsRef.current=0;setTimerMs(0);
    setArmed(false);setTouchLocked(false);setGateStatus("waiting");setDistToGate(null);
    setPhase("transfer");
    setCancelToast(true);
  };
  useEffect(()=>{if(!cancelToast)return;const t=setTimeout(()=>setCancelToast(false),3500);return()=>clearTimeout(t);},[cancelToast]);
  useEffect(()=>()=>{clearInterval(timerRef.current);clearTimeout(finishTimeoutRef.current);clearInterval(countRef.current);clearInterval(gpsRef.current);},[]);

  const mashupTotal=Object.values(bestPerStage).reduce((a,b)=>a+b,0);

  // Bests as they were when the race started (so saving a time can't change the comparison). The record lookups arrive a moment later.
  const raceBase=useRef(null);
  if(raceBase.current===null){
    raceBase.current={stageBest:Object.fromEntries(courseStages.map(s=>[s.id,s.time||null])),stageRecord:{},courseBest:undefined};
  }
  useEffect(()=>{
    let off=false;
    courseStages.forEach(s=>{
      supabase.from('stage_times').select('time_ms').eq('stage_id',s.id).order('time_ms',{ascending:true}).limit(1).then(({data})=>{
        if(!off&&data)raceBase.current.stageRecord[s.id]=data[0]?data[0].time_ms:null;
      });
    });
    if(totalStages>1&&user){
      supabase.from('course_results').select('total_time_ms').eq('course_id',course.id).eq('user_id',user.id).order('total_time_ms',{ascending:true}).limit(1).then(({data})=>{
        if(!off&&data)raceBase.current.courseBest=data[0]?data[0].total_time_ms:null;
      });
    }
    return()=>{off=true;};
  },[]);

    // Course race: save the result (with every split) and post it the moment the last stage is done. No button needed.
  const saveCourseRun=async()=>{
    if(isPractice||isMashup||totalStages<2||!user||courseSavedRef.current)return;
    courseSavedRef.current=true;
    const total=splits.reduce((a,s)=>a+s.time,0);
    const base=raceBase.current;
    const sp=splits.map(s=>({stage_id:s.stageId,name:s.name,time_ms:s.time,prev_best_ms:base.stageBest[s.stageId]??null}));
    const cid=newClientId();setCourseCid(cid);
    queueOfflineTime({kind:'course',client_id:cid,course_id:course.id,course_name:course.name,user_id:user.id,total_time_ms:total,mode:course.mode,splits:sp,stage_count:totalStages,prev_best_ms:base.courseBest===undefined?null:base.courseBest,day:dayForSave(),day_no:course.day_no||null,created_at:new Date().toISOString()});
    try{const p=JSON.parse(localStorage.getItem(progressKey));if(p){p.courseSaved=true;localStorage.setItem(progressKey,JSON.stringify(p));}}catch(e){}
    await syncOfflineTimes();
    onActivity&&onActivity();
  };
  const saveCourseRunV1=async()=>{
    if(isPractice||isMashup||totalStages<2||!user||courseSavedRef.current)return;
    courseSavedRef.current=true;
    const total=splits.reduce((a,s)=>a+s.time,0);
    const base=raceBase.current;
    const sp=splits.map(s=>({stage_id:s.stageId,name:s.name,time_ms:s.time,prev_best_ms:base.stageBest[s.stageId]??null}));
    const{data:rec}=await supabase.from('course_results').select('total_time_ms').eq('course_id',course.id).order('total_time_ms',{ascending:true}).limit(1);
    const record=!rec||!rec.length||total<rec[0].total_time_ms;
    const prevBest=base.courseBest===undefined?null:base.courseBest;
    let res=await supabase.from('course_results').insert({course_id:course.id,user_id:user.id,total_time_ms:total,mode:course.mode,splits:sp}).select('id').single();
    if(res.error&&String(res.error.message||"").includes("splits"))res=await supabase.from('course_results').insert({course_id:course.id,user_id:user.id,total_time_ms:total,mode:course.mode}).select('id').single();
    if(res.error){courseSavedRef.current=false;alert("Couldn't save course result: "+res.error.message);return;}
    try{const p=JSON.parse(localStorage.getItem(progressKey));if(p){p.courseSaved=true;localStorage.setItem(progressKey,JSON.stringify(p));}}catch(e){}
    logEvent(user.id,'course_finish',`finished ${course.name} · ${formatTime(total)}`,null,{course_id:course.id,course_name:course.name,result_id:res.data?.id||null,total_time_ms:total,stage_count:totalStages,splits:sp,record,pb_delta_ms:prevBest===null?null:total-prevBest,mode:course.mode,finished_at:new Date().toISOString()}).then(()=>onActivity&&onActivity());
  };
  useEffect(()=>{if(splits.length>=totalStages&&totalStages>1)saveCourseRun();},[splits.length]);

  // ── Mode intro screen ──
  if(phase==="modeIntro"){
    const modeInfo={
      practice:{color:C.green,icon:"🎯",title:"Practice Run",sub:"This run won't be saved. Ride it to learn the stages, then go again for real.",btn:"Start Practice",btnColor:C.green},
      race:{color:C.blue,title:"Race Mode",sub:"One timed run. Your times will go to the leaderboard. Make it count.",btn:"Start Race",btnColor:C.blue},
      mashup:{color:C.blue,icon:"⚡",title:"Mashup Mode",sub:"Unlimited runs. Your best time on each stage gets combined into one total. Keep going until you're happy.",btn:"Start Mashup",btnColor:C.blue},
    }[course.mode];
    return(
      <div style={{position:"fixed",inset:0,background:"#fff",zIndex:100,display:"flex",flexDirection:"column"}}>
        <div style={{background:"#fff",padding:"52px 20px 32px",textAlign:"center",flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
          <div style={{width:72,height:72,marginBottom:16,display:"flex",alignItems:"center",justifyContent:"center"}}>{course.mode==="mashup"?<Icon.Lightning size={56} color={modeInfo.color}/>:course.mode==="practice"?<span style={{fontSize:56}}>🎯</span>:<Icon.Flag size={56} color={modeInfo.color}/>}</div>
          <div style={{fontSize:28,fontWeight:800,color:C.text,marginBottom:8}}>{course.name}</div>
          <div style={{fontSize:18,fontWeight:600,color:C.text,marginBottom:12}}>{modeInfo.title}</div>
          <div style={{fontSize:14,color:C.muted,lineHeight:1.6,maxWidth:280,textAlign:"center",marginBottom:24}}>{modeInfo.sub}</div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap",justifyContent:"center"}}>
            {courseStages.map((s,i)=>(
              <div key={s.id} style={{background:`${C.blue}15`,border:`1px solid ${C.blue}33`,borderRadius:8,padding:"6px 12px",fontSize:12,fontWeight:600,color:C.blue}}>
                {i+1}. {s.name}
              </div>
            ))}
          </div>
        </div>

        <div style={{padding:"24px 20px 40px",display:"flex",flexDirection:"column",gap:12}}>
          {isMashup&&(
            <div style={{background:`${C.blue}10`,border:`1px solid ${C.blue}33`,borderRadius:12,padding:"12px 16px",textAlign:"center"}}>
              <div style={{fontSize:13,color:C.blue,fontWeight:600}}>⚡ Best times per stage combine into your total</div>
              <div style={{fontSize:11,color:C.muted,marginTop:4}}>Tap "Another Run" after each completion to keep improving</div>
            </div>
          )}
                        <div style={{textAlign:"center",padding:"10px 14px",background:introDist===null?C.surface:introDist<=START_NEAR_M?`${C.green}15`:`${C.blue}15`,borderRadius:10,border:`1px solid ${introDist===null?C.border:introDist<=START_NEAR_M?C.green:C.blue}`}}>
            <div style={{fontSize:13,fontWeight:600,color:introDist===null?C.muted:introDist<=START_NEAR_M?C.green:C.blue}}>{introDist===null?"📍 Finding your location…":introDist<=START_NEAR_M?"✓ You're at the start":`📍 ${introDist}m from the start`}</div>
            {introDist!==null&&introDist>START_NEAR_M&&<div style={{fontSize:11,color:C.muted,marginTop:2}}>Get within {START_NEAR_M}m to start</div>}
          </div>
                    <button className="tap" onClick={()=>{if(introDist!==null&&introDist<=START_NEAR_M)setPhase("transfer");}} style={{width:"100%",background:(introDist!==null&&introDist<=START_NEAR_M)?modeInfo.btnColor:C.surface,border:"none",borderRadius:14,padding:18,color:(introDist!==null&&introDist<=START_NEAR_M)?"#fff":C.mutedL,fontSize:16,fontWeight:700,boxShadow:(introDist!==null&&introDist<=START_NEAR_M)?`0 4px 20px ${modeInfo.btnColor}44`:"none"}}>
            {modeInfo.btn} →
          </button>
          <button className="tap" onClick={()=>setShowRaceMap(true)} style={{width:"100%",background:"none",border:`1px solid ${C.border}`,borderRadius:14,padding:14,color:C.text,fontSize:14,fontWeight:600,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
            <Icon.Map size={16} color={C.text}/>View Map
          </button>
          <button className="tap" onClick={quitRace} style={{width:"100%",background:"none",border:`1px solid ${C.border}`,borderRadius:14,padding:14,color:C.muted,fontSize:14}}>
            Back
          </button>
        </div>
        {showRaceMap&&<RaceMapOverlay courseStages={courseStages} feedStops={course.feedStops||[]} doneCount={splits.length} onClose={()=>setShowRaceMap(false)}/>}
      </div>
    );
  }

  // ── Mashup between runs ──
  if(phase==="mashupBetween"){
    return(
      <div style={{position:"fixed",inset:0,background:"#fff",zIndex:100,display:"flex",flexDirection:"column"}}>
        <div style={{background:`linear-gradient(135deg,${C.blue},#1D4ED8)`,padding:"52px 20px 24px",textAlign:"center"}}>
          <div style={{fontSize:14,fontWeight:600,color:"rgba(255,255,255,0.7)",letterSpacing:1,marginBottom:8}}>RUN {runCount} COMPLETE</div>
          <div style={{fontSize:22,fontWeight:800,color:"white",marginBottom:16}}>{course.name}</div>
          <div style={{fontSize:13,color:"rgba(255,255,255,0.7)",marginBottom:8}}>MASHUP TOTAL (best per stage)</div>
          <div style={{fontSize:52,fontWeight:800,color:"white",fontVariantNumeric:"tabular-nums"}}>{formatTime(mashupTotal)}</div>
        </div>
        <div style={{flex:1,padding:"20px 20px 0",overflowY:"auto"}}>
          <div style={{fontSize:13,fontWeight:600,color:C.text,marginBottom:12}}>Best Per Stage</div>
          {courseStages.map((stage,i)=>{
            const best=bestPerStage[stage.id];
            const thisRun=splits.find(s=>s.stageId===stage.id);
            const improved=thisRun&&best&&thisRun.time===best;
            return(
              <div key={stage.id} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:improved?`${C.blue}10`:C.surface,borderRadius:12,marginBottom:8,border:`1px solid ${improved?C.blue:C.border}`}}>
                <div style={{width:32,height:32,borderRadius:"50%",background:C.blue,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:"white",flexShrink:0}}>{i+1}</div>
                <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:C.text}}>{stage.name}</div>{improved&&<div style={{fontSize:11,color:C.blue,fontWeight:600,marginTop:1}}>↓ Improved this run!</div>}</div>
                <div style={{textAlign:"right"}}>
                  <div style={{fontSize:16,fontWeight:700,color:best?C.blue:C.muted}}>{best?formatTime(best):"—"}</div>
                  {thisRun&&!improved&&best&&thisRun.time>best&&<div style={{fontSize:10,color:C.muted}}>+{formatTime(thisRun.time-best)} off best</div>}
                </div>
              </div>
            );
          })}
        </div>
        <div style={{padding:"16px 20px 40px",display:"flex",flexDirection:"column",gap:10}}>
          <button className="tap" onClick={startAnotherRun} style={{width:"100%",background:C.blue,border:"none",borderRadius:14,padding:16,color:"#fff",fontSize:15,fontWeight:700}}>
            ⚡ Another Run →
          </button>
          <button className="tap" onClick={()=>setPhase("done")} style={{width:"100%",background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,padding:14,color:C.text,fontSize:14,fontWeight:600}}>
            I'm done — Save Results
          </button>
        </div>
      </div>
    );
  }

  // ── Transfer ──
  if(phase==="transfer"){
    const gateColors={waiting:C.muted,near:C.yellow,entered:C.green};
    const gateMsg={waiting:`${distToGate!==null?distToGate+"m away":"Calculating…"}`,near:`Almost there — ${distToGate}m`,entered:"Gate entered! Starting…"};
    const headerBg=isPractice?"#15803D":isMashup?C.blue:"#1A1A1A";
    return(
      <div style={{position:"fixed",inset:0,background:"#fff",zIndex:100,display:"flex",flexDirection:"column"}}>
        <div style={{background:headerBg,padding:"52px 20px 20px",display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
          <div>
            {isPractice&&<div style={{fontSize:10,fontWeight:700,color:"rgba(255,255,255,0.7)",letterSpacing:2,marginBottom:4}}>🎯 PRACTICE RUN — NOT TIMED</div>}
            {isMashup&&<div style={{fontSize:10,fontWeight:700,color:"rgba(255,255,255,0.7)",letterSpacing:2,marginBottom:4}}>⚡ MASHUP · RUN {runCount+1}</div>}
            <div style={{fontSize:11,fontWeight:600,color:"rgba(255,255,255,0.5)",letterSpacing:1,marginBottom:4}}>STAGE {stageIndex+1} OF {totalStages}</div>
            <div style={{fontSize:22,fontWeight:800,color:"white"}}>{currentStage.name}</div>
            <div style={{fontSize:13,color:"rgba(255,255,255,0.6)",marginTop:4}}>{formatDist(haversine(currentStage.start,currentStage.finish))}</div>
          </div>
           <div style={{display:"flex",gap:8}}>
            <button className="tap" onClick={()=>setShowRaceMap(true)} style={{background:"rgba(255,255,255,0.1)",borderRadius:10,padding:"8px 14px",color:"rgba(255,255,255,0.9)",fontSize:13,border:"none",display:"flex",alignItems:"center",gap:6}}><Icon.Map size={14} color="rgba(255,255,255,0.9)"/>Map</button>
            <button className="tap" onClick={quitRace} style={{background:"rgba(255,255,255,0.1)",borderRadius:10,padding:"8px 14px",color:"rgba(255,255,255,0.7)",fontSize:13,border:"none"}}>Quit</button>
          </div>
        </div>
        <div style={{padding:"16px 20px",background:headerBg,display:"flex",gap:6}}>
          {courseStages.map((_,i)=><div key={i} style={{flex:1,height:4,borderRadius:2,background:i<stageIndex?"#16A34A":i===stageIndex?"white":"rgba(255,255,255,0.2)"}}/>)}
        </div>
        <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:"32px 24px",textAlign:"center"}}>
{!isPractice&&legView&&<div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,width:"100%",maxWidth:360,marginBottom:24}}>
  {[["Transfer",formatDist(legView.dist)],["Climb",legView.climb==null?"—":`${Math.round(legView.climb)} m`],["Time",fmtLeg(legView.ms)]].map(([l,v])=><div key={l} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"10px 12px",textAlign:"left"}}><div style={{fontSize:11,color:C.muted,fontWeight:600,letterSpacing:0.4,textTransform:"uppercase"}}>{l}</div><div style={{fontSize:18,fontWeight:800,color:C.text,fontVariantNumeric:"tabular-nums",marginTop:2}}>{v}</div></div>)}
</div>}
{!armed?(
<>
<div style={{width:100,height:100,borderRadius:"50%",background:`${C.muted}20`,border:`3px solid ${C.muted}`,display:"flex",alignItems:"center",justifyContent:"center",marginBottom:20}}>
<Icon.Location size={40} color={C.muted}/>
</div>
<div style={{fontSize:20,fontWeight:700,color:C.text,marginBottom:8}}>{stageIndex===0?`Head to Stage 1`:`Transfer to Stage ${stageIndex+1}`}</div>
<div style={{fontSize:14,color:C.muted,marginBottom:20,maxWidth:260}}>Gate detection is off. Tap below once you're ready — the app will start watching for the start gate.</div>
<GpsPill acc={gpsAcc}/>
{cancelToast&&<div style={{position:"fixed",top:"calc(env(safe-area-inset-top, 0px) + 16px)",left:16,right:16,zIndex:200,background:"#1A1A1A",borderRadius:14,padding:"12px 16px",textAlign:"left",boxShadow:"0 8px 24px rgba(0,0,0,0.25)"}}><div style={{fontSize:14,fontWeight:700,color:"#fff"}}>Run cancelled</div><div style={{fontSize:12,color:"rgba(255,255,255,0.6)",marginTop:2}}>Nothing was saved</div></div>}
{legView&&legView.stop&&legView.stop.d<=50?<FeedStopNudge stop={legView.stop} stageNo={stageIndex+1} onEaten={()=>{stopDone(legView.stop.i);ateNow();}} onLater={()=>stopDone(legView.stop.i)}/>:eatDue&&<GelReminder stageNo={stageIndex+1} onEaten={ateNow}/>}
{legView&&legView.stop&&legView.stop.d>50&&<div style={{display:"flex",alignItems:"center",gap:10,width:"100%",maxWidth:360,margin:"-12px 0 24px",border:`1px solid ${C.border}`,borderRadius:14,padding:"11px 12px",textAlign:"left"}}><div style={{width:32,height:32,borderRadius:10,background:"#FFF8E7",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><GEL_ICON size={18}/></div><div><div style={{fontSize:13.5,fontWeight:700,color:C.text}}>Feed stop on the way</div><div style={{fontSize:12.5,color:C.muted}}>{legView.stop.name} · {formatDist(legView.stop.d)} ahead</div></div></div>}
{!isPractice&&<AddToChallengeBtn list={liveChallenges} ids={addedIds} onToggle={toggleChallenge}/>}
<button className="tap" onClick={tryArm} style={{background:C.blue,border:"none",borderRadius:14,padding:"14px 28px",color:"#fff",fontSize:15,fontWeight:700}}>Arm Start Gate</button>
</>
):(
<>
<div style={{width:100,height:100,borderRadius:"50%",background:`${gateColors[gateStatus]}20`,border:`3px solid ${gateColors[gateStatus]}`,display:"flex",alignItems:"center",justifyContent:"center",marginBottom:20,transition:"all 0.3s"}}>
<Icon.Location size={40} color={gateColors[gateStatus]}/>
</div>
<div style={{fontSize:20,fontWeight:700,color:C.text,marginBottom:8}}>{stageIndex===0?`Head to Stage 1`:`Transfer to Stage ${stageIndex+1}`}</div>
<div style={{fontSize:24,fontWeight:800,color:gateColors[gateStatus],marginBottom:8,transition:"all 0.3s"}}>{gateMsg[gateStatus]}</div>
<div style={{fontSize:13,color:C.muted,marginBottom:16}}>{isPractice?"Timer won't start — just ride it for feel":"Timer starts automatically when you enter the gate"}</div>
<GpsPill acc={gpsAcc}/>
<button className="tap" onClick={()=>{setArmed(false);setGateStatus("waiting");setDistToGate(null);}} style={{marginTop:16,background:"none",border:"none",color:C.muted,fontSize:12,textDecoration:"underline"}}>Disarm</button>
{touchLocked&&<TouchLock title="Start gate armed" sub="Screen locked so rain can't change anything. Ride through the start gate to begin." foot="Stays locked until your run finishes" onUnlock={()=>setTouchLocked(false)}/>}
</>
)}
</div>
        {isMashup&&Object.keys(bestPerStage).length>0&&(
          <div style={{padding:"0 20px 8px"}}>
            <div style={{fontSize:12,color:C.muted,fontWeight:600,marginBottom:6}}>CURRENT BEST TIMES</div>
            {courseStages.map(stage=>{
              const best=bestPerStage[stage.id];
              if(!best)return null;
              return <div key={stage.id} style={{display:"flex",justifyContent:"space-between",padding:"6px 0"}}><div style={{fontSize:12,color:C.muted}}>{stage.name}</div><div style={{fontSize:12,fontWeight:700,color:C.blue}}>{formatTime(best)}</div></div>;
            })}
          </div>
        )}
        {splits.length>0&&!isMashup&&(
          <div style={{padding:"0 20px 8px"}}>
            <div style={{fontSize:12,color:C.muted,fontWeight:600,marginBottom:6}}>SPLITS SO FAR</div>
            {splits.map((s,i)=><div key={i} style={{display:"flex",justifyContent:"space-between",padding:"6px 0",borderBottom:`1px solid ${C.border}`}}><div style={{fontSize:12,color:C.muted}}>{i+1}. {s.name}</div><div style={{fontSize:12,fontWeight:700,color:C.text}}>{formatTime(s.time)}</div></div>)}
          </div>
        )}
                <div style={{padding:"16px 20px 40px"}}>
        
        </div>
        {showRaceMap&&<RaceMapOverlay courseStages={courseStages} feedStops={course.feedStops||[]} doneCount={splits.length} onClose={()=>setShowRaceMap(false)}/>}
      </div>
    );
  }

  // ── Countdown ──
  if(phase==="countdown"){
    return(
      <div style={{position:"fixed",inset:0,background:isPractice?"#15803D":isMashup?C.blue:"#1A1A1A",zIndex:100,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
        {isPractice&&<div style={{fontSize:12,fontWeight:700,color:"rgba(255,255,255,0.7)",letterSpacing:2,marginBottom:8}}>🎯 PRACTICE — NOT SAVED</div>}
        {isMashup&&<div style={{fontSize:12,fontWeight:700,color:"rgba(255,255,255,0.7)",letterSpacing:2,marginBottom:8}}>⚡ MASHUP RUN {runCount+1}</div>}
        <div style={{fontSize:13,fontWeight:600,color:"rgba(255,255,255,0.5)",letterSpacing:2,marginBottom:24}}>STAGE {stageIndex+1} · {currentStage.name.toUpperCase()}</div>
        <div style={{position:"relative",width:180,height:180,marginBottom:32}}>
          <svg width="180" height="180" style={{position:"absolute",inset:0,transform:"rotate(-90deg)"}}>
            <circle cx="90" cy="90" r="80" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8"/>
            <circle cx="90" cy="90" r="80" fill="none" stroke={isPractice?"#86efac":isMashup?"#93c5fd":"#FC4C02"} strokeWidth="8" strokeLinecap="round" strokeDasharray="502" strokeDashoffset={502*(1-countdown/3)} style={{transition:"stroke-dashoffset 0.9s linear"}}/>
          </svg>
          <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
            <div style={{fontSize:countdown>0?96:72,fontWeight:800,color:"white",fontVariantNumeric:"tabular-nums"}}>{countdown>0?countdown:"GO!"}</div>
          </div>
        </div>
        <div style={{fontSize:14,color:"rgba(255,255,255,0.5)"}}>Gate detected — get ready</div>
      </div>
    );
  }

  // ── Racing ──
  if(phase==="racing"){
    const bgColor=isPractice?"#15803D":isMashup?C.blue:"#1A1A1A";
    return(
      <div style={{position:"fixed",inset:0,background:bgColor,zIndex:100,display:"flex",flexDirection:"column"}}>
        <div style={{padding:"52px 20px 16px",display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
          <div>
            {isPractice&&<div style={{fontSize:10,fontWeight:700,color:"rgba(255,255,255,0.6)",letterSpacing:2,marginBottom:4}}>🎯 PRACTICE</div>}
            {isMashup&&<div style={{fontSize:10,fontWeight:700,color:"rgba(255,255,255,0.6)",letterSpacing:2,marginBottom:4}}>⚡ MASHUP RUN {runCount+1}</div>}
            <div style={{fontSize:11,fontWeight:600,color:"rgba(255,255,255,0.4)",letterSpacing:1,marginBottom:4}}>STAGE {stageIndex+1} OF {totalStages}</div>
            <div style={{fontSize:18,fontWeight:700,color:"white"}}>{currentStage.name}</div>
          </div>
          <div style={{display:"flex",gap:6}}>{courseStages.map((_,i)=><div key={i} style={{width:8,height:8,borderRadius:"50%",background:i<stageIndex?"#16A34A":i===stageIndex?"white":"rgba(255,255,255,0.2)"}}/>)}</div>
        </div>
        <RaceGuideMap stage={currentStage} guide={guide} ghostMeta={totalStages===1&&course.ghost?course.ghost:null}/>
        <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
          {isPractice&&<div style={{fontSize:12,color:"rgba(255,255,255,0.5)",marginBottom:8,fontWeight:600}}>NOT TIMED — JUST RIDE</div>}
          <div style={{fontSize:11,fontWeight:600,color:"rgba(255,255,255,0.4)",letterSpacing:3,marginBottom:10}}>{isPractice?"PRACTICE TIME":"ELAPSED"}</div>
          <div style={{fontSize:60,fontWeight:800,color:isPractice?"rgba(255,255,255,0.5)":"white",fontVariantNumeric:"tabular-nums",letterSpacing:-2}}>{formatTime(timerMs)}</div>
          {totalStages===1&&course.ghost&&guide&&guide.ghost&&guide.ghost.gap!=null&&(()=>{const gp=guide.ghost.gap,upG=gp<0,cg=upG?"#22C55E":"#F87171";return <div style={{marginTop:14,display:"inline-flex",alignItems:"center",gap:8,borderRadius:999,padding:"8px 14px",fontSize:20,fontWeight:800,fontVariantNumeric:"tabular-nums",background:upG?"rgba(34,197,94,0.16)":"rgba(248,113,113,0.16)",color:cg}}><svg width="13" height="13" viewBox="0 0 12 12"><polygon points={upG?"1,3 11,3 6,10":"1,9 11,9 6,2"} fill={cg}/></svg>{upG?"−":"+"}{(Math.abs(gp)/1000).toFixed(2)}s<span style={{fontSize:12.5,fontWeight:600,opacity:0.85}}>{upG?"ahead of ":"behind "}{ghostShort(course.ghost)}</span></div>;})()}
          {isMashup&&bestPerStage[currentStage.id]&&<div style={{marginTop:16,fontSize:13,color:"rgba(255,255,255,0.5)"}}>Best: {formatTime(bestPerStage[currentStage.id])}</div>}
          {!isPractice&&splits.length>0&&<div style={{marginTop:8,fontSize:13,color:"rgba(255,255,255,0.4)"}}>Running total: {formatTime(splits.reduce((a,s)=>a+s.time,0)+timerMs)}</div>}
          <div style={{marginTop:14,display:"flex",alignItems:"center",gap:8}}>
            <div style={{width:10,height:10,borderRadius:"50%",background:C.red,animation:isPractice?"none":"recPulse 1.5s infinite"}}/>
            <div style={{fontSize:13,color:"rgba(255,255,255,0.5)",fontWeight:500}}>{isPractice?"PRACTICE":"TIMING ACTIVE"}</div>
          </div>
        </div>
        <div style={{display:"flex",padding:"0 20px",marginBottom:24}}>
          {[{l:"Stage Dist",v:formatDist(haversine(currentStage.start,currentStage.finish))},{l:"Stage",v:`${stageIndex+1}/${totalStages}`},{l:isMashup?"My Best":"Best",v:isMashup?(bestPerStage[currentStage.id]?formatTime(bestPerStage[currentStage.id]):"—"):(currentStage.time?formatTime(currentStage.time):"—")}].map(({l,v},i)=>(
            <div key={i} style={{flex:1,borderRight:i<2?`1px solid rgba(255,255,255,0.1)`:"none",paddingRight:i<2?12:0,paddingLeft:i>0?12:0,textAlign:"center"}}>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.4)",marginBottom:4}}>{l}</div>
              <div style={{fontSize:16,fontWeight:700,color:"white"}}>{v}</div>
            </div>
          ))}
        </div>
        <div style={{padding:"0 20px 44px"}}>
          {isPractice
            ?<button className="tap" onClick={()=>stopStage(false)} style={{width:"100%",background:"rgba(255,255,255,0.2)",border:"1px solid rgba(255,255,255,0.3)",borderRadius:14,padding:18,color:"#fff",fontSize:16,fontWeight:700}}>✓  Finish Gate — Next Stage</button>
            :<>{touchLocked||!hand?<div style={{textAlign:"center",fontSize:13,color:"rgba(255,255,255,0.4)",paddingBottom:12}}>Timer stops automatically at the finish gate</div>:<>
              <div style={{background:hand.ok?"rgba(22,163,74,0.14)":"rgba(255,255,255,0.06)",border:`1px solid ${hand.ok?"rgba(22,163,74,0.35)":"rgba(255,255,255,0.12)"}`,borderRadius:14,padding:"12px 14px",fontSize:13,lineHeight:1.4,color:hand.ok?"#D1FAE5":"rgba(255,255,255,0.7)",marginBottom:12}}>{hand.msg}</div>
              <button className="tap" disabled={!hand.ok} onClick={()=>{if(hand.ok&&hand.ms)setHandAsk(hand.ms);}} style={{width:"100%",border:"none",borderRadius:16,padding:17,fontSize:16,fontWeight:800,background:hand.ok?"#16A34A":"rgba(255,255,255,0.08)",color:hand.ok?"#fff":"rgba(255,255,255,0.4)",display:"flex",alignItems:"center",justifyContent:"center",gap:9,marginBottom:12}}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 21V4M5 4h12l-2 4 2 4H5"/></svg>Finish here</button>
            </>}
            {!touchLocked&&<HoldCancelBtn onCancel={cancelRun}/>}</>}
        {touchLocked&&!isPractice&&<TouchLock title="Screen locked" sub="Taps and swipes are ignored, so rain can't change anything." foot="Unlocks by itself when your run finishes" onUnlock={()=>setTouchLocked(false)}/>}
        {handAsk!==null&&!isPractice&&<div onClick={()=>setHandAsk(null)} style={{position:"fixed",inset:0,zIndex:9500,background:"rgba(0,0,0,0.55)",display:"flex",alignItems:"flex-end"}}>
          <div onClick={e=>e.stopPropagation()} style={{width:"100%",background:"#fff",color:"#1A1A1A",borderRadius:"24px 24px 0 0",padding:"14px 20px calc(28px + env(safe-area-inset-bottom))",textAlign:"center"}}>
            <div style={{width:36,height:5,borderRadius:3,background:"#DADAD6",margin:"0 auto 16px"}}/>
            <div style={{fontSize:19,fontWeight:800}}>Save this run?</div>
            <div style={{fontSize:46,fontWeight:800,margin:"12px 0 2px",fontVariantNumeric:"tabular-nums",letterSpacing:-1}}>{formatTime(handAsk)}</div>
            <div style={{fontSize:13,color:"#6B6B6B",lineHeight:1.45,maxWidth:290,margin:"0 auto"}}>Timed from when you rode past the finish, not from when you tapped.</div>
            <button className="tap" onClick={()=>{const f=handRef.current;setHandAsk(null);if(f)f();}} style={{marginTop:18,width:"100%",border:"none",borderRadius:14,padding:15,fontSize:15,fontWeight:800,background:"#16A34A",color:"#fff"}}>Save time</button>
            <button className="tap" onClick={()=>setHandAsk(null)} style={{marginTop:10,width:"100%",border:"1.5px solid #E2E2DE",background:"#fff",borderRadius:14,padding:13,fontSize:14,fontWeight:700,color:"#1A1A1A"}}>Not yet</button>
          </div>
        </div>}
        </div>
      </div>
    );
  }

  // ── Split result ──
  if(phase==="split"){
    if(!isPractice&&!isMashup)return <RaceStageComplete base={raceBase.current} splits={splits} courseStages={courseStages} stageIndex={stageIndex} totalStages={totalStages} isLast={isLastStage} onNext={nextStage}/>;
    const lastSplit=splits[splits.length-1];
    const prevBest=stages.find(s=>s.id===lastSplit.stageId)?.time;
    const mashupBest=bestPerStage[lastSplit.stageId];
    const isPB=!isPractice&&(!prevBest||lastSplit.time<prevBest);
    const isMashupBest=isMashup&&mashupBest&&lastSplit.time===mashupBest;
    const headerBg=isPractice?"#15803D":isPB||isMashupBest?C.green:isMashup?C.blue:"#1A1A1A";
    return(
      <div style={{position:"fixed",inset:0,background:"#fff",zIndex:100,display:"flex",flexDirection:"column"}}>
        <div style={{background:headerBg,padding:"52px 20px 24px",textAlign:"center"}}>
          {isPractice&&<div style={{fontSize:12,color:"rgba(255,255,255,0.7)",fontWeight:600,marginBottom:6}}>🎯 PRACTICE — NOT SAVED</div>}
          <div style={{fontSize:12,color:"rgba(255,255,255,0.6)",letterSpacing:1,marginBottom:8}}>STAGE {stageIndex+1} COMPLETE</div>
          <div style={{fontSize:20,fontWeight:700,color:"white",marginBottom:16}}>{lastSplit.name}</div>
          {!isPractice&&<div style={{fontSize:56,fontWeight:800,color:"white",fontVariantNumeric:"tabular-nums"}}>{formatTime(lastSplit.time)}</div>}
          {isPractice&&<div style={{fontSize:20,color:"rgba(255,255,255,0.8)"}}>Good run — keep going</div>}
          {isPB&&<div style={{marginTop:8,fontSize:14,color:"rgba(255,255,255,0.8)",fontWeight:600}}>🏆 Personal Best!</div>}
          {isMashupBest&&!isPB&&<div style={{marginTop:8,fontSize:14,color:"rgba(255,255,255,0.8)",fontWeight:600}}>⚡ New mashup best for this stage!</div>}
        </div>
        <div style={{flex:1,padding:"24px 20px"}}>
          {!isPractice&&(
            <div style={{background:C.surface,borderRadius:14,padding:"16px",border:`1px solid ${C.border}`,marginBottom:16}}>
              <div style={{fontSize:12,color:C.muted,fontWeight:600,marginBottom:12}}>{isMashup?"BEST TIMES":"SPLITS"}</div>
              {isMashup?courseStages.map((stage,i)=>{
                const best=bestPerStage[stage.id];
                return <div key={stage.id} style={{display:"flex",justifyContent:"space-between",padding:"8px 0",borderBottom:i<courseStages.length-1?`1px solid ${C.border}`:"none"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8}}><div style={{width:22,height:22,borderRadius:"50%",background:stage.id===lastSplit.stageId?C.blue:"#DDD",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:stage.id===lastSplit.stageId?"white":"#999"}}>{i+1}</div><div style={{fontSize:13,color:C.text}}>{stage.name}</div></div>
                  <div style={{fontSize:13,fontWeight:700,color:best?C.blue:C.muted}}>{best?formatTime(best):"—"}</div>
                </div>;
              }):splits.map((s,i)=>(
                <div key={i} style={{display:"flex",justifyContent:"space-between",padding:"8px 0",borderBottom:i<splits.length-1?`1px solid ${C.border}`:"none"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8}}><div style={{width:22,height:22,borderRadius:"50%",background:i===splits.length-1?C.orange:"#DDD",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:700,color:i===splits.length-1?"white":"#999"}}>{i+1}</div><div style={{fontSize:13,color:C.text}}>{s.name}</div></div>
                  <div style={{fontSize:13,fontWeight:700,color:i===splits.length-1?C.orange:C.muted}}>{formatTime(s.time)}</div>
                </div>
              ))}
              {isMashup&&<div style={{marginTop:12,paddingTop:12,borderTop:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between"}}><div style={{fontSize:13,fontWeight:700,color:C.text}}>Mashup Total</div><div style={{fontSize:15,fontWeight:800,color:C.blue}}>{mashupTotal>0?formatTime(mashupTotal):"—"}</div></div>}
            </div>
          )}
          {!isLastStage&&<div style={{textAlign:"center",padding:"8px 0"}}><div style={{fontSize:13,color:C.muted}}>Next: <span style={{fontWeight:600,color:C.text}}>{courseStages[stageIndex+1]?.name}</span></div></div>}
        </div>
        <div style={{padding:"0 20px 40px",display:"flex",gap:10}}>
          <button className="tap" onClick={quitRace} style={{flex:1,background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:14,color:C.muted,fontSize:14,fontWeight:500}}>Quit</button>
          <button className="tap" onClick={nextStage} style={{flex:2,background:isPractice?C.green:isMashup?C.blue:C.orange,border:"none",borderRadius:12,padding:14,color:"#fff",fontSize:14,fontWeight:700}}>
            {isLastStage?(isPractice?"Done — Go Again?":isMashup?"Run Complete →":"See Results →"):"Next Stage →"}
          </button>
        </div>
      </div>
    );
  }

  // ── Done ──
  if(phase==="done"){
    const finalTotal=isPractice?null:isMashup?mashupTotal:splits.reduce((a,s)=>a+s.time,0);
    const saveRaceResults=async()=>{if(!isMashup&&!isPractice){if(!courseSavedRef.current)await saveCourseRun();try{localStorage.removeItem(progressKey);}catch(e){}onFinish();return;}if(totalStages>1){const{error}=await supabase.from('course_results').insert({course_id:course.id,user_id:user.id,total_time_ms:finalTotal,mode:course.mode});if(error){alert("Couldn't save course result: "+error.message);}else{logEvent(user.id,'course_finish',`finished ${course.name} · ${formatTime(finalTotal)}`,null,{course_id:course.id,total_time_ms:finalTotal,stage_count:totalStages}).then(()=>onActivity&&onActivity());}}try{localStorage.removeItem(progressKey);}catch(e){}onFinish();};
    if(course.day_no&&!isPractice&&!isMashup)return <EventDayComplete course={course} courseStages={courseStages} splits={splits} user={user} onDone={saveRaceResults}/>;
    if(!isPractice&&!isMashup&&totalStages>1)return <CourseResults course={course} courseStages={courseStages} splits={splits} user={user} day={dayRef.current} savedCid={courseCid} liveChallenges={liveChallenges} addedRuns={addedRuns} onDone={saveRaceResults}/>;
    if(!isPractice&&!isMashup)return <RaceComplete base={raceBase.current} course={course} splits={splits} courseStages={courseStages} totalStages={totalStages} onSave={saveRaceResults} user={user} liveChallenges={liveChallenges} addedRuns={addedRuns} savedCid={courseCid}/>;
    const headerBg=isPractice?"#15803D":isMashup?C.blue:C.orange;
    return(
      <div style={{position:"fixed",inset:0,background:"#fff",zIndex:100,display:"flex",flexDirection:"column"}}>
        <div style={{background:headerBg,padding:"52px 20px 24px",textAlign:"center"}}>
          <div style={{marginBottom:12}}><Icon.Trophy size={40} color="#fff"/></div>
          <div style={{fontSize:28,fontWeight:800,color:"#fff",marginBottom:4}}>{course.name}</div>
          <div style={{fontSize:14,color:"rgba(255,255,255,0.8)",marginBottom:isPractice?0:16}}>
            {isPractice?"Practice Complete":"Race Complete"} · {totalStages} stages
            {isMashup?` · ${runCount} run${runCount>1?"s":""}`:""}
          </div>
          {isPractice&&<div style={{fontSize:14,color:"rgba(255,255,255,0.8)",marginBottom:16}}>Times not saved — ready to race?</div>}
        </div>
        {!isPractice&&(
          <div style={{padding:"24px 20px 0",textAlign:"center",borderBottom:`1px solid ${C.border}`}}>
            <div style={{fontSize:12,color:C.muted,fontWeight:600,letterSpacing:1,marginBottom:6}}>{isMashup?"MASHUP TOTAL (best per stage)":"TOTAL TIME"}</div>
            <div style={{fontSize:52,fontWeight:800,color:isMashup?C.blue:C.orange,fontVariantNumeric:"tabular-nums"}}>{formatTime(finalTotal)}</div>
            <div style={{fontSize:13,color:C.muted,marginBottom:20}}>{formatDist(courseStages.reduce((a,s)=>a+haversine(s.start,s.finish),0))} timed</div>
          </div>
        )}
        <div style={{flex:1,overflowY:"auto",padding:"16px 20px"}}>
          {!isPractice&&(
            <>
              <div style={{fontSize:13,fontWeight:600,color:C.text,marginBottom:12}}>Stage Breakdown</div>
              {(isMashup?courseStages.map(s=>({stageId:s.id,name:s.name,time:bestPerStage[s.id]})):splits).map((split,i)=>{
                const best=stages.find(s=>s.id===split.stageId)?.time;
                const isPB=!best||split.time<best;
                return(
                  <div key={i} style={{display:"flex",alignItems:"center",gap:12,padding:"12px 14px",background:C.surface,borderRadius:12,marginBottom:8,border:`1px solid ${C.border}`}}>
                    <div style={{width:32,height:32,borderRadius:"50%",background:isMashup?C.blue:C.orange,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:700,color:"white",flexShrink:0}}>{i+1}</div>
                    <div style={{flex:1}}><div style={{fontSize:14,fontWeight:600,color:C.text}}>{split.name}</div>{isPB&&split.time&&<div style={{fontSize:11,color:C.green,fontWeight:600,marginTop:1}}>↓ Personal best</div>}</div>
                    <div style={{textAlign:"right"}}><div style={{fontSize:16,fontWeight:700,color:split.time?(isPB?C.green:isMashup?C.blue:C.orange):C.muted}}>{split.time?formatTime(split.time):"—"}</div>{best&&!isPB&&split.time&&<div style={{fontSize:10,color:C.muted}}>Best: {formatTime(best)}</div>}</div>
                  </div>
                );
              })}
            </>
          )}
          {isPractice&&(
            <div style={{textAlign:"center",padding:"20px 0"}}>
              <div style={{fontSize:40,marginBottom:12}}>🎯</div>
              <div style={{fontSize:16,fontWeight:600,color:C.text,marginBottom:8}}>Practice complete</div>
              <div style={{fontSize:13,color:C.muted,lineHeight:1.6}}>You've seen all the stages. Now set it to Race or Mashup mode and go for a real time.</div>
            </div>
          )}
        </div>
        <div style={{padding:"16px 20px 36px",display:"flex",gap:10}}>
          <button className="tap" onClick={quitRace} style={{flex:1,background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:14,color:C.text,fontSize:14,fontWeight:600}}>Back</button>
            {isPractice
            ?<button className="tap" onClick={quitRace} style={{flex:2,background:C.green,border:"none",borderRadius:12,padding:14,color:"#fff",fontSize:14,fontWeight:700}}>Ready to Race!</button>
           :<button className="tap" onClick={saveRaceResults} style={{flex:2,background:isMashup?C.blue:C.orange,border:"none",borderRadius:12,padding:14,color:"#fff",fontSize:14,fontWeight:700}}>Save Results</button>
        }
        </div>
      </div>
    );
  }
  return null;
}

// ── Course Card ───────────────────────────────────────────────────────────────
// ---------- Private courses: Join course button, Planned list, Join sheet ----------
const fmtCode=c=>c?`${String(c).slice(0,3)} ${String(c).slice(3)}`:"";
const daysTo=d=>{if(!d)return null;const t=new Date();t.setHours(0,0,0,0);return Math.round((new Date(String(d).slice(0,10)+"T00:00:00")-t)/86400000);};
const CM_MON=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
const CM_MODE={practice:"Practice",race:"Race",mashup:"Mashup"};
const cmSec=t=><div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",margin:"16px 0 8px"}}>{t}</div>;
function CoursesPrivateTop({courses,userId,onJoin,onOpen}){
  const planned=courses.filter(c=>c.eventDate&&daysTo(c.eventDate)>=0).sort((a,b)=>String(a.eventDate).localeCompare(String(b.eventDate)));
  return(
    <div>
      <button className="tap" onClick={onJoin} style={{width:"100%",display:"flex",alignItems:"center",gap:12,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,boxShadow:"0 2px 8px rgba(0,0,0,0.06)",padding:"13px 14px",textAlign:"left",color:C.text}}>
        <div style={{width:34,height:34,borderRadius:10,background:`${C.blue}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="15" r="4.5"/><path d="M11.5 12 21 2.5M17 6l3 3M14.5 8.5l2.5 2.5"/></svg>
        </div>
        <div style={{flex:1}}><div style={{fontSize:14.5,fontWeight:700}}>Join course</div><div style={{fontSize:12,color:C.muted,marginTop:1}}>Enter a code from a mate</div></div>
        <svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke={C.mutedL} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M1.5 1.5 7.5 7.5 1.5 13.5"/></svg>
      </button>
      {planned.length>0&&<>{cmSec("Planned")}
        {planned.map(c=>{const n=daysTo(c.eventDate),d=new Date(String(c.eventDate).slice(0,10)+"T00:00:00");return(
          <div key={c.id} className="tap" onClick={()=>onOpen(c)} style={{display:"flex",alignItems:"center",gap:12,background:"#fff",border:`1px solid ${C.border}`,borderRadius:14,padding:"11px 12px",marginBottom:8,boxShadow:"0 1px 4px rgba(0,0,0,0.05)",cursor:"pointer"}}>
            <div style={{width:46,height:50,borderRadius:11,background:C.surface,flexShrink:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",lineHeight:1.1}}>
              <span style={{fontSize:10,fontWeight:700,color:C.blue,letterSpacing:0.6}}>{CM_MON[d.getMonth()]}</span>
              <span style={{fontSize:19,fontWeight:800,color:C.text}}>{d.getDate()}</span>
            </div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:14.5,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{c.name}</div>
              <div style={{fontSize:12,color:C.muted,marginTop:3}}>{c.days&&c.days.length>1?`Event · ${c.days.length} days`:CM_MODE[c.mode||"race"]} · {c.created_by===userId?"By you":"Joined"}</div>
            </div>
            <div style={{fontSize:10.5,fontWeight:700,borderRadius:999,padding:"3px 9px",whiteSpace:"nowrap",color:n<=3?C.blue:C.muted,background:n<=3?"#EFF6FF":C.surface}}>{n===0?"Today":n===1?"Tomorrow":n+" days"}</div>
          </div>);})}
      </>}
      {courses.length>0&&cmSec("Your private courses")}
    </div>
  );
}
// ---------- Add to calendar (.ics file) ----------
const icsEsc=s=>String(s||"").replace(/\\/g,"\\\\").replace(/;/g,"\;").replace(/,/g,"\\,").replace(/\r?\n/g,"\\n");
const icsDay=s=>String(s).slice(0,10).replace(/-/g,"");
const icsNext=s=>{const d=new Date(String(s).slice(0,10)+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10).replace(/-/g,"");};
function addCourseToCalendar({name,dates,note,uid}){
  const list=(dates||[]).filter(Boolean);
  if(!list.length)return false;
  const stamp=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+Z$/,"Z");
  const ev=list.map((d,i)=>["BEGIN:VEVENT",`UID:${uid||"rivl"}-${icsDay(d)}@rivl.uk`,`DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${icsDay(d)}`,`DTEND;VALUE=DATE:${icsNext(d)}`,`SUMMARY:${icsEsc(list.length>1?`${name} · Day ${i+1}`:name)} (Rivl)`,...(note?[`DESCRIPTION:${icsEsc(note)}`]:[]),"END:VEVENT"].join("\r\n"));
  const text=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Rivl//Courses//EN","CALSCALE:GREGORIAN",...ev,"END:VCALENDAR"].join("\r\n")+"\r\n";
  try{
    const url=URL.createObjectURL(new Blob([text],{type:"text/calendar;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download=(String(name||"course").replace(/[^a-z0-9]+/gi,"-").replace(/^-|-$/g,"").toLowerCase()||"course")+".ics";
    document.body.appendChild(a);a.click();document.body.removeChild(a);
    setTimeout(()=>URL.revokeObjectURL(url),4000);
    return true;
  }catch(e){return false;}
}
const CAL_ICON=<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>;

// ---------- Multi-day helpers ----------
const dtOf=s=>new Date(String(s).slice(0,10)+"T00:00:00");
const courseDates=c=>c&&Array.isArray(c.days)&&c.days.length?c.days.map(d=>d.date).filter(Boolean):(c&&c.eventDate?[c.eventDate]:[]);
const dateSpan=ds=>{
  if(!ds||!ds.length)return "";
  const a=dtOf(ds[0]),z=dtOf(ds[ds.length-1]),full={weekday:"short",day:"numeric",month:"short"};
  if(ds.length===1)return a.toLocaleDateString("en-GB",full);
  const sameM=a.getMonth()===z.getMonth()&&a.getFullYear()===z.getFullYear();
  return `${a.toLocaleDateString("en-GB",sameM?{weekday:"short",day:"numeric"}:full)} – ${z.toLocaleDateString("en-GB",full)}`;
};

function JoinCourseSheet({onClose,onJoined}){
  const [code,setCode]=useState("");const [found,setFound]=useState(null);const [err,setErr]=useState("");const [busy,setBusy]=useState(false);const [cal,setCal]=useState(true);const [fdays,setFdays]=useState(null);
  const inp=useRef(null);const cur=useRef("");
  useEffect(()=>{const t=setTimeout(()=>inp.current&&inp.current.focus(),300);return()=>clearTimeout(t);},[]);
  const change=v=>{
    const c=v.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6);
    cur.current=c;setCode(c);setFound(null);setFdays(null);setErr("");
    if(c.length===6){
      if(inp.current)inp.current.blur();
      setBusy(true);
      supabase.rpc('peek_course',{p_code:c}).then(({data,error})=>{
        if(cur.current!==c)return;
        setBusy(false);
        if(error||!data){setErr("No course found with that code");return;}
        setFound(data);
        supabase.rpc('course_days',{p_code:c}).then(({data:dd})=>{if(cur.current===c&&Array.isArray(dd))setFdays(dd);});
      });
    }
  };
  const join=async()=>{
    if(!found||busy)return;
    setBusy(true);
    const{data,error}=await supabase.rpc('join_course',{p_code:code});
    setBusy(false);
    if(error||!data){setErr("Couldn't join. Please try again");return;}
    const jd=Array.isArray(fdays)&&fdays.length?fdays.map(d=>d.date).filter(Boolean):(found.event_date?[found.event_date]:[]);
    if(cal&&jd.length)addCourseToCalendar({name:found.name,dates:jd,note:`Join code ${fmtCode(code)}`,uid:code});
    onJoined(fdays?{...data,days:fdays}:data);
  };
  const n=found&&Array.isArray(found.stage_ids)?found.stage_ids.length:0;
  return(
    <>
      <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.35)",zIndex:9000}} onClick={onClose}/>
      <div className="slide-up" style={{position:"fixed",bottom:0,left:0,right:0,background:"#fff",borderRadius:"22px 22px 0 0",zIndex:9001,paddingBottom:"calc(env(safe-area-inset-bottom,0px) + 16px)"}}>
        <div style={{display:"flex",justifyContent:"center",padding:"10px 0 4px"}}><div style={{width:38,height:5,borderRadius:3,background:"#DADAD6"}}/></div>
        <div style={{display:"flex",alignItems:"center",padding:"8px 16px 12px",borderBottom:`1px solid ${C.border}`}}>
          <div style={{flex:1,fontSize:17,fontWeight:700,color:C.text}}>Join a course</div>
          <button className="tap" onClick={onClose} style={{background:"none",border:"none",fontSize:24,color:C.muted,lineHeight:1,padding:"0 4px"}}>×</button>
        </div>
        <div style={{padding:16}}>
          <div style={{fontSize:12,color:C.muted,textAlign:"center",marginBottom:10}}>Enter the 6 character code a mate shared with you.</div>
          <div style={{position:"relative",display:"flex",gap:8,justifyContent:"center",margin:"6px 0 16px"}}>
            {[0,1,2,3,4,5].map(i=><div key={i} style={{display:"flex",alignItems:"center",gap:8}}>
              {i===3&&<div style={{width:10,height:2,borderRadius:1,background:"#C4C4C4"}}/>}
              <div style={{width:42,height:54,border:`1.5px solid ${i===code.length&&!found?C.blue:C.border}`,boxShadow:i===code.length&&!found?`0 0 0 3px ${C.blue}18`:"none",borderRadius:11,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,fontWeight:800,color:C.text}}>{code[i]||""}</div>
            </div>)}
            <input ref={inp} value={code} onChange={e=>change(e.target.value)} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} maxLength={8} style={{position:"absolute",inset:0,width:"100%",height:"100%",opacity:0,fontSize:16,border:"none",background:"none"}}/>
          </div>
          {err&&<div style={{fontSize:12.5,color:C.red,textAlign:"center",marginBottom:12,fontWeight:600}}>{err}</div>}
          {busy&&!found&&!err&&<div style={{fontSize:12.5,color:C.muted,textAlign:"center",marginBottom:12}}>Checking code…</div>}
          {found&&(
            <div style={{border:`1px solid ${C.border}`,borderRadius:14,padding:"13px 14px",marginBottom:14}}>
              <div style={{fontSize:16,fontWeight:700,color:C.text}}>{found.name}</div>
              <div style={{fontSize:12,color:C.muted,marginTop:4}}>{Array.isArray(fdays)&&fdays.length>1?`Event · ${fdays.length} days`:CM_MODE[found.mode||"race"]} · {n} stage{n===1?"":"s"}{found.event_date?` · ${Array.isArray(fdays)&&fdays.length>1?dateSpan(fdays.map(d=>d.date)):new Date(String(found.event_date).slice(0,10)+"T00:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"})}`:""}</div>
              <div style={{fontSize:12,color:C.muted,marginTop:6}}>Created by <span style={{color:C.text,fontWeight:600}}>{found.creator||"a rider"}</span> · {found.members||0} joined</div>
            </div>
          )}
          {found&&found.event_date&&(
            <div className="tap" onClick={()=>setCal(v=>!v)} style={{display:"flex",alignItems:"center",gap:12,border:`1px solid ${C.border}`,borderRadius:14,padding:"12px 14px",marginBottom:14,cursor:"pointer"}}>
              <div style={{width:24,height:24,borderRadius:7,flexShrink:0,background:cal?C.blue:"#fff",border:`1.5px solid ${cal?C.blue:"#C4C4C4"}`,display:"flex",alignItems:"center",justifyContent:"center"}}>{cal&&<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l5 5L19 7"/></svg>}</div>
              <div style={{flex:1}}><div style={{fontSize:14.5,fontWeight:700,color:C.text}}>Add to my calendar</div><div style={{fontSize:12,color:C.muted,marginTop:1}}>{Array.isArray(fdays)&&fdays.length>1?dateSpan(fdays.map(d=>d.date)):new Date(String(found.event_date).slice(0,10)+"T00:00:00").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long"})}</div></div>
            </div>
          )}
          <button className="tap" onClick={join} disabled={!found||busy} style={{width:"100%",background:found?"rgba(250,250,248,0.95)":C.surface,border:found?"1.5px solid #E2E2DE":"1.5px solid transparent",borderRadius:14,boxShadow:found?"0 2px 8px rgba(0,0,0,0.06)":"none",padding:"14px 16px",color:found?C.text:C.muted,fontSize:15,fontWeight:700}}>{busy&&found?"Joining…":"Join course"}</button>
        </div>
      </div>
    </>
  );
}
// ---------- After creating a private course: join code, copy and share ----------
function CourseCreatedSheet({course,onClose}){
  const [copied,setCopied]=useState(false);
  const code=course.joinCode;
  const copy=async()=>{try{await navigator.clipboard.writeText(code);}catch(e){}setCopied(true);setTimeout(()=>setCopied(false),1800);};
  const share=async()=>{
    const text=`Join my course "${course.name}" on Rivl. Open Courses, tap Private, then Join course and enter ${fmtCode(code)}`;
    if(navigator.share){try{await navigator.share({title:course.name,text});return;}catch(e){if(e&&e.name==="AbortError")return;}}
    copy();
  };
  const pill={flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:8,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,boxShadow:"0 2px 8px rgba(0,0,0,0.06)",padding:"11px 8px",color:C.text,fontSize:13.5,fontWeight:700};
  return(
    <>
      <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.35)",zIndex:9000}} onClick={onClose}/>
      <div className="slide-up" style={{position:"fixed",bottom:0,left:0,right:0,background:"#fff",borderRadius:"22px 22px 0 0",zIndex:9001,paddingBottom:"calc(env(safe-area-inset-bottom,0px) + 16px)"}}>
        <div style={{display:"flex",justifyContent:"center",padding:"10px 0 4px"}}><div style={{width:38,height:5,borderRadius:3,background:"#DADAD6"}}/></div>
        <div style={{display:"flex",alignItems:"center",padding:"8px 16px 12px",borderBottom:`1px solid ${C.border}`}}>
          <div style={{flex:1,fontSize:17,fontWeight:700,color:C.text}}>Course created</div>
          <button className="tap" onClick={onClose} style={{background:"none",border:"none",fontSize:24,color:C.muted,lineHeight:1,padding:"0 4px"}}>×</button>
        </div>
        <div style={{padding:16}}>
          <div style={{textAlign:"center",padding:"6px 0 4px"}}>
            <div style={{width:54,height:54,borderRadius:"50%",background:"#F0FDF4",display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 12px"}}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={C.green} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l5 5L19 7"/></svg></div>
            <div style={{fontSize:19,fontWeight:700,color:C.text}}>{course.name}</div>
            <div style={{fontSize:13,color:C.muted,marginTop:2}}>{courseDates(course).length>1?`Event · ${courseDates(course).length} days`:CM_MODE[course.mode||"race"]}{course.eventDate?` · ${dateSpan(courseDates(course))}`:""}</div>
          </div>
          <div style={{margin:"18px 0 12px",border:`1px solid ${C.border}`,borderRadius:16,padding:16,textAlign:"center",background:"#FAFAF8"}}>
            <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.8,textTransform:"uppercase"}}>Join code</div>
            <div style={{fontSize:36,fontWeight:800,letterSpacing:4,margin:"6px 0 2px",color:C.text,fontVariantNumeric:"tabular-nums"}}>{fmtCode(code)}</div>
            <div style={{fontSize:12,color:C.muted}}>Send this to your mates</div>
          </div>
          <div style={{display:"flex",gap:8,marginBottom:10}}>
            <button className="tap" onClick={copy} style={pill}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>{copied?"Copied":"Copy code"}</button>
            <button className="tap" onClick={share} style={pill}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>Share</button>
          </div>
          {course.eventDate&&<button className="tap" onClick={()=>addCourseToCalendar({name:course.name,dates:courseDates(course),note:`Join code ${fmtCode(code)}`,uid:code})} style={{...pill,flex:"none",width:"100%",marginBottom:2}}>{CAL_ICON}Add to my calendar</button>}
          <div style={{fontSize:12,color:C.muted,textAlign:"center",margin:"14px 0 16px"}}>They open Courses, switch to Private and tap Join course.</div>
          <button className="tap" onClick={onClose} style={{width:"100%",background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,boxShadow:"0 2px 8px rgba(0,0,0,0.06)",padding:"14px 16px",color:C.text,fontSize:15,fontWeight:700}}>Done</button>
        </div>
      </div>
    </>
  );
}
function CourseCard({course,stages,stats,onOpen,onStart}){
  const cs=course.stageIds.map(id=>stages.find(s=>s.id===id)).filter(Boolean);
  const csKey=cs.map(s=>s.id).join(',');
  const map=useMemo(()=>recapMapPaths(cs.map((s,i)=>({n:i+1,line:s.line_coords&&s.line_coords.length>1?s.line_coords:[s.start,s.finish]}))),[course.id,csKey]);
  const recap={map,stages:cs.map(s=>({diff:s.difficulty}))};
  const url=cs.length?recapMapUrl(map,480,200):null;
  const dist=cs.reduce((a,s)=>a+stageLengthM(s),0);
  const modeInfo={practice:{Ic:Icon.Flag,label:"Practice",color:C.green},race:{Ic:Icon.Flag,label:"Race",color:C.blue},mashup:{Ic:Icon.Lightning,label:"Mashup",color:C.blue}}[course.mode||"race"];
  if(course.days&&course.days.length>1)modeInfo.label="Event";
  const allDone=cs.length>0&&cs.every(s=>s.time);
  const fs=(course.feedStops||[]).length;
  const st=stats||{};
  const box=(label,val)=><div style={{flex:1,minWidth:0,background:"#F7F7F5",border:"1px solid #EFEFEC",borderRadius:10,padding:"8px 10px"}}><div style={{fontSize:10.5,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:0.5}}>{label}</div><div style={{fontSize:15,fontWeight:800,color:C.text,fontVariantNumeric:"tabular-nums",marginTop:2}}>{val}</div></div>;
  return(
    <div className="tap" onClick={()=>onOpen&&onOpen(course)} style={{background:"white",border:`1px solid ${C.border}`,borderRadius:16,overflow:"hidden",marginBottom:12,boxShadow:"0 1px 4px rgba(0,0,0,0.06)",cursor:"pointer"}}>
      {cs.length>0&&<div style={{position:"relative",aspectRatio:"12 / 5",background:C.mapPark,borderBottom:`1px solid ${C.border}`}}>
        {url&&<img src={url} alt="" style={{width:"100%",height:"100%",display:"block",objectFit:"cover"}} onError={e=>{e.currentTarget.style.display="none";}}/>}
        <RecapMapOverlay recap={recap} w={480} h={200} pinColor={null}/>
      </div>}
      <div style={{padding:"13px 14px 14px"}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <div style={{flex:1,minWidth:0,fontSize:16,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{course.name}</div>
          {course.privacy==="private"&&<div style={{fontSize:11,fontWeight:600,color:C.muted,background:C.surface,borderRadius:6,padding:"2px 7px",flexShrink:0}}>Private</div>}
          <div style={{fontSize:11,fontWeight:600,color:modeInfo.color,background:`${modeInfo.color}15`,borderRadius:6,padding:"2px 7px",display:"flex",alignItems:"center",gap:4,flexShrink:0}}><modeInfo.Ic size={11} color={modeInfo.color}/>{modeInfo.label}</div>
        </div>
        <div style={{fontSize:12,color:C.muted,marginTop:4}}>{course.days&&course.days.length>1?`${course.days.length} days · `:""}{cs.length} stages · {formatDist(dist)}{fs?` · ${fs} feed stop${fs>1?"s":""}`:""}</div>
        <div style={{display:"flex",gap:8,marginTop:12}}>
          {box("Your best",st.mine!=null?formatTime(st.mine):<span style={{fontSize:13,fontWeight:600,color:C.mutedL}}>Not raced yet</span>)}
          {course.privacy==="private"&&course.joinCode?box("Join code",<span style={{letterSpacing:1.5}}>{fmtCode(course.joinCode)}</span>):st.mine!=null?box("Your position",<>P{st.pos} <span style={{fontSize:12,fontWeight:600,color:C.muted}}>of {st.n}</span></>):box("Riders",st.n||0)}
        </div>
        <button className="tap" onClick={e=>{e.stopPropagation();(course.days&&course.days.length>1?onOpen:onStart)(course);}} style={{width:"100%",marginTop:12,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,boxShadow:"0 2px 8px rgba(0,0,0,0.06)",padding:"12px 16px",color:C.text,fontSize:14,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          <modeInfo.Ic size={16} color={C.blue}/>Start {modeInfo.label}
        </button>
      </div>
    </div>
  );
}
// Course page: opened by tapping a course card. Map, your best, record, then Stages / Leaderboard / Your races.
// ---------- Multi-day events: event page, standings, Day complete ----------
const evToday=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;};
const evDate=s=>dtOf(s).toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"});
const evGap=ms=>(Math.abs(ms)/1000).toFixed(1)+"s";
function evCalc(course,rows,who,uid){
  const n=course.days.length,today=evToday();
  const per={};
  rows.forEach(r=>{const p=per[r.user_id]=per[r.user_id]||{};const k=r.day_no;if(!p[k]||r.total_time_ms<p[k].time)p[k]={time:r.total_time_ms,splits:Array.isArray(r.splits)?r.splits:[]};});
  const person=id=>({id,name:id===uid?"You":((who[id]&&who[id].display_name)||"Rider"),avatar:(who[id]&&who[id].avatar_url)||null});
  const dayBoards=course.days.map((_,i)=>Object.keys(per).filter(id=>per[id][i+1]).map(id=>({...person(id),time:per[id][i+1].time,splits:per[id][i+1].splits,days:per[id]})).sort((a,b)=>a.time-b.time));
  const need=[];course.days.forEach((d,i)=>{if(d.date<=today)need.push(i+1);});
  const fin=[],part=[];
  Object.keys(per).forEach(id=>{
    const rode=need.filter(k=>per[id][k]);
    if(need.length&&rode.length===need.length)fin.push({...person(id),time:rode.reduce((a,k)=>a+per[id][k].time,0),days:per[id]});
    else part.push({...person(id),days:per[id],rode:Object.keys(per[id]).map(Number).sort((a,b)=>a-b)});
  });
  fin.sort((a,b)=>a.time-b.time);
  return{n,today,need,per,dayBoards,fin,part,riders:Object.keys(per).length};
}
function useEventData(course,user){
  const [st,setSt]=useState(null);
  useEffect(()=>{let off=false;(async()=>{
    const{data}=await supabase.from('course_results').select('user_id,total_time_ms,splits,day_no').eq('course_id',course.id).not('day_no','is',null);
    const rows=data||[];const ids=[...new Set(rows.map(r=>r.user_id))];
    const who={};
    if(ids.length){const{data:p}=await supabase.from('profiles').select('id,display_name,avatar_url').in('id',ids);(p||[]).forEach(x=>{who[x.id]=x;});}
    if(!off)setSt({rows,who});
  })();return()=>{off=true;};},[course.id]);
  return st;
}
const evChip=(t,k)=>{const c=k==="g"?{bg:"#F0FDF4",fg:C.green}:k==="b"?{bg:"#EFF6FF",fg:C.blue}:{bg:C.surface,fg:C.muted};return <span style={{display:"inline-block",fontSize:10.5,fontWeight:700,borderRadius:999,padding:"3px 9px",background:c.bg,color:c.fg,whiteSpace:"nowrap"}}>{t}</span>;};
function EvRow({pos,r,sub,lead,dim}){
  return(
    <div style={{display:"flex",alignItems:"center",gap:12,padding:"11px 12px",background:r.name==="You"?"#F3F7FF":"#fff",borderRadius:10,marginBottom:6,border:`1px solid ${r.name==="You"?`${C.blue}55`:C.border}`,opacity:dim?0.6:1}}>
      <div style={{width:34,flexShrink:0}}>{pos?<PositionBadge pos={pos} size={30}/>:<div style={{textAlign:"center",color:C.mutedL,fontWeight:700}}>—</div>}</div>
      <div style={{flex:1,minWidth:0,display:"flex",alignItems:"center",gap:10}}>
        <Avatar size={32} url={r.avatar}/>
        <div style={{minWidth:0}}>
          <div style={{fontSize:13,fontWeight:r.name==="You"?700:500,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.name}</div>
          {sub&&<div style={{fontSize:11,color:C.muted,marginTop:1,fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{sub}</div>}
        </div>
      </div>
      <div style={{textAlign:"right"}}>
        <div style={{fontSize:15,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(r.time)}</div>
        {lead!=null&&lead>0&&<div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:3,marginTop:2}}><svg width="7" height="7" viewBox="0 0 10 10"><path d="M1 1 L9 1 L5 9 Z" fill={C.muted}/></svg><span style={{fontSize:10,color:C.muted,fontWeight:700}}>+{evGap(lead)}</span></div>}
      </div>
    </div>
  );
}
function EvPodium({list}){
  const col=(r,pos)=>{if(!r)return null;const ring=pos===1?"#C9A227":"#AEB2B8",size=pos===1?60:48,h=pos===1?118:pos===2?84:64;return(
    <div key={pos} style={{display:"flex",flexDirection:"column",alignItems:"center"}}>
      <div style={{borderRadius:"50%",border:`3px solid ${ring}`,marginBottom:8,lineHeight:0}}><Avatar size={size} url={r.avatar}/></div>
      <div style={{fontSize:14,fontWeight:r.name==="You"?700:500,color:C.text,maxWidth:100,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.name}</div>
      <div style={{fontSize:12,color:C.muted,margin:"2px 0 10px",fontVariantNumeric:"tabular-nums"}}>{formatTime(r.time)}</div>
      <div style={{width:100,height:h,background:pos===1?"#FFFBEB":C.surface,border:`1px solid ${pos===1?"#F3E3B0":C.border}`,borderBottom:"none",borderRadius:"12px 12px 0 0",display:"flex",alignItems:"center",justifyContent:"center"}}><PositionBadge pos={pos} size={pos===1?40:32}/></div>
    </div>
  );};
  return <div style={{display:"flex",justifyContent:"center",alignItems:"flex-end",gap:6,padding:"8px 2px 0",borderBottom:`1px solid ${C.border}`,marginBottom:12}}>{col(list[1],2)}{col(list[0],1)}{col(list[2],3)}</div>;
}
function EventPage({course,stages,user,onClose,onStart,onOpenStage,onEdit,onDelete}){
  const [tab,setTab]=useState("days");
  const [sub,setSub]=useState("overall");
  const [openD,setOpenD]=useState({});
  const [run,setRun]=useState(null);
  const data=useEventData(course,user);
  const days=course.days;
  const dst=days.map(d=>d.stageIds.map(id=>stages.find(s=>String(s.id)===String(id))).filter(Boolean));
  const cs=dst.flat();
  const ddist=dst.map(l=>l.reduce((a,s)=>a+stageLengthM(s),0));
  const dist=ddist.reduce((a,b)=>a+b,0);
  const isMine=course.created_by===user.id;
  const today=evToday();
  const R=data?evCalc(course,data.rows,data.who,user.id):null;
  const my=(R&&R.per[user.id])||{};
  const myDays=Object.keys(my).map(Number).sort((a,b)=>a-b);
  const myTotal=myDays.length?myDays.reduce((a,k)=>a+my[k].time,0):null;
  const mePos=R?R.fin.findIndex(r=>r.id===user.id):-1;
  const lead=R&&R.fin[0];
  const dstate=i=>my[i+1]?"done":days[i].date===today?"open":days[i].date>today?"soon":"closed";
  const openIdx=days.findIndex((d,i)=>d.date===today&&!my[i+1]);
  const doneTodayIdx=days.findIndex((d,i)=>d.date===today&&my[i+1]);
  const nextIdx=days.findIndex(d=>d.date>today);
  const startDay=i=>onStart({...course,name:`${course.name} · Day ${i+1}`,eventName:course.name,eventDays:days,stageIds:days[i].stageIds,days:null,mode:"race",day_no:i+1,feedStops:[],joinCode:null});
  const cell=(v,l,first)=><div style={{padding:"12px 8px",textAlign:"center",borderLeft:first?"none":"1px solid #EFEFEC"}}><div style={{fontSize:17,fontWeight:800,color:C.text,fontVariantNumeric:"tabular-nums"}}>{v}</div><div style={{fontSize:11,fontWeight:600,color:C.muted,marginTop:1}}>{l}</div></div>;
  const note=t=><div style={{fontSize:12,color:C.muted,textAlign:"center",margin:"6px 0 12px",lineHeight:1.45}}>{t}</div>;
  const btnStyle=on=>({width:"100%",background:on?"rgba(250,250,248,0.95)":C.surface,border:on?"1.5px solid #E2E2DE":"1.5px solid transparent",borderRadius:14,boxShadow:on?"0 2px 8px rgba(0,0,0,0.06)":"none",padding:"13px 16px",color:on?C.text:C.muted,fontSize:15,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:8});
  let foot,footSub="";
  if(openIdx>=0){foot={t:`Start Day ${openIdx+1}`,on:true,fn:()=>startDay(openIdx)};footSub=`Day ${openIdx+1} is open until midnight tonight`;}
  else if(doneTodayIdx>=0){foot={t:`Day ${doneTodayIdx+1} complete`,on:false};footSub=nextIdx>=0?`Day ${nextIdx+1} opens ${evDate(days[nextIdx].date)}`:"";}
  else if(nextIdx>=0){foot={t:`Day ${nextIdx+1} opens ${evDate(days[nextIdx].date)}`,on:false};footSub=R?`${R.riders} rider${R.riders===1?"":"s"} so far`:"";}
  else{foot={t:`Event complete${mePos>=0?` · P${mePos+1} overall`:""}`,on:false};}
  const dayCard=(d,i)=>{
    const s=dstate(i),done=s==="done",rank=done&&R?R.dayBoards[i].findIndex(x=>x.id===user.id)+1:0;
    const right=done?<><div style={{fontSize:15,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(my[i+1].time)}</div>{rank>0&&<div style={{marginTop:3}}>{evChip(`P${rank} ${d.date===today?"today":"that day"}`,"g")}</div>}</>
      :s==="open"?evChip("Open today","b"):s==="soon"?evChip("Opens "+evDate(d.date).split(" ")[0],"m"):evChip("Closed","m");
    const dn=<div style={{width:44,height:44,borderRadius:"50%",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",textAlign:"center",lineHeight:1.1,fontSize:9.5,fontWeight:800,letterSpacing:0.4,background:done?"#F0FDF4":s==="open"?"#EFF6FF":C.surface,color:done?C.green:s==="open"?C.blue:C.muted,border:`1.5px solid ${done?"#BBF7D0":s==="open"?`${C.blue}55`:C.border}`}}>{done?<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.green} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l5 5L19 7"/></svg>:<span>DAY<br/><span style={{fontSize:15}}>{i+1}</span></span>}</div>;
    const mySp=done?my[i+1].splits:[];
    return(
      <div key={i} style={{border:`1px solid ${C.border}`,borderRadius:14,marginBottom:10,overflow:"hidden",background:"#fff",boxShadow:"0 1px 4px rgba(0,0,0,0.05)"}}>
        <div className="tap" onClick={()=>setOpenD(o=>({...o,[i]:!o[i]}))} style={{display:"flex",alignItems:"center",gap:12,padding:12,cursor:"pointer"}}>
          {dn}
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:14.5,fontWeight:700,color:C.text}}>Day {i+1} · {evDate(d.date)}</div><div style={{fontSize:12,color:C.muted,marginTop:2}}>{dst[i].length} stages · {formatDist(ddist[i])}</div></div>
          <div style={{textAlign:"right",flexShrink:0}}>{right}</div>
          <div style={{transform:openD[i]?"rotate(90deg)":"none",transition:"transform .15s",display:"flex"}}><Icon.ChevronRight size={16} color={C.mutedL}/></div>
        </div>
        {openD[i]&&<div style={{padding:"0 12px 12px",borderTop:`1px solid ${C.border}`}}>
          {dst[i].map((st,j)=>{const sp=mySp.find(x=>String(x.stage_id)===String(st.id));return(
            <div key={st.id}>
              {j>0&&<div style={{fontSize:11.5,color:C.muted,padding:"7px 0 7px 38px"}}>Ride to Stage {j+1} · {formatDist(haversine(dst[i][j-1].finish,st.start))}</div>}
              <div className="tap" onClick={()=>onOpenStage(st)} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 10px",marginTop:j===0?10:0,background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,cursor:"pointer"}}>
                <div style={{width:26,height:26,borderRadius:"50%",background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",boxShadow:"0 1px 4px rgba(0,0,0,0.06)",color:C.blue,fontSize:12,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{j+1}</div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{display:"flex",alignItems:"center",gap:7}}><svg width="10" height="13" viewBox="0 0 18 24" style={{flexShrink:0}}><path d="M9 1L17 12 9 23 1 12z" fill={courseDiffColor(st)}/></svg><div style={{fontSize:13.5,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{st.name}</div></div>
                  <div style={{fontSize:11.5,color:C.muted,marginTop:3}}>{formatDist(stageLengthM(st))}</div>
                </div>
                {sp&&<div style={{fontSize:14,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(sp.time_ms)}</div>}
              </div>
            </div>);})}
        </div>}
      </div>
    );
  };
  const standings=()=>{
    if(!R)return note("Loading…");
    const isO=sub==="overall",k=isO?0:parseInt(sub.slice(1),10);
    const list=isO?R.fin:R.dayBoards[k-1];
    const opts=[{val:"overall",label:"Overall"},...days.map((_,i)=>({val:"d"+(i+1),label:"Day "+(i+1)}))];
    const partLabel=(()=>{const sets=[...new Set(R.part.map(r=>r.rode.join(",")))];return sets.length===1&&R.part[0]&&R.part[0].rode.length===1?`Rode Day ${R.part[0].rode[0]} only`:"Rode some days only";})();
    return(<>
      <div style={{marginBottom:12}}><LbSeg full value={sub} onChange={setSub} options={opts}/></div>
      {!list.length?note(isO?"No overall times yet":`Day ${k} results appear as riders finish it`):<>
        <EvPodium list={list}/>
        {list.map((r,i)=><EvRow key={r.id} pos={i+1} r={r} lead={i>0?r.time-list[0].time:null} sub={isO&&days.length>1?days.map((_,j)=>r.days[j+1]?`D${j+1} ${formatTime(r.days[j+1].time)}`:null).filter(Boolean).join("  ·  "):null}/>)}
      </>}
      {isO&&R.part.length>0&&<>
        <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",margin:"16px 0 8px"}}>{partLabel}</div>
        {R.part.map(r=><EvRow key={r.id} pos={null} dim r={{...r,time:r.days[r.rode[0]].time}} sub={r.rode.map(j=>`D${j} ${formatTime(r.days[j].time)}`).join("  ·  ")}/>)}
      </>}
      {isO&&note("Overall is every stage time added together. Riders only rank overall once they have ridden every day that has opened.")}
    </>);
  };
  return(
    <div style={{position:"fixed",inset:0,background:"#fff",zIndex:44,display:"flex",flexDirection:"column"}}>
      <div style={{padding:"calc(env(safe-area-inset-top,0px) + 16px) 16px 12px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onClose} style={{background:"none",border:"none",padding:0,color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:17,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{course.name}</div>
          <div style={{fontSize:12,color:C.muted}}>Event · {days.length} days · {cs.length} stages · {formatDist(dist)}</div>
        </div>
        {isMine&&<button className="tap" onClick={()=>onEdit(course)} style={{background:"#F2F2F0",border:"none",borderRadius:999,padding:"6px 12px",fontSize:13,fontWeight:600,color:C.text,flexShrink:0}}>Edit</button>}
      </div>
      <div style={{flex:1,overflowY:"auto"}}>
        <div style={{margin:"14px 16px 0"}}><CourseStagesMap courseStages={cs} height={220}/></div>
        <div style={{margin:"14px 16px 0",border:`1px solid ${C.border}`,borderRadius:16,display:"grid",gridTemplateColumns:"repeat(3,1fr)"}}>
          {cell(myTotal!=null?formatTime(myTotal):"—","Your total",true)}
          {cell(mePos>=0?`P${mePos+1}`:"—",R?`of ${R.riders} rider${R.riders===1?"":"s"}`:"riders")}
          {cell(`${myDays.length} of ${days.length}`,"Days ridden")}
        </div>
        {lead&&<div style={{margin:"10px 16px 0",display:"flex",alignItems:"center",gap:10,background:"#FFFBEB",border:"1px solid #F5E3A3",borderRadius:14,padding:"10px 12px"}}>
          <GoldCrown size={18}/>
          <div style={{flex:1,minWidth:0,fontSize:13,color:"#92400E"}}>Leading <b style={{fontWeight:800}}>{lead.name==="You"?"you":lead.name}</b> · <span style={{fontVariantNumeric:"tabular-nums"}}>{formatTime(lead.time)}</span></div>
          {mePos>0&&<H2hPill d={R.fin[mePos].time-lead.time}/>}
        </div>}
        <div style={{position:"sticky",top:0,zIndex:4,background:"#fff",padding:"16px 14px 10px"}}>
          <LbSeg full value={tab} onChange={setTab} options={[{val:"days",label:"Days"},{val:"lb",label:"Standings"},{val:"runs",label:"Your results"}]}/>
        </div>
        <div style={{padding:"0 14px 8px"}}>
          {tab==="days"&&<>
            {days.map(dayCard)}
            {note("Ride each day on its date, stages in order, like a Race. Each day has its own result, and your overall time is every stage time added together.")}
          </>}
          {tab==="lb"&&standings()}
          {tab==="runs"&&(!R?note("Loading…"):!myDays.length?note("You haven't ridden this event yet"):<>
            {myDays.map(k=>{const rank=R.dayBoards[k-1].findIndex(x=>x.id===user.id)+1;return(
              <div key={k} className="tap" onClick={()=>setRun({course_id:course.id,course_name:`${course.name} · Day ${k}`,total_time_ms:my[k].time,splits:my[k].splits,mode:"race",finished_at:null})} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 12px",background:"#fff",borderRadius:10,marginBottom:6,border:`1px solid ${C.border}`,cursor:"pointer"}}>
                <div style={{width:38,height:38,borderRadius:"50%",background:"#F0FDF4",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.green} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l5 5L19 7"/></svg></div>
                <div style={{flex:1,minWidth:0}}><div style={{fontSize:13.5,fontWeight:600,color:C.text}}>Day {k} · {evDate(days[k-1].date)}</div><div style={{fontSize:11.5,color:C.muted,marginTop:2}}>{dst[k-1].length} stages</div></div>
                <div style={{textAlign:"right",flexShrink:0}}><div style={{fontSize:15,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(my[k].time)}</div>{rank>0&&<div style={{marginTop:3}}>{evChip(`P${rank} that day`,"g")}</div>}</div>
                <Icon.ChevronRight size={16} color={C.mutedL}/>
              </div>);})}
            {note("Tap a day to see every stage split")}
          </>)}
        </div>
        {isMine&&<button className="tap" onClick={()=>onDelete(course.id)} style={{display:"block",margin:"14px auto 8px",background:"none",border:"none",color:C.red,fontSize:13,fontWeight:600}}>Delete event</button>}
        <div style={{height:16}}/>
      </div>
      <div style={{padding:"12px 16px calc(env(safe-area-inset-bottom,0px) + 16px)",borderTop:`1px solid ${C.border}`,background:"#fff",flexShrink:0}}>
        <button className="tap" disabled={!foot.on} onClick={foot.fn} style={btnStyle(foot.on)}>{foot.on&&<Icon.Flag size={16} color={C.blue}/>}{foot.t}</button>
        {footSub&&<div style={{textAlign:"center",fontSize:11.5,color:C.muted,marginTop:8}}>{footSub}</div>}
      </div>
      {run&&<CourseRunScreen run={run} stages={stages} onClose={()=>setRun(null)}/>}
    </div>
  );
}
// After each day of an event: day time, positions, overall after this day, what's next.
function EventDayComplete({course,courseStages,splits,user,onDone}){
  const dn=course.day_no,days=course.eventDays||[];
  const myTotal=splits.reduce((a,s)=>a+s.time,0);
  const [d,setD]=useState(null);
  const [copied,setCopied]=useState(false);
  useEffect(()=>{let off=false;(async()=>{
    const{data}=await supabase.from('course_results').select('user_id,total_time_ms,splits,day_no').eq('course_id',course.id).not('day_no','is',null);
    const rows=[...(data||[])];
    if(!rows.some(r=>r.user_id===user.id&&r.day_no===dn&&r.total_time_ms===myTotal))rows.push({user_id:user.id,total_time_ms:myTotal,day_no:dn,splits:splits.map(s=>({stage_id:s.stageId,time_ms:s.time}))}); // this run, even if it hasn't uploaded yet
    const ids=[...new Set(rows.map(r=>r.user_id))];const who={};
    if(ids.length){const{data:p}=await supabase.from('profiles').select('id,display_name,avatar_url').in('id',ids);(p||[]).forEach(x=>{who[x.id]=x;});}
    if(!off)setD({rows,who});
  })();return()=>{off=true;};},[]);
  const R=d&&days.length?evCalc({days},d.rows,d.who,user.id):null;
  const board=R?R.dayBoards[dn-1]:[];
  const dayPos=R?board.findIndex(x=>x.id===user.id)+1:0;
  const ovPos=R?R.fin.findIndex(x=>x.id===user.id)+1:0;
  const lead=R&&R.fin[0];
  const dist=courseStages.reduce((a,s)=>a+stageLengthM(s),0);
  const next=days[dn]; // the following day, if there is one
  const stagePos=st=>{const t=board.map(b=>{const x=b.splits.find(y=>String(y.stage_id)===String(st.id));return x?{id:b.id,t:x.time_ms}:null;}).filter(Boolean).sort((a,b)=>a.t-b.t);return t.findIndex(x=>x.id===user.id)+1;};
  const cell=(v,l,first)=><div style={{padding:"12px 8px",textAlign:"center",borderLeft:first?"none":"1px solid #EFEFEC"}}><div style={{fontSize:17,fontWeight:800,color:C.text,fontVariantNumeric:"tabular-nums"}}>{v}</div><div style={{fontSize:11,fontWeight:600,color:C.muted,marginTop:1}}>{l}</div></div>;
  const lab=t=><div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",margin:"18px 0 10px"}}>{t}</div>;
  const share=async()=>{
    const text=`Day ${dn} of ${course.eventName||"my event"} on Rivl: ${formatTime(myTotal)}${dayPos?` · P${dayPos} today`:""}${ovPos?` · P${ovPos} overall`:""}`;
    if(navigator.share){try{await navigator.share({title:course.eventName||"Rivl",text});return;}catch(e){if(e&&e.name==="AbortError")return;}}
    try{await navigator.clipboard.writeText(text);}catch(e){}setCopied(true);setTimeout(()=>setCopied(false),1800);
  };
  const top=R?R.fin.slice(0,4):[];const meIn=top.some(x=>x.name==="You");
  return(
    <div style={{position:"fixed",inset:0,background:"#fff",zIndex:100,display:"flex",flexDirection:"column"}}>
      <div style={{padding:"calc(env(safe-area-inset-top,0px) + 16px) 16px 12px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onDone} style={{background:"none",border:"none",padding:0,color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:17,fontWeight:700,color:C.text}}>Day {dn} complete</div>
          <div style={{fontSize:12,color:C.muted,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{course.eventName}{days[dn-1]?` · ${evDate(days[dn-1].date)}`:""}</div>
        </div>
      </div>
      <div style={{flex:1,overflowY:"auto"}}>
        <div style={{textAlign:"center",padding:"22px 16px 16px"}}>
          <div style={{fontSize:12,fontWeight:700,color:C.green,letterSpacing:0.4}}>✓ Day {dn} time</div>
          <div style={{fontSize:44,fontWeight:800,color:C.text,fontVariantNumeric:"tabular-nums",margin:"4px 0 10px"}}>{formatTime(myTotal)}</div>
          <div style={{display:"flex",gap:6,justifyContent:"center"}}>{dayPos>0&&evChip(`P${dayPos} today`,"g")}{ovPos>0&&evChip(`P${ovPos} overall`,"b")}</div>
        </div>
        <div style={{margin:"0 16px",border:`1px solid ${C.border}`,borderRadius:16,display:"grid",gridTemplateColumns:"repeat(3,1fr)"}}>
          {cell(ovPos>0?`P${ovPos}`:"—","Overall",true)}
          {cell(!lead||!ovPos?"—":ovPos===1?"Leading":"+"+evGap(R.fin[ovPos-1].time-lead.time),ovPos===1?"Overall":"Behind leader")}
          {cell(formatDist(dist),"Distance")}
        </div>
        <div style={{padding:"0 14px"}}>
          {lab("Your stages")}
          {courseStages.map((st,i)=>{const sp=splits[i];const p=R?stagePos(st):0;return(
            <div key={st.id} style={{display:"flex",alignItems:"center",gap:12,padding:"10px 12px",background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,marginBottom:6}}>
              <div style={{width:26,height:26,borderRadius:"50%",background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",boxShadow:"0 1px 4px rgba(0,0,0,0.06)",color:C.blue,fontSize:12,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{i+1}</div>
              <div style={{flex:1,minWidth:0,display:"flex",alignItems:"center",gap:7}}><svg width="10" height="13" viewBox="0 0 18 24" style={{flexShrink:0}}><path d="M9 1L17 12 9 23 1 12z" fill={courseDiffColor(st)}/></svg><div style={{fontSize:13.5,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{st.name}</div></div>
              <div style={{textAlign:"right"}}><div style={{fontSize:14.5,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{sp?formatTime(sp.time):"—"}</div>{p>0&&<div style={{marginTop:2}}>{evChip(`P${p}`,"m")}</div>}</div>
            </div>);})}
          {lab(`Overall after Day ${dn}`)}
          {!R?<div style={{fontSize:12,color:C.muted,textAlign:"center"}}>Loading…</div>:<>
            {top.map((r,i)=><EvRow key={r.id} pos={i+1} r={r} lead={i>0?r.time-top[0].time:null}/>)}
            {!meIn&&ovPos>0&&<EvRow pos={ovPos} r={R.fin[ovPos-1]} lead={R.fin[ovPos-1].time-top[0].time}/>}
            <div style={{fontSize:12,color:C.muted,textAlign:"center",margin:"6px 0 4px"}}>Day times and overall update as more riders finish</div>
          </>}
          {next&&<div style={{display:"flex",alignItems:"center",gap:12,margin:"16px 0 0",padding:12,borderRadius:14,background:"#EFF6FF",border:`1px solid ${C.blue}33`}}>
            <div style={{width:44,height:44,borderRadius:"50%",background:"#fff",border:`1.5px solid ${C.blue}55`,color:C.blue,display:"flex",alignItems:"center",justifyContent:"center",textAlign:"center",lineHeight:1.1,fontSize:9.5,fontWeight:800,flexShrink:0}}><span>DAY<br/><span style={{fontSize:15}}>{dn+1}</span></span></div>
            <div style={{flex:1}}><div style={{fontSize:14.5,fontWeight:700,color:C.text}}>Day {dn+1} · {evDate(next.date)}</div><div style={{fontSize:12,color:C.muted,marginTop:2}}>{(next.stageIds||[]).length} stages · opens at midnight</div></div>
          </div>}
          <div style={{height:20}}/>
        </div>
      </div>
      <div style={{padding:"12px 16px calc(env(safe-area-inset-bottom,0px) + 16px)",borderTop:`1px solid ${C.border}`,background:"#fff",flexShrink:0}}>
        <button className="tap" onClick={share} style={{width:"100%",background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,boxShadow:"0 2px 8px rgba(0,0,0,0.06)",padding:"13px 16px",color:C.text,fontSize:15,fontWeight:700}}>{copied?"Copied":`Share Day ${dn}`}</button>
      </div>
    </div>
  );
}

function CoursePage({course,stages,user,onClose,onStart,onOpenStage,onEdit,onDelete}){
  const [tab,setTab]=useState("stages");
  const [d,setD]=useState(null);
  const [run,setRun]=useState(null);
  const cs=course.stageIds.map(id=>stages.find(s=>String(s.id)===String(id))).filter(Boolean);
  const dist=cs.reduce((a,s)=>a+stageLengthM(s),0);
  const modeInfo={practice:{Ic:Icon.Flag,label:"Practice"},race:{Ic:Icon.Flag,label:"Race"},mashup:{Ic:Icon.Lightning,label:"Mashup"}}[course.mode||"race"];
  const isMine=course.created_by===user.id;
  useEffect(()=>{
    let off=false;
    (async()=>{
      const [r1,r2]=await Promise.all([
        supabase.from('course_results').select('id,user_id,total_time_ms,splits,mode,completed_at').eq('course_id',course.id),
        cs.length?supabase.from('stage_times').select('stage_id,user_id,time_ms').in('stage_id',cs.map(s=>s.id)):Promise.resolve({data:[]})
      ]);
      const rs=r1.data||[],ts=r2.data||[];
      const best={};rs.forEach(r=>{if(best[r.user_id]==null||r.total_time_ms<best[r.user_id])best[r.user_id]=r.total_time_ms;});
      const srec={};ts.forEach(t=>{const k=String(t.stage_id);if(!srec[k]||t.time_ms<srec[k].time)srec[k]={time:t.time_ms,uid:t.user_id};});
      const ids=[...new Set([...Object.keys(best),...Object.values(srec).map(x=>x.uid)])];
      let profs=[];
      if(ids.length){const{data}=await supabase.from('profiles').select('id,display_name,avatar_url').in('id',ids);profs=data||[];}
      const who={};profs.forEach(p=>{who[p.id]=p;});
      const nm=id=>id===user.id?"You":((who[id]&&who[id].display_name)||"Rider");
      const board=Object.keys(best).map(id=>({id,name:nm(id),avatar:who[id]?.avatar_url||null,time:best[id]})).sort((a,b)=>a.time-b.time);
      const my=rs.filter(r=>r.user_id===user.id).sort((a,b)=>new Date(a.completed_at)-new Date(b.completed_at));
      let prev=null;
      const runs=my.map(r=>{const o={...r,pb:prev!=null&&r.total_time_ms<prev?r.total_time_ms-prev:null};if(prev==null||r.total_time_ms<prev)prev=r.total_time_ms;return o;}).reverse();
      if(!off)setD({board,srec,runs});
    })();
    return()=>{off=true;};
  },[course.id]);
  const me=d?d.board.findIndex(r=>r.id===user.id):-1;
  const n=d?d.board.length:0;
  const myBest=me>=0?d.board[me].time:null;
  const rec=d&&d.board[0];
  const cell=(v,l,first)=><div style={{padding:"12px 8px",textAlign:"center",borderLeft:first?"none":"1px solid #EFEFEC"}}><div style={{fontSize:17,fontWeight:800,color:C.text,fontVariantNumeric:"tabular-nums"}}>{v}</div><div style={{fontSize:11,fontWeight:600,color:C.muted,marginTop:1}}>{l}</div></div>;
  const crownChip=<span style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:10.5,fontWeight:700,color:"#92400E",background:"#FFFBEB",border:"1px solid #F5E3A3",borderRadius:999,padding:"2px 7px",marginTop:3}}><GoldCrown size={11}/>Record</span>;
  const row=(key,left,body,right,isMe)=>(
    <div key={key} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 12px",background:isMe?C.orangeL:"white",borderRadius:10,marginBottom:6,border:`1px solid ${isMe?C.orange:C.border}`}}>
      <div style={{width:34,flexShrink:0}}>{left}</div>
      <div style={{flex:1,minWidth:0}}>{body}</div>
      <div style={{textAlign:"right"}}>{right}</div>
    </div>
  );
  const podCol=(r,pos)=>{if(!r)return null;const ring=pos===1?"#C9A227":"#AEB2B8",size=pos===1?60:48,h=pos===1?118:pos===2?84:64;return(
    <div key={pos} style={{display:"flex",flexDirection:"column",alignItems:"center"}}>
      <div style={{borderRadius:"50%",border:`3px solid ${ring}`,marginBottom:8,lineHeight:0}}><Avatar size={size} url={r.avatar}/></div>
      <div style={{fontSize:14,fontWeight:r.id===user.id?700:500,color:C.text,maxWidth:100,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.name}</div>
      <div style={{fontSize:12,color:C.muted,margin:"2px 0 10px",fontVariantNumeric:"tabular-nums"}}>{formatTime(r.time)}</div>
      <div style={{width:100,height:h,background:pos===1?"#FFFBEB":C.surface,border:`1px solid ${pos===1?"#F3E3B0":C.border}`,borderBottom:"none",borderRadius:"12px 12px 0 0",display:"flex",alignItems:"center",justifyContent:"center"}}><PositionBadge pos={pos} size={pos===1?40:32}/></div>
    </div>
  );};
  const note=t=><div style={{fontSize:12,color:C.muted,textAlign:"center",margin:"6px 0 12px"}}>{t}</div>;
  return(
    <div style={{position:"fixed",inset:0,background:"#fff",zIndex:44,display:"flex",flexDirection:"column"}}>
      <div style={{padding:"calc(env(safe-area-inset-top,0px) + 16px) 16px 12px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onClose} style={{background:"none",border:"none",padding:0,color:C.blue,fontSize:14,fontWeight:600}}>← Back</button>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:17,fontWeight:700,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{course.name}</div>
          <div style={{fontSize:12,color:C.muted}}>{modeInfo.label} · {cs.length} stages · {formatDist(dist)}</div>
        </div>
        {isMine&&<button className="tap" onClick={()=>onEdit(course)} style={{background:"#F2F2F0",border:"none",borderRadius:999,padding:"6px 12px",fontSize:13,fontWeight:600,color:C.text,display:"inline-flex",alignItems:"center",gap:5,flexShrink:0}}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke={C.text} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>Edit</button>}
      </div>
      <div style={{flex:1,overflowY:"auto"}}>
        <div style={{margin:"14px 16px 0"}}><CourseStagesMap courseStages={cs} height={220}/></div>
        <div style={{margin:"14px 16px 0",border:`1px solid ${C.border}`,borderRadius:16,display:"grid",gridTemplateColumns:"repeat(3,1fr)"}}>
          {cell(myBest!=null?formatTime(myBest):"—","Your best",true)}
          {cell(me>=0?`P${me+1}`:"—",me>=0?`of ${n} rider${n===1?"":"s"}`:`${n} rider${n===1?"":"s"}`)}
          {cell(d?d.runs.length:"—","Your races")}
        </div>
        {rec&&<div style={{margin:"10px 16px 0",display:"flex",alignItems:"center",gap:10,background:"#FFFBEB",border:"1px solid #F5E3A3",borderRadius:14,padding:"10px 12px"}}>
          <GoldCrown size={18}/>
          <div style={{flex:1,minWidth:0,fontSize:13,color:"#92400E"}}>Course record <b style={{fontWeight:800,fontVariantNumeric:"tabular-nums"}}>{formatTime(rec.time)}</b> · {rec.id===user.id?"that's you":rec.name}</div>
          {myBest!=null&&rec.id!==user.id&&<H2hPill d={myBest-rec.time}/>}
        </div>}
        <div style={{position:"sticky",top:0,zIndex:4,background:"#fff",padding:"16px 14px 10px"}}>
          <LbSeg full value={tab} onChange={setTab} options={[{val:"stages",label:"Stages"},{val:"lb",label:"Leaderboard"},{val:"runs",label:"Your races"}]}/>
        </div>
        <div style={{padding:"0 14px 8px"}}>
          {tab==="stages"&&<>
            {cs.map((s,i)=>{const r=d&&d.srec[String(s.id)];const stops=i>0?(course.feedStops||[]).filter(f=>feedStopLeg(f,cs)===i):[];return(
              <div key={s.id}>
                {i>0&&<div style={{display:"flex",gap:12,padding:"0 12px"}}>
                  <div style={{width:24,display:"flex",justifyContent:"center",flexShrink:0}}><div style={{borderLeft:"2px dashed #C4C4C4",minHeight:"100%"}}/></div>
                  <div style={{flex:1,minWidth:0,padding:"8px 0",fontSize:11.5,color:C.muted,display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                    <span>Ride to Stage {i+1} · {formatDist(haversine(cs[i-1].finish,s.start))}</span>
                    {stops.map((f,j)=><span key={j} style={{display:"inline-flex",alignItems:"center",gap:5,background:"#FFF8E7",border:"1px solid #FDE7B0",color:"#9A6B00",borderRadius:8,padding:"3px 8px",fontSize:11,fontWeight:600}}><GEL_ICON size={12} color="#9A6B00"/>Feed stop · {f.name}</span>)}
                  </div>
                </div>}
                <div className="tap" onClick={()=>onOpenStage(s)} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 12px",background:"#fff",borderRadius:10,border:`1px solid ${C.border}`,cursor:"pointer"}}>
                  <div style={{width:26,height:26,borderRadius:"50%",background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",boxShadow:"0 1px 4px rgba(0,0,0,0.06)",color:s.time?C.blue:C.mutedL,fontSize:12,fontWeight:800,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>{i+1}</div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{display:"flex",alignItems:"center",gap:7}}><svg width="10" height="13" viewBox="0 0 18 24" style={{flexShrink:0}}><path d="M9 1L17 12 9 23 1 12z" fill={courseDiffColor(s)}/></svg><div style={{fontSize:13.5,fontWeight:600,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{s.name}</div></div>
                    <div style={{fontSize:11.5,color:C.muted,marginTop:3}}>{formatDist(stageLengthM(s))}{r&&!s.cr?` · Record ${formatTime(r.time)}`:""}</div>
                  </div>
                  <div style={{textAlign:"right",flexShrink:0}}>
                    {s.time?<div style={{fontSize:15,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(s.time)}</div>:<div style={{fontSize:13,color:C.mutedL}}>—</div>}
                    {s.cr?crownChip:s.time?<div style={{fontSize:10.5,fontWeight:600,color:C.mutedL,marginTop:2}}>Your best</div>:null}
                  </div>
                  <Icon.ChevronRight size={16} color={C.mutedL}/>
                </div>
              </div>);})}
            {note(cs.length>1?"Tap a stage to open it · ride distances are straight-line":"Tap a stage to open it")}
          </>}
          {tab==="lb"&&(!d?note("Loading…"):!n?note("No one has raced this course yet"):<>
            <div style={{display:"flex",justifyContent:"center",alignItems:"flex-end",gap:6,padding:"8px 2px 0",borderBottom:`1px solid ${C.border}`,marginBottom:12}}>
              {podCol(d.board[1],2)}{podCol(d.board[0],1)}{podCol(d.board[2],3)}
            </div>
            {d.board.map((r,i)=>row(r.id,<PositionBadge pos={i+1} size={30}/>,
              <div style={{display:"flex",alignItems:"center",gap:10}}><Avatar size={32} url={r.avatar}/><div style={{fontSize:13,fontWeight:r.id===user.id?700:500,color:C.text,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{r.name}</div></div>,
              <><div style={{fontSize:15,fontWeight:700,color:r.id===user.id?C.orange:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(r.time)}</div>{i>0&&<div style={{display:"flex",alignItems:"center",justifyContent:"flex-end",gap:3,marginTop:2}}><svg width="7" height="7" viewBox="0 0 10 10"><path d="M1 1 L9 1 L5 9 Z" fill={C.muted}/></svg><span style={{fontSize:10,color:C.muted,fontWeight:700}}>+{((r.time-d.board[0].time)/1000).toFixed(2)}</span></div>}</>,
              r.id===user.id))}
            {note("Best full race from each rider on this course")}
          </>)}
          {tab==="runs"&&(!d?note("Loading…"):!d.runs.length?note("You haven't raced this course yet"):<>
            {d.runs.map(r=>{const isRec=rec&&rec.id===user.id&&r.total_time_ms===rec.time;const ns=Array.isArray(r.splits)?r.splits.length:cs.length;return(
              <div key={r.id} className="tap" onClick={()=>setRun({course_id:course.id,course_name:course.name,total_time_ms:r.total_time_ms,splits:r.splits||null,record:isRec,mode:r.mode,finished_at:r.completed_at,pb_delta_ms:r.pb})} style={{display:"flex",alignItems:"center",gap:12,padding:"11px 12px",background:"#fff",borderRadius:10,marginBottom:6,border:`1px solid ${C.border}`,cursor:"pointer"}}>
                <div style={{width:38,height:38,borderRadius:10,background:C.surface,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><modeInfo.Ic size={16} color={isRec||r.pb!=null?C.blue:C.mutedL}/></div>
                <div style={{flex:1,minWidth:0}}>
                  <div style={{fontSize:13.5,fontWeight:600,color:C.text}}>{r.completed_at?new Date(r.completed_at).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}):"Race"}</div>
                  <div style={{fontSize:11.5,color:C.muted,marginTop:2}}>{({race:"Race",mashup:"Mashup",practice:"Practice"})[r.mode||course.mode||"race"]||"Race"} · {ns} stages</div>
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <div style={{fontSize:15,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>{formatTime(r.total_time_ms)}</div>
                  {isRec?crownChip:r.pb!=null?<div style={{marginTop:4}}><H2hPill d={r.pb}/></div>:null}
                </div>
                <Icon.ChevronRight size={16} color={C.mutedL}/>
              </div>);})}
            {note("Tap a race to see every stage split")}
          </>)}
        </div>
        {isMine&&<button className="tap" onClick={()=>onDelete(course.id)} style={{display:"block",margin:"14px auto 8px",background:"none",border:"none",color:C.red,fontSize:13,fontWeight:600}}>Delete course</button>}
        <div style={{height:16}}/>
      </div>
      <div style={{padding:"12px 16px calc(env(safe-area-inset-bottom,0px) + 16px)",borderTop:`1px solid ${C.border}`,background:"#fff",flexShrink:0}}>
        <button className="tap" onClick={()=>onStart(course)} style={{width:"100%",background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,boxShadow:"0 2px 8px rgba(0,0,0,0.06)",padding:"13px 16px",color:C.text,fontSize:15,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
          <modeInfo.Ic size={16} color={C.blue}/>Start {modeInfo.label}
        </button>
      </div>
      {run&&<CourseRunScreen run={run} stages={stages} onClose={()=>setRun(null)}/>}
    </div>
  );
}
function CourseCardOld({course,stages,userId,onStart,onDelete,onEdit,startOpen}){
  const [open,setOpen]=useState(!!startOpen);
  const courseStages=course.stageIds.map(id=>stages.find(s=>s.id===id)).filter(Boolean);
  const totalDist=courseStages.reduce((a,s)=>a+haversine(s.start,s.finish),0);
  const modeInfo={practice:{color:C.green,Ic:Icon.Flag,label:"Practice"},race:{color:C.blue,Ic:Icon.Flag,label:"Race"},mashup:{color:C.blue,Ic:Icon.Lightning,label:"Mashup"}}[course.mode||"race"];
  return(
    <div style={{background:"white",border:`1px solid ${C.border}`,borderRadius:16,padding:"16px",marginBottom:12,boxShadow:"0 1px 4px rgba(0,0,0,0.06)"}}>
      <div onClick={()=>setOpen(o=>!o)} style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10,cursor:"pointer"}}>
        <div>
          <div style={{fontSize:16,fontWeight:700,color:C.text,marginBottom:4}}>{course.name}</div>
          <div style={{display:"flex",alignItems:"center",gap:6}}>
            <div style={{fontSize:12,color:C.muted}}>{course.stageIds.length} stages · {formatDist(totalDist)}</div>
             <div style={{fontSize:11,fontWeight:600,color:modeInfo.color,background:`${modeInfo.color}15`,borderRadius:6,padding:"2px 7px",display:"flex",alignItems:"center",gap:4}}><modeInfo.Ic size={11} color={modeInfo.color}/>{modeInfo.label}</div>
          </div>
        </div>
       <div style={{display:"flex",alignItems:"center"}}><div style={{width:40,height:40,borderRadius:10,background:`${modeInfo.color}15`,display:"flex",alignItems:"center",justifyContent:"center"}}><modeInfo.Ic size={18} color={modeInfo.color}/></div>{onEdit&&course.created_by===userId&&<button className="tap" onClick={e=>{e.stopPropagation();onEdit(course);}} style={{background:"none",border:"none",padding:"4px 0 4px 10px",color:C.blue,fontSize:13,fontWeight:600}}>Edit</button>}{onDelete&&course.created_by===userId&&<button className="tap" onClick={e=>{e.stopPropagation();onDelete(course.id);}} style={{background:"none",border:"none",padding:"4px 0 4px 8px",color:C.red,fontSize:15,fontWeight:600}}>✕</button>}</div>
      </div>
      <div style={{display:open?"flex":"none",gap:6,flexWrap:"wrap",marginBottom:14}}>
        {courseStages.map((stage,i)=>(
          <div key={stage.id} style={{display:"flex",alignItems:"center",gap:5,background:C.surface,borderRadius:8,padding:"5px 10px",border:`1px solid ${C.border}`}}>
            <div style={{width:18,height:18,borderRadius:"50%",background:stage.time?C.green:C.mutedL,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:700,color:"white"}}>{i+1}</div>
            <div style={{fontSize:12,color:C.text,fontWeight:500}}>{stage.name}</div>
            {stage.time&&<div style={{fontSize:10,color:modeInfo.color,fontWeight:600}}>{formatTime(stage.time)}</div>}
          </div>
        ))}
      </div>
            <button className="tap" onClick={()=>onStart(course)} style={{width:"100%",background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,boxShadow:"0 2px 8px rgba(0,0,0,0.06)",padding:"12px 16px",color:C.text,fontSize:14,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",gap:8}}>
               <modeInfo.Ic size={16} color={C.blue}/>Start {modeInfo.label}
      </button>
      <button className="tap" onClick={()=>setOpen(o=>!o)} aria-label={open?"Hide stages":"Show stages"} style={{display:"flex",alignItems:"center",justifyContent:"center",width:"100%",background:"none",border:"none",padding:"10px 0 0"}}>{open?<Icon.ChevronUp size={20} color={C.mutedL}/>:<Icon.ChevronDown size={20} color={C.mutedL}/>}</button>
    </div>
  );
}

// ── Lobby Sheet ───────────────────────────────────────────────────────────────
function LobbySheet({onClose}){
  const [code]=useState(()=>Math.random().toString(36).substring(2,8).toUpperCase());
  const [tab,setTab]=useState("create");
  const [joinCode,setJoinCode]=useState("");
  const [riders,setRiders]=useState([{name:"You",status:"ready",time:null}]);
  return(
    <div style={{padding:"0 16px 40px"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"4px 0 16px"}}>
        <div style={{fontSize:17,fontWeight:700,color:C.text}}>Session Lobby</div>
        <button className="tap" onClick={onClose} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,padding:"6px 14px",color:C.text,fontSize:13}}>Done</button>
      </div>
      <div style={{display:"flex",background:C.surface,borderRadius:10,padding:3,marginBottom:20,gap:3}}>
        {["create","join"].map(t=><button key={t} className="tap" onClick={()=>setTab(t)} style={{flex:1,padding:"9px",borderRadius:8,background:tab===t?"#fff":"none",border:"none",color:tab===t?C.text:C.muted,fontSize:14,fontWeight:tab===t?600:400,boxShadow:tab===t?"0 1px 4px rgba(0,0,0,0.08)":"none"}}>{t==="create"?"Create":"Join"}</button>)}
      </div>
      {tab==="create"&&<div>
        <div style={{textAlign:"center",marginBottom:20}}>
          <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:1,marginBottom:10}}>SESSION CODE</div>
          <div style={{fontSize:44,fontWeight:800,color:C.orange,letterSpacing:10,background:C.orangeL,borderRadius:14,padding:"16px 24px",display:"inline-block"}}>{code}</div>
          <div style={{fontSize:13,color:C.muted,marginTop:10}}>Share with your mates</div>
        </div>
        {riders.map((r,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 12px",background:C.surface,borderRadius:10,marginBottom:6,border:`1px solid ${C.border}`}}><div style={{width:8,height:8,borderRadius:"50%",background:r.status==="ready"?C.green:C.orange}}/><div style={{flex:1,fontSize:14,fontWeight:500,color:C.text}}>{r.name}</div><div style={{fontSize:13,color:r.time?C.orange:C.muted,fontWeight:r.time?700:400}}>{r.time?formatTime(r.time):"waiting…"}</div></div>)}
        <button className="tap" onClick={()=>setRiders(r=>[...r,{name:`Rider ${r.length+1}`,status:"done",time:Math.floor(Math.random()*120000+60000)}])} style={{width:"100%",marginTop:6,background:"none",border:`1px dashed ${C.border}`,borderRadius:10,padding:"11px",color:C.muted,fontSize:13}}>+ Simulate rider joining</button>
      </div>}
      {tab==="join"&&<div>
        <div style={{fontSize:13,color:C.muted,marginBottom:12}}>Enter the 6-character code from your mate</div>
        <input value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={6} style={{width:"100%",border:`1.5px solid ${joinCode.length===6?C.orange:C.border}`,borderRadius:12,padding:"18px",fontSize:32,fontWeight:800,color:C.orange,textAlign:"center",letterSpacing:8,background:C.surface,marginBottom:14}}/>
        <button className="tap" style={{width:"100%",background:joinCode.length===6?C.orange:C.surface,border:"none",borderRadius:12,padding:15,color:joinCode.length===6?"#fff":C.muted,fontSize:15,fontWeight:700}}>Join Session</button>
      </div>}
    </div>
  );
}
function NewPasswordScreen({onDone,onCancel,recovery}){
  const [pw,setPw]=useState("");
  const [pw2,setPw2]=useState("");
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const [done,setDone]=useState(false);
  const save=async()=>{
    if(pw.length<6){setError("Use at least 6 characters.");return;}
    if(pw!==pw2){setError("Passwords don't match.");return;}
    setLoading(true);setError("");
    const{error}=await supabase.auth.updateUser({password:pw});
    setLoading(false);
    if(error){setError(error.message);return;}
    setDone(true);
  };
  const inp={width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"13px 14px",fontSize:15,marginBottom:12,background:C.surface,boxSizing:"border-box"};
  return(
    <div style={{position:"fixed",inset:0,background:"#fff",zIndex:9500,display:"flex",flexDirection:"column"}}>
      <div style={{padding:"72px 24px 28px",textAlign:"center"}}>
        <svg width="30" height="30" viewBox="0 0 24 24" style={{margin:"0 auto 14px"}}><polygon points="13,2 3,14 12,14 11,22 21,10 12,10" fill={C.blue}/></svg>
        <div style={{fontSize:24,fontWeight:800,color:C.text,letterSpacing:-0.5,marginBottom:4}}>{done?"Password updated":(recovery?"Set a new password":"Change password")}</div>
        <div style={{fontSize:13,color:C.muted}}>{done?"You can use it next time you log in.":"Choose something you'll remember."}</div>
      </div>
      <div style={{flex:1,padding:"8px 24px 24px",overflowY:"auto"}}>
        {done?(
          <button className="tap" onClick={onDone} style={{width:"100%",background:C.blue,border:"none",borderRadius:12,padding:16,color:"#fff",fontSize:15,fontWeight:700}}>Done</button>
        ):(
          <>
            <input value={pw} onChange={e=>setPw(e.target.value)} placeholder="New password" type="password" style={inp}/>
            <input value={pw2} onChange={e=>setPw2(e.target.value)} placeholder="Confirm new password" type="password" style={{...inp,marginBottom:20}}/>
            {error&&<div style={{fontSize:13,color:C.red,marginBottom:16,textAlign:"center"}}>{error}</div>}
            <button className="tap" onClick={save} style={{width:"100%",background:loading?C.surface:C.blue,border:"none",borderRadius:12,padding:16,color:loading?C.muted:"#fff",fontSize:15,fontWeight:700}}>{loading?"...":"Save password"}</button>
            {onCancel&&<div style={{textAlign:"center",marginTop:16}}><button className="tap" onClick={onCancel} style={{background:"none",border:"none",padding:0,fontSize:14,fontWeight:600,color:C.muted}}>Cancel</button></div>}
          </>
        )}
      </div>
    </div>
  );
}
// ── Legal pages ───────────────────────────────────────────────────────────────
const LEGAL_NAME="YOUR FULL NAME OR COMPANY";
const LEGAL_EMAIL="YOUR CONTACT EMAIL";
const LEGAL_UPDATED="10 November 2026";
const LEGAL_DOCS={
  terms:{title:"Terms of use",short:"Riding is risky and you do it at your own risk. Times come from your phone's GPS and aren't guaranteed. Be decent to other riders. You can delete your account any time in Settings.",secs:[
    ["1. About Rivl",[`Rivl is a GPS timing app for mountain bikers, run by ${LEGAL_NAME}. By creating an account you agree to these terms.`]],
    ["2. Ride safely",["Mountain biking can cause serious injury or death. You ride at your own risk and must ride within your ability, follow the law and trail rules, and respect landowners and other trail users. Never take a risk to beat a time, and don't use your phone in a way that distracts you while riding. Rivl is not responsible for injury, damage or loss."]],
    ["3. Timing and accuracy",["Times use your phone's GPS, so they can be off by a few seconds or miss a gate. Times and leaderboards are provided as they are and aren't official race results."]],
    ["4. Your account",["You must be 16 or over. Keep your login private. You are responsible for what happens on your account."]],
    ["5. Your content",["Stages, photos, names and messages stay yours. You let Rivl show them to the people you choose in the app. Don't post anything illegal, abusive or hateful, or anyone else's private information. Don't create stages on private land without permission, or on routes that put people at unfair risk. We may remove content or accounts that break these rules."]],
    ["6. Teams and chat",["Messages and rides in a team can be seen by everyone in that team. Be kind, and don't spam."]],
    ["7. Ending your account",[`You can delete your account at any time in Settings. We may suspend accounts that break these terms.`]],
    ["8. Changes and contact",[`We may update these terms and will tell you in the app if it matters. Questions: ${LEGAL_EMAIL}.`]],
  ]},
  privacy:{title:"Privacy policy",short:"We collect what the app needs to time your rides and run teams. We don't sell your data or show ads. You choose who sees your times, and you can export or delete everything in Settings.",secs:[
    ["Who we are",[`Rivl is run by ${LEGAL_NAME}. Contact: ${LEGAL_EMAIL}.`]],
    ["What we collect",[["Account: email, display name and profile photo","Rides: your GPS position while you run a stage, your times, and the routes of stages you create","Activity: follows, teams, calendar rides, feed posts and team messages","Device: the address we use to send push notifications, and error logs to fix bugs"]]],
    ["Why we use it",["To run the app (timing, leaderboards, teams), to keep it working and safe, and to send notifications you have switched on."]],
    ["Who can see it",["Your times and activity are shown according to your Privacy settings. Teammates see what you share in the team. We never sell your data."]],
    ["Where it's stored",["Your data is stored with our providers: Supabase (database and login), Vercel (hosting) and Mapbox (maps)."]],
    ["How long we keep it",["Until you delete your account. Deleting it removes your profile, times, messages and personal data. Stages other riders have ridden stay for them, shown as made by “Deleted rider”."]],
    ["Your rights",[`You can export or delete your data in Settings (Export my data and Delete account), or email ${LEGAL_EMAIL} to see or correct it. If you're unhappy you can complain to the Information Commissioner's Office (ico.org.uk).`]],
    ["Children",["Rivl is not for anyone under 16."]],
  ]},
};
// ── Export my data / Delete account ───────────────────────────────────────────
function AcctShell({title,onBack,children}){
  return(
    <div className="slide-up" style={{position:"fixed",inset:0,background:"#fff",zIndex:9500,display:"flex",flexDirection:"column"}}>
      <div style={{padding:"56px 16px 12px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        {onBack&&<button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600,padding:0}}>← Back</button>}
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>{title}</div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"22px 20px 40px"}}>{children}</div>
    </div>
  );
}
function AcctList({items,icon}){
  return(
    <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,padding:"4px 14px"}}>
      {items.map(([t,s],i)=>(
        <div key={t} style={{display:"flex",gap:11,alignItems:"flex-start",padding:"11px 0",borderBottom:i<items.length-1?`1px solid ${C.border}`:"none"}}>
          {icon}
          <div style={{fontSize:14,lineHeight:1.4,color:C.text}}>{t}{s&&<div style={{fontSize:12,color:C.muted,marginTop:2}}>{s}</div>}</div>
        </div>
      ))}
    </div>
  );
}
function ExportDataScreen({onBack}){
  const [state,setState]=useState("idle");
  const [err,setErr]=useState("");
  const go=async()=>{
    setState("busy");setErr("");
    const{data,error}=await supabase.rpc("export_my_data");
    if(error||!data){setErr(error?error.message:"Nothing came back");setState("idle");return;}
    try{
      const text=JSON.stringify(data,null,2);
      const blob=new Blob([text],{type:"application/json"});
      const file=new File([blob],"rivl-data.json",{type:"application/json"});
      if(navigator.canShare&&navigator.canShare({files:[file]})){
        await navigator.share({files:[file],title:"My Rivl data"});
      }else{
        const url=URL.createObjectURL(blob);
        const a=document.createElement("a");a.href=url;a.download="rivl-data.json";document.body.appendChild(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),2000);
      }
      setState("done");
    }catch(e){
      if(e&&e.name==="AbortError"){setState("idle");return;}
      setErr("Couldn't save the file");setState("idle");
    }
  };
  const tick=<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.green} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0,marginTop:1}}><polyline points="20 6 9 17 4 12"/></svg>;
  return(
    <AcctShell title="Export my data" onBack={onBack}>
      <div style={{width:52,height:52,borderRadius:16,background:`${C.blue}1A`,display:"flex",alignItems:"center",justifyContent:"center",marginBottom:16}}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg></div>
      <div style={{fontSize:22,fontWeight:800,color:C.text,letterSpacing:-0.4,marginBottom:6}}>Get a copy of your data</div>
      <div style={{fontSize:14,lineHeight:1.55,color:C.muted,marginBottom:18}}>One file with everything Rivl holds about you. It stays on your phone, we don't email it.</div>
      <AcctList icon={tick} items={[["Your profile and settings","Name, photo, units, privacy choices"],["Your times and runs","Every stage time, with dates"],["Stages and courses you created","Names, routes and gates"],["Your garage","Bikes and their types"],["Teams and calendar","Teams you're in, and the rides on your calendar"],["Follows","Who you follow and who follows you"]]}/>
      <button className="tap" onClick={state==="idle"?go:undefined} style={{width:"100%",border:"none",borderRadius:14,padding:15,fontSize:15,fontWeight:700,marginTop:20,background:state==="idle"?C.blue:state==="busy"?C.surface:C.green,color:state==="busy"?C.muted:"#fff"}}>{state==="idle"?"Download my data":state==="busy"?"Getting your data…":"Saved ✓"}</button>
      {state==="done"&&<div style={{fontSize:12.5,color:C.green,textAlign:"center",marginTop:10,lineHeight:1.4}}>rivl-data.json is saved. Open it in any text editor, or send it to anyone who needs it.</div>}
      {err&&<div style={{fontSize:12.5,color:C.red,textAlign:"center",marginTop:10}}>{err}</div>}
    </AcctShell>
  );
}
function DeleteAccountScreen({onBack,onExport}){
  const [typed,setTyped]=useState("");
  const [busy,setBusy]=useState(false);
  const [err,setErr]=useState("");
  const [done,setDone]=useState(false);
  const ok=typed.trim().toUpperCase()==="DELETE";
  const go=async()=>{
    if(!ok||busy)return;
    setBusy(true);setErr("");
    try{
      const{data:{user:u}}=await supabase.auth.getUser();
      if(u){const{data:files}=await supabase.storage.from("avatars").list(u.id);if(files&&files.length)await supabase.storage.from("avatars").remove(files.map(f=>`${u.id}/${f.name}`));}
    }catch(e){}
    try{if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration();const sub=reg&&await reg.pushManager.getSubscription();if(sub)await sub.unsubscribe();}}catch(e){}
    const{error}=await supabase.rpc("delete_my_account");
    if(error){setErr(error.message);setBusy(false);return;}
    setDone(true);setBusy(false);
  };
  const cross=<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.red} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0,marginTop:1}}><path d="M6 6l12 12M18 6L6 18"/></svg>;
  const info=<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0,marginTop:1}}><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16v.1"/></svg>;
  const lab=t=><div style={{fontSize:11,fontWeight:600,color:C.muted,textTransform:"uppercase",letterSpacing:1,margin:"20px 0 6px"}}>{t}</div>;
  if(done)return(
    <AcctShell title="Account deleted">
      <div style={{textAlign:"center",paddingTop:80}}>
        <div style={{width:52,height:52,borderRadius:16,background:`${C.green}1A`,display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 18px"}}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={C.green} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>
        <div style={{fontSize:22,fontWeight:800,color:C.text,marginBottom:6}}>Account deleted</div>
        <div style={{fontSize:14,lineHeight:1.55,color:C.muted,maxWidth:260,margin:"0 auto"}}>Your Rivl account and data have been removed. Thanks for riding with us.</div>
        <button className="tap" onClick={()=>supabase.auth.signOut()} style={{width:"100%",maxWidth:260,background:C.blue,border:"none",borderRadius:14,padding:15,color:"#fff",fontSize:15,fontWeight:700,marginTop:24}}>Back to log in</button>
      </div>
    </AcctShell>
  );
  return(
    <AcctShell title="Delete account" onBack={onBack}>
      <div style={{width:52,height:52,borderRadius:16,background:`${C.red}1A`,display:"flex",alignItems:"center",justifyContent:"center",marginBottom:16}}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke={C.red} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2"/></svg></div>
      <div style={{fontSize:22,fontWeight:800,color:C.text,letterSpacing:-0.4,marginBottom:6}}>Delete your account?</div>
      <div style={{fontSize:14,lineHeight:1.55,color:C.muted}}>This can't be undone. You'll be logged out and won't be able to get anything back.</div>
      {lab("Deleted for good")}
      <AcctList icon={cross} items={[["Your profile and photo"],["Every time and run"],["Your garage"],["Your calendar rides, follows and messages"],["Stages and courses nobody else has ridden"]]}/>
      {lab("What stays")}
      <AcctList icon={info} items={[["Stages and courses others have ridden stay for them, shown as made by “Deleted rider”"],["Teams you created pass to another member (or go if you're the only one)"]]}/>
      <div style={{fontSize:13,color:C.muted,margin:"16px 0 4px"}}>Want a copy first? <button className="tap" onClick={onExport} style={{background:"none",border:"none",padding:0,color:C.blue,fontWeight:600,fontSize:13}}>Export my data</button></div>
      {lab("Type DELETE to confirm")}
      <input value={typed} onChange={e=>setTyped(e.target.value)} placeholder="DELETE" autoComplete="off" autoCapitalize="characters" style={{width:"100%",border:`1.5px solid ${ok?C.red:C.border}`,borderRadius:10,padding:"13px 14px",fontSize:16,letterSpacing:1,textTransform:"uppercase",background:C.surface,color:C.text,boxSizing:"border-box",outline:"none"}}/>
      <button className="tap" onClick={go} style={{width:"100%",border:"none",borderRadius:14,padding:15,fontSize:15,fontWeight:700,marginTop:16,background:ok?C.red:C.surface,color:ok?"#fff":C.mutedL}}>{busy?"Deleting…":"Delete my account"}</button>
      {err&&<div style={{fontSize:12.5,color:C.red,textAlign:"center",marginTop:10,lineHeight:1.4}}>{err}</div>}
      <button className="tap" onClick={onBack} style={{width:"100%",background:"none",border:"none",color:C.muted,fontSize:14,fontWeight:600,padding:12,marginTop:4}}>Cancel</button>
    </AcctShell>
  );
}
function LegalScreen({kind,onBack}){
  const d=LEGAL_DOCS[kind];
  if(!d)return null;
  return(
    <div className="slide-up" style={{position:"fixed",inset:0,background:"#fff",zIndex:9500,display:"flex",flexDirection:"column"}}>
      <div style={{padding:"56px 16px 12px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:12,flexShrink:0}}>
        <button className="tap" onClick={onBack} style={{background:"none",border:"none",color:C.blue,fontSize:14,fontWeight:600,padding:0}}>← Back</button>
        <div style={{fontSize:17,fontWeight:700,color:C.text,flex:1}}>{d.title}</div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"18px 18px 60px"}}>
        <div style={{fontSize:12,color:C.muted}}>Last updated {LEGAL_UPDATED}</div>
        <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,padding:"14px 15px",margin:"14px 0 4px"}}>
          <div style={{fontSize:11,fontWeight:600,letterSpacing:0.8,textTransform:"uppercase",color:C.muted,marginBottom:6}}>In short</div>
          <div style={{fontSize:14,lineHeight:1.55,color:C.text}}>{d.short}</div>
        </div>
        {d.secs.map(([h,items])=>(
          <div key={h}>
            <div style={{fontSize:15,fontWeight:700,color:C.text,margin:"22px 0 6px"}}>{h}</div>
            {items.map((it,i)=>Array.isArray(it)
              ?<ul key={i} style={{margin:"0 0 10px",paddingLeft:18}}>{it.map(li=><li key={li} style={{fontSize:14,lineHeight:1.6,color:"#3A3A3A",marginBottom:4}}>{li}</li>)}</ul>
              :<div key={i} style={{fontSize:14,lineHeight:1.6,color:"#3A3A3A",marginBottom:10}}>{it}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}
function AuthScreen({onAuth,invited}){
  const [mode,setMode]=useState("login");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [name,setName]=useState("");
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);
  const [agreed,setAgreed]=useState(false);
  const [legal,setLegal]=useState(null);

  const submit=async()=>{
    setLoading(true);setError("");
    if(mode==="reset"){const{error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin});if(error)setError(error.message);else setError("Check your email for a reset link.");}else if(mode==="login"){
      const{error}=await supabase.auth.signInWithPassword({email,password});
      if(error)setError(error.message);
    } else {
      const{error}=await supabase.auth.signUp({email,password,options:{data:{display_name:name}}});
      if(error)setError(error.message);
      else setError("Check your email to confirm your account!");
    }
    setLoading(false);
  };

    return(
    <div style={{position:"fixed",inset:0,background:"#fff",zIndex:200,display:"flex",flexDirection:"column"}}>
      <div style={{padding:"72px 24px 28px",textAlign:"center"}}>
        <svg width="30" height="30" viewBox="0 0 24 24" style={{margin:"0 auto 14px"}}><polygon points="13,2 3,14 12,14 11,22 21,10 12,10" fill={C.blue}/></svg>
        <div style={{fontSize:30,fontWeight:800,color:C.text,letterSpacing:-1,marginBottom:4}}>Rivl</div>
        <div style={{fontSize:13,color:C.muted}}>Enduro timing for every trail</div>
      </div>
      <div style={{flex:1,padding:"8px 24px 24px",overflowY:"auto"}}>
        {invited&&(
          <div style={{background:"#EFF4FF",borderRadius:12,padding:"12px 14px",display:"flex",alignItems:"center",gap:10,marginBottom:18}}>
            <div style={{width:32,height:32,borderRadius:9,background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Users size={18} color={C.blue}/></div>
            <div style={{fontSize:13,color:C.text,lineHeight:1.35,fontWeight:600}}>You've been invited to join a team. {mode==="login"?"Log in":"Sign up"} and you'll be asked to join.</div>
          </div>
        )}
        {mode==="reset"&&<div style={{marginBottom:22}}>
          <div style={{fontSize:20,fontWeight:800,color:C.text,marginBottom:6}}>Reset password</div>
          <div style={{fontSize:13,color:C.muted,lineHeight:1.5}}>Enter your email and we'll send you a link to set a new password.</div>
        </div>}
        <div style={{display:mode==="reset"?"none":"flex",background:C.surface,borderRadius:10,padding:3,marginBottom:22}}>
          {["login","signup"].map(m=><button key={m} onClick={()=>setMode(m)} style={{flex:1,padding:"9px",borderRadius:8,background:mode===m?"#fff":"none",border:"none",color:mode===m?C.text:C.muted,fontSize:14,fontWeight:mode===m?600:400,boxShadow:mode===m?"0 1px 4px rgba(0,0,0,0.08)":"none"}}>{m==="login"?"Log In":"Sign Up"}</button>)}
        </div>
        {mode==="signup"&&<input value={name} onChange={e=>setName(e.target.value)} placeholder="Your name" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"13px 14px",fontSize:15,marginBottom:12,background:C.surface,boxSizing:"border-box"}}/>}
        <input value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email" type="email" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"13px 14px",fontSize:15,marginBottom:12,background:C.surface,boxSizing:"border-box"}}/>
        {mode!=="reset"&&<input value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password" type="password" style={{width:"100%",border:`1.5px solid ${C.border}`,borderRadius:10,padding:"13px 14px",fontSize:15,marginBottom:mode==="login"?10:20,background:C.surface,boxSizing:"border-box"}}/>}
        {mode==="login"&&<div style={{textAlign:"right",marginBottom:20}}><button className="tap" onClick={()=>{setMode("reset");setError("");}} style={{background:"none",border:"none",padding:0,fontSize:13,fontWeight:600,color:C.blue}}>Forgot password?</button></div>}
        {mode==="reset"&&<div style={{height:8}}/>}
        {mode==="signup"&&(
          <label style={{display:"flex",alignItems:"flex-start",gap:8,marginBottom:20,cursor:"pointer"}}>
            <input type="checkbox" checked={agreed} onChange={e=>setAgreed(e.target.checked)} style={{marginTop:2,width:16,height:16,accentColor:C.blue,flexShrink:0}}/>
            <span style={{fontSize:12,color:C.muted,lineHeight:1.5}}>I'm 16 or over, and I agree to the <button type="button" onClick={e=>{e.preventDefault();setLegal("terms");}} style={{background:"none",border:"none",padding:0,font:"inherit",fontWeight:600,color:C.blue,textDecoration:"underline"}}>Terms of use</button> and <button type="button" onClick={e=>{e.preventDefault();setLegal("privacy");}} style={{background:"none",border:"none",padding:0,font:"inherit",fontWeight:600,color:C.blue,textDecoration:"underline"}}>Privacy policy</button></span>
          </label>
        )}
        {error&&<div style={{fontSize:13,color:error.includes("Check")?C.green:C.red,marginBottom:16,textAlign:"center"}}>{error}</div>}
        <button className="tap" onClick={submit} disabled={mode==="signup"&&!agreed} style={{width:"100%",background:loading?C.surface:(mode==="signup"&&!agreed)?C.surface:C.blue,border:"none",borderRadius:12,padding:16,color:loading||(mode==="signup"&&!agreed)?C.muted:"#fff",fontSize:15,fontWeight:700}}>
          {loading?"...":(mode==="reset"?"Send reset link":mode==="login"?"Log In":"Create Account")}
        </button>
        {mode==="reset"&&<div style={{textAlign:"center",marginTop:16}}><button className="tap" onClick={()=>{setMode("login");setError("");}} style={{background:"none",border:"none",padding:0,fontSize:14,fontWeight:600,color:C.muted}}>Back to log in</button></div>}
        <div style={{textAlign:"center",fontSize:12,color:C.muted,marginTop:20,lineHeight:1.6}}>By continuing you agree that mountain biking carries inherent risk and you're responsible for riding within your ability.</div>
        {legal&&<LegalScreen kind={legal} onBack={()=>setLegal(null)}/>}
      </div>
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────

// ── Day recap posts ───────────────────────────────────────────────────────────
// ── Map screenshot (Mapbox Static Images, same style as the app map) ─────────
function encodePolyline(pts){
  let out='',pLa=0,pLn=0;
  for(const p of pts){
    const la=Math.round(p.lat*1e5),ln=Math.round(p.lng*1e5);
    for(const v of [la-pLa,ln-pLn]){
      let n=v<0?~(v<<1):(v<<1);
      while(n>=0x20){out+=String.fromCharCode((0x20|(n&0x1f))+63);n>>=5;}
      out+=String.fromCharCode(n+63);
    }
    pLa=la;pLn=ln;
  }
  return out;
}
// list: [{n, line:[{lat,lng}]}] -> [{n, p:encodedPolyline, s:[lng,lat] (start)}]  (small enough to store in app_events.context)
function recapMapPaths(list){
  const per=Math.max(6,Math.floor(120/Math.max(1,list.length)));
  return list.filter(x=>x.line&&x.line.length>1).map(x=>{
    const L=x.line,step=Math.max(1,Math.ceil(L.length/per)),pts=[];
    for(let i=0;i<L.length;i+=step)pts.push(L[i]);
    if(pts[pts.length-1]!==L[L.length-1])pts.push(L[L.length-1]);
    return{n:x.n,p:encodePolyline(pts),s:[+L[0].lng.toFixed(5),+L[0].lat.toFixed(5)]};
  });
}
function decodePolyline(str){
  const out=[];let i=0,la=0,ln=0;
  while(i<str.length){
    let shift=0,res=0,b;
    do{b=str.charCodeAt(i++)-63;res|=(b&0x1f)<<shift;shift+=5;}while(b>=0x20&&i<str.length);
    la+=(res&1)?~(res>>1):(res>>1);
    shift=0;res=0;
    do{b=str.charCodeAt(i++)-63;res|=(b&0x1f)<<shift;shift+=5;}while(b>=0x20&&i<str.length);
    ln+=(res&1)?~(res>>1):(res>>1);
    out.push({lat:la/1e5,lng:ln/1e5});
  }
  return out;
}
// Works out the map view ourselves (instead of Mapbox "auto") so the routes and droplets can be drawn exactly on top of it.
function recapMapView(paths,w,h){
  if(!paths||!paths.length)return null;
  const wx=lng=>(lng+180)/360*512;
  const wy=lat=>{const s=Math.sin(lat*Math.PI/180);return(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*512;};
  const rs=paths.map(p=>({n:p.n,P:decodePolyline(p.p).map(c=>[wx(c.lng),wy(c.lat)])})).filter(r=>r.P.length>1);
  if(!rs.length)return null;
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
  rs.forEach(r=>r.P.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);}));
  const padX=40,top=46,bot=30;
  const aw=w-padX*2,ah=h-top-bot;
  const bw=Math.max(x1-x0,1e-9),bh=Math.max(y1-y0,1e-9);
  const zoom=Math.max(3,Math.min(16,Math.log2(Math.min(aw/bw,ah/bh))));
  const sc=Math.pow(2,zoom);
  const mcx=(x0+x1)/2,mcy=(y0+y1)/2-((top+ah/2)-h/2)/sc;
  const lng=mcx/512*360-180;
  const nn=Math.PI-2*Math.PI*mcy/512;
  const lat=180/Math.PI*Math.atan(0.5*(Math.exp(nn)-Math.exp(-nn)));
  return{lat,lng,zoom,routes:rs.map(r=>({n:r.n,pts:r.P.map(p=>[(p[0]-mcx)*sc+w/2,(p[1]-mcy)*sc+h/2])}))};
}
function recapSmoothPath(pts){
  const t=[pts[0]];
  for(let i=1;i<pts.length-1;i++){const l=t[t.length-1];if(Math.hypot(pts[i][0]-l[0],pts[i][1]-l[1])>=1.2)t.push(pts[i]);}
  t.push(pts[pts.length-1]);
  if(t.length<3)return"M"+t.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join("L");
  let d=`M${t[0][0].toFixed(1)},${t[0][1].toFixed(1)}`;
  for(let i=1;i<t.length-1;i++){const mx=(t[i][0]+t[i+1][0])/2,my=(t[i][1]+t[i+1][1])/2;d+=`Q${t[i][0].toFixed(1)},${t[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;}
  const l=t[t.length-1];
  return d+`L${l[0].toFixed(1)},${l[1].toFixed(1)}`;
}
const RECAP_PIN_D="M0,0 C-6,-12 -22,-22 -22,-36 A22,22 0 1 1 22,-36 C22,-22 6,-12 0,0 Z";
const RECAP_PIN_K=0.484;
const recapStageColor=(recap,n)=>{const s=recap.stages&&recap.stages[n-1];return(DIFFICULTIES.find(d=>d.val===(s&&s.diff))||DIFFICULTIES[0]).color;};
// Background map only. The routes and droplets are drawn on top (RecapMapOverlay / drawRecapMapShapes).
function recapMapUrl(paths,w=480,h=270){
  const v=recapMapView(paths,w,h);
  if(!v)return null;
  return `https://api.mapbox.com/styles/v1/mapbox/outdoors-v12/static/${v.lng.toFixed(5)},${v.lat.toFixed(5)},${v.zoom.toFixed(2)}/${w}x${h}@2x?access_token=${import.meta.env.VITE_MAPBOX_TOKEN}`;
}
function RecapMapOverlay({recap,w=480,h=270,noNum=false,pinColor=null}){
  const v=recapMapView(recap.map,w,h);
  if(!v)return null;
  const BLUE=pinColor||C.blue;
  return(
    <svg viewBox={`0 0 ${w} ${h}`} style={{position:"absolute",left:0,top:0,width:"100%",height:"100%"}}>
      {v.routes.map(r=>{const d=recapSmoothPath(r.pts);return(<g key={r.n}>
        <path d={d} fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/>
        <path d={d} fill="none" stroke={recapStageColor(recap,r.n)} strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round"/>
      </g>);})}
      {v.routes.slice().reverse().map(r=>{const p=r.pts[0];return(
        <g key={"p"+r.n} transform={`translate(${p[0].toFixed(1)},${p[1].toFixed(1)}) scale(${RECAP_PIN_K})`}>
          <path d={RECAP_PIN_D} fill={BLUE} fillOpacity="0.16" stroke={BLUE} strokeWidth="5" strokeLinejoin="round"/>
          <text x="0" y="-27" textAnchor="middle" fontFamily="Inter, sans-serif" fontWeight="800" fontSize="27" fill={BLUE} stroke="#fff" strokeWidth="5" strokeLinejoin="round" paintOrder="stroke">{noNum?"":r.n}</text>
        </g>);})}
    </svg>
  );
}
// Same drawing for the saved snapshot image (canvas). x,y,w,h = where the map sits on the canvas.
function drawRecapMapShapes(ctx,recap,x,y,w,h,F){
  const v=recapMapView(recap.map,480,270);
  if(!v)return;
  const k=w/480;
  ctx.save();ctx.translate(x,y);ctx.scale(k,k);
  ctx.lineCap='round';ctx.lineJoin='round';
  v.routes.forEach(r=>{
    const p=new Path2D(recapSmoothPath(r.pts));
    ctx.strokeStyle='#fff';ctx.lineWidth=8;ctx.stroke(p);
    ctx.strokeStyle=recapStageColor(recap,r.n);ctx.lineWidth=4.8;ctx.stroke(p);
  });
  const pin=new Path2D(RECAP_PIN_D);
  v.routes.slice().reverse().forEach(r=>{
    const q=r.pts[0];
    ctx.save();ctx.translate(q[0],q[1]);ctx.scale(RECAP_PIN_K,RECAP_PIN_K);
    ctx.fillStyle='rgba(37,99,235,0.16)';ctx.fill(pin);
    ctx.strokeStyle=C.blue;ctx.lineWidth=5;ctx.stroke(pin);
    ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.font=`800 27px ${F}`;
    ctx.strokeStyle='#fff';ctx.lineWidth=5;ctx.strokeText(String(r.n),0,-17);
    ctx.fillStyle=C.blue;ctx.fillText(String(r.n),0,-17);
    ctx.restore();
  });
  ctx.restore();
}

// ── Build today's recap ──────────────────────────────────────────────────────
const recapTotal=ms=>{const s=Math.round(ms/1000),h=Math.floor(s/3600),m=Math.floor((s%3600)/60),r=s%60;return h?`${h}:${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`:`${m}:${String(r).padStart(2,'0')}`;};
const recapWeekStart=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return d;};
const WEEK_DAYS=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const weekRange=(fromIso,toIso)=>{const a=new Date(fromIso),b=new Date(toIso);const f=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short'});return a.getMonth()===b.getMonth()?`${a.getDate()} – ${f(b)}`:`${f(a)} – ${f(b)}`;};
async function weekRecapInfo(user){
  const {data}=await supabase.from('stage_times').select('stage_id').eq('user_id',user.id).gte('created_at',recapWeekStart().toISOString());
  const rows=data||[];
  return rows.length?{stages:new Set(rows.map(t=>String(t.stage_id))).size,runs:rows.length}:null;
}
function WeekStrip({days}){
  return(
    <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:6,padding:"12px 12px 0"}}>
      {days.map((n,i)=>(
        <div key={i} style={{textAlign:"center"}}>
          <div style={{height:34,borderRadius:8,background:n?C.blue:"#fff",border:`1px solid ${n?C.blue:C.border}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:"#fff"}}>{n||""}</div>
          <div style={{fontSize:10,color:C.muted,marginTop:4}}>{WEEK_DAYS[i]}</div>
        </div>
      ))}
    </div>
  );
}

// Reads today's runs for this rider, finds each stage's best today and whether it beat their earlier best.
async function computeDayRecap(user,stages,from){
  const start=from?new Date(from):new Date();if(!from)start.setHours(0,0,0,0);
  const {data:todays}=await supabase.from('stage_times').select('stage_id,time_ms,created_at').eq('user_id',user.id).gte('created_at',start.toISOString());
  if(!todays||!todays.length)return null;
  const ids=[...new Set(todays.map(t=>String(t.stage_id)))];
  const {data:before}=await supabase.from('stage_times').select('stage_id,time_ms').eq('user_id',user.id).lt('created_at',start.toISOString()).in('stage_id',ids);
  const prevBest={};(before||[]).forEach(t=>{const k=String(t.stage_id);if(prevBest[k]===undefined||t.time_ms<prevBest[k])prevBest[k]=t.time_ms;});
  const rows=[];
  for(const id of ids){
    const st=stages.find(s=>String(s.id)===id);if(!st)continue;
    const mine=todays.filter(t=>String(t.stage_id)===id),best=Math.min(...mine.map(t=>t.time_ms));
    rows.push({id,name:st.name,diff:st.difficulty||'blue',runs:mine.length,best,pb:prevBest[id]!==undefined&&best<prevBest[id],first:Math.min(...mine.map(t=>new Date(t.created_at).getTime())),st});
  }
  rows.sort((a,b)=>a.first-b.first);  // in the order ridden
  if(!rows.length)return null;
  let descent=0,haveDescent=false;
  if(typeof stageDescentFt==='function'){   // from the Fatigue code; skipped if it isn't in the app
    for(const r of rows){let ft=null;try{ft=await stageDescentFt(r.st);}catch(e){}if(ft){descent+=ft*r.runs;haveDescent=true;}}
  }
  const round1=v=>v===null||v===undefined||isNaN(v)?null:Math.round(v*10)/10;
  let spdDist=0,spdMs=0,spdTop=0;
  todays.forEach(t=>{const st=stages.find(s=>String(s.id)===String(t.stage_id));if(!st)return;spdDist+=stageLengthM(st);spdMs+=t.time_ms;});
  try{   // top speed comes from the GPS trace saved with a stage's best run, so it only covers today's runs that set a best
    const {data:trs}=await supabase.from('run_traces').select('stage_id,time_ms,points').eq('user_id',user.id).in('stage_id',ids);
    (trs||[]).forEach(tr=>{if(!todays.some(t=>String(t.stage_id)===String(tr.stage_id)&&t.time_ms===tr.time_ms))return;const v=topMphFromTrace(tr.points);if(v&&v>spdTop)spdTop=v;});
  }catch(e){}
  let dayCounts=null;
  if(from){dayCounts=[0,0,0,0,0,0,0];todays.forEach(t=>{dayCounts[(new Date(t.created_at).getDay()+6)%7]++;});}
  const list=rows.map((r,i)=>({n:i+1,line:r.st.line_coords&&r.st.line_coords.length>1?r.st.line_coords:[r.st.start,r.st.finish]}));
  return{
    date:new Date().toISOString(),
    ...(from?{kind:'week',from:start.toISOString(),days:dayCounts,days_ridden:dayCounts.filter(Boolean).length}:{}),
    run_count:todays.length,
    total_time_ms:todays.reduce((a,t)=>a+t.time_ms,0),
    descent_ft:haveDescent?Math.round(descent/10)*10:null,
    avg_mph:spdMs>0&&spdDist>0?round1(spdDist/(spdMs/1000)*MPS_TO_MPH):null,
    top_mph:spdTop>0?round1(spdTop):null,
    stages:rows.map(r=>({id:r.id,name:r.name,diff:r.diff,runs:r.runs,best:r.best,pb:r.pb,mph:round1(avgMph(r.st,r.best))})),
    map:recapMapPaths(list)
  };
}

// ── The recap wedge (used in the feed and in the preview) ────────────────────
// recap = the object above (or an app_events.context). head = {name,avatarUrl,ago,text} to show the poster row (feed only).
function DayRecapCard({recap,head}){
  const [open,setOpen]=useState(false);
  const url=recapMapUrl(recap.map);
  const isWeek=!!recap.days;
  const n=recap.stages.length,names=recap.stages.slice(0,2).map(s=>s.name).join(", ")+(n>2?` +${n-2}`:"");
  const box=(v,l)=><div style={{background:"#fff",borderRadius:10,padding:"10px 8px",textAlign:"center",border:`1px solid ${C.border}`}}><div style={{fontSize:14,fontWeight:700,color:C.text}}>{v}</div><div style={{fontSize:10,color:C.muted,marginTop:2}}>{l}</div></div>;
  return(
    <div style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:16,overflow:"hidden"}}>
      {head&&<div style={{display:"flex",alignItems:"flex-start",gap:12,padding:"14px 14px 12px"}}>
        <Avatar size={38} url={head.avatarUrl}/>
        <div style={{flex:1}}><div style={{fontSize:13,color:C.text,lineHeight:1.4}}><span style={{fontWeight:700}}>{head.name}</span> {head.text}</div><div style={{fontSize:11,color:C.muted,marginTop:2}}>{head.ago}</div></div>
        <div style={{width:30,height:30,borderRadius:8,background:`${C.green}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.BarChart size={15} color={C.green}/></div>
      </div>}
      <div style={{margin:head?"0 12px":"12px 12px 0",borderRadius:12,overflow:"hidden",border:`1px solid ${C.border}`,background:C.mapPark,aspectRatio:"16 / 9",position:"relative"}}>
        {url&&<img src={url} alt="" style={{width:"100%",height:"100%",display:"block",objectFit:"cover"}} onError={e=>{e.currentTarget.style.display="none";}}/>}
        <RecapMapOverlay recap={recap}/>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,padding:"12px 12px 0"}}>
        {isWeek?<>{box(recap.days_ridden,"Days ridden")}{box(recap.run_count,"Runs")}{box(recapTotal(recap.total_time_ms),"Total time")}</>:<>{box(recap.run_count,"Runs")}{box(recapTotal(recap.total_time_ms),"Total time")}{box(recap.descent_ft?`${fatCommas(recap.descent_ft)} ft`:"–","Descent")}</>}
      </div>
      {isWeek?<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,padding:"8px 12px 0"}}>{box(recap.descent_ft?`${fatCommas(recap.descent_ft)} ft`:"–","Descent")}{box(recap.top_mph?`${recap.top_mph.toFixed(1)} mph`:"–","Top speed")}</div>:(recap.avg_mph||recap.top_mph)&&<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,padding:"8px 12px 0"}}>{box(recap.avg_mph?`${recap.avg_mph.toFixed(1)} mph`:"–","Average speed")}{box(recap.top_mph?`${recap.top_mph.toFixed(1)} mph`:"–","Top speed")}</div>}
      {isWeek&&<WeekStrip days={recap.days}/>}
      <div style={{margin:12,background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,overflow:"hidden"}}>
        <button className="tap" onClick={()=>setOpen(o=>!o)} style={{width:"100%",display:"flex",alignItems:"center",gap:12,padding:"13px 14px",background:"#fff",border:"none",textAlign:"left"}}>
          <div style={{width:40,height:40,borderRadius:"50%",border:`5px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,fontWeight:800,color:C.text,flexShrink:0,boxSizing:"border-box"}}>{n}</div>
          <div style={{flex:1,minWidth:0}}><div style={{fontSize:15,fontWeight:700,color:C.text}}>Stages</div><div style={{fontSize:12,color:C.muted,marginTop:2,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{names}</div></div>
          {open?<Icon.ChevronUp size={16} color={C.mutedL}/>:<Icon.ChevronDown size={16} color={C.mutedL}/>}
        </button>
        {open&&recap.stages.map((s,i)=>(
          <div key={s.id} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 14px",borderTop:`1px solid ${C.border}`}}>
            <DifficultyDiamond color={(DIFFICULTIES.find(d=>d.val===s.diff)||DIFFICULTIES[0]).color} size={12}/>
            <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:600,color:C.text}}>{s.name}</div><div style={{fontSize:11,color:C.muted}}>{s.runs} run{s.runs===1?"":"s"}{s.mph?` · ${s.mph.toFixed(1)} mph`:""}</div></div>
            {s.pb&&<span style={{fontSize:10,fontWeight:800,color:C.blue,background:"#EFF6FF",borderRadius:4,padding:"2px 5px"}}>PB</span>}
            <div style={{fontSize:14,fontWeight:700,color:C.text}}>{formatTime(s.best)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Share as an image (canvas, 1080 wide) ────────────────────────────────────
function rrect(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
async function drawRecapImage(recap,name){
  const W=1080,P=60,F='Inter, -apple-system, "Helvetica Neue", Arial, sans-serif';
  const url=recapMapUrl(recap.map,480,270);
  let mapImg=null;
  if(url){try{mapImg=await new Promise((res,rej)=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>res(i);i.onerror=rej;i.src=url;});}catch(e){}}
  const rows=recap.stages.slice(0,6),more=recap.stages.length-rows.length,rowH=118,mapW=W-P*2,mapH=Math.round(mapW*9/16);
  const hasSpd=!!recap.days||!!(recap.avg_mph||recap.top_mph);
  const H=P+70+40+80+30+mapH+30+170+30+(recap.days?140:0)+(hasSpd?170+24:0)+rows.length*rowH+(more>0?86:0)+30+60+P/2;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;
  const ctx=cv.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
  let y=P;
  // header: bolt + GATE, date
  ctx.save();ctx.translate(P,y);ctx.scale(2.4,2.4);ctx.beginPath();[[13,2],[3,14],[12,14],[11,22],[21,10],[12,10]].forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));ctx.closePath();ctx.fillStyle=C.blue;ctx.fill();ctx.restore();
  ctx.textBaseline='alphabetic';ctx.fillStyle=C.text;ctx.font=`800 46px ${F}`;if('letterSpacing' in ctx)ctx.letterSpacing='4px';ctx.fillText('Rivl',P+72,y+46);if('letterSpacing' in ctx)ctx.letterSpacing='0px';
  ctx.textAlign='right';ctx.fillStyle=C.muted;ctx.font=`600 32px ${F}`;ctx.fillText(recap.days?weekRange(recap.from,recap.date):new Date(recap.date).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'}),W-P,y+44);ctx.textAlign='left';
  y+=70+40;
  ctx.fillStyle=C.text;ctx.font=`800 68px ${F}`;ctx.fillText(recap.days?`${name}'s week`:`${name}'s ride`,P,y+54);y+=80+30;
  // map
  ctx.save();rrect(ctx,P,y,mapW,mapH,28);ctx.clip();ctx.fillStyle=C.mapPark;ctx.fillRect(P,y,mapW,mapH);if(mapImg)ctx.drawImage(mapImg,P,y,mapW,mapH);drawRecapMapShapes(ctx,recap,P,y,mapW,mapH,F);ctx.restore();
  rrect(ctx,P,y,mapW,mapH,28);ctx.strokeStyle=C.border;ctx.lineWidth=2;ctx.stroke();y+=mapH+30;
  // stats
  const bw=(mapW-48)/3,vals=recap.days?[[String(recap.days_ridden),'Days ridden'],[String(recap.run_count),'Runs'],[recapTotal(recap.total_time_ms),'Total time']]:[[String(recap.run_count),'Runs'],[recapTotal(recap.total_time_ms),'Total time'],[recap.descent_ft?`${fatCommas(recap.descent_ft)} ft`:'–','Descent']];
  vals.forEach(([v,l],i)=>{const x=P+i*(bw+24);rrect(ctx,x,y,bw,170,24);ctx.fillStyle=C.surface;ctx.fill();ctx.strokeStyle=C.border;ctx.stroke();ctx.textAlign='center';ctx.fillStyle=C.text;ctx.font=`700 52px ${F}`;ctx.fillText(v,x+bw/2,y+84);ctx.fillStyle=C.muted;ctx.font=`400 30px ${F}`;ctx.fillText(l,x+bw/2,y+130);});
  ctx.textAlign='left';
  if(hasSpd){
    y+=170+24;
    const sw=(mapW-24)/2,sv=recap.days?[[recap.descent_ft?`${fatCommas(recap.descent_ft)} ft`:'–','Descent'],[recap.top_mph?`${recap.top_mph.toFixed(1)} mph`:'–','Top speed']]:[[recap.avg_mph?`${recap.avg_mph.toFixed(1)} mph`:'–','Average speed'],[recap.top_mph?`${recap.top_mph.toFixed(1)} mph`:'–','Top speed']];
    sv.forEach(([v,l],i)=>{const x=P+i*(sw+24);rrect(ctx,x,y,sw,170,24);ctx.fillStyle=C.surface;ctx.fill();ctx.strokeStyle=C.border;ctx.stroke();ctx.textAlign='center';ctx.fillStyle=C.text;ctx.font=`700 52px ${F}`;ctx.fillText(v,x+sw/2,y+84);ctx.fillStyle=C.muted;ctx.font=`400 30px ${F}`;ctx.fillText(l,x+sw/2,y+130);});
    ctx.textAlign='left';
  }
  y+=170+30;
  if(recap.days){
    const cw=(mapW-6*14)/7;
    recap.days.forEach((n,i)=>{
      const x=P+i*(cw+14);
      rrect(ctx,x,y,cw,76,16);ctx.fillStyle=n?C.blue:C.surface;ctx.fill();ctx.strokeStyle=n?C.blue:C.border;ctx.lineWidth=2;ctx.stroke();
      ctx.textAlign='center';
      if(n){ctx.fillStyle='#fff';ctx.font=`700 32px ${F}`;ctx.fillText(String(n),x+cw/2,y+49);}
      ctx.fillStyle=C.muted;ctx.font=`400 24px ${F}`;ctx.fillText(WEEK_DAYS[i],x+cw/2,y+110);
    });
    ctx.textAlign='left';y+=140;
  }
  // stage rows
  const listH=rows.length*rowH+(more>0?86:0);
  rrect(ctx,P,y,mapW,listH,28);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle=C.border;ctx.stroke();
  rows.forEach((s,i)=>{
    const ry=y+i*rowH;
    if(i){ctx.beginPath();ctx.moveTo(P,ry);ctx.lineTo(P+mapW,ry);ctx.strokeStyle=C.border;ctx.stroke();}
    const col=(DIFFICULTIES.find(d=>d.val===s.diff)||DIFFICULTIES[0]).color;
    ctx.save();ctx.translate(P+44,ry+rowH/2);ctx.fillStyle=col;ctx.beginPath();ctx.moveTo(0,-17);ctx.lineTo(14,0);ctx.lineTo(0,17);ctx.lineTo(-14,0);ctx.closePath();ctx.fill();ctx.restore();
    ctx.fillStyle=C.text;ctx.font=`600 38px ${F}`;ctx.fillText(s.name,P+86,ry+54);
    ctx.fillStyle=C.muted;ctx.font=`400 28px ${F}`;ctx.fillText(`${s.runs} run${s.runs===1?'':'s'}${s.mph?` · ${s.mph.toFixed(1)} mph`:''}`,P+86,ry+90);
    ctx.textAlign='right';ctx.fillStyle=C.text;ctx.font=`700 42px ${F}`;const t=formatTime(s.best);ctx.fillText(t,P+mapW-36,ry+rowH/2+15);
    if(s.pb){const tw=ctx.measureText(t).width;rrect(ctx,P+mapW-36-tw-24-62,ry+rowH/2-20,62,40,8);ctx.fillStyle='#EFF6FF';ctx.fill();ctx.fillStyle=C.blue;ctx.font=`800 24px ${F}`;ctx.textAlign='center';ctx.fillText('PB',P+mapW-36-tw-24-31,ry+rowH/2+8);}
    ctx.textAlign='left';
  });
  if(more>0){const ry=y+rows.length*rowH;ctx.beginPath();ctx.moveTo(P,ry);ctx.lineTo(P+mapW,ry);ctx.strokeStyle=C.border;ctx.stroke();ctx.textAlign='center';ctx.fillStyle=C.muted;ctx.font=`400 30px ${F}`;ctx.fillText(`+${more} more stage${more===1?'':'s'}`,W/2,ry+54);ctx.textAlign='left';}
  y+=listH+30;
  ctx.textAlign='center';ctx.fillStyle=C.mutedL;ctx.font=`600 28px ${F}`;ctx.fillText(window.location.host||'gate',W/2,y+40);
  return cv;
}
async function shareRecapImage(recap,name){
  const cv=await drawRecapImage(recap,name);
  const blob=await new Promise(r=>cv.toBlob(r,'image/png'));
  if(!blob)return;
  const file=new File([blob],recap.days?'gate-week.png':'gate-ride.png',{type:'image/png'});
  if(navigator.canShare&&navigator.canShare({files:[file]})){
    try{await navigator.share({files:[file],title:'My Rivl ride'});return;}catch(e){if(e&&e.name==='AbortError')return;}
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=recap.days?'gate-week.png':'gate-ride.png';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}

// ── Sheets ───────────────────────────────────────────────────────────────────
// The "+" sheet. todayInfo / weekInfo = {stages,runs} or null when there are no rides.
function NewPostSheet({todayInfo,weekInfo,alreadyShared,busy,onDayRecap,onWeekRecap}){
  const dayReady=!!todayInfo&&!alreadyShared&&!busy,weekReady=!!weekInfo&&!busy;
  const daySub=busy?"Building your recap…":alreadyShared?"Already shared today":todayInfo?`Today · ${todayInfo.stages} stage${todayInfo.stages===1?"":"s"} · ${todayInfo.runs} run${todayInfo.runs===1?"":"s"}`:"No rides today yet";
  const weekSub=busy?"Building your recap…":weekInfo?`This week · ${weekInfo.stages} stage${weekInfo.stages===1?"":"s"} · ${weekInfo.runs} run${weekInfo.runs===1?"":"s"}`:"No rides this week yet";
  const row=(title,sub,ready,onClick)=>(
    <button className="tap" disabled={!ready} onClick={onClick} style={{width:"100%",display:"flex",alignItems:"center",gap:14,padding:14,background:C.surface,border:`1px solid ${C.border}`,borderRadius:14,textAlign:"left",opacity:ready?1:0.55,marginBottom:10}}>
      <div style={{width:44,height:44,borderRadius:12,background:`${C.green}15`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.BarChart size={20} color={C.green}/></div>
      <div style={{flex:1}}><div style={{fontSize:15,fontWeight:700,color:C.text}}>{title}</div><div style={{fontSize:12,color:C.muted,marginTop:2}}>{sub}</div></div>
      <Icon.ChevronRight size={16} color={C.mutedL}/>
    </button>
  );
  return(
    <div style={{padding:"0 20px 28px"}}>
      <div style={{fontSize:17,fontWeight:700,color:C.text,marginBottom:14}}>New post</div>
      {row("Day recap",daySub,dayReady,onDayRecap)}
      {row("Week recap",weekSub,weekReady,onWeekRecap)}
    </div>
  );
}

function DayRecapPreviewSheet({recap,name,posting,onPost,onDismiss}){
  const [sharing,setSharing]=useState(false);
  return(
    <div style={{padding:"0 16px 22px"}}>
      <div style={{fontSize:17,fontWeight:700,color:C.text,marginBottom:4,padding:"0 4px"}}>{recap.days?"Share this week's ride?":"Share today's ride?"}</div>
      <div style={{fontSize:13,color:C.muted,marginBottom:12,padding:"0 4px"}}>Other riders on Rivl will see this in their feed.</div>
      <div style={{marginBottom:14}}><DayRecapCard recap={recap}/></div>
      <div style={{display:"flex",gap:10}}>
        <button className="tap" onClick={onDismiss} style={{flex:"0 0 auto",whiteSpace:"nowrap",background:"#fff",border:`1px solid ${C.border}`,borderRadius:12,padding:"13px 16px",color:C.muted,fontSize:14,fontWeight:600}}>Not now</button>
        <button className="tap" disabled={sharing} onClick={async()=>{setSharing(true);try{await shareRecapImage(recap,name);}catch(e){}setSharing(false);}} style={{flex:1.5,whiteSpace:"nowrap",background:"#fff",border:`1.5px solid ${C.blue}`,borderRadius:12,padding:"13px 8px",color:C.blue,fontSize:14,fontWeight:700}}>{sharing?"Making image…":"Share image"}</button>
        <button className="tap" disabled={posting} onClick={onPost} style={{flex:2,whiteSpace:"nowrap",background:C.blue,border:"none",borderRadius:12,padding:"13px 8px",color:"#fff",fontSize:14,fontWeight:700,opacity:posting?0.7:1}}>{posting?"Posting…":"Post to Feed"}</button>
      </div>
    </div>
  );
}

// ── App updates: "New update ready" banner + What's new sheet ──
// For each big update: change WHATS_NEW (id + text) AND public/version.json (same id).
const WHATS_NEW={
  id:"events-1",
  title:"Private courses and multi-day events",
  sub:"Plan rides with your mates: join codes, calendar invites and multi-day events.",
  items:[
    {k:"cal",t:"Private courses",s:"Make a course just for your mates and share a join code. Planned courses show with days to go"},
    {k:"flag",t:"Multi-day events",s:"Several days, different stages each day, with day results and an overall total"},
    {k:"cal",t:"Add to calendar",s:"Put a course or every day of an event in your calendar when you create or join it"},
    {k:"map",t:"Map and stage filters",s:"Filter the map and your stage list by difficulty, length, ridden or not, and live conditions"},
    {k:"flag",t:"Double levels",s:"Double blue, double red and double black stages"},
    {k:"ghost",t:"Ghost racing",s:"Race the stage record, your PB, your goal or a rival, and see live if you're up or down"},
    {k:"target",t:"Goal times",s:"Set a time to chase on any stage and see where it would put you"},
    {k:"flag",t:"Race day results",s:"Podium, stage positions and a share image after every race"},
    {k:"map",t:"Stage guide",s:"Live map on the race screen, and an alert if you go off the stage"},
    {k:"cloud",t:"Trail conditions",s:"Dry, damp or wet for every stage, 7 days ahead"},
    {k:"signal",t:"Works with no signal",s:"Open Rivl and race at trail centres with no signal"}
  ]
};
function WnIcon({k}){
  const p={width:22,height:22,viewBox:"0 0 24 24",fill:"none",stroke:C.blue,strokeWidth:1.8,strokeLinecap:"round",strokeLinejoin:"round"};
  if(k==="crown")return <TrophyCrown size={22} color={C.blue}/>;
  if(k==="map")return <Icon.Map size={22} color={C.blue}/>;
  if(k==="flag")return <svg {...p}><path d="M4 22V4"/><path d="M4 4h13l-2.5 4.5L17 13H4"/></svg>;
  if(k==="cloud")return <svg {...p}><path d="M7.2 18.5h10a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6 1.3 3.4 3.4 0 0 0 .1 6.7z"/></svg>;
  if(k==="signal")return <svg {...p}><path d="M2 8.8a15 15 0 0 1 20 0"/><path d="M5 12.6a10 10 0 0 1 14 0"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><circle cx="12" cy="20" r="1"/></svg>;
  if(k==="ghost")return <svg {...p}><path d="M5 21V11a7 7 0 0 1 14 0v10l-2.4-1.8-2.3 1.8-2.3-1.8-2.3 1.8-2.3-1.8z"/><circle cx="9.5" cy="11" r=".9" fill={C.blue}/><circle cx="14.5" cy="11" r=".9" fill={C.blue}/></svg>;
  if(k==="target")return <svg {...p}><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill={C.blue}/></svg>;
  if(k==="cal")return <svg {...p}><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>;
  return <svg {...p}><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>;
}
function useAppUpdates(user){
  const [pending,setPending]=useState(null);
  const [busy,setBusy]=useState(false);
  const [showNew,setShowNew]=useState(false);
  const uid=user?user.id:null;
  const uidRef=useRef(null);
  uidRef.current=uid;
  useEffect(()=>{
    window.__gateMajorCheck=async()=>{
      try{
        const res=await fetch("/version.json?_c="+Date.now(),{cache:"no-store"});
        if(!res.ok)return;
        const v=await res.json();
        const newer=!!(v&&v.major&&v.major!==WHATS_NEW.id);
        window.__gateMajorPending=newer&&!!uidRef.current;
        setPending(newer?{note:String(v.note||"")}:null);
      }catch(e){}
    };
    return()=>{window.__gateMajorCheck=null;window.__gateMajorPending=false;};
  },[]);
  useEffect(()=>{if(!pending||!uid)window.__gateMajorPending=false;else window.__gateMajorPending=true;},[pending,uid]);
  useEffect(()=>{
    if(!uid)return;
    let seen=null;
    try{seen=localStorage.getItem("gate_seen_major");}catch(e){return;}
    if(seen===WHATS_NEW.id)return;
    const mark=()=>{try{localStorage.setItem("gate_seen_major",WHATS_NEW.id);}catch(e){}};
    if(!seen&&user.created_at&&Date.now()-new Date(user.created_at).getTime()<86400000){mark();return;}
    const t=setTimeout(()=>{mark();setShowNew(true);},700);
    return()=>clearTimeout(t);
  },[uid]);
  const doUpdate=()=>{
    if(busy||navigator.onLine===false)return;
    setBusy(true);
    setTimeout(()=>{
      try{sessionStorage.setItem("gate_upd",String(Date.now()));}catch(e){}
      const u=new URL(window.location.href);u.searchParams.set("_v",Date.now());window.location.replace(u.toString());
    },500);
  };
  return(
    <>
      <style>{"@keyframes gateDrop{from{transform:translateY(-120%);opacity:0}to{transform:translateY(0);opacity:1}}@keyframes gateSpin{to{transform:rotate(360deg)}}"}</style>
      {pending&&uid&&(
        <div style={{position:"absolute",left:12,right:12,top:"calc(env(safe-area-inset-top, 0px) + 6px)",zIndex:250,background:C.text,borderRadius:16,padding:"12px 12px 12px 14px",display:"flex",alignItems:"center",gap:12,boxShadow:"0 8px 28px rgba(0,0,0,0.25)",animation:"gateDrop .35s cubic-bezier(.32,.72,0,1)"}}>
          <div style={{width:36,height:36,borderRadius:10,background:"rgba(255,255,255,0.12)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Lightning size={19} color="#fff"/></div>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:14,fontWeight:700,color:"#fff"}}>New update ready</div>
            {pending.note&&<div style={{fontSize:12,color:"rgba(255,255,255,0.65)",marginTop:1,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{pending.note}</div>}
          </div>
          <button className="tap" onClick={doUpdate} style={{background:C.blue,border:"none",borderRadius:999,padding:"8px 16px",color:"#fff",fontSize:13,fontWeight:700,minWidth:78,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",fontFamily:"inherit"}}>
            {busy?<span style={{width:14,height:14,border:"2px solid rgba(255,255,255,0.4)",borderTopColor:"#fff",borderRadius:"50%",display:"inline-block",animation:"gateSpin .7s linear infinite"}}/>:"Update"}
          </button>
        </div>
      )}
      {showNew&&(
        <>
          <div onClick={()=>setShowNew(false)} style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.3)",zIndex:300,animation:"fadeIn .2s"}}/>
          <div className="slide-up" style={{position:"absolute",left:0,right:0,bottom:0,zIndex:301,background:"#fff",borderRadius:"16px 16px 0 0",padding:"0 20px max(34px, env(safe-area-inset-bottom, 0px))",boxShadow:"0 -8px 30px rgba(0,0,0,0.12)"}}>
            <div style={{display:"flex",justifyContent:"center",padding:"10px 0 14px"}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div>
            <div style={{display:"inline-block",background:"#EFF4FF",color:C.blue,fontSize:11,fontWeight:800,letterSpacing:0.6,padding:"5px 10px",borderRadius:999}}>WHAT'S NEW</div>
            <div style={{fontSize:26,fontWeight:800,color:C.text,marginTop:12,letterSpacing:-0.3}}>{WHATS_NEW.title}</div>
            <div style={{fontSize:14,color:C.muted,marginTop:5,lineHeight:1.4}}>{WHATS_NEW.sub}</div>
            <div style={{margin:"14px 0 18px",borderTop:`1px solid ${C.border}`,paddingTop:6}}>
              {WHATS_NEW.items.map(it=>(
                <div key={it.k} style={{display:"flex",alignItems:"center",gap:14,padding:"11px 0"}}>
                  <div style={{width:42,height:42,borderRadius:12,background:"#EFF4FF",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><WnIcon k={it.k}/></div>
                  <div><div style={{fontSize:15,fontWeight:700,color:C.text}}>{it.t}</div><div style={{fontSize:13,color:C.muted,marginTop:2,lineHeight:1.3}}>{it.s}</div></div>
                </div>
              ))}
            </div>
            <button className="tap" onClick={()=>setShowNew(false)} style={{width:"100%",background:C.blue,border:"none",borderRadius:14,padding:16,color:"#fff",fontSize:15,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Let's ride</button>
          </div>
        </>
      )}
    </>
  );
}

export default function App(){
  const [tab,setTab]=useState("home");
  const [mapCenter,setMapCenter]=useState(DEFAULT_CENTER);
  const [flyToTrigger,setFlyToTrigger]=useState(null);
  const [zoom,setZoom]=useState(13);
  const [stages,setStages]=useState(SAMPLE_STAGES);
  const [stagesReady,setStagesReady]=useState(false); // the feed waits for your stages so cards don't flash the old style first
  useEffect(()=>{if(stages!==SAMPLE_STAGES)setStagesReady(true);},[stages]);
  useEffect(()=>{const t=setTimeout(()=>setStagesReady(true),4000);return()=>clearTimeout(t);},[]);
  const [courses,setCourses]=useState([]);const pubCourses=useMemo(()=>courses.filter(c=>c.privacy!=="private"&&c.privacy!=="group"),[courses]);const privCourses=useMemo(()=>courses.filter(c=>c.privacy==="private"||c.privacy==="group"),[courses]);   const [sheet,setSheet]=useState(null);
  const [editingCourse,setEditingCourse]=useState(null);
  const [showCourseBuilder,setShowCourseBuilder]=useState(false);
  const [stagesFilter,setStagesFilter]=useState("all");
  const [coursesFilter,setCoursesFilter]=useState("stages");
  const [courseVis,setCourseVis]=useState("public");const [showJoin,setShowJoin]=useState(false);const [createdCourse,setCreatedCourse]=useState(null);
  const [openCourseId,setOpenCourseId]=useState(null);
  const [coursePageId,setCoursePageId]=useState(null);
  const [courseStats,setCourseStats]=useState({});
  const [activeRace,setActiveRace]=useState(null);
  const [selectedStage,setSelectedStage]=useState(null);
  const [showSettings,setShowSettings]=useState(false);
  const [showProgress,setShowProgress]=useState(false);
  const [showGroups,setShowGroups]=useState(false);
  const [activeGroup,setActiveGroup]=useState(null);
  const [showH2h,setShowH2h]=useState(false);
  const [showFollow,setShowFollow]=useState(false);
  const [showTrophies,setShowTrophies]=useState(false);
  const [followerCount,setFollowerCount]=useState(null);
  const [recovering,setRecovering]=useState(false);
  const [followingCount,setFollowingCount]=useState(null);
  const [followTab,setFollowTab]=useState("Followers");
  const [h2hList,setH2hList]=useState([]);
  const [groupMapOpen,setGroupMapOpen]=useState(false);
  const [teamCalOpen,setTeamCalOpen]=useState(false);
  const [teamTrophOpen,setTeamTrophOpen]=useState(false);
  const [teamChatOpen,setTeamChatOpen]=useState(false);
  const [pickingGroup,setPickingGroup]=useState(null);
  const [pickingExistingIds,setPickingExistingIds]=useState([]);
  const [showBikeSetup,setShowBikeSetup]=useState(false);
  const [settings,setSettings]=useState(DEFAULT_SETTINGS);
  const saveSettings=async(s)=>{setSettings(s);if(!user)return;await supabase.from('profiles').update({category:(s.category==="men"||s.category==="women")?s.category:null,app_settings:{units:s.units,heightUnit:s.heightUnit,gpsAccuracy:s.gpsAccuracy,notifications:s.notifications,privacy:s.privacy}}).eq('id',user.id);};
  const [user,setUser]=useState(null);
  const updUi=useAppUpdates(user);
  const [inviteCode,setInviteCode]=useState(inviteRead);
  const [inviteMsg,setInviteMsg]=useState("");
    const feedCourse=(item)=>{const ctx=item.context||{};return courses.find(c=>String(c.id)===String(ctx.course_id))||courses.find(c=>(item.message||"").endsWith(": "+c.name))||null;};
    const openCourse=(c)=>{setOpenCourseId(c.id);setCoursePageId(c.id);setCoursesFilter('courses');setTab('stages');};
    const goToStage=(stageId)=>{
  const stage=stages.find(s=>String(s.id)===String(stageId));
  if(!stage){alert("Couldn't find that stage");return;}
  setSelectedStage(stage);
  setMapCenter({lat:stage.start.lat,lng:stage.start.lng});
  setZoom(15);
  setTab('map');
  };
  const handlePickStage=async(s)=>{
  if(pickingExistingIds.includes(s.id)){alert(`${s.name} is already in this group`);return;}
  if(!window.confirm(`Add "${s.name}" to ${pickingGroup.name}?`))return;
  const{error}=await supabase.from('group_stages').insert({group_id:pickingGroup.id,stage_id:s.id,added_by:user.id});
  if(error){alert(error.message);return;}
  setPickingExistingIds(prev=>[...prev,s.id]);
  };
  const [showAuth,setShowAuth]=useState(false);
  const [pendingShareStage,setPendingShareStage]=useState(null);
  const shareStageBusy=useRef(false);
  const [showNewPost,setShowNewPost]=useState(false);
  const [recapDraft,setRecapDraft]=useState(null);
  const [recapBusy,setRecapBusy]=useState(false);
  const [recapPosting,setRecapPosting]=useState(false);
  const [refreshTick,setRefreshTick]=useState(0);
  const{rows:titleRows,reload:reloadTitles}=useRivlTitles(user);
  useEffect(()=>{if(refreshTick)reloadTitles();},[refreshTick]);
  const myTitles=titlesOf(titleRows,user&&user.id);
  useEffect(()=>{if(!user)return;supabase.rpc('list_challenges').then(({data,error})=>{if(!error&&Array.isArray(data))setH2hList(data);});},[user,refreshTick,showH2h,activeRace]);
  const h2hRequests=h2hList.filter(c=>c.status==='pending'&&c.opponent_id===user?.id).length;
  const h2hActive=h2hList.filter(c=>c.status==='active').length;
  const [gRideList,setGRideList]=useState([]);
  useEffect(()=>{if(!user)return;supabase.rpc('list_group_rides').then(({data,error})=>{if(!error&&Array.isArray(data))setGRideList(data);});},[user,refreshTick,showH2h,activeRace]);
  const gInvites=gRideList.filter(g=>g.my_status==='invited').length;
  const gActiveCount=gRideList.filter(g=>g.my_status==='joined'&&g.status==='active').length;
  const challengeBadge=h2hRequests+gInvites;
  const [h2hFromFeed,setH2hFromFeed]=useState(false);
  const [h2hStart,setH2hStart]=useState(null);
  useEffect(()=>{if(!user)return;supabase.rpc('follow_counts').then(({data,error})=>{if(!error&&data)setFollowerCount(data.followers);});},[user,refreshTick,showFollow]);
  useEffect(()=>{if(!user)return;supabase.rpc('list_connections').then(({data,error})=>{if(!error&&data)setFollowingCount((data.following||[]).length);});},[user,refreshTick,showFollow]);
    useEffect(()=>{
  const onVisible=()=>{if(document.visibilityState==="visible"){syncOfflineTimes().then(()=>setRefreshTick(t=>t+1));}};
  document.addEventListener('visibilitychange',onVisible);
  window.addEventListener('pageshow',onVisible);
  window.addEventListener('online',onVisible);
  return()=>{document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('pageshow',onVisible);window.removeEventListener('online',onVisible);};
  },[]);

  useEffect(()=>{if(!user)return;supabase.from('profiles').select('display_name,avatar_url,category,app_settings,bike_name,rider_weight,tire_dry_front,tire_dry_rear,tire_wet_front,tire_wet_rear,shock_mode,shock_psi,shock_spring_rate,shock_lsc,shock_hsc,shock_lsr,shock_hsr,shock_hsb,shock_tokens,shock_sag,fork_mode,fork_psi,fork_spring_rate,fork_lsc,fork_hsc,fork_lsr,fork_hsr,fork_hsb,fork_tokens,fork_sag,bike_notes,fork_notes,shock_notes').eq('id',user.id).single().then(({data})=>{if(data)setSettings(prev=>({...prev,displayName:data.display_name||prev.displayName,category:data.category||"none",avatarUrl:data.avatar_url||null,...(data.app_settings||{}),bikeName:data.bike_name??prev.bikeName,riderWeight:data.rider_weight??prev.riderWeight,tireDryFront:data.tire_dry_front??prev.tireDryFront,tireDryRear:data.tire_dry_rear??prev.tireDryRear,tireWetFront:data.tire_wet_front??prev.tireWetFront,tireWetRear:data.tire_wet_rear??prev.tireWetRear,shockMode:data.shock_mode??prev.shockMode,shockPsi:data.shock_psi??prev.shockPsi,shockSpringRate:data.shock_spring_rate??prev.shockSpringRate,shockLsc:data.shock_lsc??prev.shockLsc,shockHsc:data.shock_hsc??prev.shockHsc,shockLsr:data.shock_lsr??prev.shockLsr,shockHsr:data.shock_hsr??prev.shockHsr,shockHsb:data.shock_hsb??prev.shockHsb,shockTokens:data.shock_tokens??prev.shockTokens,shockSag:data.shock_sag??prev.shockSag,forkMode:data.fork_mode??prev.forkMode,forkPsi:data.fork_psi??prev.forkPsi,forkSpringRate:data.fork_spring_rate??prev.forkSpringRate,forkLsc:data.fork_lsc??prev.forkLsc,forkHsc:data.fork_hsc??prev.forkHsc,forkLsr:data.fork_lsr??prev.forkLsr,forkHsr:data.fork_hsr??prev.forkHsr,forkHsb:data.fork_hsb??prev.forkHsb,forkTokens:data.fork_tokens??prev.forkTokens,forkSag:data.fork_sag??prev.forkSag,bikeNotes:data.bike_notes??prev.bikeNotes,forkNotes:data.fork_notes??prev.forkNotes,shockNotes:data.shock_notes??prev.shockNotes}));});},[user,refreshTick]);
  const [bikes,setBikes]=useState([]);
  const [activeBikeId,setActiveBikeId]=useState(null);
  useEffect(()=>{ACTIVE_BIKE_ID=activeBikeId;},[activeBikeId]);
  useEffect(()=>{
    if(!user)return;
    supabase.from('bikes').select('id,name,setup,bike_type,created_at').order('created_at',{ascending:true}).then(({data})=>{if(data)setBikes(data);});
    supabase.from('profiles').select('active_bike_id').eq('id',user.id).single().then(({data})=>{if(data)setActiveBikeId(data.active_bike_id||null);});
  },[user,refreshTick]);
  const deleteStage=async(id)=>{
    if(!window.confirm("Delete this stage?"))return;
    await supabase.from('stages').delete().eq('id',id).eq('created_by',user.id);
    setStages(prev=>prev.filter(s=>s.id!==id));
    setSelectedStage(null);
  };
  const [showHowTo,setShowHowTo]=useState(false);
  useEffect(()=>{
    if(!user)return;
    try{if(!localStorage.getItem(HOWTO_KEY(user.id)))setShowHowTo(true);}catch(e){}
  },[user&&user.id]);
  const closeHowTo=()=>{try{localStorage.setItem(HOWTO_KEY(user&&user.id),"1");}catch(e){}setShowHowTo(false);};
  const containerRef=useRef(null);
  const wakeLockRef=useRef(null);
  const [mapSize,setMapSize]=useState({w:390,h:844});
  const [userPos,setUserPos]=useState(DEFAULT_CENTER);
  const [userHeading,setUserHeading]=useState(null);

    // location: new riders see the intro first; after that the map follows you
  const [locGo,setLocGo]=useState(()=>{try{return localStorage.getItem(LOC_KEY)==="asked";}catch(e){return true;}});
  const [locIntro,setLocIntro]=useState(false);
  const locState=useLocState();
  useEffect(()=>{
    if(locGo)return;
    let key=null;try{key=localStorage.getItem(LOC_KEY);}catch(e){}
    const decide=st=>{
      if(st==="granted"||st==="denied"){try{localStorage.setItem(LOC_KEY,"asked");}catch(e){}if(st==="denied")setLocState("blocked");setLocGo(true);}
      else if(key==="skipped")setLocState("skipped");
      else setLocIntro(true);
    };
    try{navigator.permissions.query({name:"geolocation"}).then(p=>decide(p.state),()=>decide("prompt"));}catch(e){decide("prompt");}
  },[locGo]);
  useEffect(()=>{if(locGo||locState)return;let k=null;try{k=localStorage.getItem(LOC_KEY);}catch(e){}if(k==="asked")setLocGo(true);},[locState]); // tapped Turn on from the banner
  useEffect(()=>{if(!navigator.geolocation||!locGo)return;let centered=false;const id=navigator.geolocation.watchPosition(pos=>{setLocState(null);const loc={lat:pos.coords.latitude,lng:pos.coords.longitude};setUserPos(loc);if(typeof pos.coords.heading==='number'&&!isNaN(pos.coords.heading))setUserHeading(pos.coords.heading);if(!centered){setMapCenter(loc);centered=true;}},err=>{console.log(err);if(err&&err.code===1)setLocState("blocked");},{enableHighAccuracy:true,maximumAge:2000,timeout:10000});return()=>navigator.geolocation.clearWatch(id);},[locGo,locState]);

useEffect(()=>{window.__gateBusy=!!activeRace;return()=>{window.__gateBusy=false;};},[activeRace]);
useEffect(()=>{
  const loaded=Array.from(document.scripts).map(s=>s.src).find(s=>/\/assets\/index-[^/]+\.js/.test(s))||"";
  if(!loaded)return;
  let checking=false;
  const check=async()=>{
    if(checking||document.visibilityState!=="visible")return;
    checking=true;
    try{
      const res=await fetch("/?_c="+Date.now(),{cache:"no-store"});
      const m=(await res.text()).match(/\/assets\/index-[^"'\s]+\.js/);
      if(window.__gateMajorCheck)await window.__gateMajorCheck();
      if(m&&!loaded.endsWith(m[0])&&!window.__gateBusy&&!window.__gateMajorPending&&!document.querySelector(".slide-up")){
        let last=0;try{last=Number(sessionStorage.getItem("gate_upd")||0);}catch(e){}
        if(Date.now()-last>60000){
          try{sessionStorage.setItem("gate_upd",String(Date.now()));}catch(e){}
          const u=new URL(window.location.href);u.searchParams.set("_v",Date.now());window.location.replace(u.toString());
        }
      }
    }catch(e){}
    checking=false;
  };
  check();
  document.addEventListener("visibilitychange",check);
  window.addEventListener("pageshow",check);
  const t=setInterval(check,300000);
  return()=>{document.removeEventListener("visibilitychange",check);window.removeEventListener("pageshow",check);clearInterval(t);};
},[]);
useEffect(()=>{
  if(!activeRace)return;
  let stopped=false;
  const grab=async()=>{
    if(stopped||!('wakeLock' in navigator)||document.visibilityState!=="visible")return;
    if(wakeLockRef.current&&!wakeLockRef.current.released)return;
    try{
      const lock=await navigator.wakeLock.request('screen');
      if(stopped){lock.release().catch(()=>{});return;}
      wakeLockRef.current=lock;
    }catch(err){console.log(err);}
  };
  const onVis=()=>{
    if(document.visibilityState==="visible")grab(); // the phone drops the lock when you leave the app, so take it back
    else logEvent(user?.id,"race_backgrounded","GATE left the screen during a run",null);
  };
  grab();
  document.addEventListener("visibilitychange",onVis);
  return()=>{
    stopped=true;
    document.removeEventListener("visibilitychange",onVis);
    if(wakeLockRef.current){wakeLockRef.current.release().catch(()=>{});wakeLockRef.current=null;}
  };
},[activeRace]);
  
  useEffect(()=>{const el=containerRef.current;if(!el)return;const ro=new ResizeObserver(e=>setMapSize({w:e[0].contentRect.width,h:e[0].contentRect.height}));ro.observe(el);setMapSize({w:el.clientWidth,h:el.clientHeight});return()=>ro.disconnect();},[]);
  useEffect(()=>{
  supabase.auth.getSession().then(({data:{session}})=>setUser(session?.user??storedAuthUser())).catch(()=>setUser(storedAuthUser()));
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{}); // lets Rivl open with no signal
  const {data:{subscription}}=supabase.auth.onAuthStateChange((ev,session)=>{if(ev==="PASSWORD_RECOVERY")setRecovering(true);setUser(session?.user??(ev==="SIGNED_OUT"?null:storedAuthUser()));});
  return()=>subscription.unsubscribe();
},[]);
useEffect(()=>{if(!user)return;supabase.from('stages').select('*').or(`privacy.eq.public,created_by.eq.${user.id}`).then(async({data})=>{if(!data)return;const{data:times}=await supabase.from('stage_times').select('stage_id,time_ms').eq('user_id',user.id);const bests={};if(times)times.forEach(t=>{if(!bests[t.stage_id]||t.time_ms<bests[t.stage_id])bests[t.stage_id]=t.time_ms;});setStages(prev=>{const prevCrById={};prev.forEach(s=>{prevCrById[s.id]=s.cr;});return data.map(s=>({id:s.id,name:s.name,note:s.note||'',privacy:s.privacy,difficulty:s.difficulty||'blue',built_by:s.built_by||null,created_by:s.created_by,start:{lat:s.start_lat,lng:s.start_lng},finish:{lat:s.finish_lat,lng:s.finish_lng},line_coords:s.line_coords||null,time:bests[s.id]||null,cr:prevCrById[s.id]||false}));});});},[user,refreshTick]);
    const stageIdsKey=useMemo(()=>stages.map(s=>s.id).join(','),[stages]);
  useEffect(()=>{
    if(!user||!stageIdsKey)return;
    const ids=stageIdsKey.split(',');
    supabase.from('stage_times').select('stage_id,user_id,time_ms').in('stage_id',ids).then(({data})=>{
      if(!data)return;
      const bestByStage={};
      data.forEach(t=>{if(!bestByStage[t.stage_id]||t.time_ms<bestByStage[t.stage_id].time_ms){bestByStage[t.stage_id]={user_id:t.user_id,time_ms:t.time_ms};}});
      setStages(prev=>prev.map(s=>{
        const best=bestByStage[s.id];
        const isCR=!!(best&&best.user_id===user.id);
        return s.cr===isCR?s:{...s,cr:isCR};
      }));
    });
  },[stageIdsKey,user,refreshTick]);

  
    useEffect(()=>{if(!user)return;supabase.from('courses').select('*').then(({data})=>{if(data)setCourses(data.map(c=>({id:c.id,name:c.name,privacy:c.privacy,mode:c.mode,created_by:c.created_by,stageIds:c.stage_ids,feedStops:c.feed_stops||[],joinCode:c.join_code||null,eventDate:c.event_date||null,days:Array.isArray(c.days)?c.days.map(d=>({date:d.date,stageIds:d.stage_ids||[]})):null,times:{},bestPerStage:{}})));});},[user,refreshTick]);
  const [courseResults,setCourseResults]=useState([]);    const [courseCRCount,setCourseCRCount]=useState(0);
  const [courseCRList,setCourseCRList]=useState([]);
  const [expandedCRCourse,setExpandedCRCourse]=useState(null);
  const courseIdsKey=useMemo(()=>courses.map(c=>c.id).join(','),[courses]);
  useEffect(()=>{
    if(!user||!courseIdsKey)return;
    const ids=courseIdsKey.split(',');
    supabase.from('course_results').select('course_id,user_id,total_time_ms').in('course_id',ids).then(({data})=>{
      if(!data)return;
      const bestByCourse={};
      data.forEach(r=>{if(!bestByCourse[r.course_id]||r.total_time_ms<bestByCourse[r.course_id].total_time_ms){bestByCourse[r.course_id]={user_id:r.user_id,total_time_ms:r.total_time_ms};}});
      const per={};data.forEach(r=>{const c=per[r.course_id]=per[r.course_id]||{};if(c[r.user_id]==null||r.total_time_ms<c[r.user_id])c[r.user_id]=r.total_time_ms;});
      const cst={};Object.keys(per).forEach(cid=>{const c=per[cid],m=c[user.id],all=Object.values(c).sort((a,b)=>a-b);cst[cid]={mine:m??null,pos:m!=null?all.indexOf(m)+1:null,n:all.length};});
      setCourseStats(cst);
      const mine=Object.entries(bestByCourse).filter(([,b])=>b.user_id===user.id);
      setCourseCRCount(mine.length);
            setCourseCRList(mine.map(([cid,b])=>{
        const course=courses.find(c=>String(c.id)===String(cid));
        return course?{id:course.id,name:course.name,stageIds:course.stageIds,totalTime:b.total_time_ms}:null;
      }).filter(Boolean));
    });
  },[courseIdsKey,user,courses,refreshTick]);
  useEffect(()=>{if(!user)return;supabase.from('course_results').select('id,total_time_ms,mode,completed_at,courses(name,stage_ids)').eq('user_id',user.id).order('completed_at',{ascending:false}).then(({data})=>{if(data)setCourseResults(data.map(r=>({id:r.id,name:r.courses?.name||'Course',date:new Date(r.completed_at).toLocaleDateString('en-GB',{day:'numeric',month:'short'}),stages:r.courses?.stage_ids?.length||0,mode:r.mode,totalTime:r.total_time_ms,pos:null})));});},[user]);

    const [recentStageTimes,setRecentStageTimes]=useState([]);
    const [streak,setStreak]=useState(null);
    useEffect(()=>{if(!user)return;supabase.rpc('my_weekly_streak',{p_tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}).then(({data,error})=>{if(error){console.log('streak failed',error.message);return;}const r=Array.isArray(data)?data[0]:data;if(r)setStreak({cur:r.current_streak,best:r.best_streak,rode:r.rode_this_week});});},[user,refreshTick]);
const [feed,setFeedRaw]=useState([]);
const [feedLoaded,setFeedLoaded]=useState(false);
const setFeed=v=>{setFeedLoaded(true);setFeedRaw(v);};
const feedReady=feedLoaded&&stagesReady;
useEffect(()=>{if(!user)return;const loadFeed=cols=>supabase.from('app_events').select(cols).in('event_type',FEED_TYPES).order('created_at',{ascending:false}).limit(50);loadFeed('id,event_type,message,created_at,stage_id,context,profiles(display_name,avatar_url)').then(async({data,error})=>{let rows=data;if(error){console.log('feed query failed, retrying without the rider name lookup',error);logEvent(user.id,'feed_error',error.message||String(error),null,{code:error.code});const r=await supabase.from('app_events').select('id,event_type,message,created_at,stage_id,user_id').in('event_type',FEED_TYPES).order('created_at',{ascending:false}).limit(50);rows=r.data;if(r.error)logEvent(user.id,'feed_error_retry',r.error.message||String(r.error),null,{code:r.error.code});}if(rows)setFeed(rows.map(e=>({id:e.id,event_type:e.event_type,message:e.message,stage_id:e.stage_id,userName:e.profiles?.display_name||'Rider',avatarUrl:e.profiles?.avatar_url||null,context:e.context,ago:timeAgo(e.created_at)})));});},[user,refreshTick]);
  const [pushState,setPushState]=useState('hidden');
useEffect(()=>{
  if(!user)return;
  if(pushSupported()){
    if(Notification.permission==='granted'){setPushState('hidden');savePushSubscription().catch(e=>console.log('push save failed',e));}
    else if(Notification.permission==='default')setPushState('prompt');
    else setPushState('hidden');
  }else if(isIOS()&&!isStandalone()){
    let dismissed=false;try{dismissed=!!localStorage.getItem('gate_ios_hint_dismissed');}catch(e){}
    setPushState(dismissed?'hidden':'ios');
  }else setPushState('hidden');
},[user?.id]);
const turnOnNotifications=async()=>{
  const r=await enablePush();
  if(r.ok)setPushState('done');
  else if(r.reason==='denied')setPushState('hidden');
  else alert("Couldn't turn on notifications: "+r.reason);
};
const dismissIosHint=()=>{try{localStorage.setItem('gate_ios_hint_dismissed','1');}catch(e){}setPushState('hidden');};
 const [rivals,setRivals]=useState([]);
const rivalStageKey=useMemo(()=>stages.filter(s=>s.time).map(s=>s.id).join(','),[stages]);
useEffect(()=>{
  if(!user||!rivalStageKey){setRivals([]);return;}
  const ids=rivalStageKey.split(',');
  supabase.from('stage_times').select('stage_id,user_id,time_ms,profiles(display_name)').in('stage_id',ids).then(({data})=>{
    if(!data)return;
    const byStage={};
    data.forEach(t=>{
      const st=(byStage[t.stage_id]=byStage[t.stage_id]||{});
      const cur=st[t.user_id];
      if(!cur||t.time_ms<cur.time)st[t.user_id]={user_id:t.user_id,time:t.time_ms,name:(t.profiles&&t.profiles.display_name)||'Rider'};
    });
    const cards=[];
    Object.keys(byStage).forEach(stageId=>{
      const list=Object.values(byStage[stageId]).sort((a,b)=>a.time-b.time);
      const idx=list.findIndex(e=>e.user_id===user.id);
      if(idx<0)return;
      const me=list[idx];
      const limit=Math.max(2000,me.time*0.05);
      const stage=stages.find(s=>String(s.id)===String(stageId));
      if(!stage)return;
      const ahead=idx>0?list[idx-1]:null;
      const behind=idx<list.length-1?list[idx+1]:null;
      const aGap=ahead?me.time-ahead.time:Infinity;
      const bGap=behind?behind.time-me.time:Infinity;
      if(aGap<=limit&&aGap<=bGap)cards.push({key:stageId+'a',kind:'chase',stageId,stageName:stage.name,name:ahead.name.split(' ')[0],gap:aGap});
      else if(bGap<=limit)cards.push({key:stageId+'b',kind:'defend',stageId,stageName:stage.name,name:behind.name.split(' ')[0],gap:bGap,pos:idx+1});
    });
    cards.sort((a,b)=>a.gap-b.gap);
    setRivals(cards.slice(0,3));
  });
},[rivalStageKey,user,refreshTick]);
const [diffFilter,setDiffFilter]=useState({});
const [mf,setMf]=useState(MF_DEFAULT);
const mfCond=useStageConds(stages,mf.cond!=='any');
const [sortMode,setSortMode]=useState('popular');
const [toRide,setToRide]=useState({});
const [showToRide,setShowToRide]=useState(false);
const [trMsg,setTrMsg]=useState("");
useEffect(()=>{
  if(!user)return;
  let off=false;
  supabase.from('to_ride').select('stage_id').eq('user_id',user.id).then(({data,error})=>{if(off||error||!data)return;const o={};data.forEach(r=>{o[String(r.stage_id)]=true;});setToRide(o);});
  return()=>{off=true;};
},[user&&user.id]);
const trFlash=m=>{setTrMsg(m);clearTimeout(window.__trT);window.__trT=setTimeout(()=>setTrMsg(""),1600);};
const toggleToRide=async s=>{
  if(!user||!s)return;
  const id=String(s.id),had=!!toRide[id];
  setToRide(o=>{const n={...o};if(had)delete n[id];else n[id]=true;return n;});
  trFlash(had?"Removed from To ride":"Added to To ride");
  const r=had?await supabase.from('to_ride').delete().eq('user_id',user.id).eq('stage_id',id):await supabase.from('to_ride').upsert({user_id:user.id,stage_id:id},{onConflict:'user_id,stage_id'});
  if(r&&r.error){setToRide(o=>{const n={...o};if(had)n[id]=true;else delete n[id];return n;});trFlash("Couldn't save, try again");}
};
const toRideStages=stages.filter(s=>toRide[String(s.id)]&&!s.time);
const [stageRides,setStageRides]=useState({});
useEffect(()=>{
  if(!user||!stageIdsKey)return;
  const since=new Date();since.setDate(since.getDate()-30);
  supabase.from('stage_times').select('stage_id').in('stage_id',stageIdsKey.split(',')).gte('created_at',since.toISOString()).then(({data})=>{
    if(!data)return;
    const counts={};
    data.forEach(t=>{counts[t.stage_id]=(counts[t.stage_id]||0)+1;});
    setStageRides(counts);
  });
},[stageIdsKey,user,refreshTick]);
const [notifications,setNotifications]=useState([]);
const [showNotifications,setShowNotifications]=useState(false);
const [trophyCounts,setTrophyCounts]=useState(null);
useEffect(()=>{if(!user)return;supabase.rpc('list_trophy_h2h').then(({data,error})=>{if(error||!Array.isArray(data))return;setTrophyCounts({gold:data.filter(r=>r.result!=="lost").length,silver:data.filter(r=>r.result==="lost").length,bronze:0});});},[user,refreshTick]);
useEffect(()=>{if(!user)return;supabase.from('notifications').select('*').eq('user_id',user.id).order('created_at',{ascending:false}).limit(50).then(({data})=>{if(data)setNotifications(data);});},[user,refreshTick]);
const shownNotifications=notifications.filter(n=>!(n.kind==='new_follower'&&settings.notifications&&settings.notifications.newFollower===false));
const unreadCount=shownNotifications.filter(n=>!n.read_at).length;
const markNotificationRead=(id)=>{
  const now=new Date().toISOString();
  setNotifications(prev=>prev.map(n=>n.id===id?{...n,read_at:now}:n));
  supabase.from('notifications').update({read_at:now}).eq('id',id).then(()=>{});
};
const markAllNotificationsRead=()=>{
  const now=new Date().toISOString();
  setNotifications(prev=>prev.map(n=>n.read_at?n:{...n,read_at:now}));
  supabase.from('notifications').update({read_at:now}).eq('user_id',user.id).is('read_at',null).then(()=>{});
};
const openNotification=(n)=>{
  if(!n.read_at)markNotificationRead(n.id);
  setShowNotifications(false);
  if(n.kind==='new_follower'){setFollowTab("Followers");setShowFollow(true);}
  else if(n.kind==='course_record_lost'){setCoursesFilter('courses');setTab('stages');}
  else if(n.stage_id)goToStage(n.stage_id);
}; 
const [todayStageTimes,setTodayStageTimes]=useState([]);
const [daySharedToday,setDaySharedToday]=useState(false);
const [weekInfo,setWeekInfo]=useState(null);
useEffect(()=>{if(!user)return;weekRecapInfo(user).then(setWeekInfo).catch(()=>{});},[user,refreshTick]);
useEffect(()=>{if(!user)return;const startOfDay=new Date();startOfDay.setHours(0,0,0,0);supabase.from('stage_times').select('time_ms,stage_id').eq('user_id',user.id).gte('created_at',startOfDay.toISOString()).then(({data})=>{if(data)setTodayStageTimes(data);});supabase.from('app_events').select('id,context').eq('user_id',user.id).eq('event_type','day_recap').gte('created_at',startOfDay.toISOString()).then(({data})=>{setDaySharedToday(!!(data&&data.some(r=>!(r.context&&r.context.days))));});},[user,refreshTick]);
const openDayRecap=async()=>{
  if(recapBusy)return;setRecapBusy(true);
  const r=await computeDayRecap(user,stages).catch(()=>null);
  setRecapBusy(false);
  if(!r){alert("No rides found for today yet.");return;}
  setShowNewPost(false);setRecapDraft(r);
};
const openWeekRecap=async()=>{
  if(recapBusy)return;setRecapBusy(true);
  const r=await computeDayRecap(user,stages,recapWeekStart()).catch(()=>null);
  setRecapBusy(false);
  if(!r){alert("No rides found this week yet.");return;}
  setShowNewPost(false);setRecapDraft(r);
};
const postDayRecap=async()=>{
  if(!recapDraft||recapPosting)return;setRecapPosting(true);
  const n=recapDraft.stages.length;
  const{error}=await supabase.from('app_events').insert({user_id:user.id,event_type:'day_recap',message:recapDraft.days?`rode ${n} stage${n===1?'':'s'} this week · ${recapTotal(recapDraft.total_time_ms)}`:`rode ${n} stage${n===1?'':'s'} today · ${formatTime(recapDraft.total_time_ms)}`,stage_id:null,context:recapDraft});
  setRecapPosting(false);
  if(error){console.log('day recap post failed',error);alert("Couldn't post your recap: "+error.message);return;}
  setRecapDraft(null);if(!recapDraft.days)setDaySharedToday(true);setRefreshTick(t=>t+1);
};
  const [todayKey,setTodayKey]=useState(new Date().toDateString());
  useEffect(()=>{
    const check=()=>{const now=new Date().toDateString();setTodayKey(prev=>prev!==now?now:prev);};
    document.addEventListener('visibilitychange',check);
    const interval=setInterval(check,60000);
    return()=>{document.removeEventListener('visibilitychange',check);clearInterval(interval);};
  },[]);
  useEffect(()=>{if(!user)return;const since=new Date();since.setDate(since.getDate()-83);since.setHours(0,0,0,0);supabase.from('stage_times').select('stage_id,time_ms,created_at,bike_id').eq('user_id',user.id).gte('created_at',since.toISOString()).then(({data})=>{if(data)setRecentStageTimes(data);});},[user,refreshTick]);

    const weeklyActivity=useMemo(()=>{
    const monday=getMonday(new Date());
    const days=[];
    for(let i=0;i<7;i++){const d=new Date(monday);d.setDate(d.getDate()+i);days.push(d);}
    const dayKeys=days.map(d=>d.toDateString());
    const dayLabels=days.map(d=>d.toLocaleDateString('en-GB',{weekday:'narrow'}));
    const distByDay={};
    dayKeys.forEach(k=>distByDay[k]=0);
    recentStageTimes.forEach(t=>{
      const stage=stages.find(s=>s.id===t.stage_id);
      if(!stage)return;
      const key=new Date(t.created_at).toDateString();
      if(key in distByDay)distByDay[key]+=haversine(stage.start,stage.finish);
    });
    return{meters:dayKeys.map(k=>distByDay[k]),dayLabels};
  },[stages,recentStageTimes,todayKey]);
  
    const pastWeeks=useMemo(()=>{
    const thisMonday=getMonday(new Date());
    const buckets=[];
    for(let w=11;w>=0;w--){
      const start=new Date(thisMonday);
      start.setDate(start.getDate()-w*7);
      const end=new Date(start);
      end.setDate(end.getDate()+6);
      end.setHours(23,59,59,999);
      buckets.push({start,end,stages:0,mins:0});
    }
    recentStageTimes.forEach(t=>{
      const created=new Date(t.created_at);
      const bucket=buckets.find(b=>created>=b.start&&created<=b.end);
      if(bucket){bucket.stages+=1;bucket.mins+=t.time_ms/60000;}
    });
    return buckets.map(b=>({stages:b.stages,mins:Math.round(b.mins)}));
  },[recentStageTimes,todayKey]);

const weekStatsByType=useMemo(()=>{
  const typeOf={};
  bikes.forEach(b=>{typeOf[b.id]=b.bike_type||'enduro';});
  const best={};
  const runs=[...recentStageTimes].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)).map(t=>{
    const prev=best[t.stage_id];
    const isPb=prev!==undefined&&t.time_ms<prev;
    if(prev===undefined||t.time_ms<prev)best[t.stage_id]=t.time_ms;
    return{...t,isPb,type:t.bike_id?(typeOf[t.bike_id]||null):null};
  });
  const build=list=>{
    const thisMonday=getMonday(new Date());
    const buckets=[];
    for(let wk=11;wk>=0;wk--){
      const start=new Date(thisMonday);
      start.setDate(start.getDate()-wk*7);
      const end=new Date(start);
      end.setDate(end.getDate()+6);
      end.setHours(23,59,59,999);
      buckets.push({start,end,stageSet:new Set(),runs:0,mins:0,pbs:0,days:[false,false,false,false,false,false,false]});
    }
    list.forEach(t=>{
      const created=new Date(t.created_at);
      const bucket=buckets.find(b=>created>=b.start&&created<=b.end);
      if(!bucket)return;
      bucket.stageSet.add(t.stage_id);
      bucket.runs+=1;
      bucket.mins+=t.time_ms/60000;
      if(t.isPb)bucket.pbs+=1;
      const dayIdx=Math.round((new Date(created.getFullYear(),created.getMonth(),created.getDate())-new Date(bucket.start.getFullYear(),bucket.start.getMonth(),bucket.start.getDate()))/86400000);
      if(dayIdx>=0&&dayIdx<7)bucket.days[dayIdx]=true;
    });
    return buckets.map(b=>({stages:b.stageSet.size,runs:b.runs,mins:Math.round(b.mins),pbs:b.pbs,days:b.days}));
  };
  return{all:build(runs),enduro:build(runs.filter(r=>r.type==='enduro')),dh:build(runs.filter(r=>r.type==='dh')),ebike:build(runs.filter(r=>r.type==='ebike'))};
},[recentStageTimes,bikes,todayKey]);
const weekStats=weekStatsByType.all;

  const dragRef=useRef(null),pinchRef=useRef(null);
  const onTouchStart=useCallback(e=>{if(e.touches.length===2){return;}else{dragRef.current={x:e.touches[0].clientX,y:e.touches[0].clientY,center:{...mapCenter}};pinchRef.current=null;}},[mapCenter,zoom]);
  const onTouchMove=useCallback(e=>{e.preventDefault();if(e.touches.length===1&&dragRef.current){const dx=e.touches[0].clientX-dragRef.current.x,dy=e.touches[0].clientY-dragRef.current.y,scale=Math.pow(2,zoom)*256,mercY=Math.log(Math.tan(Math.PI/4+(dragRef.current.center.lat*Math.PI)/360)),newMercY=mercY+(dy/scale)*Math.PI*2;setMapCenter({lng:dragRef.current.center.lng-(dx/scale)*360,lat:((Math.atan(Math.exp(newMercY))*2-Math.PI/2)*180)/Math.PI});}},[zoom]);
  const onTouchEnd=()=>{dragRef.current=null;pinchRef.current=null;};
  const mouseRef=useRef(null);
  const onMouseDown=e=>{mouseRef.current={x:e.clientX,y:e.clientY,center:{...mapCenter}};};
  const onMouseMove=e=>{if(!mouseRef.current)return;const dx=e.clientX-mouseRef.current.x,dy=e.clientY-mouseRef.current.y,scale=Math.pow(2,zoom)*256,mercY=Math.log(Math.tan(Math.PI/4+(mouseRef.current.center.lat*Math.PI)/360)),newMercY=mercY+(dy/scale)*Math.PI*2;setMapCenter({lng:mouseRef.current.center.lng-(dx/scale)*360,lat:((Math.atan(Math.exp(newMercY))*2-Math.PI/2)*180)/Math.PI});};
  const onMouseUp=()=>{mouseRef.current=null;};
  const onWheel=e=>{e.preventDefault();setZoom(z=>Math.max(8,Math.min(18,z-e.deltaY*0.003)));};    const [proximityFilter,setProximityFilter]=useState("nearby");
  const diffKeys=Object.keys(diffFilter);
  const filteredStages=stages.filter(s=>stagesFilter==="all"||s.privacy===stagesFilter).filter(s=>proximityFilter==="explore"||haversine(userPos,s.start)<=32187).filter(s=>diffKeys.length===0||diffFilter[s.difficulty||'blue']).filter(s=>mfMatch(s,mf,mfCond.conds,settings.units)).sort((a,b)=>sortMode==='popular'?((stageRides[b.id]||0)-(stageRides[a.id]||0)):(haversine(userPos,a.start)-haversine(userPos,b.start)));
const mapShown=stages.filter(s=>(diffKeys.length===0||diffFilter[s.difficulty||'blue'])&&mfMatch(s,mf,mfCond.conds,settings.units));
  const mapVisIds=mfActiveCount({},mf)>0?mapShown.map(s=>String(s.id)):null;
  const popularStages=[...filteredStages].sort((a,b)=>(stageRides[b.id]||0)-(stageRides[a.id]||0)).filter(s=>(stageRides[s.id]||0)>0).slice(0,4);
  const [mapSearchQuery,setMapSearchQuery]=useState("");
  const mapSearchResults=mapSearchQuery.trim()?stages.filter(s=>s.name.toLowerCase().includes(mapSearchQuery.trim().toLowerCase())).slice(0,6):[];

    const TABS=[{id:"home",label:"Home",Ic:Icon.Home},{id:"map",label:"Map",Ic:Icon.Map},{id:"stages",label:"Stages",Ic:Icon.Lightning},{id:"profile",label:"Profile",Ic:Icon.User}];
    if(recovering&&user)return <NewPasswordScreen recovery onDone={()=>setRecovering(false)}/>;
    if(!user)return(
    <div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",overflow:"hidden"}}>
      <style>{STYLES}</style>
      <Analytics/>
      <AuthScreen invited={!!inviteCode}/>
    </div>
  );

    // Settings screen overlay
  if(showSettings)return(
    <div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",overflow:"hidden",fontFamily:"'Inter',sans-serif"}}>
      <style>{STYLES}</style>
      <div style={{height:44,background:"#fff"}}/>
           <SettingsScreen settings={settings} onSave={saveSettings} 
onBack={()=>setShowSettings(false)} onHowTo={()=>setShowHowTo(true)}/>
      {showHowTo&&<HowItWorksScreen onClose={closeHowTo}/>}
</div>
);

// Bike Setup screen overlay
if(showFollow)return(
<div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",overflow:"hidden",fontFamily:"'Inter',sans-serif",background:"#fff"}}>
<style>{STYLES}</style>
<div style={{height:44,background:"#fff"}}/>
<div style={{height:"calc(100% - 44px)"}}>
<FollowScreen user={user} startTab={followTab} onBack={()=>setShowFollow(false)} onChanged={()=>setRefreshTick(t=>t+1)}/>
</div>
</div>
);

if(showTrophies)return(
<div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",overflow:"hidden",fontFamily:"'Inter',sans-serif",background:"#fff"}}>
<style>{STYLES}</style>
<div style={{height:44,background:"#fff"}}/>
<div style={{height:"calc(100% - 44px)"}}>
<TrophyCabinetScreen user={user} onBack={()=>setShowTrophies(false)}/>
</div>
</div>
);

if(showBikeSetup)return(
<div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",overflow:"hidden",fontFamily:"'Inter',sans-serif",background:"#fff"}}>
<style>{STYLES}</style>
<div style={{height:44,background:"#fff"}}/>
<GarageScreen user={user} settings={settings} setSettings={setSettings} bikes={bikes} setBikes={setBikes} activeBikeId={activeBikeId} setActiveBikeId={setActiveBikeId} onBack={()=>setShowBikeSetup(false)}/>
</div>
);

        // Course builder overlay
  if(showCourseBuilder)return(
    <div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",overflow:"hidden",fontFamily:"'Inter',sans-serif",background:"#fff"}}>
      <style>{STYLES}</style>
      <div style={{height:44,background:"#fff"}}/>
      <div style={{height:"calc(var(--app-h) - 44px)"}}>
        <CourseBuilderSheet stages={stages} course={editingCourse} onClose={()=>{setShowCourseBuilder(false);setEditingCourse(null);}} onSave={async c=>{if(c.id&&courses.some(x=>x.id===c.id)){const{data:ud,error}=await supabase.from('courses').update({name:c.name,privacy:c.privacy,mode:c.mode,stage_ids:c.stageIds,feed_stops:c.feedStops||[],event_date:c.eventDate||null,days:c.days?c.days.map(d=>({date:d.date,stage_ids:d.stageIds})):null}).eq('id',c.id).select('join_code').single();if(error){alert(error.message);}else{setCourses(prev=>prev.map(x=>x.id===c.id?{...x,name:c.name,privacy:c.privacy,mode:c.mode,stageIds:c.stageIds,feedStops:c.feedStops||[],eventDate:c.eventDate||null,days:c.days||null,joinCode:ud&&ud.join_code?ud.join_code:null}:x));}setShowCourseBuilder(false);setEditingCourse(null);}else{const{data,error}=await supabase.from('courses').insert({name:c.name,privacy:c.privacy,mode:c.mode,stage_ids:c.stageIds,created_by:user.id,feed_stops:c.feedStops||[],event_date:c.eventDate||null,days:c.days?c.days.map(d=>({date:d.date,stage_ids:d.stageIds})):null}).select().single();if(!error){setCourses(prev=>[...prev,{...c,id:data.id,created_by:user.id,joinCode:data.join_code||null}]);if(data.join_code)setCreatedCourse({id:data.id,name:c.name,mode:c.mode,eventDate:c.eventDate||null,days:c.days||null,joinCode:data.join_code});if(c.privacy!=="private"&&window.confirm(`Share "${c.name}" to the feed?`)){logEvent(user.id,'course_created',`created a new course: ${c.name}`,null,{course_id:data.id}).then(()=>setRefreshTick(t=>t+1));}}setShowCourseBuilder(false);setCoursesFilter("courses");setCourseVis(c.privacy==="public"?"public":"private");setTab("stages");}}}/>
      </div>
    </div>
  );

    // Statistics screen overlay
  if(showProgress)return(
    <div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",overflow:"hidden",fontFamily:"'Inter',sans-serif",background:"#fff"}}>
      <style>{STYLES}</style>
            <StatisticsScreen stages={stages} courses={courses} user={user} onBack={()=>setShowProgress(false)}
        crCount={stages.filter(s=>s.cr).length} courseCRCount={courseCRCount}
        stagesRiddenCount={stages.filter(s=>s.time).length} coursesCompleteCount={courseResults.length}
        courseCRList={courseCRList}/>
    </div>
  );

    // Groups screen overlay
  if(showH2h)return(
    <div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",overflow:"hidden",fontFamily:"'Inter',sans-serif",background:"#fff"}}>
      <style>{STYLES}</style>
      <H2hScreen user={user} units={settings.units} heightUnit={settings.heightUnit} startId={h2hStart} onBack={()=>{setH2hStart(null);setShowH2h(false);if(!h2hFromFeed)setShowGroups(true);}} onActivity={()=>setRefreshTick(t=>t+1)}/>
    </div>
  );
  if(showGroups)return(
    <div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",overflow:"hidden",fontFamily:"'Inter',sans-serif",background:"#fff"}}>
      <style>{STYLES}</style>
      {activeGroup
        ?(groupMapOpen
            ?<GroupMapScreen group={activeGroup} stages={stages} user={user} units={settings.units} onBack={()=>setGroupMapOpen(false)} onAddStages={()=>{
                const g=activeGroup;
                setPickingGroup(g);
                supabase.from('group_stages').select('stage_id').eq('group_id',g.id).then(({data})=>{setPickingExistingIds((data||[]).map(s=>s.stage_id));});
                setGroupMapOpen(false);
                setShowGroups(false);
                setTab('map');
              }}/>
            :teamCalOpen?<TeamCalendarScreen group={activeGroup} user={user} stages={stages} onBack={()=>setTeamCalOpen(false)}/>:teamTrophOpen?<TeamTrophiesScreen group={activeGroup} user={user} onBack={()=>setTeamTrophOpen(false)}/>:teamChatOpen?<TeamChatScreen group={activeGroup} user={user} stages={stages} onBack={()=>setTeamChatOpen(false)} onViewStage={id=>{setShowGroups(false);goToStage(id);}}/>:<TeamHomeScreen group={activeGroup} user={user} onBack={()=>setActiveGroup(null)} onOpenMap={()=>setGroupMapOpen(true)} onOpenCal={()=>setTeamCalOpen(true)} onOpenTroph={()=>setTeamTrophOpen(true)} onOpenChat={()=>setTeamChatOpen(true)} toast={inviteMsg} onToastDone={()=>setInviteMsg("")}/>)
        :<GroupsScreen user={user} onBack={()=>setShowGroups(false)} onOpenGroup={g=>setActiveGroup(g)}/>}
    </div>
  );

  
  if(showNotifications)return(
    <div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",overflow:"hidden",fontFamily:"'Inter',sans-serif",background:"#fff"}}>
      <style>{STYLES}</style>
      <NotificationsScreen notifications={shownNotifications} onBack={()=>setShowNotifications(false)} onMarkAll={markAllNotificationsRead} onOpen={openNotification}/>
    </div>
  );
  if(activeRace)return(
    <div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",overflow:"hidden",fontFamily:"'Inter',sans-serif"}}>
      <style>{STYLES}</style>
      <RaceScreen course={activeRace} stages={stages} user={user} liveChallenges={[...h2hList.filter(c=>c.status==='active'&&new Date(c.ends_at)>new Date()),...gRideList.filter(g=>g.my_status==='joined'&&g.status==='active'&&new Date(g.ends_at)>new Date()).map(g=>({id:g.id,group:true,ends_at:g.ends_at,other_name:"Group ride"}))]} onFinish={()=>setActiveRace(null)} onActivity={()=>setRefreshTick(t=>t+1)}/>

    </div>
  );

  return(
        <div ref={containerRef} style={{width:"100%",height:"var(--app-h)",position:"relative",background:"#fff",overflow:"hidden",fontFamily:"'Inter',sans-serif"}}>
      {updUi}
      {user&&inviteCode&&<TeamInviteSheet code={inviteCode} onClose={()=>{inviteClear();setInviteCode(null);}} onOpenTeam={(g,m)=>{inviteClear();setInviteCode(null);setTeamChatOpen(false);setTeamCalOpen(false);setTeamTrophOpen(false);setGroupMapOpen(false);setActiveGroup(g);setInviteMsg(m);setShowGroups(true);}}/>}
      <style>{STYLES}</style>
      <Analytics/>
      <div style={{height:"env(safe-area-inset-top, 0px)",background:tab==="map"?"transparent":"#fff",position:"relative",zIndex:10}}/>

            {/* HOME */}
      {tab==="home"&&(
        <div style={{height:"calc(var(--app-h) - env(safe-area-inset-top, 0px))",overflowY:"auto",paddingBottom:100}}>
          <div style={{padding:"12px 16px 14px",borderBottom:`1px solid ${C.border}`,position:"sticky",top:0,background:"#fff",zIndex:5}}>
            <div style={{fontSize:22,fontWeight:800,color:C.text,marginBottom:12}}>Feed</div>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <button className="tap" onClick={()=>setShowGroups(true)} style={{position:"relative",width:38,height:38,borderRadius:11,background:"#fff",border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 1px 2px rgba(0,0,0,0.04)"}}><Icon.Users size={17} color={C.text}/></button>
              <button className="tap" onClick={()=>{setH2hFromFeed(true);setShowH2h(true);}} style={{position:"relative",width:38,height:38,borderRadius:11,background:"#fff",border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 1px 2px rgba(0,0,0,0.04)",flexShrink:0}}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke={C.text} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="3"/><circle cx="16" cy="16" r="3"/><path d="M10.5 10.5l3 3"/></svg>{challengeBadge>0&&<div style={{position:"absolute",top:-5,right:-5,minWidth:17,height:17,padding:"0 4px",borderRadius:9,background:C.blue,color:"#fff",fontSize:10,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",border:"2px solid #fff",boxSizing:"content-box"}}>{challengeBadge>9?"9+":challengeBadge}</div>}</button>
              <button className="tap" onClick={()=>setShowNewPost(true)} style={{width:38,height:38,borderRadius:11,background:"#fff",border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 1px 2px rgba(0,0,0,0.04)"}}><Icon.Plus size={19} color={C.text}/></button>
              <button className="tap" style={{flex:1,height:38,display:"flex",alignItems:"center",justifyContent:"center",gap:7,background:"#fff",border:`1px solid ${C.border}`,borderRadius:11,padding:"0 12px",boxShadow:"0 1px 2px rgba(0,0,0,0.04)"}}><svg width="13" height="13" viewBox="0 0 24 24"><polygon points="13,2 3,14 12,14 11,22 21,10 12,10" fill={C.blue}/></svg><span style={{color:C.text,fontSize:14,fontWeight:700}}>Upgrade</span></button>
               <button className="tap" onClick={()=>setShowNotifications(true)} style={{position:"relative",width:38,height:38,borderRadius:11,background:"#fff",border:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"center",boxShadow:"0 1px 2px rgba(0,0,0,0.04)"}}><Icon.Bell size={17} color={C.text}/>{unreadCount>0&&<div style={{position:"absolute",top:-5,right:-5,minWidth:17,height:17,padding:"0 4px",borderRadius:9,background:C.blue,color:"#fff",fontSize:10,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",border:"2px solid #fff",boxSizing:"content-box"}}>{unreadCount>9?"9+":unreadCount}</div>}</button>
            </div>
          </div>
          <OfflineBanner/>
          {pushState==='prompt'&&(
            <div style={{margin:"14px 16px 0",background:"#EFF6FF",border:"1px solid #BFDBFE",borderRadius:12,padding:14,display:"flex",alignItems:"center",gap:12}}>
              <div style={{width:36,height:36,borderRadius:10,background:"#fff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}><Icon.Bell size={18} color={C.blue}/></div>
              <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:700,color:C.text}}>Turn on notifications</div><div style={{fontSize:12,color:C.muted,marginTop:2,lineHeight:1.35}}>Know straight away when someone beats your time or takes your record.</div></div>
              <button className="tap" onClick={turnOnNotifications} style={{background:C.blue,border:"none",borderRadius:9,padding:"9px 14px",color:"#fff",fontSize:13,fontWeight:700}}>Turn on</button>
            </div>
          )}
          {pushState==='done'&&(
            <div style={{margin:"14px 16px 0",padding:"11px 14px",background:"#F0FDF4",border:"1px solid #BBF7D0",borderRadius:12,fontSize:13,fontWeight:600,color:C.green}}>✓ Notifications are on</div>
          )}
          {pushState==='ios'&&(
            <div style={{margin:"14px 16px 0",background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:14,display:"flex",alignItems:"center",gap:12}}>
              <div style={{flex:1,minWidth:0}}><div style={{fontSize:13,fontWeight:700,color:C.text}}>Get alerts on your iPhone</div><div style={{fontSize:12,color:C.muted,marginTop:2,lineHeight:1.35}}>Tap Share, then Add to Home Screen, and open Rivl from the new icon.</div></div>
              <button className="tap" onClick={dismissIosHint} style={{background:"#fff",border:`1px solid ${C.border}`,borderRadius:9,padding:"8px 12px",color:C.text,fontSize:12,fontWeight:600}}>Got it</button>
            </div>
          )}
          {rivals.length>0&&(
            <div style={{padding:"16px 16px 0"}}>
              <div style={{fontSize:11,fontWeight:600,color:C.muted,letterSpacing:0.8,textTransform:"uppercase",marginBottom:8}}>Rivals</div>
              <div style={{border:`1px solid ${C.border}`,borderRadius:14,overflow:"hidden"}}>
                {rivals.map((r,i)=>(
                  <button key={r.key} className="tap" onClick={()=>goToStage(r.stageId)} style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"12px 14px",background:"#fff",border:"none",borderBottom:i<rivals.length-1?`1px solid ${C.border}`:"none",textAlign:"left"}}>
                    <div style={{width:34,height:34,borderRadius:9,background:r.kind==='chase'?"#EFF6FF":"#FFFBEB",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                      {r.kind==='chase'?<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>:r.pos===1?<GoldCrown size={16}/>:<span style={{fontSize:11,fontWeight:800,color:C.yellow}}>P{r.pos}</span>}
                    </div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:11,fontWeight:700,color:r.kind==='chase'?C.blue:C.yellow,letterSpacing:0.5}}>{r.kind==='chase'?"CHASE":"DEFEND"}</div>
                      <div style={{fontSize:13,color:C.text,lineHeight:1.35,marginTop:1}}>{r.name} is <span style={{fontWeight:700}}>{(r.gap/1000).toFixed(2)}s</span> {r.kind==='chase'?"ahead of you":"behind you"} on {r.stageName}</div>
                    </div>
                    <Icon.ChevronRight size={16} color={C.mutedL}/>
                  </button>
                ))}
              </div>
            </div>
          )}
          <H2hLiveStrip user={user} list={h2hList} onOpen={id=>{setH2hStart(id);setH2hFromFeed(true);setShowH2h(true);}}/>
          {!feedReady?<div style={{textAlign:"center",padding:"48px 20px",color:C.muted,fontSize:13}}>Loading…</div>:feed.length===0?<div style={{textAlign:"center",padding:"48px 20px",color:C.muted,fontSize:13}}>No activity yet — set a record, finish a course, or add a stage to get things started.</div>:feed.map(item=><div key={item.id} className="feedItem">{(item.event_type==='course_finish'&&item.context&&Array.isArray(item.context.splits))?<CourseFinishFeedCard item={item} stages={stages} courses={courses} onOpenCourse={openCourse}/>:(item.event_type==='course_created'&&feedCourse(item))?<CourseFeedCard item={item} course={feedCourse(item)} stages={stages} onOpen={openCourse}/>:<FeedCard item={item} stage={stages.find(s=>String(s.id)===String(item.stage_id))} onViewStage={goToStage} units={settings.units} onOpenH2h={id=>{setH2hStart(id);setH2hFromFeed(true);setShowH2h(true);}} h2hIds={h2hList.map(c=>c.id)}/>}</div>)}
        </div>
      )}

      {/* MAP */}
      {locIntro&&<LocIntroSheet onDone={go=>{setLocIntro(false);if(go)setLocGo(true);}}/>}
      {tab==="map"&&(
        <div style={{position:"absolute",inset:0}}>
          <div style={{position:"absolute",inset:0,cursor:"grab",touchAction:"none"}} onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp} onMouseLeave={onMouseUp} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
              <MapboxStyleMap center={mapCenter} zoom={zoom} flyToTrigger={flyToTrigger} width={mapSize.w} height={mapSize.h} stages={stages} courses={courses} userPos={userPos} userHeading={userHeading} diffFilter={diffFilter} visibleIds={mapVisIds} onStagePress={s=>pickingGroup?handlePickStage(s):setSelectedStage(s)}/>
          </div>
                       <div style={{position:"absolute",top:"calc(env(safe-area-inset-top, 0px) + 12px)",left:16,right:16,zIndex:10}}>
            <LocOffBanner style={{marginBottom:10}}/>
            {pickingGroup?(
              <div style={{background:C.blue,borderRadius:12,padding:"12px 14px",boxShadow:"0 2px 10px rgba(0,0,0,0.15)",display:"flex",alignItems:"center",gap:10}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,fontWeight:700,color:"#fff"}}>Adding to {pickingGroup.name}</div>
                  <div style={{fontSize:11,color:"rgba(255,255,255,0.75)",marginTop:1}}>Tap a stage to add it</div>
                </div>
                <button className="tap" onClick={()=>{const g=pickingGroup;setPickingGroup(null);setActiveGroup(g);setGroupMapOpen(true);setShowGroups(true);}} style={{background:"#fff",border:"none",borderRadius:8,padding:"8px 16px",color:C.blue,fontSize:13,fontWeight:700}}>Done</button>
              </div>
            ):(
              <>
                <div style={{display:"flex",gap:10}}>
                  <div style={{flex:1,minWidth:0,height:44,background:"rgba(255,255,255,0.78)",backdropFilter:"blur(18px)",WebkitBackdropFilter:"blur(18px)",border:"1px solid rgba(0,0,0,0.06)",borderRadius:14,padding:"0 16px",display:"flex",alignItems:"center",gap:9,boxShadow:"0 6px 24px rgba(0,0,0,0.12)"}}>
                    <Icon.Search/>
                    <input value={mapSearchQuery} onChange={e=>setMapSearchQuery(e.target.value)} placeholder="Search stages…" style={{border:"none",outline:"none",background:"none",fontSize:14,color:C.text,flex:1,fontFamily:"'Inter',sans-serif"}}/>
                    {mapSearchQuery&&<button onClick={()=>setMapSearchQuery("")} style={{background:"none",border:"none",padding:0,display:"flex"}}><Icon.Close size={14} color={C.muted}/></button>}
                  </div>
                  <button className="tap" onClick={()=>setSheet("stageBuilder")} style={{flexShrink:0,height:44,background:"rgba(255,255,255,0.78)",backdropFilter:"blur(18px)",WebkitBackdropFilter:"blur(18px)",border:"1px solid rgba(0,0,0,0.06)",borderRadius:14,padding:"0 16px 0 12px",display:"flex",alignItems:"center",gap:5,boxShadow:"0 6px 24px rgba(0,0,0,0.12)"}}><Icon.Plus size={19} color={C.blue}/><span style={{fontSize:14,fontWeight:600,color:C.text,whiteSpace:"nowrap"}}>Stage</span></button>
                </div>
                {mapSearchQuery.trim()&&(mapSearchResults.length>0?(
                  <div style={{marginTop:8,background:"#fff",borderRadius:12,border:`1px solid ${C.border}`,boxShadow:"0 4px 16px rgba(0,0,0,0.12)",overflow:"hidden"}}>
                    {mapSearchResults.map((s,i)=>(
                      <button key={s.id} className="tap" onClick={()=>{setMapCenter({lat:s.start.lat,lng:s.start.lng});setZoom(15);setFlyToTrigger(Date.now());setSelectedStage(s);setMapSearchQuery("");}} style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"11px 14px",background:"none",border:"none",borderBottom:i<mapSearchResults.length-1?`1px solid ${C.border}`:"none",textAlign:"left"}}>
                        <Icon.Lightning size={15} color={C.blue}/>
                        <div style={{flex:1}}><div style={{fontSize:13,fontWeight:600,color:C.text}}>{s.name}</div><div style={{fontSize:11,color:C.muted}}>{formatDist(haversine(s.start,s.finish))} · {s.privacy}</div></div>
                      </button>
                    ))}
                  </div>
                ):(
                  <div style={{marginTop:8,background:"#fff",borderRadius:12,border:`1px solid ${C.border}`,padding:"14px",textAlign:"center",fontSize:13,color:C.muted,boxShadow:"0 4px 16px rgba(0,0,0,0.12)"}}>No stages found</div>
                ))}
              </>
            )}
          </div>       

          {!pickingGroup&&(
            <div style={{position:"absolute",top:"calc(env(safe-area-inset-top, 0px) + 66px)",left:16,right:16,zIndex:9}}>
<MapFilters diff={diffFilter} setDiff={setDiffFilter} mf={mf} setMf={setMf} count={mapShown.length} units={settings.units} cst={mfCond.st}/>
            </div>
          )}
          <div style={{position:"absolute",right:16,bottom:"calc(env(safe-area-inset-bottom, 0px) + 84px)",display:"flex",flexDirection:"column",gap:6,zIndex:10}}>
            {[{l:"⌖",a:()=>{setMapCenter(userPos);setFlyToTrigger(Date.now());}}].map(({l,a})=>(
              <button key={l} aria-label="My location" className="tap" onClick={a} style={{width:46,height:46,borderRadius:"50%",background:"rgba(255,255,255,0.78)",backdropFilter:"blur(18px)",WebkitBackdropFilter:"blur(18px)",border:"1px solid rgba(0,0,0,0.06)",display:"flex",alignItems:"center",justifyContent:"center",color:C.text,boxShadow:"0 6px 24px rgba(0,0,0,0.12)"}}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/></svg></button>
            ))}
          </div>
                    {selectedStage&&sheet!=='sections'&&(
            <><div style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.3)",zIndex:39}} onClick={()=>setSelectedStage(null)}/><div className="slide-up" style={{position:"absolute",bottom:0,left:0,right:0,background:"#fff",borderRadius:"16px 16px 0 0",zIndex:40,maxHeight:"88vh",overflowY:"auto"}}><div style={{display:"flex",justifyContent:"center",padding:"10px 0 4px"}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div><StageDetailSheet stage={selectedStage} units={settings.units} heightUnit={settings.heightUnit} onClose={()=>setSelectedStage(null)}onRace={g=>{setActiveRace({id:Date.now(),name:selectedStage.name,stageIds:[selectedStage.id],mode:'race',times:{},bestPerStage:{},ghost:g&&g.kind?g:null});setSelectedStage(null);}}
onDelete={deleteStage} onOpenSections={()=>setSheet('sections')}
user={user}
onRename={(id,newName)=>{setStages(prev=>prev.map(s=>s.id===id?{...s,name:newName}:s));setSelectedStage(prev=>prev&&prev.id===id?{...prev,name:newName}:prev);}}/></div></>
)}
{sheet==="stageBuilder"&&(
           <><div style={{position:"absolute",inset:0,background:"rgba(0,0,0,0.25)",zIndex:39}} onClick={()=>setSheet(null)}/><div className="slide-up" style={{position:"absolute",bottom:0,left:0,right:0,background:"#fff",borderRadius:"16px 16px 0 0",zIndex:40,maxHeight:"88vh",overflowY:"auto"}}><div style={{display:"flex",justifyContent:"center",padding:"10px 0 4px"}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div><NewStageSheet onClose={()=>setSheet(null)} onSave={async s=>{const{data,error}=await supabase.from('stages').insert({name:s.name,note:s.note,privacy:s.privacy,difficulty:s.difficulty,built_by:s.builtBy||null,start_lat:s.start.lat,start_lng:s.start.lng,finish_lat:s.finish.lat,finish_lng:s.finish.lng,created_by:user.id,line_coords:s.lineCoords||null}).select().single();if(error){alert(error.message);setSheet(null);return;}const newStage={...s,id:data.id,created_by:user.id,built_by:s.builtBy||null,line_coords:s.lineCoords||null};setStages(prev=>[...prev,newStage]);setSheet(null);if(s.privacy!=="private")setPendingShareStage(newStage);}}/></div></>
          )}
        </div>
      )}

      {/* STAGES */}
      {tab==="stages"&&(
        <div style={{height:"calc(var(--app-h) - env(safe-area-inset-top, 0px))",overflowY:"auto",paddingBottom:100}}>
                    <div style={{padding:"12px 16px 0",position:"sticky",top:0,background:"#fff",zIndex:5,paddingBottom:8,display:"flex",flexWrap:"wrap",alignItems:"center",columnGap:10}}>
            <div style={coursesFilter==="courses"?{display:"flex",background:"#F0F0EE",borderRadius:12,padding:3,height:40,flex:1,minWidth:0,marginBottom:10}:{display:"flex",background:"#F0F0EE",borderRadius:12,padding:3,height:40,width:"100%",marginBottom:10}}>
              {[{val:"stages",label:"Stages"},{val:"courses",label:"Courses"}].map(t=>(
                <button key={t.val} className="tap" onClick={()=>setCoursesFilter(t.val)} style={{flex:1,borderRadius:9,background:coursesFilter===t.val?"#fff":"none",border:"none",color:coursesFilter===t.val?C.text:"#7A7A78",fontSize:14,fontWeight:coursesFilter===t.val?600:500,boxShadow:coursesFilter===t.val?"0 1px 3px rgba(0,0,0,0.12)":"none",transition:"all 0.15s"}}>{t.label}</button>
              ))}
            </div>
{coursesFilter==="courses"&&<div style={{display:"flex",background:"#F0F0EE",borderRadius:12,padding:3,height:40,flex:1,minWidth:0,marginBottom:10}}>{[{val:"public",label:"Public"},{val:"private",label:"Private"}].map(t=>(<button key={t.val} className="tap" onClick={()=>setCourseVis(t.val)} style={{flex:1,borderRadius:9,background:courseVis===t.val?"#fff":"none",border:"none",color:courseVis===t.val?C.text:"#7A7A78",fontSize:14,fontWeight:courseVis===t.val?600:500,boxShadow:courseVis===t.val?"0 1px 3px rgba(0,0,0,0.12)":"none",transition:"all 0.15s"}}>{t.label}</button>))}</div>}
            {coursesFilter==="stages"&&<div style={{display:"flex",flex:1,minWidth:0,background:"#F0F0EE",borderRadius:11,padding:2,height:36}}>
              {[{val:"nearby",label:"Nearby",sub:"20mi",Ic:MapPinIcon},{val:"explore",label:"Explore",sub:"All",Ic:Icon.Globe}].map(p=>{
                const on=proximityFilter===p.val;
                return(
                  <button key={p.val} className="tap" onClick={()=>setProximityFilter(p.val)} style={{flex:1,display:"flex",alignItems:"center",justifyContent:"center",background:on?"#fff":"none",border:"none",borderRadius:9,boxShadow:on?"0 1px 3px rgba(0,0,0,0.12)":"none",transition:"all 0.15s"}}>
                    {null}
                    <span style={{fontSize:14,fontWeight:on?600:500,color:on?C.text:"#7A7A78"}}>{p.label}</span>
                    {null}
                  </button>
                );
              })}
            </div>}
{coursesFilter==="stages"&&<div style={{flexShrink:0,paddingLeft:10,borderLeft:"1px solid #E4E4E1",height:36,display:"flex",alignItems:"center"}}><MapFilters inline diff={diffFilter} setDiff={setDiffFilter} mf={mf} setMf={setMf} count={filteredStages.length} units={settings.units} cst={mfCond.st}/></div>}
            {coursesFilter==="stages"&&<button className="tap" onClick={()=>setShowToRide(true)} aria-label="To ride" style={{position:"relative",flexShrink:0,width:38,height:38,borderRadius:19,background:"#fff",border:"1px solid #E4E4E1",display:"flex",alignItems:"center",justifyContent:"center",padding:0}}><BookmarkIcon on={toRideStages.length>0} size={20}/>{toRideStages.length>0&&<span style={{position:"absolute",right:-5,top:-6,minWidth:18,height:18,boxSizing:"content-box",borderRadius:9,background:C.blue,color:"#fff",fontSize:11,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",padding:"0 5px",border:"2px solid #fff"}}>{toRideStages.length}</span>}</button>}
{coursesFilter==="stages"&&<MfChips diff={diffFilter} setDiff={setDiffFilter} mf={mf} setMf={setMf} units={settings.units}/>}
          </div>
                {coursesFilter==="stages"&&popularStages.length>0&&(
            <div style={{padding:"22px 0 0"}}>
              <div style={{margin:"0 16px 10px"}}><span style={{fontSize:12,fontWeight:700,color:C.text,letterSpacing:0.2}}>Popular near you</span><span style={{fontSize:11,color:"#9A9A98"}}> · most rides this month</span></div>
              <div style={{display:"flex",gap:12,overflowX:"auto",padding:"2px 16px 4px"}}>
                {popularStages.map((s,i)=><PopularStageCard key={s.id} stage={s} rank={i+1} rides={stageRides[s.id]||0} units={settings.units} onPress={st=>{setSelectedStage(st);setMapCenter({lat:st.start.lat,lng:st.start.lng});setZoom(15);setTab("map");}}/>)}
              </div>
            </div>
          )}
          {coursesFilter==="stages"&&(
            <div style={{padding:"24px 16px 10px",display:"flex",alignItems:"center"}}>
              <span style={{flex:1,fontSize:12,fontWeight:700,color:C.text,letterSpacing:0.2}}>All stages</span>
              <label style={{position:"relative",marginRight:10,fontSize:13,fontWeight:600,color:C.text,display:"flex",alignItems:"center",gap:3,height:30}}>
                {({all:"All",public:"Public",group:"Group",private:"Private"})[stagesFilter]}<Icon.ChevronDown size={14} color={C.muted}/>
                <select value={stagesFilter} onChange={e=>setStagesFilter(e.target.value)} style={{position:"absolute",inset:0,width:"100%",height:"100%",opacity:0}}>
                  <option value="all">All</option>
                  <option value="public">Public</option>
                  <option value="group">Group</option>
                  <option value="private">Private</option>
                </select>
              </label>
              <button className="tap" onClick={()=>setSortMode(m=>m==='popular'?'closest':'popular')} style={{background:"none",border:"none",padding:0,fontSize:13,fontWeight:600,color:C.text,display:"flex",alignItems:"center",gap:3,height:30}}>{sortMode==='popular'?'Popular':'Closest'}<Icon.ChevronDown size={14} color={C.muted}/></button>
            </div>
          )}
          {coursesFilter==="stages"&&(filteredStages.length===0?<div style={{textAlign:"center",padding:"48px 20px",color:C.muted}}><Icon.Lightning size={36} color={C.mutedL}/><div style={{fontSize:15,fontWeight:500,marginBottom:4,marginTop:12}}>{mfActiveCount(diffFilter,mf)>0?"No stages match your filters":proximityFilter==="nearby"?"No stages nearby":"No stages"}</div>{mfActiveCount(diffFilter,mf)===0&&proximityFilter==="nearby"&&<div style={{fontSize:13,color:C.mutedL,marginBottom:16}}>Try Explore to see stages further afield</div>}{mfActiveCount(diffFilter,mf)>0&&<button className="tap" onClick={()=>{setDiffFilter({});setMf(MF_DEFAULT);}} style={{marginTop:14,background:C.blue,color:"#fff",border:"none",borderRadius:12,padding:"10px 18px",fontSize:14,fontWeight:700}}>Reset filters</button>}</div>:filteredStages.map(s=><SegmentRow key={s.id} stage={s} userId={user.id} saved={!!toRide[String(s.id)]} onSave={toggleToRide} onPress={s=>{setSelectedStage(s);setMapCenter({lat:s.start.lat,lng:s.start.lng});setZoom(15);setTab("map");}}/>))}


          {coursesFilter==="courses"&&(
            <div style={{padding:"16px"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
                <div style={{fontSize:22,fontWeight:800,color:C.text}}>Courses</div>
                  <button className="tap newPill" onClick={()=>{setEditingCourse(null);setShowCourseBuilder(true);}} style={{display:"flex",alignItems:"center",gap:6,background:"#fff",border:`1.5px solid ${C.blue}`,borderRadius:10,padding:"9px 14px",color:C.blue,fontSize:13,fontWeight:600}}><Icon.Plus size={17} color={C.blue}/>New</button>
              </div>
              {courseVis==="private"&&<CoursesPrivateTop courses={privCourses} userId={user.id} onJoin={()=>setShowJoin(true)} onOpen={c=>setCoursePageId(c.id)}/>}{(courseVis==="private"?privCourses:pubCourses).length===0?(
                <div style={{textAlign:"center",padding:"48px 20px",color:C.muted}}>
                                    <div style={{width:64,height:64,borderRadius:"50%",background:`${C.blue}15`,display:"flex",alignItems:"center",justifyContent:"center",margin:"0 auto 16px"}}><Icon.Flag size={28} color={C.blue}/></div>
                  <div style={{fontSize:16,fontWeight:600,color:C.text,marginBottom:6}}>No courses yet</div>
                  <div style={{fontSize:13,color:C.muted,marginBottom:20,lineHeight:1.5}}>Choose Race or Mashup mode when building</div>
                  <button className="tap" onClick={()=>{setEditingCourse(null);setShowCourseBuilder(true);}} style={{background:"#fff",border:`1.5px solid ${C.blue}`,borderRadius:12,padding:"12px 24px",color:C.blue,fontSize:14,fontWeight:600}}>Build Your First Course</button>
                </div>
                ):(courseVis==="private"?privCourses:pubCourses).map(course=><CourseCard key={course.id} stats={courseStats[course.id]} onOpen={c=>setCoursePageId(c.id)} course={course} stages={stages} userId={user.id} onStart={c=>setActiveRace(c)} onEdit={c=>{setEditingCourse(c);setShowCourseBuilder(true);}} onDelete={async id=>{if(!window.confirm("Delete this course?"))return;await supabase.from('courses').delete().eq('id',id).eq('created_by',user.id);setCourses(prev=>prev.filter(c=>c.id!==id));}}/>)}
            </div>
          )}
        </div>
      )}

      {/* PROFILE */}
      {tab==="profile"&&(
        <div style={{height:"calc(var(--app-h) - env(safe-area-inset-top, 0px))",overflowY:"auto",paddingBottom:100}}>
            <ProfileScreen user={user} titles={myTitles} stages={stages} settings={settings} courseResults={courseResults} weeklyActivity={weeklyActivity} pastWeeks={weekStats} weekByType={weekStatsByType} streak={streak} courseCRCount={courseCRCount} onSettingsPress={()=>setShowSettings(true)} onStatPress={key=>setSheet('stat-'+key)} onGoToStages={()=>{setCoursesFilter('stages');setTab('stages');}} onGoToCourses={()=>{setCoursesFilter('courses');setTab('stages');}}onOpenProgress={()=>setShowProgress(true)} onOpenBikeSetup={()=>setShowBikeSetup(true)} followerCount={followerCount} followingCount={followingCount} onOpenFollowers={()=>{setFollowTab("Followers");setShowFollow(true);}} onOpenFollowing={()=>{setFollowTab("Following");setShowFollow(true);}} onOpenTrophies={()=>setShowTrophies(true)} trophyCounts={trophyCounts}/>

        </div>
      )}


      {coursePageId&&tab==="stages"&&(()=>{const pc=courses.find(c=>String(c.id)===String(coursePageId));if(!pc)return null;const PageC=pc.days&&pc.days.length>1?EventPage:CoursePage;return <PageC course={pc} stages={stages} user={user} onClose={()=>setCoursePageId(null)} onStart={c=>setActiveRace(c)} onOpenStage={s=>setSelectedStage(s)} onEdit={c=>{setEditingCourse(c);setShowCourseBuilder(true);}} onDelete={async id=>{if(!window.confirm("Delete this course?"))return;await supabase.from('courses').delete().eq('id',id).eq('created_by',user.id);setCourses(prev=>prev.filter(c=>c.id!==id));setCoursePageId(null);}}/>;})()}
      {showJoin&&tab==="stages"&&<JoinCourseSheet onClose={()=>setShowJoin(false)} onJoined={r=>{setCourses(prev=>prev.some(x=>String(x.id)===String(r.id))?prev:[...prev,{id:r.id,name:r.name,privacy:r.privacy,mode:r.mode,created_by:r.created_by,stageIds:r.stage_ids,feedStops:r.feed_stops||[],joinCode:r.join_code||null,eventDate:r.event_date||null,days:Array.isArray(r.days)?r.days.map(d=>({date:d.date,stageIds:d.stage_ids||[]})):null,times:{},bestPerStage:{}}]);setShowJoin(false);setCourseVis("private");setCoursesFilter("courses");setCoursePageId(r.id);}}/>}
      {createdCourse&&<CourseCreatedSheet course={createdCourse} onClose={()=>setCreatedCourse(null)}/>}
      {showToRide&&tab==="stages"&&<ToRideSheet stages={toRideStages} userPos={userPos} units={settings.units} onClose={()=>setShowToRide(false)} onToggle={toggleToRide} onOpen={s=>{setShowToRide(false);setSelectedStage(s);setMapCenter({lat:s.start.lat,lng:s.start.lng});setZoom(15);setTab("map");}}/>}
      {trMsg&&tab==="stages"&&<div style={{position:"fixed",left:"50%",bottom:showToRide?30:86,transform:"translateX(-50%)",zIndex:9100,background:"rgba(250,250,248,0.95)",border:"1.5px solid #E2E2DE",borderRadius:14,boxShadow:"0 2px 8px rgba(0,0,0,0.06)",padding:"10px 14px",fontSize:13,fontWeight:600,color:C.text,whiteSpace:"nowrap"}}>{trMsg}</div>}
      {/* Stage detail (from stages tab) */}
      {selectedStage&&tab!=="map"&&sheet!=='sections'&&(
      <><div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.3)",zIndex:45}} onClick={()=>setSelectedStage(null)}/><div className="slide-up" style={{position:"fixed",bottom:0,left:0,right:0,background:"#fff",borderRadius:"16px 16px 0 0",zIndex:46,maxHeight:"88vh",overflowY:"auto"}}><div style={{display:"flex",justifyContent:"center",padding:"10px 0 4px"}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div><StageDetailSheet stage={selectedStage} units={settings.units} heightUnit={settings.heightUnit} onClose={()=>setSelectedStage(null)} onRace={g=>{setActiveRace({id:Date.now(),name:selectedStage.name,stageIds:[selectedStage.id],mode:'race',times:{},bestPerStage:{},ghost:g&&g.kind?g:null});setSelectedStage(null);}} onDelete={deleteStage} onOpenSections={()=>setSheet('sections')} user={user} onRename={(id,newName)=>{setStages(prev=>prev.map(s=>s.id===id?{...s,name:newName}:s));setSelectedStage(prev=>prev&&prev.id===id?{...prev,name:newName}:prev);}}/></div></>
      )}    


      {/* Lobby */}
      {sheet==="lobby"&&(
        <><div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.3)",zIndex:45}} onClick={()=>setSheet(null)}/><div className="slide-up" style={{position:"fixed",bottom:0,left:0,right:0,background:"#fff",borderRadius:"16px 16px 0 0",zIndex:46,maxHeight:"82vh",overflowY:"auto"}}><div style={{display:"flex",justifyContent:"center",padding:"10px 0 4px"}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div><LobbySheet onClose={()=>setSheet(null)}/></div></>
      )}

          {showHowTo&&<HowItWorksScreen onClose={closeHowTo}/>}
          {showNewPost&&(<><div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.3)",zIndex:59}} onClick={()=>setShowNewPost(false)}/><div className="slide-up" style={{position:"fixed",bottom:0,left:0,right:0,background:"#fff",borderRadius:"16px 16px 0 0",zIndex:60,maxHeight:"88vh",overflowY:"auto",paddingBottom:"env(safe-area-inset-bottom)"}}><div style={{display:"flex",justifyContent:"center",padding:"10px 0 14px"}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div><NewPostSheet todayInfo={todayStageTimes.length?{stages:new Set(todayStageTimes.map(t=>t.stage_id)).size,runs:todayStageTimes.length}:null} weekInfo={weekInfo} alreadyShared={daySharedToday} busy={recapBusy} onDayRecap={openDayRecap} onWeekRecap={openWeekRecap}/></div></>)}

          {recapDraft&&(<><div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.3)",zIndex:59}} onClick={()=>setRecapDraft(null)}/><div className="slide-up" style={{position:"fixed",bottom:0,left:0,right:0,background:"#fff",borderRadius:"16px 16px 0 0",zIndex:60,maxHeight:"88vh",overflowY:"auto",paddingBottom:"env(safe-area-inset-bottom)"}}><div style={{display:"flex",justifyContent:"center",padding:"10px 0 12px"}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div><DayRecapPreviewSheet recap={recapDraft} name={settings.displayName||"My"} posting={recapPosting} onPost={postDayRecap} onDismiss={()=>setRecapDraft(null)}/></div></>)}

          {/* Share stage to feed */}
          {pendingShareStage&&(
            <><div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.3)",zIndex:59}} onClick={()=>setPendingShareStage(null)}/><div className="slide-up" style={{position:"fixed",bottom:0,left:0,right:0,background:"#fff",borderRadius:"16px 16px 0 0",zIndex:60,maxHeight:"82vh",overflowY:"auto",paddingBottom:"env(safe-area-inset-bottom)"}}><div style={{display:"flex",justifyContent:"center",padding:"10px 0 4px"}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div><ShareStageSheet stage={pendingShareStage} onDismiss={()=>setPendingShareStage(null)} onShare={async()=>{if(shareStageBusy.current)return;shareStageBusy.current=true;const{error}=await supabase.from('app_events').insert({user_id:user.id,event_type:'stage_created',message:`created a new stage: ${pendingShareStage.name}`,stage_id:String(pendingShareStage.id),context:null});shareStageBusy.current=false;if(error){console.log('stage share failed',error);alert("Couldn't post to the feed: "+error.message);return;}setRefreshTick(t=>t+1);setPendingShareStage(null);}}/></div></>
          )}

             
          {/* Sections */}
            {sheet==='sections'&&selectedStage&&(
        <><div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.3)",zIndex:45}} onClick={()=>setSheet(null)}/><div className="slide-up" style={{position:"fixed",top:44,bottom:0,left:0,right:0,background:"#fff",borderRadius:"16px 16px 0 0",zIndex:46,overflowY:"auto"}}><div style={{display:"flex",justifyContent:"center",padding:"10px 0 4px"}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div><SectionsSheet stage={selectedStage} user={user} units={settings.units} onClose={()=>setSheet(null)}/></div></>
      )}

      {sheet&&sheet.startsWith('stat-')&&(
        <><div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.3)",zIndex:45}} onClick={()=>setSheet(null)}/><div className="slide-up" style={{position:"fixed",bottom:0,left:0,right:0,background:"#fff",borderRadius:"16px 16px 0 0",zIndex:46,maxHeight:"82vh",overflowY:"auto"}}><div style={{display:"flex",justifyContent:"center",padding:"10px 0 4px"}}><div style={{width:36,height:4,borderRadius:2,background:"#E0E0E0"}}/></div>
          <div style={{padding:"0 16px 80px"}}>
            <div style={{fontSize:17,fontWeight:700,color:C.text,marginBottom:16}}>{sheet==='stat-fastest'?'Fastest Stages':sheet==='stat-courses'?'Best Courses':sheet==='stat-completed'?'Stages Completed':'Course Records'}</div>
                       {sheet==='stat-fastest'&&stages.filter(s=>s.cr).map(s=>(
              <div key={s.id} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 0",borderBottom:`1px solid ${C.border}`}}>
                <GoldCrown size={20}/>
                <div style={{flex:1,fontSize:14,fontWeight:600,color:C.text}}>{s.name}</div>
                <div style={{fontSize:14,fontWeight:700,color:"#92400E"}}>{formatTime(s.time)}</div>
              </div>
            ))}
            {sheet==='stat-records'&&(courseCRList.length===0?<div style={{textAlign:"center",padding:"20px",color:C.muted,fontSize:13}}>No course records yet</div>:courseCRList.map(c=>{
              const isOpen=expandedCRCourse===c.id;
              const trackNames=(c.stageIds||[]).map(id=>stages.find(s=>s.id===id)?.name).filter(Boolean);
              return(
                <div key={c.id} style={{marginBottom:8,border:`1px solid ${C.border}`,borderRadius:10,overflow:"hidden"}}>
                  <button className="tap" onClick={()=>setExpandedCRCourse(isOpen?null:c.id)} style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"11px 12px",background:"#fff",border:"none",textAlign:"left"}}>
                    <GoldCrown size={20}/>
                    <div style={{flex:1,fontSize:14,fontWeight:600,color:C.text}}>{c.name}</div>
                    <div style={{fontSize:14,fontWeight:700,color:"#92400E"}}>{formatTime(c.totalTime)}</div>
                    {isOpen?<Icon.ChevronUp size={14} color={C.mutedL}/>:<Icon.ChevronDown size={14} color={C.mutedL}/>}
                  </button>
                  {isOpen&&<div style={{padding:"8px 12px 12px",background:C.surface,display:"flex",flexDirection:"column"}}>
                    <RecordRunButton course={c} stages={stages}/>{trackNames.length===0?<div style={{fontSize:12,color:C.muted}}>No stages found</div>:trackNames.map((name,i)=>(
                      <div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 0"}}>
                        <Icon.Lightning size={13} color={C.blue}/>
                        <div style={{fontSize:13,color:C.text}}>{i+1}. {name}</div>
                      </div>
                    ))}
                  </div>}
                </div>
              );
            }))}
            {sheet==='stat-completed'&&stages.filter(s=>s.time).map(s=>(
              <div key={s.id} style={{display:"flex",alignItems:"center",gap:10,padding:"11px 0",borderBottom:`1px solid ${C.border}`}}>
                <Icon.Lightning size={18} color={C.orange}/>
                <div style={{flex:1,fontSize:14,fontWeight:600,color:C.text}}>{s.name}</div>
                <div style={{fontSize:14,fontWeight:700,color:C.orange}}>{formatTime(s.time)}</div>
              </div>
            ))}
            {sheet==='stat-courses'&&<div style={{textAlign:"center",padding:"20px",color:C.muted,fontSize:13}}>Course history coming soon</div>}
          </div>
          </div></>
      )}


      <NetStatus tab={tab}/>
        {/* Tab bar */}
      <div style={{position:"fixed",bottom:"calc(env(safe-area-inset-bottom, 0px) + 16px)",left:24,right:24,visibility:coursePageId&&tab==="stages"?"hidden":"visible",background:"rgba(255,255,255,0.08)",WebkitBackdropFilter:"blur(10px) saturate(1.8)",backdropFilter:"blur(10px) saturate(1.8)",border:"1px solid rgba(255,255,255,0.5)",borderRadius:22,boxShadow:"0 6px 22px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.05)",display:"flex",alignItems:"center",padding:"6px 4px 5px",zIndex:50}}>
        {TABS.map(t=>{
          const active=tab===t.id;
          return(
            <button key={t.id} className="tap" onClick={()=>setTab(t.id)} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:2,background:"none",border:"none",padding:"2px 0",WebkitTapHighlightColor:"transparent",outline:"none"}}>
              <span style={{display:"flex",filter:"drop-shadow(0 0 3px rgba(255,255,255,0.9))"}}><t.Ic size={21} color={active?C.blue:C.muted}/></span>
              <span style={{fontSize:10,fontWeight:active?600:400,color:active?C.blue:C.muted,textShadow:"0 0 4px rgba(255,255,255,0.95), 0 0 8px rgba(255,255,255,0.7)"}}>{t.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
