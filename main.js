/**
 * main.js – Interaktiv 3D-hjärna
 * Kapitel 6, Avsnitt 2 – Mänsklig vs Konstgjord Intelligens
 *
 * ARKITEKTUR:
 *   1. Ladda hjärndata från JSON
 *   2. Skapa Three.js scen, kamera, ljus
 *   3. Försök ladda GLB-modell → om den saknas, bygg procedural hjärna
 *   4. Raycasting: hover (tooltip) + click (info-panel)
 *   5. Animationsloop
 */

'use strict';

// ═══════════════════════════════════════════════
// GLOBALA VARIABLER
// ═══════════════════════════════════════════════
let scene, camera, renderer, controls;
let brainMeshes = [];        // Lista på klickbara mesh-objekt
let brainData   = {};        // Data från JSON
let hoveredMesh  = null;
let selectedMesh = null;

const ORIGINAL_COLORS = new Map(); // meshId → originalColor
const HIGHLIGHT_COLOR = new THREE.Color(0xffffff);

// DOM-element
const canvas         = document.getElementById('brain-canvas');
const tooltip        = document.getElementById('tooltip');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingText    = document.getElementById('loading-text');
const canvasHint     = document.getElementById('canvas-hint');

// Panel-element
const panelPlaceholder = document.getElementById('panel-placeholder');
const panelContent     = document.getElementById('panel-content');
const panelClose       = document.getElementById('panel-close');
const panelColorBar    = document.getElementById('panel-color-bar');
const panelName        = document.getElementById('panel-name');
const panelSubtitle    = document.getElementById('panel-subtitle');
const panelDescription = document.getElementById('panel-description');
const panelAI          = document.getElementById('panel-ai');
const regionChips      = document.getElementById('region-chips');

// Raycasting
const raycaster = new THREE.Raycaster();
const mouse     = new THREE.Vector2();

// ═══════════════════════════════════════════════
// STEG 1: LADDA DATA
// ═══════════════════════════════════════════════
async function loadBrainData() {
  try {
    const res = await fetch('data/brain_regions.json');
    brainData = await res.json();
    console.log('✅ Hjärndata laddad:', Object.keys(brainData).length, 'strukturer');
  } catch (e) {
    console.error('❌ Kunde inte ladda brain_regions.json:', e);
  }
}

// ═══════════════════════════════════════════════
// STEG 2: INITIERA THREE.JS
// ═══════════════════════════════════════════════
function initScene() {
  // --- Scen ---
  scene = new THREE.Scene();
  scene.background = null; // transparent – CSS hanterar bakgrunden

  // --- Kamera ---
  const wrapper = document.getElementById('canvas-wrapper');
  const w = wrapper.clientWidth;
  const h = wrapper.clientHeight;

  camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
  camera.position.set(0, 0, 4.5);

  // --- Renderer ---
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.outputEncoding = THREE.sRGBEncoding;

  // --- OrbitControls (rotera + zooma) ---
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping    = true;
  controls.dampingFactor    = 0.06;
  controls.minDistance      = 2;
  controls.maxDistance      = 9;
  controls.enablePan        = false;
  controls.autoRotate       = true;
  controls.autoRotateSpeed  = 0.4;

  // Stoppa autorotation när användaren interagerar
  controls.addEventListener('start', () => { controls.autoRotate = false; });

  // --- Ljussättning ---
  setupLights();

  // --- Resize ---
  window.addEventListener('resize', onResize);
}

function setupLights() {
  // Ambient – mjukt generellt ljus
  const ambient = new THREE.AmbientLight(0xffffff, 0.45);
  scene.add(ambient);

  // Huvud-directional – simulerar "sol" från övre-vänster
  const dirLight = new THREE.DirectionalLight(0xffeedd, 1.1);
  dirLight.position.set(3, 5, 4);
  dirLight.castShadow = true;
  scene.add(dirLight);

  // Fyllningsljus från höger
  const fillLight = new THREE.DirectionalLight(0xadd8e6, 0.5);
  fillLight.position.set(-4, 2, -3);
  scene.add(fillLight);

  // Rim-light bakifrån – ger djup
  const rimLight = new THREE.DirectionalLight(0x7eb8d4, 0.3);
  rimLight.position.set(0, -3, -5);
  scene.add(rimLight);
}

