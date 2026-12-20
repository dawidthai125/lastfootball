import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { resolveWeekSummary } from '@/lib/hub/week-goals';

import { WeekPanel } from './WeekPanel';

describe('WeekPanel', () => {
  it('shows the three goals, the day line and the days left', () => {
    const html = renderToStaticMarkup(
      createElement(WeekPanel, {
        week: resolveWeekSummary([], new Date('2026-12-02T11:00:00Z')),
      }),
    );
    expect(html).toContain('Ten tydzień');
    expect(html).toContain('0/3');
    expect(html).toContain('Rozegraj 3 mecze · 0/3');
    expect(html).toContain('Wygraj mecz · 0/1');
    expect(html).toContain('Strzel 5 goli · 0/5');
    expect(html).toContain('Dziś jeszcze bez meczu.');
    expect(html).toContain('5 dni');
  });
});
