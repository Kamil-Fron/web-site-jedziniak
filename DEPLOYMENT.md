> TEST V2 · 17.12.2026 · [Odbiór, testy, integracje i następne kroki](ODBIOR_V2.md). Publiczny podgląd bez Basic, noindex, panel i prywatne załączniki za logowaniem. Poniższe wpisy o wymaganym Basic i wcześniejszych wersjach mają charakter historyczny. Pozostałe ograniczenia bezpieczeństwa obowiązują.

# Lokalnie, podgląd i wydanie

## Właściwa kopia
Jeżeli checkout nie zawiera worker.mjs, stage-local.mjs i stage-public/, nie jest aktualną kopią Workera. Kod historycznego GitHub Pages nie zastępuje źródeł Cloudflare. Do czasu zweryfikowanego importu otwórz lokalną kopię Windows w Codexie. Nie przenoś tajnych plików konfiguracji do innego środowiska.

## Start lokalny
1. Sprawdź Node 24, zawartość katalogu i instrukcję AGENTS.md.
2. Ustaw VIKI_LOCAL_DATA_DIR na świeży, oddzielny katalog testowy. Uruchom node stage-local.mjs. Lokalny adapter powinien podać adres, na którym słucha. Użyj danych syntetycznych. Nigdy nie używaj eksportu produkcyjnego jako skrótu do testów.
3. Uruchom node stage-smoke.mjs, node settings-smoke.mjs i node facebook-publish-smoke.mjs, jeśli te skrypty są w aktualnym checkout. Dodaj test właściwy dla zmiany. Projektowe testy poza nim są wspomniane w TEST_REPORT.md.
4. Starsze generatory wyglądu mogły odtworzyć pliki stage-public/ i nadpisać poprawki. Nie uruchamiaj ich rutynowo.

## Import źródła do repozytorium
- Porównaj ostatnią wdrożoną wersję z lokalnymi zmianami i rozdziel je w Git. Ustal, czy istnieje niezatwierdzona praca użytkownika.
- Importuj z jawnej listy dozwolonych źródeł: pliki aplikacji i testów, właściwe zasoby bez prywatnych zdjęć, migracje bez danych, zanonimizowane przykłady konfiguracji. Wyłącz efekty uboczne po imporcie. Nie przenoś prawdziwej konfiguracji wdrożeniowej, kopii historii przeglądarki, zdjęć mieszkań, logów, baz, eksportów ani tajnych plików.
- Przed commitem przejrzyj cały diff, przeskanuj go pod kątem sekretów i danych osobowych, sprawdź zależności licencyjne assetów. Stosuj osobną gałąź do importu i chroń stare GitHub Pages. Sprawdź workflow przed zmianą main. Repozytorium nie staje się zgodne z Workerem tylko dlatego, że zawiera te dokumenty.

## Wdrożenie i wycofanie
Sam import do GitHuba nie jest zgodą na wdrożenie. Przed osobno zatwierdzonym wdrożeniem sprawdź konto i nazwę Workera, tryb podglądu, target D1 oraz aktywną wersję. Zachowaj kopię wcześniejszego źródła, identyfikator wdrożenia i znacznik bazy. Ewentualny eksport D1 trafia wyłącznie do uprawnionej, prywatnej lokalizacji, nigdy do GitHuba. Najpierw uruchom migrację na izolowanej bazie; zmiany zdalne mają być możliwie addytywne. Odczytaj rzeczywistą konfigurację przed użyciem Wrangler i zawsze odróżniaj operację lokalną od zdalnej. [Dokumentacja D1/Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/d1/).

Po wdrożeniu sprawdź hasło podglądu, noindex, zalogowanie, formularz, ochronę załączników, brak publikacji z formularza i brak zmian starej witryny. Jeśli wynik odbiega od oczekiwań, przywróć poprzednią kompatybilną wersję kodu; wycofanie kodu nie cofa bazy. Przywracania bazy nie uruchamiaj automatycznie, bo może skasować nowsze zgłoszenia. Zapisz wyniki i wersje w TEST_REPORT.md.

## Nowy stan roboczy · 16.12.2026

### Uruchomienie na Windows

Użyj Node 24, w tym środowisku testowano 24.22.3. Z głównego folderu uruchom w PowerShell następujące polecenia. Ostatnie polecenie uruchamia lokalny podgląd z losowym hasłem pokazywanym tylko w Twojej konsoli. Nie udostępniaj zrzutu konsoli.

