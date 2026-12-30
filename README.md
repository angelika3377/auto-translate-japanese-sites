# Japonia po polsku · JP-PL 2.0

Skrypt do Tampermonkey automatycznie tłumaczy japoński tekst na polski w głównym dokumencie witryn z końcówką `.jp`. Działa m.in. na BOOK☆WALKER i BOOTH. Adresy `pixiv.net` i inne domeny poza `.jp` pozostają poza zakresem.

[Zainstaluj lub zaktualizuj JP-PL.user.js](https://github.com/angelika3377/auto-translate-japanese-sites/raw/HEAD/JP-PL.user.js). Zatwierdź uprawnienia w Tampermonkey i odśwież kartę. Sterowanie jest w menu rozszerzenia. Na stronie nie ma pływającego panelu.

## Jak działa

- Lokalny słownik obejmuje zakupy, mangę i fragmenty koszyka BOOK☆WALKER.
- Google Translate obsługuje pozostałe teksty. Kolejka preferuje widoczne przyciski i pobliską treść. Skrypt grupuje japońskie fragmenty akapitów, zachowuje elementy HTML i w razie utraty znaczników próbuje tłumaczenia osobno.
- Przy przejściowych błędach ponawia zapytanie po 1, 3 i 8 sekundach. Ograniczenia usługi mogą pozostawić część tekstu w oryginale. W menu wybierz „Ponów brakujące tłumaczenia”.
- Skrypt wykrywa zmiany treści i dostępne otwarte drzewa Shadow DOM. Pomija wybrane oznaczone nazwiska autorów, marki i tytuły. Nie rozpoznaje tekstu na obrazach.
- „Oryginał / polski” przełącza język bieżącej karty. Pamięć przekładów znika po przeładowaniu.
- Przy rozpoznanych cenach pojawia się orientacyjna kwota w PLN. Kurs średni JPY z tabeli A NBP jest buforowany przez 6 godzin. Bank może zastosować inny kurs. Przelicznik można wyłączyć w menu.

## Prywatność

Skrypt automatycznie wysyła rozpoznane fragmenty do nieoficjalnego interfejsu Google Translate, także po zalogowaniu. Omija pola edycji i część danych wrażliwych, ale filtry nie zapewniają anonimowości. Wyklucz w Tampermonkey witryny z poufnymi treściami przed ich odwiedzeniem. Przy pierwszym żądaniu rozszerzenie może poprosić o dostęp do usługi.

Opcjonalny MyMemory jest domyślnie wyłączony. Po włączeniu w menu i potwierdzeniu może otrzymywać krótkie teksty w razie awarii Google. Do NBP trafia wyłącznie zapytanie o kurs JPY. Preferencje przelicznika i MyMemory są wspólne dla wszystkich obsługiwanych witryn.

## Credits

Dziękuję **fishjar (Gabe)** i współtwórcom [KISS Translator](https://github.com/fishjar/kiss-translator) za otwarte udostępnienie projektu. Analiza wersji 2.2.10 zainspirowała priorytetyzację widocznych treści, grupowanie fragmentów tekstu, kolejkę zapytań i ponawianie prób. Szczególnie pomocne były [translator.js](https://github.com/fishjar/kiss-translator/blob/HEAD/src/libs/translator.js), [translationTargets.js](https://github.com/fishjar/kiss-translator/blob/HEAD/src/libs/translationTargets.js), [batchQueue.js](https://github.com/fishjar/kiss-translator/blob/HEAD/src/libs/batchQueue.js) i [pool.js](https://github.com/fishjar/kiss-translator/blob/HEAD/src/libs/pool.js).

JP-PL implementuje te pomysły samodzielnie. [Licencja KISS Translatora (GPL v3)](https://github.com/fishjar/kiss-translator/blob/HEAD/LICENSE) dotyczy projektu źródłowego.

Usługi zewnętrzne — [Google Translate](https://translate.google.com/), [MyMemory](https://mymemory.translated.net/) oraz [Narodowy Bank Polski](https://api.nbp.pl/).
