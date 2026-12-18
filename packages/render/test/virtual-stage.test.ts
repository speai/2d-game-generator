import { describe, expect, it } from 'vitest';
import {
  VirtualStage,
  clientToLogical,
  computeVirtualStage,
  logicalToLocal,
  type Rect,
  type VirtualStageInset,
  type VirtualStageMode,
  type VirtualStageSnapshot,
  type VirtualStageSpec,
} from '../src/virtual-stage';

const DESIGN: VirtualStageSpec = { logicalWidth: 360, logicalHeight: 640 };
const MODES: VirtualStageMode[] = ['contain', 'cover', 'expand'];

const CONTAINERS: Array<{ name: string; w: number; h: number }> = [
  { name: '9:16', w: 360, h: 640 },
  { name: '9:19.5', w: 360, h: 780 },
  { name: '3:4', w: 480, h: 640 },
  { name: '4:3', w: 800, h: 600 },
  { name: '16:9', w: 1280, h: 720 },
  { name: '21:9', w: 1680, h: 720 },
  { name: 'fold-673x841', w: 673, h: 841 },
  { name: 'fold-land-841x673', w: 841, h: 673 },
  { name: 'phone-390x844', w: 390, h: 844 },
  { name: 'tiny-320x568', w: 320, h: 568 },
  { name: 'legacy-land-480x320', w: 480, h: 320 },
  { name: 'ipad-1366x1024', w: 1366, h: 1024 },
];

function expectRectInside(inner: Rect, outer: Rect, eps = 1e-6): void {
  expect(inner.x).toBeGreaterThanOrEqual(outer.x - eps);
  expect(inner.y).toBeGreaterThanOrEqual(outer.y - eps);
  expect(inner.x + inner.w).toBeLessThanOrEqual(outer.x + outer.w + eps);
  expect(inner.y + inner.h).toBeLessThanOrEqual(outer.y + outer.h + eps);
}

