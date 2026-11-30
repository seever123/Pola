// ---------------------------------------------------------------------------
// Site behaviour. Every section initialises on its own, so one failure
// never blanks the rest.
// ---------------------------------------------------------------------------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const KD = '٠١٢٣٤٥٦٧٨٩';
const ku = v => String(v).replace(/\d/g, d => KD[d]);
const kuN = v => ku(Math.round(v).toLocaleString('en-US')).replace(/,/g, '٬');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const store = {
  get(k, d) { try { const v = localStorage.getItem('ss_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ss_' + k, JSON.stringify(v)); } catch (e) { } },
};
const safe = (name, fn) => { try { fn(); } catch (e) { console.error('[' + name + ']', e); } };

// frame loop for 2D scenes, only while on screen
const loops = [];
function onFrame(el, fn) {
  const o = { el, fn, vis: false };
  new IntersectionObserver(es => es.forEach(e => { o.vis = e.isIntersecting; }), { rootMargin: '80px' }).observe(el);
  loops.push(o); return o;
}
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  for (const o of loops) if (o.vis) { try { o.fn(now / 1000, dt); } catch (e) { console.error(e); o.vis = false; } }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// size a canvas to its box
function fit(cv, scale = 1, maxDpr = 2) {
  const r = cv.getBoundingClientRect(), dpr = Math.min(maxDpr, devicePixelRatio || 1) * scale;
  const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; return { w, h, k: dpr, changed: true }; }
  return { w, h, k: dpr, changed: false };
}
// progress through a tall sticky section, 0..1
function stickyP(sec) {
  const r = sec.getBoundingClientRect();
  return clamp(-r.top / Math.max(1, r.height - innerHeight));
}
function loadImg(src) { return new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); }
const FP = Promise.all([0, 1, 2, 3, 4, 5].map(i => loadImg('assets/fp' + i + '.png')));
function tinted(img, col) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  return c;
}
// a smooth value-noise for drifting haze
const N2 = (() => { const p = new Uint8Array(512); let s = 9; for (let i = 0; i < 256; i++) p[i] = i; for (let i = 255; i > 0; i--) { s = s * 16807 % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 256; i++) p[i + 256] = p[i];
  const f = t => t * t * (3 - 2 * t);
  return (x, y) => { const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, xf = x - Math.floor(x), yf = y - Math.floor(y);
    const a = p[p[X] + Y] / 255, b = p[p[X + 1] + Y] / 255, c = p[p[X] + Y + 1] / 255, d = p[p[X + 1] + Y + 1] / 255;
    return lerp(lerp(a, b, f(xf)), lerp(c, d, f(xf)), f(yf)); }; })();

