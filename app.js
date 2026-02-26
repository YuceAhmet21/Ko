const $ = (id)=>document.getElementById(id);

const DEFAULT_TEKLI = ["Ahmet","Halitcan","Kübra","Zekos"];
const DEFAULT_ESLI  = ["Ahmet & Kübra","Halitcan & Zekos"];

let state = null;
let undoStack = [];

function deepClone(x){ return JSON.parse(JSON.stringify(x)); }
function pushUndo(){
  undoStack.push(deepClone(state));
  if(undoStack.length>200) undoStack.shift();
}
function undo(){
  if(undoStack.length<=1) return;
  undoStack.pop();
  state = deepClone(undoStack[undoStack.length-1]);
  renderAll();
  focusStone();
}

function newHand(){
  return {
    cells: state.cols.map(()=>({ stone:null, ceza:0, kafa:0, locked:false, status:null })),
    finisherIndex: null,
    finisherType: null
  };
}

function startMode(mode){
  const cols = mode==="tekli" ? DEFAULT_TEKLI : DEFAULT_ESLI;
  state = {
    mode,
    cols,
    handNo: 1,
    rows: [],
    totals: cols.map(()=>0),
    active: 0,
    hand: null
  };
  state.hand = newHand();
  $("badgeMode").textContent = mode==="tekli" ? "Tekli" : "Eşli";
  $("btn202").textContent = mode==="tekli" ? "202" : "400";
  $("screenMode").classList.add("hidden");
  $("screenGame").classList.remove("hidden");
  $("note").textContent = "";
  pushUndo();
  renderAll();
  focusStone();
}

function showMenu(){
  $("screenGame").classList.add("hidden");
  $("screenMode").classList.remove("hidden");
}

function focusStone(){
  const cell = state.hand.cells[state.active];
  const input = $("inpStone");
  if(cell.locked){
    input.value = "";
    input.disabled = true;
    return;
  }
  input.disabled = false;
  input.value = "";
  try{ input.focus(); }catch(e){}
}

/* Calculations */
function baseStone(i){
  const cell = state.hand.cells[i];
  if(cell.status==="202"){
    return state.mode==="tekli" ? 202 : 400;
  }
  if(cell.status==="SILER" || cell.status==="CIFT_SILER" || cell.status==="800" || cell.status==="ELOKEY"){
    return 0;
  }
  return (typeof cell.stone==="number") ? cell.stone : 0;
}
function silerPenalty(i){
  const s = state.hand.cells[i].status;
  return (s==="SILER" || s==="CIFT_SILER" || s==="800" || s==="ELOKEY") ? -101 : 0;
}
function computeHandContrib(){
  const n = state.cols.length;
  const out = new Array(n).fill(0);
  for(let i=0;i<n;i++){
    const c = state.hand.cells[i];
    out[i] += baseStone(i);
    out[i] += c.ceza*101;
    out[i] -= c.kafa*101;
    out[i] += silerPenalty(i);
  }
  // ÇİFTLE SİLER: rakip taşları x2 (ceza/kafa çarpılmaz)
  if(state.hand.finisherType==="CIFT_SILER" && state.hand.finisherIndex!==null){
    const fin = state.hand.finisherIndex;
    for(let i=0;i<n;i++){
      if(i===fin) continue;
      const c = state.hand.cells[i];
      let stoneVal = null;
      if(c.status==="202") stoneVal = state.mode==="tekli" ? 202 : 400;
      else if(c.status===null && typeof c.stone==="number") stoneVal = c.stone;
      else if(typeof c.stone==="number") stoneVal = c.stone; // auto values in other cases
      if(typeof stoneVal==="number") out[i] += stoneVal;
    }
  }
  return out;
}
function runningTotals(){
  const totals = state.totals.slice();
  const contrib = computeHandContrib();
  for(let i=0;i<totals.length;i++) totals[i] += contrib[i];
  return totals;
}