// ═══════════════════════════════════════════════
// STEG 3: LADDA ELLER BYGG 3D-MODELL
// ═══════════════════════════════════════════════
async function loadModel() {
  loadingText.textContent = 'Försöker ladda 3D-modell…';

  // Försök ladda GLB-fil
  try {
    await tryLoadGLB('models/brain.glb');
    return;
  } catch (e) {
    console.log('ℹ️ Ingen GLB-fil hittad – bygger procedural hjärna');
  }

  // Fallback: bygg en pedagogisk procedural hjärna
  loadingText.textContent = 'Bygger procedural hjärna…';
  buildProceduralBrain();
}

function tryLoadGLB(path) {
  return new Promise((resolve, reject) => {
    const loader = new THREE.GLTFLoader();
    loader.load(
      path,
      (gltf) => {
        console.log('✅ GLB laddad!');
        const model = gltf.scene;
        model.scale.setScalar(1);
        scene.add(model);
        mapGLBMeshesToData(model);
        resolve();
      },
      (xhr) => {
        if (xhr.total > 0) {
          const pct = Math.round((xhr.loaded / xhr.total) * 100);
          loadingText.textContent = `Laddar modell… ${pct}%`;
        }
      },
      reject
    );
  });
}

/**
 * Kopplar GLB-meshes till hjärndata via meshNames-listan i JSON
 * Anpassa detta om du vet vad dina mesh-delar heter i Blender/Sketchfab
 */
function mapGLBMeshesToData(model) {
  model.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;

    // Kolla varje hjärnstruktur om detta mesh matchar
    for (const [key, region] of Object.entries(brainData)) {
      const meshNamesToCheck = region.meshNames || [];
      const childName = child.name.toLowerCase();

      const matched = meshNamesToCheck.some(n =>
        childName.includes(n.toLowerCase()) || n.toLowerCase().includes(childName)
      );

      if (matched) {
        // Sätt färg från JSON
        const color = new THREE.Color(region.color);
        if (child.material) {
          child.material = child.material.clone();
          child.material.color = color;
        }
        child.userData.regionKey = key;
        ORIGINAL_COLORS.set(child.uuid, color.clone());
        brainMeshes.push(child);
        console.log(`  ✅ Kopplat: ${child.name} → ${region.name}`);
        break;
      }
    }

    // Om ingen match – gör det klickbart ändå med grå färg
    if (!child.userData.regionKey) {
      child.userData.regionKey = null;
      ORIGINAL_COLORS.set(child.uuid, new THREE.Color(0x8899aa));
      brainMeshes.push(child);
    }
  });
}

