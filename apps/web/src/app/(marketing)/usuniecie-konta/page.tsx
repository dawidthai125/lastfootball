import type { Metadata } from 'next';
import Link from 'next/link';

import { ContactLink, LegalPage, LegalSection, OperatorLine } from '@/components/legal/LegalPage';

export const metadata: Metadata = {
  title: 'Jak usunąć konto',
  robots: { index: false, follow: false },
};

/** Google Play links here from the store page, so it must open without signing in. */
export default function DeleteAccountHelpPage() {
  return (
    <LegalPage title="Jak usunąć konto Last Football">
      <LegalSection title="W aplikacji na telefonie">
        <ol>
          <li>Otwórz „Więcej”, potem „Konto”.</li>
          <li>Naciśnij „Chcę usunąć konto”.</li>
          <li>Wpisz hasło i słowo USUŃ, potem naciśnij „Usuń konto na zawsze”.</li>
        </ol>
        <p>Wchodzisz przez Apple lub Google? Zamiast hasła wybierz „Potwierdź przez…”.</p>
      </LegalSection>
      <LegalSection title="Na stronie">
        <ol>
          <li>
            <Link href="/login">Zaloguj się</Link> i otwórz Ustawienia.
          </li>
          <li>W części „Usuń konto” wpisz hasło i słowo USUŃ, potem potwierdź.</li>
        </ol>
        <p>Wchodzisz przez Apple lub Google? Zamiast hasła wybierz „Potwierdź przez…”.</p>
      </LegalSection>
      <LegalSection title="Nie możesz się zalogować">
        <p>
          Napisz na <ContactLink /> z adresu e-mail swojego konta. Odpowiadamy w ciągu miesiąca.
        </p>
      </LegalSection>
      <LegalSection title="Co znika od razu">
        <p>
          Adres e-mail i hasło, klub, zawodnicy, wyniki, powiadomienia i dodatki. Tego nie da się
          cofnąć.
        </p>
      </LegalSection>
      <LegalSection title="Co zostaje i jak długo">
        <ul>
          <li>W tabelach innych graczy: napis „Klub usunięty”.</li>
          <li>Kopie zapasowe bazy: do około 30 dni.</li>
          <li>
            Wpis o zakupie (sklep, produkt, numer i data transakcji), bez powiązania z kontem:
            dopóki sklep pozwala ten zakup przywrócić.
          </li>
          <li>Listy do nas i zgłoszenia: tak długo, jak podajemy w polityce prywatności.</li>
        </ul>
        <p>
          Usunięcie konta nie zwraca pieniędzy za zakupy. Szczegóły:{' '}
          <Link href="/prywatnosc">polityka prywatności</Link>,{' '}
          <Link href="/regulamin">regulamin</Link>.
        </p>
      </LegalSection>
      <LegalSection title="Kto prowadzi grę">
        <p>
          <OperatorLine />.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
