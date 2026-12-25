// All vouchers and who used them. One Durable Object, so two people taking the last place at the same moment
// cannot both get it (KV cannot promise that).
import { DurableObject } from 'cloudflare:workers';
import { claimOutcome, voucherKey, type NewVoucher, type Voucher } from './voucher';

type Row = { key: string; code: string; game: string; note: string; days: number | null; max: number; last: number | null; off: number; created: number };

export class Vouchers extends DurableObject {
  private sql = this.ctx.storage.sql;

  constructor(ctx: DurableObjectState, env: unknown) {
    super(ctx, env as never);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS voucher (key TEXT PRIMARY KEY, code TEXT NOT NULL, game TEXT NOT NULL, note TEXT NOT NULL, days INTEGER, max INTEGER NOT NULL, last INTEGER, off INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL) WITHOUT ROWID`);
    this.sql.exec(`CREATE TABLE IF NOT EXISTS claim (key TEXT NOT NULL, device TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (key, device)) WITHOUT ROWID`);
  }

  private find(code: string): Voucher | null {
    const key = voucherKey(code);
    const r = key ? this.sql.exec<Row>('SELECT * FROM voucher WHERE key = ?', key).toArray()[0] : undefined;
    return r ? { ...r, off: !!r.off } : null;
  }
  private used(key: string): number {
    return this.sql.exec<{ n: number }>('SELECT COUNT(*) AS n FROM claim WHERE key = ?', key).one().n;
  }
  private at(key: string, device: string): number | null {
    return this.sql.exec<{ at: number }>('SELECT at FROM claim WHERE key = ? AND device = ?', key, device).toArray()[0]?.at ?? null;
  }

  async claim(game: string, code: string, device: string, now: number) {
    const v = this.find(code);
    const at = v && this.at(v.key, device);
    const r = claimOutcome(v, game, v ? this.used(v.key) : 0, at, now);
    if (r.ok && v && at === null) this.sql.exec('INSERT INTO claim (key, device, at) VALUES (?, ?, ?)', v.key, device, now);
    return r.ok ? { ...r, code: v!.code } : r;
  }

  /** Whether a device that entered the code before may still use it. Takes no place. */
  async check(game: string, code: string, device: string, now: number): Promise<{ status: 'ok' | 'revoked' | 'expired' | 'unknown'; until?: number | null }> {
    const v = this.find(code);
    const at = v && this.at(v.key, device);
    if (!v || v.game !== game || at === null) return { status: 'unknown' };
    if (v.off) return { status: 'revoked' };
    const r = claimOutcome(v, game, 0, at, now);
    return r.ok ? { status: 'ok', until: r.until } : { status: 'expired' };
  }

  async create(game: string, n: NewVoucher, now: number): Promise<boolean> {
    if (this.find(n.code)) return false;
    this.sql.exec('INSERT INTO voucher (key, code, game, note, days, max, last, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', voucherKey(n.code)!, n.code, game, n.note, n.days, n.max, n.last, now);
    return true;
  }
  async turn(game: string, code: string, off: boolean): Promise<boolean> {
    const v = this.find(code);
    if (!v || v.game !== game) return false;
    this.sql.exec('UPDATE voucher SET off = ? WHERE key = ?', off ? 1 : 0, v.key);
    return true;
  }
  async list(game: string) {
    return this.sql.exec<Row & { used: number }>('SELECT v.*, (SELECT COUNT(*) FROM claim c WHERE c.key = v.key) AS used FROM voucher v WHERE game = ? ORDER BY created DESC LIMIT 500', game).toArray().map((r) => ({ code: r.code, note: r.note, days: r.days, max: r.max, last: r.last, off: !!r.off, created: r.created, used: r.used }));
  }
}
