const sun=(()=>{
const X=180,Y=40,at=(r,t)=>`${(X+r*Math.cos(t)).toFixed(1)} ${(Y+r*Math.sin(t)).toFixed(1)}`,spike=(t,w,a,b,c)=>`<path fill="${c}" d="M${at(a,t-w)}L${at(b,t)}L${at(a,t+w)}Z"/>`;
let q=7,o='';const rnd=()=>(q=q*16807%2147483647)/2147483647,N=44,T=Math.PI*2/N;
o+=`<circle cx="${X}" cy="${Y}" r="109" fill="#a596d3"/><circle cx="${X}" cy="${Y}" r="94" fill="#2f4539"/>`;
for(let i=0;i<N;i++)o+=spike((i+.5)*T,T*.3,61,83,'#7f7fc6')+spike((i+.5)*T,T*.12,70,85,'#d38ba3')+spike(i*T,T*.27,61,93,'#efb846');
o+=`<clipPath id="disc"><circle cx="${X}" cy="${Y}" r="63"/></clipPath><g clip-path="url(#disc)"><rect x="110" y="-30" width="140" height="140" fill="#b9813a"/>`;
for(let i=0;i<70;i++)o+=`<rect x="${(110+rnd()*130).toFixed(1)}" y="${(-8+rnd()*108).toFixed(1)}" width="${(9+rnd()*17).toFixed(1)}" height="${(8+rnd()*15).toFixed(1)}" fill="${['#d6a24e','#9c6629','#c89243','#e2b566'][i%4]}" fill-opacity="${(.12+rnd()*.24).toFixed(2)}"/>`;
return o+'</g>'})();
