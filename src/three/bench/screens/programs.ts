/* ============================================================================
   programs — what the bench screens are actually running
   ----------------------------------------------------------------------------
   The chapters without a physical object are software: an OTA pipeline, a
   lifecycle database, a detection model. Their subject is a console, so the
   camera turns to a screen and the screen runs the thing.

   These are drawn on a 2D canvas rather than in GLSL, deliberately. A shader
   can fake the *look* of a console but not its content, and it is exactly the
   content — device IDs ticking over, a rollout stalling and retrying, a
   confidence figure moving — that makes a screen read as software doing work
   rather than as an animated texture.

   Every program is a pure function of elapsed time. No frame-to-frame state
   means a chapter re-entered from any direction always shows a coherent
   console, and a program can be scrubbed or restarted without bookkeeping.
   ========================================================================== */

export interface ScreenProgram {
  id: string;
  /** Draw one frame. `t` is seconds since this program became active. */
  draw(ctx: CanvasRenderingContext2D, t: number, w: number, h: number): void;
}

/* --- shared helpers ------------------------------------------------------- */

const MONO = '"SF Mono", Menlo, Consolas, monospace';
const SANS = '"Helvetica Neue", Arial, sans-serif';

const INK = '#e6edf3';
const DIM = 'rgba(203,216,227,0.45)';
const FAINT = 'rgba(203,216,227,0.16)';
const CYAN = '#3fe0d0';
const AMBER = '#f6a250';
const RED = '#ff5a49';
const GREEN = '#63d98a';

/** deterministic 0..1 from an integer */
function hash(n: number): number {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function ground(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#070a0f';
  ctx.fillRect(0, 0, w, h);
}

/** Window chrome: title bar with a status dot and a right-aligned clock. */
function chrome(
  ctx: CanvasRenderingContext2D,
  w: number,
  title: string,
  right: string,
  accent: string,
) {
  const barH = Math.round(w * 0.042);
  ctx.fillStyle = '#0c131d';
  ctx.fillRect(0, 0, w, barH);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(barH * 0.62, barH / 2, barH * 0.14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = INK;
  ctx.font = `600 ${Math.round(barH * 0.42)}px ${SANS}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(title, barH * 1.1, barH / 2 + 1);

  ctx.fillStyle = DIM;
  ctx.font = `500 ${Math.round(barH * 0.38)}px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(right, w - barH * 0.6, barH / 2 + 1);
  ctx.textAlign = 'left';

  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, barH, w, 1);
  return barH;
}

function bar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  frac: number,
  color: string,
) {
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
}

