import { FlatList } from 'react-native';

import { useClub, useLoad } from '@/lib/game';
import type { Matches } from '@/lib/types';
import { Body, Failure, Loading, Notice } from '@/ui/kit';
import { MatchRow } from '@/ui/match-card';

export default function MatchesScreen() {
  const club = useClub();
  const { data, error, loading, reload } = useLoad<Matches>('/matches');
  if (!club) return null;
  if (!data) return error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />;
  return (
    <FlatList
      data={data.matches}
      keyExtractor={(match) => match.id}
      contentContainerStyle={{ padding: 16, gap: 8 }}
      refreshing={loading}
      onRefresh={() => void reload()}
      ListHeaderComponent={<Notice text={error} />}
      ListEmptyComponent={<Body>Terminarz jest pusty.</Body>}
      renderItem={({ item }) => (
        <MatchRow match={item} club={club} next={item.id === data.nextMatchId} />
      )}
    />
  );
}
