import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

export type HeroFurniturePieceId =
  | 'sofa'
  | 'curtains'
  | 'chair'
  | 'accent'
  | 'bolts';

export type HeroFabricSwatchId =
  | 'boucle'
  | 'linen'
  | 'velvet'
  | 'suede'
  | 'chenille'
  | 'jacquard';

export interface HeroFurnitureOption {
  id: HeroFurniturePieceId;
  label: string;
  caption: string;
}

export const HERO_FURNITURE_OPTIONS: HeroFurnitureOption[] = [
  {
    id: 'sofa',
    label: 'Modular Sofa',
    caption: 'Curved 3-seater plinth & bolster study',
  },
  {
    id: 'curtains',
    label: 'Curtains & Sheers',
    caption: 'Full-length pleated drape & sheer veil',
  },
  {
    id: 'chair',
    label: 'Lounge Chair',
    caption: 'Crescent swivel shell & draped cloth',
  },
  {
    id: 'accent',
    label: 'Accent Wingback',
    caption: 'Tailored piping & smoked timber legs',
  },
  {
    id: 'bolts',
    label: 'Cushions & Bolts',
    caption: 'Upright 140 cm textile rolls & cushions',
  },
];

export type HeroColorComboId =
  | 'ivory-espresso'
  | 'sandstone-taupe'
  | 'charcoal-champagne'
  | 'sage-oat'
  | 'terracotta-cream'
  | 'midnight-camel'
  | 'burgundy-blush'
  | 'moss-amber'
  | 'slate-chalk'
  | 'obsidian-bone';

export interface HeroColorCombination {
  id: HeroColorComboId;
  label: string;
  primaryHex: string;
  cushionHex: string;
  drapeHex: string;
  pipingHex: string;
  sheenHex: string;
  materialFilter: HeroFabricSwatchId;
}

export const HERO_COLOR_COMBINATIONS: HeroColorCombination[] = [
  {
    id: 'ivory-espresso',
    label: 'Ivory & Espresso',
    primaryHex: '#ECE8DF',
    cushionHex: '#5C3E2B',
    drapeHex: '#E5DFD3',
    pipingHex: '#A7957E',
    sheenHex: '#FAF7F0',
    materialFilter: 'boucle',
  },
  {
    id: 'sandstone-taupe',
    label: 'Sandstone & Taupe',
    primaryHex: '#D5CCB9',
    cushionHex: '#8E7E6B',
    drapeHex: '#F3EFE7',
    pipingHex: '#7A6D5C',
    sheenHex: '#EDE6D8',
    materialFilter: 'linen',
  },
  {
    id: 'charcoal-champagne',
    label: 'Charcoal & Champagne',
    primaryHex: '#282725',
    cushionHex: '#DFD4C2',
    drapeHex: '#ECE8DF',
    pipingHex: '#A7957E',
    sheenHex: '#948B7C',
    materialFilter: 'velvet',
  },
  {
    id: 'sage-oat',
    label: 'Sage Olive & Oat',
    primaryHex: '#4E5D4B',
    cushionHex: '#DDD5C4',
    drapeHex: '#CFC7B7',
    pipingHex: '#8D8472',
    sheenHex: '#A6B59F',
    materialFilter: 'velvet',
  },
  {
    id: 'terracotta-cream',
    label: 'Terracotta & Cream',
    primaryHex: '#9C543A',
    cushionHex: '#F1ECE1',
    drapeHex: '#E6DEC8',
    pipingHex: '#6E3B28',
    sheenHex: '#D4987E',
    materialFilter: 'suede',
  },
  {
    id: 'midnight-camel',
    label: 'Midnight & Camel',
    primaryHex: '#212D3E',
    cushionHex: '#B88D5E',
    drapeHex: '#EDEBE6',
    pipingHex: '#9E794E',
    sheenHex: '#7C8FA6',
    materialFilter: 'chenille',
  },
  {
    id: 'burgundy-blush',
    label: 'Burgundy & Blush',
    primaryHex: '#5B252C',
    cushionHex: '#DFD2C8',
    drapeHex: '#EAE4DC',
    pipingHex: '#A7957E',
    sheenHex: '#AD6B73',
    materialFilter: 'velvet',
  },
  {
    id: 'moss-amber',
    label: 'Forest & Amber',
    primaryHex: '#263C30',
    cushionHex: '#B57F49',
    drapeHex: '#EAE5DA',
    pipingHex: '#8E6236',
    sheenHex: '#7B9986',
    materialFilter: 'velvet',
  },
  {
    id: 'slate-chalk',
    label: 'Slate Blue & Chalk',
    primaryHex: '#4C5E6C',
    cushionHex: '#F2EFE9',
    drapeHex: '#E4E7E8',
    pipingHex: '#33404A',
    sheenHex: '#A9BAC7',
    materialFilter: 'linen',
  },
  {
    id: 'obsidian-bone',
    label: 'Obsidian & Bone',
    primaryHex: '#181817',
    cushionHex: '#F5F3EE',
    drapeHex: '#DCDAD4',
    pipingHex: '#9A968E',
    sheenHex: '#75736E',
    materialFilter: 'jacquard',
  },
];

export interface HeroFabricPreset {
  id: HeroFabricSwatchId;
  label: string;
  spec: string;
  colorHex: string;
  secondaryHex: string;
  roughness: number;
  sheen: number;
  sheenRoughness: number;
  sheenHex: string;
  normalScale: number;
  repeat: number;
  swatchColor: string;
}

export const HERO_FABRIC_PRESETS: HeroFabricPreset[] = [
  {
    id: 'boucle',
    label: 'Bouclé',
    spec: '620 GSM · Looped Wool-Flax',
    colorHex: '#ECE8DF',
    secondaryHex: '#DCD6C9',
    roughness: 0.92,
    sheen: 0.58,
    sheenRoughness: 0.65,
    sheenHex: '#FAF7F0',
    normalScale: 1.35,
    repeat: 5.5,
    swatchColor: '#EAE5DB',
  },
  {
    id: 'linen',
    label: 'Linen',
    spec: '480 GSM · Stonewashed Slub',
    colorHex: '#D5CCB9',
    secondaryHex: '#BFB49E',
    roughness: 0.88,
    sheen: 0.36,
    sheenRoughness: 0.72,
    sheenHex: '#EDE6D8',
    normalScale: 1.1,
    repeat: 6.5,
    swatchColor: '#CFC5B1',
  },
  {
    id: 'velvet',
    label: 'Velvet',
    spec: '540 GSM · Matte Cut-Pile',
    colorHex: '#2A2927',
    secondaryHex: '#1C1B1A',
    roughness: 0.72,
    sheen: 1.0,
    sheenRoughness: 0.36,
    sheenHex: '#948B7C',
    normalScale: 0.55,
    repeat: 7.0,
    swatchColor: '#2A2927',
  },
  {
    id: 'suede',
    label: 'Suede',
    spec: '510 GSM · Brushed Micro-Nap',
    colorHex: '#6E4A35',
    secondaryHex: '#4E3323',
    roughness: 0.78,
    sheen: 0.86,
    sheenRoughness: 0.48,
    sheenHex: '#B5896B',
    normalScale: 0.65,
    repeat: 7.5,
    swatchColor: '#6E4A35',
  },
  {
    id: 'chenille',
    label: 'Chenille',
    spec: '580 GSM · Plush Tufted Rib',
    colorHex: '#4A4D49',
    secondaryHex: '#353834',
    roughness: 0.85,
    sheen: 0.78,
    sheenRoughness: 0.55,
    sheenHex: '#A6A9A2',
    normalScale: 1.18,
    repeat: 6.2,
    swatchColor: '#4A4D49',
  },
  {
    id: 'jacquard',
    label: 'Jacquard',
    spec: '510 GSM · Architectural Loom',
    colorHex: '#C7C1B5',
    secondaryHex: '#9E978A',
    roughness: 0.82,
    sheen: 0.5,
    sheenRoughness: 0.52,
    sheenHex: '#F3EFE7',
    normalScale: 1.25,
    repeat: 4.5,
    swatchColor: '#BEB7AA',
  },
];

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function isWebGLAvailable(): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    const ctx = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!ctx) return false;
    ctx.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

interface ProceduralMapBundle {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
}

