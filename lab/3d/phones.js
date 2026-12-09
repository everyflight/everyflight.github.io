// Three phones in 3D, drawn in the browser with three.js (MIT, /lib/three). Our own model, made
// of simple shapes: a titanium body with rounded edges, a glass front with the app's screen, the
// Dynamic Island, the camera plateau and buttons. Light comes from a soft studio room, so the rim
// and glass catch it as the phones turn.
//
// Energy: nothing is drawn while nothing moves. A frame is drawn only while the pointer moves,
// a phone spins or settles, or the phones rise in. Off screen, nothing at all.
import * as THREE from "three";
import { RoomEnvironment } from "/lib/three/RoomEnvironment.js";

const host = document.getElementById("fan3d");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

function webglOK() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
  catch (e) { return false; }
}
if (!host || !webglOK()) { document.documentElement.classList.add("no3d"); }
else start();

function start() {
  // ---------- Renderer, camera, light ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(26, 1, 1, 200);
  camera.position.set(0, 0, 44);

  const key = new THREE.DirectionalLight(0xffffff, 1.6);   // a light from the upper left: the rim's highlight
  key.position.set(-12, 16, 20);
  scene.add(key);
  const rimLight = new THREE.DirectionalLight(0x9fd8ff, 1.2); // a cool light from behind on the right
  rimLight.position.set(18, 4, -10);
  scene.add(rimLight);

  // ---------- The phone, in centimetres (an iPhone 17 Pro is about 7.2 x 15.0 x 0.875) ----------
  const W = 7.2, H = 15.0, D = 0.875, R = 1.15, BEZEL = 0.16, EDGE = 0.18;

  function rounded(w, h, r) {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  // A flat rounded shape whose picture covers it from corner to corner.
  function flat(w, h, r) {
    const g = new THREE.ShapeGeometry(rounded(w, h, r), 24);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
    return g;
  }

  const titanium = new THREE.MeshPhysicalMaterial({ color: 0x5b6068, metalness: 1, roughness: 0.28, envMapIntensity: 1.15 });
  const backGlass = new THREE.MeshPhysicalMaterial({ color: 0x2b2f35, metalness: 0.2, roughness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.4 });
  const blackGlass = new THREE.MeshPhysicalMaterial({ color: 0x050506, metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 });
  const sheen = new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 0.015, clearcoat: 1, clearcoatRoughness: 0.01,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 0.1 });
  const ink = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x0b0d12, metalness: 0.4, roughness: 0.08, clearcoat: 1, iridescence: 0.6, iridescenceIOR: 1.6 });

  const bodyGeo = (() => {
    const g = new THREE.ExtrudeGeometry(rounded(W - 2 * EDGE, H - 2 * EDGE, R - EDGE), {
      depth: D - 2 * EDGE, bevelEnabled: true, bevelThickness: EDGE, bevelSize: EDGE, bevelSegments: 8, curveSegments: 32 });
    g.translate(0, 0, -(D - 2 * EDGE) / 2);
    return g;
  })();
  const frontGeo = flat(W - 0.05, H - 0.05, R - 0.03);
  const SW = W - 2 * BEZEL, SH = H - 2 * BEZEL;
  const screenGeo = flat(SW, SH, R - BEZEL);
  const islandGeo = flat(2.05, 0.6, 0.3);
  const backGeo = flat(W - 0.05, H - 0.05, R - 0.03);
  const plateauGeo = (() => {
    const g = new THREE.ExtrudeGeometry(rounded(W - 0.5, 3.6, 0.9), { depth: 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 4, curveSegments: 16 });
    return g;
  })();
  const ringGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.22, 40);
  const lensGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.05, 40);
  const buttonGeo = new THREE.CapsuleGeometry(0.06, 1, 4, 8);

  const loader = new THREE.TextureLoader();
  function phone(shot) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(bodyGeo, titanium));
    const front = new THREE.Mesh(frontGeo, blackGlass); front.position.z = D / 2 + 0.002; g.add(front);
    const tex = loader.load(shot, () => draw());
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const screen = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    screen.position.z = D / 2 + 0.004; g.add(screen);
    const island = new THREE.Mesh(islandGeo, ink); island.position.set(0, SH / 2 - 0.55, D / 2 + 0.006); g.add(island);
    const glass = new THREE.Mesh(frontGeo, sheen); glass.position.z = D / 2 + 0.008; g.add(glass);
    const back = new THREE.Mesh(backGeo, backGlass); back.position.z = -D / 2 - 0.002; back.rotation.y = Math.PI; g.add(back);
    const plateau = new THREE.Mesh(plateauGeo, titanium);
    plateau.rotation.y = Math.PI; plateau.position.set(0, H / 2 - 2.25, -D / 2 - 0.004); g.add(plateau);
    [[-2.25, 0.55], [-1.05, 1.05], [-1.05, 0.05]].forEach(([x, y]) => {  // three lenses, on the left seen from the back
      const ring = new THREE.Mesh(ringGeo, titanium); ring.rotation.x = Math.PI / 2;
      ring.position.set(-x, H / 2 - 2.25 + y - 0.55, -D / 2 - 0.3); g.add(ring);
      const lens = new THREE.Mesh(lensGeo, lensGlass); lens.rotation.x = Math.PI / 2;
      lens.position.set(-x, H / 2 - 2.25 + y - 0.55, -D / 2 - 0.42); g.add(lens);
    });
    [[-1, 3.7, 0.6], [-1, 2.2, 1.1], [-1, 0.9, 1.1], [1, 1.9, 1.7], [1, -2.2, 0.9]].forEach(([side, y, len]) => {
      const b = new THREE.Mesh(buttonGeo, titanium);
      b.scale.set(1, len, 1); b.position.set(side * (W / 2 + 0.02), y, 0); g.add(b);
    });
    return g;
  }

  // ---------- Three phones, as in the flat hero ----------
  const rig = new THREE.Group();
  scene.add(rig);
  const rest = [
    { shot: "/shots/logbook.webp", p: [-6.4, 0.9, -3.2], r: [0, 0.42, 0.06] },
    { shot: "/shots/stats.webp", p: [6.4, 0.9, -3.2], r: [0, -0.42, -0.06] },
    { shot: "/shots/overview.webp", p: [0, 0, 1.2], r: [0, 0, 0] },
  ];
  const phones = rest.map((s) => {
    const ph = phone(s.shot);
    ph.position.set(...s.p); ph.rotation.set(...s.r);
    ph.userData = { rest: s, spin: 0, vel: 0, held: false };
    rig.add(ph);
    return ph;
  });

  // A soft shadow under each phone.
  const shadowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(0,0,0,.75)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  phones.forEach((ph) => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.4), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    s.rotation.x = -Math.PI / 2; s.position.set(ph.position.x, -H / 2 - 0.9, ph.position.z);
    rig.add(s);
  });

  // ---------- Size ----------
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the three phones in view on a narrow screen: step the camera back.
    const need = 21.5, fit = need / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
    camera.position.z = Math.max(44, fit);
    camera.updateProjectionMatrix();
    draw();
  }
  new ResizeObserver(resize).observe(host);

  // ---------- Drawing only when something moves ----------
  let raf = 0, visible = true, last = performance.now();
  const tilt = { x: 0, y: 0 };         // where the pointer says: followed at once
  let rise = reduce ? 1 : 0;           // the phones rise in once, at Motion.standard-ish
  function draw() { if (!raf && visible) raf = requestAnimationFrame(frame); }
  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    let moving = false;
    if (rise < 1) { rise = Math.min(1, rise + dt / 1.1); moving = true; }
    const e = 1 - Math.pow(1 - rise, 3);
    rig.rotation.y = tilt.x * 0.32;
    rig.rotation.x = tilt.y * 0.16;
    phones.forEach((ph, i) => {
      const u = ph.userData, r = u.rest;
      if (!u.held) {
        if (Math.abs(u.vel) > 0.002) { u.spin += u.vel * dt; u.vel *= Math.pow(0.12, dt); moving = true; }
        else {                         // settle back to the nearest whole turn, facing front
          u.vel = 0;
          const target = Math.round(u.spin / (2 * Math.PI)) * 2 * Math.PI, d = target - u.spin;
          if (Math.abs(d) > 0.0005) { u.spin += d * Math.min(1, dt * 7); moving = true; } else u.spin = target;
        }
      }
      const delay = Math.max(0, Math.min(1, e * 1.3 - i * 0.15));
      ph.position.set(r.p[0], r.p[1] - (1 - delay) * 6, r.p[2]);
      ph.rotation.set(r.r[0], r.r[1] + u.spin, r.r[2]);
    });
    renderer.render(scene, camera);
    if (moving || phones.some((p) => p.userData.held)) draw();
  }
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) draw(); }).observe(host);

  // ---------- The pointer: tilt at once over the hero, drag a phone to spin it ----------
  const hero = document.querySelector(".hero");
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  if (matchMedia("(pointer: fine)").matches && !reduce) {
    hero.addEventListener("pointermove", (ev) => {
      const r = host.getBoundingClientRect();
      tilt.x = Math.max(-1, Math.min(1, ((ev.clientX - r.left) / r.width - 0.5) * 2));
      tilt.y = Math.max(-1, Math.min(1, ((ev.clientY - r.top) / r.height - 0.5) * 2));
      draw();
    });
  }
  let held = null, lastX = 0, lastT = 0;
  const canvas = renderer.domElement;
  canvas.addEventListener("pointerdown", (ev) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(phones, true)[0];
    if (!hit) return;
    held = phones.find((p) => { let o = hit.object; while (o) { if (o === p) return true; o = o.parent; } return false; });
    held.userData.held = true; held.userData.vel = 0;
    lastX = ev.clientX; lastT = performance.now();
    canvas.setPointerCapture(ev.pointerId);
    document.getElementById("hint").style.opacity = 0;
    draw();
  });
  canvas.addEventListener("pointermove", (ev) => {
    if (!held) return;
    const now = performance.now(), dx = ev.clientX - lastX, a = dx * 0.012;
    held.userData.spin += a;
    held.userData.vel = a / Math.max(0.008, (now - lastT) / 1000);
    lastX = ev.clientX; lastT = now;
    draw();
  });
  const letGo = () => { if (!held) return; held.userData.held = false; if (performance.now() - lastT > 80) held.userData.vel = 0; held = null; draw(); };
  canvas.addEventListener("pointerup", letGo);
  canvas.addEventListener("pointercancel", letGo);

  resize();
}
