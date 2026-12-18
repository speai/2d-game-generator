import { Application, Container } from 'pixi.js';

export interface StageOptions {
  /** Called whenever the renderer resizes (window resize, orientation change, container resize). */
  onResize?: (width: number, height: number) => void;
  /** Cap devicePixelRatio for fill-rate heavy scenes. Default 2. */
  resolutionCap?: number;
  background?: number;
  backgroundAlpha?: number;
}

export interface Stage {
  readonly app: Application;
  /** Root container for game content. Coordinates are in CSS pixels. */
  readonly world: Container;
  readonly canvas: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
  destroy(): void;
}

/**
 * Create a WebGL stage that fills `host` and tracks its size.
 * By default the canvas is transparent so CSS backgrounds/themes show through.
 */
export async function createStage(host: HTMLElement, options: StageOptions = {}): Promise<Stage> {
  const app = new Application();
  await app.init({
    resizeTo: host,
    autoDensity: true,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, options.resolutionCap ?? 2),
    background: options.background ?? 0x000000,
    backgroundAlpha: options.backgroundAlpha ?? 0,
    preference: 'webgl',
    powerPreference: 'high-performance',
  });

  app.canvas.style.display = 'block';
  host.appendChild(app.canvas);

  const world = new Container();
  app.stage.addChild(world);

  app.renderer.on('resize', (width: number, height: number) => {
    options.onResize?.(width, height);
  });

  return {
    app,
    world,
    canvas: app.canvas,
    get width() {
      return app.screen.width;
    },
    get height() {
      return app.screen.height;
    },
    destroy() {
      app.destroy({ removeView: true }, { children: true });
    },
  };
}