```powershell
$env:VIKI_LOCAL_DATA_DIR = Join-Path $PWD ('.qa-manual-' + [guid]::NewGuid())
$env:VIKI_SHOW_LOCAL_PASSWORD = '1'
$env:VIKI_LOCAL_PASSWORD = ''
$env:VIKI_PORT = '0'
node stage-local.mjs
```

Zaloguj się jako admin pod wypisanym adresem /login. Ctrl+C zatrzyma proces. Ponowne wywołanie samego node stage-local.mjs w tym samym oknie zachowa katalog danych i nada nowe hasło. npm start dotyczy poprzedniej aplikacji. Polecenie node check-local.mjs uruchamia osobne bazy i syntetyczne scenariusze. Chrome i moduł playwright muszą być dostępne dla Node. W tej instalacji użyto środowiska Codex. Nie uruchamiaj samodzielnie stage-smoke.mjs z ustawionym VIKI_TEST_URL.

### Kopia i odzyskiwanie

1. **Lokalnie** zatrzymaj serwer. Zachowaj osobno źródła i pełny katalog VIKI_LOCAL_DATA_DIR w prywatnym miejscu poza repozytorium i stage-public. Uwzględnij test.sqlite, pliki towarzyszące i media. Przy pierwszym przejściu starszej niepustej bazy do nowego schematu stage-local wykonuje też kontrolowaną kopię before-studio-*.sqlite w tym samym katalogu. Kopia na tym samym dysku nie chroni przed uszkodzeniem dysku.
2. **Przed jakąkolwiek zmianą D1** sprawdź środowisko, nazwę, powiązania, historię migracji i wersję Workera. Zapisz identyfikator wdrożenia i znacznik odzyskiwania. Wstrzymaj zapisy na czas spójnej kopii. W autoryzowanym środowisku przygotuj prywatny eksport D1 i odtwórz go w odizolowanym środowisku z kontrolą liczby rekordów i integralności zdjęć. W razie użycia odrębnego magazynu skopiuj go osobno. Nie wpisuj danych do dokumentacji publicznej.
3. **Próba wydania po osobnej zgodzie** wymaga potwierdzenia schematu 001–006, potem kolejno 007-projects, 008-leads, 009-studio, 010-reviews, 011-covers i 012-delivery. Nie stosuj ponownie historycznych danych testowych 004 w produkcji. Przygotuj podgląd na osobnym celu i z osobnymi sekretami, z wyłączonymi wysyłkami. Worker musi objąć routing przed zasobami statycznymi. Zachowaj Basic i noindex. Sprawdź odmowę bez autoryzacji, logowanie, formularze i materiały ukryte. Nie uruchamiaj generatorów. Nie zmieniaj domen. Dotychczas nie przeprowadzono tej próby w chmurze.
4. **Wycofanie** wymaga pary kod i dane. Stary Worker czyta wszystkie photos i nie zna szkiców ani kosza. Nie kieruj go na nowszą bazę. Wstrzymaj ruch, zabezpiecz nowe wpisy, odtwórz w oddzielnym miejscu zgodną kopię źródeł i bazy sprzed zmian. Zabezpiecz lub przenieś późniejsze zgłoszenia i ręcznie uzgodnij widoczność zdjęć. Po kontroli przełącz tylko potwierdzony cel. Nie kasuj bazy z nowszymi zapisami. Lokalna .backup-viki-01 zawiera zmieniane źródła sprzed sesji, nie jest eksportem D1 ani kompletnym klonem.

## Aktualizacja po synchronizacji · 16.12.2026

Rozwój odbywa się na develop. Źródłem aplikacji są worker.mjs, jego moduły, migracje SQL i stage-public. GitHub Pages na main i archiwum/github-pages-2025 pozostaje historyczny. Starsze wpisy opisują stan przed synchronizacją. W sprawach wersji i wdrożeń pierwszeństwo ma DEPLOYMENT_REPORT.md.

Przed wdrożeniem uruchom npm ci --ignore-scripts i node check-local.mjs. Testuj w izolacji. Dozwolonym celem testowym jest wyłącznie chroniony vikimeble-podglad-v2 ze swoją D1, Basic, osobną sesją admina i noindex. Bez publikacji, wiadomości i automatycznych migracji. Produkcja, domeny i zmiany w poprzednim podglądzie wymagają osobnej decyzji właściciela.

Na develop npm start uruchamia teraz stage-local.mjs. Wpisy dotyczące npm start i Express odnoszą się do katalogu historycznego.
