> TEST V2 · 17.12.2026 · [Odbiór, testy, integracje i następne kroki](ODBIOR_V2.md). Publiczny podgląd bez Basic, noindex, panel i prywatne załączniki za logowaniem. Poniższe wpisy o wymaganym Basic i wcześniejszych wersjach mają charakter historyczny. Pozostałe ograniczenia bezpieczeństwa obowiązują.

# Audyt i rozbieżności

**Punkt odniesienia: 16 grudnia 2026.** Dane o podglądzie pochodzą z wcześniejszych rzeczywiście wykonanych wdrożeń i testów; nie są certyfikatem aktualnego stanu nieodczytanych plików.

| Kontrola | Wynik |
| --- | --- |
| Repozytorium | main zawiera starszą wersję; archiwum utrwala historyczny stan. Pełne źródło Cloudflare nie zostało odnalezione na GitHubie. |
| Kod wersji Cloudflare | Ostatnio odczytany w lokalnej kopii Windows poza klonem starszego repozytorium. Najnowsze niezapisane zmiany nie są zweryfikowane bez ponownego dostępu. |
| Dokumentacja | Dotychczas: starszy README repozytorium, lokalne pliki pomocnicze i osobny raport z analizy, rozproszone wyniki prób. Nie potwierdzono aktualnej kopii wszystkich wymaganych plików Markdown. Ten pakiet dokumentacji porządkuje ustalenia. |
| Działające elementy podglądu | Kategorie, galeria, ustawienia, logowanie i panel, dwa formularze, prywatne zdjęcia, edycja zdjęcia „O pracowni”, stopka i link Google, podstawowe SEO podstron. |
| Kluczowe braki przed premierą | Autentyczne realizacje i zaakceptowane opinie, potwierdzone dane kontaktowe i obszar obsługi, ustalenie docelowej domeny, test e-maila, ponowna diagnoza testowego Facebooka. |

## Zasady prezentacji
- Wygląd publiczny pozostaje lekki i spokojny. Rozbudowa ma pomóc klientowi oraz pracowni, nie dodawać ekranów i ozdobników dla samych ozdobników.
- Wcześniejsza referencja Meble Kass była inspiracją dla konkretnego opisu procesu i doboru materiałów, nie dla cięższego układu ani powielania treści.
- Materiały potwierdzone w dotychczasowych ustaleniach: Pfleiderer, Egger, Swiss Krono, Kronospan; akcesoria Blum, Sevroll i GTV. Nie przypisujemy marki do konkretnego zdjęcia bez danych od pracowni.
- Zwykłe pytanie ma trzy pola. Zapytanie projektowe pokazuje opcjonalne: rodzaj zabudowy, miejscowość, wymiary i do trzech zdjęć. Nie dodajemy kolejnych pól do zwykłego pytania.
- Żadnych sztucznych realizacji, zmyślonych opinii, niepotwierdzonych terminów czy cen. Przejrzysta lista źródeł opinii jest ważniejsza od liczby cytatów.

## Pierwsze zadanie audytowe po odzyskaniu dostępu
Porównać miejscową kopię, datę i wersję Workera, pliki migracji i D1, oraz git-status rzeczywistego katalogu. Zabezpieczyć zmiany. Ustalić, czy nowe pliki projektowe już istnieją; nie nadpisywać ich automatycznie. W osobnym commicie importować wyłącznie sprawdzony kod, bez uruchamiania wdrożenia. Sprawdzić, czy historyczny GitHub Pages nie reaguje na proponowany import.

## Audyt lokalny po odzyskaniu źródeł · 16.12.2026

Ten wpis aktualizuje wcześniejszy opis braku dostępu. git status zakończył się informacją o braku repozytorium. Nie da się tu potwierdzić gałęzi, zmian względem commita ani zgodności z wdrożeniem. Nie uruchamiano generatorów build-stage ani redesign-stage. Źródła objęte zmianami i dokumenty przed edycją zabezpieczono w .backup-viki-01. Stara baza, pliki DPAPI i konfiguracja usług nie były importowane.

