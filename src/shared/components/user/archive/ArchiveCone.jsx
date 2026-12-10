// The Archive as a cone of futures. Every dot is a real story (no decoration).
// The tip is now; the cone opens towards 2150. A story's year sets how far
// along it sits, its main theme sets which slice of the cone it sits in.
// Scroll, swipe, the arrow keys or the timeline carry the camera from a side
// view of the whole cone into the cone and along it through time.
// Drag turns the cone around its own axis. Tap a dot for its card, tap again to read.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import dotTextureURL from '../../ui/img/dotTexture.png';
import { prefersReducedMotion } from '../stories/HeroEffects.jsx';

const PALETTES = {
  dark: { stars: ['#E16740', '#4A9BE0', '#F1B828'], dim: '#8a8a8a', dimAlpha: 0.16, past: '#9a9a9a', line: 0x9a9a9a },
  light: { stars: ['#D2552E', '#1F6FC0', '#D99A00'], dim: '#b9b9b9', dimAlpha: 0.35, past: '#a8a8a8', line: 0x9a9a9a }
};
// The site's own accent colour for the current theme (yellow in dark, blue in light)
const accentColour = () => {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim();
    const [h, sat, l] = v.split(/\s+/);
    return h ? `hsl(${parseFloat(h)}, ${parseFloat(sat)}%, ${parseFloat(l)}%)` : '#F1B828';
  } catch {
    return '#F1B828';
  }
};

