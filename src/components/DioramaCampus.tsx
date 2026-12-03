import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { IconLock } from './Icons';
import type { CampusDirective, StationId } from '../types/rankup';
import { MAX_SPOTTED_SLOTS } from '../utils/gameLogic';

interface StationMeta {
  id: StationId;
  label: string;
  shortRole: string;
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
  labelY: number;
  live: boolean;
}

export const CAMPUS_STATIONS: StationMeta[] = [
  {
    id: 'targets',
    label: 'Scout (Finder)',
    shortRole: 'Finder',
    x: -4.8,
    z: 1.8,
    doorX: -3.2,
    doorZ: 1.5,
    labelY: 2.7,
    live: true,
  },
  {
    id: 'squad',
    label: 'Sentinel (Scorer)',
    shortRole: 'Scorer',
    x: 4.8,
    z: 1.8,
    doorX: 3.2,
    doorZ: 1.5,
    labelY: 3.6,
    live: true,
  },
  {
    id: 'comms',
    label: 'Inbox (Actions)',
    shortRole: 'Actions',
    x: 0.0,
    z: 4.5,
    doorX: 0.0,
    doorZ: 3.0,
    labelY: 2.9,
    live: true,
  },
  {
    id: 'rank',
    label: 'Progress (Rank)',
    shortRole: 'Rank',
    x: -4.2,
    z: -3.1,
    doorX: -2.7,
    doorZ: -2.1,
    labelY: 3.0,
    live: true,
  },
  {
    id: 'log',
    label: 'Activity (History)',
    shortRole: 'History',
    x: 4.2,
    z: -3.1,
    doorX: 2.7,
    doorZ: -2.1,
    labelY: 2.7,
    live: true,
  },
  {
    id: 'support',
    label: 'Support (Tailor)',
    shortRole: 'Tailor',
    x: -2.2,
    z: -5.3,
    doorX: -2.0,
    doorZ: -4.2,
    labelY: 1.25,
    live: false,
  },
  {
    id: 'checker',
    label: 'Checker (Reviewer)',
    shortRole: 'Reviewer',
    x: 0.0,
    z: -5.6,
    doorX: 0.0,
    doorZ: -4.5,
    labelY: 1.25,
    live: false,
  },
  {
    id: 'anchor',
    label: 'Anchor (Approver)',
    shortRole: 'Approver',
    x: 2.2,
    z: -5.3,
    doorX: 2.0,
    doorZ: -4.2,
    labelY: 1.25,
    live: false,
  },
  {
    id: 'entry',
    label: 'Entry (Applier)',
    shortRole: 'Applier',
    x: -6.9,
    z: -0.9,
    doorX: -5.6,
    doorZ: -0.6,
    labelY: 1.25,
    live: false,
  },
  {
    id: 'intel',
    label: 'Intel (Tracker)',
    shortRole: 'Tracker',
    x: 6.9,
    z: -0.9,
    doorX: 5.6,
    doorZ: -0.6,
    labelY: 1.25,
    live: false,
  },
  {
    id: 'squad_leader',
    label: 'Leader (Manager)',
    shortRole: 'Manager',
    x: 0.0,
    z: -2.6,
    doorX: 0.0,
    doorZ: -1.4,
    labelY: 1.4,
    live: false,
  },
];

const STATION_MAP = new Map<StationId, StationMeta>(
  CAMPUS_STATIONS.map((s) => [s.id, s]),
);

interface DioramaCampusProps {
  selectedStation: StationId | null;
  onSelectStation: (station: StationId) => void;
  nightMode: boolean;
  zoomCommand: { seq: number; delta: number; reset?: boolean };
  directive: CampusDirective;
  spottedCount: number;
  commsCount: number;
  logCount: number;
}

interface WalkerRig {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  waypoints: Array<{ x: number; z: number }>;
  speed: number;
  bobPhase: number;
}

function createMat(color: number, roughness = 0.88, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness: 0.02,
    emissive,
    emissiveIntensity,
    flatShading: true,
  });
}

