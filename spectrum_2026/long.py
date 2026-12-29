"""把一个人的书墙存成长图：python3 long.py que

会先把朋友在主站上换过的封面同步到 people/<slug>/线上封面/，重做页面，再导出。
"""
import json,os,re,subprocess,sys,tempfile,urllib.error,urllib.request
from pathlib import Path
from PIL import Image
HERE=Path(__file__).resolve().parent;WHO=sys.argv[1] if len(sys.argv)>1 else "que";D=HERE/"people"/WHO
SITE=os.environ.get("SITE","https://moonbookclub.netlify.app")
def sync():
    get=lambda u:urllib.request.urlopen(urllib.request.Request(f"{SITE}/api/covers/{WHO}{u}",headers={"User-Agent":"Mozilla/5.0"}),timeout=20).read()
    try: new=json.loads(get(""))
    except urllib.error.HTTPError as e: return print(f"主站还没有换封面的功能（{e.code}），用本地的封面")
    except (OSError,ValueError) as e: return print(f"连不上主站，用上次同步的封面（{e}）")
    box=D/"线上封面";box.mkdir(exist_ok=True);index=box/"目录.json";old=json.loads(index.read_text()) if index.exists() else {}
    for n,x in new.items():
        if old.get(n,{}).get("v")!=x["v"] or not (box/f"{n}.jpg").exists(): (box/f"{int(n)}.jpg").write_bytes(get(f"/{n}-{x['v']}.jpg"))
    index.write_text(json.dumps(new,ensure_ascii=False))
    for n in old.keys()-new.keys(): (box/f"{int(n)}.jpg").unlink(missing_ok=True)   # 她恢复了原来的封面
    print(f"主站上换过 {len(new)} 张封面，已同步")
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
def chrome(tmp,*a):
    return subprocess.run([CHROME,"--headless=new","--disable-gpu","--hide-scrollbars","--no-first-run",f"--user-data-dir={tmp}/profile","--virtual-time-budget=8000",*a,(Path(tmp)/"p.html").as_uri()],capture_output=True,text=True,timeout=110,check=True).stdout
sync();subprocess.run([sys.executable,HERE/"build.py",WHO],check=True,stdout=subprocess.DEVNULL)
html=(D/"单页版.html").read_text()
# 图片里按钮点不了，所以不画；另外把页面高度记下来
html=html.replace("</body>","<style>#ctl{display:none!important}</style><script>addEventListener('load',()=>setTimeout(()=>{document.body.dataset.h=Math.floor(document.getElementById('out').getBoundingClientRect().bottom+scrollY)},1500))</script></body>",1)
assert "dataset.h" in html
many=len(re.findall(r'"n": \d+',html))>160   # 和 save.js 一样：书太多时手机版排 6 列
for name,w,scale in(("长图-横版9列",1440,2),("长图-手机6列",1050,1.5) if many else ("长图-手机4列",720,1.5)):
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        (Path(tmp)/"p.html").write_text(html)
        h=int(re.search(r'data-h="(\d+)"',chrome(tmp,f"--window-size={w},1200","--dump-dom")).group(1))
        chrome(tmp,f"--window-size={w},{h}",f"--force-device-scale-factor={scale}",f"--screenshot={tmp}/o.png")
        im=Image.open(f"{tmp}/o.png").convert("RGB");p=D/f"{name}.jpg";im.save(p,quality=90,subsampling=0)
        print(p.name,im.size,f"{p.stat().st_size/1e6:.1f} MB")
