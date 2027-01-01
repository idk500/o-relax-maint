#!/usr/bin/env python3
"""Part B: bitmap launcher icons.

The manifest icon/roundIcon are VectorDrawable XMLs (res/drawable/ic_app_icon_new*.xml).
OEM notification/logo pipelines (ColorOS 16 fluid-cloud card logo) commonly load the app
icon as a bitmap, which can fail for vectors (assumption; reported on OxygenOS 16).
Patch 0007 copies pre-rendered PNG mipmaps (maint/icons/, produced by
maint/tools/RasterizeVector.java from those exact vectors) into the decoded tree and
points the manifest at them. The original drawable XMLs stay untouched."""
import shutil
import sys
import pathlib

root = pathlib.Path(sys.argv[1])
ICONS = root.parent.parent.parent / "maint" / "icons"
if not ICONS.is_dir():
    sys.exit(f"icons dir not found: {ICONS}")

densities = ["mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi"]
for d in densities:
    src = ICONS / f"mipmap-{d}"
    dst = root / "res" / f"mipmap-{d}"
    if not src.is_dir():
        sys.exit(f"missing source density {src}")
    dst.mkdir(parents=True, exist_ok=True)
    for name in ("ic_orelax_launcher.png", "ic_orelax_launcher_round.png"):
        shutil.copyfile(src / name, dst / name)
print("copied launcher PNGs into res/mipmap-*")

p = root / "AndroidManifest.xml"
s = p.read_text(encoding="utf-8")
old = 'android:icon="@drawable/ic_app_icon_new" android:label="@string/app_name" android:name="com.coloros.relax.BaseApplication" android:resizeableActivity="false" android:roundIcon="@drawable/ic_app_icon_new_round"'
new = 'android:icon="@mipmap/ic_orelax_launcher" android:label="@string/app_name" android:name="com.coloros.relax.BaseApplication" android:resizeableActivity="false" android:roundIcon="@mipmap/ic_orelax_launcher_round"'
if s.count(old) != 1:
    sys.exit(f"manifest icon anchor count={s.count(old)}")
s = s.replace(old, new)
p.write_text(s, encoding="utf-8")
print("patched AndroidManifest.xml icon/roundIcon -> mipmap PNG")
