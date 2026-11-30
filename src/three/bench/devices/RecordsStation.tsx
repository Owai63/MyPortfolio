/* ============================================================================
   RecordsStation — Unified Device Lifecycle Database (chapter 04)
   ----------------------------------------------------------------------------
   The subject is a production MySQL database: one record per device, holding
   its SIM and IMEI, the customer it is assigned to, whether it is installed,
   its configuration state and its service history. A database has no shape,
   so the scene shows the moment the record matters — a unit on the bench
   being identified and its record coming up:

     · a tracker on a scan pad, wearing the same label as the chapter-01 unit
     · the SIM carrier card that goes with it, chip still in the frame
     · a handheld scanner in its stand, reading the label
     · a small server with drive-activity LEDs: where the records live
     · an operations display, where the record itself comes up
       (screens/programs.ts, `lifecycle`) once the read has gone scanner →
       server → screen

   A full cycle is one lookup. The display is drawn from this component's own
   clock rather than the shared screen hook, so the record lands on screen at
   the moment the read does — not a second either side of it.
   ========================================================================== */

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Shell, Wire, Led } from '../parts/primitives';
import { deviceMaterials, screenMaterial } from '../materials';
import { labelTexture } from '../textures';
import { useAssembly, type PartSpec } from '../assembly';
import { sceneState } from '../../sceneState';
import { lifecycleProgram } from '../screens/programs';
import { POWER_GATE, POWER_RATE } from './power';
import { LABEL } from './TrackerDevice';

/* --- geometry, metres ---------------------------------------------------- */

const UNIT = { x: -0.01, z: 0.055, w: 0.086, h: 0.016, d: 0.062 };
const SERVER = { x: 0.165, z: -0.07, w: 0.1, h: 0.165, d: 0.19 };
/** The operations display: a 16:10 panel on a desk stand, turned to the room. */
const DISPLAY = { x: -0.165, z: -0.115, yaw: 0.22, w: 0.22, h: 0.1375, y: 0.128, tilt: -0.1 };
const DISPLAY_AT = new THREE.Vector3(DISPLAY.x, DISPLAY.y, DISPLAY.z + 0.01);
const SCREEN_PX = [1024, 640] as const;
const REDRAW = 0.1;
const SERVER_FRONT = SERVER.z + SERVER.d / 2;

/** The scanner points down the line from its window to the label. */
const LABEL_AT = new THREE.Vector3(UNIT.x, UNIT.h + 0.0006, UNIT.z);
const GUN_PITCH = 0.95;
const GUN_DIR = new THREE.Vector3(0, -Math.sin(GUN_PITCH), Math.cos(GUN_PITCH));
const WINDOW_AT = LABEL_AT.clone().addScaledVector(GUN_DIR, -0.12);
const GUN_AT = WINDOW_AT.clone().addScaledVector(GUN_DIR, -0.036);
const POST = { x: UNIT.x, z: -0.11, h: 0.098 };

/** One lookup per cycle — keep in step with LIFECYCLE_CYCLE in programs.ts. */
export const RECORD_CYCLE = 6;
const SCAN_FROM = 0.5;
const SCAN_TO = 1.5;
const TO_SERVER = [1.55, 2.15] as const;
const QUERY = [2.15, 2.9] as const;
const TO_SCREEN = [2.8, 3.5] as const;

/* --- parts, in bind order -------------------------------------------------- */

const PARTS: PartSpec[] = [
  /* 0 scanner + stand */ { pos: [0, 0, 0], out: [-0.05, 0.11, -0.03], delay: 0 },
  /* 1 tracker unit    */ { pos: [0, 0, 0], out: [0, 0.05, 0.05], delay: 0.2 },
  /* 2 SIM carrier     */ { pos: [0, 0, 0], out: [-0.07, 0.03, 0.06], delay: 0.3 },
  /* 3 server          */ { pos: [0, 0, 0], out: [0.09, 0.02, -0.05], delay: 0.45 },
  /* 4 pad + cables    */ { pos: [0, 0, 0], out: [0, -0.04, 0], delay: 0.7 },
  /* 5 display         */ { pos: [0, 0, 0], out: [-0.07, 0.07, -0.05], delay: 0.35 },
];

