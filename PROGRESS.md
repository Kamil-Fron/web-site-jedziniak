## Zatwierdzony kierunek wizualny · 17.12.2026

Właściciel wybrał **03 — Immersive Premium**. Wzorzec to /design/hero-03. Na TEST V2 strona główna korzysta z tego samego szablonu, typografii, stylów i sterowania. Zachowuj układ, proporcje, wersję mobilną oraz wszystkie trzy demonstracje do końca przebudowy. Kolejne sekcje wymagają odrębnego projektu. Nie publikuj wizualizacji AI jako prac wykonanych przez pracownię.

TEST V2 · Edytor i odczyt publiczny korzystają z site_settings.config.hero, public_photos, page_covers i photo_bytes. Bez migracji. Zapis prezentacji ma oddzielną wersję i transakcję. Kopie tylko do pokazu są dostępne wyłącznie w aktualnej konfiguracji. Wycofane bajty pozostają w bazie do decyzji o retencji. Zwykła edycja danych firmy zachowuje prezentację. Przy powrocie do starszego Workera zachowaj prywatny eksport D1 i wstrzymaj zapisy ustawień starszym kodem. Następny krok to kontrola na fizycznym iPhonie.

> TEST V2 · 17.12.2026 · [Odbiór, testy, integracje i następne kroki](ODBIOR_V2.md). Publiczny podgląd bez Basic, noindex, panel i prywatne załączniki za logowaniem. Poniższe wpisy o wymaganym Basic i wcześniejszych wersjach mają charakter historyczny. Pozostałe ograniczenia bezpieczeństwa obowiązują.

# Postęp i miejsce wznowienia

- 19.12 · Opis numerowanego detalu w galerii można objąć kursorem i odczytać bez pośpiechu; Escape zamyka sam opis. Kadry głównej karuzeli otrzymują wymiary, w tym odrębne dla obrazów mobilnych. Bez zmian galerii ani migracji danych.

- 19.12 · Główna karuzela w wariancie Immersive Premium ma strzałki obok miniatur. Nie są pokazywane przy jednym kadrze. Gesty, klawiatura i ustawienia pokazu zostają bez zmian.

- 18.12 · Karta klienta ponownie pokazuje pasek „Kontakt → Pomiar → Wycena → Montaż → Koniec”, z bieżącym etapem według zapisanego statusu. Pasek jest informacyjny; „Następny krok” pozostaje główną akcją. Zamknięcie sprawy nie oznacza, że poprzednie etapy były wykonane.

- 18.12 · Na stronie głównej oferta poprzedza „Wybrane realizacje”. Pozycja „Realizacje” została usunięta z menu głównej strony na komputerze i telefonie. Odsyłacze do galerii w treści oraz menu podstron pozostają dostępne.

- 18.12 · Zgodnie z decyzją właściciela zatwierdzenie notatki w zapytaniu (także zapis pustego pola) aktualizuje również tę notatkę w „Moich inspiracjach”, jeśli pozycja nadal jest zapisana w albumie. Anulowanie nie zmienia żadnej wersji, a zapis nie wskrzesza usuniętej inspiracji ani nie zmienia dawnych prywatnych notatek.

- 18.12 · Edytor notatki w formularzu: zwarty układ, nazwa bez prefiksu „Realizacja:”, miniatura jako link do projektu (lub zdjęcia w galerii) w nowej karcie, ikony zapisu i anulowania z etykietami dla czytników ekranu. Nie wpływa na szkic w pierwotnej karcie.

- 18.12 · Ołówek przy inspiracji w zapytaniu wyświetla miniaturę dołączonego zdjęcia albo okładki realizacji. Podgląd korzysta z istniejącej publicznej wersji zdjęcia i ładuje się dopiero po otwarciu edycji. Nie zmienia zapisu ani wysyłki formularza.

- 18.12 · „Moje inspiracje”: jedno pole opisowe na pozycję. „Zapytaj o zapisane” dołącza dostępne pozycje i ich notatki bez dodatkowej zgody ani oznaczania każdej karty. W formularzu ołówek edytuje notatkę, a kosz odpina inspirację od zapytania, pozostawiając ją w albumie. Zapis pustego pola usuwa tylko notatkę. Starsze prywatne notatki nie są przenoszone bez świadomego użycia. Bez migracji.

Znaczenie statusów: TODO — do podjęcia; IN_PROGRESS — w pracy; IMPLEMENTED — napisane, bez pełnej weryfikacji; VERIFIED — zakres testu opisany; BLOCKED — zależność do odblokowania; DEFERRED — świadomie później.

| Status | Zakres | Stan i kryterium następnego kroku |
| --- | --- | --- |
| VERIFIED | Historyczny GitHub Pages | Starszy kod zarchiwizowany bez zmiany main i działania witryny. |
| VERIFIED | Chroniony podgląd Cloudflare | Ostatnio testowany za hasłem, z osobną sesją admina i nagłówkiem noindex. Nie wyłączać ochrony. |
| VERIFIED | Formularz, ustawienia i layout | Oba typy zgłoszeń w Chrome, zapis w panelu, prywatny załącznik i układ 320/390/768/1280 px. E-mail nie został wysłany. |
| VERIFIED | Wprowadzanie zdjęcia pracowni | Test lokalny wysłania, dopasowania kadru i usunięcia. Na działającym podglądzie sprawdzono obecność kontrolki. Prawdziwe zdjęcie nadal potrzeba od pracowni. |
| VERIFIED | Link Google Maps | Stopka testowej strony prowadzi do potwierdzonej wizytówki. Nie kopiowano treści opinii. |
| IN_PROGRESS | Dokumentacja − uporządkowanie | Ten zestaw dokumentów opisuje ostatnio potwierdzony stan. Trzeba porównać go z rzeczywistymi plikami przy imporcie, bez niszczenia nowszych notatek. |
| BLOCKED | Import pełnych źródeł | Ostatnia kontrola: brak dostępu do aktualnej kopii Windows. Zdobądź czytelną kopię plików, porównaj ją z wdrożeniem, sanituuj i przygotuj bezpieczny commit. |
| IMPLEMENTED | Kandydat modelu realizacji | Osobny pakiet bez połączenia z produktem. 8 testów Node/SQLite i scenariusz Chrome na 6 szerokościach wyłącznie na danych syntetycznych. Nie oznaczać jako wdrożony. |
| BLOCKED | Facebook na podglądzie | Po podmianie tokenu test pokazał niezgodność ID (HTTP 409). Nie podmieniać ID na przypadkowe ani nie wysyłać postów w celu diagnozy. |
| BLOCKED | E-mail i rzeczywiste materiały | Wysyłka nieaktywna; brak zweryfikowanego nadawcy i odbiorcy. Poczekać na potwierdzone dane, zdjęcia oraz opinie. |
| DEFERRED | Domena, publiczna premiera, AI | Wznowić tylko po akceptacji i po synchronizacji źródeł. |

