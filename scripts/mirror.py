#!/usr/bin/env python3
"""Part 5: mirror all catalog resources from relax-fs.coloros.com into orelax-re/mirror/,
verify md5 against the three catalog JSONs, write manifest.json. Concurrent <= 8, 3 retries."""
import json, hashlib, os, ssl, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
WS = "${HOME}/.zcode/workspace/8d6ee128-8788-4e92-a56b-fb218a306583"
P = os.path.join(WS, "orelax-re/api-probe")
OUT = os.path.join(WS, "orelax-re/mirror")
HOST = "https://relax-fs.coloros.com"
ctx = ssl.create_default_context()
# collect (url, md5, source) from the three catalogs
def collect(name):
    d = json.load(open(os.path.join(P, name), encoding="utf-8"))
    out = []
    def walk(n):
        if isinstance(n, dict):
            path = n.get("path")
            md5 = n.get("md5")
            if isinstance(path, str) and path.startswith("/") and isinstance(md5, str):
                out.append((path, md5))
            for v in n.values(): walk(v)
        elif isinstance(n, list):
            for v in n: walk(v)
    walk(d)
    return out
items = {}
for src in ("listen-nobiz.json", "space.json", "city.json"):
    for path, md5 in collect(src):
        items.setdefault(path, (md5, src))
print(f"resources with md5: {len(items)}", flush=True)
def fetch(path_md5_src):
    path, md5, src = path_md5_src
    dest = os.path.join(OUT, path.lstrip("/"))
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        pass
    else:
        url = HOST + path
        for attempt in range(3):
            try:
                req = urllib.request.Request(url)
                with urllib.request.urlopen(req, timeout=120, context=ctx) as r:
                    data = r.read()
                tmp = dest + ".part"
                os.makedirs(os.path.dirname(tmp), exist_ok=True)
                with open(tmp, "wb") as f: f.write(data)
                os.replace(tmp, dest)
                break
            except Exception as e:
                if attempt == 2: return (path, "DOWNLOAD_FAIL", str(e)[:60], src, 0)
    try:
        h = hashlib.md5(open(dest, "rb").read()).hexdigest()
        return (path, "OK" if h == md5 else "MD5_MISMATCH", h, src, os.path.getsize(dest))
    except OSError as e:
        return (path, "READ_FAIL", str(e)[:40], src, 0)
work = [(p, m, s) for p, (m, s) in sorted(items.items())]
results = []
with ThreadPoolExecutor(8) as ex:
    for i, r in enumerate(ex.map(fetch, work)):
        results.append(r)
        if i % 40 == 0: print(f"{i}/{len(work)}", flush=True)
bad = [r for r in results if r[1] != "OK"]
total = sum(r[4] for r in results)
manifest = {
    "generated": "2026-12-31",
    "host": HOST,
    "sources": ["listen-nobiz.json", "space.json", "city.json"],
    "count": len(results),
    "ok": len(results) - len(bad),
    "total_bytes": total,
    "files": [{"path": r[0], "status": r[1], "md5": r[2], "source": r[3], "size": r[4]} for r in results],
}
json.dump(manifest, open(os.path.join(OUT, "manifest.json"), "w"), ensure_ascii=False, indent=1)
print(f"DONE ok={len(results)-len(bad)} bad={len(bad)} total={total/1048576:.1f}MB", flush=True)
for r in bad[:20]: print("BAD:", r, flush=True)