describe('computeVirtualStage — fit invariants across aspect ratios', () => {
  for (const mode of MODES) {
    for (const c of CONTAINERS) {
      it(`${mode} @ ${c.name} (${c.w}x${c.h})`, () => {
        const snap = computeVirtualStage({ ...DESIGN, mode }, { containerWidth: c.w, containerHeight: c.h, dpr: 1 });
        expect(snap.mode).toBe(mode);
        expect(snap.scale).toBeGreaterThan(0);
        expect(Number.isFinite(snap.offsetX)).toBe(true);
        expect(Number.isFinite(snap.offsetY)).toBe(true);
        expect(snap.designRect).toEqual({ x: 0, y: 0, w: 360, h: 640 });
        expect(snap.visibleRect.w).toBeGreaterThan(0);
        expect(snap.visibleRect.h).toBeGreaterThan(0);
        expectRectInside(snap.visibleRect, snap.designRect);
        expectRectInside(snap.safeRect, snap.visibleRect);
        expect(snap.canvasWidth).toBe(c.w);
        expect(snap.canvasHeight).toBe(c.h);

        const drawnW = snap.logicalWidth * snap.scale;
        const drawnH = snap.logicalHeight * snap.scale;

        if (mode === 'contain') {
          expect(snap.logicalViewport).toEqual(snap.designRect);
          expect(snap.visibleRect).toEqual(snap.designRect);
          // Fits entirely and one axis touches the container edge.
          expect(drawnW).toBeLessThanOrEqual(c.w + 1e-6);
          expect(drawnH).toBeLessThanOrEqual(c.h + 1e-6);
          expect(Math.abs(drawnW - c.w) < 1e-6 || Math.abs(drawnH - c.h) < 1e-6).toBe(true);
          // Centered (letterbox bars equal on both sides).
          expect(snap.offsetX).toBeGreaterThanOrEqual(-1e-6);
          expect(snap.offsetY).toBeGreaterThanOrEqual(-1e-6);
          expect(Math.abs(snap.offsetX - (c.w - drawnW - snap.offsetX))).toBeLessThan(1e-6);
          expect(Math.abs(snap.offsetY - (c.h - drawnH - snap.offsetY))).toBeLessThan(1e-6);
        } else if (mode === 'cover') {
          // Covers the whole container without stretching (uniform scale).
          expect(snap.offsetX).toBeLessThanOrEqual(1e-6);
          expect(snap.offsetY).toBeLessThanOrEqual(1e-6);
          expect(snap.offsetX + drawnW).toBeGreaterThanOrEqual(c.w - 1e-6);
          expect(snap.offsetY + drawnH).toBeGreaterThanOrEqual(c.h - 1e-6);
          // Visible rect maps exactly to the container.
          expect(snap.visibleRect.w * snap.scale).toBeCloseTo(c.w, 5);
          expect(snap.visibleRect.h * snap.scale).toBeCloseTo(c.h, 5);
          expect(snap.logicalViewport).toEqual(snap.visibleRect);
          // Equal crop on both sides.
          expect(snap.visibleRect.x).toBeCloseTo(360 - (snap.visibleRect.x + snap.visibleRect.w), 6);
          expect(snap.visibleRect.y).toBeCloseTo(640 - (snap.visibleRect.y + snap.visibleRect.h), 6);
        } else {
          // Expand keeps contain scale; logical viewport fills the container exactly.
          const containScale = Math.min(c.w / 360, c.h / 640);
          expect(snap.scale).toBeCloseTo(containScale, 9);
          expect(snap.logicalViewport.w * snap.scale).toBeCloseTo(c.w, 5);
          expect(snap.logicalViewport.h * snap.scale).toBeCloseTo(c.h, 5);
          expectRectInside(snap.designRect, snap.logicalViewport);
          // Design stays centered in the container.
          expect(snap.offsetX + drawnW / 2).toBeCloseTo(c.w / 2, 5);
          expect(snap.offsetY + drawnH / 2).toBeCloseTo(c.h / 2, 5);
          // Extra area only appears on the axis that has spare room.
          const spareX = Math.max(0, (c.w / snap.scale - 360) / 2);
          const spareY = Math.max(0, (c.h / snap.scale - 640) / 2);
          expect(snap.logicalViewport.x).toBeCloseTo(-spareX, 6);
          expect(snap.logicalViewport.y).toBeCloseTo(-spareY, 6);
          expect(spareX === 0 || spareY === 0).toBe(true);
        }
      });
    }
  }
});

describe('computeVirtualStage — 390x844 reference values', () => {
  it('contain letterboxes vertically', () => {
    const s = computeVirtualStage({ ...DESIGN, mode: 'contain' }, { containerWidth: 390, containerHeight: 844 });
    expect(s.scale).toBeCloseTo(390 / 360, 9);
    expect(s.offsetX).toBeCloseTo(0, 9);
    expect(s.offsetY).toBeCloseTo((844 - (640 * 390) / 360) / 2, 9);
    expect(s.visibleRect).toEqual({ x: 0, y: 0, w: 360, h: 640 });
  });

  it('cover crops horizontally with equal margins', () => {
    const s = computeVirtualStage({ ...DESIGN, mode: 'cover' }, { containerWidth: 390, containerHeight: 844 });
    expect(s.scale).toBeCloseTo(844 / 640, 9);
    expect(s.offsetY).toBeCloseTo(0, 9);
    expect(s.offsetX).toBeCloseTo((390 - (360 * 844) / 640) / 2, 9);
    expect(s.visibleRect.y).toBe(0);
    expect(s.visibleRect.h).toBeCloseTo(640, 9);
    expect(s.visibleRect.w).toBeCloseTo(390 / (844 / 640), 9);
    expect(s.visibleRect.x).toBeCloseTo((360 - s.visibleRect.w) / 2, 9);
  });

  it('expand keeps the design rect centered and extends the logical viewport', () => {
    const s = computeVirtualStage({ ...DESIGN, mode: 'expand' }, { containerWidth: 390, containerHeight: 844 });
    const scale = 390 / 360;
    expect(s.scale).toBeCloseTo(scale, 9);
    expect(s.offsetX).toBeCloseTo(0, 9);
    expect(s.offsetY).toBeCloseTo((844 - 640 * scale) / 2, 9);
    expect(s.logicalViewport.x).toBeCloseTo(0, 9);
    expect(s.logicalViewport.w).toBeCloseTo(360, 9);
    expect(s.logicalViewport.y).toBeCloseTo(-(844 / scale - 640) / 2, 9);
    expect(s.logicalViewport.h).toBeCloseTo(844 / scale, 9);
    expect(s.visibleRect).toEqual({ x: 0, y: 0, w: 360, h: 640 });
  });

  it('wide screens extend expand horizontally instead of vertically', () => {
    const s = computeVirtualStage({ ...DESIGN, mode: 'expand' }, { containerWidth: 1680, containerHeight: 720 });
    const scale = 720 / 640;
    expect(s.scale).toBeCloseTo(scale, 9);
    expect(s.offsetY).toBeCloseTo(0, 9);
    expect(s.logicalViewport.y).toBeCloseTo(0, 9);
    expect(s.logicalViewport.h).toBeCloseTo(640, 9);
    expect(s.logicalViewport.x).toBeCloseTo(-(1680 / scale - 360) / 2, 9);
    expect(s.logicalViewport.w).toBeCloseTo(1680 / scale, 9);
  });
});

