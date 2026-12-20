## Immersive Premium · 17.12.2026

Porównanie Chrome bez ruchu, te same kadry i szerokości od 320 do 2560 px. 9 z 10 par zrzutów identycznych. Przy 2560 × 1440 różniło się 225 pikseli z 3 686 400, maksymalnie o 2 na kanał. Wzorzec i strona główna bez nadpisanych ustawień korzystają z tej samej funkcji. Sprawdzono nawigację na pięciu kategoriach, w galerii, wizytówce i dokumencie projektu przy 320, 393 i 1366 px, w tym Escape i powrót fokusu. Naprawiono brak stylów w dokumencie projektu i fałszywy błąd po wskazaniu drugiego kadru jako początkowego.

qa-hero.mjs w check-local.mjs używa lokalnej bazy i syntetycznych zdjęć. Weryfikuje brak uprawnień, oba podglądy, zmianę kolejności, kadry, edycję, zapis, kolizję wersji, niezależność ustawień, dostęp do plików po przywróceniu wzoru i obsługę rotacji. Przeglądarka na komputerze nie zastępuje testu Safari na iPhonie.

> TEST V2 · 17.12.2026 · [Odbiór, testy, integracje i następne kroki](ODBIOR_V2.md). Publiczny podgląd bez Basic, noindex, panel i prywatne załączniki za logowaniem. Poniższe wpisy o wymaganym Basic i wcześniejszych wersjach mają charakter historyczny. Pozostałe ograniczenia bezpieczeństwa obowiązują.

# Rejestr prób

## 20.12.2026 · zdjęcia prac, szkice, inspiracje i Facebook
- `qa-v2-gallery-facebook.mjs`: opóźniona odpowiedź połączenia nie blokuje galerii, szkic i inspiracja nie pokazują przełącznika, zapis 2 zdjęć i jeden post, zapis bez wysyłki, błąd Meta bez utraty zdjęć oraz publikacja później w osobnym widoku. Symulowana Meta, prawdziwy lokalny zapis zdjęć, bez testowego posta na fanpage’u.
- `qa-v2-gallery-paths.mjs`: 2 zdjęcia w jednym szkicu, prywatny adres zdjęć i projektu, ręczna publikacja, dopisanie jednego zdjęcia bez zmiany okładki oraz 2 zdjęcia bez grupowania widoczne oddzielnie. Test lokalny w izolowanej bazie przy 390 px.
- Liczba wybranych zdjęć dotyczy bieżącej operacji. Po zapisie karta pokazuje łączną liczbę zdjęć realizacji, nie historię partii. Brak zmian schematu ani danych Cloudflare.

## 18.12.2026 · prostsze notatki do inspiracji
- Scenariusz Chrome 390 px w izolowanej bazie: brak selektora detali i indywidualnych pól dołączania w albumie, zachowanie notatki po ponownym otwarciu, automatyczne dołączenie notatki razem z inspiracją, dopisanie kolejnej inspiracji bez utraty treści formularza, ołówek dostępny z klawiatury, edycja i wyczyszczenie notatki, kosz odpina wyłącznie od formularza. Próbne wysłanie potwierdza tekst w zapisie i brak przesłania dawnej prywatnej notatki. Bez użycia rzeczywistych danych.

## 17.12.2026 · spójny widok pojedynczej realizacji
- Strony `/realizacje/:slug` dostały logo z powrotem do strony głównej, menu desktopowe i mobilne, przejście do treści oraz stopkę z danymi z publicznych ustawień. Wzorem jest galeria; porównania, zdjęcia, opisy i akcja zapytania pozostają w widoku projektu.
- Regresja w `qa-flow.mjs`: nagłówek, linki, stopka i brak przewijania w poziomie przy 320, 390, 430, 768 i 1366 px, zamykanie menu klawiszem Escape oraz przejście projektu do formularza z już dołączonym wyborem.

