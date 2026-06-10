/* ============================================================
   South East Stump Jumpers - Storm Overhead
   Procedural Three.js scene - no GLB assets, pure geometry + shaders
   ============================================================ */

(function () {
  'use strict';

  // ============================================================
  // CONFIG
  // ============================================================
  const COLORS = {
    soilDeep:    new THREE.Color(0x0e0a07),
    soilLoam:    new THREE.Color(0x3d2a1a),
    soilSand:    new THREE.Color(0xa77a42),
    soilCompact: new THREE.Color(0x4a4035),
    soilWet:     new THREE.Color(0x2a1810),

    grassNativeBase: new THREE.Color(0x6a8246),
    grassNativeTip:  new THREE.Color(0xc8c46a),
    grassTurfBase:   new THREE.Color(0x5a7046),
    grassTurfDead:   new THREE.Color(0x7a5a30),

    rootNative: new THREE.Color(0xb86237),
    rootTurf:   new THREE.Color(0x8a7a6a),

    mycelium: new THREE.Color(0xf4d068),
    water:    new THREE.Color(0x7a9ec4),
    firefly:  new THREE.Color(0xecc062),

    skyGolden:    new THREE.Color(0xf4a85c),
    skyCoral:     new THREE.Color(0xf08b87),
    skyDusk:      new THREE.Color(0x6a4a7a),
    skyStormDeep: new THREE.Color(0x14081e),
    skyStorm:     new THREE.Color(0x1a1428),

    bayou: new THREE.Color(0x4a6878),

    treeTrunk: new THREE.Color(0x3a2a1a),
    treeCanopyNative: new THREE.Color(0x2e593a),
    treeCanopyDying:  new THREE.Color(0x6a7040)
  };

  // ============================================================
  // THREE.JS BOOT
  // ============================================================
  let scene, camera, renderer, clock;
  let surfaceGroup;
  let undergroundGroup = new THREE.Group();
  let aerialGroup = new THREE.Group();
  let rainSystem, fireflySystem, cloudSystem;
  let progress = 0;
  let targetProgress = 0;
  let mouseX = 0, mouseY = 0;
  let lastLightning = 0;
  let lightningIntensity = 0;

  function init() {
    const canvas = document.getElementById('scene-canvas');
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x1a1428, 0.012);

    camera = new THREE.PerspectiveCamera(
      55, window.innerWidth / window.innerHeight, 0.1, 2000
    );
    camera.position.set(0, 1.6, 4);

    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: window.devicePixelRatio < 2,
      powerPreference: 'high-performance',
      alpha: false
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x0e0a07);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    clock = new THREE.Clock();

    // Build scene contents
    scene.add(undergroundGroup);
    scene.add(aerialGroup);
    buildLighting();
    buildSky();
    buildGround();
    buildPrairie();
    buildBayou();
    buildTrees();
    buildUnderground();
    buildAerial();
    buildRain();
    buildFireflies();
    buildClouds();
    buildBirds();

    // Event listeners
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    // Initial state
    onResize();
    onScroll();
    update(0);
    renderer.render(scene, camera);

    // Hide loader
    setTimeout(() => {
      document.getElementById('loader').classList.add('hidden');
    }, 600);

    animate();
  }

  // ============================================================
  // LIGHTING
  // ============================================================
  let sunLight, ambientLight, hemiLight, lightningLight;

  function buildLighting() {
    ambientLight = new THREE.AmbientLight(0x6a5a7a, 0.45);
    scene.add(ambientLight);

    hemiLight = new THREE.HemisphereLight(0xf4a85c, 0x3d2a1a, 0.5);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xf4a85c, 1.4);
    sunLight.position.set(-30, 25, -40);
    scene.add(sunLight);

    lightningLight = new THREE.PointLight(0xd4d8e8, 0, 200);
    lightningLight.position.set(40, 60, -80);
    scene.add(lightningLight);
  }

  // ============================================================
  // SKY - giant gradient sphere with custom shader
  // ============================================================
  let skyMesh;
  const skyUniforms = {
    uTime: { value: 0 },
    uTopColor: { value: new THREE.Color(0x2a4a7a) },
    uMidColor: { value: new THREE.Color(0xf4a85c) },
    uBottomColor: { value: new THREE.Color(0xf08b87) },
    uStorm: { value: 0 },
    uCloudCover: { value: 0 }
  };

  function buildSky() {
    const skyGeo = new THREE.SphereGeometry(800, 32, 16);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uBottomColor;
        uniform float uStorm;
        uniform float uCloudCover;
        varying vec3 vWorldPos;

        // Simple noise
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

          // Storm darkens the top and saturates
          vec3 stormTop = mix(uTopColor, vec3(0.06, 0.04, 0.10), uStorm);
          vec3 stormMid = mix(uMidColor, vec3(0.18, 0.14, 0.22), uStorm * 0.85);
          vec3 stormBot = mix(uBottomColor, vec3(0.10, 0.06, 0.14), uStorm * 0.7);

          // Vertical gradient
          vec3 col = mix(stormBot, stormMid, smoothstep(0.0, 0.5, h));
          col = mix(col, stormTop, smoothstep(0.5, 1.0, h));

          // Subtle cloud streaks when not in storm
          if (uCloudCover > 0.01) {
            float cloud = noise(vec2(dir.x * 4.0 + uTime * 0.02, dir.y * 6.0)) * 0.5 + 0.5;
            cloud *= smoothstep(0.3, 0.7, cloud);
            float cloudMask = smoothstep(0.1, 0.5, h) * smoothstep(0.95, 0.6, h);
            col = mix(col, col * 0.7 + vec3(0.15, 0.12, 0.18), cloud * cloudMask * uCloudCover);
          }

          // Lightning glow (sampled near horizon during storm)
          float lghtDist = length(dir - vec3(0.4, 0.3, -0.8));
          float lght = exp(-lghtDist * 4.0) * uStorm;
          col += vec3(0.4, 0.42, 0.5) * lght;

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.renderOrder = -1;
    scene.add(skyMesh);
  }

  // ============================================================
  // GROUND - flat surface (also covers underground in cross-section)
  // ============================================================
  let groundMesh;
  const groundUniforms = {
    uTime: { value: 0 },
    uStorm: { value: 0 },
    uWetness: { value: 0 },
    uHealth: { value: 1 }, // 1 = thriving native, 0 = dead
    uShowSurface: { value: 1 } // 0 = hidden for cross-section
  };

  function buildGround() {
    const groundGeo = new THREE.PlaneGeometry(2000, 2000, 64, 64);
    // Add subtle vertex noise for non-flat surface
    const positions = groundGeo.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = Math.sin(x * 0.05) * 0.15 + Math.cos(y * 0.07) * 0.15;
      positions.setZ(i, z);
    }
    groundGeo.computeVertexNormals();

    const groundMat = new THREE.ShaderMaterial({
      uniforms: groundUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying float vHeight;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalMatrix * normal;
          vHeight = position.z;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uStorm;
        uniform float uWetness;
        uniform float uHealth;
        uniform float uShowSurface;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying float vHeight;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        void main() {
          vec3 nativeBase = vec3(0.36, 0.42, 0.20);
          vec3 deadBase = vec3(0.42, 0.34, 0.18);
          vec3 col = mix(deadBase, nativeBase, uHealth);

          // Soil texture detail
          float n = noise(vWorldPos.xz * 0.5) * 0.5 + 0.5;
          col *= 0.7 + n * 0.3;

          // Darken when wet
          col *= mix(1.0, 0.45, uWetness);

          // Puddle reflections when wet + low spots
          float puddle = smoothstep(0.0, 0.5, uWetness) * smoothstep(0.0, -0.2, vHeight);
          vec3 skyReflect = mix(vec3(0.55, 0.50, 0.45), vec3(0.12, 0.10, 0.18), uStorm);
          col = mix(col, skyReflect, puddle * 0.6);

          // Fade out for cross-section view
          float alpha = uShowSurface;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: true
    });

    groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = 0;
    scene.add(groundMesh);
  }

  // ============================================================
  // PRAIRIE GRASS - InstancedMesh of grass blades with wind shader
  // ============================================================
  let grassInstanced;
  const grassCount = 8000;
  const grassBlade = (() => {
    // A simple blade: triangle shape
    const shape = new THREE.Shape();
    shape.moveTo(-0.04, 0);
    shape.lineTo(0.04, 0);
    shape.lineTo(0.015, 0.8);
    shape.lineTo(0, 1.0);
    shape.lineTo(-0.015, 0.8);
    shape.lineTo(-0.04, 0);
    return new THREE.ShapeGeometry(shape);
  })();
  const grassUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 0.3 },
    uStorm: { value: 0 }
  };

  function buildPrairie() {
    surfaceGroup = new THREE.Group();
    scene.add(surfaceGroup);

    const grassMat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      side: THREE.DoubleSide
    });

    // We'll need to customize via onBeforeCompile for wind sway
    grassMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = grassUniforms.uTime;
      shader.uniforms.uWindStrength = grassUniforms.uWindStrength;
      shader.uniforms.uStorm = grassUniforms.uStorm;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uWindStrength;
        uniform float uStorm;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 transformed = vec3(position);
        // Wind sway based on height (top sways most)
        float h = position.y;
        float windPhase = uTime * 1.5 + position.x * 0.4 + position.z * 0.3;
        float stormMult = 1.0 + uStorm * 2.5;
        float swayX = sin(windPhase) * 0.18 * h * uWindStrength * stormMult;
        float swayZ = cos(windPhase * 0.7) * 0.10 * h * uWindStrength * stormMult;
        transformed.x += swayX;
        transformed.z += swayZ;`
      );
    };

    grassInstanced = new THREE.InstancedMesh(
      grassBlade,
      grassMat,
      grassCount
    );

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let i = 0;
    while (i < grassCount) {
      // Spread in a 60m radius, denser near camera
      const r = Math.pow(Math.random(), 0.5) * 50;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 5;

      // Skip if too close to camera origin (keep clear)
      if (Math.abs(x) < 0.5 && Math.abs(z) < 0.5) continue;

      dummy.position.set(x, 0, z);
      dummy.rotation.y = Math.random() * Math.PI * 2;
      const scale = 0.7 + Math.random() * 0.6;
      dummy.scale.set(scale, 0.5 + Math.random() * 0.7, scale);
      dummy.updateMatrix();
      grassInstanced.setMatrixAt(i, dummy.matrix);

      // Color variation: native grass greens with golden tips
      const h = 0.18 + Math.random() * 0.12;
      const s = 0.35 + Math.random() * 0.2;
      const l = 0.20 + Math.random() * 0.18;
      color.setHSL(h, s, l);
      grassInstanced.setColorAt(i, color);

      i++;
    }
    grassInstanced.instanceMatrix.needsUpdate = true;
    if (grassInstanced.instanceColor) grassInstanced.instanceColor.needsUpdate = true;

    surfaceGroup.add(grassInstanced);
  }

  // ============================================================
  // BAYOU - water plane visible in distance
  // ============================================================
  let bayouMesh;

  function buildBayou() {
    const bayouGeo = new THREE.PlaneGeometry(8, 200, 1, 1);
    const bayouMat = new THREE.MeshBasicMaterial({
      color: COLORS.bayou,
      transparent: true,
      opacity: 0.85
    });
    bayouMesh = new THREE.Mesh(bayouGeo, bayouMat);
    bayouMesh.rotation.x = -Math.PI / 2;
    bayouMesh.position.set(15, 0.01, -80);
    scene.add(bayouMesh);

    // A second bayou curve on the other side
    const bayou2 = bayouMesh.clone();
    bayou2.position.set(-20, 0.01, -75);
    bayou2.scale.set(0.6, 1, 1);
    scene.add(bayou2);
  }

  // ============================================================
  // TREES - procedural cypress + oak silhouettes
  // ============================================================
  function buildTree(x, z, type, scale) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);

    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.25, 4, 6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: COLORS.treeTrunk });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 2;
    g.add(trunk);

    // Canopy: cluster of icospheres
    const canopyMat = new THREE.MeshLambertMaterial({
      color: type === 'oak' ? COLORS.treeCanopyNative : COLORS.treeCanopyDying,
      flatShading: true
    });
    const lobeCount = type === 'oak' ? 5 : 3;
    for (let i = 0; i < lobeCount; i++) {
      const r = 1.2 + Math.random() * 0.6;
      const lobe = new THREE.Mesh(
        new THREE.IcosahedronGeometry(r, 0),
        canopyMat
      );
      const ang = (i / lobeCount) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 0.6 + Math.random() * 0.4;
      lobe.position.set(
        Math.cos(ang) * dist,
        4 + Math.random() * 0.6,
        Math.sin(ang) * dist
      );
      g.add(lobe);
    }
    // Top lobe
    const topLobe = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.3, 0),
      canopyMat
    );
    topLobe.position.y = 4.8;
    g.add(topLobe);

    return g;
  }

  function buildTrees() {
    // Cypress near bayou
    for (let i = 0; i < 5; i++) {
      const t = buildTree(
        14 + (Math.random() - 0.5) * 3,
        -50 - i * 12 + Math.random() * 4,
        'cypress',
        1.0 + Math.random() * 0.4
      );
      scene.add(t);
    }
    for (let i = 0; i < 4; i++) {
      const t = buildTree(
        -19 + (Math.random() - 0.5) * 2,
        -45 - i * 10 + Math.random() * 4,
        'cypress',
        0.9 + Math.random() * 0.3
      );
      scene.add(t);
    }
    // Oaks scattered in middle distance
    for (let i = 0; i < 6; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 8 + Math.random() * 18;
      const t = buildTree(
        Math.cos(ang) * dist,
        -15 - Math.random() * 25,
        'oak',
        0.7 + Math.random() * 0.5
      );
      scene.add(t);
    }
  }

  // ============================================================
  // UNDERGROUND CROSS-SECTION
  // ============================================================
  undergroundGroup.visible = false;

  function buildUnderground() {
    // The cross-section is a "card" of soil 16m wide, 10m deep, 1m thick
    // Native on left, turf on right
    // Camera will look at it from the side

    // Soil background plane (the actual cross-section face)
    const soilGeo = new THREE.PlaneGeometry(16, 10, 1, 1);
    const soilMat = new THREE.ShaderMaterial({
      uniforms: groundUniforms,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uStorm;
        uniform float uWetness;
        uniform float uHealth;
        uniform float uShowSurface;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        void main() {
          // Native side (left half) vs Turf side (right half)
          float isNative = step(vUv.x, 0.5);
          // Top of soil (y near 1) is darker humus, deeper is lighter subsoil

          vec3 nativeColor = mix(vec3(0.40, 0.28, 0.16), vec3(0.55, 0.36, 0.20), 1.0 - vUv.y);
          vec3 turfColor = mix(vec3(0.32, 0.28, 0.22), vec3(0.45, 0.40, 0.32), 1.0 - vUv.y);
          // Compacted layer on turf side at top
          float compactedLayer = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.08, 0.18, vUv.y));
          turfColor = mix(turfColor, vec3(0.22, 0.20, 0.18), compactedLayer);

          vec3 col = mix(turfColor, nativeColor, isNative);

          // Soil texture noise
          float n = noise(vUv * 80.0) * 0.5 + 0.5;
          col *= 0.75 + n * 0.25;
          float n2 = noise(vUv * 8.0);
          col *= 0.85 + n2 * 0.3;

          // Wetness darkens
          col *= mix(1.0, 0.5, uWetness * (0.5 + isNative * 0.5));

          // Slight fresnel-like darkening at edges
          float edge = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x);
          col *= 0.4 + 0.6 * edge;

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const soilFace = new THREE.Mesh(soilGeo, soilMat);
    soilFace.position.set(0, -4, 0);
    undergroundGroup.add(soilFace);

    // ROOTS - native (left, deep, golden)
    buildRoots(-4, 0, true);
    // ROOTS - turf (right, shallow, gray)
    buildRoots(4, 0, false);

    // MYCELIUM (native side only)
    buildMycelium(-4, -1);

    // WATER FLOWS
    buildWaterFlows();

    // BAYOU WATER LEVEL (bottom strip)
    buildBayouLevel();

    // LABEL TICK MARKS (depth indicator)
    buildDepthRuler();

    // FORMOSAN TERMITE GALLERIES (turf side damage)
    buildTermiteGalleries();

    // === DIRT CEILING ===
    // A downward-facing soil plane at y=0 that hides the grass on top
    // when the camera is looking up from underground. BackSide so it's
    // invisible from above (the camera on the surface never sees it).
    // MeshBasicMaterial (unlit) so it doesn't disturb the scene lighting.
    const ceilingGeo = new THREE.PlaneGeometry(40, 40, 24, 24);
    // Subtle vertex displacement so it doesn't look perfectly flat
    const ceilPos = ceilingGeo.attributes.position;
    for (let i = 0; i < ceilPos.count; i++) {
      const x = ceilPos.getX(i);
      const y = ceilPos.getY(i);
      const z = Math.sin(x * 0.5) * 0.04 + Math.cos(y * 0.7) * 0.04;
      ceilPos.setZ(i, z);
    }
    ceilingGeo.computeVertexNormals();
    const ceilingMat = new THREE.MeshBasicMaterial({
      color: 0x2a1810,
      side: THREE.BackSide,
      transparent: false
    });
    const ceiling = new THREE.Mesh(ceilingGeo, ceilingMat);
    ceiling.rotation.x = Math.PI / 2; // lie flat
    ceiling.position.set(0, 0.05, 0);  // just above the soil face
    undergroundGroup.add(ceiling);

    // Also a soft glow strip along the ceiling edge so the transition
    // from grass to dirt doesn't look like a hard cutoff
    const edgeGeo = new THREE.PlaneGeometry(20, 0.05);
    const edgeMat = new THREE.MeshBasicMaterial({
      color: 0x4a3a2a,
      transparent: true,
      opacity: 0.6
    });
    const edge = new THREE.Mesh(edgeGeo, edgeMat);
    edge.rotation.x = Math.PI / 2;
    edge.position.set(0, 0.06, 4.5);
    undergroundGroup.add(edge);
  }

  function buildRoots(centerX, centerY, isNative) {
    const group = new THREE.Group();
    group.position.set(centerX, 0, 0.05);
    undergroundGroup.add(group);

    // Root colors — bumped brightness/saturation so they read at z=16 distance
    const rootColor = isNative ? 0xff6a2a : 0x4a3a2a;     // bright orange vs dark gray
    const accentColor = isNative ? 0xffc14a : 0x6a5a4a;    // warm gold vs mid-gray
    const rootMaterial = new THREE.MeshBasicMaterial({
      color: rootColor,
      transparent: false
    });
    const accentMaterial = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: false
    });

    if (isNative) {
      // === NATIVE: deep, chunky, golden roots ===
      // Main taproot — thick and obviously visible
      const tapGeo = new THREE.CylinderGeometry(0.18, 0.28, 6, 8);
      const tap = new THREE.Mesh(tapGeo, rootMaterial);
      tap.position.set(0, -3.5, 0.18);
      group.add(tap);

      // Taproot taper (thinner, longer, golden — extends well past 6 ft)
      const tapGeo2 = new THREE.CylinderGeometry(0.08, 0.18, 4, 6);
      const tap2 = new THREE.Mesh(tapGeo2, accentMaterial);
      tap2.position.set(0, -7.5, 0.16);
      group.add(tap2);

      // Branching roots — chunky enough to read at 16m distance
      for (let i = 0; i < 32; i++) {
        const startY = -0.3 - Math.random() * 5.5;
        const startX = (Math.random() - 0.5) * 1.6;
        const length = 1.2 + Math.random() * 3.5;
        const mat = i % 2 === 0 ? accentMaterial : rootMaterial;

        const points = [];
        const segments = 14;
        for (let s = 0; s <= segments; s++) {
          const tt = s / segments;
          const x = startX + Math.sin(tt * Math.PI * 2 + i) * 0.5 * tt;
          const y = startY - tt * length;
          points.push(new THREE.Vector3(x, y, 0.18 + tt * 0.15));
        }
        const curve = new THREE.CatmullRomCurve3(points);
        const tubeRadius = 0.10 + Math.random() * 0.05;
        const tubeGeo = new THREE.TubeGeometry(curve, 18, tubeRadius, 6, false);
        const tube = new THREE.Mesh(tubeGeo, mat);
        group.add(tube);
      }
    } else {
      // === TURF: shallow, stubby roots with a clear hardpan ceiling ===
      // Compacted hardpan — thick gray band the roots can't punch through
      const hardpanGeo = new THREE.BoxGeometry(2.2, 0.18, 0.22);
      const hardpanMat = new THREE.MeshBasicMaterial({
        color: 0x2a1f15,
        transparent: false
      });
      const hardpan = new THREE.Mesh(hardpanGeo, hardpanMat);
      hardpan.position.set(0, -0.7, 0.18);
      group.add(hardpan);

      // Shallow root mat — short tubes just under the surface
      for (let i = 0; i < 18; i++) {
        const startX = (Math.random() - 0.5) * 1.9;
        const length = 0.25 + Math.random() * 0.5;
        const points = [];
        const segments = 8;
        for (let s = 0; s <= segments; s++) {
          const tt = s / 8;
          points.push(new THREE.Vector3(
            startX + Math.sin(tt * Math.PI) * 0.15,
            -0.15 - tt * length,
            0.15 + Math.sin(tt * 4) * 0.04
          ));
        }
        const curve = new THREE.CatmullRomCurve3(points);
        const tubeGeo = new THREE.TubeGeometry(curve, 10, 0.07, 5, false);
        const tube = new THREE.Mesh(tubeGeo, rootMaterial);
        group.add(tube);
      }
    }

    // === DEPTH LABEL — large, visible "DEEP ROOTS" or "SHALLOW ROOTS" marker ===
    const labelGroup = new THREE.Group();
    labelGroup.position.set(centerX, 0, 0.4);
    undergroundGroup.add(labelGroup);

    // Build a thick vertical dashed line on each side showing max root depth
    const maxDepth = isNative ? -7 : -1.0;
    const segments = 8;
    for (let s = 0; s < segments; s++) {
      if (s % 2 === 1) continue; // dashed
      const y0 = (s / segments) * maxDepth;
      const y1 = ((s + 1) / segments) * maxDepth;
      const tickGeo = new THREE.CylinderGeometry(0.025, 0.025, y1 - y0, 4);
      const tickMat = new THREE.MeshBasicMaterial({
        color: isNative ? 0xffc14a : 0x6a5a4a
      });
      const tick = new THREE.Mesh(tickGeo, tickMat);
      tick.position.set(2.0, (y0 + y1) / 2, 0);
      labelGroup.add(tick);
    }
  }
  function buildMycelium(centerX, centerY) {
    const group = new THREE.Group();
    group.position.set(centerX, centerY, 0.1);
    undergroundGroup.add(group);

    const material = new THREE.MeshBasicMaterial({
      color: COLORS.mycelium,
      transparent: true,
      opacity: 0.5
    });

    // Glowing mycelial network: many branching curves
    for (let i = 0; i < 30; i++) {
      const startX = (Math.random() - 0.5) * 1.2;
      const startY = -Math.random() * 4.5;
      const length = 1.5 + Math.random() * 3;
      const points = [];
      const segments = 14;
      for (let s = 0; s <= segments; s++) {
        const t = s / segments;
        const x = startX + Math.sin(t * Math.PI * 1.5 + i * 0.3) * 0.4;
        const y = startY - t * length;
        points.push(new THREE.Vector3(x, y, 0.1 + Math.sin(t * 6 + i) * 0.08));
      }
      const curve = new THREE.CatmullRomCurve3(points);
      const tubeGeo = new THREE.TubeGeometry(curve, 18, 0.012, 4, false);
      const tube = new THREE.Mesh(tubeGeo, material);
      group.add(tube);
    }
  }

  let waterDrops = [];
  function buildWaterFlows() {
    // Water drops on native side: fall and absorb
    for (let i = 0; i < 50; i++) {
      const drop = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 6, 6),
        new THREE.MeshBasicMaterial({
          color: COLORS.water,
          transparent: true,
          opacity: 0.8
        })
      );
      drop.position.set(
        -4 + (Math.random() - 0.5) * 1.5,
        5 + Math.random() * 2,
        0.3
      );
      drop.userData = {
        speed: 1.5 + Math.random() * 1.5,
        startY: drop.position.y,
        absorbed: false,
        side: 'native'
      };
      undergroundGroup.add(drop);
      waterDrops.push(drop);
    }

    // Water on turf side: runs off to the right
    for (let i = 0; i < 50; i++) {
      const drop = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 6, 6),
        new THREE.MeshBasicMaterial({
          color: COLORS.water,
          transparent: true,
          opacity: 0.8
        })
      );
      drop.position.set(
        4 + (Math.random() - 0.5) * 1.5,
        0.2 + Math.random() * 0.2,
        0.3
      );
      drop.userData = {
        speed: 1.0 + Math.random() * 1.0,
        side: 'turf',
        offset: Math.random() * Math.PI * 2
      };
      undergroundGroup.add(drop);
      waterDrops.push(drop);
    }
  }

  let bayouLevel;
  function buildBayouLevel() {
    // Bayou water at the bottom of the cross-section
    const geo = new THREE.PlaneGeometry(16, 1.2);
    const mat = new THREE.MeshBasicMaterial({
      color: COLORS.water,
      transparent: true,
      opacity: 0.75
    });
    bayouLevel = new THREE.Mesh(geo, mat);
    bayouLevel.position.set(0, -8.5, 0.15);
    undergroundGroup.add(bayouLevel);
  }

  function buildDepthRuler() {
    // Subtle vertical line marks for depth indicator
    for (let d = 1; d <= 6; d++) {
      const y = -d * 1.0;
      const tick = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.02, 0.02),
        new THREE.MeshBasicMaterial({
          color: 0xf4d068,
          transparent: true,
          opacity: 0.4
        })
      );
      tick.position.set(-7.5, y, 0.2);
      undergroundGroup.add(tick);
    }
  }

  // Formosan termite galleries: small horizontal tunnels on the turf side
  function buildTermiteGalleries() {
    const group = new THREE.Group();
    group.position.set(4, -0.8, 0.18);
    undergroundGroup.add(group);

    const galleryMat = new THREE.MeshBasicMaterial({
      color: 0x2a1810,
      transparent: true,
      opacity: 0.85
    });

    // Network of small horizontal tunnels (galleries) on the turf side
    for (let i = 0; i < 18; i++) {
      const x = (Math.random() - 0.5) * 2.0;
      const y = (Math.random() - 0.5) * 4.5;
      const length = 0.4 + Math.random() * 1.2;
      const gallery = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, length, 4),
        galleryMat
      );
      gallery.position.set(x, y, 0);
      gallery.rotation.z = Math.PI / 2 * (Math.random() - 0.5) * 0.3;
      gallery.rotation.x = (Math.random() - 0.5) * 0.4;
      group.add(gallery);
    }

    // Mud tubes: small vertical connectors
    for (let i = 0; i < 6; i++) {
      const x = (Math.random() - 0.5) * 1.5;
      const y = (Math.random() - 0.5) * 4.0;
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.02, 0.03, 0.4, 4),
        galleryMat
      );
      tube.position.set(x, y, 0);
      group.add(tube);
    }

    // A few "wood damage" chambers (slightly larger)
    for (let i = 0; i < 4; i++) {
      const x = (Math.random() - 0.5) * 1.5;
      const y = -0.5 - Math.random() * 3.5;
      const chamber = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 6, 6),
        galleryMat
      );
      chamber.position.set(x, y, 0);
      group.add(chamber);
    }
  }

  // ============================================================
  // AERIAL SCENE - high view of stylized SE Texas
  // ============================================================
  aerialGroup.visible = false;

  function buildAerial() {
    // Stylized landscape: green prairie patches, gray turf patches
    const patchGeo = new THREE.CircleGeometry(1, 16);

    for (let i = 0; i < 60; i++) {
      const r = 6 + Math.random() * 40;
      const a = Math.random() * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 20;
      const size = 1.5 + Math.random() * 3;
      const isNative = Math.random() < 0.5;
      const patch = new THREE.Mesh(
        new THREE.CircleGeometry(size, 12),
        new THREE.MeshBasicMaterial({
          color: isNative ? new THREE.Color(0x4a6836) : new THREE.Color(0x6a6a4a),
          transparent: true,
          opacity: 0.85
        })
      );
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(x, 0.05, z);
      aerialGroup.add(patch);
    }
  }

  // ============================================================
  // BIRDS - V-formation fleeing the storm
  // ============================================================
  let birdSystem;
  let birdData = [];

  function buildBirds() {
    birdSystem = new THREE.Group();
    scene.add(birdSystem);

    // Each bird: simple triangle (two wings + body)
    const birdGeo = new THREE.BufferGeometry();
    const verts = new Float32Array([
      -0.15, 0, 0,
       0.15, 0, 0,
       0,    0.05, 0
    ]);
    birdGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    const indices = [0, 1, 2];
    birdGeo.setIndex(indices);

    const birdMat = new THREE.MeshBasicMaterial({
      color: 0x1a1410,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85
    });

    // V-formation: 8 birds, leader at front, 4 on each side
    for (let i = 0; i < 9; i++) {
      const bird = new THREE.Mesh(birdGeo, birdMat);
      const side = i % 2 === 0 ? 1 : -1;
      const row = Math.floor(i / 2);
      bird.userData = {
        side: side,
        row: row,
        flapPhase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 0.3
      };
      birdSystem.add(bird);
      birdData.push(bird);
    }
  }

  function updateBirds(dt, time, stormAmt) {
    if (!birdSystem) return;
    // Birds only appear during storm (stormAmt > 0.3)
    const visAmt = Math.max(0, (stormAmt - 0.2) / 0.3);
    birdSystem.visible = visAmt > 0.01;
    if (!birdSystem.visible) return;

    for (const bird of birdData) {
      const ud = bird.userData;
      const leaderX = 12;
      const leaderY = 14;
      const leaderZ = -25;
      // V-formation offset
      const xOffset = ud.side * ud.row * 0.6;
      const zOffset = -ud.row * 0.4;
      const yOffset = -ud.row * 0.2;

      // Move flock left to right
      const t = time * 0.15 * ud.speed;
      const flockX = ((t + ud.side * 0.05) % 24) - 12;
      const flockY = leaderY + Math.sin(time * 0.3 + ud.row) * 0.5;
      const flockZ = leaderZ + Math.cos(time * 0.2 + ud.row) * 0.5;

      bird.position.set(flockX + xOffset, flockY + yOffset, flockZ + zOffset);
      // Wing flap (rotate the body around Z)
      const flap = Math.sin(time * 8 + ud.flapPhase) * 0.3;
      bird.rotation.z = flap;
      bird.scale.y = 0.6 + Math.abs(flap) * 0.4;
    }
    // Fade material opacity
    birdSystem.traverse((o) => {
      if (o.material) o.material.opacity = visAmt;
    });
  }

  // ============================================================
  // RAIN - particle system
  // ============================================================
  let rainCount = 4000;
  let rainPositions, rainVelocities;
  let rainGeometry, rainMaterial, rainPoints;

  function buildRain() {
    rainGeometry = new THREE.BufferGeometry();
    rainPositions = new Float32Array(rainCount * 3);
    rainVelocities = new Float32Array(rainCount * 3);

    for (let i = 0; i < rainCount; i++) {
      rainPositions[i * 3] = (Math.random() - 0.5) * 40;
      rainPositions[i * 3 + 1] = Math.random() * 20;
      rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 40 - 10;
      rainVelocities[i * 3] = (Math.random() - 0.5) * 0.3;
      rainVelocities[i * 3 + 1] = -(8 + Math.random() * 8);
      rainVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
    }
    rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));

    rainMaterial = new THREE.PointsMaterial({
      color: 0xb8c8d8,
      size: 0.06,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    rainPoints = new THREE.Points(rainGeometry, rainMaterial);
    scene.add(rainPoints);
  }

  function updateRain(dt, intensity) {
    if (!rainPoints) return;
    const pos = rainGeometry.attributes.position.array;
    for (let i = 0; i < rainCount; i++) {
      // Move down + slight drift
      pos[i * 3] += rainVelocities[i * 3] * dt * intensity;
      pos[i * 3 + 1] += rainVelocities[i * 3 + 1] * dt;
      pos[i * 3 + 2] += rainVelocities[i * 3 + 2] * dt * intensity;

      // Reset if below ground
      if (pos[i * 3 + 1] < -1) {
        pos[i * 3] = (Math.random() - 0.5) * 40;
        pos[i * 3 + 1] = 12 + Math.random() * 8;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 40 - 10;
      }
    }
    rainGeometry.attributes.position.needsUpdate = true;
    rainMaterial.opacity = intensity;
  }

  // ============================================================
  // FIREFLIES
  // ============================================================
  let fireflyCount = 80;
  let fireflyPositions, fireflyVelocities, fireflyPhases;
  let fireflyGeometry, fireflyMaterial, fireflyPoints;

  function buildFireflies() {
    fireflyGeometry = new THREE.BufferGeometry();
    fireflyPositions = new Float32Array(fireflyCount * 3);
    fireflyVelocities = new Float32Array(fireflyCount * 3);
    fireflyPhases = new Float32Array(fireflyCount);

    for (let i = 0; i < fireflyCount; i++) {
      fireflyPositions[i * 3] = (Math.random() - 0.5) * 20;
      fireflyPositions[i * 3 + 1] = 0.3 + Math.random() * 2;
      fireflyPositions[i * 3 + 2] = (Math.random() - 0.5) * 15 - 3;
      fireflyVelocities[i * 3] = (Math.random() - 0.5) * 0.2;
      fireflyVelocities[i * 3 + 1] = (Math.random() - 0.5) * 0.1;
      fireflyVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.2;
      fireflyPhases[i] = Math.random() * Math.PI * 2;
    }
    fireflyGeometry.setAttribute('position', new THREE.BufferAttribute(fireflyPositions, 3));

    fireflyMaterial = new THREE.PointsMaterial({
      color: 0xecc062,
      size: 0.18,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    fireflyPoints = new THREE.Points(fireflyGeometry, fireflyMaterial);
    scene.add(fireflyPoints);
  }

  function updateFireflies(dt, time, intensity) {
    if (!fireflyPoints) return;
    const pos = fireflyGeometry.attributes.position.array;
    for (let i = 0; i < fireflyCount; i++) {
      pos[i * 3] += fireflyVelocities[i * 3] * dt + Math.sin(time * 0.7 + i) * 0.005;
      pos[i * 3 + 1] += fireflyVelocities[i * 3 + 1] * dt + Math.cos(time * 0.5 + i * 0.3) * 0.004;
      pos[i * 3 + 2] += fireflyVelocities[i * 3 + 2] * dt;

      // Wrap around bounds
      if (pos[i * 3] > 12) pos[i * 3] = -12;
      if (pos[i * 3] < -12) pos[i * 3] = 12;
      if (pos[i * 3 + 1] > 2.5) pos[i * 3 + 1] = 0.3;
      if (pos[i * 3 + 1] < 0.2) pos[i * 3 + 1] = 2.5;
      if (pos[i * 3 + 2] > 5) pos[i * 3 + 2] = -18;
      if (pos[i * 3 + 2] < -18) pos[i * 3 + 2] = 5;
    }
    fireflyGeometry.attributes.position.needsUpdate = true;

    // Pulse opacity
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.0);
    fireflyMaterial.opacity = intensity * (0.4 + pulse * 0.5);
    fireflyMaterial.size = 0.12 + pulse * 0.08;
  }

  // ============================================================
  // CLOUDS - distant storm clouds
  // ============================================================
  let cloudMaterial;
  const cloudUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 }
  };

  function buildClouds() {
    const cloudGeo = new THREE.PlaneGeometry(400, 200, 1, 1);
    cloudMaterial = new THREE.ShaderMaterial({
      uniforms: cloudUniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        void main() {
          vec2 p = vUv * 4.0 + vec2(uTime * 0.05, 0.0);
          float c = 0.0;
          c += noise(p) * 0.5;
          c += noise(p * 2.0) * 0.25;
          c += noise(p * 4.0) * 0.125;
          c = smoothstep(0.4, 0.85, c);

          // Cloud base color (dark storm)
          vec3 col = vec3(0.08, 0.06, 0.10);

          gl_FragColor = vec4(col, c * uOpacity);
        }
      `
    });
    cloudSystem = new THREE.Mesh(cloudGeo, cloudMaterial);
    cloudSystem.position.set(0, 80, -150);
    cloudSystem.rotation.x = 0;
    scene.add(cloudSystem);

    // Second layer for variety
    const cloud2 = new THREE.Mesh(cloudGeo.clone(), cloudMaterial);
    cloud2.position.set(0, 60, 50);
    cloud2.rotation.x = 0;
    cloud2.rotation.z = Math.PI;
    scene.add(cloud2);
  }

  // ============================================================
  // SCENE KEYFRAMES (camera path through experience)
  // ============================================================
  const keyframes = [
    // 0.00 - Hero, golden hour eye-level prairie
    { p: 0.00, pos: [0, 1.6, 4], look: [0, 1.2, -8], storm: 0, rain: 0, cloud: 0, firefly: 0.5, underground: 0, gallery: 0, aerial: 0 },
    // 0.12 - Storm building, slight rise
    { p: 0.12, pos: [0, 2.0, 3], look: [0, 1.0, -7], storm: 0.3, rain: 0.15, cloud: 0.3, firefly: 0.4, underground: 0, gallery: 0, aerial: 0 },
    // 0.25 - Storm darkens, camera pulls back + up
    { p: 0.25, pos: [0, 2.8, 1.5], look: [0, 0.5, -5], storm: 0.6, rain: 0.5, cloud: 0.6, firefly: 0.2, underground: 0, gallery: 0, aerial: 0 },
    // 0.38 - Storm peaks, elevated cinematic angle
    { p: 0.38, pos: [-1.5, 3.5, 0], look: [0, 0.2, -3], storm: 1, rain: 1, cloud: 1, firefly: 0, underground: 0, gallery: 0, aerial: 0 },
    // 0.50 - Camera diving toward soil
    { p: 0.50, pos: [0, 4, 5], look: [0, -3, 0], storm: 0.7, rain: 0.5, cloud: 0.7, firefly: 0, underground: 0.4, gallery: 0, aerial: 0 },
    // 0.58 - Cross-section view, pulled back so both sides fit
    { p: 0.58, pos: [0, -3, 16], look: [0, -3, 0], storm: 0.4, rain: 0, cloud: 0.3, firefly: 0, underground: 1, gallery: 0, aerial: 0 },
    // 0.70 - Camera rising back up, storm passing
    { p: 0.70, pos: [0, 1.6, 4], look: [0, 1.2, -8], storm: 0.1, rain: 0, cloud: 0.1, firefly: 0.7, underground: 0, gallery: 0, aerial: 0 },
    // 0.80 - Establishing shot of recovering prairie, transitioning to aerial
    { p: 0.80, pos: [0, 5, 12], look: [0, 1, -5], storm: 0, rain: 0, cloud: 0, firefly: 0.4, underground: 0, gallery: 0, aerial: 0 },
    // 0.92 - Aerial pullback, high overview
    { p: 0.92, pos: [0, 35, 35], look: [0, 0, -20], storm: 0, rain: 0, cloud: 0, firefly: 0.1, underground: 0, gallery: 0, aerial: 1 },
    // 1.00 - Final aerial, slightly higher
    { p: 1.00, pos: [0, 45, 45], look: [0, 0, -30], storm: 0, rain: 0, cloud: 0, firefly: 0.05, underground: 0, gallery: 0, aerial: 1 }
  ];

  // Smoothstep for camera interpolation
  function smootherstep(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpArr(a, b, t) {
    return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  }

  function getKeyframe(p) {
    for (let i = 0; i < keyframes.length - 1; i++) {
      if (p >= keyframes[i].p && p <= keyframes[i + 1].p) {
        const span = keyframes[i + 1].p - keyframes[i].p;
        const local = span > 0 ? (p - keyframes[i].p) / span : 0;
        const t = smootherstep(Math.max(0, Math.min(1, local)));
        const a = keyframes[i];
        const b = keyframes[i + 1];
        return {
          pos: lerpArr(a.pos, b.pos, t),
          look: lerpArr(a.look, b.look, t),
          storm: lerp(a.storm, b.storm, t),
          rain: lerp(a.rain, b.rain, t),
          cloud: lerp(a.cloud, b.cloud, t),
          firefly: lerp(a.firefly, b.firefly, t),
          underground: lerp(a.underground, b.underground, t),
          gallery: lerp(a.gallery, b.gallery, t),
          aerial: lerp(a.aerial, b.aerial, t)
        };
      }
    }
    return keyframes[keyframes.length - 1];
  }

  // ============================================================
  // UPDATE LOOP
  // ============================================================
  function update(time) {
    const kf = getKeyframe(progress);

    // Camera with subtle mouse offset for parallax (only at hero)
    const heroMix = 1.0 - Math.min(1, Math.max(0, (progress - 0.3) / 0.2));
    const mouseOffsetX = mouseX * 0.4 * heroMix;
    const mouseOffsetY = mouseY * 0.2 * heroMix;

    // Camera shake during storm (gentle, peaks at progress 0.30-0.40)
    // Two slower sines so the shake reads as wind/rumble, not jitter
    const shakeAmt = kf.storm * kf.rain;
    const shakeX = (Math.sin(time * 6) * 0.5 + Math.sin(time * 4) * 0.3) * shakeAmt * 0.015;
    const shakeY = (Math.cos(time * 5) * 0.5 + Math.sin(time * 7) * 0.2) * shakeAmt * 0.010;

    camera.position.set(
      kf.pos[0] + mouseOffsetX + shakeX,
      kf.pos[1] + mouseOffsetY + shakeY,
      kf.pos[2]
    );
    camera.lookAt(kf.look[0], kf.look[1], kf.look[2]);

    // Sky uniforms
    skyUniforms.uTime.value = time;
    skyUniforms.uStorm.value = kf.storm;
    skyUniforms.uCloudCover.value = kf.cloud;

    // Sun color shifts with storm
    const stormAmt = kf.storm;
    sunLight.color.setHSL(
      0.08 - stormAmt * 0.08,  // hue shifts
      0.7 - stormAmt * 0.5,
      0.55 - stormAmt * 0.3
    );
    sunLight.intensity = lerp(1.4, 0.3, stormAmt);
    ambientLight.intensity = lerp(0.45, 0.18, stormAmt);
    ambientLight.color.setHSL(0.78, 0.3, 0.25 + stormAmt * 0.1);
    hemiLight.intensity = lerp(0.5, 0.15, stormAmt);

    // Fog matches sky
    scene.fog.color.setHSL(0.72, 0.3, 0.08 + (1 - stormAmt) * 0.1);
    scene.fog.density = lerp(0.012, 0.025, stormAmt);

    // Ground uniforms
    groundUniforms.uTime.value = time;
    groundUniforms.uStorm.value = kf.storm;
    groundUniforms.uWetness.value = kf.rain * 0.9;
    groundUniforms.uShowSurface.value = 1.0 - kf.underground;

    // Grass wind/storm
    grassUniforms.uTime.value = time;
    grassUniforms.uStorm.value = kf.storm;
    grassUniforms.uWindStrength.value = 0.25 + kf.storm * 0.6;

    // Cloud opacity
    cloudUniforms.uTime.value = time;
    cloudUniforms.uOpacity.value = kf.cloud;

    // Group visibility
    undergroundGroup.visible = kf.underground > 0.01;
    undergroundGroup.position.y = 0;
    undergroundGroup.traverse((o) => {
      if (o.material && 'opacity' in o.material && o !== bayouLevel) {
        // only override non-water mesh opacity if not already
      }
    });
    // Underground group fades in
    undergroundGroup.scale.setScalar(1);
    if (undergroundGroup.visible) {
      const fade = Math.min(1, kf.underground * 1.5);
      undergroundGroup.traverse((o) => {
        if (o.material && 'opacity' in o.material && o.userData.fadeable !== false) {
          o.material.transparent = true;
          const baseOp = o.userData.baseOpacity ?? o.material.opacity;
          o.userData.baseOpacity = baseOp;
          o.material.opacity = baseOp * fade;
        }
      });
    }

    aerialGroup.visible = kf.aerial > 0.01;
    if (aerialGroup.visible) {
      aerialGroup.rotation.y = time * 0.01;
    }

    // Lightning flashes during storm
    if (kf.storm > 0.4 && time - lastLightning > 4) {
      if (Math.random() < 0.008 * kf.storm) {
        lightningIntensity = 1.5;
        lastLightning = time;
      }
    }
    lightningIntensity *= 0.92;
    lightningLight.intensity = lightningIntensity;
    if (lightningIntensity > 0.1) {
      sunLight.intensity = lerp(1.4, 0.3, stormAmt) + lightningIntensity * 0.8;
    }

    // Rain update
    updateRain(0.016, kf.rain);
    updateFireflies(0.016, time, kf.firefly);
    updateBirds(0.016, time, kf.storm);

    // Water drops in cross-section
    if (undergroundGroup.visible) {
      for (const drop of waterDrops) {
        if (drop.userData.side === 'native') {
          // Fall down, reset when reaching depth
          drop.position.y -= 0.06 * (1 + kf.rain);
          if (drop.position.y < -7) {
            drop.position.y = 5 + Math.random() * 1;
            drop.position.x = -4 + (Math.random() - 0.5) * 1.5;
          }
        } else {
          // Run off to the right
          drop.position.x += 0.04 * (1 + kf.rain);
          drop.position.y = 0.1 + Math.sin(time * 3 + drop.userData.offset) * 0.05;
          if (drop.position.x > 8) {
            drop.position.x = 4 + (Math.random() - 0.5) * 1;
            drop.position.y = 0.1;
          }
        }
      }
      // Bayou level rises with rain on turf side
      const baseBayouY = -8.5;
      const targetBayouY = baseBayouY + kf.rain * 0.8;
      bayouLevel.position.y = lerp(bayouLevel.position.y, targetBayouY, 0.05);
    }
  }

  // ============================================================
  // ANIMATE
  // ============================================================
  function animate() {
    requestAnimationFrame(animate);
    const time = clock.getElapsedTime();

    // Smooth progress (lerp toward target)
    progress += (targetProgress - progress) * 0.1;

    update(time);
    renderer.render(scene, camera);
  }

  // ============================================================
  // EVENT HANDLERS
  // ============================================================
  function onScroll() {
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    targetProgress = docH > 0 ? Math.min(1, Math.max(0, window.scrollY / docH)) : 0;
    updateProgressRail();
  }

  function onMouseMove(e) {
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
  }

  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  }

  function updateProgressRail() {
    const dots = document.querySelectorAll('#progress-rail .dot');
    const which = Math.min(dots.length - 1, Math.floor(progress * dots.length));
    dots.forEach((d, i) => d.classList.toggle('active', i === which));
  }

  // ============================================================
  // BOOT
  // ============================================================
  function setupPlayButton() {
    const btn = document.getElementById('playBtn');
    if (!btn) return;
    let isPlaying = false;
    let abort = false;
    btn.addEventListener('click', () => {
      if (isPlaying) return;
      isPlaying = true;
      abort = false;
      btn.style.opacity = '0.5';
      btn.style.pointerEvents = 'none';

      // Wait for any in-flight scroll smoothing to settle, then animate
      const startScroll = window.scrollY;
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      const duration = 36000; // 36 second tour — long enough to read each card
      const startTime = performance.now();

      function step(now) {
        if (abort) {
          isPlaying = false;
          btn.style.opacity = '1';
          btn.style.pointerEvents = 'auto';
          return;
        }
        const t = Math.min(1, (now - startTime) / duration);
        // Gentle ease: slight acceleration in the first 20%, mostly linear,
        // slight deceleration in the last 20%. Peak speed ~1.5x average
        // (vs the previous cubic ease-in-out which hit 3x at the middle).
        let eased;
        if (t < 0.2) {
          const u = t / 0.2;
          eased = 0.15 * (u * u);
        } else if (t < 0.8) {
          eased = 0.15 + (t - 0.2) * 1.0625; // linear segment, ~70% of journey
        } else {
          const u = (t - 0.8) / 0.2;
          eased = 0.85 + 0.15 * (1 - (1 - u) * (1 - u));
        }
        const target = eased * docH;
        window.scrollTo(0, target);
        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          isPlaying = false;
          btn.style.opacity = '1';
          btn.style.pointerEvents = 'auto';
        }
      }
      requestAnimationFrame(step);

      // Allow user to cancel by scrolling
      const cancelHandler = () => {
        if (isPlaying) {
          abort = true;
          window.removeEventListener('wheel', cancelHandler);
          window.removeEventListener('touchstart', cancelHandler);
          window.removeEventListener('keydown', cancelHandler);
        }
      };
      window.addEventListener('wheel', cancelHandler, { once: true, passive: true });
      window.addEventListener('touchstart', cancelHandler, { once: true, passive: true });
      window.addEventListener('keydown', cancelHandler, { once: true });
    });
  }

  function setupBackToTop() {
    const btn = document.getElementById('backToTop');
    if (!btn) return;
    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // Show/hide based on scroll position
    function checkVisibility() {
      if (window.scrollY > window.innerHeight * 0.5) {
        btn.classList.add('visible');
      } else {
        btn.classList.remove('visible');
      }
    }
    window.addEventListener('scroll', checkVisibility, { passive: true });
    checkVisibility();
  }

  function setupReplayButton() {
    const btn = document.getElementById('replayBtn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      // Scroll to top first, then trigger the play button if it exists
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        const playBtn = document.getElementById('playBtn');
        if (playBtn) playBtn.click();
      }, 800);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      init();
      setupPlayButton();
      setupBackToTop();
      setupReplayButton();
    });
  } else {
    init();
    setupPlayButton();
    setupBackToTop();
    setupReplayButton();
  }
})();