// the odour as a texture: a greasy, sulphurous haze
function hazeTexture(w, h, seed = 1, dense = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  let s = seed * 7919 + 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  g.fillStyle = `rgba(48,42,16,${0.93 * dense})`; g.fillRect(0, 0, w, h);
  const cols = ['200,180,72', '143,125,31', '230,214,120', '96,84,26', '170,150,60'];
  for (let i = 0; i < 70; i++) {
    const x = r() * w, y = r() * h, rad = (0.08 + r() * 0.35) * Math.max(w, h);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const col = cols[Math.floor(r() * cols.length)];
    gr.addColorStop(0, `rgba(${col},${0.10 + r() * 0.22})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  g.globalCompositeOperation = 'overlay';
  for (let i = 0; i < 260; i++) {           // greasy smears
    g.save(); g.translate(r() * w, r() * h); g.rotate((r() - 0.5) * 0.8);
    g.fillStyle = `rgba(${r() > 0.5 ? '255,240,170' : '30,26,8'},${0.04 + r() * 0.07})`;
    g.beginPath(); g.ellipse(0, 0, 20 + r() * 160, 2 + r() * 10, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  g.globalCompositeOperation = 'source-over';
  return c;
}

// ---------------------------------------------------------------- A1 hero 3D
safe('A1', () => {
  const cv = $('#cvA1'); if (!cv) return;
  const st = P3.stage(cv, { fov: 24 });
  const p = P3.product(); st.scene.add(p.group);
  let rotY = -0.5, vel = 0.12, drag = false, lx = 0, tiltX = 0, tiltT = 0, lastMove = 0;
  st.onResize = (w, h) => {
    const a = w / h, d = a < 0.8 ? 11 : a < 1.2 ? 7.4 : 6.5;
    st.camera.position.set(0, d * 0.4, d); st.camera.lookAt(0, a < 0.8 ? -0.5 : -0.42, 0);
    p.group.position.x = a > 1.2 ? -Math.min(1.5, (a - 1) * 1.5) : 0;
  };
  st.onResize(st.w, st.h);
  cv.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect(); tiltT = ((e.clientY - r.top) / r.height - 0.5) * 0.35; lastMove = performance.now();
    if (drag) { const dx = e.clientX - lx; lx = e.clientX; vel = dx * 0.006; rotY += vel; }
  });
  const up = () => { drag = false; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.style.touchAction = 'pan-y';
  st.tick = t => {
    if (!drag) { vel = lerp(vel, RM ? 0 : 0.0035, 0.04); rotY += vel; }
    tiltX = lerp(tiltX, tiltT, 0.06);
    p.group.rotation.set(tiltX * 0.6, rotY, 0);
    p.barPivot.position.y = p.restY + 0.2 + (RM ? 0 : Math.sin(t * 1.1) * 0.035);
    p.barPivot.rotation.set(-0.14 + Math.sin(t * 0.7) * 0.03, 0, 0.06 + Math.sin(t * 0.9) * 0.025);
  };
});

// ---------------------------------------------------------------- A2 odour wipe
safe('A2', () => {
  const sec = $('#a2'), cv = $('#cvA2'), tool = $('#toolA2'), meter = $('#meterA2');
  const g = cv.getContext('2d');
  let tex = null, mask = null, mg = null, W = 0, H = 0, K = 1, left = 1, fade = 1, last = null, frameN = 0;
  const S = 0.6; // render scale
  function build() {
    const f = fit(cv, S, 1); W = f.w; H = f.h; K = f.k;
    tex = hazeTexture(W + 80, H + 80, 4);
    const tg = tex.getContext('2d');
    // the line itself, printed into the smell
    const big = Math.min(W * 0.085, H * 0.16);
    tg.textAlign = 'center'; tg.direction = 'rtl';
    tg.fillStyle = 'rgba(244,236,196,.92)';
    tg.font = `600 ${big}px 'IBM Plex Sans Arabic', sans-serif`;
    const lines = W < 700 * S ? ['دەستت', 'بۆنی سیر دەدات.'] : ['دەستت بۆنی سیر دەدات.'];
    lines.forEach((l, i) => tg.fillText(l, (W + 80) / 2, (H + 80) * 0.44 + (i - (lines.length - 1) / 2) * big * 1.15));
    tg.font = `300 ${Math.max(15 * S, big * 0.26)}px 'IBM Plex Sans Arabic', sans-serif`; tg.direction = 'ltr';
    tg.fillStyle = 'rgba(244,236,196,.6)';
    tg.fillText('Your hand smells of garlic.', (W + 80) / 2, (H + 80) * 0.44 + big * (lines.length * 0.6 + 0.35));
    mask = document.createElement('canvas'); mask.width = W; mask.height = H; mg = mask.getContext('2d');
    reset();
  }
  function reset() { if (!mg) return; mg.globalCompositeOperation = 'source-over'; mg.fillStyle = '#fff'; mg.fillRect(0, 0, W, H); left = 1; fade = 1; meter.textContent = ku(100) + '٪'; }
  function wipe(x, y) {
    const r = Math.max(70, Math.min(W, H) * 0.11 / S) * K;
    const pts = last ? Math.ceil(Math.hypot(x - last[0], y - last[1]) / (r * 0.3)) : 1;
    mg.globalCompositeOperation = 'destination-out';
    for (let i = 1; i <= pts; i++) {
      const px = last ? lerp(last[0], x, i / pts) : x, py = last ? lerp(last[1], y, i / pts) : y;
      const gr = mg.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, 'rgba(0,0,0,.9)'); gr.addColorStop(0.6, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      mg.fillStyle = gr; mg.beginPath(); mg.arc(px, py, r, 0, Math.PI * 2); mg.fill();
    }
    last = [x, y];
  }
  let down = false;
  cv.addEventListener('pointerdown', e => { down = true; last = null; cv.setPointerCapture(e.pointerId); move(e); });
  cv.addEventListener('pointerup', () => { down = false; last = null; });
  cv.addEventListener('pointerleave', () => { tool.style.opacity = 0; last = null; });
  function move(e) {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    tool.style.left = x + 'px'; tool.style.top = y + 'px'; tool.style.opacity = fade > 0.02 ? 1 : 0;
    if (down || e.pointerType === 'mouse') wipe(x * K, y * K);
  }
  cv.addEventListener('pointermove', move);
  $('#resetA2').addEventListener('click', reset);
  new ResizeObserver(() => { if (document.fonts) document.fonts.ready.then(build); else build(); }).observe(sec);
  onFrame(sec, t => {
    if (!tex) return;
    g.clearRect(0, 0, W, H);
    if (fade <= 0.001) { cv.style.pointerEvents = 'none'; return; }
    cv.style.pointerEvents = '';
    const ox = RM ? 40 : 40 + Math.sin(t * 0.21) * 30, oy = RM ? 40 : 40 + Math.cos(t * 0.17) * 24;
    g.globalAlpha = fade;
    g.drawImage(tex, -ox, -oy);
    if (!RM) { // slow breathing blobs, so the smell feels alive
      for (let i = 0; i < 5; i++) {
        const x = W * (0.5 + 0.45 * Math.sin(t * 0.13 + i * 1.7)), y = H * (0.5 + 0.4 * Math.cos(t * 0.11 + i * 2.3)), rr = Math.max(W, H) * 0.25;
        const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(210,190,80,.16)'); gr.addColorStop(1, 'rgba(210,190,80,0)');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
      }
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0); g.globalCompositeOperation = 'source-over';
    if (++frameN % 20 === 0 && fade === 1) {
      const sm = document.createElement('canvas'); sm.width = 64; sm.height = 36;
      const sg = sm.getContext('2d'); sg.drawImage(mask, 0, 0, 64, 36);
      const d = sg.getImageData(0, 0, 64, 36).data; let a = 0; for (let i = 3; i < d.length; i += 4) a += d[i];
      left = a / (64 * 36 * 255);
      meter.textContent = ku(Math.round(left * 100)) + '٪';
      if (left < 0.42) { fade = 0.999; meter.textContent = ku(0) + '٪'; }
    }
    if (fade < 1) fade = Math.max(0, fade - 0.025);
  });
});

// ---------------------------------------------------------------- A3 after / before
safe('A3', () => {
  const pairs = [['دوای سیر.', 'پێش تۆقە.', 'After garlic.', 'Before the handshake.'], ['دوای ماسی.', 'پێش ئاسانسۆر.', 'After fish.', 'Before the lift.'],
    ['دوای پیاز.', 'پێش میوان.', 'After onion.', 'Before the guests.'], ['دوای کەباب.', 'پێش کۆبوونەوە.', 'After kebab.', 'Before the meeting.']];
  const sec = $('#a3'), cyc = $('#a3cyc'), els = ['#a3w1', '#a3w2', '#a3e1', '#a3e2'].map(s => $(s)), prod = $('#a3prod');
  let i = 0, timer = 0;
  cyc.innerHTML = pairs.map((p, j) => `<button type="button" aria-pressed="${j === 0}" aria-label="${p[2]}">${ku(j + 1)}</button>`).join('');
  const show = j => {
    i = j; els.forEach(e => e.classList.add('out'));
    setTimeout(() => { els[0].textContent = pairs[j][0]; els[1].textContent = pairs[j][1]; els[2].textContent = pairs[j][2]; els[3].textContent = pairs[j][3]; els.forEach(e => e.classList.remove('out')); }, 300);
    $$('button', cyc).forEach((b, k) => b.setAttribute('aria-pressed', k === j));
  };
  cyc.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; show($$('button', cyc).indexOf(b)); timer = 0; });
  sec.addEventListener('pointermove', e => {
    if (innerWidth < 600) return;
    const r = sec.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    prod.style.transform = `translate(calc(-50% + ${x * 30}px), calc(-38% + ${y * 20}px)) rotate(${x * 3}deg)`;
  });
  onFrame(sec, (t, dt) => { if (RM) return; timer += dt; if (timer > 3.2) { timer = 0; show((i + 1) % pairs.length); } });
});

// ---------------------------------------------------------------- B1 fingerprints you leave
safe('B1', async () => {
  const sec = $('#b1'), cv = $('#cvB1'), g = cv.getContext('2d'), tool = $('#toolB1');
  const imgs = (await FP).filter(Boolean); if (!imgs.length) return;
  const greasy = imgs.map(i => tinted(i, 'rgba(118,96,22,.62)'));
  let P = null, pg = null, W = 0, H = 0, K = 1, count = 0, wiping = false, lastStamp = null, lastWipe = null, down = false;
  const wisps = [];
  const resize = () => {
    const f = fit(cv); W = f.w; H = f.h; K = f.k;
    const old = P; P = document.createElement('canvas'); P.width = W; P.height = H; pg = P.getContext('2d');
    if (old) pg.drawImage(old, 0, 0, W, H);
  };
  new ResizeObserver(resize).observe(sec);
  function stamp(x, y) {
    const i = Math.floor(Math.random() * greasy.length), s = (70 + Math.random() * 40) * K / 300 * 1.25;
    pg.save(); pg.translate(x, y); pg.rotate((Math.random() - 0.5) * 1.6);
    const halo = pg.createRadialGradient(0, 0, 0, 0, 0, 120 * s);
    halo.addColorStop(0, 'rgba(200,170,60,.20)'); halo.addColorStop(1, 'rgba(200,170,60,0)');
    pg.fillStyle = halo; pg.beginPath(); pg.ellipse(0, 0, 130 * s, 160 * s, 0, 0, Math.PI * 2); pg.fill();
    pg.drawImage(greasy[i], -150 * s, -200 * s, 300 * s, 380 * s);
    pg.restore();
    for (let k = 0; k < 3; k++) wisps.push({ x: x + (Math.random() - 0.5) * 40 * K, y: y - 30 * K, t: -k * 0.5, ph: Math.random() * 6 });
    count++; $('#countB1').textContent = ku(count);
    if (count === 6) { $('#hintB1').innerHTML = '<i></i>ئێستا ستیلەکە هەڵبگرە و بیسڕەوە <span class="en inl">now pick up the steel and wipe</span>'; $('#wipeB1').classList.add('solid'); }
  }
  function wipe(x, y) {
    const r = 80 * K, n = lastWipe ? Math.ceil(Math.hypot(x - lastWipe[0], y - lastWipe[1]) / (r * 0.3)) : 1;
    pg.globalCompositeOperation = 'destination-out';
    for (let i = 1; i <= n; i++) {
      const px = lastWipe ? lerp(lastWipe[0], x, i / n) : x, py = lastWipe ? lerp(lastWipe[1], y, i / n) : y;
      const gr = pg.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      pg.fillStyle = gr; pg.beginPath(); pg.arc(px, py, r, 0, Math.PI * 2); pg.fill();
    }
    pg.globalCompositeOperation = 'source-over'; lastWipe = [x, y];
    for (const w of wisps) if (Math.hypot(w.x - x, w.y - y) < r * 1.4) w.t = 99;
  }
  function pos(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left), (e.clientY - r.top)]; }
  cv.addEventListener('pointerdown', e => { down = true; lastWipe = null; cv.setPointerCapture(e.pointerId); const [x, y] = pos(e); if (wiping) wipe(x * K, y * K); else { stamp(x * K, y * K); lastStamp = [x, y]; } });
  cv.addEventListener('pointerup', () => { down = false; lastWipe = null; });
  cv.addEventListener('pointerleave', () => { tool.style.display = 'none'; });
  cv.addEventListener('pointermove', e => {
    const [x, y] = pos(e);
    if (wiping) { tool.style.display = 'block'; tool.style.left = x + 'px'; tool.style.top = y + 'px'; if (down || e.pointerType === 'mouse') wipe(x * K, y * K); return; }
    if ((down || e.pointerType === 'mouse') && (!lastStamp || Math.hypot(x - lastStamp[0], y - lastStamp[1]) > (e.pointerType === 'mouse' && !down ? 190 : 110))) { stamp(x * K, y * K); lastStamp = [x, y]; }
  });
  const setWipe = on => { wiping = on; sec.classList.toggle('wiping', on); $('#wipeB1').setAttribute('aria-pressed', on); $('#wipeB1').textContent = on ? 'دەست' : 'ستیلەکە هەڵبگرە'; if (!on) tool.style.display = 'none'; };
  $('#wipeB1').addEventListener('click', () => setWipe(!wiping));
  $('#resetB1').addEventListener('click', () => { pg.clearRect(0, 0, W, H); wisps.length = 0; count = 0; $('#countB1').textContent = ku(0); setWipe(false); $('#doneB1').classList.remove('on'); $('#wipeB1').classList.remove('solid'); $('#hintB1').innerHTML = '<i></i>دەست بخەرە سەر ئەم ڕووە <span class="en inl">touch this surface, anywhere</span>'; });
  let fn = 0;
  onFrame(sec, (t, dt) => {
    if (!P) return;
    g.clearRect(0, 0, W, H); g.drawImage(P, 0, 0);
    g.lineCap = 'round';
    for (let i = wisps.length - 1; i >= 0; i--) {
      const w = wisps[i]; w.t += dt * 0.5; if (w.t > 3) { wisps.splice(i, 1); continue; } if (w.t < 0) continue;
      const a = Math.sin(Math.PI * w.t / 3) * 0.32, rise = w.t * 70 * K;
      g.strokeStyle = `rgba(150,124,30,${a})`; g.lineWidth = 2.2 * K; g.beginPath();
      for (let k = 0; k <= 14; k++) { const yy = w.y - rise - k * 7 * K, xx = w.x + Math.sin(k * 0.55 + t * 2 + w.ph) * (6 + k) * K; k ? g.lineTo(xx, yy) : g.moveTo(xx, yy); }
      g.stroke();
    }
    if (wiping && count > 0 && ++fn % 30 === 0) {
      const sm = document.createElement('canvas'); sm.width = 48; sm.height = 27; const sg = sm.getContext('2d'); sg.drawImage(P, 0, 0, 48, 27);
      const d = sg.getImageData(0, 0, 48, 27).data; let a = 0; for (let i = 3; i < d.length; i += 4) a += d[i];
      if (a < 48 * 27 * 1.2) { $('#doneB1').classList.add('on'); }
    }
  });
});

// ---------------------------------------------------------------- B2 UV torch
safe('B2', async () => {
  const scene = $('#sceneB2'), cv = $('#cvB2'), g = cv.getContext('2d');
  const imgs = (await FP).filter(Boolean); if (!imgs.length) return;
  const glow = imgs.map(i => tinted(i, 'rgb(226,208,96)'));
  const spots = [[70, 335, 60, -0.4], [118, 360, 52, 0.3], [128, 520, 58, 0.1], [300, 255, 56, 0.2], [335, 300, 50, -0.3], [470, 505, 58, -0.6], [600, 498, 54, 0.5],
    [838, 410, 60, 0.15], [890, 470, 54, -0.2], [1205, 190, 56, 0.1], [1203, 290, 52, -0.15], [1400, 330, 66, 0.4], [1452, 410, 60, -0.3], [1178, 534, 50, 0.9]];
  const found = new Set();
  let L = null, W = 0, H = 0, sc = 1, ox = 0, oy = 0, tx = 0.3, ty = 0.5, cx = 0.3, cy = 0.5, lastIn = 0;
  function build() {
    const f = fit(cv); W = f.w; H = f.h;
    sc = Math.min(W / 1600, H / 720); ox = (W - 1600 * sc) / 2; oy = (H - 720 * sc) / 2;
    L = document.createElement('canvas'); L.width = W; L.height = H; const lg = L.getContext('2d');
    lg.shadowColor = 'rgba(230,212,100,.9)'; lg.shadowBlur = 14 * sc;
    spots.forEach(([x, y, s, r], i) => {
      lg.save(); lg.translate(ox + x * sc, oy + y * sc); lg.rotate(r);
      const k = s * sc / 110; lg.drawImage(glow[i % glow.length], -150 * k, -200 * k, 300 * k, 380 * k); lg.restore();
    });
  }
  new ResizeObserver(build).observe(scene);
  scene.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height; lastIn = performance.now(); });
  scene.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height; lastIn = performance.now(); });
  onFrame(scene, t => {
    if (!L) return;
    if (performance.now() - lastIn > 2500 && !RM) { tx = 0.5 + 0.44 * Math.sin(t * 0.35); ty = 0.55 + 0.3 * Math.sin(t * 0.61); }
    cx = lerp(cx, tx, 0.12); cy = lerp(cy, ty, 0.12);
    const px = cx * W, py = cy * H, R = Math.max(W, H) * 0.13;
    g.clearRect(0, 0, W, H);
    // the beam itself
    const beam = g.createRadialGradient(px, py, 0, px, py, R * 1.25);
    beam.addColorStop(0, 'rgba(150,150,255,.13)'); beam.addColorStop(0.7, 'rgba(120,120,240,.05)'); beam.addColorStop(1, 'rgba(120,120,240,0)');
    g.fillStyle = beam; g.fillRect(0, 0, W, H);
    // prints, only inside the beam
    g.save(); g.beginPath(); g.arc(px, py, R, 0, Math.PI * 2); g.clip();
    g.drawImage(L, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    const m = g.createRadialGradient(px, py, R * 0.35, px, py, R); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = m; g.fillRect(0, 0, W, H); g.restore();
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(170,170,255,.18)'; g.lineWidth = 1.5; g.beginPath(); g.arc(px, py, R, 0, Math.PI * 2); g.stroke();
    spots.forEach(([x, y], i) => { if (Math.hypot(ox + x * sc - px, oy + y * sc - py) < R * 0.6) found.add(i); });
    $('#foundB2').textContent = ku(found.size);
  });
});

// ---------------------------------------------------------------- B3 the lift
safe('B3', () => {
  const sec = $('#b3'), dl = $('#doorL'), dr = $('#doorR'), txt = $('#liftText'), l2 = $('#liftL2'), fl = $('#floorN'), cv = $('#cvB3'), g = cv.getContext('2d');
  let tex = null, W = 0, H = 0;
  new ResizeObserver(() => { const f = fit(cv, 0.5, 1); W = f.w; H = f.h; tex = hazeTexture(W + 60, H + 60, 9, 0.75); }).observe(cv);
  onFrame(sec, t => {
    const p = stickyP(sec);
    const floor = 1 + Math.min(6, Math.floor(sstep(0.05, 0.8, p) * 6.999));
    fl.textContent = ku(floor);
    const o = sstep(0.84, 0.97, p);
    dl.style.transform = `translateX(${-o * 101}%)`; dr.style.transform = `translateX(${o * 101}%)`;
    txt.style.opacity = 1 - sstep(0.8, 0.86, p);
    l2.style.opacity = sstep(0.35, 0.5, p);
    const k = sstep(0.08, 0.78, p) * (1 - o) * 0.85;
    g.clearRect(0, 0, W, H);
    if (tex && k > 0.01) {
      g.globalAlpha = k;
      // the smell seeps from the seam outwards
      const spread = 0.12 + 0.88 * sstep(0.08, 0.7, p);
      g.save(); g.beginPath(); g.rect(W / 2 - W * spread / 2, 0, W * spread, H); g.clip();
      g.drawImage(tex, -30 + Math.sin(t * 0.3) * 20, -30 - (t * 8) % 30);
      g.restore(); g.globalAlpha = 1;
    }
  });
});

// ---------------------------------------------------------------- B4 chat
safe('B4', () => {
  const sec = $('#b4'), box = $('#msgsB4');
  const script = [['them', 'ئەمشەو چی لێدەنێیت؟'], ['me', 'ماسی و سیر.'], ['them', 'باشە.'], ['them', 'بەڵام دەستت لە من دوور بخەرەوە.'], ['me', 'شۆردمن!'], ['them', 'بە سابوون؟ هێشتا هەر بۆنی دێت.']];
  let run = 0;
  async function play() {
    const id = ++run; box.innerHTML = '';
    const wait = ms => new Promise(r => setTimeout(r, RM ? 0 : ms));
    for (const [who, text] of script) {
      await wait(500);
      if (id !== run) return;
      let typing = null;
      if (who === 'them') { typing = document.createElement('div'); typing.className = 'm them typing on'; typing.innerHTML = '<i></i><i></i><i></i>'; box.appendChild(typing); await wait(900); if (id !== run) return; typing.remove(); }
      const m = document.createElement('div'); m.className = 'm ' + who; m.textContent = text; box.appendChild(m);
      requestAnimationFrame(() => m.classList.add('on'));
      await wait(who === 'me' ? 700 : 400);
    }
    const s = document.createElement('div'); s.className = 'seen'; s.textContent = 'بینرا ٧:٥٩ ی ئێوارە'; box.appendChild(s);
    requestAnimationFrame(() => { s.style.opacity = 1; });
  }
  let played = false;
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !played) { played = true; play(); } }), { threshold: 0.35 }).observe(sec);
  $('#replayB4').addEventListener('click', play);
});

// ---------------------------------------------------------------- B5 19:58, hold to rinse
safe('B5', () => {
  const sec = $('#b5'), ring = $('#ringB5'), arc = $('#arcB5'), secs = $('#secB5'), odor = $('#odorB5'), win = $('#winB5'), clock = $('#clockB5'), note = $('#noteB5');
  let prog = 0, hold = false, won = false, clockT = 0, started = false;
  const on = e => { if (won) return; hold = true; ring.classList.add('down'); e && e.preventDefault(); };
  const off = () => { hold = false; ring.classList.remove('down'); };
  ring.addEventListener('pointerdown', e => { ring.setPointerCapture(e.pointerId); on(e); });
  ring.addEventListener('pointerup', off); ring.addEventListener('pointercancel', off); ring.addEventListener('lostpointercapture', off);
  ring.addEventListener('contextmenu', e => e.preventDefault());
  ring.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') on(e); });
  ring.addEventListener('keyup', off);
  $('#resetB5').addEventListener('click', () => { prog = 0; won = false; win.classList.remove('on'); clockT = 0; });
  onFrame(sec, (t, dt) => {
    if (!started) { started = true; setTimeout(() => note.classList.add('on'), 1200); }
    clockT += dt; const s = Math.floor(clockT) % 60;
    clock.innerHTML = `${clockT >= 60 ? '19:59' : '19:58'}<small>:${String(s).padStart(2, '0')}</small>`;
    if (!won) prog = clamp(prog + (hold ? dt / 6 : -dt / 24));
    arc.setAttribute('stroke-dashoffset', (295.3 * (1 - prog)).toFixed(1));
    secs.textContent = ku(Math.ceil(30 * (1 - prog)));
    odor.style.width = (100 * (1 - prog)) + '%';
    if (prog >= 1 && !won) { won = true; off(); win.classList.add('on'); }
  });
});

// ---------------------------------------------------------------- B6 pick your smell
safe('B6', () => {
  const sec = $('#b6'), cv = $('#cvB6'), g = cv.getContext('2d'), say = $('#sayB6');
  const O = {
    garlic: { bg: '#2c2810', c: [210, 190, 84], ku: 'تا ئێوارە لەسەر دەستتە.', en: 'It stays on your hand until evening.' },
    onion: { bg: '#2a1a24', c: [199, 154, 180], ku: 'دەچێتە ژێر نینۆکەکانت.', en: 'It gets under your nails.' },
    fish: { bg: '#13232a', c: [143, 181, 179], ku: 'دوو جار بە سابوون شۆردت. هێشتا هەر ماوە.', en: 'Washed twice with soap. Still there.' },
    soap: { bg: '#1d2024', c: [217, 221, 225], ku: 'بۆنی سابوونەکە دەڕوات. بۆنی سیرەکە دەمێنێت.', en: 'The soap smell goes. The garlic stays.' },
  };
  let cur = null, W = 0, H = 0, K = 1;
  const parts = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random(), ph: Math.random() * 7 }));
  const pick = k => {
    cur = O[k]; sec.style.background = cur.bg;
    say.innerHTML = ''; const a = document.createElement('span'); a.textContent = cur.ku; const b = document.createElement('span'); b.className = 'en'; b.textContent = cur.en; say.append(a, b);
    $$('#rowsB6 button').forEach(x => x.setAttribute('aria-pressed', x.dataset.k === k));
  };
  $('#rowsB6').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.k); });
  pick('garlic');
  new ResizeObserver(() => { const f = fit(cv, 0.6, 1); W = f.w; H = f.h; K = f.k; }).observe(cv);
  onFrame(sec, (t, dt) => {
    g.clearRect(0, 0, W, H); if (!cur || RM) return;
    const [r, gg, b] = cur.c;
    for (const p of parts) {
      p.y -= dt * 0.03 * p.s; if (p.y < -0.2) { p.y = 1.1; p.x = Math.random(); }
      const x = (p.x + Math.sin(t * 0.4 + p.ph) * 0.04 + (N2(p.x * 3, t * 0.2) - 0.5) * 0.1) * W, y = p.y * H, rad = (60 + 120 * p.s) * K;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${r},${gg},${b},.07)`); gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  });
});

