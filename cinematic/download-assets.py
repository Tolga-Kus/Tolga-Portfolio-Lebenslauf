#!/usr/bin/env python3
"""Download a curated, CC0 Poly Haven asset library. No external runtime dependencies."""
import argparse, hashlib, json, os, pathlib, shutil, tempfile, urllib.request, urllib.parse
p=argparse.ArgumentParser()
p.add_argument("--out",type=pathlib.Path,required=True)
p.add_argument("--profile",choices=["web","studio"],default="web")
args=p.parse_args()
args.out.mkdir(parents=True,exist_ok=True)
UA="MASCHINE-OS-Portfolio/1.0 (asset production; Poly Haven attribution in manifest)"
def request(url):
    return urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":UA}),timeout=35)
def json_get(url):
    with request(url) as r:return json.load(r)
def item(asset,kind,size,ext,name):
    data=json_get("https://api.polyhaven.com/files/"+asset)
    spec=data[kind][size][ext]
    url=spec["url"]
    if urllib.parse.urlparse(url).scheme!="https":raise ValueError("Non-HTTPS asset")
    dst=args.out/name
    expected=spec.get("md5")
    def valid(path):
        if not path.is_file() or path.stat().st_size==0:return False
        if spec.get("size") and path.stat().st_size!=spec["size"]:return False
        return not expected or hashlib.md5(path.read_bytes()).hexdigest()==expected.lower()
    if not valid(dst):
        fd,tmp=tempfile.mkstemp(dir=args.out,prefix=".download-");os.close(fd)
        try:
            with request(url) as src,open(tmp,"wb") as f:shutil.copyfileobj(src,f)
            if not valid(pathlib.Path(tmp)):raise ValueError("Integrity check failed: "+name)
            os.replace(tmp,dst)
        finally:
            if os.path.exists(tmp):os.unlink(tmp)
    print("ASSET OK",name,dst.stat().st_size,flush=True)
    return {"file":name,"asset":asset,"source":"https://polyhaven.com/a/"+asset,"url":url,"license":"CC0-1.0","bytes":dst.stat().st_size,"sha256":hashlib.sha256(dst.read_bytes()).hexdigest()}
size="1k" if args.profile=="web" else "2k"
jobs=[("snow_field","hdri",size,"hdr","snow-field.hdr"),("snow_02","diff",size,"jpg","snow-albedo.jpg"),("snow_02","nor_gl",size,"jpg","snow-normal.jpg"),("snow_02","rough",size,"jpg","snow-roughness.jpg")]
if args.profile=="studio":jobs += [("snowy_field","hdri","2k","hdr","snowy-field.hdr"),("alps_field","hdri","2k","hdr","alps-field.hdr"),("frozen_lake","hdri","2k","hdr","frozen-lake.hdr"),("snow_02","disp","2k","png","snow-displacement.png")]
manifest=[item(*job) for job in jobs]
(args.out/"asset-manifest.json").write_text(json.dumps({"provider":"Poly Haven","license_url":"https://polyhaven.com/license","files":manifest},indent=2)+"\n")
print("DOWNLOAD COMPLETE",len(manifest),"verified files",flush=True)
