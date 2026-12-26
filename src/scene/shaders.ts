import * as THREE from 'three';

export interface EarthUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uAlbedo: THREE.IUniform<THREE.Texture>;
  uElevation: THREE.IUniform<THREE.Texture>;
  uWaterMask: THREE.IUniform<THREE.Texture>;
  uSunPos: THREE.IUniform<THREE.Vector3>;
  uMoonPos: THREE.IUniform<THREE.Vector3>;
  uTime: THREE.IUniform<number>;
  uFloodLevel: THREE.IUniform<number>;
  uDaylightBoost: THREE.IUniform<number>;
}

export function createEarthMaterial(
  albedo: THREE.Texture,
  elevation: THREE.Texture,
  waterMask: THREE.Texture,
  clippingPlanes: THREE.Plane[]
): THREE.ShaderMaterial {
  const uniforms: EarthUniforms = {
    uAlbedo: { value: albedo },
    uElevation: { value: elevation },
    uWaterMask: { value: waterMask },
    uSunPos: { value: new THREE.Vector3(4.5, 4.8, 0) },
    uMoonPos: { value: new THREE.Vector3(-4.5, 4.3, 0) },
    uTime: { value: 0 },
    uFloodLevel: { value: 0 },
    uDaylightBoost: { value: 1.0 },
  };

  return new THREE.ShaderMaterial({
    uniforms,
    clipping: true,
    clippingPlanes,
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      uniform sampler2D uElevation;
      uniform sampler2D uWaterMask;
      uniform float uFloodLevel;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vElev;
      varying float vWater;

      void main() {
        vUv = uv;
        float elev = texture2D(uElevation, uv).r;
        float wMask = texture2D(uWaterMask, uv).r;
        vElev = elev;
        vWater = wMask;

        // Taper near outer disc rim so it meets the brass ring cleanly
        vec2 centered = uv * 2.0 - 1.0;
        float r = length(centered);
        float rimFade = 1.0 - smoothstep(0.88, 0.99, r);

        vec3 pos = position;
        float h = elev * 0.62 * (1.0 - wMask * 0.92) * rimFade;
        // Raise water floor slightly in flood mode
        float floodH = uFloodLevel * 0.36 * rimFade;
        pos.y += max(h, floodH);

        vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPosition.xyz;
        vec4 mvPosition = viewMatrix * worldPosition;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      uniform sampler2D uAlbedo;
      uniform sampler2D uElevation;
      uniform sampler2D uWaterMask;
      uniform vec3 uSunPos;
      uniform vec3 uMoonPos;
      uniform float uTime;
      uniform float uFloodLevel;
      uniform float uDaylightBoost;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vElev;
      varying float vWater;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        #include <clipping_planes_fragment>

        vec3 baseCol = texture2D(uAlbedo, vUv).rgb;
        float texel = 1.0 / 1024.0;
        float eL = texture2D(uElevation, vUv - vec2(texel, 0.0)).r;
        float eR = texture2D(uElevation, vUv + vec2(texel, 0.0)).r;
        float eD = texture2D(uElevation, vUv - vec2(0.0, texel)).r;
        float eU = texture2D(uElevation, vUv + vec2(0.0, texel)).r;

        // Relief normal
        vec3 N = normalize(vec3((eL - eR) * 4.5, 1.0, (eD - eU) * 4.5));

        // Flood coverage: submerges terrain below uFloodLevel * 0.62
        float floodThresh = uFloodLevel * 0.62;
        float flooded = smoothstep(floodThresh + 0.04, floodThresh - 0.02, vElev) * step(0.01, uFloodLevel);
        float isWater = clamp(max(vWater, flooded), 0.0, 1.0);
        float shoreFoam = smoothstep(0.05, 0.0, abs(vElev - floodThresh)) * step(0.02, uFloodLevel) * (1.0 - vWater);

        // Animated water waves
        vec2 wp = vWorldPos.xz * 2.2;
        float w1 = noise(wp + vec2(uTime * 0.35, uTime * 0.22));
        float w2 = noise(wp * 2.1 - vec2(uTime * 0.28, -uTime * 0.31));
        float wave = (w1 * 0.6 + w2 * 0.4);
        vec3 waterN = normalize(vec3((w1 - 0.5) * 0.22, 1.0, (w2 - 0.5) * 0.22));
        vec3 finalN = normalize(mix(N, waterN, isWater));

        // Localized Sun Spotlight Pool across the flat Earth disc
        vec3 toSun = uSunPos - vWorldPos;
        float sunDistXZ = length(uSunPos.xz - vWorldPos.xz);
        vec3 L = normalize(toSun);
        float sunPool = 1.0 - smoothstep(3.2, 11.8, sunDistXZ);
        float twilight = smoothstep(13.0, 7.2, sunDistXZ) * smoothstep(3.8, 7.8, sunDistXZ);
        float ndotl = max(dot(finalN, L), 0.0);

        // Moon gentle silver pool
        float moonDistXZ = length(uMoonPos.xz - vWorldPos.xz);
        float moonPool = (1.0 - smoothstep(2.0, 9.5, moonDistXZ)) * 0.36;

        // Water color blending when flooded
        vec3 floodCol = mix(vec3(0.05, 0.20, 0.36), vec3(0.14, 0.42, 0.58), wave);
        vec3 surfaceCol = mix(baseCol, floodCol, flooded * 0.88);
        surfaceCol += vec3(0.75, 0.88, 0.96) * shoreFoam * 0.55;

        // Specular reflection on water
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(finalN, H), 0.0), 48.0) * isWater * (0.28 + 0.95 * sunPool);
        vec3 moonH = normalize(normalize(uMoonPos - vWorldPos) + V);
        float moonSpec = pow(max(dot(finalN, moonH), 0.0), 32.0) * isWater * moonPool * 0.65;

        // Ambient sapphire sky fill so night side remains museum-legible
        vec3 nightAmb = surfaceCol * vec3(0.30, 0.38, 0.56);
        vec3 dayLit = surfaceCol * (0.48 + 0.92 * ndotl) * vec3(1.06, 1.01, 0.92);
        vec3 col = mix(nightAmb, dayLit, clamp(sunPool * uDaylightBoost, 0.0, 1.0));

        // Warm golden twilight rim
        col += surfaceCol * vec3(0.55, 0.28, 0.12) * twilight * 0.35;
        // Moon cool silver fill
        col += surfaceCol * vec3(0.58, 0.72, 0.95) * moonPool * 0.45;
        // Water specular glints
        col += vec3(1.0, 0.90, 0.66) * spec * 0.85;
        col += vec3(0.72, 0.86, 1.0) * moonSpec;

        // Subtle outer ocean rim darkening
        float r = length(vUv * 2.0 - 1.0);
        col *= 1.0 - smoothstep(0.94, 1.01, r) * 0.25;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export function createFirmamentMaterial(clippingPlanes: THREE.Plane[]): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    clipping: true,
    clippingPlanes,
    uniforms: {
      uTime: { value: 0 },
      uSunPos: { value: new THREE.Vector3(4.5, 4.8, 0) },
      uFloodLevel: { value: 0 },
    },
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      uniform float uTime;
      uniform vec3 uSunPos;
      uniform float uFloodLevel;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;

      void main() {
        #include <clipping_planes_fragment>

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vNormal);
        float fresnel = pow(1.0 - abs(dot(N, V)), 2.35);

        // Spherical coordinates on dome for etched celestial meridians & parallels
        vec3 dir = normalize(vLocalPos);
        float az = atan(dir.z, dir.x); // -pi..pi
        float elev = asin(clamp(dir.y, -1.0, 1.0)); // 0..pi/2

        // 12 meridians (matching 12 gates)
        float mer = abs(sin(az * 6.0));
        float merLine = 1.0 - smoothstep(0.0, 0.018, mer);

        // 4 celestial latitude parallels
        float par = abs(sin(elev * 8.0));
        float parLine = 1.0 - smoothstep(0.0, 0.022, par);

        // Subtle hammered crystal shimmer
        float shimmer = 0.5 + 0.5 * sin(az * 14.0 + elev * 18.0 - uTime * 0.6);

        // Sun glow passing through glass dome
        float sunProximity = exp(-length(vWorldPos - uSunPos) * 0.28);

        vec3 sapphire = vec3(0.24, 0.54, 0.96);
        vec3 bronzeGold = vec3(0.90, 0.75, 0.46);
        vec3 floodCyan = vec3(0.32, 0.76, 1.0);

        vec3 col = mix(sapphire, bronzeGold, fresnel * 0.25 + merLine * 0.55);
        col = mix(col, floodCyan, uFloodLevel * 0.35);
        col += vec3(0.55, 0.80, 1.0) * fresnel * 0.75;
        col += bronzeGold * (merLine * 0.28 + parLine * 0.16) * (0.4 + 0.6 * fresnel);
        col += vec3(1.0, 0.88, 0.58) * sunProximity * 0.45;
        col += vec3(0.16, 0.34, 0.58) * shimmer * 0.10;

        float baseAlpha = 0.075 + fresnel * 0.42 + (merLine * 0.12 + parLine * 0.07) + sunProximity * 0.12;
        gl_FragColor = vec4(col, clamp(baseAlpha, 0.06, 0.68));
      }
    `,
  });
}

export function createWatersAboveMaterial(clippingPlanes: THREE.Plane[]): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    clipping: true,
    clippingPlanes,
    uniforms: {
      uTime: { value: 0 },
      uFloodLevel: { value: 0 },
    },
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vNormal;

      void main() {
        vec3 pos = position;
        float wave = sin(pos.x * 0.65 + uTime * 1.1) * cos(pos.z * 0.65 - uTime * 0.85) * 0.12;
        pos += normalize(pos) * wave;
        vLocalPos = pos;
        vNormal = normalize(normalMatrix * normal);
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        vec4 mvPosition = viewMatrix * worldPos;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      uniform float uTime;
      uniform float uFloodLevel;
      varying vec3 vWorldPos;
      varying vec3 vLocalPos;
      varying vec3 vNormal;

      void main() {
        #include <clipping_planes_fragment>
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vNormal);
        float fresnel = pow(1.0 - abs(dot(N, V)), 1.9);

        float c1 = sin(vLocalPos.x * 1.15 + uTime * 0.9) * cos(vLocalPos.z * 1.15 - uTime * 0.7);
        float c2 = sin((vLocalPos.x + vLocalPos.z) * 1.8 - uTime * 1.25);
        float caustic = smoothstep(0.15, 0.95, 0.5 + 0.35 * c1 + 0.25 * c2);

        vec3 deepCelestial = vec3(0.08, 0.36, 0.72);
        vec3 brightCyan = vec3(0.42, 0.82, 1.0);
        vec3 col = mix(deepCelestial, brightCyan, caustic * 0.65 + fresnel * 0.45);
        col += vec3(0.75, 0.94, 1.0) * caustic * 0.28;

        // Soft fade toward bottom rim of upper canopy
        float heightFade = smoothstep(0.06, 0.32, normalize(vLocalPos).y);
        float alpha = (0.14 + fresnel * 0.34 + caustic * 0.14 + uFloodLevel * 0.12) * heightFade;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.62));
      }
    `,
  });
}