**Wznów tutaj:** odczytaj najnowszy katalog i wszystkie dokumenty. Ustal, czy moduł realizacji już rozpoczęto w aktualnej kopii. Najpierw zabezpiecz i udokumentuj zgodny import źródła Cloudflare. Dopiero potem wybierz niedokończony fragment z etapów 1–2. Nie wykorzystuj repozytorium GitHub Pages jako zamiennika brakującej kopii.

## 16.12.2026 · lokalna kopia Workera, priorytet nad wpisami historycznymi

- VERIFIED 0a — Node 24, migracje 001–006, 8 prób aplikacji, 4 ustawień, dwa zestawy Meta na atrapach, zrzuty 6 rozmiarów. Kopia źródeł .backup-viki-01. Brak .git, nie ustalono zgodności z chmurą.
- VERIFIED 1a — lokalny test qa-flow.mjs sprawdza utworzenie szkicu, prywatność trzech zdjęć, edycję, okładkę, publikację i konflikt rewizji. Migracja 007 nie grupuje starych danych.
- IN_PROGRESS 2–4 — klient ma otworzyć konkretną fotografię, zapisać wybór lokalnie i świadomie dołączyć notatkę do zapytania.

## AKTUALNY PUNKT WZNOWIENIA · po końcowym teście 16.12.2026

Poniższa tabela zastępuje statusy historyczne, w tym zapis IN_PROGRESS 2–4 powyżej. Folder roboczy zawiera właściwy Worker. Nie ma repozytorium .git. Nie pobieraj starego main jako podstawy. Zapoznaj się z RAPORT.md, TEST_REPORT.md i DEPLOYMENT.md. Ostatnia pełna kontrola to node check-local.mjs. Nie używaj domyślnej bazy do testów.

| Etap | Status | Kryterium i granica wyniku |
| --- | --- | --- |
| 0 lokalny | VERIFIED | Kod rozpoznany, kopia źródeł, 18 zrzutów bazowych, powtarzalny start i syntetyczne odtworzenie poprzedniej wersji. |
| 0 zgodność | BLOCKED | Uzyskać osobny zatwierdzony cel D1, porównać schemat i źródła z aktywnym Workerem, sprawdzić prywatny eksport, dopiero potem import czystych źródeł. |
| 1 realizacje | VERIFIED | Grupa nie narusza starych ID ani adresów. Nowy szkic jest prywatny, działa edycja, sortowanie, dołączanie i publikowanie lokalne. Migracja 007. |
| 2 galeria | VERIFIED | Widok grupowy, sterowanie klawiaturą, powrót, zoom, szczegóły punktów i porównanie przeszły scenariusz Chrome. |
| 2 urządzenia | IMPLEMENTED | Gest, orientacja, obsługa błędu obrazu i pełny ekran wymagają sprawdzenia na iOS i Androidzie przy słabej sieci. |
| 3 inspiracje | VERIFIED | Odświeżenie zachowuje wybór, link wyklucza notatki, zaznaczenie zgody zmienia zawartość wysłaną do panelu. |
| 4 formularz | VERIFIED | Widoczny telefon zamiast obowiązkowego e-maila przy tej metodzie, wybór kategorii i inspiracji, usunięcie pliku, prywatny dostęp i idempotencja w lokalnym API. |
| 5 pulpit | VERIFIED | Siedem zakładek, rzeczywiste rekordy, ostrzeżenia, wejście do pomiaru, brak przewijania w poziomie w sprawdzonych widokach. |
| 6 zdjęcia | VERIFIED | Wczytanie partii, obrót w podglądzie, wybór okładki strony, przeniesienie pojedynczego zdjęcia do kosza i przywrócenie tego samego URL. |
| 6 narzędzia | IMPLEMENTED | Sprawdzić ręcznie kadrowanie, przeciąganie, zmianę opisu, przenoszenie wielu zdjęć i wykrywanie kopii w obrębie partii. |
| 6 dalsza praca | TODO | Dodać audyt metadanych serwerowych i limitów dekodera, obsługę przerwanego uploadu i duplikatów między partiami, przetestować urządzenia Apple. HEIC nadal wymaga konwersji. |
| 7 CRM | VERIFIED | Status, historia, notatka, inspiracje, załącznik i przygotowanie pomiaru w V2. |
| 7 lista | IMPLEMENTED | Filtry, sortowanie, archiwizacja, eksport i siedem szablonów do edycji przed użyciem wymagają niezależnych testów. Wykonać testy prywatności eksportu. |
| 7 stronicowanie | VERIFIED | SQLite zwróciła 205 unikalnych wpisów w trzech partiach mimo wspólnej daty. Odczyt po ID obejmuje najstarszą stronę. Panel filtruje i eksportuje załadowane wpisy. Test 205 rekordów dotyczył zapytań SQL. |
| 8 terminy | VERIFIED | Termin po miesiącu znika, pomiar ma zapis i plik z prawidłowym końcem w zwykłym dniu. |
| 8 kalendarz | IMPLEMENTED | Otwieranie edytora Google wymaga świadomej zgody. Zweryfikować zmianę czasu, interoperacyjność i import w telefonie. |
| 9 poczta | VERIFIED | Test z atrapą wykazał blokadę nieautoryzowanego odbiorcy, błąd dostawcy, zachowanie identyfikatora oraz blokadę po przyjęciu. |
| 9 PWA | IMPLEMENTED | Manifest i ikony są lokalnie. Sprawdzić instalację, ponowne logowanie i brak wycieku danych po wylogowaniu na fizycznych urządzeniach. |
| 9 powiadomienia | TODO | Dodać rozróżnienie nieprzeczytanych i centrum historii zdarzeń. Obecnie pulpit podsumowuje statusy. |
| 9 Web Push | DEFERRED | Opracować dobrowolny zapis, bezpieczne zarządzanie kluczami i unieważnianie subskrypcji. Bez danych klientów na ekranie blokady. |
| 10 publikacje | VERIFIED | Zapis szkicu z dwiema fotografiami bez wysyłki i zachowane dwa zestawy testów Meta na atrapach. |
| 10 konta | BLOCKED | Potwierdzić docelowe konto Meta i odbiorcę poczty. Nie wysyłać bez osobnej autoryzacji. |
| 10 pozostałe kanały | IMPLEMENTED | Testowane struktury żądań Google i Instagram. Brak podłączenia OAuth, transportu i planowania. Kryterium to osobna próba uprawnień, blokady i kontroli odbiorcy. |
| 11 treści | VERIFIED | Działają lokalne propozycje, wyłączony dostawca, odmowa limitu i błąd w testach. |
| 11 AI sieciowe | DEFERRED | Potrzebne zatwierdzone limity, dostawca, trwały budżet i kontrola wymyślonych danych. |
| 12 opinie | VERIFIED | Wyświetlenie źródła, ukrycie ostatniej opinii, odnośnik do realizacji i render kodu QR. Nie importowano recenzji. |
| 12 materiały | DEFERRED | Rozwinąć opisy po otrzymaniu zweryfikowanych informacji i zdjęć detali. |
| 13 wizytówka i pokaz | VERIFIED | Kontakt vCard, QR w DOM i przekazanie publicznego wyboru do notatki w osobnym oknie Chrome. |
| 14 raporty | IMPLEMENTED | Kontrola zdarzeń i przejść dla 30 dni przeszła. Sprawdzić granice 7 i 90 dni oraz retencję i koszty zapisu. |
| 14 SEO | TODO | Zmierzyć rozmiary zdjęć i wydajność, wprowadzić miniatury, dane strukturalne, renderowanie treści projektu i adresy kanoniczne na podstawie zatwierdzonej domeny. |
| Premiera | DEFERRED | Zakaz wdrożenia i push w tym zadaniu. Wyłącznie po osobnej decyzji, weryfikacji warunków oraz autentycznych materiałów. |

