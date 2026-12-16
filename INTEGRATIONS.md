# Integracje: stan i uruchomienie

## Cloudflare
Działa chroniony Worker na używanym planie Free; D1 i Workers Static Assets. Nie ma potwierdzonego bindingu R2 ani KV w ostatniej sprawdzonej wersji. Przechowuj lokalną konfigurację, identyfikatory konta i bazy poza publicznym repozytorium. Nie przenoś rzeczywistych danych do testów.

## Facebook
- Test obejmował jeden post na uzgodnionej testowej stronie, nie na stronie pracowni. Kod przewiduje utworzenie jednego posta z wybranych zdjęć przy dodawaniu albo później; domyślnie niczego nie zaznacza do wysyłki.
- Przed publikacją serwer sprawdza stronę zwróconą przez Meta i zgodność z ustawionym Graph Page ID. Publiczny link Facebook i identyfikator Graph API służą innym celom.
- Ostatnia weryfikacja nowego tokenu: HTTP 409, rozbieżność ID; token został przyjęty przez Meta, ale nie wskazuje ustawionej testowej strony. Poprzedni token wcześniej utracił ważność. Brak działającego połączenia nie blokuje galerii ani formularza.
- W Graph API Explorer wybierz właściwą aplikację i token strony, nie użytkownika. Wykonaj odczyt GET /me?fields=id,name. Porównaj wynik z uprzednio potwierdzonym ID i nazwą. Zapisuj token tylko w Workers Secret o nazwie FACEBOOK_PAGE_ACCESS_TOKEN. Długoterminowy token strony nie ma z góry określonej daty wygaśnięcia, ale może zostać unieważniony. [Dokumentacja Meta](https://developers.facebook.com/documentation/facebook-login/guides/access-tokens/get-long-lived#long-lived-page-token).
- Każde nowe docelowe konto, rozszerzenie uprawnień, dostęp do rekomendacji i rzeczywista publikacja wymagają osobnego sprawdzenia i autoryzacji.

## Google Business Profile i Maps
Potwierdzony link w stopce. Brak automatycznego importu, integracji do edycji wizytówki lub pliku opinii w repo. Opcjonalne wyświetlanie opinii wymaga sprawdzenia limitów, kosztów i źródłowych oznaczeń. Nie pobieraj wszystkich opinii do dalszej selekcji i ponownej publikacji bez potwierdzonej podstawy. [Zasady Places API](https://developers.google.com/maps/documentation/places/web-service/policies#reviews).

## E-mail
Zgłoszenia są zapisywane w panelu. Adapter Resend jest przygotowany, ale rzeczywista wysyłka ani odbiór nie są potwierdzone. Nie potrzebuje haseł do skrzynki pracowni. Po uzgodnieniu nadawcy i odbiorcy: zweryfikuj domenę nadawczą, ustaw RESEND_API_KEY jako Workers Secret i uzgodnione zmienne VIKI_INQUIRY_FROM, VIKI_ADMIN_URL oraz VIKI_TEST_NOTIFICATION_TO dla podglądu. Adres odbiorcy jest prywatną właściwością panelu. Najpierw uzgodniony test do właściciela, bez danych klientów. Powiadomienie zawiera link do panelu, bez prywatnej treści i załączników. [Weryfikacja domeny w Resend](https://resend.com/docs/dashboard/domains/introduction).

## AI i pozostałe
Brak uruchomionego modelu AI, pełnej synchronizacji kalendarza i Web Push. Nie są wymagane do działania strony; projekt nie wysyła prywatnych danych klienta do dostawcy AI.

## Lokalna iteracja 16.12.2026

**Resend.** Adapter notifyInquiry wymaga RESEND_API_KEY w sekretach, zweryfikowanego VIKI_INQUIRY_FROM, VIKI_ADMIN_URL wskazującego HTTPS do /admin/dashboard.html i notificationEmail w ustawieniach. W trybie testowym odbiorca musi odpowiadać VIKI_TEST_NOTIFICATION_TO. Nie wpisuj tych wartości do źródeł. Lokalny adapter nie przekazuje kluczy. Stan sent znaczy przyjęcie przez API. Dostarczenie do skrzynki wymaga osobnego sprawdzenia. Dla nowych wpisów failed dostępne są dwie ręczne próby w ciągu 23 godzin, w odstępie co najmniej minuty, z tym samym identyfikatorem. Nie ponawiaj przy wyniku nieznanym. [Klucze idempotencji Resend](https://resend.com/docs/dashboard/emails/idempotency-keys) obowiązują przez 24 godziny. Po zmianie adresata wyjaśnij wynik wcześniejszej próby.

**Meta.** Dotychczasowy mechanizm autoryzacji i sprawdzania ID pozostał. Ostatni opis historyczny wskazuje rozbieżność strony. Właściciel powinien potwierdzić właściwą stronę, użytkownika i zakres uprawnień. Następnie administrator techniczny aktualizuje sekret poza panelem, porównuje nazwę i ID zwrócone w Publikacjach. Nie należy ponawiać postów o nieznanym skutku, ani podstawiać numeru z publicznego linku. Zapisany szkic nie jest uprawnieniem do wysyłki.

**Google i Instagram.** publication-adapters.mjs tworzy opisy żądań. Nie jest podpięty do sieci ani aktywnego przycisku. Dla Google trzeba potwierdzić dostęp do projektu API i lokalizacji, skonfigurować OAuth business.manage, przechowywanie i odświeżanie tokenu po stronie serwera. [Metoda tworzenia posta Google](https://developers.google.com/my-business/reference/rest/v4/accounts.locations.localPosts/create). Dla Instagrama trzeba użyć zatwierdzonego konta profesjonalnego, wskazać wersję API, skonfigurować logowanie i uprawnienia, potwierdzić publiczny JPEG galerii i gotowość kontenera przed publikacją. [Publikowanie w Instagramie](https://developers.facebook.com/documentation/instagram-platform/content-publishing). Zabezpieczony podgląd nie jest publicznym źródłem JPEG. Przed podłączeniem transportu konieczne są oddzielna kontrola konta, trwała blokada duplikatów, zapis wyniku i zgoda na publikację. Brak importu opinii Google zgodnie z ograniczeniami [zasad wykorzystania treści Google](https://developers.google.com/my-business/content/policies).

**AI.** Działają lokalne szablony. Funkcja prepareCopy ma wyłącznie interfejs dostawcy z rezerwacją limitu i atrapą w testach. Nie ma połączenia, kluczy ani autoryzacji kosztów. Przed podłączeniem potrzebne są trwała kontrola budżetu i weryfikacja faktów. Wysyłanie danych z formularza lub prywatnych zdjęć pozostaje poza zakresem.

**Pozostałe.** ICS jest lokalny. Otwarcie edytora Google po potwierdzeniu przekazuje termin, lokalizację i opis w adresie. Brak synchronizacji. QR generuje lokalny qrcode-generator 1.4.4 (MIT, kopia licencji w stage-public/js/qrcode.LICENSE.txt). Web Push, automatyczny harmonogram oraz potwierdzenia transakcyjne klienta są wyłączone.

## Aktualizacja po synchronizacji · 16.12.2026

Rozwój odbywa się na develop. Źródłem aplikacji są worker.mjs, jego moduły, migracje SQL i stage-public. GitHub Pages na main i archiwum/github-pages-2025 pozostaje historyczny. Starsze wpisy opisują stan przed synchronizacją. W sprawach wersji i wdrożeń pierwszeństwo ma DEPLOYMENT_REPORT.md.

Przed wdrożeniem uruchom npm ci --ignore-scripts i node check-local.mjs. Testuj w izolacji. Dozwolonym celem testowym jest wyłącznie chroniony vikimeble-podglad-v2 ze swoją D1, Basic, osobną sesją admina i noindex. Bez publikacji, wiadomości i automatycznych migracji. Produkcja, domeny i zmiany w poprzednim podglądzie wymagają osobnej decyzji właściciela.

