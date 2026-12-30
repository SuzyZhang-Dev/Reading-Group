"""把每个人的书单做成页面。

人员和顺序写在 people.json；每个人的原始材料放在 people/<slug>/：
  书单.xlsx         表头要有“书名”，其余列（月份、作者、性别、字数、分类、评分）有就用
  covers/序号.jpg   封面，png、webp 也行
  线上封面/         朋友在网页上换过的封面，由 long.py 同步下来，只用在单页版、长图和入口页的色带上
  补充.json         可选，按序号补表格里缺的国家、分类，或改正书名、作者、性别、评分；带“月份”的是表格里还没填的新书

python3 build.py          生成全部
python3 build.py que      只重做一个人（入口页照样更新）

网页写进 ../docs/spectrum_2026/；people/ 里另存一份可以单独发人的“单页版.html”。
"""
from datetime import date,timedelta
import base64,html as H,io,json,re,shutil,sys,unicodedata,warnings
from pathlib import Path
import numpy as np,openpyxl
import overlap
from PIL import Image
warnings.simplefilter("ignore")
D=Path(__file__).resolve().parent;OUT=D.parent/"docs/spectrum_2026"
START=8  # 光谱从这个色相（OKLCH 角度）开始
ALSO={"月份":["记录（阅毕）时间","读完日期"],"性别":["作者性别"],"字数":["字数（万）"],"国家":["国籍"]}  # 同一列的其他叫法
SHORT={"法国":"法","美国":"美","英国":"英","德国":"德","中国":"中","中国台湾":"台","日本":"日","韩国":"韩","俄罗斯":"俄","爱尔兰":"爱","挪威":"挪","匈牙利":"匈","奥地利":"奥"}  # 国家单独成列时，换成和大家一样的简称
MON={m:i+1 for i,m in enumerate("jan feb mar apr may jun jul aug sep oct nov dec".split())}

def oklab(rgb):
    c=rgb/255.;c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
    l=c@np.array([[.4122214708,.2119034982,.0883024619],[.5363325363,.6806995451,.2817188376],[.0514459929,.1073969566,.6299787005]])
    return np.cbrt(l)@np.array([[.2104542553,1.9779984951,.0259040371],[.793617785,-2.428592205,.7827717662],[-.0040720468,.4505937099,-.808675766]])

def tint(l,q):
    """看得出颜色：近黑、近白和灰都不算"""
    return q>=.025 or q>=.012 and .33<l<.98

def accent(px,lab):
    """黑白灰封面上最显眼的一块颜色：颜色越淡，要占的面积越大"""
    C=np.hypot(lab[:,1],lab[:,2]);h=(np.degrees(np.arctan2(lab[:,2],lab[:,1]))%360).astype(int)%360
    for least,part in((.05,.008),(.022,.06),(.015,.08)):
        m=C>least
        w=np.bincount(h[m],C[m],360);top=int(np.argmax([w[np.arange(k-20,k+21)%360].sum() for k in range(360)]))
        near=m&(abs((h-top+180)%360-180)<=20)
        if near.mean()<part: continue
        rgb=np.median(px[near],0).round();L,x,y=oklab(rgb[None])[0]
        if tint(round(L,3),round(np.hypot(x,y),3)): return rgb

def main_color(im):
    """聚成 6 色，按面积选主色；有彩色的权重高于黑白灰。主色是黑白灰时，改用封面上的点缀色"""
    px=np.asarray(im.resize((60,90))).reshape(-1,3).astype(float);lab=oklab(px)
    c=[lab[np.argmin(abs(lab[:,0]-np.median(lab[:,0])))]]
    for _ in range(5): c.append(lab[np.argmax(np.min([((lab-k)**2).sum(1) for k in c],0))])
    c=np.array(c)
    for _ in range(15):
        g=np.argmin(((lab[:,None]-c)**2).sum(2),1)
        c=np.array([lab[g==i].mean(0) if (g==i).any() else c[i] for i in range(6)])
    share=np.bincount(g,minlength=6)/len(g);C=np.hypot(c[:,1],c[:,2])
    i=int(np.argmax(share*(.35+np.minimum(C/.1,1))))
    rgb=np.median(px[g==i],0).round();look=oklab(rgb[None])[0]
    # 这一组的平均色和实际显示的颜色都看得出颜色，才算有颜色
    if all(tint(round(L,3),round(np.hypot(x,y),3)) for L,x,y in(look,c[i])): return rgb.astype(int),c[i]
    a=accent(px,lab)
    return (rgb.astype(int),look) if a is None else (a.astype(int),oklab(a[None])[0])

