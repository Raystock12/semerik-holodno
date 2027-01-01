// The song is the clock. Positions, contacts and input windows are in beats.
export const B = 3.78, D = 10 / 21, BEATS = 242, DURATION = BEATS * D, LANE = 1.48;
const { abs, sin, atan, exp, min, max, floor, PI } = Math;
export function clamp(x, a = 0, b = 1) { return min(b, max(a, x)); }
export function smooth(x) { x = clamp(x); return x * x * (3 - 2 * x); }
export function bell(x, w = .25) { return exp(-((x / w) ** 2)); }
export function ramp(a, b, x) { return smooth((x - a) / (b - a)); }
export function X(b) {
  return (5.95 * sin(.181*b + .45) + 3.27 * sin(.32*b - 1.42) + 2.5 * sin(.073*b))
    * ramp(5, 13, b) * ramp(238, 229, b);
}
export function yaw(b, h = .12) { return -atan((X(b+h) - X(b-h)) / (2*h*B)); }

export const zones = [
  [0, 'Лунный замок'], [48, 'Спящий город'], [96, 'Ледяные крыши'],
  [128, 'Хрустальный лес'], [160, 'Грибная долина'], [208, 'Последний мост']
];
export const checks = [0, 24, 48, 72, 96, 112, 128, 144, 160, 176, 192, 208, 224];
export function zone(b) {
  let i = zones.length - 1;
  while (i > 0 && b < zones[i][0]) i--;
  return zones[i][1];
}

// Each jump marks a takeoff and the height/material of the next platform.
export const jumps = [
  [8,.46,'castle'], [16,1.05,'cobble'], [20,1.52,'castle'],
  [28,1.2,'cobble'], [32,1.9,'castle'], [40,2.4,'bridge'], [44,1.55,'street'],
  [52,1.8,'street'], [60,2.3,'wallR'], [64,2.8,'cobble'], [68,1.85,'street'],
  [80,2.65,'cobble'], [84,3.37,'roof'], [92,3.1,'roof'],
  [100,3.57,'wallL'], [104,4.2,'roof'], [108,3.88,'roof'], [116,3.3,'roof'],
  [124,2.4,'bridge'], [132,1.97,'cobble'], [136,2.68,'bridge'], [140,2.35,'bridge'],
  [152,2.86,'bridge'], [156,2.0,'bridge'],
  [164,2.65,'shroom'], [168,3.36,'shroom'], [172,2.84,'bridge'],
  [180,3.38,'shroom'], [184,3.62,'shroom'], [188,3.18,'bridge'],
  [196,3.7,'shroom'], [200,2.85,'shroom'], [204,2.37,'bridge'],
  [212,2.77,'wallR'], [216,3.0,'castle'], [220,3.6,'castle'],
  [228,3.22,'cobble'], [232,3.89,'cobble'], [236,4.58,'end']
];
export const slides = [12, 36, 56, 76, 88, 120, 148, 194, 226];
export const switches = {
  4:-1, 25:0, 47:1, 50:0, 71:-1, 78:0, 90:1, 98:0, 111:-1, 114:0, 122:1, 130:0,
  143:-1, 150:0, 159:1, 162:0, 175:-1, 178:0, 191:1, 203:0, 207:-1, 210:0, 223:1
};
const gates = Object.keys(switches).map(Number);
const flips = new Set([16,32,52,84,108,136,168,184,204,220,236]);
const spins = new Set([28,44,80,92,124,152,172,196,228]);
export const events = [
  ...jumps.map(([t]) => [t, 'jump', 0]),
  ...slides.map(t => [t, 'slide', 0]),
  ...gates.map(t => [t, 'lane', switches[t]])
].sort((a,b) => a[0] - b[0]);

