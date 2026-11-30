import pathlib
root = pathlib.Path('/home/claude/site')
js = "import * as THREE from '../dist/vendor/three.module.min.js';\n" + (root/'src/product3d.js').read_text() + "\n" + (root/'tools/still_body.js').read_text()
(root/'tools/still.html').write_text(f"<!DOCTYPE html><html><head><style>html,body{{margin:0;background:transparent}}canvas{{display:block}}</style></head><body><canvas id=c></canvas><script type=module>{js}</script></body></html>")