describe('safe inset', () => {
  const inset: VirtualStageInset = { top: 12, right: 16, bottom: 20, left: 8 };

  for (const mode of MODES) {
    it(`${mode}: safe rect is the visible rect minus the inset and always inside it`, () => {
      for (const c of CONTAINERS) {
        const s = computeVirtualStage({ ...DESIGN, mode, safeInset: inset }, { containerWidth: c.w, containerHeight: c.h });
        expectRectInside(s.safeRect, s.visibleRect);
        expect(s.safeRect.x).toBeCloseTo(s.visibleRect.x + inset.left, 6);
        expect(s.safeRect.y).toBeCloseTo(s.visibleRect.y + inset.top, 6);
        expect(s.safeRect.w).toBeCloseTo(s.visibleRect.w - inset.left - inset.right, 6);
        expect(s.safeRect.h).toBeCloseTo(s.visibleRect.h - inset.top - inset.bottom, 6);
      }
    });
  }

  it('clamps oversized insets instead of inverting or escaping the visible rect', () => {
    for (const mode of MODES) {
      const s = computeVirtualStage(
        { ...DESIGN, mode, safeInset: { top: 999, right: 999, bottom: 999, left: 999 } },
        { containerWidth: 390, containerHeight: 844 },
      );
      expect(s.safeRect.w).toBeGreaterThanOrEqual(0);
      expect(s.safeRect.h).toBeGreaterThanOrEqual(0);
      expectRectInside(s.safeRect, s.visibleRect);
    }
    const wide = computeVirtualStage(
      { ...DESIGN, mode: 'contain', safeInset: { left: 9999, right: 1 } },
      { containerWidth: 390, containerHeight: 844 },
    );
    expectRectInside(wide.safeRect, wide.visibleRect);
    expect(wide.safeRect.w).toBeGreaterThanOrEqual(0);
  });
});

