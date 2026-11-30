// still renderer: ?shot=name&w=&h=
const q = new URLSearchParams(location.search);
const W = +q.get('w') || 1600, H = +q.get('h') || 1200, shot = q.get('shot') || 'hero';
const cv = document.getElementById('c'); cv.style.width = W + 'px'; cv.style.height = H + 'px';
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.setClearColor(0, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMappingExposure = +(q.get('exp') || 1);
const scene = new THREE.Scene(); scene.environment = P3.studio(renderer, q.get('mood') || 'dark');
if (q.get('bg')) scene.background = new THREE.Color(q.get('bg'));
const cam = new THREE.PerspectiveCamera(+(q.get('fov') || 24), W / H, 0.05, 100);
const SHOTS = {
  hero() { const p = P3.product(); scene.add(p.group); p.barPivot.position.set(0.02, p.restY + 0.13, -0.04); p.barPivot.rotation.set(-0.16, 0.0, 0.07); p.group.rotation.y = -0.5; cam.position.set(0, 2.2, 4.6); cam.lookAt(0, 0.22, 0); },
  top() { const p = P3.product(); scene.add(p.group); p.group.rotation.y = -0.35; cam.position.set(0, 4.4, 2.6); cam.lookAt(0, 0.2, 0); },
  bar() { const p = P3.product({ withBase: false }); scene.add(p.group); p.group.rotation.set(0, -0.6, 0); cam.position.set(0, 1.6, 3.4); cam.lookAt(0, 0.15, 0); },
  wet() { const p = P3.product({ withBase: false, wet: 1, shadow: false }); scene.add(p.group); p.group.rotation.set(0, 0.5, 0); cam.position.set(0, 2.4, 2.6); cam.lookAt(0, 0.1, 0); },
  side() { const p = P3.product({ withBase: false, shadow: false }); scene.add(p.group); p.group.rotation.set(0, 0, 0); cam.position.set(0, 0.5, 4); cam.lookAt(0, 0.15, 0); },
  pair() { for (const [x, z, r] of [[-0.85, 0.2, 0.5], [1.05, -0.5, -0.4]]) { const p = P3.product(); p.group.position.set(x, 0, z); p.group.rotation.y = r; scene.add(p.group); if (x > 0) { p.barPivot.position.y += 0.12; p.barPivot.rotation.set(-0.18, 0, 0.06); } } cam.position.set(0, 3.6, 7.6); cam.lookAt(0.1, 0.15, -0.1); },
  tray() { // counter display: 2 x 5 on bases, one lifted
    for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) { const p = P3.product({ shadow: true }); p.group.position.set((c - 2) * 2.45, 0, (r - 0.5) * 1.95); scene.add(p.group); if (r === 1 && c === 2) { p.barPivot.position.y += 0.35; p.barPivot.rotation.set(-0.3, 0, 0.1); } }
    const tray = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.12, 4.4), new THREE.MeshPhysicalMaterial({ color: 0x1a1b1d, roughness: 0.5, metalness: 0.2 })); tray.position.y = -0.06; scene.add(tray);
    cam.position.set(0, 9.5, 17); cam.lookAt(0, -0.3, 0.2); },
};
SHOTS[shot]();
scene.traverse(o=>{if(o.material&&o.material.metalness===1){ if(q.get('nobump')) {o.material.bumpMap=null;} if(q.get('noaniso')) o.material.anisotropy=0; o.material.needsUpdate=true;}});
renderer.compile(scene, cam);
renderer.render(scene, cam);
requestAnimationFrame(() => { renderer.render(scene, cam); window.done = true; });
