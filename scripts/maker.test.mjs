import {test} from "node:test";
import assert from "node:assert/strict";
import {CHESS_MOVES,chessPosition,chessPGN,nextChessPly} from "../dist/maker.mjs";

test("the chess replay validates notation, updates the board and produces reversible PGN",()=>{
  assert.equal(Object.keys(chessPosition(0)).length,32);
  assert.equal(chessPosition(3).d8,"q");
  assert.equal(chessPosition(3).g4,"P");
  assert.equal(nextChessPly(3,"e4"),3);
  assert.equal(nextChessPly(3," Qh4# "),4);
  assert.equal(nextChessPly(4,"Qh4#"),4);
  assert.equal(chessPosition(4).h4,"q");
  assert.equal(chessPosition(4).d8,undefined);
  assert.equal(chessPGN(3),"1. f3 e5 2. g4 *");
  assert.equal(chessPGN(4),"1. f3 e5 2. g4 Qh4# 0-1");
  for(const [ply,{san}] of CHESS_MOVES.entries())assert.equal(nextChessPly(ply,san),ply+1);
});
