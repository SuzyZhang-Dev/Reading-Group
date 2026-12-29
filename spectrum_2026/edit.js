// 换封面。点了页面底部的“换封面”才载入；密码只在这一页的内存里，刷新就没了
const CSS=`
.ed{width:min(720px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);margin:auto;padding:22px;border:0;background:#1b1512;color:#f5efe0;font:inherit;overflow:auto}
.ed::backdrop{background:#000c}
.ed.small{width:min(380px,calc(100vw - 24px))}
.ed h2{font-size:22px;font-weight:800;line-height:1.3;margin:0 0 14px;text-wrap:balance}
.ed:focus{outline:0}
.ed form{display:block;justify-self:stretch;margin:0;max-width:none}
.ed .word{display:block;cursor:auto}
.ed .word input{position:static;opacity:1;display:block;width:100%;height:46px;margin-top:4px;padding:0 12px;border:1px solid #8d857c;border-radius:0;background:#0a0607;color:#f5efe0;font:inherit;font-size:16px;cursor:text}
.ed input:focus-visible,.ed button:focus-visible,.edbar button:focus-visible,.ed .file:focus-within{outline:3px solid #a99bd6;outline-offset:2px}
.ed .row{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}
.ed button.act,.ed .file,.edbar button{display:inline-flex;align-items:center;position:relative;min-height:44px;padding:0 18px;border:1px solid #f5efe0;border-radius:0;background:none;color:#f5efe0;font:inherit;font-weight:500;cursor:pointer}
.ed button.main,.ed .file.main,.edbar button{background:#f5efe0;color:#0a0607}
.ed button:disabled{opacity:.45;cursor:default}
.ed .err{margin:12px 0 0;color:#ffb4a0}.ed .err:empty{display:none}
.ed .hint{margin:0 0 12px;color:#cbc2b6;font-size:14px}
.ed .work{display:grid;grid-template-columns:minmax(0,1fr) 170px;gap:22px;align-items:start}
.ed .work.one{grid-template-columns:170px minmax(0,1fr)}
.ed article{padding:20px 20px 16px}
.ed article canvas{display:block;width:100%;height:auto;box-shadow:0 1px 8px #0004}
.edstage{position:relative;width:fit-content;max-width:100%;margin:0 auto;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
.edstage>canvas{display:block;max-width:100%;max-height:52dvh}
.edbox{position:absolute;box-shadow:0 0 0 9999px #000a;outline:1px solid #f5efe0;outline-offset:-1px;cursor:move}
.edbox button{position:absolute;width:44px;height:44px;padding:0;border:0 solid #f5efe0;background:none}
.edbox button::before{content:"";position:absolute;width:20px;height:20px;border:0 solid #f5efe0;filter:drop-shadow(0 0 1px #000)}
.edbox .nw{left:0;top:0;cursor:nwse-resize}.edbox .nw::before{left:0;top:0;border-width:5px 0 0 5px}
.edbox .ne{right:0;top:0;cursor:nesw-resize}.edbox .ne::before{right:0;top:0;border-width:5px 5px 0 0}
.edbox .sw{left:0;bottom:0;cursor:nesw-resize}.edbox .sw::before{left:0;bottom:0;border-width:0 0 5px 5px}
.edbox .se{right:0;bottom:0;cursor:nwse-resize}.edbox .se::before{right:0;bottom:0;border-width:0 5px 5px 0}
.edbar{position:fixed;z-index:8;left:0;right:0;bottom:0;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:10px max(16px,2.5vw) calc(10px + env(safe-area-inset-bottom));background:#0a0607;border-top:1px solid #8d857c}
.edbar p{margin:0}.edbar button{flex:none}
.editing .wall article{cursor:pointer}.editing .wall article:hover img,.editing .wall article:focus-visible img{outline:4px solid currentColor;outline-offset:4px}
.editing .wall article:focus-visible{outline:3px solid #a99bd6;outline-offset:-3px}
.editing{padding-bottom:70px}
@media(max-width:599px){.ed{padding:18px}.ed .work,.ed .work.one{grid-template-columns:minmax(0,1fr)}.ed .work>article{width:150px;margin:0 auto}.edstage>canvas{max-height:40dvh}}`;
const el=h=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstElementChild};
const canvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});

