## Zatwierdzony kierunek wizualny · 17.12.2026

Właściciel wybrał **03 — Immersive Premium**. Wzorzec to /design/hero-03. Na TEST V2 strona główna korzysta z tego samego szablonu, typografii, stylów i sterowania. Zachowuj układ, proporcje, wersję mobilną oraz wszystkie trzy demonstracje do końca przebudowy. Kolejne sekcje wymagają odrębnego projektu. Nie publikuj wizualizacji AI jako prac wykonanych przez pracownię.

> TEST V2 · 17.12.2026 · [Odbiór, testy, integracje i następne kroki](ODBIOR_V2.md). Publiczny podgląd bez Basic, noindex, panel i prywatne załączniki za logowaniem. Poniższe wpisy o wymaganym Basic i wcześniejszych wersjach mają charakter historyczny. Pozostałe ograniczenia bezpieczeństwa obowiązują.

# VikiMeble · develop

Aktualna aplikacja to Cloudflare Worker z D1 i Workers Static Assets. Historyczny GitHub Pages i Express pozostają w historii main oraz na archiwum/github-pages-2025. Ta gałąź nie służy do publikacji produkcyjnej.

## Wspólny warsztat TEST V2

Na komputerze właściciela otwieramy C:/Users/Dom/Documents/VikiMeble na gałęzi develop, zarówno w Codexie, jak i w Antigravity. Publikujemy wyłącznie na [TEST V2](https://vikimeble-podglad-v2.bobekam.workers.dev/), korzystając z lokalnego pliku .v2.json (bez sekretów w Git). Najpierw npm run deploy:test -- --dry-run, następnie npm run deploy:test, tylko po testach i zsynchronizowaniu develop z GitHubem. Nie uruchamiamy migracji przy tym kroku.

## Pierwsze uruchomienie

Użyj Node 24, npm i Chrome. Z katalogu świeżego klonu develop wykonaj poniższe polecenia.

```sh
npm ci --ignore-scripts
node check-local.mjs
```

Jeśli nie masz Chrome, pobierz Chromium przez npx playwright install chromium i ustaw VIKI_CHROMIUM=1. Na Linuksie CI używa playwright install --with-deps chromium. Lokalny test tworzy osobne bazy i syntetyczne obrazy. Działa bez kont Cloudflare i Meta. Zrzuty są prywatnymi plikami w katalogach .qa-local-*.

Podgląd ręczny na Windows w PowerShell

```powershell
$env:VIKI_LOCAL_DATA_DIR = Join-Path $PWD ('.qa-manual-' + [guid]::NewGuid())
$env:VIKI_SHOW_LOCAL_PASSWORD = '1'
node stage-local.mjs
```

Na macOS i Linuksie użyj VIKI_SHOW_LOCAL_PASSWORD=1 VIKI_LOCAL_DATA_DIR="$(mktemp -d)" node stage-local.mjs. Otwórz adres localhost podany przez proces, następnie /login. Login admin, hasło tymczasowe wyłącznie w lokalnej konsoli. Ctrl+C zatrzymuje serwer.

## Wdrożenie

Zasady i stan znajdziesz w [DEPLOYMENT_REPORT.md](DEPLOYMENT_REPORT.md). Migracje 001–012 są wykonywane lokalnie przez stage-local.mjs. Na istniejącym D1 sprawdź stan i wykonaj prywatną kopię przed zmianami. Plik wrangler.test.json jest szablonem bez identyfikatora bazy. Nie wiąż go z bazą poprzedniej aplikacji. Nie uruchamiaj starszego Workera na danych v2.

[Instrukcja dla agentów](AGENTS.md) · [Architektura](ARCHITECTURE.md) · [Postęp](PROGRESS.md) · [Raport](RAPORT.md) · [Testy](TEST_REPORT.md) · [Obsługa](OWNER_GUIDE.md)

Dawne notatki opisują stan w chwili powstania. Nazwy lokalnych kopii i stan sprzed synchronizacji mają znaczenie historyczne. README.github.md jest archiwalnym wprowadzeniem z gałęzi dokumentacji.
