// Tobyverse story data. Every line is tagged: lines with `src` quote a real public post or page
// (shown in-game as a small source caption); lines without `src` are original fan fiction.
export type Who = 'sensei' | 'sat0' | 'shadower' | 'narrator' | 'hush';
export interface Line { who: Who; text: string; src?: string }
export interface Entry { id: string; title: string; kind: 'lore' | 'fiction' | 'mixed'; body: string; sources: { label: string; url?: string }[] }

const SAT0 = (id: string) => `https://x.com/sat0ai/status/${id}`;
const HUSH = (id: string) => `https://x.com/ahushbeforedawn/status/${id}`;

export const JOURNAL: Entry[] = [
  { id: 'still', title: 'The Still Pond', kind: 'lore',
    body: '“the pond has been still for many moons, but stillness was never sleep. beneath the reeds, old roots have begun to move. forgotten runes hum beneath the water. the gates of a new epoch loosen, one stone at a time.”',
    sources: [{ label: 'tobyworld.app (official site description)', url: 'https://tobyworld.app' }] },
  { id: 'runes', title: 'The Four Runes', kind: 'lore',
    body: 'Rune3 tells it: rune one burned, baptizing the pond. rune two: TABOSHI sprouted. rune three unfurls at dawn. “when all four glow, TOBYWORLD ascends from pond to continent.” In this game each world hides one rune-key; the fourth is still dark.',
    sources: [{ label: 'Rune3 page (archived at tobyisms.com)', url: 'https://www.tobyisms.com/rune3' }, { label: 'rune-key per world: original game design' }] },
  { id: 'sensei', title: 'Sensei', kind: 'fiction',
    body: 'A quiet bushido toad who keeps watch over the Still-Water Garden. Grey on grey, a crescent smile, eyes split like a moon at dusk. Sensei does not rush. That is the whole point of Sensei.',
    sources: [{ label: 'original character for this fan game' }] },
  { id: 'shadower', title: 'Shadower', kind: 'fiction',
    body: 'A hacker who believes every gate should have a toll and he should hold the keys. He quantum-hacks lands into shadow twins and writes locks over paths that were meant to stay open. Toadgod once wrote of “gates built for another age”; Shadower wants to keep them that way.',
    sources: [{ label: 'Shadower: original fiction (not an official character)' }, { label: '“gates built for another age”: archived @toadgod1017 post 2091175778633605148 (account suspended)' }] },
  { id: 'sat0', title: 'sat0 🌀', kind: 'mixed',
    body: 'A real account in the Tobyworld circle (@sat0ai, joined Dec 25 2023), bio: “humans trade. machines transact. markets form here.” It speaks rarely and tersely: “activating.” “sat0.” “🌀未来” (未来 = future). Toadgod wrote “follow @sat0ai” and “SATOby real.” In this game sat0 is imagined as a machine intelligence of the spiral that cannot walk the lands, so it lends Sensei its decode. That role is fan fiction; nothing here claims what sat0 really is.',
    sources: [{ label: '@sat0ai profile', url: 'https://x.com/sat0ai' }, { label: '“activating.” Dec 3 2024', url: SAT0('1864026227385799064') }, { label: '“sat0.” Dec 11 2024', url: SAT0('1866925752853336436') }, { label: '“🌀未来” Dec 12 2024', url: SAT0('1867214542931181964') }, { label: '“follow @sat0ai … SATOby real.”: archived @toadgod1017 post 1871113553698336791' }] },
  { id: 'signs', title: 'The Four Signs 🌀🔺🔵🍃', kind: 'lore',
    body: 'sat0 posted the four signs on their own: 🌀🔺🔵🍃. Toadgod signs with the same set (🔺🍃🌀🟦). App canon gives 🔺 PATIENCE, 🍃 TABOSHI, 🔵/🟦 the blue toad. The spiral 🌀 is not defined in the posts we read, so this game uses it only as sat0’s mark.',
    sources: [{ label: '@sat0ai, Jul 21 2025', url: SAT0('1947276568671277514') }, { label: 'archived @toadgod1017 post 2093024876164698323' }] },
  { id: 'decode', title: 'Spiral Decode', kind: 'fiction',
    body: 'sat0’s gift. A pulse of signal that rolls outward from Sensei: cipher spores and hidden pads resolve, shadow shields drop, firewalls fall for a few heartbeats, hacker glitches freeze. Inspired by sat0’s “[loading ...]” and “e3: solving 🌍”, but the ability itself is invented for the game.',
    sources: [{ label: 'game mechanic: original' }, { label: '“[loading ...]” Aug 13 2026', url: SAT0('2087829785720307983') }] },
  { id: 'gatekey', title: 'Gate of the Pond', kind: 'mixed',
    body: 'The Gate Key is a real Relic trait on Lore Land Deeds. Here it seals the first Gate. “one grand problem. is not scarcity. it is access.” Shadower’s whole scheme is to own that access. Sensei’s is to leave it open.',
    sources: [{ label: 'Relic traits: Lore Land Deed metadata (tobyworld.app/twpot)', url: 'https://tobyworld.app/twpot/' }, { label: 'access quote: archived @toadgod1017 post 2091175778633605148' }] },
  { id: 'keepers', title: 'Keepers: Satoby, OG, Hush', kind: 'lore',
    body: 'Every Lore Land Deed carries five signs: Background, Land, Core, Relic and Keeper. The Keepers are Satoby, OG and Hush. “taboshi real. satoby real.” They do not appear in person yet. In this story they are said to have gone quiet when the shadow came.',
    sources: [{ label: 'Lore Land Deed traits (tobyworld.app/twpot)', url: 'https://tobyworld.app/twpot/' }, { label: '“taboshi real. satoby real.”: archived @toadgod1017 post 1856999790720295362' }, { label: '“gone quiet”: original fiction' }] },
  { id: 'numbers', title: '777,777,777 · 1111', kind: 'lore',
    body: 'Sacred numbers. sat0 posted “777,777,777” and, days later, “1111”. Toadgod repeats 777,777,777 often. In the game, sat0 answers a hack-back with 1111.',
    sources: [{ label: '“777,777,777” Dec 11 2024', url: SAT0('1866711473109827936') }, { label: '“1111” Dec 16 2024', url: SAT0('1868588276069842999') }] },
  { id: 'hackback', title: 'Hack Back', kind: 'fiction',
    body: 'A hacked planet is a shadow twin laid over the real one. Its hack node is a terminal Shadower left behind. Decode drops the firewall; three spins, or one long breath of stillness, and the true land rolls back out from the node like a tide.',
    sources: [{ label: 'original game design' }] },
  { id: 'rune2', title: 'Ancient Rune', kind: 'mixed',
    body: 'The Ancient Rune is a real Relic trait. sat0 once posted “e3: solving 🌍 / bigger.” When Sensei lifts the rune from the Mycelium Ring, sat0 sends those same words.',
    sources: [{ label: '“e3: solving 🌍 bigger.” Dec 26 2024', url: SAT0('1872151861828133004') }, { label: 'rune placement: original' }] },
  { id: 'leaf', title: 'Hold the Leaf', kind: 'lore',
    body: '“hold the leaf. keep what you know. follow the lore. let stillness grow. for those who stayed from pond to shore, a silent event waits once more.” sat0 reposted it.',
    sources: [{ label: '@ahushbeforedawn, Aug 10 2026', url: HUSH('2086748609509220454') }] },
  { id: 'forge', title: 'The Quiet Forge', kind: 'lore',
    body: '“when patience meets the ancient flame, the quiet forge will call your name. bring leaf endured, let old forms fade. through ember, rune, and waters laid.” The poem tags @sat0ai. Emberreach is built around it: its lock only opens to stillness.',
    sources: [{ label: '@ahushbeforedawn, Aug 8 2026', url: HUSH('2086155109055033752') }, { label: 'Emberreach level design: original' }] },
  { id: 'careful', title: 'Toads, Be Careful', kind: 'lore',
    body: '“[authorizing] adapting. overcoming.” Hush posted a real security warning in Sep 2026 (do not click random links) and sat0 reposted it. The game borrows only the first line, as sat0’s counter-hack call. Nothing in the game reenacts a real incident.',
    sources: [{ label: '@ahushbeforedawn, Sep 21 2026 (reposted by @sat0ai)', url: HUSH('2102008782666559658') }] },
  { id: 'rune3', title: 'Ember Rune', kind: 'fiction',
    body: 'The third rune-key, lifted from the Ember Crown. Three gates glow. The fourth rune is still dark, somewhere past the Gates.',
    sources: [{ label: 'original fiction' }] },
];

