// Boot and the one loop for Skyward Archipelago: fixed 1/60 s simulation
// steps, screens (title / play / paused / help / results / crashed), audio
// event wiring and best-score storage. ?shot=cover|harbour|storm|landing
// stages a screenshot scene instead of running the loop.
import { BEST_KEY, STEP, LEVELS } from './config.js';
import { createWorld, EVENT_RING, EVENT_PERFECT, EVENT_CRASH, EVENT_LANDED, EVENT_TOUCHDOWN, EVENT_STALL, EVENT_NEAR_MISS } from './world.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_HELP, ACTION_CAMERA, ACTION_MUTE, ACTION_RESTART, ACTION_NEXT } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_HELP } from './render.js';
import { createAudio } from './audio-synth.js';
import { stageShot } from './shots.js';
import { stepWeather } from './weather.js';
import { stepTraffic } from './traffic.js';
import { stepParticles } from './particles.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
  catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private window */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let helpReturn = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let titleClock = 0;

  const announce = (msg) => { status.textContent = msg; };

  function startSortie(levelIndex) {
    world.reset(levelIndex);
    screen = SCREEN_PLAY;
    accumulator = 0;
    audio.unlock(); audio.click();
    announce(`${LEVELS[levelIndex].name}. ${LEVELS[levelIndex].brief}`);
  }
  function toTitle() {
    world.reset(world.state.levelIndex);
    screen = SCREEN_TITLE;
    announce('Skyward Archipelago. Press Enter to take off, 1 to 3 to choose a sortie.');
  }
  function recordBest() {
    if (world.state.finalScore > best) { best = world.state.finalScore; saveBest(best); }
  }

  function handleActions() {
    const actions = input.takeActions();
    const pick = input.takeLevelPick();
    if (pick >= 0 && screen === SCREEN_TITLE) { world.reset(pick); audio.click(); }
    if (!actions) return;
    if (actions & ACTION_MUTE) { audio.unlock(); announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.'); }
    if (actions & ACTION_CAMERA && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      world.state.cameraMode = world.state.cameraMode === 'chase' ? 'cockpit' : 'chase';
      announce(`${world.state.cameraMode} camera.`);
    }
    if (actions & ACTION_HELP) {
      if (screen === SCREEN_HELP) screen = helpReturn;
      else { helpReturn = screen; screen = SCREEN_HELP; }
      return;
    }
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM)) startSortie(world.state.levelIndex);
    else if (screen === SCREEN_PLAY && (actions & ACTION_PAUSE)) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (screen === SCREEN_PAUSED && (actions & (ACTION_PAUSE | ACTION_CONFIRM))) screen = SCREEN_PLAY;
    else if (screen === SCREEN_HELP && (actions & (ACTION_PAUSE | ACTION_CONFIRM))) screen = helpReturn;
    else if (world.state.phase === 'landed' && (actions & ACTION_NEXT) && world.state.levelIndex < 2) {
      startSortie(world.state.levelIndex + 1);
    } else if ((world.state.phase === 'landed' || world.state.phase === 'crashed') && screen === SCREEN_PLAY && (actions & ACTION_CONFIRM)) {
      toTitle();
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startSortie(world.state.levelIndex);
  }

  function handleEvents(events) {
    if (events & EVENT_PERFECT) { audio.perfectChime(); announce(`Perfect ring. Score ${world.state.score}.`); }
    else if (events & EVENT_RING) { audio.ringChime(world.state.course.combo); announce(`Ring ${world.state.course.nextIndex} of ${world.state.course.rings.length}. Score ${world.state.score}.`); }
    if (events & EVENT_NEAR_MISS) announce('Near miss bonus.');
    if (events & EVENT_STALL) { audio.stallHorn(); announce('Stall warning. Lower the nose.'); }
    if (events & EVENT_TOUCHDOWN) { audio.thump(); announce(`${world.state.landingQuality} touchdown.`); }
    if (events & EVENT_LANDED) {
      audio.fanfare(); recordBest();
      announce(`Sortie complete. Score ${world.state.finalScore}, grade ${world.state.grade.grade}.`);
    }
    if (events & EVENT_CRASH) { audio.crash(); recordBest(); announce(`Sortie lost. ${world.state.crashReason}`); }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      const controls = input.controls();
      while (accumulator >= STEP) {
        handleEvents(world.step(controls, STEP));
        accumulator -= STEP;
      }
      audio.update(world.state.plane, world.state.phase === 'flying');
    } else if (screen === SCREEN_TITLE) {
      // Living backdrop: weather, traffic and particles drift behind the title.
      titleClock += Math.min(accumulator, MAX_FRAME);
      const dt = Math.min(accumulator, MAX_FRAME);
      world.state.time = titleClock;
      stepWeather(world.state.weather, titleClock, dt);
      stepTraffic(world.state.traffic, world.state.scenery.boats, titleClock, dt);
      stepParticles(world.state.particles, dt);
      accumulator = 0;
      audio.update(world.state.plane, false);
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY && world.state.phase === 'flying') screen = SCREEN_PAUSED;
  });

  announce('Skyward Archipelago. Press Enter to take off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