## 17.12.2026 · powrót z pustego wyszukiwania
- Punkt wyjścia: wyszukiwanie bez wyników nie miało własnej akcji powrotu do projektów.
- Przycisk „Wyczyść wyszukiwanie” pojawia się tylko po wyszukaniu bez wyników. Czyści frazę, zachowuje kategorię i przenosi fokus do pola. Pusta kategoria bez frazy nie pokazuje tego przycisku.
- Regresja w `qa-flow.mjs`: kliknięcie przy szerokości 390 px i Enter przy 1366 px, powrót kafelków w wybranej kategorii, przeniesienie fokusu i brak przewijania w poziomie. Test kontrolny przed zmianą nie znalazł przycisku.
- Próby z niezależnymi uczestnikami na razie odłożone na decyzję Kamila. Nie zalicza to punktu odbioru z uczestnikami.

Daty: 15–16 grudnia 2026. Wynik zawsze dotyczy konkretnego środowiska. Nie przenosi się go automatycznie na nowszy commit.

| Zakres | Środowisko | Rzeczywisty wynik |
| --- | --- | --- |
| Galeria, logowanie i sesje, opinie, formularz, usuwanie danych próbnych | Lokalna kopia Workera, potem chroniony Cloudflare | 8/8 w pakiecie stage-smoke na wcześniej sprawdzanej wersji. |
| Ustawienia: wartości domyślne, formaty, dostęp do pól, konflikt rewizji | Lokalna SQLite | 4/4. |
| Zapytania V2: rozmiary i format zdjęć, odczyt tylko w panelu, usuwanie załączników, warunek powiadomień | Lokalna SQLite i atrapowy klient dostawcy | 4/4. Realne dostarczenie powiadomienia niepotwierdzone. |
| Formularz prosty i projektowy, wymiary, zapis, pobranie załącznika i odmowa dla gościa | Chrome na działającym chronionym podglądzie | Obie ścieżki przeszły. Dane próbne usunięto. |
| Stopka oraz link Maps na podstronach, brak poziomego przewijania | Chrome na działającym podglądzie | Zweryfikowano wskazany link i 320/390/768/1280 px. |
| Zdjęcie pracowni: wgranie, automatyczny kadr, usunięcie | Lokalny Chrome z syntetycznym zdjęciem | Przeszło od kontrolki do publicznego widoku lokalnej kopii. Nie zmieniano prawdziwego zdjęcia na podglądzie w teście. |
| Meta: jeden post kontrolny z dwoma przykładowymi zdjęciami | Fanpage testowy | Jeden wcześniejszy post potwierdzony. Po ostatniej podmianie tokenu test odczytu zwrócił 409, rozbieżność Graph ID. Nic więcej nie opublikowano. |
| Facebook: kontrola docelowej strony, brak sekretu, ochrona zdjęć przykładowych, duplikaty | Testy z atrapą Meta | Przeszły; nie potwierdzają ważności obecnego tokenu. |
| Szkic i publikacja zgrupowanej realizacji, kolejność i okładka | Osobny moduł poza aktualnym programem, Node/SQLite i Chrome na syntetycznej bazie | 8 testów automatycznych i 1 scenariusz Chrome, 360/390/430/768/1366/1920 px. Nie oznacza wdrożenia ani regresji na rzeczywistej stronie. |

**Otwarte przed wydaniem:** test z czystego checkoutu po imporcie, zgodność lokalnego kodu i Cloudflare, aktualne testy regresji, rzeczywiste dostarczenie e-maila, ponowna kontrola Meta, akceptacja materiałów, działanie na docelowej domenie. Dotychczasowy podgląd nadal ma być chroniony i nieindeksowany.

## 16 grudnia 2026 · aktualna iteracja lokalna

Uruchomiono node check-local.mjs w Node 24.22.3. Ostatni przebieg zakończył się sukcesem. Serwery nasłuchiwały na 127.0.0.1. Testy tworzyły bazy SQLite w odrębnych katalogach .qa-*. Playwright uruchomił lokalny Chrome. Zablokowano zewnętrzne żądania stron w scenariuszu. Wykorzystano syntetyczne grafiki i adresy example.invalid.

