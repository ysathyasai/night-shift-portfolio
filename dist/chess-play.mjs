import {Chess} from "./chess-engine-1.4.0.mjs";

const files = "abcdefgh";
const labels = {p:"pawn",n:"knight",b:"bishop",r:"rook",q:"queen",k:"king"};
const glyph = {p:"♟\uFE0E",n:"♞",b:"♝",r:"♜",q:"♛",k:"♚"};
const colorName = color => color==="w" ? "White" : "Black";
const storageKey = "nightshift-chess-game-v1";
const coordinate = /^([a-h][1-8])[- ]?([a-h][1-8])([qrbn])?$/i;

// Keep a short move record for resume and undo. Chess.js owns all move legality.
export function newChessGame({fen, saved} = {}) {
  const engine = fen ? new Chess(fen) : new Chess();
  const moves = [];
  function state() {
    const winner = colorName(engine.turn()==="w" ? "b" : "w");
    if (engine.isCheckmate()) return {over:true, result:winner==="White"?"1-0":"0-1", text:`Checkmate. ${winner} wins.`};
    const draw = engine.isStalemate() ? "stalemate" : engine.isInsufficientMaterial() ? "insufficient material"
      : engine.isThreefoldRepetition() ? "threefold repetition" : engine.isDrawByFiftyMoves() ? "the fifty-move rule" : "";
    if (draw) return {over:true, result:"1/2-1/2", text:`Draw by ${draw}.`};
    return {over:false, result:"*", text:`${colorName(engine.turn())} to move.${engine.isCheck()?" Check!":""}`};
  }
  function play(input) {
    if (state().over) return null;
    let move = input;
    if (typeof input==="string") {
      const cleaned = input.trim().replace(/0-0(-0)?/g, token=>token.replace(/0/g,"O"));
      const parsed = coordinate.exec(cleaned);
      move = parsed ? {from:parsed[1].toLowerCase(),to:parsed[2].toLowerCase(),promotion:parsed[3]?.toLowerCase()} : cleaned;
    }
    try {
      const entry = engine.move(move,{strict:true});
      if (!entry) return null;
      moves.push(entry);
      return entry;
    } catch { return null; }
  }
  function undo() { if (!moves.length) return null; engine.undo(); return moves.pop(); }
  function exportPgn() {
    engine.setHeader("Event","Night Shift Chess Arcade");
    engine.setHeader("Result",state().result);
    return engine.pgn({maxWidth:78}) + "\n";
  }
  const encode = () => JSON.stringify(moves.map(({from,to,promotion})=>from+to+(promotion??"")));
  if (saved) {
    try {
      const entries=JSON.parse(saved);
      if (!Array.isArray(entries)||entries.length>6000) throw Error("invalid saved game");
      for (const item of entries)
        if (typeof item!=="string"||!/^([a-h][1-8]){2}[qrbn]?$/.test(item)||!play(item)) throw Error("invalid saved move");
    } catch { while (moves.length) undo(); }
  }
  return {engine,moves,state,play,undo,exportPgn,encode};
}

