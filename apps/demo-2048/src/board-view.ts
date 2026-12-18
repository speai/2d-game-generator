import { Container, Graphics, Text } from 'pixi.js';
import { Tweens, ease } from '@games/core';
import { FxLayer, Shaker } from '@games/render';
import type { Event2048, State2048, Tile2048, TileMerge } from '@games/kernel-2048';
import { tileColors, type Palette } from './palettes';

const SLIDE_MS = 105;
const MERGE_POP_MS = 190;
const SPAWN_MS = 200;
const INTRO_MS = 260;
const TILE_FONT = '"SF Pro Rounded", "Inter", "Segoe UI", system-ui, sans-serif';

interface TileView {
  readonly id: number;
  readonly root: Container;
  readonly bg: Graphics;
  readonly label: Text;
  value: number;
  r: number;
  c: number;
}

function fontSizeFor(value: number, cell: number): number {
  const digits = String(value).length;
  const factor = digits <= 2 ? 0.46 : digits === 3 ? 0.4 : digits === 4 ? 0.33 : 0.27;
  return Math.max(12, Math.round(cell * factor));
}

/**
 * Pixi view for a 2048 board. Owns only presentation: tile sprites, motion,
 * particles and shake. Game rules stay in @games/kernel-2048.
 *
 * `sync()` animates from the previous rendered arrangement to the new state using
 * the kernel's events for merge targets; the kernel state is always the source of truth.
 */
export class BoardView {
  /** Add this to the stage world. Positioned by layout; shake happens on an inner wrapper. */
  readonly view = new Container();

  private readonly shakeRoot = new Container();
  private readonly boardLayer = new Container();
  private readonly bg = new Graphics();
  private readonly cells = new Graphics();
  private readonly tileLayer = new Container();
  private readonly fx = new FxLayer();
  private readonly tweens = new Tweens();
  private readonly shaker: Shaker;
  private readonly views = new Map<number, TileView>();

  private palette: Palette;
  private size = 4;
  private side = 0;
  private gap = 8;
  private cell = 48;
  private tileRadius = 6;
  /** Number of tracked animation timelines still running. */
  private pending = 0;
  private reducedMotion = false;

  constructor(palette: Palette, options: { reducedMotion?: boolean } = {}) {
    this.palette = palette;
    this.reducedMotion = options.reducedMotion === true;
    this.shaker = new Shaker(this.shakeRoot);
    this.shaker.enabled = !this.reducedMotion;
    this.fx.reducedMotion = this.reducedMotion;
    this.view.addChild(this.shakeRoot);
    this.shakeRoot.addChild(this.boardLayer, this.fx.view);
    this.boardLayer.addChild(this.bg, this.cells, this.tileLayer);
  }

  /** Toggle reduced motion at runtime (instant rebuilds, no slide/pop/burst/shake). */
  setReducedMotion(reduced: boolean): void {
    if (this.reducedMotion === reduced) return;
    this.reducedMotion = reduced;
    this.shaker.enabled = !reduced;
    this.fx.reducedMotion = reduced;
    if (reduced) {
      this.shaker.cancel();
      this.fx.clear();
    }
  }

  /** True while a move animation is playing (input should be buffered, not dropped). */
  get busy(): boolean {
    return this.pending > 0;
  }

  update(dtMs: number): void {
    this.tweens.update(dtMs);
    this.fx.update(dtMs);
    this.shaker.update(dtMs);
  }

  /** Fit the board into a width × height area (CSS px) and redraw instantly. */
  resize(width: number, height: number, state: State2048): void {
    if (width < 16 || height < 16) return;
    const side = Math.max(120, Math.floor(Math.min(width, height) - 8));
    this.side = side;
    this.view.position.set(Math.round((width - side) / 2), Math.round((height - side) / 2));
    this.rebuild(state);
  }

  setPalette(palette: Palette, state: State2048): void {
    this.palette = palette;
    this.rebuild(state);
  }