export const plats = [];
{
  let from = -12, height = 0, kind = 'castle';
  for (const [b, z, tag] of jumps) {
    plats.push([from, b + .32, height, kind]);
    from = b + 1.49;
    height = z;
    kind = tag;
  }
  plats.push([from, 258, height, kind]);
}
function nextPlatform(b) {
  let l = 0, r = plats.length - 1;
  while (l < r) {
    const m = (l + r) >> 1;
    if (plats[m][1] < b) l = m + 1;
    else r = m;
  }
  return l;
}
export function floor_at(b) {
  const p = plats[nextPlatform(b)];
  return p[0] <= b && b <= p[1] ? p[2] : null;
}
export function ground(b) {
  const i = nextPlatform(b), p = plats[i];
  if (b >= p[0] || i === 0) return p[2];
  const prev = plats[i-1];
  return prev[2] + (p[2] - prev[2]) * ramp(prev[1] - .12, p[0] + .1, b);
}
function wallSection(j, b) {
  return ramp(j+.65, j+1.98, b) * ramp(j+5.25, j+4.05, b);
}
export function wall(b) {
  return wallSection(60,b) - wallSection(100,b) + wallSection(212,b);
}
export function lane_width(b) { return LANE * (1 - abs(wall(b))); }
export function forced_lane(b) {
  for (let i = gates.length - 1; i >= 0; --i) if (b >= gates[i]) return switches[gates[i]];
  return 0;
}
export function at_shard(t, ln, z) { return [X(t) + ln * lane_width(t), t * B, z]; }
export function shard_path() {
  const out = [];
  for (let i = 2; i < 240; i++) {
    if (slides.includes(i) || gates.includes(i) || gates.includes(i+1) || checks.includes(i)) continue;
    if (i % 2 === 0 && !jumps.some(([j]) => abs(i-j) < 2.1)) continue;
    const mid = jumps.find(([j]) => j+1 === i);
    const h = mid ? (ground(mid[0]) + mid[1]) * .5 + 2.49 : ground(i) + .88;
    out.push([i, forced_lane(i), h]);
  }
  return out;
}
export const shards = shard_path();

export class Jump {
  constructor(start, end, z0, z1, height, trick, at) {
    Object.assign(this, {start, end, z0, z1, height, trick, at});
  }
  u(b) { return clamp((b - this.start) / (this.end - this.start)); }
  z(b) {
    const u = this.u(b);
    return this.z0 + (this.z1 - this.z0) * u + 4 * this.height * u * (1-u);
  }
}

const grace = {jump: .293, slide: .184, lane: .128};
const missText = {jump: 'Промах!', lane: 'Шипы!', slide: 'Удар!'};