**Wznów lokalnie od odporności galerii na awarie sieci i duży katalog.** Uruchom node check-local.mjs. Użyj danych syntetycznych i Playwright do próby przerwania odpowiedzi po zapisie uploadu oraz awarii obrazu. Sprawdź 60 fotografii w grupie. W worker.mjs, projects.mjs i dashboard.js przygotuj trwałą identyfikację partii uploadu i odczyt wyniku po niepewnej odpowiedzi, bez automatycznego ponowienia Facebooka. Aktualnie aplikacja przesyła partię atomowo w metadanych i pozwala powtórzyć błąd przed zapisem. Nie gwarantuje braku podwójnego zapisu po utraconej odpowiedzi. Kolejne kroki to testy UI stronicowania, retencja oraz pomiar wydajności. Nie wywołuj prawdziwych wysyłek.

## Aktualizacja po synchronizacji · 16.12.2026

Rozwój odbywa się na develop. Źródłem aplikacji są worker.mjs, jego moduły, migracje SQL i stage-public. GitHub Pages na main i archiwum/github-pages-2025 pozostaje historyczny. Starsze wpisy opisują stan przed synchronizacją. W sprawach wersji i wdrożeń pierwszeństwo ma DEPLOYMENT_REPORT.md.

Przed wdrożeniem uruchom npm ci --ignore-scripts i node check-local.mjs. Testuj w izolacji. Dozwolonym celem testowym jest wyłącznie chroniony vikimeble-podglad-v2 ze swoją D1, Basic, osobną sesją admina i noindex. Bez publikacji, wiadomości i automatycznych migracji. Produkcja, domeny i zmiany w poprzednim podglądzie wymagają osobnej decyzji właściciela.

VERIFIED — D1 v2, odtworzenie oraz chroniony test w chmurze. BLOCKED — automatyczny etap publikowania wymaga autoryzacji GitHub Environment. Nie zastępuj sekretów konta tokenami z komputera.

## Platforma 2.0 · 16.12.2026

- VERIFIED_LOCAL · zapis partii z identyfikatorem, potwierdzenie po ponowieniu, konflikt zmiany i duplikat identycznych bajtów od migracji 013. Test w qa-flow.
- VERIFIED_LOCAL · odłączenie ujęcia przy zapisie i przywrócenie na koniec oryginalnego szkicu. Zdjęcie pozostaje niedostępne dla gościa.
- IN_PROGRESS · wyszukiwanie i HTML projektów. Kryterium obejmuje odczyt bez JS i brak szkicu w wynikach.

- VERIFIED_LOCAL · strona HTML projektu, brak szkicu w HTML i wyszukiwarka w galerii. Test przeglądarkowy obejmuje polskie znaki i pusty wynik.
- VERIFIED_LOCAL · sprawy telefoniczne, drugi wpis klienta, zapis historii rozmowy i wyceny, CSV zgodny z filtrem bez notatek i plików. Powiązanie po wyborze klienta. Limit widoku powiązań 100.

- VERIFIED_LOCAL · pulpit i kalendarz tygodniowy otwierają sprawę, raport rozdziela okresy, biblioteka wczytuje miniatury, panel offline działa bez Cache Storage, formularz przywraca tytuł i cel w karcie. Syntetyczne E2E i kontrola dostępu.
- REQUIRES_CONFIGURATION · opcjonalne OpenAI Responses. Test atrapy potwierdził ograniczenie budżetu, odrzucenie obrazu bez zgody i obsługę awarii. Brak wywołań komercyjnych.
- IN_PROGRESS · kontrola CI, trzy addytywne migracje i aktualizacja tylko TEST V2. Warunki odbioru to udane testy, prywatna kopia i kontrola ochrony podglądu.

## Punkt wznowienia 2.0 po wdrożeniu

VERIFIED_STAGING · kod 3bc7d35, migracje 013–015, testy Chrome, odmowa dostępu i odtworzenie D1 V2. Nie powtarzaj wdrożenia po uzupełnieniu testów i dokumentów. VERIFIED_LOCAL · zestaw 12 testów Node, biblioteka 5000 realizacji oraz CSV 410 spraw. REQUIRES_CONFIGURATION · wdrożenie automatyczne i usługi opisane w INTEGRATIONS.md.

Bieżąca lista zadań i kryteriów to [V2_FEATURE_MATRIX.md](V2_FEATURE_MATRIX.md). Kolejność wznowienia w [NEXT_ACTIONS.md](NEXT_ACTIONS.md). Pierwsza iteracja obejmuje część specyfikacji. Przed następną zmianą porównaj stan gałęzi i aktualną D1. Nie przywracaj historycznej kopii nad nowymi wpisami.

