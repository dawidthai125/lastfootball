import { cookies } from 'next/headers';

import { DeleteAccountForm } from '@/components/account/DeleteAccountForm';
import { linkedProviders } from '@/lib/auth/social/accounts';
import { DELETE_ANCHOR, DELETE_COOKIE } from '@/lib/auth/social/finish';
import { providerReady } from '@/lib/auth/social/providers';
import { socialErrorText } from '@/lib/auth/social/types';

type DeleteAccountSlotProps = {
  readonly userId: string;
  readonly clubName: string | null;
  readonly path: '/settings' | '/welcome';
  readonly error: string | undefined;
};

export async function DeleteAccountSlot({ userId, clubName, path, error }: DeleteAccountSlotProps) {
  const [linked, jar] = await Promise.all([linkedProviders(userId), cookies()]);
  return (
    <div id={DELETE_ANCHOR}>
      <DeleteAccountForm
        clubName={clubName}
        providers={linked.filter(providerReady)}
        confirmed={jar.has(DELETE_COOKIE)}
        providerError={socialErrorText(error)}
        path={path}
      />
    </div>
  );
}
