// Lumen Hollow boot: wires the game rules, renderer, input, sound and HUD.
// The maze, guardians, key, exit gate, explored map and timed/counted run all
// live in game.js; this file only presents them and runs the frame loop.
import { LumenHollow, SCREEN } from './game.js';
import { MazeRenderer } from './render.js';
import { MazeInput } from './input.js';
import { MazeAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'lumen-hollow';
const game = new LumenHollow(seed);
const canvas = document.getElementById('game');
const minimap = document.getElementById('minimap');
const renderer = new MazeRenderer(canvas, minimap);
const audio = new MazeAudio();
const $ = (id) => document.getElementById(id);
const els = {
  levelName: $('level-name'), level: $('stat-level'), time: $('stat-time'), par: $('stat-par'),
  steps: $('stat-steps'), score: $('stat-score'), shards: $('stat-shards'), hearts: $('stat-hearts'),
  key: $('stat-key'), keyStat: document.querySelector('.key-stat'),
  objectiveText: $('objective-text'), objectiveDist: $('objective-dist'), objectiveArrow: $('objective-arrow'),
  toast: $('toast'), danger: $('danger'), overlay: $('overlay'),
  panelKicker: $('panel-kicker'), panelTitle: $('panel-title'), panelBody: $('panel-body'),
  panelStats: $('panel-stats'), btnPrimary: $('btn-primary'), btnSecondary: $('btn-secondary'),
  panelFoot: $('panel-foot'), mapPct: $('map-pct'), exploreFill: $('explore-fill'),
  questLevel: $('quest-level'), questKey: $('quest-key'), questGate: $('quest-gate'),
  questShards: $('quest-shards'), questShardCount: $('quest-shard-count'), status: $('status'),
  btnSound: $('btn-sound'),
};

let lastScreen = '';
let helpReturn = SCREEN.TITLE;

function panelStat(label, value) {
  return `<div class="panel-stat"><span>${label}</span><strong>${value}</strong></div>`;
}

function showPanel() {
  const screen = game.screen;
  if (screen === SCREEN.PLAY) {
    els.overlay.classList.add('hidden');
    lastScreen = screen;
    return;
  }
  els.overlay.classList.remove('hidden');
  if (screen === SCREEN.TITLE) {
    els.panelKicker.textContent = 'A LANTERN MAZE · 5 HOLLOWS';
    els.panelTitle.textContent = 'Lumen Hollow';
    els.panelBody.innerHTML = 'You are the lantern-keeper. Cross each living maze, find the <b>brass key</b>, open the glowing <b>EXIT gate</b>, gather sun shards — and do not let the <b>shadow-moths</b> touch you. Your map fills as you explore.';
    els.panelStats.innerHTML = panelStat('LEVELS', '5 + endless') + panelStat('GUARDIANS', 'shadow-moths') + panelStat('RUN', 'timed + steps');
    els.btnPrimary.textContent = '▶ Start exploring';
    els.btnSecondary.textContent = 'How to play';
    els.btnSecondary.style.display = '';
  } else if (screen === SCREEN.HELP) {
    els.panelKicker.textContent = 'HOW TO PLAY';
    els.panelTitle.textContent = 'Keeper’s Guide';
    els.panelBody.innerHTML = '<b>WASD / arrows</b> walk · <b>click</b> a corridor to pathfind · <b>swipe</b> on touch.<br>1. Find the <b>brass key</b> (golden arrow + distance).<br>2. Reach the <b>EXIT gate</b> before par time for a speed bonus.<br>3. Sun shards ◆, gems, hearts and hourglasses hide in dead ends.<br>4. Shadow-moths hunt through the maze — a touch costs a heart and banishes the moth far away.';
    els.panelStats.innerHTML = '';
    els.btnPrimary.textContent = helpReturn === SCREEN.PLAY ? '▶ Back to the maze' : '▶ Start exploring';
    els.btnSecondary.style.display = 'none';
  } else if (screen === SCREEN.PAUSED) {
    els.panelKicker.textContent = 'PAUSED';
    els.panelTitle.textContent = 'Lantern Resting';
    els.panelBody.textContent = 'The moths wait in the dark. Your time, steps and map are held exactly as you left them.';
    els.panelStats.innerHTML = panelStat('TIME', game.formatTime()) + panelStat('STEPS', game.steps) + panelStat('MAP', `${game.exploredPct}%`);
    els.btnPrimary.textContent = '▶ Keep exploring';
    els.btnSecondary.textContent = 'Restart run';
    els.btnSecondary.style.display = '';
  } else if (screen === SCREEN.LEVEL_DONE) {
    els.panelKicker.textContent = `LEVEL ${game.level} COMPLETE`;
    els.panelTitle.textContent = 'Gate Opened! ✦';
    els.panelBody.innerHTML = `You slipped through the EXIT gate of <b>${game.cfg.name}</b>. The next hollow is larger, darker, and better guarded.`;
    els.panelStats.innerHTML =
      panelStat('TIME', `${game.formatTime()} / par ${game.formatTime(game.cfg.par)}`) +
      panelStat('STEPS', game.steps) +
      panelStat('SHARDS', `${game.shards}/${game.shardsTotal}`) +
      panelStat('BONUS', `+${game.levelBonus}`) +
      panelStat('SCORE', game.score);
    els.btnPrimary.textContent = `▶ Level ${game.level + 1} — ${'deeper in'}`;
    els.btnSecondary.textContent = 'Replay run';
    els.btnSecondary.style.display = '';
  } else if (screen === SCREEN.VICTORY) {
    els.panelKicker.textContent = 'THE SUNKEN CROWN IS YOURS';
    els.panelTitle.textContent = 'You Escaped! ♛';
    els.panelBody.innerHTML = 'All five hollows crossed, every gate opened. The lantern burns brighter than ever — keep going into the endless deep, or start a fresh run.';
    els.panelStats.innerHTML =
      panelStat('FINAL SCORE', game.score) + panelStat('TOTAL STEPS', game.totalSteps) +
      panelStat('SHARDS', game.totalShards) + panelStat('HEARTS LEFT', game.lives);
    els.btnPrimary.textContent = '▶ Into the endless deep';
    els.btnSecondary.textContent = 'New run';
    els.btnSecondary.style.display = '';
  } else if (screen === SCREEN.GAME_OVER) {
    els.panelKicker.textContent = 'THE LANTERN GOES OUT';
    els.panelTitle.textContent = 'Caught by Moths';
    els.panelBody.innerHTML = `The shadow-moths took your last heart in <b>${game.cfg.name}</b>. The maze remembers your map no longer — but every run teaches the route.`;
    els.panelStats.innerHTML =
      panelStat('REACHED', `Level ${game.level}`) + panelStat('SCORE', game.score) +
      panelStat('STEPS', game.totalSteps) + panelStat('MAP', `${game.exploredPct}%`);
    els.btnPrimary.textContent = '▶ Try again';
    els.btnSecondary.textContent = 'How to play';
    els.btnSecondary.style.display = '';
  }
  els.panelFoot.textContent = 'WASD / arrows to walk · click a corridor to pathfind · M sound · P pause · R restart';
  lastScreen = screen;
}

function primaryAction() {
  audio.ensure(); audio.startPad();
  if (game.screen === SCREEN.TITLE || game.screen === SCREEN.GAME_OVER) game.startRun();
  else if (game.screen === SCREEN.HELP) {
    if (helpReturn === SCREEN.PLAY) game.screen = SCREEN.PLAY;
    else game.startRun();
  } else if (game.screen === SCREEN.PAUSED) game.screen = SCREEN.PLAY;
  else if (game.screen === SCREEN.LEVEL_DONE || game.screen === SCREEN.VICTORY) {
    game.startLevel(game.level + 1);
    game.say(`${game.cfg.name} — find the brass key. Moths: ${game.cfg.guardians}.`);
  }
  showPanel();
  syncHud(true);
}

function secondaryAction() {
  audio.ensure();
  if (game.screen === SCREEN.TITLE || game.screen === SCREEN.GAME_OVER) {
    helpReturn = game.screen === SCREEN.GAME_OVER ? SCREEN.TITLE : game.screen;
    game.screen = SCREEN.HELP;
  } else if (game.screen === SCREEN.PAUSED || game.screen === SCREEN.LEVEL_DONE || game.screen === SCREEN.VICTORY) {
    game.startRun();
  }
  showPanel();
  syncHud(true);
}

els.btnPrimary.addEventListener('click', primaryAction);
els.btnSecondary.addEventListener('click', secondaryAction);
$('btn-pause').addEventListener('click', () => togglePause());
$('btn-help').addEventListener('click', () => openHelp());
els.btnSound.addEventListener('click', () => toggleSound());

function togglePause() {
  if (game.screen === SCREEN.PLAY) game.screen = SCREEN.PAUSED;
  else if (game.screen === SCREEN.PAUSED) game.screen = SCREEN.PLAY;
  showPanel();
}
function openHelp() {
  if (game.screen === SCREEN.HELP) return;
  helpReturn = game.screen === SCREEN.PLAY || game.screen === SCREEN.PAUSED ? SCREEN.PLAY : SCREEN.TITLE;
  game.screen = SCREEN.HELP;
  showPanel();
}
function toggleSound() {
  audio.ensure();
  const on = audio.toggle();
  els.btnSound.textContent = on ? '♪ Sound' : '♪ Muted';
  if (on) audio.startPad();
}

const input = new MazeInput(canvas, renderer, game, {
  onAnyInput() { audio.ensure(); audio.startPad(); },
  onConfirm() { if (game.screen !== SCREEN.PLAY) primaryAction(); },
  onPause() { togglePause(); },
  onMute() { toggleSound(); },
  onRestart() { if (game.screen !== SCREEN.TITLE) { game.startRun(); showPanel(); syncHud(true); } },
  onHelp() { openHelp(); },
  onWalkTarget() { /* route dots are drawn from game.autoPath */ },
});

function drainEvents() {
  for (const event of game.events) {
    if (event.type === 'step') audio.step();
    else if (event.type === 'bump') audio.bump();
    else if (event.type === 'shard') audio.shard(event.combo);
    else if (event.type === 'gem') audio.gem();
    else if (event.type === 'key') audio.key();
    else if (event.type === 'locked') audio.locked();
    else if (event.type === 'hurt') audio.hurt();
    else if (event.type === 'heart') audio.heart();
    else if (event.type === 'warn') audio.warn();
    else if (event.type === 'win') { audio.gate(); audio.win(); }
    else if (event.type === 'lose') audio.lose();
  }
  game.events.length = 0;
}

let hudTick = 0;
function syncHud(force = false) {
  hudTick += 1;
  if (!force && hudTick % 4 !== 0) return;
  els.levelName.textContent = game.cfg.name;
  els.level.textContent = game.level;
  els.time.textContent = game.formatTime();
  els.time.style.color = game.time > game.cfg.par ? '#ffb3c1' : '#ffffff';
  els.par.textContent = `par ${game.formatTime(game.cfg.par)}`;
  els.steps.textContent = game.steps;
  els.score.textContent = game.score;
  els.shards.textContent = `◆ ${game.shards}/${game.shardsTotal}`;
  els.hearts.textContent = '♥'.repeat(Math.max(0, game.lives)) + '♡'.repeat(Math.max(0, 3 - game.lives));
  els.hearts.setAttribute('aria-label', `${game.lives} hearts`);
  els.key.textContent = game.hasKey ? '🗝 in hand' : '— not yet';
  els.keyStat.classList.toggle('has-key', game.hasKey);
  const guide = game.objectiveGuide();
  els.objectiveText.textContent = game.screen === SCREEN.PLAY ? game.objective : 'Lumen Hollow';
  els.objectiveDist.textContent = game.screen === SCREEN.PLAY ? `${guide.label} · ${guide.steps} steps` : '';
  els.objectiveArrow.style.transform = `rotate(${guide.angle}rad)`;
  const showToast = game.message && game.time < game.messageUntil && game.screen === SCREEN.PLAY;
  els.toast.textContent = showToast ? game.message : '';
  els.toast.classList.toggle('show', Boolean(showToast));
  els.danger.classList.toggle('show', game.screen === SCREEN.PLAY && game.nearestGuardian < 2.4 && game.player.invuln <= 0);
  els.mapPct.textContent = `${game.exploredPct}% explored`;
  els.exploreFill.style.width = `${game.exploredPct}%`;
  els.questLevel.textContent = `Level ${game.level}`;
  els.questKey.classList.toggle('done', game.hasKey);
  els.questGate.classList.toggle('done', game.gateOpen);
  els.questShards.classList.toggle('done', game.shards === game.shardsTotal);
  els.questShardCount.textContent = `${game.shards}/${game.shardsTotal}`;
  els.status.textContent = `Level ${game.level}, ${game.objective}, ${guide.steps} steps away. Time ${game.formatTime()}, steps ${game.steps}, score ${game.score}, hearts ${game.lives}.`;
  if (game.screen !== lastScreen) showPanel();
}

function fit() {
  renderer.resize();
}
window.addEventListener('resize', fit);

// Screenshot staging (?shot=title|play|deep|win) plays the real rules forward.
const shot = params.get('shot');
if (shot) stageShot(shot, game);
fit();
showPanel();
syncHud(true);

// A small handle for automated play-testing; harmless in normal play.
window.__lumen = { game, renderer, SCREEN };

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  game.update(dt, input.direction);
  drainEvents();
  renderer.draw(game, now);
  syncHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