export function mountChess(doc=globalThis.document) {
  const root=doc.querySelector("#live-chess");
  if (!root||root.dataset.ready) return;
  const win=doc.defaultView;
  let saved;
  try {saved=win.localStorage.getItem(storageKey);} catch {}
  const botGames=new Map();
  let localGame=newChessGame({saved});
  let mode="local", worker=null, botTimeout=null, botFailed=false;
  let game=localGame, selected="", targets=[], flipped=false, focusSquare="e2", promotion=null;
  root.innerHTML=`
    <div class="ch-mode">
      <label for="ch-mode">Opponent</label>
      <select id="ch-mode" aria-describedby="ch-mode-help">
        <option value="local">Two players on this device</option>
        <option value="400">Bot · ≈400 Elo</option>
        <option value="1000">Bot · ≈1000 Elo</option>
        <option value="1500">Bot · ≈1500 Elo</option>
        <option value="1800">Bot · ≈1800 Elo</option>
      </select>
    </div>
    <p class="ch-help" id="ch-mode-help">Against the bot you play White. Ratings are calibrated against other engines, not Chess.com, Lichess, or FIDE. Bot games stay open until reload; download PGN to keep them. <a href="vendor/chess-opponent/SOURCES.md">Calibration and source</a>.</p>
    <p class="ch-live-status" id="ch-live-status" role="status"></p>
    <p class="ch-help" id="ch-save-status" role="status"></p>
    <p class="ch-help" id="ch-live-help">Tap a piece, then a highlighted square. Use arrow keys on the board and Enter to select or move.</p>
    <div class="ch-live-board" role="group" aria-label="Chess board" aria-describedby="ch-live-help"></div>
    <div class="ch-promotion" role="group" aria-label="Choose a promotion piece" hidden>
      <p>Promote pawn to:</p>
      <div class="ch-actions">
        <button type="button" class="utility" data-promote="q">Queen</button>
        <button type="button" class="utility" data-promote="r">Rook</button>
        <button type="button" class="utility" data-promote="b">Bishop</button>
        <button type="button" class="utility" data-promote="n">Knight</button>
        <button type="button" class="utility" data-ch-action="cancel-promotion">Cancel</button>
      </div>
    </div>
    <form class="ch-entry">
      <label for="ch-live-notice">Type a move <span>(e4, Nf3, or e2e4)</span></label>
      <input id="ch-live-notice" name="move" maxlength="16" spellcheck="false" autocapitalize="off" autocomplete="off" required>
      <button class="button" type="submit">Play</button>
    </form>
    <div class="ch-actions" aria-label="Game controls">
      <button class="utility" type="button" data-ch-action="undo">Undo</button>
      <button class="utility" type="button" data-ch-action="flip">Flip board</button>
      <button class="utility" type="button" data-ch-action="pgn">Download PGN</button>
      <button class="utility" type="button" data-ch-action="reset">New game</button>
    </div>
    <div class="ch-confirm" role="group" aria-label="Confirm new game" hidden>
      <p>Replace this game? Download its PGN first if you want to keep it.</p>
      <div class="ch-actions">
        <button class="utility" type="button" data-ch-action="confirm-reset">Start new game</button>
        <button class="utility" type="button" data-ch-action="cancel-reset">Keep playing</button>
      </div>
    </div>
    <details class="ch-record"><summary>Move history <span class="ch-counter"></span></summary><ol></ol></details>
    <p class="ch-help">In this casual mode, threefold repetition and the fifty-move rule are automatic draws.</p>
  `;
  const q=selector=>root.querySelector(selector);
  const board=q(".ch-live-board"), status=q("#ch-live-status"), form=q(".ch-entry"), input=q("#ch-live-notice");
  const opponent=q("#ch-mode");
  const promo=q(".ch-promotion"), confirm=q(".ch-confirm"), record=q(".ch-record ol"), counter=q(".ch-counter");
  const action=name=>q(`[data-ch-action="${name}"]`);
  const squares=new Map();
  const visualOrder=()=>Array.from({length:64},(_,i)=>flipped ? files[7-i%8]+(1+Math.floor(i/8)) : files[i%8]+(8-Math.floor(i/8)));
  for(const square of visualOrder()){
    const b=doc.createElement("button");
    b.type="button"; b.className="ch-square"; b.dataset.chSquare=square;
    b.innerHTML='<span class="ch-file" aria-hidden="true"></span><span class="ch-rank" aria-hidden="true"></span><span class="ch-piece" aria-hidden="true"></span>';
    squares.set(square,b); board.append(b);
  }
  const setStatus=text=>{status.textContent=text;};
  const saveStatus=q("#ch-save-status");
  const saveInfo="This browser can autosave one game.";
  const saveUnavailable="This board couldn’t be saved. Use Download PGN to keep your moves.";
  function showSaveStatus(text) {
    if (saveStatus.textContent!==text) saveStatus.textContent=text;
  }
  showSaveStatus(saved===undefined ? saveUnavailable : saveInfo);
  function save() {
    if (mode!=="local") return;
    // Without a starting snapshot, don't replace a save this tab could not read.
    if (saved===undefined) return;
    try {
      const storage=win.localStorage;
      // Guard against an older tab overwriting a newer save. This is not a cross-tab lock.
      if (storage.getItem(storageKey)!==saved) {
        showSaveStatus("Another tab changed the saved game. This board wasn’t saved. Use Download PGN to keep your moves.");
        return;
      }
      const next=game.encode();
      storage.setItem(storageKey,next);
      saved=next;
      showSaveStatus(saveInfo);
    } catch {
      showSaveStatus(saveUnavailable);
    }
  }
  function setBoardTabStop(square) {
    if(square===focusSquare)return;
    squares.get(focusSquare).tabIndex=-1;
    focusSquare=square;
    squares.get(focusSquare).tabIndex=0;
  }
  function focusBoard(square) { setBoardTabStop(square); squares.get(square).focus(); }
  function renderBoard() {
    const last=game.moves.at(-1);
    const allowed=new Map(targets.map(move=>[move.to,move]));
    const check=game.engine.isCheck();
    const order=visualOrder();
    for(let i=0;i<order.length;i++){
      const sq=order[i], b=squares.get(sq), piece=game.engine.get(sq), end=allowed.get(sq);
      b.tabIndex=sq===focusSquare?0:-1;
      b.setAttribute("aria-pressed",String(selected===sq));
      b.setAttribute("aria-label",`${sq}, ${piece?`${colorName(piece.color)} ${labels[piece.type]}`:"empty"}${end?", legal destination":""}`);
      b.dataset.shade=String((files.indexOf(sq[0])+Number(sq[1]))%2===1);
      b.classList.toggle("ch-last",sq===last?.from||sq===last?.to);
      b.classList.toggle("ch-target",Boolean(end));
      b.classList.toggle("ch-capture",Boolean(end?.captured));
      b.classList.toggle("ch-checked",Boolean(check&&piece?.type==="k"&&piece.color===game.engine.turn()));
      b.querySelector(".ch-file").textContent=i>=56?sq[0]:"";
      b.querySelector(".ch-rank").textContent=i%8===0?sq[1]:"";
      const face=b.querySelector(".ch-piece");
      face.textContent=glyph[piece?.type]??"";
      face.dataset.color=piece?.color??"";
    }
  }
  const botTurn=()=>mode!=="local"&&game.engine.turn()==="b"&&!game.state().over;
  function cancelBot() {
    if(botTimeout!==null)win.clearTimeout(botTimeout);
    botTimeout=null;
    worker?.terminate();
    worker=null;
    botFailed=false;
  }
  function statusText() {
    const facts=game.state();
    if(facts.over||!botTurn())return facts.text;
    return botFailed ? "Bot unavailable. Undo to retry, or switch opponents." : `Bot ${mode} is thinking…`;
  }
  function requestReply() {
    if(!botTurn()||botTimeout!==null||botFailed)return;
    let pending;
    function fail() {
      cancelBot();
      botFailed=true;
      render();
    }
    try {
      pending=worker??new win.Worker(new URL("./vendor/chess-opponent/worker.mjs",import.meta.url),{type:"module"});
      worker=pending;
      pending.onmessage=({data})=>{
        if(worker!==pending)return;
        win.clearTimeout(botTimeout);
        botTimeout=null;
        if(!botTurn()||typeof data!=="string"||!commit(data,{fromBot:true}))fail();
      };
      pending.onerror=event=>{
        if(worker!==pending)return;
        event.preventDefault();
        fail();
      };
      botTimeout=win.setTimeout(()=>{if(worker===pending)fail();},15000);
      pending.postMessage({fen:game.engine.fen(),level:mode});
    } catch {fail();}
  }
  function render() {
    renderBoard();
    const facts=game.state();
    setStatus(statusText());
    action("undo").disabled=action("pgn").disabled=!game.moves.length;
    input.disabled=form.querySelector("button").disabled=facts.over||Boolean(promotion)||botTurn();
    const items=[];
    for(let i=0;i<game.moves.length;i+=2){
      const item=doc.createElement("li");
      item.textContent=game.moves.slice(i,i+2).map(move=>move.san).join("  ");
      items.push(item);
    }
    record.replaceChildren(...items);
    counter.textContent=game.moves.length?`(${game.moves.length} half-moves)`:"";
  }
  function clearSelection() {selected="";targets=[];promotion=null;promo.hidden=true;}
  function commit(move,{focus=false,fromBot=false}={}) {
    if(!fromBot&&botTurn())return false;
    const made=game.play(move);
    if (!made){setStatus("Illegal move. "+game.state().text);return false;}
    clearSelection();
    // A worker reply must not move the keyboard tab stop or steal focus.
    if(!fromBot)focusSquare=made.to;
    input.value="";
    save();render();
    if(focus)squares.get(focusSquare).focus();
    requestReply();
    return true;
  }
  function pick(square) {
    if(promotion||game.state().over||botTurn())return;
    const from=game.engine.get(square);
    if(square===selected){clearSelection();render();return;}
    if(from?.color===game.engine.turn()){
      selected=square;
      targets=game.engine.moves({square,verbose:true});
      renderBoard();
      setStatus(`${square}: ${targets.length ? "choose a highlighted square." : "this piece has no legal moves."}`);
      return;
    }
    const possible=targets.filter(move=>move.to===square);
    if(possible.length===1){commit({from:selected,to:square},{focus:true});return;}
    if(possible.some(move=>move.promotion)){
      promotion={from:selected,to:square};
      promo.hidden=false;
      render();
      setStatus("Choose the piece your pawn becomes.");
      q('[data-promote="q"]').focus();
      return;
    }
    setStatus(selected?"That square is not a legal destination.":"Choose a piece belonging to the side on move.");
  }
  opponent.addEventListener("change",()=>{
    cancelBot();
    clearSelection();
    confirm.hidden=true;
    mode=opponent.value;
    if(mode==="local")game=localGame;
    else {
      if(!botGames.has(mode))botGames.set(mode,newChessGame());
      game=botGames.get(mode);
    }
    input.value="";
    saveStatus.hidden=mode!=="local";
    render();
    requestReply();
  });
  board.addEventListener("click",e=>{
    const square=e.target.closest("[data-ch-square]")?.dataset.chSquare;
    if(square){setBoardTabStop(square);pick(square);}
  });
  board.addEventListener("keydown",e=>{
    const square=e.target.closest("[data-ch-square]")?.dataset.chSquare;
    if(!square)return;
    if(e.key==="Escape"){if(selected){e.stopPropagation();clearSelection();render();}return;}
    const offset={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];
    if(!offset)return;
    e.preventDefault();
    const order=visualOrder(), index=order.indexOf(square);
    const row=Math.min(7,Math.max(0,Math.floor(index/8)+offset[0])), col=Math.min(7,Math.max(0,index%8+offset[1]));
    focusBoard(order[row*8+col]);
  });
  form.addEventListener("submit",e=>{
    e.preventDefault();
    if(promotion)return;
    const focusInForm=form.contains(doc.activeElement);
    if(commit(input.value)&&input.disabled&&focusInForm)action("undo").focus();
  });
  promo.addEventListener("keydown",e=>{
    if(e.key!=="Escape")return;
    e.stopPropagation();action("cancel-promotion").click();
  });
  root.addEventListener("keydown",e=>{
    if(e.key!=="Escape"||confirm.hidden)return;
    e.preventDefault();action("cancel-reset").click();
  });
  root.addEventListener("click",e=>{
    const use=e.target.closest("[data-ch-action],[data-promote]");
    if(!use)return;
    if(use.dataset.promote&&promotion){commit({...promotion,promotion:use.dataset.promote},{focus:true});return;}
    switch(use.dataset.chAction){
      case "cancel-promotion": clearSelection();render();focusBoard(focusSquare);break;
      case "undo": {
        cancelBot();
        if(mode!=="local"&&game.engine.turn()==="w")game.undo();
        const move=game.undo();
        clearSelection(); save();render();
        if(move){setStatus(`Undid ${move.san}. ${game.state().text}`);if(action("undo").disabled)focusBoard(move.from);}
        break;
      }
      case "flip":
        flipped=!flipped;board.append(...visualOrder().map(square=>squares.get(square)));
        renderBoard();setStatus(`${flipped?"Black":"White"} pieces at the bottom. ${statusText()}`);break;
      case "pgn": {
        const href=URL.createObjectURL(new Blob([game.exportPgn()],{type:"application/x-chess-pgn"}));
        const link=doc.createElement("a");link.href=href;link.download="night-shift-chess.pgn";link.click();
        setTimeout(()=>URL.revokeObjectURL(href),1500);
        break;
      }
      case "reset":
        if(!game.moves.length){clearSelection();render();break;}
        confirm.hidden=false;action("cancel-reset").focus();break;
      case "cancel-reset":confirm.hidden=true;action("reset").focus();break;
      case "confirm-reset":
        cancelBot();
        game=newChessGame();
        if(mode==="local")localGame=game;
        else botGames.set(mode,game);
        clearSelection(); confirm.hidden=true; input.value=""; save();render();focusBoard("e2");break;
    }
  });
  root.dataset.ready="true";
  render();
  if(game.moves.length) setStatus("Game restored. "+game.state().text);
}
