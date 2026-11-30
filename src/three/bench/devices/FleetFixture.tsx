/* ============================================================================
   FleetFixture — Device Management & OTA Platform (chapter 03)
   ----------------------------------------------------------------------------
   The chapter's subject is not one device but what happens to a FLEET of
   them: firmware delivered over the air, integrity-checked, rolled back when a
   check fails, and every unit configurable over BLE. So the bench shows that,
   on the right-hand end of the bench, as a provisioning fixture:

     · a tray of twelve units — trackers at the back, target-control nodes at
       the front, because the record says the pipeline served both products
     · a gateway with two radios on the backplane, broadcasting the image
     · each unit's own LED and progress bar running the rollout: download →
       verify → reboot → done, in waves, as a staged rollout does
     · one unit that fails its integrity check, ROLLS BACK, and retries —
       "integrity checking and rollback protection" made visible
     · a phone on a stand running the BLE configurator against one node, its
       GATT traffic drawn as a short link

   Generic hardware, deliberately: these are not modelled products, they are
   the shape of the system the case study describes. The window labels the
   scene as illustrative.

   Cheap by construction: the twelve units, their LEDs and their progress bars
   are four instanced meshes updated in place, not forty-eight objects.
   ========================================================================== */

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three-stdlib';
import { Shell, Wire, RadioRings, Led } from '../parts/primitives';
import { deviceMaterials, screenMaterial } from '../materials';
import { configuratorTexture, labelTexture } from '../textures';
import { useAssembly, type PartSpec } from '../assembly';
import { sceneState } from '../../sceneState';
import { POWER_GATE, POWER_RATE } from './power';
import { LABEL } from './TrackerDevice';

/* --- geometry, metres ---------------------------------------------------- */

const COLS = 4;
const ROWS = 3;
const UW = 0.072; // unit width
const UD = 0.05; // unit depth
const TRACKER_H = 0.016;
const NODE_H = 0.024;
const PITCH_X = 0.088;
const PITCH_Z = 0.072;
const TRAY_W = 0.4;
const TRAY_D = 0.3;
const TRAY_T = 0.012;
const BACKPLANE = { y: TRAY_T + 0.025, z: -0.12, h: 0.05, d: 0.06 };
const BAR_W = 0.05;

interface Slot {
  x: number;
  z: number;
  h: number;
  node: boolean;
}

/** Row 0 is the back row. Rows 0–1 are trackers, row 2 target-control nodes. */
const SLOTS: Slot[] = [];
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    SLOTS.push({
      x: (c - (COLS - 1) / 2) * PITCH_X,
      z: -0.045 + r * PITCH_Z,
      h: r === ROWS - 1 ? NODE_H : TRACKER_H,
      node: r === ROWS - 1,
    });
  }
}
const N = SLOTS.length;
const TRACKERS = SLOTS.filter((s) => !s.node);
const NODES = SLOTS.filter((s) => s.node);

/** The gateway's whip, where the broadcast leaves from. */
const WHIP_TIP = new THREE.Vector3(0.04, 0.172, BACKPLANE.z);
/** The phone's screen, and the node it is configuring. */
const PHONE = { x: -0.235, z: 0.19, yaw: 0.42 };
const PHONE_AT = new THREE.Vector3(PHONE.x + 0.004, 0.09, PHONE.z + 0.002);
const BLE_UNIT = 8; // front row, left: a target-control node

/* --- the rollout ----------------------------------------------------------- */

type State = 'idle' | 'download' | 'verify' | 'fail' | 'rollback' | 'reboot' | 'done';

/** One full rollout, then a short hold on the finished fleet before the next. */
const CYCLE = 15.5;
/** The unit whose image fails its integrity check on the first attempt. */
const FLAKY = 6;

function hash(n: number) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/** State and progress of unit `i` at `t` seconds into the cycle. A pure
 *  function of time, like the bench's screen programs. */
