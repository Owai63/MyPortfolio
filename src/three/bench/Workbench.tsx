/* ============================================================================
   Workbench — the scene graph
   ----------------------------------------------------------------------------
   Two modes share one component tree:

     bench    the full room. Furniture, instruments and screens are static;
              the six devices are all mounted but only the chapter in view is
              built, so at any moment one object is assembling, running, or
              folding away while the rest are invisible and cost nothing.

     inspect  a case study. The bench is gone and a single device stands alone
              on a turntable, scaled up to a readable size and separated by the
              page's scroll.

     range    the shooting-range case study, whose subject is a lane rather
              than an object. Nothing else in this tree is built for it — see
              range/RangeScene.tsx.

   Device mounting is staggered across idle callbacks after first paint.
   Building a board's artwork costs a few milliseconds of canvas work, and six
   of them at once is a visible hitch on the first frame — but the work section
   is several screens below the fold, so there is plenty of idle time to spend
   before any of it is needed.
   ========================================================================== */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { sceneState } from '../sceneState';
import {
  DEVICES,
  deviceIndex,
  ROOM_CHAPTERS,
  type DeviceEntry,
  type StageKind,
} from './devices/registry';
import { RangeScene } from './range/RangeScene';
import { Desk, StageMat, Chair, BattenLight, Dressing } from './props/Furniture';
import { Monitors, Laptop } from './props/Computers';
import { Oscilloscope, PowerSupply } from './props/Instruments';
import { Room } from './props/Room';
import { RoomShell } from './props/RoomShell';
import { Static } from './parts/Static';
import {
  STAGE,
  ROOM,
  LAPTOP,
  MONITORS,
  SCOPE,
  PSU,
  CHAIR_POSITION,
  BATTEN,
} from './layout';

type Detail = 'high' | 'low';

/** Mount one more device per idle slot until they are all up. */
function useProgressiveMount(total: number, enabled: boolean) {
  const [mounted, setMounted] = useState(enabled ? 1 : total);

  useEffect(() => {
    if (!enabled || mounted >= total) return;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (h: number) => void;
    };
    if (w.requestIdleCallback) {
      const h = w.requestIdleCallback(() => setMounted((n) => n + 1), { timeout: 600 });
      return () => w.cancelIdleCallback?.(h);
    }
    const t = setTimeout(() => setMounted((n) => n + 1), 180);
    return () => clearTimeout(t);
  }, [mounted, total, enabled]);

  return mounted;
}

/* --- devices ------------------------------------------------------------- */

const BENCH_ORIGIN: [number, number, number] = [0, 0, 0];

/** Where a chapter's subject physically stands. Devices are modelled with
 *  their origin on whatever they sit on, so this is just the surface. */
function stageOrigin(kind: StageKind): [number, number, number] {
  switch (kind) {
    case 'bench':
      return BENCH_ORIGIN;
    case 'room':
      return ROOM.stage;
    default:
      return STAGE;
  }
}

/** One device in its staged pose. `activeRef` is written by the parent each
 *  frame; the device's own assembly hook damps against it. */
function BenchDevice({
  entry,
  activeRef,
  detail,
}: {
  entry: DeviceEntry;
  activeRef: React.MutableRefObject<number>;
  detail: Detail;
}) {
  const { position, rotation, scale } = entry.stage;
  const origin = stageOrigin(entry.stageKind);
  return (
    <group
      name={`device:${entry.slug}`}
      position={[origin[0] + position[0], origin[1] + position[1], origin[2] + position[2]]}
      rotation={rotation as unknown as THREE.Euler}
      scale={scale}
    >
      {entry.render({ activeRef, detail })}
    </group>
  );
}

/** The inspected device: centred, scaled to a readable size, turning slowly. */
function InspectedDevice({ entry, detail }: { entry: DeviceEntry; detail: Detail }) {
  const spin = useRef<THREE.Group>(null);
  const always = useRef(1);

  useFrame((_, delta) => {
    if (!spin.current) return;
    const d = Math.min(delta, 1 / 30);
    /* A slow turntable, plus a nudge from the pointer so the object feels
       held rather than displayed. A drag takes it over completely: the page
       writes `turntable` directly while a finger is down, and on release the
       flick it left behind in `spinVel` carries on and bleeds away before the
       idle turn resumes — so the device can be turned to any side and looked
       at, rather than only caught as it happens to come round. */
    if (!sceneState.dragging) {
      sceneState.turntable += d * 0.16 + sceneState.spinVel * d;
      sceneState.spinVel = THREE.MathUtils.damp(sceneState.spinVel, 0, 2.4, d);
    }
    spin.current.rotation.y =
      entry.inspect.rotation[1] + sceneState.turntable + sceneState.pointerX * 0.35;
    spin.current.rotation.x = THREE.MathUtils.damp(
      spin.current.rotation.x,
      entry.inspect.rotation[0] - sceneState.pointerY * 0.12 + sceneState.orbitPitch,
      sceneState.dragging ? 12 : 3,
      d,
    );
  });

  /* The offset sits INSIDE the turntable: a scene whose origin is at one end
     (a camera stand's foot, a fixture's corner) still turns about its own
     middle rather than swinging round the end. */
  return (
    <group scale={entry.inspect.scale}>
      <group ref={spin}>
        <group position={entry.inspect.position}>
          {entry.render({ activeRef: always, detail })}
        </group>
      </group>
    </group>
  );
}