/* Rendering */
function renderHeader(){
  const tr = $("rowNames");
  tr.innerHTML = "";
  const totals = runningTotals();
  const min = Math.min(...totals);
  const max = Math.max(...totals);

  state.cols.forEach((name,i)=>{
    const th = document.createElement("th");
    th.innerHTML = `<div class="nameCell"><div>${escapeHtml(name)}</div><div class="total ${totals[i]===min?'leader':''} ${totals[i]===max?'trailer':''}">${totals[i]}</div></div>`;
    tr.appendChild(th);
  });
}
function cellTextLive(i){
  const c = state.hand.cells[i];
  const parts = [];
  if(c.status==="SILER") parts.push("S");
  if(c.status==="CIFT_SILER") parts.push("ÇS");
  if(c.status==="800") parts.push("800");
  if(c.status==="ELOKEY") parts.push("EL OKEY");
  if(c.status==="202") parts.push(state.mode==="tekli" ? "202" : "400");
  if(c.status===null && typeof c.stone==="number") parts.unshift(String(c.stone));
  if(c.ceza>0) parts.push(`C${c.ceza}`);
  if(c.kafa>0) parts.push(`K${c.kafa}`);
  if(state.hand.finisherType==="CIFT_SILER" && state.hand.finisherIndex!==null && i!==state.hand.finisherIndex){
    const hasStone = (c.status==="202") || (typeof c.stone==="number");
    if(hasStone) parts.push("x2");
  }
  return parts.length ? parts.join(" ") : "—";
}
function renderBody(){
  const tb = $("tbodyHands");
  tb.innerHTML = "";
  // history
  for(const row of state.rows){
    const tr = document.createElement("tr");
    row.forEach(t=>{
      const td = document.createElement("td");
      td.textContent = t;
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  }
  // current
  const tr = document.createElement("tr");
  for(let i=0;i<state.cols.length;i++){
    const td = document.createElement("td");
    td.textContent = cellTextLive(i);
    const c = state.hand.cells[i];
    if(!c.locked && c.status===null && c.stone===null && c.ceza===0 && c.kafa===0) td.classList.add("muted");
    tr.appendChild(td);
  }
  tb.appendChild(tr);
}
function renderActive(){
  $("handNo").textContent = String(state.handNo);
  $("activeName").textContent = state.cols[state.active];
  const c = state.hand.cells[state.active];
  $("xCeza").textContent = `x${c.ceza}`;
  $("xKafa").textContent = `x${c.kafa}`;
  $("inpStone").disabled = c.locked;
}
function renderAll(){
  renderHeader();
  renderBody();
  renderActive();
}
function escapeHtml(s){
  return String(s).replace(/[&<>"']/g, (m)=>({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
}

/* Flow helpers */
function setActive(i){
  state.active = i;
  $("note").textContent = "";
  renderAll();
  focusStone();
}
function advanceActive(){
  setActive((state.active+1) % state.cols.length);
}
function tryFinalizeAfterSave(){
  if(state.hand.finisherType==="SILER" || state.hand.finisherType==="CIFT_SILER"){
    const fin = state.hand.finisherIndex;
    for(let i=0;i<state.cols.length;i++){
      if(i===fin) continue;
      const c = state.hand.cells[i];
      const ok = (c.status==="202") || (typeof c.stone==="number");
      if(!ok) return;
    }
    finalizeHand();
  }
}

/* Actions */
function addCeza(){
  state.hand.cells[state.active].ceza += 1;
  renderAll(); pushUndo();
}
function addKafa(){
  state.hand.cells[state.active].kafa += 1;
  renderAll(); pushUndo();
}
function saveStone(){
  const c = state.hand.cells[state.active];
  if(c.locked) return;
  const vStr = ($("inpStone").value||"").trim();
  const v = vStr==="" ? 0 : Number(vStr);
  c.stone = Number.isFinite(v) ? v : 0;
  renderAll(); pushUndo();
  advanceActive();
  tryFinalizeAfterSave();
}
function pressSiler(isCift){
  const idx = state.active;
  state.hand.finisherIndex = idx;
  state.hand.finisherType  = isCift ? "CIFT_SILER" : "SILER";
  const c = state.hand.cells[idx];
  c.status = isCift ? "CIFT_SILER" : "SILER";
  c.locked = true;
  c.stone = null;
  $("note").textContent = isCift ? "ÇİFTLE SİLER aktif: rakip taşları x2." : "SİLER aktif: -101.";
  renderAll(); pushUndo();
  advanceActive();
}
function closeHandAuto(type){
  const finIdx = state.active;
  const fin = state.hand.cells[finIdx];
  state.hand.finisherIndex = finIdx;
  state.hand.finisherType  = type;
  fin.status = type;
  fin.locked = true;
  fin.stone = null;

  if(state.mode==="tekli"){
    const auto = type==="800" ? 400 : 800;
    for(let i=0;i<state.cols.length;i++){
      const c = state.hand.cells[i];
      c.locked = true;
      if(i!==finIdx) c.stone = auto;
    }
  }else{
    const opp = finIdx===0 ? 1 : 0;
    const auto = type==="800" ? 800 : 1600;
    for(let i=0;i<state.cols.length;i++){
      const c = state.hand.cells[i];
      c.locked = true;
      if(i===opp) c.stone = auto;
      else if(i!==finIdx) c.stone = 0;
    }
  }
  finalizeHand();
}
function press202(){
  const c = state.hand.cells[state.active];
  c.status = "202";
  c.locked = true;
  c.stone = state.mode==="tekli" ? 202 : 400;
  finalizeHand();
}
function finalizeHand(){
  const contrib = computeHandContrib();
  const row = [];
  for(let i=0;i<state.cols.length;i++){
    row.push(cellTextLive(i));
  }
  state.rows.push(row);
  for(let i=0;i<state.totals.length;i++) state.totals[i] += contrib[i];
  state.handNo += 1;
  state.hand = newHand();
  state.active = 0;
  $("note").textContent = "";
  renderAll(); pushUndo();
  focusStone();
}

/* Wiring */
$("btnTekli").addEventListener("click", ()=>startMode("tekli"));
$("btnEsli").addEventListener("click", ()=>startMode("esli"));
$("btnMenu").addEventListener("click", showMenu);
$("btnUndo").addEventListener("click", undo);

$("btnCeza").addEventListener("click", addCeza);
$("btnKafa").addEventListener("click", addKafa);

$("btnSaveStone").addEventListener("click", saveStone);
$("inpStone").addEventListener("keydown", (e)=>{ if(e.key==="Enter"){ e.preventDefault(); saveStone(); } });

$("btnSiler").addEventListener("click", ()=>pressSiler(false));
$("btnCiftSiler").addEventListener("click", ()=>pressSiler(true));

$("btn202").addEventListener("click", press202);
$("btn800").addEventListener("click", ()=>closeHandAuto("800"));
$("btnElOkey").addEventListener("click", ()=>closeHandAuto("ELOKEY"));

// tap current row cell to change active
document.addEventListener("click", (e)=>{
  if(!state) return;
  const td = e.target.closest("td"); if(!td) return;
  const tr = td.parentElement; if(!tr) return;
  const tbody = tr.parentElement; if(!tbody || tbody.id!=="tbodyHands") return;
  const trs = Array.from(tbody.querySelectorAll("tr"));
  if(trs[trs.length-1] !== tr) return;
  const idx = Array.from(tr.children).indexOf(td);
  if(idx>=0 && idx<state.cols.length) setActive(idx);
});