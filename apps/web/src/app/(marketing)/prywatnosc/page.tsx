import type { Metadata } from 'next';
import Link from 'next/link';

import { ContactLink, LegalPage, LegalSection, OperatorLine } from '@/components/legal/LegalPage';
import { LEGAL } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Polityka prywatności',
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Polityka prywatności">
      <LegalSection title="1. Administrator danych">
        <p>
          <OperatorLine />. Kontakt w sprawach danych: <ContactLink />.
        </p>
      </LegalSection>
      <LegalSection title="2. Jakie dane, po co i jak długo">
        <ul>
          <li>
            <strong>Konto:</strong> adres e-mail, zaszyfrowane hasło, data potwierdzenia adresu. Do
            założenia konta i logowania (umowa, art. 6 ust. 1 lit. b RODO). Do usunięcia konta.
          </li>
          <li>
            <strong>Logowanie przez Apple lub Google</strong> (tylko gdy je wybierzesz): numer
            Twojego konta u tego dostawcy i adres e-mail od niego, w Apple także adres ukryty.
            Dostajemy to od Apple lub Google. Imienia, zdjęcia ani kontaktów nie pobieramy. Od Apple
            trzymamy też klucz potrzebny, żeby odłączyć konto przy usunięciu. Do logowania (umowa,
            lit. b). Do usunięcia konta.
          </li>
          <li>
            <strong>Gra:</strong> klub i przebieg gry. Do działania gry (umowa, lit. b). Do
            usunięcia konta.
          </li>
          <li>
            <strong>Zakupy w aplikacji:</strong> sklep, produkt, numer transakcji, data i stan
            zakupu (np. zwrot). Do przyznania dodatku, przywrócenia go i obsługi zwrotu (umowa, lit.
            b). Nie dostajemy numeru karty. Po usunięciu konta zostaje sam wpis o transakcji, bez
            powiązania z kontem, żeby rozpoznać zwrot i nie przyznać jednego zakupu dwa razy
            (uzasadniony interes, lit. f), dopóki sklep pozwala ten zakup przywrócić.
          </li>
          <li>
            <strong>Dni gry:</strong> dni, w których konto grało. Do zliczania powrotów graczy
            (uzasadniony interes: rozwój gry, lit. f). Do usunięcia konta.
          </li>
          <li>
            <strong>Rejestracja, logowanie, reset hasła i zmiana adresu:</strong> skrót adresu IP, a
            przy logowaniu, resecie i zmianie adresu także skrót adresu e-mail, trzymane do około 2
            dni, oraz przy rejestracji sprawdzenie przeglądarki i adresu IP przez Cloudflare
            Turnstile. Do ochrony przed botami, masowymi rejestracjami i zgadywaniem haseł
            (uzasadniony interes: bezpieczeństwo, lit. f).
          </li>
          <li>
            <strong>Powiadomienia e-mail:</strong> Twój wybór i historia wysyłek. Tylko po włączeniu
            (zgoda, lit. a). Wybór do usunięcia konta, historia 30 dni. Wyłączysz je w Ustawieniach
            lub linkiem w liście.
          </li>
          <li>
            <strong>Listy do nas:</strong> treść i adres nadawcy. Do odpowiedzi i reklamacji
            (uzasadniony interes, lit. f, albo obowiązek prawny, lit. c). Do {LEGAL.lettersMonths}{' '}
            miesięcy od zakończenia sprawy.
          </li>
          <li>
            <strong>Zgłoszenia i blokady:</strong> który klub kogo zgłosił i dlaczego, powód blokady
            lub zmiany nazwy. Do porządku w grze (uzasadniony interes, lit. f). Zgłoszenia i
            dziennik działań do roku od zamknięcia, blokada do jej zdjęcia lub usunięcia konta.
          </li>
          <li>
            <strong>Zmiana adresu:</strong> nowy e-mail czekający na potwierdzenie, około doby
            (umowa, lit. b).
          </li>
          <li>
            <strong>Dzienniki techniczne:</strong> m.in. adres IP i czas zapytania w dziennikach
            dostawców serwerów. Do bezpieczeństwa i naprawy błędów (uzasadniony interes, lit. f).
            Przez czas ustawiony u dostawcy.
          </li>
        </ul>
        <p>
          Podanie e-maila i hasła albo wybór Apple lub Google jest dobrowolne, ale bez tego nie
          założysz konta.
        </p>
      </LegalSection>
      <LegalSection title="3. Komu powierzamy dane">
        <p>Danych nie sprzedajemy. Korzystamy z tych dostawców:</p>
        <ul>
          <li>
            Contabo (Niemcy): serwer, na którym działa gra, baza danych i logowanie, serwery w
            Niemczech.
          </li>
          <li>Resend: wysyłka e-maili i odbiór listów do nas, region w Irlandii.</li>
          <li>
            Cloudflare: ochrona formularza rejestracji (Turnstile). Część danych Cloudflare
            przetwarza jako osobny administrator, żeby ulepszać wykrywanie botów.
          </li>
          <li>
            Cloudflare: także przechowywanie kopii zapasowych bazy poza naszym serwerem, w regionie
            Europa Zachodnia. Kopie wysyłane od 15 grudnia 2026 szyfrujemy przed wysłaniem.
          </li>
          <li>
            Apple i Google, gdy przez nie wchodzisz do gry: potwierdzają nam, kim jesteś, i wiedzą,
            że logujesz się do Last Football. Hasła do ich konta nie widzimy.
          </li>
          <li>
            Apple i Google, gdy masz aplikację: dostarczają ją, przyjmują płatności i zwroty. Przy
            zakupie przekazujemy im techniczny numer Twojego konta w grze, a potem sprawdzamy u nich
            numer transakcji. Dane w swoich sklepach przetwarzają jako osobni administratorzy,
            według własnych polityk prywatności.
          </li>
          <li>Dostawca skrzynki pocztowej, na którą trafiają listy do nas.</li>
        </ul>
        <p>
          Bazę i serwery gry wybraliśmy w Unii Europejskiej. Resend, Cloudflare, Apple i Google to
          jednak firmy z USA, więc dane mogą być tam przekazywane lub dostępne. Podstawą są
          standardowe klauzule umowne Komisji Europejskiej, a w przypadku dostawców certyfikowanych
          także Ramy ochrony danych UE–USA. Kopię zabezpieczeń dostaniesz, pisząc na <ContactLink />
          .
        </p>
      </LegalSection>
      <LegalSection title="4. Co widzą inni gracze">
        <p>
          Nazwę klubu, herb, datę założenia klubu, ligę, skład, wyniki, trofea, miejsce w rankingu
          graczy, zawodników na liście transferowej oraz Twoje kwoty w licytacjach. Ofertę za
          zawodnika widzi tylko klub, do którego ją wysyłasz. Nie widzą Twojego e-maila. Nie wpisuj
          danych osobowych w nazwie klubu.
        </p>
      </LegalSection>
      <LegalSection title="5. Ciasteczka i pamięć urządzenia">
        <ul>
          <li>logowanie: niezbędne do gry,</li>
          <li>
            wejście lub potwierdzenie przez Apple albo Google: niezbędne, do 20 minut, tylko gdy je
            wybierzesz,
          </li>
          <li>kod zaproszenia z linku od znajomego: do 30 dni,</li>
          <li>
            pamięć przeglądarki: zapis kreatora klubu, zamknięte okienka i ostatni dzień gry na
            urządzeniu,
          </li>
          <li>
            aplikacja na telefonie: dane logowania w zabezpieczonej pamięci telefonu, do
            wylogowania,
          </li>
          <li>Cloudflare Turnstile: tylko to, co potrzebne do sprawdzenia przy rejestracji.</li>
        </ul>
        <p>Nie mamy reklam ani zewnętrznej analityki.</p>
      </LegalSection>
      <LegalSection title="6. Twoje prawa">
        <p>
          Możesz poprosić o dostęp do danych, kopię, poprawienie, usunięcie, ograniczenie i
          przeniesienie. Możesz wnieść sprzeciw wobec danych z uzasadnionego interesu i w każdej
          chwili cofnąć zgodę na powiadomienia. Napisz na <ContactLink />. Odpowiadamy w ciągu
          miesiąca. Możesz złożyć skargę do Prezesa Urzędu Ochrony Danych Osobowych (uodo.gov.pl).
        </p>
      </LegalSection>
      <LegalSection title="7. Usunięcie konta">
        <p>
          Konto usuniesz w Ustawieniach gry na stronie albo w aplikacji, krok po kroku:{' '}
          <Link href="/usuniecie-konta">jak usunąć konto</Link>. Od razu znikają konto, klub,
          zawodnicy, wyniki i powiadomienia. W tabelach innych graczy zostaje „Klub usunięty”.
          Codzienne kopie zapasowe bazy kasujemy później: na naszym serwerze po około 14 dniach, a w
          Cloudflare po około 30 dniach. Osobno trzymamy na naszym serwerze jednorazową kopię bazy z
          7 grudnia 2026, zrobioną przy przenosinach gry. Nie kasuje się ona razem z codziennymi
          kopiami: usuniemy ją 7 stycznia 2027.
        </p>
      </LegalSection>
      <LegalSection title="8. Decyzje automatyczne">
        <p>
          Nie podejmujemy wobec Ciebie automatycznych decyzji, które wywołują skutki prawne, i nie
          profilujemy Cię w celach reklamowych.
        </p>
      </LegalSection>
      <LegalSection title="9. Zmiany">
        <p>
          O istotnej zmianie uprzedzimy na stronie i e-mailem. Polityka obowiązuje od{' '}
          {LEGAL.privacySince}. Do tego dnia obowiązuje wersja z {LEGAL.previousPrivacySince}, bez
          zakupów w aplikacji. Opis logowania przez Apple i Google obowiązuje od{' '}
          {LEGAL.socialSignInSince}, odkąd można z niego korzystać.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
