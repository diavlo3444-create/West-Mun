import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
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
  anchorY: number;
  startY: number;
  endY: number;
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
  const indicatorRef = useRef<HTMLDivElement>(null);
  const indicatorLabelRef = useRef<HTMLSpanElement>(null);
  const indicatorCoordsRef = useRef<HTMLSpanElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  const initialDest = GLOBE_DESTINATIONS[0];

  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    let measureTimer = 0;
    let disposed = false;
    let activeId = GLOBE_DESTINATIONS[0].id;
    let isTabVisible = !document.hidden;
    let lastViewportW = window.innerWidth;
    let lastViewportH = window.innerHeight;

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const updateIndicator = (dest: GlobeDestination) => {
      if (indicatorRef.current) {
        indicatorRef.current.dataset.continent = dest.continentKey;
        indicatorRef.current.dataset.step = `${dest.stepNumber}/${dest.totalSteps}`;
      }
      if (indicatorLabelRef.current) {
        indicatorLabelRef.current.textContent = `${dest.continentLabel} — ${dest.stepNumber} / ${dest.totalSteps}`;
      }
      if (indicatorCoordsRef.current) {
        indicatorCoordsRef.current.textContent = `· ${dest.coordinatesLabel}`;
      }
    };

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

      destinationMetrics = raw.map((item, idx) => ({
        destination: item.destination,
        // Match CSS scroll-margin-top (84px) for section anchors while locking top of page strictly to 0
        anchorY: idx === 0 ? 0 : Math.max(0, item.startY - 84),
        startY: item.startY,
        endY: item.endY,
        quat: targetQuaternionForLatLon(item.destination.lat, item.destination.lon),
      }));
    };

    const computeScrollTargets = () => {
      if (!destinationMetrics.length) return;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const mobileNow = lastViewportW < 768;

      let idxA = 0;
      let idxB = 0;
      let blend = 0;

      const lastIdx = destinationMetrics.length - 1;
      if (scrollY <= destinationMetrics[0].anchorY) {
        idxA = idxB = 0;
        blend = 0;
      } else if (scrollY >= destinationMetrics[lastIdx].anchorY) {
        idxA = idxB = lastIdx;
        blend = 0;
      } else {
        for (let i = 0; i < lastIdx; i++) {
          const cur = destinationMetrics[i];
          const next = destinationMetrics[i + 1];

          if (scrollY >= cur.anchorY && scrollY <= next.anchorY) {
            idxA = i;
            idxB = i + 1;
            const span = Math.max(1, next.anchorY - cur.anchorY);
            // Continuous linear progression from top to bottom of each section
            blend = THREE.MathUtils.clamp((scrollY - cur.anchorY) / span, 0, 1);
            break;
          }
        }
      }

      const metricA = destinationMetrics[idxA];
      const metricB = destinationMetrics[idxB];
      const destA = metricA.destination;
      const destB = metricB.destination;

      // Switch bottom-left continent indicator halfway (50%) through each glide
      const activeDest = blend < 0.5 ? destA : destB;
      if (activeDest.id !== activeId) {
        activeId = activeDest.id;
        updateIndicator(activeDest);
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
    let requestRender: () => void = () => {};

    const scheduleMeasure = () => {
      window.clearTimeout(measureTimer);
      measureTimer = window.setTimeout(() => {
        if (disposed) return;
        measureDestinations();
        computeScrollTargets();
        requestRender();
      }, 150);
    };

    const onResize = () => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      // Shield mobile WebGL framebuffer from URL-bar collapse/expand jitter mid-scroll
      const widthChanged = Math.abs(w - lastViewportW) > 1;
      const bigHeightChange = Math.abs(h - lastViewportH) > 140;
      if (!widthChanged && !bigHeightChange) return;

      lastViewportW = w;
      lastViewportH = h;

      if (renderer && camera) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      scheduleMeasure();
      computeScrollTargets();
      requestRender();
    };

    const onScroll = () => {
      computeScrollTargets();
      requestRender();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    const settleTimer = window.setTimeout(() => {
      if (disposed) return;
      measureDestinations();
      computeScrollTargets();
      requestRender();
    }, 900);

    let bodyObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      bodyObserver = new ResizeObserver(() => {
        scheduleMeasure();
      });
      bodyObserver.observe(document.body);
    }

    measureDestinations();
    computeScrollTargets();

    let onVisibilityChange: (() => void) | null = null;

    try {
      const scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(35, lastViewportW / lastViewportH, 0.1, 100);
      camera.position.set(0, 0, targetState.camZ);

      // Opaque WebGL canvas eliminates expensive full-screen alpha compositing on mobile GPUs
      renderer = new THREE.WebGLRenderer({
        alpha: false,
        antialias: !isMobile,
        powerPreference: isMobile ? 'default' : 'high-performance',
        precision: isMobile ? 'mediump' : 'highp',
        depth: true,
        stencil: false,
      });

      const gl = renderer.getContext();
      if (isSoftwareWebGL(gl)) {
        renderer.dispose();
        renderer = null;
        setFallbackMode(true);
      } else {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1 : 1.5));
        renderer.setSize(lastViewportW, lastViewportH, false);
        renderer.setClearColor(0x071a20, 1);
        renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;outline:none;pointer-events:none;';
        renderer.domElement.setAttribute('aria-hidden', 'true');
        host.appendChild(renderer.domElement);

        // Built-in opaque radial atmospheric backdrop (replaces alpha-blended DOM backdrop)
        const bgGeo = new THREE.PlaneGeometry(2, 2);
        const bgMat = new THREE.ShaderMaterial({
          uniforms: {
            uCenter: { value: new THREE.Vector2(0.62, 0.55) },
            uInner: { value: new THREE.Color('#075B5B') },
            uMid: { value: new THREE.Color('#123C46') },
            uOuter: { value: new THREE.Color('#071A20') },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = vec4(position.xy, 0.9999, 1.0);
            }
          `,
          fragmentShader: `
            uniform vec2 uCenter;
            uniform vec3 uInner;
            uniform vec3 uMid;
            uniform vec3 uOuter;
            varying vec2 vUv;
            void main() {
              vec2 d = (vUv - uCenter) / vec2(0.85, 0.75);
              float dist = length(d);
              vec3 c0 = mix(uOuter, uInner, 0.34);
              vec3 c1 = mix(uOuter, uMid, 0.72);
              vec3 col = dist < 0.48
                ? mix(c0, c1, dist / 0.48)
                : mix(c1, uOuter, clamp((dist - 0.48) / 0.52, 0.0, 1.0));
              gl_FragColor = vec4(col, 1.0);
            }
          `,
          depthTest: false,
          depthWrite: false,
        });
        const bgQuad = new THREE.Mesh(bgGeo, bgMat);
        bgQuad.frustumCulled = false;
        bgQuad.renderOrder = -10;
        scene.add(bgQuad);
        geometries.push(bgGeo);
        materials.push(bgMat);

        // Lightweight deep-space starfield (fixed so nothing drifts against scroll focus)
        const starCount = isMobile ? 160 : 380;
        const starPos = new Float32Array(starCount * 3);
        let seed = 109;
        const rand = () => {
          seed = (seed * 16807) % 2147483647;
          return (seed - 1) / 2147483646;
        };
        for (let i = 0; i < starCount; i++) {
          const r = 9 + rand() * 14;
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
          size: isMobile ? 0.032 : 0.022,
          transparent: true,
          opacity: 0.36,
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

        // Single-texture, single-pass custom GLSL Earth shader
        // Computes diffuse sun lighting, ocean specular sheen, and Soft Teal -> Ivory Fresnel rim in ONE draw call!
        const EARTH_RADIUS = 1.28;
        const segments = isMobile ? 32 : 52;
        const texBundle = createEarthTextures(isMobile);
        textures.push(texBundle.albedoMap);

        const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, segments, segments);
        const earthMat = new THREE.ShaderMaterial({
          uniforms: {
            uMap: { value: texBundle.albedoMap },
            uSunDir: { value: new THREE.Vector3(0.58, 0.34, 0.74).normalize() },
            uRimTeal: { value: new THREE.Color('#75A9A1') },
            uRimIvory: { value: new THREE.Color('#EDEAE2') },
            uGold: { value: new THREE.Color('#C6A66B') },
          },
          vertexShader: `
            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vViewPos;
            void main() {
              vUv = uv;
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              vWorldNormal = normalize(mat3(modelMatrix) * normal);
              vViewPos = -mvPos.xyz;
              gl_Position = projectionMatrix * mvPos;
            }
          `,
          fragmentShader: `
            uniform sampler2D uMap;
            uniform vec3 uSunDir;
            uniform vec3 uRimTeal;
            uniform vec3 uRimIvory;
            uniform vec3 uGold;
            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vViewPos;
            void main() {
              vec3 texel = texture2D(uMap, vUv).rgb;
              vec3 n = normalize(vWorldNormal);
              vec3 v = normalize(vViewPos);
              vec3 l = uSunDir;

              float ndl = max(dot(n, l), 0.0);
              float shade = 0.36 + 0.76 * ndl;

              // Ocean mask directly from baked palette (no extra texture reads or premultiplied alpha issues)
              float isOcean = 1.0 - smoothstep(0.25, 0.32, texel.g);

              // Crisp ocean specular highlight (clamped base avoids pow(0,x) undefined on mobile GPUs)
              vec3 h = normalize(l + v);
              float spec = pow(max(dot(n, h), 0.0001), 26.0) * isOcean * 0.28 * smoothstep(0.0, 0.25, ndl);

              // Soft Teal -> Warm Ivory Fresnel rim inside the same pass
              float rim = pow(clamp(1.0 - max(dot(n, v), 0.0), 0.0001, 1.0), 2.8);
              float sunRim = smoothstep(-0.25, 0.85, dot(n, l));
              vec3 rimCol = mix(uRimTeal, uRimIvory, sunRim * 0.42);

              vec3 col = texel * shade + vec3(0.93, 0.92, 0.88) * spec + rimCol * rim * (0.28 + 0.34 * sunRim);

              // Subtle warm Champagne Gold fill on lower-right twilight edge
              float warm = max(dot(n, normalize(vec3(0.42, -0.38, 0.62))), 0.0);
              col += uGold * warm * 0.045;

              gl_FragColor = vec4(col, 1.0);
            }
          `,
        });
        const earthMesh = new THREE.Mesh(earthGeo, earthMat);
        earthGroup.add(earthMesh);
        geometries.push(earthGeo);
        materials.push(earthMat);

        // Single lean outer atmospheric halo (Soft Teal back-rim)
        const atmosGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.075, isMobile ? 22 : 32, isMobile ? 22 : 32);
        const atmosMat = new THREE.ShaderMaterial({
          uniforms: {
            uTeal: { value: new THREE.Color('#75A9A1') },
            uIvory: { value: new THREE.Color('#EDEAE2') },
            uSunDir: { value: new THREE.Vector3(0.58, 0.34, 0.74).normalize() },
          },
          vertexShader: `
            varying vec3 vNormal;
            varying vec3 vViewPos;
            void main() {
              vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
              vNormal = normalize(normalMatrix * normal);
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
            void main() {
              vec3 n = normalize(vNormal);
              vec3 v = normalize(vViewPos);
              float rim = pow(clamp(max(dot(-n, v), 0.0001) / 0.42, 0.0001, 1.0), 2.2);
              float sunFactor = smoothstep(-0.3, 0.75, dot(n, uSunDir));
              vec3 col = mix(uTeal, uIvory, sunFactor * 0.38);
              gl_FragColor = vec4(col, rim * (0.18 + 0.28 * sunFactor));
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
        const ringGeo = new THREE.TorusGeometry(EARTH_RADIUS * 1.18, 0.0024, 4, isMobile ? 48 : 80);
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
        const surfaceDotGeo = new THREE.SphereGeometry(0.015, 8, 8);
        const primaryDotGeo = new THREE.SphereGeometry(0.022, 10, 10);
        const dotMat = new THREE.MeshBasicMaterial({ color: 0xedeae2 });
        const primaryDotMat = new THREE.MeshBasicMaterial({ color: 0xc6a66b });
        const hubRingGeo = new THREE.TorusGeometry(0.042, 0.0024, 4, 18);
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

          const ringMesh = new THREE.Mesh(hubRingGeo, hubRingMat);
          if (!hub.isPrimary) {
            ringMesh.scale.setScalar(0.68);
          }
          hubGroup.add(ringMesh);

          earthGroup.add(hubGroup);
        }

        // Champagne Gold Diplomatic Route Arcs (lean 4-sided tubes)
        const arcMat = new THREE.MeshBasicMaterial({
          color: 0xc6a66b,
          transparent: true,
          opacity: 0.42,
        });
        materials.push(arcMat);

        DIPLOMATIC_ARCS.forEach(([fromId, toId]) => {
          const pA = hubPositions.get(fromId);
          const pB = hubPositions.get(toId);
          if (!pA || !pB) return;

          const distance = pA.distanceTo(pB);
          const arcPeak = EARTH_RADIUS + Math.min(0.42, distance * 0.22);
          const points: THREE.Vector3[] = [];
          const steps = isMobile ? 14 : 20;
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const interp = new THREE.Vector3().lerpVectors(pA, pB, t).normalize();
            const lift = Math.sin(t * Math.PI) * (arcPeak - EARTH_RADIUS);
            interp.multiplyScalar(EARTH_RADIUS + 0.008 + lift);
            points.push(interp);
          }

          const curve = new THREE.CatmullRomCurve3(points);
          const tubeGeo = new THREE.TubeGeometry(curve, isMobile ? 16 : 28, 0.0034, 4, false);
          const arcMesh = new THREE.Mesh(tubeGeo, arcMat);
          earthGroup.add(arcMesh);
          geometries.push(tubeGeo);
        });

        // Pre-warm shaders before first scroll so transitions never hitch
        renderer.compile(scene, camera);

        // Snappier scroll-locked damping on mobile so the globe tracks touch scrolling briskly
        const slerpLambda = isMobile ? 15 : 10;
        const dampLambda = isMobile ? 14 : 9;
        let lastTime = performance.now();

        const renderFrame = (now: number) => {
          rafId = 0;
          if (disposed || !renderer || !camera || !isTabVisible) return;

          const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
          lastTime = now;

          let isSettled = true;

          if (prefersReducedMotion) {
            earthGroup.quaternion.copy(targetState.quat);
            rigGroup.position.set(targetState.offsetX, targetState.offsetY, 0);
            rigGroup.scale.setScalar(targetState.scale);
            camera.position.z = targetState.camZ;
          } else {
            const slerpFactor = 1 - Math.exp(-slerpLambda * dt);
            earthGroup.quaternion.slerp(targetState.quat, slerpFactor);

            rigGroup.position.x = THREE.MathUtils.damp(rigGroup.position.x, targetState.offsetX, dampLambda, dt);
            rigGroup.position.y = THREE.MathUtils.damp(rigGroup.position.y, targetState.offsetY, dampLambda, dt);
            const nextScale = THREE.MathUtils.damp(rigGroup.scale.x, targetState.scale, dampLambda, dt);
            rigGroup.scale.setScalar(nextScale);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, targetState.camZ, dampLambda, dt);

            const qDot = Math.min(1, Math.abs(earthGroup.quaternion.dot(targetState.quat)));
            const quatErr = 1 - qDot;
            const posErr =
              Math.abs(rigGroup.position.x - targetState.offsetX) +
              Math.abs(rigGroup.position.y - targetState.offsetY);
            const scaleErr = Math.abs(rigGroup.scale.x - targetState.scale);
            const camErr = Math.abs(camera.position.z - targetState.camZ);

            isSettled = quatErr < 0.000003 && posErr < 0.0006 && scaleErr < 0.0006 && camErr < 0.0006;

            if (isSettled) {
              earthGroup.quaternion.copy(targetState.quat);
              rigGroup.position.set(targetState.offsetX, targetState.offsetY, 0);
              rigGroup.scale.setScalar(targetState.scale);
              camera.position.z = targetState.camZ;
            }
          }

          renderer.render(scene, camera);

          if (!prefersReducedMotion && !isSettled) {
            rafId = requestAnimationFrame(renderFrame);
          }
        };

        requestRender = () => {
          if (disposed || !renderer || !camera || !isTabVisible || rafId) return;
          lastTime = performance.now();
          rafId = requestAnimationFrame(renderFrame);
        };

        onVisibilityChange = () => {
          isTabVisible = !document.hidden;
          if (isTabVisible) {
            requestRender();
          } else if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
        };
        document.addEventListener('visibilitychange', onVisibilityChange);

        // Initial paint
        renderFrame(performance.now());
      }
    } catch {
      setFallbackMode(true);
    }

    return () => {
      disposed = true;
      window.clearTimeout(settleTimer);
      window.clearTimeout(measureTimer);
      bodyObserver?.disconnect();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (onVisibilityChange) {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, []);

  return (
    <>
      {/* Persistent Opaque Full-Viewport 3D Globe Backdrop */}
      <div
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#071A20]"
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

      {/* Minimal Fixed Continent Destination Indicator (Solid-tint translucent, zero backdrop blur) */}
      <div
        ref={indicatorRef}
        data-continent-indicator
        data-continent={initialDest.continentKey}
        data-step={`${initialDest.stepNumber}/${initialDest.totalSteps}`}
        className="fixed bottom-4 left-4 sm:bottom-6 sm:left-8 z-30 pointer-events-none flex items-center gap-3 px-3.5 py-2 bg-[#082027]/94 border border-[#C6A66B]/30 rounded-sm text-[10px] sm:text-[11px] font-mono tracking-[0.2em] uppercase text-[#EDEAE2]"
        aria-live="polite"
      >
        <span className="h-px w-4 sm:w-6 bg-[#C6A66B]/85 shrink-0" aria-hidden="true" />
        <span ref={indicatorLabelRef} className="text-[#EDEAE2]">
          {initialDest.continentLabel} — {initialDest.stepNumber} / {initialDest.totalSteps}
        </span>
        <span ref={indicatorCoordsRef} className="hidden sm:inline text-[#75A9A1]" aria-hidden="true">
          · {initialDest.coordinatesLabel}
        </span>
      </div>
    </>
  );
});

DiplomaticGlobeStage.displayName = 'DiplomaticGlobeStage';