/** mm:ss from seconds, so the clock in the title bar actually advances */
function clock(t: number) {
  const s = Math.floor(t) % 60;
  const m = Math.floor(t / 60) % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/* ============================================================================
   OTA rollout — device-management
   ----------------------------------------------------------------------------
   A staged firmware rollout across a fleet: units download, verify, and come
   back on the new version, a few fail integrity and retry, and the batch
   progresses. This is the pipeline the chapter describes, watched from the
   dashboard side.
   ==========================================================================*/

const OTA_COLS = 12;
const OTA_ROWS = 6;
const OTA_TILES = OTA_COLS * OTA_ROWS;

type OtaState = 'pending' | 'download' | 'verify' | 'failed' | 'done';

function otaState(i: number, t: number): { state: OtaState; progress: number } {
  const start = hash(i) * 16;
  const dl = 3 + hash(i + 900) * 4;
  const verify = 1.1;
  // one in nine units fails its integrity check the first time and retries
  const flaky = hash(i + 1700) < 0.11;
  const failAt = start + dl;
  const retryGap = 1.8;

  let local = t - start;
  if (local < 0) return { state: 'pending', progress: 0 };

  if (flaky) {
    if (local < dl) return { state: 'download', progress: local / dl };
    if (local < dl + 0.5) return { state: 'failed', progress: 1 };
    if (local < dl + 0.5 + retryGap) return { state: 'pending', progress: 0 };
    local -= dl + 0.5 + retryGap;
  }
  if (local < dl) return { state: 'download', progress: local / dl };
  if (local < dl + verify) return { state: 'verify', progress: (local - dl) / verify };
  return { state: 'done', progress: 1 };
  void failAt;
}

const OTA_COLORS: Record<OtaState, string> = {
  pending: 'rgba(203,216,227,0.13)',
  download: CYAN,
  verify: AMBER,
  failed: RED,
  done: GREEN,
};

/** A rollout takes about 26s to reach every unit. The program loops a little
 *  after that, so a reader who arrives late still sees it running rather than
 *  a wall of finished tiles. */
const OTA_CYCLE = 32;

export const otaProgram: ScreenProgram = {
  id: 'ota',
  draw(ctx, tRaw, w, h) {
    const t = tRaw % OTA_CYCLE;
    ground(ctx, w, h);
    const barH = chrome(ctx, w, 'Fleet · firmware rollout', clock(t), CYAN);

    const pad = w * 0.035;
    const top = barH + pad;

    // --- headline: target version and batch ---
    ctx.fillStyle = DIM;
    ctx.font = `500 ${Math.round(w * 0.0185)}px ${MONO}`;
    ctx.fillText('TARGET', pad, top + w * 0.014);
    ctx.fillStyle = INK;
    ctx.font = `700 ${Math.round(w * 0.038)}px ${SANS}`;
    ctx.fillText('v1.4.2', pad, top + w * 0.055);

    ctx.fillStyle = DIM;
    ctx.font = `500 ${Math.round(w * 0.0185)}px ${MONO}`;
    ctx.fillText('BATCH', pad + w * 0.16, top + w * 0.014);
    ctx.fillStyle = INK;
    ctx.font = `700 ${Math.round(w * 0.038)}px ${SANS}`;
    ctx.fillText('EU-03', pad + w * 0.16, top + w * 0.055);

    // --- tallies ---
    let done = 0;
    let failed = 0;
    let active = 0;
    for (let i = 0; i < OTA_TILES; i++) {
      const s = otaState(i, t).state;
      if (s === 'done') done++;
      else if (s === 'failed') failed++;
      else if (s !== 'pending') active++;
    }

    const stats: [string, string, string][] = [
      ['UPDATED', `${done}`, GREEN],
      ['IN FLIGHT', `${active}`, CYAN],
      ['RETRYING', `${failed}`, failed ? RED : DIM],
    ];
    stats.forEach(([label, value, color], i) => {
      const x = w - pad - (2 - i) * w * 0.135 - w * 0.09;
      ctx.fillStyle = DIM;
      ctx.font = `500 ${Math.round(w * 0.0165)}px ${MONO}`;
      ctx.fillText(label, x, top + w * 0.014);
      ctx.fillStyle = color;
      ctx.font = `700 ${Math.round(w * 0.038)}px ${SANS}`;
      ctx.fillText(value, x, top + w * 0.055);
    });

    // --- overall progress ---
    const py = top + w * 0.078;
    bar(ctx, pad, py, w - pad * 2, w * 0.008, done / OTA_TILES, CYAN);
    ctx.fillStyle = DIM;
    ctx.font = `500 ${Math.round(w * 0.016)}px ${MONO}`;
    ctx.fillText(
      `${Math.round((done / OTA_TILES) * 100)}%  ·  ${done}/${OTA_TILES} units`,
      pad,
      py + w * 0.028,
    );

    // --- the fleet grid ---
    const gridTop = py + w * 0.05;
    const gridH = h - gridTop - pad * 1.6;
    const cellW = (w - pad * 2) / OTA_COLS;
    const cellH = gridH / OTA_ROWS;
    const inset = cellW * 0.09;

    for (let i = 0; i < OTA_TILES; i++) {
      const col = i % OTA_COLS;
      const row = Math.floor(i / OTA_COLS);
      const x = pad + col * cellW + inset;
      const y = gridTop + row * cellH + inset;
      const cw = cellW - inset * 2;
      const ch = cellH - inset * 2;
      const { state, progress } = otaState(i, t);

      ctx.fillStyle = 'rgba(255,255,255,0.035)';
      ctx.fillRect(x, y, cw, ch);
      ctx.strokeStyle = state === 'pending' ? FAINT : OTA_COLORS[state];
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);

      // unit id
      ctx.fillStyle = state === 'pending' ? FAINT : 'rgba(230,237,243,0.7)';
      ctx.font = `500 ${Math.round(cellW * 0.2)}px ${MONO}`;
      ctx.fillText(`MM-${String(101 + i).padStart(3, '0')}`, x + cw * 0.08, y + ch * 0.3);

      // state strip
      if (state === 'download') {
        bar(ctx, x + cw * 0.08, y + ch * 0.6, cw * 0.84, ch * 0.13, progress, CYAN);
      } else if (state === 'verify') {
        bar(ctx, x + cw * 0.08, y + ch * 0.6, cw * 0.84, ch * 0.13, 1, AMBER);
      } else if (state === 'done') {
        ctx.fillStyle = GREEN;
        ctx.font = `600 ${Math.round(cellW * 0.19)}px ${MONO}`;
        ctx.fillText('v1.4.2', x + cw * 0.08, y + ch * 0.72);
      } else if (state === 'failed') {
        ctx.fillStyle = RED;
        ctx.font = `600 ${Math.round(cellW * 0.19)}px ${MONO}`;
        ctx.fillText('CRC FAIL', x + cw * 0.08, y + ch * 0.72);
      } else {
        ctx.fillStyle = FAINT;
        ctx.font = `500 ${Math.round(cellW * 0.19)}px ${MONO}`;
        ctx.fillText('v1.3.9', x + cw * 0.08, y + ch * 0.72);
      }
    }
  },
};