## Samouczek i pokaz V2

VERIFIED_LOCAL · przejście przez siedem zakładek, pominięcie, ponowne otwarcie i cofanie przy 360 px w qa-local.mjs. Stan pominięcia pozostaje w przeglądarce. Dane pokazowe są celowo pozostawione na V2 do obejrzenia. Nie wykonuj starej procedury przywracania pustej bazy. Przed dalszymi testami użyj odrębnej bazy lub zweryfikuj stan danych.

## Audyt ergonomii · 17.12.2026

VERIFIED_LOCAL — Domyślny szkic zdjęć, potwierdzenie zdjęć pojedynczych, skróty spraw, data kontaktu przy dodaniu, wspólny szablon po montażu, ochrona odpowiedzi, podpisy, wejścia do galerii i zapytań z kategorii. Bez zmiany schematu. Następnie kontrola telefonu w poziomie, WebKit i Firefox oraz odbiór materiałów przez właściciela. Raport wizualny przechowywany lokalnie.

## Pulpit mobilny i dostęp do TEST V2 · 17.12.2026

VERIFIED_LOCAL — całe wiersze zadań i pomiarów otwierają sprawę, kolorowe liczniki nadal filtrują widok, a skrót „Zmień dostępność” prowadzi do konkretnego pola. Przewodnik uruchamiany na żądanie pokazuje rzeczywiste funkcje siedmiu kart; użytkownik może wrócić do wskazówki. Opcje podpowiedzi opisują wyłącznie ich widoczność w tej przeglądarce. Nie zmieniano pozostałych kart poza punktami wejścia przewodnika.

Przełącznik VIKI_PUBLIC_PREVIEW pozwala udostępnić wyłącznie część publiczną środowiska TEST bez Basic. Panel i prywatne trasy nadal wymagają osobnej sesji administratora. Domyślna konfiguracja i zabezpieczenia CI pozostają bez zmian. Status faktycznego włączenia sprawdzaj w Cloudflare i przez żądania bez logowania.

## Plan dnia i pozostałe karty panelu · 17.12.2026

- Pulpit pokazuje wszystkie zaplanowane pomiary na dziś bez otwierania kalendarza; na wierszu widać godzinę, czas trwania oraz zapisane miejsce i notatkę. Kalendarz pozostaje narzędziem do sprawdzania innych dat. Szczegóły pomiaru pobiera wyłącznie uwierzytelniony panel.
- Usunięto ustawienia podpowiedzi i ignorujemy ich dawne wyciszenia. „Do zrobienia” opiera się na faktycznych zapytaniach i przypomnieniach, a nie możliwościach ukrywania kategorii.
- Skróty w Realizacjach, Publikacjach, Opiniach i Ustawieniach prowadzą do właściwych miejsc bez szukania na przewijanej stronie. W Zapytaniach wiersz streszcza sprawę, a Statystyki zaczynają się od dwóch liczb z poprzednim okresem. Funkcje zapisu i uprawnienia pozostają bez zmian.

## Galeria i kalendarz · 17.12.2026

VERIFIED_LOCAL — Galeria pokazuje kolejne grupy po 12 pozycji. Wyszukiwanie obejmuje całą pobraną listę i zdjęcia bez realizacji. Pasek miniatur zachowuje fokus przy zmianie ujęcia. Przygotowanie pomiaru z kalendarza przenosi datę do sprawy bez zapisu. Kryteria sprawdzono w Chrome. Następny krok to pomiar transferu metadanych i obsługi długich list na urządzeniu fizycznym.

## Strona główna: pierwsza iteracja UX · 17.12.2026

Ujednolicono wejścia do kontaktu i nazwę przycisku galerii. Na telefonie pięć kategorii tworzy krótką listę z miniaturami, na komputerze zachowano siatkę. W formularzu jeden przełącznik zamienia e-mail na telefon bez dokładania obowiązkowego pola; opcje projektu i prywatne załączniki pozostają. Bezpośrednie „Zadzwoń” w kontakcie wymaga potwierdzonego i wpisanego w ustawieniach publicznego numeru. Nie zmieniano danych firmy ani nie przypisywano zdjęć inspiracyjnych do realizacji. Przed premierą potrzebne są zatwierdzone zdjęcia, kontakt, informacja o przetwarzaniu danych i weryfikacja odbioru zapytań.

## Domknięcie poprawek UX strony głównej · 17.12.2026

Dodano niezależny wybór do trzech opublikowanych realizacji na stronę główną bez automatycznego wystawiania szkiców i inspiracji. Zatwierdzona okładka prowadzi do realizacji. Opinie nie przewijają się karuzelą: dwie pierwsze widać od razu, resztę można rozwinąć. Zatwierdzony obszar dojazdu może pojawić się na pierwszym ekranie. Formularz informuje, co dzieje się ze zgłoszeniem i że załączniki nie są publiczne. Rzeczywiste treści, numer, obszar, opinie i właściwa informacja o prywatności przed premierą nadal wymagają potwierdzenia. Niczego nie wpisano za właściciela.

## Uproszczona ścieżka klienta · 17.12.2026

- Kafel realizacji prowadzi w całości do jej własnej strony. Główna akcja z projektu prowadzi prosto do formularza z już dołączonym projektem, bez dialogu i powrotu do galerii. Karty kategorii na głównej kierują do jednej galerii z aktywnym filtrem; stare adresy podstron kategorii zachowano.
- Filtry w galerii działają na miejscu, projekty są oddzielone od oznaczonych inspiracji, wyszukiwanie się włącza na żądanie, pusta kolekcja nie zajmuje miejsca. Podgląd ma prostą nawigację, a dodatkowe narzędzia pozostają dostępne. Własna strona projektu pokazuje też dostępne porównanie i uzupełnione pola, bez wymyślonych danych.
- Kontakt zaczyna się od wiadomości, imienia i jednego sposobu kontaktu; wymiary, termin i zdjęcia są opcjonalne. Inspiracje można odpiąć, notatki pozostają prywatne bez osobnej zgody.

## Oferta · porównanie w stylistyce Immersive Premium

Wyłącznie TEST V2, /design/oferta. Atlas wnętrz (01), Indeks pracowni (02) i Spacer po domu (03) używają bieżącego HERO oraz pięciu odnośników i opisów z index.html. Na stronie głównej pozostaje dotychczasowa Oferta. Bez zmian danych i migracji. Wybrany wariant wymaga osobnej decyzji przed zastąpieniem obecnej sekcji.

