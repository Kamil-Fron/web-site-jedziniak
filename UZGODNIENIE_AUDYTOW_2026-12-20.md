# Uzgodnienie audytów Antigravity i Codexa — 20 grudnia 2026

Punkt odniesienia: develop po zmianach panelu (534e0a9), a nie stary katalog V3. Źródła: rozmowy Antigravity „Porządkowanie” / „Panel admina”, odpowiedni wątek Codexa i aktualny kod. Nie zmieniano baz, domen ani danych użytkownika.

## Ścieżka galeria → zapytanie (Antigravity)
1. **Zaplanuj meble:** wcześniejsza poprawka przywracania szkicu jest już w repo. Odróżniono planowanie od zwykłego kontaktu: widok przewija się do otwartych szczegółów i ustawia na nich fokus. Nadal jest to wspólny formularz, nie nowa podstrona.
2. **Notatka ze zdjęcia:** konsultacja rozpoczęta w podglądzie zdjęcia dołącza oglądane zdjęcie z jego notatką. Z karty realizacji ten sam przycisk nadal dotyczy całego projektu.
3. **Zapisane inspiracje:** licznik i dostęp do albumu są w zwykłym formularzu, również gdy dodatkowe pola są zamknięte.
4. **Kontekst:** powrót z karty projektu przywraca kategorię i frazę wyszukiwania. Kontakt i planowanie z galerii uzupełniają kategorię bez nadpisywania ręcznego wyboru zachowanego w szkicu.
5. **Walidacja:** niekompletny adres e-mail blokuje wysyłkę przy polu. Błędy zdjęć nie są chowane w zwiniętym formularzu. Nie przywrócono pozycji „Realizacje” w menu strony startowej, bo wcześniej została usunięta na wyraźne polecenie; istniejące wejścia do galerii pozostały.
6. **Zdjęcia:** nowy wybór dopisuje zdjęcia do limitu trzech. Niepoprawna partia nie usuwa poprzedniej; podczas kompresji zachowuje się ostatni ukończony szkic. Ostrzeżenie przy opuszczaniu strony zależy od przeglądarki; nie gwarantuje zachowania plików jeszcze nieprzetworzonych.

## Porządkowanie starszej kopii
- Usunięto z aktywnego repo dziewięć plików JavaScript bez odwołań w HTML, kodzie czy konfiguracji. Usunięto też kod starego menu z aktywnego skryptu i poprawiono odnośniki zapasowego menu podstron.
- Starego Expressa i generatorów wymienionych w audycie nie było w aktualnym repo. Pozostawiono package-lock.json (potrzebny w GitHub Actions) oraz testy regresji Facebooka. Nie usunięto katalogów, kopii ani baz.
- Zostawiono starszy arkusz nadal dołączany przez podstrony: definiuje m.in. globalne style aktywnych elementów, a nie tylko nieużywaną nawigację. Bez osobnej kontroli wyglądu nie jest bezpiecznym kandydatem do usunięcia.
- Usunięcie nieistniejącego zapytania zwraca 404. Nieużywane `/api/refresh-categories` wyłączono w TEST V2; `/api/categories` i używany odrębny starszy formularz `/api/contact` zachowano.

## Codex
- Korekta dymków po powiększeniu oraz obsługa klawiaturą i dotykiem już były w develop i mają test (nie trzeba przenosić ich ponownie).
- Układ panelu, wspólna karta klienta, agenda, grupy ustawień i uproszczona nawigacja są już w develop. Nie należy utożsamiać stanu repozytorium z wersją wdrożoną na Cloudflare.
- Osobna podstrona zapytania projektowego, prawdziwa poczta/fanpage, przeniesienie mediów do R2 oraz zatwierdzenie profilu produkcyjnego pozostają odrębnymi tematami. Bez zmiany źródła danych, aktywacji usług i przenoszenia sekretów.
