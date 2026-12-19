/**
 * Studio 2.0 basic bilingual copy dictionary (zh + en).
 * Purposefully small: template basic copy (name / tagline / description) and option labels.
 * It is not a full i18n framework; runtime in-game labels remain unchanged.
 */
import type { TemplateId, TemplateSpec } from './catalog';

export type ExportLang = 'zh' | 'en';

export const EXPORT_LANGS: readonly { id: ExportLang; label: string }[] = [
  { id: 'zh', label: '中文（默认）' },
  { id: 'en', label: 'English (basic)' },
];

export interface TemplateCopy {
  name: string;
  tagline: string;
  description: string;
}

export const EN_TEMPLATES: Record<TemplateId, TemplateCopy> = {
  '2048': { name: 'Number Merge', tagline: 'Slide and merge, climb higher', description: 'Slide tiles to merge equal numbers and reach the target value.' },
  whack: { name: 'Mole Tap', tagline: 'Tap moles fast, dodge the bombs', description: 'Moles pop up at random; tap them for points while avoiding bombs.' },
  '2248': { name: 'Number Chain', tagline: 'Chain merges across the grid', description: 'Slide tiles in four directions to chain equal numbers and reach the target.' },
  water: { name: 'Water Sort', tagline: 'Sort every tube by color', description: 'Pour colored water between tubes until every tube has one color.' },
  sudoku: { name: 'Sudoku', tagline: 'Classic 9x9 logic puzzle', description: 'Fill the grid so every row, column and box contains 1-9.' },
  mines: { name: 'Minesweeper', tagline: 'Flag every mine with logic', description: 'Reveal safe cells and flag every mine using number clues.' },
  memory: { name: 'Memory Match', tagline: 'Flip cards and pair them up', description: 'Flip two cards at a time and match every pair.' },
  snake: { name: 'Snake', tagline: 'Eat, grow, do not bite yourself', description: 'Steer the snake to eat food and grow without hitting walls or yourself.' },
  dodge: { name: 'Gap Flyer', tagline: 'Fly through moving gaps', description: 'Tap to fly through scrolling gaps without touching the pipes.' },
  'box-push': { name: 'Box Push', tagline: 'Push every box onto a target', description: 'Push crates onto marked targets one move at a time.' },
  pipe: { name: 'Pipe Connect', tagline: 'Rotate pipes to link the flow', description: 'Rotate every pipe piece to connect a complete path.' },
  block: { name: 'Block Puzzle', tagline: 'Fit blocks and clear lines', description: 'Drag blocks onto the grid and clear full rows or columns.' },
  gomoku: { name: 'Gomoku', tagline: 'Five in a row against AI', description: 'Take turns placing stones; the first to connect five wins.' },
  idiom: { name: 'Idiom Quiz', tagline: 'Guess the Chinese idiom', description: 'Pick the right characters to complete each idiom.' },
  link: { name: 'Link Match', tagline: 'Connect twins in two turns', description: 'Match two identical tiles with a path of at most two turns.' },
  'word-guess': { name: 'Word Guess', tagline: 'Guess the word in limited tries', description: 'Guess a word in a few tries with color hints.' },
  trivia: { name: 'Trivia Quiz', tagline: 'Answer trivia, build a streak', description: 'Answer multiple-choice trivia questions and build a streak.' },
  solitaire: { name: 'Solitaire', tagline: 'Classic Klondike card game', description: 'Sort the deck into the foundations in classic Klondike solitaire.' },
  idle: { name: 'Idle Clicker', tagline: 'Tap, upgrade, and prestige', description: 'Tap to earn resources, buy upgrades and prestige for long-term growth.' },
  breakout: { name: 'Brick Buster', tagline: 'Bounce the ball and clear bricks', description: 'Move the paddle to bounce the ball and break every brick.' },
  shooter: { name: 'Sky Shooter', tagline: 'Dodge bullets and clear waves', description: 'Fly a plane, dodge enemy fire and clear incoming waves.' },
  bubble: { name: 'Bubble Match', tagline: 'Aim and pop matching bubbles', description: 'Shoot bubbles to match three or more of the same color.' },
  match3: { name: 'Match 3', tagline: 'Swap gems and match three', description: 'Swap adjacent gems to match three or more and hit the target score.' },
  'fruit-merge': { name: 'Fruit Merge', tagline: 'Drop fruits, merge to watermelon', description: 'Drop fruits and merge identical ones until you reach a watermelon.' },
  runner: { name: '2D Runner', tagline: 'Jump, double jump and slide', description: 'Run automatically, jump over obstacles, slide under birds and collect coins.' },
  'grid-nonogram': { name: 'Nonogram', tagline: 'Read clues, paint the picture', description: 'Use row/column clues to fill cells and reveal pixel art in three sizes and two packs.' },
  'grid-slide': { name: 'Block Escape', tagline: 'Slide blocks, free the hero', description: 'Slide blocks to guide the 2x2 hero to the exit across three boards and two move limits.' },
  'physics-slingshot': { name: 'Slingshot', tagline: 'Pull, aim, smash the targets', description: 'Pull the slingshot, preview the arc and break every target with limited ammo.' },
  'arcade-slice': { name: 'Fruit Slice', tagline: 'Swipe fast, chain combos', description: 'Slice tossed fruit, dodge bombs and chain combos in three speeds plus daily mode.' },
  'tower-defense': { name: 'Tower Defense', tagline: 'Build towers, hold three waves', description: 'Build arrow and cannon towers along the path, upgrade them and hold off three waves.' },
  'cards-roguelike': { name: 'Rogue Deckbuilder', tagline: 'Draw, play cards, climb floors', description: 'Draw cards, block attacks and pick rewards across three floors as warrior or mage.' },
  'idle-miner': { name: 'Mine Clicker', tagline: 'Tap to mine, earn offline', description: 'Tap the vein for ore, upgrade tools and go deeper while idle income keeps flowing.' },
  'sim-farm': { name: 'Farm Harvest', tagline: 'Plant, wait, harvest crops', description: 'Plant carrots, tomatoes and pumpkins, harvest when ripe and earn passive stand income.' },
  'gadget-hidden': { name: 'Hidden Objects', tagline: 'Find every item on the list', description: 'Spot hidden items around a desk or garage scene; misses lower your final score.' },
  'roguelike-grid': { name: 'Dungeon Turns', tagline: 'Step-by-step grid dungeon crawl', description: 'Move turn by turn, fight monsters, grab potions and relics, and reach the exit.' },
  'arcade-jump': { name: 'Jump Master', tagline: 'Charge, release, land center', description: 'Hold to charge and release to hop across platforms; land near center for combos.' },
  'arcade-pong': { name: 'Paddle Duel', tagline: 'Rally past the AI to target', description: 'Drag your paddle to rally against the computer and reach the target score first.' },
  'physics-hoop': { name: 'Hoop Shot', tagline: 'Drag, arc, sink the basket', description: 'Drag to preview the arc, release to shoot, and score in timed or streak mode.' },
  'rhythm-memory': { name: 'Beat Memory', tagline: 'Watch, remember, repeat pads', description: 'Watch four pads light up in order, then repeat the sequence as it grows longer.' },
};

