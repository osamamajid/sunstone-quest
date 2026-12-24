import {NodeIO,Document} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions'; import {MeshoptDecoder} from 'meshoptimizer'; import fs from 'fs';
await MeshoptDecoder.ready; const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const D='../mesh2motion-app/static/assets/human/animations/';
const pick={idle:'polearm-idle',run:'polearm-run',jumpStart:'jump-start',jumpAir:'jump-air',runJump:'jump-running',fall:'freefall',climb:'climb-ladder',swing:'two-handed-horizontal-swing',staff:'staff-combo',hit:'hit-chest',win:'victory-fist-pump',stand:'idle-a',torch:'idle-torch',cheer:'cheer-two-arms',land:'jump-land',greet:'greeting'};
// compact clip file: 30 fps, quaternions as int16, pelvis offset as float
const out={fps:30,bones:null,clips:{}}; const chunks=[]; let off=0;
for(const [n,f] of Object.entries(pick)){ const doc=await io.read(D+f+'.glb'),a=doc.getRoot().listAnimations()[0]; const ch=a.listChannels(); const rot={},pos={}; let T=0;
 for(const c of ch){const b=c.getTargetNode().getName(),s=c.getSampler(); T=Math.max(T,s.getInput().getMax([])[0]); if(b.includes('leaf'))continue; if(c.getTargetPath()=='rotation')rot[b]=s; if(c.getTargetPath()=='translation'&&(b=='pelvis'||b=='root'))pos[b]=s}
 out.bones??=Object.keys(rot); const N=Math.round(T*30)+1;
 const samp=(s,t,k)=>{const I=s.getInput(),O=s.getOutput(),m=I.getCount();let i=0;while(i<m-2&&I.getScalar(i+1)<t)i++; const t0=I.getScalar(i),t1=m>1?I.getScalar(i+1):t0+1,u=Math.min(1,Math.max(0,(t-t0)/(t1-t0))); const A=O.getElement(i,[]),B=O.getElement(Math.min(i+1,m-1),[]); let d=0; if(k==4)for(let j=0;j<4;j++)d+=A[j]*B[j]; const r=A.map((v,j)=>v*(1-u)+(k==4&&d<0?-B[j]:B[j])*u); if(k==4){const l=Math.hypot(...r);return r.map(v=>v/l)} return r};
 const q=new Int16Array(N*out.bones.length*4),p=new Float32Array(N*3); for(let i=0;i<N;i++){out.bones.forEach((b,j)=>samp(rot[b],i/30,4).forEach((v,k)=>q[(i*out.bones.length+j)*4+k]=Math.round(v*32767))); samp(pos.pelvis,i/30,3).forEach((v,k)=>p[i*3+k]=v)}
 out.clips[n]={n:N,q:off,p:off+q.byteLength}; for(const x of [q,p]){const bf=Buffer.from(x.buffer);chunks.push(bf);off+=bf.length} if(off%4){chunks.push(Buffer.alloc(4-off%4));off+=4-off%4}
 console.log(n,T.toFixed(2),N,[...p.slice(0,3)].map(v=>v.toFixed(3)),[...p.slice(-3)].map(v=>v.toFixed(3)))}
fs.mkdirSync('../dist',{recursive:true}); fs.writeFileSync('../dist/moves.json',JSON.stringify(out)); fs.writeFileSync('../dist/moves.bin',Buffer.concat(chunks)); console.log(off);
