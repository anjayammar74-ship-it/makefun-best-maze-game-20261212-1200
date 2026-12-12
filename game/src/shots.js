// Screenshot scenes behind ?shot=title|play|deep|win. Each scene plays the real
// rules forward with the game's own click-to-walk pathfinding (to the key, then
// toward the exit), so a frame is what a real run looks like, never a mock-up.
import { SCREEN } from './game.js';
import { findPath } from './maze.js';

const STEP = 1 / 30;

function walkToward(game, goal, maxSteps, stopWhen = null) {
  for (let i = 0; i < maxSteps; i += 1) {
    if (game.screen !== SCREEN.PLAY) break;
    if (stopWhen && stopWhen(game)) break;
    if (game.autoPath.length === 0 && !game.player.target) {
      const path = findPath(game.maze, game.player.cellX, game.player.cellY, goal.x, goal.y);
      if (!path || path.length === 0) break;
      game.autoPath = path;
    }
    game.update(STEP, null);
    game.events.length = 0;
  }
}

/** Stage `name` on a fresh game; returns the screen the UI should show. */
export function stageShot(name, game) {
  if (name === 'title') {
    game.startLevel(1, true);
    game.screen = SCREEN.TITLE;
    // Reveal a welcoming chunk of the maze behind the title panel.
    game.reveal(3, game.cfg.rows - 3, 4);
    game.reveal(8, game.cfg.rows - 5, 3);
    game.reveal(game.exit.x, game.exit.y, 2);
    for (let i = 0; i < 90; i += 1) game.update(STEP, null);
    return game.screen;
  }
  if (name === 'deep') {
    game.startRun();
    game.score = 1240;
    game.lives = 3;
    game.startLevel(3);
    game.score = 1240;
    // Hunt the key, grab loot on the way, then head for the gate so the frame
    // shows a later level, a filled map and a guardian closing in.
    walkToward(game, game.key, 30 * 45);
    walkToward(game, game.exit, 30 * 30, (g) => g.exploredPct > 58
      && g.guardians.some((m) => Math.hypot(m.x - g.player.x, m.y - g.player.y) < 5.5));
    game.say('Key in hand — a shadow-moth is hunting. The EXIT gate is open!', 30);
    return game.screen;
  }
  if (name === 'win') {
    game.startRun();
    walkToward(game, game.key, 30 * 60);
    walkToward(game, game.exit, 30 * 60);
    for (let i = 0; i < 45; i += 1) game.update(STEP, null);
    return game.screen;
  }
  // play: mid-run on level 1, map partly filled, objective still ahead.
  game.startRun();
  walkToward(game, game.key, 30 * 16, (g) => g.exploredPct > 34 || g.hasKey);
  if (game.hasKey) walkToward(game, game.exit, 30 * 5, (g) => g.exploredPct > 46);
  game.say(game.hasKey
    ? 'Brass key found! Follow the golden arrow to the EXIT gate.'
    : 'The map fills as you explore. Find the brass key!', 30);
  return game.screen;
}