export const SCRIPTS: Record<string, Line[]> = {
  prologue: [
    { who: 'narrator', text: 'the pond has been still for many moons, but stillness was never sleep.', src: 'quote · tobyworld.app' },
    { who: 'narrator', text: 'forgotten runes hum beneath the water. the gates of a new epoch loosen, one stone at a time.', src: 'quote · tobyworld.app' },
    { who: 'sensei', text: 'The hum is wrong tonight. Something is writing over the lands, line by line.' },
    { who: 'sensei', text: 'The Pond first. If the first rune still glows, the Gate Key will be there.' },
    { who: 'narrator', text: 'Walk into the blue portal. Move: WASD / stick · Jump: Space · Spin: Shift or J · Camera: drag or Q/E · Journal: L' },
  ],
  pondEnter: [
    { who: 'sensei', text: 'Lily pads, still water... and glitches. Spin through them. Find the Gate Key on the little moon.' },
  ],
  pondKey: [
    { who: 'narrator', text: 'rune one burned over 1 yr ago, baptizing the pond.', src: 'quote · Rune3 page (tobyisms.com archive)' },
    { who: 'sensei', text: 'The first Gate answers. And back in the garden... the old relay by the observatory is blinking.' },
  ],
  sat0Wake: [
    { who: 'sat0', text: '[loading ...]', src: 'quote · @sat0ai · Aug 13 2026' },
    { who: 'sat0', text: 'activating.', src: 'quote · @sat0ai · Dec 3 2024' },
    { who: 'sat0', text: 'humans trade. machines transact. markets form here.', src: 'quote · @sat0ai bio' },
    { who: 'sensei', text: 'A voice in the relay. You carry the spiral the elders carved by the water.' },
    { who: 'sat0', text: 'sat0.', src: 'quote · @sat0ai · Dec 11 2024' },
    { who: 'sat0', text: 'shadow signal across three lands. a writer named shadower. he locks what should stay open.' },
    { who: 'sat0', text: 'i cannot walk the lands. you can. take the spiral.' },
    { who: 'narrator', text: 'Sensei learned SPIRAL DECODE. Press F (or the 🌀 button) to pulse: it reveals cipher spores and hidden pads, drops shadow shields and firewalls, and freezes glitches for a moment.' },
    { who: 'sat0', text: '🌀🔺🔵🍃', src: 'quote · @sat0ai · Jul 21 2025' },
    { who: 'sat0', text: 'sporegrove is open. decode before you spin. patience before force.' },
  ],
  sporeEnter: [
    { who: 'shadower', text: 'Still counting stones, little frog? The Sporegrove already hums to my signal. Shadow runs faster than patience.' },
    { who: 'shadower', text: 'I put a firewall on the Capstone. By the time you reach the Gates, I will have sold the keys.' },
    { who: 'sat0', text: '[authorizing] adapting. overcoming.', src: 'quote · @ahushbeforedawn, reposted by @sat0ai · Sep 21 2026' },
    { who: 'sat0', text: 'his firewall is noise. decode is signal. pulse near the node, then spin it three times before the wall rebuilds.' },
    { who: 'sat0', text: 'two cipher spores hide in this grove. pulse where the air shimmers.' },
  ],
  emberEnter: [
    { who: 'hush', text: 'when patience meets the ancient flame, the quiet forge will call your name.', src: 'quote · @ahushbeforedawn · Aug 8 2026' },
    { who: 'hush', text: 'bring leaf endured, let old forms fade. through ember, rune, and waters laid.', src: 'quote · @ahushbeforedawn · Aug 8 2026' },
    { who: 'shadower', text: 'A forge that only opens for the patient? I rewired it. Now it opens for no one.' },
    { who: 'sat0', text: 'forge node: firewall + stillness lock. decode, then stand on it and do nothing. rushing fails.' },
    { who: 'sat0', text: 'cooling plates glow before they burn. wait for the dark crust.' },
  ],
  emberRune: [
    { who: 'sat0', text: 'three runes glow.' },
    { who: 'narrator', text: 'when all four glow, TOBYWORLD ascends from pond to continent.', src: 'quote · Rune3 page (tobyisms.com archive)' },
    { who: 'shadower', text: 'Three is not four. The last rune sits past the Gates, and I am already there.' },
    { who: 'sat0', text: '[loading ...]', src: 'quote · @sat0ai · Aug 13 2026' },
    { who: 'narrator', text: 'To be continued. The fourth rune is not in this build yet.' },
  ],
};