function createProceduralFabricMaps(
  preset: HeroFabricPreset,
  maxAnisotropy: number
): ProceduralMapBundle {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  const heightCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = albedoCanvas.height = size;
  heightCanvas.width = heightCanvas.height = size;
  roughCanvas.width = roughCanvas.height = size;

  const aCtx = albedoCanvas.getContext('2d')!;
  const hCtx = heightCanvas.getContext('2d')!;
  const rCtx = roughCanvas.getContext('2d')!;

  const aImg = aCtx.createImageData(size, size);
  const hData = new Float32Array(size * size);
  const rImg = rCtx.createImageData(size, size);

  const hash = (x: number, y: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const pIdx = idx * 4;
      const u = x / size;
      const v = y / size;

      let height = 0.5;
      let shadeMix = 0.2;
      let roughVal = preset.roughness;

      if (preset.id === 'boucle') {
        const knotA = Math.sin(u * Math.PI * 36 + Math.sin(v * Math.PI * 18) * 1.6);
        const knotB = Math.cos(v * Math.PI * 36 + Math.cos(u * Math.PI * 20) * 1.5);
        const micro = hash(x, y);
        height = 0.5 + 0.24 * knotA * knotB + (micro - 0.5) * 0.22;
        shadeMix = THREE.MathUtils.clamp(0.32 + height * 0.45, 0, 1);
        roughVal = THREE.MathUtils.clamp(preset.roughness - height * 0.08, 0.72, 1.0);
      } else if (preset.id === 'linen') {
        const warp = Math.sin(u * Math.PI * 64);
        const weft = Math.sin(v * Math.PI * 64);
        const slub =
          Math.sin(v * Math.PI * 12) * 0.25 + (hash(Math.floor(x / 3), y) - 0.5) * 0.35;
        const checker = (x + y) % 4 < 2 ? 0.14 : -0.14;
        height = 0.5 + 0.18 * warp + 0.18 * weft + slub * 0.25 + checker;
        shadeMix = THREE.MathUtils.clamp(0.28 + slub * 0.4 + checker * 0.5, 0, 1);
        roughVal = THREE.MathUtils.clamp(preset.roughness + slub * 0.06, 0.75, 0.98);
      } else if (preset.id === 'velvet') {
        const nap = Math.sin(u * Math.PI * 14 + v * Math.PI * 8) * 0.08;
        const micro = (hash(x, y) - 0.5) * 0.14;
        height = 0.5 + nap + micro;
        shadeMix = THREE.MathUtils.clamp(0.3 + nap + micro * 0.4, 0, 1);
        roughVal = THREE.MathUtils.clamp(preset.roughness + nap * 0.18 + micro * 0.1, 0.55, 0.92);
      } else if (preset.id === 'suede') {
        const brushed =
          Math.sin(u * Math.PI * 22 - v * Math.PI * 14) * 0.12 +
          (hash(Math.floor(x / 2), y) - 0.5) * 0.18;
        height = 0.5 + brushed;
        shadeMix = THREE.MathUtils.clamp(0.36 + brushed * 0.85, 0, 1);
        roughVal = THREE.MathUtils.clamp(preset.roughness + brushed * 0.16, 0.62, 0.94);
      } else if (preset.id === 'chenille') {
        const rib = Math.sin(u * Math.PI * 44) * 0.2;
        const fuzzyWeft = Math.sin(v * Math.PI * 28 + Math.sin(u * Math.PI * 16)) * 0.14;
        const grain = (hash(x, y) - 0.5) * 0.22;
        height = 0.5 + rib + fuzzyWeft + grain;
        shadeMix = THREE.MathUtils.clamp(0.34 + rib * 0.6 + fuzzyWeft * 0.5, 0, 1);
        roughVal = THREE.MathUtils.clamp(preset.roughness - rib * 0.12, 0.72, 0.98);
      } else {
        const d1 = Math.abs(((u * 8 + v * 8) % 1) - 0.5) * 2;
        const d2 = Math.abs(((u * 8 - v * 8 + 8) % 1) - 0.5) * 2;
        const trellis = d1 < 0.22 || d2 < 0.22 ? 1 : 0;
        const fineThread = Math.sin(u * Math.PI * 72) * Math.sin(v * Math.PI * 72) * 0.12;
        height = 0.35 + trellis * 0.38 + fineThread;
        shadeMix = trellis ? 0.68 : 0.22;
        roughVal = trellis ? 0.68 : 0.88;
      }

      hData[idx] = THREE.MathUtils.clamp(height, 0, 1);

      // Neutral weave luminance (0.76..1.0) so material.color smoothly tints any color combination at 60fps
      const lum = THREE.MathUtils.lerp(preset.id === 'velvet' ? 0.84 : 0.74, 1.0, shadeMix);
      const lumByte = Math.round(lum * 255);

      aImg.data[pIdx] = lumByte;
      aImg.data[pIdx + 1] = lumByte;
      aImg.data[pIdx + 2] = lumByte;
      aImg.data[pIdx + 3] = 255;

      const roughByte = Math.round(roughVal * 255);
      rImg.data[pIdx] = roughByte;
      rImg.data[pIdx + 1] = roughByte;
      rImg.data[pIdx + 2] = roughByte;
      rImg.data[pIdx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const nImg = hCtx.createImageData(size, size);
  const strength = 2.6;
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
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;

      const pIdx = (y * size + x) * 4;
      nImg.data[pIdx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      nImg.data[pIdx + 3] = 255;
    }
  }
  hCtx.putImageData(nImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(preset.repeat, preset.repeat);
  albedo.anisotropy = maxAnisotropy;
  albedo.needsUpdate = true;

  const normal = new THREE.CanvasTexture(heightCanvas);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(preset.repeat, preset.repeat);
  normal.anisotropy = maxAnisotropy;
  normal.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(preset.repeat, preset.repeat);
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
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0, 'rgba(17, 17, 17, 0.55)');
  grad.addColorStop(0.55, 'rgba(17, 17, 17, 0.18)');
  grad.addColorStop(1, 'rgba(17, 17, 17, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

interface PieceMaterials {
  upholsteryMat: THREE.MeshPhysicalMaterial;
  cushionMat: THREE.MeshPhysicalMaterial;
  drapeMat: THREE.MeshPhysicalMaterial;
  pipingMat: THREE.MeshStandardMaterial;
  plinthMat: THREE.MeshStandardMaterial;
  bronzeMat: THREE.MeshPhysicalMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  castShadow: boolean;
}

interface BuiltPieceResult {
  group: THREE.Group;
  drapeMesh: THREE.Mesh;
  drapeBasePositions: Float32Array;
  disposables: THREE.BufferGeometry[];
}

function makeGeoRegister(disposables: THREE.BufferGeometry[]) {
  return <T extends THREE.BufferGeometry>(geo: T): T => {
    geo.computeVertexNormals();
    if (
      geo.index &&
      geo.attributes.uv &&
      geo.attributes.normal &&
      typeof geo.computeTangents === 'function'
    ) {
      geo.computeTangents();
    }
    disposables.push(geo);
    return geo;
  };
}

function buildModularSofaGroup(mats: PieceMaterials): BuiltPieceResult {
  const group = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  const registerGeo = makeGeoRegister(disposables);

  // 1. Wide elliptical gallery contact shadow
  const shadowGeo = new THREE.PlaneGeometry(4.3, 2.7);
  shadowGeo.rotateX(-Math.PI / 2);
  disposables.push(shadowGeo);
  const shadowPlane = new THREE.Mesh(shadowGeo, mats.shadowMat);
  shadowPlane.position.y = 0.002;
  group.add(shadowPlane);

  // 2. Stepped oval stone plinth scaled to frame a 3-seater sofa
  const plinthPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.0, 0),
    new THREE.Vector2(1.0, 0.048),
    new THREE.Vector2(0.95, 0.068),
    new THREE.Vector2(0, 0.068),
  ];
  const plinthGeo = registerGeo(new THREE.LatheGeometry(plinthPoints, 64));
  plinthGeo.scale(1.62, 1, 0.92);
  const plinthMesh = new THREE.Mesh(plinthGeo, mats.plinthMat);
  plinthMesh.receiveShadow = true;
  plinthMesh.castShadow = mats.castShadow;
  group.add(plinthMesh);

  // 3. Recessed brushed smoked-bronze architectural feet
  const footGeo = registerGeo(new THREE.CylinderGeometry(0.036, 0.024, 0.13, 18));
  const footPositions: [number, number][] = [
    [-1.08, 0.34],
    [1.08, 0.34],
    [-1.02, -0.32],
    [1.02, -0.32],
    [0, -0.36],
  ];
  for (const [fx, fz] of footPositions) {
    const foot = new THREE.Mesh(footGeo, mats.bronzeMat);
    foot.position.set(fx, 0.13, fz);
    foot.castShadow = mats.castShadow;
    group.add(foot);
  }

  // 4. Lower curved upholstered base platform
  const baseShape = new THREE.Shape();
  baseShape.moveTo(-1.18, -0.36);
  baseShape.bezierCurveTo(-1.32, 0.02, -1.26, 0.42, -0.92, 0.48);
  baseShape.bezierCurveTo(-0.32, 0.56, 0.32, 0.56, 0.92, 0.48);
  baseShape.bezierCurveTo(1.26, 0.42, 1.32, 0.02, 1.18, -0.36);
  baseShape.bezierCurveTo(0.62, -0.52, -0.62, -0.52, -1.18, -0.36);

  const deckGeo = registerGeo(
    new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelSegments: 8,
      steps: 2,
      bevelSize: 0.06,
      bevelThickness: 0.06,
      curveSegments: 32,
    })
  );
  deckGeo.rotateX(Math.PI / 2);
  const deckMesh = new THREE.Mesh(deckGeo, mats.upholsteryMat);
  deckMesh.position.set(0, 0.33, 0.04);
  deckMesh.castShadow = mats.castShadow;
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // 5. Three plush beveled modular seat cushions
  const cushionPositions = [-0.72, 0, 0.72];
  for (let idx = 0; idx < cushionPositions.length; idx++) {
    const cx = cushionPositions[idx];
    const cShape = new THREE.Shape();
    const hw = 0.335;
    const hd = 0.375;
    const r = 0.08;
    cShape.moveTo(-hw + r, -hd);
    cShape.lineTo(hw - r, -hd);
    cShape.quadraticCurveTo(hw, -hd, hw, -hd + r);
    cShape.lineTo(hw, hd - r);
    cShape.quadraticCurveTo(hw, hd, hw - r, hd);
    cShape.lineTo(-hw + r, hd);
    cShape.quadraticCurveTo(-hw, hd, -hw, hd - r);
    cShape.lineTo(-hw, -hd + r);
    cShape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

    const cushGeo = registerGeo(
      new THREE.ExtrudeGeometry(cShape, {
        depth: 0.13,
        bevelEnabled: true,
        bevelSegments: 8,
        steps: 2,
        bevelSize: 0.045,
        bevelThickness: 0.045,
        curveSegments: 16,
      })
    );
    cushGeo.rotateX(Math.PI / 2);
    const cushMesh = new THREE.Mesh(cushGeo, mats.upholsteryMat);
    const arcZ = idx === 1 ? 0.08 : 0.04;
    const yaw = idx === 0 ? 0.05 : idx === 2 ? -0.05 : 0;
    cushMesh.position.set(cx, 0.505, arcZ);
    cushMesh.rotation.y = yaw;
    cushMesh.castShadow = mats.castShadow;
    cushMesh.receiveShadow = true;
    group.add(cushMesh);

    // Tailored piping seam on seat crown
    const pPts = cShape
      .getSpacedPoints(48)
      .map((pt) => new THREE.Vector3(pt.x * 1.07, 0.535, pt.y * 1.07));
    const pCurve = new THREE.CatmullRomCurve3(pPts, true);
    const pGeo = registerGeo(new THREE.TubeGeometry(pCurve, 56, 0.009, 8, true));
    const pMesh = new THREE.Mesh(pGeo, mats.pipingMat);
    pMesh.position.set(cx, 0, arcZ);
    pMesh.rotation.y = yaw;
    group.add(pMesh);
  }

  // 6. Seamless sweeping wraparound backrest & curved armrests
  const backOuterPts = [
    new THREE.Vector2(-1.2, 0.24),
    new THREE.Vector2(-1.32, -0.06),
    new THREE.Vector2(-1.14, -0.44),
    new THREE.Vector2(-0.62, -0.58),
    new THREE.Vector2(0.0, -0.62),
    new THREE.Vector2(0.62, -0.58),
    new THREE.Vector2(1.14, -0.44),
    new THREE.Vector2(1.32, -0.06),
    new THREE.Vector2(1.2, 0.24),
  ];
  const backInnerPts = [
    new THREE.Vector2(1.01, 0.21),
    new THREE.Vector2(1.06, -0.04),
    new THREE.Vector2(0.92, -0.27),
    new THREE.Vector2(0.5, -0.37),
    new THREE.Vector2(0.0, -0.4),
    new THREE.Vector2(-0.5, -0.37),
    new THREE.Vector2(-0.92, -0.27),
    new THREE.Vector2(-1.06, -0.04),
    new THREE.Vector2(-1.01, 0.21),
  ];
  const oSamples = new THREE.SplineCurve(backOuterPts).getPoints(48);
  const iSamples = new THREE.SplineCurve(backInnerPts).getPoints(48);

  const backShape = new THREE.Shape();
  backShape.moveTo(oSamples[0].x, oSamples[0].y);
  for (let i = 1; i < oSamples.length; i++) backShape.lineTo(oSamples[i].x, oSamples[i].y);
  backShape.lineTo(iSamples[0].x, iSamples[0].y);
  for (let i = 1; i < iSamples.length; i++) backShape.lineTo(iSamples[i].x, iSamples[i].y);
  backShape.closePath();

  const backGeo = registerGeo(
    new THREE.ExtrudeGeometry(backShape, {
      depth: 0.44,
      bevelEnabled: true,
      bevelSegments: 8,
      steps: 3,
      bevelSize: 0.085,
      bevelThickness: 0.08,
      curveSegments: 24,
    })
  );
  backGeo.rotateX(Math.PI / 2);
  const backMesh = new THREE.Mesh(backGeo, mats.upholsteryMat);
  backMesh.position.set(0, 0.89, -0.02);
  backMesh.rotation.x = -0.05;
  backMesh.castShadow = mats.castShadow;
  backMesh.receiveShadow = true;
  group.add(backMesh);

  // 7. Two contrasting corner bolster throw pillows
  const bolsterPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = (i / 20) * Math.PI;
    const rad = Math.sin(t) * 0.135 + 0.022 * Math.sin(t * 2);
    bolsterPts.push(new THREE.Vector2(Math.max(0.001, rad), (i / 20 - 0.5) * 0.44));
  }
  const bolsterGeo = registerGeo(new THREE.LatheGeometry(bolsterPts, 32));
  bolsterGeo.scale(1.0, 1.0, 0.65);

  const leftPillow = new THREE.Mesh(bolsterGeo, mats.cushionMat);
  leftPillow.position.set(-0.84, 0.69, -0.11);
  leftPillow.rotation.set(0.28, 0.46, 0.2);
  leftPillow.castShadow = mats.castShadow;
  leftPillow.receiveShadow = true;
  group.add(leftPillow);

  const rightPillow = new THREE.Mesh(bolsterGeo, mats.cushionMat);
  rightPillow.position.set(0.84, 0.69, -0.11);
  rightPillow.rotation.set(0.28, -0.46, -0.2);
  rightPillow.castShadow = mats.castShadow;
  rightPillow.receiveShadow = true;
  group.add(rightPillow);

  // 8. Flowing draped throw textile cascading beside right sofa arm
  const drapeGeo = new THREE.PlaneGeometry(0.62, 1.12, 26, 40);
  const posAttr = drapeGeo.attributes.position as THREE.BufferAttribute;
  const drapeBasePositions = new Float32Array(posAttr.array.length);

  for (let i = 0; i < posAttr.count; i++) {
    const u = posAttr.getX(i);
    const v = posAttr.getY(i);
    const normV = (0.56 - v) / 1.12;
    const archX = 1.16 + u * (0.58 + normV * 0.42) + Math.pow(normV, 1.35) * 0.24;
    const ripple = Math.sin(u * 14.0 + normV * 4.5) * (0.04 + normV * 0.032);
    const heightY = 0.92 - normV * 0.85 + Math.sin(normV * Math.PI) * 0.05;
    const sweepZ = 0.02 + u * 0.36 + ripple + Math.cos(normV * 3.0) * 0.06;
    posAttr.setXYZ(i, archX, Math.max(0.072, heightY), sweepZ);
  }
  drapeBasePositions.set(posAttr.array as Float32Array);
  drapeGeo.computeVertexNormals();
  disposables.push(drapeGeo);

  const drapeMesh = new THREE.Mesh(drapeGeo, mats.drapeMat);
  drapeMesh.castShadow = mats.castShadow;
  drapeMesh.receiveShadow = true;
  group.add(drapeMesh);

  return { group, drapeMesh, drapeBasePositions, disposables };
}

