# Postęp i miejsce wznowienia

Znaczenie statusów: TODO — do podjęcia; IN_PROGRESS — w pracy; IMPLEMENTED — napisane, bez pełnej weryfikacji; VERIFIED — zakres testu opisany; BLOCKED — zależność do odblokowania; DEFERRED — świadomie później.

| Status | Zakres | Stan i kryterium następnego kroku |
| --- | --- | --- |
| VERIFIED | Historyczny GitHub Pages | Starszy kod zarchiwizowany bez zmiany main i działania witryny. |
| VERIFIED | Chroniony podgląd Cloudflare | Ostatnio testowany za hasłem, z osobną sesją admina i nagłówkiem noindex. Nie wyłączać ochrony. |
| VERIFIED | Formularz, ustawienia i layout | Oba typy zgłoszeń w Chrome, zapis w panelu, prywatny załącznik i układ 320/390/768/1280 px. E-mail nie został wysłany. |
| VERIFIED | Wprowadzanie zdjęcia pracowni | Test lokalny wysłania, dopasowania kadru i usunięcia. Na działającym podglądzie sprawdzono obecność kontrolki. Prawdziwe zdjęcie nadal potrzeba od pracowni. |
| VERIFIED | Link Google Maps | Stopka testowej strony prowadzi do potwierdzonej wizytówki. Nie kopiowano treści opinii. |
| IN_PROGRESS | Dokumentacja − uporządkowanie | Ten zestaw dokumentów opisuje ostatnio potwierdzony stan. Trzeba porównać go z rzeczywistymi plikami przy imporcie, bez niszczenia nowszych notatek. |
| BLOCKED | Import pełnych źródeł | Ostatnia kontrola: brak dostępu do aktualnej kopii Windows. Zdobądź czytelną kopię plików, porównaj ją z wdrożeniem, sanituuj i przygotuj bezpieczny commit. |
| IMPLEMENTED | Kandydat modelu realizacji | Osobny pakiet bez połączenia z produktem. 8 testów Node/SQLite i scenariusz Chrome na 6 szerokościach wyłącznie na danych syntetycznych. Nie oznaczać jako wdrożony. |
| BLOCKED | Facebook na podglądzie | Po podmianie tokenu test pokazał niezgodność ID (HTTP 409). Nie podmieniać ID na przypadkowe ani nie wysyłać postów w celu diagnozy. |
| BLOCKED | E-mail i rzeczywiste materiały | Wysyłka nieaktywna; brak zweryfikowanego nadawcy i odbiorcy. Poczekać na potwierdzone dane, zdjęcia oraz opinie. |
| DEFERRED | Domena, publiczna premiera, AI | Wznowić tylko po akceptacji i po synchronizacji źródeł. |

**Wznów tutaj:** odczytaj najnowszy katalog i wszystkie dokumenty. Ustal, czy moduł realizacji już rozpoczęto w aktualnej kopii. Najpierw zabezpiecz i udokumentuj zgodny import źródła Cloudflare. Dopiero potem wybierz niedokończony fragment z etapów 1–2. Nie wykorzystuj repozytorium GitHub Pages jako zamiennika brakującej kopii.
