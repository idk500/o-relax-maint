#!/usr/bin/env python3
"""Round 4: give the listen page's intermediate video texture a buffer size.

BlurTextureView draws the background through a SurfaceTexture it creates itself
(n3.b.k: new SurfaceTexture(texName)) and hands to the page as the video Surface.
Nobody sets that texture's default buffer size: MediaPlayer's decoder sets the buffer
geometry to the video's dimensions, so video scenes work, but any other producer —
the EGL renderer behind a code-rendered scene — inherits the BufferQueue default of
1x1: a one-pixel picture stretched over the whole screen.

Right after creation the texture now gets the view's size (n3.a i()/h()). The decoder
overrides it for video, so video scenes are unaffected."""
import sys, pathlib
root = pathlib.Path(sys.argv[1])

p = root / "smali/n3/b.smali"
s = p.read_text(encoding="utf-8")
anchor = ("    invoke-direct {v0, v1}, Landroid/graphics/SurfaceTexture;-><init>(I)V\n\n"
          "    invoke-virtual {p0, v0}, Ln3/b;->z(Landroid/graphics/SurfaceTexture;)V\n")
if s.count(anchor) != 1:
    sys.exit(f"n3/b anchor count={s.count(anchor)}")
# k() is .locals 8; v1 (texture name) and v2 (int[] of names) are both dead here.
new = ("    invoke-direct {v0, v1}, Landroid/graphics/SurfaceTexture;-><init>(I)V\n\n"
       "    invoke-virtual {p0}, Ln3/a;->i()I\n\n"
       "    move-result v1\n\n"
       "    invoke-virtual {p0}, Ln3/a;->h()I\n\n"
       "    move-result v2\n\n"
       "    if-lez v1, :cond_maint_tex_size\n\n"
       "    if-lez v2, :cond_maint_tex_size\n\n"
       "    invoke-virtual {v0, v1, v2}, Landroid/graphics/SurfaceTexture;->setDefaultBufferSize(II)V\n\n"
       "    :cond_maint_tex_size\n"
       "    invoke-virtual {p0, v0}, Ln3/b;->z(Landroid/graphics/SurfaceTexture;)V\n")
s = s.replace(anchor, new)
p.write_text(s, encoding="utf-8")
print("patched n3/b.smali k (intermediate SurfaceTexture gets the view's buffer size)")