function buildSculpturalChairGroup(mats: PieceMaterials): BuiltPieceResult {
  const group = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  const registerGeo = makeGeoRegister(disposables);

  const shadowGeo = new THREE.PlaneGeometry(3.2, 3.2);
  shadowGeo.rotateX(-Math.PI / 2);
  disposables.push(shadowGeo);
  const shadowPlane = new THREE.Mesh(shadowGeo, mats.shadowMat);
  shadowPlane.position.y = 0.002;
  group.add(shadowPlane);

  const plinthPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.02, 0),
    new THREE.Vector2(1.02, 0.055),
    new THREE.Vector2(0.98, 0.075),
    new THREE.Vector2(0.62, 0.075),
    new THREE.Vector2(0.58, 0.115),
    new THREE.Vector2(0, 0.115),
  ];
  const plinthGeo = registerGeo(new THREE.LatheGeometry(plinthPoints, 64));
  const plinthMesh = new THREE.Mesh(plinthGeo, mats.plinthMat);
  plinthMesh.receiveShadow = true;
  plinthMesh.castShadow = mats.castShadow;
  group.add(plinthMesh);

  const ringPoints = [
    new THREE.Vector2(0.46, 0.115),
    new THREE.Vector2(0.54, 0.115),
    new THREE.Vector2(0.54, 0.155),
    new THREE.Vector2(0.46, 0.155),
  ];
  const ringGeo = registerGeo(new THREE.LatheGeometry(ringPoints, 56));
  const ringMesh = new THREE.Mesh(ringGeo, mats.bronzeMat);
  ringMesh.castShadow = mats.castShadow;
  ringMesh.receiveShadow = true;
  group.add(ringMesh);

  const subBaseGeo = registerGeo(new THREE.CylinderGeometry(0.66, 0.54, 0.08, 48));
  const subBaseMesh = new THREE.Mesh(subBaseGeo, mats.bronzeMat);
  subBaseMesh.position.y = 0.24;
  subBaseMesh.castShadow = mats.castShadow;
  group.add(subBaseMesh);

  const legGeo = registerGeo(new THREE.CylinderGeometry(0.036, 0.028, 0.16, 20));
  const legAngles = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
  for (const ang of legAngles) {
    const leg = new THREE.Mesh(legGeo, mats.bronzeMat);
    leg.position.set(Math.cos(ang) * 0.44, 0.18, Math.sin(ang) * 0.44);
    leg.castShadow = mats.castShadow;
    group.add(leg);
  }

  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.52, -0.34);
  seatShape.bezierCurveTo(-0.62, 0.08, -0.58, 0.44, -0.26, 0.52);
  seatShape.bezierCurveTo(0, 0.57, 0.26, 0.55, 0.52, 0.46);
  seatShape.bezierCurveTo(0.64, 0.24, 0.6, -0.18, 0.48, -0.38);
  seatShape.bezierCurveTo(0.24, -0.52, -0.24, -0.52, -0.52, -0.34);

  const seatGeo = registerGeo(
    new THREE.ExtrudeGeometry(seatShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelSegments: 10,
      steps: 2,
      bevelSize: 0.12,
      bevelThickness: 0.11,
      curveSegments: 32,
    })
  );
  seatGeo.rotateX(Math.PI / 2);
  const seatMesh = new THREE.Mesh(seatGeo, mats.upholsteryMat);
  seatMesh.position.set(0, 0.54, 0.03);
  seatMesh.castShadow = mats.castShadow;
  seatMesh.receiveShadow = true;
  group.add(seatMesh);

  const seatOutlinePts = seatShape
    .getSpacedPoints(72)
    .map((pt) => new THREE.Vector3(pt.x * 1.12, 0.585, pt.y * 1.12 + 0.03));
  const weltGeo = registerGeo(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seatOutlinePts, true), 84, 0.013, 10, true)
  );
  const weltMesh = new THREE.Mesh(weltGeo, mats.pipingMat);
  weltMesh.castShadow = mats.castShadow;
  group.add(weltMesh);

  const backOuterPts = [
    new THREE.Vector2(-0.62, 0.14),
    new THREE.Vector2(-0.66, -0.16),
    new THREE.Vector2(-0.5, -0.44),
    new THREE.Vector2(-0.22, -0.56),
    new THREE.Vector2(0.0, -0.59),
    new THREE.Vector2(0.22, -0.56),
    new THREE.Vector2(0.5, -0.44),
    new THREE.Vector2(0.66, -0.16),
    new THREE.Vector2(0.62, 0.14),
  ];
  const backInnerPts = [
    new THREE.Vector2(0.47, 0.12),
    new THREE.Vector2(0.47, -0.12),
    new THREE.Vector2(0.35, -0.3),
    new THREE.Vector2(0.16, -0.38),
    new THREE.Vector2(0.0, -0.4),
    new THREE.Vector2(-0.16, -0.38),
    new THREE.Vector2(-0.35, -0.3),
    new THREE.Vector2(-0.47, -0.12),
    new THREE.Vector2(-0.47, 0.12),
  ];
  const oSamples = new THREE.SplineCurve(backOuterPts).getPoints(40);
  const iSamples = new THREE.SplineCurve(backInnerPts).getPoints(40);

  const backShape = new THREE.Shape();
  backShape.moveTo(oSamples[0].x, oSamples[0].y);
  for (let i = 1; i < oSamples.length; i++) backShape.lineTo(oSamples[i].x, oSamples[i].y);
  backShape.lineTo(iSamples[0].x, iSamples[0].y);
  for (let i = 1; i < iSamples.length; i++) backShape.lineTo(iSamples[i].x, iSamples[i].y);
  backShape.closePath();

  const backGeo = registerGeo(
    new THREE.ExtrudeGeometry(backShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelSegments: 8,
      steps: 3,
      bevelSize: 0.085,
      bevelThickness: 0.085,
      curveSegments: 24,
    })
  );
  backGeo.rotateX(Math.PI / 2);
  const backMesh = new THREE.Mesh(backGeo, mats.upholsteryMat);
  backMesh.position.set(0, 1.02, -0.04);
  backMesh.rotation.x = -0.06;
  backMesh.castShadow = mats.castShadow;
  backMesh.receiveShadow = true;
  group.add(backMesh);

  const bolsterPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = (i / 24) * Math.PI;
    const radius = Math.sin(t) * 0.155 + 0.025 * Math.sin(t * 2);
    bolsterPts.push(new THREE.Vector2(Math.max(0.001, radius), (i / 24 - 0.5) * 0.58));
  }
  const bolsterGeo = registerGeo(new THREE.LatheGeometry(bolsterPts, 40));
  bolsterGeo.rotateZ(Math.PI / 2);
  bolsterGeo.scale(1.0, 1.15, 0.72);
  const bolsterMesh = new THREE.Mesh(bolsterGeo, mats.cushionMat);
  bolsterMesh.position.set(0, 0.74, -0.2);
  bolsterMesh.rotation.x = 0.24;
  bolsterMesh.castShadow = mats.castShadow;
  bolsterMesh.receiveShadow = true;
  group.add(bolsterMesh);

  const drapeGeo = new THREE.PlaneGeometry(0.68, 1.24, 28, 44);
  const posAttr = drapeGeo.attributes.position as THREE.BufferAttribute;
  const drapeBasePositions = new Float32Array(posAttr.array.length);

  for (let i = 0; i < posAttr.count; i++) {
    const u = posAttr.getX(i);
    const v = posAttr.getY(i);
    const normV = (0.62 - v) / 1.24;
    const archX = 0.58 + u * (0.65 + normV * 0.45) + Math.pow(normV, 1.4) * 0.28;
    const ripple = Math.sin(u * 13.0 + normV * 4.5) * (0.045 + normV * 0.035);
    const heightY = 1.06 - normV * 0.94 + Math.sin(normV * Math.PI) * 0.06;
    const sweepZ = -0.22 + u * 0.42 + ripple + Math.cos(normV * 3.1) * 0.08;
    posAttr.setXYZ(i, archX, Math.max(0.085, heightY), sweepZ);
  }
  drapeBasePositions.set(posAttr.array as Float32Array);
  drapeGeo.computeVertexNormals();
  disposables.push(drapeGeo);

  const drapeMesh = new THREE.Mesh(drapeGeo, mats.drapeMat);
  drapeMesh.castShadow = mats.castShadow;
  drapeMesh.receiveShadow = true;
  group.add(drapeMesh);

  return { group, drapeMesh, drapeBasePositions, disposables };
}

