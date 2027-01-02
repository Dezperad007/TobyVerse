/* NB43/NB45: Milestone Cutscene Engine — all 8 milestones play strictly on-demand fullscreen H.264 video
   cutscenes (zero preload on boot, zero idle draw objects), buffer-before-clock, video-locked pacing and a
   graceful final-frame fade-out. (The real-time 3D path remains as a dormant fallback mode.)
   Seen flags are stored device-locally so boot never mutates synced cloud saves. */
import * as THREE from 'three';
import { isMuted } from './audio';
import { musicDuck } from './music';

export type CutsceneId =
  | 'opening'
  | 'hatch'
  | 'riftAmbush'
  | 'act2'
  | 'tenthGate'
  | 'finalIntro'
  | 'finale'
  | 'epilogue'
  | 'observatoryIntro'
  | 'act3'
  | 'act4'
  | 'fourRunes'
  | 'keeperAwaken'
  | 'summerland'
  | 'spire'
  | 'pondBoss'
  | 'sporeBoss'
  | 'emberBoss'
  | 'wyrmBoss'
  | 'eaterBoss'
  | 'antiBoss'
  | 'dimmerBoss'
  | 'runeToby'
  | 'runeTaboshi'
  | 'runePatience'
  | 'runeSatoswap'
  | 'hollowRoom'
  | 'jadeGrain'
  | 'loreTablet'
  | 'rippleMemory';

export type CutsceneMode = 'video' | '3d';

export interface CutsceneCaption {
  at: number;
  text: string;
}

export interface CutsceneDef {
  id: CutsceneId;
  order: number;
  mode: CutsceneMode;
  kicker: string;
  title: string;
  alcoveTitle: string;
  /** NB46: unique memory lore shown in the Memory Alcove and attached when the clip is shared */
  loreTitle: string;
  lore: string;
  shareFilename: string;
  /** NB46: concise lore line for the Post on X intent (kept well under X's limit with the link) */
  xLore: string;
  videoSrc?: string;
  duration: number;
  captions: CutsceneCaption[];
  notes: number[];
}

