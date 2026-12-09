// The Archive as a galaxy: every story is a star. Distance from the centre is
// the story's year (near futures close in, far futures at the edge). Drag to
// turn, pinch or scroll to zoom, tap a star to see its card, tap again to read.
import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import dotTextureURL from '../../ui/img/dotTexture.png';
import { prefersReducedMotion } from '../stories/HeroEffects.jsx';

const STAR_COLOURS = ['#E16740', '#4A9BE0', '#F1B828'];
const HIGHLIGHT = '#F1B828';
const RING_YEARS = [2030, 2050, 2075, 2100, 2125, 2150];
const UNDATED_RADIUS = 440;

export const radiusForYear = (year) => {
  if (!year) return UNDATED_RADIUS;
  const y = Math.min(2160, Math.max(2025, year));
  return 50 + (y - 2025) * 2.7;
};

// Stable 0..1 number from a string, so a story keeps its place between visits
const hash01 = (str, salt = 0) => {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 100000;
};

export const canUseWebGL = () => {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
};

const VERTEX = `
  attribute float size;
  attribute float alpha;
  attribute vec3 customColor;
  attribute float phase;
  uniform float uScale;
  uniform float uTime;
  uniform float uTwinkle;
  uniform float uDim;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = customColor;
    float tw = 1.0 - uTwinkle * 0.35 * (0.5 + 0.5 * sin(uTime * 1.3 + phase * 6.2831));
    vAlpha = alpha * tw * uDim;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * (uScale / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const FRAGMENT = `
  uniform sampler2D pointTexture;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 t = texture2D(pointTexture, gl_PointCoord);
    gl_FragColor = vec4(vColor, t.a * vAlpha);
  }