function buildAccentWingChairGroup(mats: PieceMaterials): BuiltPieceResult {
  const group = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  const registerGeo = makeGeoRegister(disposables);

  // 1. Contact shadow
  const shadowGeo = new THREE.PlaneGeometry(3.0, 3.0);
  shadowGeo.rotateX(-Math.PI / 2);
  disposables.push(shadowGeo);
  const shadowPlane = new THREE.Mesh(shadowGeo, mats.shadowMat);
  shadowPlane.position.y = 0.002;
  group.add(shadowPlane);

  // 2. Stepped circular gallery plinth
  const plinthPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.95, 0),
    new THREE.Vector2(0.95, 0.05),
    new THREE.Vector2(0.9, 0.07),
    new THREE.Vector2(0, 0.07),
  ];
  const plinthGeo = registerGeo(new THREE.LatheGeometry(plinthPoints, 56));
  const plinthMesh = new THREE.Mesh(plinthGeo, mats.plinthMat);
  plinthMesh.receiveShadow = true;
  plinthMesh.castShadow = mats.castShadow;
  group.add(plinthMesh);

  // 3. Splayed tapered smoked-oak / bronze legs
  const legGeo = registerGeo(new THREE.CylinderGeometry(0.032, 0.018, 0.34, 18));
  const legDefs: [number, number, number, number][] = [
    [-0.4, 0.36, -0.14, 0.14],
    [0.4, 0.36, -0.14, -0.14],
    [-0.38, -0.34, 0.16, 0.14],
    [0.38, -0.34, 0.16, -0.14],
  ];
  for (const [lx, lz, rx, rz] of legDefs) {
    const leg = new THREE.Mesh(legGeo, mats.bronzeMat);
    leg.position.set(lx, 0.23, lz);
    leg.rotation.set(rx, 0, rz);
    leg.castShadow = mats.castShadow;
    group.add(leg);
  }

  // 4. Tailored rounded-square seat frame + bronze piping welt
  const seatShape = new THREE.Shape();
  const sw = 0.44;
  const sd = 0.42;
  seatShape.moveTo(-sw + 0.1, -sd);
  seatShape.lineTo(sw - 0.1, -sd);
  seatShape.quadraticCurveTo(sw, -sd, sw, -sd + 0.1);
  seatShape.lineTo(sw, sd - 0.12);
  seatShape.quadraticCurveTo(sw, sd, sw - 0.12, sd);
  seatShape.lineTo(-sw + 0.12, sd);
  seatShape.quadraticCurveTo(-sw, sd, -sw, sd - 0.12);
  seatShape.lineTo(-sw, -sd + 0.1);
  seatShape.quadraticCurveTo(-sw, -sd, -sw + 0.1, -sd);

  const seatGeo = registerGeo(
    new THREE.ExtrudeGeometry(seatShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelSegments: 8,
      steps: 2,
      bevelSize: 0.06,
      bevelThickness: 0.06,
      curveSegments: 24,
    })
  );
  seatGeo.rotateX(Math.PI / 2);
  const seatMesh = new THREE.Mesh(seatGeo, mats.upholsteryMat);
  seatMesh.position.set(0, 0.56, 0.03);
  seatMesh.castShadow = mats.castShadow;
  seatMesh.receiveShadow = true;
  group.add(seatMesh);

  const weltPts = seatShape
    .getSpacedPoints(64)
    .map((pt) => new THREE.Vector3(pt.x * 1.09, 0.59, pt.y * 1.09 + 0.03));
  const weltGeo = registerGeo(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(weltPts, true), 72, 0.011, 10, true)
  );
  group.add(new THREE.Mesh(weltGeo, mats.pipingMat));

  // 5. High architectural wingback shell
  const wingOuter = [
    new THREE.Vector2(-0.56, 0.24),
    new THREE.Vector2(-0.62, -0.04),
    new THREE.Vector2(-0.52, -0.36),
    new THREE.Vector2(-0.24, -0.5),
    new THREE.Vector2(0, -0.53),
    new THREE.Vector2(0.24, -0.5),
    new THREE.Vector2(0.52, -0.36),
    new THREE.Vector2(0.62, -0.04),
    new THREE.Vector2(0.56, 0.24),
  ];
  const wingInner = [
    new THREE.Vector2(0.43, 0.2),
    new THREE.Vector2(0.47, -0.02),
    new THREE.Vector2(0.38, -0.25),
    new THREE.Vector2(0.18, -0.34),
    new THREE.Vector2(0, -0.36),
    new THREE.Vector2(-0.18, -0.34),
    new THREE.Vector2(-0.38, -0.25),
    new THREE.Vector2(-0.47, -0.02),
    new THREE.Vector2(-0.43, 0.2),
  ];
  const woSamples = new THREE.SplineCurve(wingOuter).getPoints(42);
  const wiSamples = new THREE.SplineCurve(wingInner).getPoints(42);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(woSamples[0].x, woSamples[0].y);
  for (let i = 1; i < woSamples.length; i++) wingShape.lineTo(woSamples[i].x, woSamples[i].y);
  wingShape.lineTo(wiSamples[0].x, wiSamples[0].y);
  for (let i = 1; i < wiSamples.length; i++) wingShape.lineTo(wiSamples[i].x, wiSamples[i].y);
  wingShape.closePath();

  const wingGeo = registerGeo(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.66,
      bevelEnabled: true,
      bevelSegments: 8,
      steps: 3,
      bevelSize: 0.065,
      bevelThickness: 0.065,
      curveSegments: 22,
    })
  );
  wingGeo.rotateX(Math.PI / 2);
  const wingMesh = new THREE.Mesh(wingGeo, mats.upholsteryMat);
  wingMesh.position.set(0, 1.24, -0.05);
  wingMesh.rotation.x = -0.09;
  wingMesh.castShadow = mats.castShadow;
  wingMesh.receiveShadow = true;
  group.add(wingMesh);

  // 6. Contrasting kidney bolster pillow
  const pillowPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = (i / 20) * Math.PI;
    pillowPts.push(new THREE.Vector2(Math.max(0.001, Math.sin(t) * 0.13), (i / 20 - 0.5) * 0.48));
  }
  const pillowGeo = registerGeo(new THREE.LatheGeometry(pillowPts, 32));
  pillowGeo.rotateZ(Math.PI / 2);
  pillowGeo.scale(1.0, 1.05, 0.65);
  const pillow = new THREE.Mesh(pillowGeo, mats.cushionMat);
  pillow.position.set(0, 0.77, -0.17);
  pillow.rotation.x = 0.25;
  pillow.castShadow = mats.castShadow;
  pillow.receiveShadow = true;
  group.add(pillow);

  // 7. Draped cloth fold over wing arm
  const drapeGeo = new THREE.PlaneGeometry(0.56, 1.08, 24, 38);
  const posAttr = drapeGeo.attributes.position as THREE.BufferAttribute;
  const drapeBasePositions = new Float32Array(posAttr.array.length);

  for (let i = 0; i < posAttr.count; i++) {
    const u = posAttr.getX(i);
    const v = posAttr.getY(i);
    const normV = (0.54 - v) / 1.08;
    const archX = 0.54 + u * (0.56 + normV * 0.4) + Math.pow(normV, 1.4) * 0.22;
    const ripple = Math.sin(u * 13.0 + normV * 4.5) * (0.036 + normV * 0.028);
    const heightY = 1.04 - normV * 0.96 + Math.sin(normV * Math.PI) * 0.04;
    const sweepZ = -0.14 + u * 0.36 + ripple + Math.cos(normV * 2.8) * 0.05;
    posAttr.setXYZ(i, archX, Math.max(0.075, heightY), sweepZ);
  }
  drapeBasePositions.set(posAttr.array as Float32Array);
  drapeGeo.computeVertexNormals();
  disposables.push(drapeGeo);

  const drapeMesh = new THREE.Mesh(drapeGeo, mats.drapeMat);
  drapeMesh.castShadow = mats.castShadow;
  drapeMesh.receiveShadow = true;
  group.add(drapeMesh);

  return { group, drapeMesh, drapeBasePositions, disposables };
}

