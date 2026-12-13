// Playable classes: starting stats, 10-card decks and signature relics.
export const CLASSES = [
  { id:'warden', name:'Warden', title:'Keeper of the Lower Gates', hp:80, energy:3, gold:99, glyph:'🛡️', hue:205,
    desc:'Patient and immovable. Stacks Block, then turns that wall into a weapon with Lantern Bash and Mirror Wall.',
    deck:['w_strike','w_strike','w_strike','w_strike','w_defend','w_defend','w_defend','w_defend','w_bulwark','w_shield_bash'],
    relic:'r_brass_lantern' },
  { id:'witch', name:'Cinder Witch', title:'She Who Burns Memories', hp:68, energy:3, gold:99, glyph:'🔥', hue:18,
    desc:'Fragile, furious. Stacks Burn on everything, then detonates it. The longer a fight lasts, the worse it gets — for them.',
    deck:['c_strike','c_strike','c_strike','c_strike','c_defend','c_defend','c_defend','c_defend','c_ignite','c_wildfire'],
    relic:'r_ember_vial' },
  { id:'tide', name:'Tidecaller', title:'Voice of the Flood', hp:72, energy:3, gold:99, glyph:'🌊', hue:185,
    desc:'Fluid and relentless. Draws extra cards, gains bursts of Energy, and discards whole hands to find the perfect current.',
    deck:['t_strike','t_strike','t_strike','t_strike','t_defend','t_defend','t_defend','t_defend','t_current','t_riptide'],
    relic:'r_wax_seal' },
];

export const CLASS_BY_ID = Object.fromEntries(CLASSES.map((c) => [c.id, c]));
