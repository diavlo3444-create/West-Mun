import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createEarthTextures } from './globe/earthTextures';
import {
  DIPLOMATIC_ARCS,
  DIPLOMATIC_HUBS,
  GLOBE_DESTINATIONS,
  latLonToVector3,
  targetQuaternionForLatLon,
  type GlobeDestination,
} from './globe/globeChoreography';

interface DestinationMetric {
  destination: GlobeDestination;
  startY: number;
  endY: number;
  transitionStart: number;
  transitionEnd: number;
  quat: THREE.Quaternion;
}

function isSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext | null): boolean {
  if (!gl) return true;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software Adapter|Microsoft Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

export const DiplomaticGlobeStage: React.FC = React.memo(() => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [activeDestination, setActiveDestination] = useState<GlobeDestination>(GLOBE_DESTINATIONS[0]);

  const activeIdRef = useRef<string>(GLOBE_DESTINATIONS[0].id);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer | null = null;
    let pmremGenerator: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let rafId = 0;
    let disposed = false;

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    // Precomputed exact North-Up quaternion for the initial Africa destination
    const initialQuat = targetQuaternionForLatLon(
      GLOBE_DESTINATIONS[0].lat,
      GLOBE_DESTINATIONS[0].lon,
    );

    const targetState = {
      quat: initialQuat.clone(),
      camZ: isMobile ? GLOBE_DESTINATIONS[0].cameraZMobile : GLOBE_DESTINATIONS[0].cameraZDesktop,
      offsetX: isMobile ? 0 : GLOBE_DESTINATIONS[0].offsetXDesktop,
      offsetY: isMobile ? GLOBE_DESTINATIONS[0].offsetYMobile : GLOBE_DESTINATIONS[0].offsetYDesktop,
      scale: isMobile ? GLOBE_DESTINATIONS[0].globeScaleMobile : GLOBE_DESTINATIONS[0].globeScaleDesktop,
    };

    // Layout measurement cache for deterministic scroll-linked continent navigation
    let destinationMetrics: DestinationMetric[] = [];

    const measureDestinations = () => {
      const raw: Array<{ destination: GlobeDestination; startY: number; endY: number }> = [];
      for (const dest of GLOBE_DESTINATIONS) {
        const elements = dest.sectionIds
          .map((id) => document.getElementById(id))
          .filter((el): el is HTMLElement => el !== null && el.offsetHeight > 0);
        if (!elements.length) continue;

        const startY = Math.min(...elements.map((el) => el.offsetTop));
        const endY = Math.max(...elements.map((el) => el.offsetTop + el.offsetHeight));
        raw.push({ destination: dest, startY, endY });
      }

      raw.sort((a, b) => a.startY - b.startY);

      destinationMetrics = raw.map((item, idx) => {
        const span = Math.max(1, item.endY - item.startY);
        const nextItem = raw[idx + 1];
        // Hold the continent centered across ~75%+ of the section before transitioning cleanly
        const transitionStart = nextItem
          ? Math.max(item.startY + span * 0.72, item.endY - 220)
          : item.endY;
        const transitionEnd = nextItem
          ? Math.min(nextItem.startY + Math.min(Math.max(1, nextItem.endY - nextItem.startY) * 0.12, 160), nextItem.endY)
          : item.endY;

        return {
          destination: item.destination,
          startY: item.startY,
          endY: item.endY,
          transitionStart,
          transitionEnd: Math.max(transitionStart + 1, transitionEnd),
          quat: targetQuaternionForLatLon(item.destination.lat, item.destination.lon),
        };
      });
    };

    const computeScrollTargets = () => {
      if (!destinationMetrics.length) return;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const viewMid = scrollY + window.innerHeight * 0.42;
      const mobileNow = window.innerWidth < 768;

      let idxA = 0;
      let idxB = 0;
      let blend = 0;

      const lastIdx = destinationMetrics.length - 1;
      if (viewMid <= destinationMetrics[0].transitionStart) {
        idxA = idxB = 0;
        blend = 0;
      } else if (viewMid >= destinationMetrics[lastIdx - 1]?.transitionEnd) {
        idxA = idxB = lastIdx;
        blend = 0;
      } else {
        for (let i = 0; i < lastIdx; i++) {
          const cur = destinationMetrics[i];
          const next = destinationMetrics[i + 1];

          if (viewMid >= cur.transitionStart && viewMid <= cur.transitionEnd) {
            idxA = i;
            idxB = i + 1;
            const span = Math.max(1, cur.transitionEnd - cur.transitionStart);
            const rawT = THREE.MathUtils.clamp((viewMid - cur.transitionStart) / span, 0, 1);
            // Smoothstep easing strictly between destinations
            blend = rawT * rawT * (3 - 2 * rawT);
            break;
          }

          if (viewMid > cur.transitionEnd && viewMid < next.transitionStart) {
            idxA = idxB = i + 1;
            blend = 0;
            break;
          }
        }
      }

      const metricA = destinationMetrics[idxA];
      const metricB = destinationMetrics[idxB];
      const destA = metricA.destination;
      const destB = metricB.destination;

      const activeDest = blend < 0.5 ? destA : destB;
      if (activeDest.id !== activeIdRef.current) {
        activeIdRef.current = activeDest.id;
        setActiveDestination(activeDest);
      }

      targetState.quat.slerpQuaternions(metricA.quat, metricB.quat, blend);
      targetState.camZ = THREE.MathUtils.lerp(
        mobileNow ? destA.cameraZMobile : destA.cameraZDesktop,
        mobileNow ? destB.cameraZMobile : destB.cameraZDesktop,
        blend,
      );
      targetState.offsetX = mobileNow
        ? 0
        : THREE.MathUtils.lerp(destA.offsetXDesktop, destB.offsetXDesktop, blend);
      targetState.offsetY = THREE.MathUtils.lerp(
        mobileNow ? destA.offsetYMobile : destA.offsetYDesktop,
        mobileNow ? destB.offsetYMobile : destB.offsetYDesktop,
        blend,
      );
      targetState.scale = THREE.MathUtils.lerp(
        mobileNow ? destA.globeScaleMobile : destA.globeScaleDesktop,
        mobileNow ? destB.globeScaleMobile : destB.globeScaleDesktop,
        blend,
      );
    };

    let camera: THREE.PerspectiveCamera | null = null;

    const onResize = () => {
      if (renderer && camera) {
        const w = Math.max(1, window.innerWidth);
        const h = Math.max(1, window.innerHeight);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      measureDestinations();
      computeScrollTargets();
    };

    const onScroll = () => {
      computeScrollTargets();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    const settleTimer = window.setTimeout(() => {
      measureDestinations();
      computeScrollTargets();
    }, 900);

    let bodyObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      bodyObserver = new ResizeObserver(() => {
        measureDestinations();
        computeScrollTargets();
      });
      bodyObserver.observe(document.body);
    }

    measureDestinations();
    computeScrollTargets();

    let onVisibilityChange: (() => void) | null = null;

    try {
      const scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);
      camera.position.set(0, 0, targetState.camZ);

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: !isMobile,
        powerPreference: 'high-performance',
      });

      const gl = renderer.getContext();
      if (isSoftwareWebGL(gl)) {
        renderer.dispose();
        renderer = null;
        setFallbackMode(true);
      } else {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;outline:none;pointer-events:none;';
        renderer.domElement.setAttribute('aria-hidden', 'true');
        host.appendChild(renderer.domElement);

        // Subtle PBR Environment for ocean specular highlights and champagne gold arcs
        pmremGenerator = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        envRT = pmremGenerator.fromScene(roomEnv, 0.04);
        scene.environment = envRT.texture;
        scene.environmentIntensity = 0.42;
        roomEnv.dispose();

        // Cinematic Three-Point Diplomatic Lighting
        const ambient = new THREE.AmbientLight(0xd9e8e5, 0.65);
        const keySun = new THREE.DirectionalLight(0xedeae2, 2.2);
        keySun.position.set(4.5, 2.4, 5.2);
        const tealRim = new THREE.DirectionalLight(0x75a9a1, 1.15);
        tealRim.position.set(-5.0, -1.5, -2.5);
        const goldFill = new THREE.PointLight(0xc6a66b, 1.4, 14);
        goldFill.position.set(2.2, -2.0, 3.2);
        scene.add(ambient, keySun, tealRim, goldFill);

        // Restrained Deep-Space Starfield (fixed so nothing drifts against scroll focus)
        const starCount = isMobile ? 380 : 820;
        const starPos = new Float32Array(starCount * 3);
        let seed = 109;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };
        for (let i = 0; i < starCount; i++) {
          const r = 9 + rand() * 16;
          const theta = rand() * Math.PI * 2;
          const phi = Math.acos(2 * rand() - 1);
          starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
          starPos[i * 3 + 1] = r * Math.cos(phi);
          starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
        const starMat = new THREE.PointsMaterial({
          color: 0xedeae2,
          size: isMobile ? 0.022 : 0.018,
          transparent: true,
          opacity: 0.38,
          sizeAttenuation: true,
          depthWrite: false,
        });
        const stars = new THREE.Points(starGeo, starMat);
        scene.add(stars);
        geometries.push(starGeo);
        materials.push(starMat);

        // Master Globe Rig (translated per viewport & destination)
        const rigGroup = new THREE.Group();
        rigGroup.position.set(targetState.offsetX, targetState.offsetY, 0);
        rigGroup.scale.setScalar(targetState.scale);
        scene.add(rigGroup);

        // Planet Spin Group driven strictly by deterministic Quaternion slerp
        const earthGroup = new THREE.Group();
        earthGroup.quaternion.copy(targetState.quat);
        rigGroup.add(earthGroup);

        // Earth Core Sphere
        const EARTH_RADIUS = 1.28;
        const segments = isMobile ? 48 : 88;
        const texBundle = createEarthTextures(isMobile);
        textures.push(texBundle.albedoMap, texBundle.roughnessMap, texBundle.bumpMap, texBundle.cloudMap);

        const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, segments, segments);
        const earthMat = new THREE.MeshStandardMaterial({
          map: texBundle.albedoMap,
          roughnessMap: texBundle.roughnessMap,
          bumpMap: texBundle.bumpMap,
          bumpScale: 0.025,
          roughness: 0.9,
          metalness: 0.12,
        });
        const earthMesh = new THREE.Mesh(earthGeo, earthMat);
        earthGroup.add(earthMesh);
        geometries.push(earthGeo);
        materials.push(earthMat);

        // Subtle Cloud Shell locked cleanly to Earth
        const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.015, isMobile ? 36 : 64, isMobile ? 36 : 64);
        const cloudMat = new THREE.MeshStandardMaterial({
          map: texBundle.cloudMap,
          transparent: true,
          opacity: 0.2,
          roughness: 1,
          metalness: 0,
          depthWrite: false,
        });
        const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
        earthGroup.add(cloudMesh);
        geometries.push(cloudGeo);
        materials.push(cloudMat);

        // Fresnel Atmospheric Rim Scattering (Soft Teal -> Warm Ivory glow)
        const atmosGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.085, isMobile ? 36 : 64, isMobile ? 36 : 64);
        const atmosMat = new THREE.ShaderMaterial({
          uniforms: {
            uTeal: { value: new THREE.Color('#75A9A1') },
            uIvory: { value: new THREE.Color('#EDEAE2') },
            uSunDir: { value: new THREE.Vector3(0.65, 0.35, 0.72).normalize() },
          },
          vertexShader: `
            varying vec3 vNormal;
            varying vec3 vViewPos;
            varying vec3 vWorldNormal;
            void main() {
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              vNormal = normalize(normalMatrix * normal);
              vWorldNormal = normalize(mat3(modelMatrix) * normal);
              vViewPos = -mvPos.xyz;
              gl_Position = projectionMatrix * mvPos;
            }
          `,
          fragmentShader: `
            uniform vec3 uTeal;
            uniform vec3 uIvory;
            uniform vec3 uSunDir;
            varying vec3 vNormal;
            varying vec3 vViewPos;
            varying vec3 vWorldNormal;
            void main() {
              vec3 n = normalize(vNormal);
              vec3 v = normalize(vViewPos);
              float rim = pow(clamp(1.0 - max(dot(n, v), 0.0), 0.0, 1.0), 3.1);
              float sunFactor = smoothstep(-0.35, 0.75, dot(normalize(vWorldNormal), uSunDir));
              vec3 col = mix(uTeal, uIvory, sunFactor * 0.42);
              gl_FragColor = vec4(col, rim * (0.22 + 0.38 * sunFactor));
            }
          `,
          transparent: true,
          side: THREE.BackSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
        rigGroup.add(atmosMesh);
        geometries.push(atmosGeo);
        materials.push(atmosMat);

        // Subtle Architectural Meridian Halo Ring
        const ringGeo = new THREE.TorusGeometry(EARTH_RADIUS * 1.18, 0.0022, 8, 128);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xc6a66b,
          transparent: true,
          opacity: 0.16,
        });
        const orbitRing = new THREE.Mesh(ringGeo, ringMat);
        orbitRing.rotation.set(Math.PI * 0.42, Math.PI * 0.14, 0);
        rigGroup.add(orbitRing);
        geometries.push(ringGeo);
        materials.push(ringMat);

        // Diplomatic Continent & Host Capital Hub Markers
        const hubPositions = new Map<string, THREE.Vector3>();
        const primaryHalos: THREE.Mesh[] = [];
        const surfaceDotGeo = new THREE.SphereGeometry(0.015, 12, 12);
        const primaryDotGeo = new THREE.SphereGeometry(0.022, 14, 14);
        const dotMat = new THREE.MeshBasicMaterial({ color: 0xedeae2 });
        const primaryDotMat = new THREE.MeshBasicMaterial({ color: 0xc6a66b });
        const hubRingGeo = new THREE.TorusGeometry(0.042, 0.0022, 8, 32);
        const hubRingMat = new THREE.MeshBasicMaterial({
          color: 0xc6a66b,
          transparent: true,
          opacity: 0.78,
        });
        geometries.push(surfaceDotGeo, primaryDotGeo, hubRingGeo);
        materials.push(dotMat, primaryDotMat, hubRingMat);

        const tmpLookTarget = new THREE.Vector3();
        for (const hub of DIPLOMATIC_HUBS) {
          const pos = latLonToVector3(hub.lat, hub.lon, EARTH_RADIUS * 1.007);
          hubPositions.set(hub.id, pos.clone());

          const hubGroup = new THREE.Group();
          hubGroup.position.copy(pos);
          tmpLookTarget.copy(pos).multiplyScalar(2);
          hubGroup.lookAt(tmpLookTarget);

          const dot = new THREE.Mesh(
            hub.isPrimary ? primaryDotGeo : surfaceDotGeo,
            hub.isPrimary ? primaryDotMat : dotMat,
          );
          hubGroup.add(dot);

          if (hub.isPrimary) {
            const haloMat = hubRingMat.clone();
            materials.push(haloMat);
            const haloMesh = new THREE.Mesh(hubRingGeo, haloMat);
            hubGroup.add(haloMesh);
            primaryHalos.push(haloMesh);
          } else {
            const subtleRing = new THREE.Mesh(hubRingGeo, hubRingMat);
            subtleRing.scale.setScalar(0.68);
            hubGroup.add(subtleRing);
          }

          earthGroup.add(hubGroup);
        }

        // Champagne Gold Diplomatic Route Arcs
        const arcMat = new THREE.MeshBasicMaterial({
          color: 0xc6a66b,
          transparent: true,
          opacity: 0.4,
        });
        materials.push(arcMat);

        DIPLOMATIC_ARCS.forEach(([fromId, toId]) => {
          const pA = hubPositions.get(fromId);
          const pB = hubPositions.get(toId);
          if (!pA || !pB) return;

          const distance = pA.distanceTo(pB);
          const arcPeak = EARTH_RADIUS + Math.min(0.42, distance * 0.22);
          const points: THREE.Vector3[] = [];
          const steps = 28;
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const interp = new THREE.Vector3().lerpVectors(pA, pB, t).normalize();
            const lift = Math.sin(t * Math.PI) * (arcPeak - EARTH_RADIUS);
            interp.multiplyScalar(EARTH_RADIUS + 0.008 + lift);
            points.push(interp);
          }

          const curve = new THREE.CatmullRomCurve3(points);
          const tubeGeo = new THREE.TubeGeometry(curve, isMobile ? 28 : 44, 0.0032, 6, false);
          const arcMesh = new THREE.Mesh(tubeGeo, arcMat);
          earthGroup.add(arcMesh);
          geometries.push(tubeGeo);
        });

        let lastTime = performance.now();
        let isTabVisible = !document.hidden;

        const renderFrame = (now: number) => {
          if (disposed || !renderer || !camera) return;
          if (!isTabVisible) return;

          const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
          lastTime = now;
          const elapsed = now * 0.001;

          if (prefersReducedMotion) {
            earthGroup.quaternion.copy(targetState.quat);
            rigGroup.position.set(targetState.offsetX, targetState.offsetY, 0);
            rigGroup.scale.setScalar(targetState.scale);
            camera.position.z = targetState.camZ;
          } else {
            // Deterministic shortest-path slerp strictly toward active continent target
            const slerpFactor = 1 - Math.exp(-5.8 * dt);
            earthGroup.quaternion.slerp(targetState.quat, slerpFactor);

            rigGroup.position.x = THREE.MathUtils.damp(rigGroup.position.x, targetState.offsetX, 5.2, dt);
            rigGroup.position.y = THREE.MathUtils.damp(rigGroup.position.y, targetState.offsetY, 5.2, dt);
            const nextScale = THREE.MathUtils.damp(rigGroup.scale.x, targetState.scale, 5.2, dt);
            rigGroup.scale.setScalar(nextScale);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, targetState.camZ, 5.2, dt);

            for (const halo of primaryHalos) {
              const pulse = 1 + Math.sin(elapsed * 2.2) * 0.14;
              halo.scale.setScalar(pulse);
              const mat = halo.material as THREE.MeshBasicMaterial;
              mat.opacity = 0.52 + Math.cos(elapsed * 2.2) * 0.24;
            }
          }

          renderer.render(scene, camera);
          if (!prefersReducedMotion) {
            rafId = requestAnimationFrame(renderFrame);
          }
        };

        onVisibilityChange = () => {
          isTabVisible = !document.hidden;
          if (isTabVisible && !prefersReducedMotion) {
            lastTime = performance.now();
            rafId = requestAnimationFrame(renderFrame);
          }
        };
        document.addEventListener('visibilitychange', onVisibilityChange);

        if (prefersReducedMotion) {
          renderFrame(performance.now());
        } else {
          rafId = requestAnimationFrame(renderFrame);
        }
      }
    } catch {
      setFallbackMode(true);
    }

    return () => {
      disposed = true;
      window.clearTimeout(settleTimer);
      bodyObserver?.disconnect();
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (onVisibilityChange) {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envRT?.dispose();
      pmremGenerator?.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, []);

  return (
    <>
      {/* Persistent Full-Viewport Atmospheric & 3D Globe Backdrop */}
      <div
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
        style={{
          background:
            'radial-gradient(ellipse 85% 75% at 62% 45%, rgba(7, 91, 91, 0.34) 0%, rgba(18, 60, 70, 0.72) 48%, #071A20 100%)',
        }}
        aria-hidden="true"
      >
        <div ref={hostRef} className="absolute inset-0" />

        {fallbackMode && (
          <div className="absolute inset-0 flex items-center justify-center opacity-70">
            <svg viewBox="0 0 600 600" className="w-[78vw] max-w-[620px] h-auto" fill="none">
              <defs>
                <radialGradient id="fallbackGlobeGrad" cx="45%" cy="40%" r="55%">
                  <stop offset="0%" stopColor="#075B5B" stopOpacity="0.85" />
                  <stop offset="65%" stopColor="#123C46" stopOpacity="0.92" />
                  <stop offset="100%" stopColor="#071A20" stopOpacity="1" />
                </radialGradient>
              </defs>
              <circle cx="300" cy="300" r="210" fill="url(#fallbackGlobeGrad)" stroke="#C6A66B" strokeOpacity="0.45" strokeWidth="1.2" />
              <ellipse cx="300" cy="300" rx="210" ry="72" stroke="#75A9A1" strokeOpacity="0.28" strokeWidth="0.9" />
              <ellipse cx="300" cy="300" rx="95" ry="210" stroke="#75A9A1" strokeOpacity="0.25" strokeWidth="0.9" />
              <ellipse cx="300" cy="300" rx="268" ry="86" stroke="#C6A66B" strokeOpacity="0.32" strokeWidth="1" transform="rotate(-18 300 300)" />
              <circle cx="348" cy="242" r="5" fill="#C6A66B" />
              <circle cx="348" cy="242" r="14" stroke="#EDEAE2" strokeOpacity="0.55" strokeWidth="1" />
            </svg>
          </div>
        )}
      </div>

      {/* Minimal Fixed Continent Destination Indicator (Desktop & Mobile) */}
      <div
        data-continent-indicator
        data-continent={activeDestination.continentKey}
        data-step={`${activeDestination.stepNumber}/${activeDestination.totalSteps}`}
        className="fixed bottom-4 left-4 sm:bottom-6 sm:left-8 z-30 pointer-events-none flex items-center gap-3 px-3.5 py-2 bg-[#082027]/80 backdrop-blur-md border border-[#C6A66B]/30 rounded-sm text-[10px] sm:text-[11px] font-mono tracking-[0.2em] uppercase text-[#EDEAE2]"
        aria-live="polite"
      >
        <span className="h-px w-4 sm:w-6 bg-[#C6A66B]/85 shrink-0" aria-hidden="true" />
        <span className="text-[#EDEAE2]">
          {activeDestination.continentLabel} — {activeDestination.stepNumber} / {activeDestination.totalSteps}
        </span>
        <span className="hidden sm:inline text-[#75A9A1]" aria-hidden="true">
          · {activeDestination.coordinatesLabel}
        </span>
      </div>
    </>
  );
});

DiplomaticGlobeStage.displayName = 'DiplomaticGlobeStage';
