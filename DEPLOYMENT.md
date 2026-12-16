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