| Próba | Wynik |
| --- | --- |
| studio.test.mjs | 10/10. 205 zgłoszeń ze wspólnym czasem, strony 100/100/5 i pobranie starszego po ID. Powtórzenie migracji, starsze dane, brak sekretów, telefon i pułapka spamowa, odmowa wysyłki do złego odbiorcy, awaria poczty, dostępność, kontrakty publikacji i AI, próba po błędzie, kopia SQLite. |
| stage-smoke.mjs | 8/8 przed i po. Ochrona panelu i prywatnych danych, brak indeksacji, sesja, dodawanie zdjęcia, opinie, stary inbox, usunięcie z widoku i wylogowanie. Po zmianach DELETE zdjęcia oznacza kosz. |
| settings-smoke.mjs | 4/4 przed i po. Walidacja, publiczne pola i konflikt rewizji. |
| facebook-publish-smoke.mjs i facebook-one-test-smoke.mjs | Oba przeszły przed i po. Atrapy Meta dla zgodności strony, błędów, partii, potwierdzenia, blokady duplikatów i niepewnego wyniku. |
| qa-local.mjs i qa-flow.mjs | Jeden zintegrowany scenariusz Chrome oraz lokalnego HTTP. Wczytanie trzech syntetycznych zdjęć, obrót podglądu, szkic, autoryzacja, zmiana okładki i kolejności, konflikt, publikacja, punkt, suwak, zoom, rozszerzenie okna, Escape, fokus, strzałki i Wstecz. |
| Klient i zapytania | Zachowanie kolekcji po odświeżeniu, link przez atrapę Web Share i otwarcie kolekcji, telefon bez e-maila, zgoda na notatki oraz druga próba bez zgody. Dodanie dwóch plików, usunięcie jednego, zapis, odmowa odczytu pliku gościowi, odczyt w panelu. Ponowienie po tym samym UUID daje jeden wpis. |
| Panel | Status, historia, prywatna notatka, pomiar, pobranie ICS i kontrola godziny końca, przejście z pulpitu do sprawy, wygasły termin, zapis szkicu z dwóch zdjęć, zmiana kolejności, tekst szablonowy, brak publikacji, raport 30 dni. |
| Pozostałe | Widoczność opinii i jej odnośnika, odrzucenie niebezpiecznego URL, wybór okładki i odrzucenie złej kategorii, kosz i przywrócenie, ręczne grupowanie starszych zdjęć z zachowaniem URL i dołączenie kolejnego. Wyświetlenie SVG obu QR, vCard, typ MIME manifestu, przekazanie wyboru do notatki po osobnym pokazie. |
| Odtworzenie | Odrębna próba po zestawie. Stary Worker z kopii źródłowej otworzył odtworzoną syntetyczną bazę sprzed migracji. Sprawdzono ID 71 i adres /images/legacy.jpg. To test metadanych, bez rzeczywistego BLOB i bez D1 w chmurze. |

### Widoki

360×800, 390×844, 430×932, 768×1024, 1366×768, 1920×1080. Przed zmianami 18 ujęć, po zmianach 42 ujęcia i wizytówka 360 px. Przejrzano zestawienia oraz wybrane pojedyncze zrzuty. Na każdym z siedmiu głównych widoków po zmianach test kontrolował szerokość dokumentu. Poprawiono ilustrację po błędzie sieci, dostęp do siedmiu zakładek i przepełnienie podglądu posta. Ostateczne zestawienia są poza publiczną stroną.






Nie wykonano testów na fizycznych telefonach, w Safari, z czytnikiem ekranu, aparatem i gestem palca, na realnym koncie, z dużym katalogiem ani na Cloudflare. Nie mierzono Core Web Vitals. Nie potwierdzono skanowania QR, importu ICS w urządzeniu, faktycznego dostarczenia e-maila, bezpiecznego usuwania wszystkich metadanych w API, działania w tle ani kosztów produkcji.

Zrzuty z testów są zachowane prywatnie poza repozytorium. Nowe ujęcia powstaną po uruchomieniu node check-local.mjs.

## Aktualizacja po synchronizacji · 16.12.2026

Rozwój odbywa się na develop. Źródłem aplikacji są worker.mjs, jego moduły, migracje SQL i stage-public. GitHub Pages na main i archiwum/github-pages-2025 pozostaje historyczny. Starsze wpisy opisują stan przed synchronizacją. W sprawach wersji i wdrożeń pierwszeństwo ma DEPLOYMENT_REPORT.md.

