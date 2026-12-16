# Macierz VikiMeble 2.0

Stan 16.12.2026. Status dotyczy zakresu w danym wierszu. VERIFIED_STAGING potwierdza test na chronionej V2 z danymi syntetycznymi. VERIFIED_LOCAL dotyczy testu lokalnego. IMPLEMENTED oznacza kod bez pełnej weryfikacji. REQUIRES_CONFIGURATION dotyczy wyłącznie funkcji mających implementację. TODO i DEFERRED pozostają otwarte. Nie ma wdrożenia produkcyjnego.

| Funkcja i kryterium odbioru | Status | Dowód lub ograniczenie |
|---|---|---|
| Ochrona V2, noindex i sesja admina, odmowa dostępu po wylogowaniu | VERIFIED_STAGING | Basic, Chrome i API |
| Zapis nowej grupy, kolejność i publikacja szkicu, zdjęcia historyczne | VERIFIED_STAGING | qa-flow, 3 ujęcia i druga grupa |
| Rozpoznanie ponowienia, odczyt potwierdzenia, konflikt innego żądania i identycznych bajtów | VERIFIED_STAGING | operacje od 013, bez przeliczania starszych plików |
| Odłączenie okładki i przywrócenie do prywatnego projektu | VERIFIED_STAGING | test API, gość nadal otrzymuje 404 |
| Ponowne oznaczenie zależnych szkiców i naprawa powiązań w starych publikacjach | TODO | zachowano historię i ostrzeżenia, brak automatycznych zmian postów |
| Wznowienie tytułu i celu w karcie, ręczny ponowny wybór zdjęć | VERIFIED_STAGING | przeładowanie w Chrome |
| Ocena rozdzielczości i ostrzeżenie HEIC | IMPLEMENTED | brak testu iPhone |
| Wznawianie części pliku, propozycja okładki według jakości i odczyt natywnego HEIC | TODO | dziś pierwsze ujęcie i ponowienie partii |
| Miniatury WebP w D1, odmowa dla szkicu, fallback do głównego pliku | VERIFIED_STAGING | generacja dla nowych partii, JPEG i WebP w QA |
| AVIF, adaptacyjne rozmiary, paginacja publicznej galerii, pomiary terenowe, retencja cache | TODO | bez publicznego cache dla prywatnych danych |
| Przeniesienie do R2 | DEFERRED | wymaga decyzji i osobnej kopii |
| Wyszukiwanie z polskimi znakami i brak wyników | VERIFIED_STAGING | test w galerii |
| Synonimy, wynik punktowy, podobieństwo projektów | IMPLEMENTED | ograniczony słownik i częściowe dopasowania |
| Embeddingi | DEFERRED | brak potrzeby potwierdzonej wynikami użytkowników |
| Publiczny HTML, stabilny slug, 404 szkicu, noindex, link z galerii | VERIFIED_STAGING | test HTML i uprawnień |
| Sitemap tylko w skonfigurowanym trybie publicznym, filtrowanie szkiców | VERIFIED_LOCAL | symulacja bez sieci, 4999 pozycji |
| OG, canonical, robots, JSON-LD i lista braków opisów | IMPLEMENTED | brak serwisu produkcyjnego i testów podglądu komunikatorów |
| Aliasy po zmianie slugu, FAQ, mapa obrazów, pełne linkowanie i schema usług | TODO | slug jest stały, zmiana tytułu go nie zmienia |
| Lokalny szablon i szkic posta bez aktywnego AI | VERIFIED_STAGING | wpis próbny, brak publikacji |
| OpenAI Responses, licznik, limit, odmowa obrazu bez zgody, błąd i powtórzenie | VERIFIED_LOCAL | atrapa HTTP, brak połączenia z modelem |
| Aktywacja AI tekstowej i obrazowej | REQUIRES_CONFIGURATION | osobne zgody, sekret, budżet, tylko publiczne dane |
| Edycja propozycji, transfer tekstu do edytora, analiza jednego JPEG | IMPLEMENTED | brak testu z dostawcą |
| Wielozdjęciowa analiza, akceptacja wybranych pól, pamięć zatwierdzonych wyników, sugestie przed publikacją | TODO | nie wysyłać szkiców ani CRM do dostawcy |
| Gemini i Workers AI | DEFERRED | porównano, nie podłączono |
| Pulpit dnia, dostępność, skróty z przypomnienia i pomiaru | VERIFIED_STAGING | Chrome, test daty i sprawy |
| Sugestie, wyciszanie i odkładanie na urządzeniu, wpis o prośbie o opinię | IMPLEMENTED | brak synchronizacji ustawień między urządzeniami |
| Centrum powiadomień z historią, priorytetami i archiwizacją | TODO | sugestie pulpitu nie stanowią skrzynki |
| Sprawa telefoniczna, źródło, wybór klienta po numerze, wiele spraw | VERIFIED_STAGING | API i odczyt powiązań |
| Notatka z rozmowy, historia statusów, kwota wyceny, przypomnienie i prywatny plik | VERIFIED_STAGING | E2E |
| Wartość zamówienia, priorytet, powód zamknięcia, lista spraw klienta | IMPLEMENTED | powiązania pokazują 100 najnowszych |
| Scalanie i rozłączanie istniejących klientów, zadania, Kanban, dodatkowe pliki administratora | TODO | zachowano statusy i pliki formularza |
| CSV według filtra, bez załączników i notatek | VERIFIED_STAGING | mała próba na V2, limit 10 MB, maks. 200 stron na źródło |
| Pytania pomocnicze na podstawie pól oraz szablony odpowiedzi | IMPLEMENTED | bez przetwarzania wolnego tekstu przez model |
| Streszczenia wiadomości, anonimizacja i ekstrakcja z treści | TODO | żadne dane CRM nie trafiają do AI |
| Przestrzeń klienta z weryfikacją, linkiem czasowym i odwołaniem | DEFERRED | nie ma publicznego endpointu, wymagane testy bezpieczeństwa |
| Formularz, inspiracje ze świadomą zgodą, prywatne załączniki, zapis bez poczty | VERIFIED_STAGING | klient i administrator w osobnych kontekstach |
| Resend, historia prób, blokada ponowienia sukcesu | VERIFIED_LOCAL | atrapa, aktywacja wymaga konfiguracji nadawcy |
| Powiadomienia rzeczywiste | REQUIRES_CONFIGURATION | bez wysyłki i zmian DNS |
| Potwierdzenie klienta, kolejka, odbiór webhooków zwrotów i dostarczenia | TODO | przyjęcie przez API nie oznacza dostarczenia |
| Manifest, ekran offline administratora bez Cache Storage | VERIFIED_STAGING | Chrome z natywnym Basic |
| Informacja o aktualizacji i ponowne ładowanie po powrocie | IMPLEMENTED | wymaga testu dwóch wersji |
| Instalacja iOS i Android, Web Push, urządzenia, godziny ciszy, prezentacje offline | TODO | brak próby na urządzeniach |
| Kalendarz tygodniowy, otwarcie sprawy, ICS | VERIFIED_STAGING | pomiar testowy |
| Dzień, miesiąc, kolizje z dojazdem, miejscowość, wykonanie, odwołanie, nawigacja | IMPLEMENTED | kalkulacja według lokalnych godzin, bez szacowania trasy |
| OAuth i dwukierunkowa synchronizacja Google Calendar | TODO | istnieje przygotowanie wydarzenia przez link |
| Biblioteka 24 zdjęcia na stronę bez limitu 60 | VERIFIED_LOCAL | 5000 rekordów w SQLite, pierwszy wybór też na V2 |
| Podgląd, kolejność, szkic, historia, odmowa przy braku Facebooka | VERIFIED_STAGING | bez rzeczywistego postu |
| Niezgodność celu Meta, ochrona duplikatu, wiele zdjęć | VERIFIED_LOCAL | istniejące atrapy |
| Facebook docelowy | REQUIRES_CONFIGURATION | zweryfikować stronę oraz uprawnienia |
| Instagram i Google Business Profile | TODO | istnieją konstruktory żądań, brak OAuth i transportu |
| Harmonogram, blokady, dziennik, pomysły, wiele kanałów i miesięczny plan | TODO | brak automatycznego publikowania |
| Marketing według przerw, zdjęć, zainteresowania i konwersji | TODO | dostępne liczniki, szkice, luki SEO |
| Wizytówka, QR, vCard, udostępnienie i opinia powiązana z projektem | VERIFIED_STAGING | Chrome i API |
| Kopiowanie polecenia i druk PDF | IMPLEMENTED | do sprawdzenia na drukarce |
| Źródła poleceń i analityka udostępnień według kanału | TODO | nie śledzimy osób |
| Biblioteka materiałów, próbki, przypisania i filtry | TODO | dostępne pola tekstowe realizacji i punkty |
| Zakres własny, poprzedni okres, źródła i zmiany statusu | VERIFIED_STAGING | porównanie dnia i odrzucenie złej daty |
| Wykresy, eksport porównania, średni czas wpisu i suma zamówień | IMPLEMENTED | dane zależą od uzupełniania CRM |
| Lejek konwersji, raport miesięczny, kliknięcia e-mail i rozdzielenie wyników udostępniania | TODO | rozdzielone środowiska, pomijanie sesji administratora |
| Rozbudowane ustawienia modułów, stan usług, retencja i eksport prywatny całej instalacji w panelu | TODO | dostępne ustawienia firmy i prywatna kopia techniczna |
| Ponowne wykorzystanie | IMPLEMENTED | instrukcja REUSE.md, branding nadal częściowo w kodzie |
| CI oraz wdrożenie ręczne, migracje i odtworzenie D1 V2 | VERIFIED_STAGING | DEPLOYMENT_REPORT.md |
| Automatyczny deploy po testach i raport w Actions | REQUIRES_CONFIGURATION | brak aktywacji środowiska, skrypt nie uruchomiony z sekretami |
