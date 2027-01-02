import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { ClubCrest } from '@/components/assets/ClubCrest';
import { SignOutForm } from '@/components/auth/SignOutForm';
import { LandingCta } from '@/components/landing/LandingCta';
import { SkipFirstMatch } from '@/components/onboarding/SkipFirstMatch';
import { isFirstMatchCompleted } from '@/lib/club/types';
import { getManagerClub } from '@/lib/club/get-manager-club';
import { FIRST_MATCH_BOT, FIRST_MATCH_PATHS } from '@/lib/first-match/constants';
import { resolveLeagueTierLabel } from '@/lib/league/league-tier';
import { UI_COPY } from '@/lib/ui/copy';

import '@/components/onboarding/first-match-flow.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pierwszy mecz',
  robots: { index: false, follow: false },
};

/** First Match Intro — one tap to the match, the line-up is optional (no Hub yet). */
export default async function FirstMatchIntroPage() {
  const club = await getManagerClub();
  if (!club) redirect('/welcome');
  if (isFirstMatchCompleted(club)) redirect('/hub');

  return (
    <div className="lf-fm">
      <p className="lf-landing__eyebrow">Dzień 1 · Pierwszy mecz</p>
      <div className="lf-fm__crest">
        <ClubCrest
          shortName={club.shortName}
          clubName={club.name}
          crestTemplateId={club.crestTemplateId}
          secondaryColor={club.secondaryColor}
          accentColor={club.primaryColor}
          size="xl"
        />
      </div>
      <h1 className="lf-landing__title">{club.name}</h1>
      <p className="lf-fm__lead">
        Twój klub jest gotowy. Przed tobą mecz inauguracyjny przeciwko{' '}
        <strong>{FIRST_MATCH_BOT.name}</strong> — {resolveLeagueTierLabel(club.leagueTier)}.
      </p>
      <p className="lf-fm__sub">Skład i taktyka są gotowe. Wystarczy wyjść na boisko.</p>
      <div className="lf-landing__cta-row">
        <LandingCta href={FIRST_MATCH_PATHS.live} variant="primary">
          {UI_COPY.playFirstMatch}
        </LandingCta>
      </div>
      <p className="lf-fm__footnote">
        Hub odblokuje się po zakończeniu meczu.{' '}
        <Link href={FIRST_MATCH_PATHS.prematch}>Najpierw zobacz skład →</Link>
      </p>
      <SkipFirstMatch />
      <SignOutForm>
        <button type="submit" className="lf-fm__skip">
          Wyloguj
        </button>
      </SignOutForm>
    </div>
  );
}
