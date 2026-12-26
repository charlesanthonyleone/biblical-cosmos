import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  createEarthMaterial,
  createFirmamentMaterial,
  createSheolMaterial,
  createSunMaterial,
  createTehomMaterial,
  createThroneMaterial,
  createWatersAboveMaterial,
} from './shaders';
import {
  getEnochGateForDay,
  LANDMARKS,
  type LandmarkInfo,
  type LayerId,
} from '../data/cosmosData';

export type CameraPreset = 'whole' | 'above' | 'cut' | 'earth' | 'throne';

export interface HoverPayload {
  title: string;
  subtitle: string;
  meta: string;
  clientX: number;
  clientY: number;
}

export interface SceneCallbacks {
  onSelectLayer: (id: LayerId) => void;
  onSelectLandmark: (landmark: LandmarkInfo) => void;
  onHover: (payload: HoverPayload | null) => void;
  onReady: () => void;
}

const EARTH_RADIUS = 10.0;
const DOME_RADIUS = 10.2;

const EXPLODE_OFFSETS: Record<LayerId, number> = {
  throne: 6.2,
  watersAbove: 4.1,
  firmament: 2.2,
  gatesWindows: 2.2,
  luminaries: 1.0,
  earth: 0.0,
  pillars: -1.8,
  tehom: -3.2,
  sheol: -5.2,
};

function makeRadialGlowTexture(inner: string, mid: string, outer: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function makeLabelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.font = '600 28px Cinzel, Georgia, serif';
  const metrics = ctx.measureText(text);
  const padX = 26;
  const pillW = Math.min(490, metrics.width + padX * 2);
  const pillH = 54;
  const x = (canvas.width - pillW) / 2;
  const y = (canvas.height - pillH) / 2;

  ctx.fillStyle = 'rgba(8, 12, 24, 0.84)';
  ctx.strokeStyle = 'rgba(228, 192, 122, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, pillW, pillH, 27);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f5dfb0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.95, 0.36, 1);
  return sprite;
}

export class BiblicalCosmosScene {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private callbacks: SceneCallbacks;

