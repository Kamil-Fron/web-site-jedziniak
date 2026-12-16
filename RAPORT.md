# VikiMeble · raport z rozwoju lokalnego

16 grudnia 2026 · Node 24, SQLite i Chrome · bez wdrożenia, git push, płatnych usług i rzeczywistych publikacji.

**Stan prac.** W lokalnej wersji można przejść od utworzenia realizacji do wyboru inspiracji, wysłania zapytania, przygotowania pomiaru i zapisania szkicu posta. Część dalszych wymagań pozostaje otwarta. Aktywny podgląd w internecie nie był zmieniany ani używany do testów.

## Co zastano i zachowano

W katalogu są dwie generacje aplikacji. Aktualna wykorzystuje Worker, D1, Static Assets i ręcznie dopracowany stage-public. Wersja historyczna docs i server pozostała bez zmian. Brak .git uniemożliwia ustalenie commita i porównanie zmian użytkownika względem gałęzi. Zachowano oryginalny README.md. Szczegóły są w [audycie](PROJECT_AUDIT.md).

Pozostały zakładki kategorii, kremowe tło, zielone akcenty, nagłówki, układ strony, etapy pracy, materiały, osobne zdjęcie pracowni, opinie, obie ścieżki kontaktu, kontrola rewizji, autoryzacja panelu, ochrona podglądu oraz możliwości publikacji przy dodawaniu i później. Generatorów nie uruchamiano.

## Co można teraz zrobić

| Perspektywa | Najważniejsza zmiana |
| --- | --- |
| Klient z polecenia | Może otworzyć konkretną realizację, zapisać kontakt vCard, pokazać wizytówkę z QR i przekazać kolekcję bez notatek. |
| Klient na telefonie | Przegląda zdjęcia z miniaturami, punktami i porównaniem. Wybiera projekt lub zdjęcie, dodaje preferencje, przechodzi do formularza z kategorią. Może wybrać telefon bez e-maila. Uwagi wymagają zaznaczenia. |
| Piotr po montażu | Może utworzyć szkic z kategorii i zdjęć, ustawić kadr, kolejność i okładkę, dodać opis później. Zdjęcia pojedyncze nadal działają. Kosz pozwala je odzyskać. |
| Piotr przy zapytaniach | Widzi pulpit, terminy i stan e-maila. Może filtrować wczytane sprawy, rejestrować dziewięć statusów, notatki, przypomnienia, korzystać z szablonów, archiwum i eksportu. Dane historycznego inbox zachowano osobno na tej samej liście. |
| Piotr przed pomiarem | Z pulpitu otwiera sprawę, pobiera plik kalendarza i może przygotować wydarzenie Google. W osobnej karcie pokazuje tylko wybrane publiczne projekty. Po spotkaniu może przypisać wybór do notatki. |
| Administrator | Ma szkice, podgląd i historię publikacji, kontrolę dostępności, raporty zdarzeń, okładki, źródła opinii i kod QR. Dla oferty pokazuje się potwierdzony materiał albo ilustracja. |

## Kontrola jakości

Zastąpiono uszkodzone ilustracje podczas awarii dostawcy, uporządkowano mobilną nawigację, poprawiono szerokość podglądu posta, dodano obsługę starszych spraw z pulpitu i blokadę nieaktualnych zapisów realizacji. Kategorie strony głównej korzystają z jednego odczytu zbiorczego zamiast pięciu kolejnych żądań. Przy braku opinii sekcja pozostaje ukryta.

Końcowy node check-local.mjs zakończył się pomyślnie. Przeszło 10 testów Node, 8 prób aplikacji, 4 ustawień, oba zestawy Facebooka z atrapami i scenariusz Chrome. Wcześniejszy Worker odczytał kontrolną kopię starej bazy. Szczegóły oraz granice weryfikacji zawiera [raport testów](TEST_REPORT.md).

### Zrzuty z testów

Grafiki VIKI / TEST to syntetyczne próbki użyte wyłącznie w lokalnych bazach. W widokach bazowych wyłączono zewnętrzne żądania, dlatego widać błędy zasobów.




## Co pozostaje i dlaczego

