# Odbiór VikiMeble TEST V2 · 17 grudnia 2026

## Punkt odniesienia i wynik

Gałąź develop, kod bazowy e0188c5, [CI bazowe](https://github.com/Kamil-Fron/web-site-jedziniak/actions/runs/50062123970). Stan opisany poniżej obejmuje regresję lokalną i odczyt danych DEMO na V2 przed zmianą kodu. Numer wydania, wyniki po wdrożeniu i prywatne dowody przechowuje właściciel. Przed kolejną pracą porównaj git status, HEAD, zdalny develop, [Actions](https://github.com/Kamil-Fron/web-site-jedziniak/actions) oraz aktywną wersję Cloudflare. Nie wnioskuj o wdrożeniu z samego commita.

Zachowujemy 18 wcześniejszych odbiorów bez ponownego punktowania. W tej rundzie do odbioru technicznego kwalifikują się 2, 4, 7 i 11 pod warunkiem potwierdzenia na V2. Daje to 22/29 po potwierdzeniu, pięć częściowych i dwie zablokowane. Wcześniejsze 9 częściowych i 2 niewdrożone to podział wejściowy. Nie dodajemy do mianownika nowych sugestii.

| # | Przed | Zmiana i wynik techniczny | Stan i kryterium końcowe |
|---|---|---|---|
|1|Trzy aktywacje, ale po powrocie znikało wyszukiwanie.|Fraza pozostaje w historii bieżącej karty poza adresem. W Chrome przy 390 i 1366 px „biblioteka” dawała po powrocie 3 projekty, teraz 1. Trzy aktywacje zachowane.|Częściowe. Sprawdzić pierwszy wybór bez podpowiedzi z uczestnikiem.|
|2|Opcje zdjęcia zasłaniały również detale. Preferencje i udostępnianie wymagały rozwinięcia.|Powiększenie i miniatury widać od razu. Wejście w porównanie i punkty z 2 do 1 aktywacji, ujawnienie preferencji i udostępniania z 1 do 0. Zostały osobne bezpośrednie przełączniki oraz opcjonalne dane formularza.|Wykonane lokalnie. Sprawdzić suwak i detal na wydaniu.|
|3|Brak wyników z ludźmi.|[Pięć zadań i arkusz](PROBA_UX.md). Przed i po 0 osób.|Zablokowane. Kamil organizuje pierwszą próbę na fizycznym telefonie.|
|4|9 zdjęć i jeden projekt, brak tego pakietu.|Dodano na TEST 3 projekty, 6 ilustracji, 2 prywatne sprawy. Odczyt w Chrome, po wylogowaniu 401. Próba ponownego importu i odwrócenia tylko na kopii.|Wykonane. Utrzymać oznaczenia i rozdzielenie danych.|
|5|Testy scenariuszy na różnych danych.|Próby opisane poniżej. Formularze i błędy sprawdzono w izolacji. V2 służy wyłącznie do odczytu i wyborów w przeglądarce.|Częściowe. Pełne przejście pięciu ról w jednej sesji odbiorowej na tym samym zestawie, także dotykiem.|
|6|Istniał przewodnik, lecz w długiej sprawie trzeba było szukać odpowiedzi i pomiaru niżej.|Po rozwinięciu sprawy przyciski prowadzą do właściwych pól. Wpis z e-mailem pozwala przygotować odpowiedź. Przetestowano fokus, 7 widoków i przewodnik.|Częściowe. Ocenić widoczność pól po otwarciu klawiatury telefonu oraz pracę jedną ręką.|
|7|Historyczne wymogi Basic mieszały się z bieżącymi.|11 dokumentów kieruje tutaj. Publiczne wejście, panel z sesją, prywatne pliki, noindex. Na V2 sprawdzono 303 i 401.|Wykonane. Porównywać stan wdrożenia przed każdą aktualizacją.|
|8|Brak konfiguracji poczty.|Sprawdzono trasę zapisu, awarię, niepoprawnego odbiorcę, ponowienie i status bez konfiguracji. Bez wysyłek.|Częściowe. Wymaga potwierdzenia odbioru na zatwierdzonej skrzynce.|
|9|Brak tokenu, wysyłka wyłączona.|Sprawdzono konfigurację, zgodność celu i duplikaty na atrapach. Stan zewnętrzny bez zmian.|Częściowe. Kontrolowany test tylko po osobnej zgodzie na konkretną stronę.|
|10|Ręczne opinie i odsyłacz do Google.|Przegląd zasad i ścieżki dostępu. Brak uprawnień do wizytówki w aplikacji.|Zablokowane. Pełnego importu nie wdrożono. Pozostaje odsyłacz i QR.|
|11|HTML realizacji miał techniczną końcówkę tytułu, mapa pomijała start i galerię.|Tytuł bez końcówki, język OG i opis obrazu, odsyłacz do konkretnego kadru, mapa z dwiema stronami i wyłączeniem prefiksu demo-v2-. Test 5000 projektów obejmuje szkic.|Wykonane technicznie w izolacji. Na TEST potwierdzić blokadę indeksowania. Widoczność w wynikach jest poza zakresem.|

## Jak sprawdzić demo

Otwórz [galerię](https://vikimeble-podglad-v2.bobekam.workers.dev/galeria.html). Wybierz [kuchnię](https://vikimeble-podglad-v2.bobekam.workers.dev/realizacje/demo-v2-szalwia), [szafę](https://vikimeble-podglad-v2.bobekam.workers.dev/realizacje/demo-v2-szafa) albo [bibliotekę](https://vikimeble-podglad-v2.bobekam.workers.dev/realizacje/demo-v2-biblioteka). Każda ma opis, materiały, punkt i parę ilustracji. To autorskie przykłady syntetyczne. Można je zapisać w przeglądarce. W panelu w Zapytaniach wyszukaj DEMO V2. Pytanie o szafę jest krótkie. Projekt kuchni zawiera wymiary, termin i dwie inspiracje. Oba dodano jako wpisy ręczne, bez poczty. Nie są dowodem odbioru wiadomości.

Pakiet SQL i kopia pozostają u właściciela. Włączenie nastąpiło raz przez import warunkowych INSERT w osobnej D1 TEST. Przed powtórzeniem sprawdź wersję, identyfikatory oraz zgodność wszystkich wierszy na kopii. Przy kolizji przerwij. Usunięcie tylko po nowym eksporcie, sprawdzeniu braku edycji i zależności w sprawach, publikacjach, okładkach, szkicach i opiniach. Przetestuj prywatny skrypt odwrotny na kopii i porównaj pozostałe rekordy. Przy jakiejkolwiek różnicy przerwij. Nie usuwaj po samej nazwie ani nie odtwarzaj całej starej bazy. Dane testowe mogą zwiększać liczniki. Nie używaj D1 TEST jako źródła produkcyjnego.

## Próby techniczne pięciu ról

- Tester. Filtry, wyszukiwanie, przejście do projektu i Wstecz, paginacja, klawiatura i błąd pobierania. Pierwsza regresja oczekiwała projektu po ponowieniu frazy „heban”, która pasuje tylko do ilustracji. Test teraz wymaga zachowania frazy, jednego właściwego wyniku i odzyskania projektów po wyczyszczeniu.
- Szukający inspiracji. W qa-flow.mjs dwa projekty, powrót, powiększenie, zapis i udostępnienie kolekcji bez uwag. Udostępnianie systemowe zastąpione atrapą. Na V2 zapis do pamięci przeglądarki.
- Krótkie pytanie. Imię, jeden kanał i wiadomość. Po utracie odpowiedzi ponowienie daje jeden wpis. Sprawdzono także na lokalnej bazie z DEMO.
- Projekt. Odpięcie jednym kliknięciem, oddzielna zgoda na notatki, dwa wybory, termin, wymiary, telefon, odrzucenie czwartego pliku, trzy prywatne pliki dostępne po zalogowaniu. Bez zgody notatka pominięta. qa-ux-forms.mjs i lokalny wariant z DEMO, odczyt w panelu.
- Z polecenia. Strona główna → Realizacje → projekt → Zapytaj o podobne meble. Porównanie już widoczne na stronie projektu. W galerii suwak przesunięty strzałką z 50 do 51, otwarty opis detalu. Z wcześniejszego przeglądu [deVOL](https://www.devolkitchens.co.uk/) zachowano zasadę przejścia od widoku ogólnego do detalu. Jak w analizie [Nordiska Kök](https://www.nordiskakok.com/), rozmowę można zacząć bez wymiarów.

Chrome przez Playwright, lokalnie 390 × 844 i 1366 × 768 dla par przed i po, dodatkowo test szerokości formularza 320, 390, 430, 768 i 1366 px. Bez fizycznych urządzeń. Panel obejmował pulpit, realizacje, zapytania, publikacje, opinie, statystyki i ustawienia. Przewodnik przy 360 px przenosi fokus do kontrolek. Skróty nie zapisują terminu i nie wysyłają poczty. Brak dowodu użyteczności z udziałem człowieka.

## Integracje i granice odbioru

**Poczta.** Formularz → /api/v2/inquiry → createInquiry → zapis → notifyInquiry w inquiries-v2.mjs. Resend dostaje komunikat z linkiem do panelu. Status sent odpowiada przyjęciu przez API. Na TEST trzeba autoryzować własną skrzynkę, ustawić zgodne notificationEmail i VIKI_TEST_NOTIFICATION_TO, zweryfikowanego nadawcę VIKI_INQUIRY_FROM, VIKI_ADMIN_URL i sekret RESEND_API_KEY po stronie Workera. Po zgodzie wyślij jedno syntetyczne zgłoszenie, porównaj jeden rekord, status i faktyczne doręczenie. Przy niepewnym stanie sprawdź dostawcę przed ponowieniem. Bez zmiany DNS.

**Facebook.** Publiczny link i Graph Page ID to osobne ustawienia. Po decyzji o zmianie celu przy wyłączonej publikacji wskaż zamierzoną stronę, autoryzuj ją w Meta, skonfiguruj odpowiedni token wyłącznie jako sekret, sprawdź zgodność identyfikatora oraz uprawnienia według [instrukcji](INTEGRATIONS.md). Przy rozbieżności pozostaw blokadę. Testy facebook-publish-smoke i facebook-one-test-smoke obejmują niezgodność, dwa zdjęcia, potwierdzenie, niepewny wynik i powtórkę. Nie ponawiaj w ciemno. Nie sprawdzano prywatnej osi czasu Meta.

**Google.** Wymagane są [dostęp do API](https://developers.google.com/my-business/content/prereqs), zweryfikowana lokalizacja i [OAuth business.manage](https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews/list). [Zasady GBP](https://developers.google.com/my-business/content/policies) ograniczają przechowywanie do konkretnych zastosowań i maksymalnie 30 dni dla dozwolonej pamięci tymczasowej. Nie wynika z tego zgoda na stałą kopię w bazie. [Places](https://developers.google.com/maps/documentation/places/web-service/policies) wymaga odpowiednich oznaczeń Google i autorów. Do czasu potwierdzenia praw i dostępu używać odsyłacza do właściwego profilu oraz QR do wystawienia opinii. Opinie ręczne z własną zgodą i źródłem pozostają odrębne od Google i Facebooka.

**Wyszukiwanie.** Dokument serwerowy ma h1, opis, canonical, OG, LocalBusiness, WebSite, WebPage, ImageObject i BreadcrumbList. Nie dodano niepotwierdzonych faktów. Na TEST robots wyklucza całość, mapa zwraca 404 i obowiązuje noindex. Mapa docelowa testowana na syntetycznej domenie. Przed produkcją zweryfikować unikalność tytułów, prawdziwe opisy, dane firmy, zdjęcia oraz docelową domenę. [Google Search Central](https://developers.google.com/search/docs/appearance/ai-features) wskazuje zwykłe podstawy SEO dla funkcji AI. Nie mierzono indeksacji, cytowań ani podglądów w komunikatorach.

## Procedura kontynuacji

npm ci --ignore-scripts i node check-local.mjs w izolacji. Przed i po przeszło 13 testów, 8 prób aplikacji, 4 ustawień, atrapy Facebooka i ścieżki Chrome. Sprawdź wynik Actions dla tego samego SHA. Gdy automatyczne wdrożenie pominięto, po kontroli wersji, osobnej D1, trybu testowego, publicznego wglądu, blokady publikacji i zawartości zasobów dozwolone jest jedno wdrożenie tylko TEST V2. Po nim sprawdź wejście, kod galerii, panel, prywatne API i wylogowanie. W razie regresji przywróć wcześniej zapisaną wersję Workera TEST z zachowaniem konfiguracji i powtórz odczyty. Ta zmiana nie wymaga migracji. Wycofanie kodu nie usuwa DEMO.
