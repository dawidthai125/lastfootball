import { Redirect } from 'expo-router';

import { useGame } from '@/lib/game';

const HOME = { create_club: '/create-club', first_match: '/first-match', ready: '/club' } as const;

/** The start address has no screen of its own: it goes to the step this account is at. */
export default function Index() {
  const { status, me } = useGame();
  return <Redirect href={status === 'signed_in' && me ? HOME[me.step] : '/login'} />;
}
