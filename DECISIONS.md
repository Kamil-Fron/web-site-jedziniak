# Rejestr decyzji

| Decyzja | Dlaczego | Co mogłoby ją zmienić |
| --- | --- | --- |
| Zachować historyczne GitHub Pages i oddzielić je od Workera | Obie wersje mają inną architekturę i inne dane; nie chcemy zepsuć istniejącej witryny. | Oddzielna zgoda właściciela na zmianę routingu lub wygaszenie starej witryny. |
| Cloudflare Workers + Static Assets + D1 na podglądzie | Jedno środowisko obsługuje frontend i trwały zapis. GitHub Pages nie uruchamia serwera Express. | Realny pomiar rozmiaru danych, ograniczeń lub kosztów i decyzja o przeniesieniu. |
| Podgląd pozostaje za hasłem, z osobną sesją admina i noindex | To test, nie publiczna premiera. | Zmienić dopiero osobno dla docelowej domeny, nigdy wbrew ochronie podglądu. |
| Formularz prosty domyślnie, szczegóły projektu na żądanie | Klient ma szybko zadać pytanie, a pracownia może uzyskać komplet przy wycenie. | Wyniki realnej obsługi; dodatkowe pola tylko, jeśli oszczędzają pracę. |
| Prywatne załączniki oddzielone od galerii i materiałów do publikacji | Zdjęcie wnętrza klienta nie jest materiałem marketingowym. | Tylko odrębna, świadoma zgoda i osobny proces dodawania publicznych materiałów. |
| Autentyczne realizacje zamiast zdjęć stockowych jako portfolio | Zdjęcie ma dowodzić jakości pracy konkretnej pracowni. Przykłady i ilustracje są oznaczane. | Zdjęcia i opisy zaakceptowane przez pracownię. |
| Facebook wyłącznie po świadomym wyborze, jedna partia = jeden post | Unikamy podwójnej publikacji i wysyłki do złej strony. Stan niejasny po awarii oznacza kontrolę, nie automatyczną powtórkę. | Osobno zatwierdzony i zweryfikowany proces publikacji z harmonogramem. |
| Google: link do wizytówki i potwierdzone opinie zbierane osobno | Link pokazuje oryginalne źródło; nie archiwizujemy opinii Google w prywatnej bazie, żeby wybierać cytaty do publikacji. | Oficjalny dostęp i sposób wyświetlania spełniający aktualne warunki usługi. |
| Najpierw prawdziwe treści i techniczne SEO, nie sztuczki na AI | Czytelne, indeksowalne treści po premierze służą klientom oraz wyszukiwarkom. | Nowe konkretne wymagania potwierdzone we właściwej dokumentacji. |
| AI tylko jako opcjonalny pomocnik administratora | Nie jest konieczny do używania strony. Szkice do sprawdzenia, żadnego automatycznego zgadywania. | Test z konkretną korzyścią, limity kosztów i odpowiednia kontrola danych. |