export function createThroneMaterial(clippingPlanes: THREE.Plane[]): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    clipping: true,
    clippingPlanes,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        #include <clipping_planes_fragment>
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);

        // Sapphire pavement + golden sea of glass + emerald rainbow ring (Rev 4:3)
        float ring1 = exp(-pow((r - 0.56) * 9.0, 2.0));
        float ring2 = exp(-pow((r - 0.78) * 10.0, 2.0));
        float rays = 0.5 + 0.5 * sin(ang * 12.0 - uTime * 0.65);
        float core = exp(-r * r * 5.5);

        vec3 lapis = vec3(0.14, 0.36, 0.82);
        vec3 emerald = vec3(0.20, 0.88, 0.64);
        vec3 goldFire = vec3(1.0, 0.86, 0.48);
        vec3 pearl = vec3(0.95, 0.97, 1.0);

        vec3 col = lapis * (0.65 + 0.35 * rays);
        col = mix(col, emerald, ring1 * 0.78);
        col += goldFire * (ring2 * 0.62 + core * 0.75 + rays * 0.14 * (1.0 - r));
        col += pearl * core * 0.65;

        float edgeFade = 1.0 - smoothstep(0.75, 1.0, r);
        float alpha = (0.38 + core * 0.55 + ring1 * 0.35 + ring2 * 0.25) * edgeFade;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });
}

