/* Everything in TobyVerse that can be shared, with its art direction and share copy:
   every journal (log) entry, every Memory Alcove scene and sat0 transmission, every world / Gate,
   every race record, and the player's journey. */
import { JOURNAL, SCRIPTS, TX, type Line } from '../story';
import { WORLDS, GATES } from '../worlds';
import { memoryScenes, memoryTx, orreryWorlds } from '../observatory';
import { MISSIONS } from '../missions';
import { ACT2_MISSIONS } from '../act2';
import { ACT3_MISSIONS } from '../act3';
import { ACT4_MISSIONS } from '../act4';
import { ACT6_MISSIONS } from '../act6';
import { ACT7_MISSIONS } from '../act7';
import { save, totalSpores, bestKey } from '../save';
import type { CardSpec } from './art';
import { plain } from './art';
import { LOG_ART, TX_ART, MEM_ART, lookOf, guessArt } from './recipes';
import { shareEnv, type ShareRef } from '../sharehook';

export interface ShareItem { ref: ShareRef; spec: CardSpec; text: string; file: string; on: boolean }
export const SITE = 'https://tobyverse.fun';
const ROMAN = ['', 'I', 'II', 'III', 'IV'];
/** NB56: "Archipelago of Deeds · Archipelago Gate Stone" → "Archipelago of Deeds · Gate Stone" (a key name that
    starts by repeating the world's own name drops that repeated word). */