export const CUTSCENE_DEFS: readonly CutsceneDef[] = [
  {
    id: 'opening',
    loreTitle: 'I · The Still-Water Garden',
    lore: "Before any Gate had a name, the pond of the Still-Water Garden held the whole spiral in its reflection. Beneath the lotus lanterns Sensei waited in stillness, listening for the first ripple that would call a traveler home.",
    shareFilename: 'tobyverse-memory-opening.mp4',
    xLore: "Still water remembers every ripple. Beneath the lotus lanterns, Sensei waits for the spiral to turn.",
    order: 1,
    mode: 'video',
    kicker: 'Prologue',
    title: 'The Still-Water Garden',
    alcoveTitle: 'Opening · The Still-Water Garden',
    videoSrc: '/cutscenes/opening.mp4',
    duration: 6.2,
    captions: [
      { at: 0.4, text: 'Still water remembers every ripple that ever crossed it.' },
      { at: 3.1, text: 'Beneath the lotus lanterns, Sensei waits for the spiral to turn.' },
    ],
    notes: [392.0, 493.88, 587.33, 783.99],
  },
  {
    id: 'hatch',
    loreTitle: 'II · The Jade Pod',
    lore: "The Seed slept in its jade pod until the garden grew quiet enough to hear it breathe. When the pod parted in the lantern light, Hasu stepped out of the lotus and took a place beside Sensei, and no path after that was walked alone.",
    shareFilename: 'tobyverse-memory-hatch.mp4',
    xLore: "The jade pod parts in the lantern light, and Hasu, lotus-born, steps beside Sensei.",
    order: 2,
    mode: 'video',
    kicker: 'Companion Awakens',
    title: 'Hasu Hatches',
    alcoveTitle: 'Hasu Hatches',
    videoSrc: '/cutscenes/hatch.mp4',
    duration: 6.2,
    captions: [
      { at: 0.4, text: 'The jade pod parts in the quiet lantern light.' },
      { at: 3.1, text: 'A lotus-born companion steps beside Sensei.' },
    ],
    notes: [523.25, 659.25, 783.99, 1046.5],
  },
  {
    id: 'riftAmbush',
    loreTitle: 'III · Fracture in the Mirror',
    lore: "The stillness above the garden pond split like glass. Through the Mirror Rift the Shadower watched from the far side, patient and silent, and the garden learned that every reflection can hide a door.",
    shareFilename: 'tobyverse-memory-mirror-rift.mp4',
    xLore: "The stillness above the garden pond splits like glass. Through the Mirror Rift, the Shadower watches.",
    order: 3,
    mode: 'video',
    kicker: 'The Glass Breaks',
    title: 'Mirror Rift & The Shadower',
    alcoveTitle: 'Mirror Rift · Shadower Reveal',
    videoSrc: '/cutscenes/riftAmbush.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'A fracture splits the stillness above the garden pond.' },
      { at: 3.4, text: 'From the far side of the glass, the Shadower watches.' },
    ],
    notes: [220.0, 261.63, 311.13, 293.66],
  },
  {
    id: 'act2',
    loreTitle: 'IV · Seal of the Second Door',
    lore: "Three Gates answered across the water, and the seal of Door II gave way. Taboshi rested in the pond as the Lily Terrace opened ahead, and the spiral turned onward into its second act.",
    shareFilename: 'tobyverse-memory-door-ii.mp4',
    xLore: "Three Gates answer across the water and Door II unseals. Taboshi rests in the pond.",
    order: 4,
    mode: 'video',
    kicker: 'Act II Awakens',
    title: 'Door II Unseals',
    alcoveTitle: 'Act II · Door II Unseals',
    videoSrc: '/cutscenes/act2.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'Three Gates answer across the water, and Door II unseals.' },
      { at: 3.4, text: 'Taboshi rests in the pond — the Lily Terrace opens ahead.' },
    ],
    notes: [392.0, 493.88, 587.33, 783.99],
  },
  {
    id: 'tenthGate',
    loreTitle: 'V · The Tenth Gate',
    lore: "Across the Continent, nine Land Stones hummed in unison, each one remembering the world it had woken. Their song unsealed the Tenth Gate, and beyond it the Golden Gate Court waited in gold and shadow.",
    shareFilename: 'tobyverse-memory-tenth-gate.mp4',
    xLore: "Nine Land Stones hum as one across the Continent, and the Tenth Gate opens to the Golden Gate Court.",
    order: 5,
    mode: 'video',
    kicker: 'The Continent Answers',
    title: 'The Tenth Gate Opens',
    alcoveTitle: 'The Tenth Gate Opens',
    videoSrc: '/cutscenes/tenthGate.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'Nine Land Stones hum in unison across the Continent.' },
      { at: 3.4, text: 'The Tenth Gate awakens — the Golden Gate Court awaits beyond.' },
    ],
    notes: [329.63, 493.88, 659.25, 987.77],
  },
  {
    id: 'finalIntro',
    loreTitle: 'VI · Before the Eclipse',
    lore: "At the summit of the Golden Gate Court the Shadower stood unmasked at last. Four phases of shadow gathered against the stillness of the spiral, and the final trial began.",
    shareFilename: 'tobyverse-memory-final-trial.mp4',
    xLore: "At the summit of the Golden Gate Court the Shadower stands unmasked. The final trial begins.",
    order: 6,
    mode: 'video',
    kicker: 'Final Trial',
    title: 'The Golden Gate Court',
    alcoveTitle: 'Final Trial · Shadower Intro',
    videoSrc: '/cutscenes/finalIntro.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'At the summit of the Golden Gate Court, the Shadower stands unmasked.' },
      { at: 3.4, text: 'Four phases of shadow against the stillness of the spiral.' },
    ],
    notes: [196.0, 233.08, 293.66, 392.0],
  },
  {
    id: 'finale',
    loreTitle: 'VII · Rune IV & The Quantum Spiral',
    lore: "Stardust ringed the Golden Gate Court as Rune IV ignited. Every Gate across the Quantum Spiral shone as one, and the long turning that began in the Still-Water Garden came to rest.",
    shareFilename: 'tobyverse-memory-finale.mp4',
    xLore: "Rune IV ignites, and every Gate across the Quantum Spiral shines as one.",
    order: 7,
    mode: 'video',
    kicker: 'The Spiral Complete',
    title: 'Rune IV · The Golden Gate Court',
    alcoveTitle: 'Finale · Rune IV & The Spiral',
    videoSrc: '/cutscenes/finale.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'Stardust rings the Golden Gate Court as the final rune ignites.' },
      { at: 3.4, text: 'Every Gate across the Quantum Spiral shines as one.' },
    ],
    notes: [523.25, 659.25, 783.99, 1046.5, 1318.5],
  },
  {
    id: 'epilogue',
    loreTitle: 'VIII · The Stone Is Warm',
    lore: "At dusk the vermilion gates stood quiet against the fading light. The stone was warm beneath the traveler's feet, and the Still-Water Garden promised it would always be waiting.",
    shareFilename: 'tobyverse-memory-epilogue.mp4',
    xLore: "The vermilion gates stand quiet at dusk. The stone is warm, and the garden will always wait.",
    order: 8,
    mode: 'video',
    kicker: 'Dusk Epilogue',
    title: 'The Stone Is Warm',
    alcoveTitle: 'Dusk Epilogue · The Stone Is Warm',
    videoSrc: '/cutscenes/epilogue.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'Vermilion gates stand quiet against the fading dusk.' },
      { at: 3.4, text: 'The stone is warm beneath your feet — the garden will always wait.' },
    ],
    notes: [392.0, 440.0, 523.25, 659.25],
  },
  {
    id: 'observatoryIntro',
    loreTitle: 'IX · The Observatory',
    lore: "High above the garden pond, the Orrery Hall keeps every world spinning in brass and starlight. Through its glass dome the Telescope traces the Quantum Spiral, and every memory walked in stillness comes to rest in its alcove.",
    shareFilename: 'tobyverse-memory-observatory.mp4',
    xLore: "Above the garden pond, the Orrery Hall keeps every world spinning in brass and starlight.",
    order: 9,
    mode: 'video',
    kicker: 'The Orrery Hall',
    title: 'The Observatory',
    alcoveTitle: 'The Observatory · Orrery Hall',
    videoSrc: '/cutscenes/observatoryIntro.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'The Orrery Hall turns quietly beneath the starfield dome.' },
      { at: 3.1, text: 'Every world and every memory waits inside the Quantum Spiral.' },
    ],
    notes: [587.33, 739.99, 880.0, 1174.66],
  },
  {
    id: 'act3',
    loreTitle: 'X · The Third Seal',
    lore: "When the third seal broke, rivers of molten gold woke beneath the ash and carried the heat of the Quiet Forge into the sky. Beyond the Ember Terrace lay five deeper realms where patience is tempered like iron.",
    shareFilename: 'tobyverse-memory-act3-forge.mp4',
    xLore: "The third seal breaks, and molten gold wakes beneath the Quiet Forge. Act III begins.",
    order: 10,
    mode: 'video',
    kicker: 'Act III Opens',
    title: 'The Third Seal · Ember & Forge',
    alcoveTitle: 'Act III · Ember & Forge',
    videoSrc: '/cutscenes/act3.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Molten gold wakes beneath the ash of the Quiet Forge.' },
      { at: 3.1, text: 'The Third Seal opens — the Rootwalker walks the deep realms.' },
    ],
    notes: [293.66, 349.23, 440.0, 587.33],
  },
  {
    id: 'act4',
    loreTitle: 'XI · The Still Sky',
    lore: "Far above the lower terraces, amethyst clouds parted to reveal the high spires of the Still Sky. Jade grains drifted through the thin air like lanterns, guiding Sensei toward the last turning of the spiral.",
    shareFilename: 'tobyverse-memory-act4-still-sky.mp4',
    xLore: "Amethyst clouds part above the terraces, revealing the crystalline spires of the Still Sky.",
    order: 11,
    mode: 'video',
    kicker: 'Act IV Opens',
    title: 'The Still Sky · Act IV',
    alcoveTitle: 'Act IV · The Still Sky',
    videoSrc: '/cutscenes/act4.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Amethyst clouds part above the highest terrace.' },
      { at: 3.1, text: 'The Still Sky opens — jade grains drift across the turning spiral.' },
    ],
    notes: [369.99, 466.16, 554.37, 739.99],
  },
  {
    id: 'fourRunes',
    loreTitle: 'XII · When All Four Glow',
    lore: "TOBY, TABOSHI, PATIENCE, and SATOSWAP ignited together in four pillars of living light above the Still-Water Garden. Their beams met at the crown of the sky, lifting the pond into a continent of starlight.",
    shareFilename: 'tobyverse-memory-four-runes.mp4',
    xLore: "TOBY, TABOSHI, PATIENCE, and SATOSWAP ignite as four pillars of light, lifting the pond to the stars.",
    order: 12,
    mode: 'video',
    kicker: 'The Pond Ascends',
    title: 'When All Four Glow',
    alcoveTitle: 'Four Runes · TOBY · TABOSHI · PATIENCE · SATOSWAP',
    videoSrc: '/cutscenes/fourRunes.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'TOBY, TABOSHI, PATIENCE, and SATOSWAP ignite together.' },
      { at: 3.1, text: 'Four pillars of light rise and crown the Still-Water Garden.' },
    ],
    notes: [392.0, 440.0, 493.88, 587.33, 783.99],
  },
  {
    id: 'keeperAwaken',
    loreTitle: 'XIII · The Keeper Wakes',
    lore: "A warm golden halo uncurled beside Sensei on the curved blue shore, scattering firefly sparks across the spiral tower. From that breath onward a Keeper floated at the traveler's shoulder, ready to pulse light into the dark.",
    shareFilename: 'tobyverse-memory-keeper-wakes.mp4',
    xLore: "A golden halo uncurls beside Sensei, and a Keeper wakes to travel the spiral at your shoulder.",
    order: 13,
    mode: 'video',
    kicker: 'Spirit Companion',
    title: 'The Keeper Wakes',
    alcoveTitle: 'The Keeper Wakes',
    videoSrc: '/cutscenes/keeperAwaken.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'A warm golden halo uncurls beside Sensei on the blue shore.' },
      { at: 3.1, text: 'The Keeper wakes, scattering sparks beneath the spiral sky.' },
    ],
    notes: [523.25, 659.25, 783.99, 987.77],
  },
  {
    id: 'summerland',
    loreTitle: 'XIV · Infinite Summerland',
    lore: "When the Fifth Rune woke, sunlit god-rays poured through a jade pavilion onto a sanctuary where winter never falls. Golden lotus petals drifted across the fountain, welcoming every traveler who carried patience to the end.",
    shareFilename: 'tobyverse-memory-summerland.mp4',
    xLore: "Sunlit rays pour through the jade pavilion onto Infinite Summerland, where golden lotus petals never fade.",
    order: 14,
    mode: 'video',
    kicker: 'The Fifth Rune',
    title: 'Infinite Summerland',
    alcoveTitle: 'Infinite Summerland · The Fifth Rune',
    videoSrc: '/cutscenes/summerland.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Sunlit rays pour through the jade pavilion of the hidden sanctuary.' },
      { at: 3.1, text: 'Infinite Summerland opens where the golden lotus never fades.' },
    ],
    notes: [329.63, 415.3, 493.88, 659.25],
  },
  {
    id: 'spire',
    loreTitle: "XV · sat0's Weekly Spire",
    lore: "Beyond the dusk epilogue, cyan and gold rings surged upward beneath the obsidian sphere to awaken sat0's Weekly Spire. Each week the tower gathers remembered guardians into a fresh ascent for travelers who still crave the climb.",
    shareFilename: 'tobyverse-memory-weekly-spire.mp4',
    xLore: "Cyan and gold rings surge beneath the obsidian sphere — sat0's Weekly Spire calls for the climb.",
    order: 15,
    mode: 'video',
    kicker: 'The Boss Rush Gate',
    title: "sat0's Weekly Spire",
    alcoveTitle: "sat0's Weekly Spire",
    videoSrc: '/cutscenes/spire.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Cyan and gold rings surge upward beneath the obsidian sphere.' },
      { at: 3.1, text: "sat0's Weekly Spire awakens for the remembered guardians." },
    ],
    notes: [261.63, 311.13, 392.0, 523.25],
  },
  {
    id: 'pondBoss',
    loreTitle: 'XVI · The Ripple Warden',
    lore: "Beneath the emerald surface of the Pond, the armored lily-fortress unfurls its obsidian petals to test every traveler's balance. Only those who read the cadence of its rings can cross the stillness it defends.",
    shareFilename: 'tobyverse-memory-ripple-warden.mp4',
    xLore: "The armored lily-fortress unfurls its obsidian petals across the Pond — the Ripple Warden awakens.",
    order: 16,
    mode: 'video',
    kicker: 'Act I Guardian',
    title: 'The Ripple Warden',
    alcoveTitle: 'The Ripple Warden · Pond Guardian',
    videoSrc: '/cutscenes/pondBoss.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Concentric emerald ripples surge across the Pond.' },
      { at: 3.1, text: 'The Ripple Warden unfurls its obsidian petals.' },
    ],
    notes: [293.66, 349.23, 440.0, 587.33],
  },
  {
    id: 'sporeBoss',
    loreTitle: 'XVII · The Mycelium Sentinel',
    lore: "Rooted deep in the glowing torus of Sporegrove, the Mycelium Sentinel wraps itself in a crystalline violet barrier woven from a thousand luminous spores. Step lightly beneath its canopy, for the grove remembers every footfall.",
    shareFilename: 'tobyverse-memory-mycelium-sentinel.mp4',
    xLore: "A violet hex-shield flares through swirling magenta spores — the Mycelium Sentinel rises in Sporegrove.",
    order: 17,
    mode: 'video',
    kicker: 'Act I Guardian',
    title: 'The Mycelium Sentinel',
    alcoveTitle: 'The Mycelium Sentinel · Sporegrove',
    videoSrc: '/cutscenes/sporeBoss.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Luminous spores swirl across the golden canopy.' },
      { at: 3.1, text: 'The Mycelium Sentinel raises its crystalline barrier.' },
    ],
    notes: [369.99, 440.0, 554.37, 739.99],
  },
  {
    id: 'emberBoss',
    loreTitle: 'XVIII · The Forge Warden',
    lore: "Forged inside the molten crust of Emberreach, the Forge Warden waits until impatience betrays the hurried and rewards the steady hand. When its furnace core flares white-gold, only patience survives the heat.",
    shareFilename: 'tobyverse-memory-forge-warden.mp4',
    xLore: "Molten embers erupt from the quiet forge — the Forge Warden roars to life on Emberreach.",
    order: 18,
    mode: 'video',
    kicker: 'Act I Guardian',
    title: 'The Forge Warden',
    alcoveTitle: 'The Forge Warden · Emberreach',
    videoSrc: '/cutscenes/emberBoss.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'The molten crust of Emberreach trembles with furnace heat.' },
      { at: 3.1, text: 'The Forge Warden ignites its blazing core.' },
    ],
    notes: [233.08, 277.18, 349.23, 466.16],
  },
  {
    id: 'wyrmBoss',
    loreTitle: 'XIX · The Rimewyrm',
    lore: "Coiled around the high Silverfog Peaks, the Rimewyrm wears glacial crystal like ancient armor and breathes winter across the clouds. Crack its frost plates with clear sight before the blizzard swallows the ridge.",
    shareFilename: 'tobyverse-memory-rimewyrm.mp4',
    xLore: "Glacial crystal shatters in the mountain mist — the Rimewyrm uncoils along Silverfog Peaks.",
    order: 19,
    mode: 'video',
    kicker: 'Act III Guardian',
    title: 'The Rimewyrm',
    alcoveTitle: 'The Rimewyrm · Silverfog Peaks',
    videoSrc: '/cutscenes/wyrmBoss.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Howling frost sweeps across Silverfog Peaks.' },
      { at: 3.1, text: 'The Rimewyrm rears its crystalline jaws.' },
    ],
    notes: [329.63, 392.0, 493.88, 659.25],
  },
  {
    id: 'eaterBoss',
    loreTitle: 'XX · The Epoch Eater',
    lore: "Before the great time-rings of Epoch Stone, the Epoch Eater spins twin brass astrolabes that devour yesterday and bend tomorrow. Hold steady inside the turning clockwork, or lose the moment it steals.",
    shareFilename: 'tobyverse-memory-epoch-eater.mp4',
    xLore: "Twin brass astrolabes spin against the cosmic time-rings — the Epoch Eater wakes at Epoch Stone.",
    order: 20,
    mode: 'video',
    kicker: 'Act IV Guardian',
    title: 'The Epoch Eater',
    alcoveTitle: 'The Epoch Eater · Epoch Stone',
    videoSrc: '/cutscenes/eaterBoss.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Twin brass clockwork rings spin against the turning eras.' },
      { at: 3.1, text: 'The Epoch Eater bends the light of Epoch Stone.' },
    ],
    notes: [261.63, 311.13, 392.0, 523.25],
  },
  {
    id: 'antiBoss',
    loreTitle: 'XXI · The Anti-Spiral',
    lore: "Where the Spiral Current runs coldest, the Anti-Spiral hangs in razor-sharp plasma rings, pulling every stray orbit back toward zero. To break its gravity, Sensei must ride the current instead of fighting it.",
    shareFilename: 'tobyverse-memory-anti-spiral.mp4',
    xLore: "Razor-sharp plasma rings whirl across the electric nebula — the Anti-Spiral confronts Sensei.",
    order: 21,
    mode: 'video',
    kicker: 'Act IV Guardian',
    title: 'The Anti-Spiral',
    alcoveTitle: 'The Anti-Spiral · Spiral Current',
    videoSrc: '/cutscenes/antiBoss.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Dark-matter rings accelerate through the Spiral Current.' },
      { at: 3.1, text: 'The Anti-Spiral pulls the nebula inward.' },
    ],
    notes: [220.0, 261.63, 329.63, 440.0],
  },
  {
    id: 'dimmerBoss',
    loreTitle: 'XXII · The Dimmer',
    lore: "At the far edge of Rune Nebula, the Dimmer raises its obsidian spire and drinks the glow from every constellation in reach. Even when the sky goes dark, one steady lantern is enough to answer the eclipse.",
    shareFilename: 'tobyverse-memory-the-dimmer.mp4',
    xLore: "A violet eclipse sweeps across Rune Nebula as its prism eye flares — the Dimmer awakens.",
    order: 22,
    mode: 'video',
    kicker: 'Act IV Guardian',
    title: 'The Dimmer',
    alcoveTitle: 'The Dimmer · Rune Nebula',
    videoSrc: '/cutscenes/dimmerBoss.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Starlight fades across the deep clouds of Rune Nebula.' },
      { at: 3.1, text: 'The Dimmer flares its prism eye and sends an eclipse wave.' },
    ],
    notes: [196.0, 233.08, 293.66, 392.0],
  },
  {
    id: 'runeToby',
    loreTitle: 'XXIII · Rune I · TOBY',
    lore: "Above the Still-Water Pond, the carved cobalt stele of TOBY rose in a ring of lotus starlight. Family is the first seal of the Scroll, opening the Pond Gate and calling the first Keeper awake.",
    shareFilename: 'tobyverse-memory-rune-toby.mp4',
    xLore: "The carved cobalt stele of TOBY rises above the Pond — Family, the first seal of the Scroll.",
    order: 23,
    mode: 'video',
    kicker: 'Scroll Rune I · Family',
    title: 'Rune I · TOBY',
    alcoveTitle: 'Rune I · TOBY (Family)',
    videoSrc: '/cutscenes/runeToby.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Above the Still-Water Pond, the cobalt toad stele rises in starlight.' },
      { at: 3.1, text: 'Family is the first seal — the Gate of the Pond opens wide.' },
    ],
    notes: [440.0, 523.25, 659.25, 880.0],
  },
  {
    id: 'runeTaboshi',
    loreTitle: 'XXIV · Rune II · TABOSHI',
    lore: "Beneath the glowing canopy of Sporegrove, the carved jade leaf stele of TABOSHI unfurled in drifting emerald spores. Growth answers stillness, awakening the second seal of the Scroll.",
    shareFilename: 'tobyverse-memory-rune-taboshi.mp4',
    xLore: "Beneath Sporegrove's glowing caps, the carved jade stele of TABOSHI unfurls — Growth, the second seal.",
    order: 24,
    mode: 'video',
    kicker: 'Scroll Rune II · Growth',
    title: 'Rune II · TABOSHI',
    alcoveTitle: 'Rune II · TABOSHI (Growth)',
    videoSrc: '/cutscenes/runeTaboshi.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Deep beneath the glowing caps of Sporegrove, the jade leaf stele unfurls.' },
      { at: 3.1, text: 'Growth answers patience — emerald spores rise with the second seal.' },
    ],
    notes: [392.0, 493.88, 587.33, 783.99],
  },
  {
    id: 'runePatience',
    loreTitle: 'XXV · Rune III · PATIENCE',
    lore: "Above the molten stones of Emberreach, the carved crimson triangle of PATIENCE blazed in rising sparks. Tempered like iron in the quiet forge, Loyalty claimed the third seal of the Scroll.",
    shareFilename: 'tobyverse-memory-rune-patience.mp4',
    xLore: "Above Emberreach's molten stones, the carved crimson stele of PATIENCE blazes — Loyalty, the third seal.",
    order: 25,
    mode: 'video',
    kicker: 'Scroll Rune III · Loyalty',
    title: 'Rune III · PATIENCE',
    alcoveTitle: 'Rune III · PATIENCE (Loyalty)',
    videoSrc: '/cutscenes/runePatience.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Over the ember-lit stones of Emberreach, the crimson triangle stele blazes.' },
      { at: 3.1, text: 'Loyalty holds through the fire — the third seal of the Scroll is claimed.' },
    ],
    notes: [329.63, 440.0, 493.88, 659.25],
  },
  {
    id: 'runeSatoswap',
    loreTitle: 'XXVI · Rune IV · SATOSWAP',
    lore: "High in the still sky of Act IV, the carved teal orbital stele of SATOSWAP spun into luminous alignment. Liquidity flows without friction, turning the fourth seal alongside the Quantum Spiral.",
    shareFilename: 'tobyverse-memory-rune-satoswap.mp4',
    xLore: "High in the still sky of Act IV, the carved teal stele of SATOSWAP aligns — Liquidity, the fourth seal.",
    order: 26,
    mode: 'video',
    kicker: 'Scroll Rune IV · Liquidity',
    title: 'Rune IV · SATOSWAP',
    alcoveTitle: 'Rune IV · SATOSWAP (Liquidity)',
    videoSrc: '/cutscenes/runeSatoswap.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Beyond the high clouds of Act IV, the teal orbital stele aligns.' },
      { at: 3.1, text: 'Liquidity flows without friction — the fourth seal turns with the Spiral.' },
    ],
    notes: [493.88, 587.33, 739.99, 987.77],
  },
  {
    id: 'hollowRoom',
    loreTitle: 'XXVII · The Hollow Lily Chamber',
    lore: "Following the silver current past the Pond's outer rim leads straight through the mouth of the Hollow Lily. Inside its vaulted emerald walls, untouched Lotus Spores drift in warm bioluminescent hush.",
    shareFilename: 'tobyverse-memory-hollow-lily.mp4',
    xLore: "Riding the silver current into the Hollow Lily reveals a vaulted emerald chamber of untouched Lotus Spores.",
    order: 27,
    mode: 'video',
    kicker: 'Hidden Sanctum',
    title: 'The Hollow Lily Chamber',
    alcoveTitle: 'Hidden Sanctum · Hollow Lily Chamber',
    videoSrc: '/cutscenes/hollowRoom.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Riding the silver current past the Pond rim reveals a vaulted emerald sanctuary.' },
      { at: 3.1, text: 'Inside the Hollow Lily, untouched Lotus Spores drift in warm hush.' },
    ],
    notes: [349.23, 440.0, 523.25, 659.25],
  },
  {
    id: 'jadeGrain',
    loreTitle: 'XXVIII · The First Jade Grain',
    lore: "A faceted jade medallion lifted into the air inside its notched golden halo, warm as sunlit stone. Nine weathered Grains answer the Jade Chest waiting in the quiet heart of the Patience Vault.",
    shareFilename: 'tobyverse-memory-jade-grain.mp4',
    xLore: "A faceted Jade Grain rises in its golden halo — one of nine meant for the Jade Chest in the Patience Vault.",
    order: 28,
    mode: 'video',
    kicker: 'Relic of the Vault',
    title: 'The First Jade Grain',
    alcoveTitle: 'Vault Relic · The First Jade Grain',
    videoSrc: '/cutscenes/jadeGrain.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'A weathered jade medallion rises inside a notched golden halo.' },
      { at: 3.1, text: 'Nine Grains belong to the Jade Chest deep inside the Patience Vault.' },
    ],
    notes: [523.25, 659.25, 783.99, 1046.5],
  },
  {
    id: 'loreTablet',
    loreTitle: 'XXIX · Ancient Lore Tablet',
    lore: "Between rolled bronze scroll ends, a chamfered jade tablet unsealed in cyan-gold light. Each carved verse recovered along the spiral adds another lasting page to Sensei's Journal.",
    shareFilename: 'tobyverse-memory-lore-tablet.mp4',
    xLore: "A chamfered jade Lore Tablet unseals in cyan-gold light, adding an ancient verse to Sensei's Journal.",
    order: 29,
    mode: 'video',
    kicker: 'Scroll Inscription',
    title: 'Ancient Lore Tablet',
    alcoveTitle: 'Scroll Inscription · Ancient Lore Tablet',
    videoSrc: '/cutscenes/loreTablet.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'Rolled bronze ends unseal a chamfered jade tablet etched with older verses.' },
      { at: 3.1, text: 'Every tablet found along the spiral adds a new page to Sensei’s Journal.' },
    ],
    notes: [466.16, 587.33, 698.46, 932.33],
  },
  {
    id: 'rippleMemory',
    loreTitle: 'XXX · The Ripple Stone',
    lore: "Only when Sensei stood completely still upon the carved stone did the water wake. Concentric rings of cyan light bloomed outward, answering patience with a memory kept beneath the Pond.",
    shareFilename: 'tobyverse-memory-ripple-stone.mp4',
    xLore: "Stand completely still on a Ripple Stone and the water wakes in concentric rings of cyan light.",
    order: 30,
    mode: 'video',
    kicker: 'Still-Water Echo',
    title: 'The Ripple Stone',
    alcoveTitle: 'Still-Water Echo · The Ripple Stone',
    videoSrc: '/cutscenes/rippleMemory.mp4',
    duration: 6.0,
    captions: [
      { at: 0.4, text: 'When Sensei stands completely still on the carved stone, the water remembers.' },
      { at: 3.1, text: 'Concentric rings of cyan light bloom outward across the stillness.' },
    ],
    notes: [369.99, 440.0, 554.37, 739.99],
  },
];

