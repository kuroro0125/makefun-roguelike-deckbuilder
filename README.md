# LANTERNFALL — a roguelike deckbuilder

![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)
![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/kuroro0125/makefun-roguelike-deckbuilder/rank.svg)
![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/kuroro0125/makefun-roguelike-deckbuilder/reward.svg)

Entered in the [make.fun bounty](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600).

**Scope inventory:** 3 playable classes with distinct starting decks and
synergies (block / burn / draw-energy), 51 cards with upgrades, 15 enemies
across 3 acts (normal / elite / boss each act), 24 relics, 10 potions,
10 branching events, a branching node map (combat / elite / event / shop /
rest / treasure / boss), card rewards with deck editing (add / remove /
upgrade), a shop, rest sites, enemy-intent display, status effects
(burn / poison / weak / vulnerable / strength / dexterity), saved
meta-progression (Ember Shards unlock ledger), ascension levels, a daily
seeded run, a Lantern Light resource (darkness decays each turn; exhausting
cards and felling foes feeds the flame; at zero light the dark bites), a run ledger of past expeditions, procedural WebAudio, and
engineered `?shot=` screenshot scenes over a live animated title screen.

You are a lantern-keeper climbing the flooded Hollow Spire. Every card is a
memory you burn to keep the light alive. Reach the Ember Crown and relight
the world — or gutter out in the dark, and carry your shards home.

## Play

Serve `game/` with any static server and open `index.html`, e.g.
`python3 -m http.server -d game 8080`. No build step, no network requests.
Mouse or keyboard (1–9 play cards, Space ends turn, D deck, M map, Esc close).

## Layout

- `game/js/data/` — declarative content: cards per class, enemies, relics,
  potions, events, classes.
- `game/js/systems/` — pure logic: seeded RNG, map generation, combat
  engine, rewards/shop rolls, meta-progression, self-tests.
- `game/js/ui/` — card faces, HUD, SVG creature art, synth audio.
- `game/css/` — base, cards, combat, map, screens.
- `main.ts` — hand-in: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` with the kit's `buildDossier`.
