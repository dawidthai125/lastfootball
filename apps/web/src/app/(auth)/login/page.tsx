import type { Metadata } from 'next';

import { AuthStage } from '@/components/auth/AuthStage';
import { LoginForm } from '@/components/auth/LoginForm';
import { SocialButtons } from '@/components/auth/SocialButtons';
import { env } from '@/config/env';
import { safeNextPath } from '@/lib/auth/safe-next';
import { readyProviders } from '@/lib/auth/social/providers';
import { socialErrorText } from '@/lib/auth/social/types';

export const metadata: Metadata = {
  title: 'Zaloguj się',
  robots: { index: false, follow: false },
};

type LoginPageProps = {
  searchParams: Promise<{ next?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = safeNextPath(params.next) ?? undefined;

  let bannerError: string | null = null;
  if (params.error === 'supabase_unconfigured' || !env.isSupabaseConfigured) {
    bannerError = 'Auth wymaga skonfigurowanego Supabase (env).';
  } else if (params.error === 'auth_callback') {
    bannerError = 'Nie udało się potwierdzić sesji. Zaloguj się ponownie.';
  } else {
    bannerError = socialErrorText(params.error);
  }

  return (
    <AuthStage
      tone="login"
      eyebrow="Powrót do klubu"
      title="Zaloguj się"
      lead="Wejdź do swojego świata menedżerskiego. Gabinet, tunel i mecz czekają."
    >
      <SocialButtons providers={readyProviders()} next={nextPath} />
      <LoginForm nextPath={nextPath} bannerError={bannerError} />
    </AuthStage>
  );
}
