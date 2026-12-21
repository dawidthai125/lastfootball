import { api, useAction, useLoad } from '@/lib/game';
import type { HiddenClubs } from '@/lib/types';
import { Body, Button, Card, Failure, Loading, Notice, Page } from '@/ui/kit';

export default function HiddenClubsScreen() {
  const { data, error, reload } = useLoad<HiddenClubs>('/hidden-clubs');
  const { busy, error: showError, run } = useAction();
  if (!data) return error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />;
  return (
    <Page>
      <Body>
        Tu są kluby graczy, które ukrywasz. W aplikacji zamiast ich nazw widzisz „Ukryty klub”. Klub
        ukryjesz w meczu z nim.
      </Body>
      <Notice text={showError ?? error} />
      {data.clubs.length === 0 ? <Body tone="muted">Nie ukrywasz żadnego klubu.</Body> : null}
      {data.clubs.map((club) => (
        <Card key={club.id} title={club.name}>
          <Button
            kind="secondary"
            label="Pokaż klub"
            busy={busy}
            onPress={() =>
              void run(async () => {
                await api.del(`/hidden-clubs/${club.id}`);
                await reload();
              })
            }
          />
        </Card>
      ))}
    </Page>
  );
}
