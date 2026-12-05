import * as THREE from 'three';

let cachedGeoJson: unknown | null = null;
let geoJsonPromise: Promise<unknown | null> | null = null;

function fetchCountriesGeoJson(): Promise<unknown | null> {
  if (cachedGeoJson) return Promise.resolve(cachedGeoJson);
  if (!geoJsonPromise) {
    geoJsonPromise = fetch('https://raw.githubusercontent.com/datasets/geo-countries/main/data/countries.geojson')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) cachedGeoJson = data;
        return data;
      })
      .catch(() => null);
  }
  return geoJsonPromise;
}

/**
 * Minimal deterministic 2D value noise for procedural cloud bands and subtle bathymetry texture.
 */
function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const a = hash2d(xi, yi);
  const b = hash2d(xi + 1, yi);
  const c = hash2d(xi, yi + 1);
  const d = hash2d(xi + 1, yi + 1);

  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function fbm(x: number, y: number): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    val += amp * smoothNoise(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

/**
 * Simplified continental fallback polygons (equirectangular lon/lat) displayed instantly
 * before countries.geojson completes loading or if the network is offline.
 */
const FALLBACK_CONTINENTS: Array<Array<[number, number]>> = [
  // North America
  [[-168, 66], [-140, 70], [-95, 70], [-56, 52], [-70, 42], [-81, 25], [-96, 18], [-82, 9], [-105, 20], [-124, 40], [-135, 58]],
  // Greenland
  [[-55, 60], [-20, 72], [-18, 82], [-65, 81], [-58, 68]],
  // South America
  [[-78, 10], [-52, 5], [-35, -6], [-42, -23], [-58, -38], [-68, -54], [-75, -45], [-71, -18], [-81, -4]],
  // Europe
  [[-9, 36], [3, 43], [-5, 48], [6, 54], [14, 58], [28, 70], [42, 66], [42, 46], [28, 41], [15, 38], [2, 39]],
  // Africa
  [[-17, 15], [-6, 35], [12, 37], [33, 31], [43, 12], [51, 11], [40, -10], [28, -33], [18, -34], [12, -16], [9, 4], [-8, 5]],
  // Asia + Arabian Peninsula + India + Southeast Asia
  [[35, 36], [44, 42], [60, 56], [100, 72], [170, 66], [142, 46], [122, 32], [108, 12], [98, 16], [88, 22], [77, 8], [66, 24], [58, 22], [55, 16], [43, 13], [36, 29]],
  // Australia
  [[114, -22], [132, -12], [143, -11], [153, -27], [147, -38], [130, -32], [115, -34]],
  // New Zealand
  [[166, -46], [178, -37], [174, -35], [167, -44]],
];

export interface EarthTextureBundle {
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  cloudMap: THREE.CanvasTexture;
}

export function createEarthTextures(isMobile: boolean, onGeoReady?: () => void): EarthTextureBundle {
  const width = isMobile ? 1024 : 2048;
  const height = isMobile ? 512 : 1024;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const roughCtx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = width;
  bumpCanvas.height = height;
  const bumpCtx = bumpCanvas.getContext('2d');

  const cloudW = isMobile ? 512 : 1024;
  const cloudH = isMobile ? 256 : 512;
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = cloudW;
  cloudCanvas.height = cloudH;
  const cloudCtx = cloudCanvas.getContext('2d');

  if (!albedoCtx || !roughCtx || !bumpCtx || !cloudCtx) {
    throw new Error('2D canvas context unavailable for globe textures');
  }

  const paintBaseAndGrid = () => {
    // Ocean depth gradient (Midnight Blue #123C46 & deep oceanic shadow)
    const oceanGrad = albedoCtx.createLinearGradient(0, 0, 0, height);
    oceanGrad.addColorStop(0, '#0C2D36');
    oceanGrad.addColorStop(0.25, '#123C46');
    oceanGrad.addColorStop(0.5, '#0F3842');
    oceanGrad.addColorStop(0.75, '#123C46');
    oceanGrad.addColorStop(1, '#0A262E');
    albedoCtx.fillStyle = oceanGrad;
    albedoCtx.fillRect(0, 0, width, height);

    // Subtle ocean roughness (specular sheen ~0.38 -> rgb ~97)
    roughCtx.fillStyle = 'rgb(96, 96, 96)';
    roughCtx.fillRect(0, 0, width, height);

    // Ocean elevation baseline
    bumpCtx.fillStyle = 'rgb(30, 30, 30)';
    bumpCtx.fillRect(0, 0, width, height);
  };

  const paintGraticules = () => {
    albedoCtx.save();
    albedoCtx.lineWidth = isMobile ? 0.7 : 0.9;
    for (let lon = -180; lon <= 180; lon += 15) {
      const x = ((lon + 180) / 360) * width;
      albedoCtx.strokeStyle = lon === 0 ? 'rgba(198, 166, 107, 0.22)' : 'rgba(117, 169, 161, 0.14)';
      albedoCtx.beginPath();
      albedoCtx.moveTo(x, 0);
      albedoCtx.lineTo(x, height);
      albedoCtx.stroke();
    }
    for (let lat = -75; lat <= 75; lat += 15) {
      const y = ((90 - lat) / 180) * height;
      albedoCtx.strokeStyle = lat === 0 ? 'rgba(198, 166, 107, 0.26)' : 'rgba(117, 169, 161, 0.14)';
      albedoCtx.beginPath();
      albedoCtx.moveTo(0, y);
      albedoCtx.lineTo(width, y);
      albedoCtx.stroke();
    }
    albedoCtx.restore();
  };

  const project = (lon: number, lat: number): [number, number] => [
    ((lon + 180) / 360) * width,
    ((90 - lat) / 180) * height,
  ];

  const drawFallbackContinents = () => {
    paintBaseAndGrid();
    for (const poly of FALLBACK_CONTINENTS) {
      const trace = (ctx: CanvasRenderingContext2D) => {
        ctx.beginPath();
        poly.forEach(([lon, lat], idx) => {
          const [x, y] = project(lon, lat);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
      };

      // Coastal glow
      trace(albedoCtx);
      albedoCtx.strokeStyle = 'rgba(117, 169, 161, 0.28)';
      albedoCtx.lineWidth = isMobile ? 4 : 7;
      albedoCtx.stroke();

      // Land fill (Deep Teal #075B5B)
      trace(albedoCtx);
      albedoCtx.fillStyle = '#075B5B';
      albedoCtx.fill();
      albedoCtx.strokeStyle = 'rgba(198, 166, 107, 0.72)';
      albedoCtx.lineWidth = isMobile ? 0.9 : 1.3;
      albedoCtx.stroke();

      // Matte-satin land roughness
      trace(roughCtx);
      roughCtx.fillStyle = 'rgb(205, 205, 205)';
      roughCtx.fill();

      // Raised continent relief
      trace(bumpCtx);
      bumpCtx.fillStyle = 'rgb(160, 160, 160)';
      bumpCtx.fill();
    }
    paintGraticules();
  };

  const drawGeoJson = (geojson: { features?: Array<{ geometry?: { type: string; coordinates: unknown } }> }) => {
    paintBaseAndGrid();

    const features = geojson.features ?? [];
    const drawRings = (rings: number[][][], target: 'albedo' | 'rough' | 'bump') => {
      const ctx = target === 'albedo' ? albedoCtx : target === 'rough' ? roughCtx : bumpCtx;
      ctx.beginPath();
      for (const ring of rings) {
        if (!ring.length) continue;
        for (let i = 0; i < ring.length; i++) {
          const [lon, lat] = ring[i];
          const [x, y] = project(lon, lat);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
    };

    // Pass 1: Coastal shelf bloom in Soft Teal
    albedoCtx.save();
    albedoCtx.strokeStyle = 'rgba(117, 169, 161, 0.2)';
    albedoCtx.lineWidth = isMobile ? 3.5 : 6;
    albedoCtx.lineJoin = 'round';
    for (const f of features) {
      const g = f.geometry;
      if (!g) continue;
      if (g.type === 'Polygon') {
        drawRings(g.coordinates as number[][][], 'albedo');
        albedoCtx.stroke();
      } else if (g.type === 'MultiPolygon') {
        for (const poly of g.coordinates as number[][][][]) {
          drawRings(poly, 'albedo');
          albedoCtx.stroke();
        }
      }
    }
    albedoCtx.restore();

    // Pass 2: Landmasses + Champagne Gold country borders + Roughness & Bump relief
    for (const f of features) {
      const g = f.geometry;
      if (!g) continue;
      const polys =
        g.type === 'Polygon'
          ? [g.coordinates as number[][][]]
          : g.type === 'MultiPolygon'
          ? (g.coordinates as number[][][][])
          : [];

      for (const poly of polys) {
        drawRings(poly, 'albedo');
        albedoCtx.fillStyle = '#075B5B';
        albedoCtx.fill();
        albedoCtx.strokeStyle = 'rgba(198, 166, 107, 0.52)';
        albedoCtx.lineWidth = isMobile ? 0.65 : 0.95;
        albedoCtx.stroke();

        drawRings(poly, 'rough');
        roughCtx.fillStyle = 'rgb(208, 208, 208)';
        roughCtx.fill();

        drawRings(poly, 'bump');
        bumpCtx.fillStyle = 'rgb(165, 165, 165)';
        bumpCtx.fill();
      }
    }

    paintGraticules();
  };

  // Paint initial fallback synchronously
  drawFallbackContinents();

  // Generate drifting cloud layer texture (Warm Ivory wisps)
  const cloudImg = cloudCtx.createImageData(cloudW, cloudH);
  const data = cloudImg.data;
  for (let y = 0; y < cloudH; y++) {
    const latFade = Math.sin((y / cloudH) * Math.PI);
    for (let x = 0; x < cloudW; x++) {
      // Seamless horizontal wrap approximation via cosine blending
      const nx = (x / cloudW) * 6;
      const ny = (y / cloudH) * 3;
      const n = fbm(nx, ny);
      const density = Math.max(0, (n - 0.56) * 2.4) * latFade;
      const idx = (y * cloudW + x) * 4;
      data[idx] = 237; // #EDEAE2
      data[idx + 1] = 234;
      data[idx + 2] = 226;
      data[idx + 3] = Math.min(255, Math.floor(density * 140));
    }
  }
  cloudCtx.putImageData(cloudImg, 0, 0);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = isMobile ? 2 : 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 2;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 2;

  const cloudMap = new THREE.CanvasTexture(cloudCanvas);
  cloudMap.colorSpace = THREE.SRGBColorSpace;
  cloudMap.wrapS = THREE.RepeatWrapping;

  // Upgrade seamlessly when GeoJSON resolves
  fetchCountriesGeoJson().then((geojson) => {
    if (!geojson) return;
    drawGeoJson(geojson as { features?: Array<{ geometry?: { type: string; coordinates: unknown } }> });
    albedoMap.needsUpdate = true;
    roughnessMap.needsUpdate = true;
    bumpMap.needsUpdate = true;
    onGeoReady?.();
  });

  return { albedoMap, roughnessMap, bumpMap, cloudMap };
}