  /** Snap the board to `state` with no slide animation. Used on load, undo, resize, theme change. */
  rebuild(state: State2048, opts: { intro?: boolean } = {}): void {
    this.tweens.clear();
    this.fx.clear();
    this.shaker.cancel();
    this.pending = 0;

    for (const child of this.tileLayer.removeChildren()) child.destroy({ children: true });
    this.views.clear();

    this.size = state.size;
    this.computeGeometry();
    this.drawBoard();

    let index = 0;
    const intro = opts.intro === true && !this.reducedMotion;
    for (const tile of state.tiles) {
      const view = this.createView(tile);
      if (intro) {
        view.root.scale.set(0);
        this.tweens.to(view.root.scale, { x: 1, y: 1 }, INTRO_MS, {
          delay: 50 + index * 45,
          ease: ease.backOut,
        });
      }
      index++;
    }
    if (intro) this.track(50 + Math.max(0, state.tiles.length - 1) * 45 + INTRO_MS + 20);
  }

  /** Animate from the currently rendered arrangement to the new state after a valid move. */
  sync(state: State2048, events: readonly Event2048[]): void {
    if (this.reducedMotion) {
      // Instant rebuild keeps input direct and avoids slide/merge/spawn motion.
      this.rebuild(state);
      return;
    }
    const mergeBySurvivor = new Map<number, TileMerge>();
    const mergeByConsumed = new Map<number, TileMerge>();
    for (const ev of events) {
      if (ev.type !== 'merge') continue;
      for (const m of ev.merges) {
        mergeBySurvivor.set(m.survivorId, m);
        mergeByConsumed.set(m.consumedId, m);
      }
    }

    const incoming = new Map<number, Tile2048>();
    for (const t of state.tiles) incoming.set(t.id, t);

    // 1) Existing tiles: slide, merge (pop + fx) or disappear into a merge target.
    for (const [id, view] of [...this.views]) {
      const next = incoming.get(id);

      if (next) {
        if (next.r !== view.r || next.c !== view.c) {
          view.r = next.r;
          view.c = next.c;
          this.tweens.to(view.root, { x: this.cellX(next.c), y: this.cellY(next.r) }, SLIDE_MS, {
            ease: ease.quadOut,
          });
        }

        const merge = mergeBySurvivor.get(id);
        if (merge && next.value !== view.value) {
          // Draw the merged tile above its neighbour, then pop once the slide lands.
          this.tileLayer.setChildIndex(view.root, this.tileLayer.children.length - 1);
          const target = view;
          const done = merge;
          this.tweens.add(
            1,
            () => {
              target.value = done.value;
              this.paintTile(target);
              this.tweens.to(
                target.root.scale,
                { x: 1.16, y: 1.16 },
                70,
                {
                  ease: ease.quadOut,
                  onComplete: () => {
                    this.tweens.to(target.root.scale, { x: 1, y: 1 }, MERGE_POP_MS - 70, {
                      ease: ease.backOut,
                    });
                  },
                },
              );
              this.playMergeFx(done);
            },
            { delay: SLIDE_MS },
          );
        }
      } else if (mergeByConsumed.has(id)) {
        const merge = mergeByConsumed.get(id) as TileMerge;
        this.views.delete(id);
        const consumed = view;
        this.tweens.to(consumed.root, { x: this.cellX(merge.c), y: this.cellY(merge.r) }, SLIDE_MS, {
          ease: ease.quadOut,
          onComplete: () => this.destroyView(consumed),
        });
      } else {
        // Stale view that exists in neither state nor events — clean it up defensively.
        this.views.delete(id);
        this.destroyView(view);
      }
    }

    // 2) Newly spawned tiles pop in after the slide finishes.
    for (const tile of state.tiles) {
      if (this.views.has(tile.id)) continue;
      const view = this.createView(tile);
      view.root.scale.set(0);
      this.tweens.to(view.root.scale, { x: 1, y: 1 }, SPAWN_MS, {
        delay: SLIDE_MS,
        ease: ease.backOut,
      });
    }

    this.track(SLIDE_MS + MERGE_POP_MS + 20);
  }

