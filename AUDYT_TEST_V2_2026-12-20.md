# Audyt VikiMeble TEST V2 · 20.12.2026

Punkt odniesienia: develop 964e046. To odbiór techniczny na syntetycznych danych, nie badanie z klientami. Nie zmieniano danych w Cloudflare ani konfiguracji produkcyjnej. Nie aktualizowano historycznego wyniku 22/29.

| Priorytet | Ustalenie | Dowód i kryterium odbioru |
| --- | --- | --- |
| P1 przed premierą | Ustalić docelowy tryb produkcyjny. Sam przełącznik nie wystarcza: Worker składa obecny wygląd głównej i galerii w gałęzi TEST, a zapasowe szablony zawierają noindex. | Sprawdzić równoważny wygląd i funkcje, docelową domenę, robots, sitemapę i potwierdzone dane firmy w odizolowanej konfiguracji. TEST V2 zachowuje noindex. |
| P1 | Powstrzymać przepełnienie karty klienta w widoku Przypomnienia przy 320 px. | GitHub Actions 50552630277, qa-local.mjs:143, scrollWidth większy niż clientWidth. Test kontrolny: wszystkie elementy i stopka mieszczą się bez bocznego przewijania. |
| P1 | Oddzielić szybki kontakt od zapytania projektowego. | Chrome 320, 390 i 1440 px: Zaplanuj meble rozwija ten sam formularz pod #contact. Następna zmiana: krótki formularz na głównej, link pod nim, osobna prosta trasa z inspiracjami i opcjonalnymi danymi. Ponownie użyć szkicu oraz endpointu, bez drugiej kolejki w panelu. |
| P1 | Skrót z galerii zamyka szczegóły zapytania. | Odtworzone w Chrome 390 i 1366 px, w pustej karcie i przy zapisanym krótkim szkicu: #zaplanuj rozwija panel, ale odtwarzanie szkicu go zwija. Treść szkicu pozostaje. |
| P2 | Uporządkować dymek w pełnym podglądzie zdjęcia. | Sprawdzić trwałość opisu przy ruchu kursora, fokus, Escape, dotyk, pozycję przy krawędzi i poprzednie/następne zdjęcie. |
| P2 | Zachować kontekst zdjęcia i kategorii. | W kodzie serce w podglądzie zapisuje notatkę pod kluczem zdjęcia, a sąsiednie „Zapytaj” wysyła klucz projektu. Powrót z projektu do galerii przez link zeruje filtr. Pełny scenariusz do następnej iteracji. |
| P2 przed użyciem przez pracownię | Potwierdzić prawdziwe materiały i dane oraz faktyczne doręczenie powiadomienia na uzgodnioną skrzynkę. | Testy lokalne sprawdzają zapis i błąd transportu. Nie świadczą o doręczeniu ani o publikacji Facebook. Pełny import z Google to osobna decyzja po potwierdzeniu dostępu i zasad użycia danych. |
| P3 | Nie rozpoczynać przebudowy wydajności, chatbota ani nowych animacji bez potrzeby. | Nie mierzono wskaźników w terenie; to nie jest potwierdzenie poprawy LCP ani pełnej zgodności WCAG. |

## Potwierdzony punkt odniesienia

- qa-ux-forms.mjs: krótkie zapytanie, awaria odpowiedzi i ponowienie bez duplikatu; szczegółowe zapytanie, inspiracje i prywatne załączniki.
- qa-v2-inquiry-inspirations.mjs: powrót z galerii, odświeżenie, szkic i plik, czyszczenie po skutecznym zapisie.
- qa-v2-navigation.mjs: 320, 390, 800, 1280, 1440, 1600 i 1920 px. Osobna próba Główna → Zaplanuj → Galeria 320, 390 i 1440 px nie wykazała przepełnienia ani błędów JS.
- Gość otrzymuje 401 na API administratora. Testy formularzy tylko w lokalnym środowisku.

## Zasada publikacji

Zwykły push uruchamia kontrole, nie może automatycznie wdrożyć podglądu. Publikacja TEST V2 jest osobnym krokiem po zatwierdzeniu całej partii i testach. Produkcja, D1 oraz pozostałe Workery bez zmian.

## Pierwsza partia: zweryfikowane lokalnie

- „Zaplanuj meble” z galerii otwiera szczegóły nawet przy zachowanym krótkim szkicu. 4/4 prób (390 i 1366 px, z zapisanym szkicem i bez). Zwykły Kontakt nie wymusza rozwinięcia. To poprawka przejścia, nie osobna podstrona.
- Przy 320 px nagłówek karty klienta zawija przyciski zamiast wypychać przycisk zamknięcia. Izolowana regresja Chrome: 323/303 px przed, 303/303 po przy wymuszonym pasku 17 px i poszerzonych metrykach tekstu. Cały lokalny scenariusz karty, przypomnienia i montaży przeszedł na syntetycznej bazie. Kontrola GitHub Actions w środowisku Linux pozostaje osobnym dowodem.
- Dymek detalu zostaje w widocznym obszarze po powiększeniu; sprawdzono przejście kursorem na opis, zamknięcie Escape, fokus i dotyk (390 i 1366 px). Galeria zachowuje jeden zestaw detali w pełnym podglądzie oraz ścieżkę zapasową.
