> TEST V2 · 17.12.2026 · [Odbiór, testy, integracje i następne kroki](ODBIOR_V2.md). Publiczny podgląd bez Basic, noindex, panel i prywatne załączniki za logowaniem. Poniższe wpisy o wymaganym Basic i wcześniejszych wersjach mają charakter historyczny. Pozostałe ograniczenia bezpieczeństwa obowiązują.

# Plan etapów

Najpierw uporządkowanie źródła, potem kolejne funkcje. Zawsze przed rozpoczęciem porównaj plan z aktualnym PROGRESS.md i kodem. Nie scalaj modułów, jeśli już coś wykonuje tę samą pracę.

| Etap | Zakres | Kryterium zakończenia |
| --- | --- | --- |
| 0. Ciągłość projektu | Audyt źródła i dokumentacji, sanitacja, pojedynczy import aktualnego kodu do repozytorium, powtarzalny start lokalny | Nowy agent uruchamia aktualną wersję z czystego checkoutu i zna różnicę między nim a podglądem. |
| 1. Realizacje | Grupowanie istniejących zdjęć w szkice i projekty, okładka, kolejność i stabilny adres | Dotychczasowe zdjęcia zachowują adresy; gość nie widzi szkiców; działają dodawanie, edycja i publikacja w izolowanym teście. |
| 2. Galeria i inspiracje | Przyjazna obsługa zdjęć, kontekst projektu, lokalne ulubione, opcjonalne notatki; świadome dołączenie do formularza | Bez konta, bez wysyłki osobistych notatek bez zgody; test mobilny, klawiatura i obsługa brakujących zdjęć. |
| 3. Panel i organizacja | Lepsza obsługa zdjęć, mały CRM w istniejących zgłoszeniach, statusy, notatki, dostępność, pomiar i ICS | Ścieżki na telefonie nie wymagają zbędnych kliknięć, nie ma drugiej bazy zgłoszeń i nie trzeba automatycznie łączyć kalendarza. |
| 4. Powiadomienia i publikacje | Potwierdzony test poczty, status dostarczenia, szkice, podgląd i historia publikacji | Brak duplikatów, błędy zewnętrzne nie gubią danych, brak automatycznej publikacji na koncie produkcyjnym. |
| 5. Zaufanie i widoczność | Prawdziwe realizacje, opinie, wizytówka, dostępne metadane, sitemap i canonical na docelowej domenie | Treść potwierdzona z pracownią, podgląd nadal nie jest indeksowany; pomiary bez fingerprintingu. |
| 6. Opcje | Tryb prezentacyjny, instalowalny panel, dobrowolne powiadomienia, AI wewnętrzne jako szkice | Dopiero gdy jest praktyczna potrzeba i wystarczają dane; żaden rdzeń nie zależy od AI ani płatnego API. |

Nie zaczynać od chatbota, kalkulatora obiecującego ceny, automatycznego publikowania lub generowania stron miejscowości. Pomysł AI: pomoc w tworzeniu opisów i postów w panelu, bez wymyślania faktów i bez automatycznego przesyłania prywatnych zapytań dostawcy.

## Kolejność po lokalnej iteracji 16.12

1. Odtworzyć chroniony podgląd na osobnym celu D1, porównać schemat z 001–006 i przetestować przejście do 012 z odtworzeniem kopii. Nie importować danych mieszkań do testów. Tryb zdalny wymaga odrębnej autoryzacji.
2. Zamknąć lokalne luki jakości. Sprawdzić stronicowanie zapytań w interfejsie oraz dodać wznawianie wysyłki, kontrolę masy odpowiedzi galerii, testy awarii pliku, prywatności EXIF i terminów zmiany czasu. Sprawdzić na urządzeniach fizycznych.
3. Po potwierdzeniu kont wykonać odrębne testy integracyjne poczty, Facebooka i instalacji mobilnej. Powiadomienia push i harmonogramy wymagają osobnego projektu dostarczenia.
4. Przed premierą wybrać autentyczne treści, zasady retencji, domenę, mapę witryny oraz strategię miniatur i pamięci podręcznej. Szczegółowe kryteria są w PROGRESS.md.

## Aktualizacja po synchronizacji · 16.12.2026

Rozwój odbywa się na develop. Źródłem aplikacji są worker.mjs, jego moduły, migracje SQL i stage-public. GitHub Pages na main i archiwum/github-pages-2025 pozostaje historyczny. Starsze wpisy opisują stan przed synchronizacją. W sprawach wersji i wdrożeń pierwszeństwo ma DEPLOYMENT_REPORT.md.

Przed wdrożeniem uruchom npm ci --ignore-scripts i node check-local.mjs. Testuj w izolacji. Dozwolonym celem testowym jest wyłącznie chroniony vikimeble-podglad-v2 ze swoją D1, Basic, osobną sesją admina i noindex. Bez publikacji, wiadomości i automatycznych migracji. Produkcja, domeny i zmiany w poprzednim podglądzie wymagają osobnej decyzji właściciela.