// ---------------------------------------------------------------- B7 handshake
safe('B7', () => {
  const sec = $('#b7'), a = $('#fpA'), b = $('#fpB'), t1 = $('#b7t1'), t2 = $('#b7t2');
  const ta = document.createElement('div'); ta.className = 'tint'; ta.style.setProperty('--m', 'url(assets/fpbig0.webp)'); a.appendChild(ta);
  onFrame(sec, () => {
    const p = stickyP(sec);
    const m = sstep(0.0, 0.55, p), z = 1 + 1.8 * sstep(0.45, 1, p), sep = (1 - m) * 34 + 7 * (1 - sstep(0.5, 0.65, p));
    a.style.transform = `translateX(${-sep}vw) rotate(${-12 + 8 * m}deg) scale(${z})`;
    b.style.transform = `translateX(${sep}vw) rotate(${14 - 9 * m}deg) scale(${z})`;
    ta.style.opacity = sstep(0.52, 0.8, p);
    a.style.opacity = b.style.opacity = 1 - sstep(0.9, 1, p) * 0.5;
    t1.style.opacity = 1 - sstep(0.35, 0.48, p);
    t2.style.opacity = sstep(0.55, 0.7, p);
  });
});

// ---------------------------------------------------------------- B8 breathe
safe('B8', () => {
  const sec = $('#b8'), lab = $('#breathB8');
  onFrame(sec, t => { const c = t % 9; lab.textContent = c < 4 ? 'هەناسە بدە' : c < 5 ? 'ڕایبگرە' : 'بەرەڵای بکە'; });
});