Przed wdrożeniem uruchom npm ci --ignore-scripts i node check-local.mjs. Testuj w izolacji. Dozwolonym celem testowym jest wyłącznie chroniony vikimeble-podglad-v2 ze swoją D1, Basic, osobną sesją admina i noindex. Bez publikacji, wiadomości i automatycznych migracji. Produkcja, domeny i zmiany w poprzednim podglądzie wymagają osobnej decyzji właściciela.

Na D1 v2 przeszły migracje, quick_check i odtworzenie Time Travel. Chrome ukończył scenariusz opisany w DEPLOYMENT_REPORT.md.

## 2.0 · 16 grudnia 2026

Przed zmianami npm ci --ignore-scripts i node check-local.mjs przeszły z 10 testami Node, 8 aplikacji, 4 ustawień, dwiema grupami atrap Facebooka oraz scenariuszem Chrome. Po zmianach wykonano ponowne przebiegi. Ostatni lokalny wynik to 12 testów Node, 8/8 aplikacji, 4/4 ustawień, oba zestawy Facebooka i E2E zakończone OK. GitHub Actions dla kodu 3bc7d35 wykonał ówczesne 11 testów Node i cały ówczesny zestaw, w tym Chromium. Dwa dodatkowe scenariusze po wdrożeniu dotyczą wyłącznie testów.

- Playwright z syntetycznymi obrazami i kontaktami. Sprawdzono stronę HTML opublikowanej realizacji, brak dostępu do szkicu, wyszukiwanie i brak wyników, interaktywną galerię, preferencje, załącznik, brak zgody na przekazanie notatki, CRM, zmianę statusu, pomiar, ICS, prezentację, notatkę, wizytówkę, opinię, szkic, raport, wygaśnięcie dostępności i ręczne sprawy po rozmowie.
- Identyczne ponowienie zapisu oraz ponowienie po odczytaniu potwierdzenia nie tworzą kolejnej fotografii. Sprawdzono odmienny ładunek z tym samym kluczem, nowy klucz z tymi samymi bajtami, starą rewizję, wykrycie telefonu, powiązanie dwóch spraw, wpis z rozmowy i prywatne przywrócenie zdjęcia do szkicu. Pełnego fizycznego zerwania łącza podczas zapisu nie odtwarzano.
- Lokalna biblioteka SQLite w pamięci, 5000 realizacji z jednym zdjęciem każda, bez BLOB. 4999 dostępnych rekordów na 209 stronach w 78 ms w jednym przebiegu, zero powtórek i brak szkicu w XML. Zmierzono sekwencyjne wywołania lokalne bez sieci. Sprawdzono kodowanie tekstu w HTML. Test syntetycznej konfiguracji publicznej nie łączył się z produkcją.
- Test eksportu w Chrome z 205 wpisami z każdej skrzynki i filtrem dał 410 dopasowań. Sprawdzono neutralizację początku formuły oraz brak treści rozmowy w CSV. Test AI używał atrapy odpowiedzi tekstowej. Nie weryfikowano rozpoznawania prawdziwych zdjęć ani jakości języka.
- Sprawdzono brak poziomego przewijania i wykonano lokalne zrzuty 360×800, 390×844, 430×932, 768×1024, 1366×768 oraz 1920×1080. 49 obrazów po zmianach w prywatnym katalogu QA-VIKIMEBLE-V2-ROZWOJ/po. Przejrzano zestawienia ekranu głównego, panelu, galerii, edytora, formularza, CRM i publikacji oraz mobilny pulpit. Na wąskim ekranie formularz i panel wymagają przewijania pionowego. Nie przeprowadzono audytu WCAG, testu VoiceOver ani testu instalacji na urządzeniu fizycznym.
- Próbna paczka Wrangler 84,89 KiB, gzip 24,99 KiB. Nowy WebP 1196 B wobec JPEG 4645 B w tej samej próbie. Pomiary nie obejmują LCP, INP ani CLS. Brak wyniku Lighthouse.
- Na V2 Chrome przeszedł scenariusz aplikacji z osobną sesją klienta. Odpowiedzi 503 kontroli połączenia Facebooka przy braku konfiguracji były oczekiwane. Przy wymuszonym nagłówku Basic rejestracja service workera zwróciła 401. Niezależny test Chrome z natywnymi poświadczeniami HTTP potwierdził aktywację, stronę „Brak połączenia”, zero wpisów Cache Storage, wylogowanie 200 i odmowę kolejnego odczytu 401. Brak aktywacji usług zewnętrznych.
- Lokalnie odtworzono eksport SQL w pamięci i wykonano migracje 013–015 dwukrotnie. Na V2 potwierdzono poprawność przed testem oraz po odtworzeniu pustej bazy po migracjach. Nie testowano odtwarzania produkcji.

