/* ============================================================================
   registry — what each chapter stages, and where
   ----------------------------------------------------------------------------
   Not every project is an object you can put on a bench, and pretending
   otherwise was the weak part of the first pass: four chapters got a board on
   a mat because that was the only staging the scene knew how to do.

   Each chapter now declares WHERE it happens:

     mat      on the cutting mat — the camera walks up to it
     bench    somewhere else on the benchtop, placed in bench coordinates:
              the records station at the right-hand end, the camera rig
              beside the laptop it feeds
     room     too big for a bench. The camera turns away from the bench
              entirely and out into the room behind it

   and optionally a `screen` program, which is what the laptop or the right
   monitor is running while that chapter is on screen. The scene and the
   screen are one story: the tracker's own track on the monitor behind it,
   the fleet rollout behind the provisioning fixture, the record the scanner
   just read, the scores of the clips the camera is feeding the laptop.

   The three software chapters (03–05) used to share one prop — a generic
   board beside the laptop — which said nothing about any of them. Each now
   stages the system its case study describes, built from generic hardware
   and labelled on the page as an illustrative scene (ILLUSTRATIVE_SCENES).

   `wave` selects the oscilloscope trace, so the instrument is always showing
   the signal the chapter is about.
   ========================================================================== */

import type { ProjectSlug } from '../../../data/content';
import type { ProgramId } from '../screens/programs';
import { TrackerDevice } from './TrackerDevice';
import { RangeFloorRig } from '../range/RangeFloorRig';
import { Wheelchair } from './Wheelchair';
import { FleetFixture } from './FleetFixture';
import { RecordsStation } from './RecordsStation';
import { CctvAnalytics } from './CctvAnalytics';

export type Waveform = 'serial' | 'pwm' | 'burst' | 'ramp' | 'noise' | 'pulse';

export type StageKind = 'mat' | 'bench' | 'room';

export interface StagePose {
  /** metres, relative to the origin for this stage kind. On `inspect`, an
   *  offset inside the turntable, in the device's own units, so an object
   *  whose origin is not its middle still turns about its middle. */
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
}

export interface DeviceEntry {
  slug: ProjectSlug;
  render: (props: {
    activeRef: React.MutableRefObject<number>;
    detail?: 'high' | 'low';
  }) => React.ReactElement;
  /** where this chapter is staged. */
  stageKind: StageKind;
  /** pose within that stage. */
  stage: StagePose;
  /** pose in the case study's inspection frame. */
  inspect: StagePose;
  /** Direction the camera stands off in, for `room` chapters. Normalised
   *  internally. Defaults to the wheelchair's over-the-bench three-quarter
   *  view; the range needs a flatter, more side-on one, because what it has
   *  to show is a length of track and a thing travelling along it. */
  roomDir?: [number, number, number];
  /** Camera standoff, metres. Set per device by eye rather than derived from
   *  a bounding box: what should fill the frame is the part worth looking at,
   *  and for the transit case that is the open interior, not the outside of
   *  the shell. Authored shots in cameraPath.ts take precedence. */
  distance: number;
  /** height above the stage floor the camera aims at. */
  lookHeight: number;
  /** Lateral nudge of the aim point, metres. The range unit drives a rail
   *  that runs half a metre off the side of the case, and aiming at the case
   *  alone pushes the thing it is moving out of frame. */
  lookOffset?: [number, number, number];
  /** what the bench screens run during this chapter. */
  screen?: { target: 'laptop' | 'monitor'; program: ProgramId };
  wave: Waveform;
  accent: string;
}

