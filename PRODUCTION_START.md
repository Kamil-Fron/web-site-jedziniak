# Instrukcja startu odrębnej produkcji VikiMeble (DOKUMENT OPERACYJNY)

> **WAŻNE:** Ten dokument oraz plik `wrangler.production.template.json` są wyłącznie przygotowaniem. **Nie uruchamiaj wdrożenia produkcyjnego** bez osobnej decyzji właściciela, kompletnych danych/materiałów Piotra i przejścia pełnej listy kontrolnej poniżej.
> Środowisko `TEST V2` (`vikimeble-podglad-v2`) oraz starsze Workery i bazy D1 pozostają całkowicie odseparowane i nietknięte.

---

## 1. Izolacja środowiska produkcyjnego

1. Utwórz **nowy, osobny Worker** w Cloudflare (nie nadpisuj `vikimeble-podglad-v2` ani starszego podglądu).
2. Utwórz **nową, pustą bazę D1** dla produkcji — nigdy nie przenoś ani nie kopiuj bazy `TEST V2` z danymi DEMO.
3. Skopiuj `wrangler.production.template.json` do lokalnego, ignorowanego przez Git pliku konfiguracyjnego poza repozytorium (np. `.prod.json` — upewnij się, że nie trafi do Git).
4. Zastąp wszystkie wartości `REPLACE_WITH_*` docelowymi identyfikatorami produkcji.

## 2. Migracje bazy produkcyjnej (001–015)

Na nowej, pustej bazie produkcyjnej D1 wykonaj kolejno migracje:
`001-init.sql` → `002-site-settings.sql` → `003-facebook-one-test.sql` → `004-facebook-publish.sql` → `005-inquiry-v2.sql` → `006-workshop-and-project.sql` → `007-projects.sql` → `008-leads.sql` → `009-studio.sql` → `010-reviews.sql` → `011-covers.sql` → `012-delivery.sql` → `013-platform.sql` → `014-cases.sql` → `015-previews.sql`.

- **Nie importuj** pakietu DEMO (`demo-v2-*`).
- Po migracjach wykonaj `PRAGMA quick_check;` i `PRAGMA foreign_key_check;`.

## 3. Sekrety i zmienne środowiskowe Workera

Ustaw wyłącznie w Cloudflare (**Workers Secrets**, nigdy w repozytorium Git):
- `ADMIN_PASSWORD` — silne hasło panelu (min. 16 znaków, unikalne dla produkcji, inne niż na TEST V2).
- `RATE_SECRET` — losowy sekret (min. 32 znaki) do hashowania limitów prób.
- `RESEND_API_KEY` — klucz API Resend dla zweryfikowanej domeny nadawczej (wymagany do powiadomień o zapytaniach oraz wysyłki odpowiedzi e-mail z panelu).

Zmienne tekstowe (`vars`):
- `STAGE_MODE="production"`
- `PUBLIC_ORIGIN="https://<docelowa-domena>"` (bez ukośnika na końcu; indeksowanie aktywuje się wyłącznie gdy `STAGE_MODE=production`, HTTPS oraz `url.origin === PUBLIC_ORIGIN`).
- `VIKI_ADMIN_URL="https://<docelowa-domena>/admin/dashboard.html"`
- `VIKI_INQUIRY_FROM="<zweryfikowany-nadawca@domena>"`
- `VIKI_PANEL_REPLY_ENABLED="false"` (osobny przełącznik odpowiedzi e-mail z panelu — domyślnie wyłączony; włączyć dopiero po zweryfikowaniu `VIKI_REPLY_TO` i teście)
- `VIKI_REPLY_TO="<docelowa-skrzynka-odpowiedzi>"` (osobne ustawienie Reply-To dla odpowiedzi z panelu; nie używa prywatnego `notificationEmail`)
- `FACEBOOK_PUBLISH_ENABLED="false"` (pozostaje wyłączone — Piotr nie ma obecnie fanpage’a; nie podłączaj bez osobnej decyzji).

## 4. Domena i DNS