Lokalny Chrome, 320, 390, 768 i 1366 px. Sprawdzone renderowanie, pięć różnych linków, przejście do innych zabudów, obsługa selektorów i klawiatury w 02 i 03, pozostawienie pięciu kart na stronie głównej. Po przeglądzie zrzutów zwiększono rozdzielczość dla pionowego kadru 03. Bez testu na fizycznym iPhonie.

Zdjęcia służą wyłącznie jako przykłady aranżacji. Źródła Unsplash w kolejności kategorii

- https://unsplash.com/photos/modern-kitchen-with-wooden-island-DZbWi3HZLT0
- https://unsplash.com/photos/walk-in-closet-with-wooden-shelves-eS5kmDAIhbw
- https://unsplash.com/photos/a-living-room-filled-with-furniture-and-a-flat-screen-tv-Tq3ZJxgiugs
- https://unsplash.com/photos/modern-bathroom-with-wooden-vanity-and-arched-mirror-sZJ43n7lJ1o
- https://unsplash.com/photos/spacious-living-room-and-kitchen-with-wooden-built-in-shelves-p_9w69xML7o

## Oferta · zatwierdzony wariant 03 „Spacer po domu”

TEST V2 na / i /index.html korzysta z wariantu 03 bez przełącznika demonstracji. /design/oferta zachowuje trzy wzorce. Panel → Ustawienia → Oferta → Zapisz ustawienia. Można zmienić nazwy i opisy na stronie głównej, kolejność i widoczność pięciu kategorii. Zostaw przynajmniej jedną. Realizacje → zdjęcie opublikowanej realizacji → Okładki → okładka kategorii. Domyślna okładka przywraca oznaczoną ilustrację. Identyfikatory filtrów pozostają stałe.

Bez migracji. Ustawienia z kontrolą rewizji, odczyt wyłącznie publicznych zdjęć danej kategorii. Lokalny check-local oraz próby w Chrome (320, 390 i 1366 px), klawiatura, zmiana okładki, zapis i ukrycie kategorii, walidacja, konflikt zapisu, pojedynczy slajd i zachowanie demonstracji. Po korekcie klasy mobilnego linku powtórzono próby widoku. Bez fizycznego telefonu. Powrót przez poprzednią wersję Workera z zasobami.

## Materiały i detale · trzy podglądy TEST V2

/design/materialy zawiera Próbnik, Tryptyk i W środku kuchni. Widoki /design/materialy-01 do -03 korzystają z aktualnej strony, podmieniając tylko sekcję #materialy-viki. Wykorzystują dotychczasowe wizualizacje HERO jako przykłady, bez przypisywania im produktów. W Chrome sprawdzono 320, 390 i 1366 px, zmianę opisu, klawiaturę, przejście do kontaktu i zachowanie pierwotnej sekcji na /. Dla punktów 03 zastosowano wspólny kadr. Wybór docelowej wersji pozostaje otwarty.

## Materiały i detale · wybrany wariant 03 W środku kuchni

TEST V2 korzysta z wariantu 03 na / i /index.html. Ustawienia → Materiały i detale → Wybierz zdjęcie z publicznej galerii → wybierz numer i dotknij kadru lub użyj suwaków → uzupełnij nazwy i opisy → Zapisz materiały i detale. Przywróć wzór 03 wymaga zapisania. Niedostępne zdjęcie powoduje powrót do przykładu. Zachowano trzy demonstracje.

Bez migracji. Osobna wersja w site_settings, dostęp przez sesję admina. Lokalny Chrome z danymi testowymi, zmiana zdjęcia i opisu, położenie punktu na 320, 390 i 1366 px, klawiatura i konflikt wersji. Bez prób na fizycznym iPhonie. Powrót przez poprzednie wdrożenie Workera z zasobami.

## Kontakt · porównanie TEST V2

/design/kontakt prowadzi do trzech podglądów /design/kontakt-01 do -03. Zaproszenie, Wieczór w kuchni oraz List do pracowni zachowują formularz i jego skrypty. Strona główna pozostaje bez zmian. Formularze zapisują na TEST V2, używaj tylko syntetycznych danych. Lokalnie Chrome 320, 390, 1366 px, przełączanie kanału, rozwijanie szczegółów i trzy lokalne zapisy z wymiarami (201). Bez fizycznego telefonu. Następny krok to wybór wariantu.

## Kontakt · zatwierdzony wariant 02 Wieczór w kuchni

Strona główna TEST V2 korzysta z istniejącego formularza w układzie 02. Realizacje → zdjęcie opublikowanej realizacji → Okładki → Ustaw jako tło Kontaktu lub Przywróć domyślne tło Kontaktu. Zalecany szeroki kadr. Ukrycie projektu przywraca domyślną fotografię. Bez migracji, slot contact w page_covers. Pozostałe sekcje i demonstracje bez zmian.

Lokalne próby Chrome 320, 390 i 1366 px, telefon, załączniki, wybór i reset tła, odrzucenie ukrytego zdjęcia i powrót domyślnego kadru. Bez fizycznego telefonu. Wycofanie przez poprzednie wdrożenie Workera z zasobami.

## Realizacje · trzy podglądy TEST V2

/design/realizacje prowadzi do wariantów Album pracowni, Panorama i Katalog. Korzystają z galerii i jej filtrów, bez zmian widoku /galeria.html i stopki. Miniatury porównawcze przygotowano na 15 przykładowych ujęciach z powtórzeniami. Lokalny Chrome 320, 390 i 1366 px, filtr, przycisk inspiracji, zdjęcie, Escape, przesuwanie panoramy. Bez fizycznego telefonu. Do wyboru układ strony zbiorczej. Podstrony szczegółów pozostają wspólne.

## Realizacje · zatwierdzony Album pracowni

Na TEST V2 /galeria.html korzysta z wariantu 01 bez przełącznika. Do 760 px włącznie jedna kolumna, wyżej układ albumowy. Zmiana dotyczy wyłącznie strony zbiorczej. Wzorce demonstracyjne, kategorie, szczegóły i stopka bez zmian. Bez migracji. Powrót przez poprzednie wdrożenie Workera z zasobami.

Testy Chrome z danymi syntetycznymi. Geometria 320, 390, 760 i 1366 px, filtrowanie, inspiracje, zamknięcie zdjęcia i zachowanie kategorii. Bez fizycznego telefonu.

## Pojedyncza realizacja · W świetle dnia

