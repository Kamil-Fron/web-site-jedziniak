# VikiMeble 2.0 · pierwsza iteracja · 16 grudnia 2026

**Zakres częściowy.** Wersja aplikacji [3bc7d35](https://github.com/Kamil-Fron/web-site-jedziniak/commit/3bc7d35984b2f609fee73da2478316ee2dacd790) jest na chronionym TEST V2. Na develop uzupełniono także testy i dokumentację. Pełny SHA bieżącej gałęzi odczytasz przez git rev-parse HEAD. Źródłem startowym był aeba2ab. Nie zmieniano main, poprzedniego Workera, domen ani produkcji. Identyfikatory Cloudflare są wyłącznie w lokalnym raporcie właściciela.

## Co działa bez dodatkowej interwencji

- Po rozmowie telefonicznej Piotr może założyć sprawę w dotychczasowym CRM. Przy zgodnym numerze decyduje o powiązaniu z klientem. Dane rozmowy, priorytet, przypomnienie, wycena i wartość zamówienia pozostają przy sprawie. CSV przechodzi przez obie skrzynki i stosuje wybrany filtr.
- Pulpit „Dzisiaj w pracowni” kieruje do zadań na podstawie zapisanych danych. Pomiary można przeglądać według dnia, tygodnia i miesiąca. Dodano dojazd, ostrzeżenia o kolizji, odwołanie, wykonanie, nawigację oraz odnotowanie przygotowania prośby o opinię. Kalendarz telefonu wymaga ręcznej aktualizacji.
- Zdjęcia mają potwierdzenie partii i kontrolę powtarzanych bajtów. W tej samej karcie można odzyskać wybór kategorii i tytuł. Usunięcie ujęcia do kosza zachowuje powiązanie z projektem do przywrócenia. Nowe zdjęcia mogą mieć fizyczne miniatury. W publikacjach usunięto ograniczenie ostatnich 60 zdjęć, wprowadzono wyszukiwanie i strony po 24.
- Klient może wyszukiwać realizacje po polsku i czytać stronę projektu pod /realizacje/slug. Szkice pozostają prywatne. Dodano listę braków SEO, wiadomość polecającą i druk wizytówki. Panel otrzymał stronę offline bez prywatnej pamięci podręcznej. Statystyki obejmują porównanie okresów i źródła spraw.
- Zachowano dotychczasowy wygląd, inspiracje, załączniki, opinie, prezentację, rotację i kadrowanie, ICS, Google przez link, QR i vCard, szablony i blokady integracji. Nie utworzono drugiego CRM ani drugiej galerii.

## Co wymaga podłączenia konta

Resend i domena nadawcy, właściwa strona Facebook z uprawnieniami, opcjonalne OpenAI oraz chronione środowisko GitHub Actions do automatycznego deploy. Instagram, Google Business Profile i synchronizacja kalendarza wymagają również dalszego programowania. [Instrukcje integracji](INTEGRATIONS.md) i [wdrożenie](DEPLOYMENT_REPORT.md).

## Co wymaga decyzji biznesowej

Budżet i prywatność AI, okresy przechowywania, polityka prywatności, nadawca, zakres udostępniania klientowi, R2 oraz dopuszczenie produkcji. Nie aktywowano płatnych zasobów ani automatycznego usuwania danych.

## Co pozostało do wykonania

Nie zamknięto całej specyfikacji. Największe otwarte moduły to prywatna przestrzeń klienta, administracja biblioteką materiałów, bezpieczna kolejka i harmonogram marketingu, Web Push i centrum powiadomień. Do uzupełnienia także masowe akceptowanie propozycji AI, łączenie istniejących klientów, raport lejka, pełny zakres automatyzacji i testy fizycznych telefonów. [Macierz z kryteriami](V2_FEATURE_MATRIX.md) i [kolejność prac](NEXT_ACTIONS.md) odróżniają brak implementacji od braku konta.

## Pojemność i koszty

Przyjęto orientacyjnie 350 KB pliku głównego i 30 KB miniatury. Wariant górny dla nowej partii panelu to 740 KB i 48 KB. Liczby dziesiętne, bez indeksów, historii CRM, załączników i narzutu SQLite.

| Zdjęcia | Model typowy | Górny wariant | Odczyty dla jednej miniatury każdego zdjęcia bez cache |
|---:|---:|---:|---:|
| 100 | 38 MB | 78,8 MB | około 200 zapytań SQL |
| 1000 | 380 MB | 788 MB | około 2000 |
| 5000 | 1,9 GB | 3,94 GB | około 10 000 |

Każda miniatura wymaga sprawdzenia widoczności i odczytu danych. To liczba instrukcji, a nie liczba wierszy rozliczanych przez dostawcę. Bez miniatury dochodzi odczyt oryginału. Nowe zdjęcie w grupie dodaje wpisy dla bajtów, metadanych, skrótu, przynależności i opcjonalnie miniatury, z dodatkowym kosztem indeksów i potwierdzenia partii. Pełna lista publiczna wciąż pobiera metadane wszystkich zdjęć.

Według [limitów D1](https://developers.cloudflare.com/d1/platform/limits/) jedna baza Free ma 500 MB, a wiersz lub BLOB maksymalnie 2 MB. [Cennik D1](https://developers.cloudflare.com/d1/platform/pricing/) rozlicza odczytane i zapisane wiersze. Przy 1000 zdjęć pojemność może już nie wystarczyć. Przy 5000 należy wcześniej zmienić magazyn. [R2 Standard](https://developers.cloudflare.com/r2/pricing/) przewiduje 10 GB-miesiąc bez opłaty w ramach puli konta, z osobnymi limitami operacji. Po decyzji właściciela rozważyć prywatny bucket i serwowanie przez Worker po sprawdzeniu widoczności. Zachować identyfikatory, sumy kontrolne i możliwość wycofania.

Nie uruchomiono nowych płatnych usług, wywołań modelu ani wysyłek. Dodatkowy koszt subskrypcji w tej iteracji wynosi 0. Nie zweryfikowano faktury ani pozostałych limitów konta. Przy małym ruchu i dostępnych darmowych pulach możliwy koszt dodatkowy 0 USD miesięcznie. Przykład opcjonalnego budżetu AI 5 centów dziennie daje 1,50 USD rezerwacji przez 30 dni. Nie jest to prognoza faktury.

## SEO i ryzyko produkcyjne

Strony projektów zawierają HTML, okruszki, teksty alternatywne i dane strukturalne. [Google Search Central](https://developers.google.com/search/docs/appearance/ai-features) i [Bing Webmaster Guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a) stanowią odniesienie dla treści dostępnych bez interakcji i czytelnego linkowania. Nie tworzono masowych podstron ani ocen. PUBLIC_ORIGIN jest przewidziane tylko dla dokładnego docelowego origin HTTPS, razem z odrębnym trybem produkcyjnym. Na V2 mapa jest niedostępna i każda odpowiedź ma noindex. Przed produkcją konieczny jest osobny przegląd statycznych metatagów noindex, adresów kanonicznych, ochrony sesji, sanitacji obrazów spoza panelu, konfiguracji i retencji. Brak deklaracji zgodności prawnej.

## Wynik kontroli

[Pełny raport testowy](TEST_REPORT.md) obejmuje QA lokalne, Actions i V2. Kopię SQL odtworzono lokalnie, a pusty stan po migracjach przywrócono na V2 po testach. Ostateczne odczyty strony i galerii zwróciły 200, chronione API bez sesji 401, a sitemap 404. Instalacja lokalna wymaga Node 24, npm ci --ignore-scripts i node check-local.mjs. Do pracy interaktywnej zobacz [README](README.md). [Instrukcja Piotra](OWNER_GUIDE.md) i [ponowne wykorzystanie](REUSE.md).
