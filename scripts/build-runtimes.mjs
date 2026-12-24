#!/usr/bin/env node
// Builds every game template into a single IIFE runtime bundle that the Studio
// (apps/studio) loads for live preview and inlines into exported single-file games.
//
//   apps/demo-2048/vite.runtime.config.ts      -> apps/studio/public/runtimes/2048.js
//   apps/arcade-whack/vite.runtime.config.ts   -> apps/studio/public/runtimes/whack.js
//
// Usage: node scripts/build-runtimes.mjs   (or `npm run build:runtimes`)

import { spawn } from 'node:child_process';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const TEMPLATES = [
  { app: 'apps/demo-2048', out: 'apps/studio/public/runtimes/2048.js' },
  { app: 'apps/arcade-whack', out: 'apps/studio/public/runtimes/whack.js' },
  { app: 'apps/grid-2248', out: 'apps/studio/public/runtimes/2248.js' },
  { app: 'apps/grid-water', out: 'apps/studio/public/runtimes/water.js' },
  { app: 'apps/grid-sudoku', out: 'apps/studio/public/runtimes/sudoku.js' },
  { app: 'apps/grid-mines', out: 'apps/studio/public/runtimes/mines.js' },
  { app: 'apps/grid-memory', out: 'apps/studio/public/runtimes/memory.js' },
  { app: 'apps/arcade-snake', out: 'apps/studio/public/runtimes/snake.js' },
  { app: 'apps/arcade-dodge', out: 'apps/studio/public/runtimes/dodge.js' },
  { app: 'apps/grid-box-push', out: 'apps/studio/public/runtimes/box-push.js' },
  { app: 'apps/grid-pipe', out: 'apps/studio/public/runtimes/pipe.js' },
  { app: 'apps/grid-block', out: 'apps/studio/public/runtimes/block.js' },
  { app: 'apps/grid-gomoku', out: 'apps/studio/public/runtimes/gomoku.js' },
  { app: 'apps/quiz-idiom', out: 'apps/studio/public/runtimes/idiom.js' },
  { app: 'apps/grid-link', out: 'apps/studio/public/runtimes/link.js' },
  { app: 'apps/quiz-word-guess', out: 'apps/studio/public/runtimes/word-guess.js' },
  { app: 'apps/quiz-trivia', out: 'apps/studio/public/runtimes/trivia.js' },
  { app: 'apps/cards-solitaire', out: 'apps/studio/public/runtimes/solitaire.js' },
  { app: 'apps/idle-clicker', out: 'apps/studio/public/runtimes/idle.js' },
  { app: 'apps/arcade-breakout', out: 'apps/studio/public/runtimes/breakout.js' },
  { app: 'apps/arcade-shooter', out: 'apps/studio/public/runtimes/shooter.js' },
  { app: 'apps/arcade-bubble', out: 'apps/studio/public/runtimes/bubble.js' },
  { app: 'apps/grid-match3', out: 'apps/studio/public/runtimes/match3.js' },
  { app: 'apps/physics-fruit-merge', out: 'apps/studio/public/runtimes/fruit-merge.js' },
  { app: 'apps/arcade-runner', out: 'apps/studio/public/runtimes/runner.js' },
  { app: 'apps/grid-nonogram', out: 'apps/studio/public/runtimes/grid-nonogram.js' },
  { app: 'apps/grid-slide', out: 'apps/studio/public/runtimes/grid-slide.js' },
  { app: 'apps/physics-slingshot', out: 'apps/studio/public/runtimes/physics-slingshot.js' },
  { app: 'apps/arcade-slice', out: 'apps/studio/public/runtimes/arcade-slice.js' },
  { app: 'apps/tower-defense', out: 'apps/studio/public/runtimes/tower-defense.js' },
  { app: 'apps/cards-roguelike', out: 'apps/studio/public/runtimes/cards-roguelike.js' },
  { app: 'apps/idle-miner', out: 'apps/studio/public/runtimes/idle-miner.js' },
  { app: 'apps/sim-farm', out: 'apps/studio/public/runtimes/sim-farm.js' },
  { app: 'apps/gadget-hidden', out: 'apps/studio/public/runtimes/gadget-hidden.js' },
  { app: 'apps/roguelike-grid', out: 'apps/studio/public/runtimes/roguelike-grid.js' },
  { app: 'apps/arcade-jump', out: 'apps/studio/public/runtimes/arcade-jump.js' },
  { app: 'apps/arcade-pong', out: 'apps/studio/public/runtimes/arcade-pong.js' },
  { app: 'apps/physics-hoop', out: 'apps/studio/public/runtimes/physics-hoop.js' },
  { app: 'apps/rhythm-memory', out: 'apps/studio/public/runtimes/rhythm-memory.js' },
  { app: 'apps/story-choices', out: 'apps/studio/public/runtimes/story-choices.js' },
  { app: 'apps/story-chat', out: 'apps/studio/public/runtimes/story-chat.js' },
  { app: 'apps/gadget-spot', out: 'apps/studio/public/runtimes/spot-diff.js' },
  { app: 'apps/sim-cafe', out: 'apps/studio/public/runtimes/sim-cafe.js' },
  { app: 'apps/board-reversi', out: 'apps/studio/public/runtimes/board-reversi.js' },
  { app: 'apps/board-battleship', out: 'apps/studio/public/runtimes/board-battleship.js' },
  { app: 'apps/grid-maze', out: 'apps/studio/public/runtimes/grid-maze.js' },
  { app: 'apps/grid-peg', out: 'apps/studio/public/runtimes/grid-peg.js' },
  { app: 'apps/board-checkers', out: 'apps/studio/public/runtimes/board-checkers.js' },
  { app: 'apps/grid-path', out: 'apps/studio/public/runtimes/grid-path.js' },
  { app: 'apps/grid-laser', out: 'apps/studio/public/runtimes/grid-laser.js' },
  { app: 'apps/board-dice', out: 'apps/studio/public/runtimes/board-dice.js' },
  { app: 'apps/grid-fall', out: 'apps/studio/public/runtimes/grid-fall.js' },
  { app: 'apps/grid-arrow', out: 'apps/studio/public/runtimes/grid-arrow.js' },
  { app: 'apps/grid-pop', out: 'apps/studio/public/runtimes/grid-pop.js' },
  { app: 'apps/arcade-stack', out: 'apps/studio/public/runtimes/arcade-stack.js' },
  { app: 'apps/physics-pool', out: 'apps/studio/public/runtimes/physics-pool.js' },
  { app: 'apps/physics-golf', out: 'apps/studio/public/runtimes/physics-golf.js' },
  { app: 'apps/physics-soccer', out: 'apps/studio/public/runtimes/physics-soccer.js' },
  { app: 'apps/physics-darts', out: 'apps/studio/public/runtimes/physics-darts.js' },
  { app: 'apps/casual-flip', out: 'apps/studio/public/runtimes/casual-flip.js' },
  { app: 'apps/casual-skip', out: 'apps/studio/public/runtimes/casual-skip.js' },
  { app: 'apps/sim-fishing', out: 'apps/studio/public/runtimes/sim-fishing.js' },
  { app: 'apps/rhythm-piano', out: 'apps/studio/public/runtimes/rhythm-piano.js' },
  { app: 'apps/grid-color', out: 'apps/studio/public/runtimes/color.js' },
  { app: 'apps/gadget-scratch', out: 'apps/studio/public/runtimes/scratch.js' },
  { app: 'apps/gadget-fidget', out: 'apps/studio/public/runtimes/fidget.js' },
  { app: 'apps/sim-organize', out: 'apps/studio/public/runtimes/organize.js' },
  { app: 'apps/arcade-jet', out: 'apps/studio/public/runtimes/jet.js' },
  { app: 'apps/arcade-gravity', out: 'apps/studio/public/runtimes/gravity.js' },
  { app: 'apps/arcade-glider', out: 'apps/studio/public/runtimes/glider.js' },
  { app: 'apps/arcade-tower', out: 'apps/studio/public/runtimes/tower.js' },
  { app: 'apps/sim-cook', out: 'apps/studio/public/runtimes/cook.js' },
  { app: 'apps/sim-fix', out: 'apps/studio/public/runtimes/fix.js' },
  { app: 'apps/sim-flower', out: 'apps/studio/public/runtimes/flower.js' },
  { app: 'apps/sim-dressup', out: 'apps/studio/public/runtimes/dressup.js' },
  { app: 'apps/grid-columns', out: 'apps/studio/public/runtimes/columns.js' },
  { app: 'apps/grid-triple', out: 'apps/studio/public/runtimes/triple.js' },
  { app: 'apps/grid-lines', out: 'apps/studio/public/runtimes/lines.js' },
  { app: 'apps/merge-orders', out: 'apps/studio/public/runtimes/orders.js' },
  { app: 'apps/grid-hex-block', out: 'apps/studio/public/runtimes/hexblock.js' },
  { app: 'apps/grid-tangram', out: 'apps/studio/public/runtimes/tangram.js' },
  { app: 'apps/grid-dots', out: 'apps/studio/public/runtimes/dots.js' },
  { app: 'apps/grid-loop', out: 'apps/studio/public/runtimes/loop.js' },
  { app: 'apps/quiz-math', out: 'apps/studio/public/runtimes/quiz-math.js' },
  { app: 'apps/cards-24', out: 'apps/studio/public/runtimes/cards-24.js' },
  { app: 'apps/quiz-cards', out: 'apps/studio/public/runtimes/quiz-cards.js' },
  { app: 'apps/quiz-typing', out: 'apps/studio/public/runtimes/quiz-typing.js' },
  { app: 'apps/quiz-chain', out: 'apps/studio/public/runtimes/quiz-chain.js' },
  { app: 'apps/word-search', out: 'apps/studio/public/runtimes/word-search.js' },
  { app: 'apps/word-cross', out: 'apps/studio/public/runtimes/word-cross.js' },
  { app: 'apps/quiz-hanzi', out: 'apps/studio/public/runtimes/quiz-hanzi.js' },
  { app: 'apps/board-bingo', out: 'apps/studio/public/runtimes/board-bingo.js' },
  { app: 'apps/grid-sort', out: 'apps/studio/public/runtimes/grid-sort.js' },
  { app: 'apps/idle-pet', out: 'apps/studio/public/runtimes/idle-pet.js' },
  { app: 'apps/quiz-duo', out: 'apps/studio/public/runtimes/quiz-duo.js' },
  { app: 'apps/arcade-grow', out: 'apps/studio/public/runtimes/arcade-grow.js' },
  { app: 'apps/arcade-gates', out: 'apps/studio/public/runtimes/arcade-gates.js' },
  { app: 'apps/idle-hatch', out: 'apps/studio/public/runtimes/idle-hatch.js' },
  { app: 'apps/kids-math', out: 'apps/studio/public/runtimes/kids-math.js' },
  { app: 'apps/rhythm-tap', out: 'apps/studio/public/runtimes/rhythm-tap.js' },
  { app: 'apps/arcade-boxer', out: 'apps/studio/public/runtimes/arcade-boxer.js' },
  { app: 'apps/arcade-claw', out: 'apps/studio/public/runtimes/arcade-claw.js' },
  { app: 'apps/quiz-daily', out: 'apps/studio/public/runtimes/quiz-daily.js' },
  { app: 'apps/merge-board', out: 'apps/studio/public/runtimes/merge-board.js' },
  { app: 'apps/merge-rush', out: 'apps/studio/public/runtimes/merge-rush.js' },
  { app: 'apps/physics-balance', out: 'apps/studio/public/runtimes/physics-balance.js' },
  { app: 'apps/arcade-pinball', out: 'apps/studio/public/runtimes/arcade-pinball.js' },
  { app: 'apps/quiz-language', out: 'apps/studio/public/runtimes/quiz-language.js' },
  { app: 'apps/arcade-racer', out: 'apps/studio/public/runtimes/arcade-racer.js' },
  { app: 'apps/arcade-platformer', out: 'apps/studio/public/runtimes/arcade-platformer.js' },
  { app: 'apps/physics-pin', out: 'apps/studio/public/runtimes/physics-pin.js' },
  { app: 'apps/physics-draw', out: 'apps/studio/public/runtimes/physics-draw.js' },
  { app: 'apps/physics-screw', out: 'apps/studio/public/runtimes/physics-screw.js' },
  { app: 'apps/rhythm-tiles', out: 'apps/studio/public/runtimes/rhythm-tiles.js' },
  { app: 'apps/arcade-bike', out: 'apps/studio/public/runtimes/arcade-bike.js' },
  { app: 'apps/tower-maze', out: 'apps/studio/public/runtimes/tower-maze.js' },
  { app: 'apps/cards-dungeon', out: 'apps/studio/public/runtimes/cards-dungeon.js' },
  { app: 'apps/gadget-room', out: 'apps/studio/public/runtimes/gadget-room.js' },
  { app: 'apps/roguelike-archer', out: 'apps/studio/public/runtimes/roguelike-archer.js' },
];