def month(v):
    if hasattr(v,"month"): return v.month
    if isinstance(v,(int,float)) and v>40000: return (date(1899,12,30)+timedelta(int(v))).month  # Excel 的日期序号
    s=str(v or "").strip().lower();m=re.search(r"(?<=\d{4}[./-])\d{1,2}",s) or re.search(r"\d+",s)   # 2026.03.05 取中间的 3
    return MON.get(s[:3]) or (int(m[0]) if m and 1<=int(m[0])<=12 else 0)

def number(v):
    m=re.search(r"\d+(\.\d+)?",str(v or ""));v=float(m[0]) if m else 0;return int(v) if v==int(v) else v

def read(path):
    """按表头找列，所以各人的表格列序可以不一样"""
    wb=openpyxl.load_workbook(path,data_only=True)
    for ws in sorted(wb.worksheets,key=lambda w:"2026" not in w.title):
        rows=list(ws.iter_rows(values_only=True))
        h=next((i for i,r in enumerate(rows) if any(str(c or "").strip()=="书名" for c in r)),None)
        if h is None: continue
        col={str(c).strip():i for i,c in reversed(list(enumerate(rows[h]))) if c}
        for k,vs in ALSO.items():
            for v in vs:
                if v in col: col.setdefault(k,col[v])
        if "虚构/非" in col: col["分类"]=col["虚构/非"]   # 另有一列写虚构和非虚构的，用那一列
        get=lambda r,k:r[col[k]] if k in col and col[k]<len(r) else None
        txt=lambda v:unicodedata.normalize("NFC",re.sub(r"\s+"," ",str(v or "")).strip())   # ş 之类拆开写的字母合回一个
        L=[]
        for r in rows[h+1:]:
            if not txt(get(r,"书名")) or ("计数" in col and not isinstance(get(r,"计数"),(int,float))): continue
            if "作者" in col and not any(txt(get(r,k)) for k in("作者","月份","评分")): continue  # 只有书名的是待读
            t=re.sub(r"^《([^《》]*)》$|^<([^<>]*)>$",lambda m:(m[1] or m[2]).strip(),re.sub(r"^[\U0001f300-\U0001faff\u2600-\u27bf\ufe0f\s]+","",txt(get(r,"书名"))));a=txt(get(r,"作者"))
            if c:=txt(get(r,"国家")):
                if c not in("中国","中国台湾"): a=re.sub(r"(?<=[\u4e00-\u9fff]) (?=[\u4e00-\u9fff])","·",a)   # 译名里的空格是间隔号
                a=f"[{SHORT.get(c,c)}]{a}"
            L.append(dict(n=int(get(r,"计数") or len(L)+1),m=month(get(r,"月份")),t=t,a=a,g=txt(get(r,"性别")),k=txt(get(r,"分类")),s=number(get(r,"评分")),w=number(get(r,"字数"))))
        return L
    raise SystemExit(f"{path} 里找不到“书名”这一列")

def authors(a):
    """把合著的作者拆成一个个人；纯中文名之间用空格隔开"""
    for s in re.split(r"[；;/]",re.sub(r"\[.+?\]","",a)):
        s=s.strip();yield from s.split() if re.fullmatch(r"[\u4e00-\u9fff]{2,4}( [\u4e00-\u9fff]{2,4})+",s) else [s]

def fill(name,**kw):
    s=(D/name).read_text().replace("__SUN__",(D/"sun.js").read_text().strip())
    for k,v in kw.items(): s=s.replace(f"__{k}__",str(v))
    left=set(re.findall(r"__[A-Z]+__",s));assert not left,left
    return s