## Audyt ergonomii · 17.12.2026

Pełny check-local.mjs po npm ci --ignore-scripts zakończony kodem 0. Dodano regresję daty i kategorii rozmowy oraz przejścia przez eksport. Oddzielny audyt lokalny Chrome na danych syntetycznych obejmuje 7 ścieżek klienta, 12 panelu, 14 rozmiarów i 19 skanów axe. Bez ustawionego telefonu ścieżka bezpośredniego połączenia pozostaje zależna od konfiguracji. Dwa ostrzeżenia target-size po otwarciu długiej sprawy wymagają kontroli w orientacji poziomej. Brak odbioru na urządzeniach fizycznych. Bez rzeczywistych wysyłek.

## Pulpit mobilny i publiczny tryb podglądu · 17.12.2026

Lokalne `node check-local.mjs`: 13 testów Node, 8/8 aplikacji, 4/4 ustawień, oba zestawy atrap integracji i scenariusze przeglądarkowe zakończone poprawnie. Chrome na 360 px: dotknięcie obszaru wiersza prowadzi do sprawy, skrót dostępności ustawia fokus w polu, przewodnik wyróżnia właściwy element we wszystkich siedmiu kartach, bez przewijania poziomego. Tryb bez Basic sprawdzono w testach Workera z syntetycznym środowiskiem. Domyślnie strona pozostaje za Basic. Z jawnym przełącznikiem strona i logowanie są dostępne, `noindex` zachowany, pliki panelu żądają logowania, a API panelu w tym prywatne załączniki odmawia dostępu gościowi. Bez testu na fizycznym telefonie i bez faktycznych wysyłek.

## Bezpośredni plan pomiarów i skróty kart · 17.12.2026

Scenariusz Chrome podaje sześć syntetycznych pomiarów dla tego samego dnia: wszystkie istnieją od razu, wraz z godziną, czasem trwania i dostępnymi danymi miejsca i notatki. Stare wyciszenie w przeglądarce nie wpływa na widok. Osobno sprawdzono kalendarz tygodniowy i kliknięcie wiersza prowadzące do sprawy, skróty w Realizacjach, podsumowania Statystyk i działanie przewodnika. Wysyłki i płatne integracje pozostały atrapami. Nie wykonano testu na fizycznym telefonie.

## Galeria i kalendarz · 17.12.2026

Po npm ci --ignore-scripts pełny node check-local.mjs zwrócił 0. Zestawy 13, 8 i 4 prób oraz testy przeglądarkowe, atrapy integracji, CSV i przewodnik przeszły. Nowa regresja obejmuje rozwijanie listy, fokus miniatur, zdjęcie bez projektu i przygotowanie pomiaru bez zapisu.

Lokalny eksperyment w Chrome na 250 syntetycznych projektach w jednej kategorii. Mediana czasu pięciu kolejnych zmian wyszukiwania z wymuszeniem obliczenia układu spadła ze 140 do 24 ms w pięciu próbach na wersję. Początkowa liczba kafelków spadła z 250 do 12. Sprawdzono dotarcie do ostatniego projektu przez kolejne partie i link. Klient nadal pobiera pełne metadane. Test nie mierzy ruchu sieciowego ani terenowego INP. Kalendarz sprawdzono na szerokościach 320, 390 i 1366 px, w tym brak poziomego przewijania i brak wywołań zapisu.

