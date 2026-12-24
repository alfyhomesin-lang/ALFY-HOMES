import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

export type CoverPaletteId =
  | 'ivory-brass'
  | 'wine-linen'
  | 'sage-boucle'
  | 'charcoal-velvet';

export type CoverCameraPresetId = 'overview' | 'sofa' | 'drapes';
export type CoverLightingMode = 'morning' | 'evening';

export interface CoverPalettePreset {
  id: CoverPaletteId;
  label: string;
  subtitle: string;
  swatchHex: string;
  accentHex: string;
  sofaHex: string;
  drapeHex: string;
  sheerHex: string;
  cushionHex: string;
  throwHex: string;
  sheenHex: string;
  weaveType: 'boucle' | 'linen' | 'velvet';
}

export const COVER_PALETTES: CoverPalettePreset[] = [
  {
    id: 'ivory-brass',
    label: 'Ivory & Brass',
    subtitle: 'Looped oat bouclé with warm flax drapes & burgundy accent cushion',
    swatchHex: '#EDE6D8',
    accentHex: '#7A1F32',
    sofaHex: '#EDE6D8',
    drapeHex: '#DDD3C2',
    sheerHex: '#FBF8F3',
    cushionHex: '#7A1F32',
    throwHex: '#C9B99F',
    sheenHex: '#FAF6EE',
    weaveType: 'boucle',
  },
  {
    id: 'wine-linen',
    label: 'Wine & Linen',
    subtitle: 'Stonewashed sand linen sofa framed by deep wine velvet curtains',
    swatchHex: '#7A1F32',
    accentHex: '#DED5C6',
    sofaHex: '#DDD4C3',
    drapeHex: '#7A1F32',
    sheenHex: '#E5B4BE',
    sheerHex: '#F7F2EA',
    cushionHex: '#B08D57',
    throwHex: '#EDE6DA',
    weaveType: 'linen',
  },
  {
    id: 'sage-boucle',
    label: 'Sage & Voile',
    subtitle: 'Botanical sage drapery paired with warm chalk bouclé seating',
    swatchHex: '#8E9B84',
    accentHex: '#DDE2D5',
    sofaHex: '#F0EAE0',
    drapeHex: '#7D8B74',
    sheerHex: '#F8F6F0',
    cushionHex: '#59634D',
    throwHex: '#DDE2D5',
    sheenHex: '#DCE3D4',
    weaveType: 'boucle',
  },
  {
    id: 'charcoal-velvet',
    label: 'Charcoal & Velvet',
    subtitle: 'Cut-pile charcoal velvet upholstery with sunlit cream drapery',
    swatchHex: '#2F2D2B',
    accentHex: '#B08D57',
    sofaHex: '#33312E',
    drapeHex: '#EAE2D3',
    sheerHex: '#FBF8F3',
    cushionHex: '#B08D57',
    throwHex: '#7A1F32',
    sheenHex: '#9C9488',
    weaveType: 'velvet',
  },
];

