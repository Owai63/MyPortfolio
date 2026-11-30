/* ============================================================================
   CctvAnalytics — Robust Real-Time Violence Detection (chapter 05)
   ----------------------------------------------------------------------------
   The work was a clip classifier, not a detector: an R(2+1)D-18 network that
   takes sixteen frames at 112×112, sampled at stride 2, and scores the whole
   clip. Frames go into a rolling buffer, the score is smoothed over time, and
   an alert needs hysteresis to raise — all of it on the RTX 4050 laptop
   already on the bench, which runs the console for this chapter.

   So the scene is that pipeline, in order:

     · a CCTV bullet camera on a bench test stand, looking out into the room,
       its field of view drawn faintly
     · the buffer itself, as sixteen square frames riding from the camera to
       the laptop: a new frame joins at the camera end, the oldest leaves at
       the laptop end, and every few frames the whole clip is handed over —
       the hop — and lights as it goes
     · the laptop screen (screens/programs.ts, `vision`) with the raw and
       smoothed scores against the 0.285 threshold

   What it deliberately does not show: people being identified, boxes round
   individuals, or anything that depicts violence. The frames hold two
   neutral standing shapes in an empty room, because the model is shown
   queueing frames, not reporting an incident.
   ========================================================================== */

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Shell, Wire, Led } from '../parts/primitives';
import { deviceMaterials } from '../materials';
import { clipFrameTexture } from '../textures';
import { useAssembly, type PartSpec } from '../assembly';
import { sceneState } from '../../sceneState';
import { LAPTOP, laptopScreenPose } from '../layout';
import { POWER_GATE, POWER_RATE } from './power';

/* --- geometry, metres ---------------------------------------------------- */

const POST_H = 0.27;
/** Where the camera hangs, and which way it looks: out to the front-right. */
const HEAD_AT = new THREE.Vector3(0, POST_H + 0.012, 0.05);
const HEAD_YAW = 0.95;
const HEAD_PITCH = 0.3;
const BODY_LEN = 0.14;
const BODY_R = 0.03;

/** The clip. */
const FRAMES = 16;
const CARD = 0.034;
/** One buffered frame per this many seconds — slowed right down to be read. */
const STEP = 0.42;
/** The window hops on every fourth frame. */
const HOP_EVERY = 4;
const HOP_FLASH = 0.5;

/* --- parts, in bind order -------------------------------------------------- */

const PARTS: PartSpec[] = [
  /* 0 camera head */ { pos: [0, 0, 0], out: [0.02, 0.1, 0.07], delay: 0 },
  /* 1 mount arm   */ { pos: [0, 0, 0], out: [0, 0.05, 0.03], delay: 0.25 },
  /* 2 post + base */ { pos: [0, 0, 0], out: [0, -0.04, 0], delay: 0.5 },
  /* 3 cable       */ { pos: [0, 0, 0], out: [-0.04, -0.02, 0], delay: 0.7 },
];

/* reused every frame */
const M = new THREE.Matrix4();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const Q = new THREE.Quaternion();
const QW = new THREE.Quaternion();
const C = new THREE.Color();
const START = new THREE.Vector3();
const END = new THREE.Vector3();
const MID = new THREE.Vector3();
const TARGET = new THREE.Vector3();
/* The buffer runs along the top of the laptop's lid, from the camera end to
   the far corner, where the oldest frame drops out of it — over the screen,
   never across it: the screen is what the reader is there to read. */
const LAPTOP_CENTER = laptopScreenPose().center;
const LAPTOP_ENTRY = (() => {
  const center = LAPTOP_CENTER;
  const right = new THREE.Vector3(Math.cos(LAPTOP.yaw), 0, -Math.sin(LAPTOP.yaw));
  return center.clone().addScaledVector(right, -0.1).add(new THREE.Vector3(0, 0.15, -0.04));
})();
/** Where the clip ends when there is no laptop — on the case-study turntable. */
const SOLO_END = new THREE.Vector3(-0.3, 0.2, 0.02);

