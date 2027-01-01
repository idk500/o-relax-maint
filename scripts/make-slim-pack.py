#!/usr/bin/env python3
"""Round 5 P3: build the slim content pack (thumb + cover + music, ~200 MB) into the
decoded tree as APK assets, plus a manifest the app can import from.

Source of truth: the mirror (files at mirror/<path>, manifest.json with md5/size) and
the catalog JSON (leaf categories ARE the medias; their resources carry the type names
thumb/pic/music/video/foldVideo and the md5s). Only thumb/pic/music go into the slim
pack; every file is md5-verified against the catalog entry before it is copied.

Output (relative to the decoded root):
  assets/orelax/pack/<mediaId>/<typeCode>.relax   typeCode: 1 THUMB, 2 IMAGE, 3 MUSIC
  assets/orelax/slim-pack.json  [{mediaId, type, md5, asset, bytes, title}, ...]

Usage: python3 -I make-slim-pack.py <decoded-root> <mirror-dir> <catalog-zh.json>
"""
import hashlib
import json
import pathlib
import shutil
import sys

TYPE_CODES = {"thumb": 1, "pic": 2, "music": 3}   # -> listen_media_resource.type

root = pathlib.Path(sys.argv[1])
mirror = pathlib.Path(sys.argv[2])
catalog = pathlib.Path(sys.argv[3])

data = json.loads(catalog.read_text(encoding="utf-8"))
leafs = []
def walk(node):
    if node.get("resources"):
        leafs.append(node)
    for c in (node.get("children") or []):
        walk(c)
# only the "listen" root holds medias; the "customize" root is the track catalog
for r in data["data"]["list"]:
    if r.get("aid") == "listen":
        walk(r)

out = root / "assets/orelax/pack"
if out.exists():
    shutil.rmtree(out)
entries = []
missing = []
for leaf in leafs:
    # the app keys medias by the node's aid (UUID), not the mongo id
    media_id = leaf.get("aid") or leaf["id"]
    title = leaf.get("title") or ""
    for res in leaf["resources"]:
        code = TYPE_CODES.get(res["resourceType"])
        if code is None:
            continue
        src = mirror / res["path"].lstrip("/")
        if not src.is_file():
            missing.append((media_id, code, str(src)))
            continue
        digest = hashlib.md5()
        size = 0
        with open(src, "rb") as f:
            while True:
                chunk = f.read(1 << 20)
                if not chunk:
                    break
                digest.update(chunk)
                size += len(chunk)
        md5 = digest.hexdigest()
        if md5 != res["md5"]:
            sys.exit(f"md5 mismatch for {src}: file {md5} != catalog {res['md5']}")
        dst = out / media_id / f"{code}.relax"
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
        entries.append({
            "mediaId": media_id,
            "type": code,
            "md5": md5,
            "asset": f"orelax/pack/{media_id}/{code}.relax",
            "bytes": size,
            "title": title,
        })

if missing:
    sys.exit(f"missing mirror files: {missing[:5]} ({len(missing)} total)")

manifest = {"generated": catalog.stem, "count": len(entries), "entries": entries}
(root / "assets/orelax/slim-pack.json").write_text(
    json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
total = sum(e["bytes"] for e in entries)
print(f"slim pack: {len(entries)} files, {total/1e6:.1f} MB -> {out}")