export function isCoverWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererParam = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(rendererParam) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface TextureBundle {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

function generateProceduralWeave(
  kind: 'boucle' | 'linen' | 'velvet' | 'travertine',
  repeat: number,
  maxAnisotropy: number
): TextureBundle {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  const normalCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = albedoCanvas.height = size;
  normalCanvas.width = normalCanvas.height = size;
  roughCanvas.width = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const nCtx = normalCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const hData = new Float32Array(size * size);

  const hash = (x: number, y: number) => {
    const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return v - Math.floor(v);
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const p = idx * 4;
      const u = x / size;
      const v = y / size;

      let height = 0.5;
      let lum = 0.9;
      let rough = 0.85;

      if (kind === 'boucle') {
        const loopA = Math.sin(u * Math.PI * 36 + Math.sin(v * Math.PI * 18) * 1.4);
        const loopB = Math.cos(v * Math.PI * 36 + Math.cos(u * Math.PI * 20) * 1.3);
        const grain = (hash(x, y) - 0.5) * 0.24;
        height = 0.5 + 0.24 * loopA * loopB + grain;
        lum = THREE.MathUtils.clamp(0.84 + height * 0.16, 0.72, 1.0);
        rough = THREE.MathUtils.clamp(0.92 - height * 0.08, 0.76, 1.0);
      } else if (kind === 'linen') {
        const warp = Math.sin(u * Math.PI * 64);
        const weft = Math.sin(v * Math.PI * 64);
        const slub =
          Math.sin(v * Math.PI * 10) * 0.22 + (hash(Math.floor(x / 3), y) - 0.5) * 0.3;
        height = 0.5 + 0.16 * warp + 0.16 * weft + slub * 0.25;
        lum = THREE.MathUtils.clamp(0.82 + height * 0.18, 0.74, 1.0);
        rough = THREE.MathUtils.clamp(0.88 + slub * 0.05, 0.75, 0.98);
      } else if (kind === 'velvet') {
        const nap = Math.sin(u * Math.PI * 14 + v * Math.PI * 8) * 0.09;
        const grain = (hash(x, y) - 0.5) * 0.12;
        height = 0.5 + nap + grain;
        lum = THREE.MathUtils.clamp(0.86 + nap * 0.35 + grain * 0.15, 0.78, 1.0);
        rough = THREE.MathUtils.clamp(0.68 + nap * 0.16, 0.52, 0.88);
      } else {
        // Warm travertine stone vein pattern
        const vein =
          Math.sin(v * Math.PI * 8 + Math.sin(u * Math.PI * 4) * 1.1) * 0.2 +
          Math.cos(u * Math.PI * 14 + v * Math.PI * 6) * 0.08;
        const pore = hash(Math.floor(x / 2), Math.floor(y / 2)) * 0.12;
        height = 0.5 + vein * 0.4 + (pore - 0.06);
        lum = THREE.MathUtils.clamp(0.87 + vein * 0.18 - pore * 0.25, 0.76, 1.0);
        rough = THREE.MathUtils.clamp(0.7 + pore * 0.3, 0.58, 0.92);
      }

      hData[idx] = THREE.MathUtils.clamp(height, 0, 1);

      const lb = Math.round(lum * 255);
      aImg.data[p] = lb;
      aImg.data[p + 1] = lb;
      aImg.data[p + 2] = lb;
      aImg.data[p + 3] = 255;

      const rb = Math.round(rough * 255);
      rImg.data[p] = rb;
      rImg.data[p + 1] = rb;
      rImg.data[p + 2] = rb;
      rImg.data[p + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const nImg = nCtx.createImageData(size, size);
  const strength = kind === 'travertine' ? 1.5 : 2.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;
      const dx = (hData[y * size + xp] - hData[y * size + xm]) * strength;
      const dy = (hData[yp * size + x] - hData[ym * size + x]) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      const p = (y * size + x) * 4;
      nImg.data[p] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      nImg.data[p + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(repeat, repeat);
  albedo.anisotropy = maxAnisotropy;
  albedo.needsUpdate = true;

  const normal = new THREE.CanvasTexture(normalCanvas);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(repeat, repeat);
  normal.anisotropy = maxAnisotropy;
  normal.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(repeat, repeat);
  roughness.anisotropy = maxAnisotropy;
  roughness.needsUpdate = true;

  return { albedo, normal, roughness };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.14,
    size / 2,
    size / 2,
    size * 0.49
  );
  grad.addColorStop(0, 'rgba(43, 43, 43, 0.36)');
  grad.addColorStop(0.6, 'rgba(43, 43, 43, 0.12)');
  grad.addColorStop(1, 'rgba(43, 43, 43, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export interface CoverThreeController {
  setPalette: (id: CoverPaletteId) => void;
  setCameraPreset: (preset: CoverCameraPresetId) => void;
  setCurtainsDrawn: (drawn: boolean) => void;
  setLightingMode: (mode: CoverLightingMode) => void;
  setReducedMotion: (reduced: boolean) => void;
  dispose: () => void;
}

export interface MountCoverThreeOptions {
  initialPalette: CoverPaletteId;
  initialLighting: CoverLightingMode;
  initialCurtainsDrawn: boolean;
  reducedMotion: boolean;
  onFocusPiece?: (preset: CoverCameraPresetId) => void;
  onContextLost?: () => void;
}

export function mountCoverThreeScene(
  container: HTMLDivElement,
  options: MountCoverThreeOptions
): CoverThreeController {
  const isSoftwareGl = detectSoftwareWebGL();
  let reducedMotion = options.reducedMotion;
  let lightingMode: CoverLightingMode = options.initialLighting;
  let curtainsDrawn = options.initialCurtainsDrawn;
  let activePreset: CoverCameraPresetId = 'overview';

  const scene = new THREE.Scene();
  const morningBgHex = 0xf7f2ea;
  const eveningBgHex = 0xece3d5;
  const bgTargetCol = new THREE.Color(
    lightingMode === 'evening' ? eveningBgHex : morningBgHex
  );
  const currentBgCol = bgTargetCol.clone();
  scene.background = currentBgCol;
  const fog = new THREE.FogExp2(currentBgCol.getHex(), 0.036);
  scene.fog = fog;

  const initW = Math.max(container.clientWidth, 320);
  const initH = Math.max(container.clientHeight, 360);
  const isMobileViewport = initW < 960;

  const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 45);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = lightingMode === 'evening' ? 0.98 : 1.08;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(initW, initH);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    options.onContextLost?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

  // Required RoomEnvironment IBL for realistic brushed brass & upholstery highlights
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  // Warm/Cool 3-Point Studio + Pavilion Lighting
  const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.35);
  keyLight.position.set(4.2, 6.0, 4.6);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 18;
  keyLight.shadow.camera.left = -4.2;
  keyLight.shadow.camera.right = 4.2;
  keyLight.shadow.camera.top = 4.2;
  keyLight.shadow.camera.bottom = -4.2;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0xf6f8fc, 0xcabfae, 0.88);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xfef7ec, 1.05);
  rimLight.position.set(-4.0, 3.6, -3.5);
  scene.add(rimLight);

  const lampGlowLight = new THREE.PointLight(0xffcb88, lightingMode === 'evening' ? 3.8 : 0.45, 7.5, 1.7);
  lampGlowLight.position.set(-1.72, 1.88, -0.58);
  scene.add(lampGlowLight);

  let softboxLight: THREE.RectAreaLight | null = null;
  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    softboxLight = new THREE.RectAreaLight(0xfffaf0, 1.85, 4.4, 3.0);
    softboxLight.position.set(-2.6, 2.8, 3.0);
    softboxLight.lookAt(0, 0.9, 0);
    scene.add(softboxLight);
  }

  // Camera framing adapts between desktop (room on left for editorial typography) & mobile (centered upper canvas)
  const getCameraTargetForPreset = (preset: CoverCameraPresetId, mobile: boolean) => {
    if (preset === 'sofa') {
      return mobile
        ? { pos: new THREE.Vector3(-0.35, 1.38, 3.75), target: new THREE.Vector3(-0.18, 0.62, 0.25) }
        : { pos: new THREE.Vector3(-1.05, 1.35, 3.85), target: new THREE.Vector3(-0.65, 0.64, 0.22) };
    }
    if (preset === 'drapes') {
      return mobile
        ? { pos: new THREE.Vector3(0.42, 1.75, 4.25), target: new THREE.Vector3(0.05, 1.48, -0.85) }
        : { pos: new THREE.Vector3(0.55, 1.78, 4.2), target: new THREE.Vector3(-0.45, 1.45, -0.82) };
    }
    return mobile
      ? { pos: new THREE.Vector3(2.35, 2.05, 5.4), target: new THREE.Vector3(0.0, 0.98, -0.05) }
      : { pos: new THREE.Vector3(2.5, 1.98, 5.1), target: new THREE.Vector3(-0.78, 1.02, -0.05) };
  };

  const initialFrame = getCameraTargetForPreset('overview', isMobileViewport);
  camera.position.copy(initialFrame.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(initialFrame.target);
  controls.enablePan = false;
  controls.enableZoom = true;
  controls.minDistance = 3.2;
  controls.maxDistance = 7.4;
  controls.minPolarAngle = Math.PI * 0.24;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minAzimuthAngle = -Math.PI * 0.42;
  controls.maxAzimuthAngle = Math.PI * 0.42;
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.055;
  controls.rotateSpeed = 0.6;
  controls.zoomSpeed = 0.7;
  controls.autoRotate = !reducedMotion && !isSoftwareGl;
  controls.autoRotateSpeed = 0.45;
  controls.update();

  // Procedural textures
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const weaveCache = {
    boucle: generateProceduralWeave('boucle', 5.2, maxAniso),
    linen: generateProceduralWeave('linen', 6.4, maxAniso),
    velvet: generateProceduralWeave('velvet', 7.0, maxAniso),
    travertine: generateProceduralWeave('travertine', 3.0, maxAniso),
  };

  const palette =
    COVER_PALETTES.find((p) => p.id === options.initialPalette) ?? COVER_PALETTES[0];
  const initMaps = weaveCache[palette.weaveType];

  const targetSofaCol = new THREE.Color(palette.sofaHex);
  const targetDrapeCol = new THREE.Color(palette.drapeHex);
  const targetSheerCol = new THREE.Color(palette.sheerHex);
  const targetCushionCol = new THREE.Color(palette.cushionHex);
  const targetThrowCol = new THREE.Color(palette.throwHex);
  const targetSheenCol = new THREE.Color(palette.sheenHex);

  const disposables: THREE.BufferGeometry[] = [];
  const registerGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    geo.computeVertexNormals();
    disposables.push(geo);
    return geo;
  };

  // Materials
  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });

  const travertineMat = new THREE.MeshStandardMaterial({
    color: 0xeae2d4,
    map: weaveCache.travertine.albedo,
    normalMap: weaveCache.travertine.normal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: weaveCache.travertine.roughness,
    roughness: 0.78,
    metalness: 0.04,
  });

  const plasterArchMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee3,
    map: weaveCache.travertine.albedo,
    roughness: 0.9,
    metalness: 0.02,
  });

  const rugMat = new THREE.MeshPhysicalMaterial({
    color: 0xded6c8,
    map: weaveCache.boucle.albedo,
    normalMap: weaveCache.boucle.normal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.95,
    sheen: 0.35,
    sheenColor: new THREE.Color('#FAF7F0'),
  });

  const brassMat = new THREE.MeshPhysicalMaterial({
    color: 0xb08d57,
    metalness: 0.88,
    roughness: 0.28,
    clearcoat: 0.12,
    envMapIntensity: 1.15,
  });

  const darkOakMat = new THREE.MeshStandardMaterial({
    color: 0x453931,
    roughness: 0.62,
    metalness: 0.05,
  });

  const sofaMat = new THREE.MeshPhysicalMaterial({
    color: targetSofaCol.clone(),
    map: initMaps.albedo,
    normalMap: initMaps.normal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: initMaps.roughness,
    roughness: 0.94,
    metalness: 0.0,
    sheen: 0.65,
    sheenRoughness: 0.56,
    sheenColor: targetSheenCol.clone(),
  });

  const drapeMat = new THREE.MeshPhysicalMaterial({
    color: targetDrapeCol.clone(),
    map: weaveCache.linen.albedo,
    normalMap: weaveCache.linen.normal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: weaveCache.linen.roughness,
    roughness: 0.86,
    metalness: 0.0,
    sheen: 0.72,
    sheenRoughness: 0.5,
    sheenColor: targetSheenCol.clone(),
    side: THREE.DoubleSide,
  });

  const sheerMat = new THREE.MeshPhysicalMaterial({
    color: targetSheerCol.clone(),
    map: weaveCache.linen.albedo,
    roughness: 0.78,
    metalness: 0.0,
    transparent: true,
    opacity: 0.62,
    transmission: isSoftwareGl ? 0 : 0.28,
    sheen: 0.6,
    sheenColor: new THREE.Color('#FFFFFF'),
    side: THREE.DoubleSide,
  });

  const cushionMat = new THREE.MeshPhysicalMaterial({
    color: targetCushionCol.clone(),
    map: weaveCache.velvet.albedo,
    normalMap: weaveCache.velvet.normal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.78,
    sheen: 0.88,
    sheenRoughness: 0.42,
    sheenColor: targetSheenCol.clone(),
  });

  const throwMat = new THREE.MeshPhysicalMaterial({
    color: targetThrowCol.clone(),
    map: weaveCache.linen.albedo,
    normalMap: weaveCache.linen.normal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.9,
    sheen: 0.5,
    side: THREE.DoubleSide,
  });

  const lampShadeMat = new THREE.MeshStandardMaterial({
    color: 0xf6f0e4,
    emissive: new THREE.Color(0xffbe74),
    emissiveIntensity: lightingMode === 'evening' ? 1.15 : 0.14,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });

  // Root Diorama Group (grounded flush at y = 0)
  const pavilionGroup = new THREE.Group();
  scene.add(pavilionGroup);

  // 1. Wide studio ground plane for seamless lighting & soft shadows
  const groundGeo = registerGeo(new THREE.PlaneGeometry(36, 36));
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.ShadowMaterial({ opacity: 0.12 });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.y = 0.001;
  groundMesh.receiveShadow = true;
  pavilionGroup.add(groundMesh);

  // Radial ambient occlusion shadow beneath plinth
  const contactGeo = new THREE.PlaneGeometry(6.2, 4.6);
  contactGeo.rotateX(-Math.PI / 2);
  disposables.push(contactGeo);
  const contactPlane = new THREE.Mesh(contactGeo, shadowMat);
  contactPlane.position.set(0, 0.002, 0.05);
  pavilionGroup.add(contactPlane);

  // 2. Stepped Travertine Showroom Plinth + Brushed Brass Inlay Ring
  const plinthShapePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.0, 0),
    new THREE.Vector2(1.0, 0.052),
    new THREE.Vector2(0.97, 0.072),
    new THREE.Vector2(0, 0.072),
  ];
  const plinthGeo = registerGeo(new THREE.LatheGeometry(plinthShapePts, 72));
  plinthGeo.scale(2.45, 1, 1.72);
  const plinthMesh = new THREE.Mesh(plinthGeo, travertineMat);
  plinthMesh.castShadow = !isSoftwareGl;
  plinthMesh.receiveShadow = true;
  pavilionGroup.add(plinthMesh);

  const inlayPts: THREE.Vector3[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    inlayPts.push(new THREE.Vector3(Math.cos(a) * 2.31, 0.073, Math.sin(a) * 1.61));
  }
  const brassInlayGeo = registerGeo(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(inlayPts, true), 96, 0.008, 8, true)
  );
  pavilionGroup.add(new THREE.Mesh(brassInlayGeo, brassMat));

  // Woven area rug on plinth center
  const rugGeo = registerGeo(new THREE.CylinderGeometry(1.52, 1.54, 0.016, 56));
  rugGeo.scale(1.18, 1, 0.82);
  const rugMesh = new THREE.Mesh(rugGeo, rugMat);
  rugMesh.position.set(-0.08, 0.08, 0.2);
  rugMesh.receiveShadow = true;
  pavilionGroup.add(rugMesh);

  // 3. Architectural Alcove Wall with Arched Window Opening (for Drapery Showcase)
  const archWallGroup = new THREE.Group();
  archWallGroup.userData.focusPreset = 'drapes' as CoverCameraPresetId;
  pavilionGroup.add(archWallGroup);

  const wallShape = new THREE.Shape();
  wallShape.moveTo(-2.05, 0.072);
  wallShape.lineTo(2.05, 0.072);
  wallShape.lineTo(2.05, 2.75);
  wallShape.lineTo(-2.05, 2.75);
  wallShape.closePath();

  const windowHole = new THREE.Path();
  windowHole.moveTo(-1.02, 0.24);
  windowHole.lineTo(-1.02, 1.84);
  windowHole.absarc(0, 1.84, 1.02, Math.PI, 0, true);
  windowHole.lineTo(1.02, 0.24);
  windowHole.closePath();
  wallShape.holes.push(windowHole);

  const wallGeo = registerGeo(
    new THREE.ExtrudeGeometry(wallShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSegments: 4,
      bevelSize: 0.016,
      bevelThickness: 0.016,
      curveSegments: 32,
    })
  );
  const wallMesh = new THREE.Mesh(wallGeo, plasterArchMat);
  wallMesh.position.set(0, 0, -1.06);
  wallMesh.castShadow = !isSoftwareGl;
  wallMesh.receiveShadow = true;
  archWallGroup.add(wallMesh);

  // Brushed brass cornice bar across top of backdrop wall
  const corniceGeo = registerGeo(new THREE.BoxGeometry(4.18, 0.036, 0.2));
  const cornice = new THREE.Mesh(corniceGeo, brassMat);
  cornice.position.set(0, 2.76, -0.99);
  archWallGroup.add(cornice);

  // Warm backlit architectural sill inside arch opening
  const sillGeo = registerGeo(new THREE.BoxGeometry(2.14, 0.055, 0.24));
  const sillMesh = new THREE.Mesh(sillGeo, travertineMat);
  sillMesh.position.set(0, 0.21, -0.99);
  sillMesh.receiveShadow = true;
  archWallGroup.add(sillMesh);

  // 4. Full-Height Curtain Rod + Rings + Animated Pleated Curtains & Sheer Voile
  const draperyGroup = new THREE.Group();
  draperyGroup.userData.focusPreset = 'drapes' as CoverCameraPresetId;
  pavilionGroup.add(draperyGroup);

  const rodY = 2.48;
  const rodZ = -0.82;
  const rodGeo = registerGeo(new THREE.CylinderGeometry(0.018, 0.018, 2.94, 24));
  rodGeo.rotateZ(Math.PI / 2);
  const rodMesh = new THREE.Mesh(rodGeo, brassMat);
  rodMesh.position.set(0, rodY, rodZ);
  rodMesh.castShadow = !isSoftwareGl;
  draperyGroup.add(rodMesh);

  // Turned brass finials & brackets
  const finialGeo = registerGeo(new THREE.SphereGeometry(0.036, 20, 16));
  const bracketGeo = registerGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 12));
  bracketGeo.rotateX(Math.PI / 2);
  for (const bx of [-1.48, 1.48]) {
    const finial = new THREE.Mesh(finialGeo, brassMat);
    finial.position.set(bx, rodY, rodZ);
    draperyGroup.add(finial);
  }
  for (const bx of [-1.22, 0, 1.22]) {
    const brk = new THREE.Mesh(bracketGeo, brassMat);
    brk.position.set(bx, rodY, rodZ - 0.08);
    draperyGroup.add(brk);
  }

  // Sheer translucent voile panel hanging inside window reveal
  const sheerGeo = new THREE.PlaneGeometry(2.1, 2.32, 36, 42);
  const sheerAttr = sheerGeo.attributes.position as THREE.BufferAttribute;
  const sheerBase = new Float32Array(sheerAttr.array.length);
  for (let i = 0; i < sheerAttr.count; i++) {
    const u = sheerAttr.getX(i);
    const v = sheerAttr.getY(i);
    const normV = (1.16 - v) / 2.32;
    const pleatZ = Math.sin((u / 2.1) * Math.PI * 18) * (0.025 + normV * 0.02);
    const y = 2.43 - normV * 2.33;
    sheerAttr.setXYZ(i, u, Math.max(0.08, y), rodZ - 0.06 + pleatZ);
  }
  sheerBase.set(sheerAttr.array as Float32Array);
  sheerGeo.computeVertexNormals();
  disposables.push(sheerGeo);
  const sheerMesh = new THREE.Mesh(sheerGeo, sheerMat);
  draperyGroup.add(sheerMesh);

  // Left & Right Pleated Curtain Panels (slide along brass rod smoothly!)
  const createCurtainWing = (side: -1 | 1) => {
    const wing = new THREE.Group();
    const wWidth = 0.72;
    const pGeo = new THREE.PlaneGeometry(wWidth, 2.36, 30, 38);
    const pAttr = pGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pAttr.count; i++) {
      const lx = pAttr.getX(i);
      const ly = pAttr.getY(i);
      const normY = (1.18 - ly) / 2.36;
      const uNorm = lx / wWidth;
      const pleatZ = Math.sin(uNorm * Math.PI * 10 + (side < 0 ? 0 : 1.1)) * (0.055 + normY * 0.025);
      const flare = 1 + normY * 0.07;
      pAttr.setXYZ(i, lx * flare, 2.45 - normY * 2.37, rodZ + 0.02 + pleatZ);
    }
    pGeo.computeVertexNormals();
    disposables.push(pGeo);
    const panel = new THREE.Mesh(pGeo, drapeMat);
    panel.castShadow = !isSoftwareGl;
    panel.receiveShadow = true;
    wing.add(panel);

    const ringGeo = registerGeo(new THREE.TorusGeometry(0.025, 0.005, 8, 20));
    for (let r = -2; r <= 2; r++) {
      const ring = new THREE.Mesh(ringGeo, brassMat);
      ring.position.set(r * 0.14, rodY - 0.006, rodZ);
      ring.rotation.y = Math.PI / 2;
      wing.add(ring);
    }
    draperyGroup.add(wing);
    return { wing, panel };
  };

  const leftCurtainWing = createCurtainWing(-1);
  const rightCurtainWing = createCurtainWing(1);
  let curtainDrawFactor = curtainsDrawn ? 1 : 0;
  const applyCurtainFactor = (f: number) => {
    const xOffset = THREE.MathUtils.lerp(1.0, 0.44, f);
    const widthScale = THREE.MathUtils.lerp(1.0, 1.38, f);
    leftCurtainWing.wing.position.x = -xOffset;
    rightCurtainWing.wing.position.x = xOffset;
    leftCurtainWing.panel.scale.x = widthScale;
    rightCurtainWing.panel.scale.x = widthScale;
  };
  applyCurtainFactor(curtainDrawFactor);

  // 5. Composite 3-Seater Lounge Sofa (Center-Left on Rug)
  const sofaGroup = new THREE.Group();
  sofaGroup.position.set(-0.28, 0.088, 0.22);
  sofaGroup.rotation.y = 0.16;
  sofaGroup.userData.focusPreset = 'sofa' as CoverCameraPresetId;
  pavilionGroup.add(sofaGroup);

  // Brushed brass feet + dark oak plinth deck
  const footGeo = registerGeo(new THREE.CylinderGeometry(0.03, 0.02, 0.12, 16));
  const sofaFootCoords: [number, number][] = [
    [-0.96, 0.3],
    [0.96, 0.3],
    [-0.92, -0.3],
    [0.92, -0.3],
  ];
  for (const [fx, fz] of sofaFootCoords) {
    const foot = new THREE.Mesh(footGeo, brassMat);
    foot.position.set(fx, 0.06, fz);
    foot.castShadow = !isSoftwareGl;
    sofaGroup.add(foot);
  }

  const timberDeckShape = new THREE.Shape();
  timberDeckShape.moveTo(-1.08, -0.36);
  timberDeckShape.lineTo(1.08, -0.36);
  timberDeckShape.quadraticCurveTo(1.18, 0, 1.08, 0.36);
  timberDeckShape.lineTo(-1.08, 0.36);
  timberDeckShape.quadraticCurveTo(-1.18, 0, -1.08, -0.36);

  const timberDeckGeo = registerGeo(
    new THREE.ExtrudeGeometry(timberDeckShape, {
      depth: 0.055,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.02,
      bevelThickness: 0.015,
      curveSegments: 20,
    })
  );
  timberDeckGeo.rotateX(Math.PI / 2);
  const timberDeck = new THREE.Mesh(timberDeckGeo, darkOakMat);
  timberDeck.position.set(0, 0.175, 0);
  timberDeck.castShadow = !isSoftwareGl;
  timberDeck.receiveShadow = true;
  sofaGroup.add(timberDeck);

  // Sculpted upholstered base apron
  const sofaBaseGeo = registerGeo(
    new THREE.ExtrudeGeometry(timberDeckShape, {
      depth: 0.11,
      bevelEnabled: true,
      bevelSegments: 6,
      bevelSize: 0.04,
      bevelThickness: 0.04,
      curveSegments: 24,
    })
  );
  sofaBaseGeo.rotateX(Math.PI / 2);
  const sofaBaseMesh = new THREE.Mesh(sofaBaseGeo, sofaMat);
  sofaBaseMesh.position.set(0, 0.305, 0);
  sofaBaseMesh.castShadow = !isSoftwareGl;
  sofaBaseMesh.receiveShadow = true;
  sofaGroup.add(sofaBaseMesh);

  // 3 Plush seat cushions with tailored brass piping
  const seatXs = [-0.66, 0, 0.66];
  for (let i = 0; i < seatXs.length; i++) {
    const sx = seatXs[i];
    const cShape = new THREE.Shape();
    const hw = 0.31;
    const hd = 0.34;
    const cr = 0.07;
    cShape.moveTo(-hw + cr, -hd);
    cShape.lineTo(hw - cr, -hd);
    cShape.quadraticCurveTo(hw, -hd, hw, -hd + cr);
    cShape.lineTo(hw, hd - cr);
    cShape.quadraticCurveTo(hw, hd, hw - cr, hd);
    cShape.lineTo(-hw + cr, hd);
    cShape.quadraticCurveTo(-hw, hd, -hw, hd - cr);
    cShape.lineTo(-hw, -hd + cr);
    cShape.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);

    const cushGeo = registerGeo(
      new THREE.ExtrudeGeometry(cShape, {
        depth: 0.115,
        bevelEnabled: true,
        bevelSegments: 7,
        bevelSize: 0.04,
        bevelThickness: 0.04,
        curveSegments: 14,
      })
    );
    cushGeo.rotateX(Math.PI / 2);
    const cush = new THREE.Mesh(cushGeo, sofaMat);
    cush.position.set(sx, 0.46, 0.03);
    cush.castShadow = !isSoftwareGl;
    cush.receiveShadow = true;
    sofaGroup.add(cush);

    const seamPts = cShape
      .getSpacedPoints(40)
      .map((pt) => new THREE.Vector3(pt.x * 1.06, 0.488, pt.y * 1.06 + 0.03));
    const seamGeo = registerGeo(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts, true), 48, 0.007, 6, true)
    );
    const seamMesh = new THREE.Mesh(seamGeo, brassMat);
    seamMesh.position.set(sx, 0, 0);
    sofaGroup.add(seamMesh);
  }

  // Sweeping wraparound curved backrest & arms
  const backOuter = [
    new THREE.Vector2(-1.08, 0.22),
    new THREE.Vector2(-1.18, -0.05),
    new THREE.Vector2(-1.02, -0.38),
    new THREE.Vector2(-0.55, -0.5),
    new THREE.Vector2(0, -0.53),
    new THREE.Vector2(0.55, -0.5),
    new THREE.Vector2(1.02, -0.38),
    new THREE.Vector2(1.18, -0.05),
    new THREE.Vector2(1.08, 0.22),
  ];
  const backInner = [
    new THREE.Vector2(0.91, 0.19),
    new THREE.Vector2(0.95, -0.04),
    new THREE.Vector2(0.83, -0.25),
    new THREE.Vector2(0.45, -0.33),
    new THREE.Vector2(0, -0.36),
    new THREE.Vector2(-0.45, -0.33),
    new THREE.Vector2(-0.83, -0.25),
    new THREE.Vector2(-0.95, -0.04),
    new THREE.Vector2(-0.91, 0.19),
  ];
  const oSamples = new THREE.SplineCurve(backOuter).getPoints(44);
  const iSamples = new THREE.SplineCurve(backInner).getPoints(44);
  const backShape = new THREE.Shape();
  backShape.moveTo(oSamples[0].x, oSamples[0].y);
  for (let i = 1; i < oSamples.length; i++) backShape.lineTo(oSamples[i].x, oSamples[i].y);
  backShape.lineTo(iSamples[0].x, iSamples[0].y);
  for (let i = 1; i < iSamples.length; i++) backShape.lineTo(iSamples[i].x, iSamples[i].y);
  backShape.closePath();

  const backGeo = registerGeo(
    new THREE.ExtrudeGeometry(backShape, {
      depth: 0.4,
      bevelEnabled: true,
      bevelSegments: 7,
      steps: 2,
      bevelSize: 0.075,
      bevelThickness: 0.075,
      curveSegments: 22,
    })
  );
  backGeo.rotateX(Math.PI / 2);
  const backMesh = new THREE.Mesh(backGeo, sofaMat);
  backMesh.position.set(0, 0.82, -0.01);
  backMesh.rotation.x = -0.04;
  backMesh.castShadow = !isSoftwareGl;
  backMesh.receiveShadow = true;
  sofaGroup.add(backMesh);

  // Two contrasting throw pillows
  const pillowPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = (i / 18) * Math.PI;
    const rad = Math.sin(t) * 0.125 + 0.02 * Math.sin(t * 2);
    pillowPts.push(new THREE.Vector2(Math.max(0.001, rad), (i / 18 - 0.5) * 0.4));
  }
  const pillowGeo = registerGeo(new THREE.LatheGeometry(pillowPts, 28));
  pillowGeo.scale(1, 1, 0.62);

  const leftPillow = new THREE.Mesh(pillowGeo, cushionMat);
  leftPillow.position.set(-0.74, 0.63, -0.09);
  leftPillow.rotation.set(0.28, 0.44, 0.22);
  leftPillow.castShadow = !isSoftwareGl;
  sofaGroup.add(leftPillow);

  const rightPillow = new THREE.Mesh(pillowGeo, cushionMat);
  rightPillow.position.set(0.74, 0.63, -0.09);
  rightPillow.rotation.set(0.28, -0.44, -0.22);
  rightPillow.castShadow = !isSoftwareGl;
  sofaGroup.add(rightPillow);

  // Draped corner woven throw over right sofa arm
  const throwGeo = new THREE.PlaneGeometry(0.54, 0.96, 22, 34);
  const tAttr = throwGeo.attributes.position as THREE.BufferAttribute;
  const throwBase = new Float32Array(tAttr.array.length);
  for (let i = 0; i < tAttr.count; i++) {
    const u = tAttr.getX(i);
    const v = tAttr.getY(i);
    const normV = (0.48 - v) / 0.96;
    const ax = 1.04 + u * (0.55 + normV * 0.36) + Math.pow(normV, 1.35) * 0.2;
    const ripple = Math.sin(u * 14 + normV * 4.5) * (0.032 + normV * 0.024);
    const ay = 0.85 - normV * 0.78 + Math.sin(normV * Math.PI) * 0.04;
    const az = 0.02 + u * 0.32 + ripple;
    tAttr.setXYZ(i, ax, Math.max(0.05, ay), az);
  }
  throwBase.set(tAttr.array as Float32Array);
  throwGeo.computeVertexNormals();
  disposables.push(throwGeo);
  const throwMesh = new THREE.Mesh(throwGeo, throwMat);
  throwMesh.castShadow = !isSoftwareGl;
  sofaGroup.add(throwMesh);

  // 6. Slender Brushed-Brass Atelier Floor Lamp (Left Curve)
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-1.72, 0.072, -0.58);
  pavilionGroup.add(lampGroup);

  const lampBaseGeo = registerGeo(new THREE.CylinderGeometry(0.18, 0.2, 0.045, 32));
  const lampBase = new THREE.Mesh(lampBaseGeo, brassMat);
  lampBase.position.y = 0.0225;
  lampBase.castShadow = !isSoftwareGl;
  lampGroup.add(lampBase);

  const stemGeo = registerGeo(new THREE.CylinderGeometry(0.016, 0.02, 1.68, 16));
  const stemMesh = new THREE.Mesh(stemGeo, brassMat);
  stemMesh.position.y = 0.86;
  stemMesh.castShadow = !isSoftwareGl;
  lampGroup.add(stemMesh);

  const shadeGeo = registerGeo(new THREE.CylinderGeometry(0.22, 0.29, 0.34, 36, 1, true));
  const shadeMesh = new THREE.Mesh(shadeGeo, lampShadeMat);
  shadeMesh.position.y = 1.76;
  shadeMesh.castShadow = !isSoftwareGl;
  lampGroup.add(shadeMesh);

  const shadeCapGeo = registerGeo(new THREE.RingGeometry(0.04, 0.22, 32));
  shadeCapGeo.rotateX(-Math.PI / 2);
  const shadeCap = new THREE.Mesh(shadeCapGeo, brassMat);
  shadeCap.position.y = 1.93;
  lampGroup.add(shadeCap);

  // 7. Curated Textile Sample Pedestal & Upright Fabric Bolts (Right Foreground)
  const boltsGroup = new THREE.Group();
  boltsGroup.position.set(1.58, 0.072, 0.42);
  boltsGroup.userData.focusPreset = 'sofa' as CoverCameraPresetId;
  pavilionGroup.add(boltsGroup);

  // Fluted travertine & brass display drum
  const drumGeo = registerGeo(new THREE.CylinderGeometry(0.36, 0.38, 0.32, 36));
  const drumMesh = new THREE.Mesh(drumGeo, travertineMat);
  drumMesh.position.y = 0.16;
  drumMesh.castShadow = !isSoftwareGl;
  drumMesh.receiveShadow = true;
  boltsGroup.add(drumMesh);

  const trayRimGeo = registerGeo(new THREE.TorusGeometry(0.35, 0.01, 10, 40));
  trayRimGeo.rotateX(Math.PI / 2);
  const trayRim = new THREE.Mesh(trayRimGeo, brassMat);
  trayRim.position.y = 0.325;
  boltsGroup.add(trayRim);

  const addFabricBolt = (
    bx: number,
    bz: number,
    radius: number,
    height: number,
    mat: THREE.Material,
    tiltZ: number
  ) => {
    const rollGeo = registerGeo(new THREE.CylinderGeometry(radius, radius, height, 28));
    const roll = new THREE.Mesh(rollGeo, mat);
    roll.position.set(bx, 0.32 + height / 2, bz);
    roll.rotation.z = tiltZ;
    roll.castShadow = !isSoftwareGl;
    roll.receiveShadow = true;
    boltsGroup.add(roll);

    const coreGeo = registerGeo(new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, height + 0.03, 16));
    const core = new THREE.Mesh(coreGeo, brassMat);
    core.position.set(bx, 0.32 + height / 2, bz);
    core.rotation.z = tiltZ;
    boltsGroup.add(core);
  };

  addFabricBolt(-0.14, -0.08, 0.085, 0.64, sofaMat, 0.05);
  addFabricBolt(0.11, -0.1, 0.078, 0.76, drapeMat, -0.04);
  addFabricBolt(0.02, 0.13, 0.072, 0.52, cushionMat, 0.02);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Click raycasting on 3D pieces to smoothly inspect them
  const raycaster = new THREE.Raycaster();
  const pointerDownPos = new THREE.Vector2();
  const rayPointer = new THREE.Vector2();
  const clickableRoots: THREE.Object3D[] = [sofaGroup, draperyGroup, archWallGroup, boltsGroup];

  const onCanvasPointerDown = (e: PointerEvent) => {
    pointerDownPos.set(e.clientX, e.clientY);
  };

  const onCanvasPointerUp = (e: PointerEvent) => {
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moved > 6) return;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    rayPointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    rayPointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(rayPointer, camera);
    const hits = raycaster.intersectObjects(clickableRoots, true);
    if (!hits.length) return;
    let obj: THREE.Object3D | null = hits[0].object;
    while (obj && !obj.userData.focusPreset) {
      obj = obj.parent;
    }
    if (obj?.userData.focusPreset) {
      const preset = obj.userData.focusPreset as CoverCameraPresetId;
      applyCameraPreset(preset);
      options.onFocusPiece?.(preset);
    }
  };

  renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
  renderer.domElement.addEventListener('pointerup', onCanvasPointerUp);

  // Camera & Animation Loop State (Zero GC in tick)
  const targetCamPos = initialFrame.pos.clone();
  const targetLookAt = initialFrame.target.clone();
  let cameraTransitionActive = false;
  let userDragging = false;
  let settleFrames = 36;
  let clothPhase = 0;
  let frameId = 0;
  let renderBusy = false;
  let renderDirty = false;
  let disposed = false;

  const targetLampIntensity = { value: lightingMode === 'evening' ? 3.8 : 0.45 };
  const targetShadeEmissive = { value: lightingMode === 'evening' ? 1.15 : 0.14 };
  const targetKeyIntensity = { value: lightingMode === 'evening' ? 1.35 : 2.35 };
  const targetExposure = { value: lightingMode === 'evening' ? 0.98 : 1.08 };

  const clock = new THREE.Clock();

  function applyCameraPreset(preset: CoverCameraPresetId) {
    activePreset = preset;
    const mobile = container.clientWidth < 960;
    const frame = getCameraTargetForPreset(preset, mobile);
    targetCamPos.copy(frame.pos);
    targetLookAt.copy(frame.target);
    cameraTransitionActive = true;
    settleFrames = 75;
    requestRender();
  }

  const onControlsStart = () => {
    userDragging = true;
    cameraTransitionActive = false;
    controls.autoRotate = false;
    settleFrames = 60;
    requestRender();
  };

  const onControlsEnd = () => {
    userDragging = false;
    settleFrames = 60;
    requestRender();
  };

  const onControlsChange = () => {
    requestRender();
  };

  controls.addEventListener('start', onControlsStart);
  controls.addEventListener('end', onControlsEnd);
  controls.addEventListener('change', onControlsChange);

  const resizeObserver = new ResizeObserver(() => {
    if (disposed) return;
    const w = Math.max(container.clientWidth, 300);
    const h = Math.max(container.clientHeight, 320);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (!userDragging) {
      const frame = getCameraTargetForPreset(activePreset, w < 960);
      targetCamPos.copy(frame.pos);
      targetLookAt.copy(frame.target);
      cameraTransitionActive = true;
      settleFrames = 45;
    }
    requestRender();
  });
  resizeObserver.observe(container);

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function updateScene(dt: number) {
    const safeDt = Math.min(dt, 0.05);
    const colorBlend = 1 - Math.exp(-5.0 * safeDt);

    sofaMat.color.lerp(targetSofaCol, colorBlend);
    drapeMat.color.lerp(targetDrapeCol, colorBlend);
    sheerMat.color.lerp(targetSheerCol, colorBlend);
    cushionMat.color.lerp(targetCushionCol, colorBlend);
    throwMat.color.lerp(targetThrowCol, colorBlend);
    sofaMat.sheenColor.lerp(targetSheenCol, colorBlend);
    drapeMat.sheenColor.lerp(targetSheenCol, colorBlend);
    cushionMat.sheenColor.lerp(targetSheenCol, colorBlend);

    currentBgCol.lerp(bgTargetCol, colorBlend);
    fog.color.copy(currentBgCol);
    lampGlowLight.intensity = THREE.MathUtils.damp(
      lampGlowLight.intensity,
      targetLampIntensity.value,
      4.5,
      safeDt
    );
    lampShadeMat.emissiveIntensity = THREE.MathUtils.damp(
      lampShadeMat.emissiveIntensity,
      targetShadeEmissive.value,
      4.5,
      safeDt
    );
    keyLight.intensity = THREE.MathUtils.damp(
      keyLight.intensity,
      targetKeyIntensity.value,
      4.5,
      safeDt
    );
    renderer.toneMappingExposure = THREE.MathUtils.damp(
      renderer.toneMappingExposure,
      targetExposure.value,
      4.5,
      safeDt
    );

    // Smooth curtain draw open/closed
    const desiredCurtain = curtainsDrawn ? 1 : 0;
    if (Math.abs(curtainDrawFactor - desiredCurtain) > 0.001) {
      curtainDrawFactor = THREE.MathUtils.damp(curtainDrawFactor, desiredCurtain, 5.2, safeDt);
      applyCurtainFactor(curtainDrawFactor);
    }

    // Damped preset camera glide (never fights user drag)
    if (cameraTransitionActive && !userDragging) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamPos.x, 4.8, safeDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamPos.y, 4.8, safeDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamPos.z, 4.8, safeDt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, targetLookAt.x, 5.2, safeDt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, targetLookAt.y, 5.2, safeDt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, targetLookAt.z, 5.2, safeDt);

      if (
        camera.position.distanceTo(targetCamPos) < 0.015 &&
        controls.target.distanceTo(targetLookAt) < 0.015
      ) {
        cameraTransitionActive = false;
      }
    }

    // Subtle organic sheer & throw breeze motion
    if (!reducedMotion) {
      clothPhase += safeDt * 1.15;

      const sArr = (sheerMesh.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < sArr.length; i += 3) {
        const bx = sheerBase[i];
        const by = sheerBase[i + 1];
        const bz = sheerBase[i + 2];
        const weight = THREE.MathUtils.clamp((2.35 - by) * 0.48, 0, 1);
        sArr[i + 2] = bz + Math.sin(clothPhase + bx * 3.1 + by * 1.8) * 0.018 * weight;
      }
      sheerMesh.geometry.attributes.position.needsUpdate = true;

      const tArr = (throwMesh.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < tArr.length; i += 3) {
        const bx = throwBase[i];
        const by = throwBase[i + 1];
        const bz = throwBase[i + 2];
        const weight = THREE.MathUtils.clamp((0.88 - by) * 0.9, 0, 1);
        tArr[i + 2] = bz + Math.sin(clothPhase * 0.9 + bx * 4.2 + by * 2.5) * 0.009 * weight;
      }
      throwMesh.geometry.attributes.position.needsUpdate = true;
    }

    controls.update();
  }

  function requestRender() {
    if (disposed) return;
    if (renderBusy) {
      renderDirty = true;
      return;
    }
    renderBusy = true;
    frameId = requestAnimationFrame(() => {
      if (disposed) return;
      renderDirty = false;
      const dt = clock.getDelta();
      updateScene(dt);
      renderer.render(scene, camera);

      const done = () => {
        renderBusy = false;
        const activeLoop =
          (!reducedMotion && !isSoftwareGl) ||
          cameraTransitionActive ||
          userDragging ||
          settleFrames > 0 ||
          Math.abs(curtainDrawFactor - (curtainsDrawn ? 1 : 0)) > 0.002;
        if (settleFrames > 0) settleFrames -= 1;
        if (renderDirty || activeLoop) {
          requestRender();
        }
      };

      if (isSoftwareGl) {
        afterDraw(done);
      } else {
        done();
      }
    });
  }

  settleFrames = 40;
  requestRender();

  return {
    setPalette(id: CoverPaletteId) {
      const next = COVER_PALETTES.find((p) => p.id === id) ?? COVER_PALETTES[0];
      targetSofaCol.set(next.sofaHex);
      targetDrapeCol.set(next.drapeHex);
      targetSheerCol.set(next.sheerHex);
      targetCushionCol.set(next.cushionHex);
      targetThrowCol.set(next.throwHex);
      targetSheenCol.set(next.sheenHex);

      const maps = weaveCache[next.weaveType];
      sofaMat.map = maps.albedo;
      sofaMat.normalMap = maps.normal;
      sofaMat.roughnessMap = maps.roughness;
      sofaMat.sheen = next.weaveType === 'velvet' ? 0.95 : 0.62;
      sofaMat.sheenRoughness = next.weaveType === 'velvet' ? 0.36 : 0.58;
      sofaMat.needsUpdate = true;

      settleFrames = 55;
      requestRender();
    },

    setCameraPreset(preset: CoverCameraPresetId) {
      applyCameraPreset(preset);
    },

    setCurtainsDrawn(drawn: boolean) {
      curtainsDrawn = drawn;
      settleFrames = 65;
      requestRender();
    },

    setLightingMode(mode: CoverLightingMode) {
      lightingMode = mode;
      bgTargetCol.setHex(mode === 'evening' ? eveningBgHex : morningBgHex);
      targetLampIntensity.value = mode === 'evening' ? 4.1 : 0.45;
      targetShadeEmissive.value = mode === 'evening' ? 1.25 : 0.14;
      targetKeyIntensity.value = mode === 'evening' ? 1.3 : 2.35;
      targetExposure.value = mode === 'evening' ? 0.98 : 1.08;
      settleFrames = 55;
      requestRender();
    },

    setReducedMotion(reduced: boolean) {
      reducedMotion = reduced;
      controls.autoRotate = !reducedMotion && !isSoftwareGl;
      settleFrames = 24;
      requestRender();
    },

    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      renderer.domElement.removeEventListener('pointerup', onCanvasPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('end', onControlsEnd);
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();

      for (const geo of disposables) geo.dispose();

      Object.values(weaveCache).forEach((bundle) => {
        bundle.albedo.dispose();
        bundle.normal.dispose();
        bundle.roughness.dispose();
      });

      shadowTex.dispose();
      shadowMat.dispose();
      groundMat.dispose();
      travertineMat.dispose();
      plasterArchMat.dispose();
      rugMat.dispose();
      brassMat.dispose();
      darkOakMat.dispose();
      sofaMat.dispose();
      drapeMat.dispose();
      sheerMat.dispose();
      cushionMat.dispose();
      throwMat.dispose();
      lampShadeMat.dispose();
      envRT.dispose();

      if (softboxLight) scene.remove(softboxLight);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