- **Bezpieczne wydanie.** Brak porównania z aktywnym D1. Zmiany SQL 007–012 przetestowano na SQLite, bez chmurowego silnika D1. Potrzebne osobne potwierdzenie środowiska i próba odtworzenia. Nie przełączać starego Workera na nowszą bazę, ponieważ nie filtruje zdjęć szkiców i kosza.
- **Galeria.** Brak odzyskania wyniku po zerwanym połączeniu tuż po zapisie, deduplikacji między partiami i automatycznego czyszczenia kosza. Usuwanie pojedynczego ujęcia z grupy wymaga zaprojektowania bezpiecznej widoczności. Limit grupy 60. HEIC nadal wymaga konwersji. Potrzebne rzeczywiste próby aparatu, gestów i metadanych.
- **Organizacja pracy.** Pulpit pokazuje przypomnienia po otwarciu, bez osobnego rejestru nieprzeczytanych. Brak Web Push, synchronizacji kalendarza i działania offline. Manifest i ikony wymagają próby instalacji. Eksport dotyczy wczytanej listy, nie obejmuje plików. Powiadomienia pocztowe obejmują historię przyjęcia przez API, bez potwierdzeń ze skrzynki.
- **Marketing.** Lokalny generator tekstów opiera się na wpisanych faktach. Brak sieciowego AI, aktywnych adapterów Instagram i Google, automatycznego harmonogramu oraz weryfikacji stanu Meta. W publikacjach wybiera się z 60 najnowszych widocznych zdjęć. Bez danych uwierzytelniających nie potwierdzono publikowania. Nie importowano recenzji.
- **SEO i pomiary.** Linki projektów działają w galerii JS. Pola SEO są zapisane, ale nie generują jeszcze osobnego HTML, canonical, sitemap ani rozszerzonego JSON-LD. Brak pomiaru Core Web Vitals, osobnych plików miniatur i polityki cache produkcji. Zdarzenia liczą działania, w tym rozpoczęcie udostępniania, bez śledzenia osób. Wyniki testowe nie przedstawiają popularności firmy.

## Decyzje właściciela i koszty

Przed premierą potrzebne będą zdjęcia z prawem do publikacji, zgody na opinie, właściwy link do ich wystawiania, docelowe dane firmy i domena, potwierdzone konto Meta, nadawca i odbiorca wiadomości oraz zasady przechowywania załączników i kosza. Warto ustalić, czy potrzebne są płatne funkcje AI i powiadomienia w tle.

Przy lokalnych próbach dodatkowy koszt usług wyniósł **0 zł**. Szablony, ICS, vCard i QR działają bez zewnętrznych usług płatnych. Prognoza dodatkowego kosztu stałego wynosi 0 zł miesięcznie pod warunkiem zmieszczenia się w obecnych bezpłatnych limitach. Nie sprawdzano rachunków ani zużycia konta. Koszt domeny, przechowywania zdjęć, zapisów D1, poczty i opcjonalnych API wymaga danych o ruchu i wybranych planach.

## Uruchomienie i utrzymanie

1. [Uruchomienie, kopia, migracje, wdrożenie i wycofanie](DEPLOYMENT.md#nowy-stan-roboczy--16122026). Lokalnie użyj node stage-local.mjs z osobnym VIKI_LOCAL_DATA_DIR. Pełny test lokalny uruchamia node check-local.mjs.
2. [Instrukcja dla Piotra](OWNER_GUIDE.md) i [stan integracji](INTEGRATIONS.md).
3. [Dokładny punkt wznowienia](PROGRESS.md) i [kolejność prac](ROADMAP.md).

Zrzuty z testów są zachowane prywatnie poza repozytorium. Nowe ujęcia powstaną po uruchomieniu node check-local.mjs.

## Aktualizacja po synchronizacji · 16.12.2026

Rozwój odbywa się na develop. Źródłem aplikacji są worker.mjs, jego moduły, migracje SQL i stage-public. GitHub Pages na main i archiwum/github-pages-2025 pozostaje historyczny. Starsze wpisy opisują stan przed synchronizacją. W sprawach wersji i wdrożeń pierwszeństwo ma DEPLOYMENT_REPORT.md.

Przed wdrożeniem uruchom npm ci --ignore-scripts i node check-local.mjs. Testuj w izolacji. Dozwolonym celem testowym jest wyłącznie chroniony vikimeble-podglad-v2 ze swoją D1, Basic, osobną sesją admina i noindex. Bez publikacji, wiadomości i automatycznych migracji. Produkcja, domeny i zmiany w poprzednim podglądzie wymagają osobnej decyzji właściciela.