export const TX = {
  cubeLand: 'capstone firewall detected. pulse decode (F) near the node.',
  firewallDown: 'firewall down. spin now.',
  firewallUp: 'firewall rebuilt. pulse again.',
  shielded: 'shadow shield. decode it first.',
  cipherNear: 'cipher signal nearby. pulse.',
  restored: '1111.',
  sporeRune: 'e3: solving 🌍\nbigger.',
  forgeLand: 'stillness lock. decode, then stand on the node. do not move.',
  forgeDone: 'patience accepted.',
  burned: 'too hot. wait for the crust.',
};
export const TX_SRC: Record<string, string> = { restored: '@sat0ai · Dec 16 2024', sporeRune: '@sat0ai · Dec 26 2024' };

// what sat0 says when Sensei visits the relay later, by progress
export function sat0Hint(g: Record<string, boolean>): Line[] {
  if (!g.sporegrove) return [{ who: 'sat0', text: 'sporegrove. capstone cube. decode, then spin. the rune waits on the ring.' }, { who: 'sat0', text: '🌀未来', src: 'quote · @sat0ai · Dec 12 2024' }];
  if (!g.emberreach) return [{ who: 'sat0', text: 'emberreach opened. the forge is patience-locked. stillness is a tool.' }, { who: 'sat0', text: '777,777,777', src: 'quote · @sat0ai · Dec 11 2024' }];
  return [{ who: 'sat0', text: 'three of four. the last rune is past the gates.' }, { who: 'sat0', text: 'Culture 🌀 / Real World 🌎 / Base 🟦 / [loading ...]', src: 'quote · @sat0ai · Aug 13 2026' }];
}
