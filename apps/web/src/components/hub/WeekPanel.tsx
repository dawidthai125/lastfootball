import { Panel } from '@/components/ui/Panel';
import type { WeekSummary } from '@/lib/hub/week-goals';

/** Goals of the week (D167). Progress only, no reward. */
export function WeekPanel({ week }: { readonly week: WeekSummary }) {
  return (
    <Panel title="Ten tydzień" action={`${week.doneCount}/${week.goals.length}`}>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'grid', gap: '0.4rem' }}>
        {week.goals.map((goal) => (
          <li key={goal.id}>
            <span aria-hidden>{goal.done ? '✓ ' : '○ '}</span>
            {goal.label} · {goal.progress}/{goal.target}
            {goal.done ? <span className="sr-only"> (zrobione)</span> : null}
          </li>
        ))}
      </ul>
      <p style={{ margin: 'var(--lf-space-2) 0 0', color: 'var(--lf-color-text-muted)' }}>
        {week.todayLine} Do końca tygodnia: {week.daysLeft} {week.daysLeft === 1 ? 'dzień' : 'dni'}.
      </p>
    </Panel>
  );
}