function bezier(a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, u: number, out: THREE.Vector3) {
  const v = 1 - u;
  return out.set(
    v * v * a.x + 2 * v * u * c.x + u * u * b.x,
    v * v * a.y + 2 * v * u * c.y + u * u * b.y,
    v * v * a.z + 2 * v * u * c.z + u * u * b.z,
  );
}

const smooth = (x: number) => {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/** Field-of-view wireframe: apex at the lens, a rectangle further out. */
function frustumGeometry() {
  const far = 0.5;
  const hw = Math.tan(0.36) * far;
  const hh = Math.tan(0.22) * far;
  const apex: [number, number, number] = [0, 0, BODY_LEN / 2 + 0.01];
  const c: [number, number, number][] = [
    [-hw, -hh, far],
    [hw, -hh, far],
    [hw, hh, far],
    [-hw, hh, far],
  ];
  const v: number[] = [];
  for (let i = 0; i < 4; i++) {
    v.push(...apex, ...c[i]);
    v.push(...c[i], ...c[(i + 1) % 4]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  return g;
}

export function CctvAnalytics({
  activeRef,
  detail = 'high',
}: {
  activeRef: React.MutableRefObject<number>;
  detail?: 'high' | 'low';
}) {
  const mats = useMemo(() => deviceMaterials(), []);
  const { bind, live } = useAssembly(PARTS, activeRef);

  const power = useRef(0);
  const started = useRef(-1);
  const recLed = useRef(0);

  const look = useMemo(
    () => ({
      housing: new THREE.MeshStandardMaterial({ color: '#d9dde1', roughness: 0.38, metalness: 0.15 }),
      shield: new THREE.MeshStandardMaterial({ color: '#c9ced3', roughness: 0.42, metalness: 0.2 }),
      bezel: new THREE.MeshStandardMaterial({ color: '#16181c', roughness: 0.3, metalness: 0.3 }),
      lens: new THREE.MeshPhysicalMaterial({
        color: '#05070a',
        roughness: 0.06,
        metalness: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
      }),
      ir: new THREE.MeshStandardMaterial({
        color: '#1a0606',
        emissive: new THREE.Color('#ff3b30'),
        emissiveIntensity: 0.1,
        toneMapped: false,
        roughness: 0.3,
      }),
      card: new THREE.MeshBasicMaterial({
        map: clipFrameTexture(),
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
      packet: new THREE.MeshBasicMaterial({ color: '#ffc07a', toneMapped: false }),
      fov: new THREE.LineBasicMaterial({
        color: '#f6a250',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    }),
    [],
  );
  const geo = useMemo(
    () => ({
      card: new THREE.PlaneGeometry(CARD, CARD),
      frustum: frustumGeometry(),
    }),
    [],
  );

  useLayoutEffect(
    () => () => {
      Object.values(look).forEach((m) => m.dispose());
      Object.values(geo).forEach((g) => g.dispose());
    },
    [look, geo],
  );

  const root = useRef<THREE.Group>(null);
  const overlay = useRef<THREE.Group>(null);
  const cards = useRef<THREE.InstancedMesh>(null);
  const packet = useRef<THREE.Mesh>(null);

  useLayoutEffect(() => {
    const m = cards.current;
    if (!m) return;
    for (let i = 0; i <= FRAMES; i++) m.setColorAt(i, C.setRGB(0.7, 0.7, 0.7));
  }, []);

  useFrame((state, delta) => {
    const d = Math.min(delta, 1 / 30);
    const want = sceneState.inspect ? 1 : live.current > POWER_GATE ? sceneState.power : 0;
    power.current = THREE.MathUtils.damp(power.current, want, POWER_RATE, d);
    const pw = power.current;
    const now = state.clock.elapsedTime;

    if (pw > 0.5 && started.current < 0) started.current = now;
    if (pw < 0.05) started.current = -1;
    const running = started.current >= 0;
    const t = running ? now - started.current : 0;

    recLed.current = pw;
    look.ir.emissiveIntensity = 0.1 + pw * 0.9;

    const show = pw > 0.6 && live.current > 0.95 && sceneState.explode < 0.12;
    if (overlay.current) overlay.current.visible = show;
    look.fov.opacity = pw * 0.22;
    if (!show || !root.current) return;

    /* --- the buffer ----------------------------------------------------- */
    // the clip arcs from just behind the camera, up and over, into the laptop
    const bench = sceneState.stage === 'bench';
    START.set(HEAD_AT.x - 0.05, HEAD_AT.y + 0.05, HEAD_AT.z - 0.04);
    if (bench) root.current.worldToLocal(END.copy(LAPTOP_ENTRY));
    else END.copy(SOLO_END);
    MID.addVectors(START, END).multiplyScalar(0.5);
    MID.y = Math.max(START.y, END.y) + 0.05;

    // every card turns to face whoever is looking, so the frames stay frames
    root.current.getWorldQuaternion(QW);
    Q.copy(QW).invert().multiply(state.camera.quaternion);

    const steps = t / STEP;
    const whole = Math.floor(steps);
    const f = smooth((steps - whole) / 0.45);
    const sinceHop = ((whole % HOP_EVERY) + (steps - whole)) * STEP;
    const flashing = whole >= FRAMES && sinceHop < HOP_FLASH;

    const m = cards.current;
    if (m) {
      // slot 0 is the newest frame at the camera end; slot FRAMES is leaving
      for (let i = 0; i <= FRAMES; i++) {
        const slot = i + f;
        const frameNo = whole - i;
        let scale = 1;
        if (frameNo < 0) scale = 0; // not captured yet
        else if (i === 0) scale = f; // joining
        else if (i === FRAMES) scale = 1 - f; // leaving, into the laptop
        bezier(START, MID, END, Math.min(1, (slot + 0.5) / (FRAMES + 1)), P);
        M.compose(P, Q, S.setScalar(Math.max(scale, 0.0001)));
        m.setMatrixAt(i, M);

        // the newest frame is the brightest; the rest sit back
        const base = i === 0 ? 1.1 : 0.64;
        let r = base;
        let g = base * 1.03;
        let b = base * 1.08;
        if (flashing) {
          // the hop: the clip lights from the camera end through to the GPU
          const wave = smooth(1 - Math.abs(sinceHop / HOP_FLASH - i / FRAMES) * 3);
          r += wave * 1.0;
          g += wave * 0.55;
          b += wave * 0.05;
        }
        m.setColorAt(i, C.setRGB(r * pw, g * pw, b * pw));
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }

    // ...and the hopped clip drops from the end of the buffer into the GPU
    const dot = packet.current;
    if (dot) {
      const u = (sinceHop - HOP_FLASH * 0.6) / 0.5;
      dot.visible = bench && whole >= FRAMES && u > 0 && u < 1;
      if (dot.visible) {
        root.current.worldToLocal(TARGET.copy(LAPTOP_CENTER));
        dot.position.copy(END).lerp(TARGET, smooth(u));
      }
    }
  });

  return (
    <group ref={root}>
      {/* ---- 0: the camera ------------------------------------------------ */}
      <group ref={bind(0)}>
        <group position={HEAD_AT.toArray()} rotation={[0, HEAD_YAW, 0]}>
          <group rotation={[HEAD_PITCH, 0, 0]}>
            {/* housing, lying along +z */}
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow material={look.housing}>
              <cylinderGeometry args={[BODY_R, BODY_R * 0.92, BODY_LEN, 28]} />
            </mesh>
            {/* rear cap */}
            <mesh position={[0, 0, -BODY_LEN / 2 - 0.004]} rotation={[Math.PI / 2, 0, 0]} material={look.bezel}>
              <cylinderGeometry args={[BODY_R * 0.9, BODY_R * 0.9, 0.008, 24]} />
            </mesh>
            {/* sun shield, overhanging the glass */}
            <Shell
              size={[BODY_R * 2.5, 0.004, BODY_LEN + 0.05]}
              radius={0.0018}
              material={look.shield}
              position={[0, BODY_R + 0.006, 0.018]}
            />
            {/* front bezel, glass and lens */}
            <mesh position={[0, 0, BODY_LEN / 2 + 0.003]} rotation={[Math.PI / 2, 0, 0]} material={look.bezel}>
              <cylinderGeometry args={[BODY_R * 1.02, BODY_R * 1.02, 0.008, 28]} />
            </mesh>
            <mesh position={[0, 0, BODY_LEN / 2 + 0.0075]} material={look.lens}>
              <circleGeometry args={[BODY_R * 0.86, 28]} />
            </mesh>
            <mesh position={[0, 0.004, BODY_LEN / 2 + 0.0085]} material={look.bezel}>
              <circleGeometry args={[BODY_R * 0.34, 20]} />
            </mesh>
            {/* IR illuminator ring */}
            {detail === 'high' &&
              Array.from({ length: 6 }, (_, k) => {
                const a = (k / 6) * Math.PI * 2 + 0.26;
                return (
                  <mesh
                    key={k}
                    position={[Math.cos(a) * BODY_R * 0.62, Math.sin(a) * BODY_R * 0.62 + 0.002, BODY_LEN / 2 + 0.008]}
                    material={look.ir}
                  >
                    <sphereGeometry args={[0.0028, 8, 6]} />
                  </mesh>
                );
              })}
            <Led
              color="#ff3b30"
              radius={0.0016}
              position={[BODY_R * 0.7, -BODY_R * 0.55, BODY_LEN / 2 + 0.0085]}
              pattern="solid"
              powerRef={recLed}
              glow={false}
            />
          </group>
        </group>
      </group>

      {/* ---- 1: mount arm and ball joint ---------------------------------- */}
      <group ref={bind(1)}>
        <mesh position={[0, POST_H - 0.02, 0.008]} castShadow material={look.housing}>
          <boxGeometry args={[0.05, 0.05, 0.008]} />
        </mesh>
        <mesh position={[0, POST_H - 0.012, 0.03]} rotation={[Math.PI / 2 - 0.4, 0, 0]} castShadow material={look.housing}>
          <cylinderGeometry args={[0.008, 0.01, 0.045, 14]} />
        </mesh>
        <mesh position={[0, HEAD_AT.y - BODY_R - 0.004, HEAD_AT.z - 0.006]} material={mats.steel}>
          <sphereGeometry args={[0.009, 14, 10]} />
        </mesh>
      </group>

      {/* ---- 2: test-stand post on a weighted foot ------------------------ */}
      <group ref={bind(2)}>
        <mesh position={[0, 0.006, -0.005]} castShadow receiveShadow material={mats.motorCan}>
          <boxGeometry args={[0.13, 0.012, 0.11]} />
        </mesh>
        <mesh position={[0, POST_H / 2, 0]} castShadow material={mats.metal}>
          <boxGeometry args={[0.02, POST_H, 0.02]} />
        </mesh>
        {/* the extrusion's slot, so it reads as profile rather than a stick */}
        <mesh position={[0, POST_H / 2, 0.0102]} material={mats.darkPlastic}>
          <boxGeometry args={[0.005, POST_H - 0.01, 0.001]} />
        </mesh>
      </group>

      {/* ---- 3: the camera's cable, down the post and off to the laptop --- */}
      <group ref={bind(3)}>
        <Wire
          points={[
            [0, HEAD_AT.y - 0.02, -0.02],
            [-0.004, POST_H * 0.6, -0.014],
            [-0.006, POST_H * 0.2, -0.014],
            [-0.02, 0.014, -0.03],
            [-0.12, 0.004, 0.0],
            [-0.26, 0.004, 0.08],
          ]}
          radius={0.0024}
          color="#101114"
          segments={30}
        />
      </group>

      {/* ---- overlays: the buffer and the field of view -------------------- */}
      <group ref={overlay} visible={false}>
        <instancedMesh ref={cards} args={[geo.card, look.card, FRAMES + 1]} frustumCulled={false} />
        <mesh ref={packet} material={look.packet} visible={false}>
          <sphereGeometry args={[0.0045, 10, 8]} />
        </mesh>
        <group position={HEAD_AT.toArray()} rotation={[0, HEAD_YAW, 0]}>
          <group rotation={[HEAD_PITCH, 0, 0]}>
            <lineSegments geometry={geo.frustum} material={look.fov} />
          </group>
        </group>
      </group>
    </group>
  );
}