/** 主色，算法和 build.py 的 main_color 一样；px 是缩到 60×90 之后的 RGBA */
export const colour=px=>{
const N=px.length/4,lin=v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4,mid=a=>{const s=[...a].sort((x,y)=>x-y),h=s.length>>1;return s.length%2?s[h]:(s[h-1]+s[h])/2};
const toLab=(R,G,B)=>{const r=lin(R),g=lin(G),b=lin(B);
const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
return[.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]},lab=Array.from({length:N},(_,i)=>toLab(px[i*4],px[i*4+1],px[i*4+2]));
const dist=(p,q)=>(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2,best=(n,f)=>{let k=0,v=f(0);for(let i=1;i<n;i++){const w=f(i);if(w>v){v=w;k=i}}return k};
const M=mid(lab.map(p=>p[0]));let c=[lab[best(N,i=>-Math.abs(lab[i][0]-M))]],g;
while(c.length<6)c.push(lab[best(N,i=>Math.min(...c.map(k=>dist(lab[i],k))))]);
for(let t=0;t<15;t++){g=lab.map(p=>best(6,k=>-dist(p,c[k])));c=c.map((old,k)=>{let n=0,s=[0,0,0];g.forEach((x,i)=>{if(x===k){n++;for(let j=0;j<3;j++)s[j]+=lab[i][j]}});return n?s.map(v=>v/n):old})}
const share=c.map((_,k)=>g.filter(x=>x===k).length/N),k=best(6,k=>share[k]*(.35+Math.min(Math.hypot(c[k][1],c[k][2])/.1,1)));
const even=x=>x%1===.5?2*Math.round(x/2):Math.round(x),fix=(x,n)=>+x.toFixed(n),pick=ok=>[0,1,2].map(j=>even(mid(lab.flatMap((_,i)=>ok(i)?[px[i*4+j]]:[]))));
let rgb=pick(i=>g[i]===k),[L,x,y]=c[k];const look=toLab(...rgb);
// 这一组的平均色和实际显示的颜色都看得出颜色，才算有颜色
const tint=p=>{const l=fix(p[0],3),q=fix(Math.hypot(p[1],p[2]),3);return q>=.025||q>=.012&&l>.33&&l<.98};
// 主色是黑白灰时，改用封面上最显眼的颜色：颜色越淡，要占的面积越大
if(!tint(look)||!tint(c[k])){[L,x,y]=look;
const C=lab.map(p=>Math.hypot(p[1],p[2])),H=lab.map(p=>Math.floor((Math.atan2(p[2],p[1])*180/Math.PI+360)%360));
for(const[least,part]of[[.05,.008],[.022,.06],[.015,.08]]){
const w=Array(360).fill(0);C.forEach((v,i)=>{if(v>least)w[H[i]]+=v});
const top=best(360,t=>{let s=0;for(let j=-20;j<=20;j++)s+=w[(t+j+360)%360];return s}),near=i=>C[i]>least&&Math.abs((H[i]-top+540)%360-180)<=20;
if(lab.filter((_,i)=>near(i)).length<part*N)continue;
const c=pick(near),p=toLab(...c);if(tint(p)){rgb=c;[L,x,y]=p;break}}}
const v=.2126*lin(rgb[0])+.7152*lin(rgb[1])+.0722*lin(rgb[2]);
return{c:'#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join(''),d:+(1.05/(v+.05)>=(v+.05)/.05),l:fix(L,3),q:fix(Math.hypot(x,y),3),h:fix(((Math.atan2(y,x)*180/Math.PI-8)%360+360)%360,1)}};

let word='',style;
export default({api,name,books,over,wear,draw,out,go,meta,esc})=>{
document.head.append(style??=el(`<style>${CSS}</style>`));
const call=async(method,path='',body,headers={})=>{
const pass=btoa(String.fromCharCode(...new TextEncoder().encode(word))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
try{const r=await fetch(api+path,{method,body,headers:{...headers,Authorization:'Bearer '+pass}});const d=await r.json().catch(()=>({}));
return r.ok?d:{error:d.error??(r.status===429?'太频繁了，请过一分钟再试':'没有成功，请再试一次')}}catch{return{error:'网络不通，请再试一次'}}};
const pop=d=>{document.body.append(d);d.addEventListener('close',()=>d.remove());d.showModal();return d};

const login=()=>{
const d=pop(el(`<dialog class="ed small" aria-labelledby="edh"><form><h2 id="edh">换${esc(name)}的封面</h2><input name="username" value="垃圾站2026" autocomplete="username" hidden><label class="word">密码<input name="password" type="password" autocomplete="current-password" required></label><p class="err" role="alert"></p><div class="row"><button class="act main">进入</button><button class="act" type="button" value="no">取消</button></div></form></dialog>`));
const f=d.querySelector('form'),err=d.querySelector('.err'),ok=d.querySelector('.main');
d.querySelector('[value=no]').onclick=()=>d.close();
f.onsubmit=async e=>{e.preventDefault();word=f.password.value;ok.disabled=true;err.textContent='';const r=await call('POST');ok.disabled=false;if(r.error){word='';err.textContent=r.error;f.password.select();return}d.close();enter()}};

const enter=()=>{
if(document.querySelector('.edbar'))return;
const bar=el('<div class="edbar"><p role="status">点一本书，换它的封面</p><button type="button">完成</button></div>'),say=bar.firstElementChild;
const ready=()=>out.querySelectorAll('article').forEach(a=>{a.tabIndex=0;a.setAttribute('role','button')}),seen=new MutationObserver(ready);
const pick=e=>{const a=e.target.closest?.('article');if(!a||e.type==='keydown'&&e.key!=='Enter'&&e.key!==' ')return;e.preventDefault();book(books.find(b=>'b'+b.n===a.id),t=>{say.textContent=t})};
document.body.append(bar);document.body.classList.add('editing');ready();seen.observe(out,{childList:true});out.addEventListener('click',pick);out.addEventListener('keydown',pick);
bar.querySelector('button').onclick=()=>{seen.disconnect();out.removeEventListener('click',pick);out.removeEventListener('keydown',pick);out.querySelectorAll('article').forEach(a=>{a.removeAttribute('tabindex');a.removeAttribute('role')});document.body.classList.remove('editing');bar.remove()}};

const book=(b,tell)=>{
let src=null,box,cut,col,busy=false;
const words=`<h3>${esc(b.t)}</h3><p>${esc(b.a)}</p><p>${meta(b)}</p>`;
const d=pop(el(`<dialog class="ed" aria-labelledby="edh"><h2 id="edh">《${esc(b.t)}》</h2><div class="body"></div><p class="err" role="alert"></p><div class="row"></div></dialog>`));
const body=d.querySelector('.body'),row=d.querySelector('.row'),err=d.querySelector('.err');
d.addEventListener('cancel',e=>{if(busy)e.preventDefault()});
const button=(text,fn,cls='')=>{const x=el(`<button type="button" class="act ${cls}">${text}</button>`);x.onclick=fn;return x};
const file=(text,cls='')=>{const x=el(`<label class="file ${cls}">${text}<input type="file" accept="image/*"></label>`);x.querySelector('input').onchange=e=>e.target.files[0]&&load(e.target.files[0]);return x};
const done=async(job,text)=>{busy=true;err.textContent='';row.querySelectorAll('button,input').forEach(x=>{x.disabled=true});const r=await job;busy=false;
if(r.error){err.textContent=r.error;row.querySelectorAll('button,input').forEach(x=>{x.disabled=false});return}
wear(b.n,r.v?r:null);draw();d.close();tell(text);go(b)};

const first=()=>{
body.innerHTML=`<div class="work one"><article class="${b.c?b.d?'dark':'lite':'none'}" style="background:${b.c??'none'}">${b.c?`<img src="${b.i}" width="400" height="${Math.round(400*b.r)}" alt="现在的封面">`:'<div class="blank"></div>'}${words}</article><p class="hint">选一张正面平铺的封面图，下一步可以裁边。照片会先在你的设备上缩小，再传上去。</p></div>`;
row.replaceChildren(file('选一张图片','main'),...(over[b.n]?[button('恢复原来的封面',()=>done(call('DELETE','/'+b.n),`《${b.t}》恢复了原来的封面`))]:[]),button('取消',()=>d.close()))};

const load=async f=>{
err.textContent='';const u=URL.createObjectURL(f),im=new Image();
try{im.src=u;await im.decode();const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight));src=canvas(Math.round(im.naturalWidth*k),Math.round(im.naturalHeight*k));
const x=src.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,src.width,src.height);x.imageSmoothingQuality='high';x.drawImage(im,0,0,src.width,src.height)}
catch{err.textContent='这张图打不开，请换一张 JPG 或 PNG';return}finally{URL.revokeObjectURL(u)}
box=[0,0,1,1];crop()};

const crop=()=>{
body.innerHTML=`<p class="hint">拖四个角，裁掉封面以外的部分。</p><div class="work"><div class="edstage"><div class="edbox">${[['nw','左上角'],['ne','右上角'],['sw','左下角'],['se','右下角']].map(([c,t])=>`<button type="button" class="${c}" aria-label="${t}，方向键微调"></button>`).join('')}</div></div><article>${words}</article></div>`;
const stage=body.querySelector('.edstage'),frame=body.querySelector('.edbox'),tile=body.querySelector('article');stage.prepend(src);
const save=button('换上',()=>{done(new Promise(r=>cut.toBlob(r,'image/jpeg',.86)).then(x=>call('PUT','/'+b.n,x,{'Content-Type':'image/jpeg','X-Cover':JSON.stringify(col)})),`《${b.t}》换好了`)},'main');
row.replaceChildren(save,file('换一张图'),button('取消',()=>d.close()));
let raf=0;const paint=()=>{raf=0;const[a,t,c,m]=box;Object.assign(frame.style,{left:a*100+'%',top:t*100+'%',width:(c-a)*100+'%',height:(m-t)*100+'%'});
const w=(c-a)*src.width,h=(m-t)*src.height,k=Math.min(1,480/w),r=h/w,put=(x,W,H)=>{const g=x.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(src,a*src.width,t*src.height,w,h,0,0,W,H);return g};
save.disabled=r<.92||r>2.15||w<80;err.textContent=r<.92?'框太扁了，封面要比这个高一些':r>2.15?'框太长了，封面要比这个宽一些':w<80?'这张图太小，请换一张大一点的':w<240?'这张图有点小，换上去可能会模糊':'';
if(save.disabled&&w*h<1)return;
cut=canvas(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)));put(cut,cut.width,cut.height);
col=colour(put(canvas(60,90),60,90).getImageData(0,0,60,90).data);
tile.className=col.d?'dark':'lite';tile.style.background=col.c;tile.querySelector('canvas')?.remove();tile.prepend(cut)};
const soon=()=>{raf||=requestAnimationFrame(paint)};
const move=(who,dx,dy,from=box)=>{const n=[...from],R=stage.getBoundingClientRect(),mx=Math.min(.9,56/R.width),my=Math.min(.9,56/R.height),lim=(v,a,b)=>Math.max(a,Math.min(b,v));
if(!who){dx=lim(dx,-n[0],1-n[2]);dy=lim(dy,-n[1],1-n[3]);n[0]+=dx;n[2]+=dx;n[1]+=dy;n[3]+=dy}
else{if(who[1]==='w')n[0]=lim(n[0]+dx,0,n[2]-mx);else n[2]=lim(n[2]+dx,n[0]+mx,1);if(who[0]==='n')n[1]=lim(n[1]+dy,0,n[3]-my);else n[3]=lim(n[3]+dy,n[1]+my,1)}box=n;soon()};
stage.onpointerdown=e=>{const who=e.target.closest('.edbox button')?.className??(e.target===frame?'':null);if(who===null||busy)return;e.preventDefault();e.target.focus?.();const R=stage.getBoundingClientRect(),x=e.clientX,y=e.clientY,from=box;stage.setPointerCapture(e.pointerId);
stage.onpointermove=e=>move(who,(e.clientX-x)/R.width,(e.clientY-y)/R.height,from);stage.onpointerup=stage.onpointercancel=()=>{stage.onpointermove=null}};
frame.onkeydown=e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(k&&e.target!==frame){e.preventDefault();move(e.target.className,k[0]*.01,k[1]*.01)}};
paint()};
first()};
word?enter():login()};