  // ---------- internals ----------

  private track(durationMs: number): void {
    this.pending++;
    this.tweens.add(1, () => {}, {
      delay: Math.max(1, durationMs - 1),
      onComplete: () => {
        this.pending = Math.max(0, this.pending - 1);
      },
    });
  }

  private computeGeometry(): void {
    const n = this.size;
    this.gap = Math.max(5, Math.round(this.side * 0.026));
    this.cell = Math.max(8, (this.side - this.gap * (n + 1)) / n);
    this.tileRadius = this.cell * 0.09;
  }

  private cellX(col: number): number {
    return this.gap + col * (this.cell + this.gap);
  }

  private cellY(row: number): number {
    return this.gap + row * (this.cell + this.gap);
  }

  private drawBoard(): void {
    const { bg, cells, palette, side, cell, size } = this;
    bg.clear();
    cells.clear();
    if (side <= 0) return;

    const radius = side * 0.045;
    const shadowOffset = Math.max(3, Math.min(8, side * 0.018));
    bg.roundRect(0, shadowOffset, side, side, radius).fill({
      color: palette.shadow,
      alpha: palette.shadowAlpha,
    });
    bg.roundRect(0, 0, side, side, radius).fill({ color: palette.boardBg });

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        cells
          .roundRect(this.cellX(c), this.cellY(r), cell, cell, this.tileRadius)
          .fill({ color: palette.cellBg });
      }
    }
  }

  private createView(tile: Tile2048): TileView {
    const root = new Container();
    const bg = new Graphics();
    const label = new Text({
      text: '',
      style: {
        fontFamily: TILE_FONT,
        fontSize: 24,
        fontWeight: '800',
        fill: 0xffffff,
      },
    });
    label.anchor.set(0.5);
    root.addChild(bg, label);
    root.position.set(this.cellX(tile.c), this.cellY(tile.r));

    const view: TileView = { id: tile.id, root, bg, label, value: tile.value, r: tile.r, c: tile.c };
    this.views.set(tile.id, view);
    this.tileLayer.addChild(root);
    this.paintTile(view);
    return view;
  }

  private paintTile(view: TileView): void {
    const { cell, tileRadius, palette } = this;
    const colors = tileColors(palette, view.value);

    view.bg.clear();
    view.bg.roundRect(0, 0, cell, cell, tileRadius).fill({ color: colors.bg });
    // Soft top highlight gives tiles a tactile, "physical" feel.
    view.bg
      .roundRect(cell * 0.1, cell * 0.07, cell * 0.8, cell * 0.16, tileRadius * 0.7)
      .fill({ color: 0xffffff, alpha: 0.08 });

    view.label.text = String(view.value);
    view.label.style.fontSize = fontSizeFor(view.value, cell);
    view.label.style.fill = colors.text;
    view.label.position.set(cell / 2, cell / 2 + cell * 0.012);
  }

  private destroyView(view: TileView): void {
    view.root.removeFromParent();
    view.root.destroy({ children: true });
  }

  private playMergeFx(merge: TileMerge): void {
    if (this.reducedMotion) return;
    const x = this.cellX(merge.c) + this.cell / 2;
    const y = this.cellY(merge.r) + this.cell / 2;

    this.fx.burst({
      x,
      y,
      color: this.palette.mergeFx,
      count: merge.value >= 128 ? 14 : 9,
      distance: this.cell * 0.5,
      size: Math.max(2.5, this.cell * 0.045),
      durationMs: 430,
    });
    this.fx.floatText(`+${merge.gained}`, {
      x,
      y: y - this.cell * 0.2,
      color: this.palette.scoreText,
      fontSize: Math.max(20, Math.min(34, this.cell * 0.3)),
      durationMs: 720,
      rise: this.cell * 0.36,
    });
    if (merge.value >= 8) {
      this.shaker.shake(Math.min(9, 2 + Math.log2(merge.value) * 0.55), 190);
    }
  }
}