/** True while the site is in dark mode (follows the theme switch). */
export const useDarkMode = () => {
  const get = () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const [dark, setDark] = useState(get);
  useEffect(() => {
    const mo = new MutationObserver(() => setDark(get()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  }, []);
  return dark;
};
const START_YEAR = new Date().getFullYear(); // the cone always starts at now
const END_YEAR = 2100;                        // the latest year a story can be set in
const FIRST_YEAR = 2025;                      // the earliest stories in the archive
const SPAN = Math.max(1, END_YEAR - START_YEAR);
const LENGTH = 1000;      // length of the cone along its axis (x)
const RADIUS = 300;       // radius of the open end
const START_RADIUS = 0.45; // the cone is already wide at now, like the home page sphere
const PAST_LENGTH = 300;  // the line behind now that carries the futures we've already reached
const THEME_ORDER = ['planet', 'money', 'people', 'technology', 'power'];
const TICKS = [START_YEAR, ...[2050, 2075, 2100].filter((y) => y > START_YEAR + 8 && y <= END_YEAR)];
const OVERVIEW_END = 0.06; // travel below this blends from the side view into the cone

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

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const yearToT = (year) => clamp((year - START_YEAR) / SPAN, 0, 1);
export const travelToYear = (travel) => Math.round(START_YEAR + clamp(travel, 0, 1) * SPAN);

/** Where a story sits: t along the cone (0 = now, 1 = 2100), rho out from the axis, phi around it.
    Stories set in years already passed sit on a line behind the tip instead (past: true). */
export const conePlace = (story) => {
  if (story.year && story.year < START_YEAR) {
    // Older years sit further back; stories from the same year spread out along their stretch
    const span = Math.max(1, START_YEAR - FIRST_YEAR);
    const f = clamp((START_YEAR - story.year - 1 + hash01(story.id, 9)) / span, 0, 1);
    return { past: true, x: -30 - f * (PAST_LENGTH - 30), jy: (hash01(story.id, 3) - 0.5) * 14, jz: (hash01(story.id, 7) - 0.5) * 14 };
  }
  const t = story.year ? Math.max(0.02, yearToT(story.year)) : 1.05; // undated stories sit just past the end
  const rho = 0.15 + Math.sqrt(hash01(story.id, 3)) * 0.8;
  const main = (story.themes || [])[0];
  const slice = THEME_ORDER.indexOf(main);
  const phi = slice >= 0
    ? ((slice + 0.1 + hash01(story.id) * 0.8) / THEME_ORDER.length) * Math.PI * 2
    : hash01(story.id) * Math.PI * 2;
  return { past: false, t, rho, phi };
};

export const isReached = (story) => Boolean(story.year && story.year < START_YEAR);
const createdYear = (story) => {
  const d = new Date(story.created_at);
  return Number.isNaN(d.getTime()) ? null : d.getFullYear();
};

const VERTEX = `
  attribute float size;
  attribute float alpha;
  attribute vec3 customColor;
  attribute float phase;
  uniform float uScale;
  uniform float uTime;
  uniform float uBreath;
  uniform float uNowX;
  uniform float uCamX;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = customColor;
    // Drift in and out from the axis, like the dots on the home page
    float b = 1.0 + uBreath * 0.14 * sin(uTime * (0.35 + phase * 0.25) + phase * 6.2831);
    vec3 p = vec3(position.x + uBreath * 4.0 * sin(uTime * 0.2 + phase * 9.0), position.y * b, position.z * b);
    vec4 world = modelMatrix * vec4(p, 1.0);
    // Stories from years already passed stay lit a little dimmer and fly past
    // the camera towards the edges of the screen; they fade only as they reach it
    float passed = 1.0 - smoothstep(-60.0, 0.0, world.x - uNowX);
    vAlpha = alpha * (1.0 - 0.35 * passed) * smoothstep(8.0, 70.0, world.x - uCamX);
    vec4 mv = viewMatrix * world;
    gl_PointSize = min(46.0, size * (uScale / -mv.z));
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

const ease = (cur, target, k) => cur + (target - cur) * k;

const ArchiveCone = ({ stories, activeTheme = 'all', onOpen, onFail, className = '', dark = true, children }) => {
  const containerRef = useRef(null);
  const apiRef = useRef({});
  const hoverRef = useRef(null);
  const cardRef = useRef(null);
  const markerRef = useRef(null);
  const nowLabelRef = useRef(null);
  const endLabelRef = useRef(null);
  const pastLabelRef = useRef(null);
  const trackRef = useRef(null);

  const [hovered, setHovered] = useState(null);
  const [selected, setSelected] = useState(null);
  const [travelShown, setTravelShown] = useState(0);
  const selectedRef = useRef(null);
  const hoveredRef = useRef(null);
  selectedRef.current = selected;
  hoveredRef.current = hovered;
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;
  const onFailRef = useRef(onFail);
  onFailRef.current = onFail;

  // Travel: 0 = the side view of the whole cone at now, 1 = the far end (2150)
  const travelTarget = useRef(0);
  const setTravel = useCallback((v) => {
    travelTarget.current = clamp(v, 0, 1);
  }, []);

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
    const palette = dark ? PALETTES.dark : PALETTES.light;
    const accent = accentColour();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    container.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, 1, 1, 6000);
    const cone = new THREE.Group(); // turned around its own axis by dragging
    scene.add(cone);

    const texture = new THREE.TextureLoader().load(dotTextureURL);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        pointTexture: { value: texture },
        uScale: { value: 400 },
        uTime: { value: 0 },
        uBreath: { value: reduced ? 0 : 1 },
        uNowX: { value: -1e6 },
        uCamX: { value: -1e6 }
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      // Glowing dots add up on a dark sky; on a light page they are painted normally
      blending: dark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthTest: false,
      depthWrite: false,
      transparent: true
    });

    const n = stories.length;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const alpha = new Float32Array(n);
    const phase = new Float32Array(n);
    const baseCol = new Float32Array(n * 3);
    const tCol = new Float32Array(n * 3);
    const tSize = new Float32Array(n);
    const tAlpha = new Float32Array(n);
    const places = [];
    const local = []; // positions inside the cone group (before it is turned)
    const tmp = new THREE.Color();
    stories.forEach((s, i) => {
      const pl = conePlace(s);
      places.push(pl);
      let v;
      if (pl.past) {
        v = new THREE.Vector3(pl.x, pl.jy, pl.jz);
      } else {
        const r = RADIUS * (START_RADIUS + (1 - START_RADIUS) * Math.min(1, pl.t)) * pl.rho;
        v = new THREE.Vector3(pl.t * LENGTH, Math.sin(pl.phi) * r, Math.cos(pl.phi) * r);
      }
      local.push(v);
      pos.set([v.x, v.y, v.z], i * 3);
      tmp.set(pl.past ? palette.past : palette.stars[Math.floor(hash01(s.id, 11) * 3)]);
      baseCol.set([tmp.r, tmp.g, tmp.b], i * 3);
      col.set([tmp.r, tmp.g, tmp.b], i * 3);
      size[i] = 18;
      alpha[i] = 1;
      phase[i] = hash01(s.id, 5);
    });
    tCol.set(baseCol);
    tSize.set(size);
    tAlpha.set(alpha);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('customColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
    geo.setAttribute('phase', new THREE.BufferAttribute(phase, 1));
    const points = new THREE.Points(geo, material);
    cone.add(points);

    // A thin line behind now carries the futures we've already reached
    const hasPast = places.some((p) => p.past);
    const pastLineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-PAST_LENGTH - 20, 0, 0), new THREE.Vector3(0, 0, 0)]);
    const pastLineMat = new THREE.LineBasicMaterial({ color: palette.line, transparent: true, opacity: hasPast ? 0.35 : 0, depthTest: false });
    cone.add(new THREE.Line(pastLineGeo, pastLineMat));

    // A faint solid ring marks the decade you are in while travelling (a line, not a dot)
    const ringPts = [];
    for (let i = 0; i < 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      ringPts.push(new THREE.Vector3(0, Math.sin(a), Math.cos(a)));
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPts);
    const ringMat = new THREE.LineBasicMaterial({ color: new THREE.Color(accent), transparent: true, opacity: 0, depthTest: false });
    const ring = new THREE.LineLoop(ringGeo, ringMat);
    cone.add(ring);

    let themeId = 'all';
    let focusDecade = null;
    const restyle = () => {
      stories.forEach((s, i) => {
        const lit = themeId === 'all' || (s.themes || []).includes(themeId);
        if (places[i].past) {
          // Futures we've already reached stay grey; a theme warms the matching ones
          tmp.set(themeId !== 'all' && lit ? accent : palette.past);
          tCol[i * 3] = tmp.r; tCol[i * 3 + 1] = tmp.g; tCol[i * 3 + 2] = tmp.b;
          tAlpha[i] = themeId === 'all' ? 0.8 : lit ? 0.9 : 0.2;
          tSize[i] = 15;
          return;
        }
        const inFocus = focusDecade !== null && s.year >= focusDecade && s.year < focusDecade + 10;
        if (themeId !== 'all' && lit) tmp.set(accent);
        else if (themeId !== 'all') tmp.set(palette.dim);
        else tmp.setRGB(baseCol[i * 3], baseCol[i * 3 + 1], baseCol[i * 3 + 2]);
        tCol[i * 3] = tmp.r; tCol[i * 3 + 1] = tmp.g; tCol[i * 3 + 2] = tmp.b;
        let a = lit ? 1 : palette.dimAlpha;
        let sz = lit ? 18 : 12;
        if (focusDecade !== null && lit) {
          if (inFocus) sz *= 1.45; else a *= 0.55;
        }
        tAlpha[i] = a;
        tSize[i] = sz;
      });
    };

    const setTheme = (id) => { themeId = id; restyle(); };

    // Camera poses: a side view of the whole cone, and a view along the axis
    const overviewPos = new THREE.Vector3(LENGTH * 0.38, 240, 1100);
    const overviewLook = new THREE.Vector3(LENGTH * 0.38 + 60, -45, 0);
    // Inside the cone the camera trails the travel point, further back as the cone widens,
    // so the decade you are in stays in view
    const axisPose = (travel) => {
      const tv = clamp(travel, OVERVIEW_END, 1);
      const nowX = tv * LENGTH;
      const back = 300 + 220 * tv;
      return { pos: new THREE.Vector3(nowX - back, 0, 0), look: new THREE.Vector3(nowX + 300, 0, 0) };
    };
    let fovOverview = 50;
    let fovTravel = 70;
    let travel = 0;
    const camLook = new THREE.Vector3();
    const applyFov = (fov) => {
      if (Math.abs(camera.fov - fov) < 0.01) return;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      material.uniforms.uScale.value = ((size2.h * pixelRatio) / (2 * Math.tan((fov * Math.PI) / 360))) * 0.55;
    };
    const placeCamera = (tv) => {
      let e = 1;
      if (tv <= OVERVIEW_END) {
        const b = tv / OVERVIEW_END;
        e = b * b * (3 - 2 * b);
        const a = axisPose(OVERVIEW_END);
        camera.position.lerpVectors(overviewPos, a.pos, e);
        camLook.lerpVectors(overviewLook, a.look, e);
      } else {
        const a = axisPose(tv);
        camera.position.copy(a.pos);
        camLook.copy(a.look);
      }
      applyFov(fovOverview + (fovTravel - fovOverview) * e);
      camera.lookAt(camLook);
      const travelling = tv > OVERVIEW_END * 0.6;
      material.uniforms.uNowX.value = travelling ? clamp(tv, 0, 1) * LENGTH : -1e6;
      material.uniforms.uCamX.value = travelling ? camera.position.x : -1e6;
    };

    let size2 = { w: 1, h: 1 };
    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      size2 = { w, h };
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = `${w}px`;
      renderer.domElement.style.height = `${h}px`;
      camera.aspect = w / h;
      fovOverview = w / h < 1 ? 75 : 50;
      fovTravel = w / h < 1 ? 85 : 70;
      // Tall screens: step back so the whole cone fits across
      overviewPos.z = 1100 * Math.max(1, 1.2 / (w / h));
      camera.updateProjectionMatrix();
      material.uniforms.uScale.value = ((h * pixelRatio) / (2 * Math.tan((camera.fov * Math.PI) / 360))) * 0.55;
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(container);

    // Screen position of a story right now (includes the cone's turn, not the breathing)
    const world = new THREE.Vector3();
    const toScreen = (vec, w, h) => {
      world.copy(vec).applyMatrix4(cone.matrixWorld);
      const p = world.clone().project(camera);
      if (p.z > 1 || p.z < -1) return null;
      return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, ahead: world.x - material.uniforms.uNowX.value };
    };

    const pick = (clientX, clientY, radius) => {
      const rect = container.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let best = -1;
      let bestD = radius * radius;
      const travelling = travel > OVERVIEW_END * 0.6;
      for (let i = 0; i < n; i++) {
        if (tAlpha[i] < 0.5) continue;
        const s = toScreen(local[i], rect.width, rect.height);
        if (!s) continue;
        if (travelling && s.ahead < -30) continue; // already passed
        const d = (s.x - x) ** 2 + (s.y - y) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    };

    // Input: wheel and vertical swipes travel; horizontal drags turn the cone
    const el = renderer.domElement;
    let spin = 0;
    let spinTarget = 0;
    let down = null;
    const onWheel = (e) => {
      e.preventDefault();
      const dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      travelTarget.current = clamp(travelTarget.current + dy * 0.0005, 0, 1);
    };
    const onPointerDown = (e) => {
      down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), mode: null };
      el.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e) => {
      if (down) {
        const dx = e.clientX - down.lx;
        const dy = e.clientY - down.ly;
        down.lx = e.clientX;
        down.ly = e.clientY;
        if (!down.mode && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) {
          const vertical = Math.abs(e.clientY - down.y) > Math.abs(e.clientX - down.x);
          down.mode = vertical && e.pointerType !== 'mouse' ? 'travel' : 'spin';
        }
        if (down.mode === 'spin') spinTarget += dx * 0.006;
        if (down.mode === 'travel') travelTarget.current = clamp(travelTarget.current - dy * 0.0009, 0, 1);
        return;
      }
      if (e.pointerType !== 'mouse') return;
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
    const onPointerUp = (e) => {
      if (!down) return;
      const tap = !down.mode && performance.now() - down.t < 600;
      down = null;
      if (!tap) return;
      const idx = pick(e.clientX, e.clientY, e.pointerType === 'mouse' ? 18 : 30);
      if (idx === -1) { setSelected(null); return; }
      const story = stories[idx];
      if (selectedRef.current && selectedRef.current.id === story.id) {
        if (onOpenRef.current) onOpenRef.current(story.id);
      } else {
        setSelected({ id: story.id, index: idx });
      }
    };
    const onPointerLeave = () => { if (hoveredRef.current && !down) setHovered(null); };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    const onPointerCancel = () => { down = null; };
    el.addEventListener('pointercancel', onPointerCancel);
    el.addEventListener('pointerleave', onPointerLeave);
    el.style.cursor = 'grab';

    // Overlays pinned to positions in the scene
    const place = (node, p, dx = 0, dy = 0) => {
      if (!node) return;
      if (!p) { node.style.visibility = 'hidden'; return; }
      node.style.visibility = 'visible';
      node.style.transform = `translate(${Math.round(p.x + dx)}px, ${Math.round(p.y + dy)}px)`;
    };
    const tipVec = new THREE.Vector3(0, 0, 0);
    const endVec = new THREE.Vector3(LENGTH, 0, 0);
    const pastVec = new THREE.Vector3(-PAST_LENGTH / 2 - 10, 0, 0);
    const updateOverlays = () => {
      const { w, h } = size2;
      const overview = travel <= OVERVIEW_END * 0.5;
      const tipScreen = overview ? toScreen(tipVec, w, h) : null;
      place(nowLabelRef.current, tipScreen ? { x: tipScreen.x, y: tipScreen.y - RADIUS * START_RADIUS * 0.75 } : null, -30, -28);
      place(endLabelRef.current, overview ? toScreen(endVec, w, h) : null, 12, -9);
      place(pastLabelRef.current, overview && hasPast ? toScreen(pastVec, w, h) : null, -90, 18);
      const hov = hoveredRef.current;
      const sel = selectedRef.current;
      if (hoverRef.current) {
        if (hov && (!sel || sel.id !== hov.id)) place(hoverRef.current, toScreen(local[hov.index], w, h), 14, -50);
        else hoverRef.current.style.visibility = 'hidden';
      }
      if (sel && cardRef.current) {
        const sp = toScreen(local[sel.index], w, h);
        const card = cardRef.current;
        const gone = !sp || (travel > OVERVIEW_END * 0.6 && sp.ahead < -40);
        if (gone) {
          card.style.visibility = 'hidden';
          if (markerRef.current) markerRef.current.style.visibility = 'hidden';
        } else {
          const cw = card.offsetWidth || 300;
          const ch = card.offsetHeight || 320;
          const onRight = sp.x + 64 + cw < w - 12;
          const cx = clamp(onRight ? sp.x + 64 : sp.x - 64 - cw, 12, w - cw - 12);
          const cy = clamp(sp.y - ch * 0.55, 12, h - ch - 12);
          card.style.visibility = 'visible';
          card.style.transform = `translate(${Math.round(cx)}px, ${Math.round(cy)}px)`;
          place(markerRef.current, sp);
        }
      }
    };

    let raf = 0;
    let last = performance.now();
    let shownYear = null;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const k = reduced ? 1 : Math.min(1, dt * 6);
      const kt = reduced ? 1 : Math.min(1, dt * 3.2);

      travel = ease(travel, travelTarget.current, kt);
      if (Math.abs(travel - travelTarget.current) < 0.0005) travel = travelTarget.current;
      spin = ease(spin, spinTarget, kt);
      cone.rotation.x = spin;
      cone.updateMatrixWorld();
      placeCamera(travel);

      // The decade just ahead of the camera gets the focus
      const camYear = START_YEAR + clamp(travel, 0, 1) * SPAN;
      const nextFocus = travel > OVERVIEW_END ? Math.floor(Math.round(camYear) / 10) * 10 : null;
      if (nextFocus !== focusDecade) { focusDecade = nextFocus; restyle(); }
      if (focusDecade !== null && focusDecade <= END_YEAR) {
        const t = yearToT(focusDecade + 5);
        const r = RADIUS * (START_RADIUS + (1 - START_RADIUS) * t) * 0.98;
        ring.position.set(t * LENGTH, 0, 0);
        ring.scale.set(1, r, r);
        ringMat.opacity = ease(ringMat.opacity, 0.4, k);
      } else {
        ringMat.opacity = ease(ringMat.opacity, 0, k);
      }

      const colAttr = geo.getAttribute('customColor');
      const sizeAttr = geo.getAttribute('size');
      const alphaAttr = geo.getAttribute('alpha');
      const hovIdx = hoveredRef.current ? hoveredRef.current.index : -1;
      const selIdx = selectedRef.current ? selectedRef.current.index : -1;
      for (let i = 0; i < n; i++) {
        for (let c = 0; c < 3; c++) col[i * 3 + c] = ease(col[i * 3 + c], tCol[i * 3 + c], k);
        const boost = i === selIdx ? 1.3 : i === hovIdx ? 1.4 : 1;
        size[i] = ease(size[i], tSize[i] * boost, k);
        alpha[i] = ease(alpha[i], tAlpha[i], k);
      }
      colAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
      material.uniforms.uTime.value = now / 1000;

      renderer.render(scene, camera);
      updateOverlays();

      // Keep the timeline and year counter in step, without re-rendering every frame
      const y = Math.round(camYear);
      if (y !== shownYear) { shownYear = y; setTravelShown(travel); }
    };
    raf = requestAnimationFrame(tick);

    const pending = apiRef.current.pendingTheme;
    apiRef.current = { setTheme };
    setTheme(pending || 'all');

    return () => {
      cancelAnimationFrame(raf);
      if (ro) ro.disconnect();
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointerleave', onPointerLeave);
      el.removeEventListener('pointercancel', onPointerCancel);
      geo.dispose();
      material.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      pastLineGeo.dispose();
      pastLineMat.dispose();
      texture.dispose();
      renderer.dispose();
      if (el.parentNode) el.parentNode.removeChild(el);
      apiRef.current = {};
    };
  }, [stories, dark]);

  useEffect(() => {
    if (apiRef.current.setTheme) apiRef.current.setTheme(activeTheme);
    else apiRef.current.pendingTheme = activeTheme;
    setSelected((sel) => {
      if (!sel || activeTheme === 'all') return sel;
      const story = stories[sel.index];
      return story && (story.themes || []).includes(activeTheme) ? sel : null;
    });
  }, [activeTheme, stories]);

  // Keyboard: arrows and Page keys travel, Home returns to now
  const onKeyDown = (e) => {
    const step = { ArrowRight: 0.03, ArrowDown: 0.03, PageDown: 0.08, ArrowLeft: -0.03, ArrowUp: -0.03, PageUp: -0.08 }[e.key];
    if (step) { e.preventDefault(); setTravel(travelTarget.current + step); }
    if (e.key === 'Home') { e.preventDefault(); setTravel(0); }
    if (e.key === 'End') { e.preventDefault(); setTravel(1); }
  };

  // Timeline: drag or tap anywhere on it to travel
  const onTrackPointer = (e) => {
    if (e.type === 'pointermove' && e.buttons === 0) return;
    const rect = trackRef.current.getBoundingClientRect();
    setTravel((e.clientX - rect.left) / rect.width);
  };

  const year = travelToYear(travelShown);
  const density = useMemo(() => {
    const counts = {};
    stories.forEach((st) => {
      if (st.year && st.year >= START_YEAR && st.year <= END_YEAR) counts[st.year] = (counts[st.year] || 0) + 1;
    });
    const bars = [];
    for (let y = START_YEAR; y <= END_YEAR; y++) bars.push({ year: y, pct: yearToT(y) * 100, count: counts[y] || 0 });
    return { bars, max: Math.max(1, ...Object.values(counts)) };
  }, [stories]);
  const atNow = travelShown <= OVERVIEW_END * 0.5;
  const focus = !atNow ? Math.floor(year / 10) * 10 : null;
  const focusCount = focus !== null && focus <= END_YEAR
    ? stories.filter((s) => s.year >= focus && s.year < focus + 10 && (activeTheme === 'all' || (s.themes || []).includes(activeTheme))).length
    : null;

  const selectedStory = selected ? stories[selected.index] : null;
  const selectedReached = selectedStory ? isReached(selectedStory) : false;
  const hoveredStory = hovered ? stories[hovered.index] : null;
  const open = useCallback((id) => { if (onOpen) onOpen(id); }, [onOpen]);

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onKeyDown={onKeyDown}
      aria-label="Cone of futures. Use the arrow keys to travel through time."
      className={`overflow-hidden select-none outline-none ${className || 'relative'}`}
    >
      <style>{`
        @keyframes foh-ripple { 0% { transform: translate(-50%, -50%) scale(1); opacity: 0.85; } 100% { transform: translate(-50%, -50%) scale(6); opacity: 0; } }
        .foh-ripple { transform: translate(-50%, -50%); animation: foh-ripple 2s cubic-bezier(0.2, 0.6, 0.35, 1) infinite; }
        .foh-ripple-late { animation-delay: 1s; }
        @media (prefers-reduced-motion: reduce) { .foh-ripple { animation: none; opacity: 0; } }
      `}</style>
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <span ref={nowLabelRef} className="absolute left-0 top-0 whitespace-nowrap text-xs uppercase tracking-[0.14em] text-primary" style={{ visibility: 'hidden' }}>Now · {START_YEAR}</span>
        <span ref={endLabelRef} className="absolute left-0 top-0 text-xs tracking-[0.14em] text-muted-foreground" style={{ visibility: 'hidden' }}>{END_YEAR}</span>
        <span ref={pastLabelRef} className="absolute left-0 top-0 w-[180px] text-center text-[13px] italic leading-snug text-muted-foreground" style={{ visibility: 'hidden' }}>Futures we've already reached</span>
        {selectedStory && (
          // The selected story glows and sends out ripples of light, like a drop in still water
          <span ref={markerRef} className="absolute left-0 top-0 h-0 w-0" style={{ visibility: 'hidden' }}>
            <span className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_10px_4px_hsl(var(--primary)/0.55),0_0_28px_12px_hsl(var(--primary)/0.25)]" />
            <span className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/90" />
            <span className="foh-ripple absolute h-4 w-4 rounded-full border border-primary" />
            <span className="foh-ripple foh-ripple-late absolute h-4 w-4 rounded-full border border-primary" />
          </span>
        )}
      </div>

      {/* Year counter */}
      <div className="pointer-events-none absolute right-5 top-[200px] flex flex-col items-end gap-1 md:right-16 md:top-[110px]" aria-live="polite">
        <span className="text-5xl font-extrabold leading-none tracking-tight text-primary md:text-[72px]">
          {atNow ? 'Now' : focus && focus <= END_YEAR ? `${focus}s` : year}
        </span>
        <span className="text-sm text-muted-foreground md:text-[15px]">
          {atNow
            ? `${START_YEAR}`
            : focusCount !== null
              ? `${year} · ${focusCount} ${focusCount === 1 ? 'future' : 'futures'} in the ${focus}s`
              : `${year}`}
        </span>
      </div>

      {/* Console: theme pills, the timeline and a single instruction */}
      <div className="absolute inset-x-5 bottom-4 flex flex-col items-center gap-3 md:inset-x-16 md:bottom-5">
        {children && <div className="flex w-full justify-center">{children}</div>}
        <div className="relative w-full">
          {!atNow && (
            <button
              type="button"
              onClick={() => setTravel(0)}
              className="absolute -top-8 right-0 z-10 rounded-full border border-border bg-background/70 px-3 py-1 text-[12px] text-foreground/80 hover:border-foreground/50"
            >
              Back to now
            </button>
          )}
          <div
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label="Travel through time"
            aria-valuemin={START_YEAR}
            aria-valuemax={END_YEAR}
            aria-valuenow={year}
            aria-valuetext={atNow ? `Now, ${START_YEAR}` : String(year)}
            onKeyDown={onKeyDown}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onTrackPointer(e); }}
            onPointerMove={onTrackPointer}
            className="relative h-[84px] cursor-pointer touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
          >
            {/* One thin bar a year; its height is how many stories are set in that year */}
            {density.bars.map((b) => (
              <span
                key={b.year}
                className={`absolute bottom-[22px] w-[2px] -translate-x-1/2 rounded-full ${focus !== null && b.year >= focus && b.year < focus + 10 ? 'bg-primary/80' : 'bg-foreground/30'}`}
                style={{ left: `${b.pct}%`, height: `${3 + (b.count / density.max) * 36}px` }}
              />
            ))}
            {TICKS.map((t, i) => (
              <span
                key={`l${t}`}
                className="absolute bottom-0 whitespace-nowrap text-[12px] text-muted-foreground"
                style={{ left: `${yearToT(t) * 100}%`, transform: `translateX(${i === 0 ? '0' : i === TICKS.length - 1 ? '-100%' : '-50%'})` }}
              >
                {t === START_YEAR ? 'Now' : t}
              </span>
            ))}
            {/* The needle, like a radio dial */}
            <span className="pointer-events-none absolute bottom-[16px] h-[58px] w-[2px] -translate-x-1/2 bg-primary" style={{ left: `${clamp(travelShown, 0, 1) * 100}%` }} />
            <span
              className="pointer-events-none absolute bottom-[72px] h-0 w-0 -translate-x-1/2 border-x-[7px] border-t-[9px] border-x-transparent border-t-primary"
              style={{ left: `${clamp(travelShown, 0, 1) * 100}%` }}
            />
          </div>
        </div>
        <p className="m-0 text-center text-[13px] text-muted-foreground md:text-sm">
          Slide the timeline to travel through time · Drag the cone to turn it · Select a story to see it
        </p>
      </div>

      {hoveredStory && (
        <div
          ref={hoverRef}
          className="pointer-events-none absolute left-0 top-0 flex flex-col gap-0.5 whitespace-nowrap rounded-lg border border-border bg-background/90 px-3 py-2 shadow-sm"
          style={{ visibility: 'hidden' }}
        >
          {hoveredStory.year && <span className="text-xs font-semibold text-primary">{hoveredStory.year}</span>}
          <span className="text-sm text-foreground">{hoveredStory.title}</span>
        </div>
      )}

      {selectedStory && (
        <a
          ref={cardRef}
          href={`/story?id=${selectedStory.id}`}
          onClick={(e) => { e.preventDefault(); open(selectedStory.id); }}
          className="absolute left-0 top-0 z-10 flex w-[min(300px,80vw)] flex-col overflow-hidden rounded-xl border border-primary/60 bg-card text-left text-card-foreground no-underline shadow-[0_24px_60px_rgba(0,0,0,0.35)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          style={{ visibility: 'hidden' }}
        >
          {selectedStory.image_thumbnail_url && (
            <img src={selectedStory.image_thumbnail_url} alt="" className="h-[170px] w-full object-cover" draggable="false" />
          )}
          <span className="flex flex-col gap-2 p-4">
            {selectedReached && <span className="text-[13px] italic text-muted-foreground">A future we&rsquo;ve already reached</span>}
            <span className="flex items-baseline gap-3">
              {selectedStory.year && (
                <span className={`text-2xl font-extrabold leading-none ${selectedReached ? 'text-muted-foreground' : 'text-primary'}`}>{selectedStory.year}</span>
              )}
              <span className="text-lg font-bold leading-tight">{selectedStory.title}</span>
            </span>
            {selectedReached ? (
              <span className="text-sm leading-snug text-muted-foreground">
                {createdYear(selectedStory) && createdYear(selectedStory) < selectedStory.year
                  ? `Imagined in ${createdYear(selectedStory)} for ${selectedStory.year}. `
                  : `Imagined for ${selectedStory.year}. `}
                That year has come. Did it turn out this way?
              </span>
            ) : (
              selectedStory.quote && <span className="line-clamp-3 text-sm italic leading-snug text-muted-foreground">{selectedStory.quote}</span>
            )}
            <span className="text-sm font-semibold text-primary">Open story →</span>
          </span>
        </a>
      )}
    </div>
  );
};

export default ArchiveCone;
