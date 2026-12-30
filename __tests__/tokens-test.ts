import { contrastRatio, hue } from '@/ui/contrast';
import { palettes, type ColorScheme } from '@/ui/tokens';

const schemes: ColorScheme[] = ['dark', 'light'];

describe('contrast helper', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
  });
});

describe.each(schemes)('First Light %s palette', (scheme) => {
  const c = palettes[scheme];

  it('text passes 4.5:1 on every background', () => {
    for (const bg of [c.bg, c.surface, c.surfaceRaised]) {
      expect(contrastRatio(c.text, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.textMuted, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('text on the primary button passes 4.5:1', () => {
    expect(contrastRatio(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(4.5);
  });

  it('danger button text passes 4.5:1', () => {
    expect(contrastRatio(c.bg, c.danger)).toBeGreaterThanOrEqual(4.5);
  });

  it('status colours pass 3:1 as UI elements on the background', () => {
    for (const col of [c.primary, c.success, c.warning, c.danger]) {
      expect(contrastRatio(col, c.bg)).toBeGreaterThanOrEqual(3);
    }
  });

  it('control borders pass 3:1 (WCAG 1.4.11)', () => {
    expect(contrastRatio(c.border, c.bg)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(c.border, c.surface)).toBeGreaterThanOrEqual(3);
  });

  it('uses no blue or purple (owner rule)', () => {
    for (const [role, hex] of Object.entries(c)) {
      const h = hue(hex);
      const isBlueOrPurple = h !== null && h >= 180 && h <= 320;
      if (isBlueOrPurple) throw new Error(`${scheme}.${role} ${hex} has hue ${h?.toFixed(0)}°`);
    }
  });
});
