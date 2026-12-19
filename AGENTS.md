## Wspólny warsztat TEST V2 · 20.12.2026

Źródło kodu to gałąź develop w repozytorium Kamil-Fron/web-site-jedziniak. Na komputerze właściciela otwieraj bezpośrednio C:/Users/Dom/Documents/VikiMeble, nie starsze kopie VikiMeble-test ani VikiMeble-v3. Codex i Antigravity mają korzystać z tego samego katalogu, ale nie powinny zapisywać zmian jednocześnie. Przed edycją sprawdź stan Git i nie nadpisuj zmian drugiego narzędzia.

Jedynym wspólnym podglądem do pracy jest vikimeble-podglad-v2.bobekam.workers.dev. Do wdrożenia używaj tylko npm run deploy:test z lokalną, ignorowaną konfiguracją .v2.json. Najpierw wykonaj npm run deploy:test -- --dry-run. Nie wdrażaj przez samą komendę wrangler deploy ani przez konfiguracje ze starych folderów. Starsze Workery i bazy pozostają nietknięte.

Lokalnie odtwarzaj problem i testuj na osobnych danych syntetycznych. GitHub zapisuje sprawdzone etapy i uruchamia testy, ale zwykły push nie wdraża strony. Na TEST V2 publikuj dopiero sprawdzoną partię, po zgodzie na jej zakres. Nie włączaj automatycznego wdrażania na push.

## Zatwierdzony kierunek wizualny · 17.12.2026

Właściciel wybrał **03 — Immersive Premium**. Wzorzec to /design/hero-03. Na TEST V2 strona główna korzysta z tego samego szablonu, typografii, stylów i sterowania. Zachowuj układ, proporcje, wersję mobilną oraz wszystkie trzy demonstracje do końca przebudowy. Kolejne sekcje wymagają odrębnego projektu. Nie publikuj wizualizacji AI jako prac wykonanych przez pracownię.

> TEST V2 · 17.12.2026 · [Odbiór, testy, integracje i następne kroki](ODBIOR_V2.md). Publiczny podgląd bez Basic, noindex, panel i prywatne załączniki za logowaniem. Poniższe wpisy o wymaganym Basic i wcześniejszych wersjach mają charakter historyczny. Pozostałe ograniczenia bezpieczeństwa obowiązują.

# Instrukcja dla agentów VikiMeble

## Od czego zacząć
1. Odczytaj README.md, PROGRESS.md, ARCHITECTURE.md i ostatnie wpisy w TEST_REPORT.md. Następnie przeczytaj dokumenty dotyczące zadania.
2. Ustal gałąź, aktualny commit i niezatwierdzone zmiany. Sprawdź, czy otwarty katalog zawiera Worker i stage-public, czy tylko starsze docs/ i server/. Obie wersje nie są wymienne.
3. Nie zaczynaj od początku. Kontynuuj najbliższe niezamknięte zadanie z PROGRESS.md, po sprawdzeniu kodu. Przy rozbieżności kodu, rejestru wdrożenia i dokumentacji zapisz fakty, a nie domysły.

## Granice zmian
- Nie zmieniaj starego GitHub Pages, tras, domen, trybu dostępu, hostingu ani działającej konfiguracji bez osobnej autoryzacji.
- Pracuj w kopii lub osobnej gałęzi. Zachowuj historię Git, dane, adresy i identyfikatory zdjęć. Bez force-push, rozległego resetu i kopiowania aktualnej bazy do repozytorium.
- Używaj syntetycznych zdjęć i adresów example.invalid. Nie wysyłaj realnych postów, e-maili ani wiadomości do klientów w testach. Nie włączaj rozliczeń.
- Repozytorium jest publiczne. Nie zapisuj sekretów, prywatnych dokumentów, danych klientów, plików środowiskowych, danych D1, eksportów, zdjęć z zapytań i kopii całego dysku. Nazwy zmiennych i neutralne przykłady są dozwolone.
- Zachowaj autoryzację admina po stronie serwera, osobne zabezpieczenie podglądu, nieindeksowanie podglądu i prywatny dostęp do załączników. Żadne zdjęcie z formularza nie może trafić do publicznej galerii ani do Facebooka.
- Zachowaj kremowe tło, butelkową zieleń, szeryfowe nagłówki, spokojny układ, dwie ścieżki formularza i prostotę na telefonie. Nie przedstawiaj zdjęć przykładowych, wpisów próbnych i ilustracji jako realizacji lub opinii klientów.
- Nie rozbijaj już działającego mechanizmu na drugi równoległy system. Nie przebudowuj strony generatorem, dopóki nie zweryfikujesz, że nie cofnie ręcznych poprawek.
- Po pracy zapisz zakres, testy faktycznie wykonane, ograniczenia i następny krok. Nie oznaczaj za zweryfikowane czegoś sprawdzonego tylko na atrapach.

## Aktualizacja po synchronizacji · 16.12.2026

Rozwój odbywa się na develop. Źródłem aplikacji są worker.mjs, jego moduły, migracje SQL i stage-public. GitHub Pages na main i archiwum/github-pages-2025 pozostaje historyczny. Starsze wpisy opisują stan przed synchronizacją. W sprawach wersji i wdrożeń pierwszeństwo ma DEPLOYMENT_REPORT.md.

Przed wdrożeniem uruchom npm ci --ignore-scripts i node check-local.mjs. Testuj w izolacji. Celem zmian testowych jest wyłącznie vikimeble-podglad-v2 z własną bazą D1, logowaniem do panelu i noindex. Widok publiczny TEST V2 jest dostępny bez Basic zgodnie z decyzją właściciela. Nie zmieniaj trybu dostępu w innych środowiskach. Bez publikacji, wiadomości i automatycznych migracji. Produkcja, domeny i zmiany w poprzednim podglądzie wymagają osobnej decyzji właściciela.