function buildCurtainPairGroup(mats: PieceMaterials): BuiltPieceResult {
  const group = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  const registerGeo = makeGeoRegister(disposables);

  // 1. Contact shadow
  const shadowGeo = new THREE.PlaneGeometry(3.8, 2.2);
  shadowGeo.rotateX(-Math.PI / 2);
  disposables.push(shadowGeo);
  const shadowPlane = new THREE.Mesh(shadowGeo, mats.shadowMat);
  shadowPlane.position.y = 0.002;
  group.add(shadowPlane);

  // 2. Slim architectural stone gallery base
  const plinthPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.0, 0),
    new THREE.Vector2(1.0, 0.04),
    new THREE.Vector2(0.95, 0.058),
    new THREE.Vector2(0, 0.058),
  ];
  const plinthGeo = registerGeo(new THREE.LatheGeometry(plinthPoints, 56));
  plinthGeo.scale(1.38, 1, 0.62);
  const plinthMesh = new THREE.Mesh(plinthGeo, mats.plinthMat);
  plinthMesh.receiveShadow = true;
  plinthMesh.castShadow = mats.castShadow;
  group.add(plinthMesh);

  // 3. Minimal blackened-bronze track rod & spherical finials at top
  const rodY = 2.02;
  const rodGeo = registerGeo(new THREE.CylinderGeometry(0.017, 0.017, 2.48, 20));
  rodGeo.rotateZ(Math.PI / 2);
  const rodMesh = new THREE.Mesh(rodGeo, mats.bronzeMat);
  rodMesh.position.set(0, rodY, 0);
  rodMesh.castShadow = mats.castShadow;
  group.add(rodMesh);

  const finialGeo = registerGeo(new THREE.SphereGeometry(0.032, 20, 16));
  for (const sx of [-1.25, 1.25]) {
    const finial = new THREE.Mesh(finialGeo, mats.bronzeMat);
    finial.position.set(sx, rodY, 0);
    group.add(finial);
  }

  // Subtle brass-bronze rings spaced along rod
  const ringGeo = registerGeo(new THREE.TorusGeometry(0.026, 0.005, 10, 24));
  const ringPositions = [
    -1.08, -0.94, -0.8, -0.66, -0.52,
    0.52, 0.66, 0.8, 0.94, 1.08,
  ];
  for (const rx of ringPositions) {
    const ring = new THREE.Mesh(ringGeo, mats.bronzeMat);
    ring.position.set(rx, rodY - 0.006, 0);
    ring.rotation.y = Math.PI / 2;
    group.add(ring);
  }

  // 4. Sculpted left & right full-length pleated drapery panels
  const buildPanel = (centerX: number, panelWidth: number, phaseOffset: number) => {
    const pGeo = new THREE.PlaneGeometry(panelWidth, 1.92, 36, 42);
    const pAttr = pGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pAttr.count; i++) {
      const lx = pAttr.getX(i);
      const ly = pAttr.getY(i);
      const normY = (0.96 - ly) / 1.92; // 0 top, 1 floor
      const uNorm = lx / panelWidth; // -0.5..0.5
      const pleatFreq = 6.5 * Math.PI * 2;
      const pleatAmp = 0.055 + normY * 0.032;
      const zFold = Math.sin(uNorm * pleatFreq + phaseOffset) * pleatAmp;
      const widthSwell = 1 + normY * 0.08 + Math.sin(normY * Math.PI) * 0.025;
      pAttr.setXYZ(
        i,
        centerX + lx * widthSwell,
        1.99 - normY * 1.92,
        0.04 + zFold
      );
    }
    pGeo.computeVertexNormals();
    disposables.push(pGeo);
    const panel = new THREE.Mesh(pGeo, mats.upholsteryMat);
    panel.castShadow = mats.castShadow;
    panel.receiveShadow = true;
    group.add(panel);
  };

  buildPanel(-0.82, 0.72, 0);
  buildPanel(0.82, 0.72, 1.2);

  // 5. Center wide translucent sheer voile wave (animated via drapeMesh)
  const drapeGeo = new THREE.PlaneGeometry(1.18, 1.9, 34, 42);
  const posAttr = drapeGeo.attributes.position as THREE.BufferAttribute;
  const drapeBasePositions = new Float32Array(posAttr.array.length);

  for (let i = 0; i < posAttr.count; i++) {
    const u = posAttr.getX(i);
    const v = posAttr.getY(i);
    const normV = (0.95 - v) / 1.9;
    const pleatZ = Math.sin((u / 1.18) * Math.PI * 12) * (0.036 + normV * 0.02);
    const yPos = 1.97 - normV * 1.9;
    posAttr.setXYZ(i, u, Math.max(0.064, yPos), -0.05 + pleatZ);
  }
  drapeBasePositions.set(posAttr.array as Float32Array);
  drapeGeo.computeVertexNormals();
  disposables.push(drapeGeo);

  const drapeMesh = new THREE.Mesh(drapeGeo, mats.drapeMat);
  drapeMesh.castShadow = mats.castShadow;
  drapeMesh.receiveShadow = true;
  group.add(drapeMesh);

  return { group, drapeMesh, drapeBasePositions, disposables };
}