export const CUTSCENE_BY_ID: Record<CutsceneId, CutsceneDef> = Object.fromEntries(
  CUTSCENE_DEFS.map(d => [d.id, d])
) as Record<CutsceneId, CutsceneDef>;

/* ---------------- NB46: shareable memory clips with unique lore ---------------- */

export const MEMORY_CANONICAL_ORIGIN = 'https://tobyverse.fun';

export const isCutsceneId = (v: unknown): v is CutsceneId => typeof v === 'string' && Object.prototype.hasOwnProperty.call(CUTSCENE_BY_ID, v);

/** NB47: shared text carries the plain game link only — never a ?memory= watch link (that would become a clickable link card
 *  on X and hide the attached video). The ?memory= deep link still plays if someone opens one directly (game.ts). */
export const MEMORY_GAME_URL = MEMORY_CANONICAL_ORIGIN;

/** Kept for backward compatibility: the plain game link (no ?memory= parameter). */
export function memoryWatchUrl(_id?: CutsceneId, _origin?: string): string {
  return MEMORY_GAME_URL;
}

/* NB56: one clean headline per memory. The chapter line (loreTitle, e.g. "IX · The Observatory") and the scene
   title (e.g. "The Observatory") often name the same thing, so the scene title is only appended when it is
   genuinely distinct — never "IX · The Observatory — The Observatory" or "VII · Rune IV & … — Rune IV · …". */
