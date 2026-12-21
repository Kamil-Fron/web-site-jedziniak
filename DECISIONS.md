> TEST V2 · 17.12.2026 · [Odbiór, testy, integracje i następne kroki](ODBIOR_V2.md). Publiczny podgląd bez Basic, noindex, panel i prywatne załączniki za logowaniem. Poniższe wpisy o wymaganym Basic i wcześniejszych wersjach mają charakter historyczny. Pozostałe ograniczenia bezpieczeństwa obowiązują.

# Rejestr decyzji

| Decyzja | Dlaczego | Co mogłoby ją zmienić |
| --- | --- | --- |
| Zachować historyczne GitHub Pages i oddzielić je od Workera | Obie wersje mają inną architekturę i inne dane; nie chcemy zepsuć istniejącej witryny. | Oddzielna zgoda właściciela na zmianę routingu lub wygaszenie starej witryny. |
| Cloudflare Workers + Static Assets + D1 na podglądzie | Jedno środowisko obsługuje frontend i trwały zapis. GitHub Pages nie uruchamia serwera Express. | Realny pomiar rozmiaru danych, ograniczeń lub kosztów i decyzja o przeniesieniu. |
| Podgląd pozostaje za hasłem, z osobną sesją admina i noindex | To test, nie publiczna premiera. | Zmienić dopiero osobno dla docelowej domeny, nigdy wbrew ochronie podglądu. |
| Formularz prosty domyślnie, szczegóły projektu na żądanie | Klient ma szybko zadać pytanie, a pracownia może uzyskać komplet przy wycenie. | Wyniki realnej obsługi; dodatkowe pola tylko, jeśli oszczędzają pracę. |
| Prywatne załączniki oddzielone od galerii i materiałów do publikacji | Zdjęcie wnętrza klienta nie jest materiałem marketingowym. | Tylko odrębna, świadoma zgoda i osobny proces dodawania publicznych materiałów. |
| Autentyczne realizacje zamiast zdjęć stockowych jako portfolio | Zdjęcie ma dowodzić jakości pracy konkretnej pracowni. Przykłady i ilustracje są oznaczane. | Zdjęcia i opisy zaakceptowane przez pracownię. |
| Facebook wyłącznie po świadomym wyborze, jedna partia = jeden post | Unikamy podwójnej publikacji i wysyłki do złej strony. Stan niejasny po awarii oznacza kontrolę, nie automatyczną powtórkę. | Osobno zatwierdzony i zweryfikowany proces publikacji z harmonogramem. |
| Google: link do wizytówki i potwierdzone opinie zbierane osobno | Link pokazuje oryginalne źródło; nie archiwizujemy opinii Google w prywatnej bazie, żeby wybierać cytaty do publikacji. | Oficjalny dostęp i sposób wyświetlania spełniający aktualne warunki usługi. |
| Najpierw prawdziwe treści i techniczne SEO, nie sztuczki na AI | Czytelne, indeksowalne treści po premierze służą klientom oraz wyszukiwarkom. | Nowe konkretne wymagania potwierdzone we właściwej dokumentacji. |
| AI tylko jako opcjonalny pomocnik administratora | Nie jest konieczny do używania strony. Szkice do sprawdzenia, żadnego automatycznego zgadywania. | Test z konkretną korzyścią, limity kosztów i odpowiednia kontrola danych. |

## 16.12 · decyzje w lokalnym Workerze

- Nowa realizacja domyślnie jest szkicem. Pozycja 0 stanowi okładkę. Stały slug powstaje raz. Zmiana tytułu nie unieważnia linków. Maksymalnie 60 zdjęć na realizację i 24 punkty. Ograniczenia aplikacyjne można zweryfikować po pomiarze wielkości odpowiedzi D1.
- Zachowano fotografię i nazwę pliku jako źródło danych. Powiązania i kosz to osobne rekordy. Bez automatycznego usuwania. Grupowanie ręczne dotyczy tej samej kategorii. Zdjęcia oznaczone prefiksem „Zdjęcie przykładowe” są wyłączone z grupowania.
- Kolekcja do 30 pozycji pozostaje lokalna. Udostępniony fragment adresu przenosi identyfikatory. Przesłanie uwag wymaga osobnego zaznaczenia. Tryb spotkania używa osobnej strony i losowego kanału przeglądarki. Dane zapytań nie trafiają do pokazu.
- Wysyłka zapytania otrzymuje UUID. Ponowienie tego samego formularza bez edycji nie tworzy drugiego rekordu. E-mail może zastąpić telefon po zmianie metody kontaktu. Nie pobieramy prywatnych danych do szablonów marketingowych.
- Raporty zliczają zdarzenia i przejścia, bez identyfikatorów odwiedzających. Panel działa online. Nie dodano buforowania offline. Usunięcie zgłoszenia nadal wymaga potwierdzenia.
- Pojedyncza akcja zapisu posta tworzy nowy szkic. Świadome działanie weryfikuje administrator, a dotychczasowe blokady Facebooka sprawdzają konto i partię zdjęć.

## Aktualizacja po synchronizacji · 16.12.2026

Rozwój odbywa się na develop. Źródłem aplikacji są worker.mjs, jego moduły, migracje SQL i stage-public. GitHub Pages na main i archiwum/github-pages-2025 pozostaje historyczny. Starsze wpisy opisują stan przed synchronizacją. W sprawach wersji i wdrożeń pierwszeństwo ma DEPLOYMENT_REPORT.md.

Przed wdrożeniem uruchom npm ci --ignore-scripts i node check-local.mjs. Testuj w izolacji. Dozwolonym celem testowym jest wyłącznie chroniony vikimeble-podglad-v2 ze swoją D1, Basic, osobną sesją admina i noindex. Bez publikacji, wiadomości i automatycznych migracji. Produkcja, domeny i zmiany w poprzednim podglądzie wymagają osobnej decyzji właściciela.


## Kosz całych realizacji (21.12.2026)

W edycji istniejącego projektu „Przenieś realizację do kosza” ukrywa kartę i wszystkie jej zdjęcia, bez kasowania plików i bez zmiany wcześniejszych postów na Facebooku. W panelu: **Realizacje → Wybór i kosz → Pokaż kosz**, sekcja „Realizacje w koszu”. Przywrócenie zwraca poprzednią widoczność projektu (szkic albo na stronie), dotychczasowe dane, okładki i kolejność; osobno usunięte zdjęcia pozostają w swoim koszu. Nie wprowadzamy automatycznego ani trwałego usuwania. Stan kosza i poprzednia widoczność są przechowywane atomowo w metadanych realizacji, bez migracji D1.

Na karcie aktywnej realizacji można niezależnie zmienić widoczność w galerii, wyróżnienie na wizytówce i wyświetlanie na stronie głównej. Wyróżnienia są zapamiętywane w szkicach, ale działają publicznie dopiero po publikacji realizacji. Wizytówka pokazuje maksymalnie trzy publiczne projekty, w pierwszej kolejności wyróżnione; strona główna do trzech zaznaczonych publicznych projektów. Zmiana zapisuje tylko wskazane pole i wymaga bieżącej rewizji.