Na TEST V2 /realizacje/{slug} korzysta z wariantu 02 na komputerze i układu Album wnętrza do 760 px. Okładka jest pierwszym zdjęciem przeglądarki. Pozostałe ujęcia są w trzech kolumnach. Zachowano zapis inspiracji, zapytanie, detale, porównanie i opis. Bez migracji. Wycofanie przez poprzednie wdrożenie Workera z zasobami.

Lokalny Chrome z syntetycznym projektem, 320, 390 i 1366 px, przegląd zrzutów, otwarcie okładki i trzeciego ujęcia, licznik oraz Escape. Bez fizycznego telefonu.

## Przeglądarka zdjęć · Pełny kadr 02

TEST V2, zdjęcia publicznej realizacji oraz galerii. Na telefonach całe zdjęcie w dostępnym obszarze, powiększenie na żądanie. Miniatury, strzałki i gesty. Opcje zdjęcia prowadzą do dotychczasowych działań galerii. Tryb spotkania bez zmian. Bez migracji. Wycofanie przez poprzednie wdrożenie Workera z zasobami.

Lokalny Chrome z syntetycznym projektem, 320, 390, 844 poziomo i 1366 px, miniatury, klawiatura, zoom, zamykanie i opcje galerii. Bez prób na urządzeniu fizycznym.

## Typografia okładki i przeglądarki

Zmniejszono podpis fotografii i nagłówek pojedynczej realizacji, zacieśniono odstępy na okładce. Lokalny Chrome 320, 390, 844 poziomo i 1366 px, długa nazwa, miniatury, zoom i opcje galerii. Przy 1366 px nagłówek 55 px i podpis 33 px, przy 390 px odpowiednio 33 i 20 px. Bez zmian kadrowania i danych.

## Moje inspiracje · Album inspiracji 01

Menu pokazuje czerwone serce przy niepustej kolekcji. W albumie i przy zdjęciu można zaznaczyć kilka detali oraz dopisać wspólną notatkę do danej inspiracji. Poprzednie pojedyncze wybory pozostają czytelne. Lista trafia do istniejącego pola like (do 150 znaków) po zgodzie na przekazanie notatek. Bez migracji. Wycofanie przez poprzednie wdrożenie z uwzględnieniem dawnego limitu 50 znaków.

Lokalny Chrome 320, 390 i 1366 px, 9 zaznaczeń, przeładowanie, usuwanie, kolor serca, formularz i odczyt dwóch detali w panelu. Bez testu fizycznego telefonu.

## TEST V2 · Menu i hierarchia nagłówków · 18.12.2026

- Link w „O pracowni” nosi nazwę „Zobacz realizacje” i prowadzi do galerii.
- W menu Immersive (desktop i telefon) Oferta znajduje się przed Realizacjami. Zmiana obejmuje wspólny nagłówek podstron.
- Tytuł galerii na desktopie oraz nazwy kategorii w głównej Ofercie mają skalę nagłówka „O pracowni”. Mobilny tytuł galerii i demonstracje typografii pozostawiono bez zmian. W głównej Ofercie zmniejszono też nazwy kategorii na telefonie.
- Układ galerii, mechanizm albumu, dane i integracje bez zmian.

## Moje inspiracje · czytelne okno

Wyśrodkowany album przyciemnia całą stronę wraz z menu. Zamknięcie przyciskiem, Escape lub kliknięciem tła. Szerokość dostosowana do liczby pozycji. Na komputerze pojedyncza pozycja ma opis obok zdjęcia. Mniejsze nagłówki w albumie, zachowana hierarchia pozostałych nagłówków z 4b8ee3c.

Lokalne próby okna 320, 390, 800, 1366 i 1920 px, pojedyncza i wielokrotna kolekcja, zapis preferencji, ponowne otwarcie. Test nawigacji i typografii 320, 390, 800, 1280 i 1600 px w Chrome. Bez fizycznego telefonu. Bez migracji.

## TEST V2 · Równa skala nagłówków desktopowych

Główne nagłówki sekcji na żywej stronie głównej i tytuł galerii korzystają z jednej skali desktopowej. Bez zmian w kroju, nagłówku HERO, wielkości na telefonie oraz w wariantach projektowych.

Desktop TEST V2: nagłówki strony głównej przeszły na Cormorant Garamond 500. Zachowano uzgodnioną skalę, kursywę oraz wygląd mobilny.

## TEST V2 · Inspiracje w galerii

Panel → Realizacje → Dodaj zdjęcia → Dodaj jako → Inspiracja aranżacyjna. Zdjęcia są od razu widoczne wyłącznie w podpisanej sekcji inspiracji w tej samej galerii. Opis jest opcjonalny. Nie można grupować ich jako prac VikiMeble ani wybrać w bibliotece publikacji na Facebooku. Bez zmian bazy i migracji: użyto istniejącego oznaczenia przykładowego zdjęcia. Oznaczenia historyczne, dane oraz istniejące projekty oznaczone DEMO pozostają bez zmian.

## TEST V2 · Automatyczny pokaz Oferty

Domyślnie kategorie zmieniają się co 5 sekund, tylko gdy Oferta jest widoczna. Panel → Ustawienia → Oferta · Spacer po domu: przełącznik i odstęp 3–30 sekund. Strzałki, nazwy kategorii i gesty pozostają ręczne. Wybór ręczny zatrzymuje obrót do wznowienia; fokus, najechanie na opis i ukryta karta również go wstrzymują. Ograniczony ruch startuje bez automatyki. Ustawienia zapisują się w istniejącym JSON bez migracji.

Nagłówek „Inspiracje aranżacyjne” odpowiada krojem, rozmiarem i kursywą tytułowi „Realizacje pracowni”; semantycznie pozostaje nagłówkiem sekcji.

## Pulpit · Centrum dowodzenia i plan dnia
Od 901 px domyślnie tablica, poniżej plan dnia. Przełącznik działa w obu kierunkach. Karta otwiera sprawę. Przeciąganie proponuje status do zatwierdzenia w dotychczasowym formularzu. Widok aktywny pomija zakończone i zamknięte, dostępne przez filtr. Bez migracji. Lokalnie npm ci --ignore-scripts i node check-local.mjs OK. Chrome z danymi demo 320/390/1366 px, przełączanie, wyszukiwanie, otwarcie sprawy, formularz dodawania i przeniesienie z potwierdzeniem. Bez testu na fizycznym urządzeniu. Następnie kontrola TEST V2 po CI.

## TEST V2 · Moje inspiracje z każdej strony

