const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// sounds
const flapSound = document.getElementById("flapSound");
const gameOverSound = document.getElementById("gameOverSound");

// UI
const scoreEl = document.getElementById("score");
const highScoreEl = document.getElementById("highScore");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const restartBtn = document.getElementById("restartBtn");

// base sizes
const BASE_W = 520, BASE_H = 580;
const PIPE_W = 42;

// game state
let bird, pipes = [];
let gravity = 0.3, gap = 200, speed = 2;
let score = 0;
let highScore = 0;      // session-only
let started = false;
let gameOver = false;
let lastTime = 0;
let goldUsed = false;   // ⭐ ONLY ONE GOLD PILLAR

// background
let clouds = [], mountains = [], stars = [];
let timeOfDay = "day";

/* ---------------- CANVAS RESIZE ---------------- */
function resize(){
  const scale = Math.min(
    window.innerWidth / BASE_W,
    window.innerHeight / BASE_H
  );
  canvas.width = BASE_W * scale;
  canvas.height = BASE_H * scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
}
window.addEventListener("resize", resize);
resize();

/* ---------------- INPUT ---------------- */
window.addEventListener("keydown", flap);
canvas.addEventListener("click", flap);
canvas.addEventListener("touchstart", e=>{
  e.preventDefault();
  flap();
},{passive:false});

restartBtn.onclick = () => restartGame();

/* ---------------- INIT ---------------- */
function init(){
  bird = { x:120, y:BASE_H/2, v:0 };
  pipes = [];
  score = 0;
  started = false;
  gameOver = false;
  goldUsed = false;

  scoreEl.textContent = score;
  highScoreEl.textContent = highScore;

  initBackground();
  drawStart();
}
init();

/* ---------------- RESTART ---------------- */
function restartGame(){
  gameOverOverlay.classList.add("hidden");
  lastTime = 0;
  init();
}

/* ---------------- BACKGROUND INIT ---------------- */
function initBackground(){
  clouds = [...Array(4)].map(()=>({
    x: Math.random()*BASE_W,
    y: Math.random()*120 + 30,
    w: 60 + Math.random()*40,
    h: 25 + Math.random()*15,
    s: 0.25 + Math.random()*0.2
  }));

  mountains = [...Array(3)].map((_,i)=>({
    x: i*(BASE_W/3),
    w: BASE_W/3 + 60,
    s: 0.05 + i*0.02
  }));

  stars = [...Array(40)].map(()=>({
    x: Math.random()*BASE_W,
    y: Math.random()*BASE_H/2,
    a: Math.random()
  }));
}

/* ---------------- START SCREEN ---------------- */
function drawStart(){
  drawBackground();
  drawBird();
  drawStartText();
  if(!started) requestAnimationFrame(drawStart);
}

function drawStartText(){
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(0,0,BASE_W,BASE_H);

  const pulse = 1 + Math.sin(Date.now()/400)*0.04;

  ctx.save();
  ctx.translate(BASE_W/2, BASE_H/2);
  ctx.scale(pulse, pulse);

  ctx.shadowColor = "#ff9f1c";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#fff1a8";
  ctx.font = "bold 28px Segoe UI";
  ctx.textAlign = "center";

  const msg = /Mobi|Android/i.test(navigator.userAgent)
    ? "TAP ANYWHERE TO START"
    : "PRESS ANY KEY TO START";

  ctx.fillText(msg, 0, 0);

  ctx.restore();
}

/* ---------------- FLAP ---------------- */
function flap(){
  if(gameOver) return;

  if(!started){
    pipes.push(createPipe());
    started = true;
    requestAnimationFrame(loop);
  }

  bird.v = -6;
  flapSound.currentTime = 0;
  flapSound.play().catch(()=>{});
}

/* ---------------- PIPE ---------------- */
function createPipe(){
  const min = 80;
  const max = BASE_H - gap - 120;
  const top = Math.random()*(max-min) + min;
  return {
    x: BASE_W + 60,
    top,
    bottom: top + gap,
    scored:false,
    passed:false
  };
}

/* ---------------- DIFFICULTY ---------------- */
function updateDifficulty(){
  if(score < 10){ gap=200; speed=2; }
  else if(score < 25){ gap=185; speed=2.2; }
  else if(score < 40){ gap=170; speed=2.5; }
  else if(score < 50){ gap=160; speed=2.8; }
  else{ gap=145; speed=3.1; }
}

