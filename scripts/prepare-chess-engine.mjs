import {createHash} from "node:crypto";
import {writeFile} from "node:fs/promises";
import {join} from "node:path";

const release="https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1/";
const assets={
  "stockfish-19-lite-single.js":[28230,"ccb130d7ff29408531c47d859a49f91d59d4f482d05a53eb1a3231a4f624c91a"],
  "stockfish-19-lite-single.wasm":[1845971,"ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de"],
};
export async function prepareChessEngine(dir){
  await Promise.all(Object.entries(assets).map(async ([name,[size,sha]])=>{
    const response=await fetch(release+name,{signal:AbortSignal.timeout(45000)});
    if(!response.ok)throw new Error(`Chess engine download failed: ${name} (HTTP ${response.status})`);
    const reader=response.body.getReader();
    let read=0;
    const chunks=[];
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      read+=value.byteLength;
      if(read>size){await reader.cancel();throw new Error(`Unexpected chess engine size: ${name}`);}
      chunks.push(value);
    }
    const bytes=Buffer.concat(chunks);
    if(bytes.length!==size||createHash("sha256").update(bytes).digest("hex")!==sha)
      throw new Error(`Chess engine checksum mismatch: ${name}`);
    await writeFile(join(dir,name),bytes);
  }));
}