## UX strony głównej · 17.12.2026

W Chrome 320, 390, 430 i 1366 px potwierdzono brak poziomego przewijania i dostępność pięciu kategorii. Przy 390 px karty mają po około 94 px wysokości. Sprawdzono klienta telefonu i obsługę klawiaturą: e-mail jest domyślny, przełącznik oddzwonienia zastępuje e-mail telefonem i wysyła wyłącznie aktywne pole. Po udanym przyjęciu formularz wraca do domyślnego trybu. Przycisk połączenia testowano z atrapą konfiguracji i bez numeru. W lokalnym E2E zachowano przejście z inspiracji, zdjęcia oraz zapis do izolowanej bazy. Nie wykonano testu na fizycznym iPhonie i nie wysyłano prawdziwych wiadomości ani zgłoszeń.

Drugi przebieg node check-local.mjs zakończył się pomyślnie: 13 testów Node, 8/8 aplikacji, 4/4 ustawień, oba zestawy atrap integracji i pełne E2E Chrome. E2E potwierdza pojawienie się zaznaczonej realizacji na głównej po publikacji, brak dostępu do szkicu, przejście okładki i kafla do realizacji oraz wyświetlenie zatwierdzonej i ukrycie nieopublikowanej opinii. Odbiór TEST V2 w Chrome 390 px nie zapisywał zgłoszeń.

## Pięć scenariuszy klienta · 17.12.2026

1. Tester: drogi do kategorii i pusty wynik, błąd pobrania galerii i ponowienie, przejście klawiaturą przy stronicowaniu, prywatny szkic oraz odmowa dostępu gościa do zdjęć z formularza.
2. Szukający inspiracji: porównanie dwóch różnych projektów, zmiana kategorii bez odświeżenia, powrót z aktywnym filtrem, zapis dwóch projektów i przejście z kolekcji do kontaktu.
3. Krótka wiadomość: trzy wymagane pola, utrata odpowiedzi po zapisie, zachowana treść i ponowienie bez duplikatu.
4. Rozbudowana wiadomość: kategoria, miejscowość, wymiary, termin, telefon zamiast e-maila, dwie inspiracje, opcjonalne notatki za zgodą oraz trzy prywatne JPEG. Cztery pliki poprawnie zablokowane.
5. Klient z polecenia: główna → galeria → projekt → formularz, trzy kliknięcia. Porównanie „Przed i po” na projekcie i obsługa powiększenia strzałkami / Escape. Projekt w formularzu dołączony z góry i odpinany jednym kliknięciem.

Scenariusze używają Chrome/Chromium i danych syntetycznych w odrębnych bazach. Nie oznaczają odbioru na fizycznym iPhonie ani rzeczywistej dostawy e-mail, publikacji lub wysłania zapytania do pracowni.

## TEST V2 · Menu i hierarchia nagłówków · 18.12.2026

`node qa-v2-navigation.mjs` w Chrome: 320, 390, 800, 1280 i 1600 px. Sprawdzono rzeczywiste przejście O pracowni → Realizacje, kolejność wspólnego menu w wersji desktopowej i mobilnej, przełączenie Kuchnie → Salon, odnośnik z aktywnego slajdu, zgodność rozmiarów na desktopie, zachowany mobilny tytuł galerii, brak poziomego przewijania i dostępność wariantu porównawczego. Nie wysyłano formularzy ani nie modyfikowano danych na TEST V2 przez ten test.

## TEST V2 · Skala nagłówków na komputerze

Chrome: 800, 1280, 1440, 1600 i 1920 px. Sprawdzono równość wartości CSS dla Portfolio, Oferty, Jak pracujemy, O pracowni, Materiałów, Kontaktu i galerii. Kontrole 320 i 390 px: dawne wartości mobilne bez zmian. Zachowana hierarchia HERO, odrębna skala wariantu Kontakt 02 i nawigacja.

Powtórka 320, 390, 800, 1280, 1440, 1600 i 1920 px: wspólny krój i grubość 500 na desktopie, zachowana mobilna Georgia w „O pracowni”, kursywa w Materiałach i Kontakcie.

