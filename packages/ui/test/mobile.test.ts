import { describe, expect, it } from 'vitest';
import { isStandaloneDisplay, systemChromeFor } from '../src/mobile';

describe('mobile shell helpers', () => {
  it('maps dark skins to a translucent iOS status bar and light skins to default', () => {
    expect(systemChromeFor(false, '#faf8ef')).toEqual({ themeColor: '#faf8ef', statusBarStyle: 'default' });
    expect(systemChromeFor(true, '#0c0f15')).toEqual({ themeColor: '#0c0f15', statusBarStyle: 'black-translucent' });
  });

  it('detects standalone display mode and iOS navigator.standalone', () => {
    const standaloneWindow = {
      matchMedia: (q: string) => ({ matches: q === '(display-mode: standalone)' }),
      navigator: { standalone: false },
    } as unknown as Window;
    const browserTab = {
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: false },
    } as unknown as Window;
    const iosHomeScreen = {
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: true },
    } as unknown as Window;
    expect(isStandaloneDisplay(standaloneWindow)).toBe(true);
    expect(isStandaloneDisplay(browserTab)).toBe(false);
    expect(isStandaloneDisplay(iosHomeScreen)).toBe(true);
    expect(isStandaloneDisplay(null)).toBe(false);
  });
});