// ---------------------------------------------------------------- C1 exploded
safe('C1', () => {
  const sec = $('#c1'), cv = $('#cvC1'), wrap = $('#callsC1'), pgEl = $('#pgC1');
  const st = P3.stage(cv, { fov: 26 });
  const p = P3.product(); st.scene.add(p.group);
  const V = THREE.Vector3;
  const C = [
    { o: p.bar, at: new V(0.25, 0.28, 0.05), w: [0.06, 0.32], ku: 'ستیلی زەنگنەگرتووی ١٨/١٠', en: '18/10 stainless steel, as printed on the box' },
    { o: p.bar, at: new V(-0.9, 0.05, 0.25), w: [0.2, 0.44], ku: 'ڕووی بڕاشکراو، بە شێوەی سابوون', en: 'Brushed finish, shaped like a bar of soap' },
    { o: p.bar, at: new V(0.55, -0.12, -0.35), w: [0.34, 0.52], ku: 'بێ بۆن، بێ کیمیاوی، بێ هیچ چینێک', en: 'No scent, no chemicals, no coating' },
    { o: p.base, at: new V(0, 0.115, 0), w: [0.52, 0.72], ku: 'کونی ئاو: وشک دەمێنێتەوە', en: 'A drain hole keeps it dry' },
    { o: p.base, at: new V(0, 0.24, 0.86), w: [0.62, 0.84], ku: 'جێی پەنجە بۆ هەڵگرتنی', en: 'A thumb notch to lift it out' },
    { o: p.base, at: new V(-1.12, 0.2, -0.2), w: [0.8, 1.01], ku: 'لە قاپشۆردا دەشۆرێت', en: 'Dishwasher safe, as printed on the box' },
  ];
  wrap.innerHTML = C.map(c => `<div class="call"><i class="ln"></i><i class="dot"></i><div class="box"><b></b><span class="en"></span></div></div>`).join('');
  const calls = $$('.call', wrap);
  calls.forEach((el, i) => { $('b', el).textContent = C[i].ku; $('.en', el).textContent = C[i].en; });
  pgEl.innerHTML = C.map(() => '<i></i>').join('');
  const pgs = $$('i', pgEl);
  st.onResize = (w, h) => { st.narrow = w / h < 0.9; };
  st.onResize(st.w, st.h);
  const tmp = new V();
  st.tick = t => {
    const pr = stickyP(sec);
    const lift = sstep(0.14, 0.42, pr), flip = sstep(0.42, 0.62, pr), back = sstep(0.78, 0.95, pr);
    const d = st.narrow ? 10.5 : 7.4;
    const orbit = -0.5 + pr * 0.9;
    st.camera.position.set(Math.sin(orbit) * d * 0.25, d * (0.42 - 0.12 * flip + 0.08 * back), d);
    st.camera.lookAt(0, 0.62 * lift - 0.1 * flip + 0.15, 0);
    p.shadow.material.opacity = 1 - flip;
    p.group.rotation.y = -0.45 + pr * 0.7 + (RM ? 0 : Math.sin(t * 0.4) * 0.03);
    p.barPivot.position.set(-0.25 * flip * (st.narrow ? 0 : 1), p.restY + 1.1 * lift, 0);
    p.barPivot.rotation.set(-0.15 * lift + Math.PI * 0.82 * flip * (1 - back), 0.3 * back, 0.05 * lift);
    p.base.rotation.x = 0.62 * flip * (1 - back * 0.6);
    p.base.position.set(0.15 * flip * (st.narrow ? 0 : 1), -0.2 * lift, 0.25 * flip);
    p.group.updateMatrixWorld(true);
    const W = st.w, H = st.h, cx = W / 2;
    C.forEach((c, i) => {
      const on = pr >= c.w[0] && pr < c.w[1];
      calls[i].classList.toggle('on', on); pgs[i].classList.toggle('on', on);
      if (!on) return;
      tmp.copy(c.at); c.o.localToWorld(tmp); tmp.project(st.camera);
      const x = (tmp.x * 0.5 + 0.5) * W, y = (-tmp.y * 0.5 + 0.5) * H;
      const el = calls[i], bw = el.offsetWidth, left = x < cx;
      const gap = Math.min(140, W * 0.12), bx = left ? Math.max(16, x - gap - bw) : Math.min(W - bw - 16, x + gap), by = clamp(y - 70, 90, H - 160);
      el.style.transform = `translate(${bx}px,${by}px)`;
      const dot = $('.dot', el), ln = $('.ln', el), box = $('.box', el);
      dot.style.left = (x - bx) + 'px'; dot.style.top = (y - by) + 'px';
      box.style.left = '0px'; box.style.top = '0px'; box.style.width = bw + 'px';
      const ex = left ? bw : 0, ey = 0, dx = ex - (x - bx), dy = ey - (y - by);
      ln.style.left = (x - bx) + 'px'; ln.style.top = (y - by) + 'px'; ln.style.width = Math.hypot(dx, dy) + 'px';
      ln.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    });
  };
});

