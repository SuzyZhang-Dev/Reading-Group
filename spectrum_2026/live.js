// 线上换过的封面：最多等半秒再开始画；来晚了就先画原来的，到了再换上
const api='/api/covers/__SLUG__',LOOK=['i','c','d','r','l','q','h'],over={},orig=new Map(B.map(b=>[b.n,{...b}]));
const wear=(n,o)=>{const b=B.find(b=>b.n===+n);if(!b)return;const a=o?{...o,i:`${api}/${n}-${o.v}.jpg`}:orig.get(b.n);if(o)over[n]=o;else delete over[n];for(const k of LOOK)if(a[k]===undefined)delete b[k];else b[k]=a[k]};
const button=(id,file)=>$(id).addEventListener('click',async e=>{const t=e.currentTarget;t.disabled=true;try{(await file()).default({api,name:'__NAME__',books:B,over,wear,draw,out,go,meta,esc})}catch{t.textContent='没打开，请刷新再试'}t.disabled=false});
// 存长图时，这一页会在看不见的小窗里再排一次，由 save.js 指挥
if(window.name==='pic')window.pic={wear,draw};else{
let shown=false;const late=setTimeout(()=>{shown=true;start()},500);
fetch(api).then(r=>r.ok?r.json():{}).catch(()=>({})).then(o=>{clearTimeout(late);const L=Object.entries(o);for(const[n,x]of L)wear(n,x);if(!shown)start();else if(L.length)draw()});
button('swap',()=>import('../edit.js'));button('save',()=>import('../save.js'))}
