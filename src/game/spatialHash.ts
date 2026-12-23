// High-performance Spatial Hash Grid + Zero-GC Object Pools for thousands of entities & particles

export interface SpatialEntity {
  id: number;
  x: number;
  y: number;
  radius: number;
  alive: boolean;
}

export class SpatialHash<T extends SpatialEntity> {
  private cellSize: number;
  private buckets = new Map<number, T[]>();
  private poolArrays: T[][] = [];

  constructor(cellSize = 96) {
    this.cellSize = cellSize;
  }

  private hashCell(cx: number, cy: number): number {
    // Cantors / bit-packed integer hash for zero string allocations
    return ((cx + 32768) << 16) ^ (cy + 32768);
  }

  clear() {
    for (const arr of this.buckets.values()) {
      arr.length = 0;
      this.poolArrays.push(arr);
    }
    this.buckets.clear();
  }

  insert(entity: T) {
    const cx = Math.floor(entity.x / this.cellSize);
    const cy = Math.floor(entity.y / this.cellSize);
    const key = this.hashCell(cx, cy);
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = this.poolArrays.pop() ?? [];
      this.buckets.set(key, bucket);
    }
    bucket.push(entity);
  }

  queryRadius(x: number, y: number, radius: number, out: T[]): T[] {
    out.length = 0;
    const minCx = Math.floor((x - radius) / this.cellSize);
    const maxCx = Math.floor((x + radius) / this.cellSize);
    const minCy = Math.floor((y - radius) / this.cellSize);
    const maxCy = Math.floor((y + radius) / this.cellSize);

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.buckets.get(this.hashCell(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          if (!e.alive) continue;
          const dx = e.x - x;
          const dy = e.y - y;
          const r = radius + e.radius;
          if (dx * dx + dy * dy <= r * r) {
            out.push(e);
          }
        }
      }
    }
    return out;
  }
}

export interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'pixel' | 'smoke' | 'spark' | 'blood' | 'bone' | 'shell' | 'ring' | 'flame' | 'debris';
  gravity: number;
  rot: number;
  vrot: number;
}

export class ParticlePool {
  readonly items: PooledParticle[];
  private cursor = 0;
  readonly capacity: number;

  constructor(capacity = 900) {
    this.capacity = capacity;
    this.items = new Array(capacity);
    for (let i = 0; i < capacity; i++) {
      this.items[i] = {
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 3,
        life: 0,
        maxLife: 1,
        color: '#fff',
        kind: 'pixel',
        gravity: 0,
        rot: 0,
        vrot: 0,
      };
    }
  }

  clear() {
    for (let i = 0; i < this.capacity; i++) {
      this.items[i].active = false;
    }
  }

  spawn(opts: Omit<PooledParticle, 'active' | 'maxLife'>) {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.capacity;
    p.active = true;
    p.x = opts.x;
    p.y = opts.y;
    p.z = opts.z;
    p.vx = opts.vx;
    p.vy = opts.vy;
    p.vz = opts.vz;
    p.size = opts.size;
    p.life = opts.life;
    p.maxLife = opts.life;
    p.color = opts.color;
    p.kind = opts.kind;
    p.gravity = opts.gravity;
    p.rot = opts.rot;
    p.vrot = opts.vrot;
  }
}

export interface PooledDamageNumber {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  isCrit: boolean;
}

export class DamageNumberPool {
  readonly items: PooledDamageNumber[];
  private cursor = 0;

  constructor(capacity = 140) {
    this.items = new Array(capacity);
    for (let i = 0; i < capacity; i++) {
      this.items[i] = {
        active: false,
        x: 0,
        y: 0,
        vy: 0,
        text: '',
        color: '#fff',
        life: 0,
        maxLife: 0.7,
        isCrit: false,
      };
    }
  }

  clear() {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
  }

  spawn(x: number, y: number, amount: number, isCrit: boolean, color?: string) {
    const d = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    d.active = true;
    d.x = x + (Math.random() - 0.5) * 14;
    d.y = y - 14;
    d.vy = isCrit ? -64 : -42;
    d.text = isCrit ? `${amount}!` : `${amount}`;
    d.color = color ?? (isCrit ? '#fbbf24' : '#f8fafc');
    d.life = isCrit ? 0.8 : 0.58;
    d.maxLife = d.life;
    d.isCrit = isCrit;
  }
}

export interface GroundDecal {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  color: string;
  kind: 'blood' | 'scorch' | 'acid' | 'crater';
  life: number;
  maxLife: number;
  angle: number;
  seed: number;
}

export class DecalPool {
  readonly items: GroundDecal[];
  private cursor = 0;

  constructor(capacity = 320) {
    this.items = new Array(capacity);
    for (let i = 0; i < capacity; i++) {
      this.items[i] = {
        active: false,
        x: 0,
        y: 0,
        radius: 10,
        color: '#7f1d1d',
        kind: 'blood',
        life: 0,
        maxLife: 18,
        angle: 0,
        seed: i * 17 + 3,
      };
    }
  }

  clear() {
    for (let i = 0; i < this.items.length; i++) {
      this.items[i].active = false;
    }
  }

  spawn(
    x: number,
    y: number,
    radius: number,
    color: string,
    kind: GroundDecal['kind'],
    life = 18,
    angle = Math.random() * Math.PI * 2
  ) {
    const d = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    d.active = true;
    d.x = x;
    d.y = y;
    d.radius = radius;
    d.color = color;
    d.kind = kind;
    d.life = life;
    d.maxLife = life;
    d.angle = angle;
    d.seed = ((Math.round(x * 13) ^ Math.round(y * 31) ^ this.cursor) >>> 0) + 1;
  }
}