// ---------------------------------------------------------------- C2 turntable
safe('C2', () => {
  const view = $('#viewC2'), cv = $('#cvC2');
  const st = P3.stage(cv, { fov: 22 });
  const p = P3.product(); st.scene.add(p.group);
  const key = new THREE.DirectionalLight(0xffffff, 1.4); st.scene.add(key);
  let mode = 'base', rot = 0.6, vel = 0.004, drag = false, lx = 0, ly = 0, mx = 0.3, my = 0.3, wetK = 0, baseK = 1, barUp = 0;
  st.onResize = (w, h) => { const a = w / h, d = a < 0.9 ? 7.4 : 4.4; st.camera.position.set(0, d * 0.5, d); st.camera.lookAt(0, 0.22, 0); };
  st.onResize(st.w, st.h);
  view.addEventListener('pointerdown', e => { drag = true; lx = e.clientX; ly = e.clientY; });
  addEventListener('pointerup', () => { drag = false; });
  view.addEventListener('pointermove', e => {
    const r = view.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height;
    if (drag && Math.abs(e.clientX - lx) > Math.abs(e.clientY - ly) * 0.6) { vel = (e.clientX - lx) * 0.006; rot += vel; }
    lx = e.clientX; ly = e.clientY;
  });
  $('#segC2').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.v; $$('#segC2 button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  st.tick = t => {
    if (!drag) { vel = lerp(vel, RM ? 0 : 0.004, 0.03); rot += vel; }
    baseK = lerp(baseK, mode === 'base' ? 1 : 0, 0.08); wetK = lerp(wetK, mode === 'wet' ? 1 : 0, 0.06); barUp = lerp(barUp, mode === 'base' ? 0 : 1, 0.07);
    if (p.base) { p.base.visible = baseK > 0.02; p.base.position.y = -0.6 * (1 - baseK); p.base.scale.setScalar(0.6 + 0.4 * baseK); }
    p.shadow.material.opacity = 0.5 + 0.5 * baseK;
    p.setWet(wetK);
    p.group.rotation.y = rot;
    p.barPivot.position.y = p.restY + barUp * 0.3 + (mode !== 'base' && !RM ? Math.sin(t) * 0.03 : 0);
    p.barPivot.rotation.set(-0.25 * barUp, 0, 0.12 * barUp);
    key.position.set((mx - 0.5) * 8, 4 + (0.5 - my) * 4, 3);
  };
});