/* ============================================================================
   Device records — lifecycle-database
   ----------------------------------------------------------------------------
   The record view on the station's own display (devices/RecordsStation):
   a unit's label is read, the lookup runs, and that device's row comes up —
   SIM and IMEI, customer, installation, configuration, service history. The
   fields are the ones the case study names; every value is illustrative, and
   the identifiers are masked the way an operations screen should mask them.

   Drawn by the station itself, off its own clock, so a record lands on the
   screen at the moment the read reaches it. Sized for a small panel.
   ==========================================================================*/

const VIOLET = '#8f7bf0';
const LIFECYCLE_CYCLE = 6;
/* phase of the cycle at which the read reaches the screen (the station's
   TO_SCREEN window) and the fields populate */
const QUERY_TYPED = 1.5;
const RESULT_AT = 3.4;

interface DeviceRecord {
  serial: string;
  product: string;
  imei: string;
  iccid: string;
  customer: string;
  install: [string, string];
  config: [string, string];
  firmware: string;
  history: [string, string][];
}

const RECORDS: DeviceRecord[] = [
  {
    // the unit on the bench: this serial is printed on its label
    serial: 'MM-01-0000189',
    product: 'VTM300 tracker',
    imei: '3567 •••• •••• 214',
    iccid: '8996 •••• •••• •••• 307',
    customer: 'Fleet customer · C-0412',
    install: ['Installed', GREEN],
    config: ['Applied · profile 12', GREEN],
    firmware: 'v1.4.2',
    history: [
      ['Provisioned', '2025-10-21'],
      ['SIM activated', '2025-10-22'],
      ['Assigned to customer', '2025-10-28'],
      ['Installed in vehicle', '2025-11-04'],
      ['Config updated', '2025-11-19'],
    ],
  },
  {
    serial: 'MM-01-0000204',
    product: 'VTM300 tracker',
    imei: '3567 •••• •••• 562',
    iccid: '8996 •••• •••• •••• 118',
    customer: 'Fleet customer · C-0412',
    install: ['Pending install', AMBER],
    config: ['Pending', AMBER],
    firmware: 'v1.4.2',
    history: [
      ['Provisioned', '2025-10-21'],
      ['SIM activated', '2025-10-23'],
      ['Assigned to customer', '2025-11-02'],
    ],
  },
  {
    serial: 'TC-08-0000031',
    product: 'Target-control node',
    imei: '—',
    iccid: '—',
    customer: 'Range customer · R-0107',
    install: ['Installed', GREEN],
    config: ['Applied · lane 3', GREEN],
    firmware: 'v2.1.0',
    history: [
      ['Provisioned', '2025-08-12'],
      ['Installed on range', '2025-08-30'],
      ['Firmware updated', '2025-10-06'],
    ],
  },
  {
    serial: 'MM-01-0000117',
    product: 'VTM300 tracker',
    imei: '3567 •••• •••• 093',
    iccid: '8996 •••• •••• •••• 744',
    customer: 'Fleet customer · C-0388',
    install: ['In support', RED],
    config: ['Applied · profile 9', GREEN],
    firmware: 'v1.4.1',
    history: [
      ['Provisioned', '2025-07-02'],
      ['Installed in vehicle', '2025-07-19'],
      ['Support case opened', '2025-11-12'],
      ['Returned to bench', '2025-11-20'],
    ],
  },
];