// ═══════════════════════════════════════════════
// PROCEDURAL HJÄRNA (fallback om ingen GLB finns)
// Bygger varje hjärnstruktur som en approximerad form
// ═══════════════════════════════════════════════
function buildProceduralBrain() {
  const group = new THREE.Group();

  /**
   * HJÄRNSTRUKTURER – position och form är approximeringar
   * baserade på verklig neuroanatomi:
   *
   *   +Y = upp, -Y = ner
   *   +Z = framåt, -Z = bakåt
   *   +X = höger, -X = vänster
   */

  const structures = [
    // ── STORHJÄRNAN (4 lober) ──────────────────────────
    {
      key: 'frontalloben',
      geometry: new THREE.SphereGeometry(0.72, 32, 24),
      position: [0, 0.22, 0.6],
      scale:    [1.25, 0.9, 1],
    },
    {
      key: 'parietalloben',
      geometry: new THREE.SphereGeometry(0.65, 32, 24),
      position: [0, 0.55, -0.15],
      scale:    [1.3, 0.85, 1],
    },
    {
      key: 'temporalloben',
      geometry: new THREE.SphereGeometry(0.5, 32, 24),
      position: [0.78, -0.1, 0.1],
      scale:    [0.9, 0.7, 1.2],
    },
    {
      key: 'occipitalloben',
      geometry: new THREE.SphereGeometry(0.55, 32, 24),
      position: [0, 0.1, -0.9],
      scale:    [1.2, 0.85, 0.9],
    },

    // ── DJUPSTRUKTURER ──────────────────────────────────
    {
      key: 'amygdala',
      geometry: new THREE.SphereGeometry(0.18, 24, 20),
      position: [0.52, -0.18, 0.35],
      scale:    [1, 0.85, 1.1],
    },
    {
      key: 'hippocampus',
      geometry: new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.1, 0.38, 8, 16) : new THREE.SphereGeometry(0.2, 16, 16),
      position: [0.5, -0.25, -0.12],
      scale:    [1, 0.8, 1],
      rotation: [0, 0, 0.4],
    },

    // ── CEREBELLUM (lillhjärnan) ─────────────────────────
    {
      key: 'cerebellum',
      geometry: new THREE.SphereGeometry(0.5, 32, 24),
      position: [0, -0.45, -0.85],
      scale:    [1.15, 0.75, 0.9],
    },

    // ── HJÄRNSTAMMEN ─────────────────────────────────────
    {
      key: 'hjarnstammen',
      geometry: new THREE.CylinderGeometry(0.13, 0.18, 0.7, 20),
      position: [0, -0.75, -0.3],
      scale:    [1, 1, 1],
    },

    // ── CORPUS CALLOSUM ──────────────────────────────────
    {
      key: 'corpuscallosum',
      geometry: new THREE.TorusGeometry(0.35, 0.07, 12, 40, Math.PI),
      position: [0, 0.08, 0],
      scale:    [1, 0.6, 1.2],
      rotation: [Math.PI * 0.5, 0, 0],
    },
  ];

  structures.forEach(({ key, geometry, position, scale, rotation }) => {
    const region = brainData[key];
    const color  = region ? new THREE.Color(region.color) : new THREE.Color(0x5a7a90);

    const material = new THREE.MeshStandardMaterial({
      color,
      roughness:   0.6,
      metalness:   0.05,
      transparent: true,
      opacity:     0.92,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    if (scale)    mesh.scale.set(...scale);
    if (rotation) mesh.rotation.set(...rotation);

    mesh.castShadow    = true;
    mesh.receiveShadow = true;
    mesh.userData.regionKey = key;

    ORIGINAL_COLORS.set(mesh.uuid, color.clone());
    brainMeshes.push(mesh);
    group.add(mesh);

    // Speglad kopia för vänster sida (amygdala, hippocampus, temporalloben)
    if (['amygdala', 'hippocampus', 'temporalloben'].includes(key)) {
      const mirror = mesh.clone();
      mirror.material = material.clone();
      mirror.position.x = -position[0];
      if (rotation) mirror.rotation.z = -rotation[2] || 0;
      mirror.userData.regionKey = key;
      ORIGINAL_COLORS.set(mirror.uuid, color.clone());
      brainMeshes.push(mirror);
      group.add(mirror);
    }
  });

  // Centrera gruppen
  group.position.y = 0.1;
  scene.add(group);
  console.log('✅ Procedural hjärna byggd med', brainMeshes.length, 'mesh-objekt');
}

// ═══════════════════════════════════════════════
// STEG 4: RAYCASTING (mus-interaktion)
// ═══════════════════════════════════════════════
function getCanvasRelativeMouse(event) {
  const rect = canvas.getBoundingClientRect();
  const clientX = event.touches ? event.touches[0].clientX : event.clientX;
  const clientY = event.touches ? event.touches[0].clientY : event.clientY;
  mouse.x =  ((clientX - rect.left)  / rect.width)  * 2 - 1;
  mouse.y = -((clientY - rect.top)   / rect.height) * 2 + 1;
}

function getRaycastHit() {
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(brainMeshes, false);
  return hits.length > 0 ? hits[0] : null;
}

// ── HOVER ──────────────────────────────────────
canvas.addEventListener('mousemove', (e) => {
  getCanvasRelativeMouse(e);
  const hit = getRaycastHit();

  if (hit) {
    const mesh = hit.object;
    canvas.style.cursor = 'pointer';

    // Tooltip
    const key = mesh.userData.regionKey;
    if (key && brainData[key]) {
      tooltip.textContent = brainData[key].name;
      tooltip.style.left  = (e.clientX - canvas.getBoundingClientRect().left + 14) + 'px';
      tooltip.style.top   = (e.clientY - canvas.getBoundingClientRect().top  - 10) + 'px';
      tooltip.classList.add('visible');
    }

    // Highlight (om inte already selected)
    if (mesh !== hoveredMesh && mesh !== selectedMesh) {
      resetHighlight(hoveredMesh);
      applyHighlight(mesh);
      hoveredMesh = mesh;
    }
  } else {
    canvas.style.cursor = 'grab';
    tooltip.classList.remove('visible');
    if (hoveredMesh && hoveredMesh !== selectedMesh) {
      resetHighlight(hoveredMesh);
    }
    hoveredMesh = null;
  }
});

// ── CLICK ──────────────────────────────────────
canvas.addEventListener('click', (e) => {
  getCanvasRelativeMouse(e);
  const hit = getRaycastHit();

  if (hit) {
    const mesh = hit.object;
    const key  = mesh.userData.regionKey;

    // Återställ förra selection
    if (selectedMesh && selectedMesh !== mesh) {
      resetHighlight(selectedMesh);
    }

    selectedMesh = mesh;
    applyHighlight(mesh, true);
    controls.autoRotate = false;

    if (key && brainData[key]) {
      showPanel(key);
      highlightChip(key);
    } else {
      showPanel(null);
    }

    // Dölj hint-text
    canvasHint.classList.add('hidden');
  }
});

// ── TOUCH (mobil) ─────────────────────────────
canvas.addEventListener('touchend', (e) => {
  if (e.changedTouches.length === 0) return;
  getCanvasRelativeMouse({ clientX: e.changedTouches[0].clientX, clientY: e.changedTouches[0].clientY });
  const hit = getRaycastHit();
  if (hit) {
    const key = hit.object.userData.regionKey;
    if (key && brainData[key]) showPanel(key);
  }
});

// ── HIGHLIGHT HELPERS ─────────────────────────
function applyHighlight(mesh, isSelected = false) {
  if (!mesh || !mesh.material) return;
  const orig = ORIGINAL_COLORS.get(mesh.uuid);
  if (!orig) return;
  const bright = orig.clone().lerp(new THREE.Color(0xffffff), isSelected ? 0.45 : 0.28);
  mesh.material.emissive      = bright;
  mesh.material.emissiveIntensity = isSelected ? 0.35 : 0.2;
}

function resetHighlight(mesh) {
  if (!mesh || !mesh.material) return;
  mesh.material.emissive          = new THREE.Color(0x000000);
  mesh.material.emissiveIntensity = 0;
}

// ═══════════════════════════════════════════════
// STEG 5: INFO-PANEL
// ═══════════════════════════════════════════════
function showPanel(key) {
  if (!key || !brainData[key]) {
    panelPlaceholder.style.display = 'flex';
    panelContent.style.display     = 'none';
    return;
  }
  const r = brainData[key];
  panelColorBar.style.background = r.color;
  panelName.textContent          = r.name;
  panelSubtitle.textContent      = r.subtitle || '';
  panelDescription.textContent   = r.description;
  panelAI.textContent            = r.aiConnection;

  panelPlaceholder.style.display = 'none';
  panelContent.style.display     = 'block';

  // Force animation restart
  panelContent.style.animation = 'none';
  panelContent.offsetHeight;         // reflow trick
  panelContent.style.animation = '';
}

panelClose.addEventListener('click', () => {
  panelPlaceholder.style.display = 'flex';
  panelContent.style.display     = 'none';
  if (selectedMesh) {
    resetHighlight(selectedMesh);
    selectedMesh = null;
  }
  clearChipHighlight();
});

// ═══════════════════════════════════════════════
// REGION CHIPS (knappar under canvas)
// ═══════════════════════════════════════════════
function buildChips() {
  regionChips.innerHTML = '';
  for (const [key, region] of Object.entries(brainData)) {
    const chip = document.createElement('button');
    chip.className = 'region-chip';
    chip.dataset.key = key;
    chip.style.setProperty('--chip-color', region.color);

    const dot  = document.createElement('span');
    dot.className = 'chip-dot';
    dot.style.background = region.color;

    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(region.name));

    chip.addEventListener('click', () => {
      showPanel(key);
      highlightChip(key);
      controls.autoRotate = false;
      canvasHint.classList.add('hidden');
    });

    regionChips.appendChild(chip);
  }
}

function highlightChip(key) {
  document.querySelectorAll('.region-chip').forEach(c => {
    c.classList.toggle('active', c.dataset.key === key);
  });
}

function clearChipHighlight() {
  document.querySelectorAll('.region-chip').forEach(c => c.classList.remove('active'));
}

// ═══════════════════════════════════════════════
// RESIZE
// ═══════════════════════════════════════════════
function onResize() {
  const wrapper = document.getElementById('canvas-wrapper');
  const w = wrapper.clientWidth;
  const h = wrapper.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

// ═══════════════════════════════════════════════
// ANIMATIONSLOOP
// ═══════════════════════════════════════════════
function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}

// ═══════════════════════════════════════════════
// BOOT
// ═══════════════════════════════════════════════
async function main() {
  await loadBrainData();
  initScene();
  await loadModel();
  buildChips();

  // Dölj loading-overlay
  loadingOverlay.classList.add('hidden');
  setTimeout(() => { loadingOverlay.style.display = 'none'; }, 600);

  animate();
}

main();
