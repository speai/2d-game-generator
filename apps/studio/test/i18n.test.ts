import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/catalog';
import {
  EN_CHOICE_LABELS,
  EN_OPTION_LABELS,
  EN_TEMPLATES,
  choiceLabelFor,
  optionLabelFor,
  templateCopyFor,
} from '../src/i18n';

describe('Studio 2.0 bilingual basic dictionary', () => {
  it('covers all templates and respects Studio length limits', () => {
    expect(Object.keys(EN_TEMPLATES)).toHaveLength(TEMPLATES.length);
    for (const t of TEMPLATES) {
      const copy = EN_TEMPLATES[t.id];
      expect(copy).toBeTruthy();
      expect(copy.name.length).toBeGreaterThan(0);
      expect(copy.name.length).toBeLessThanOrEqual(20);
      expect(copy.tagline.length).toBeLessThanOrEqual(32);
      expect(copy.description.length).toBeLessThanOrEqual(90);
    }
  });

  it('covers every option key used by the catalog', () => {
    for (const t of TEMPLATES) {
      for (const o of t.options) {
        expect(EN_OPTION_LABELS[o.key], `${t.id}.${o.key}`).toBeTruthy();
      }
    }
  });

  it('returns Chinese defaults unchanged and English copy when requested', () => {
    const gomoku = TEMPLATES.find((t) => t.id === 'gomoku');
    if (!gomoku) throw new Error('missing gomoku');
    expect(templateCopyFor(gomoku, 'zh')).toEqual({
      name: gomoku.defName,
      tagline: gomoku.defTagline,
      description: gomoku.defDescription,
    });
    expect(templateCopyFor(gomoku, 'en').name).toBe('Gomoku');
    expect(optionLabelFor('ai', '电脑棋力', 'zh')).toBe('电脑棋力');
    expect(optionLabelFor('ai', '电脑棋力', 'en')).toBe('Opponent AI');
    expect(optionLabelFor('unknown-key', '原文', 'en')).toBe('原文');
    expect(choiceLabelFor('开启', 'en')).toBe('On');
    expect(choiceLabelFor('开启', 'zh')).toBe('开启');
    expect(choiceLabelFor('未收录选项', 'en')).toBe('未收录选项');
    expect(EN_CHOICE_LABELS['关闭']).toBe('Off');
  });
});