export const DEVICES: DeviceEntry[] = [
  {
    slug: 'mymo2',
    render: (props) => <TrackerDevice {...props} />,
    stageKind: 'mat',
    // sits square on the mat with the antenna trailing to the right
    stage: { position: [0, 0, 0], rotation: [0, -0.35, 0], scale: 1 },
    inspect: { position: [0, 0, 0], rotation: [0, -0.42, 0], scale: 3.4 },
    // an 86mm object: the camera has to come right in or it reads as a chip
    distance: 0.34,
    lookHeight: 0.012,
    // the console behind it is tracking the unit that is on the bench
    screen: { target: 'monitor', program: 'route' },
    wave: 'serial',
    accent: '#3fe0d0',
  },
  {
    slug: 'shooting-range',
    /* Staged on the floor, not on the bench. The subject of this chapter is
       a box that MOVES: it rides a track with a training target bolted to
       the same carriage, and it moves because a command reached it from the
       laptop behind the camera. None of that fits on a cutting mat. */
    render: (props) => <RangeFloorRig {...props} />,
    stageKind: 'room',
    /* Laid down the right-hand side of the room, not on its centre mark.
       Everything the bench hangs over its own middle — the chair, the batten,
       the monitors — sits between the camera and the centre mark, and a
       three-metre track staged there is watched through a light fitting. From
       here the sight line is clear and the laptop the commands come from is
       still at the corner of frame. The rig lays its own track, so the yaw
       lives with it and not here. */
    stage: { position: [1.35, 0, 0.15], rotation: [0, 0, 0], scale: 1 },
    inspect: { position: [0, 0, 0], rotation: [0, -0.36, 0], scale: 0.95 },
    // far enough back to hold the whole laid section and the target on it
    distance: 5.2,
    lookHeight: 0.80,
    // the camera aims at the track, which is not where the room's mark is
    lookOffset: [1.35, 0, 0.15],
    // Same pitch as the chair's shot, so the bench still reads as a band
    // across the bottom of the frame rather than as half of it — but square
    // on to the track, because the subject is a line and a thing moving
    // along it.
    roomDir: [-0.08, 0.40, -1],
    screen: { target: 'monitor', program: 'range' },
    wave: 'pwm',
    accent: '#f6a250',
  },
  {
    slug: 'device-management',
    /* A provisioning fixture on the mat: a tray of trackers and target nodes
       taking a staged OTA rollout from a gateway, one unit failing its
       integrity check and rolling back, a phone configuring a node over BLE.
       The monitor behind it shows the same rollout from the dashboard. */
    render: (props) => <FleetFixture {...props} />,
    stageKind: 'mat',
    stage: { position: [0.03, 0, -0.03], rotation: [0, 0.1, 0], scale: 1 },
    inspect: { position: [0.065, -0.03, -0.01], rotation: [0.1, -0.35, 0], scale: 0.62 },
    distance: 0.8,
    lookHeight: 0.03,
    screen: { target: 'monitor', program: 'ota' },
    wave: 'burst',
    accent: '#3fe0d0',
  },
  {
    slug: 'lifecycle-database',
    /* A records station at the right-hand end of the bench: a unit and its
       SIM card, a scanner reading the unit's label, the server the records
       live on — and the record itself on the station's own display, which
       the station draws off its own clock (no bench screen program). */
    render: (props) => <RecordsStation {...props} />,
    stageKind: 'bench',
    stage: { position: [0.98, 0, 0.14], rotation: [0, 0.5, 0], scale: 1 },
    inspect: { position: [0.025, -0.055, 0.015], rotation: [0.08, -0.4, 0], scale: 0.8 },
    distance: 0.7,
    lookHeight: 0.06,
    wave: 'ramp',
    accent: '#8f7bf0',
  },
  {
    slug: 'violence-detection',
    /* A CCTV camera on a test stand beside the laptop, its frames riding a
       rolling sixteen-frame buffer into the machine that scores them. The
       laptop is the RTX 4050 the case study measured on. */
    render: (props) => <CctvAnalytics {...props} />,
    stageKind: 'bench',
    stage: { position: [0.66, 0, 0.0], rotation: [0, 0, 0], scale: 1 },
    inspect: { position: [0.08, -0.17, -0.03], rotation: [0, -0.9, 0], scale: 0.75 },
    distance: 0.9,
    lookHeight: 0.18,
    screen: { target: 'laptop', program: 'vision' },
    wave: 'noise',
    accent: '#f6a250',
  },
  {
    slug: 'wheelchair',
    render: (props) => <Wheelchair {...props} />,
    stageKind: 'room',
    /* Turned to face back toward the bench. The chair drives along its own
       +z, so this also decides which way it sets off — three-quarters on and
       coming gently toward the viewer, rather than reversing into the wall. */
    stage: { position: [0, 0, 0], rotation: [0, 2.52, 0], scale: 1 },
    // a 1.1m chair, so the inspection frame scales it DOWN
    inspect: { position: [0, 0, 0], rotation: [0, -0.5, 0], scale: 0.42 },
    distance: 3.7,
    lookHeight: 0.55,
    wave: 'pulse',
    accent: '#4fd6c0',
  },
];

export const deviceIndex = (slug: string) =>
  DEVICES.findIndex((d) => d.slug === slug);

export const deviceFor = (slug: string) =>
  DEVICES.find((d) => d.slug === slug) ?? null;

/** Indices of the chapters staged out in the room rather than on the bench.
 *  Anything that dims the bench, or lifts the room's lights, keys off this. */
export const ROOM_CHAPTERS = DEVICES.reduce<number[]>((acc, d, i) => {
  if (d.stageKind === 'room') acc.push(i);
  return acc;
}, []);

/** True while the reader is turned away from the bench. */
export const isRoomChapter = (i: number) => ROOM_CHAPTERS.includes(i);
