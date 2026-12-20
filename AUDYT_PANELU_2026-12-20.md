# Audyt i poprawki panelu VikiMeble • 20 grudnia 2026

## Wzorce dla jednoosobowej pracowni
- [Jobber: Home](https://help.getjobber.com/en/articles/home-in-the-jobber-app/) pokazuje harmonogram i zadania do wykonania. Pulpit VikiMeble ma odpowiadać na „gdzie dziś jadę i do kogo mam się odezwać?”, bez dominacji tablicy i statystyk.
- [Housecall Pro: Pipeline](https://help.housecallpro.com/en/articles/6185127-getting-started-with-pipeline) stosuje filtry według etapu i oddzielne archiwum. U nas popularne filtry są bezpośrednio widoczne, bez usuwania dokładnego wyboru statusu.
- [Housecall Pro: terminarz w terenie](https://help.housecallpro.com/en/articles/1029139-viewing-your-schedule-in-the-field) traktuje cały termin jako wejście do szczegółów. Na telefonie agenda jest ważniejsza od siatki miesiąca.
- [Houzz Pro: projekty i zapytania mobilnie](https://pro.houzz.com/pro-help/r/manage-projects-and-leads-on-the-mobile-app) rozdziela listę projektów od szczegółów i dodawania materiałów. VikiMeble nie potrzebuje osobnej karty na każde zdjęcie projektu.
- [WCAG 2.2: pole dotyku](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) i [obsługa bez przeciągania](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html): dajemy pierwszeństwo przyciskom, naturalnemu fokusowi, komunikatom tekstowym i przejściom niewymagającym gestu. To wytyczne projektu, nie deklaracja zgodności całego panelu.

Nie kopiujemy rozliczeń, mapowania wielu ekip, pełnego CRM, handlowych KPI ani automatycznej komunikacji. Tablica pozostaje opcjonalna. Karta klienta i dane operacyjne nie były przepisywane.

## Co pokazał audyt V2?
Próby syntetyczne w Chrome 320, 390 i 1366 px oraz przegląd kodu. W starym panelu na komputerze domyślnie uruchamiała się tablica; dzisiejsze pomiary i montaże były w dwóch miejscach. Pulpit sprawdzał kolizje tylko między pomiarami. W telefonie istniejące realizacje zaczynały się około y=872 po formularzu dodawania; podgląd posta około y=903, lista szkiców około y=1127; ustawienia miały ok. 3150 px przewijania. To pomiary syntetyczne, nie stałe wartości dla wszystkich danych.

### Kryteria odbioru
1. **Pulpit.** Plan dnia od pierwszego wejścia. Pomiary i osobne montaże na wspólnej liście z czasem, adresem i notatką; kolizje liczą oba rodzaje spotkań. Kliknięcie wiersza prowadzi do sprawy. Bez terminów dziś widać najbliższą wizytę, jeśli jest zaplanowana.
2. **Zapytania.** Najczęstsze widoki od razu; aktywne nie mieszają się z archiwum; dokładny filtr, wyszukiwanie i eksport zachowują znaczenie. Widoczny reset i stan bez wyników.
3. **Kalendarz.** Najpierw agenda, siatka miesiąca jako pomoc. Wybór dnia niezależny od oglądanego miesiąca; planowanie otwiera się na żądanie. Obsługa telefonu, klawiatury, odwołanych i wieloetapowych montaży.
4. **Realizacje.** Jeden projekt to jedna karta; szkice, publikacje i inspiracje są jasno oddzielone. Dodawanie zdjęć do projektu bez odtwarzania parametrów; status widoczności nie zmienia się automatycznie.
5. **Konfiguracja.** Zachować dotychczasowe ustawienia, integracje i mechanizm zapisu. Nie przenosić automatycznie ustawień między środowiskami.

## Wydanie docelowe
TEST V2 to aktualny wspólny podgląd, z dedykowaną D1 i noindex. Starszy Worker też jest podglądem, a nie potwierdzoną produkcją. Repozytorium ma procedurę wdrażania do TEST V2; brak zweryfikowanego celu produkcyjnego i testów bieżącego kodu w takim profilu. Sama zmiana trybu Workera omija obecne renderowanie strony i część edytorów, a niektóre strony statyczne zawierają noindex. Nie wolno przenosić danych, kluczy i ustawień DEMO w ciemno. Do produkcji potrzebne są właściwy Worker, domena i baza, sprawdzenie funkcji na danych izolowanych i procedura cofnięcia wydania.

Osobno warto uprościć **Publikacje** (pisanie i szkice jako różne zadania), a obsługę **Zapytania** docelowo kierować do tej samej karty niezależnie od punktu wejścia. Te elementy trzeba zmierzyć osobno, nie dodawać kolejnych list rozwijanych z automatu.
