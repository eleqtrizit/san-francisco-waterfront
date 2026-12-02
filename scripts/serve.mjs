// Static server for dist/: serves precompressed .br (see compress-dist.mjs),
// long-lived caching for hashed assets, and Range requests for video.
// usage: node scripts/serve.mjs [--host 0.0.0.0] [--port 5566] [--dir dist]
import {createServer} from 'node:http';
import {createReadStream,existsSync,statSync} from 'node:fs';
import {extname,join,normalize,resolve} from 'node:path';

const arg=(n,d)=>{const i=process.argv.indexOf('--'+n);return i<0?d:process.argv[i+1];};
const host=arg('host','0.0.0.0'),port=+arg('port',5566),root=resolve(arg('dir','dist'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json',
  '.webp':'image/webp','.mp4':'video/mp4','.woff2':'font/woff2','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.csv':'text/csv'};

createServer((req,res)=>{
  let path=normalize(decodeURIComponent(new URL(req.url,'http://x').pathname));
  if(path.endsWith('/'))path+='index.html';
  let file=join(root,path);
  if(!file.startsWith(root)||!existsSync(file)||statSync(file).isDirectory()){res.writeHead(404).end('Not found');return;}
  const ext=extname(file),size=statSync(file).size;
  const headers={'Content-Type':types[ext]??'application/octet-stream','Accept-Ranges':'bytes','Vary':'Accept-Encoding',
    'Cache-Control':path.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache'};
  const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range??'');
  if(range&&!existsSync(file+'.br')){
    const start=range[1]?+range[1]:Math.max(0,size-+range[2]),end=range[1]&&range[2]?Math.min(+range[2],size-1):size-1;
    if(start>end||start>=size){res.writeHead(416,{'Content-Range':`bytes */${size}`}).end();return;}
    res.writeHead(206,{...headers,'Content-Range':`bytes ${start}-${end}/${size}`,'Content-Length':end-start+1});
    createReadStream(file,{start,end}).pipe(res);return;
  }
  if(/\bbr\b/.test(req.headers['accept-encoding']??'')&&existsSync(file+'.br')){
    file+='.br';headers['Content-Encoding']='br';headers['Content-Length']=statSync(file).size;
  }else headers['Content-Length']=size;
  res.writeHead(200,headers);
  if(req.method==='HEAD')res.end();else createReadStream(file).pipe(res);
}).listen(port,host,()=>console.log(`Serving ${root} at http://${host}:${port}/`));