/* --- scene --------------------------------------------------------------- */

export function Workbench({
  mode,
  slug,
  detail,
}: {
  mode: 'bench' | 'inspect' | 'range';
  slug?: string;
  detail: Detail;
}) {
  const bench = mode === 'bench';

  /* dev-only: expose the graph, and a picker, so the scene can be inspected
     from automation. Headless WebGL renders this far too slowly to judge from
     a timed screenshot, so being able to ask "what is that dark shape at 0.7,
     0.6 of the frame" is the difference between measuring and guessing. */
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const raycaster = useThree((s) => s.raycaster);
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as {
      __benchScene?: THREE.Scene;
      __pick?: (u: number, v: number) => string;
    };
    w.__benchScene = scene;
    (w as { __benchCamera?: THREE.Camera }).__benchCamera = camera;
    /* The renderer, for `npm run perf`. What that measurement wants is
       `info.render.calls`, `info.render.triangles` and `info.programs.length`,
       and those are the rare numbers that are worth taking from a headless
       run: they are exactly the same on a software rasteriser as on a real
       GPU, where a frame RATE from SwiftShader means nothing at all. */
    (w as { __benchGl?: THREE.WebGLRenderer }).__benchGl = gl;
    w.__pick = (u, v) => {
      raycaster.setFromCamera(new THREE.Vector2(u * 2 - 1, -(v * 2 - 1)), camera);
      // the default line threshold is a whole world unit: without this the
      // command link swallows every pick in the room
      raycaster.params.Line.threshold = 0.002;
      const hit = raycaster.intersectObjects(scene.children, true).find((h) => {
        if ((h.object as THREE.Line).isLine) return false;
        let o: THREE.Object3D | null = h.object;
        while (o) {
          if (!o.visible) return false;
          o = o.parent;
        }
        return true;
      });
      if (!hit) return 'nothing';
      const chain: string[] = [];
      let o: THREE.Object3D | null = hit.object;
      while (o) {
        chain.push(o.name || o.type);
        o = o.parent;
      }
      const mesh = hit.object as THREE.Mesh;
      const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
      const geo = mesh.geometry as THREE.BufferGeometry & { parameters?: object };
      const at = hit.point;
      return [
        `${hit.distance.toFixed(2)}m`,
        chain.reverse().join('>'),
        `@${at.toArray().map((n) => n.toFixed(2)).join(',')}`,
        geo?.type,
        JSON.stringify(geo?.parameters ?? {}),
        mat ? `col#${mat.color?.getHexString()} em${(mat.emissiveIntensity ?? 0).toFixed(2)}` : 'nomat',
      ].join(' ');
    };
  }, [scene, camera, raycaster, gl]);

  // one gate per device, written from the shared state every frame
  const gates = useMemo(
    () => DEVICES.map(() => ({ current: 0 })) as React.MutableRefObject<number>[],
    [],
  );

  useFrame(() => {
    if (!bench) return;
    const active = sceneState.activeProject;
    for (let i = 0; i < gates.length; i++) gates[i].current = active === i ? 1 : 0;
  });

  const mounted = useProgressiveMount(DEVICES.length, bench);

  /* Warm-up. Every device is mounted but invisible until its chapter arrives,
     and three.js neither compiles a material's shader nor uploads its textures
     until the first frame that actually draws it. Left alone, that work lands
     in the middle of the scroll into each chapter — the one moment the camera
     is moving and a dropped frame is most visible.

     So once the last device is up, do it early, while the reader is still on
     the hero: ask for every program in the graph (hidden objects included —
     `compile` walks the whole scene, not just what is visible) without
     blocking on the link, then upload the textures one per idle slot so no
     single slice is long enough to feel. Entirely best-effort: if any of it
     throws, the scene simply warms up the old way, on demand. */
  useEffect(() => {
    if (!bench || mounted < DEVICES.length) return;
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (h: number) => void;
    };
    const idle = (cb: () => void) =>
      w.requestIdleCallback
        ? w.requestIdleCallback(cb, { timeout: 900 })
        : window.setTimeout(cb, 120);
    const cancel = (h: number) =>
      w.cancelIdleCallback ? w.cancelIdleCallback(h) : clearTimeout(h);

    let handle = 0;
    let cancelled = false;
    const queue: THREE.Texture[] = [];

    const next = () => {
      if (cancelled) return;
      const texture = queue.pop();
      if (!texture) return;
      try {
        gl.initTexture(texture);
      } catch {
        /* best effort */
      }
      if (queue.length) handle = idle(next);
    };

    handle = idle(() => {
      if (cancelled) return;
      try {
        void gl.compileAsync(scene, camera).catch(() => {});
        const seen = new Set<THREE.Texture>();
        scene.traverse((o) => {
          const material = (o as THREE.Mesh).material;
          if (!material) return;
          for (const m of Array.isArray(material) ? material : [material]) {
            for (const value of Object.values(m)) {
              const t = value as THREE.Texture | null;
              if (t && t.isTexture && t.image && !seen.has(t)) {
                seen.add(t);
                queue.push(t);
              }
            }
          }
        });
      } catch {
        /* best effort */
      }
      if (queue.length) handle = idle(next);
    });

    return () => {
      cancelled = true;
      cancel(handle);
    };
  }, [bench, mounted, gl, scene, camera]);

  const inspected = useMemo(() => {
    if (mode !== 'inspect' || !slug) return null;
    const i = deviceIndex(slug);
    return i >= 0 ? DEVICES[i] : null;
  }, [mode, slug]);

  if (mode === 'range') return <RangeScene detail={detail} />;

  if (!bench) {
    return (
      <group>
        {inspected && <InspectedDevice entry={inspected} detail={detail} />}
        {/* a suggestion of the bench surface under the object, so it is lit
            from below by something rather than floating in a void */}
        <mesh position={[0, -0.16, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          {/* wide enough that its rim always sits past the fog, so the
              ground reads as a dark surface rather than a disc in space */}
          <circleGeometry args={[5, 48]} />
          <meshStandardMaterial color="#080a0e" roughness={0.66} metalness={0.3} />
        </mesh>
      </group>
    );
  }

  return (
    <group>
      {/* --- the building --------------------------------------------------- */}
      {/* Six real surfaces at real dimensions, not a flipped box in the far
          distance. The camera walks around inside this now, so it has to hold
          up from anywhere on the floor.

          Everything in this Static block has a fixed transform for the whole
          life of the page — the building, the bench, the chair, and the set
          dressing on it. Between them they are most of the object count in the
          scene, and taking them out of the per-frame matrix walk is free. */}
      <Static>
        <RoomShell detail={detail} />
        <Desk />
        <StageMat />
        <Chair position={CHAIR_POSITION} />
        <Dressing detail={detail} />

        {/* The instruments and screens belong in here too, which is less
            obvious than the walls: they are the most animated objects on the
            bench. But everything that moves about them is a MATERIAL — a
            screen swapping its map, a readout brightening, the scope's shader
            uniforms — and merging shares material objects rather than copying
            them, so all of that still works. Not one of them changes a
            transform after mount.

            Putting them under the same Static as the room is what makes the
            merge worth having: they are built from the same shared aluminium,
            polymer and chassis materials as the bench and the building, so
            merging by material collapses across all of them at once instead of
            once per component. */}
        <Oscilloscope position={SCOPE.position} rotation={[0, SCOPE.yaw, 0]} detail={detail} />
        <PowerSupply position={PSU.position} rotation={[0, PSU.yaw, 0]} detail={detail} />
        <Monitors position={MONITORS.position} rotation={[0, MONITORS.yaw, 0]} detail={detail} />
        <Laptop position={LAPTOP.position} rotation={[0, LAPTOP.yaw, 0]} detail={detail} />

        {/* The batten's tube dims with the chapter, which is again a material
            and not a transform. The LIGHT it stands for lives in the canvas
            rig, not in here — a real light inside a subtree whose world
            matrices have stopped updating would quietly stop being aimed. */}
        <BattenLight position={BATTEN.position} length={BATTEN.length} />
      </Static>

      {/* --- the floor area the camera turns around to face -----------------
          Outside the Static block, and it has to be: the lamp over the work
          square owns a spotLight whose TARGET travels to follow the chapter,
          and three reads a light's aim from that target's world matrix every
          frame. Freeze the matrices under it and the lamp goes on pointing
          wherever the target stood when the page loaded. */}
      <Room roomChapters={ROOM_CHAPTERS} detail={detail} />

      {/* --- devices ------------------------------------------------------- */}
      {DEVICES.slice(0, mounted).map((entry, i) => (
        <BenchDevice key={entry.slug} entry={entry} activeRef={gates[i]} detail={detail} />
      ))}
    </group>
  );
}