`;

// Joins the lit stars with a minimum spanning tree, so a theme reads as one constellation
const spanningTree = (points) => {
  const n = points.length;
  if (n < 2) return [];
  const inTree = new Array(n).fill(false);
  const best = new Array(n).fill(Infinity);
  const parent = new Array(n).fill(-1);
  best[0] = 0;
  const edges = [];
  for (let k = 0; k < n; k++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!inTree[i] && (u === -1 || best[i] < best[u])) u = i;
    inTree[u] = true;
    if (parent[u] !== -1) edges.push([parent[u], u]);
    for (let v = 0; v < n; v++) {
      if (inTree[v]) continue;
      const d = points[u].distanceToSquared(points[v]);
      if (d < best[v]) { best[v] = d; parent[v] = u; }
    }
  }
  return edges;
};

const ArchiveGalaxy = ({ stories, activeTheme = 'all', onOpen, onFail, className = '' }) => {
  const containerRef = useRef(null);
  const ringLabelRefs = useRef([]);
  const nowLabelRef = useRef(null);
  const hoverRef = useRef(null);
  const cardRef = useRef(null);
  const lineRef = useRef(null);
  const markerRef = useRef(null);
  const apiRef = useRef({});

  const [hovered, setHovered] = useState(null);
  const [selected, setSelected] = useState(null);
  const selectedRef = useRef(null);
  const hoveredRef = useRef(null);
  selectedRef.current = selected;
  hoveredRef.current = hovered;

  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;

  const hasUndated = stories.some((s) => !s.year);

  // Build the scene once per set of stories
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      if (onFailRef.current) onFailRef.current(e);
      return undefined;
    }
    const reduced = prefersReducedMotion();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 1, 5000);
    const startPolar = 1.08; // about 62° from straight down: the disc reads as a tilted ellipse
    const startDist = 980;
    camera.position.set(0, Math.cos(startPolar) * startDist, Math.sin(startPolar) * startDist);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.rotateSpeed = 0.55;
    controls.zoomSpeed = 0.8;
    controls.minDistance = 300;
    controls.maxDistance = 1500;
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = 1.38;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.25;
    controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };

    let idleTimer = null;
    const pauseAutoRotate = () => {
      controls.autoRotate = false;
      clearTimeout(idleTimer);
      if (!reduced) idleTimer = setTimeout(() => { controls.autoRotate = true; }, 8000);
    };
    controls.addEventListener('start', pauseAutoRotate);

    const texture = new THREE.TextureLoader().load(dotTextureURL);
    const makeMaterial = (twinkle) => new THREE.ShaderMaterial({
      uniforms: {
        pointTexture: { value: texture },
        uScale: { value: 400 },
        uTime: { value: 0 },
        uTwinkle: { value: twinkle && !reduced ? 1 : 0 },
        uDim: { value: 1 }
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      transparent: true
    });

    // Dust: the home page's drifting dots, flattened into a disc
    const dustCount = 1800;
    const dustGeo = new THREE.BufferGeometry();
    const dPos = new Float32Array(dustCount * 3);
    const dCol = new Float32Array(dustCount * 3);
    const dSize = new Float32Array(dustCount);
    const dAlpha = new Float32Array(dustCount);
    const dPhase = new Float32Array(dustCount);
    const tmpColour = new THREE.Color();
    for (let i = 0; i < dustCount; i++) {
      const r = Math.pow(Math.random(), 0.75) * 480;
      const a = Math.random() * Math.PI * 2;
      const thick = (1 - r / 480) * 26 + 4;
      dPos[i * 3] = Math.cos(a) * r;
      dPos[i * 3 + 1] = (Math.random() - 0.5) * thick;
      dPos[i * 3 + 2] = Math.sin(a) * r;
      tmpColour.set(Math.random() < 0.15 ? '#ffffff' : STAR_COLOURS[i % 3]);
      dCol.set([tmpColour.r, tmpColour.g, tmpColour.b], i * 3);
      dSize[i] = 2 + Math.random() * 4;
      dAlpha[i] = 0.2 + Math.random() * 0.35;
      dPhase[i] = Math.random();
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    dustGeo.setAttribute('customColor', new THREE.BufferAttribute(dCol, 3));
    dustGeo.setAttribute('size', new THREE.BufferAttribute(dSize, 1));
    dustGeo.setAttribute('alpha', new THREE.BufferAttribute(dAlpha, 1));
    dustGeo.setAttribute('phase', new THREE.BufferAttribute(dPhase, 1));
    const dustMat = makeMaterial(true);
    const dust = new THREE.Points(dustGeo, dustMat);
    scene.add(dust);

    // Stars: one per story
    const n = stories.length;
    const starGeo = new THREE.BufferGeometry();
    const sPos = new Float32Array(n * 3);
    const sCol = new Float32Array(n * 3);
    const sSize = new Float32Array(n);
    const sAlpha = new Float32Array(n);
    const sPhase = new Float32Array(n);
    const baseCol = new Float32Array(n * 3);
    const targetCol = new Float32Array(n * 3);
    const targetSize = new Float32Array(n);
    const targetAlpha = new Float32Array(n);
    const positions = [];
    stories.forEach((s, i) => {
      const r = radiusForYear(s.year) + (hash01(s.id, 7) - 0.5) * 6;
      const a = hash01(s.id) * Math.PI * 2;
      const y = (hash01(s.id, 3) - 0.5) * 14;
      const p = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      positions.push(p);
      sPos.set([p.x, p.y, p.z], i * 3);
      tmpColour.set(STAR_COLOURS[Math.floor(hash01(s.id, 11) * 3)]);
      baseCol.set([tmpColour.r, tmpColour.g, tmpColour.b], i * 3);
      sCol.set([tmpColour.r, tmpColour.g, tmpColour.b], i * 3);
      sSize[i] = 15;
      sAlpha[i] = 1;
      sPhase[i] = hash01(s.id, 5);
    });
    targetCol.set(baseCol);
    targetSize.set(sSize);
    targetAlpha.set(sAlpha);
    starGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    starGeo.setAttribute('customColor', new THREE.BufferAttribute(sCol, 3));
    starGeo.setAttribute('size', new THREE.BufferAttribute(sSize, 1));
    starGeo.setAttribute('alpha', new THREE.BufferAttribute(sAlpha, 1));
    starGeo.setAttribute('phase', new THREE.BufferAttribute(sPhase, 1));
    const starMat = makeMaterial(false);
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Soft glow at the centre ("now")
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texture, color: 0xf1b828, transparent: true, opacity: 0.2,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false
    }));
    glow.scale.set(110, 110, 1);
    scene.add(glow);

    // Year rings
    const ringMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.09, depthWrite: false });
    const ringRadii = RING_YEARS.map(radiusForYear);
    const ringObjects = ringRadii.map((r) => {
      const pts = [];
      for (let i = 0; i < 160; i++) {
        const a = (i / 160) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      }
      const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), ringMat);
      scene.add(loop);
      return loop;
    });

    // Constellation lines (rebuilt when the theme changes)
    const lineMat = new THREE.LineBasicMaterial({ color: 0xf1b828, transparent: true, opacity: 0, depthWrite: false });
    let lines = null;
    let lineTarget = 0;

    const setTheme = (themeId) => {
      const lit = [];
      stories.forEach((s, i) => {
        const on = themeId === 'all' || (s.themes || []).includes(themeId);
        if (themeId !== 'all' && on) lit.push(i);
        if (themeId === 'all') {
          targetCol[i * 3] = baseCol[i * 3];
          targetCol[i * 3 + 1] = baseCol[i * 3 + 1];
          targetCol[i * 3 + 2] = baseCol[i * 3 + 2];
          targetSize[i] = 15;
          targetAlpha[i] = 1;
        } else {
          tmpColour.set(on ? HIGHLIGHT : '#8a8a8a');
          targetCol[i * 3] = tmpColour.r;
          targetCol[i * 3 + 1] = tmpColour.g;
          targetCol[i * 3 + 2] = tmpColour.b;
          targetSize[i] = on ? 20 : 8;
          targetAlpha[i] = on ? 1 : 0.18;
        }
      });
      if (lines) {
        scene.remove(lines);
        lines.geometry.dispose();
        lines = null;
      }
      lineTarget = 0;
      if (lit.length > 1) {
        const pts = lit.map((i) => positions[i]);
        const edges = spanningTree(pts);
        const arr = new Float32Array(edges.length * 6);
        edges.forEach(([a, b], k) => {
          arr.set([pts[a].x, pts[a].y, pts[a].z, pts[b].x, pts[b].y, pts[b].z], k * 6);
        });
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
        lines = new THREE.LineSegments(g, lineMat);
        scene.add(lines);
        lineTarget = 0.32;
      }
      targetDustDim = themeId === 'all' ? 1 : 0.4;
    };
    let dustDim = 1;
    let targetDustDim = 1;

    // Screen position of a story's star, or null if behind the camera
    const tmpV = new THREE.Vector3();
    const toScreen = (vec, w, h) => {
      tmpV.copy(vec).project(camera);
      if (tmpV.z > 1) return null;
      return { x: (tmpV.x * 0.5 + 0.5) * w, y: (-tmpV.y * 0.5 + 0.5) * h };
    };

    const pick = (clientX, clientY, radius) => {
      const rect = container.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let best = -1;
      let bestD = radius * radius;
      for (let i = 0; i < n; i++) {
        if (targetAlpha[i] < 0.5) continue; // dimmed stars can't be picked
        const s = toScreen(positions[i], rect.width, rect.height);
        if (!s) continue;
        const d = (s.x - x) ** 2 + (s.y - y) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    };

    let size = { w: 1, h: 1 };
    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      size = { w, h };
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = `${w}px`;
      renderer.domElement.style.height = `${h}px`;
      camera.aspect = w / h;
      // Pull back on narrow (portrait) screens so the whole disc fits
      camera.fov = w / h < 1 ? 62 : 45;
      camera.updateProjectionMatrix();
      const scale = (h * pixelRatio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
      starMat.uniforms.uScale.value = scale * 0.6;
      dustMat.uniforms.uScale.value = scale * 0.6;
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(container);

    // Pointer: hover labels with a mouse; a tap (not a drag) picks a star
    let down = null;
    const el = renderer.domElement;
    const onPointerDown = (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
    const onPointerUp = (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const quick = performance.now() - down.t < 600;
      down = null;
      if (moved > 8 || !quick) return;
      const idx = pick(e.clientX, e.clientY, e.pointerType === 'mouse' ? 18 : 30);
      if (idx === -1) {
        setSelected(null);
        return;
      }
      const story = stories[idx];
      if (selectedRef.current && selectedRef.current.id === story.id) {
        if (onOpenRef.current) onOpenRef.current(story.id);
      } else {
        setSelected({ id: story.id, index: idx });
        pauseAutoRotate();
      }
    };
    const onPointerMove = (e) => {
      if (e.pointerType !== 'mouse' || down) return;
      const idx = pick(e.clientX, e.clientY, 16);
      const cur = hoveredRef.current;
      if (idx === -1) {
        if (cur) setHovered(null);
        el.style.cursor = 'grab';
      } else {
        if (!cur || cur.index !== idx) setHovered({ id: stories[idx].id, index: idx });
        el.style.cursor = 'pointer';
      }
    };
    const onPointerLeave = () => { if (hoveredRef.current) setHovered(null); };
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerleave', onPointerLeave);
    el.style.cursor = 'grab';

    // Keep HTML overlays (ring labels, hover label, card) pinned to their stars
    const right = new THREE.Vector3();
    const place = (node, pos, dx = 0, dy = 0) => {
      if (!node) return;
      if (!pos) { node.style.visibility = 'hidden'; return; }
      node.style.visibility = 'visible';
      node.style.transform = `translate(${Math.round(pos.x + dx)}px, ${Math.round(pos.y + dy)}px)`;
    };

    const updateOverlays = () => {
      const { w, h } = size;
      // Ring labels sit on the right-hand edge of each ring, as seen from the camera
      right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      right.y = 0;
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
      right.normalize();
      ringRadii.forEach((r, i) => {
        const node = ringLabelRefs.current[i];
        place(node, toScreen(right.clone().multiplyScalar(r), w, h), 8, -9);
      });
      place(nowLabelRef.current, toScreen(new THREE.Vector3(0, 0, 0), w, h), -14, 14);

      const hov = hoveredRef.current;
      const sel = selectedRef.current;
      if (hoverRef.current) {
        if (hov && (!sel || sel.id !== hov.id)) place(hoverRef.current, toScreen(positions[hov.index], w, h), 14, -50);
        else hoverRef.current.style.visibility = 'hidden';
      }
      if (sel && cardRef.current) {
        const sp = toScreen(positions[sel.index], w, h);
        const card = cardRef.current;
        if (!sp) {
          card.style.visibility = 'hidden';
          if (markerRef.current) markerRef.current.style.visibility = 'hidden';
          if (lineRef.current) lineRef.current.setAttribute('visibility', 'hidden');
        } else {
          const cw = card.offsetWidth || 300;
          const ch = card.offsetHeight || 320;
          const onRight = sp.x + 60 + cw < w - 12;
          let cx = onRight ? sp.x + 60 : sp.x - 60 - cw;
          let cy = sp.y - ch * 0.55;
          cx = Math.max(12, Math.min(w - cw - 12, cx));
          cy = Math.max(12, Math.min(h - ch - 12, cy));
          card.style.visibility = 'visible';
          card.style.transform = `translate(${Math.round(cx)}px, ${Math.round(cy)}px)`;
          place(markerRef.current, sp, -14, -14);
          if (lineRef.current) {
            lineRef.current.setAttribute('visibility', 'visible');
            lineRef.current.setAttribute('x1', sp.x);
            lineRef.current.setAttribute('y1', sp.y);
            lineRef.current.setAttribute('x2', onRight ? cx : cx + cw);
            lineRef.current.setAttribute('y2', cy + Math.min(ch * 0.5, 120));
          }
        }
      }
    };

    // Ease colours, sizes and fades towards their targets each frame
    const ease = (cur, target, k) => cur + (target - cur) * k;
    let raf = 0;
    let last = performance.now();
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const k = reduced ? 1 : Math.min(1, dt * 6);
      const colAttr = starGeo.getAttribute('customColor');
      const sizeAttr = starGeo.getAttribute('size');
      const alphaAttr = starGeo.getAttribute('alpha');
      const hovIdx = hoveredRef.current ? hoveredRef.current.index : -1;
      const selIdx = selectedRef.current ? selectedRef.current.index : -1;
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < 3; c++) sCol[i * 3 + c] = ease(sCol[i * 3 + c], targetCol[i * 3 + c], k);
        const boost = i === selIdx ? 2 : i === hovIdx ? 1.5 : 1;
        sSize[i] = ease(sSize[i], targetSize[i] * boost, k);
        sAlpha[i] = ease(sAlpha[i], targetAlpha[i], k);
      }
      colAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
      lineMat.opacity = ease(lineMat.opacity, lineTarget, k);
      dustDim = ease(dustDim, targetDustDim, k);
      dustMat.uniforms.uTime.value = now / 1000;
      dustMat.uniforms.uDim.value = dustDim;
      controls.update();
      renderer.render(scene, camera);
      updateOverlays();
    };
    raf = requestAnimationFrame(tick);

    const pending = apiRef.current.pendingTheme;
    apiRef.current = { setTheme };
    setTheme(pending || 'all');

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(idleTimer);
      if (ro) ro.disconnect();
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      dustGeo.dispose();
      starGeo.dispose();
      dustMat.dispose();
      starMat.dispose();
      ringObjects.forEach((r) => r.geometry.dispose());
      ringMat.dispose();
      if (lines) lines.geometry.dispose();
      lineMat.dispose();
      glow.material.dispose();
      texture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
      apiRef.current = {};
    };
  }, [stories]);

  // Theme changes update the scene without rebuilding it
  useEffect(() => {
    if (apiRef.current.setTheme) apiRef.current.setTheme(activeTheme);
    else apiRef.current.pendingTheme = activeTheme;
    setSelected((sel) => {
      if (!sel || activeTheme === 'all') return sel;
      const story = stories[sel.index];
      return story && (story.themes || []).includes(activeTheme) ? sel : null;
    });
  }, [activeTheme, stories]);

  const selectedStory = selected ? stories[selected.index] : null;
  const hoveredStory = hovered ? stories[hovered.index] : null;

  const open = useCallback((id) => { if (onOpen) onOpen(id); }, [onOpen]);

  return (
    <div ref={containerRef} className={`overflow-hidden select-none ${className || 'relative'}`}>
      {/* Overlays are positioned every frame from the star positions */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {RING_YEARS.map((y, i) => (
          <span
            key={y}
            ref={(node) => { ringLabelRefs.current[i] = node; }}
            className="absolute left-0 top-0 text-xs text-white/45 will-change-transform"
            style={{ visibility: 'hidden' }}
          >
            {y}
          </span>
        ))}
        <span
          ref={nowLabelRef}
          className="absolute left-0 top-0 text-[11px] uppercase tracking-[0.14em] text-white/60"
          style={{ visibility: 'hidden' }}
        >
          Now
        </span>
        <svg className="absolute inset-0 h-full w-full">
          <line ref={lineRef} stroke="rgba(235,184,64,0.8)" strokeWidth="1" visibility="hidden" />
        </svg>
        {selectedStory && (
          <span
            ref={markerRef}
            className="absolute left-0 top-0 h-7 w-7 rounded-full border border-[#EBB840]"
            style={{ visibility: 'hidden' }}
          />
        )}
      </div>

      {hoveredStory && (
        <div
          ref={hoverRef}
          className="pointer-events-none absolute left-0 top-0 flex flex-col gap-0.5 rounded-lg border border-white/15 bg-black/75 px-3 py-2 whitespace-nowrap"
          style={{ visibility: 'hidden' }}
        >
          {hoveredStory.year && <span className="text-xs font-semibold text-[#EBB840]">{hoveredStory.year}</span>}
          <span className="text-sm text-white">{hoveredStory.title}</span>
        </div>
      )}

      {selectedStory && (
        <a
          ref={cardRef}
          href={`/story?id=${selectedStory.id}`}
          onClick={(e) => { e.preventDefault(); open(selectedStory.id); }}
          className="absolute left-0 top-0 flex w-[min(300px,80vw)] flex-col overflow-hidden rounded-xl border border-[#EBB840]/60 bg-[#161616] text-left text-white no-underline shadow-[0_24px_60px_rgba(0,0,0,0.6)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EBB840]"
          style={{ visibility: 'hidden' }}
        >
          {selectedStory.image_thumbnail_url && (
            <img
              src={selectedStory.image_thumbnail_url}
              alt=""
              className="h-[170px] w-full object-cover"
              draggable="false"
            />
          )}
          <span className="flex flex-col gap-2 p-4">
            <span className="flex items-baseline gap-3">
              {selectedStory.year && (
                <span className="text-2xl font-extrabold leading-none text-[#EBB840]">{selectedStory.year}</span>
              )}
              <span className="text-lg font-bold leading-tight">{selectedStory.title}</span>
            </span>
            {selectedStory.quote && (
              <span className="text-sm italic leading-snug text-white/75 line-clamp-3">{selectedStory.quote}</span>
            )}
            <span className="text-sm font-semibold text-[#EBB840]">Tap again to read →</span>
          </span>
        </a>
      )}

      {hasUndated && (
        <span className="sr-only">Stories without a year sit on the outer edge of the galaxy.</span>
      )}
    </div>
  );
};

export default ArchiveGalaxy;
