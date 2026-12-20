import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LineLoop,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  RingGeometry,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  type Material,
} from 'three';

export type StageMode = 'model' | 'camera';

export function preferredStage(cameraLive: boolean, offline: boolean): StageMode {
  if (offline || !cameraLive) return 'model';
  return 'camera';
}

export function clearanceColor(cm: number, has: boolean): number {
  if (!has || !Number.isFinite(cm)) return 0x3a3a3c;
  if (cm < 50) return 0xff453a;
  if (cm <= 100) return 0xff9f0a;
  return 0x30d158;
}

/** Radians per second around the axle. Motor values are either -1..1 or a percent. */
export function motorOmega(value: number, speedLimit: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(speedLimit)) return 0;
  const normalized = Math.abs(value) > 1.5 ? value / 100 : value;
  const clamped = Math.max(-1, Math.min(1, normalized));
  return clamped * (Math.max(0, Math.min(100, speedLimit)) / 100) * 7.5;
}

/** IMU angles arrive in degrees. Clamp so a glitch cannot flip the rover. */
export function tiltRadians(degrees: number): number {
  if (!Number.isFinite(degrees)) return 0;
  const rad = (degrees * Math.PI) / 180;
  return Math.max(-0.28, Math.min(0.28, rad));
}

export function countTriangles(root: Object3D): number {
  let total = 0;
  root.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry;
    const index = geo.getIndex();
    if (index) total += index.count / 3;
    else total += geo.getAttribute('position').count / 3;
  });
  return total;
}

const bucket: { geos: BufferGeometry[]; mats: Material[] } = { geos: [], mats: [] };

export type RoverRig = {
  root: Group;
  body: Group;
  wheels: { left: Object3D[]; right: Object3D[] };
  arcs: Record<'front' | 'rear' | 'left' | 'right', Mesh>;
  dispose: () => void;
};

function keepGeo(geo: BufferGeometry) {
  bucket.geos.push(geo);
  return geo;
}

function keepMat<T extends Material>(mat: T) {
  bucket.mats.push(mat);
  return mat;
}

function plastic(color: number, roughness: number, metalness = 0) {
  return keepMat(new MeshStandardMaterial({ color, roughness, metalness }));
}

function plate(width: number, depth: number, thickness: number, radius: number) {
  const shape = new Shape();
  const w = width / 2;
  const d = depth / 2;
  const r = Math.min(radius, w * 0.45, d * 0.45);
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.quadraticCurveTo(w, -d, w, -d + r);
  shape.lineTo(w, d - r);
  shape.quadraticCurveTo(w, d, w - r, d);
  shape.lineTo(-w + r, d);
  shape.quadraticCurveTo(-w, d, -w, d - r);
  shape.lineTo(-w, -d + r);
  shape.quadraticCurveTo(-w, -d, -w + r, -d);
  const geo = new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 5 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -thickness / 2, 0);
  return keepGeo(geo);
}

function mesh(geo: BufferGeometry, mat: Material, parent: Object3D, x = 0, y = 0, z = 0) {
  const item = new Mesh(geo, mat);
  item.position.set(x, y, z);
  parent.add(item);
  return item;
}

function buildRim() {
  const ring = keepGeo(new TorusGeometry(0.19, 0.018, 6, 18));
  const barrel = keepGeo(new CylinderGeometry(0.16, 0.16, 0.02, 12));
  const hub = keepGeo(new CylinderGeometry(0.04, 0.04, 0.03, 8));
  const spoke = keepGeo(new BoxGeometry(0.04, 0.03, 0.16));
  const spokes: BufferGeometry[] = [];
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const copy = spoke.clone();
    copy.rotateY(Math.PI / 2 - angle);
    copy.translate(Math.cos(angle) * 0.1, 0, Math.sin(angle) * 0.1);
    spokes.push(copy);
  }
  return { ring, barrel, hub, spokes };
}