const HEADLINE_STOP = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'on', 'to', 'at']);
const headlineWords = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter(w => w && !HEADLINE_STOP.has(w));
function titleAddsSomething(loreTitle: string, title: string): boolean {
  const chapter = new Set(headlineWords(loreTitle.replace(/^[IVXLCDM]+\s*·\s*/, '')));
  const words = headlineWords(title);
  return words.length > 0 && !words.some(w => chapter.has(w));
}
/** NB56 headline: "TobyVerse · <chapter>" (+ " · <scene title>" only when the scene title is genuinely distinct). */
export function memoryHeadline(id: CutsceneId): string {
  const d = CUTSCENE_BY_ID[id];
  return 'TobyVerse · ' + d.loreTitle + (titleAddsSomething(d.loreTitle, d.title) ? ' · ' + d.title : '');
}

/** Copy Lore / Share Clip text: one headline, the full unique lore inscription, and the plain game link. */
export function formatMemoryShareText(id: CutsceneId, _origin?: string): string {
  const d = CUTSCENE_BY_ID[id];
  return memoryHeadline(id) + '\n\n' + d.lore + '\n\nPlay TobyVerse: ' + MEMORY_GAME_URL;
}
export const getMemoryShareText = formatMemoryShareText;

/** X post text: one clean TobyVerse headline, the concise lore line, and the plain game link (a plain clickable link beside an attached video). */
export function formatMemoryXText(id: CutsceneId): string {
  const d = CUTSCENE_BY_ID[id];
  return memoryHeadline(id) + '\n\n' + d.xLore + '\n\n' + MEMORY_GAME_URL;
}
export const getMemoryXText = formatMemoryXText;

/** X intent URL with the post text only (no url parameter, so no link card). */
export function memoryXIntentUrl(id: CutsceneId): string {
  return 'https://x.com/intent/tweet?text=' + encodeURIComponent(formatMemoryXText(id));
}

function fileShareSupported(): boolean {
  try { return canShareFiles(new File([], 'clip.mp4', { type: 'video/mp4' })); } catch { return false; }
}

export type MemoryXResult = 'shared' | 'cancelled' | 'composer' | 'failed';

/** NB47 Post on X — showcase the looping MP4 itself:
 *  mobile (file share supported): native share sheet with the MP4 attached + X text, X text also copied as a backup;
 *  desktop / Chromebook: open the X composer synchronously (popup-safe), download the MP4, copy the X text. */
export async function postMemoryToX(id: CutsceneId, toast: MemoryToast = () => {}): Promise<MemoryXResult> {
  const d = CUTSCENE_BY_ID[id];
  const text = formatMemoryXText(id);
  const mobile = fileShareSupported();
  let popup: Window | null = null;
  if (!mobile) {
    const url = memoryXIntentUrl(id);
    (window as unknown as { __memoryShareLast?: unknown }).__memoryShareLast = { action: 'x', id, url };
    // Synchronous inside the click gesture so popup blockers never stop the X composer tab.
    popup = window.open(url, '_blank');
    if (popup) { try { popup.opener = null; } catch { /* cross-origin */ } }
  }
  let blob: Blob;
  try { blob = await fetchMemoryClip(id); } catch { toast('Couldn’t load this memory clip. Try again in a moment.', 3200); return 'failed'; }
  const file = new File([blob], d.shareFilename, { type: 'video/mp4' });
  if (mobile && canShareFiles(file)) {
    const copiedP = copyTextSafe(text); // silent backup: some share targets drop text when a video is attached
    try {
      await navigator.share({ files: [file], text });
      await copiedP;
      toast('Shared! If the lore is missing on X, paste it — it’s on your clipboard.', 3600);
      return 'shared';
    } catch (e) {
      await copiedP;
      const name = (e as { name?: string } | null)?.name;
      if (name === 'AbortError') return 'cancelled';
      /* fall through to save + composer */
    }
    const url = memoryXIntentUrl(id);
    (window as unknown as { __memoryShareLast?: unknown }).__memoryShareLast = { action: 'x', id, url };
    popup = window.open(url, '_blank');
    if (popup) { try { popup.opener = null; } catch { /* cross-origin */ } }
  }
  downloadBlob(blob, d.shareFilename);
  const copied = await copyTextSafe(text);
  toast(copied
    ? 'Looping MP4 saved — drop it onto your X post so it auto-plays in the feed.'
    : 'Looping MP4 saved — drop it onto your X post so it auto-plays in the feed. (Copy Lore has the text.)', 4600);
  return 'composer';
}

