# Audyt i rozbieżności

**Punkt odniesienia: 16 grudnia 2026.** Dane o podglądzie pochodzą z wcześniejszych rzeczywiście wykonanych wdrożeń i testów; nie są certyfikatem aktualnego stanu nieodczytanych plików.

| Kontrola | Wynik |
| --- | --- |
| Repozytorium | main zawiera starszą wersję; archiwum utrwala historyczny stan. Pełne źródło Cloudflare nie zostało odnalezione na GitHubie. |
| Kod wersji Cloudflare | Ostatnio odczytany w lokalnej kopii Windows poza klonem starszego repozytorium. Najnowsze niezapisane zmiany nie są zweryfikowane bez ponownego dostępu. |
| Dokumentacja | Dotychczas: starszy README repozytorium, lokalne pliki pomocnicze i osobny raport z analizy, rozproszone wyniki prób. Nie potwierdzono aktualnej kopii wszystkich wymaganych plików Markdown. Ten pakiet dokumentacji porządkuje ustalenia. |
| Działające elementy podglądu | Kategorie, galeria, ustawienia, logowanie i panel, dwa formularze, prywatne zdjęcia, edycja zdjęcia „O pracowni”, stopka i link Google, podstawowe SEO podstron. |
| Kluczowe braki przed premierą | Autentyczne realizacje i zaakceptowane opinie, potwierdzone dane kontaktowe i obszar obsługi, ustalenie docelowej domeny, test e-maila, ponowna diagnoza testowego Facebooka. |

## Zasady prezentacji
- Wygląd publiczny pozostaje lekki i spokojny. Rozbudowa ma pomóc klientowi oraz pracowni, nie dodawać ekranów i ozdobników dla samych ozdobników.
- Wcześniejsza referencja Meble Kass była inspiracją dla konkretnego opisu procesu i doboru materiałów, nie dla cięższego układu ani powielania treści.
- Materiały potwierdzone w dotychczasowych ustaleniach: Pfleiderer, Egger, Swiss Krono, Kronospan; akcesoria Blum, Sevroll i GTV. Nie przypisujemy marki do konkretnego zdjęcia bez danych od pracowni.
- Zwykłe pytanie ma trzy pola. Zapytanie projektowe pokazuje opcjonalne: rodzaj zabudowy, miejscowość, wymiary i do trzech zdjęć. Nie dodajemy kolejnych pól do zwykłego pytania.
- Żadnych sztucznych realizacji, zmyślonych opinii, niepotwierdzonych terminów czy cen. Przejrzysta lista źródeł opinii jest ważniejsza od liczby cytatów.

## Pierwsze zadanie audytowe po odzyskaniu dostępu
Porównać miejscową kopię, datę i wersję Workera, pliki migracji i D1, oraz git-status rzeczywistego katalogu. Zabezpieczyć zmiany. Ustalić, czy nowe pliki projektowe już istnieją; nie nadpisywać ich automatycznie. W osobnym commicie importować wyłącznie sprawdzony kod, bez uruchamiania wdrożenia. Sprawdzić, czy historyczny GitHub Pages nie reaguje na proponowany import.
