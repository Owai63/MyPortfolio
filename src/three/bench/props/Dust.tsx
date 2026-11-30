/* ============================================================================
   Dust — the air in the room
   ----------------------------------------------------------------------------
   A lit interior with nothing in the air reads as a render. A few hundred
   motes drifting through the light is the cheapest thing that fixes it: they
   give the batten and the ceiling run something to land on between the
   fixture and the bench, and they move when nothing else does, so a reader
   who has stopped scrolling is still looking at a room and not at a still.

   One draw call. The motion is computed in the vertex shader from a per-mote
   seed and a single time uniform, so nothing is written to a buffer after
   mount and the frame loop does no per-particle work at all.

   Kept deliberately below the bloom threshold. The moment these bloom they
   stop being dust and become sparkle, which is a different site.
   ========================================================================== */

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BENCH, SHELL } from '../layout';

const VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixels;
  attribute vec3 seed;
  varying float vAlpha;

  void main() {
    vec3 p = position;
    // three incommensurable drifts per mote: slow, bounded, never in step
    float t = uTime;
    p.x += sin(t * (0.05 + seed.x * 0.06) + seed.y * 6.2831) * 0.22;
    p.y += sin(t * (0.04 + seed.y * 0.05) + seed.z * 6.2831) * 0.16;
    p.z += cos(t * (0.045 + seed.z * 0.05) + seed.x * 6.2831) * 0.2;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = max(0.001, -mv.z);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(uPixels * (0.55 + seed.z * 0.9) / dist, 1.0, 12.0);

    // Fade out right at the lens, where a mote would otherwise fill the
    // frame, and again with distance, so the far wall is not peppered.
    float near = smoothstep(0.25, 0.9, dist);
    float far = 1.0 - smoothstep(4.5, 8.5, dist);
    // a slow individual twinkle, as a mote turns in the light
    float turn = 0.6 + 0.4 * sin(t * (0.3 + seed.x * 0.5) + seed.y * 40.0);
    vAlpha = near * far * turn;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c) * 2.0;
    float soft = 1.0 - smoothstep(0.0, 1.0, d);
    gl_FragColor = vec4(uColor, soft * soft * vAlpha * uOpacity);
  }
`;

/** Deterministic, so the room looks the same on every load. */
function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function Dust({ count = 240 }: { count?: number }) {
  const material = useRef<THREE.ShaderMaterial>(null);

  const geometry = useMemo(() => {
    const rand = mulberry(90210);
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    const minX = SHELL.minX + 0.6;
    const maxX = SHELL.maxX - 0.6;
    const minZ = SHELL.frontZ + 0.3;
    const maxZ = SHELL.backZ - 0.5;
    const minY = BENCH.floorY + 0.25;
    const maxY = SHELL.fixtureY - 0.15;
    for (let i = 0; i < count; i++) {
      positions[i * 3] = minX + rand() * (maxX - minX);
      positions[i * 3 + 1] = minY + rand() * (maxY - minY);
      positions[i * 3 + 2] = minZ + rand() * (maxZ - minZ);
      seeds[i * 3] = rand();
      seeds[i * 3 + 1] = rand();
      seeds[i * 3 + 2] = rand();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seeds, 3));
    // the motes wander outside their rest positions, so cull against the room
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 1.3), 6);
    return g;
  }, [count]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixels: { value: 4 },
      uColor: { value: new THREE.Color('#cfe2f7') },
      uOpacity: { value: 0.34 },
    }),
    [],
  );

  useFrame(({ clock, size, viewport }) => {
    uniforms.uTime.value = clock.elapsedTime;
    // device pixels, so a mote is the same apparent size at any resolution
    uniforms.uPixels.value = size.height * viewport.dpr * 0.0038;
  });

  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={5}>
      <shaderMaterial
        ref={material}
        vertexShader={VERTEX}
        fragmentShader={FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