function unitState(i: number, t: number): { s: State; p: number } {
  // staged rollout: one row per wave
  const wave = Math.floor(i / COLS);
  const start = 0.8 + wave * 3.3 + hash(i) * 0.7;
  const dl = 2.0 + hash(i + 7) * 0.9;
  const verify = 0.6;
  const reboot = 0.45;
  let u = t - start;
  if (u < 0) return { s: 'idle', p: 0 };

  if (i === FLAKY) {
    if (u < dl) return { s: 'download', p: u / dl };
    if (u < dl + verify) return { s: 'verify', p: 1 };
    if (u < dl + verify + 0.9) return { s: 'fail', p: 1 };
    if (u < dl + verify + 1.8) return { s: 'rollback', p: 1 - (u - dl - verify - 0.9) / 0.9 };
    u -= dl + verify + 2.1;
    if (u < 0) return { s: 'idle', p: 0 };
  }
  if (u < dl) return { s: 'download', p: u / dl };
  if (u < dl + verify) return { s: 'verify', p: 1 };
  if (u < dl + verify + reboot) return { s: 'reboot', p: 1 };
  return { s: 'done', p: 1 };
}

/* LED and bar colours, linear and above 1 where they should bloom. */
const LED_RGB: Record<State, [number, number, number]> = {
  idle: [0.05, 0.06, 0.08],
  download: [0.02, 1.6, 1.35],
  verify: [1.7, 0.62, 0.02],
  fail: [2.2, 0.06, 0.04],
  rollback: [1.7, 0.45, 0.0],
  reboot: [0.02, 0.02, 0.02],
  done: [0.1, 1.7, 0.3],
};
const BAR_RGB: Record<State, [number, number, number]> = {
  idle: [0.06, 0.07, 0.09],
  download: [0.02, 1.15, 0.98],
  verify: [1.3, 0.48, 0.02],
  fail: [1.6, 0.05, 0.03],
  rollback: [1.3, 0.36, 0.0],
  reboot: [0.08, 1.1, 0.24],
  done: [0.08, 1.2, 0.24],
};

/* --- parts, in bind order -------------------------------------------------- */

const PARTS: PartSpec[] = [
  /* 0 phone + stand   */ { pos: [0, 0, 0], out: [-0.11, 0.06, 0.1], delay: 0 },
  /* 1 gateway         */ { pos: [0, 0, 0], out: [0, 0.12, -0.06], delay: 0.2 },
  /* 2 the fleet       */ { pos: [0, 0, 0], out: [0, 0.09, 0.01], delay: 0.4 },
  /* 3 tray            */ { pos: [0, 0, 0], out: [0, -0.06, 0], delay: 0.7 },
];

/* reused every frame — nothing in the loop allocates */
const M = new THREE.Matrix4();
const P = new THREE.Vector3();
const S = new THREE.Vector3();
const Q = new THREE.Quaternion();
const C = new THREE.Color();
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const CTRL = new THREE.Vector3();

function bezier(a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, u: number, out: THREE.Vector3) {
  const v = 1 - u;
  return out.set(
    v * v * a.x + 2 * v * u * c.x + u * u * b.x,
    v * v * a.y + 2 * v * u * c.y + u * u * b.y,
    v * v * a.z + 2 * v * u * c.z + u * u * b.z,
  );
}

