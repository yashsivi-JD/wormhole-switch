const $ = (id) => document.getElementById(id);
const state = {
  level: 1, score: 0, energy: 3, round: 1, totalRounds: 8,
  safe: "blue", signal: "blue", environment: "CALM",
  timeLeft: 0, timer: null, transitionTimer: null, active: false, locked: false
};

const levelSettings = {
  1: {name:"TRAINING FLIGHT", seconds:8, rounds:8, energy:3, rule:"Choose the portal that matches the signal.", environment:false},
  2: {name:"SWITCH ZONE", seconds:6, rounds:8, energy:3, rule:"CALM = match signal. FLARE = choose the opposite colour.", environment:true},
  3: {name:"WORMHOLE SURVIVAL", seconds:4, rounds:8, energy:2, rule:"Follow the signal and environmental switch. Energy is limited!", environment:true}
};
let modalAction = startGame;

function stopTimer(){
  if(state.timer!==null){
    clearTransition();
    clearInterval(state.timer);
    state.timer=null;
  }
  function clearTransition(){
    if(state.transitionTimer!==null){
      clearTimeout(state.transitionTimer);
      state.transitionTimer=null;
    }
  }
  function scheduleNextRound(delay){
    clearTransition();
    state.transitionTimer=setTimeout(()=>{
      state.transitionTimer=null;
      if(state.active)nextRound();
    },delay);
  }
}
function updateHud(){
  $("score").textContent = state.score;
  $("level").textContent = `${state.level} / 3`;
  $("energy").textContent = "♥ ".repeat(state.energy).trim() || "—";
  $("energy").setAttribute("aria-label", `${state.energy} energy unit${state.energy === 1 ? "" : "s"}`);
  const completedRounds = Math.min(state.round - 1, state.totalRounds);
  $("level-progress").style.width = `${(completedRounds/state.totalRounds)*100}%`;
  $("level-progress").parentElement.setAttribute("aria-valuemax", state.totalRounds);
  $("level-progress").parentElement.setAttribute("aria-valuenow", completedRounds);
  $("round-count").textContent = `ROUND ${Math.min(state.round,state.totalRounds)} / ${state.totalRounds}`;
}
function showModal(title, message, buttonText="Continue mission", action=startGame){
  $("modal-title").innerHTML = title;
  $("modal-text").textContent = message;
  $("start-btn").innerHTML = `${buttonText} <span>→</span>`;
  modalAction=action;
  $("modal").classList.add("show");
}
function hideModal(){ $("modal").classList.remove("show"); }
function startGame(){
  clearTransition();
  state.level=1; state.score=0; state.round=1; state.active=true;
  state.totalRounds=levelSettings[1].rounds;
  state.energy=levelSettings[1].energy;
  hideModal(); updateHud(); nextRound();
}
function startLevel(level){
  clearTransition();
  state.level=level; state.round=1; state.active=true;
  state.totalRounds=levelSettings[level].rounds;
  state.energy=levelSettings[level].energy;
  hideModal(); updateHud(); nextRound();
}
function nextRound(){
  if(!state.active) return;
  if(state.round>state.totalRounds){ completeLevel(); return; }
  state.locked=false;
  $("orange-portal").disabled=false;
  $("blue-portal").disabled=false;
  const settings=levelSettings[state.level];
  state.signal=Math.random()<.5?"blue":"orange";
  state.environment=settings.environment?(Math.random()<.5?"CALM":"FLARE"):"CALM";
  // In level 1, and during CALM, choose the matching colour. During FLARE, reverse it.
  state.safe=(state.environment==="FLARE"?(state.signal==="blue"?"orange":"blue"):state.signal);
  $("mission").textContent=settings.name;
  $("signal").textContent=`${state.signal.toUpperCase()} SIGNAL`;
  $("signal-dot").className=`signal-dot ${state.signal}`;
  $("rule").textContent=settings.rule;
  $("environment").textContent=settings.environment?`ENVIRONMENT: ${state.environment}`:"ENVIRONMENT: STABLE";
  $("environment").style.color=state.environment==="FLARE"?"#ff9b72":"#ffe18b";
  $("feedback").textContent="Choose the safe wormhole!";
  $("feedback").className="feedback";
  state.timeLeft=settings.seconds;
  $("timer").textContent=`${state.timeLeft}s`;
  $("timer").classList.remove("urgent");
  updateHud();
  stopTimer();
  state.timer=setInterval(()=>{
    if(!state.active||state.locked)return;
    state.timeLeft--;
    $("timer").textContent=`${state.timeLeft}s`;
    if(state.timeLeft<=2)$("timer").classList.add("urgent");
    if(state.timeLeft<=0){stopTimer();loseEnergy("Time is up!");}
  },1000);
}
function choose(color){
  if(!state.active||state.locked)return;
  state.locked=true;stopTimer();
  $("orange-portal").disabled=true;
  $("blue-portal").disabled=true;
  if(color===state.safe){
    const points=100+(state.timeLeft*10);
    state.score+=points;
    $("feedback").textContent=`✓ Safe passage! +${points} points`;
    $("feedback").className="feedback good";
    state.round++;
    updateHud();
    scheduleNextRound(850);
  }else{
    loseEnergy("Wrong wormhole! Energy lost.");
  }
}
function loseEnergy(message){
  if(!state.active)return;
  state.locked=true;state.energy--;
  $("orange-portal").disabled=true;
  $("blue-portal").disabled=true;
  $("feedback").textContent=message;
  $("feedback").className="feedback bad";
  updateHud();
  if(state.energy<=0){
    state.active=false;stopTimer();
    state.transitionTimer=setTimeout(()=>{
      state.transitionTimer=null;
      if(!state.active)showModal("Mission <em>Failed</em>",`You reached ${state.score} points. Restart and try another route.`,`Try again`);
    },700);
  }else{
    state.round++;
    scheduleNextRound(900);
  }
}
function completeLevel(){
  stopTimer();
  if(state.level<3){
    state.active=false;
    const next=state.level+1;
    showModal(`Level ${state.level} <em>Complete!</em>`,`Great flying! Your score is ${state.score}. Level ${next} adds ${next===2?"environmental switches.":"faster decisions and a stricter energy limit."}`,`Start level ${next}`,()=>startLevel(next));
  }else{
    state.active=false;
    showModal("Mission <em>Complete!</em>",`You cleared all 3 levels with ${state.score} points. The galaxy is safe!`,`Play again`,startGame);
  }
}
function restart(){
  stopTimer();
  state.active=false;
  state.locked=true;
  showModal("Wormhole <em>Switch</em>","Ready for another mission? Read the scanner and choose carefully.","Start mission");
}
$("orange-portal").addEventListener("click",()=>choose("orange"));
$("blue-portal").addEventListener("click",()=>choose("blue"));
$("restart").addEventListener("click",restart);
$("start-btn").addEventListener("click",()=>modalAction());
document.addEventListener("keydown",(e)=>{
  if(!state.active||e.repeat||e.metaKey||e.ctrlKey||e.altKey||$("modal").classList.contains("show"))return;
  const key=e.key.toLowerCase();
  if(e.key==="ArrowLeft"||key==="a"){e.preventDefault();choose("orange");}
  else if(e.key==="ArrowRight"||key==="d"){e.preventDefault();choose("blue");}
});
updateHud();