function buildWheel(side: 'left' | 'right', materials: ReturnType<typeof makeMaterials>) {
  const anchor = new Group();
  anchor.rotation.z = side === 'right' ? -Math.PI / 2 : Math.PI / 2;
  const spin = new Group();
  anchor.add(spin);
  mesh(keepGeo(new CylinderGeometry(0.33, 0.33, 0.16, 18)), materials.tireFlat, spin);
  const rim = buildRim();
  const face = 0.1;
  mesh(rim.barrel, materials.tire, spin, 0, face - 0.012, 0);
  for (const spoke of rim.spokes) mesh(keepGeo(spoke), materials.rim, spin, 0, face, 0);
  const lip = mesh(rim.ring, materials.rim, spin, 0, face + 0.012, 0);
  lip.rotation.x = Math.PI / 2;
  mesh(rim.hub, materials.hub, spin, 0, face + 0.02, 0);
  return anchor;
}

function makeMaterials() {
  const tireFlat = plastic(0x1b1d20, 0.94);
  tireFlat.flatShading = true;
  return {
    chassis: plastic(0x5c6168, 0.82, 0.04),
    tire: plastic(0x1b1d20, 0.94),
    tireFlat,
    rim: plastic(0xfacc15, 0.38, 0.22),
    hub: plastic(0x2a2d31, 0.5, 0.4),
    brass: plastic(0xc49a45, 0.34, 0.72),
    screw: plastic(0x14161a, 0.45, 0.55),
    silver: plastic(0xc5ccd3, 0.28, 0.82),
    mesh: plastic(0x1a1c20, 0.7, 0.1),
    pi: plastic(0x181a1e, 0.62, 0.18),
    board: plastic(0xf4f1ea, 0.7),
    driver: plastic(0x121417, 0.55, 0.25),
    blue: plastic(0x2563eb, 0.42, 0.12),
    pcb: plastic(0x15803d, 0.52),
    ribbon: plastic(0xea580c, 0.55),
    glass: plastic(0x9bb7c9, 0.08, 0.15),
    motor: plastic(0xeab308, 0.5, 0.08),
    wireRed: plastic(0xc2413a, 0.6),
    wireGrey: plastic(0x8b919a, 0.6),
  };
}

function sonarPair(parent: Object3D, z: number, y: number, silver: Material, dark: Material, flip: number) {
  const xs = [-0.38, -0.24, 0.24, 0.38];
  const can = keepGeo(new CylinderGeometry(0.055, 0.055, 0.06, 12));
  const eye = keepGeo(new CylinderGeometry(0.034, 0.034, 0.016, 10));
  for (const x of xs) {
    const body = mesh(can, silver, parent, x, y, z);
    body.rotation.x = Math.PI / 2;
    const cap = mesh(eye, dark, parent, x, y, z + flip * 0.028);
    cap.rotation.x = Math.PI / 2;
  }
}

function wire(parent: Object3D, points: Vector3[], mat: Material) {
  const curve = new CatmullRomCurve3(points);
  const geo = keepGeo(new TubeGeometry(curve, 7, 0.012, 4, false));
  mesh(geo, mat, parent);
}