const viteBin = [
  join(root, 'node_modules', 'vite', 'bin', 'vite.js'),
  join(root, 'apps', 'demo-2048', 'node_modules', 'vite', 'bin', 'vite.js'),
].find((p) => existsSync(p));

if (!viteBin) {
  console.error('vite not found. Run `npm install` at the repo root first.');
  process.exit(1);
}

function run(cwd, args) {
  return new Promise((resolveRun, rejectRun) => {
    const child = spawn(process.execPath, args, { cwd, stdio: 'inherit' });
    child.on('error', rejectRun);
    child.on('exit', (code) => (code === 0 ? resolveRun() : rejectRun(new Error(`exit ${code}`))));
  });
}

const failures = [];

// Prune stale runtimes (e.g. files left behind after a template/runtime rename)
// so the Studio and exported pages never ship orphans from an earlier version.
const runtimeDir = join(root, 'apps', 'studio', 'public', 'runtimes');
const expected = new Set(TEMPLATES.map((t) => t.out.replace(/^.*\//, '')));
if (existsSync(runtimeDir)) {
  for (const name of readdirSync(runtimeDir)) {
    if (name.endsWith('.js') && !expected.has(name)) {
      rmSync(join(runtimeDir, name));
      console.log(`  - pruned stale runtime: ${name}`);
    }
  }
}

for (const template of TEMPLATES) {
  const cwd = join(root, template.app);
  console.log(`\n▸ building runtime: ${template.app} → ${template.out}`);
  try {
    await run(cwd, [viteBin, 'build', '--config', 'vite.runtime.config.ts']);
    const outFile = join(root, template.out);
    if (!existsSync(outFile)) {
      throw new Error(`expected output missing: ${template.out}`);
    }
    const kb = (statSync(outFile).size / 1024).toFixed(1);
    console.log(`  ✓ ${template.out} (${kb} KB)`);
  } catch (error) {
    failures.push(`${template.app}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (failures.length > 0) {
  console.error(`\n✗ runtime build failed:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}

console.log(`\n✓ ${TEMPLATES.length} template runtimes ready in apps/studio/public/runtimes/`);