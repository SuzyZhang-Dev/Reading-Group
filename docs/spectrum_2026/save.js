// 存成长图。点了页面底部的“存成长图”才载入。
// 做法：把这一页放进看不见的小窗，按固定宽度重新排一遍，再照着位置画到画布上，导出 JPG
const CSS=`
.lp{width:min(720px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);margin:auto;padding:22px;border:0;background:#1b1512;color:#f5efe0;font:inherit;overflow:auto}
.lp::backdrop{background:#000c}
.lp h2{font-size:22px;font-weight:800;line-height:1.3;margin:0 0 14px}
.lp .row{display:flex;flex-wrap:wrap;gap:10px}
.lp .act{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border:1px solid #f5efe0;border-radius:0;background:none;color:#f5efe0;font:inherit;font-weight:500;text-decoration:none;cursor:pointer}
.lp .main{background:#f5efe0;color:#0a0607}
.lp .pick p{margin:0 0 6px}.lp .pick div{display:grid;grid-template-columns:repeat(4,1fr)}
.lp .pick .act{justify-content:center;padding:0;border-color:transparent;color:#cbc2b6}
.lp .pick [aria-pressed=true]{background:#f5efe0;color:#0a0607}
@media(min-width:600px){.lp .pick{display:flex;align-items:center;gap:14px}.lp .pick p{margin:0}.lp .pick div{display:flex}.lp .pick .act{width:48px}}
.lp .act:focus-visible{outline:3px solid #a99bd6;outline-offset:2px}
.lp .tell{margin:14px 0;color:#cbc2b6;font-size:14px}.lp .tell.bad{color:#ffb4a0}
.lp .view{max-height:52dvh;overflow:auto;margin:0 0 18px;background:#0a0607}
.lp .view img{display:block;width:100%;height:auto;-webkit-touch-callout:default}
.lp [hidden]{display:none!important}`;
// 一行几本：3 到 10。图最高 16384 像素，书多、列少时会被压得又窄又糊，所以从更大的数选起；书少时太多列会排不满
const range=n=>{const lo=Math.max(n>100?4:3,Math.ceil(n/50)),hi=Math.max(4,lo,Math.min(10,Math.floor(n/3)));return Array.from({length:hi-lo+1},(_,i)=>lo+i)};
const plan=n=>{const w=n*(n<5?180:n<7?175:n<10?160:150);return{n,w,scale:n<7?Math.max(1.5,1080/w):2}};
const el=h=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstElementChild},nap=t=>new Promise(r=>setTimeout(r,t));
const touch=matchMedia('(pointer:coarse)').matches;
let style;

const load=async(src,again=1)=>{const i=new Image();try{await new Promise((ok,no)=>{i.onload=ok;i.onerror=no;i.src=src});return i}catch{if(!again)throw Error('有封面没载下来，请看看网络再试一次');await nap(600);return load(src,again-1)}};

// 在小窗里排好版
const lay=async(n,w,over,f)=>{
f.name='pic';f.tabIndex=-1;f.style.cssText=`border:0;width:${w}px;height:1000px`;f.src=location.pathname;
const box=el('<div aria-hidden="true" style="position:fixed;left:0;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none"></div>');box.append(f);document.body.append(box);
for(let i=0;!f.contentWindow?.pic;i++){if(i>400)throw Error('页面没载下来，请看看网络再试一次');await nap(50)}
const win=f.contentWindow,doc=f.contentDocument;doc.documentElement.dataset.cols=n;
doc.head.append(Object.assign(doc.createElement('style'),{textContent:'html{overflow:hidden}#ctl,footer,.back{display:none!important}.say{margin-bottom:16px}'}));
for(const i of document.querySelectorAll('#ctl input'))doc.getElementById(i.id).checked=i.checked;
const kind=document.querySelector('#ctl [name=kind]:checked')?.value??'';
if(kind)doc.querySelector('h1').append(Object.assign(doc.createElement('span'),{textContent:kind,style:'font-size:.5em;margin-left:.6em'}));
for(const n in over)win.pic.wear(n,over[n]);
win.pic.draw();
// 等字体；这一页本来就没载到字体的话不等
if(document.querySelector('link[media=all]'))await Promise.race([nap(8000),(async()=>{
while(!doc.querySelector('link[media=all]'))await nap(50);
const t=doc.body.innerText;await Promise.all([['400 13px',t],['500 14px',t],['800 52px',doc.querySelector('h1').textContent]].map(([a,b])=>doc.fonts.load(`${a} "Noto Sans SC"`,b)))})().catch(()=>{})]);
return{win,doc}};

