// ---------------------------------------------------------------------------
// The product, rebuilt in 3D: a brushed stainless bar and its black base.
// Assumes THREE is in scope. Everything procedural: no photos, no models.
// ---------------------------------------------------------------------------
const P3 = (() => {
  const rand = (s => () => (s = s * 16807 % 2147483647) / 2147483647)(7);

  // ---------- textures -------------------------------------------------------
  function brushed(size = 1024) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, size, size);
    for (let i = 0; i < size * 11; i++) {
      const y = rand() * size, x = rand() * size, len = 40 + rand() * size * 0.7;
      const v = Math.round(128 + (rand() - 0.5) * 90);
      g.strokeStyle = `rgba(${v},${v},${v},${0.08 + rand() * 0.22})`;
      g.lineWidth = 0.4 + rand() * 1.3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (rand() - 0.5) * 1.2); g.stroke();
      if (x + len > size) { g.beginPath(); g.moveTo(x - size, y); g.lineTo(x + len - size, y); g.stroke(); }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8; t.repeat.set(1.6, 1.6);
    return t;
  }

  // droplets as a normal map (for the wet look) – elongated domes, a few big ones
  function droplets(size = 1024, n = 520, seed = 3) {
    let s = seed * 9973 + 1;
    const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    const nx = new Float32Array(size * size), ny = new Float32Array(size * size), mask = new Float32Array(size * size);
    for (let i = 0; i < n; i++) {
      const big = r() < 0.07;
      const R = big ? 14 + r() * 26 : 2 + r() ** 2 * 12;
      const ax = R * (0.8 + r() * 0.5), ay = R * (0.8 + r() * 0.6);
      const cx = r() * size, cy = r() * size, rot = r() * Math.PI;
      const cr = Math.cos(rot), sr = Math.sin(rot), m = Math.ceil(Math.max(ax, ay)) + 1;
      for (let yy = -m; yy <= m; yy++) for (let xx = -m; xx <= m; xx++) {
        const u = (xx * cr + yy * sr) / ax, v = (-xx * sr + yy * cr) / ay, d = u * u + v * v;
        if (d >= 1) continue;
        const px = ((Math.round(cx + xx) % size) + size) % size, py = ((Math.round(cy + yy) % size) + size) % size;
        const k = py * size + px;
        // dome normal in local frame, rotated back
        const f = 0.85 * (1 - Math.pow(d, 4) * 0.6);
        const gu = u * f, gv = v * f;
        nx[k] = gu * cr - gv * sr; ny[k] = gu * sr + gv * cr; mask[k] = 1;
      }
    }
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), img = g.createImageData(size, size), d = img.data;
    for (let k = 0; k < size * size; k++) {
      let x = Math.max(-0.95, Math.min(0.95, nx[k])), y = Math.max(-0.95, Math.min(0.95, ny[k]));
      const z = Math.sqrt(Math.max(0.05, 1 - x * x - y * y));
      d[k * 4] = (x * 0.5 + 0.5) * 255; d[k * 4 + 1] = (-y * 0.5 + 0.5) * 255; d[k * 4 + 2] = (z * 0.5 + 0.5) * 255; d[k * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function softShadow() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }

  // ---------- environment: a dark product studio with soft boxes --------------
  function studio(renderer, mood = 'dark') {
    const pm = new THREE.PMREMGenerator(renderer);
    const sc = new THREE.Scene();
    const dark = mood === 'dark';
    sc.background = new THREE.Color(dark ? 0x1a1c20 : 0x8e8c88);
    const box = new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24),
      new THREE.MeshBasicMaterial({ color: dark ? 0x202226 : 0x7d7b77, side: THREE.BackSide }));
    sc.add(box);
    const panel = (w, h, pos, k, col = 0xffffff) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...pos); m.lookAt(0, 0, 0); sc.add(m);
    };
    panel(16, 8, [0, 10, 1], 4.2);                 // top soft box
    panel(3, 14, [-10, 2, 3], 3.0);                // left strip
    panel(2.2, 14, [10, 2, -3], 2.2, 0xe9f1f6);    // right strip, cool
    panel(18, 4, [0, -1, -10], 1.3, 0xdde6ec);     // low back bounce
    panel(12, 5, [2, 3, 10], 1.9, 0xfff3e8);       // front card
    panel(10, 3, [0, 0.5, 10], 0.9);               // low front fill
    panel(30, 30, [0, -11.5, 0], dark ? 0.08 : 0.5, 0x9a9a9a); // floor
    const t = pm.fromScene(sc, 0.035).texture;
    pm.dispose();
    return t;
  }

  // ---------- geometry ---------------------------------------------------------
  // The bar: a superellipsoid – oval in plan, domed on top, flatter underneath.
  const BAR = { A: 1.0, B: 0.69, Ct: 0.28, Cb: 0.19, e: 0.64, n: 2.1 };
  function barGeometry(o = BAR, seg = 200, rings = 120) {
    const pos = [], uv = [], idx = [];
    const sp = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);
    for (let i = 0; i <= rings; i++) {
      // denser near the rim (phi ~ 0)
      const t = i / rings, phi = Math.PI / 2 - Math.PI * t;
      const s = Math.sin(phi), c = Math.cos(phi);
      const r = Math.pow(Math.abs(c), o.e), y = sp(s, o.e) * (s > 0 ? o.Ct : o.Cb);
      for (let j = 0; j <= seg; j++) {
        const th = j / seg * Math.PI * 2;
        const x = o.A * sp(Math.cos(th), 2 / o.n) * r, z = o.B * sp(Math.sin(th), 2 / o.n) * r;
        pos.push(x, y, z);
        uv.push(x / (2 * o.A) + 0.5, (z + y * 1.1) / (2 * o.A) + 0.5);
      }
    }
    for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j, b = a + seg + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  // The base: an oval dish with a foot, a rounded rim, a recessed floor and a
  // thumb notch scooped out of the front wall.
  const BASE = { A: 1.17, B: 0.86, H: 0.36, floor: 0.11, notch: 0.15, notchW: 0.5 };
  function baseGeometry(o = BASE, seg = 240) {
    const rimAt = th => {
      let d = Math.atan2(Math.sin(th - Math.PI / 2), Math.cos(th - Math.PI / 2));
      const k = Math.abs(d) < o.notchW ? 0.5 + 0.5 * Math.cos(Math.PI * d / o.notchW) : 0;
      return o.H - o.notch * k * k * (3 - 2 * k);
    };
    const prof = H => [
      [0.0, o.floor], [0.5, o.floor], [0.86, o.floor], [0.895, o.floor + 0.008], [0.91, o.floor + 0.03],
      [0.915, H - 0.035], [0.925, H - 0.012], [0.945, H - 0.002], [0.965, H], [0.985, H - 0.008],
      [0.997, H - 0.026], [1.0, H - 0.05], [1.0, 0.075], [0.997, 0.058], [0.982, 0.05], [0.978, 0.04],
      [0.978, 0.012], [0.972, 0.002], [0.95, 0.0], [0.5, 0.0], [0.0, 0.0]];
    const P = prof(o.H).length, pos = [], uv = [], idx = [];
    for (let j = 0; j <= seg; j++) {
      const th = j / seg * Math.PI * 2, H = rimAt(th), pr = prof(H);
      const cx = Math.cos(th) * o.A, cz = Math.sin(th) * o.B;
      pr.forEach(([s, y], i) => { pos.push(cx * s, y, cz * s); uv.push(j / seg * 6, i / P); });
    }
    for (let j = 0; j < seg; j++) for (let i = 0; i < P - 1; i++) {
      const a = j * P + i, b = a + P;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  // ---------- materials ------------------------------------------------------
  let _brush = null, _drops = null, _shadow = null;
  function steelMaterial({ wet = 0 } = {}) {
    _brush ||= brushed(); _drops ||= droplets();
    const m = new THREE.MeshPhysicalMaterial({
      color: 0xd4d7da, metalness: 1, roughness: 0.78,
      roughnessMap: _brush, bumpMap: _brush, bumpScale: 0.25,
      
      clearcoat: wet, clearcoatRoughness: 0.03, clearcoatNormalMap: _drops,
      clearcoatNormalScale: new THREE.Vector2(1.6, 1.6), envMapIntensity: 1.15,
    });
    return m;
  }
  function baseMaterial() {
    _brush ||= brushed();
    return new THREE.MeshPhysicalMaterial({
      color: 0x0e0e10, roughness: 0.55, metalness: 0, clearcoat: 0.3, clearcoatRoughness: 0.35,
      sheen: 0.25, sheenRoughness: 0.8, sheenColor: 0x404448, envMapIntensity: 0.9,
    });
  }

  // ---------- assembled product ------------------------------------------------
  // returns { group, bar, base, steel, shadow, setLift(t), setWet(k) }
  function product({ withBase = true, wet = 0, shadow = true } = {}) {
    const group = new THREE.Group();
    const steel = steelMaterial({ wet });
    const bar = new THREE.Mesh(barGeometry(), steel);
    const barPivot = new THREE.Group(); barPivot.add(bar);
    group.add(barPivot);
    let base = null, hole = null;
    if (withBase) {
      base = new THREE.Group();
      const dish = new THREE.Mesh(baseGeometry(), baseMaterial());
      hole = new THREE.Mesh(new THREE.CircleGeometry(0.055, 40), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      hole.rotation.x = -Math.PI / 2; hole.position.y = BASE.floor + 0.002; hole.scale.set(1, 1.3, 1);
      base.add(dish, hole); group.add(base);
    }
    let sh = null;
    if (shadow) {
      _shadow ||= softShadow();
      sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: _shadow, transparent: true, depthWrite: false }));
      sh.rotation.x = -Math.PI / 2; sh.position.y = 0.001; sh.scale.set(3.1, 2.4, 1);
      group.add(sh);
    }
    const restY = withBase ? BASE.floor + BAR.Cb + 0.004 : BAR.Cb;
    barPivot.position.y = restY;
    return {
      group, bar, barPivot, base, steel, shadow: sh, restY,
      setWet(k) { steel.clearcoat = k; steel.roughness = 0.78 - 0.1 * k; },
    };
  }

  // ---------- a stage: renderer + camera + scene that only runs on screen -------
  const stages = [];
  function stage(canvas, { fov = 28, mood = 'dark', exposure = 1.0, maxDpr = 2 } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = exposure;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.environment = studio(renderer, mood);
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 100);
    const st = { renderer, scene, camera, canvas, visible: false, tick: null, w: 1, h: 1, t0: performance.now(), dirty: true };
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      if (w === st.w && h === st.h) return;
      st.w = w; st.h = h;
      renderer.setPixelRatio(Math.min(maxDpr, window.devicePixelRatio || 1));
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      st.onResize && st.onResize(w, h);
    };
    st.resize = resize;
    const ro = new ResizeObserver(resize); ro.observe(canvas);
    const io = new IntersectionObserver(es => es.forEach(e => { st.visible = e.isIntersecting; }), { rootMargin: '120px' });
    io.observe(canvas);
    resize();
    stages.push(st);
    return st;
  }
  function loop(now) {
    for (const st of stages) {
      if (!st.visible) continue;
      st.resize();
      st.tick && st.tick((now - st.t0) / 1000);
      st.renderer.render(st.scene, st.camera);
    }
    requestAnimationFrame(loop);
  }
  let started = false;
  function start() { if (!started) { started = true; requestAnimationFrame(loop); } }

  return { product, stage, start, studio, BAR, BASE, steelMaterial, barGeometry };
})();
