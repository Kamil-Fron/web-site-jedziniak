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