/** NB56: native share sheet title = the same single headline as the text (no second, repeated name). */
export const memoryShareTitle = (id: CutsceneId) => 'TobyVerse Memory · ' + memoryHeadline(id).replace(/^TobyVerse · /, '');

export type MemoryToast = (msg: string, ms?: number) => void;

export async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* fall back below */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

const clipCache = new Map<CutsceneId, Promise<Blob>>();
/** Fetch a memory clip once per page (only when the player asks to share it). */
export function fetchMemoryClip(id: CutsceneId): Promise<Blob> {
  let p = clipCache.get(id);
  if (!p) {
    const src = CUTSCENE_BY_ID[id].videoSrc || '/cutscenes/' + id + '.mp4';
    p = fetch(src).then(r => { if (!r.ok) throw new Error('clip ' + r.status); return r.blob(); })
      .then(b => b.type === 'video/mp4' ? b : new Blob([b], { type: 'video/mp4' }));
    p.catch(() => clipCache.delete(id));
    clipCache.set(id, p);
  }
  return p;
}

function canShareFiles(file: File): boolean {
  const nav = navigator as Navigator & { canShare?: (d?: ShareData) => boolean };
  try { return typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] }); } catch { return false; }
}

function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 8000);
}

export type MemoryShareResult = 'shared' | 'cancelled' | 'saved' | 'failed';

/** Share Clip: native share sheet with the actual MP4 + lore where file sharing is supported (phones);
 *  otherwise a 1-click MP4 download plus the lore & watch link on the clipboard (desktop / Chromebook). */
export async function shareMemoryClip(id: CutsceneId, toast: MemoryToast): Promise<MemoryShareResult> {
  const d = CUTSCENE_BY_ID[id];
  const text = formatMemoryShareText(id);
  let blob: Blob;
  try { blob = await fetchMemoryClip(id); } catch { toast('Couldn’t load this memory clip. Try again in a moment.', 3200); return 'failed'; }
  const file = new File([blob], d.shareFilename, { type: 'video/mp4' });
  if (canShareFiles(file)) {
    try {
      await navigator.share({ files: [file], title: memoryShareTitle(id), text });
      return 'shared';
    } catch (e) {
      const name = (e as { name?: string } | null)?.name;
      if (name === 'AbortError') return 'cancelled'; // the player closed the share sheet
      /* NotAllowedError (gesture expired) or unsupported payload: fall through to save + copy */
    }
  }
  downloadBlob(blob, d.shareFilename);
  const copied = await copyTextSafe(text);
  toast(copied ? 'Video saved · lore copied to clipboard' : 'Video saved · copy the lore with Copy Lore', 3400);
  return 'saved';
}

/** Copy Lore: the unique lore inscription plus the direct watch link. */
export async function copyMemoryLore(id: CutsceneId, toast: MemoryToast): Promise<boolean> {
  const ok = await copyTextSafe(formatMemoryShareText(id));
  toast(ok ? 'Memory lore & link copied' : 'Couldn’t reach the clipboard. Long-press the lore to copy it.', 3000);
  return ok;
}

const SEEN_KEY = 'tobyverse.cutscenes.v1';