export function FleetFixture({
  activeRef,
  detail = 'high',
}: {
  activeRef: React.MutableRefObject<number>;
  detail?: 'high' | 'low';
}) {
  const mats = useMemo(() => deviceMaterials(), []);
  const { bind, live } = useAssembly(PARTS, activeRef);

  const power = useRef(0);
  const broadcast = useRef(0);
  const started = useRef(-1);

  /* --- materials, one set per instance (devices cross-fade) --------------- */
  const look = useMemo(
    () => ({
      tray: new THREE.MeshStandardMaterial({ color: '#2a3038', roughness: 0.5, metalness: 0.62 }),
      rail: new THREE.MeshStandardMaterial({ color: '#15181d', roughness: 0.6, metalness: 0.4 }),
      node: new THREE.MeshStandardMaterial({ color: '#4d4839', roughness: 0.82, metalness: 0.04 }),
      // the same rating label the chapter-01 unit wears: these ARE those units
      label: new THREE.MeshStandardMaterial({ map: labelTexture(LABEL), roughness: 0.62 }),
      barTrack: new THREE.MeshStandardMaterial({ color: '#07090c', roughness: 0.7 }),
      led: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
      fill: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
      packet: new THREE.MeshBasicMaterial({ color: '#8ff7ec', toneMapped: false }),
      ble: new THREE.MeshBasicMaterial({ color: '#7aa5ff', toneMapped: false }),
      screen: screenMaterial(configuratorTexture()),
    }),
    [],
  );

  const geo = useMemo(
    () => ({
      tracker: new RoundedBoxGeometry(UW, TRACKER_H, UD, 2, 0.003),
      node: new RoundedBoxGeometry(UW, NODE_H, UD, 2, 0.003),
      label: new THREE.PlaneGeometry(0.032, 0.048),
      led: new THREE.SphereGeometry(0.0032, 10, 8),
      bar: new THREE.BoxGeometry(BAR_W, 0.0012, 0.0062),
      fill: new THREE.BoxGeometry(1, 0.0014, 0.0064),
      dot: new THREE.SphereGeometry(0.0034, 8, 6),
      bleDot: new THREE.SphereGeometry(0.0022, 8, 6),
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

  const trackerMesh = useRef<THREE.InstancedMesh>(null);
  const nodeMesh = useRef<THREE.InstancedMesh>(null);
  const labelMesh = useRef<THREE.InstancedMesh>(null);
  const ledMesh = useRef<THREE.InstancedMesh>(null);
  const barMesh = useRef<THREE.InstancedMesh>(null);
  const fillMesh = useRef<THREE.InstancedMesh>(null);
  const packetMesh = useRef<THREE.InstancedMesh>(null);
  const bleMesh = useRef<THREE.InstancedMesh>(null);
  const overlay = useRef<THREE.Group>(null);

  /* the static instances: bodies, labels, empty bar tracks */
  useLayoutEffect(() => {
    Q.identity();
    S.set(1, 1, 1);
    TRACKERS.forEach((s, k) => {
      M.compose(P.set(s.x, TRAY_T + s.h / 2, s.z), Q, S);
      trackerMesh.current?.setMatrixAt(k, M);
      // the printed label on the lid, lying flat
      const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, Math.PI / 2));
      M.compose(P.set(s.x + 0.006, TRAY_T + s.h + 0.0003, s.z - 0.004), flat, S);
      labelMesh.current?.setMatrixAt(k, M);
    });
    NODES.forEach((s, k) => {
      M.compose(P.set(s.x, TRAY_T + s.h / 2, s.z), Q, S);
      nodeMesh.current?.setMatrixAt(k, M);
    });
    SLOTS.forEach((s, i) => {
      M.compose(P.set(s.x, TRAY_T + s.h + 0.0007, s.z + UD * 0.32), Q, S);
      barMesh.current?.setMatrixAt(i, M);
      // seed the colour attributes so they exist before the first frame
      ledMesh.current?.setColorAt(i, C.setRGB(0.1, 0.1, 0.1));
      fillMesh.current?.setColorAt(i, C.setRGB(0.1, 0.1, 0.1));
    });
    for (const m of [trackerMesh, nodeMesh, labelMesh, barMesh]) {
      if (m.current) m.current.instanceMatrix.needsUpdate = true;
    }
  }, []);

  useFrame((state, delta) => {
    const d = Math.min(delta, 1 / 30);
    const want = sceneState.inspect ? 1 : live.current > POWER_GATE ? sceneState.power : 0;
    power.current = THREE.MathUtils.damp(power.current, want, POWER_RATE, d);
    const pw = power.current;
    const now = state.clock.elapsedTime;

    // folded away while another chapter is on screen: nothing to update, and
    // no reason to re-upload four instance buffers every frame
    if (live.current < 0.004 && pw < 0.004) {
      started.current = -1;
      if (overlay.current) overlay.current.visible = false;
      return;
    }

    // the rollout starts from its beginning each time the fixture powers up
    if (pw > 0.5 && started.current < 0) started.current = now;
    if (pw < 0.05) started.current = -1;
    const t = started.current < 0 ? 0 : (now - started.current) % CYCLE;

    const leds = ledMesh.current;
    const fills = fillMesh.current;
    const packets = packetMesh.current;
    let downloading = 0;
    let packetCount = 0;

    Q.identity();
    for (let i = 0; i < N; i++) {
      const slot = SLOTS[i];
      const { s, p } = started.current < 0 ? { s: 'idle' as State, p: 0 } : unitState(i, t);
      const top = TRAY_T + slot.h;

      // status LED, with the blink each state has in firmware
      let blink = 1;
      if (s === 'download') blink = (now * 5.5 + i * 0.37) % 1 < 0.55 ? 1 : 0.35;
      else if (s === 'fail') blink = (now * 4) % 1 < 0.5 ? 1 : 0.15;
      else if (s === 'rollback') blink = 0.55 + 0.45 * Math.sin(now * 6);
      const [r, g, b] = LED_RGB[s];
      if (leds) {
        M.compose(P.set(slot.x - UW * 0.36, top + 0.0012, slot.z - UD * 0.3), Q, S.set(1, 1, 1));
        leds.setMatrixAt(i, M);
        leds.setColorAt(i, C.setRGB(r * blink * pw + 0.02, g * blink * pw + 0.02, b * blink * pw + 0.02));
      }

      // progress bar, filling from its left end
      if (fills) {
        const frac = s === 'idle' ? 0 : p;
        const w = Math.max(0.0004, frac * BAR_W);
        M.compose(
          P.set(slot.x - BAR_W / 2 + w / 2, top + 0.0009, slot.z + UD * 0.32),
          Q,
          S.set(w, 1, 1),
        );
        fills.setMatrixAt(i, M);
        const [fr, fg, fb] = BAR_RGB[s];
        fills.setColorAt(i, C.setRGB(fr * pw, fg * pw, fb * pw));
      }

      // a packet in flight from the gateway to each unit still downloading
      if (s === 'download') {
        downloading++;
        if (packets && packetCount < 8) {
          const u = (now * 1.25 + hash(i + 31)) % 1;
          A.copy(WHIP_TIP);
          B.set(slot.x, top + 0.006, slot.z);
          CTRL.set((A.x + B.x) / 2, Math.max(A.y, B.y) + 0.05, (A.z + B.z) / 2);
          bezier(A, CTRL, B, u, P);
          M.compose(P, Q, S.set(1, 1, 1));
          packets.setMatrixAt(packetCount++, M);
        }
      }
    }
    if (leds) {
      leds.instanceMatrix.needsUpdate = true;
      if (leds.instanceColor) leds.instanceColor.needsUpdate = true;
    }
    if (fills) {
      fills.instanceMatrix.needsUpdate = true;
      if (fills.instanceColor) fills.instanceColor.needsUpdate = true;
    }

    // the gateway radiates while any unit is taking the image
    broadcast.current = THREE.MathUtils.damp(broadcast.current, downloading > 0 ? pw : 0, 4, d);

    /* Overlays — the packets and the BLE link — are diagram rather than
       hardware: they appear once the fixture is built and running, and step
       aside while the case study holds it apart. */
    const showOverlay = pw > 0.6 && live.current > 0.95 && sceneState.explode < 0.12;
    if (overlay.current) overlay.current.visible = showOverlay;
    if (packets) {
      packets.count = packetCount;
      packets.instanceMatrix.needsUpdate = true;
    }

    // BLE: a short exchange between the phone and the node it is configuring
    const ble = bleMesh.current;
    if (ble) {
      const slot = SLOTS[BLE_UNIT];
      A.copy(PHONE_AT);
      B.set(slot.x, TRAY_T + slot.h + 0.01, slot.z);
      CTRL.set((A.x + B.x) / 2, Math.max(A.y, B.y) + 0.06, (A.z + B.z) / 2 + 0.02);
      for (let k = 0; k < 5; k++) {
        const raw = (now * 0.42 + k / 5) % 1;
        // alternate dots run the other way: reads and writes
        bezier(A, CTRL, B, k % 2 ? 1 - raw : raw, P);
        M.compose(P, Q, S.set(1, 1, 1));
        ble.setMatrixAt(k, M);
      }
      ble.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* ---- 0: phone on its stand, running the BLE configurator ----------- */}
      <group ref={bind(0)}>
        <group position={[PHONE.x, 0, PHONE.z]} rotation={[0, PHONE.yaw, 0]}>
          {/* the stand: a foot and a back rest */}
          <mesh position={[0, 0.006, 0]} castShadow receiveShadow material={mats.darkPlastic}>
            <boxGeometry args={[0.078, 0.012, 0.07]} />
          </mesh>
          <mesh position={[0, 0.045, -0.022]} rotation={[-0.42, 0, 0]} castShadow material={mats.darkPlastic}>
            <boxGeometry args={[0.07, 0.075, 0.008]} />
          </mesh>
          {/* the phone, leaning back on it */}
          <group position={[0, 0.082, -0.004]} rotation={[-0.42, 0, 0]}>
            <Shell size={[0.072, 0.15, 0.0085]} radius={0.004} material={mats.motorCan} />
            <mesh position={[0, 0, 0.0044]} material={look.screen}>
              <planeGeometry args={[0.064, 0.138]} />
            </mesh>
          </group>
        </group>
      </group>

      {/* ---- 1: gateway on the backplane — two radios, one uplink --------- */}
      <group ref={bind(1)}>
        <Shell
          size={[0.11, 0.032, 0.05]}
          radius={0.004}
          material={mats.abs}
          position={[0, BACKPLANE.y + BACKPLANE.h / 2 + 0.016, BACKPLANE.z]}
        />
        {/* long-range whip */}
        <mesh position={[0.04, 0.128, BACKPLANE.z]} material={mats.darkPlastic}>
          <cylinderGeometry args={[0.0026, 0.0032, 0.09, 8]} />
        </mesh>
        {/* stubby cellular antenna */}
        <mesh position={[-0.035, 0.112, BACKPLANE.z]} material={mats.darkPlastic}>
          <cylinderGeometry args={[0.0055, 0.006, 0.04, 10]} />
        </mesh>
        <Led
          color="#3fe0d0"
          radius={0.0016}
          position={[0.0, BACKPLANE.y + BACKPLANE.h / 2 + 0.016, BACKPLANE.z + 0.026]}
          pattern="fast"
          powerRef={broadcast}
          glow={false}
        />
        {detail === 'high' && (
          <RadioRings
            position={[WHIP_TIP.x, WHIP_TIP.y, WHIP_TIP.z]}
            color="#3fe0d0"
            maxRadius={0.11}
            period={1.6}
            powerRef={broadcast}
          />
        )}
        {/* the uplink, off toward the dashboard */}
        <Wire
          points={[
            [-0.02, BACKPLANE.y + 0.01, BACKPLANE.z - 0.028],
            [-0.1, 0.02, -0.19],
            [-0.24, 0.006, -0.22],
            [-0.42, 0.004, -0.18],
          ]}
          radius={0.0022}
          color="#0d0e10"
          segments={22}
        />
      </group>

      {/* ---- 2: the fleet — bodies, labels, LEDs, progress bars ----------- */}
      <group ref={bind(2)}>
        <instancedMesh
          ref={trackerMesh}
          args={[geo.tracker, mats.abs, TRACKERS.length]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
        <instancedMesh
          ref={nodeMesh}
          args={[geo.node, look.node, NODES.length]}
          castShadow
          receiveShadow
          frustumCulled={false}
        />
        <instancedMesh ref={labelMesh} args={[geo.label, look.label, TRACKERS.length]} frustumCulled={false} />
        <instancedMesh ref={barMesh} args={[geo.bar, look.barTrack, N]} frustumCulled={false} />
        <instancedMesh ref={fillMesh} args={[geo.fill, look.fill, N]} frustumCulled={false} />
        <instancedMesh ref={ledMesh} args={[geo.led, look.led, N]} frustumCulled={false} />
      </group>

      {/* ---- 3: the fixture tray, backplane and hold-down rails ----------- */}
      <group ref={bind(3)}>
        <mesh position={[0, TRAY_T / 2, 0]} castShadow receiveShadow material={look.tray}>
          <boxGeometry args={[TRAY_W, TRAY_T, TRAY_D]} />
        </mesh>
        <mesh position={[0, BACKPLANE.y, BACKPLANE.z]} castShadow receiveShadow material={look.tray}>
          <boxGeometry args={[TRAY_W, BACKPLANE.h, BACKPLANE.d]} />
        </mesh>
        {/* a rail behind each row: what holds a unit against its contacts */}
        {[0, 1, 2].map((r) => (
          <mesh
            key={r}
            position={[0, TRAY_T + 0.003, -0.045 + r * PITCH_Z - UD / 2 - 0.006]}
            material={look.rail}
          >
            <boxGeometry args={[TRAY_W - 0.03, 0.006, 0.006]} />
          </mesh>
        ))}
        {/* feet */}
        {([-1, 1] as const).map((sx) =>
          ([-1, 1] as const).map((sz) => (
            <mesh
              key={`${sx}${sz}`}
              position={[sx * (TRAY_W / 2 - 0.02), -0.002, sz * (TRAY_D / 2 - 0.02)]}
              material={look.rail}
            >
              <cylinderGeometry args={[0.008, 0.008, 0.004, 10]} />
            </mesh>
          )),
        )}
      </group>

      {/* ---- overlays: diagram, not hardware ------------------------------ */}
      <group ref={overlay} visible={false}>
        <instancedMesh ref={packetMesh} args={[geo.dot, look.packet, 8]} frustumCulled={false} />
        <instancedMesh ref={bleMesh} args={[geo.bleDot, look.ble, 5]} frustumCulled={false} />
      </group>
    </group>
  );
}