describe('pointer mapping', () => {
  const host = { left: 17, top: 31 };

  for (const mode of MODES) {
    it(`${mode}: logical → local → client → logical round-trip error < 0.5px`, () => {
      for (const c of CONTAINERS) {
        const s = computeVirtualStage({ ...DESIGN, mode, safeInset: { top: 8, right: 8, bottom: 8, left: 8 } }, { containerWidth: c.w, containerHeight: c.h });
        const v = s.visibleRect;
        const points = [
          { x: v.x + 0.5, y: v.y + 0.5 },
          { x: v.x + v.w / 2, y: v.y + v.h / 2 },
          { x: v.x + v.w - 0.5, y: v.y + v.h - 0.5 },
          { x: s.safeRect.x, y: s.safeRect.y },
          { x: s.safeRect.x + s.safeRect.w, y: s.safeRect.y + s.safeRect.h },
        ];
        for (const p of points) {
          const local = logicalToLocal(s, p.x, p.y);
          expect(local.x).toBeGreaterThanOrEqual(-1e-6);
          expect(local.y).toBeGreaterThanOrEqual(-1e-6);
          expect(local.x).toBeLessThanOrEqual(c.w + 1e-6);
          expect(local.y).toBeLessThanOrEqual(c.h + 1e-6);
          const back = clientToLogical(s, local.x + host.left, local.y + host.top, host);
          const errPx = Math.hypot((back.x - p.x) * s.scale, (back.y - p.y) * s.scale);
          expect(errPx).toBeLessThan(0.5);
          expect(back.insideViewport).toBe(true);
          expect(back.insideDesign).toBe(true);
        }
      }
    });
  }

  it('contain: clicks in the letterbox bars are outside viewport and design', () => {
    const s = computeVirtualStage({ ...DESIGN, mode: 'contain' }, { containerWidth: 390, containerHeight: 844 });
    const bar = clientToLogical(s, 17 + 195, 31 + 10, host);
    expect(bar.insideViewport).toBe(false);
    expect(bar.insideDesign).toBe(false);
    const center = clientToLogical(s, 17 + 195, 31 + 422, host);
    expect(center.x).toBeCloseTo(180, 6);
    expect(center.y).toBeCloseTo(320, 6);
    expect(center.insideViewport).toBe(true);
    expect(center.insideDesign).toBe(true);
  });

  it('cover: clicks outside the container are outside the viewport', () => {
    const s = computeVirtualStage({ ...DESIGN, mode: 'cover' }, { containerWidth: 390, containerHeight: 844 });
    const out = clientToLogical(s, host.left - 5, host.top + 422, host);
    expect(out.insideViewport).toBe(false);
    const edge = clientToLogical(s, host.left, host.top + 422, host);
    expect(edge.insideViewport).toBe(true);
    expect(edge.x).toBeCloseTo(s.visibleRect.x, 6);
  });

  it('expand: clicks in the extra logical area are inside viewport but outside design', () => {
    const s = computeVirtualStage({ ...DESIGN, mode: 'expand' }, { containerWidth: 390, containerHeight: 844 });
    const extra = clientToLogical(s, host.left + 195, host.top + 10, host);
    expect(extra.insideViewport).toBe(true);
    expect(extra.insideDesign).toBe(false);
    expect(extra.y).toBeLessThan(0);
    const center = clientToLogical(s, host.left + 195, host.top + 422, host);
    expect(center.x).toBeCloseTo(180, 6);
    expect(center.y).toBeCloseTo(320, 6);
    expect(center.insideDesign).toBe(true);
  });

  it('pointer mapping stays exact under fractional DPR (layout is CSS px)', () => {
    const s = computeVirtualStage({ ...DESIGN, mode: 'contain' }, { containerWidth: 393, containerHeight: 852, dpr: 2.75 });
    const local = logicalToLocal(s, 123.5, 456.25);
    const back = clientToLogical(s, local.x + host.left, local.y + host.top, host);
    expect(back.x).toBeCloseTo(123.5, 9);
    expect(back.y).toBeCloseTo(456.25, 9);
  });
});

