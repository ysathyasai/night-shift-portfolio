// SPDX-License-Identifier: GPL-3.0-or-later
// Move selection adapted from Cayden Chapple's OpenChess (see SOURCES.md).
import {Chess} from "../../chess-engine-1.4.0.mjs";

// These are existing measured configurations, not newly estimated search depths.
export const presets=Object.freeze({
  400: Object.freeze({nodes:300,temp:30,slip:0.7,hang:true,measured:403,interval:[311,475]}),
  1000: Object.freeze({nodes:300,temp:30,slip:0.125,hang:true,measured:998,interval:[906,1062]}),
  1500: Object.freeze({nodes:300,temp:8,slip:0,hang:false,measured:1519,interval:[1429,1588]}),
  1800: Object.freeze({nodes:1000,temp:3,slip:0.01,hang:true,measured:1782,interval:[1710,1844]}),
});

const uciOf = (m) => m.from + m.to + (m.promotion ?? '');
const pick = (list, rand) => list[Math.floor(rand() * list.length)];
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/**
 * How many pawns of material the mover ends up ahead or behind after playing `m`, looking only one reply deep:
 * what the move captures, minus the best capture the opponent then has (a defended piece is only worth the difference).
 * An allowed checkmate counts as -100. No search, a few microseconds per move.
 */
function materialAfter(chess, m) {
  const mover = m.color;
  const net = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0);
  chess.move(m);
  let worst = 0;
  for (const san of chess.moves()) {
    if (san.endsWith('#')) { worst = 100; break; }
    if (!san.includes('x')) continue;
    const to = san.match(/x([a-h][1-8])/)[1];
    const victim = chess.get(to); // empty on en passant: a pawn
    const taken = victim ? VAL[victim.type] : 1;
    const piece = /^[NBRQK]/.test(san) ? VAL[san[0].toLowerCase()] : 1;
    const gain = chess.isAttacked(to, mover) ? taken - piece : taken; // recapture: the opponent only wins the difference
    if (gain > worst) worst = gain;
  }
  chess.undo();
  return net - worst;
}

// Lichess' win-probability curve (same as analysis-core.js; repeated here so the calibration scripts do not need the review code).
const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1000, Math.min(1000, cp)))) - 1);

/** A blunder: a move that gives material away (hangs a piece, walks into a capture) when there is one, otherwise any legal move. */
function slipMove(fen, legal, rand = Math.random) {
  const chess = new Chess(fen);
  const bad = chess.moves({ verbose: true }).filter((m) => materialAfter(chess, m) <= -1);
  return bad.length ? uciOf(pick(bad, rand)) : pick(legal, rand);
}

/**
 * The human-like bots: ask the engine for its few best moves (a small node budget, `multipv` lines), then pick one at random, weighted
 * by exp(-loss / temp) where `loss` is the win-chance (in points) that move gives up compared with the best. A high temperature plays
 * natural moves but often not the best one; a low temperature nearly always finds the best. `slip` is the (small) chance of a
 * completely random move; with `hang` the slip is instead a move that gives material away, the kind of blunder a person makes when distracted.
 */
async function softmaxMove(search, fen, level, rand, legal) {
  if (level.slip && rand() < level.slip) return level.hang ? slipMove(fen, legal, rand) : pick(legal, rand);
  const { best, lines } = await search(fen, { nodes: level.nodes, multipv: level.multipv ?? 5, strength: null });
  const sign = fen.split(' ')[1] === 'b' ? -1 : 1;
  const cands = (lines ?? []).filter((l) => l.pv?.[0] && legal.includes(l.pv[0])).map((l) => ({ uci: l.pv[0], wp: winPct(sign * l.cp) }));
  if (!cands.length) return best && legal.includes(best) ? best : pick(legal, rand);
  const top = Math.max(...cands.map((c) => c.wp));
  const w = cands.map((c) => Math.exp(-(top - c.wp) / level.temp));
  let r = rand() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return cands[i].uci; }
  return cands[0].uci;
}

export async function chooseBotMove(search, fen, target, rand=Math.random) {
  if(!Object.hasOwn(presets,target))throw new RangeError("Unknown chess level");
  const chess=new Chess(fen);
  if(chess.isGameOver())return null;
  const legal=chess.moves({verbose:true}).map(uciOf);
  return softmaxMove(search,fen,presets[target],rand,legal);
}