## TEST V2 · Oddzielne inspiracje w jednej galerii

`node qa-v2-inspirations.mjs`: Chrome, syntetyczny upload w osobnej bazie, wznowienie formularza, widoczny opis i badge w panelu, podpis odróżniający inspiracje od realizacji, brak przenikania w pokazie zdjęć, kategoria i zapis w Moich inspiracjach. Sprawdzono ograniczenia dla gościa, grupowania i biblioteki Facebooka, zachowanie oznaczenia po edycji oraz ponowienie zapisu bez duplikatu. Układ 320, 390 i 1440 px. Bez rzeczywistej publikacji na Facebooku.

## TEST V2 · Pokaz Oferty

`node qa-v2-offer.mjs`: Chrome, zegar przeglądarki i osobna baza. Potwierdzono ustawienia 5 i 7 sekund, zatrzymanie poza ekranem, pauzę/wznowienie, strzałki, zawijanie, odczyt opisu z myszą i klawiaturą, mobilny układ oraz preferencję ograniczenia ruchu. Sprawdzono wyłączenie z panelu, odrzucenie 31 sekund i brak sterowania przy jednej kategorii.

Nagłówki galerii i inspiracji porównane w Chrome (320, 390 i 1440 px): identyczny krój, rozmiar, grubość i interlinia; kursywa w drugim słowie.

## TEST V2 · Wspólny album inspiracji

`node qa-v2-album.mjs`: Chrome, syntetyczny projekt w izolowanej bazie; otwieranie bez nawigacji z głównej, galerii, kategorii, realizacji, wizytówki i Kontaktu. Sprawdzono szerokości 390 i 1440 px, powrót fokusu, stan formularza, prywatne notatki, udostępnianie bez notatek, zgodność starszego linku i pusty album.

## TEST V2 · Dopisywanie inspiracji do szkicu zapytania

`node qa-v2-inquiry-inspirations.mjs`: Chrome, syntetyczna baza. Kolejne pozycje dopisują się bez przeładowania formularza i bez zastępowania poprzednich. Sprawdzono filtrowanie albumu, usuwanie z albumu niezależnie od formularza, odpięcie i ponowne dołączenie, zachowanie kopii mimo usunięcia zapisu w albumie, odświeżenie, zgodę na notatki oraz czyszczenie listy po potwierdzonym przyjęciu.

## TEST V2 · Edycja detali i notatek w zapytaniu

W izolowanym Chrome sprawdzono zmianę detali pojedynczej inspiracji, zachowanie innych pozycji i albumu, listę przypisaną do zdjęcia bez zmiany wysokości okna edycję i czyszczenie nowej notatki, jej automatyczne dołączenie przy wysłaniu oraz zachowanie odrębnej zgody na przekazanie preferencji. Symulacja starego formularza z polem note potwierdziła usunięcie go po stronie serwera.

## TEST V2 · Strzałki głównej karuzeli

Rozszerzony test Chrome qa-hero.mjs sprawdza widoczne nawigowanie w obie strony, przejście między skrajnymi kadrami, Enter, klawisze kierunkowe i miniatury. Kontrolki mieszczą się przy 320, 390 i 1440 px, a strzałki i miniatury nie pojawiają się przy jednym kadrze. Powrót do pierwszego kadru nie pozostawia go ukrytego przed czytnikiem ekranu. Test w osobnej bazie, bez zmian zdjęć ani ustawień w podglądzie.

## TEST V2 · Opisy detali i wymiary pierwszego ekranu

Lokalny Chrome: przejście kursorem od numeru do opisu, utrzymanie i zamknięcie opisu klawiszem Escape bez zamykania galerii, opuszczenie zdjęcia, fokus i przełączanie dotykiem. Test na syntetycznej realizacji. qa-hero.mjs: wymiary dla wersji mobilnej, osobnego JPEG i zdjęcia z galerii, weryfikacja nagłówków JPEG, PNG i WebP oraz zachowanie pierwszeństwa ładowania pierwszego kadru. Gdy wymiary starszego pliku nie są dostępne, pierwsza sekcja używa proporcji ramki 16:9. Nie mierzono LCP w terenie.
