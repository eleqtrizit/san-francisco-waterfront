// Load-performance probe: headless Chrome, CPU throttled, software WebGL.
// usage: node scripts/perf.mjs [--url U] [--runs N] [--cpu 6] [--phone] [--port 9334]
// GPU work is software (SwiftShader) so frame rate is NOT meaningful; this
// measures load cost: time to ready, main-thread blocking, bytes, heap.
import {spawn} from 'node:child_process';
import {existsSync,readdirSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';

const arg=(n,d)=>{const i=process.argv.indexOf('--'+n);return i<0?d:(process.argv[i+1]?.startsWith('--')||i+1>=process.argv.length?true:process.argv[i+1]);};
const profile=process.argv.includes('--profile');
const url=arg('url','http://localhost:5566/'),runs=+arg('runs',3),cpu=+arg('cpu',6),phone=process.argv.includes('--phone'),port=+arg('port',9334);
function findChrome(){
  if(process.env.CHROME_PATH)return process.env.CHROME_PATH;
  const root=join(homedir(),'.cache/ms-playwright');
  if(existsSync(root))for(const d of readdirSync(root).filter(d=>/^chromium-\d+$/.test(d)).sort().reverse()){
    const p=join(root,d,'chrome-linux64/chrome');if(existsSync(p))return p;
  }
  return 'google-chrome';
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const median=a=>{const s=[...a].sort((x,y)=>x-y);return s[Math.floor(s.length/2)];};

async function once(){
  const [w,h]=phone?[390,844]:[1440,900];
  const proc=spawn(findChrome(),['--headless=new','--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',`--remote-debugging-port=${port}`,`--window-size=${w},${h}`,'about:blank'],{stdio:'ignore'});
  try{
    await sleep(2500);
    const tabs=await (await fetch(`http://localhost:${port}/json`)).json();
    const ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
    await new Promise(r=>ws.onopen=r);
    let id=0;const pending=new Map(),events=[];
    ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){pending.get(m.id)(m.result);pending.delete(m.id);}else events.push(m);};
    const cmd=(method,params={})=>new Promise(r=>{const i=++id;pending.set(i,r);ws.send(JSON.stringify({id:i,method,params}));});
    const ev=async f=>(await cmd('Runtime.evaluate',{expression:f,returnByValue:true,awaitPromise:true})).result.value;
    await cmd('Page.enable');await cmd('Network.enable');await cmd('Performance.enable');
    await cmd('Network.setCacheDisabled',{cacheDisabled:true});
    await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:phone?3:1,mobile:phone});
    if(phone)await cmd('Emulation.setTouchEmulationEnabled',{enabled:true});
    await cmd('Emulation.setCPUThrottlingRate',{rate:cpu});
    await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`window.__long=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())__long.push(e.duration)}).observe({type:'longtask',buffered:true})}catch{}`});
    if(profile){await cmd('Profiler.enable');await cmd('Profiler.setSamplingInterval',{interval:2000});await cmd('Profiler.start');}
    const t0=Date.now();
    await cmd('Page.navigate',{url:url+(phone&&!url.includes('?')?'?touch':'')});
    let ready=-1;
    for(let i=0;i<600;i++){
      await sleep(250);
      if(await ev(`document.querySelector('.world-scene')?.dataset.ready`)==='true'){ready=Date.now()-t0;break;}
    }
    await sleep(1500);
    let bytes=0,count=0;
    for(const e of events)if(e.method==='Network.loadingFinished'){bytes+=e.params.encodedDataLength;count++;}
    if(profile){
      const prof=(await cmd('Profiler.stop')).profile,nodes=new Map(prof.nodes.map(n=>[n.id,n])),self=new Map();
      prof.samples.forEach((nid,i)=>{const f=nodes.get(nid).callFrame,k=`${f.functionName||'(anon)'} ${f.url.split('/').pop()}:${f.lineNumber}`;self.set(k,(self.get(k)||0)+prof.timeDeltas[i]/1000);});
      console.log('self ms (top 15):',JSON.stringify([...self].sort((a,b)=>b[1]-a[1]).slice(0,15).map(([k,v])=>[k,Math.round(v)]),null,1));
    }
    const m=Object.fromEntries((await cmd('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
    const long=JSON.parse(await ev('JSON.stringify(__long)'));
    const tri=await ev(`document.querySelector('.world-scene')?.dataset.triangles`);
    return {readyMs:ready,transferMB:bytes/1048576,requests:count,scriptS:m.ScriptDuration,taskS:m.TaskDuration,
      blockingS:long.reduce((a,d)=>a+Math.max(0,d-50),0)/1000,longestTaskMs:Math.max(0,...long),heapMB:m.JSHeapUsedSize/1048576,triangles:+tri||0};
  }finally{proc.kill();await sleep(500);}
}
const results=[];
for(let i=0;i<runs;i++)results.push(await once());
const keys=Object.keys(results[0]),out={};
for(const k of keys)out[k]=+median(results.map(r=>r[k])).toFixed(2);
console.log(JSON.stringify({cpu:`${cpu}x slowdown`,viewport:phone?'phone':'desktop',runs,median:out,all:results.map(r=>r.readyMs)}));