def person(p):
    src=D/"people"/p["slug"];B=read(p["path"]);more=src/"补充.json"
    for n,x in (json.loads(more.read_text()) if more.exists() else {}).items():
        b=next((b for b in B if b["n"]==int(n)),None)
        if "月份" in x:   # 整本写在这里的新书：表格里填上这一行之后，就以表格为准
            if not b: B.append(dict(n=int(n),m=month(x["月份"]),t=x["书名"],a=f"[{x['国家']}]{x['作者']}",g=x["性别"],k=x["分类"],s=number(x.get("评分")),w=number(x.get("字数"))))
            continue
        assert b,f"{p['name']}的表格里没有 {n} 号"
        head=re.match(r"\[.+?\]|",b["a"])[0]   # 改作者名时，留住表格里的国家
        for k,v in x.items():
            if k=="作者": v=head+v
            if k!="国家": b[{"书名":"t","作者":"a","性别":"g","分类":"k","评分":"s"}[k]]=v
        if "国家" in x: b["a"]=f"[{x['国家']}]"+re.sub(r"^\[.+?\]","",b["a"])
    full=sum(b["w"]>0 for b in B)>=.9*len(B);words=round(sum(b.pop("w") for b in B)) if full else 0  # 字数没填全就不报总数
    women={x for b in B if b.pop("g")=="女" for x in authors(b["a"]) if x}-set(p.get("men",[]))
    if p.get("women") is False: women=set()   # 性别核不准的，页面上不报女作家人数
    lands={x for b in B for x in re.findall(r"\[(.+?)\]",b["a"])}
    out=OUT/p["slug"];shutil.rmtree(out/"covers",ignore_errors=True);(out/"covers").mkdir(parents=True)
    data={}
    for b in B:
        f=next((f for e in("jpg","jpeg","png","webp") if (f:=src/"covers"/f"{b['n']}.{e}").exists()),None)
        if not f: continue
        im=Image.open(f).convert("RGB");rgb,(L,x,y)=main_color(im)
        im.thumbnail((400,800));t=io.BytesIO();im.save(t,"JPEG",quality=84)
        (out/"covers"/f"{b['n']}.jpg").write_bytes(t.getvalue());data[b["n"]]="data:image/jpeg;base64,"+base64.b64encode(t.getvalue()).decode()
        b["i"]=f"covers/{b['n']}.jpg";b["c"]="#%02x%02x%02x"%tuple(rgb);b["r"]=round(im.height/im.width,3)
        v=rgb/255.;v=np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)@[.2126,.7152,.0722]
        b["d"]=int(1.05/(v+.05)>=(v+.05)/.05)                   # 白字或黑字，取对比度高的
        b["l"],b["q"]=round(float(L),3),round(float(np.hypot(x,y)),3)   # 明度、彩度
        b["h"]=round(float(np.degrees(np.arctan2(y,x))-START)%360,1)    # 色相，从正红起算
    total=f"读完 {len(B)} 本书"+(f"，约 {words} 万字" if words else "")
    who="，".join(x for x in(f"作者来自 {len(lands)} 个国家和地区"+("" if women else "。") if lands else "",f"<span>其中有 {len(women)} 位女作家。</span>" if women else "") if x)
    js=lambda L:json.dumps(L,ensure_ascii=False).replace("<","\\u003c")
    # 表里没有的条目不做筛选：没填月份、评分就没有那个排法，没分虚构和非虚构就没有类别
    pick=lambda name,legend,L:f"<fieldset><legend>{legend}</legend>\n"+"\n".join(f'<label><input type="radio" name="{name}" id="{i}" value="{v}"{"" if j else " checked"}><span>{t}</span></label>' for j,(i,v,t) in enumerate(L))+"</fieldset>\n"
    sorts=[("s-color","color","光谱")]+[("s-month","month","月份")]*any(b["m"] for b in B)+[("s-star","star","评分")]*any(b["s"] for b in B)
    tools=(pick("sort","排列方式",sorts) if len(sorts)>1 else "")+(pick("kind","类别",[("k-all","","全部"),("k-fic","虚构","虚构"),("k-non","非虚构","非虚构")]) if len({b["k"] for b in B})>1 else "")
    kw=dict(TODO="" if p.get("blank") else "<p>封面待补（${b.n} 号）</p>",NAME=H.escape(p["name"]),TOOLS=f'<form id="ctl">\n{tools}</form>\n' if tools else '<form id="ctl" hidden></form>\n')
    page=fill("template.html",DATA=js(B),SAY=f"{total}。"+(f"<br>{who}" if who else ""),BACK='<a class="back" href="../">垃圾站2026</a>\n',FOOT='<footer><button type="button" id="save">存成长图</button><button type="button" id="swap">换封面</button></footer>\n',LIVE=(D/"live.js").read_text().strip(),SLUG=p["slug"],**kw)
    (out/"index.html").write_text(re.sub(r'<meta name="claude:search".*?>\n?',"",page))
    more=src/"线上封面";new=json.loads((more/"目录.json").read_text()) if (more/"目录.json").exists() else {}
    solo=[{**b,"i":data[b["n"]]} if b["n"] in data else b for b in B]
    for b in solo:
        if x:=new.get(str(b["n"])): b.update({k:x[k] for k in "cdlqhr"},i="data:image/jpeg;base64,"+base64.b64encode((more/f"{b['n']}.jpg").read_bytes()).decode())
    (src/"单页版.html").write_text(fill("template.html",DATA=js(solo),SAY=f"{total}。"+(f"<br>{who}" if who else ""),BACK="",FOOT="",LIVE="start();",**kw))
    miss=[b for b in B if "c" not in b]
    print(f"{p['name']}：{total}，{len(lands)} 个国家和地区{f"，{len(women)} 位女作家" if women else ""}；缺 {len(miss)} 张封面")
    for b in miss: print(f"  {b['n']}.jpg  {b['t']}")
    # 入口页的色带：有颜色的按色相，后面接黑、灰、白
    C=[b for b in solo if "c" in b]
    return dict(titles=[b["t"] for b in B],strip=[b["c"] for b in sorted((b for b in C if tint(b["l"],b["q"])),key=lambda b:b["h"])]+[b["c"] for b in sorted((b for b in C if not tint(b["l"],b["q"])),key=lambda b:b["l"])])

