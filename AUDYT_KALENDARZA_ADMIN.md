# Audyt i poprawki kalendarza panelu

## Zaobserwowany problem

Przy układzie jednokolumnowym siatka miesiąca była przed listą wizyt. Operator najpierw oglądał daty i filtry, choć najczęściej potrzebował aktualnej godziny, miejsca i przejścia do sprawy. Następny miesiąc w siatce zmieniał też datę i przełączał agendę na dzień.

## Zmiana

- Kalendarz pokazuje najpierw agendę, a pod nią najbliższe terminy. Na telefonie siatka miesiąca jest niżej, na komputerze obok, w spójnej kolejności także dla klawiatury.
- Nad agendą są bezpośrednio „Poprzedni”, „Dziś”, „Następny”, data, okres i rodzaj terminu. Strzałki przesuwają dzień, tydzień lub miesiąc zgodnie z wybranym okresem.
- Strzałki siatki zmieniają tylko oglądany miesiąc; kliknięty dzień przenosi agendę na ten dzień. Po powrocie z karty zapamiętany jest kontekst kalendarza w bieżącym panelu.
- „+ Termin” nadal nie pokazuje formularza przy zwykłym otwarciu widoku. Jawny skrót „Zaplanuj pomiar” od razu otwiera tę samą sekcję, z fokusem. Otwarcie nie zapisuje terminu. Obok rodzaju wizyty pozostały godzina, dane sprawy, miejsce i ostrzeżenia o kolizji.

## Próby odbioru

Uruchomienie: `node qa-v2-admin-agenda.mjs`. Chrome z izolowaną bazą testową na 320, 390 i 1366 px: aktualna agenda przed siatką i pierwsza pozycja bez przewijania na telefonie, brak poziomego przepełnienia, poprawna kolejność czasu, dwa osobne montaże tego samego dnia, niewidoczny odwołany montaż, kolizja pomiar–montaż, filtr rodzaju, przejście z najbliższego terminu do właściwej sprawy, zapamiętanie daty i filtra po zapisie montażu, nawigacja dzień/tydzień/miesiąc (w tym krótszy miesiąc), niezależność siatki oraz planowanie klawiaturą i powrót fokusu.

Rozmiary telefonu są emulacją; nie testowano fizycznego telefonu ani produkcyjnych danych. Bez zdalnych zapisów, zmian schematu, wdrożenia lub publikacji.
