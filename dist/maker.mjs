export const POCKET_STAGES = [
  {label:"Start in Termux",command:"proot-distro login debian",title:"Android stays in control.",body:"Termux provides the terminal. Sai used proot-distro to open a Debian user space, rather than rooting the phone or compiling the entire stack on-device."},
  {label:"Load the model",command:"ollama pull tinyllama",title:"The download wasn’t the whole wait.",body:"He installed Ollama inside Debian and pulled TinyLlama. The article singles out unpacking and preparation as the slow part."},
  {label:"Run locally",command:"ollama serve   /   ollama run tinyllama",title:"The second session talks to the first.",body:"One Termux session ran Ollama’s server. A second Debian session opened the model locally. The browser replay doesn’t execute commands or contact any model."},
  {label:"Read the result",command:"RESULT  /  ON-DEVICE INFERENCE",title:"It worked. That didn’t make it practical.",body:"Sai reported roughly 30 seconds for his first response and a phone that got warm. That’s one observation from his experiment, not a benchmark."}
];

export const CHESS_MOVES=[
  {san:"f3",from:"f2",to:"f3",note:"White moves the f-pawn, opening a diagonal toward the king."},
  {san:"e5",from:"e7",to:"e5",note:"Black clears the way for the queen."},
  {san:"g4",from:"g2",to:"g4",note:"White pushes another pawn and leaves the diagonal exposed."},
  {san:"Qh4#",from:"d8",to:"h4",note:"Checkmate. The queen attacks e1 along h4–g3–f2–e1."}
];
export function chessPosition(ply=0){
  const board={};
  [..."rnbqkbnr"].forEach((piece,i)=>{
    const file="abcdefgh"[i];
    Object.assign(board,{[file+"8"]:piece,[file+"7"]:"p",[file+"2"]:"P",[file+"1"]:piece.toUpperCase()});
  });
  for(const {from,to} of CHESS_MOVES.slice(0,Math.max(0,ply))){board[to]=board[from];delete board[from];}
  return board;
}
export function chessPGN(ply){
  const moves=CHESS_MOVES.slice(0,Math.max(0,ply)).map((move,i)=>(i%2===0?`${1+i/2}. `:"")+move.san).join(" ");
  return [moves,ply>=CHESS_MOVES.length?"0-1":"*"].filter(Boolean).join(" ");
}
export function nextChessPly(ply,entry){
  return CHESS_MOVES[ply]?.san===entry.trim()?ply+1:ply;
}
export function mountPocket(doc){
  const pocket=doc.querySelector("#pocket-replay");
  if(!pocket||pocket.dataset.ready)return;
  pocket.dataset.ready="true";
  let stage=0;
  const stageButtons=[...pocket.querySelectorAll("[data-pocket-step]")];
  const showStage=()=>{
    const data=POCKET_STAGES[stage];
    pocket.querySelector("code").textContent=data.command;
    pocket.querySelector("h3").textContent=data.title;
    pocket.querySelector(".maker-explanation").textContent=data.body;
    stageButtons.forEach((button,i)=>button.setAttribute("aria-pressed",String(i===stage)));
  };
  stageButtons.forEach((button,i)=>button.addEventListener("click",()=>{stage=i;showStage();}));
  showStage();
}

export function mountReplay(doc){
  const display=doc.querySelector("#chess-board");
  if(!display||display.dataset.ready)return;
  const form=doc.querySelector("#chess-entry"), entry=doc.querySelector("#chess-san"),
    submit=form.querySelector("button"), status=doc.querySelector("#chess-status"), notation=doc.querySelector("#chess-pgn"),
    undo=doc.querySelector("#chess-undo"), exportButton=doc.querySelector("#chess-export"), hint=doc.querySelector("#chess-hint");
  const pieces={p:["♟","black pawn"],r:["♜","black rook"],n:["♞","black knight"],b:["♝","black bishop"],q:["♛","black queen"],k:["♚","black king"],P:["♙","white pawn"],R:["♖","white rook"],N:["♘","white knight"],B:["♗","white bishop"],Q:["♕","white queen"],K:["♔","white king"]};
  let ply=3;
  const cells=[];
  for(let rank=8;rank>=1;rank--){
    const tr=display.insertRow(-1), edge=doc.createElement("th");
    edge.scope="row";edge.textContent=rank;tr.append(edge);
    [..."abcdefgh"].forEach((file,index)=>{
      const cell=tr.insertCell(-1);cell.dataset.square=file+rank;cell.dataset.shade=(index+rank)%2;
      cells.push(cell);
    });
  }
  const renderChess=()=>{
    const board=chessPosition(ply),move=CHESS_MOVES[ply-1];
    for(const cell of cells){
      const at=cell.dataset.square,piece=pieces[board[at]];
      cell.textContent=piece?.[0]??"";
      cell.setAttribute("aria-label",at+(piece?" "+piece[1]:" empty"));
      cell.classList.toggle("last-move",move?.from===at||move?.to===at);
    }
    notation.textContent=chessPGN(ply);
    undo.disabled=ply===0;exportButton.disabled=ply===0;
    submit.disabled=entry.disabled=hint.disabled=ply===4;
  };
  form.addEventListener("submit",event=>{
    event.preventDefault();
    const next=nextChessPly(ply,entry.value);
    if(next===ply){status.textContent="Not the move in this replay. Try the hint for the recorded notation.";return;}
    status.textContent=CHESS_MOVES[ply].note;ply=next;entry.value="";renderChess();
    if(ply===4)undo.focus();
  });
  hint.addEventListener("click",()=>{
    const next=CHESS_MOVES[ply];
    if(next){status.textContent="Recorded move: "+next.san;entry.focus();}
  });
  undo.addEventListener("click",()=>{
    if(!ply)return;
    const removed=CHESS_MOVES[--ply];entry.value="";renderChess();
    status.textContent="Undid "+removed.san+". "+(ply%2===0?"White":"Black")+" to play.";
    if(!ply)entry.focus();
  });
  doc.querySelector("#chess-reset").addEventListener("click",()=>{
    ply=3;entry.value="";renderChess();status.textContent="Black to move. Find checkmate in one.";
  });
  exportButton.addEventListener("click",()=>{
    const result=ply===4?"0-1":"*";
    const blob=new Blob([`[Event "Night Shift: Terminal Chess replay"]\n[Result "${result}"]\n\n${chessPGN(ply)}\n`],{type:"application/x-chess-pgn"});
    const href=URL.createObjectURL(blob),link=doc.createElement("a");
    link.href=href;link.download="night-shift-terminal-chess.pgn";link.click();
    setTimeout(()=>URL.revokeObjectURL(href),1000);
  });
  renderChess();
  display.dataset.ready="true";
}