  // Clipping plane for "Cut Open" mode (slices z > 0 away cleanly)
  private cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.001);
  private activeClipPlanes: THREE.Plane[] = [];
  private isCutOpen = false;

  // Layer root groups
  private layers: Record<LayerId, THREE.Group>;
  private cutSectionGroup = new THREE.Group();
  private explodeGuides = new THREE.Group();

  // Animated shader materials
  private earthMat!: THREE.ShaderMaterial;
  private firmamentMat!: THREE.ShaderMaterial;
  private watersAboveMat!: THREE.ShaderMaterial;
  private throneMat!: THREE.ShaderMaterial;
  private tehomMat!: THREE.ShaderMaterial;
  private sheolMat!: THREE.ShaderMaterial;
  private sunMat!: THREE.ShaderMaterial;

  // Luminaries & interactive meshes
  private sunGroup = new THREE.Group();
  private sunBeam!: THREE.Mesh;
  private moonMesh!: THREE.Mesh;
  private starFieldGroup = new THREE.Group();
  private throneRings: THREE.Mesh[] = [];
  private gateMeshes: { mesh: THREE.Mesh; gateNum: number }[] = [];
  private windowMeshes: THREE.Mesh[] = [];
  private earthMesh!: THREE.Mesh;

  // Flood FX
  private floodFxGroup = new THREE.Group();
  private rainParticles!: THREE.Points;
  private geyserParticles!: THREE.Points;
  private rainVelocities!: Float32Array;
  private geyserVelocities!: Float32Array;

  // Raycasting
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(-99, -99);
  private pickables: THREE.Object3D[] = [];
  private pointerDownPos = { x: 0, y: 0 };

  // Simulation & animation state
  private clock = new THREE.Clock();
  private elapsed = 0;
  private dayOfYear = 80;
  private solarHour = 12.0;
  private explodeTarget = 0;
  private explodeCurrent = 0;
  private floodTarget = 0;
  private floodCurrent = 0;
  private followMode: 'none' | 'sun' | 'moon' = 'none';

  // Camera transition state
  private camAnim: {
    active: boolean;
    t: number;
    duration: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toTarget: THREE.Vector3;
  } = {
    active: false,
    t: 0,
    duration: 1.15,
    fromPos: new THREE.Vector3(),
    toPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    toTarget: new THREE.Vector3(),
  };

  private animFrameId = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: SceneCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.localClippingEnabled = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#050812');
    this.scene.fog = new THREE.FogExp2('#050812', 0.0085);

    this.camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 260);
    this.camera.position.set(21.5, 15.2, 29.8);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 68;
    this.controls.target.set(0, 1.2, 0);

    // Initialize layer groups
    this.layers = {
      throne: new THREE.Group(),
      watersAbove: new THREE.Group(),
      firmament: new THREE.Group(),
      gatesWindows: new THREE.Group(),
      luminaries: new THREE.Group(),
      earth: new THREE.Group(),
      pillars: new THREE.Group(),
      tehom: new THREE.Group(),
      sheol: new THREE.Group(),
    };
    Object.values(this.layers).forEach((g) => this.scene.add(g));
    this.scene.add(this.cutSectionGroup);
    this.scene.add(this.explodeGuides);
    this.scene.add(this.floodFxGroup);

    this.setupLights();
    this.buildBackgroundStars();
    this.buildExplodeGuides();
    this.loadTexturesAndBuild();
    this.bindEvents();
    this.animate();
  }

  private setupLights(): void {
    const ambient = new THREE.AmbientLight('#6b85b8', 0.72);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight('#a8ceff', '#2a1c16', 0.65);
    this.scene.add(hemi);

    const throneLight = new THREE.PointLight('#b4d8ff', 42, 42, 1.3);
    throneLight.position.set(0, 13.5, 0);
    this.scene.add(throneLight);

    const sheolLight = new THREE.PointLight('#ff5a22', 26, 22, 1.5);
    sheolLight.position.set(0, -7.2, 0);
    this.scene.add(sheolLight);

    const keyDir = new THREE.DirectionalLight('#ffe4b5', 1.15);
    keyDir.position.set(16, 20, 14);
    this.scene.add(keyDir);
  }

  private buildBackgroundStars(): void {
    const count = 2400;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 60 + Math.random() * 110;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = Math.random();
      const c = tint < 0.25 ? new THREE.Color('#ffdca8') : tint < 0.6 ? new THREE.Color('#b7d5ff') : new THREE.Color('#ffffff');
      const b = 0.45 + Math.random() * 0.55;
      colors[i * 3] = c.r * b;
      colors[i * 3 + 1] = c.g * b;
      colors[i * 3 + 2] = c.b * b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const starTex = makeRadialGlowTexture('rgba(255,255,255,1)', 'rgba(215,235,255,0.55)', 'rgba(0,0,0,0)');
    const mat = new THREE.PointsMaterial({
      size: 0.58,
      map: starTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
      depthWrite: false,
    });
    this.scene.add(new THREE.Points(geo, mat));
  }

  private buildExplodeGuides(): void {
    const mat = new THREE.LineBasicMaterial({
      color: '#d8b26e',
      transparent: true,
      opacity: 0.0,
    });
    const angles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2];
    for (const a of angles) {
      const x = Math.cos(a) * 10.35;
      const z = Math.sin(a) * 10.35;
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(x, -13, z),
        new THREE.Vector3(x, 18, z),
      ]);
      this.explodeGuides.add(new THREE.Line(geo, mat));
    }
    this.explodeGuides.visible = false;
  }

  private loadTexturesAndBuild(): void {
    const loader = new THREE.TextureLoader();
    const base = import.meta.env.BASE_URL || '/';

    let loaded = 0;
    const checkDone = () => {
      loaded++;
      if (loaded === 3) {
        this.buildAllLayers(albedo, elevation, waterMask);
        this.updateLuminaries();
        this.callbacks.onReady();
      }
    };

    const albedo = loader.load(`${base}textures/earth_albedo.jpg`, checkDone);
    albedo.colorSpace = THREE.SRGBColorSpace;
    albedo.anisotropy = 8;

    const elevation = loader.load(`${base}textures/earth_elevation.png`, checkDone);
    const waterMask = loader.load(`${base}textures/earth_water_mask.png`, checkDone);
  }

  private buildAllLayers(
    albedo: THREE.Texture,
    elevation: THREE.Texture,
    waterMask: THREE.Texture
  ): void {
    this.buildEarthLayer(albedo, elevation, waterMask);
    this.buildFirmamentLayer();
    this.buildWatersAboveLayer();
    this.buildThroneLayer();
    this.buildGatesWindowsLayer();
    this.buildLuminariesLayer();
    this.buildPillarsLayer();
    this.buildTehomLayer();
    this.buildSheolLayer();
    this.buildCutSectionCap();
    this.buildFloodFx();
  }

  private buildEarthLayer(
    albedo: THREE.Texture,
    elevation: THREE.Texture,
    waterMask: THREE.Texture
  ): void {
    const g = this.layers.earth;

    // High-subdivision circular disc for crisp 3D mountain relief
    const discGeo = new THREE.CircleGeometry(EARTH_RADIUS, 160, 0, Math.PI * 2);
    // Replace with high-density radial grid so interior vertices displace cleanly!
    const radialRings = 96;
    const radialSegs = 144;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let r = 0; r <= radialRings; r++) {
      const frac = r / radialRings;
      const rad = frac * EARTH_RADIUS;
      for (let s = 0; s <= radialSegs; s++) {
        const theta = (s / radialSegs) * Math.PI * 2;
        const x = Math.cos(theta) * rad;
        const z = Math.sin(theta) * rad;
        positions.push(x, 0, z);
        // u in [0,1] maps x in [-R, R]; v in [0,1] maps -z in [-R, R] (North at top of texture -> v=1 at z=-R)
        uvs.push(0.5 + x / (2 * EARTH_RADIUS), 0.5 - z / (2 * EARTH_RADIUS));
      }
    }
    const stride = radialSegs + 1;
    for (let r = 0; r < radialRings; r++) {
      for (let s = 0; s < radialSegs; s++) {
        const a = r * stride + s;
        const b = (r + 1) * stride + s;
        const c = (r + 1) * stride + (s + 1);
        const d = r * stride + (s + 1);
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }
    discGeo.dispose();
    const reliefGeo = new THREE.BufferGeometry();
    reliefGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    reliefGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    reliefGeo.setIndex(indices);
    reliefGeo.computeVertexNormals();

    this.earthMat = createEarthMaterial(albedo, elevation, waterMask, this.activeClipPlanes);
    this.earthMesh = new THREE.Mesh(reliefGeo, this.earthMat);
    this.earthMesh.userData = { type: 'earth', layerId: 'earth' };
    g.add(this.earthMesh);
    this.pickables.push(this.earthMesh);

    // Sculpted rocky Earth crust edge cylinder (y = 0 down to y = -1.05)
    const crustGeo = new THREE.CylinderGeometry(EARTH_RADIUS, EARTH_RADIUS * 0.96, 1.05, 96, 1, false);
    const crustMat = new THREE.MeshStandardMaterial({
      color: '#3c3127',
      roughness: 0.88,
      metalness: 0.08,
      clippingPlanes: this.activeClipPlanes,
    });
    const crust = new THREE.Mesh(crustGeo, crustMat);
    crust.position.y = -0.54;
    crust.userData = { type: 'layer', layerId: 'earth' };
    g.add(crust);

    // Antique brass horizon compass ring ("Circle of the Earth" — Isaiah 40:22, Prov 8:27)
    const ringGeo = new THREE.TorusGeometry(EARTH_RADIUS + 0.06, 0.13, 18, 128);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#c9a15a',
      roughness: 0.32,
      metalness: 0.78,
      clippingPlanes: this.activeClipPlanes,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.02;
    g.add(ring);

    // Interactive 3D Landmark Pins
    const pinMat = new THREE.MeshStandardMaterial({
      color: '#f5d78e',
      emissive: '#c88c2a',
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.8,
    });
    const stemMat = new THREE.MeshBasicMaterial({
      color: '#f0cc7c',
      transparent: true,
      opacity: 0.75,
    });

    for (const lm of LANDMARKS) {
      const pinGroup = new THREE.Group();
      const isCenter = lm.id === 'jerusalem';
      const stemH = isCenter ? 1.38 : (lm.id === 'ararat' || lm.id === 'sinai' ? 0.92 : 0.62);
      pinGroup.position.set(lm.x, 0.12, lm.z);

      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, stemH, 8), stemMat);
      stem.position.y = stemH / 2;
      pinGroup.add(stem);

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(isCenter ? 0.15 : 0.105, 0),
        pinMat
      );
      gem.position.y = stemH + 0.08;
      gem.userData = { type: 'landmark', landmark: lm };
      pinGroup.add(gem);
      this.pickables.push(gem);

      // Subtle glowing base ring on Jerusalem
      if (isCenter) {
        const halo = new THREE.Mesh(
          new THREE.RingGeometry(0.16, 0.28, 32),
          new THREE.MeshBasicMaterial({
            color: '#ffd978',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.72,
          })
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.05;
        pinGroup.add(halo);
      }

      const label = makeLabelSprite(lm.name.split(' & ')[0].replace(' (Horeb)', ''));
      label.position.set(0, stemH + 0.42, 0);
      label.userData = { type: 'landmark', landmark: lm };
      pinGroup.add(label);

      g.add(pinGroup);
    }
  }

  private buildFirmamentLayer(): void {
    const g = this.layers.firmament;
    const domeGeo = new THREE.SphereGeometry(DOME_RADIUS, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2);
    this.firmamentMat = createFirmamentMaterial(this.activeClipPlanes);
    const dome = new THREE.Mesh(domeGeo, this.firmamentMat);
    dome.userData = { type: 'layer', layerId: 'firmament' };
    g.add(dome);
    this.pickables.push(dome);

    // Subtle golden structural meridian ribs (4 cardinal arches)
    const ribMat = new THREE.MeshStandardMaterial({
      color: '#d8b26e',
      emissive: '#6e5220',
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.85,
      transparent: true,
      opacity: 0.42,
      clippingPlanes: this.activeClipPlanes,
    });
    for (let i = 0; i < 4; i++) {
      const archGeo = new THREE.TorusGeometry(DOME_RADIUS + 0.02, 0.032, 10, 96, Math.PI);
      const arch = new THREE.Mesh(archGeo, ribMat);
      arch.rotation.y = (i * Math.PI) / 4;
      g.add(arch);
    }
  }

  private buildWatersAboveLayer(): void {
    const g = this.layers.watersAbove;
    // Translucent celestial ocean canopy arching above the Firmament
    const geo = new THREE.SphereGeometry(DOME_RADIUS + 0.95, 72, 36, 0, Math.PI * 2, 0, Math.PI * 0.46);
    this.watersAboveMat = createWatersAboveMaterial(this.activeClipPlanes);
    const mesh = new THREE.Mesh(geo, this.watersAboveMat);
    mesh.userData = { type: 'layer', layerId: 'watersAbove' };
    g.add(mesh);

    // Luminous cerulean floating ring crest around the upper waters
    const crestGeo = new THREE.TorusGeometry(8.9, 0.11, 14, 96);
    const crestMat = new THREE.MeshBasicMaterial({
      color: '#5ec6ff',
      transparent: true,
      opacity: 0.35,
      clippingPlanes: this.activeClipPlanes,
    });
    const crest = new THREE.Mesh(crestGeo, crestMat);
    crest.rotation.x = Math.PI / 2;
    crest.position.y = 6.2;
    g.add(crest);
  }

  private buildThroneLayer(): void {
    const g = this.layers.throne;
    const baseY = 12.1;

    // Glowing Sapphire Pavement & Crystal Sea disc (Exod 24:10, Rev 4:6)
    const discGeo = new THREE.CircleGeometry(7.2, 96);
    this.throneMat = createThroneMaterial(this.activeClipPlanes);
    const disc = new THREE.Mesh(discGeo, this.throneMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = baseY;
    disc.userData = { type: 'layer', layerId: 'throne' };
    g.add(disc);
    this.pickables.push(disc);

    // Emerald Rainbow Arch over the Throne (Revelation 4:3)
    const bowGeo = new THREE.TorusGeometry(2.35, 0.085, 16, 80, Math.PI);
    const bowMat = new THREE.MeshBasicMaterial({
      color: '#34e8a6',
      transparent: true,
      opacity: 0.78,
      clippingPlanes: this.activeClipPlanes,
    });
    const bow = new THREE.Mesh(bowGeo, bowMat);
    bow.position.set(0, baseY + 0.15, 0);
    g.add(bow);

    // Radiant Crystalline Throne core
    const throneCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.68, 1),
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: '#ffdf9a',
        emissiveIntensity: 1.5,
        roughness: 0.1,
        metalness: 0.2,
      })
    );
    throneCore.position.set(0, baseY + 0.95, 0);
    g.add(throneCore);

    const glowTex = makeRadialGlowTexture(
      'rgba(255, 248, 220, 0.95)',
      'rgba(120, 210, 255, 0.42)',
      'rgba(0, 0, 0, 0)'
    );
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      })
    );
    halo.position.set(0, baseY + 0.95, 0);
    halo.scale.set(6.2, 6.2, 1);
    g.add(halo);

    // Concentric rotating Cherubim / Ophanim golden wheel rings (Ezekiel 1)
    const wheelMat = new THREE.MeshBasicMaterial({
      color: '#f2cf82',
      transparent: true,
      opacity: 0.52,
      clippingPlanes: this.activeClipPlanes,
    });
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.03, 12, 96), wheelMat);
    ringA.position.set(0, baseY + 0.45, 0);
    ringA.rotation.x = Math.PI / 2 + 0.22;
    g.add(ringA);
    this.throneRings.push(ringA);

    const ringB = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.025, 12, 96), wheelMat);
    ringB.position.set(0, baseY + 0.35, 0);
    ringB.rotation.x = Math.PI / 2 - 0.18;
    g.add(ringB);
    this.throneRings.push(ringB);
  }

  private buildGatesWindowsLayer(): void {
    const g = this.layers.gatesWindows;

    // 1. Enoch's 6 Eastern & 6 Western Gates of Heaven along the horizon rim (1 Enoch 72)
    const gateFrameGeo = new THREE.TorusGeometry(0.46, 0.065, 10, 24, Math.PI);
    for (let side = 0; side < 2; side++) {
      // side 0 = East (+X), side 1 = West (-X)
      const baseAngle = side === 0 ? 0 : Math.PI;
      for (let gateNum = 1; gateNum <= 6; gateNum++) {
        // Spread from South (+35 deg) to North (-35 deg)
        const spread = ((gateNum - 3.5) / 2.5) * 0.62;
        const ang = side === 0 ? baseAngle - spread : baseAngle + spread;
        const mat = new THREE.MeshStandardMaterial({
          color: '#e5bc6e',
          emissive: '#b87c20',
          emissiveIntensity: 0.45,
          roughness: 0.25,
          metalness: 0.85,
          clippingPlanes: this.activeClipPlanes,
        });
        const arch = new THREE.Mesh(gateFrameGeo, mat);
        arch.position.set(Math.cos(ang) * (DOME_RADIUS - 0.05), 0.12, Math.sin(ang) * (DOME_RADIUS - 0.05));
        arch.lookAt(0, 0.12, 0);
        arch.userData = { type: 'layer', layerId: 'gatesWindows' };
        g.add(arch);
        this.gateMeshes.push({ mesh: arch, gateNum });
      }
    }

    // 2. 8 Ornate Golden-Framed Latticed Windows of Heaven embedded on the upper Firmament (Gen 7:11, Mal 3:10)
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#e6c274',
      emissive: '#8f651d',
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.85,
      clippingPlanes: this.activeClipPlanes,
    });
    for (let i = 0; i < 8; i++) {
      const az = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const elev = 0.86; // ~49 deg up the dome
      const r = DOME_RADIUS - 0.02;
      const x = r * Math.cos(elev) * Math.cos(az);
      const y = r * Math.sin(elev);
      const z = r * Math.cos(elev) * Math.sin(az);

      const winGroup = new THREE.Group();
      winGroup.position.set(x, y, z);
      winGroup.lookAt(0, 0, 0);

      // Glowing translucent crystal portal pane
      const paneMat = new THREE.MeshStandardMaterial({
        color: '#8ad4ff',
        emissive: '#3e9eff',
        emissiveIntensity: 0.75,
        roughness: 0.1,
        metalness: 0.2,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        clippingPlanes: this.activeClipPlanes,
      });
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.72), paneMat);
      pane.userData = { type: 'layer', layerId: 'gatesWindows' };
      winGroup.add(pane);
      this.windowMeshes.push(pane);

      // Delicate golden lattice frame (top, bottom, left, right + center mullions)
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.055, 0.06), frameMat);
      topBar.position.y = 0.36;
      const botBar = topBar.clone();
      botBar.position.y = -0.36;
      const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.76, 0.06), frameMat);
      leftBar.position.x = -0.5;
      const rightBar = leftBar.clone();
      rightBar.position.x = 0.5;
      const midV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 0.05), frameMat);
      const midH = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.03, 0.05), frameMat);
      winGroup.add(topBar, botBar, leftBar, rightBar, midV, midH);

      g.add(winGroup);
    }

    // 3. Storehouses of Snow, Hail & Wind crystalline vaults at the 4 cardinal outer edges (Job 38:22)
    const vaultGeo = new THREE.IcosahedronGeometry(0.55, 0);
    const vaultMat = new THREE.MeshStandardMaterial({
      color: '#d4f0ff',
      emissive: '#3e84b8',
      emissiveIntensity: 0.45,
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.85,
      clippingPlanes: this.activeClipPlanes,
    });
    const cardinals = [
      [0, 1.4, -9.8], // North (Snow & Hail)
      [0, 1.4, 9.8],  // South (Chambers of the South)
      [9.8, 1.4, 0],  // East Winds
      [-9.8, 1.4, 0], // West Winds
    ];
    for (const [cx, cy, cz] of cardinals) {
      const v = new THREE.Mesh(vaultGeo, vaultMat);
      v.position.set(cx, cy, cz);
      v.scale.set(1.1, 0.75, 1.1);
      v.userData = { type: 'layer', layerId: 'gatesWindows' };
      g.add(v);
    }
  }

  private buildLuminariesLayer(): void {
    const g = this.layers.luminaries;

    // 1. Sun orb + corona halo + subtle golden light cone
    this.sunMat = createSunMaterial();
    const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(0.56, 36, 36), this.sunMat);
    sunOrb.userData = { type: 'layer', layerId: 'luminaries' };
    this.sunGroup.add(sunOrb);
    this.pickables.push(sunOrb);

    const sunGlowTex = makeRadialGlowTexture(
      'rgba(255, 250, 215, 0.98)',
      'rgba(255, 190, 75, 0.42)',
      'rgba(255, 130, 20, 0)'
    );
    const sunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunGlowTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      })
    );
    sunHalo.scale.set(3.8, 3.8, 1);
    this.sunGroup.add(sunHalo);

    const beamGeo = new THREE.ConeGeometry(3.8, 4.6, 32, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffda88',
      transparent: true,
      opacity: 0.065,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.sunBeam = new THREE.Mesh(beamGeo, beamMat);
    this.sunBeam.position.y = -2.3;
    this.sunGroup.add(this.sunBeam);
    g.add(this.sunGroup);

    // 2. Moon silver-pearl orb + subtle halo
    const moonGeo = new THREE.SphereGeometry(0.36, 32, 32);
    const moonMat = new THREE.MeshStandardMaterial({
      color: '#e5ecf8',
      emissive: '#8fb4e8',
      emissiveIntensity: 0.65,
      roughness: 0.45,
      metalness: 0.1,
    });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonMesh.userData = { type: 'layer', layerId: 'luminaries' };
    const moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeRadialGlowTexture(
          'rgba(235, 245, 255, 0.85)',
          'rgba(140, 185, 245, 0.25)',
          'rgba(0, 0, 0, 0)'
        ),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      })
    );
    moonHalo.scale.set(2.1, 2.1, 1);
    this.moonMesh.add(moonHalo);
    g.add(this.moonMesh);
    this.pickables.push(this.moonMesh);

    // 3. Fixed Stars embedded on inner Firmament + Biblical Constellations (Job 9:9, 38:31–32)
    const starCount = 1800;
    const sPos = new Float32Array(starCount * 3);
    const sCol = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const az = Math.random() * Math.PI * 2;
      const elev = 0.08 + Math.random() * (Math.PI / 2 - 0.1);
      const r = DOME_RADIUS - 0.22;
      sPos[i * 3] = r * Math.cos(elev) * Math.cos(az);
      sPos[i * 3 + 1] = r * Math.sin(elev);
      sPos[i * 3 + 2] = r * Math.cos(elev) * Math.sin(az);

      const c = Math.random() < 0.3 ? new THREE.Color('#ffe0a3') : new THREE.Color('#d2e6ff');
      sCol[i * 3] = c.r;
      sCol[i * 3 + 1] = c.g;
      sCol[i * 3 + 2] = c.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
    const domeStarTex = makeRadialGlowTexture('rgba(255,255,255,1)', 'rgba(200,228,255,0.5)', 'rgba(0,0,0,0)');
    const starMat = new THREE.PointsMaterial({
      size: 0.28,
      map: domeStarTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      clippingPlanes: this.activeClipPlanes,
    });
    this.starFieldGroup.add(new THREE.Points(starGeo, starMat));

    // Constellation golden lines (Orion, Pleiades, Bear, Mazzaroth band)
    const constLineMat = new THREE.LineBasicMaterial({
      color: '#e6c37a',
      transparent: true,
      opacity: 0.38,
      clippingPlanes: this.activeClipPlanes,
    });
    const toDome = (azDeg: number, elevDeg: number) => {
      const az = THREE.MathUtils.degToRad(azDeg);
      const el = THREE.MathUtils.degToRad(elevDeg);
      const r = DOME_RADIUS - 0.28;
      return new THREE.Vector3(r * Math.cos(el) * Math.cos(az), r * Math.sin(el), r * Math.cos(el) * Math.sin(az));
    };
    const constellations: [number, number][][] = [
      // Orion
      [[20, 44], [28, 42], [25, 34], [21, 34], [17, 34], [14, 24], [27, 25], [25, 34]],
      // Ursa Major (The Bear)
      [[190, 56], [202, 59], [214, 60], [224, 56], [234, 58], [237, 50], [225, 49], [224, 56]],
      // Pleiades cluster
      [[64, 48], [67, 50], [70, 48], [68, 45], [64, 48]],
    ];
    for (const chain of constellations) {
      const pts = chain.map(([a, e]) => toDome(a, e));
      this.starFieldGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), constLineMat));
    }

    // 7 Wandering Stars (Jude 1:13, 1 Enoch 18)
    const wanderMat = new THREE.MeshBasicMaterial({ color: '#ff8a5c' });
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), wanderMat);
      const p = toDome(i * 51 + 15, 28 + (i % 3) * 14);
      m.position.copy(p);
      this.starFieldGroup.add(m);
    }

    g.add(this.starFieldGroup);
  }

  private buildPillarsLayer(): void {
    const g = this.layers.pillars;
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#4e463e',
      roughness: 0.85,
      metalness: 0.12,
      clippingPlanes: this.activeClipPlanes,
    });
    const capMat = new THREE.MeshStandardMaterial({
      color: '#736555',
      roughness: 0.72,
      metalness: 0.2,
      clippingPlanes: this.activeClipPlanes,
    });

    // 10 monumental outer fluted pillars + 1 massive central foundation column
    const pillarPositions: [number, number, number][] = [[0, 0, 1.35]];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.18;
      pillarPositions.push([Math.cos(a) * 6.8, Math.sin(a) * 6.8, 0.72]);
    }

    for (const [px, pz, rad] of pillarPositions) {
      const col = new THREE.Group();
      col.position.set(px, 0, pz);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.82, rad, 5.75, 16), stoneMat);
      shaft.position.y = -3.88;
      shaft.userData = { type: 'layer', layerId: 'pillars' };
      col.add(shaft);
      this.pickables.push(shaft);

      const capital = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.28, rad * 0.86, 0.55, 16), capMat);
      capital.position.y = -1.15;
      col.add(capital);

      const base = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.05, rad * 1.38, 0.65, 16), capMat);
      base.position.y = -6.58;
      col.add(base);

      g.add(col);
    }
  }

  private buildTehomLayer(): void {
    const g = this.layers.tehom;
    this.tehomMat = createTehomMaterial(this.activeClipPlanes);

    // Primordial subterranean ocean chamber between y = -1.25 and y = -4.6
    const geo = new THREE.CylinderGeometry(9.6, 8.8, 3.1, 80, 1, false);
    const mesh = new THREE.Mesh(geo, this.tehomMat);
    mesh.position.y = -2.85;
    mesh.userData = { type: 'layer', layerId: 'tehom' };
    g.add(mesh);
    this.pickables.push(mesh);
  }

  private buildSheolLayer(): void {
    const g = this.layers.sheol;
    this.sheolMat = createSheolMaterial(this.activeClipPlanes);

    // Deep subterranean Sheol cavern bowl beneath the pillars (y = -6.7 to -9.4)
    const bowlGeo = new THREE.CylinderGeometry(8.5, 6.2, 2.5, 72, 1, false);
    const bowl = new THREE.Mesh(bowlGeo, this.sheolMat);
    bowl.position.y = -7.95;
    bowl.userData = { type: 'layer', layerId: 'sheol' };
    g.add(bowl);
    this.pickables.push(bowl);

    // Subtle glowing marker domes for Enoch's 4 Hollow Chambers of Souls (1 Enoch 22)
    const chambers: { pos: [number, number, number]; color: string }[] = [
      { pos: [-4.2, -6.68, -1.8], color: '#6be0ff' }, // Righteous (bright spring of water)
      { pos: [-1.7, -6.68, -2.5], color: '#f2ca70' }, // Waiting souls
      { pos: [1.8, -6.68, -2.4], color: '#ff642e' },  // Judgment chamber
      { pos: [4.2, -6.68, -1.7], color: '#d42c1a' },  // Abyssal chamber
    ];
    for (const ch of chambers) {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.85, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: ch.color,
          transparent: true,
          opacity: 0.42,
          clippingPlanes: this.activeClipPlanes,
        })
      );
      dome.position.set(...ch.pos);
      g.add(dome);
    }
  }

  private buildCutSectionCap(): void {
    // Clean geological strata cross-section slab at z = 0, visible only in Cut Open mode!
    const g = this.cutSectionGroup;
    g.visible = false;

    // Earth crust strata strip (y = 0 to -1.05, width 20)
    const crustCap = new THREE.Mesh(
      new THREE.PlaneGeometry(EARTH_RADIUS * 2, 1.05),
      new THREE.MeshStandardMaterial({
        color: '#5a4838',
        roughness: 0.9,
        side: THREE.DoubleSide,
      })
    );
    crustCap.position.set(0, -0.54, 0.002);
    g.add(crustCap);

    // Subtle golden cut-line rim along the Firmament arch at z = 0
    const archRim = new THREE.Mesh(
      new THREE.TorusGeometry(DOME_RADIUS, 0.055, 12, 96, Math.PI),
      new THREE.MeshBasicMaterial({ color: '#8cc4ff', transparent: true, opacity: 0.85 })
    );
    archRim.position.set(0, 0, 0.01);
    g.add(archRim);

    // Subtle cyan cut-line rim along Waters Above arch
    const waterRim = new THREE.Mesh(
      new THREE.TorusGeometry(DOME_RADIUS + 0.95, 0.06, 12, 96, Math.PI * 0.92),
      new THREE.MeshBasicMaterial({ color: '#58c4ff', transparent: true, opacity: 0.65 })
    );
    waterRim.rotation.z = Math.PI * 0.04;
    waterRim.position.set(0, 0, 0.01);
    g.add(waterRim);
  }

  private buildFloodFx(): void {
    this.floodFxGroup.visible = false;

    // 1. Falling Celestial Rain Curtains from the Windows of Heaven
    const rainCount = 900;
    const rainPos = new Float32Array(rainCount * 3);
    this.rainVelocities = new Float32Array(rainCount);
    for (let i = 0; i < rainCount; i++) {
      const winIdx = i % 8;
      const az = (winIdx / 8) * Math.PI * 2 + Math.PI / 8 + (Math.random() - 0.5) * 0.25;
      const rad = 5.4 + (Math.random() - 0.5) * 2.2;
      rainPos[i * 3] = Math.cos(az) * rad;
      rainPos[i * 3 + 1] = Math.random() * 7.6;
      rainPos[i * 3 + 2] = Math.sin(az) * rad;
      this.rainVelocities[i] = 4.5 + Math.random() * 4.5;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const dropTex = makeRadialGlowTexture('rgba(220,248,255,0.95)', 'rgba(90,195,255,0.45)', 'rgba(0,0,0,0)');
    this.rainParticles = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({
        color: '#aee6ff',
        size: 0.34,
        map: dropTex,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.floodFxGroup.add(this.rainParticles);

    // Translucent celestial waterfall curtains descending from each open Window of Heaven
    const curtainMat = new THREE.MeshBasicMaterial({
      color: '#72d4ff',
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 8; i++) {
      const az = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const rad = 6.5;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.95, 7.6, 16, 1, true), curtainMat);
      col.position.set(Math.cos(az) * rad, 3.8, Math.sin(az) * rad);
      this.floodFxGroup.add(col);
    }

    // 2. Surging Fountains of the Great Deep erupting upward from Tehom
    const geyserCount = 600;
    const gPos = new Float32Array(geyserCount * 3);
    this.geyserVelocities = new Float32Array(geyserCount);
    for (let i = 0; i < geyserCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 2.0 + Math.random() * 7.2;
      gPos[i * 3] = Math.cos(ang) * rad;
      gPos[i * 3 + 1] = -2.2 + Math.random() * 3.8;
      gPos[i * 3 + 2] = Math.sin(ang) * rad;
      this.geyserVelocities[i] = 2.5 + Math.random() * 3.2;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    this.geyserParticles = new THREE.Points(
      gGeo,
      new THREE.PointsMaterial({
        color: '#5ce8ff',
        size: 0.38,
        map: dropTex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.floodFxGroup.add(this.geyserParticles);
  }

  // Public API for UI controls
  public setDayAndHour(dayOfYear: number, solarHour: number): void {
    this.dayOfYear = dayOfYear;
    this.solarHour = solarHour;
    this.updateLuminaries();
  }

  private updateLuminaries(): void {
    if (!this.moonMesh) return;
    const gateInfo = getEnochGateForDay(this.dayOfYear);
    const sunRadius = gateInfo.radiusFrac * 8.6;
    // Solar Noon (12:00) places Sun near the Jerusalem meridian (+Z / south-overhead arc)
    const sunAngle = ((this.solarHour - 6) / 24) * Math.PI * 2;
    const sx = Math.cos(sunAngle) * sunRadius;
    const sz = Math.sin(sunAngle) * sunRadius;
    const sy = 4.55 + (1.0 - gateInfo.radiusFrac) * 1.1;

    this.sunGroup.position.set(sx, sy, sz);

    // Moon orbits slightly slower (29.5-day synodic cycle)
    const moonPhaseOffset = ((this.dayOfYear % 29.5) / 29.5) * Math.PI * 2;
    const moonAngle = sunAngle + Math.PI + moonPhaseOffset;
    const moonRadius = 4.8 + Math.sin(moonPhaseOffset) * 1.4;
    const mx = Math.cos(moonAngle) * moonRadius;
    const mz = Math.sin(moonAngle) * moonRadius;
    const my = 4.15;
    this.moonMesh.position.set(mx, my, mz);

    // Highlight active Enoch Gate
    for (const g of this.gateMeshes) {
      const mat = g.mesh.material as THREE.MeshStandardMaterial;
      const isCurrent = g.gateNum === gateInfo.gate;
      mat.emissiveIntensity = isCurrent ? 1.65 : 0.35;
      mat.color.set(isCurrent ? '#ffe7a6' : '#c79e55');
    }

    if (this.earthMat) {
      this.earthMat.uniforms.uSunPos.value.set(sx, sy + this.layers.luminaries.position.y, sz);
      this.earthMat.uniforms.uMoonPos.value.set(mx, my + this.layers.luminaries.position.y, mz);
    }
    if (this.firmamentMat) {
      this.firmamentMat.uniforms.uSunPos.value.set(sx, sy + this.layers.luminaries.position.y, sz);
    }
  }

  public setLayerVisible(id: LayerId, visible: boolean): void {
    this.layers[id].visible = visible;
  }

  public setExplode(fraction: number): void {
    this.explodeTarget = THREE.MathUtils.clamp(fraction, 0, 1);
    if (this.explodeTarget > 0.35 && this.camera.position.length() < 42) {
      const dir = this.camera.position.clone().normalize();
      const targetDist = 36 + this.explodeTarget * 12;
      this.flyTo(dir.multiplyScalar(targetDist), new THREE.Vector3(0, 1.5, 0), 0.75);
    }
  }

  public setFloodLevel(level: number): void {
    this.floodTarget = THREE.MathUtils.clamp(level, 0, 1);
    this.floodFxGroup.visible = this.floodTarget > 0.02;
  }

  public setFollowMode(mode: 'none' | 'sun' | 'moon'): void {
    this.followMode = mode;
    if (mode !== 'none') {
      this.camAnim.active = false;
    }
  }

  public getFollowMode(): 'none' | 'sun' | 'moon' {
    return this.followMode;
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.followMode = 'none';

    const shouldCut = preset === 'cut';
    this.setCutOpen(shouldCut);

    let toPos = new THREE.Vector3(17.5, 13.8, 22.5);
    let toTarget = new THREE.Vector3(0, 1.4, 0);

    switch (preset) {
      case 'whole':
        toPos.set(21.5, 15.2, 29.8);
        toTarget.set(0, 1.2, 0);
        break;
      case 'above':
        toPos.set(0.01, 31.0, 4.2);
        toTarget.set(0, 0, 0);
        break;
      case 'cut':
        toPos.set(7.4, 2.4, 32.5);
        toTarget.set(0, 1.1, 0);
        break;
      case 'earth':
        // Stand on Jerusalem looking across the horizon & UP at the glowing Firmament, Sun, Moon & Gates!
        toPos.set(0.4, 0.72, 2.9);
        toTarget.set(-1.2, 3.6, -6.8);
        break;
      case 'throne':
        toPos.set(8.2, 17.5, 11.2);
        toTarget.set(0, 10.2, 0);
        break;
    }

    this.flyTo(toPos, toTarget, 1.15);
  }

  public flyToLandmark(lm: LandmarkInfo): void {
    this.followMode = 'none';
    this.setCutOpen(false);
    const target = new THREE.Vector3(lm.x, 0.4, lm.z);
    const pos = new THREE.Vector3(lm.x + 3.4, 4.2, lm.z + 4.8);
    this.flyTo(pos, target, 1.05);
  }

  private flyTo(toPos: THREE.Vector3, toTarget: THREE.Vector3, duration = 1.1): void {
    this.camAnim = {
      active: true,
      t: 0,
      duration,
      fromPos: this.camera.position.clone(),
      toPos,
      fromTarget: this.controls.target.clone(),
      toTarget,
    };
  }

  public setCutOpen(enabled: boolean): void {
    if (this.isCutOpen === enabled) return;
    this.isCutOpen = enabled;
    this.activeClipPlanes.length = 0;
    if (enabled) {
      this.activeClipPlanes.push(this.cutPlane);
    }
    this.cutSectionGroup.visible = enabled;
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointerleave', () => this.callbacks.onHover(null));
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    // Cancel active camera transition if user manually grabs the orbit
    this.camAnim.active = false;
  };

  private onPointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return; // Drag, not click

    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (hits.length === 0) return;

    const hit = hits[0].object;
    if (hit.userData?.type === 'landmark') {
      this.callbacks.onSelectLandmark(hit.userData.landmark as LandmarkInfo);
    } else if (hit.userData?.layerId) {
      this.callbacks.onSelectLayer(hit.userData.layerId as LayerId);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    this.updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (hits.length === 0) {
      this.callbacks.onHover(null);
      return;
    }

    const first = hits[0];
    const ud = first.object.userData;
    if (ud?.type === 'landmark') {
      const lm = ud.landmark as LandmarkInfo;
      this.callbacks.onHover({
        title: lm.name,
        subtitle: lm.subtitle,
        meta: `${lm.translit} · Click to inspect Scripture`,
        clientX: e.clientX,
        clientY: e.clientY,
      });
    } else if (ud?.type === 'earth') {
      const pt = first.point;
      const dist = Math.hypot(pt.x, pt.z);
      const degFromJerusalem = ((dist / EARTH_RADIUS) * 160).toFixed(1);
      // Local solar time based on angle difference to Sun
      const ptAng = Math.atan2(pt.z, pt.x);
      const sunAng = Math.atan2(this.sunGroup.position.z, this.sunGroup.position.x);
      let diffHours = ((ptAng - sunAng) / (Math.PI * 2)) * 24 + 12;
      diffHours = ((diffHours % 24) + 24) % 24;
      const hh = Math.floor(diffHours).toString().padStart(2, '0');
      const mm = Math.floor((diffHours % 1) * 60).toString().padStart(2, '0');
      this.callbacks.onHover({
        title: 'Circle of the Earth (Eretz)',
        subtitle: `${degFromJerusalem}° arc from Jerusalem`,
        meta: `Local Solar Time ${hh}:${mm} · Click to inspect`,
        clientX: e.clientX,
        clientY: e.clientY,
      });
    } else if (ud?.layerId) {
      const names: Record<LayerId, string> = {
        throne: 'Highest Heaven & Sapphire Throne',
        watersAbove: 'Waters Above the Firmament',
        firmament: 'The Firmament (Raqia)',
        gatesWindows: 'Windows & Gates of Heaven',
        luminaries: 'Sun, Moon & Stars',
        earth: 'The Earth (Eretz)',
        pillars: 'Pillars of the Earth',
        tehom: 'The Great Deep (Tehom)',
        sheol: 'Sheol & Chambers of Souls',
      };
      this.callbacks.onHover({
        title: names[ud.layerId as LayerId],
        subtitle: 'Cosmic Tier',
        meta: 'Click to read Scripture & 1 Enoch',
        clientX: e.clientX,
        clientY: e.clientY,
      });
    }
  };

  private updatePointer(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private animate = (): void => {
    this.animFrameId = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // Smooth Lifted Apart interpolation
    this.explodeCurrent = THREE.MathUtils.lerp(this.explodeCurrent, this.explodeTarget, 1 - Math.exp(-dt * 7));
    (Object.keys(this.layers) as LayerId[]).forEach((id) => {
      this.layers[id].position.y = EXPLODE_OFFSETS[id] * this.explodeCurrent;
    });
    if (this.explodeGuides.children.length > 0) {
      this.explodeGuides.visible = this.explodeCurrent > 0.02;
      const line = this.explodeGuides.children[0] as THREE.Line;
      (line.material as THREE.LineBasicMaterial).opacity = this.explodeCurrent * 0.28;
    }

    // Smooth Flood level interpolation
    this.floodCurrent = THREE.MathUtils.lerp(this.floodCurrent, this.floodTarget, 1 - Math.exp(-dt * 4));
    if (this.earthMat) {
      this.earthMat.uniforms.uTime.value = this.elapsed;
      this.earthMat.uniforms.uFloodLevel.value = this.floodCurrent;
    }
    if (this.firmamentMat) {
      this.firmamentMat.uniforms.uTime.value = this.elapsed;
      this.firmamentMat.uniforms.uFloodLevel.value = this.floodCurrent;
    }
    if (this.watersAboveMat) {
      this.watersAboveMat.uniforms.uTime.value = this.elapsed;
      this.watersAboveMat.uniforms.uFloodLevel.value = this.floodCurrent;
    }
    if (this.throneMat) this.throneMat.uniforms.uTime.value = this.elapsed;
    if (this.tehomMat) {
      this.tehomMat.uniforms.uTime.value = this.elapsed;
      this.tehomMat.uniforms.uFloodLevel.value = this.floodCurrent;
    }
    if (this.sheolMat) this.sheolMat.uniforms.uTime.value = this.elapsed;
    if (this.sunMat) this.sunMat.uniforms.uTime.value = this.elapsed;

    // Gentle celestial rotations
    this.starFieldGroup.rotation.y = this.elapsed * 0.015;
    if (this.throneRings.length === 2) {
      this.throneRings[0].rotation.z = this.elapsed * 0.16;
      this.throneRings[1].rotation.z = -this.elapsed * 0.11;
    }

    // Windows of Heaven glow brighter during Flood
    for (const w of this.windowMeshes) {
      const m = w.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = 0.65 + this.floodCurrent * 1.9;
    }

    // Animate Flood rain & geysers
    if (this.floodFxGroup.visible && this.rainParticles && this.geyserParticles) {
      const rAttr = this.rainParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < rAttr.count; i++) {
        let y = rAttr.getY(i) - this.rainVelocities[i] * dt;
        if (y < 0.15) y = 7.6;
        rAttr.setY(i, y);
      }
      rAttr.needsUpdate = true;

      const gAttr = this.geyserParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < gAttr.count; i++) {
        let y = gAttr.getY(i) + this.geyserVelocities[i] * dt;
        if (y > 2.2) y = -2.4;
        gAttr.setY(i, y);
      }
      gAttr.needsUpdate = true;
    }

    // Camera transition
    if (this.camAnim.active) {
      this.camAnim.t += dt / this.camAnim.duration;
      const p = Math.min(1, this.camAnim.t);
      const ease = 1 - Math.pow(1 - p, 3); // Cubic ease-out
      this.camera.position.lerpVectors(this.camAnim.fromPos, this.camAnim.toPos, ease);
      this.controls.target.lerpVectors(this.camAnim.fromTarget, this.camAnim.toTarget, ease);
      if (p >= 1) this.camAnim.active = false;
    } else if (this.followMode === 'sun') {
      const wp = new THREE.Vector3();
      this.sunGroup.getWorldPosition(wp);
      this.controls.target.lerp(wp, 0.08);
      const desired = wp.clone().add(new THREE.Vector3(4.5, 2.8, 5.2));
      this.camera.position.lerp(desired, 0.045);
    } else if (this.followMode === 'moon') {
      const wp = new THREE.Vector3();
      this.moonMesh.getWorldPosition(wp);
      this.controls.target.lerp(wp, 0.08);
      const desired = wp.clone().add(new THREE.Vector3(3.6, 2.2, 4.4));
      this.camera.position.lerp(desired, 0.045);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }
}
