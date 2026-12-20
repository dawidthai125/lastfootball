import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useLoad } from '@/lib/game';
import type { Table } from '@/lib/types';
import { Body, Failure, Heading, Loading, Notice, Page } from '@/ui/kit';
import { color, columnWidth, font, space, TAB_EDGES } from '@/ui/theme';

export default function TableScreen() {
  const { fontScale } = useWindowDimensions();
  const short = { width: columnWidth(40, 18, fontScale) };
  const goals = { width: columnWidth(40, 27, fontScale) };
  const points = { width: columnWidth(40, 30, fontScale) };
  const { data, error, loading, reload } = useLoad<Table>('/table');
  if (!data) return error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />;
  return (
    <Page edges={TAB_EDGES} onRefresh={() => void reload()} refreshing={loading}>
      <View>
        <Heading>{data.leagueLabel}</Heading>
        <Body tone="muted">{data.seasonLabel}</Body>
      </View>
      <Notice text={error} />
      <View style={styles.table}>
        <View style={styles.row} importantForAccessibility="no-hide-descendants" aria-hidden>
          <Text style={[styles.cell, short, styles.head]}>#</Text>
          <Text style={[styles.name, styles.head]}>Klub</Text>
          <Text style={[styles.cell, short, styles.head]}>M</Text>
          <Text style={[styles.cell, goals, styles.head]}>RB</Text>
          <Text style={[styles.cell, points, styles.head]}>PKT</Text>
        </View>
        {data.rows.map((row) => {
          const mine = row.isMine ? { color: color.gold, fontFamily: font.bold } : null;
          const diff = row.goalDifference > 0 ? `+${row.goalDifference}` : `${row.goalDifference}`;
          return (
            <View
              key={`${row.position}-${row.name}`}
              accessible
              accessibilityLabel={`${row.position}. ${row.name}, mecze ${row.played}, bramki ${diff}, punkty ${row.points}`}
              style={[styles.row, row.isMine && styles.mine]}
            >
              <Text style={[styles.cell, short, mine]}>{row.position}</Text>
              <Text style={[styles.name, mine]}>{row.name}</Text>
              <Text style={[styles.cell, short, mine]}>{row.played}</Text>
              <Text style={[styles.cell, goals, mine]}>{diff}</Text>
              <Text style={[styles.cell, points, styles.points, mine]}>{row.points}</Text>
            </View>
          );
        })}
      </View>
      <Body small tone="muted">
        M – mecze, RB – różnica bramek, PKT – punkty
      </Body>
    </Page>
  );
}

const styles = StyleSheet.create({
  table: {
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 12,
    backgroundColor: color.panel,
    overflow: 'hidden',
  },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.sm,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: color.border,
  },
  mine: { backgroundColor: color.inset },
  head: { color: color.muted, fontFamily: font.bold },
  cell: {
    textAlign: 'center',
    color: color.secondary,
    fontFamily: font.body,
    fontSize: 15,
  },
  name: { flex: 1, color: color.text, fontFamily: font.body, fontSize: 15 },
  points: { color: color.text, fontFamily: font.bold },
});
