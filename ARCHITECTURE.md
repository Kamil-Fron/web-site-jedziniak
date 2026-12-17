> TEST V2 · 17.12.2026 · [Odbiór, testy, integracje i następne kroki](ODBIOR_V2.md). Publiczny podgląd bez Basic, noindex, panel i prywatne załączniki za logowaniem. Poniższe wpisy o wymaganym Basic i wcześniejszych wersjach mają charakter historyczny. Pozostałe ograniczenia bezpieczeństwa obowiązują.

# Architektura

## Dwa środowiska, dwa rodzaje źródeł
| Element | Starsza wersja | Aktualny podgląd |
| --- | --- | --- |
| Aplikacja | GitHub Pages, statyczny frontend w docs/; osobny Node/Express w server/ | Cloudflare Workers + Workers Static Assets |
| Kod | main i gałąź archiwalna | Ostatnio potwierdzony na komputerze właściciela, poza repozytorium. Import źródła oczekuje weryfikacji. |
| Stan | Historyczna witryna, bez backendu na GitHub Pages | Chroniony podgląd. Ochrona dostępu do podglądu oraz oddzielna sesja panelu. |

### Aktualna wersja: podział odpowiedzialności
- **stage-public/**: publiczne widoki HTML, CSS i zwykły JavaScript, galerie i kategorie, formularz, widoki logowania i panelu. Frontend pobiera dane przez API Workera. Nie wkładać prywatnych plików do tego katalogu.
- **worker.mjs**: routing, warstwa dostępu, sesje, ustawienia, galeria, opinie, obsługa zapytań i rozdzielenie zasobów publicznych od prywatnych. Ustawienia mają kontrolę rewizji, żeby nie nadpisywać zmian z innej sesji.
- **site-settings.mjs**, **inquiries-v2.mjs**, **facebook-publish.mjs**: walidacja i zapis ustawień; dwa warianty formularza, załączniki oraz powiadomienia; publikacja opcjonalna i ochrona przed duplikatami.
- **stage-local.mjs**: lokalny odpowiednik części chmurowej, izolowana SQLite, pliki statyczne i wyłącznie lokalny HTTP. Nie używać jako produkcyjnego serwera.
- **Migracje SQL**: w ostatnim potwierdzonym wdrożeniu stosowano migracje do 006 włącznie. Numer następnej migracji ustala się dopiero po odczytaniu faktycznych plików i stanu bazy.

### Przechowywanie
- **Cloudflare D1:** ustawienia, metadane galerii, pliki zdjęć dodanych w panelu (BLOB w photo_bytes w znanej konfiguracji), opinie, zapytania, prywatne załączniki, aktualne zdjęcie pracowni, dane sesji, limity i historia publikacji Facebook. Zdjęcia z zapytań mają odrębne przechowywanie i trasę chronioną sesją administratora. Nie pobierać tych tabel do publicznego repozytorium.
- **Workers Static Assets:** pliki strony oraz zasoby dołączone do kodu, np. logo. Część ilustracji demonstracyjnych była pobierana z zewnętrznego źródła, oznaczona jako inspiracja. Stan autentycznych zdjęć trzeba potwierdzić z pracownią.
- **Workers Secrets:** hasła, sekret limitowania, token Meta i ewentualny klucz do dostawcy poczty. W plikach używa się tylko nazw zmiennych. Brak potwierdzonego użycia R2 lub KV w obecnej wersji; sam kod przewidywał opcjonalną alternatywę dla przechowywania galerii.
- **Lokalnie:** testy używają osobnej SQLite, niezależnej od D1 podglądu. Możliwe starsze dane z wcześniejszej aplikacji Express nie stanowią kopii danych D1.

### Przepływy
1. Klient zapisuje zwykłe pytanie albo rozwija zapytanie projektowe. Dane i pliki trafiają do D1. Ewentualny błąd powiadomienia nie usuwa zapisu.
2. Administrator pobiera dane z uwierzytelnionego panelu. Gość podglądu nie może pobrać prywatnych załączników.
3. Galeria i zdjęcie pracowni są odrębne od załączników. Administrator sam wybiera publikację na Facebooku. Żaden formularz klienta nie uruchamia tej funkcji.

## Rozszerzenia lokalne do schematu 012

- 007 tworzy projects, project_photos i photo_archive. gallery_index jest podstawą pełnego widoku administratora. public_photos wyklucza zdjęcia ze szkiców i kosza. projects.mjs waliduje metadane, grupowanie i rewizję. Zmiana kolejności jest transakcją D1 batch. Ścieżki /images/ zachowują nazwy.
- 008 łączy lead_context i lead_work po lead_id ze zgłoszeniami lead_v2. Osobna ścieżka prywatnych załączników wymaga sesji. Zapis pracy używa rewizji. Istniejące inbox pozostaje widoczne w panelu.
- 009 przechowuje post_drafts i dzienne sumy studio_daily. Panel korzysta z /api/admin/studio. Statystyki mają wymiary dzień, zdarzenie, kategoria i projekt. Flagi DNT i GPC ograniczają rejestrowanie w przeglądarce i API.
- 010 dodaje review_info i review_list, 011 wiąże opublikowane fotografie z okładkami, 012 rejestruje próby powiadomień. Daty raportów i dostępności są liczone według Europe/Warsaw.
- Portal pozostaje bez frameworka. studio-gallery.js obsługuje podstrony, ulubione i prezentację, main.js obsługuje formularz. Zwykłe otwarcie pokazu nie pobiera listy klientów. Lokalna wizytówka korzysta z publicznych danych. Nowe skrypty i migracje nie są częścią starszego generatora strony.

## Aktualizacja po synchronizacji · 16.12.2026

Rozwój odbywa się na develop. Źródłem aplikacji są worker.mjs, jego moduły, migracje SQL i stage-public. GitHub Pages na main i archiwum/github-pages-2025 pozostaje historyczny. Starsze wpisy opisują stan przed synchronizacją. W sprawach wersji i wdrożeń pierwszeństwo ma DEPLOYMENT_REPORT.md.

Przed wdrożeniem uruchom npm ci --ignore-scripts i node check-local.mjs. Testuj w izolacji. Dozwolonym celem testowym jest wyłącznie chroniony vikimeble-podglad-v2 ze swoją D1, Basic, osobną sesją admina i noindex. Bez publikacji, wiadomości i automatycznych migracji. Produkcja, domeny i zmiany w poprzednim podglądzie wymagają osobnej decyzji właściciela.