Serce we wspólnym menu otwiera ten sam album na bieżącej stronie: w galerii, kategorii, realizacji, wizytówce i na stronie głównej, także w trakcie wpisywania zapytania. Wspólny komponent zachowuje dotychczasowe dane localStorage, udostępnianie bez notatek oraz powrót fokusu po zamknięciu. Niezapisane pola formularza nie zmieniają się od otwarcia lub zamknięcia albumu. Bez migracji.

## Pulpit · trzy widoki i szybkie działania
Tablica, Plan dnia i Kalendarz są rozłączne. Najbliższe terminy znajdują się w Kalendarzu, a status połączeń w Ustawieniach. Menu + Dodaj prowadzi do sprawy, realizacji, pomiaru, posta, opinii i dostępności. Bez zmian bazy. npm ci --ignore-scripts i node check-local.mjs OK. Chrome z danymi demo 320/390/1366 px, wszystkie skróty, widoki i powrót z licznika do wyszukiwania. Bez fizycznego telefonu. Po CI sprawdzić widoki i dostęp na TEST V2.

## TEST V2 · Inspiracje w zapytaniu to niezależna lista

„Zapytaj o wybrane/zapisane” dopisuje pozycje bez duplikatów i zapisuje osobną kopię notatek oraz preferencji w tej karcie przeglądarki. Album pokazuje tylko pozycje jeszcze niedołączone; usuwanie z albumu nie usuwa pozycji z formularza. Z formularza można usunąć każdą pozycję osobno. Notatki i preferencje są wysyłane wyłącznie po zaznaczeniu dotychczasowej zgody. Po potwierdzonej wysyłce lista zapytania jest czyszczona, album pozostaje.

## Karta klienta z pulpitu
Tablica, Plan dnia i Kalendarz otwierają wspólną kartę z następnym krokiem, etapem, rozmowami i historią. Zapis przypomnienia dla nowej sprawy, rozmowy lub umówionego i wykonanego pomiaru podpowiada status. Wysłanie wyceny, przyjęcie zamówienia i zakończenie montażu wymagają potwierdzenia oraz zapisu. Ręczna zmiana ma pierwszeństwo. Cofnij przywraca pola ostatniego zapisu w otwartej karcie przy zgodnej rewizji, z zachowaniem historii rozmów i prośby o opinię. Bez migracji i wysyłek.

Lokalne npm ci --ignore-scripts i node check-local.mjs OK, także pełna ścieżka w qa-local. Chrome na danych syntetycznych 320/390/1366 px, konflikt dwóch kart i przeciąganie. Bez fizycznego telefonu. Przy integracji zmian z develop zsynchronizowano licznik po zapisaniu projektu z albumem. Test liczy jedno wspólne pobranie danych od wejścia do kontaktu do otwarcia albumu. Następny krok po CI to kontrola odczytu na TEST V2.

## Karta klienta · tło
Kliknięcie rozpoczęte i zakończone poza kartą uruchamia tę samą ochronę zmian co Zamknij i Escape. npm ci --ignore-scripts i node check-local.mjs OK, w tym anulowanie i potwierdzenie zamknięcia z notatką. Po CI sprawdzić odczyt na TEST V2. Bez zmian kalendarza.

## Kalendarz pracowni
Pulpit → Kalendarz. Kliknij dzień i wybierz + Termin, rodzaj i sprawę. Zatwierdź w karcie. Miesiąc i plan dnia są obok siebie na komputerze i jeden pod drugim na telefonie. Zakres dzień/tydzień/miesiąc, filtry i ostrzeżenia o kolizji zapisanych pomiarów i montaży. Na sprawę jeden termin każdego rodzaju. Przypomnienia są w panelu, bez powiadomień zewnętrznych. Montaż i opcjonalna godzina kontaktu w istniejącym JSON lead_work.meeting, bez migracji i masowych zapisów. Starsze klienty zapisujące przez nowy Worker nie kasują montażu. Przed powrotem do starszego Workera zabezpieczyć dane, bo stary zapis pomiaru nie zachowuje nowych pól.

Testy lokalne na syntetycznych danych w Chrome 320/390/1440, przełożenie i odwołanie, kolizja oraz izolowany pełny check-local.mjs OK. Po CI sprawdzić przełączanie miesiąca, dzień, zakres i planowanie na TEST V2 bez zapisu.

## TEST V2 · Edycja detali i notatek do zapytania

Każda pozycja w formularzu ma „Edytuj inspirację”. Zmiana dotyczy tylko tej pozycji w aktualnym zapytaniu i nie zmienia albumu. Preferencje można przekazać odrębnym, domyślnie odznaczonym wyborem. Nowa „Notatka do zapytania” kopiowana jest po dołączeniu i trafia do wysyłanego zapytania, chyba że klient ją zmieni lub usunie w formularzu. Starsza prywatna notatka nie jest przekazywana automatycznie; klient może jawnie skopiować ją do nowego pola. Starsze zapisane sprawy pozostają bez zmian. W albumie wybór detali otwiera osobną listę przy pozycji, bez rozszerzania okna w przeglądarkach obsługujących Popover.

## Karta kontekstowa z pulpitu
Status edytowany na miejscu, jedno zadanie na ekranie, Wstecz z ochroną zmian, treść do skopiowania i szkic w programie pocztowym, wycena i historia. Kalendarz w karcie ostrzega o nakładaniu zapisanych terminów (w tym bufor pomiaru), bez blokady współbieżnego rezerwowania innych spraw. Bez migracji. Cofnij dotyczy pól i statusu ostatniego zapisu, zachowuje historię rozmów i oznaczenie prośby o opinię.
npm ci --ignore-scripts, node check-local.mjs oraz lokalny Chrome na danych demo 320/390/1366 px OK. Bez fizycznego telefonu i bez wysyłek. Po CI sprawdzić w TEST V2 bez zapisu.

## TEST V2 · Karta klienta: układ i zapis statusu
Na pulpicie pasek postępu jest nad imieniem, a kliknięcie imienia otwiera dane. Pełne zapytanie jest bez etykiety, bezpośrednio pod kategorią i miejscowością, z małym przyciskiem „Zapytanie i materiały”. Przypomnienie pozostaje w przewijanym nagłówku karty. Napisz i Zadzwoń są dostępne tylko przy odpowiednim kontakcie. Rozmowa pokazuje ostatnią notatkę i pozwala dodać następną. Montaż jest pod Wyceną, historia rozwinięta na dole. Wybór statusu na karcie zapisuje go od razu; po zapisie karta wraca do góry, nadal można cofnąć ostatnią zmianę. Formularze notatki, pomiaru, wyceny i montażu nadal wymagają zapisu własnych pól. Bez zmian bazy i wysyłek.