/* ---------------- PIPES UPDATE ---------------- */
function updatePipes(dt){
  if(pipes[pipes.length-1].x < BASE_W - 200){
    pipes.push(createPipe());
  }
  pipes.forEach(p=>p.x -= speed*dt);
  pipes = pipes.filter(p=>p.x > -PIPE_W);
}

/* ---------------- DRAW PIPES ---------------- */
function drawPipes(){
  pipes.forEach(p=>{
    const isGold =
      !goldUsed &&
      !p.scored &&
      score + 1 === highScore;

    ctx.shadowColor = isGold ? "gold" : "rgba(0,255,150,0.4)";
    ctx.shadowBlur = isGold ? 20 : 6;

    if(isGold){
      ctx.fillStyle = "#FFD700"; // 🏆 ONLY ONE
    }else if(p.passed){
      ctx.fillStyle = "#00ffaa";
    }else{
      ctx.fillStyle = "#00cc66";
    }

    ctx.fillRect(p.x, 0, PIPE_W, p.top);
    ctx.fillRect(p.x, p.bottom, PIPE_W, BASE_H - p.bottom);
  });

  ctx.shadowBlur = 0;
}

/* ---------------- SCORE ---------------- */
function updateScore(){
  pipes.forEach(p=>{
    if(!p.scored && p.x + PIPE_W < bird.x){
      p.scored = true;
      p.passed = true;
      score++;
      scoreEl.textContent = score;

      if(score > highScore){
        highScore = score;
        highScoreEl.textContent = highScore;
        goldUsed = true; // ⭐ lock gold forever
      }
      updateDifficulty();
    }
  });
}

/* ---------------- COLLISION ---------------- */
function collide(){
  if(bird.y < 0 || bird.y + 28 > BASE_H) endGame();

  pipes.forEach(p=>{
    if(
      bird.x + 28 > p.x &&
      bird.x < p.x + PIPE_W &&
      (bird.y < p.top || bird.y + 28 > p.bottom)
    ){
      endGame();
    }
  });
}

/* ---------------- BIRD ---------------- */
function drawBird(){
  ctx.save();
  ctx.font = "28px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const emoji = (timeOfDay === "day") ? "🦉" : "🐥";
  ctx.fillText(emoji, bird.x + 14, bird.y + 14);

  ctx.restore();
}

/* ---------------- BACKGROUND ---------------- */
function drawBackground(){
  simulateTime();

  if(timeOfDay === "day"){
    const grad = ctx.createLinearGradient(0,0,0,BASE_H);
    grad.addColorStop(0,"#ffb3c6");
    grad.addColorStop(0.5,"#ff8fab");
    grad.addColorStop(1,"#ffd6a5");
    ctx.fillStyle = grad;
  }else{
    ctx.fillStyle = "#0b1b2b";
  }
  ctx.fillRect(0,0,BASE_W,BASE_H);

  if(timeOfDay==="night"){
    stars.forEach(s=>{
      ctx.fillStyle = `rgba(255,255,255,${s.a})`;
      ctx.fillRect(s.x, s.y, 2, 2);
    });
  }

  mountains.forEach(m=>{
    ctx.fillStyle = timeOfDay==="day" ? "#6d597a" : "#223";
    ctx.beginPath();
    ctx.moveTo(m.x, BASE_H);
    ctx.lineTo(m.x + m.w/2, BASE_H - 120);
    ctx.lineTo(m.x + m.w, BASE_H);
    ctx.fill();

    m.x -= m.s;
    if(m.x + m.w < 0) m.x = BASE_W;
  });

  if(timeOfDay==="day"){
    clouds.forEach(c=>{
      ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.w/2, c.h/2, 0, 0, Math.PI*2);
      ctx.fill();

      c.x -= c.s;
      if(c.x + c.w < 0) c.x = BASE_W + 50;
    });
  }
}

/* ---------------- TIME ---------------- */
function simulateTime(){
  timeOfDay = (Math.floor(Date.now()/20000) % 2 === 0)
    ? "day"
    : "night";
}

/* ---------------- END GAME ---------------- */
function endGame(){
  if(gameOver) return;
  gameOver = true;
  gameOverSound.play().catch(()=>{});
  gameOverOverlay.classList.remove("hidden");
}

/* ---------------- LOOP ---------------- */
function loop(t){
  if(gameOver) return;

  if(!lastTime) lastTime = t;
  const dt = (t-lastTime)/16;
  lastTime = t;

  bird.v += gravity*dt;
  bird.y += bird.v*dt;

  updatePipes(dt);
  updateScore();
  collide();

  drawBackground();
  drawPipes();
  drawBird();

  requestAnimationFrame(loop);
}
