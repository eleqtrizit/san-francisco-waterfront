import {useEffect,useState} from 'react';

// CityWorld publishes drawn-frames-per-second, quality tier and triangle count
// on the scene element's dataset once a second; this only displays them.
// Also shows the GPU the browser reports; software renderers are flagged.
// Hide with ?fps=0. Note the scene deliberately idles at 30 fps when nothing moves.
function gpuName(){
  try{
    const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');
    if(!gl)return 'no WebGL2';
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    const name=String(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name.replace(/^ANGLE \((.*)\)$/,'$1').replace(/\s*\(0x[0-9a-f]+\)/gi,'');
  }catch{return 'unknown';}
}
const software=(name:string)=>/swiftshader|llvmpipe|software|softpipe|microsoft basic/i.test(name);

export default function FpsCounter(){
  const [gpu]=useState(gpuName);
  const [stats,setStats]=useState({fps:'–',quality:'',triangles:''});
  useEffect(()=>{
    const read=()=>{
      const d=document.querySelector<HTMLElement>('.world-scene')?.dataset;
      setStats(prev=>{
        const next={fps:d?.fps??'–',quality:d?.quality??'',triangles:d?.triangles??''};
        return prev.fps===next.fps&&prev.quality===next.quality&&prev.triangles===next.triangles?prev:next;
      });
    };
    const timer=setInterval(read,500);read();
    return()=>clearInterval(timer);
  },[]);
  if(new URLSearchParams(location.search).get('fps')==='0')return null;
  const tris=stats.triangles?` · ${(+stats.triangles/1e6).toFixed(2)}M tris`:'';
  return <div className="fps-counter" role="status" aria-label="Frames per second">
    {stats.fps} fps{stats.quality?` · Q${stats.quality}`:''}{tris}
    <div className="fps-gpu" data-software={software(gpu)}>{software(gpu)?'⚠ CPU (software) · ':''}{gpu}</div>
  </div>;
}