/** English labels for every option key used in catalog.ts. */
export const EN_OPTION_LABELS: Record<string, string> = {
  ai: 'Opponent AI',
  ammo: 'Ammo',
  bank: 'Question bank',
  bombs: 'Bomb density',
  cards: 'Cards',
  colors: 'Colors',
  count: 'Count',
  density: 'Obstacle density',
  diagonals: 'Diagonal moves',
  difficulty: 'Difficulty',
  doubleJump: 'Double jump',
  draw: 'Draw mode',
  duration: 'Duration',
  empties: 'Empty cells',
  first: 'First move',
  guide: 'Landing guide',
  hint: 'Hints',
  hints: 'Hints',
  holes: 'Holes',
  lang: 'Word language',
  layout: 'Layout',
  length: 'Length',
  limit: 'Time limit',
  mode: 'Mode',
  moves: 'Moves',
  moveLimit: 'Move limit',
  pace: 'Pace',
  pack: 'Card pack',
  patternPack: 'Pattern pack',
  powerups: 'Power-ups',
  pushEvery: 'Push every',
  shapes: 'Shapes',
  size: 'Size',
  speed: 'Speed',
  target: 'Target',
  theme: 'Theme',
  tries: 'Tries',
  undo: 'Undo',
  wrap: 'Wrap around',
  towers: 'Tower types',
  hero: 'Hero',
  richness: 'Ore richness',
  scene: 'Scene',
  items: 'Checklist',
  season: 'Season',
  distance: 'Distance',
  timbre: 'Timbre',
  dungeon: 'Dungeon size',
  enemies: 'Monster count',
};

