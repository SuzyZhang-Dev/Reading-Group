"""算任意两个人都读过多少本书。同一本书各人记的书名不一样（繁体、副标题、标点、外文名），先认出来再数。"""
import difflib,re,subprocess

ALIAS={"shame":"羞耻","eatfo":"吃佛","啸风山庄":"呼啸山庄"}   # 靠书名认不出来的同一本

def simplify(L):
    """繁体转简体，用 macOS 自带的转换"""
    js='ObjC.import("Foundation");function run(a){return $(a[0]).stringByApplyingTransformReverse("Hant-Hans",false).js}'
    out=subprocess.run(["osascript","-l","JavaScript","-e",js,"\n".join(t.replace("\n"," ") for t in L)],capture_output=True,text=True,check=True).stdout.rstrip("\n").split("\n")
    assert len(out)==len(L);return out

def keys(t):
    k=re.sub(r"[^\w]","",re.split(r"[：:（(【]",t)[0]).lower()
    return ALIAS.get(k,k),re.sub(r"[^\w]","",re.sub(r"【.*?】","",t)).lower()

def same(a,b):
    return a[0]==b[0] or a[1]==b[1] or min(len(a[0]),len(b[0]))>=4 and difflib.SequenceMatcher(None,a[0],b[0]).ratio()>=.8

def shared(titles):
    """titles：{谁: [书名]}；返回 {(甲, 乙): 本数}，两个方向都有"""
    who=[p for p,L in titles.items() for _ in L];books=[]
    for p,t in zip(who,simplify([t for L in titles.values() for t in L])):
        k=keys(t);b=next((b for b in books if any(same(k,x) for x in b[0])),None)
        if b: b[0].append(k);b[1].add(p)
        else: books.append(([k],{p}))
    return {(a,b):sum({a,b}<=w for _,w in books) for a in titles for b in titles if a!=b}
