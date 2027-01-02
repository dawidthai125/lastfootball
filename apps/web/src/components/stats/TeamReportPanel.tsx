import Link from 'next/link';

import { Panel } from '@/components/ui/Panel';
import { Table } from '@/components/ui/Table';
import type { ReportLine, TeamReport } from '@/lib/stats/report';

const NOTE = 'm-0 p-2.5 text-[12px] text-[var(--lf-muted)]';
const num = (value: number | string) => <span className="tabular-nums">{value}</span>;

/** Extra numbers of Menedżer Plus. Null = the player does not have it. */
export function TeamReportPanel({ report }: { report: TeamReport | null }) {
  if (!report) {
    return (
      <Panel title="Raport drużyny" flush>
        <p className={NOTE}>
          Podział na dom i wyjazd, forma i udział zawodników w golach. Daje go{' '}
          <Link href="/shop" className="text-[var(--lf-gold)] underline">
            Menedżer Plus
          </Link>
          .
        </p>
      </Panel>
    );
  }
  return (
    <>
      <Panel title="Raport drużyny" flush>
        <Table<ReportLine>
          rowKey={(r) => r.label}
          rows={[...report.lines]}
          columns={[
            { key: 'label', header: 'Mecze', render: (r) => r.label },
            { key: 'played', header: 'M', align: 'right', render: (r) => num(r.played) },
            {
              key: 'wdl',
              header: 'W-R-P',
              align: 'right',
              render: (r) => num(`${r.won}-${r.drawn}-${r.lost}`),
            },
            {
              key: 'goals',
              header: 'Gole',
              align: 'right',
              render: (r) => num(`${r.scored}:${r.conceded}`),
            },
            {
              key: 'clean',
              header: 'Bez straty',
              align: 'right',
              render: (r) => num(r.cleanSheets),
            },
            { key: 'blank', header: 'Bez gola', align: 'right', render: (r) => num(r.blanks) },
            { key: 'avg', header: 'Pkt/mecz', align: 'right', render: (r) => num(r.perMatch) },
          ]}
        />
        <p className={NOTE}>
          Forma: {report.form || 'brak meczów'}
          {report.bestWin ? ` · Najwyższa wygrana: ${report.bestWin}` : ''}
          {report.worstLoss ? ` · Najwyższa porażka: ${report.worstLoss}` : ''}
        </p>
      </Panel>
      <Panel title="Udział w golach" flush>
        {report.shares.length === 0 ? (
          <p className={NOTE}>Pojawi się po pierwszym golu w sezonie.</p>
        ) : (
          <Table<TeamReport['shares'][number]>
            rowKey={(r) => r.playerId}
            rows={[...report.shares]}
            columns={[
              { key: 'name', header: 'Zawodnik', render: (r) => r.name },
              {
                key: 'share',
                header: 'Udział',
                align: 'right',
                render: (r) => num(`${r.percent}%`),
              },
              {
                key: 'avg',
                header: 'Gole i asysty na mecz',
                align: 'right',
                render: (r) => num(r.perMatch),
              },
            ]}
          />
        )}
      </Panel>
    </>
  );
}
