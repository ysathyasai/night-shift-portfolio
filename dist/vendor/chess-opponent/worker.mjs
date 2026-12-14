// SPDX-License-Identifier: GPL-3.0-or-later
// Independent chess engine service: one FEN in, one coordinate move out.
import {chooseBotMove} from "./presets.mjs";

let engine, ready, running=false, handleLine=null, rejectSearch=null;
function openEngine() {
  if(!ready)ready=new Promise((resolve,reject)=>{
    engine=new Worker(new URL("./stockfish-19-lite-single.js",import.meta.url));
    engine.onerror=event=>{
      event.preventDefault();
      const error=new Error("Chess engine failed to load");
      reject(error);
      rejectSearch?.(error);
    };
    engine.onmessage=({data})=>{
      for(const line of String(data).split("\n")){
        if(line==="readyok")resolve();
        else handleLine?.(line);
      }
    };
    engine.postMessage("uci");
    engine.postMessage("isready");
  });
  return ready;
}
async function search(fen,{nodes,multipv}) {
  await openEngine();
  return new Promise((resolve,reject)=>{
    const sign=fen.split(" ")[1]==="b"?-1:1;
    const lines=new Map();
    rejectSearch=reject;
    handleLine=line=>{
      if(line.startsWith("info ")&&!/(lower|upper)bound/.test(line)){
        const score=/\bscore (cp|mate) (-?\d+)\b/.exec(line);
        const pv=/\bpv (\S+)/.exec(line);
        if(!score||!pv)return;
        const rank=Number(/\bmultipv (\d+)/.exec(line)?.[1]??1);
        const raw=Number(score[2]), mate=raw*sign;
        const cp=score[1]==="cp"?raw*sign:(mate>0?1:-1)*(10000-Math.abs(mate)*10);
        lines.set(rank,{cp,pv:[pv[1]]});
      }else if(line.startsWith("bestmove ")){
        handleLine=null;
        rejectSearch=null;
        resolve({best:line.split(" ")[1],lines:[...lines].sort(([a],[b])=>a-b).map(([,entry])=>entry)});
      }
    };
    // Match the upstream calibration search: reset the hash between positions,
    // use a fixed node budget and the same five lines (not wall time).
    for(const command of ["ucinewgame",`setoption name MultiPV value ${multipv}`,
      "setoption name UCI_LimitStrength value false","setoption name Skill Level value 20",
      `position fen ${fen}`,`go nodes ${nodes}`])engine.postMessage(command);
  });
}

self.onmessage=async ({data:{fen,level}})=>{
  if(running)return;
  running=true;
  try {
    // Start the engine only in bot mode, with no requests outside this site.
    await openEngine();
    self.postMessage(await chooseBotMove(search,fen,level));
  } catch {self.postMessage(null);}
  finally {running=false;}
};