function buildCushionsBoltsGroup(mats: PieceMaterials): BuiltPieceResult {
  const group = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  const registerGeo = makeGeoRegister(disposables);

  // 1. Contact shadow
  const shadowGeo = new THREE.PlaneGeometry(3.2, 2.8);
  shadowGeo.rotateX(-Math.PI / 2);
  disposables.push(shadowGeo);
  const shadowPlane = new THREE.Mesh(shadowGeo, mats.shadowMat);
  shadowPlane.position.y = 0.002;
  group.add(shadowPlane);

  // 2. Round plinth
  const plinthPoints = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(1.05, 0),
    new THREE.Vector2(1.05, 0.048),
    new THREE.Vector2(1.0, 0.068),
    new THREE.Vector2(0, 0.068),
  ];
  const plinthGeo = registerGeo(new THREE.LatheGeometry(plinthPoints, 56));
  const plinthMesh = new THREE.Mesh(plinthGeo, mats.plinthMat);
  plinthMesh.receiveShadow = true;
  plinthMesh.castShadow = mats.castShadow;
  group.add(plinthMesh);

  // 3. Three upright architectural textile rolls / fabric bolts
  const addBolt = (
    x: number,
    z: number,
    radius: number,
    height: number,
    mat: THREE.Material,
    tiltZ = 0
  ) => {
    const outerGeo = registerGeo(new THREE.CylinderGeometry(radius, radius, height, 36));
    const bolt = new THREE.Mesh(outerGeo, mat);
    bolt.position.set(x, 0.068 + height / 2, z);
    bolt.rotation.z = tiltZ;
    bolt.castShadow = mats.castShadow;
    bolt.receiveShadow = true;
    group.add(bolt);

    const coreGeo = registerGeo(
      new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, height + 0.04, 20)
    );
    const core = new THREE.Mesh(coreGeo, mats.bronzeMat);
    core.position.set(x, 0.068 + height / 2, z);
    core.rotation.z = tiltZ;
    group.add(core);
  };

  addBolt(-0.56, -0.18, 0.145, 1.06, mats.upholsteryMat, 0.02);
  addBolt(0.56, -0.14, 0.135, 0.94, mats.cushionMat, -0.02);
  addBolt(-0.34, -0.38, 0.125, 1.18, mats.drapeMat, 0);

  // 4. Stacked tailored throw cushions with crisp piping
  const buildThrowPillow = (
    w: number,
    h: number,
    d: number,
    y: number,
    yaw: number,
    mat: THREE.Material
  ) => {
    const pShape = new THREE.Shape();
    const hw = w / 2;
    const hd = d / 2;
    const r = 0.06;
    pShape.moveTo(-hw + r, -hd);
    pShape.lineTo(hw - r, -hd);
    pShape.quadraticCurveTo(hw, -hd, hw, -hd + r);
    pShape.lineTo(hw, hd - r);
    pShape.quadraticCurveTo(hw, hd, hw - r, hd);
    pShape.lineTo(-hw + r, hd);
    pShape.quadraticCurveTo(-hw, hd, -hw, hd - r);
    pShape.lineTo(-hw, -hd + r);
    pShape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

    const geo = registerGeo(
      new THREE.ExtrudeGeometry(pShape, {
        depth: h,
        bevelEnabled: true,
        bevelSegments: 8,
        steps: 2,
        bevelSize: 0.045,
        bevelThickness: 0.045,
        curveSegments: 16,
      })
    );
    geo.rotateX(Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0.06, y, 0.22);
    mesh.rotation.y = yaw;
    mesh.castShadow = mats.castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);

    const seamPts = pShape
      .getSpacedPoints(48)
      .map((pt) => new THREE.Vector3(pt.x * 1.1, y - h * 0.5, pt.y * 1.1));
    const seamGeo = registerGeo(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts, true), 56, 0.009, 8, true)
    );
    const seam = new THREE.Mesh(seamGeo, mats.pipingMat);
    seam.position.set(0.06, 0, 0.22);
    seam.rotation.y = yaw;
    group.add(seam);
  };

  buildThrowPillow(0.56, 0.11, 0.54, 0.22, 0.14, mats.upholsteryMat);
  buildThrowPillow(0.48, 0.1, 0.46, 0.41, -0.22, mats.cushionMat);
  buildThrowPillow(0.42, 0.09, 0.4, 0.58, 0.34, mats.upholsteryMat);

  // 5. Flowing unfurled fabric sample swatch cascading off front bolt
  const drapeGeo = new THREE.PlaneGeometry(0.44, 0.94, 22, 34);
  const posAttr = drapeGeo.attributes.position as THREE.BufferAttribute;
  const drapeBasePositions = new Float32Array(posAttr.array.length);

  for (let i = 0; i < posAttr.count; i++) {
    const u = posAttr.getX(i);
    const v = posAttr.getY(i);
    const normV = (0.47 - v) / 0.94;
    const xPos = 0.56 + u * (0.72 + normV * 0.35) + Math.pow(normV, 1.3) * 0.18;
    const ripple = Math.sin(u * 14 + normV * 4.5) * (0.025 + normV * 0.025);
    const yPos = 0.92 - normV * 0.84;
    const zPos = 0.06 + normV * 0.34 + ripple;
    posAttr.setXYZ(i, xPos, Math.max(0.072, yPos), zPos);
  }
  drapeBasePositions.set(posAttr.array as Float32Array);
  drapeGeo.computeVertexNormals();
  disposables.push(drapeGeo);

  const drapeMesh = new THREE.Mesh(drapeGeo, mats.drapeMat);
  drapeMesh.castShadow = mats.castShadow;
  drapeMesh.receiveShadow = true;
  group.add(drapeMesh);

  return { group, drapeMesh, drapeBasePositions, disposables };
}