function readSeen(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function cutsceneSeen(id: CutsceneId): boolean {
  return !!readSeen()[id];
}

/** Recorded strictly when a cutscene actually plays; never called on boot. */
export function markCutsceneSeen(id: CutsceneId): void {
  try {
    const cur = readSeen();
    if (cur[id]) return;
    cur[id] = true;
    localStorage.setItem(SEEN_KEY, JSON.stringify(cur));
  } catch {
    /* private mode: skip persistence */
  }
}

export interface CutsceneUnlockCtx {
  flags: Record<string, unknown>;
  totalSpores: number;
  gatesCount: number;
  door2Open: boolean;
  act2Stones: number;
  tenthOpen: boolean;
  rune4: boolean;
  rune1?: boolean;
  obsWake?: boolean;
  door3Open?: boolean;
  act3Stones?: number;
  door4Open?: boolean;
  act4Stones?: number;
  fourRunes?: boolean;
  keepersCount?: number;
  gates?: Record<string, boolean>;
  grainCount?: number;
  loreCount?: number;
  rippleCount?: number;
}

export function hasJourneyProgress(ctx: CutsceneUnlockCtx): boolean {
  const f = ctx.flags;
  return (
    ctx.totalSpores > 0 ||
    ctx.gatesCount > 0 ||
    !!f.prologue ||
    !!f.hatched ||
    !!f.riftAmbush ||
    !!f.riftDone ||
    !!f.tenthSeen ||
    !!f.rune4 ||
    !!f.fifthRuneFound ||
    !!f.epilogue
  );
}

export function cutsceneUnlocked(id: CutsceneId, ctx: CutsceneUnlockCtx): boolean {
  if (cutsceneSeen(id)) return true;
  const f = ctx.flags;
  switch (id) {
    case 'opening': return !!f.prologue || hasJourneyProgress(ctx);
    case 'hatch': return !!f.hatched;
    case 'riftAmbush': return !!f.riftAmbush || !!f.riftDone;
    case 'act2': return ctx.door2Open || ctx.act2Stones > 0;
    case 'tenthGate': return !!f.tenthSeen || ctx.tenthOpen;
    case 'finalIntro': return !!f['bossIntro:beyond'] || ctx.rune4;
    case 'finale': return ctx.rune4 || !!f.fifthRuneFound;
    case 'epilogue': return !!f.epilogue;
    case 'observatoryIntro': return !!ctx.obsWake || !!ctx.rune1 || !!f['enter:observatory'];
    case 'act3': return !!ctx.door3Open || (ctx.act3Stones ?? 0) > 0;
    case 'act4': return !!ctx.door4Open || (ctx.act4Stones ?? 0) > 0;
    case 'fourRunes': return !!ctx.fourRunes || !!f.fifthRuneFound;
    case 'keeperAwaken': return (ctx.keepersCount ?? 0) > 0;
    case 'summerland': return !!f.fifthRuneFound || !!f['enter:summerland'];
    case 'spire': return !!f.epilogue;
    case 'pondBoss': return !!f['bossIntro:pond'] || !!f['boss:pond'] || !!ctx.gates?.pond;
    case 'sporeBoss': return !!f['bossIntro:sporegrove'] || !!f['boss:sporegrove'] || !!ctx.gates?.sporegrove;
    case 'emberBoss': return !!f['bossIntro:emberreach'] || !!f['boss:emberreach'] || !!ctx.gates?.emberreach;
    case 'wyrmBoss': return !!f['bossIntro:frostveil'] || !!f['boss:frostveil'] || !!ctx.gates?.frostveil;
    case 'eaterBoss': return !!f['bossIntro:epoch'] || !!f['boss:epoch'] || !!ctx.gates?.epoch;
    case 'antiBoss': return !!f['bossIntro:current'] || !!f['boss:current'] || !!ctx.gates?.current;
    case 'dimmerBoss': return !!f['bossIntro:nebula'] || !!f['boss:nebula'] || !!ctx.gates?.nebula;
    case 'runeToby': return !!ctx.gates?.pond || !!f['key:pond'];
    case 'runeTaboshi': return !!ctx.gates?.sporegrove || !!f['key:sporegrove'];
    case 'runePatience': return !!ctx.gates?.emberreach || !!f['key:emberreach'];
    case 'runeSatoswap': return (ctx.act4Stones ?? 0) > 0 || ctx.rune4 || !!ctx.gates?.beyond;
    case 'hollowRoom': return !!f.hollowRoom || !!f.epilogue || (!!ctx.gates?.pond && ctx.totalSpores >= 200);
    case 'jadeGrain': return (ctx.grainCount ?? 0) > 0 || Object.keys(f).some(k => k.startsWith('grain:') && !!f[k]);
    case 'loreTablet': return (ctx.loreCount ?? 0) > 0 || Object.keys(f).some(k => k.startsWith('lore:') && !!f[k]) || !!f.epilogue;
    case 'rippleMemory': return (ctx.rippleCount ?? 0) > 0 || !!f.plate0 || !!f.plate1 || !!f.plate2 || !!f.plate3 || !!f.platesAll;
  }
}

export interface CutsceneAnchor {
  target: THREE.Vector3;
  up: THREE.Vector3;
  forward: THREE.Vector3;
  secondary?: THREE.Vector3;
  radius?: number;
}

export interface CutsceneCamPose {
  from: THREE.Vector3;
  to: THREE.Vector3;
  up: THREE.Vector3;
}

export interface CutsceneHost {
  setCam(pose: CutsceneCamPose | null): void;
  getAnchor(id: CutsceneId): CutsceneAnchor;
  chime(freq: number, vol?: number): void;
  releaseInput(): void;
}

const V = THREE.Vector3;
const ez = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export interface CutsceneStateSnapshot {
  active: boolean;
  id: CutsceneId | null;
  mode: CutsceneMode | null;
  t: number;
  duration: number;
  caption: string;
  videoReady: boolean;
  fallback: boolean;
  buffering: boolean;
  ended: boolean;
  fadingOut: boolean;
  opaque: boolean;
  videoTime: number;
}

/** NB45 pacing constants (seconds). */
const BUFFER_FALLBACK_S = 2.5;  // safety: if the clip never starts, run the clock anyway (no hang)
const BUFFER_HARD_CAP_S = 8.0;  // even while data is still loading/decoding, never hold longer than this
const DECODE_GRACE_S = 1.2;     // after fallback, a late-starting clip may still take over within this window
const FADE_OUT_S = 1.1;        // graceful fade-out over the held final frame
const CUTSCENE_VOLUME = 0.92;  // NB49: cutscene soundtrack playback volume

export class CutscenePlayer {
  private host: CutsceneHost;
  private cur: CutsceneDef | null = null;
  private anchor: CutsceneAnchor | null = null;
  private t = 0;
  private startedAt = 0;
  private capIdx = -1;
  private onDone: (() => void) | null = null;
  private timers: number[] = [];
  private videoReady = false;
  private fallback = false;
  private wired = false;

  // NB45: buffer-before-clock + final-frame fade-out state
  private buffering = false;
  private bufferSince = 0;
  private clockStarted = false;
  private vidEnded = false;
  private fadingOut = false;
  private fadeStart = 0;
  private lastVt = -1;
  private lastAdvanceAt = 0;
  private freeClock = false; // video stalled mid-clip: fall back to dt pacing instead of hanging
  private clockStartAt = 0;
  private playSeq = 0;
  private notesArmed = false;
  // NB49: cutscene soundtrack state — true when the browser refused unmuted autoplay and we fell back to muted playback.
  private autoplayMuted = false;
  private bgmDucked = false;

  // cached scratch vectors (allocated once, zero per-frame garbage)
  private _right = new V();
  private _fwd = new V();
  private _up = new V();
  private _from = new V();
  private _to = new V();
  private _camUp = new V();

  private ui: HTMLElement | null = null;
  private vid: HTMLVideoElement | null = null;
  private kickerEl: HTMLElement | null = null;
  private titleEl: HTMLElement | null = null;
  private textEl: HTMLElement | null = null;
  private skipEl: HTMLElement | null = null;

  constructor(host: CutsceneHost) {
    this.host = host;
    this.wireDom();
  }

  private wireDom() {
    if (this.wired) return;
    this.ui = document.getElementById('mcUI');
    this.vid = document.getElementById('mcVid') as HTMLVideoElement | null;
    this.kickerEl = document.getElementById('mcKicker');
    this.titleEl = document.getElementById('mcTitle');
    this.textEl = document.getElementById('mcText');
    this.skipEl = document.getElementById('mcSkip');
    if (!this.ui) return;
    this.wired = true;

    this.skipEl?.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      this.skip();
    });
    // Tap anywhere on the cutscene overlay after a short debounce to skip
    this.ui.addEventListener('pointerdown', e => {
      if (!this.cur) return;
      if ((e.target as HTMLElement)?.id === 'mcSkip') return;
      if (performance.now() - this.startedAt < 220) return;
      e.preventDefault();
      this.skip();
    });

    if (this.vid) {
      this.vid.addEventListener('playing', () => {
        if (!this.cur || this.cur.mode !== 'video' || this.fadingOut) return;
        this.onVideoPlaying();
      });
      this.vid.addEventListener('ended', () => {
        // NB45: never snap-finish on 'ended' — hold the final frame and fade out gracefully.
        if (this.cur && this.cur.mode === 'video' && this.clockStarted) this.vidEnded = true;
        this.pump();
      });
      const mediaPump = () => this.pump();
      this.vid.addEventListener('timeupdate', mediaPump);
      const rvfc = (this.vid as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback;
      if (typeof rvfc === 'function') {
        const onFrame = () => { this.pump(); rvfc.call(this.vid, onFrame); };
        rvfc.call(this.vid, onFrame);
      }
      this.vid.addEventListener('error', () => {
        if (!this.cur || this.cur.mode !== 'video') return;
        if (!this.vid?.getAttribute('src')) return; /* unload-triggered error: ignore */
        this.activateFallback();
      });
    }
  }

  get active(): boolean {
    return this.cur !== null;
  }

  /** NB45: true while an active video cutscene opaquely covers the screen (buffering or playing),
   *  through the final-frame fade-out; false when idle. */
  isOpaqueVideoPlaying(): boolean {
    // NB45: stays true through the final-frame fade-out as well — resuming the heavy WebGL passes at that
    // moment blocks the main thread on slow GPUs for longer than the fade itself, which would swallow it.
    // The canvas still holds the paused scene from just before the cutscene, so the fade reveals it smoothly.
    return !!this.cur && this.cur.mode === 'video';
  }

  list(ctx: CutsceneUnlockCtx) {
    return CUTSCENE_DEFS.map(d => ({
      id: d.id,
      order: d.order,
      title: d.alcoveTitle,
      loreTitle: d.loreTitle,
      lore: d.lore,
      kicker: d.kicker,
      mode: d.mode,
      on: cutsceneUnlocked(d.id, ctx),
    }));
  }

  state(): CutsceneStateSnapshot {
    const def = this.cur;
    return {
      active: !!def,
      id: def?.id ?? null,
      mode: def?.mode ?? null,
      t: this.t,
      duration: def?.duration ?? 0,
      caption: this.textEl?.textContent ?? '',
      videoReady: this.videoReady,
      fallback: this.fallback,
      buffering: this.buffering,
      ended: this.vidEnded,
      fadingOut: this.fadingOut,
      opaque: this.isOpaqueVideoPlaying(),
      videoTime: this.vid && this.vid.getAttribute('src') ? this.vid.currentTime : 0,
    };
  }

  play(id: CutsceneId, onDone?: () => void, opts?: { remember?: boolean }): boolean {
    const def = CUTSCENE_BY_ID[id];
    if (!def) { onDone?.(); return false; }
    this.wireDom();
    if (this.cur) this.cleanup(false);

    if (opts?.remember !== false) markCutsceneSeen(id); /* NB46: a shared ?memory= link never marks a memory as seen */
    this.cur = def;
    this.t = 0;
    this.capIdx = -1;
    this.startedAt = performance.now();
    this.onDone = onDone ?? null;
    this.videoReady = false;
    this.fallback = false;
    this.buffering = false;
    this.clockStarted = false;
    this.vidEnded = false;
    this.fadingOut = false;
    this.fadeStart = 0;
    this.lastVt = -1;
    this.lastAdvanceAt = 0;
    this.freeClock = false;
    this.notesArmed = false;
    this.autoplayMuted = false;

    this.host.releaseInput();
    document.body.classList.add('cutscene');

    if (this.kickerEl) this.kickerEl.textContent = def.kicker;
    if (this.titleEl) this.titleEl.textContent = def.title;
    if (this.textEl) this.textEl.textContent = '';

    if (this.ui) {
      this.ui.classList.remove('mode-video', 'mode-3d', 'vid-ready', 'vid-fallback', 'buffering', 'fading', 'cap-on');
      this.ui.style.opacity = '';
      this.ui.classList.add('show', def.mode === 'video' ? 'mode-video' : 'mode-3d');
      this.ui.dataset.cutscene = def.id;
    }

    if (def.mode === '3d') {
      this.anchor = this.host.getAnchor(id);
      this.clockStarted = true;
      this.apply3DCamera(0);
      this.armNotes(def);
      this.updateCaption(0);
    } else {
      this.anchor = null;
      this.host.setCam(null);
      // Buffer-before-clock: hold a clean dark letterbox frame, no clock, no captions, until the video plays.
      this.buffering = true;
      this.bufferSince = performance.now();
      this.ui?.classList.add('buffering');
      this.startVideo(def);
      this.armWatchdog();
    }
    return true;
  }

  private armNotes(def: CutsceneDef) {
    if (this.notesArmed) return;
    this.notesArmed = true;
    // NB49: video cutscenes carry their own cinematic soundtrack inside the MP4 — skip the synth chime bed while the
    // clip's audio is audible so nothing clashes (the chimes still play for the 3D mode and the silent fallback).
    if (def.mode === 'video' && this.videoReady && !this.fallback && this.vid && !this.vid.muted) return;
    // Gentle WebAudio synth bed (chime no-ops cleanly if muted or audio locked)
    def.notes.forEach((freq, i) => {
      const h = window.setTimeout(() => {
        if (this.cur?.id === def.id) this.host.chime(freq, 0.11);
      }, 280 + i * 360);
      this.timers.push(h);
    });
  }

  private startVideo(def: CutsceneDef) {
    const v = this.vid;
    if (!v || !def.videoSrc) {
      this.activateFallback();
      return;
    }
    try {
      v.pause();
      v.preload = 'auto';
      // NB49: the MP4s carry a cinematic stereo soundtrack. Play it when the game is unmuted; stay silent when muted.
      const wantSound = !isMuted();
      v.defaultMuted = !wantSound;
      v.muted = !wantSound;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      if (wantSound) { v.removeAttribute('muted'); v.volume = CUTSCENE_VOLUME; }
      else v.setAttribute('muted', '');
      v.loop = false;
      v.src = def.videoSrc;
      const seq = ++this.playSeq;
      const stale = () => seq !== this.playSeq || this.cur?.id !== def.id || this.videoReady;
      const p = v.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err: unknown) => {
          // Ignore stale rejections (e.g. AbortError from a previous unload) and benign aborts.
          if (stale()) return;
          const name = (err as { name?: string } | null)?.name;
          if (name === 'AbortError') return;
          // NB49 autoplay safety: unmuted playback refused (e.g. a direct ?memory= link before any gesture) —
          // fall back to muted playback immediately so the cutscene never stalls.
          if (!v.muted && name === 'NotAllowedError') {
            this.autoplayMuted = true;
            v.muted = true;
            v.setAttribute('muted', '');
            try {
              const p2 = v.play();
              if (p2 && typeof p2.catch === 'function') {
                p2.catch((err2: unknown) => {
                  if (stale()) return;
                  if ((err2 as { name?: string } | null)?.name === 'AbortError') return;
                  this.activateFallback();
                });
              }
            } catch {
              this.activateFallback();
            }
            return;
          }
          this.activateFallback();
        });
      }
    } catch {
      this.activateFallback();
    }
  }

  private onVideoPlaying() {
    const def = this.cur;
    if (!def) return;
    this.videoReady = true;
    if (this.fallback) {
      // The clip started after the safety fallback: hand pacing back to the video if it is still near its start.
      this.fallback = false;
      const vt = this.vid ? this.vid.currentTime : 0;
      if (this.vid && vt <= DECODE_GRACE_S + 0.3) this.t = Math.max(0, vt);
    }
    this.ui?.classList.add('vid-ready');
    this.ui?.classList.remove('vid-fallback');
    if (this.buffering) {
      this.buffering = false;
      this.ui?.classList.remove('buffering');
      this.clockStarted = true;
      this.clockStartAt = performance.now();
      this.t = 0;
      this.lastVt = -1;
      this.lastAdvanceAt = performance.now();
      this.armNotes(def);
    }
  }

  private activateFallback() {
    if (!this.cur || this.fallback) return;
    this.fallback = true;
    this.videoReady = false;
    this.buffering = false;
    this.ui?.classList.add('vid-fallback');
    this.ui?.classList.remove('vid-ready', 'buffering');
    if (!this.clockStarted) {
      this.clockStarted = true;
      this.clockStartAt = performance.now();
      this.t = 0;
      this.armNotes(this.cur);
    }
  }

  private bufferTimedOut(): boolean {
    const waited = (performance.now() - this.bufferSince) / 1000;
    if (waited < BUFFER_FALLBACK_S) return false;
    if (waited >= BUFFER_HARD_CAP_S) return true;
    const v = this.vid;
    if (!v) return true;
    // Still fetching/decoding (slow networks, cold decoders): keep holding the dark letterbox rather than
    // dropping to the fallback and then popping into the middle of the clip.
    const loading = v.networkState === HTMLMediaElement.NETWORK_LOADING || (v.readyState >= 1 && !v.error);
    return !loading;
  }

  private videoIsPlaying(): boolean {
    const v = this.vid;
    return !!v && v.readyState >= 3 && !v.paused && !v.ended;
  }

  /** Advance pacing from media events / timers (dt = 0), independent of animation-frame delivery. */
  private pump() {
    if (!this.cur || this.cur.mode !== 'video') return;
    this.tick(0);
  }

  private armWatchdog() {
    const h = window.setInterval(() => this.pump(), 100);
    this.timers.push(h as unknown as number);
  }

  /** NB49: follow live mute toggles during a video cutscene and duck the in-game BGM while the clip's soundtrack is audible. */
  private syncSoundtrack() {
    const v = this.vid;
    if (!v || !this.cur || this.cur.mode !== 'video' || !v.getAttribute('src')) return;
    const gameMuted = isMuted();
    if (gameMuted) {
      if (!v.muted) { v.muted = true; v.setAttribute('muted', ''); }
    } else if (this.autoplayMuted) {
      // Autoplay was refused unmuted (no user gesture yet): keep this playback muted rather than risk the browser pausing it.
    } else if (v.muted) {
      v.muted = false; v.removeAttribute('muted'); v.volume = CUTSCENE_VOLUME;
    }
    if (!v.muted && Math.abs(v.volume - CUTSCENE_VOLUME) > 0.001) v.volume = CUTSCENE_VOLUME;
    const audible = !v.muted && !this.fallback && !this.fadingOut && !v.ended && !this.vidEnded;
    if (audible !== this.bgmDucked) { this.bgmDucked = audible; musicDuck(audible); }
  }


  tick(dt: number) {
    const def = this.cur;
    if (!def) return;
    if (def.mode === 'video') this.syncSoundtrack();

    if (def.mode === '3d') {
      this.t += dt;
      this.apply3DCamera(this.t);
      this.updateCaption(this.t);
      if (this.t >= def.duration) this.finish();
      return;
    }

    // --- video mode (NB45) ---
    if (this.buffering) {
      if (this.videoIsPlaying()) {
        this.onVideoPlaying();
      } else if (this.bufferTimedOut()) {
        this.activateFallback();
      } else {
        return; // clock frozen, captions hidden, dark letterbox held
      }
    }

    const v = this.vid;
    const live = !!v && this.videoReady && !this.fallback && !!v.getAttribute('src');

    if (this.fadingOut) {
      // Hold the final frame; the overlay fades smoothly to reveal the 3D scene beneath.
      this.t += dt;
      // The fade itself is a compositor CSS opacity transition (smooth even if a frame is slow).
      this.updateCaption(this.t);
      if ((performance.now() - this.fadeStart) / 1000 >= FADE_OUT_S + 0.05) this.finish();
      return;
    }

    if (live && !this.vidEnded) {
      if (v!.ended) this.vidEnded = true;
      else {
        const vt = v!.currentTime;
        const now = performance.now();
        if (Number.isFinite(vt) && vt > this.lastVt + 0.001) { this.lastVt = vt; this.lastAdvanceAt = now; this.freeClock = false; }
        else if (now - this.lastAdvanceAt > 1500) this.freeClock = true; // stalled decode: keep pacing alive
        // Frame-lock the clock to the video, monotonically (never jump backwards).
        if (Number.isFinite(vt) && vt > this.t) this.t = vt;
        if (this.freeClock) this.t += dt;
        if (Number.isFinite(v!.duration) && v!.duration > 0 && this.t >= v!.duration) this.vidEnded = true;
      }
    }
    if (this.fallback && !this.vidEnded) {
      // Fallback clock runs on wall time so pacing stays correct even when frames are slow.
      const el = (performance.now() - this.clockStartAt) / 1000;
      if (el > this.t) this.t = el;
    } else if (!live || this.vidEnded) {
      // The clip has ended: advance smoothly by dt while holding the last frame.
      this.t += dt;
    }

    this.updateCaption(this.t);

    // Once the clip ends, hold its final frame and fade out over ~1.1 s (fallback: fade in the last 1.1 s).
    if (this.vidEnded || this.t >= def.duration - FADE_OUT_S) this.beginFadeOut();
  }

  private beginFadeOut() {
    if (this.fadingOut) return;
    this.fadingOut = true;
    this.fadeStart = performance.now();
    if (this.ui) {
      this.ui.style.transition = 'none';
      this.ui.style.opacity = '1';
      void this.ui.offsetWidth; // commit the start value before transitioning
      this.ui.style.transition = 'opacity ' + FADE_OUT_S + 's ease-in-out';
      this.ui.style.opacity = '0';
    }
    const id = this.cur?.id;
    const h = window.setTimeout(() => { if (this.cur?.id === id && this.fadingOut) this.finish(); }, (FADE_OUT_S + 0.05) * 1000);
    this.timers.push(h);
    this.ui?.classList.add('fading');
  }

  skip() {
    if (!this.cur) return;
    this.finish();
  }

  private finish() {
    const cb = this.onDone;
    this.cleanup(true);
    cb?.();
  }

  private cleanup(clearBody: boolean) {
    for (const h of this.timers) { window.clearTimeout(h); window.clearInterval(h); }
    this.timers.length = 0;

    if (this.vid) {
      try {
        this.vid.pause();
        this.vid.removeAttribute('src');
        this.vid.preload = 'none';
        this.vid.load();
      } catch {
        /* ignore cleanup errors */
      }
    }

    this.cur = null;
    this.anchor = null;
    this.onDone = null;
    this.videoReady = false;
    this.fallback = false;
    this.buffering = false;
    this.clockStarted = false;
    this.vidEnded = false;
    this.fadingOut = false;
    this.fadeStart = 0;
    this.freeClock = false;
    this.autoplayMuted = false;
    if (this.bgmDucked) { this.bgmDucked = false; musicDuck(false); } /* NB49: restore the in-game BGM */
    this.host.setCam(null);

    if (this.ui) {
      this.ui.classList.remove('show', 'mode-video', 'mode-3d', 'vid-ready', 'vid-fallback', 'buffering', 'fading', 'cap-on');
      this.ui.style.opacity = '';
      this.ui.style.transition = '';
      delete this.ui.dataset.cutscene;
    }
    if (this.textEl) this.textEl.textContent = '';
    if (clearBody) document.body.classList.remove('cutscene');
  }

  private updateCaption(t: number) {
    const def = this.cur;
    if (!def || !this.textEl) return;
    if (!this.clockStarted && def.mode === 'video') return;
    const caps = def.captions;
    // First line appears at its own timestamp (~0.4 s after playback begins).
    let idx = -1;
    for (let i = 0; i < caps.length; i++) {
      if (t >= caps[i].at) idx = i;
    }
    if (idx !== this.capIdx) {
      this.capIdx = idx;
      this.textEl.textContent = idx >= 0 ? caps[idx]?.text ?? '' : '';
      this.ui?.classList.toggle('cap-on', idx >= 0);
    }
  }

  private apply3DCamera(t: number) {
    const def = this.cur;
    const a = this.anchor;
    if (!def || !a) return;

    const u = ez(t / def.duration);
    this._up.copy(a.up).normalize();
    this._fwd.copy(a.forward).addScaledVector(this._up, -a.forward.dot(this._up));
    if (this._fwd.lengthSq() < 1e-4) this._fwd.set(0, 0, 1).addScaledVector(this._up, -this._up.z);
    this._fwd.normalize();
    this._right.crossVectors(this._up, this._fwd).normalize();

    const r = a.radius ?? 6.5;

    if (def.id === 'hatch') {
      // Intimate low-angle push-in & gentle orbital arc around Hasu & Sensei
      const ang = -0.55 + u * 1.15;
      const dist = r * (1.25 - 0.35 * u);
      const lift = 1.6 + 1.45 * u;
      this._from.copy(a.target)
        .addScaledVector(this._fwd, Math.cos(ang) * dist)
        .addScaledVector(this._right, Math.sin(ang) * dist)
        .addScaledVector(this._up, lift);
      this._to.copy(a.target).addScaledVector(this._up, 1.05 + 0.15 * u);
      this._camUp.copy(this._up);
    } else if (def.id === 'riftAmbush') {
      // Dramatic low-to-high rising pull-back with subtle tilt tension toward the Mirror Rift
      const ang = 0.35 - u * 0.85;
      const dist = r * (0.95 + 0.65 * u);
      const lift = 1.4 + 4.2 * u;
      this._from.copy(a.target)
        .addScaledVector(this._fwd, Math.cos(ang) * dist)
        .addScaledVector(this._right, Math.sin(ang) * dist)
        .addScaledVector(this._up, lift);
      const focus = a.secondary ?? a.target;
      this._to.copy(a.target).lerp(focus, ez(u * 1.15)).addScaledVector(this._up, 1.6);
      // Slight subtle canted horizon for tension, easing back to upright
      const tilt = Math.sin(u * Math.PI) * 0.08;
      this._camUp.copy(this._up).addScaledVector(this._right, tilt).normalize();
    } else if (def.id === 'act2') {
      // Sweeping crane arc rising over the Still-Water Garden toward Door II / Lily Terrace
      const ang = -0.7 + u * 1.35;
      const dist = r * (1.1 + 0.45 * u);
      const lift = 2.4 + 4.8 * u;
      this._from.copy(a.target)
        .addScaledVector(this._fwd, Math.cos(ang) * dist)
        .addScaledVector(this._right, Math.sin(ang) * dist)
        .addScaledVector(this._up, lift);
      const focus = a.secondary ?? a.target;
      this._to.copy(a.target).lerp(focus, 0.35 + 0.55 * u).addScaledVector(this._up, 1.8);
      this._camUp.copy(this._up);
    } else if (def.id === 'tenthGate') {
      // Grand orbital reveal lifting toward the newly unsealed Tenth Gate on the Continent
      const ang = -0.85 + u * 1.6;
      const dist = r * (1.35 + 0.5 * Math.sin(u * Math.PI));
      const lift = 2.2 + 5.6 * u;
      this._from.copy(a.target)
        .addScaledVector(this._fwd, Math.cos(ang) * dist)
        .addScaledVector(this._right, Math.sin(ang) * dist)
        .addScaledVector(this._up, lift);
      const focus = a.secondary ?? a.target;
      this._to.copy(a.target).lerp(focus, 0.4 + 0.5 * u).addScaledVector(this._up, 2.4);
      this._camUp.copy(this._up);
    } else {
      // finalIntro: dramatic rush-in & tight orbit around the Final Trial Shadower
      const ang = -0.45 + u * 1.45;
      const dist = r * (1.45 - 0.5 * Math.sin(u * Math.PI * 0.85));
      const lift = 1.9 + 2.6 * u;
      this._from.copy(a.target)
        .addScaledVector(this._fwd, Math.cos(ang) * dist)
        .addScaledVector(this._right, Math.sin(ang) * dist)
        .addScaledVector(this._up, lift);
      this._to.copy(a.target).addScaledVector(this._up, 2.0 + 0.4 * u);
      this._camUp.copy(this._up);
    }

    this.host.setCam({ from: this._from, to: this._to, up: this._camUp });
  }
}