describe('DPR and backing store', () => {
  it('uses 1× / 2× / 3× backing stores at 390x844', () => {
    const one = computeVirtualStage(DESIGN, { containerWidth: 390, containerHeight: 844, dpr: 1 });
    const two = computeVirtualStage(DESIGN, { containerWidth: 390, containerHeight: 844, dpr: 2 });
    const three = computeVirtualStage(DESIGN, { containerWidth: 390, containerHeight: 844, dpr: 3 });
    expect([one.canvasWidth, one.canvasHeight]).toEqual([390, 844]);
    expect([two.canvasWidth, two.canvasHeight]).toEqual([780, 1688]);
    expect([three.canvasWidth, three.canvasHeight]).toEqual([1170, 2532]);
    expect(two.scale).toBeCloseTo(one.scale, 12);
    expect(three.offsetY).toBeCloseTo(one.offsetY, 12);
  });

  it('caps DPR at dprCap (default 3, or 2 when requested)', () => {
    const cap2 = computeVirtualStage({ ...DESIGN, dprCap: 2 }, { containerWidth: 390, containerHeight: 844, dpr: 3 });
    expect(cap2.pixelRatio).toBe(2);
    expect(cap2.dpr).toBe(3);
    expect([cap2.canvasWidth, cap2.canvasHeight]).toEqual([780, 1688]);

    const cappedDefault = computeVirtualStage(DESIGN, { containerWidth: 390, containerHeight: 844, dpr: 4 });
    expect(cappedDefault.pixelRatio).toBe(3);
    expect(cappedDefault.canvasWidth).toBe(1170);
  });

  it('sanitises invalid DPR and container sizes', () => {
    const badDpr = computeVirtualStage(DESIGN, { containerWidth: 390, containerHeight: 844, dpr: Number.NaN });
    expect(badDpr.pixelRatio).toBe(1);
    expect(badDpr.canvasWidth).toBe(390);
    for (const dpr of [0, -2, Number.POSITIVE_INFINITY]) {
      const s = computeVirtualStage(DESIGN, { containerWidth: 390, containerHeight: 844, dpr });
      expect(s.pixelRatio).toBe(1);
    }
    const tiny = computeVirtualStage(DESIGN, { containerWidth: 0, containerHeight: -5, dpr: 1 });
    expect(tiny.containerWidth).toBe(1);
    expect(tiny.containerHeight).toBe(1);
    expect(tiny.canvasWidth).toBe(1);
    expect(tiny.canvasHeight).toBe(1);
    expect(tiny.scale).toBeGreaterThan(0);
  });

  it('rounds fractional canvas sizes and keeps at least 1px', () => {
    const s = computeVirtualStage(DESIGN, { containerWidth: 390.4, containerHeight: 844.6, dpr: 1.5 });
    expect(s.canvasWidth).toBe(Math.round(390.4 * 1.5));
    expect(s.canvasHeight).toBe(Math.round(844.6 * 1.5));
  });
});

describe('logical space is resolution independent', () => {
  it('doubling the design size halves the scale and maps the same points', () => {
    const a = new VirtualStage({ logicalWidth: 360, logicalHeight: 640, mode: 'expand' });
    a.resize(673, 841, 2);
    const b = new VirtualStage({ logicalWidth: 720, logicalHeight: 1280, mode: 'expand' });
    b.resize(673, 841, 2);
    expect(a.snapshot.scale / 2).toBeCloseTo(b.snapshot.scale, 9);
    expect(a.snapshot.offsetX).toBeCloseTo(b.snapshot.offsetX, 9);
    expect(a.snapshot.offsetY).toBeCloseTo(b.snapshot.offsetY, 9);
    const pa = a.clientToLogical(0, 0, { left: 0, top: 0 });
    const pb = b.clientToLogical(0, 0, { left: 0, top: 0 });
    expect(pb.x).toBeCloseTo(pa.x * 2, 6);
    expect(pb.y).toBeCloseTo(pa.y * 2, 6);
  });

  it('rejects non-positive or non-finite design sizes', () => {
    expect(() => computeVirtualStage({ logicalWidth: 0, logicalHeight: 640 }, { containerWidth: 390, containerHeight: 844 })).toThrow(RangeError);
    expect(() => computeVirtualStage({ logicalWidth: 360, logicalHeight: -1 }, { containerWidth: 390, containerHeight: 844 })).toThrow(RangeError);
    expect(() => computeVirtualStage({ logicalWidth: Number.NaN, logicalHeight: 640 }, { containerWidth: 390, containerHeight: 844 })).toThrow(RangeError);
    expect(() => new VirtualStage({ logicalWidth: 360, logicalHeight: 0 })).toThrow(RangeError);
  });
});

