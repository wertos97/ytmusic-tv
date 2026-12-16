# YouTube Music TV

Nieoficjalny userscript do Violentmonkey. Dodaje do YouTube Music widok pełnoekranowy w stylu telewizyjnego odtwarzacza: okładka z podpisami, sterowanie, pasek postępu, karta następnego utworu w ostatnich 15 sekundach oraz animowane tło. Układ, rozmiar okładki i animację można zmienić w panelu ustawień.

Projekt jest niezależny od Google i YouTube.

## Instalacja z GitHuba

Kliknij [ytmusic-tv.user.js](https://raw.githubusercontent.com/wertos97/ytmusic-tv/main/ytmusic-tv.user.js) i zatwierdź instalację w Violentmonkey lub Tampermonkey. Skrypt aktualizuje się z repozytorium GitHub.

Repozytorium: [github.com/wertos97/ytmusic-tv](https://github.com/wertos97/ytmusic-tv).

## Instalacja w Violentmonkey

1. Otwórz panel Violentmonkey i kliknij `+`, żeby dodać nowy skrypt.
2. Usuń przykładową treść i wklej cały plik `ytmusic-tv.user.js`.
3. Zapisz skrypt (`Ctrl+S`).
4. Otwórz lub odśwież `https://music.youtube.com/`.
5. Nad prawym końcem paska odtwarzacza pojawi się mały przycisk z ikoną telewizora. Kliknij go albo naciśnij `Shift+F`.

Skrypt ma ustawione `@inject-into content` i `@grant none`. Nie zmieniaj trybu na `page`: YouTube Music wymusza Trusted Types, a w trybie content odczyt odtwarzacza odbywa się przez `wrappedJSObject` w Firefoksie. Skrypt nie prosi o żadne uprawnienia i nie wysyła danych poza YouTube.

## Używanie

Widok przykrywa stronę, ale nie zatrzymuje muzyki. Po zamknięciu YouTube Music wraca do stanu sprzed otwarcia.

- Przycisk TV nad paskiem odtwarzacza otwiera widok.
- `Shift+F` otwiera i zamyka widok.
- `Esc` zamyka widok (lub panel ustawień, jeśli jest otwarty). Jeśli pełny ekran nie włączył się automatycznie, naciśnij `F11`.
- Domyślnie okładka jest w lewym dolnym rogu, a tytuł i wykonawca po jej prawej stronie, wyrównane do dołu, nad paskiem postępu. Napis `Teraz gra` nie jest pokazywany.
- Przycisk z suwakami w prawym górnym rogu albo klawisz `S` otwiera **Ustawienia widoku**. Można w nich wybrać układ, rozmiar okładki, dystans od dolnej krawędzi, stronę sterowania i animację tła.
- Sterowanie jest przy prawej krawędzi ekranu, a X w prawym górnym rogu. Oba elementy pojawiają się po ruchu myszy i znikają po około 3 sekundach. Okładka, podpisy i pasek postępu zostają widoczne.
- Karta `Następnie` pojawia się w prawym dolnym rogu, nad paskiem postępu, tylko w ostatnich 15 sekundach utworu. Nie pokazuje się przy reklamie, braku utworu, streamie na żywo ani przy powtarzaniu jednego utworu. W wąskim oknie pionowym karta przechodzi nad blok okładki, żeby nie nachodzić na sterowanie.

### Skróty

| Klawisz | Akcja |
|---|---|
| `Shift+F` | Otwórz lub zamknij widok TV |
| `Spacja` | Odtwarzanie lub pauza |
| `←` `→` | Przewiń 10 sekund |
| `Shift+←` `Shift+→` | Poprzedni lub następny utwór |
| `↑` `↓` | Głośność |
| `M` | Wycisz |
| `Esc` | Zamknij widok |
| `S` | Otwórz lub zamknij ustawienia widoku |
| `Tab` | Przejście po kontrolkach |

## Ustawienia widoku

Panel otwiera się przyciskiem suwaków w prawym górnym rogu albo klawiszem `S`; zamyka go `Esc`, kliknięcie tła lub X w panelu. Ustawienia zapisują się w `localStorage` przeglądarki pod kluczem `ytv.settings.v1` i obowiązują na tej przeglądarce.

| Ustawienie | Opcje |
|---|---|
| Układ | **Klasyczny** (okładka po lewej, tekst po prawej), **Środek** (okładka nad tekstem, wyśrodkowane), **Prawa** (okładka po prawej, tekst po lewej) |
| Rozmiar okładki | Suwak 70–140% domyślnego rozmiaru |
| Dystans od dolnej krawędzi | Suwak 0–200 px (domyślnie 0) — podnosi cały dolny interfejs (pasek postępu, okładkę z podpisami i kartę następnego utworu), np. przy overscanie telewizora |
| Sterowanie | **Auto** (po przeciwnej stronie niż informacje), **Lewo**, **Prawo** |
| Animacja tła | **Brak**, **Aurora** (powolne kolorowe plamy), **Przepływ** (przesuwający się pas światła), **Puls** (delikatne oddychające światło) |

Animacje tła są czysto CSS-owe (transformacje i przezroczystość) i wyłączają się przy `prefers-reduced-motion`. W układzie środkowym karta następnego utworu przenosi się w prawy górny róg, a w układzie prawym — w lewy dolny, żeby nie nachodzić na okładkę.

## Stany widoku

- **Odtwarzanie**: okładka i podpisy w lewym dolnym rogu, sterowanie przy prawej krawędzi, pasek postępu na dole.
- **Pauza**: ten sam układ, przycisk odtwarzania zamiast pauzy.
- **Ostatnie 15 sekund**: w prawym dolnym rogu pojawia się karta następnego utworu.
- **Reklama**: komunikat zamiast sterowania, bez udawania, że leci muzyka.
- **Brak utworu**: komunikat i przycisk powrotu do YouTube Music.
- **Błąd**: komunikat, przycisk `Spróbuj ponownie` i wskazówka o trybie content.
- **Na żywo**: bez paska przewijania, z oznaczeniem `Na żywo`.

Zmiana utworu nie pokazuje ekranu `Łączenie z odtwarzaczem`. Poprzednia okładka i podpisy zostają na chwilę do momentu, gdy YouTube Music poda metadane nowego utworu, a potem płynnie przechodzą w nowe.

## Rozwiązywanie problemów

**Nie ma przycisku TV.**
Sprawdź, czy skrypt jest włączony dla `music.youtube.com`, i odśwież stronę. W konsoli Firefoksa wpisy ze skryptu zaczynają się od `[YTV]`.

**Widok pokazuje `Nie mogę odczytać odtwarzacza`.**
Odśwież stronę YouTube Music. Upewnij się, że skrypt działa w trybie `content`, a nie `page`. Jeśli błąd wraca, YouTube mógł zmienić wewnętrzne API odtwarzacza. Adapter jest w jednym miejscu pliku, więc poprawka jest zwykle niewielka.

**Pełny ekran nie chce się włączyć.**
Firefox wymaga gestu użytkownika. Widok sam prosi o pełny ekran przy otwarciu. Jeśli przeglądarka odmówi, naciśnij `F11`. Widok działa też jako warstwa na oknie, bez pełnego ekranu.

**Karta następnego utworu się nie pojawia.**
Pojawia się tylko w ostatnich 15 sekundach odtwarzania. Sprawdź, czy nie jest włączone powtarzanie jednego utworu, czy nie leci reklama i czy utwór nie jest streamem na żywo.

**Okładka jest przycięta.**
YouTube Music udostępnia najczęściej kadr 16:9, a widok TV kadruje go do kwadratu. To celowe, żeby zachować układ podobny do telewizyjnych odtwarzaczy muzyki.

## Podgląd bez YouTube

W folderze `preview` jest harness z mockiem odtwarzacza. Nie wymaga YouTube ani Violentmonkey.

```powershell
cd ytmusic-tv
python -m http.server 8777
```

Otwórz `http://127.0.0.1:8777/preview/harness.html`. Na górze strony są przyciski rozmiaru (`1920 x 1080`, `1280 x 720`, `900 x 600`, `600 x 800`) i stanu (`Odtwarzanie`, `Pauza`, `Ostatnie 15 s`, `Powtórz jeden`, `Reklama`, `Brak utworu`, `Błąd`, `Na żywo`).

Jeśli zmieniasz pliki i chcesz mieć pewność, że przeglądarka nie użyje starych wersji, uruchom `python preview/server.py` i otwórz `http://127.0.0.1:8778/preview/harness.html`. Ten serwer wysyła `Cache-Control: no-store`.

Harness ładuje dokładnie ten sam plik `ytmusic-tv.user.js` i ten sam CSS, tylko z mockiem zamiast adaptera YouTube. `preview/frame.html` otwiera sam widok w ramce.

## Sprawdzenie składni

```powershell
node --check ytmusic-tv/ytmusic-tv.user.js
node --check ytmusic-tv/preview/mock-adapter.js
```

## Pliki

| Plik | Rola |
|---|---|
| `ytmusic-tv.user.js` | Cały produkt: metadane, CSS, widok, adapter YouTube Music |
| `preview/harness.html` | Podgląd z wyborem rozmiaru i stanu |
| `preview/frame.html` | Sam widok w ramce, używany przez harness |
| `preview/mock-adapter.js` | Mock odtwarzacza i kolejki |
| `preview/server.py` | Serwer podglądu bez cache, opcjonalny |

## Ograniczenia

- Brak listy całej kolejki, tekstów utworów, wyszukiwania i wizualizera.
- Brak automatycznej aktualizacji. Po zmianie pliku wklej go ponownie do Violentmonkey i odśwież stronę.
- Wygląd jest projektowany pod ekran poziomy. W pionie i w bardzo niskich oknach układ przechodzi w jedną kolumnę, a przy skrajnie małej wysokości okładka jest ukrywana, żeby karta następnego utworu nie nachodziła na sterowanie.
- YouTube Music może zmienić wewnętrzne API. Cały dostęp jest w adapterze, więc zmiana nie wymaga przepisywania interfejsu.

Wersja: `0.7.1`.