Test karty objął Chrome na szerokościach 320, 360 i 1366 px, zapisy i cofnięcie, odrzucony zapis statusu oraz osoby tylko z numerem lub tylko z e-mailem. Dane syntetyczne, bez używania skrzynki ani telefonu.

## TEST V2 · Widoczność danych DEMO
Panel → Ustawienia → Dane testowe (DEMO). Dwa niezależne przełączniki oraz „Zapisz widoczność”. Wyłączenie realizacji oznaczonych slugiem demo-v2- ukrywa je i ich zdjęcia w panelu, galerii, na stronie głównej i pod bezpośrednimi adresami. Przykładowe zdjęcia stałych sekcji wystroju nie są realizacjami i pozostają bez zmian. Wyłączenie zapytań ukrywa oznaczone ręczne przypadki testowe bez prawdziwego e-maila w zapytaniach, na pulpicie, w kalendarzu i statystykach. Ponowne włączenie przywraca widoczność bez zmiany statusów, notatek ani publikacji. Domyślnie obie grupy widoczne. Ustawienia dotyczą całego TEST V2, nie pojedynczej przeglądarki. Bez migracji i bez wpływu na produkcję.

## TEST V2 · Krótkie efekty i informacja zwrotna w panelu
Realizacje: przycisk dodawania pokazuje numer przygotowywanego zdjęcia, a podczas wysyłki stan bez fikcyjnych procentów. Wynik lub błąd jest pod przyciskiem; nieudany zapis nie usuwa wybranych plików. Przy dłuższym pierwszym wczytywaniu galerii pokazują się szkielety kafelków, a wyszukiwarka po tytule lub opisie zostaje widoczna. Pulpit: prowadnica aktywnego widoku przesuwa się między Tablicą, Planem dnia i Kalendarzem. Karta klienta: menu rozwija się od „···”; Escape zwraca fokus na przycisk. DEMO: animowana kontrolka zachowuje obsługę klawiaturą i osobny zapis. Ustawienie systemowe ograniczenia ruchu wyłącza efekty. Nie zmieniano usuwania, danych, kolejności publikacji ani Facebooka.

## TEST V2 · Kontakt i szkic formularza
Telefon i e-mail widoczne jednocześnie, bez wybierania kanału. Klient podaje co najmniej jedną poprawną metodę, obie są zapisywane, jeśli je poda. Przy braku kontaktu formularz pokazuje komunikat przy polach; API sprawdza to niezależnie.

Wiadomość, dane kontaktowe, szczegóły projektu, zaznaczone inspiracje i do trzech przygotowanych zdjęć zostają w tej samej karcie po odświeżeniu i po dołączeniu kolejnej inspiracji. Zapisywany szkic jest lokalny dla karty, nie trafia do pracowni przed wysłaniem. Potwierdzenie przyjęcia czyści szkic, załączniki oraz wybór w wiadomości, ale nie usuwa albumu zapisanych inspiracji. Błąd lub brak potwierdzenia nie kasuje szkicu; ponowienie nie tworzy duplikatu. Zdjęcia trafiają do szkicu po przygotowaniu; jeśli przeglądarka nie pozwoli ich zachować lub odświeżenie nastąpi w trakcie, formularz prosi o ponowny wybór.

Test Chrome w izolacji: brak kontaktu, e-mail, telefon, oba pola, utracona odpowiedź i ponowienie po odświeżeniu, dołączenie kolejnej inspiracji z galerii, przywrócenie kompletu pól i zdjęcia, osobna karta oraz pusty formularz po przyjęciu. Bez rzeczywistych wysyłek i bez zmian bazy.

## TEST V2 · Krótkie Cofnij i podpisy materiałów
Potwierdzenie po zapisie pokazuje się jako nakładka przy górnym nagłówku karty, bez zmiany wysokości formularza. Znika po 10 sekundach, chyba że działanie ma fokus klawiatury lub wskaźnik jest na Cofnij. Otwarcie innego podwidoku ukrywa nakładkę; powrót nie wydłuża czasu. Sam zapis, ochrona współbieżności oraz zakres cofania pozostają bez zmian. W materiałach karta i skrzynka rozdzielają etykiety Realizacja/Zdjęcie, Co się podoba i Notatka klienta.

## TEST V2 · Statusy po rozmowie i pierwszym otwarciu
Ręczne „Dodaj sprawę po rozmowie” zapisuje status „W trakcie rozmowy”, także jeśli od razu ustawiono przypomnienie. Zapytanie z formularza pojawia się jako „Nowe”; przy pierwszym otwarciu w karcie lub skrzynce przechodzi na „Do kontaktu”. Jest to osobny wpis w historii; równoległe otwarcie lub ponowne wejście po ręcznym cofnięciu do „Nowe” nie powtarza przejścia. Samo otwarcie pulpitu, kliknięcie telefonu i przygotowanie e-maila nie są rozmową. „Wysłana wycena” nadal wymaga potwierdzenia. Odwołany pomiar daje „Umów ponownie”; nowa data i godzina są wymagane, poprzedni termin jest opisany, miejsce pozostaje, a zapis aktualizuje kalendarz bez cofania późniejszego etapu.

## Galeria – poprawki robocze
Karta z opisem, punkty na zdjęciu i chmurki, wymiana kadru oraz ponowienie po błędzie. Lokalnie Chrome 320/390/1366, test opóźnienia i błędu, qa-local zaliczył punkty, dotyk, Escape, kontakt i filtry. Pierwsza pełna regresja zatrzymała się na teście dawnego odsyłacza. Po poprawkach przed publikacją powtórzyć node check-local.mjs, sprawdzić develop i CI. Bez wdrożenia.

## Dymki detali · lokalnie
Korekta położenia po zoomie i przewijaniu, przejście kursorem do opisu i ochrona fokusu. Zachowany zapasowy widok punktów. npm ci --ignore-scripts offline OK. node qa-photo-pins.mjs OK w Chrome 390/1366 px, syntetyczny dotyk, klawiatura, Escape i zoom. check-local.mjs przeszedł detale w qa-flow, ale zakończył się kodem 1 po CSV, bez końcowego wyniku samouczka (prawdopodobny limit 240 s). Do sprawdzenia osobno qa-local.mjs. Bez fizycznego telefonu, push i wdrożenia.