export function buildRover(): RoverRig {
  const mine = { geos: [] as BufferGeometry[], mats: [] as Material[] };
  bucket.geos = mine.geos;
  bucket.mats = mine.mats;
  const materials = makeMaterials();
  const root = new Group();
  const body = new Group();
  root.add(body);

  const deck = materials.chassis;
  mesh(plate(1.38, 2.05, 0.07, 0.12), deck, body, 0, 0.44, 0);
  mesh(plate(1.28, 1.92, 0.055, 0.1), deck, body, 0, 0.74, 0);
  mesh(plate(1.55, 2.12, 0.05, 0.14), deck, body, 0, 1.02, 0);

  const pillar = keepGeo(new BoxGeometry(0.06, 0.24, 0.06));
  const standoff = keepGeo(new CylinderGeometry(0.028, 0.028, 0.22, 6));
  const screw = keepGeo(new CylinderGeometry(0.02, 0.02, 0.018, 6));
  const corners: [number, number][] = [
    [-0.52, -0.78],
    [0.52, -0.78],
    [-0.52, 0.78],
    [0.52, 0.78],
  ];
  for (const [x, z] of corners) {
    mesh(pillar, deck, body, x, 0.6, z);
    mesh(standoff, materials.brass, body, x, 0.88, z);
    mesh(screw, materials.screw, body, x, 1.055, z);
  }

  const skirt = keepGeo(new BoxGeometry(1.22, 0.2, 0.05));
  mesh(skirt, deck, body, 0, 0.4, 1.08);
  mesh(skirt, deck, body, 0, 0.4, -1.08);
  sonarPair(body, 1.16, 0.4, materials.silver, materials.mesh, 1);
  sonarPair(body, -1.16, 0.4, materials.silver, materials.mesh, -1);

  const pi = mesh(keepGeo(new BoxGeometry(0.72, 0.14, 0.48)), materials.pi, body, -0.12, 0.82, -0.18);
  mesh(keepGeo(new BoxGeometry(0.05, 0.025, 0.09)), materials.screw, pi, 0.37, 0.02, 0.08);
  mesh(keepGeo(new BoxGeometry(0.04, 0.03, 0.14)), materials.screw, pi, 0.37, -0.02, -0.08);
  mesh(plate(0.42, 0.62, 0.035, 0.04), materials.board, body, 0.38, 0.79, 0.22);

  const driver = mesh(keepGeo(new BoxGeometry(0.34, 0.06, 0.24)), materials.driver, body, 0.28, 0.51, -0.35);
  const fin = keepGeo(new BoxGeometry(0.012, 0.05, 0.2));
  for (let i = 0; i < 4; i += 1) mesh(fin, materials.screw, driver, -0.1 + i * 0.06, 0.05, 0);

  const toggle = mesh(keepGeo(new CylinderGeometry(0.03, 0.03, 0.05, 8)), materials.ribbon, body, 0.66, 0.78, 0.15);
  toggle.rotation.z = Math.PI / 2;
  mesh(keepGeo(new BoxGeometry(0.012, 0.05, 0.02)), materials.screw, body, 0.7, 0.8, 0.15);

  wire(body, [new Vector3(-0.05, 0.9, -0.05), new Vector3(0.15, 0.95, 0.15), new Vector3(0.35, 0.86, 0.3)], materials.ribbon);
  wire(body, [new Vector3(0.2, 0.56, -0.3), new Vector3(0.45, 0.5, -0.55), new Vector3(0.7, 0.4, -0.75)], materials.wireRed);
  wire(body, [new Vector3(-0.2, 0.56, 0.2), new Vector3(-0.45, 0.48, 0.5), new Vector3(-0.7, 0.38, 0.75)], materials.wireGrey);

  const motorGeo = keepGeo(new BoxGeometry(0.16, 0.1, 0.22));
  const axle = keepGeo(new CylinderGeometry(0.025, 0.025, 0.18, 6));
  const wheels = { left: [] as Object3D[], right: [] as Object3D[] };
  const posts: [number, number, 'left' | 'right'][] = [
    [-0.78, 0.72, 'left'],
    [-0.78, -0.72, 'left'],
    [0.78, 0.72, 'right'],
    [0.78, -0.72, 'right'],
  ];
  for (const [x, z, side] of posts) {
    const wheel = buildWheel(side, materials);
    wheel.position.set(x, 0.33, z);
    body.add(wheel);
    wheels[side].push(wheel.children[0] as Object3D);
    const inward = side === 'right' ? -1 : 1;
    mesh(motorGeo, materials.motor, body, x + inward * 0.2, 0.36, z);
    const shaft = mesh(axle, materials.hub, body, x + inward * 0.1, 0.33, z);
    shaft.rotation.z = Math.PI / 2;
  }

  const gimbal = new Group();
  gimbal.position.set(0, 1.05, 0.08);
  body.add(gimbal);
  mesh(keepGeo(new CylinderGeometry(0.09, 0.1, 0.04, 12)), deck, gimbal, 0, 0.02, 0);
  mesh(keepGeo(new BoxGeometry(0.16, 0.1, 0.12)), materials.blue, gimbal, 0, 0.1, 0);
  const bracket = mesh(keepGeo(new BoxGeometry(0.14, 0.16, 0.04)), deck, gimbal, 0, 0.22, 0.02);
  mesh(keepGeo(new BoxGeometry(0.12, 0.08, 0.1)), materials.blue, bracket, 0, 0.02, 0.05);
  const pcb = mesh(keepGeo(new BoxGeometry(0.16, 0.1, 0.015)), materials.pcb, gimbal, 0, 0.36, 0.08);
  pcb.rotation.x = -0.45;
  const lens = mesh(keepGeo(new CylinderGeometry(0.028, 0.032, 0.03, 10)), materials.screw, pcb, 0, 0, 0.02);
  lens.rotation.x = Math.PI / 2;
  const glass = mesh(keepGeo(new CylinderGeometry(0.014, 0.014, 0.01, 8)), materials.glass, lens, 0, 0.016, 0);
  glass.rotation.x = 0;
  wire(
    gimbal,
    [new Vector3(0, 0.32, -0.02), new Vector3(0.02, 0.2, -0.12), new Vector3(0, 0.02, -0.06)],
    materials.ribbon,
  );
  mesh(keepGeo(new BoxGeometry(0.04, 0.012, 0.08)), materials.screw, body, 0, 1.05, -0.02);

  const shadow = mesh(keepGeo(new CircleGeometry(1.05, 28)), keepMat(new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })), root);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  const haze = mesh(keepGeo(new CircleGeometry(1.55, 28)), keepMat(new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.16, depthWrite: false })), root);
  haze.rotation.x = -Math.PI / 2;
  haze.position.y = 0.008;

  const floor = mesh(keepGeo(new CircleGeometry(2.35, 40)), keepMat(new MeshBasicMaterial({ color: 0x10151c })), root);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;

  const ringMat = keepMat(new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.14 }));
  for (const radius of [1.15, 1.7, 2.2]) {
    const pts: Vector3[] = [];
    for (let i = 0; i < 64; i += 1) {
      const a = (i / 64) * Math.PI * 2;
      pts.push(new Vector3(Math.cos(a) * radius, 0.02, Math.sin(a) * radius));
    }
    const line = new LineLoop(keepGeo(new BufferGeometry().setFromPoints(pts)), ringMat);
    root.add(line);
  }

  const arcGeo = (theta: number) => keepGeo(new RingGeometry(1.42, 1.52, 18, 1, theta, Math.PI / 3.2));
  const arcMat = () => keepMat(new MeshBasicMaterial({ color: 0x3a3a3c, transparent: true, opacity: 0.9, side: DoubleSide }));
  const placeArc = (theta: number) => {
    const arc = mesh(arcGeo(theta), arcMat(), root);
    arc.rotation.x = -Math.PI / 2;
    arc.position.y = 0.03;
    return arc;
  };
  const arcs = {
    right: placeArc(-Math.PI / 6.4),
    front: placeArc(-Math.PI / 2 - Math.PI / 6.4),
    left: placeArc(Math.PI - Math.PI / 6.4),
    rear: placeArc(Math.PI / 2 - Math.PI / 6.4),
  };

  return {
    root,
    body,
    wheels,
    arcs,
    dispose: () => {
      root.removeFromParent();
      for (const geo of mine.geos) geo.dispose();
      for (const mat of mine.mats) mat.dispose();
      mine.geos.length = 0;
      mine.mats.length = 0;
    },
  };
}
