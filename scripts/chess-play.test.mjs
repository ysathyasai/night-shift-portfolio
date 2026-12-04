import test from "node:test";
import assert from "node:assert/strict";
import {newChessGame} from "../dist/chess-play.mjs";

test("starts with orthodox chess, alternates players, and rejects illegal moves",()=>{
  const g=newChessGame();
  assert.equal(g.engine.board().flat().filter(Boolean).length,32);
  assert.equal(g.engine.moves().length,20);
  assert.equal(g.play("e5"),null);
  assert.equal(g.play("e2e4").san,"e4");
  assert.equal(g.play("Nf3"),null);
  assert.equal(g.play("c5").san,"c5");
  assert.equal(g.play({from:"g1",to:"f3"}).san,"Nf3");
});

test("castling moves the rook and cannot cross an attacked square",()=>{
  const g=newChessGame({fen:"r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1"});
  assert.equal(g.play("0-0").san,"O-O");
  assert.equal(g.engine.get("g1").type,"k");
  assert.equal(g.engine.get("f1").type,"r");
  assert.equal(g.undo().san,"O-O");
  assert.equal(g.engine.get("h1").type,"r");
  const attacked=newChessGame({fen:"k4r2/8/8/8/8/8/8/4K2R w K - 0 1"});
  assert.equal(attacked.play("O-O"),null);
});

test("en passant is legal only immediately after the double pawn move",()=>{
  const g=newChessGame();
  for(const san of ["e4","a6","e5","d5"]) assert.ok(g.play(san));
  assert.equal(g.play("e5d6").san,"exd6");
  assert.equal(g.engine.get("d5"),undefined);
  g.undo();
  assert.ok(g.play("Nf3"));assert.ok(g.play("Nc6"));
  assert.equal(g.play("e5d6"),null);
});

test("promotion requires a valid choice, and underpromotion works",()=>{
  const g=newChessGame({fen:"7k/P7/8/8/6p1/8/8/7K w - - 0 1"});
  assert.equal(g.play("a7a8"),null);
  assert.equal(g.play("a7a8n").san,"a8=N");
  assert.equal(g.engine.get("a8").type,"n");
});

test("mate ends the game, updates exported PGN, and can be undone",()=>{
  const g=newChessGame();
  for(const san of ["f3","e5","g4","Qh4#"]) assert.ok(g.play(san));
  assert.deepEqual(g.state(),{over:true,result:"0-1",text:"Checkmate. Black wins."});
  assert.equal(g.play("Bg2"),null);
  assert.match(g.exportPgn(),/\[Result "0-1"\]/);
  assert.match(g.exportPgn(),/Qh4# 0-1/);
  assert.equal(g.undo().san,"Qh4#");
  assert.equal(g.state().over,false);
  assert.match(g.exportPgn(),/\[Result "\*"\]/);
});

test("recognizes stalemate, insufficient material, repetition, and the fifty-move rule",()=>{
  assert.match(newChessGame({fen:"7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"}).state().text,/stalemate/);
  assert.match(newChessGame({fen:"7k/8/6K1/8/8/8/8/8 b - - 0 1"}).state().text,/insufficient/);
  assert.match(newChessGame({fen:"7k/8/6K1/8/8/8/8/R7 w - - 100 51"}).state().text,/fifty-move/);
  const g=newChessGame();
  for(const san of ["Nf3","Nf6","Ng1","Ng8","Nf3","Nf6","Ng1","Ng8"]) assert.ok(g.play(san));
  assert.match(g.state().text,/threefold/);
});

test("restores the original move history so an old game can still be undone",()=>{
  const g=newChessGame();
  g.play("d4");g.play("Nf6");g.play("c4");
  const restored=newChessGame({saved:g.encode()});
  assert.equal(restored.engine.fen(),g.engine.fen());
  assert.equal(restored.undo().san,"c4");
  assert.match(restored.exportPgn(),/1\. d4 Nf6 \*/);
  assert.equal(newChessGame({saved:'["e2e4","bad"]'}).moves.length,0);
});