const smooth = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function bezier(a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, u: number, out: THREE.Vector3) {
  const v = 1 - u;
  return out.set(
    v * v * a.x + 2 * v * u * c.x + u * u * b.x,
    v * v * a.y + 2 * v * u * c.y + u * u * b.y,
    v * v * a.z + 2 * v * u * c.z + u * u * b.z,
  );
}

/* reused every frame */
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const CTRL = new THREE.Vector3();

/** The fan of light from the scanner window onto the label. */
function fanGeometry() {
  const g = new THREE.BufferGeometry();
  const half = 0.036;
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [
        WINDOW_AT.x - 0.012, WINDOW_AT.y, WINDOW_AT.z,
        WINDOW_AT.x + 0.012, WINDOW_AT.y, WINDOW_AT.z,
        LABEL_AT.x + half, LABEL_AT.y, LABEL_AT.z,
        WINDOW_AT.x - 0.012, WINDOW_AT.y, WINDOW_AT.z,
        LABEL_AT.x + half, LABEL_AT.y, LABEL_AT.z,
        LABEL_AT.x - half, LABEL_AT.y, LABEL_AT.z,
      ],
      3,
    ),
  );
  return g;
}

export function RecordsStation({
  activeRef,
  detail = 'high',
}: {
  activeRef: React.MutableRefObject<number>;
  detail?: 'high' | 'low';
}) {
  const mats = useMemo(() => deviceMaterials(), []);
  const labelMap = useMemo(() => labelTexture(LABEL), []);
  const { bind, live } = useAssembly(PARTS, activeRef);

  const power = useRef(0);
  const started = useRef(-1);

  // per-LED drive levels, written below and read by each <Led>
  const scanLed = useRef(0);
  const powerLed = useRef(0);
  const driveA = useRef(0);
  const driveB = useRef(0);
  const netLed = useRef(0);

  const look = useMemo(
    () => ({
      label: new THREE.MeshStandardMaterial({ map: labelMap, roughness: 0.62, metalness: 0.02 }),
      scanner: new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.55, metalness: 0.08 }),
      grip: new THREE.MeshStandardMaterial({ color: '#c9772c', roughness: 0.7, metalness: 0.02 }),
      window: new THREE.MeshStandardMaterial({
        color: '#2a0404',
        emissive: new THREE.Color('#ff2a1c'),
        emissiveIntensity: 0.2,
        roughness: 0.15,
        toneMapped: false,
      }),
      chassis: new THREE.MeshStandardMaterial({ color: '#23272d', roughness: 0.42, metalness: 0.7 }),
      bezel: new THREE.MeshStandardMaterial({ color: '#0f1114', roughness: 0.5, metalness: 0.2 }),
      sled: new THREE.MeshStandardMaterial({ color: '#30353c', roughness: 0.48, metalness: 0.55 }),
      pad: new THREE.MeshStandardMaterial({ color: '#2c3540', roughness: 0.9, metalness: 0 }),
      card: new THREE.MeshStandardMaterial({ color: '#e4e7ea', roughness: 0.6 }),
      cut: new THREE.MeshStandardMaterial({ color: '#b9bec4', roughness: 0.7 }),
      chip: new THREE.MeshStandardMaterial({ color: '#c8a44e', roughness: 0.3, metalness: 1 }),
      fan: new THREE.MeshBasicMaterial({
        color: '#ff3b2a',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
      line: new THREE.MeshBasicMaterial({
        color: '#ff5040',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
      packet: new THREE.MeshBasicMaterial({ color: '#b9aaff', toneMapped: false }),
    }),
    [labelMap],
  );
  const fan = useMemo(() => fanGeometry(), []);

  /* The display's own surface. Drawn here, off the station's clock — see
     the note at the top. */
  const display = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = SCREEN_PX[0];
    canvas.height = SCREEN_PX[1];
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#070a0f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return { ctx, texture, material: screenMaterial(texture) };
  }, []);
  const lastDraw = useRef(-1);

  useLayoutEffect(
    () => () => {
      Object.values(look).forEach((m) => m.dispose());
      fan.dispose();
      display.texture.dispose();
      display.material.dispose();
    },
    [look, fan, display],
  );

  const root = useRef<THREE.Group>(null);
  const overlay = useRef<THREE.Group>(null);
  const scanLine = useRef<THREE.Mesh>(null);
  const packet = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const d = Math.min(delta, 1 / 30);
    const want = sceneState.inspect ? 1 : live.current > POWER_GATE ? sceneState.power : 0;
    power.current = THREE.MathUtils.damp(power.current, want, POWER_RATE, d);
    const pw = power.current;
    const now = state.clock.elapsedTime;

    if (pw > 0.5 && started.current < 0) started.current = now;
    if (pw < 0.05) started.current = -1;
    const running = started.current >= 0;
    const elapsed = running ? now - started.current : 0;
    const t = elapsed % RECORD_CYCLE;

    // the record view, at a console's ten frames a second
    if (running && now - lastDraw.current >= REDRAW) {
      lastDraw.current = now;
      lifecycleProgram.draw(display.ctx, elapsed, SCREEN_PX[0], SCREEN_PX[1]);
      display.texture.needsUpdate = true;
    }
    if (!running) lastDraw.current = -1;
    display.material.emissiveIntensity = 0.15 + pw * 1.0;

    // --- the read ---------------------------------------------------------
    const scanning = running && t > SCAN_FROM && t < SCAN_TO;
    const flicker = 0.75 + 0.25 * Math.sin(now * 60);
    const scanAmt = scanning ? smooth(SCAN_FROM, SCAN_FROM + 0.12, t) * (1 - smooth(SCAN_TO - 0.1, SCAN_TO, t)) : 0;
    look.fan.opacity = scanAmt * 0.16 * flicker;
    look.line.opacity = scanAmt * 0.95 * flicker;
    look.window.emissiveIntensity = 0.2 + scanAmt * 2.4;
    if (scanLine.current) {
      // the line walks across the code and back as the decoder hunts
      scanLine.current.position.z = LABEL_AT.z + Math.sin((t - SCAN_FROM) * 9) * 0.01;
    }

    // a good read: the scanner's LED flashes green
    scanLed.current = running && t > SCAN_TO && t < SCAN_TO + 0.45 ? pw : 0.04 * pw;

    // --- the server -------------------------------------------------------
    powerLed.current = pw;
    const querying = running && t > QUERY[0] && t < QUERY[1];
    const idleBlink = (k: number) => ((now * 0.7 + k) % 1 < 0.05 ? 1 : 0.06);
    const busy = (k: number) => ((now * 14 + k) % 1 < 0.5 ? 1 : 0.1);
    driveA.current = pw * (querying ? busy(0) : idleBlink(0.1));
    driveB.current = pw * (querying ? busy(0.37) : idleBlink(0.6));
    netLed.current =
      pw *
      (running && ((t > TO_SERVER[0] && t < TO_SERVER[1]) || (t > TO_SCREEN[0] && t < TO_SCREEN[1]))
        ? busy(0.2)
        : 0.35);

    // --- the overlay: where the read goes ---------------------------------
    const show = pw > 0.6 && live.current > 0.95 && sceneState.explode < 0.12;
    if (overlay.current) overlay.current.visible = show;
    const dot = packet.current;
    if (dot) {
      dot.visible = false;
      if (running && t > TO_SERVER[0] && t < TO_SERVER[1]) {
        const u = smooth(TO_SERVER[0], TO_SERVER[1], t);
        A.set(POST.x, POST.h + 0.01, POST.z);
        B.set(SERVER.x - SERVER.w / 2, 0.1, SERVER.z);
        CTRL.set((A.x + B.x) / 2, 0.17, (A.z + B.z) / 2 - 0.02);
        bezier(A, CTRL, B, u, dot.position);
        dot.visible = true;
      } else if (running && t > TO_SCREEN[0] && t < TO_SCREEN[1]) {
        // ...and back out to the display, where the record comes up
        const u = smooth(TO_SCREEN[0], TO_SCREEN[1], t);
        A.set(SERVER.x - 0.02, SERVER.h + 0.01, SERVER.z);
        CTRL.set((A.x + DISPLAY_AT.x) / 2, Math.max(A.y, DISPLAY_AT.y) + 0.1, (A.z + DISPLAY_AT.z) / 2);
        bezier(A, CTRL, DISPLAY_AT, u, dot.position);
        dot.visible = u < 0.94;
      }
    }
  });

  return (
    <group ref={root}>
      {/* ---- 0: handheld scanner, standing in its presentation stand ------- */}
      <group ref={bind(0)}>
        <mesh position={[POST.x, 0.005, POST.z]} castShadow receiveShadow material={look.scanner}>
          <cylinderGeometry args={[0.036, 0.04, 0.01, 24]} />
        </mesh>
        <mesh position={[POST.x, POST.h / 2, POST.z]} castShadow material={mats.metal}>
          <cylinderGeometry args={[0.0045, 0.0045, POST.h, 10]} />
        </mesh>
        <mesh position={[POST.x, POST.h, POST.z]} material={look.scanner}>
          <cylinderGeometry args={[0.014, 0.009, 0.018, 14]} />
        </mesh>
        <group position={GUN_AT.toArray()} rotation={[GUN_PITCH, 0, 0]}>
          {/* head */}
          <Shell size={[0.052, 0.036, 0.072]} radius={0.008} material={look.scanner} />
          {/* exit window, at the front of the head */}
          <mesh position={[0, -0.002, 0.0365]} material={look.window}>
            <planeGeometry args={[0.04, 0.022]} />
          </mesh>
          {/* handle, raked back into the stand */}
          <group position={[0, -0.042, -0.026]} rotation={[-0.32, 0, 0]}>
            <Shell size={[0.03, 0.074, 0.034]} radius={0.007} material={look.grip} />
          </group>
          {/* trigger */}
          <mesh position={[0, -0.024, 0.0]} rotation={[0.3, 0, 0]} material={look.scanner}>
            <boxGeometry args={[0.012, 0.016, 0.008]} />
          </mesh>
          <Led
            color="#58f28c"
            radius={0.0018}
            position={[0, 0.0185, -0.018]}
            pattern="solid"
            powerRef={scanLed}
            glow={false}
          />
        </group>
      </group>

      {/* ---- 1: the unit being identified --------------------------------- */}
      <group ref={bind(1)}>
        <Shell
          size={[UNIT.w, UNIT.h, UNIT.d]}
          radius={0.003}
          material={mats.abs}
          position={[UNIT.x, UNIT.h / 2, UNIT.z]}
        />
        <mesh position={[UNIT.x, UNIT.h + 0.0003, UNIT.z]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} material={look.label}>
          <planeGeometry args={[0.05, 0.075]} />
        </mesh>
      </group>

      {/* ---- 2: SIM carrier card, chip still in its punch-out -------------- */}
      <group ref={bind(2)} position={[-0.155, 0.0006, 0.105]} rotation={[0, 0.32, 0]}>
        <mesh castShadow receiveShadow material={look.card}>
          <boxGeometry args={[0.0856, 0.0008, 0.054]} />
        </mesh>
        <mesh position={[0.018, 0.00045, 0.004]} rotation={[-Math.PI / 2, 0, 0]} material={look.cut}>
          <planeGeometry args={[0.026, 0.016]} />
        </mesh>
        <mesh position={[0.016, 0.0006, 0.004]} rotation={[-Math.PI / 2, 0, 0]} material={look.chip}>
          <planeGeometry args={[0.012, 0.0095]} />
        </mesh>
      </group>

      {/* ---- 3: the server the records live on ---------------------------- */}
      <group ref={bind(3)}>
        <Shell
          size={[SERVER.w, SERVER.h, SERVER.d]}
          radius={0.004}
          material={look.chassis}
          position={[SERVER.x, SERVER.h / 2, SERVER.z]}
        />
        {/* front bezel */}
        <mesh position={[SERVER.x, SERVER.h / 2, SERVER_FRONT + 0.0006]} material={look.bezel}>
          <planeGeometry args={[SERVER.w - 0.012, SERVER.h - 0.012]} />
        </mesh>
        {/* two hot-swap drive sleds */}
        {[0.112, 0.08].map((y) => (
          <mesh key={y} position={[SERVER.x, y, SERVER_FRONT + 0.002]} material={look.sled}>
            <boxGeometry args={[SERVER.w - 0.022, 0.026, 0.004]} />
          </mesh>
        ))}
        {/* vent slots */}
        {detail === 'high' &&
          [0.022, 0.03, 0.038, 0.046].map((y) => (
            <mesh key={y} position={[SERVER.x, y, SERVER_FRONT + 0.0012]} material={mats.darkPlastic}>
              <boxGeometry args={[SERVER.w - 0.03, 0.0026, 0.001]} />
            </mesh>
          ))}
        <Led color="#58f28c" radius={0.0016} position={[SERVER.x + 0.034, 0.112, SERVER_FRONT + 0.0045]} pattern="solid" powerRef={driveA} glow={false} />
        <Led color="#58f28c" radius={0.0016} position={[SERVER.x + 0.034, 0.08, SERVER_FRONT + 0.0045]} pattern="solid" powerRef={driveB} glow={false} />
        <Led color="#7aa5ff" radius={0.0016} position={[SERVER.x - 0.03, 0.143, SERVER_FRONT + 0.0015]} pattern="solid" powerRef={powerLed} glow={false} />
        <Led color="#f6a250" radius={0.0014} position={[SERVER.x - 0.02, 0.143, SERVER_FRONT + 0.0015]} pattern="solid" powerRef={netLed} glow={false} />
      </group>

      {/* ---- 4: scan pad and cabling -------------------------------------- */}
      <group ref={bind(4)}>
        <mesh position={[UNIT.x, 0.0012, UNIT.z]} receiveShadow material={look.pad}>
          <boxGeometry args={[0.14, 0.0024, 0.11]} />
        </mesh>
        {/* the scanner's coiled cord, down off the stand to the server */}
        <Wire
          points={[
            [POST.x, 0.012, POST.z - 0.01],
            [POST.x + 0.04, 0.004, POST.z - 0.03],
            [0.02, 0.004, -0.15],
            [SERVER.x - SERVER.w / 2 - 0.01, 0.012, SERVER.z - 0.05],
            [SERVER.x - SERVER.w / 2, 0.03, SERVER.z - 0.04],
          ]}
          radius={0.0018}
          color="#121317"
          segments={24}
        />
        {/* network, out the back toward the monitors */}
        <Wire
          points={[
            [SERVER.x - 0.02, 0.03, SERVER.z - SERVER.d / 2],
            [SERVER.x - 0.03, 0.006, SERVER.z - SERVER.d / 2 - 0.05],
            [SERVER.x - 0.1, 0.004, SERVER.z - SERVER.d / 2 - 0.12],
            [SERVER.x - 0.22, 0.004, SERVER.z - SERVER.d / 2 - 0.16],
          ]}
          radius={0.0024}
          color="#2f5ea8"
          segments={20}
        />
      </group>

      {/* ---- 5: the operations display ----------------------------------- */}
      <group ref={bind(5)}>
        <group position={[DISPLAY.x, 0, DISPLAY.z]} rotation={[0, DISPLAY.yaw, 0]}>
          {/* foot and neck */}
          <mesh position={[0, 0.004, -0.012]} castShadow receiveShadow material={look.scanner}>
            <boxGeometry args={[0.1, 0.008, 0.07]} />
          </mesh>
          <mesh position={[0, 0.03, -0.03]} castShadow material={mats.metal}>
            <boxGeometry args={[0.026, 0.05, 0.008]} />
          </mesh>
          <group position={[0, DISPLAY.y, 0]} rotation={[DISPLAY.tilt, 0, 0]}>
            <Shell size={[DISPLAY.w + 0.014, DISPLAY.h + 0.016, 0.01]} radius={0.003} material={look.bezel} />
            <mesh position={[0, 0.001, 0.0052]} material={display.material}>
              <planeGeometry args={[DISPLAY.w, DISPLAY.h]} />
            </mesh>
          </group>
        </group>
      </group>

      {/* ---- overlay: the read and where it goes -------------------------- */}
      <group ref={overlay} visible={false}>
        <mesh geometry={fan} material={look.fan} />
        <mesh
          ref={scanLine}
          position={[LABEL_AT.x, LABEL_AT.y + 0.0004, LABEL_AT.z]}
          rotation={[-Math.PI / 2, 0, 0]}
          material={look.line}
        >
          <planeGeometry args={[0.074, 0.0016]} />
        </mesh>
        <mesh ref={packet} material={look.packet} visible={false}>
          <sphereGeometry args={[0.0042, 10, 8]} />
        </mesh>
      </group>
    </group>
  );
}
