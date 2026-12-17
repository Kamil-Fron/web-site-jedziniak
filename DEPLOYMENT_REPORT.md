> TEST V2 · 17.12.2026 · [Odbiór, testy, integracje i następne kroki](ODBIOR_V2.md). Publiczny podgląd bez Basic, noindex, panel i prywatne załączniki za logowaniem. Poniższe wpisy o wymaganym Basic i wcześniejszych wersjach mają charakter historyczny. Pozostałe ograniczenia bezpieczeństwa obowiązują.

# VikiMeble · synchronizacja i wdrożenie TEST

16 grudnia 2026. Bieżące źródło stanowi [develop](https://github.com/Kamil-Fron/web-site-jedziniak/tree/develop). Identyfikator bieżącego commita można odczytać poleceniem git rev-parse HEAD. Pełny raport z identyfikatorami, prywatne zrzuty, dane połączenia i kopie pozostają wyłącznie na komputerze właściciela.

## LOCAL

Środowisko Node 24, npm, Playwright, Chrome i Wrangler 4. Przed synchronizacją wykonano kopię źródeł i danych z użyciem mechanizmu backup SQLite. W pierwotnym folderze brakowało .git. Import przygotowano w osobnym katalogu. Zobacz README.md i TEST_REPORT.md. Testy nie wymagają sekretów. Lokalnie przeszło 10 testów Node, 8 aplikacji, 4 ustawień, oba zestawy atrap Facebooka i Chrome.

## GITHUB

Podstawą jest commit dokumentacji 28fca23422ed4422e63a04357adbeef4aa37c706 pochodzący z historii main i archiwum. Lokalne dokumenty zawierały treść wszystkich dziesięciu dokumentów GitHub. Zachowano je z rozszerzeniami. Starsze strony i serwer pozostają w archiwalnej historii. W develop są wyłącznie źródła obecnego Workera, pliki statyczne, testy, dokumentacja i neutralne szablony. Usunięto z migracji 004 przeniesienie starego potwierdzenia posta. Identyfikator demonstracyjny Meta jest opcjonalną konfiguracją FACEBOOK_DEMO_PAGE_ID. W testach użyto syntetycznych numerów.

## STAGING

Nowy Worker vikimeble-podglad-v2 korzysta z osobnej bazy o tej samej nazwie. Worker obsługuje żądania przed Static Assets. Aktywna jest ochrona Basic, noindex i oddzielna sesja administratora. Nie podłączono rzeczywistych usług wysyłki. Poprzedni Worker i jego D1 pozostały bez zmian. Schemat poprzedniej bazy odpowiada obiektom 001–006, bez tabeli rejestru migracji. Nowa baza przeszła 001–012, quick_check, kontrolę kluczy obcych i rzeczywiste odtworzenie syntetycznego rekordu z punktu Time Travel. Wszystkie dane próbne tej sesji zostały wycofane. Po odtworzeniu zweryfikowano stan pusty i dostęp.

Testy Chrome przeszły dla pulpitu, ochrony sesji, galerii, grupowania i prywatności szkiców, obrotu i kolejności zdjęć, kosza, inspiracji, zgody na notatki, formularza, prywatności załączników, CRM, przypomnienia, pomiaru, ICS, wizytówki i QR, pokazu, szkicu posta, ustawień, opinii i statystyk. Sprawdzono szerokości 360, 390, 430, 768, 1366 i 1920 px. Udostępnianie przetestowano z atrapą interfejsu urządzenia. Brak potwierdzenia dostarczania maili, publikacji, skanowania QR, fizycznych gestów, ręcznego kadrowania na urządzeniu i instalacji mobilnej. Odmowa publikacji przez nieskonfigurowany adapter jest zamierzona.

## Automatyzacja

Wybrano [GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) dla oddzielenia testów bez sekretów i wdrożenia po ich sukcesie. [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) nie jest drugim aktywnym mechanizmem. Testy uruchamiają się przy zmianie develop po zainstalowaniu workflow. Nie ma wdrożeń main ani automatycznego SQL.

Etap wdrożenia jest domyślnie wyłączony. Utwórz chronione środowisko GitHub staging-v2 tylko dla develop. Wymagane są sekrety środowiska CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, TEST_DB_ID, TEST_ORIGIN (HTTPS bez końcowego ukośnika) i TEST_PREVIEW_PASSWORD. Token ma umożliwiać odczyt ustawień i zapis skryptów Workers tylko w wybranym koncie, bez zarządzania domenami i migracjami. Jeżeli token ma szerszy zasięg niż sam Worker, wymagaj przeglądu zmian workflow i autoryzacji środowiska przed uruchomieniem lub użyj wydzielonego konta testowego. Nie kopiuj OAuth Wrangler do CI. Dopiero po tych kontrolach ustaw zmienną repozytorium STAGING_ENABLED na true. Wyłączenie zmiennej blokuje automatyczną publikację. staging-ci.mjs sprawdza istniejące powiązania, wdraża bez zmiany sekretów Workera i sprawdza Basic oraz noindex.

## PRODUCTION

Nie wdrażano. Nie aktywowano płatnych usług. Dodatkowy koszt zakupu 0 zł. Nie potwierdzono faktury ani stanu subskrypcji. Monitoruj [limity D1](https://developers.cloudflare.com/d1/platform/limits/) i [Workers](https://developers.cloudflare.com/workers/platform/pricing/).

## Wycofanie

Wyłącz wdrożenia, zatrzymaj nowe zapisy, wykonaj prywatny eksport oraz zapisz stan wersji i punkt odzyskiwania. Dla tej iteracji można wrócić do korzystania z dotychczasowego chronionego podglądu bez przełączania baz. Dla v2 wybierz uprzednio sprawdzoną zgodną wersję kodu z historii wdrożeń v2. Przy zmianach schematu odtwórz odpowiednią parę kodu i danych, uwzględnij późniejsze zgłoszenia i sprawdź prywatność. [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) ma ograniczoną retencję. Poprzedni Worker nie zna szkiców i kosza. Nigdy nie podłączaj go do bazy v2.

## Aktualizacja TEST V2 · 2.0

Kod [3bc7d35](https://github.com/Kamil-Fron/web-site-jedziniak/commit/3bc7d35984b2f609fee73da2478316ee2dacd790) przeszedł [GitHub Actions](https://github.com/Kamil-Fron/web-site-jedziniak/actions/runs/49898580285). Zadanie test zakończone sukcesem, deploy pominięty. Jedno wdrożenie przez Wrangler na chronioną V2, 100% ruchu tej wersji, bez produkcji, starego podglądu i DNS. Dokładne identyfikatory oraz ścieżki kopii są w raporcie lokalnym. Zmiany po tym commicie ograniczają się do testów i dokumentów. Ustawienia automatyzacji pozostają jak w sekcji powyżej. Skrypt CI dodatkowo sprawdza niedostępność panelu dla gościa, noindex, blokadę mapy i publiczną galerię oraz zapisuje podsumowanie przy powodzeniu.

### Kolejność i odtworzenie

1. Zabezpiecz repozytorium i potwierdź nazwę Workera, binding DB i środowisko testowe. Użyj wyłącznie prywatnej konfiguracji TEST V2. Zachowaj poprzednią wersję, prywatny eksport przez wrangler d1 export z opcją --remote i punkt D1 Time Travel. Sprawdź odtwarzalność kopii w odizolowanej bazie. Eksport zawiera dane prywatne. Nie zapisuj go w repozytorium.
2. Na schemacie 001–012 zastosowano kolejno 013-platform.sql, 014-cases.sql i 015-previews.sql. Dodają tabele i indeksy, zachowują widoki i wcześniejsze rekordy. Poprzedni Worker może czytać stary model. Podczas ewentualnego cofania wstrzymaj zapisy, ponieważ stara wersja nie zna powiązań przywracania z kosza ani nowych zabezpieczeń duplikatów.
3. Uruchom npm ci --ignore-scripts, node check-local.mjs, próbny build Wrangler --dry-run. Sprawdź Actions dla właściwego SHA. Tylko przy pominięciu deploy oraz poprawnych testach wykonaj wrangler deploy --config z prywatną konfiguracją testową. Sprawdź 401 bez Basic, noindex, brak dostępu do admina z samym Basic, logowanie i wersję Workera. Nie powtarzaj aktualnego wdrożenia po samej dokumentacji.
4. Przed QA wykonano kolejny punkt odtworzenia. Po weryfikacji liczników i pochodzenia wpisów przywrócono wyłącznie pusty stan po migracjach. Potwierdzono obecność sześciu nowych tabel, quick_check ok i brak błędów foreign_key_check. Nigdy nie przywracaj takiego punktu po pojawieniu się innych zapisów. Zabezpiecz nowe dane i najpierw porównaj je w osobnej kopii.
5. Przy awarii wybierz zgodną poprzednią wersję w historii dokładnie tego Workera. Nie usuwaj nowych tabel. Odtworzenie danych wymaga oddzielnej decyzji, potwierdzenia zakresu i uzgodnienia późniejszych zmian. Powtórz kontrole ochrony i integralności. Nie łącz baz środowisk.

## Opcjonalny dostęp do TEST V2 bez hasła do strony

`VIKI_PUBLIC_PREVIEW=true` to opcjonalna zmienna tekstowa tylko dla `STAGE_MODE=test`. Pozwala wejść do publicznego podglądu bez Basic. Ustawiaj wyłącznie dla TEST V2 po autoryzacji właściciela, w kopii konfiguracji wdrożeniowej, bez zmiany sekretów, DNS, D1 czy flag wysyłki. Gdy przełącznik jest nieobecny albo ma wartość inną niż `true`, podgląd wciąż wymaga Basic. Repozytoryjny szablon i procedura automatyczna pozostają przy Basic.

Po ręcznym wdrożeniu sprawdź anonimowo: strona główna 200 bez wyzwania Basic i z `noindex`, `/login` 200, `/admin/dashboard.html` przekierowuje do logowania, prywatne API i załączniki 401. Po zalogowaniu zweryfikuj sesję, pulpit i wylogowanie. Nie używaj prawdziwych danych w formularzu testowym.

17.12.2026 · Wdrożenie ręczne TEST V2: kod `b2dacc9`, wersja Cloudflare `440ff993-a274-4ce8-b03d-f5a7cb378684`. Potwierdzono anonimowy dostęp bez Basic do strony i galerii, `noindex`, przekierowanie panelu do logowania oraz odmowę odczytu prywatnego API i zdjęć. W Chrome przy 390 px przewodnik ustawił fokus na właściwej funkcji, a dotknięcie wiersza otworzyło sprawę. Dotychczasowe logowanie i wylogowanie działają. Zachowano tę samą D1 i sekrety, Facebook wyłączony. Bez migracji, zmian produkcyjnych i zapisu testowych zgłoszeń.

17.12.2026 · Wdrożenie ręczne TEST V2: kod `36ae32a`, wersja Cloudflare `2b9add53-e07f-4406-b708-1df5f3127484`. Bez Basic, z noindex, odrębnym logowaniem do panelu i odmową anonimowego odczytu zgłoszeń oraz plików. Chrome 390 px: dzisiejsze pomiary bez otwierania kalendarza; skróty Realizacji, Opinii, Publikacji i Ustawień przenoszą fokus; Statystyki i lista Zapytania wczytują się poprawnie. Bez zmian D1, sekretów, produkcji i bez wysyłek.

17.12.2026 · Audyt i poprawki strony głównej. TEST V2 wdrożony ręcznie: kod fe32993, wersja 82434de8-5db8-487f-b4a8-f5eacd49b2c4; wcześniejsza iteracja na tym samym Workerze e89f0a05-1e70-4c83-887b-81cc9118bfc1. Potwierdzono anonimowy dostęp i noindex, blokadę panelu i prywatnego API dla gościa, pięć kompaktowych kategorii i przełącznik oddzwonienia. Wysłanie testowego formularza na V2 przechwycono wyłącznie w przeglądarce. Nie zmieniano bazy, sekretów ani Facebooka. TEST V2 bez zatwierdzonych realizacji na główną, zdjęcia pracowni, opinii i publicznego numeru.

17.12.2026 · TEST V2: kod 26fd662, wersja 3eec3a54-aa18-44a4-b1af-ef4138773a19. Pełne check-local.mjs przeszło, w tym pięć scenariuszy klienta. Gość w Chrome 390 px: filtr bez przeładowania, projekt → bezpośrednio do formularza z inspiracją, wysłanie przechwycone w przeglądarce. Ochrona panelu i prywatnych danych oraz noindex zachowane. Bez zapisu danych próbnych na TEST V2, zmian D1, sekretów i produkcji.
