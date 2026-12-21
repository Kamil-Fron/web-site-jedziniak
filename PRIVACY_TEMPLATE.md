# Szablon informacji o przetwarzaniu danych osobowych (RODO)

> **STATUS: SZABLON ROBOCZY — NIEPUBLIKOWALNY BEZ UZUPEŁNIENIA I AKCEPTACJI WŁAŚCICIELA.**
> Ten plik znajduje się celowo poza katalogiem `stage-public/` i **nie jest** serwowany publicznie przez Workera.
> Przed utworzeniem publicznej podstrony `/polityka-prywatnosci.html` i podlinkowaniem jej w stopce oraz pod formularzem należy uzupełnić **wszystkie** pola `[UZUPEŁNIJ: ...]` prawdziwymi, zatwierdzonymi danymi pracowni i usunąć tę ramkę.

---

## 1. Administrator danych osobowych

Administratorem Twoich danych osobowych jest:
- **Nazwa firmy / pracowni:** `[UZUPEŁNIJ: pełna nazwa działalności, np. VikiMeble Piotr Jedziniak]`
- **Adres siedziby:** `[UZUPEŁNIJ: ulica, numer, kod pocztowy, miejscowość]`
- **NIP / REGON (jeśli dotyczy):** `[UZUPEŁNIJ: NIP]`
- **Kontakt w sprawach danych osobowych:** `[UZUPEŁNIJ: zatwierdzony adres e-mail i/lub numer telefonu]`

## 2. Jakie dane zbieramy i w jakim celu

Gdy wysyłasz zapytanie przez formularz kontaktowy na stronie, przetwarzamy wyłącznie dane, które sam podasz:
- imię,
- numer telefonu i/lub adres e-mail,
- treść wiadomości oraz opcjonalnie: rodzaj zabudowy, miejscowość, przybliżone wymiary, orientacyjny termin, wybrane inspiracje oraz maksymalnie 3 zdjęcia/szkice pomieszczenia.

**Cel i podstawa prawna przetwarzania:**
- obsługa zapytania, przygotowanie wyceny, umówienie pomiaru i prowadzenie rozmów przed zawarciem umowy — **art. 6 ust. 1 lit. b RODO**,
- prowadzenie bieżącej korespondencji, kalendarza pracowni oraz ewentualne ustalenie, dochodzenie lub obrona przed roszczeniami — **art. 6 ust. 1 lit. f RODO** (uzasadniony interes administratora).

Podanie imienia, wiadomości oraz co najmniej jednej formy kontaktu (telefonu lub e-maila) jest dobrowolne, ale niezbędne do udzielenia odpowiedzi.

## 3. Prywatność zdjęć przesłanych w formularzu

Zdjęcia lub szkice dołączone do zapytania:
- trafiają wyłącznie do prywatnego panelu pracowni (dostęp zabezpieczony logowaniem po stronie serwera),
- **nigdy nie trafiają** do publicznej galerii strony ani na media społecznościowe,
- nie są przekazywane dostawcom modeli AI.

## 4. Odbiorcy danych (podmioty wspierające)

Dane mogą być powierzane wyłącznie zaufanym dostawcom technicznym w zakresie niezbędnym do działania strony:
- **Cloudflare** — hosting strony i baza danych (Cloudflare Workers / D1),
- **`[UZUPEŁNIJ: np. Resend — jeśli aktywowano wysyłkę powiadomień i odpowiedzi e-mail]`** — obsługa wysyłki wiadomości e-mail (bez dołączania prywatnych zdjęć z formularza),
- `[UZUPEŁNIJ: inni odbiorcy, np. biuro rachunkowe przy realizacji umowy — jeśli dotyczy]`.

Jeśli dostawca przetwarza dane poza Europejskim Obszarem Gospodarczym (EOG), odbywa się to na podstawie odpowiednich zabezpieczeń prawnych (np. standardowych klauzul umownych — SCC).

## 5. Okres przechowywania danych

- Dane z zapytań przechowujemy przez czas niezbędny do udzielenia odpowiedzi i prowadzenia rozmów, a następnie przez okres `[UZUPEŁNIJ: np. 12 miesięcy od ostatniego kontaktu / do czasu przedawnienia roszczeń — zatwierdzić z właścicielem]`, chyba że zostanie zawarta umowa (wówczas przez okres wymagany przepisami prawa podatkowego i cywilnego).
- Usunięcie zgłoszenia w panelu pracowni usuwa również powiązane prywatne zdjęcia z bazy.

## 6. Twoje prawa

Przysługuje Ci prawo do:
- dostępu do swoich danych oraz otrzymania ich kopii,
- sprostowania (poprawiania) danych,
- usunięcia danych lub ograniczenia ich przetwarzania,
- wniesienia sprzeciwu wobec przetwarzania opartego na uzasadnionym interesie,
- wniesienia skargi do **Prezesa Urzędu Ochrony Danych Osobowych (UODO)**, ul. Stawki 2, 00-193 Warszawa.

## 7. Pliki lokalne przeglądarki i statystyki

- Strona publiczna nie używa plików cookies reklamowych ani śledzących firm trzecich i nie stosuje profilowania.
- Funkcja „Moje inspiracje” oraz szkic niezakończonego formularza korzystają wyłącznie z pamięci lokalnej Twojej przeglądarki (`localStorage` / `sessionStorage`) — dane te nie trafiają do pracowni przed wysłaniem formularza.
- Strona może zliczać anonimowe, zbiorcze statystyki dzienne (np. otwarcia galerii), respektując sygnały przeglądarki `DNT` oraz `GPC`.

---

### Lista kontrolna przed publikacją (dla wdrożenia produkcyjnego)
- [ ] Wszystkie pola `[UZUPEŁNIJ: ...]` uzupełnione danymi zatwierdzonymi przez Piotra.
- [ ] Brak niepotwierdzonych stwierdzeń lub odniesień do wersji testowej.
- [ ] Utworzona publiczna strona `/polityka-prywatnosci.html` w `stage-public/`, dopisana do `release-profile.mjs` (`publicPage`) oraz podlinkowana w stopce i pod formularzem (krótka klauzula informacyjna).