describe('VirtualStage class', () => {
  it('keeps the latest snapshot and supports repeated resizes (rotate / fold / dynamic height)', () => {
    const stage = new VirtualStage({ ...DESIGN, mode: 'contain', safeInset: { top: 8, bottom: 8 } });
    expect(stage.snapshot.containerWidth).toBe(1);
    const portrait = stage.resize(390, 844, 2);
    expect(portrait).toBe(stage.snapshot);
    expect(portrait.canvasWidth).toBe(780);
    const fold = stage.resize(673, 841, 2);
    expect(fold.logicalWidth).toBe(360);
    expect(fold.canvasWidth).toBe(1346);
    const landscape = stage.resize(844, 390, 2);
    expect(landscape.scale).toBeLessThan(portrait.scale);
    const back = stage.resize(390, 844, 2);
    expect(back.scale).toBeCloseTo(portrait.scale, 12);
    expect(back.offsetY).toBeCloseTo(portrait.offsetY, 12);
  });

  it('exposes worldTransform, applyCanvasTransform and syncCanvas', () => {
    const stage = new VirtualStage({ ...DESIGN, mode: 'expand' });
    const snap = stage.resize(390, 844, 3);
    const wt = stage.worldTransform();
    expect(wt).toEqual({ scale: snap.scale, x: snap.offsetX, y: snap.offsetY });

    const calls: number[][] = [];
    const ctx = { setTransform: (...args: number[]) => calls.push(args) } as unknown as CanvasRenderingContext2D;
    stage.applyCanvasTransform(ctx);
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBeCloseTo(snap.scale * snap.pixelRatio, 9);
    expect(calls[0][3]).toBeCloseTo(snap.scale * snap.pixelRatio, 9);
    expect(calls[0][4]).toBeCloseTo(snap.offsetX * snap.pixelRatio, 9);
    expect(calls[0][5]).toBeCloseTo(snap.offsetY * snap.pixelRatio, 9);
    expect(calls[0][1]).toBe(0);
    expect(calls[0][2]).toBe(0);

    const fakeCanvas = { width: 0, height: 0 } as { width: number; height: number };
    expect(stage.syncCanvas(fakeCanvas as unknown as HTMLCanvasElement)).toBe(true);
    expect([fakeCanvas.width, fakeCanvas.height]).toEqual([snap.canvasWidth, snap.canvasHeight]);
    expect(stage.syncCanvas(fakeCanvas as unknown as HTMLCanvasElement)).toBe(false);
    stage.resize(844, 390, 2);
    expect(stage.syncCanvas(fakeCanvas as unknown as HTMLCanvasElement)).toBe(true);
    expect([fakeCanvas.width, fakeCanvas.height]).toEqual([1688, 780]);
  });

  it('probe() is JSON-serialisable and matches the snapshot', () => {
    const stage = new VirtualStage({ ...DESIGN, mode: 'cover', safeInset: { top: 10, bottom: 10 } });
    const snap = stage.resize(390, 844, 2);
    const probe = JSON.parse(JSON.stringify(stage.probe()));
    expect(probe.mode).toBe('cover');
    expect(probe.logicalWidth).toBe(360);
    expect(probe.logicalHeight).toBe(640);
    expect(probe.scale).toBeCloseTo(snap.scale, 12);
    expect(probe.offsetX).toBeCloseTo(snap.offsetX, 12);
    expect(probe.offsetY).toBeCloseTo(snap.offsetY, 12);
    expect(probe.canvasWidth).toBe(snap.canvasWidth);
    expect(probe.canvasHeight).toBe(snap.canvasHeight);
    expect(probe.pixelRatio).toBe(2);
    expect(probe.visibleRect).toEqual(snap.visibleRect);
    expect(probe.safeRect).toEqual(snap.safeRect);
    expect(probe.logicalViewport).toEqual(snap.logicalViewport);
  });

  it('clientToLogical delegates to the live snapshot', () => {
    const stage = new VirtualStage({ ...DESIGN, mode: 'contain' });
    stage.resize(390, 844, 1);
    const s: VirtualStageSnapshot = stage.snapshot;
    const local = stage.logicalToLocal(180, 320);
    const p = stage.clientToLogical(local.x + 10, local.y + 20, { left: 10, top: 20 });
    expect(p.x).toBeCloseTo(180, 9);
    expect(p.y).toBeCloseTo(320, 9);
    expect(s.scale).toBeCloseTo(390 / 360, 9);
  });
});