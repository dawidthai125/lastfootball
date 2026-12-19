import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { OUTCOME_LABEL, outcomeOf, scoreText, sides, type Outcome } from '@/lib/format';
import type { Club, Match } from '@/lib/types';

import { Body, Card } from './kit';
import { color, font, space, TOUCH } from './theme';

const TINT: Readonly<Record<Outcome, string>> = {
  win: color.ok,
  draw: color.warn,
  loss: color.danger,
};

export function outcomeText(match: Match): { label: string; tint: string } | null {
  if (match.homeScore === null || match.awayScore === null) return null;
  const outcome = outcomeOf(match.homeScore, match.awayScore, match.isHome);
  return { label: OUTCOME_LABEL[outcome], tint: TINT[outcome] };
}

export function MatchSides({ match, club }: { match: Match; club: Club }) {
  const [home, away] = sides(match, club);
  return (
    <Card>
      <Body small tone="muted" style={styles.center}>
        {match.competitionLabel}
      </Body>
      <View style={styles.sides}>
        <Body bold tone="text" style={styles.side}>
          {home}
        </Body>
        <Text style={styles.score}>{scoreText(match) ?? '–'}</Text>
        <Body bold tone="text" style={styles.side}>
          {away}
        </Body>
      </View>
      <Body small tone="muted" style={styles.center}>
        {match.isHome ? 'U siebie' : 'Na wyjeździe'} · {match.stadium}
      </Body>
    </Card>
  );
}

export function MatchRow({ match, club, next }: { match: Match; club: Club; next: boolean }) {
  const [home, away] = sides(match, club);
  const score = scoreText(match);
  const outcome = outcomeText(match);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${match.competitionLabel}. ${home} – ${away}. ${score ? `${score}, ${outcome?.label}` : next ? 'Następny mecz' : 'Do rozegrania'}`}
      onPress={() => router.push({ pathname: '/match/[id]', params: { id: match.id } })}
      style={({ pressed }) => [styles.row, next && styles.next, pressed && { opacity: 0.6 }]}
    >
      <View style={{ flex: 1 }}>
        <Body small tone={next ? 'gold' : 'muted'}>
          {next ? 'Następny · ' : ''}
          {match.competitionLabel}
        </Body>
        <Body tone="text">
          {home} – {away}
        </Body>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[styles.rowScore, { color: outcome?.tint ?? color.muted }]}>
          {score ?? '›'}
        </Text>
        {outcome ? (
          <Body small style={{ color: outcome.tint }}>
            {outcome.label}
          </Body>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  sides: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  side: { flex: 1, textAlign: 'center' },
  score: { color: color.gold, fontFamily: font.heading, fontSize: 32 },
  row: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: 10,
    padding: space.md,
    backgroundColor: color.panel,
  },
  next: { borderColor: color.gold },
  rowScore: { fontFamily: font.heading, fontSize: 18 },
});
