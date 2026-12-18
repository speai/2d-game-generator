import { describe, expect, it } from 'vitest';
import {
  capacitorConfigFor,
  injectBridge,
  mergeNativeConfig,
  parseArgs,
  patchAndroidManifest,
} from '../../../scripts/native-prepare.mjs';

describe('native-prepare (Capacitor shell)', () => {
  it('parses args and merges/validates config', () => {
    expect(parseArgs(['--app', 'demo-2048', '--orientation', 'portrait', '--no-bridge'])).toEqual({
      app: 'demo-2048',
      orientation: 'portrait',
      'no-bridge': true,
    });
    const cfg = mergeNativeConfig(
      { appId: 'com.example.base', appName: 'Base', version: '1.0.0', orientation: 'unspecified', themeColor: '#0c0f15' },
      { appId: 'com.example.my2048', appName: '我的 2048', orientation: 'portrait', version: '1.2.0' },
    );
    expect(cfg).toMatchObject({ appId: 'com.example.my2048', appName: '我的 2048', orientation: 'portrait', version: '1.2.0' });
    expect(() => mergeNativeConfig({}, { appId: 'bad' })).toThrow(/app-id/);
    expect(() => mergeNativeConfig({}, { version: 'v1' })).toThrow(/version/);
    expect(() => mergeNativeConfig({}, { orientation: 'diagonal' as any })).toThrow(/orientation/);
    expect(() => mergeNativeConfig({}, { appName: '' })).toThrow(/app-name/);
  });

  it('builds a Capacitor config with splash + keyboard + theme', () => {
    const cfg = mergeNativeConfig(
      { appId: 'com.example.x', appName: 'X', version: '1.0.0', orientation: 'portrait', themeColor: '#123456' },
      {},
    );
    const cap = capacitorConfigFor(cfg);
    expect(cap).toMatchObject({
      appId: 'com.example.x',
      appName: 'X',
      webDir: 'www',
      server: { androidScheme: 'https' },
      plugins: { SplashScreen: { launchAutoHide: false, backgroundColor: '#123456' }, Keyboard: { resize: 'body' } },
      xGamesShell: { version: '1.0.0', orientation: 'portrait' },
    });
  });

  it('injects the bridge once before </body>', () => {
    const html = '<!doctype html><html><body><main>game</main></body></html>';
    const out = injectBridge(html);
    expect(out).toContain('<script src="./native-bridge.js"></script>\n</body>');
    expect(injectBridge(out)).toBe(out);
    expect(injectBridge('<p>x</p>')).toContain('<p>x</p>\n<script src="./native-bridge.js"></script>');
  });

  it('patches AndroidManifest screenOrientation', () => {
    const xml = '<activity android:name=".MainActivity" android:exported="true" />';
    expect(patchAndroidManifest(xml, 'portrait')).toContain('android:screenOrientation="portrait"');
    const withOrientation = '<activity android:name=".MainActivity" android:screenOrientation="landscape" />';
    expect(patchAndroidManifest(withOrientation, 'portrait')).toContain('android:screenOrientation="portrait"');
    expect(patchAndroidManifest(withOrientation, 'unspecified')).toBe(withOrientation);
  });
});