/* Hero 3D scene: metallic ART token, orbit rings, particle field */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('hero3d');
if (canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  /* ---- coin face texture */
  function faceTexture(main, sub) {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(512, 430, 60, 512, 512, 520);
    grd.addColorStop(0, '#fff1c9'); grd.addColorStop(0.45, '#f2c565'); grd.addColorStop(1, '#a8741f');
    g.fillStyle = grd; g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(90,55,10,.55)'; g.lineWidth = 18; g.beginPath(); g.arc(512, 512, 455, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.arc(512, 512, 405, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; g.beginPath(); g.moveTo(512 + Math.cos(a) * 418, 512 + Math.sin(a) * 418); g.lineTo(512 + Math.cos(a) * 440, 512 + Math.sin(a) * 440); g.stroke(); }
    g.fillStyle = 'rgba(80,48,8,.85)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 270px Sora, Arial Black, sans-serif'; g.fillText(main, 512, 500);
    g.font = '600 54px Sora, Arial, sans-serif'; g.fillText(sub, 512, 690);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  const group = new THREE.Group(); scene.add(group);

  const coinGeo = new THREE.CylinderGeometry(1.55, 1.55, 0.24, 128, 1);
  const edge = new THREE.MeshStandardMaterial({ color: 0xd9a646, metalness: 1, roughness: 0.28 });
  const make = () => {
    const face = new THREE.MeshStandardMaterial({ map: faceTexture('ART', 'TASK · REWARD'), metalness: 0.9, roughness: 0.3 });
    return [edge, face, face];
  };
  const coin = new THREE.Mesh(coinGeo, make());
  coin.rotation.x = Math.PI / 2;
  const coinPivot = new THREE.Group(); coinPivot.add(coin); group.add(coinPivot);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { coin.material = make(); });

  /* ---- orbit rings */
  const ringMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o });
  const rings = [
    [2.45, 0.012, 0x22e3a5, 0.9, 1.2, 0.2],
    [2.95, 0.008, 0x3dd6ff, 0.6, -0.9, 0.6],
    [3.5, 0.006, 0x8b7bff, 0.45, 0.5, -0.4],
  ].map(([r, t, c, o, sx, sy]) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 16, 220), ringMat(c, o));
    m.rotation.set(Math.PI / 2 + sx * 0.3, sy, 0); m.userData.s = sx; group.add(m); return m;
  });

  /* ---- satellites (small glowing spheres on rings) */
  const sats = rings.map((r, i) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.07 + i * 0.01, 16, 16), new THREE.MeshBasicMaterial({ color: [0x22e3a5, 0x3dd6ff, 0xf5c86b][i] }));
    group.add(s); return { s, r: r.geometry.parameters.radius, ring: r, a: Math.random() * 6 };
  });

  /* ---- wireframe shapes */
  const wire = (geo, c, pos, sc) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: 0.35 }));
    m.position.set(...pos); m.scale.setScalar(sc); group.add(m); return m;
  };
  const w1 = wire(new THREE.IcosahedronGeometry(1, 1), 0x3dd6ff, [-2.9, 1.9, -1.5], 0.55);
  const w2 = wire(new THREE.OctahedronGeometry(1, 0), 0x22e3a5, [2.8, -2.0, -0.8], 0.45);
  const w3 = wire(new THREE.TorusKnotGeometry(0.6, 0.16, 90, 10), 0x8b7bff, [2.6, 2.3, -2.4], 0.5);

  /* ---- particles */
  const N = 1400, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  const palette = [new THREE.Color(0x22e3a5), new THREE.Color(0x3dd6ff), new THREE.Color(0x8b7bff), new THREE.Color(0xf5c86b)];
  for (let i = 0; i < N; i++) {
    const r = 4 + Math.random() * 9, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th); pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.6; pos[i * 3 + 2] = r * Math.cos(ph) - 4;
    const c = palette[(Math.random() * palette.length) | 0]; col.set([c.r, c.g, c.b], i * 3);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.09, map: dot, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(points);

  /* ---- lights */
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const key = new THREE.PointLight(0x22e3a5, 30, 30); key.position.set(-4, 3, 5); scene.add(key);
  const rim = new THREE.PointLight(0x3dd6ff, 25, 30); rim.position.set(5, -2, 3); scene.add(rim);
  const warm = new THREE.DirectionalLight(0xffe2a8, 1.6); warm.position.set(2, 4, 6); scene.add(warm);

  /* ---- layout + interaction */
  let mx = 0, my = 0, tx = 0, ty = 0, scrollK = 0, visible = true;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  addEventListener('scroll', () => { scrollK = Math.min(1, scrollY / innerHeight); }, { passive: true });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(canvas);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const wide = w > 1100;
    group.position.set(wide ? 3.5 : 0, wide ? 1.1 : -2.6, wide ? -2.2 : -6);
    group.scale.setScalar(wide ? 0.85 : 0.7);
  }
  addEventListener('resize', resize); resize();

  const clock = new THREE.Clock();
  (function loop() {
    requestAnimationFrame(loop);
    if (!visible) return;
    const t = clock.getElapsedTime();
    tx += (mx - tx) * 0.05; ty += (my - ty) * 0.05;
    coinPivot.rotation.y = t * 0.6 + scrollK * 4;
    coinPivot.rotation.x = Math.sin(t * 0.7) * 0.18 + ty * 0.5;
    coinPivot.position.y = Math.sin(t * 1.1) * 0.12;
    group.rotation.y = tx * 0.5; group.rotation.x = ty * 0.3;
    rings.forEach((r, i) => { r.rotation.z = t * 0.15 * r.userData.s; });
    sats.forEach((o, i) => {
      o.a += 0.006 * (i + 1);
      const v = new THREE.Vector3(Math.cos(o.a) * o.r, Math.sin(o.a) * o.r, 0).applyEuler(o.ring.rotation);
      o.s.position.copy(v);
    });
    w1.rotation.x = t * 0.3; w1.rotation.y = t * 0.2;
    w2.rotation.y = -t * 0.4; w2.rotation.z = t * 0.2;
    w3.rotation.x = t * 0.25; w3.rotation.y = t * 0.35;
    points.rotation.y = t * 0.02 + tx * 0.2; points.rotation.x = ty * 0.1;
    renderer.render(scene, camera);
  })();
}
