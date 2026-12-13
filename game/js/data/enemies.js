// Enemies of the Hollow Spire: 3 acts, each with 3 normals, 1 elite and 1 boss.
export const ENEMIES = [
  // ---- Act 1: The Flooded Steps ----
  { id:'e_drowned_wisp', name:'Drowned Wisp', tier:'normal', act:1, hp:[28,36], glyph:'👻', hue:190, shape:'wisp',
    desc:'A lantern flame that learned to swim, and now resents the living for breathing.',
    moves:[
      { name:'Cold Lick', kind:'attack', dmg:7, hits:1, weight:3, text:'A tongue of freezing water lashes out.' },
      { name:'Shriek', kind:'debuff', weak:1, weight:1, text:'Its shriek makes your arms heavy.' },
      { name:'Gather Mist', kind:'defend', block:8, weight:1, text:'Mist thickens around it.' },
    ] },
  { id:'e_silt_crab', name:'Silt Crab', tier:'normal', act:1, hp:[38,48], glyph:'🦀', hue:20, shape:'crab',
    desc:'Armoured in river silt and old coins. It pinches first and negotiates never.',
    moves:[
      { name:'Pincer Snap', kind:'attack', dmg:9, hits:1, weight:3, text:'A pincer the size of a shield snaps shut.' },
      { name:'Double Pinch', kind:'attack', dmg:5, hits:2, weight:2, text:'Both claws dart in, one after the other.' },
      { name:'Burrow', kind:'defend', block:12, weight:1, text:'It sinks into the silt, shell first.' },
    ] },
  { id:'e_moth_keeper', name:'Moth Keeper', tier:'normal', act:1, hp:[30,40], glyph:'🦋', hue:45, shape:'moth',
    desc:'Once tended the stair lamps. The moths ate its name and wear its coat.',
    moves:[
      { name:'Dust Wing', kind:'attack', dmg:6, hits:1, vuln:1, weight:2, text:'Blinding dust leaves you exposed.' },
      { name:'Lamp Siphon', kind:'buff', str:2, weight:1, text:'It drinks light and grows bolder.' },
      { name:'Flutter Guard', kind:'defend', block:9, weight:2, text:'A thousand wings beat a shield of air.' },
    ] },
  { id:'e_bell_golem', name:'Bell Golem', tier:'elite', act:1, hp:[88,104], glyph:'🔔', hue:50, shape:'golem',
    desc:'A drowned chapel bell given legs. Every step tolls for someone.',
    moves:[
      { name:'Tolling Slam', kind:'attack', dmg:14, hits:1, weight:3, text:'The bell swings down like a verdict.' },
      { name:'Resonance', kind:'debuff', weak:2, weight:1, text:'The toll rattles your bones loose.' },
      { name:'Iron Peal', kind:'attack', dmg:6, hits:3, weight:2, text:'Three peals, three hammer blows.' },
      { name:'Brace', kind:'defend', block:16, weight:1, text:'It plants itself and rings, immovable.' },
    ] },
  { id:'e_flood_warden', name:'The Flood Warden', tier:'boss', act:1, hp:[165,190], glyph:'🌊', hue:205, shape:'brute',
    desc:'Keeper of the lower gates. It believes the water should have everything, eventually.',
    moves:[
      { name:'Gate Crush', kind:'attack', dmg:16, hits:1, weight:3, text:'A floodgate slams toward you.' },
      { name:'Undertow', kind:'attack', dmg:8, hits:2, weak:1, weight:2, text:'The current drags at your stance.' },
      { name:'Raise the Waters', kind:'buff', str:2, block:12, weight:1, text:'The flood rises, and so does its fury.' },
      { name:'Drowning Grasp', kind:'debuff', vuln:2, weight:1, text:'Cold hands mark you for the deep.' },
    ] },
  // ---- Act 2: The Spiral Galleries ----
  { id:'e_gallery_shade', name:'Gallery Shade', tier:'normal', act:2, hp:[46,58], glyph:'🌑', hue:260, shape:'shade',
    desc:'A portrait that stepped out of its frame to find a better subject: you.',
    moves:[
      { name:'Brush Slash', kind:'attack', dmg:11, hits:1, weight:3, text:'It paints a red line across the air.' },
      { name:'Fade', kind:'defend', block:14, weight:2, text:'It thins into varnish and shadow.' },
      { name:'Unfinished', kind:'debuff', weak:2, weight:1, text:'Looking at it, you forget how to stand.' },
    ] },
  { id:'e_ink_serpent', name:'Ink Serpent', tier:'normal', act:2, hp:[50,62], glyph:'🐍', hue:230, shape:'serpent',
    desc:'It lives in the flooded library, drinking whole chapters and spitting poison.',
    moves:[
      { name:'Ink Fang', kind:'attack', dmg:9, hits:1, poison:3, weight:3, text:'Fangs dripping with venomous ink.' },
      { name:'Coil', kind:'defend', block:15, str:1, weight:1, text:'It coils tighter, muscles gathering.' },
      { name:'Spit Verse', kind:'debuff', poison:5, weight:1, text:'It recites a verse that burns the lungs.' },
    ] },
  { id:'e_candle_bloom', name:'Candle Bloom', tier:'normal', act:2, hp:[44,56], glyph:'🌸', hue:330, shape:'bloom',
    desc:'A flower that blooms only in firelight and seeds itself in warm skin.',
    moves:[
      { name:'Petal Burn', kind:'attack', dmg:10, hits:1, burn:2, weight:3, text:'Burning petals stick and smoulder.' },
      { name:'Pollen Veil', kind:'defend', block:12, weight:2, text:'Glowing pollen clouds the air.' },
      { name:'Seed the Dark', kind:'buff', str:2, weight:1, text:'It roots deeper into the gallery floor.' },
    ] },
  { id:'e_many_eyed', name:'The Many-Eyed', tier:'elite', act:2, hp:[125,145], glyph:'👁️', hue:285, shape:'eye',
    desc:'Every eye was a keeper who looked too long at the light above.',
    moves:[
      { name:'Gaze of Ruin', kind:'attack', dmg:18, hits:1, weight:2, text:'All eyes open at once. It hurts.' },
      { name:'Blinking Barrage', kind:'attack', dmg:7, hits:3, weight:3, text:'Lids snap like shuttered traps.' },
      { name:'Seen Through', kind:'debuff', vuln:2, weak:1, weight:1, text:'It knows exactly where you are weak.' },
      { name:'Veil of Lids', kind:'defend', block:20, weight:1, text:'A hundred eyelids close into armour.' },
    ] },
  { id:'e_archivist', name:'The Archivist', tier:'boss', act:2, hp:[220,250], glyph:'📚', hue:35, shape:'crown',
    desc:'It catalogues every memory burned in the Spire, and has come to collect yours.',
    moves:[
      { name:'Index Crush', kind:'attack', dmg:20, hits:1, weight:3, text:'A catalogue the size of a door comes down.' },
      { name:'Footnote Flurry', kind:'attack', dmg:8, hits:3, weight:2, text:'Small print, delivered at speed.' },
      { name:'Redact', kind:'debuff', weak:2, vuln:1, weight:1, text:'Parts of you are struck from the record.' },
      { name:'Rebind', kind:'defend', block:24, str:1, weight:1, text:'It rebinds itself in fresh leather.' },
    ] },
  // ---- Act 3: The Ember Crown ----
  { id:'e_ash_brute', name:'Ash Brute', tier:'normal', act:3, hp:[68,82], glyph:'👹', hue:10, shape:'brute',
    desc:'Cinders given a grudge and the shoulders to carry it.',
    moves:[
      { name:'Cinder Fist', kind:'attack', dmg:15, hits:1, weight:3, text:'A fist like a falling chimney.' },
      { name:'Ember Roar', kind:'buff', str:3, weight:1, text:'It roars sparks into the rafters.' },
      { name:'Smoulder', kind:'defend', block:18, weight:2, text:'Ash crusts over its wounds.' },
    ] },
  { id:'e_crown_moth', name:'Crown Moth', tier:'normal', act:3, hp:[60,74], glyph:'🦟', hue:55, shape:'moth',
    desc:'It nested in the great lantern and now wears the flame as a crown.',
    moves:[
      { name:'Flame Dive', kind:'attack', dmg:13, hits:1, burn:3, weight:3, text:'It dives trailing fire.' },
      { name:'Wingbeat', kind:'attack', dmg:7, hits:2, weight:2, text:'Scalding gusts buffet you.' },
      { name:'Drink the Light', kind:'buff', str:2, block:10, weight:1, text:'It feeds on your lantern glow.' },
    ] },
  { id:'e_void_serpent', name:'Void Serpent', tier:'normal', act:3, hp:[72,88], glyph:'🐉', hue:275, shape:'serpent',
    desc:'It swims through the dark between floors, where no light has ever reached.',
    moves:[
      { name:'Void Bite', kind:'attack', dmg:16, hits:1, poison:2, weight:3, text:'Teeth from nowhere, cold as the deep.' },
      { name:'Constrict', kind:'attack', dmg:9, hits:2, weak:1, weight:2, text:'Coils squeeze the fight out of you.' },
      { name:'Slip Away', kind:'defend', block:20, weight:1, text:'It is simply not where you struck.' },
    ] },
  { id:'e_last_keeper', name:'The Last Keeper', tier:'elite', act:3, hp:[165,190], glyph:'🕯️', hue:40, shape:'shade',
    desc:'The keeper before you. The lantern remembers, even if the face does not.',
    moves:[
      { name:'Keeper Stroke', kind:'attack', dmg:22, hits:1, weight:3, text:'A practised, merciless stroke.' },
      { name:'Twin Flames', kind:'attack', dmg:11, hits:2, burn:2, weight:2, text:'Two lanterns swing in burning arcs.' },
      { name:'Old Oath', kind:'buff', str:3, block:14, weight:1, text:'It renews an oath older than the flood.' },
      { name:'Extinguish', kind:'debuff', weak:2, vuln:2, weight:1, text:'Your light gutters. So does your courage.' },
    ] },
  { id:'e_ember_crown', name:'The Ember Crown', tier:'boss', act:3, hp:[290,330], glyph:'👑', hue:28, shape:'crown',
    desc:'The first lantern, grown vast and hungry. Relight it, or be burned as fuel.',
    moves:[
      { name:'Coronation Blast', kind:'attack', dmg:26, hits:1, weight:3, text:'The crown speaks in fire.' },
      { name:'Rain of Embers', kind:'attack', dmg:10, hits:3, burn:2, weight:2, text:'Embers fall like slow, burning snow.' },
      { name:'Stoke', kind:'charge', str:3, block:20, weight:1, text:'The great flame gathers itself.' },
      { name:'Devour Memory', kind:'debuff', weak:2, vuln:2, weight:1, text:'It eats a memory you needed.' },
    ] },
];

export const ENEMY_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));