| Obszar | Co działało w odczytanym kodzie | Wynik audytu |
| --- | --- | --- |
| Środowisko | worker.mjs, stage-public, stage-local.mjs, SQL 001–006, Workers Static Assets i D1 | run_worker_first włączone, STAGE_MODE test. Brak podpiętego R2 i KV. Opcjonalny env.MEDIA, aktywny wariant BLOB w photo_bytes. |
| Dostęp | Basic dla podglądu poza localhost, osobny login, sprawdzenie origin, losowa sesja D1 na 6 h, HttpOnly, SameSite Strict, Secure poza localhost | Worker wymaga konfiguracji. Brak hasła domyślnego Workera. Skan przypisań w publicznym JS i HTML nie pokazał jawnych sekretów. Nie jest to pełny audyt bezpieczeństwa. Historyczny server/server.js zawiera wartości zastępcze hasła i sekretu sesji. Nie uruchamiać Express jako wersji docelowej. |
| Strona | index.html, pięć kategorii, nawigacja, Jak pracujemy, O pracowni, materiały, opinie, stopka i dwa formularze | Bieżące skrypty studio.js, main.js, site-settings.js i studio-gallery.js. Kategorie filtrują przez podstrony. Starsze równoległe pliki na dysku nie były szablonem zmian. |
| Zdjęcia | Wielokrotny wybór, podgląd i zmniejszenie canvas, 6 sztuk po 750 KB w API, oddzielne zdjęcie pracowni | Brak modelu realizacji. Nazwa 006 dotyczy wymiarów i pracowni. Ilustracje z Unsplash zawodzą bez sieci. Dodano wariant zastępczy, utrzymano oznaczenia przykładowych ujęć. |
| Zgłoszenia | Formularz V2, do 3 JPG/PNG/WebP po 450 KB po kompresji, osobna trasa pobierania po zalogowaniu. Zapis przed próbą powiadomienia | E-mail był wymagany, status w panelu. Starsze inbox pozostaje odczytywalne. Rozszerzenia CRM dotyczą zgłoszeń V2. |
| Panel | Galeria, Opinie, Zgłoszenia, Ustawienia. Kontrola rewizji, dane kontaktowe, linki Facebook i Maps, zdjęcie pracowni, edycja, ocena, kolejność i widoczność opinii | Licznik pomijał V2 przed zakończeniem ładowania. Uporządkowano obsługę, szczegóły w raporcie. |
| Facebook | Opcjonalna jedna publikacja podczas uploadu i osobne publikowanie z galerii, kontrola ID, blokada ponownej wysyłki, historia | Zachowano obie ścieżki, drugą przeniesiono do Publikacji. Brak potwierdzenia połączenia z kontem. |
| SEO | Siedem pierwotnych stron z tytułami, opisami, nagłówkami i podstawowym Open Graph, lokalne informacje, robots.txt Disallow, meta noindex i X-Robots-Tag | Brak potwierdzonej domeny, canonical, sitemap, pełnych danych strukturalnych i HTML renderowanego na serwerze dla realizacji. Zachować blokadę. |

### Ograniczenia przed użyciem z danymi klientów

Panel i formularz przeliczają obrazy w canvas, a Worker sprawdza limity oraz sygnatury. API nie dekoduje całej zawartości ani nie potwierdza usunięcia EXIF przy ominięciu interfejsu. To wymaga testów przed publicznym uruchomieniem. Zewnętrzne ilustracje nadal powodują żądania do dostawcy, jeśli nie ustawiono własnych zdjęć. Statystyki obejmują działania testujących, korzystają z istniejącego limitera i nie powinny przejść na produkcję wraz z bazą.

## Aktualizacja po synchronizacji · 16.12.2026

Rozwój odbywa się na develop. Źródłem aplikacji są worker.mjs, jego moduły, migracje SQL i stage-public. GitHub Pages na main i archiwum/github-pages-2025 pozostaje historyczny. Starsze wpisy opisują stan przed synchronizacją. W sprawach wersji i wdrożeń pierwszeństwo ma DEPLOYMENT_REPORT.md.

Przed wdrożeniem uruchom npm ci --ignore-scripts i node check-local.mjs. Testuj w izolacji. Dozwolonym celem testowym jest wyłącznie chroniony vikimeble-podglad-v2 ze swoją D1, Basic, osobną sesją admina i noindex. Bez publikacji, wiadomości i automatycznych migracji. Produkcja, domeny i zmiany w poprzednim podglądzie wymagają osobnej decyzji właściciela.