export function createTehomMaterial(clippingPlanes: THREE.Plane[]): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    clipping: true,
    clippingPlanes,
    uniforms: {
      uTime: { value: 0 },
      uFloodLevel: { value: 0 },
    },
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      void main() {
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      uniform float uTime;
      uniform float uFloodLevel;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;

      void main() {
        #include <clipping_planes_fragment>
        float r = length(vLocalPos.xz);
        float sw1 = sin(vLocalPos.x * 0.95 + uTime * 0.85) * cos(vLocalPos.z * 0.95 - uTime * 0.7);
        float sw2 = sin(r * 1.4 - uTime * 1.3);
        float fissure = smoothstep(0.55, 0.96, 0.5 + 0.35 * sw1 + 0.25 * sw2);

        vec3 abyss = vec3(0.02, 0.07, 0.16);
        vec3 deepTeal = vec3(0.06, 0.25, 0.45);
        vec3 glowCyan = vec3(0.24, 0.78, 0.98);

        vec3 col = mix(abyss, deepTeal, 0.45 + 0.4 * sw1);
        col += glowCyan * fissure * (0.38 + uFloodLevel * 0.95);

        gl_FragColor = vec4(col, 0.92);
      }
    `,
  });
}

export function createSheolMaterial(clippingPlanes: THREE.Plane[]): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    clipping: true,
    clippingPlanes,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      #include <clipping_planes_pars_vertex>
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <clipping_planes_pars_fragment>
      uniform float uTime;
      varying vec3 vLocalPos;
      varying vec3 vWorldPos;
      varying vec3 vNormal;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        #include <clipping_planes_fragment>
        vec2 p = vLocalPos.xz * 0.45;
        float n1 = noise(p * 1.4 + vec2(uTime * 0.14, -uTime * 0.11));
        float n2 = noise(p * 3.1 - vec2(uTime * 0.22, uTime * 0.18));
        float veins = smoothstep(0.56, 0.86, n1 * 0.65 + n2 * 0.45);

        // Great Chasm (Luke 16:26) glowing divide across X = 0
        float chasm = exp(-pow(vLocalPos.x * 0.85, 2.0));

        // 4 Hollow Chambers of 1 Enoch 22 (softly distinct tones: righteous gold-cyan vs judgment ember)
        float cRighteous = exp(-length(vLocalPos.xz - vec2(-3.2, -1.6)) * 0.65);
        float cWait = exp(-length(vLocalPos.xz - vec2(-2.2, 2.3)) * 0.65);
        float cJudgment = exp(-length(vLocalPos.xz - vec2(3.1, -1.4)) * 0.60);
        float cAbyss = exp(-length(vLocalPos.xz - vec2(2.4, 2.4)) * 0.60);

        vec3 basalt = vec3(0.08, 0.05, 0.06);
        vec3 magma = vec3(0.95, 0.28, 0.06);
        vec3 ember = vec3(1.0, 0.68, 0.20);

        vec3 col = basalt;
        col += magma * veins * 1.15;
        col += ember * pow(veins, 2.2) * 0.9;
        // Great Chasm glowing golden-crimson fissure
        col += vec3(1.0, 0.45, 0.14) * chasm * 0.55;
        // Righteous chamber: bright spring of water (1 Enoch 22:9)
        col += vec3(0.42, 0.86, 1.0) * cRighteous * 0.85;
        col += vec3(0.95, 0.78, 0.42) * cWait * 0.52;
        col += vec3(1.0, 0.24, 0.08) * (cJudgment + cAbyss) * 0.75;

        // Rim illumination
        float pulse = 0.88 + 0.12 * sin(uTime * 1.8);
        gl_FragColor = vec4(col * pulse, 1.0);
      }
    `,
  });
}

export function createSunMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = 1.0 - max(dot(vNormal, vViewDir), 0.0);
        float pulse = 0.94 + 0.06 * sin(uTime * 3.0);
        vec3 core = vec3(1.0, 0.98, 0.85);
        vec3 corona = vec3(1.0, 0.68, 0.18);
        vec3 col = mix(core, corona, pow(rim, 1.4)) * 1.35 * pulse;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