export interface MemoryWatchHandle { close(): void; replay(): void }

/** NB46: the lore card shown after a shared ?memory= link finishes (or is skipped): lore + Share Clip / Replay / Enter TobyVerse. */
export function showMemoryWatch(id: CutsceneId, host: { replay(): void; enter(): void; toast: MemoryToast }): MemoryWatchHandle {
  document.getElementById('memWatch')?.remove();
  const d = CUTSCENE_BY_ID[id];
  const el = document.createElement('div');
  el.id = 'memWatch'; el.dataset.memory = id;
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Memory · ' + d.title);
  const mk = (tag: string, cls: string, text?: string) => { const n = document.createElement(tag); n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const card = mk('div', 'mw-card');
  card.appendChild(mk('small', 'mw-kicker', 'TobyVerse Memory · ' + d.kicker));
  card.appendChild(mk('b', 'mw-title', d.title));
  card.appendChild(mk('span', 'mw-loreTitle', d.loreTitle));
  card.appendChild(mk('p', 'mw-lore', d.lore));
  const acts = mk('div', 'mw-acts');
  const bShare = mk('button', 'mw-btn mw-share', '↗ Share Clip') as HTMLButtonElement;
  const bReplay = mk('button', 'mw-btn mw-replay', '↻ Replay') as HTMLButtonElement;
  const bX = mk('button', 'mw-btn mw-x', '𝕏 Post on X') as HTMLButtonElement;
  const bEnter = mk('button', 'mw-btn mw-enter', 'Enter TobyVerse ▸') as HTMLButtonElement;
  bX.setAttribute('aria-label', 'Post ' + d.title + ' on X');
  for (const b of [bShare, bX, bReplay, bEnter]) { b.type = 'button'; acts.appendChild(b); }
  card.appendChild(acts);
  const status = mk('p', 'mw-status', MEMORY_GAME_URL);
  card.appendChild(status);
  el.appendChild(card);
  document.body.appendChild(el);
  document.body.classList.add('memwatch');
  const stop = (e: Event) => e.stopPropagation();
  el.addEventListener('pointerdown', stop); el.addEventListener('keydown', stop);
  const close = () => { el.remove(); document.body.classList.remove('memwatch'); };
  bShare.addEventListener('pointerdown', () => { fetchMemoryClip(id).catch(() => { /* retried on tap */ }); }, { passive: true });
  bShare.onclick = () => {
    if (bShare.disabled) return;
    bShare.disabled = true;
    shareMemoryClip(id, (m) => { status.textContent = m; host.toast(m, 3200); }).finally(() => { bShare.disabled = false; });
  };
  bX.addEventListener('pointerdown', () => { fetchMemoryClip(id).catch(() => { /* retried on tap */ }); }, { passive: true });
  bX.onclick = () => { if (bX.disabled) return; bX.disabled = true; postMemoryToX(id, (m) => { status.textContent = m; host.toast(m, 4200); }).finally(() => { bX.disabled = false; }); };
  bReplay.onclick = () => { close(); host.replay(); };
  bEnter.onclick = () => { close(); host.enter(); };
  requestAnimationFrame(() => el.classList.add('show'));
  return { close, replay: () => bReplay.click() };
}
