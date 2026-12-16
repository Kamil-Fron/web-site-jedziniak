# Rejestr prób

Daty: 15–16 grudnia 2026. Wynik zawsze dotyczy konkretnego środowiska. Nie przenosi się go automatycznie na nowszy commit.

| Zakres | Środowisko | Rzeczywisty wynik |
| --- | --- | --- |
| Galeria, logowanie i sesje, opinie, formularz, usuwanie danych próbnych | Lokalna kopia Workera, potem chroniony Cloudflare | 8/8 w pakiecie stage-smoke na wcześniej sprawdzanej wersji. |
| Ustawienia: wartości domyślne, formaty, dostęp do pól, konflikt rewizji | Lokalna SQLite | 4/4. |
| Zapytania V2: rozmiary i format zdjęć, odczyt tylko w panelu, usuwanie załączników, warunek powiadomień | Lokalna SQLite i atrapowy klient dostawcy | 4/4. Realne dostarczenie powiadomienia niepotwierdzone. |
| Formularz prosty i projektowy, wymiary, zapis, pobranie załącznika i odmowa dla gościa | Chrome na działającym chronionym podglądzie | Obie ścieżki przeszły. Dane próbne usunięto. |
| Stopka oraz link Maps na podstronach, brak poziomego przewijania | Chrome na działającym podglądzie | Zweryfikowano wskazany link i 320/390/768/1280 px. |
| Zdjęcie pracowni: wgranie, automatyczny kadr, usunięcie | Lokalny Chrome z syntetycznym zdjęciem | Przeszło od kontrolki do publicznego widoku lokalnej kopii. Nie zmieniano prawdziwego zdjęcia na podglądzie w teście. |
| Meta: jeden post kontrolny z dwoma przykładowymi zdjęciami | Fanpage testowy | Jeden wcześniejszy post potwierdzony. Po ostatniej podmianie tokenu test odczytu zwrócił 409, rozbieżność Graph ID. Nic więcej nie opublikowano. |
| Facebook: kontrola docelowej strony, brak sekretu, ochrona zdjęć przykładowych, duplikaty | Testy z atrapą Meta | Przeszły; nie potwierdzają ważności obecnego tokenu. |
| Szkic i publikacja zgrupowanej realizacji, kolejność i okładka | Osobny moduł poza aktualnym programem, Node/SQLite i Chrome na syntetycznej bazie | 8 testów automatycznych i 1 scenariusz Chrome, 360/390/430/768/1366/1920 px. Nie oznacza wdrożenia ani regresji na rzeczywistej stronie. |

**Otwarte przed wydaniem:** test z czystego checkoutu po imporcie, zgodność lokalnego kodu i Cloudflare, aktualne testy regresji, rzeczywiste dostarczenie e-maila, ponowna kontrola Meta, akceptacja materiałów, działanie na docelowej domenie. Dotychczasowy podgląd nadal ma być chroniony i nieindeksowany.