// ---------------------------------------------------------------- C5 molecules
safe('C5', () => {
  const fig = $('#figC5'), cv = $('#cvC5'), g = cv.getContext('2d'), btn = $('#goC5');
  let W = 0, H = 0, K = 1, go = false, steelX = 1;
  const M = Array.from({ length: 34 }, (_, i) => ({ x: Math.random() * 0.4, y: 0.08 + Math.random() * 0.84, vx: 0, vy: 0, a: Math.random() * 6, slot: i, stuck: 0 }));
  new ResizeObserver(() => { const f = fit(cv); W = f.w; H = f.h; K = f.k; }).observe(fig);
  btn.addEventListener('click', () => { go = !go; btn.textContent = go ? 'دووبارە' : 'ستیلەکە نزیک بکەرەوە'; if (!go) M.forEach(m => { m.stuck = 0; m.x = Math.random() * 0.4; }); });
  let seen = false;
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !seen) { seen = true; setTimeout(() => { if (!go) btn.click(); }, 1800); } }), { threshold: 0.5 }).observe(fig);
  onFrame(fig, (t, dt) => {
    steelX = lerp(steelX, go ? 0.64 : 0.92, 0.04);
    g.clearRect(0, 0, W, H);
    // skin (left in the picture): soft, warm, with a wavy surface
    const skinR = 0.38 * W;
    const sk = g.createLinearGradient(0, 0, skinR, 0); sk.addColorStop(0, '#2a1d18'); sk.addColorStop(1, '#4a342b');
    g.fillStyle = sk; g.beginPath(); g.moveTo(0, 0);
    for (let y = 0; y <= H; y += 8 * K) g.lineTo(skinR + Math.sin(y / (40 * K) + t * 0.5) * 8 * K, y);
    g.lineTo(0, H); g.closePath(); g.fill();
    // steel (right): brushed plate sliding in
    const sx = steelX * W;
    const sg = g.createLinearGradient(sx, 0, W, 0); sg.addColorStop(0, '#d9dde1'); sg.addColorStop(0.15, '#9aa0a6'); sg.addColorStop(0.5, '#c4c8cc'); sg.addColorStop(1, '#7d838a');
    g.fillStyle = sg; g.fillRect(sx, 0, W - sx, H);
    g.fillStyle = 'rgba(255,255,255,.06)'; for (let y = 0; y < H; y += 3 * K) g.fillRect(sx, y, W - sx, K * 0.6 * ((y * 7) % 5 > 2 ? 1 : 0));
    g.fillStyle = 'rgba(168,202,214,.18)'; g.fillRect(sx - 3 * K, 0, 3 * K, H);           // oxide film
    // molecules
    M.forEach((m, i) => {
      const tx = go ? (sx / W) - 0.025 : null;
      if (go) {
        const slotY = 0.06 + (i % 17) / 17 * 0.88, col = Math.floor(i / 17);
        const gx = tx - col * 0.035, gy = slotY + 0.02 * col;
        m.vx += (gx - m.x) * dt * (1.2 + i % 5 * 0.2); m.vy += (gy - m.y) * dt * 1.2;
      } else {
        m.vx += (Math.random() - 0.5) * dt * 0.3 + (m.x > 0.36 ? -0.4 * dt : 0) + (m.x < 0.03 ? 0.3 * dt : 0); m.vy += (Math.random() - 0.5) * dt * 0.3;
      }
      m.vx *= 0.94; m.vy *= 0.94; m.x += m.vx * dt * 4; m.y = clamp(m.y + m.vy * dt * 4, 0.04, 0.96); m.a += dt * (go ? 0.5 : 1.5);
      const x = m.x * W, y = m.y * H, r = 7 * K;
      g.fillStyle = '#d9c35a'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7d828a';
      for (const da of [0, 2.1]) { g.beginPath(); g.arc(x + Math.cos(m.a + da) * r * 1.5, y + Math.sin(m.a + da) * r * 1.5, r * 0.55, 0, Math.PI * 2); g.fill(); }
      if (W > 500 * K && i % 6 === 0) { g.fillStyle = '#2a250f'; g.font = `600 ${9 * K}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S', x, y + 0.5 * K); }
    });
  });
});

// ---------------------------------------------------------------- C6 live test
safe('C6', () => {
  const timer = $('#timerC6'), steps = $$('#stepsC6 .step'), startB = $('#startC6');
  const DUR = [10, 30, 0];
  let step = 0, left = DUR[0], running = false, last = 0, iv = 0;
  const draw = () => {
    timer.innerHTML = step < 2 ? `${ku(Math.ceil(left))}<small>چرکە</small>` : '؟';
    steps.forEach((s, i) => { s.classList.toggle('on', i === step); s.classList.toggle('ok', i < step); });
    startB.textContent = running ? 'ڕاگرتن' : step < 2 ? 'دەست پێبکە' : 'دەنگ بدە';
  };
  const next = () => { running = false; clearInterval(iv); step = Math.min(2, step + 1); left = DUR[step]; draw(); };
  startB.addEventListener('click', () => {
    if (step >= 2) { $('#voteC6').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    running = !running; last = performance.now(); clearInterval(iv);
    if (running) iv = setInterval(() => { const n = performance.now(); left -= (n - last) / 1000; last = n; if (left <= 0) next(); else draw(); }, 100);
    draw();
  });
  $('#skipC6').addEventListener('click', next);
  $('#resetC6').addEventListener('click', () => { running = false; clearInterval(iv); step = 0; left = DUR[0]; draw(); });
  let votes = store.get('votes', { steel: 0, water: 0, same: 0 });
  const LBL = { steel: 'دەستی ستیل', water: 'دەستی ئاو', same: 'وەک یەک' };
  const tally = () => {
    const n = votes.steel + votes.water + votes.same;
    $('#tallyC6').innerHTML = (n ? `<p style="font-weight:600;font-size:20px">${ku(votes.steel)} لە ${ku(n)} کەس دەستی ستیلیان بە پاکتر زانی.</p>` : '<p class="sm">هێشتا هیچ دەنگێک نییە.</p>') +
      Object.keys(LBL).map(k => `<div class="tbar"><span style="text-align:start;font-weight:400">${LBL[k]}</span><div><i style="width:${n ? votes[k] / n * 100 : 0}%"></i></div><span>${ku(votes[k])}</span></div>`).join('');
  };
  $('#voteC6').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; votes[b.dataset.v]++; store.set('votes', votes); tally(); });
  $('#clearC6').addEventListener('click', () => { votes = { steel: 0, water: 0, same: 0 }; store.set('votes', votes); tally(); });
  draw(); tally();
});

// ---------------------------------------------------------------- D2 who buys
safe('D2', () => {
  const D = [
    ['فرۆشیاری ماسی', 'Fish sellers', 'کڕیارەکە لەو ساتەدا بۆنەکەی بە دەستەوەیە.', 'The customer has the smell on their hands right then.', 'بە ئەمانەت لە تەنیشت پارەدان، دانەیەک بەخۆڕایی بۆ فرۆشیار', 'Consignment by the till, a free bar for the seller'],
    ['قەساب', 'Butchers', 'هەمان کێشە، هەموو ڕۆژێک، کڕیاری ڕۆژانە.', 'Same problem, every day, daily customers.', 'بە ئەمانەت و نیشانەی سەر مێز', 'Consignment and a counter sign'],
    ['کەلوپەلی چێشتخانە', 'Kitchenware shops', 'کڕیارەکە هاتووە بۆ چێشتخانەکەی شت بکڕێت.', 'Shoppers are already buying for the kitchen.', '١٠ دانە و زیاتر بە ٤٬٥٠٠', '10+ at 4,500'],
    ['دوکانی بەهارات', 'Spice shops', 'ئەوانەی سیر و پیاز دەکڕن، هەر لێرەن.', 'The people buying garlic and onion are right here.', 'بە ئەمانەت', 'Consignment'],
    ['مارکێت', 'Mini-markets', 'کڕینی کتوپڕ، بە نرخێکی بچووک، لە تەنیشت پارەدان.', 'A small impulse buy at the till.', 'سینییەکی ١٠ دانەیی بە ئەمانەت', 'A tray of 10 on consignment'],
    ['دیاری و بووک', 'Gift and bridal shops', 'جیاواز، لە قوتوودا، بۆ ماڵی نوێ.', 'Unusual, boxed, right for a new home.', 'کۆفرۆشی، لەگەڵ پێچانەوەی دیاری', 'Wholesale, with gift wrap'],
    ['چێشتخانەی ماسی و کەباب', 'Fish and kebab restaurants', 'بۆ کارمەندانی چێشتخانە، و نمایش لە شوێنی پارەدان.', 'For kitchen staff, and a display at the cash desk.', 'بەستەی کارمەندان یان ئەمانەت', 'Staff pack or consignment'],
    ['فرۆشیارانی ماڵەوە', 'Home-based sellers', 'لە ناو خێزان و دراوسێدا، بە متمانە دەفرۆشرێت.', 'Sold on trust through family and neighbours.', '١٠ دانە بە ٤٬٥٠٠', '10 at 4,500'],
    ['هەستیاران بە بۆن', 'People sensitive to smell', 'بێ عەتر و بێ بۆن. هیچ شتێک ناخاتە سەر پێست.', 'No perfume, no scent. Leaves nothing on the skin.', 'بۆ دەرمانخانە و بەشی بێ بۆن', 'Pharmacies and unscented ranges'],
  ];
  $('#listD2').innerHTML = D.map((d, i) => `<details${i === 0 ? ' open' : ''}><summary><span><b>${d[0]}</b><span class="en">${d[1]}</span></span><em aria-hidden="true">+</em></summary><div class="dd"><p>${d[2]}<span class="en">${d[3]}</span></p><p class="deal">${d[4]}<span class="en">${d[5]}</span></p><span></span></div></details>`).join('');
});

// ---------------------------------------------------------------- D3 calculator
safe('D3', () => {
  const q = $('#qtyD3'); let retail = 7000;
  const T = [[6, 9, 4500, 'ئەمانەت، پارە دوای فرۆشتن', '٦ بۆ ٩'], [10, 19, 4500, 'کۆفرۆشی، نەقد', '١٠ بۆ ١٩'], [20, 49, 4000, 'کۆفرۆشی، نەقد', '٢٠ بۆ ٤٩'], [50, 1e9, 3500, 'کۆفرۆشی، نەقد', '٥٠+']];
  const lad = $('#ladderD3');
  const calc = () => {
    const n = +q.value, t = T.find(x => n >= x[0] && n <= x[1]);
    q.style.setProperty('--p', ((n - 6) / (150 - 6) * 100) + '%');
    $('#qtyOut').textContent = ku(n);
    $('#tierOut').textContent = t[3];
    $('#unitOut').textContent = kuN(t[2]);
    $('#marginOut').textContent = kuN(retail - t[2]);
    $('#costOut').textContent = kuN(t[2] * n);
    $('#revOut').textContent = kuN(retail * n);
    $('#profitOut').textContent = kuN((retail - t[2]) * n);
    lad.innerHTML = T.map(x => `<div class="${x === t ? 'on' : ''}"><span>${x[4]} دانە</span><i style="width:${(retail - x[2]) / 3500 * 100}%"></i><span>+${kuN(retail - x[2])}</span></div>`).join('');
  };
  q.addEventListener('input', calc);
  $('#retailD3').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; retail = +b.dataset.v; $$('#retailD3 button').forEach(x => x.setAttribute('aria-pressed', x === b)); calc(); });
  calc();
});

// ---------------------------------------------------------------- D6 campaign strip
safe('D6', () => {
  const strip = $('#stripD6');
  const items = [['v', 'film1958', 'poster1958'], ['i', 'R7_Chat'], ['i', 'R1_Phone'], ['i', 'R2_Handshake'], ['i', 'Q2_Fingerprint'], ['i', 'R6_Lift'], ['v', 'film_ab', 'poster_ab'],
    ['i', 'P1_Garlic'], ['i', 'Q1_Fish'], ['i', 'Q3_Onion'], ['i', 'P2_Fish'], ['i', 'R4_Garlic'], ['i', 'Q5_Door'], ['i', 'P6_Thirty'], ['t', 'T1_DoorStory'], ['t', 'T2_FingerprintStory']];
  strip.innerHTML = items.map(([k, n, p]) => k === 'v'
    ? `<div class="tall"><video src="assets/${n}.mp4" poster="assets/${p}.jpg" muted loop playsinline preload="none" width="540" height="960"></video></div>`
    : `<div class="${k === 't' ? 'tall' : ''}"><img loading="lazy" src="assets/ad_${n}.webp" alt="ڕیکلام" width="760" height="${k === 't' ? 1350 : 950}"></div>`).join('');
  const vids = $$('video', strip);
  const vio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.play().catch(() => { }); else e.target.pause(); }), { threshold: 0.5 });
  vids.forEach(v => vio.observe(v));
  const step = dir => strip.scrollBy({ left: dir * Math.min(380, strip.clientWidth * 0.8), behavior: 'smooth' });
  $('#nextD6').addEventListener('click', () => step(-1));
  $('#prevD6').addEventListener('click', () => step(1));
  strip.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); } if (e.key === 'ArrowRight') { step(1); e.preventDefault(); } });
});

// ---------------------------------------------------------------- E2 final, steel under water
safe('E2', () => {
  const cv = $('#cvE2');
  const st = P3.stage(cv, { fov: 24 });
  const p = P3.product({ withBase: false, wet: 1 }); st.scene.add(p.group);
  const N = 420, pos = new Float32Array(N * 6), sp = new Float32Array(N);
  const reset = (i, top) => { const x = (Math.random() - 0.5) * 0.7, z = (Math.random() - 0.5) * 0.35, y = top ? 3 + Math.random() * 2 : 0.3 + Math.random() * 4.5; pos.set([x, y, z, x, y + 0.12 + Math.random() * 0.2, z], i * 6); sp[i] = 3 + Math.random() * 2.5; };
  for (let i = 0; i < N; i++) reset(i, false);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xbfe0ea, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  st.scene.add(lines);
  st.onResize = (w, h) => { const a = w / h, d = a < 0.8 ? 9.5 : 6.4; st.camera.position.set(0, d * 0.42, d); st.camera.lookAt(0, a < 0.8 ? -0.35 : 0.05, 0); };
  st.onResize(st.w, st.h);
  let last = 0;
  st.tick = t => {
    const dt = Math.min(0.05, t - last); last = t;
    p.group.rotation.y = t * 0.25; p.barPivot.position.y = p.restY + 0.4; p.barPivot.rotation.set(-0.3, 0, 0.1);
    if (RM) return;
    for (let i = 0; i < N; i++) { const o = i * 6, d = sp[i] * dt; pos[o + 1] -= d; pos[o + 4] -= d; if (pos[o + 1] < 0.62 + Math.random() * 0.05) reset(i, true); }
    geo.attributes.position.needsUpdate = true;
  };
});

// ---------------------------------------------------------------- presenter, navigation, phone
safe('presenter', () => {
  const secs = $$('.sec'), panel = $('#panel'), list = $('#plist');
  let hidden = new Set(store.get('hidden', []));
  const G = { hero: ['سەرەتا', 'Opening'], shock: ['شۆک', 'Shock'], product: ['بەرهەم', 'Product'], trade: ['بازرگانی', 'Trade'], close: ['کۆتایی', 'Close'] };
  const apply = () => { secs.forEach(s => s.classList.toggle('hidden', hidden.has(s.id))); store.set('hidden', [...hidden]); };
  list.innerHTML = Object.keys(G).map(gk => `<h4>${G[gk][0]} <span class="en inl">${G[gk][1]}</span></h4>` + secs.filter(s => s.dataset.group === gk).map(s =>
    `<div class="prow"><code>${s.dataset.code}</code><button class="go" type="button" data-id="${s.id}">${s.dataset.name}<span class="en">${s.dataset.en}</span></button><label class="sw" title="show"><input type="checkbox" data-id="${s.id}" ${hidden.has(s.id) ? '' : 'checked'} aria-label="${s.dataset.en}"><span></span></label></div>`).join('')).join('');
  list.addEventListener('change', e => { const i = e.target.closest('input[data-id]'); if (!i) return; i.checked ? hidden.delete(i.dataset.id) : hidden.add(i.dataset.id); apply(); });
  list.addEventListener('click', e => { const b = e.target.closest('button.go'); if (!b) return; const s = document.getElementById(b.dataset.id); if (s.classList.contains('hidden')) return; s.scrollIntoView({ behavior: 'smooth' }); if (innerWidth < 700) toggle(false); });
  const toggle = on => { panel.classList.toggle('open', on); document.body.classList.toggle('presenting', on); };
  $('#openPanel').addEventListener('click', () => toggle(!panel.classList.contains('open')));
  $('#closePanel').addEventListener('click', () => toggle(false));
  $('#showHidden').addEventListener('change', e => document.body.classList.toggle('showhidden', e.target.checked));
  $('#resetAll').addEventListener('click', () => { hidden.clear(); apply(); $$('input[data-id]', list).forEach(i => { i.checked = true; }); });
  const fs = () => { const d = document; (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen()).catch(() => { }); };
  $('#fsBtn').addEventListener('click', fs);
  apply();
  // phone number
  const pin = $('#phoneIn');
  const setPhone = v => {
    const s = (v || '').trim();
    $('#phoneOut').textContent = s || '0770 123 4567';
    $('#phoneNote').style.display = s ? 'none' : '';
    $('#footPhone').textContent = s;
  };
  pin.value = store.get('phone', ''); setPhone(pin.value);
  pin.addEventListener('input', () => { store.set('phone', pin.value); setPhone(pin.value); });
  // keys: next / previous section, one screen at a time inside the tall scroll scenes
  const vis = () => secs.filter(s => !s.classList.contains('hidden'));
  const current = () => { const v = vis(); let c = v[0]; for (const s of v) if (s.getBoundingClientRect().top <= innerHeight * 0.4) c = s; return c; };
  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select,[role=button]') || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    if (k === 'p' || k === 'P') { toggle(!panel.classList.contains('open')); return; }
    if (k === 'f' || k === 'F') { fs(); return; }
    if (k === 'Escape') { toggle(false); return; }
    const fwd = k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey), back = k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey);
    if (!fwd && !back) return;
    if (e.target.closest('#stripD6')) return;
    e.preventDefault();
    const v = vis(), c = current(), i = v.indexOf(c), r = c.getBoundingClientRect();
    if (fwd) {
      if (r.height > innerHeight * 1.3 && r.bottom > innerHeight * 1.6) { scrollBy({ top: innerHeight * 0.85, behavior: 'smooth' }); return; }
      const n = v[i + 1]; if (n) n.scrollIntoView({ behavior: 'smooth' });
    } else {
      if (r.top < -innerHeight * 0.3) { if (r.height > innerHeight * 1.3) scrollBy({ top: -innerHeight * 0.85, behavior: 'smooth' }); else c.scrollIntoView({ behavior: 'smooth' }); return; }
      const n = v[i - 1]; if (n) n.scrollIntoView({ behavior: 'smooth' });
    }
  });
  // progress bar
  const bar = $('#progbar');
  addEventListener('scroll', () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.width = (h > 0 ? scrollY / h * 100 : 0) + '%'; }, { passive: true });
  if (location.hash) { const s = document.getElementById(location.hash.slice(1).toLowerCase()); if (s) setTimeout(() => s.scrollIntoView(), 50); }
});

P3.start();