export function dedupeShareTitle(title: string): string {
  const parts = title.split(' · ');
  if (parts.length !== 2) return title;
  const left = new Set(parts[0].toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 3 && w !== 'the'));
  const right = parts[1].split(/\s+/);
  if (right.length >= 3 && left.has(right[0].toLowerCase()) && /^gate$/i.test(right[1])) return parts[0] + ' · ' + right.slice(1).join(' ');
  return title;
}
const ECHO_STOP = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'on', 'to', 'at', 'one']);
const echoWords = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 2 && !ECHO_STOP.has(w));
/** NB56: a world subtitle that just echoes the world's name ("Seven Reeds" / "seven reeds, one pond") is left off the share text. */
const subtitleEchoes = (name: string, sub: string) => { const n = new Set(echoWords(name)); return echoWords(sub).some(w => n.has(w)); };
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** game text → share text: no key hints, no emoji-only noise, one line */
export const clean = (s: string) => s.replace(/\s*\((?:[A-Z]|Esc|Space|Shift|Tab)\)/g, '').replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
/** shorten to at most n chars: whole sentences when they carry enough of it, else a clean word cut with an ellipsis */
export const clip = (s: string, n: number, minFrac = 0.45) => { s = clean(s); if (s.length <= n) return s;
  const sents = s.match(/[^.!?…]+(?:[.!?…]+[”"’)]*|$)/g) ?? [s]; let acc = '';
  for (const t of sents) { const nx = (acc + t).trim(); if (nx.length > n) break; acc = nx + ' '; }
  acc = acc.trim(); if (acc.length >= n * minFrac) return acc;
  const cut = s.slice(0, n - 1), comma = Math.max(cut.lastIndexOf(', '), cut.lastIndexOf('; '));
  let out = cut.slice(0, comma >= n * 0.6 ? comma : Math.max(cut.lastIndexOf(' '), n * 0.6)).replace(/[,;:.\s]+$/, '');
  while (/\s(?:a|an|the|on|of|to|in|and|or|at|for|with|by|from|is|it|its|as|so|but)$/i.test(out)) out = out.replace(/\s+\S+$/, '');
  return out.replace(/[,;:\s]+$/, '') + '…'; };
/** X counts every URL as 23; keep the whole post well under 280 */
const TWEET = 280 - 24 - 8;   // X counts the link as 23 and each emoji as 2: keep a safe margin
export function fitTweet(t: string) { return t.length <= TWEET ? t : t.slice(0, TWEET - 1) + '…'; }

// ---------- per-card links: https://tobyverse.fun/s/<kind>/<id> (a big image card on X, iMessage, Discord, Telegram, Farcaster) ----------
export const URL_KIND: Record<string, string> = { memory: 'memory', log: 'journal', world: 'world', race: 'race', journey: 'journey' };
export const cardSlug = (ref: ShareRef) => ref.kind === 'journey' ? 'sensei-hasu' : slug(ref.id);
export const cardPath = (ref: ShareRef) => `${URL_KIND[ref.kind]}/${cardSlug(ref)}`;
export const cardUrl = (ref: ShareRef) => `${SITE}/s/${cardPath(ref)}`;

const allMissions = () => [...MISSIONS, ...ACT2_MISSIONS, ...ACT3_MISSIONS, ...ACT4_MISSIONS, ...ACT6_MISSIONS, ...ACT7_MISSIONS];
const ctx = () => { const e = shareEnv(); return { worlds: WORLDS, save, bossBeaten: (id: string) => e?.bossBeaten(id) ?? !!save.flags['boss:' + id], elder: () => e?.elder() ?? false, known: (id: string) => e?.known(id) ?? true, gateOpen: (id: string) => e?.gateOpen(id) ?? !!save.gates[id] } as any; };

/** the line of a scene that best carries it: a narrator / Sensei / Hasu line of a good length */
export function bestLine(lines: Line[]): string {
  const ok = lines.filter(l => l.text && l.text.length > 12);
  const pick = ok.find(l => (l.who === 'narrator' || l.who === 'sensei' || l.who === 'hasu') && l.text.length >= 40 && l.text.length <= 190) ?? ok.find(l => l.text.length <= 200) ?? ok[0] ?? lines[0];
  return pick ? clean(pick.text) : '';
}

// ---------- memories ----------
type MemInfo = { world?: string; mood?: CardSpec['mood']; act?: number; boss?: string };
function memInfo(): Record<string, MemInfo> {
  const m: Record<string, MemInfo> = {};
  for (const w of orreryWorlds(WORLDS)) { const act = Math.min(4, w.act ?? 1);
    if (w.enterScript) m[w.enterScript] = { world: w.id, mood: 'arrive', act };
    if (w.boss?.intro) m[w.boss.intro] = { world: w.id, mood: 'guardian', act, boss: w.boss.kind };
    if (w.boss?.win) m[w.boss.win] = { world: w.id, mood: 'victory', act, boss: w.boss.kind };
    if (w.keyScript) m[w.keyScript] = { world: w.id, mood: 'key', act }; }
  return m;
}
function memRecipe(key: string, inf: MemInfo | undefined): string {
  if (MEM_ART[key]) return MEM_ART[key];
  if (!inf?.world) return guessArt(key);
  const L = lookOf(inf.world), ov = L.ov ?? '';
  if (inf.mood === 'guardian') return `${L.pal} ${L.fg} | boss:${inf.boss} | ${ov} glitch`;
  if (inf.mood === 'victory') return `${L.pal} ${L.fg} | boss:${inf.boss}@0.9 | ${ov}`;
  if (inf.mood === 'key') return `${L.pal} ${L.fg} | gate@0.95 runes@0.62 | ${ov}`;
  return `${L.pal} ${L.fg} | ${L.land.replace(/@[\d.]+/, '')}@0.8 pad@0.55 ${L.extra ?? ''} | ${ov}`;
}
export function memoryItems(): ShareItem[] {
  const info = memInfo(); const out: ShareItem[] = [];
  for (const s of memoryScenes(ctx())) {
    const inf = info[s.key]; let quote = ''; try { quote = bestLine(s.lines() || []); } catch { quote = ''; }
    const title = dedupeShareTitle(s.title); const act = inf?.act;
    const spec: CardSpec = { key: 'memory:' + s.key, kind: 'memory', kicker: `Memory${act ? ' · Act ' + ROMAN[act] : ''}`, title, quote, recipe: memRecipe(s.key, inf), mood: inf?.mood === 'guardian' || inf?.mood === 'victory' ? inf.mood : undefined,
      witness: !/\b(sensei|hasu|duo)\b/.test(memRecipe(s.key, inf)), meta: inf?.world ? WORLDS[inf.world]?.subtitle?.replace(/^World \d · |^Act [IV]+ · /, '') : 'the Memory Alcove' };
    const text = fitTweet(`A memory from TobyVerse: ${plain(title)} 🌀\n\n#TobyWorld`);   // the scene's words are on the card itself
    out.push({ ref: { kind: 'memory', id: s.key }, spec, text, file: `tobyverse-memory-${slug(s.key)}.png`, on: s.on });
  }
  for (const t of memoryTx(ctx())) {
    const [title, recipe] = TX_ART[t.key] ?? [t.key, 'sat0 void | spiral'];
    const spec: CardSpec = { key: 'memory:tx-' + t.key, kind: 'memory', kicker: 'sat0 Transmission', title, quote: t.text.replace(/\n/g, ' · '), recipe, meta: 'heard on the relay' };
    const text = fitTweet(`sat0 // transmission: ${plain(title)} 🌀\n\nHeard in TobyVerse. #TobyWorld`);
    out.push({ ref: { kind: 'memory', id: 'tx-' + t.key }, spec, text, file: `tobyverse-memory-tx-${slug(t.key)}.png`, on: t.on });
  }
  return out;
}

// ---------- journal / log ----------
const worldOfLog: Record<string, string> = { still: 'hub', gatekey: 'pond', warden: 'pond', rune2: 'sporegrove', sentinel: 'sporegrove', forge: 'emberreach', forgeboss: 'emberreach', rune3: 'emberreach', rift: 'rift', shadowface: 'rift', beyond: 'beyond', rune4: 'beyond', cairnboss: 'waystone', mimicboss: 'mossmere', windboss: 'meadow', roninboss: 'reeds', spoof: 'drift', wyrmboss: 'frostveil', scarabboss: 'sunfield', cubeboss: 'vault', tollboss: 'toll', rootboss: 'root', smithboss: 'echoes', eaterboss: 'epoch', antiboss: 'current', dimmerboss: 'nebula', counterfeiter: 'deeds', lasttoll: 'continent', echostrike: 'echoes', starstring: 'nebula' };
export function logItems(): ShareItem[] {
  const have = new Set(save.journal);
  return JOURNAL.map(e => {
    const w = worldOfLog[e.id] ?? (WORLDS[e.id] ? e.id : undefined); const act = w ? Math.min(4, WORLDS[w]?.act ?? 1) : undefined;
    const spec: CardSpec = { key: 'log:' + e.id, kind: 'log', kicker: `Journal${act && w !== 'hub' ? ' · Act ' + ROMAN[act] : ''}`, title: e.title, quote: clean(e.body), recipe: LOG_ART[e.id] ?? guessArt(e.title + ' ' + e.body), meta: w && WORLDS[w] && WORLDS[w].name !== e.title && w !== e.id ? WORLDS[w].name : undefined };
    const text = fitTweet(`New journal entry in TobyVerse 📜 ${plain(e.title)}\n\n#TobyWorld`);
    return { ref: { kind: 'log', id: e.id }, spec, text, file: `tobyverse-log-${slug(e.id)}.png`, on: have.has(e.id) } as ShareItem;
  });
}

// ---------- worlds / Gates ----------
export function worldItems(generic = false): ShareItem[] {
  const c = ctx();
  return orreryWorlds(WORLDS).filter(w => w.id !== 'beyond' || true).map(w => {
    const L = lookOf(w.id); const tot = w.orbs.filter(o => o.kind === 'spore').length, got = generic ? 0 : (save.spores[w.id] || []).length; const open = !generic && !!c.gateOpen(w.id);
    const gate = GATES.find(g => g.world === w.id); const act = Math.min(4, w.act ?? 1);
    const lore = JOURNAL.find(j => j.id === w.id);
    const spec: CardSpec = { key: `world:${w.id}:${open ? 1 : 0}:${got}`, kind: 'world', kicker: generic ? `World · Act ${ROMAN[act]}` : open ? 'Gate opened' : 'World discovered', title: w.name, quote: lore ? clean(lore.body) : clean(w.subtitle),
      meta: generic ? `${tot} Lotus Spores to find${w.keyName ? ' · ' + w.keyName : ''}` : `Act ${ROMAN[act]} · ${got} / ${tot} Lotus Spores${open && w.keyName ? ' · ' + w.keyName + ' found' : ''}`, recipe: `${L.pal} ${L.fg === 'interior' ? 'void' : L.fg} | planet:${L.planet} ${L.land.replace(/@[\d.]+/, '')}@0.45 | ${L.ov ?? ''}` };
    const sub = clean(w.subtitle.replace(/^World \d · |^Act [IV]+ · /, ''));
    const text = fitTweet(open ? `${gate?.name ?? w.name} is open ✦ ${got}/${tot} Lotus Spores gathered in TobyVerse.\n\nSensei and Hasu keep walking. #TobyWorld`
      : `Found a new world in TobyVerse: ${w.name}${sub && !subtitleEchoes(w.name, sub) ? ' 🪐 ' + sub : ''}.\n\n#TobyWorld`);
    return { ref: { kind: 'world', id: w.id }, spec, text, file: `tobyverse-world-${slug(w.id)}.png`, on: !!c.known(w.id) } as ShareItem;
  });
}

// ---------- race records ----------
export function raceBest(key: string) { try { return +(localStorage.getItem(bestKey(key)) || 0); } catch { return 0; } }
export function raceItems(generic = false): ShareItem[] {
  const out: ShareItem[] = [];
  for (const d of allMissions()) d.objectives.forEach((o, i) => {
    if (o.kind !== 'race') return; const key = `${d.id}:${i}`; const best = generic ? 0 : raceBest(key); const w = WORLDS[d.world]; const L = lookOf(d.world);
    const spec: CardSpec = { key: `race:${key}:${best}`, kind: 'race', kicker: best ? 'Race record' : 'Race', title: d.title, big: best ? `${best.toFixed(1)} s` : undefined, quote: best ? `${o.label} · ${w?.name ?? ''}` : clean(d.blurb),
      meta: `${w?.name ?? ''} · ${o.spots.length} rings · ${o.time} s clock`, recipe: `${L.pal} ${L.fg === 'void' ? 'void' : L.fg} | raceRings ${L.land.replace(/@[\d.]+/, '')}@0.5 | speed` };
    const text = fitTweet(best ? `${best.toFixed(1)} s on “${d.title}” in ${w?.name ?? 'TobyVerse'} 🏁 Can you beat my time?\n\n#TobyWorld` : `Racing the rings of “${d.title}” in ${w?.name ?? 'TobyVerse'} 🏁\n\n#TobyWorld`);
    out.push({ ref: { kind: 'race', id: key }, spec, text, file: `tobyverse-race-${slug(key)}.png`, on: best > 0 || !!save.missions.done[d.id] });
  });
  return out;
}

// ---------- the journey ----------
export function journeyItem(generic = false): ShareItem {
  const ws = Object.values(WORLDS).filter(w => w.id !== 'hub' && w.id !== 'observatory' && !w.soon && !w.dev);
  const visited = ws.filter(w => save.flags['enter:' + w.id] || save.spores[w.id]?.length || (w.id === 'beyond' ? !!save.flags.rune4 : !!save.gates[w.id]) || (w.id === 'summerland' && !!save.flags.fifthRuneFound) || (w.id === 'rift' && !!save.flags.riftDone)).length;
  const gates = GATES.filter(g => g.world === 'beyond' ? !!save.flags.rune4 : !!save.gates[g.world]).length, sp = totalSpores(), keepers = save.keepers.length, logs = save.journal.length;
  const spec: CardSpec = { key: `journey:${sp}:${gates}:${visited}:${keepers}:${logs}`, kind: 'journey', kicker: 'My journey', title: 'Sensei & Hasu', recipe: 'jade curve | duo | fireflies sporesFloat',
    stats: [['spore', String(sp), sp === 1 ? 'Lotus Spore' : 'Lotus Spores'], ['gate', `${gates} / ${GATES.length}`, 'Gates open'], ['world', `${visited} / ${ws.length}`, 'worlds explored'], ['keeper', String(keepers), keepers === 1 ? 'Keeper met' : 'Keepers met'], ['log', `${logs} / ${JOURNAL.length}`, 'journal entries']] };
  if (generic) spec.stats = undefined, spec.kicker = 'TobyVerse · The Quantum Spiral', spec.quote = 'A bushido toad and a lotus-born companion, hopping planet to planet across the Quantum Spiral. Gather Lotus Spores, open the Gates and remember what the pond forgot.';
  const text = fitTweet(`My TobyVerse journey so far 🌀🍃\n\n✦ ${sp} Lotus Spores\n◆ ${gates}/${GATES.length} Gates open\n🪐 ${visited} worlds explored\n\nSensei and Hasu keep walking. #TobyWorld`);
  return { ref: { kind: 'journey', id: 'me' }, spec, text, file: 'tobyverse-journey.png', on: true };
}

export function allItems(): ShareItem[] { return [...memoryItems(), ...logItems(), ...worldItems(), ...raceItems(), journeyItem()]; }
/** the player-neutral version of every card: the art behind each /s/<kind>/<id> link (no personal times or counts) */
export function staticItems(): ShareItem[] { return [...memoryItems(), ...logItems(), ...worldItems(true), ...raceItems(true), journeyItem(true)]; }
/** link-preview copy for a card: its title and a clean one-or-two sentence description */
export function cardMeta(it: ShareItem) {
  const q = it.spec.quote ? clip(it.spec.quote, 190, 0.12) : '';
  const k = it.ref.kind; const title = `${plain(it.spec.title)} · TobyVerse`;
  const description = (q ? (/[.!?…”"’)]$/.test(q) ? q : q + '.') : k === 'race' ? 'A ring race in TobyVerse.' : 'Play TobyVerse, the Quantum Spiral.');
  return { path: cardPath(it.ref), title, description, alt: `TobyVerse art card: ${plain(it.spec.title)}` };
}
export function findItem(ref: ShareRef): ShareItem | null {
  const list = ref.kind === 'memory' ? memoryItems() : ref.kind === 'log' ? logItems() : ref.kind === 'world' ? worldItems() : ref.kind === 'race' ? raceItems() : [journeyItem()];
  return list.find(i => i.ref.id === ref.id) ?? (ref.kind === 'journey' ? list[0] : null);
}
export { SCRIPTS, TX };
