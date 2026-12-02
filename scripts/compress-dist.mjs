// Precompress dist/ text assets with brotli (q11) next to the originals as .br.
import {readdirSync,readFileSync,writeFileSync,statSync} from 'node:fs';
import {brotliCompressSync,constants} from 'node:zlib';
import {join,extname} from 'node:path';

const exts=new Set(['.js','.css','.html','.json','.svg','.txt','.csv']);
let before=0,after=0;
(function walk(dir){
  for(const name of readdirSync(dir)){
    const p=join(dir,name);
    if(statSync(p).isDirectory()){walk(p);continue;}
    if(!exts.has(extname(name)))continue;
    const raw=readFileSync(p);
    const br=brotliCompressSync(raw,{params:{[constants.BROTLI_PARAM_QUALITY]:11,[constants.BROTLI_PARAM_SIZE_HINT]:raw.length}});
    writeFileSync(p+'.br',br);before+=raw.length;after+=br.length;
  }
})(process.argv[2]??'dist');
console.log(`brotli: ${(before/1048576).toFixed(1)} MB -> ${(after/1048576).toFixed(1)} MB`);
