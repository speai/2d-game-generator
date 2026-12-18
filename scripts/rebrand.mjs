#!/usr/bin/env node
// White-label helper: edit an app's game.config.json without touching code.
//
// Examples:
//   npm run rebrand -- --name "合成大西瓜" --tagline "网格内核 · 合并玩法" --id merge-watermelon
//   npm run rebrand -- --theme noir --color-noir "#0b1020"
//   npm run rebrand -- --config apps/other-game/game.config.json --name "新游戏"
//
// After changing name/tagline/id, rebuild (npm run build). Save slots derive from
// `id`, so a new id starts with clean saves and never collides with the template.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
function arg(name, fallback) {
  const index = args.indexOf(`--${name}`);
  return index >= 0 && args[index + 1] !== undefined ? args[index + 1] : fallback;
}

const configPath = resolve(arg('config', 'apps/demo-2048/game.config.json'));
if (!existsSync(configPath)) {
  console.error(`Config not found: ${configPath}`);
  process.exit(1);
}

let config;
try {
  config = JSON.parse(readFileSync(configPath, 'utf8'));
} catch (error) {
  console.error(`Invalid JSON in ${configPath}: ${error.message}`);
  process.exit(1);
}

const name = arg('name');
const tagline = arg('tagline');
const description = arg('description');
const id = arg('id');
const theme = arg('theme');
// Must match THEMES in packages/ui/src/index.ts.
const THEME_NAMES = ['cream', 'noir', 'mint', 'sakura', 'midnight', 'ember'];

if (name) config.name = name;
if (tagline) config.tagline = tagline;
if (description) config.description = description;
if (id) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) {
    console.error('--id must be kebab-case: lowercase letters, digits and dashes only.');
    process.exit(1);
  }
  config.id = id;
}
if (theme) {
  if (!THEME_NAMES.includes(theme)) {
    console.error(`--theme must be one of: ${THEME_NAMES.join(', ')}.`);
    process.exit(1);
  }
  config.defaultTheme = theme;
}
config.themeColors = config.themeColors ?? {};
for (const themeName of THEME_NAMES) {
  const color = arg(`color-${themeName}`);
  if (color) config.themeColors[themeName] = color;
}

if (!config.themeColors[config.defaultTheme]) {
  console.error(`themeColors.${config.defaultTheme} is missing — pass --color-${config.defaultTheme} "#rrggbb".`);
  process.exit(1);
}

writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
console.log(`Updated ${configPath}`);
console.log(JSON.stringify({ id: config.id, name: config.name, tagline: config.tagline, defaultTheme: config.defaultTheme, themeColors: config.themeColors }, null, 2));
console.log('Next: npm run build (or npm run dev) and check the page title, brand name and theme color.');