1. Podłącz docelową domenę jako **Workers Custom Domain** (HTTPS, SSL Full/Strict) oraz skonfiguruj jednoznaczne przekierowanie `www` ↔ domena główna zgodne z `PUBLIC_ORIGIN`.
2. Dla wysyłki poczty (Resend) dodaj rekordy DNS **SPF** (bez powielania istniejących wpisów SPF) i **DKIM** ze wskazanej domeny nadawczej, a następnie politykę **DMARC** (na start `p=none` z monitoringiem).
3. Wyłącz `workers_dev` i `preview_urls` w konfiguracji produkcyjnej, aby uniknąć duplikatów.

## 5. Materiały Piotra i wymogi formalne przed publikacją

- [ ] Uzupełnione i zatwierdzone przez Piotra dane w **Panel → Ustawienia → Dane pracowni** (telefon publiczny, obszar dojazdu, opis pracowni, link do Map Google i ewentualny link QR do opinii).
- [ ] Uzupełniony prywatny `notificationEmail` w **Panel → Ustawienia → Połączenia**.
- [ ] Dodane prawdziwe realizacje Piotra (min. 3–5 realizacji w kluczowych kategoriach), ustawione okładki HERO, Oferty, Materiałów i Kontaktu oraz prawdziwe zdjęcie pracowni. **Zero grafik AI jako prac pracowni.**
- [ ] Uzupełniony i zaakceptowany przez Piotra `PRIVACY_TEMPLATE.md` → przekształcony w publiczną stronę `/polityka-prywatnosci.html` i podlinkowany w stopce oraz pod formularzem.
- [ ] Wykonany jeden kontrolowany test wysyłki formularza i odpowiedzi e-mail z panelu + fizyczne potwierdzenie doręczenia na skrzynce docelowej (w tym sprawdzenie folderu Spam).

## 6. Obowiązkowa kontrola na fizycznym iPhonie

Przed ogłoszeniem startu sprawdzić na fizycznym iPhonie (iOS Safari):
- [ ] Wybór i dodanie zdjęć z aparatu (HEIC / konwersja do JPEG / kompresja do 3 zdjęć w formularzu i do 6 w panelu).
- [ ] Klawiatura ekranowa i widoczność pól/przycisków w formularzu, karcie klienta, edytorze e-maila i kalendarzu (oraz pole `<input type="month">` w Ustawieniach → Terminy).
- [ ] Podgląd załączonych zdjęć od klienta (otwarcie bez pobrania, gesty, zamykanie, osobne „Pobierz”).
- [ ] Gesty karuzeli HERO/Oferty, powiększenie i dymki detali w galerii, orientacja pozioma.
- [ ] `tel:`, `mailto:`, vCard (`VikiMeble.vcf`), `pomiar.ics` w Kalendarzu Apple, skanowanie kodów QR oraz instalacja PWA panelu na ekranie głównym.

## 7. Weryfikacja po wdrożeniu i procedura cofnięcia

Po wdrożeniu (najpierw zawsze `wrangler deploy --dry-run` oraz `npm ci --ignore-scripts && node check-local.mjs`):
1. Anonimowo sprawdź: `/` (`200`, brak `noindex`, poprawny `canonical` i JSON-LD), `/robots.txt` (`Sitemap: https://<domena>/sitemap.xml`), `/sitemap.xml` (bez `demo-v2-*`), `/design/hero-03` (`404`), `/api/contact` (`410`), `/admin/dashboard.html` (`303 /login`), `/api/admin/*` i prywatne załączniki (`401`).
2. Po zalogowaniu do panelu sprawdź etykietę „Strona publiczna”, wskaźnik konfiguracji poczty w Ustawieniach → Połączenia, brak wzmianki o `vikimeble-podglad` oraz wylogowanie.
3. **Cofnięcie:** zapisz UUID poprzedniej wersji Workera i wykonaj prywatny eksport D1 (`wrangler d1 export --remote`) poza repozytorium przed każdą aktualizacją. W razie awarii przywróć poprzednią zgodną wersję Workera; nie uruchamiaj starszego Workera na bazie v2 i nie nadpisuj nowszych zgłoszeń starą kopią bazy bez uzgodnienia.

*(Uwaga: optymalizacja nagłówków `Cache-Control` dla mediów produkcyjnych jest celowo wyłączona z obecnej partii i pozostaje osobnym zadaniem do decyzji przed większym ruchem.)*
