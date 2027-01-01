import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { View } from 'react-native';

import { money } from '@/lib/format';
import { useClub, useGame, useLoad } from '@/lib/game';
import { openPanel } from '@/lib/open-panel';
import type { Matches } from '@/lib/types';
import { useShop } from '@/shop/context';
import { Body, Button, Card, Crest, Fact, Heading, Notice, Page } from '@/ui/kit';
import { MatchSides, RivalButton } from '@/ui/match-card';
import { color, TAB_EDGES } from '@/ui/theme';

export default function ClubScreen() {
  const club = useClub();
  const { me, refresh } = useGame();
  const { shop } = useShop();
  const { data, error, loading, reload } = useLoad<Matches>('/matches');
  if (!club || !me) return null;
  const next = data?.matches.find((m) => m.id === data.nextMatchId);
  const supporter = shop?.products.some((p) => p.id === 'supporter_badge' && p.owned) === true;

  return (
    <Page
      edges={TAB_EDGES}
      onRefresh={() => {
        void refresh();
        void reload();
      }}
      refreshing={loading && data !== null}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <Crest id={club.crestTemplateId} drawn={club.crestSvg} size={72} />
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Heading style={{ flexShrink: 1 }}>{club.name}</Heading>
            {supporter ? (
              <Ionicons
                name="ribbon"
                size={22}
                color={color.gold}
                accessibilityLabel="Odznaka kibica"
              />
            ) : null}
          </View>
          <Body tone="muted">
            {club.leagueLabel} · sezon {club.seasonNumber}
          </Body>
        </View>
      </View>
      {me.matchesBlocked ? (
        <Notice
          tone="warn"
          text="Potwierdź adres e-mail, żeby grać dalej. Link wyślesz ponownie na stronie w ustawieniach."
        />
      ) : null}
      <Notice text={error} />
      {next ? (
        <>
          <Heading style={{ fontSize: 18 }}>Następny mecz</Heading>
          <MatchSides match={next} club={club} />
          <RivalButton match={next} />
          {data?.nextMatchBlock ? <Notice tone="warn" text={data.nextMatchBlock} /> : null}
          <Button
            label="Przejdź do meczu"
            onPress={() => router.push({ pathname: '/match/[id]', params: { id: next.id } })}
          />
        </>
      ) : data ? (
        <Card title="Następny mecz">
          <Body>
            {club.seasonPhase === 'offseason'
              ? 'Sezon skończony. Podsumuj go i zacznij następny.'
              : 'Teraz nie ma meczu do rozegrania.'}
          </Body>
          <Button label="Decyzje i nowy sezon" onPress={() => openPanel('season')} />
        </Card>
      ) : null}
      <Card title="Finanse">
        <Fact label="Kasa klubu" value={money(club.cashBalance)} />
      </Card>
      <Button kind="secondary" label="Taktyka" onPress={() => router.push('/tactics')} />
      <Button kind="secondary" label="Trening" onPress={() => router.push('/training')} />
      <Button kind="secondary" label="Transfery" onPress={() => openPanel('transfers')} />
      {next ? (
        <Button kind="secondary" label="Decyzje do podjęcia" onPress={() => openPanel('season')} />
      ) : null}
    </Page>
  );
}