people=json.loads((D/"people.json").read_text());cache=D/"people/summary.json"
known=json.loads(cache.read_text()) if cache.exists() else {}
only=set(sys.argv[1:]);assert only<={p["slug"] for p in people},f"people.json 里没有 {only}"
for p in people:
    p["path"]=Path(p["list"]).expanduser() if "list" in p else D/"people"/p["slug"]/"书单.xlsx"
    if p["path"].exists() and (not only or p["slug"] in only): known[p["slug"]]=person(p)
    elif not p["path"].exists(): known.pop(p["slug"],None);print(f"{p['name']}：还没有书单")
cache.parent.mkdir(exist_ok=True);cache.write_text(json.dumps(known,ensure_ascii=False))

def row(p):
    name=H.escape(p["name"]);k=known.get(p["slug"])
    if not k: return f'<li class="wait"><div><div class="who"><h2>{name}</h2><p>书单还没到</p></div></div></li>'
    n=len(k["strip"]);bars="".join(f'<path fill="{c}" d="M{i} 0h1.05v1h-1.05z"/>' for i,c in enumerate(k["strip"]))
    return f'<li><a href="{p["slug"]}/"><div class="who"><h2>{name}</h2></div><svg viewBox="0 0 {n} 1" preserveAspectRatio="none" aria-hidden="true">{bars}</svg></a></li>'
for f in("edit.js","save.js"): shutil.copy(D/f,OUT/f)
# 入口页“全部人都读了的书”：六份书单里都有的书，用哪一页的几号封面（挑最清楚的）
SHARED=[("yiyi",15,"进烤箱的好日子"),("yiyi",35,"每一句话语都坐着别的眼睛"),("yiyi",64,"时世逝")]
shutil.rmtree(OUT/"shared",ignore_errors=True);(OUT/"shared").mkdir()
pics=[];wide=0
for i,(who,n,t) in enumerate(SHARED,1):
    im=Image.open(next((D/"people"/who/"covers").glob(f"{n}.*"))).convert("RGB");im.thumbnail((408,408));im.save(OUT/"shared"/f"{i}.jpg",quality=86)
    pics.append(f'<img src="shared/{i}.jpg" width="{im.width}" height="{im.height}" alt="《{t}》封面" fetchpriority="low">');wide+=im.width/im.height
# 入口页“多元混乱关系实录”：两两都读过多少本，越亮越多（底色从暗棕到太阳的金色）
LOVE=[p for s in("que","yingjun","shanshan","meimei","yiyi","tuzi") for p in people if p["slug"]==s and s in known]   # 重合多的排在一起
both=overlap.shared({p["slug"]:known[p["slug"]]["titles"] for p in LOVE});most=max(both.values())
RAMP=[(0,(27,21,18)),(.3,(79,51,26)),(.6,(156,102,41)),(.8,(200,146,67)),(1,(239,184,70))]
def cell(n):
    v=n/most;c=[round(np.interp(v,[a for a,_ in RAMP],[x[k] for _,x in RAMP])) for k in range(3)]
    return f'<td style="background:#{"%02x%02x%02x"%tuple(c)}{";color:#0a0607" if v>.61 else ""}">{n}</td>'   # 亮格子上用黑字
nm=[H.escape(p["name"]) for p in LOVE]
love='<table class="love"><caption>两人都读过的本数</caption>\n'+"\n".join(f'<tr><th scope="row">{nm[i]}</th>'+"".join(cell(both[LOVE[i]["slug"],LOVE[j]["slug"]]) for j in range(i))+"</tr>" for i in range(1,len(LOVE)))+"\n<tr><td></td>"+"".join(f'<th scope="col">{x}</th>' for x in nm[:-1])+"</tr></table>"
(OUT/"index.html").write_text(fill("hub.html",LOVE=love,ROWS="\n".join(map(row,people)),SHARED="".join(pics),WIDE=round(wide,4)))
