// Cena 3D do hero: um forecast em barras (12 meses x 8 unidades) no fundo da moldura do hero.
// Cresce ao carregar, "respira" e gira devagar sozinha; as barras acima do orçamento ficam no laranja da página.
// Pausa com o botão da moldura, quando sai da tela ou a aba fica oculta; parada para quem pede menos movimento.
(function () {
  "use strict";
  var host = document.querySelector("[data-hero-3d]");
  var pauseBtn = document.querySelector("[data-scene-pause]");
  if (!host || !window.THREE) { if (pauseBtn) pauseBtn.hidden = true; return; }

  var THREE = window.THREE;
  var reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch (e) { if (pauseBtn) pauseBtn.hidden = true; return; }

  var frame = host.parentElement;
  var chao = new THREE.Color(getComputedStyle(frame).backgroundColor || "#c6d3df");
  var css = getComputedStyle(document.documentElement);
  var laranja = new THREE.Color((css.getPropertyValue("--p-accent") || "#ff4a1f").trim());

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  host.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  scene.fog = new THREE.Fog(chao, 22, 44);
  var camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xffffff, chao.clone().multiplyScalar(0.6), 0.75));
  var key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(8, 14, 6); scene.add(key);
  var glow = new THREE.PointLight(laranja, 0.9, 16, 2);
  glow.position.set(0, 2, 0); scene.add(glow);

  // barras (um InstancedMesh: uma chamada de desenho)
  var COLS = 12, ROWS = 8, GAP = 1.05, SIZE = 0.72, N = COLS * ROWS;
  var geo = new THREE.BoxGeometry(SIZE, 1, SIZE);
  geo.translate(0, 0.5, 0);
  var mat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.05 });
  var bars = new THREE.InstancedMesh(geo, mat, N);
  var group = new THREE.Group();
  group.add(bars);
  scene.add(group);

  function hash(i) { var x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); }
  var base = new Float32Array(N), fase = new Float32Array(N), acima = [];
  var g1 = new THREE.Color(0x2a2d31), g2 = new THREE.Color(0x44484e);
  for (var r = 0, k = 0; r < ROWS; r++) {
    for (var c = 0; c < COLS; c++, k++) {
      var onda = 0.9 + 0.7 * Math.sin(c * 0.55 + r * 0.35) + 0.45 * Math.cos(r * 0.8 - c * 0.2);
      base[k] = Math.max(0.25, onda + hash(k) * 0.9);
      fase[k] = hash(k + 99) * Math.PI * 2;
      acima[k] = hash(k + 7) > 0.86;
      bars.setColorAt(k, acima[k] ? laranja : (hash(k + 3) > 0.5 ? g1 : g2));
    }
  }
  bars.instanceColor.needsUpdate = true;

  var grid = new THREE.GridHelper(COLS * GAP + 6, COLS + 6, 0x8a97a3, 0xaab5bf);
  grid.position.y = -0.001;
  group.add(grid);

  var m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), esc = new THREE.Vector3();
  function atualizar(t, cresc) {
    for (var r = 0, k = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++, k++) {
        var respira = reduz ? 1 : 1 + 0.12 * Math.sin(t * 0.9 + fase[k]);
        var atraso = (c + r) / (COLS + ROWS);
        var g = Math.min(1, Math.max(0, (cresc - atraso * 0.6) / 0.4));
        g = 1 - Math.pow(1 - g, 3);
        var h = Math.max(0.02, base[k] * respira * (acima[k] ? 1.35 : 1) * g);
        pos.set((c - (COLS - 1) / 2) * GAP, 0, (r - (ROWS - 1) / 2) * GAP);
        esc.set(1, h, 1);
        m4.compose(pos, quat, esc);
        bars.setMatrixAt(k, m4);
      }
    }
    bars.instanceMatrix.needsUpdate = true;
  }

  // a janela cobre o alto da moldura: as barras ficam na metade de baixo
  function medir() {
    var w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, 0, -h * 0.2, w, h);
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", medir);
  medir();

  var rodando = !reduz, visivel = true, t0 = performance.now(), cresceu = reduz;
  var angulo = 0.7;
  function quadro(agora) {
    var t = (agora - t0) / 1000;
    var cresc = reduz ? 1 : Math.min(1, (agora - t0) / 1800);
    if (cresc >= 1) cresceu = true;
    if (rodando) angulo += 0.0018;
    camera.position.set(Math.sin(angulo) * 21, 9, Math.cos(angulo) * 21);
    camera.lookAt(0, 0.8, 0);
    glow.intensity = 0.8 + 0.25 * Math.sin(t * 1.3);
    atualizar(rodando ? t : t0 / 1000, cresc);
    renderer.render(scene, camera);
  }
  function laco(agora) {
    if (!visivel) return;
    quadro(agora);
    if (rodando || !cresceu) requestAnimationFrame(laco);
  }
  if (reduz) quadro(performance.now()); else requestAnimationFrame(laco);

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      var antes = visivel;
      visivel = es[0].isIntersecting && !document.hidden;
      if (visivel && !antes) requestAnimationFrame(laco);
    }).observe(host);
  }
  document.addEventListener("visibilitychange", function () {
    visivel = !document.hidden;
    if (visivel) requestAnimationFrame(laco);
  });

  if (pauseBtn) {
    function rotulo() {
      pauseBtn.setAttribute("aria-pressed", String(!rodando));
      pauseBtn.setAttribute("aria-label", rodando ? "Pausar a cena 3D" : "Animar a cena 3D");
      pauseBtn.classList.toggle("is-paused", !rodando);
    }
    rotulo();
    pauseBtn.addEventListener("click", function () {
      rodando = !rodando;
      rotulo();
      if (rodando) requestAnimationFrame(laco);
    });
  }
})();
