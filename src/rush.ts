/* NB29 #7: Sat0 Spire boss rush (after the epilogue). A Spire Gate by Sat0's relay sends Sensei through four
   floors of remembered bosses; the floor set and order are remixed every week. The timer runs only while you
   play (dialogue, menus and loading do not count). Weekly best = device-only (localStorage via bestKey); the result
   is shared through the existing share modal (no new API routes, the protected /api routes are untouched). */
export const FLOORS = 4;
export const weekKey = (d = new Date()) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = t.getUTCFullYear(); const w = Math.ceil(((+t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7); return `${y}-W${String(w).padStart(2, '0')}`; };
export function weeklyFloors(cands: string[], week: string): string[] { let h = 2166136261; for (const c of week) h = Math.imul(h ^ c.charCodeAt(0), 16777619); let x = (h >>> 0) || 1; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
  const a = [...cands]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, Math.min(FLOORS, a.length)); }
export interface RushEnv { best(k: string): number | null; setBest(k: string, v: number): void }
export class Rush {
  on = false; floors: string[] = []; i = 0; t = 0; week = ''; last: { t: number; best: boolean; week: string } | null = null;
  private hud: HTMLDivElement;
  constructor(private e: RushEnv) { this.hud = document.createElement('div'); this.hud.id = 'rushHud'; this.hud.setAttribute('role', 'status'); document.body.appendChild(this.hud); }
  start(floors: string[]) { this.on = true; this.floors = floors; this.i = 0; this.t = 0; this.week = weekKey(); this.paint(); }
  get world() { return this.on ? this.floors[this.i] : null; }
  tick(dt: number) { if (!this.on) return; this.t += dt; this.paint(); }
  /** a floor's boss fell: returns the next floor's world, or null when the rush is complete */
  floorDone(): string | null { if (!this.on) return null; this.i++; if (this.i < this.floors.length) { this.paint(); return this.floors[this.i]; }
    const k = 'rush.' + this.week, b = this.e.best(k), nb = b === null || this.t < b; if (nb) this.e.setBest(k, +this.t.toFixed(2)); this.last = { t: this.t, best: nb, week: this.week }; this.on = false; this.paint(); return null; }
  cancel() { if (!this.on) return; this.on = false; this.paint(); }
  bestNow() { return this.e.best('rush.' + weekKey()); }
  private paint() { document.body.classList.toggle('rush', this.on); this.hud.textContent = this.on ? `SPIRE RUSH · floor ${this.i + 1}/${this.floors.length} · ${this.t.toFixed(1)} s` : ''; }
  state() { return { on: this.on, floors: this.floors, i: this.i, t: this.t, last: this.last, week: weekKey(), best: this.bestNow() }; }
}