export interface HeroThreeController {
  setFabricSwatch: (id: HeroFabricSwatchId) => void;
  setColorCombo: (id: HeroColorComboId) => void;
  setFurniturePiece: (id: HeroFurniturePieceId) => void;
  setScrollProgress: (progress: number) => void;
  setReducedMotion: (reduced: boolean) => void;
  setAutoRotate: (enabled: boolean) => void;
  setThemeMode: (mode: 'light' | 'dark') => void;
  dispose: () => void;
}

export function mountHeroThreeScene(
  container: HTMLDivElement,
  options: {
    initialPiece?: HeroFurniturePieceId;
    initialSwatch: HeroFabricSwatchId;
    initialColorCombo?: HeroColorComboId;
    initialTheme: 'light' | 'dark';
    reducedMotion: boolean;
    autoRotate?: boolean;
    onContextLost?: () => void;
  }
): HeroThreeController {
  const isSoftwareGl = detectSoftwareWebGL();
  let reducedMotion = options.reducedMotion;
  let autoRotate = options.autoRotate ?? true;
  let scrollProgress = 0;
  let activePiece: HeroFurniturePieceId = options.initialPiece ?? 'sofa';

  const scene = new THREE.Scene();

  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 360);

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
  const getCameraTargetDist = (piece: HeroFurniturePieceId) => {
    if (piece === 'sofa') return 4.15;
    if (piece === 'curtains') return 4.5;
    if (piece === 'bolts') return 3.35;
    return 3.45;
  };
  const getControlsTargetY = (piece: HeroFurniturePieceId) =>
    piece === 'curtains' ? 1.02 : 0.56;
  let targetY = getControlsTargetY(activePiece);
  const startDist = getCameraTargetDist(activePiece);
  const baseDir = new THREE.Vector3(1.85, 1.48, 2.75).normalize();
  camera.position.copy(baseDir).multiplyScalar(startDist);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.setPixelRatio(
    isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
  );
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'pan-y';
  container.appendChild(renderer.domElement);

  const handleContextLost = (e: Event) => {
    e.preventDefault();
    options.onContextLost?.();
  };
  renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const keyLight = new THREE.DirectionalLight(0xfff7ec, 2.25);
  keyLight.position.set(3.2, 4.4, 3.0);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = 2048;
  keyLight.shadow.mapSize.height = 2048;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 14;
  keyLight.shadow.camera.left = -2.8;
  keyLight.shadow.camera.right = 2.8;
  keyLight.shadow.camera.top = 2.8;
  keyLight.shadow.camera.bottom = -2.8;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const hemiLight = new THREE.HemisphereLight(0xf1f4f9, 0xcac3b8, 0.75);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xffffff, 0.95);
  rimLight.position.set(-3.0, 2.6, -2.5);
  scene.add(rimLight);

  let softboxLight: THREE.RectAreaLight | null = null;
  if (!isSoftwareGl) {
    RectAreaLightUniformsLib.init();
    softboxLight = new THREE.RectAreaLight(0xfffbf4, 2.2, 3.6, 2.6);
    softboxLight.position.set(-2.4, 2.4, 2.2);
    softboxLight.lookAt(0, 0.58, 0);
    scene.add(softboxLight);
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0.06, targetY, 0);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.045;
  controls.autoRotate = autoRotate && !reducedMotion;
  controls.autoRotateSpeed = 0.92;
  controls.minPolarAngle = Math.PI * 0.28;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.rotateSpeed = 0.55;
  controls.update();

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const mapCache = new Map<HeroFabricSwatchId, ProceduralMapBundle>();
  const getMaps = (id: HeroFabricSwatchId) => {
    const existing = mapCache.get(id);
    if (existing) return existing;
    const preset =
      HERO_FABRIC_PRESETS.find((p) => p.id === id) ?? HERO_FABRIC_PRESETS[0];
    const generated = createProceduralFabricMaps(preset, maxAniso);
    mapCache.set(id, generated);
    return generated;
  };

  const initialPreset =
    HERO_FABRIC_PRESETS.find((p) => p.id === options.initialSwatch) ??
    HERO_FABRIC_PRESETS[0];
  const initialCombo =
    HERO_COLOR_COMBINATIONS.find((c) => c.id === options.initialColorCombo) ??
    HERO_COLOR_COMBINATIONS[0];
  const initialMaps = getMaps(initialPreset.id);

  const targetPrimaryCol = new THREE.Color(initialCombo.primaryHex);
  const targetCushionCol = new THREE.Color(initialCombo.cushionHex);
  const targetDrapeCol = new THREE.Color(initialCombo.drapeHex);
  const targetPipingCol = new THREE.Color(initialCombo.pipingHex);
  const targetSheenCol = new THREE.Color(initialCombo.sheenHex);

  const upholsteryMat = new THREE.MeshPhysicalMaterial({
    color: targetPrimaryCol.clone(),
    map: initialMaps.albedo,
    normalMap: initialMaps.normal,
    normalScale: new THREE.Vector2(
      initialPreset.normalScale,
      initialPreset.normalScale
    ),
    roughnessMap: initialMaps.roughness,
    roughness: 1.0,
    metalness: 0.0,
    sheen: initialPreset.sheen,
    sheenRoughness: initialPreset.sheenRoughness,
    sheenColor: targetSheenCol.clone(),
    envMapIntensity: 0.85,
    side: THREE.DoubleSide,
  });

  const cushionMat = new THREE.MeshPhysicalMaterial({
    color: targetCushionCol.clone(),
    map: initialMaps.albedo,
    normalMap: initialMaps.normal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: initialMaps.roughness,
    roughness: 0.92,
    metalness: 0.0,
    sheen: 0.65,
    sheenRoughness: 0.56,
    sheenColor: targetSheenCol.clone(),
  });

  const linenMaps = getMaps('linen');
  const drapeMat = new THREE.MeshPhysicalMaterial({
    color: targetDrapeCol.clone(),
    map: linenMaps.albedo,
    normalMap: linenMaps.normal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: linenMaps.roughness,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.45,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color('#FFFFFF'),
    side: THREE.DoubleSide,
  });

  const pipingMat = new THREE.MeshStandardMaterial({
    color: targetPipingCol.clone(),
    roughness: 0.52,
    metalness: 0.08,
  });

  const plinthMat = new THREE.MeshStandardMaterial({
    color: options.initialTheme === 'dark' ? 0x262523 : 0xe4e0d8,
    roughness: 0.72,
    metalness: 0.06,
  });

  const bronzeMat = new THREE.MeshPhysicalMaterial({
    color: 0x2c2824,
    metalness: 0.88,
    roughness: 0.26,
    anisotropy: 0.65,
  });

  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });

  const pieceMaterials: PieceMaterials = {
    upholsteryMat,
    cushionMat,
    drapeMat,
    pipingMat,
    plinthMat,
    bronzeMat,
    shadowMat,
    castShadow: !isSoftwareGl,
  };

  const buildPiece = (pieceId: HeroFurniturePieceId): BuiltPieceResult => {
    if (pieceId === 'sofa') return buildModularSofaGroup(pieceMaterials);
    if (pieceId === 'curtains') return buildCurtainPairGroup(pieceMaterials);
    if (pieceId === 'accent') return buildAccentWingChairGroup(pieceMaterials);
    if (pieceId === 'bolts') return buildCushionsBoltsGroup(pieceMaterials);
    return buildSculpturalChairGroup(pieceMaterials);
  };

  const rootPivot = new THREE.Group();
  rootPivot.rotation.y = -0.34;
  scene.add(rootPivot);

  let currentBuilt = buildPiece(activePiece);
  rootPivot.add(currentBuilt.group);

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let pointerX = 0;
  let pointerY = 0;
  let dampedPointerX = 0;
  let dampedPointerY = 0;
  let dampedScroll = 0;
  let dampedDist = startDist;
  let targetDist = startDist;
  let clothPhase = 0;
  let userDragging = false;
  let settleFrames = 0;
  let frameId = 0;
  let renderBusy = false;
  let renderDirty = false;
  let disposed = false;

  const clock = new THREE.Clock();
  const tempCamOffset = new THREE.Vector3();

  const updatePointerTarget = (clientX: number, clientY: number) => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerX = THREE.MathUtils.clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    pointerY = THREE.MathUtils.clamp(((clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    settleFrames = 45;
    requestRender();
  };

  const onPointerMove = (e: PointerEvent) => {
    updatePointerTarget(e.clientX, e.clientY);
  };

  const onPointerLeave = () => {
    pointerX = 0;
    pointerY = 0;
    settleFrames = 45;
    requestRender();
  };

  const onControlsStart = () => {
    userDragging = true;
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

  container.addEventListener('pointermove', onPointerMove, { passive: true });
  container.addEventListener('pointerleave', onPointerLeave, { passive: true });
  controls.addEventListener('start', onControlsStart);
  controls.addEventListener('end', onControlsEnd);
  controls.addEventListener('change', onControlsChange);

  const resizeObserver = new ResizeObserver(() => {
    if (disposed) return;
    const w = Math.max(container.clientWidth, 280);
    const h = Math.max(container.clientHeight, 320);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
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

  let dampedPieceScale = 1.0;

  const updateSceneTransforms = (dt: number) => {
    const safeDt = Math.min(dt, 0.05);
    dampedPointerX = THREE.MathUtils.damp(dampedPointerX, pointerX, 5.5, safeDt);
    dampedPointerY = THREE.MathUtils.damp(dampedPointerY, pointerY, 5.5, safeDt);
    dampedScroll = THREE.MathUtils.damp(dampedScroll, scrollProgress, 4.8, safeDt);

    // Silky piece entry scale damping
    if (Math.abs(dampedPieceScale - 1.0) > 0.001) {
      dampedPieceScale = THREE.MathUtils.damp(dampedPieceScale, 1.0, 7.5, safeDt);
      currentBuilt.group.scale.setScalar(dampedPieceScale);
    } else if (currentBuilt.group.scale.x !== 1.0) {
      currentBuilt.group.scale.setScalar(1.0);
    }

    // Smooth real-time color combination interpolation
    const colorBlend = 1 - Math.exp(-5.2 * safeDt);
    upholsteryMat.color.lerp(targetPrimaryCol, colorBlend);
    cushionMat.color.lerp(targetCushionCol, colorBlend);
    drapeMat.color.lerp(targetDrapeCol, colorBlend);
    pipingMat.color.lerp(targetPipingCol, colorBlend);
    upholsteryMat.sheenColor.lerp(targetSheenCol, colorBlend);
    cushionMat.sheenColor.lerp(targetSheenCol, colorBlend);

    if (Math.abs(controls.target.y - targetY) > 0.002) {
      controls.target.y = THREE.MathUtils.damp(controls.target.y, targetY, 5.5, safeDt);
    }

    if (Math.abs(dampedDist - targetDist) > 0.002) {
      dampedDist = THREE.MathUtils.damp(dampedDist, targetDist, 6.0, safeDt);
      tempCamOffset.copy(camera.position).sub(controls.target).normalize().multiplyScalar(dampedDist);
      camera.position.copy(controls.target).add(tempCamOffset);
    }

    if (!reducedMotion) {
      rootPivot.rotation.y =
        -0.34 + dampedPointerX * 0.12 + dampedScroll * 0.24;
      rootPivot.rotation.x = dampedPointerY * 0.035;
      rootPivot.position.y = dampedScroll * -0.05;

      keyLight.position.x = 3.2 - dampedScroll * 1.1;

      clothPhase += safeDt * 1.05;
      const posAttr = currentBuilt.drapeMesh.geometry.attributes
        .position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const base = currentBuilt.drapeBasePositions;
      for (let i = 0; i < arr.length; i += 3) {
        const baseZ = base[i + 2];
        const baseY = base[i + 1];
        const weight = THREE.MathUtils.clamp((1.2 - baseY) * 0.8, 0, 1);
        arr[i + 2] =
          baseZ +
          Math.sin(clothPhase + base[i] * 4.5 + baseY * 2.5) * 0.012 * weight;
      }
      posAttr.needsUpdate = true;
    }

    controls.autoRotate = autoRotate && !reducedMotion;
    controls.update();
  };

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
      updateSceneTransforms(dt);
      renderer.render(scene, camera);

      const done = () => {
        renderBusy = false;
        const continuouslyRotating = autoRotate && !reducedMotion && !isSoftwareGl;
        const stillMoving =
          continuouslyRotating ||
          settleFrames > 0 ||
          userDragging ||
          Math.abs(dampedPointerX - pointerX) > 0.002 ||
          Math.abs(dampedScroll - scrollProgress) > 0.002 ||
          Math.abs(dampedDist - targetDist) > 0.002 ||
          Math.abs(dampedPieceScale - 1.0) > 0.002 ||
          Math.abs(controls.target.y - targetY) > 0.002;
        if (settleFrames > 0) settleFrames -= 1;
        if (renderDirty || stillMoving) {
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

  settleFrames = 30;
  requestRender();

  return {
    setFabricSwatch(id: HeroFabricSwatchId) {
      const preset =
        HERO_FABRIC_PRESETS.find((p) => p.id === id) ?? HERO_FABRIC_PRESETS[0];
      const maps = getMaps(preset.id);

      upholsteryMat.map = maps.albedo;
      upholsteryMat.normalMap = maps.normal;
      upholsteryMat.roughnessMap = maps.roughness;
      upholsteryMat.normalScale.set(preset.normalScale, preset.normalScale);
      upholsteryMat.sheen = preset.sheen;
      upholsteryMat.sheenRoughness = preset.sheenRoughness;
      upholsteryMat.needsUpdate = true;

      cushionMat.map = maps.albedo;
      cushionMat.normalMap = maps.normal;
      cushionMat.roughnessMap = maps.roughness;
      cushionMat.needsUpdate = true;

      settleFrames = 30;
      requestRender();
    },

    setColorCombo(id: HeroColorComboId) {
      const combo =
        HERO_COLOR_COMBINATIONS.find((c) => c.id === id) ??
        HERO_COLOR_COMBINATIONS[0];
      targetPrimaryCol.set(combo.primaryHex);
      targetCushionCol.set(combo.cushionHex);
      targetDrapeCol.set(combo.drapeHex);
      targetPipingCol.set(combo.pipingHex);
      targetSheenCol.set(combo.sheenHex);

      settleFrames = 45;
      requestRender();
    },

    setFurniturePiece(pieceId: HeroFurniturePieceId) {
      if (pieceId === activePiece) return;
      activePiece = pieceId;

      rootPivot.remove(currentBuilt.group);
      for (const geo of currentBuilt.disposables) {
        geo.dispose();
      }

      currentBuilt = buildPiece(pieceId);
      dampedPieceScale = 0.94;
      currentBuilt.group.scale.setScalar(dampedPieceScale);
      rootPivot.add(currentBuilt.group);
      targetDist = getCameraTargetDist(pieceId);
      targetY = getControlsTargetY(pieceId);

      settleFrames = 42;
      requestRender();
    },

    setScrollProgress(progress: number) {
      scrollProgress = THREE.MathUtils.clamp(progress, 0, 1);
      settleFrames = 24;
      requestRender();
    },

    setReducedMotion(reduced: boolean) {
      reducedMotion = reduced;
      controls.autoRotate = autoRotate && !reducedMotion;
      requestRender();
    },

    setAutoRotate(enabled: boolean) {
      autoRotate = enabled;
      controls.autoRotate = autoRotate && !reducedMotion;
      settleFrames = 20;
      requestRender();
    },

    setThemeMode(mode: 'light' | 'dark') {
      plinthMat.color.set(mode === 'dark' ? '#262523' : '#E4E0D8');
      plinthMat.needsUpdate = true;
      requestRender();
    },

    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('end', onControlsEnd);
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

      for (const geo of currentBuilt.disposables) {
        geo.dispose();
      }
      mapCache.forEach((bundle) => {
        bundle.albedo.dispose();
        bundle.normal.dispose();
        bundle.roughness.dispose();
      });
      mapCache.clear();
      shadowTex.dispose();
      shadowMat.dispose();
      envRT.dispose();

      upholsteryMat.dispose();
      cushionMat.dispose();
      drapeMat.dispose();
      pipingMat.dispose();
      plinthMat.dispose();
      bronzeMat.dispose();
      if (softboxLight) scene.remove(softboxLight);

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
