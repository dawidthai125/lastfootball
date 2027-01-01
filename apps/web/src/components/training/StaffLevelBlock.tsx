'use client';

import { useActionState } from 'react';

import { Button } from '@/components/ui';
import { formatMoney } from '@/lib/finance/format-money';
import { changeStaffLevel } from '@/lib/training/actions-staff';
import { TRAINING_ACTION_INITIAL } from '@/lib/training/action-types';
import { parseStaffLevel, STAFF_LEVELS, staffSpec } from '@/lib/training/staff';

export function StaffLevelBlock({ level, cash }: { level: number | undefined; cash: number }) {
  const [state, action, pending] = useActionState(changeStaffLevel, TRAINING_ACTION_INITIAL);
  const current = parseStaffLevel(level);
  return (
    <section className="lf-tr__block" aria-label="Poziom sztabu">
      <h3 className="lf-tr__block-title">Poziom sztabu</h3>
      {state.error ? (
        <p className="lf-tr__regen-note" role="alert">
          {state.error}
        </p>
      ) : null}
      {STAFF_LEVELS.map((item) => {
        const spec = staffSpec(item);
        const up = item > current;
        return (
          <form key={item} action={action} className="mb-3">
            <input type="hidden" name="level" value={item} />
            <p className="lf-tr__meta">
              <strong>
                {spec.label}
                {item === current ? ' (teraz)' : ''}
              </strong>
              {' · '}
              {spec.effect}
              {spec.pay > 0 ? ` Pensja: ${formatMoney(spec.pay)} za mecz.` : ''}
            </p>
            {Math.abs(item - current) === 1 ? (
              <Button type="submit" disabled={pending || (up && cash < spec.fee)}>
                {up ? `Zatrudnij · ${formatMoney(spec.fee)}` : 'Wróć do tego poziomu'}
              </Button>
            ) : null}
          </form>
        );
      })}
      <p className="lf-tr__meta">
        Opłata za zatrudnienie nie wraca. Pensje sztabu schodzą razem z pensjami zawodników.
      </p>
    </section>
  );
}
