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

