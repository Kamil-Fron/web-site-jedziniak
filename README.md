# VikiMeble

Strona pracowni mebli na wymiar z portfolio, dwoma typami zapytań i panelem administracyjnym. Jej zadaniem jest pokazać zakres pracy i ułatwić pierwszą rozmowę z klientem, szczególnie gdy trafia z polecenia.

## Stan źródeł: 16 grudnia 2026

**Repozytorium na GitHubie nie zawiera jeszcze pełnego źródła wersji Cloudflare.** Dotychczasowy kod na main to starsza wersja GitHub Pages z serwerem Express przygotowanym osobno. Zachowano ją również na [gałęzi archiwalnej](https://github.com/Kamil-Fron/web-site-jedziniak/tree/archiwum/github-pages-2025). Strona Cloudflare jest osobnym, chronionym podglądem z Workerem i bazą D1. Aktualny kod tej wersji był ostatnio dostępny w lokalnej kopii roboczej na komputerze właściciela, poza głównym repozytorium.

Ten zestaw dokumentów opisuje obie wersje i rozróżnia ich zakres. **Dodanie dokumentacji do GitHuba nie oznacza przeniesienia kodu ani danych.** Dokładną lokalną ścieżkę właściciel otrzymuje prywatnie; nie jest utrwalana w publicznym repozytorium.

## Uruchom pracę w Codexie

- Na komputerze zawierającym aktualną kopię otwórz jej folder bezpośrednio w aplikacji ChatGPT/Codex. Wybierz folder zawierający worker.mjs, stage-local.mjs i stage-public. Poproś o odczyt AGENTS.md i PROGRESS.md oraz sprawdzenie stanu przed zmianami.
- Z innego komputera lub środowiska chmurowego wybierz to repozytorium **dopiero po sklonowaniu gałęzi zawierającej zweryfikowany import źródeł Cloudflare**. Obecne main to punkt odniesienia do wersji historycznej, nie do dalszego rozwijania Workera.
- Praca lokalna wymaga Node 24 (w lokalnym adapterze jest node:sqlite). Uruchomienie, testy i oddzielenie środowisk: [DEPLOYMENT.md](DEPLOYMENT.md). Do podstawowej pracy nie potrzebujesz produkcyjnej bazy ani tokenu Meta.

[Instrukcja dla agentów](AGENTS.md) · [Architektura](ARCHITECTURE.md) · [Audyt](PROJECT_AUDIT.md) · [Plan](ROADMAP.md) · [Postęp](PROGRESS.md) · [Decyzje](DECISIONS.md) · [Integracje](INTEGRATIONS.md) · [Wdrożenie](DEPLOYMENT.md) · [Testy](TEST_REPORT.md)