const paint=async({n:cols,w,scale},over,alive,tell)=>{
const f=document.createElement('iframe');let cv;
const go=()=>{if(!alive())throw Error('stop')};
try{
const{win,doc}=await lay(cols,w,over,f);go();
const out=doc.getElementById('out'),altar=doc.getElementById('altar'),H=Math.floor(out.getBoundingClientRect().bottom);
// 手机浏览器的画布最多约 1677 万像素，书多时略微缩小
const s=Math.min(scale,16384/H,touch?Math.sqrt(16.7e6/(w*H)):9);
cv=doc.createElement('canvas');cv.width=Math.floor(w*s);cv.height=Math.floor(H*s);
const c=cv.getContext('2d',{alpha:false});if(!c)throw Error('这个浏览器画不了这么大的图');c.imageSmoothingQuality='high';
const at=e=>{const r=e.getBoundingClientRect(),x=Math.round(r.left*s),y=Math.round(r.top*s);return[x,y,Math.round(r.right*s)-x,Math.round(r.bottom*s)-y]};
c.fillStyle=win.getComputedStyle(doc.body).backgroundColor;c.fillRect(0,0,cv.width,cv.height);
const a=altar.cloneNode(true),box=at(altar);a.setAttribute('width',box[2]);a.setAttribute('height',box[3]);
c.drawImage(await load('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(a))),...box);
const books=[...out.querySelectorAll('article')];
for(const b of books){if(!b.style.background)continue;c.fillStyle=win.getComputedStyle(b).backgroundColor;c.fillRect(...at(b))}
for(const b of out.querySelectorAll('.blank')){c.strokeStyle='#4a4a4a';c.lineWidth=s;c.strokeRect(...at(b))}
// 封面：同时载 8 张，载到一张画一张
const all=[...out.querySelectorAll('article>img')],todo=[...all];let n=0;
await Promise.all(Array.from({length:8},async()=>{for(let e;e=todo.shift();){
const i=await load(e.src);go();const r=at(e);
c.save();c.shadowColor='rgba(0,0,0,.27)';c.shadowBlur=8*s;c.shadowOffsetY=s;c.fillStyle='#fff';c.fillRect(...r);c.restore();
c.drawImage(i,...r);tell(`正在画，${++n} / ${all.length} 本`)}}));
// 文字：按浏览器排好的位置写上去
const R=doc.createRange();
for(const root of[doc.querySelector('h1'),doc.querySelector('.say'),out]){
const walk=doc.createTreeWalker(root,NodeFilter.SHOW_TEXT);
for(let t;t=walk.nextNode();){if(!t.data.trim())continue;
const y=win.getComputedStyle(t.parentElement);c.font=`${y.fontStyle} ${y.fontWeight} ${parseFloat(y.fontSize)*s}px ${y.fontFamily}`;c.fillStyle=y.color;
const m=c.measureText('国'),up=m.fontBoundingBoxAscent,dn=m.fontBoundingBoxDescent;
const spot=(i,z)=>{R.setStart(t,i);R.setEnd(t,i+z.length);return[...R.getClientRects()].filter(r=>r.width>0)};// Safari 会在上一行末尾多报一个零宽的位置
const write=(z,r)=>{
// 相邻的全角标点会被排版压窄；左括号的墨在右半边，要往回挪
const gap=/^[《〈「『（【]$/.test(z)?Math.min(0,r.width*s-c.measureText(z).width):0;
c.fillText(z,r.left*s+gap,(r.top+r.height/2)*s+(up-dn)/2)};
// 中文一个字一个字放；同一行里连着的英文整句写，词距才自然
let run='',from=null,end=0;const flush=()=>{if(from)write(run,from);run='';from=null};
const word=(i,z)=>{const q=spot(i,z);if(q.length>1&&[...z].length>1){for(const k of z){word(i,k);i+=k.length}return}
const r=q[0];if(!r)return;if(/[\u2e80-\uffff]/.test(z)){flush();write(z,r);return}
if(from&&Math.abs(r.top-from.top)<2)run+=t.data.slice(end,i).replace(/\s+/g,' ')+z;else{flush();run=z;from=r}end=i+z.length};
for(const k of t.data.matchAll(/[^\s\u2e80-\uffff]+|[\u2e80-\uffff]/gu))word(k.index,k[0]);
flush()}}
go();
// 不用 toBlob：Chrome 要等到空闲才动手，会白等几秒；直接压缩只要 0.1 秒
const u=cv.toDataURL('image/jpeg',.9);if(!u.startsWith('data:image/jpeg'))throw Error('图太大，这个浏览器存不下来');
const blob=await(await fetch(u)).blob();
return{blob,w:cv.width,h:cv.height}
}finally{f.parentElement?.remove();if(cv)cv.width=cv.height=0}};

export default({name,books,over})=>{
document.head.append(style??=el(`<style>${CSS}</style>`));
const part=document.querySelector('#ctl [name=kind]:checked')?.value??'',N=range(books.filter(b=>!part||b.k===part).length);
const d=el(`<dialog class="lp" aria-labelledby="lph"><h2 id="lph">存成长图</h2><div class="pick" role="group" aria-labelledby="lpn"><p id="lpn">一行几本</p><div>${N.map(n=>`<button type="button" class="act" value="${n}">${n}</button>`).join('')}</div></div>
<p class="tell" role="status"></p><div class="view" tabindex="0" aria-label="预览" hidden><img alt="长图预览"></div>
<div class="row"><a class="act main" hidden>下载图片</a><button type="button" class="act main" value="share" hidden>保存或转发</button><button type="button" class="act main" value="again" hidden>再试一次</button><button type="button" class="act" value="no">关闭</button></div></dialog>`);
const $=q=>d.querySelector(q),tell=$('.tell'),view=$('.view'),img=$('img'),down=$('a'),share=$('[value=share]'),again=$('[value=again]'),made={};
let turn=0,now;
const show=async k=>{
const id=++turn;now=k;d.querySelectorAll('.pick button').forEach(b=>b.setAttribute('aria-pressed',+b.value===k));
for(const e of[view,down,share,again])e.hidden=true;tell.classList.remove('bad');tell.textContent='正在排版';
try{
const p=made[k]??=await paint(plan(k),over,()=>id===turn,t=>{if(id===turn)tell.textContent=t});if(id!==turn)return;
const file=new File([p.blob],`${name}-2026阅读光谱${part&&'-'+part}-一行${k}本.jpg`,{type:'image/jpeg'});
// 微信里长按只认 data 地址的图
p.url??=touch?await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(p.blob)}):URL.createObjectURL(p.blob);if(id!==turn)return;
img.src=p.url;view.hidden=false;view.scrollTop=0;
const can=touch&&navigator.canShare?.({files:[file]});share.hidden=!can;share.onclick=()=>navigator.share({files:[file]}).catch(()=>{});
down.hidden=touch;down.href=p.url;down.download=file.name;
tell.textContent=`${touch?'长按图片就能保存。':''}${p.w} × ${p.h} 像素，${(p.blob.size/1e6).toFixed(1)} MB`;
}catch(e){if(id!==turn)return;tell.classList.add('bad');tell.textContent=/[\u4e00-\u9fff]/.test(e.message)?e.message:'没有画成，请再试一次';again.hidden=false}};
d.querySelectorAll('.pick button').forEach(b=>{b.onclick=()=>{if(+b.value!==now||!again.hidden)show(+b.value)}});
again.onclick=()=>show(now);$('[value=no]').onclick=()=>d.close();
d.addEventListener('close',()=>{turn++;for(const p of Object.values(made))if(p.url?.startsWith('blob:'))URL.revokeObjectURL(p.url);d.remove()});
document.body.append(d);d.showModal();show(Math.min(N.at(-1),Math.max(N[0],innerWidth>=700?9:4)))};
