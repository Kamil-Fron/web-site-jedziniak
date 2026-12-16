# Oddzielna instalacja

Skopiuj zweryfikowane źródła z neutralnym szablonem konfiguracji. Nie kopiuj danych, sekretów, eksportów, kont integracji ani katalogu lokalnego. Utwórz odrębne środowisko testowe z pustą bazą i własnymi poświadczeniami. Najpierw zastosuj kolejno skrypty SQL, następnie wypełnij ustawienia firmy. Zweryfikuj brak odwołań do VikiMeble i danych poprzedniej firmy przed udostępnieniem.

Obecny panel obejmuje kontakt, linki, widoczność i dostępność. Nadal trzeba zmienić domyślne wartości w site-settings.mjs, kategorie oraz etykiety w worker.mjs i skryptach klienta, dane strukturalne w portfolio.mjs, statyczne HTML, CSS, logo, ikony, manifest i szablony. Osobno skonfiguruj autoryzację, dostawców i kontrolę CI. Blokady nazwy V2 w staging-ci.mjs celowo uniemożliwiają wdrożenie innej firmy. Nie wystarczy zmienić samej nazwy. Nie ma połączeń między instalacjami ani wspólnej bazy SaaS.
