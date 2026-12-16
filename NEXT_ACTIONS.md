# Następne kroki po pierwszej iteracji 2.0

## Dla właściciela

Do obsługi wersji testowej nie jest potrzebna dodatkowa płatna usługa.

1. Na telefonie sprawdź wygodę wpisu po rozmowie, wybór klienta po numerze, przywracanie ujęć oraz instalację z przeglądarki. Używaj danych fikcyjnych. Instrukcja jest w OWNER_GUIDE.md.
2. Jeśli chcesz włączyć automatyczne wdrożenia, wykonaj procedurę z DEPLOYMENT_REPORT.md w ustawieniach GitHuba. Najpierw zabezpiecz środowisko i gałąź, dopiero potem włącz STAGING_ENABLED. Nie przekazuj osobistego logowania Wrangler.
3. Przed komunikacją z klientami wskaż docelową stronę Meta i adres nadawcy, zatwierdź teksty wiadomości, sposób obsługi zwrotów i zasady retencji. Autoryzacja ma nastąpić bez udostępniania tokenów w czacie. Integracje opisuje INTEGRATIONS.md.
4. Osobnej decyzji wymagają analiza publicznych zdjęć przez dostawcę AI, limit kosztów, R2, dostęp klienta oraz jakiekolwiek wdrożenie produkcyjne. Nie włączaj ich na tym podglądzie.

## Punkt wznowienia dla programisty

Zacznij od git status i porównania develop z ostatnią wersją aplikacji w RAPORT_VIKIMEBLE_2_0.md. Nie powtarzaj wdrożenia po samej dokumentacji. Wykonaj node check-local.mjs. Zaktualizuj macierz po każdym przejściu od testu lokalnego do chmurowego.

1. Uzupełnij testy graniczne CRM i galerii. W szczególności sprawdź jednoczesne zapisy, archiwalną sprawę klienta spoza 100 rekordów, przywrócenie do pełnego projektu i utratę odpowiedzi w czasie przesyłania. Rozwiąż ograniczenie pobierania całej galerii publicznej, zachowaj działanie zapisanych inspiracji.
2. Przenieś biblioteczne przypisania materiałów i oznaczenia zdjęć do modelu relacyjnego, dodaj bezpieczne ponowne wykorzystanie zatwierdzonych propozycji AI oraz ręczne łączenie istniejących klientów z możliwością wycofania.
3. Dokończ kolejkę poczty, podpisane zwroty, centrum powiadomień i kalendarz publikacji z atrapami i kontrolą czasu letniego. Uruchomienie wymaga odrębnej konfiguracji.
4. Przed produkcją przejrzyj widoczność i retencję danych, dostęp do załączników, sanitację obrazów, obciążenie D1, zgodność domen i indeksowania, politykę prywatności, kontrolę autoryzacji oraz odtworzenie pary kodu i bazy. Nie zdejmuj blokady testów.