/** Basic English gloss for common choice labels; unknown labels fall back to Chinese. */
export const EN_CHOICE_LABELS: Record<string, string> = {
  开启: 'On',
  关闭: 'Off',
  轻松: 'Easy',
  标准: 'Standard',
  困难: 'Hard',
  简单: 'Easy',
  普通: 'Normal',
  经典: 'Classic',
  休闲: 'Casual',
  限时: 'Timed',
  随机: 'Random',
  小: 'Small',
  中: 'Medium',
  大: 'Large',
  稀疏: 'Sparse',
  密集: 'Dense',
  舒缓: 'Relaxed',
  紧凑: 'Brisk',
  冲刺: 'Sprint',
  大师: 'Master',
  高手: 'Expert',
  新手: 'Novice',
  入门: 'Intro',
  生活小品: 'Everyday',
  太空探索: 'Space',
  宽松: 'Relaxed',
  严格: 'Strict',
  高塔: 'Tower',
  石桥: 'Bridge',
  堡垒: 'Fort',
  悠闲: 'Slow',
  疾速: 'Fast',
  低: 'Low',
  高: 'High',
  全部: 'All',
  仅箭塔: 'Arrows only',
  战士: 'Warrior',
  法师: 'Mage',
  贫矿: 'Low ore',
  富矿: 'Rich ore',
  活跃: 'Active',
  春季: 'Spring',
  秋季: 'Autumn',
  书桌: 'Desk',
  车库: 'Garage',
  硬核: 'Hardcore',
  小狐狸: 'Little Fox',
  小企鹅: 'Little Penguin',
  小机器人: 'Little Robot',
  '7 分': 'First to 7',
  '11 分': 'First to 11',
  近距离: 'Close',
  标准距离: 'Mid range',
  三分远投: 'Three point',
  连中: 'Streak',
  木琴: 'Wood',
  玻璃: 'Glass',
  泡泡: 'Bubble',
  轻快: 'Brisk',
  少量: 'Few',
  '3 件': '3 items',
  '5 件': '5 items',
  '8 件': '8 items',
};

export function templateCopyFor(t: Pick<TemplateSpec, 'id' | 'defName' | 'defTagline' | 'defDescription'>, lang: ExportLang): TemplateCopy {
  if (lang === 'en') return EN_TEMPLATES[t.id];
  return { name: t.defName, tagline: t.defTagline, description: t.defDescription };
}

export function optionLabelFor(key: string, fallback: string, lang: ExportLang): string {
  return lang === 'en' ? (EN_OPTION_LABELS[key] ?? fallback) : fallback;
}

export function choiceLabelFor(label: string, lang: ExportLang): string {
  return lang === 'en' ? (EN_CHOICE_LABELS[label] ?? label) : label;
}