export class Runner {
  constructor(mode = 'normal') {
    this.mode = mode;
    this.b = this.index = this.ice = this.gems = 0;
    this.combo = this.maxcombo = this.perfect = this.score = this.hits = this.misses = 0;
    this.jump = this.buffer = this.last_pos = this.gem_pos = null;
    this.slide_at = this.slide_end = this.lane_at = this.landed = this.lastmove = this.pick = -99;
    this.lane = this.x = this.from_x = this.z = this.fallz = 0;
    this.impact = this.recover = this.msg_time = -99;
    this.fall = this.failed = false;
    this.message = '';
    this.checkpoint = this.actions = 0;
    this.captured = new Set();
    this.save();
  }
  save() {
    // Positions, the input buffer and Jump objects are replaced as a whole.
    // Only the pickup set mutates in place and needs a fresh copy.
    const {snap, ...state} = this;
    this.snap = {...state, captured: new Set(this.captured)};
  }
  rewind() {
    const misses = this.misses;
    Object.assign(this, this.snap, {misses, captured: new Set(this.snap.captured)});
    this.combo = 0;
    this.failed = false;
    this.buffer = null;
    this.message = '';
    this.msg_time = this.lastmove = -99;
  }
  message_at(msg) { this.message = msg; this.msg_time = this.b; }
  slide() {
    return ramp(this.slide_at, this.slide_at + .22, this.b) *
           ramp(this.slide_end, this.slide_end - .23, this.b);
  }
  tap(action) {
    const b = this.b;
    if (this.failed || b >= 239.4) return;
    if (action === 'left' || action === 'right') {
      const lane = clamp(this.lane + (action === 'left' ? -1 : 1), -1, 1);
      if (lane !== this.lane) {
        this.lane = lane;
        this.from_x = this.x;
        this.lane_at = this.lastmove = b;
      }
      return;
    }
    if (b < this.recover - .12) return;
    if (this.jump) {
      if (this.jump.end - b < .36) this.buffer = [b, action];
      return;
    }
    if (action === 'slide') {
      if (this.slide_end > b + .17) return;
      this.slide_at = b - .04;
      this.slide_end = b + 1.50;
      return;
    }
    if (action !== 'jump' || this.slide_end > b + .28) return;
    const [target, kind] = events[this.index] || [999, null];
    if (floor_at(b) === null && (kind !== 'jump' || abs(b - target) > .32)) return;
    this.slide_end = -99;
    const assist = this.mode === 'normal' ? .73 : .60;
    const aimed = kind === 'jump' && b - target >= -assist && b - target <= .32;
    const end = aimed ? target + 2.04 : b + 1.74;
    const trick = aimed && flips.has(target) ? 'flip' : aimed && spins.has(target) ? 'spin' : '';
    const height = trick === 'flip' ? 1.77 : aimed ? 1.62 : 1.27;
    this.jump = new Jump(b, end, ground(b), ground(end), height, trick, aimed ? target : -1);
    this.actions++;
  }
  cue() {
    if (this.index === events.length) return ['', 100];
    const [t, k, s] = events[this.index], dt = t - this.b;
    if (k === 'lane') {
      if (this.lane === s) return ['', 100];
      return [this.lane < s ? 'right' : 'left', dt - .19];
    }
    if (k === 'jump' && this.jump && this.jump.at === t) return ['', 100];
    if (k === 'slide' && this.slide_at < t + .13 && this.slide_end > t + .2) return ['', 100];
    return [k, dt];
  }
  win(err, kind) {
    this.hits++;
    this.combo++;
    this.maxcombo = max(this.maxcombo, this.combo);
    const perfect = abs(err) < (kind === 'lane' ? .52 : .22);
    if (perfect) this.perfect++;
    this.score += floor((perfect ? 250 : 150) * (1 + min(4, floor(this.combo / 8)) * .25));
    this.message_at(perfect ? 'Идеально!' : 'В ритме!');
  }
  lose(kind, at) {
    this.combo = 0;
    this.misses++;
    this.message_at(missText[kind]);
    this.impact = this.b;
    this.fall = kind === 'jump';
    this.fallz = this.z;
    this.recover = at + (this.fall ? 1.82 : .74);
    this.jump = null;
    this.slide_end = -99;
    if (this.mode === 'hard') this.failed = true;
  }
  judge(t, k, s) {
    let success, when;
    if (k === 'jump') {
      success = this.jump && (this.jump.at === t || this.jump.end >= t + 1.53);
      when = this.jump ? this.jump.start : -99;
    } else if (k === 'slide') {
      success = this.slide() > .62 && !this.jump;
      when = this.slide_at + .11;
    } else {
      success = abs(this.x - s) < .54;
      when = this.lastmove + .63;
    }
    if (success) this.win(when - t, k);
    else this.lose(k, t);
  }
  step(b) {
    this.b = b;
    this.x = this.from_x + (this.lane - this.from_x) * ramp(this.lane_at, this.lane_at + .36, b);
    if (this.jump && b >= this.jump.end) {
      this.landed = this.jump.end;
      this.last_pos = [X(this.landed) + this.x * lane_width(b), this.landed * B, this.jump.z1];
      this.jump = null;
      if (this.buffer) {
        const [then, key] = this.buffer;
        this.buffer = null;
        if (b - then <= .39) this.tap(key);
      }
    }
    this.z = this.jump ? this.jump.z(b) : ground(b);
    if (this.index < events.length) {
      const [t,k,s] = events[this.index];
      if (b >= t + grace[k]) {
        this.judge(t,k,s);
        this.index++;
        if (this.failed) return;
      }
    }
    if (this.impact <= b && b < this.recover) {
      const age = b - this.impact;
      if (this.fall) {
        this.z = this.fallz - 5.8 * age ** 2;
        if (b > this.recover - .38) this.z = ground(b) + .41 * ramp(this.recover, this.recover - .38, b);
      } else {
        this.z = ground(b) + .19 * sin(age * PI / .62);
      }
    } else if (!this.jump && floor_at(b) === null && b >= this.recover && b < 238) {
      this.impact = b;
      this.fall = true;
      this.fallz = this.z;
      this.recover = b + 1.44;
    }
    if (this.ice < shards.length && b >= shards[this.ice][0]) {
      const [t, ln, z] = shards[this.ice];
      if (b >= this.recover && abs(this.x - ln) * lane_width(t) < .815 && abs(this.z + .88 - z) < 1.02) {
        this.gems++;
        this.score += 50;
        this.pick = b;
        this.gem_pos = at_shard(t, ln, z);
        this.captured.add(this.ice);
      }
      this.ice++;
    }
    if (this.checkpoint + 1 < checks.length && b >= checks[this.checkpoint + 1]) {
      this.checkpoint++;
      this.save();
    }
  }
  update(beat) {
    // Keep collision detection on small substeps, even on a missed frame.
    // Never cross a checkpoint in one step so the restart time stays exact.
    beat = min(BEATS, beat);
    while (this.b < beat - 1e-8 && !this.failed) {
      let next = min(beat, this.b + 1/64);
      if (this.checkpoint + 1 < checks.length) next = min(next, checks[this.checkpoint + 1]);
      this.step(next);
    }
  }
  status() {
    const [cue, until] = this.cue();
    return {
      score: this.score, gems: this.gems, total: shards.length, zone: zone(this.b),
      combo: this.combo, maxcombo: this.maxcombo, hits: this.hits, misses: this.misses,
      actions: events.length, perfect: this.perfect, feedback: this.message,
      age: (this.b - this.msg_time) * D, time: this.b * D, duration: DURATION,
      cue, until, mode: this.mode
    };
  }
}
