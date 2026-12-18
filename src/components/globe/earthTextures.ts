import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { FeatureCollection, Geometry } from 'geojson';
import countriesAtlas from 'world-atlas/countries-110m.json';

export interface EarthTextureBundle {
  albedoMap: THREE.CanvasTexture;
}

let cachedCountries: FeatureCollection<Geometry> | null = null;

function getCountriesGeoJson(): FeatureCollection<Geometry> {
  if (cachedCountries) return cachedCountries;
  const topology = countriesAtlas as unknown as Topology<{
    countries: GeometryCollection;
  }>;
  cachedCountries = feature(topology, topology.objects.countries) as FeatureCollection<Geometry>;
  return cachedCountries;
}

/**
 * Generates ONE compact, opaque equirectangular CanvasTexture from the bundled
 * ~106 KB Natural Earth 110m world atlas. Zero external network fetch, zero noise loops,
 * and zero extra roughness/bump/cloud textures.
 */
export function createEarthTextures(isMobile: boolean): EarthTextureBundle {
  const width = isMobile ? 1024 : 1536;
  const height = isMobile ? 512 : 768;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });

  if (!ctx) {
    throw new Error('2D canvas context unavailable for globe texture');
  }

  // Deep Midnight Blue ocean depth gradient (#0C2D36 -> #123C46 -> #0A262E)
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#0C2D36');
  oceanGrad.addColorStop(0.25, '#123C46');
  oceanGrad.addColorStop(0.5, '#0F3842');
  oceanGrad.addColorStop(0.75, '#123C46');
  oceanGrad.addColorStop(1, '#0A262E');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  const projectX = (lon: number): number => ((lon + 180) / 360) * width;
  const projectY = (lat: number): number => ((90 - lat) / 180) * height;

  const appendRings = (rings: number[][][]) => {
    for (let r = 0; r < rings.length; r++) {
      const ring = rings[r];
      if (!ring.length) continue;
      let prevLon = ring[0][0];
      ctx.moveTo(projectX(prevLon), projectY(ring[0][1]));
      for (let i = 1; i < ring.length; i++) {
        const lon = ring[i][0];
        const lat = ring[i][1];
        // Break path cleanly across the ±180° antimeridian so no streaks cross the ocean
        if (Math.abs(lon - prevLon) > 180) {
          ctx.moveTo(projectX(lon), projectY(lat));
        } else {
          ctx.lineTo(projectX(lon), projectY(lat));
        }
        prevLon = lon;
      }
      ctx.closePath();
    }
  };

  const geo = getCountriesGeoJson();
  ctx.beginPath();
  for (let i = 0; i < geo.features.length; i++) {
    const geom = geo.features[i].geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      appendRings(geom.coordinates as number[][][]);
    } else if (geom.type === 'MultiPolygon') {
      const polys = geom.coordinates as number[][][][];
      for (let p = 0; p < polys.length; p++) {
        appendRings(polys[p]);
      }
    }
  }

  // Single batched coastal bloom -> landmass fill -> Champagne Gold borders
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(117, 169, 161, 0.24)';
  ctx.lineWidth = isMobile ? 2.5 : 4;
  ctx.stroke();

  ctx.fillStyle = '#075B5B';
  ctx.fill();

  ctx.strokeStyle = 'rgba(198, 166, 107, 0.56)';
  ctx.lineWidth = isMobile ? 0.7 : 0.95;
  ctx.stroke();

  // Subtle architectural latitude / longitude graticules
  ctx.beginPath();
  for (let lon = -180; lon <= 180; lon += 15) {
    if (lon === 0) continue;
    const x = projectX(lon);
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    if (lat === 0) continue;
    const y = projectY(lat);
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.strokeStyle = 'rgba(117, 169, 161, 0.14)';
  ctx.lineWidth = isMobile ? 0.65 : 0.85;
  ctx.stroke();

  // Prime Meridian & Equator accents in Champagne Gold
  ctx.beginPath();
  const pmX = projectX(0);
  const eqY = projectY(0);
  ctx.moveTo(pmX, 0);
  ctx.lineTo(pmX, height);
  ctx.moveTo(0, eqY);
  ctx.lineTo(width, eqY);
  ctx.strokeStyle = 'rgba(198, 166, 107, 0.24)';
  ctx.lineWidth = isMobile ? 0.8 : 1;
  ctx.stroke();

  const albedoMap = new THREE.CanvasTexture(canvas);
  albedoMap.colorSpace = THREE.NoColorSpace;
  albedoMap.anisotropy = isMobile ? 1 : 2;
  albedoMap.minFilter = THREE.LinearMipmapLinearFilter;
  albedoMap.magFilter = THREE.LinearFilter;
  albedoMap.generateMipmaps = true;
  albedoMap.needsUpdate = true;

  return { albedoMap };
}
