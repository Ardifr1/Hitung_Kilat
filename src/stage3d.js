// Adegan 3D (Three.js, di-vendor di vendor/three.min.js sebagai global THREE).
// Tanpa CDN supaya tetap offline dan standalone 1 file.
// Setiap mount mengembalikan { setLevel } atau null bila WebGL tidak tersedia,
// supaya pemanggil bisa jatuh ke tampilan 2D lama.

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

// Fondasi bersama: renderer, kamera, lampu, resize, loop animasi, dan
// pembersihan otomatis saat container dilepas dari DOM (ganti ronde/layar).
function mountScene3D(container, build) {
  const THREE = window.THREE;
  if (!THREE || !webglAvailable()) return null;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;
  container.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 4 / 5, 0.1, 100);
  camera.position.set(3.6, 2.9, 5.6);
  camera.lookAt(0, 1.15, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const sun = new THREE.DirectionalLight(0xffffff, 0.95);
  sun.position.set(4, 7, 4);
  scene.add(sun);
  const warm = new THREE.DirectionalLight(0xffe2a8, 0.4);
  warm.position.set(-5, 3, -3);
  scene.add(warm);

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const api = build(THREE, scene, reduced) || {};

  const resize = () => {
    const w = container.clientWidth || 300;
    const hgt = container.clientHeight || 375;
    renderer.setSize(w, hgt, false);
    camera.aspect = w / hgt;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  let raf = 0;
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m) => m.dispose());
    });
    renderer.dispose();
    renderer.domElement.remove();
  };

  const started = performance.now();
  const tick = (now) => {
    if (disposed) return;
    if (!container.isConnected) { dispose(); return; }
    const t = (now - started) / 1000;
    if (api.frame) api.frame(t);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);

  return { ...api, dispose };
}

// Tangki kaca 3D untuk mekanik Takaran. setLevel(v) mengisi air setinggi
// v dari kapasitas cap, dengan animasi halus mengikuti dial.
export function mountTank3D(container, cap) {
  let target = 0;
  let current = 0;
  const mounted = mountScene3D(container, (THREE, scene, reduced) => {
    const INK = 0x17212b, VOLT = 0xffc42e, AQUA = 0x17808c, AQUA_DEEP = 0x0e6670;
    const group = new THREE.Group();
    scene.add(group);
    const H = 2.4, R = 1.15;

    // Bayangan lantai + alas kuning volt
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.95, 40),
      new THREE.MeshBasicMaterial({ color: 0x17212b, transparent: true, opacity: 0.14 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.18;
    group.add(shadow);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.32, 1.42, 0.18, 48),
      new THREE.MeshPhongMaterial({ color: VOLT, shininess: 40 })
    );
    base.position.y = -0.09;
    group.add(base);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(R, 48),
      new THREE.MeshPhongMaterial({ color: AQUA_DEEP, shininess: 30 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.02;
    group.add(floor);

    // Air: silinder yang diskalakan tingginya + permukaan terang
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(R - 0.09, R - 0.09, 1, 48),
      new THREE.MeshPhongMaterial({ color: AQUA, transparent: true, opacity: 0.9, shininess: 70 })
    );
    group.add(water);
    const surface = new THREE.Mesh(
      new THREE.CircleGeometry(R - 0.09, 48),
      new THREE.MeshPhongMaterial({ color: 0x8fd8e2, transparent: true, opacity: 0.95, shininess: 90 })
    );
    surface.rotation.x = -Math.PI / 2;
    group.add(surface);

    // Gelembung kecil yang naik di dalam air
    const bubbles = [];
    if (!reduced) {
      const bubbleGeo = new THREE.SphereGeometry(0.035, 10, 10);
      const bubbleMat = new THREE.MeshPhongMaterial({ color: 0xdff6fa, transparent: true, opacity: 0.75, shininess: 100 });
      for (let i = 0; i < 16; i++) {
        const b = new THREE.Mesh(bubbleGeo, bubbleMat);
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * (R - 0.3);
        b.position.set(Math.cos(ang) * rad, Math.random() * H, Math.sin(ang) * rad);
        b.userData.speed = 0.25 + Math.random() * 0.4;
        bubbles.push(b);
        group.add(b);
      }
    }

    // Kaca tangki + bibir atas/bawah tinta
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, H, 56, 1, true),
      new THREE.MeshPhongMaterial({
        color: 0xcfe9ee, transparent: true, opacity: 0.16,
        shininess: 120, side: THREE.DoubleSide, depthWrite: false,
      })
    );
    glass.position.y = H / 2;
    group.add(glass);

    const rimMat = new THREE.MeshPhongMaterial({ color: INK, shininess: 50 });
    const rimTop = new THREE.Mesh(new THREE.TorusGeometry(R, 0.045, 12, 64), rimMat);
    rimTop.rotation.x = Math.PI / 2;
    rimTop.position.y = H;
    group.add(rimTop);
    const rimBottom = new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 12, 64), rimMat);
    rimBottom.rotation.x = Math.PI / 2;
    rimBottom.position.y = 0.02;
    group.add(rimBottom);

    // Garis takaran 1/4, 1/2, 3/4 untuk membantu membaca pecahan
    const tickMat = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.35 });
    [0.25, 0.5, 0.75].forEach((f) => {
      const tick = new THREE.Mesh(new THREE.TorusGeometry(R + 0.005, 0.012, 8, 64), tickMat);
      tick.rotation.x = Math.PI / 2;
      tick.position.y = f * H;
      group.add(tick);
    });

    const paint = () => {
      const frac = cap > 0 ? Math.max(0, Math.min(1, current / cap)) : 0;
      const hgt = Math.max(0.001, frac * (H - 0.06));
      water.scale.y = hgt;
      water.position.y = 0.03 + hgt / 2;
      surface.position.y = 0.03 + hgt;
      water.visible = surface.visible = frac > 0.004;
      bubbles.forEach((b) => { b.visible = frac > 0.05 && b.position.y < 0.03 + hgt; });
    };
    paint();

    return {
      frame(t) {
        if (!reduced) group.rotation.y = Math.sin(t * 0.4) * 0.3;
        const diff = target - current;
        if (Math.abs(diff) > 0.001) {
          current += reduced ? diff : diff * 0.14;
          paint();
        }
        if (!reduced && bubbles.length) {
          const top = 0.03 + Math.max(0.001, (current / cap) * (H - 0.06));
          bubbles.forEach((b) => {
            b.position.y += b.userData.speed * 0.016;
            if (b.position.y > top) b.position.y = 0.08;
          });
          paint();
        }
      },
    };
  });
  if (!mounted) return null;
  return {
    setLevel(v) { target = v; },
    dispose: mounted.dispose,
  };
}