function createMiniatureFigure(opts: {
  coatColor: number;
  accentColor: number;
  hatStyle: 'scarf' | 'brim' | 'cap';
}): WalkerRig {
  const group = new THREE.Group();

  // Soft flat shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 16),
    new THREE.MeshBasicMaterial({ color: 0x2b2118, transparent: true, opacity: 0.22 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  const legMat = createMat(0x3a2e25, 0.92);
  const legGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.34, 7);
  const leftLeg = new THREE.Mesh(legGeo, legMat);
  leftLeg.position.set(-0.09, 0.18, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, legMat);
  rightLeg.position.set(0.09, 0.18, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  // Coat torso
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.24, 0.56, 8),
    createMat(opts.coatColor, 0.86),
  );
  body.position.y = 0.58;
  body.castShadow = true;
  group.add(body);

  // Backpack / shoulder collar
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.2, 0.11, 8),
    createMat(opts.accentColor, 0.85),
  );
  collar.position.y = 0.82;
  collar.castShadow = true;
  group.add(collar);

  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.28, 0.14),
    createMat(opts.accentColor, 0.9),
  );
  pack.position.set(0, 0.62, -0.18);
  pack.castShadow = true;
  group.add(pack);

  // Head
  const head = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.19, 1),
    createMat(0xf4dfc8, 0.84),
  );
  head.position.y = 1.03;
  head.castShadow = true;
  group.add(head);

  // Headwear
  if (opts.hatStyle === 'brim') {
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.05, 10),
      createMat(opts.coatColor, 0.88),
    );
    brim.position.y = 1.16;
    brim.castShadow = true;
    group.add(brim);
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(0.19, 0.24, 8),
      createMat(opts.coatColor, 0.88),
    );
    crown.position.y = 1.28;
    crown.castShadow = true;
    group.add(crown);
  } else if (opts.hatStyle === 'cap') {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.21, 0.15, 8),
      createMat(opts.coatColor, 0.86),
    );
    cap.position.y = 1.19;
    cap.castShadow = true;
    group.add(cap);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.04, 0.16),
      createMat(opts.accentColor, 0.85),
    );
    visor.position.set(0, 1.14, 0.14);
    group.add(visor);
  } else {
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58),
      createMat(0x2b2118, 0.9),
    );
    hair.position.y = 1.06;
    hair.castShadow = true;
    group.add(hair);
  }

  return {
    group,
    leftLeg,
    rightLeg,
    waypoints: [],
    speed: 2.5,
    bobPhase: 0,
  };
}

function buildRoute(from: { x: number; z: number }, to: { x: number; z: number }) {
  const dist = Math.hypot(to.x - from.x, to.z - from.z);
  if (dist < 2.2) return [{ x: to.x, z: to.z }];
  // Route naturally through the central stone plaza so figures follow stone paths
  return [
    { x: 0, z: 0.2 },
    { x: to.x, z: to.z },
  ];
}