export const lifecycleProgram: ScreenProgram = {
  id: 'lifecycle',
  draw(ctx, t, w, h) {
    ground(ctx, w, h);
    const barH = chrome(ctx, w, 'Device records · MySQL', clock(t), VIOLET);

    const cycle = Math.floor(t / LIFECYCLE_CYCLE);
    const phase = t % LIFECYCLE_CYCLE;
    const rec = RECORDS[cycle % RECORDS.length];
    const pad = w * 0.032;
    const top = barH + pad * 0.7;

    // --- the lookup, typed as the scanner reads the label ---------------
    const qh = w * 0.05;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(pad, top, w - pad * 2, qh);
    const query = `SELECT * FROM devices WHERE serial = '${rec.serial}';`;
    const typed = Math.round(clamp01((phase - 0.4) / (QUERY_TYPED - 0.4)) * query.length);
    ctx.font = `500 ${Math.round(w * 0.023)}px ${MONO}`;
    ctx.fillStyle = INK;
    ctx.fillText(query.slice(0, typed), pad + w * 0.014, top + qh * 0.64);
    const status =
      phase < QUERY_TYPED ? 'scanning…' : phase < RESULT_AT ? 'querying…' : '1 row · 3 ms';
    ctx.fillStyle = phase < RESULT_AT ? AMBER : GREEN;
    ctx.textAlign = 'right';
    ctx.fillText(status, w - pad - w * 0.014, top + qh * 0.64);
    ctx.textAlign = 'left';

    const ready = phase >= RESULT_AT;
    const reveal = (k: number) => (ready ? clamp01((phase - RESULT_AT - k * 0.08) / 0.25) : 0);

    // --- the record ------------------------------------------------------
    const cardTop = top + qh + pad * 0.7;
    const cardW = (w - pad * 3) * 0.56;
    const cardH = h - cardTop - pad * 0.6 - w * 0.042;
    ctx.fillStyle = 'rgba(143,123,240,0.06)';
    ctx.fillRect(pad, cardTop, cardW, cardH);
    ctx.strokeStyle = 'rgba(143,123,240,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad + 0.5, cardTop + 0.5, cardW - 1, cardH - 1);

    const fields: [string, string, string?][] = [
      ['DEVICE', rec.serial],
      ['PRODUCT', rec.product],
      ['IMEI', rec.imei],
      ['SIM ICCID', rec.iccid],
      ['CUSTOMER', rec.customer],
      ['INSTALLATION', rec.install[0], rec.install[1]],
      ['CONFIG STATE', rec.config[0], rec.config[1]],
      ['FIRMWARE', rec.firmware],
    ];
    const rowH = cardH / (fields.length + 0.6);
    fields.forEach(([k, v, chip], i) => {
      const y = cardTop + rowH * (i + 0.95);
      ctx.fillStyle = DIM;
      ctx.font = `500 ${Math.round(w * 0.019)}px ${MONO}`;
      ctx.fillText(k, pad + w * 0.016, y);
      const a = reveal(i);
      const vx = pad + cardW * 0.36;
      if (a <= 0) {
        // skeleton while the row is on its way
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(vx, y - w * 0.018, cardW * (0.3 + hash(i + 40) * 0.25), w * 0.02);
        return;
      }
      ctx.globalAlpha = a;
      if (chip) {
        ctx.fillStyle = chip;
        ctx.beginPath();
        ctx.arc(vx + w * 0.008, y - w * 0.008, w * 0.0075, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = i === 0 ? '#ffffff' : INK;
      ctx.font = `${i === 0 ? 700 : 500} ${Math.round(w * (i === 0 ? 0.028 : 0.022))}px ${MONO}`;
      ctx.fillText(v, vx + (chip ? w * 0.024 : 0), y);
      ctx.globalAlpha = 1;
    });

    // --- service history ------------------------------------------------
    const hx = pad * 2 + cardW;
    ctx.fillStyle = DIM;
    ctx.font = `600 ${Math.round(w * 0.019)}px ${MONO}`;
    ctx.fillText('SERVICE HISTORY', hx, cardTop + w * 0.024);
    const lineX = hx + w * 0.01;
    const step = Math.min((cardH - w * 0.06) / 4.6, w * 0.08);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(lineX - 0.5, cardTop + w * 0.055, 1, step * (rec.history.length - 1) + 1);
    rec.history.forEach(([what, when], i) => {
      const a = reveal(fields.length + i);
      const y = cardTop + w * 0.055 + i * step;
      ctx.globalAlpha = a > 0 ? a : 0.25;
      ctx.fillStyle = a > 0 ? (i === rec.history.length - 1 ? VIOLET : 'rgba(143,123,240,0.6)') : FAINT;
      ctx.beginPath();
      ctx.arc(lineX, y, w * 0.008, 0, Math.PI * 2);
      ctx.fill();
      if (a > 0) {
        ctx.fillStyle = INK;
        ctx.font = `500 ${Math.round(w * 0.024)}px ${SANS}`;
        ctx.fillText(what, lineX + w * 0.026, y + w * 0.006);
        ctx.fillStyle = DIM;
        ctx.font = `500 ${Math.round(w * 0.018)}px ${MONO}`;
        ctx.fillText(when, lineX + w * 0.026, y + w * 0.032);
      }
      ctx.globalAlpha = 1;
    });

    // --- what the database is made of, along the bottom ------------------
    ctx.fillStyle = 'rgba(7,10,15,0.9)';
    ctx.fillRect(0, h - w * 0.042, w, w * 0.042);
    ctx.fillStyle = DIM;
    ctx.font = `500 ${Math.round(w * 0.0175)}px ${MONO}`;
    ctx.fillText(
      'devices · sims · customers · installations · config_state · service_history',
      pad,
      h - w * 0.015,
    );
  },
};

function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

/* ============================================================================
   Live inference — violence-detection
   ----------------------------------------------------------------------------
   The console on the RTX 4050 laptop: the feed, the rolling clip buffer the
   model reads (16 frames · 112² · stride 2), and the score over time — raw,
   smoothed, and the 0.285 decision threshold tuned on validation.

   What it shows is the ROBUST part: a raw score that spikes over the line on
   a single clip and a smoothed score that does not follow it, so the alert
   state stays clear. The feed is an empty room with neutral standing shapes;
   no boxes round people, no identities, nothing depicted. The model scores
   clips. It does not identify anyone.
   ==========================================================================*/

const THRESHOLD = 0.285;

/** Raw clip score at time `t`: a low baseline with clip-to-clip jitter and an
 *  occasional one-clip spike over the threshold. Pure in `t`. */
function rawScore(t: number) {
  const clip = Math.floor(t * 4);
  const jitter = (hash(clip) - 0.5) * 0.07;
  const drift = 0.03 * Math.sin(t * 0.37) + 0.02 * Math.sin(t * 1.3);
  // a spike roughly every eleven seconds, lasting about half a second
  const k = Math.floor(t / 11);
  const at = k * 11 + 4 + hash(k + 300) * 4;
  const spike = Math.exp(-((t - at) ** 2) / 0.035) * (0.2 + hash(k + 400) * 0.08);
  return Math.max(0.01, 0.09 + drift + jitter + spike);
}

/** Moving average over the last 1.6s of clips — the temporal smoothing. */
function smoothScore(t: number) {
  let s = 0;
  const n = 8;
  for (let i = 0; i < n; i++) s += rawScore(t - i * 0.2);
  return s / n;
}

export const visionProgram: ScreenProgram = {
  id: 'vision',
  draw(ctx, t, w, h) {
    ground(ctx, w, h);
    const barH = chrome(ctx, w, 'Violence detection · live inference', clock(t), AMBER);

    const pad = w * 0.025;
    const chartH = h * 0.27;
    const feedTop = barH + pad;
    const feedW = w * 0.6;
    const feedH = h - feedTop - chartH - pad * 2.2;
    const stripH = feedH * 0.17;
    const viewH = feedH - stripH - pad * 0.5;

    // --- the feed: an empty room, two neutral standing shapes ------------
    ctx.fillStyle = '#0b1016';
    ctx.fillRect(pad, feedTop, feedW, viewH);
    const horizon = feedTop + viewH * 0.34;
    ctx.fillStyle = '#0e141c';
    ctx.fillRect(pad, horizon, feedW, feedTop + viewH - horizon);
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad, feedTop, feedW, viewH);
    ctx.clip();
    ctx.strokeStyle = 'rgba(150,180,210,0.1)';
    ctx.lineWidth = 1;
    for (let i = -3; i <= 9; i++) {
      ctx.beginPath();
      ctx.moveTo(pad + feedW * (i / 6), feedTop + viewH);
      ctx.lineTo(pad + feedW * 0.5 + (i - 3) * feedW * 0.028, horizon);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      const y = horizon + Math.pow(i / 6, 2.2) * (feedTop + viewH - horizon);
      ctx.beginPath();
      ctx.moveTo(pad, y);
      ctx.lineTo(pad + feedW, y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(180,200,220,0.28)';
    for (let i = 0; i < 2; i++) {
      // drifting slowly across the room on two lines
      const u = 0.5 + 0.36 * Math.sin(t * (0.05 + i * 0.03) * Math.PI * 2 + i * 2.1);
      const lane = 0.62 + i * 0.22;
      const fx = pad + feedW * (0.1 + u * 0.8);
      const fy = feedTop + viewH * lane;
      const fh = viewH * (0.22 + i * 0.07);
      ctx.beginPath();
      ctx.arc(fx, fy - fh, fh * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(fx - fh * 0.1, fy - fh * 0.86, fh * 0.2, fh * 0.86);
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(8,12,18,0.8)';
    ctx.fillRect(pad + w * 0.01, feedTop + w * 0.01, w * 0.15, w * 0.03);
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(pad + w * 0.024, feedTop + w * 0.025, w * 0.005, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = `600 ${Math.round(w * 0.0155)}px ${MONO}`;
    ctx.fillText('CAM 01 · LIVE', pad + w * 0.036, feedTop + w * 0.031);

    // --- the clip buffer the model reads -------------------------------
    const stripTop = feedTop + viewH + pad * 0.5;
    const cells = 16;
    const gap = w * 0.004;
    const labelW = feedW * 0.24;
    const cell = Math.min(stripH * 0.82, (feedW - labelW - gap * cells) / cells);
    ctx.fillStyle = DIM;
    ctx.font = `600 ${Math.round(w * 0.0135)}px ${MONO}`;
    ctx.fillText('CLIP BUFFER', pad, stripTop + stripH * 0.38);
    ctx.font = `500 ${Math.round(w * 0.0125)}px ${MONO}`;
    ctx.fillText('16 × 112² · stride 2', pad, stripTop + stripH * 0.78);
    const frames = t / 0.42;
    const hop = Math.floor(frames) % 4 === 0 && frames % 1 < 0.6;
    for (let i = 0; i < cells; i++) {
      const x = pad + labelW + i * (cell + gap);
      const newest = i === cells - 1;
      ctx.fillStyle = hop ? 'rgba(246,162,80,0.32)' : newest ? 'rgba(203,216,227,0.3)' : 'rgba(203,216,227,0.1)';
      ctx.fillRect(x, stripTop + (stripH - cell) / 2, cell, cell);
      ctx.strokeStyle = hop ? AMBER : FAINT;
      ctx.strokeRect(x + 0.5, stripTop + (stripH - cell) / 2 + 0.5, cell - 1, cell - 1);
    }

    // --- model panel ---------------------------------------------------
    const px = pad * 2 + feedW;
    const pw = w - px - pad;
    const raw = rawScore(t);
    const smooth = smoothScore(t);
    const rows: [string, string, string?][] = [
      ['MODEL', 'R(2+1)D-18'],
      ['GPU', 'RTX 4050 Laptop · 6 GB'],
      ['CLIP LATENCY', '12.7 ms (mean)'],
      ['THRESHOLD', THRESHOLD.toFixed(3)],
      ['RAW SCORE', raw.toFixed(3), raw > THRESHOLD ? AMBER : INK],
      ['SMOOTHED', smooth.toFixed(3), smooth > THRESHOLD ? AMBER : INK],
    ];
    const rowH = feedH / (rows.length + 2.4);
    rows.forEach(([k, v, color], i) => {
      const y = feedTop + rowH * (i + 0.8);
      ctx.fillStyle = DIM;
      ctx.font = `500 ${Math.round(w * 0.0145)}px ${MONO}`;
      ctx.fillText(k, px, y);
      ctx.fillStyle = color ?? INK;
      ctx.font = `600 ${Math.round(w * 0.0185)}px ${MONO}`;
      ctx.fillText(v, px, y + w * 0.022);
    });
    // the alert state, behind hysteresis
    const sy = feedTop + rowH * (rows.length + 0.75);
    const sh = rowH * 1.35;
    ctx.fillStyle = 'rgba(99,217,138,0.1)';
    ctx.fillRect(px, sy, pw, sh);
    ctx.strokeStyle = 'rgba(99,217,138,0.6)';
    ctx.strokeRect(px + 0.5, sy + 0.5, pw - 1, sh - 1);
    ctx.fillStyle = DIM;
    ctx.font = `500 ${Math.round(w * 0.0135)}px ${MONO}`;
    ctx.fillText('ALERT STATE · HYSTERESIS', px + w * 0.012, sy + sh * 0.36);
    ctx.fillStyle = GREEN;
    ctx.font = `700 ${Math.round(w * 0.024)}px ${SANS}`;
    ctx.fillText('CLEAR', px + w * 0.012, sy + sh * 0.8);

    // --- score over time -----------------------------------------------
    const cy = h - chartH - pad * 1.3;
    const cx = pad;
    const cw = w - pad * 2;
    const ch = chartH;
    ctx.fillStyle = '#080c12';
    ctx.fillRect(cx, cy, cw, ch);
    const span = 24; // seconds of history across the chart
    const yOf = (v: number) => cy + ch - (Math.min(v, 0.6) / 0.6) * ch * 0.86 - ch * 0.07;
    // threshold
    const ty = yOf(THRESHOLD);
    ctx.strokeStyle = 'rgba(255,90,73,0.75)';
    ctx.setLineDash([w * 0.008, w * 0.006]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, ty);
    ctx.lineTo(cx + cw, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,90,73,0.9)';
    ctx.font = `600 ${Math.round(w * 0.0135)}px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(`threshold ${THRESHOLD}`, cx + cw - w * 0.01, ty - w * 0.008);
    ctx.textAlign = 'left';
    // raw
    ctx.strokeStyle = 'rgba(246,162,80,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let x = 0; x <= cw; x += 3) {
      const tt = t - span + (x / cw) * span;
      const y = yOf(tt < 0 ? 0.09 : rawScore(tt));
      x === 0 ? ctx.moveTo(cx + x, y) : ctx.lineTo(cx + x, y);
    }
    ctx.stroke();
    // smoothed
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let x = 0; x <= cw; x += 4) {
      const tt = t - span + (x / cw) * span;
      const y = yOf(tt < 0 ? 0.09 : smoothScore(tt));
      x === 0 ? ctx.moveTo(cx + x, y) : ctx.lineTo(cx + x, y);
    }
    ctx.stroke();
    ctx.fillStyle = DIM;
    ctx.font = `600 ${Math.round(w * 0.0135)}px ${MONO}`;
    ctx.fillText('P(VIOLENCE) · RAW', cx + w * 0.01, cy + w * 0.022);
    ctx.fillStyle = AMBER;
    ctx.fillText('SMOOTHED', cx + w * 0.17, cy + w * 0.022);
    if (raw > THRESHOLD) {
      ctx.fillStyle = 'rgba(8,12,18,0.85)';
      ctx.fillRect(cx + cw * 0.5, cy + w * 0.008, cw * 0.47, w * 0.026);
      ctx.fillStyle = INK;
      ctx.font = `500 ${Math.round(w * 0.013)}px ${MONO}`;
      ctx.fillText('one-clip spike · smoothed below threshold · no alert', cx + cw * 0.51, cy + w * 0.026);
    }

    // --- footer --------------------------------------------------------
    ctx.fillStyle = DIM;
    ctx.font = `500 ${Math.round(w * 0.0125)}px ${MONO}`;
    ctx.fillText('clip-level classifier · does not identify people', cx, h - pad * 0.3);
  },
};

/* ============================================================================
   Live route — mymo2
   ----------------------------------------------------------------------------
   The fleet console watching the unit that is sitting on the bench: a track
   being laid down point by point, with a geofence and the fix quality.
   ==========================================================================*/

/** A closed-ish wandering path, generated once and revealed over time. */
function routePoints(w: number, h: number, top: number) {
  const pts: [number, number][] = [];
  let x = w * 0.16;
  let y = top + (h - top) * 0.78;
  for (let i = 0; i < 46; i++) {
    const a = hash(i * 3 + 1) * Math.PI * 2;
    const step = w * 0.035;
    // biased so the track generally travels right and up across the view
    x += Math.cos(a) * step * 0.6 + step * 0.55;
    y += Math.sin(a) * step * 0.85 - step * 0.22;
    x = Math.max(w * 0.08, Math.min(w * 0.92, x));
    y = Math.max(top + (h - top) * 0.12, Math.min(h * 0.94, y));
    pts.push([x, y]);
  }
  return pts;
}

export const routeProgram: ScreenProgram = {
  id: 'route',
  draw(ctx, t, w, h) {
    ground(ctx, w, h);
    const barH = chrome(ctx, w, 'MYMO2 · live track', clock(t), CYAN);

    // map ground
    ctx.fillStyle = '#080d14';
    ctx.fillRect(0, barH, w, h - barH);
    ctx.strokeStyle = 'rgba(120,160,200,0.08)';
    ctx.lineWidth = 1;
    const step = w / 26;
    for (let x = step; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, barH); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = barH + step; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const pts = routePoints(w, h, barH);
    const head = Math.min(pts.length - 1, (t * 2.6) % (pts.length + 14));

    // geofence around the origin
    ctx.strokeStyle = 'rgba(63,224,208,0.35)';
    ctx.setLineDash([w * 0.012, w * 0.01]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pts[0][0], pts[0][1], w * 0.11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // travelled track
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const whole = Math.floor(head);
    for (let i = 0; i <= whole; i++) {
      i === 0 ? ctx.moveTo(pts[i][0], pts[i][1]) : ctx.lineTo(pts[i][0], pts[i][1]);
    }
    let hx = pts[0][0];
    let hy = pts[0][1];
    if (whole < pts.length - 1) {
      const f = head - whole;
      hx = pts[whole][0] + (pts[whole + 1][0] - pts[whole][0]) * f;
      hy = pts[whole][1] + (pts[whole + 1][1] - pts[whole][1]) * f;
      ctx.lineTo(hx, hy);
    } else {
      hx = pts[whole][0];
      hy = pts[whole][1];
    }
    ctx.stroke();

    // breadcrumbs
    ctx.fillStyle = 'rgba(63,224,208,0.5)';
    for (let i = 0; i <= whole; i += 4) {
      ctx.beginPath();
      ctx.arc(pts[i][0], pts[i][1], 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // the vehicle marker, with a pulse
    const pulse = (t % 1.4) / 1.4;
    ctx.strokeStyle = `rgba(63,224,208,${(1 - pulse) * 0.6})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx, hy, w * 0.012 + pulse * w * 0.05, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(hx, hy, w * 0.009, 0, Math.PI * 2);
    ctx.fill();

    // telemetry strip
    const panelW = w * 0.24;
    ctx.fillStyle = 'rgba(8,12,18,0.86)';
    ctx.fillRect(w - panelW - w * 0.02, barH + w * 0.02, panelW, w * 0.15);
    const rows: [string, string][] = [
      ['SPEED', `${(38 + 26 * Math.abs(Math.sin(t * 0.4))).toFixed(0)} km/h`],
      ['FIX', '3D · 11 sats'],
      ['LINK', 'LTE · -71 dBm'],
      ['IGN', 'ON'],
    ];
    rows.forEach(([k, v], i) => {
      const y = barH + w * 0.05 + i * w * 0.031;
      ctx.fillStyle = DIM;
      ctx.font = `500 ${Math.round(w * 0.0155)}px ${MONO}`;
      ctx.fillText(k, w - panelW - w * 0.008, y);
      ctx.fillStyle = INK;
      ctx.font = `600 ${Math.round(w * 0.017)}px ${MONO}`;
      ctx.fillText(v, w - panelW + w * 0.07, y);
    });
  },
};

/* ============================================================================
   Range control — shooting-range
   ----------------------------------------------------------------------------
   The operator console: lanes, target positions, and the RF link the chapter
   is about. The physical animation for this chapter is the carrier on the
   rail; this is what is driving it.
   ==========================================================================*/

export const rangeProgram: ScreenProgram = {
  id: 'range',
  draw(ctx, t, w, h) {
    ground(ctx, w, h);
    const barH = chrome(ctx, w, 'Range control · lanes', clock(t), AMBER);

    const pad = w * 0.035;
    const lanes = 5;
    const laneH = (h - barH - pad * 2.4) / lanes;

    for (let i = 0; i < lanes; i++) {
      const y = barH + pad + i * laneH;
      const phase = t * (0.24 + i * 0.055) + i * 1.3;
      // carriers run out and back along their lane
      const u = 0.5 - 0.46 * Math.cos(phase);
      const trackX = pad + w * 0.13;
      const trackW = w - trackX - pad - w * 0.16;

      ctx.fillStyle = DIM;
      ctx.font = `600 ${Math.round(w * 0.018)}px ${MONO}`;
      ctx.fillText(`LANE ${i + 1}`, pad, y + laneH * 0.58);

      // the rail
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(trackX, y + laneH * 0.5 - 1.5, trackW, 3);
      // distance ticks
      ctx.fillStyle = FAINT;
      for (let d = 0; d <= 5; d++) {
        ctx.fillRect(trackX + (trackW * d) / 5, y + laneH * 0.5 - 7, 1, 14);
      }

      // the carrier
      const cx = trackX + u * trackW;
      ctx.fillStyle = i === 2 ? AMBER : CYAN;
      ctx.fillRect(cx - w * 0.008, y + laneH * 0.5 - laneH * 0.24, w * 0.016, laneH * 0.48);

      // readouts
      ctx.fillStyle = INK;
      ctx.font = `500 ${Math.round(w * 0.0165)}px ${MONO}`;
      ctx.fillText(`${(u * 50).toFixed(1)} m`, w - pad - w * 0.12, y + laneH * 0.45);
      ctx.fillStyle = Math.sin(phase * 6) > -0.3 ? GREEN : DIM;
      ctx.font = `500 ${Math.round(w * 0.0155)}px ${MONO}`;
      ctx.fillText('ACK', w - pad - w * 0.12, y + laneH * 0.75);
    }

    // link status
    ctx.fillStyle = 'rgba(7,10,15,0.9)';
    ctx.fillRect(0, h - w * 0.038, w, w * 0.038);
    ctx.fillStyle = DIM;
    ctx.font = `500 ${Math.round(w * 0.0175)}px ${MONO}`;
    ctx.fillText(
      `XBEE API · 5 nodes · retries ${Math.floor(t / 6) % 3}  ·  OTA idle`,
      w * 0.035,
      h - w * 0.014,
    );
  },
};

/* --- registry ------------------------------------------------------------ */

export const PROGRAMS = {
  ota: otaProgram,
  lifecycle: lifecycleProgram,
  vision: visionProgram,
  route: routeProgram,
  range: rangeProgram,
} as const;

export type ProgramId = keyof typeof PROGRAMS;
