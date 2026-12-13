// mapgen.js — branching act map generation (15 rows, 7 columns) and reachability.

const ROWS = 15;
const COLS = 7;

function nodeId(act, row, col) {
  return 'a' + act + 'r' + row + 'c' + col;
}

// Pick a node type for a normal row, honouring the early-row restrictions:
// no elite / shop / rest in rows 0..3.
function rollType(rng, row) {
  if (row === 0) return 'combat';
  if (row === 8) return 'treasure';
  if (row === 13) return 'rest';
  if (row === 14) return 'boss';
  const table = row < 4
    ? [['combat', 78], ['event', 22]]
    : row === 12
      ? [['combat', 58], ['elite', 16], ['event', 18], ['shop', 8]]
      : [['combat', 52], ['elite', 10], ['event', 18], ['shop', 7], ['rest', 10]];
  return rng.weighted(table, (t) => t[1])[0];
}

// genMap(rng, act) -> {rows:15, act, nodes:[{id,row,col,type,next:[ids]}],
//                       startIds:[...], bossId}
// Row 0 is all combat, row 8 all treasure, row 13 all rest, row 14 a single
// boss node. Every node is reachable from some start node and every node
// except the boss has at least one outgoing edge.
export function genMap(rng, act) {
  act = act || 1;
  const nodes = [];
  const byRow = [];

  for (let row = 0; row < ROWS; row++) {
    let cols;
    if (row === 14) {
      cols = [3];
    } else if (row === 0) {
      cols = rng.shuffle([0, 1, 2, 3, 4, 5, 6]).slice(0, rng.int(3, 4)).sort((a, b) => a - b);
    } else if (row === 13) {
      cols = rng.shuffle([1, 2, 3, 4, 5]).slice(0, rng.int(2, 3)).sort((a, b) => a - b);
    } else {
      const count = rng.int(3, 5);
      cols = rng.shuffle([0, 1, 2, 3, 4, 5, 6]).slice(0, count).sort((a, b) => a - b);
    }
    const rowNodes = cols.map((col) => {
      const node = { id: nodeId(act, row, col), row, col, type: rollType(rng, row), next: [] };
      nodes.push(node);
      return node;
    });
    byRow.push(rowNodes);
  }

  // Guarantee a minimum spread of interesting nodes per act: at least one
  // shop (rows 4..11), two elites (rows 4..12) and two events (rows 1..12).
  const ensure = (type, rowLo, rowHi, wanted) => {
    let have = nodes.filter((n) => n.type === type && n.row >= rowLo && n.row <= rowHi).length;
    let guard = 0;
    while (have < wanted && guard++ < 60) {
      const candidates = nodes.filter(
        (n) => n.row >= rowLo && n.row <= rowHi && n.type === 'combat'
      );
      if (candidates.length === 0) break;
      rng.pick(candidates).type = type;
      have++;
    }
  };
  ensure('shop', 4, 11, 1);
  ensure('elite', 4, 12, 2);
  ensure('event', 1, 12, 2);
  ensure('rest', 5, 11, 1);

  // Edges: each node links to 1-3 nodes in the next row within col distance 2
  // (nearest first); then repair orphans so every next-row node is reachable.
  for (let row = 0; row < ROWS - 1; row++) {
    const cur = byRow[row];
    const nxt = byRow[row + 1];
    for (const node of cur) {
      const sorted = nxt.slice().sort(
        (a, b) => Math.abs(a.col - node.col) - Math.abs(b.col - node.col)
      );
      const near = sorted.filter((n) => Math.abs(n.col - node.col) <= 2);
      const pool = near.length > 0 ? near : sorted.slice(0, 1);
      const links = Math.min(pool.length, rng.chance(0.55) ? 1 : rng.chance(0.75) ? 2 : 3);
      // Always take the nearest, then random extras from the pool.
      const chosen = [pool[0]];
      const rest = rng.shuffle(pool.slice(1));
      for (const cand of rest) {
        if (chosen.length >= links) break;
        chosen.push(cand);
      }
      node.next = chosen.map((n) => n.id);
    }
    // Orphan repair: any next-row node with no incoming edge gets linked
    // from the closest current-row node.
    const hasIncoming = new Set();
    for (const node of cur) for (const id of node.next) hasIncoming.add(id);
    for (const target of nxt) {
      if (hasIncoming.has(target.id)) continue;
      const sorted = cur.slice().sort(
        (a, b) => Math.abs(a.col - target.col) - Math.abs(b.col - target.col)
      );
      const from = sorted[0];
      if (!from.next.includes(target.id)) from.next.push(target.id);
    }
    // Keep edge lists tidy: sort by target column, dedupe.
    const colOf = new Map(nxt.map((n) => [n.id, n.col]));
    for (const node of cur) {
      node.next = Array.from(new Set(node.next)).sort((a, b) => colOf.get(a) - colOf.get(b));
    }
  }

  return {
    rows: ROWS,
    act,
    nodes,
    startIds: byRow[0].map((n) => n.id),
    bossId: byRow[14][0].id,
  };
}

// reachableFrom(map, nodeId) -> array of node ids reachable by following
// `next` edges from nodeId, excluding nodeId itself.
export function reachableFrom(map, fromId) {
  const byId = new Map(map.nodes.map((n) => [n.id, n]));
  const seen = new Set();
  const queue = [];
  const start = byId.get(fromId);
  if (!start) return [];
  for (const id of start.next) queue.push(id);
  while (queue.length > 0) {
    const id = queue.shift();
    if (seen.has(id)) continue;
    seen.add(id);
    const node = byId.get(id);
    if (node) for (const nxt of node.next) if (!seen.has(nxt)) queue.push(nxt);
  }
  return Array.from(seen);
}