export function DioramaCampus({
  selectedStation,
  onSelectStation,
  nightMode,
  zoomCommand,
  directive,
  spottedCount,
  commsCount,
  logCount,
}: DioramaCampusProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const pinRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const youBadgeRef = useRef<HTMLDivElement | null>(null);
  const scoutBubbleRef = useRef<HTMLDivElement | null>(null);
  const sentinelBubbleRef = useRef<HTMLDivElement | null>(null);

  const [bubbleText, setBubbleText] = useState<{ scout: string; sentinel: string }>({
    scout: 'Ready to find jobs (4/10 open).',
    sentinel: 'Ready to score new jobs.',
  });

  const nightRef = useRef(nightMode);
  const selectedRef = useRef<StationId | null>(selectedStation);
  const onSelectRef = useRef(onSelectStation);
  onSelectRef.current = onSelectStation;

  const controlsRef = useRef<{
    targetX: number;
    targetZ: number;
    zoom: number;
    setPlayerDest: (station: StationId) => void;
    runDirective: (d: CampusDirective) => void;
    applyNight: (isNight: boolean) => void;
  } | null>(null);

  useEffect(() => {
    nightRef.current = nightMode;
    controlsRef.current?.applyNight(nightMode);
  }, [nightMode]);

  useEffect(() => {
    selectedRef.current = selectedStation;
    if (selectedStation) {
      controlsRef.current?.setPlayerDest(selectedStation);
    }
  }, [selectedStation]);

  useEffect(() => {
    if (zoomCommand.seq === 0 || !controlsRef.current) return;
    if (zoomCommand.reset) {
      controlsRef.current.targetX = 0;
      controlsRef.current.targetZ = 0;
      controlsRef.current.zoom = 1.05;
      return;
    }
    controlsRef.current.zoom = Math.max(
      0.68,
      Math.min(1.85, controlsRef.current.zoom + zoomCommand.delta),
    );
  }, [zoomCommand]);

  useEffect(() => {
    if (directive.seq === 0) return;
    if (directive.scoutLine || directive.sentinelLine) {
      setBubbleText((prev) => ({
        scout: directive.scoutLine ?? prev.scout,
        sentinel: directive.sentinelLine ?? prev.sentinel,
      }));
    }
    controlsRef.current?.runDirective(directive);
  }, [directive]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const daySky = new THREE.Color(0xdce6d1);
    const nightSky = new THREE.Color(0x16211d);
    scene.background = nightRef.current ? nightSky.clone() : daySky.clone();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const aspect = width / height;
    const baseFrustum = 13.5;

    const camera = new THREE.OrthographicCamera(
      (-baseFrustum * aspect) / 2,
      (baseFrustum * aspect) / 2,
      baseFrustum / 2,
      -baseFrustum / 2,
      0.1,
      100,
    );
    camera.position.set(14, 14.5, 14);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.appendChild(renderer.domElement);

    // Lights
    const hemiLight = new THREE.HemisphereLight(0xfff9ea, 0x6f804e, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4dd, 1.35);
    sunLight.position.set(11, 18, 9);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 42;
    sunLight.shadow.camera.left = -13;
    sunLight.shadow.camera.right = 13;
    sunLight.shadow.camera.top = 13;
    sunLight.shadow.camera.bottom = -13;
    sunLight.shadow.bias = -0.0008;
    scene.add(sunLight);

    const fillLight = new THREE.DirectionalLight(0xdbe8d8, 0.32);
    fillLight.position.set(-10, 8, -8);
    scene.add(fillLight);

    const lanternLights: THREE.PointLight[] = [];
    const glowWindowMats: THREE.MeshStandardMaterial[] = [];
    const clickableMeshes: THREE.Object3D[] = [];

    // Diorama Terraced Island Base
    const islandGroup = new THREE.Group();
    scene.add(islandGroup);

    // Earth underside plinth
    const earthBase = new THREE.Mesh(
      new THREE.CylinderGeometry(9.6, 8.9, 1.35, 10),
      createMat(0xb68b64, 0.95),
    );
    earthBase.position.y = -0.76;
    earthBase.receiveShadow = true;
    islandGroup.add(earthBase);

    // Main sunlit meadow grass slab
    const grassMat = createMat(0x8fa95d, 0.93);
    const meadow = new THREE.Mesh(new THREE.CylinderGeometry(9.75, 9.6, 0.36, 10), grassMat);
    meadow.position.y = -0.18;
    meadow.receiveShadow = true;
    islandGroup.add(meadow);

    // Raised north ridge for v2 plots
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.24, 3.0), createMat(0x839e54, 0.94));
    ridge.position.set(0, 0.08, -5.35);
    ridge.receiveShadow = true;
    islandGroup.add(ridge);

    // Central sandstone plaza
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.85, 0.08, 12),
      createMat(0xede5d4, 0.92),
    );
    plaza.position.set(0, 0.03, 0.2);
    plaza.receiveShadow = true;
    islandGroup.add(plaza);

    // Decorative miniature stream on southwest edge + wooden footbridge
    const waterMat = createMat(0x69abbf, 0.42);
    const streamPoints = [
      { x: -7.2, z: 3.4, sx: 2.6, sz: 1.0, rot: -0.35 },
      { x: -4.9, z: 4.9, sx: 2.9, sz: 1.05, rot: -0.52 },
      { x: -2.4, z: 6.2, sx: 3.1, sz: 1.0, rot: -0.25 },
    ];
    streamPoints.forEach((sp) => {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(sp.sx, 0.06, sp.sz), waterMat);
      seg.position.set(sp.x, 0.02, sp.z);
      seg.rotation.y = sp.rot;
      seg.receiveShadow = true;
      islandGroup.add(seg);
    });

    // Little timber footbridge over the stream
    const bridge = new THREE.Group();
    bridge.position.set(-4.8, 0.11, 4.9);
    bridge.rotation.y = -0.52;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 1.45), createMat(0x9a734f, 0.9));
    deck.castShadow = true;
    deck.receiveShadow = true;
    bridge.add(deck);
    [-0.42, 0.42].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 1.38), createMat(0x7c5b3e, 0.9));
      rail.position.set(rx, 0.14, 0);
      rail.castShadow = true;
      bridge.add(rail);
    });
    islandGroup.add(bridge);

    // Winding sandstone stepping stones from plaza to each live station
    const stoneMat = createMat(0xe7dec9, 0.94);
    function addPath(x1: number, z1: number, x2: number, z2: number, count: number) {
      for (let i = 1; i <= count; i++) {
        const t = i / (count + 1);
        const stone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.35, 0.05, 7),
          stoneMat,
        );
        stone.position.set(
          x1 + (x2 - x1) * t + Math.sin(i * 1.7) * 0.12,
          0.025,
          z1 + (z2 - z1) * t + Math.cos(i * 1.4) * 0.1,
        );
        stone.receiveShadow = true;
        islandGroup.add(stone);
      }
    }
    addPath(0, 0.2, -3.2, 1.5, 4);
    addPath(0, 0.2, 3.2, 1.5, 4);
    addPath(0, 0.2, 0, 3.2, 4);
    addPath(0, 0.2, -2.8, -2.1, 4);
    addPath(0, 0.2, 2.8, -2.1, 4);

    // Helper: warm glowing window pane (glows amber in Night mode)
    function createWindowMat() {
      const mat = createMat(0x4a3d31, 0.55, 0xffc66d, nightRef.current ? 1.4 : 0.05);
      glowWindowMats.push(mat);
      return mat;
    }

    // Helper: register a station group for raycast click selection
    function registerStation(group: THREE.Group, stationId: StationId) {
      group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.stationId = stationId;
          clickableMeshes.push(child);
        }
      });
      scene.add(group);
    }

    // Helper: add warm lantern post
    function addLanternPost(x: number, z: number) {
      const post = new THREE.Group();
      post.position.set(x, 0, z);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.05, 1.1, 6),
        createMat(0x3a2e25, 0.9),
      );
      pole.position.y = 0.55;
      pole.castShadow = true;
      post.add(pole);

      const bulbMat = createWindowMat();
      const bulb = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), bulbMat);
      bulb.position.y = 1.15;
      post.add(bulb);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 6), createMat(0x2b2118, 0.85));
      cap.position.y = 1.28;
      post.add(cap);

      const light = new THREE.PointLight(0xffb85c, nightRef.current ? 2.4 : 0, 5.5, 1.8);
      light.position.set(x, 1.35, z);
      scene.add(light);
      lanternLights.push(light);

      scene.add(post);
    }

    addLanternPost(-1.8, 1.4);
    addLanternPost(1.8, 1.4);
    addLanternPost(0.95, 2.9);
    addLanternPost(-1.8, -1.5);
    addLanternPost(1.8, -1.5);

    // 1. SCOUT OUTPOST (targets - Job hunting)
    let radarVane: THREE.Object3D | null = null;
    {
      const g = new THREE.Group();
      g.position.set(-4.8, 0, 1.8);

      const pad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 2.2), createMat(0xe2d8c5, 0.92));
      pad.position.y = 0.08;
      pad.receiveShadow = true;
      g.add(pad);

      const walls = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.35, 1.6), createMat(0xf7f1e3, 0.88));
      walls.position.y = 0.83;
      walls.castShadow = true;
      walls.receiveShadow = true;
      g.add(walls);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.75, 1.05, 4),
        createMat(0xc4633e, 0.86),
      );
      roof.position.y = 2.02;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      g.add(roof);

      const door = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.08), createMat(0x6e4e35, 0.9));
      door.position.set(0.99, 0.52, 0);
      door.rotation.y = Math.PI / 2;
      g.add(door);

      const win = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.08), createWindowMat());
      win.position.set(0, 0.92, 0.81);
      g.add(win);

      // Rooftop rotating radar vane
      const vaneGroup = new THREE.Group();
      vaneGroup.position.set(0.65, 2.15, -0.45);
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.04, 0.6, 6),
        createMat(0x3b2f26, 0.85),
      );
      vaneGroup.add(mast);
      const dish = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.2, 0.05),
        createMat(0x4f6b2e, 0.8),
      );
      dish.position.y = 0.25;
      vaneGroup.add(dish);
      radarVane = vaneGroup;
      g.add(vaneGroup);

      registerStation(g, 'targets');
    }

    // 2. SENTINEL WATCHTOWER (squad - Fit checker & Squad HQ)
    {
      const g = new THREE.Group();
      g.position.set(4.8, 0, 1.8);

      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.65, 0.18, 8), createMat(0xe2d8c5, 0.92));
      pad.position.y = 0.09;
      pad.receiveShadow = true;
      g.add(pad);

      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 1.45, 1.65),
        createMat(0xf4ede0, 0.88),
      );
      lower.position.y = 0.9;
      lower.castShadow = true;
      lower.receiveShadow = true;
      g.add(lower);

      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 1.05, 1.3),
        createMat(0xf9f3e7, 0.86),
      );
      upper.position.y = 2.12;
      upper.castShadow = true;
      g.add(upper);

      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.25, 0.95, 4),
        createMat(0x4f6b2e, 0.86),
      );
      roof.position.y = 3.12;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      g.add(roof);

      const topWin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 1.34), createWindowMat());
      topWin.position.y = 2.15;
      g.add(topWin);

      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.36, 0.46), createWindowMat());
      sideWin.position.y = 2.15;
      g.add(sideWin);

      registerStation(g, 'squad');
    }

    // 3. COMMS POST (comms - Needs-you beacon)
    {
      const g = new THREE.Group();
      g.position.set(0.0, 0, 4.5);

      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.14, 8), createMat(0xe5dcc9, 0.92));
      pad.position.y = 0.07;
      pad.receiveShadow = true;
      g.add(pad);

      const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.15, 1.3), createMat(0xf7f1e3, 0.88));
      kiosk.position.y = 0.72;
      kiosk.castShadow = true;
      kiosk.receiveShadow = true;
      g.add(kiosk);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.18, 1.6), createMat(0x3d3127, 0.86));
      roof.position.y = 1.38;
      roof.castShadow = true;
      g.add(roof);

      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.055, 1.15, 6),
        createMat(0x5a4a3c, 0.85),
      );
      mast.position.y = 2.02;
      mast.castShadow = true;
      g.add(mast);

      const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), createWindowMat());
      beacon.position.y = 2.62;
      g.add(beacon);

      const frontWin = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.4, 0.08), createWindowMat());
      frontWin.position.set(0, 0.82, -0.66);
      g.add(frontWin);

      registerStation(g, 'comms');
    }

    // 4. RANK HALL (rank - XP, Ladder, Rejection Armor)
    {
      const g = new THREE.Group();
      g.position.set(-4.2, 0, -3.1);

      const step1 = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.22, 8), createMat(0xe5dcc9, 0.93));
      step1.position.y = 0.11;
      step1.receiveShadow = true;
      g.add(step1);

      const step2 = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.48, 0.22, 8), createMat(0xeee6d6, 0.92));
      step2.position.y = 0.33;
      step2.receiveShadow = true;
      g.add(step2);

      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, 1.45, 8), createMat(0xf8f2e6, 0.88));
      core.position.y = 1.15;
      core.castShadow = true;
      g.add(core);

      const dome = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.85, 8), createMat(0x4f6b2e, 0.84));
      dome.position.y = 2.28;
      dome.castShadow = true;
      g.add(dome);

      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), createMat(0xd49b35, 0.55));
      finial.position.y = 2.82;
      g.add(finial);

      const archWin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.62, 0.08), createWindowMat());
      archWin.position.set(0.65, 1.02, 0.65);
      archWin.rotation.y = Math.PI / 4;
      g.add(archWin);

      registerStation(g, 'rank');
    }

    // 5. LOG ARCHIVE (log - Match log studio)
    {
      const g = new THREE.Group();
      g.position.set(4.2, 0, -3.1);

      const pad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 2.0), createMat(0xe3d9c6, 0.92));
      pad.position.y = 0.08;
      pad.receiveShadow = true;
      g.add(pad);

      const hall = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.25, 1.5), createMat(0xf6efe1, 0.88));
      hall.position.y = 0.78;
      hall.castShadow = true;
      hall.receiveShadow = true;
      g.add(hall);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.24, 1.74), createMat(0x7d6552, 0.86));
      roof.position.y = 1.52;
      roof.castShadow = true;
      g.add(roof);

      [-0.48, 0.48].forEach((sx) => {
        const skylight = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.65), createWindowMat());
        skylight.position.set(sx, 1.72, 0);
        g.add(skylight);
      });

      const frontWin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.08), createWindowMat());
      frontWin.position.set(0, 0.82, 0.76);
      g.add(frontWin);

      registerStation(g, 'log');
    }

    // 6. LOCKED V2 WORKSTATION PLOTS (foundation pads + wooden stakes, clearly unbuilt for v2)
    CAMPUS_STATIONS.filter((s) => !s.live).forEach((s) => {
      const g = new THREE.Group();
      g.position.set(s.x, 0.16, s.z);

      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.12, 1.25),
        createMat(0xd5ccb9, 0.94),
      );
      slab.receiveShadow = true;
      slab.castShadow = true;
      g.add(slab);

      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.34, 0.42),
        createMat(0xb69c7c, 0.92),
      );
      crate.position.set(-0.24, 0.23, -0.1);
      crate.castShadow = true;
      g.add(crate);

      // 4 corner survey stakes
      const stakeMat = createMat(0x7c6753, 0.9);
      [
        [-0.62, -0.5],
        [0.62, -0.5],
        [-0.62, 0.5],
        [0.62, 0.5],
      ].forEach(([px, pz]) => {
        const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.48, 5), stakeMat);
        stake.position.set(px, 0.26, pz);
        stake.castShadow = true;
        g.add(stake);
      });

      registerStation(g, s.id);
    });

    // Stylized Low-Poly Miniature Trees & Shrubs
    const foliagePalette = [0x587634, 0x6c8c42, 0x466128];
    const trunkMat = createMat(0x7a593e, 0.94);
    const treeCoords: Array<[number, number, number, 'pine' | 'round']> = [
      [-7.6, 1.6, 1.0, 'round'],
      [-7.0, 2.7, 0.82, 'pine'],
      [-6.4, -3.5, 1.05, 'pine'],
      [-5.6, -4.4, 0.85, 'round'],
      [-3.7, -5.8, 0.92, 'pine'],
      [3.9, -5.6, 1.0, 'pine'],
      [5.9, -4.4, 0.88, 'round'],
      [6.9, -3.1, 1.08, 'pine'],
      [7.6, 1.3, 0.92, 'round'],
      [7.1, 2.9, 1.02, 'pine'],
      [5.5, 4.7, 0.9, 'round'],
      [3.2, 5.8, 0.85, 'pine'],
      [-1.8, 5.9, 0.78, 'round'],
      [-7.8, -2.5, 0.85, 'round'],
      [2.1, -0.7, 0.62, 'round'],
      [-2.1, -0.6, 0.58, 'round'],
    ];

    treeCoords.forEach(([tx, tz, scale, kind], i) => {
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      tree.scale.setScalar(scale);

      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.55, 6), trunkMat);
      trunk.position.y = 0.28;
      trunk.castShadow = true;
      tree.add(trunk);

      const fMat = createMat(foliagePalette[i % foliagePalette.length], 0.9);
      if (kind === 'pine') {
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.9, 7), fMat);
        c1.position.y = 0.88;
        c1.castShadow = true;
        tree.add(c1);
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.72, 7), fMat);
        c2.position.y = 1.35;
        c2.castShadow = true;
        tree.add(c2);
      } else {
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), fMat);
        crown.position.y = 0.88;
        crown.castShadow = true;
        tree.add(crown);
      }
      scene.add(tree);
    });

    // 3 Miniature Walking Figures: YOU, SCOUT, SENTINEL
    const youRig = createMiniatureFigure({
      coatColor: 0x2b2118,
      accentColor: 0xfbf8f1,
      hatStyle: 'scarf',
    });
    youRig.group.position.set(0, 0.04, 0.55);
    scene.add(youRig.group);

    const scoutRig = createMiniatureFigure({
      coatColor: 0xc4633e,
      accentColor: 0xebd9be,
      hatStyle: 'brim',
    });
    scoutRig.group.position.set(-3.1, 0.04, 1.55);
    scene.add(scoutRig.group);

    const sentinelRig = createMiniatureFigure({
      coatColor: 0x4f6b2e,
      accentColor: 0xe6decb,
      hatStyle: 'cap',
    });
    sentinelRig.group.position.set(3.1, 0.04, 1.55);
    scene.add(sentinelRig.group);

    // Camera pan/zoom state
    let camTargetX = 0;
    let camTargetZ = 0;
    let currentCamX = 0;
    let currentCamZ = 0;
    let targetZoom = 1.05;
    let currentZoom = 1.05;
    let idleTimer = 0;

    function updateNightLighting(isNight: boolean) {
      scene.background = isNight ? nightSky.clone() : daySky.clone();
      hemiLight.intensity = isNight ? 0.42 : 0.95;
      hemiLight.color.setHex(isNight ? 0x6f8fa8 : 0xfff9ea);
      hemiLight.groundColor.setHex(isNight ? 0x1a2820 : 0x6f804e);
      sunLight.intensity = isNight ? 0.35 : 1.35;
      sunLight.color.setHex(isNight ? 0x9cb9d4 : 0xfff4dd);
      grassMat.color.setHex(isNight ? 0x2e4535 : 0x8fa95d);
      waterMat.color.setHex(isNight ? 0x284a5a : 0x69abbf);
      lanternLights.forEach((l) => {
        l.intensity = isNight ? 2.6 : 0;
      });
      glowWindowMats.forEach((m) => {
        m.emissiveIntensity = isNight ? 1.55 : 0.06;
      });
    }

    updateNightLighting(nightRef.current);

    function walkRigTo(rig: WalkerRig, x: number, z: number) {
      rig.waypoints = buildRoute(
        { x: rig.group.position.x, z: rig.group.position.z },
        { x, z },
      );
    }

    function focusStation(stationId: StationId) {
      const meta = STATION_MAP.get(stationId);
      if (!meta) return;
      // Offset camera target slightly right when drawer is open so station sits clearly in view
      camTargetX = meta.x * 0.48 + 1.1;
      camTargetZ = meta.z * 0.48;
      walkRigTo(youRig, meta.doorX, meta.doorZ);
    }

    function executeDirective(d: CampusDirective) {
      idleTimer = 0;
      const targetsSt = STATION_MAP.get('targets')!;
      const squadSt = STATION_MAP.get('squad')!;
      const commsSt = STATION_MAP.get('comms')!;
      const rankSt = STATION_MAP.get('rank')!;

      if (d.kind === 'scout_run') {
        scoutRig.waypoints = [
          { x: targetsSt.doorX, z: targetsSt.doorZ },
          { x: 0, z: 0.2 },
          { x: squadSt.doorX - 0.5, z: squadSt.doorZ },
        ];
        walkRigTo(sentinelRig, squadSt.doorX, squadSt.doorZ + 0.35);
      } else if (d.kind === 'dodge') {
        walkRigTo(scoutRig, targetsSt.doorX, targetsSt.doorZ);
      } else if (d.kind === 'lock_in' || d.kind === 'anchor_halt') {
        walkRigTo(sentinelRig, commsSt.doorX + 0.4, commsSt.doorZ);
        walkRigTo(scoutRig, targetsSt.doorX, targetsSt.doorZ);
      } else if (d.kind === 'match_played' || d.kind === 'ping_sent') {
        walkRigTo(sentinelRig, commsSt.doorX, commsSt.doorZ);
      } else if (d.kind === 'clutch_round' || d.kind === 'match_won') {
        walkRigTo(sentinelRig, rankSt.doorX + 0.4, rankSt.doorZ);
        walkRigTo(scoutRig, rankSt.doorX - 0.4, rankSt.doorZ + 0.4);
      } else if (d.kind === 'round_lost') {
        walkRigTo(sentinelRig, rankSt.doorX, rankSt.doorZ);
      } else if (d.kind === 'gone_dark') {
        walkRigTo(scoutRig, commsSt.doorX - 0.5, commsSt.doorZ);
      }
    }

    controlsRef.current = {
      get targetX() {
        return camTargetX;
      },
      set targetX(v: number) {
        camTargetX = v;
      },
      get targetZ() {
        return camTargetZ;
      },
      set targetZ(v: number) {
        camTargetZ = v;
      },
      get zoom() {
        return targetZoom;
      },
      set zoom(v: number) {
        targetZoom = v;
      },
      setPlayerDest: focusStation,
      runDirective: executeDirective,
      applyNight: updateNightLighting,
    };

    // Pointer interaction (drag to pan, click to select station, wheel to zoom)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isDragging = false;
    let movedDist = 0;
    let lastX = 0;
    let lastY = 0;

    function onPointerDown(e: PointerEvent) {
      isDragging = true;
      movedDist = 0;
      lastX = e.clientX;
      lastY = e.clientY;
    }

    function onPointerMove(e: PointerEvent) {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      movedDist += Math.hypot(dx, dy);

      const panScale = 0.014 / currentZoom;
      // Isometric basis: screen X moves along (+X, -Z), screen Y moves along (+X, +Z)
      camTargetX = Math.max(-5.5, Math.min(5.5, camTargetX - (dx + dy) * panScale));
      camTargetZ = Math.max(-5.5, Math.min(5.5, camTargetZ + (dx - dy) * panScale));
    }

    function onPointerUp(e: PointerEvent) {
      if (!isDragging) return;
      isDragging = false;
      if (movedDist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const sid = hits[0].object.userData.stationId as StationId | undefined;
        if (sid) {
          onSelectRef.current(sid);
        }
      }
    }

    function onWheel(e: WheelEvent) {
      e.preventDefault();
      targetZoom = Math.max(0.68, Math.min(1.85, targetZoom - e.deltaY * 0.00075));
    }

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    function onResize() {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const asp = w / h;
      camera.left = (-baseFrustum * asp) / 2;
      camera.right = (baseFrustum * asp) / 2;
      camera.top = baseFrustum / 2;
      camera.bottom = -baseFrustum / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', onResize);

    // Projection helper for floating HTML pins and speech bubbles
    const projVec = new THREE.Vector3();
    function projectToElement(
      el: HTMLElement | null,
      wx: number,
      wy: number,
      wz: number,
      w: number,
      h: number,
    ) {
      if (!el) return;
      projVec.set(wx, wy, wz).project(camera);
      const sx = (projVec.x * 0.5 + 0.5) * w;
      const sy = (-projVec.y * 0.5 + 0.5) * h;
      el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
    }

    function stepWalker(rig: WalkerRig, dt: number) {
      if (rig.waypoints.length === 0) {
        rig.leftLeg.rotation.x *= 0.85;
        rig.rightLeg.rotation.x *= 0.85;
        rig.group.position.y = THREE.MathUtils.lerp(rig.group.position.y, 0.04, 0.15);
        return;
      }
      const next = rig.waypoints[0];
      const dx = next.x - rig.group.position.x;
      const dz = next.z - rig.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.08) {
        rig.group.position.x = next.x;
        rig.group.position.z = next.z;
        rig.waypoints.shift();
        return;
      }

      const step = Math.min(dist, rig.speed * dt);
      rig.group.position.x += (dx / dist) * step;
      rig.group.position.z += (dz / dist) * step;

      const desiredYaw = Math.atan2(dx, dz);
      let diff = desiredYaw - rig.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      rig.group.rotation.y += diff * Math.min(1, dt * 10);

      rig.bobPhase += dt * 11;
      rig.group.position.y = 0.04 + Math.abs(Math.sin(rig.bobPhase)) * 0.09;
      rig.leftLeg.rotation.x = Math.sin(rig.bobPhase) * 0.55;
      rig.rightLeg.rotation.x = -Math.sin(rig.bobPhase) * 0.55;
    }

    // Animation Loop
    let rafId = 0;
    let lastTime = performance.now();

    function animate(now: number) {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (radarVane) {
        radarVane.rotation.y += dt * 0.9;
      }

      // Gentle ambient patrols so Scout and Sentinel feel alive on campus
      idleTimer += dt;
      if (idleTimer > 8.5 && scoutRig.waypoints.length === 0 && sentinelRig.waypoints.length === 0) {
        idleTimer = 0;
        const scoutStops = [
          { x: -3.1, z: 1.55 },
          { x: -0.7, z: 0.45 },
          { x: -2.6, z: -1.8 },
        ];
        const sentinelStops = [
          { x: 3.1, z: 1.55 },
          { x: 0.7, z: 0.45 },
          { x: 0.3, z: 2.85 },
        ];
        const pickA = scoutStops[Math.floor(Math.random() * scoutStops.length)];
        const pickB = sentinelStops[Math.floor(Math.random() * sentinelStops.length)];
        walkRigTo(scoutRig, pickA.x, pickA.z);
        walkRigTo(sentinelRig, pickB.x, pickB.z);
      }

      stepWalker(youRig, dt);
      stepWalker(scoutRig, dt);
      stepWalker(sentinelRig, dt);

      // Smooth camera interpolation
      currentCamX = THREE.MathUtils.lerp(currentCamX, camTargetX, Math.min(1, dt * 5));
      currentCamZ = THREE.MathUtils.lerp(currentCamZ, camTargetZ, Math.min(1, dt * 5));
      currentZoom = THREE.MathUtils.lerp(currentZoom, targetZoom, Math.min(1, dt * 7));

      camera.zoom = currentZoom;
      camera.updateProjectionMatrix();
      camera.position.set(currentCamX + 14, 14.5, currentCamZ + 14);
      camera.lookAt(currentCamX, 0, currentCamZ);

      renderer.render(scene, camera);

      const w = container?.clientWidth || window.innerWidth;
      const h = container?.clientHeight || window.innerHeight;

      CAMPUS_STATIONS.forEach((s) => {
        projectToElement(pinRefs.current[s.id] ?? null, s.x, s.labelY, s.z, w, h);
      });

      projectToElement(
        youBadgeRef.current,
        youRig.group.position.x,
        youRig.group.position.y + 1.48,
        youRig.group.position.z,
        w,
        h,
      );
      projectToElement(
        scoutBubbleRef.current,
        scoutRig.group.position.x,
        scoutRig.group.position.y + 1.55,
        scoutRig.group.position.z,
        w,
        h,
      );
      projectToElement(
        sentinelBubbleRef.current,
        sentinelRig.group.position.x,
        sentinelRig.group.position.y + 1.55,
        sentinelRig.group.position.z,
        w,
        h,
      );
    }

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  function getPinBadge(id: StationId): string | null {
    if (id === 'targets') return `${spottedCount}/${MAX_SPOTTED_SLOTS}`;
    if (id === 'squad') return '2/8';
    if (id === 'comms') return `${commsCount}`;
    if (id === 'log') return `${logCount}`;
    return null;
  }

  return (
    <>
      <div ref={hostRef} className="campus-canvas-host" />

      <div className="campus-overlay-layer">
        {CAMPUS_STATIONS.map((station, idx) => {
          const isActive = selectedStation === station.id;
          const badge = getPinBadge(station.id);

          return (
            <button
              key={station.id}
              ref={(el) => {
                pinRefs.current[station.id] = el;
              }}
              type="button"
              className={`map-pin ${isActive ? 'map-pin--active' : ''} ${
                !station.live ? 'map-pin--locked' : ''
              }`}
              onClick={() => onSelectStation(station.id)}
            >
              <span className={`pin-dot ${station.live ? 'pin-dot--accent' : ''}`}>
                {station.live ? `0${idx + 1}` : <IconLock size={10} />}
              </span>
              <span>{station.label}</span>
              {badge && <span className="pin-meta tabular">{badge}</span>}
              {!station.live && <span className="pin-meta">v2</span>}
            </button>
          );
        })}

        <div ref={youBadgeRef} className="player-v-badge" aria-label="You (Vonmar)">
          V
        </div>

        <div ref={scoutBubbleRef} className="worker-bubble worker-bubble--scout">
          <span className="worker-bubble-speaker">Scout (Finder)</span>
          {bubbleText.scout}
        </div>

        <div ref={sentinelBubbleRef} className="worker-bubble">
          <span className="worker-bubble-speaker">Sentinel (Scorer)</span>
          {bubbleText.sentinel}
        </div>
      </div>
    </>
  );
}
