import { Stack, useLocalSearchParams } from 'expo-router';

import { useGame, useLoad } from '@/lib/game';
import type { Panel } from '@/lib/types';
import { Body, Failure, Loading, Notice, Page } from '@/ui/kit';
import { Sections, usePanelActions } from '@/ui/panel-sections';

/** One page for every screen that the server describes. */
export default function PanelScreen() {
  const { name, id } = useLocalSearchParams<{ name: string; id?: string }>();
  const path = `/panels/${encodeURIComponent(name)}${id ? `?id=${encodeURIComponent(id)}` : ''}`;
  const { data, error, loading, reload } = useLoad<Panel>(path);
  const { refresh } = useGame();
  const { doing, reply } = usePanelActions(() => Promise.all([reload(), refresh()]));

  if (!data) {
    return (
      <>
        <Stack.Screen options={{ title: '' }} />
        {error ? <Failure text={error} onRetry={() => void reload()} /> : <Loading />}
      </>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: data.title }} />
      <Page onRefresh={() => void reload()} refreshing={loading && !doing.busy} footer={reply}>
        <Notice text={error} />
        {data.note ? <Body tone="muted">{data.note}</Body> : null}
        <Sections sections={data.sections} doing={doing} />
      </Page>
    </>
  );
}
