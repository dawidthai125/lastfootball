import { PROVIDER_NAME, type SocialProvider } from '@/lib/auth/social/types';

function Logo({ provider }: { provider: SocialProvider }) {
  if (provider === 'apple') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden focusable="false">
        <path
          fill="currentColor"
          d="M17.05 12.54c-.03-2.85 2.33-4.22 2.43-4.29-1.32-1.94-3.38-2.2-4.12-2.23-1.75-.18-3.42 1.03-4.31 1.03-.89 0-2.26-1.01-3.72-.98-1.91.03-3.67 1.11-4.66 2.82-1.99 3.45-.51 8.55 1.43 11.35.95 1.37 2.08 2.91 3.56 2.85 1.43-.06 1.97-.92 3.7-.92 1.72 0 2.21.92 3.72.89 1.54-.03 2.51-1.4 3.45-2.77 1.09-1.59 1.54-3.13 1.56-3.21-.03-.02-3-1.15-3.04-4.54zM14.21 4.17c.79-.95 1.32-2.28 1.17-3.6-1.13.05-2.5.76-3.32 1.71-.73.84-1.37 2.19-1.2 3.48 1.27.1 2.56-.64 3.35-1.59z"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden focusable="false">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

type SocialButtonsProps = {
  readonly providers: readonly SocialProvider[];
  readonly next?: string;
  /** `delete`: a fresh confirmation before the account goes. */
  readonly purpose?: 'login' | 'delete';
  readonly label?: string;
};

/** Plain links: a full page load, never a prefetch, and no form that leaves the site. */
export function SocialButtons({
  providers,
  next,
  purpose = 'login',
  label = 'Kontynuuj przez',
}: SocialButtonsProps) {
  if (providers.length === 0) return null;
  const query = new URLSearchParams();
  if (purpose === 'delete') query.set('po', 'usuniecie');
  if (next) query.set('next', next);
  const suffix = query.size > 0 ? `?${query}` : '';
  return (
    <div className="lf-social">
      {providers.map((provider) => (
        <a
          key={provider}
          className={`lf-social__button lf-social__button--${provider}`}
          href={`/auth/oauth/${provider}/start${suffix}`}
          rel="nofollow"
        >
          <Logo provider={provider} />
          {label} {PROVIDER_NAME[provider]}
        </a>
      ))}
      {purpose === 'login' ? <p className="lf-social__or">albo e-mailem</p> : null}
    </div>
  );
}
