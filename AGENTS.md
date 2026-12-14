# Zasady dla agentów — Best-editor-save

Projekt: natywny edytor zapisów DevilutionX / Diablo 1 / Hellfire / VKDMod / Middle Earth.
Kotlin + Jetpack Compose + C++ JNI + CMake + Android NDK.

Pełny opis projektu, historii i stałych: `HANDOFF.md`. Przeczytaj go, zanim zaczniesz.

## 1. Repozytorium i gałąź

- Repo: `SylwiaW2026/Best-editor-save`, remote `git@github.com:SylwiaW2026/Best-editor-save.git` (konto `SylwiaW2026`).
- Pracujemy wyłącznie na gałęzi **`stack`** — to właściwy kod natywny.
- `main` to stara wersja webowa (React/WebView): **nie rozwijać, nie ruszać**.
- Nie pushować na konto `hooligan97` (zablokowane).

## 2. Build — tylko GitHub Actions

- **Nie budować lokalnie w Termuxie.** Zakazane: `./gradlew`, `gradle assembleDebug`,
  instalacja Android SDK/NDK/CMake, `sdkmanager`, `adb` do budowania.
- Build i APK robi workflow `.github/workflows/android-native.yml`; APK z sekcji Artifacts.
- Nie schodkować ani nie usuwać pinów SHA z workflow — GitHub wymaga pełnych SHA.

## 3. Praca z kodem

- Przed edycją **przeczytaj plik** — nie zgaduj zawartości.
- Trzymaj się istniejącego stylu i struktury projektu.
- `pack.h`: nie zmieniaj offsetów bez weryfikacji z DevilutionX (stałe w `HANDOFF.md`, sekcja 7).

## 4. Git

- Przed commitem **pokaż diff**; commit tylko po akceptacji użytkownika.
- `git add` tylko konkretne pliki — nigdy `git add .` ani `git add -A`.
- Nie commitować: `node_modules/`, `dist/`, `opencode`, `opencode.tar.gz`, plików APK.
- Nie robić `git push --force` na `main` ani `stack`.

## 5. Zakazy techniczne

- Nie dodawać Firebase ani `google-services.json` — Firebase zostało usunięte z projektu.

## 6. Raw Data Preservation (krytyczne)

- Przedmioty wczytane z zapisu mają `originalRawBytes` (19 bajtów).
- Przedmiot niezmieniony zapisujemy **bajt w bajt** z `originalRawBytes`.
- Przedmiot edytowany: wyczyść `originalRawBytes`, żeby poszła normalna serializacja
  (`BuildItemPack`); ścieżka C++ `TryParseRawBytes()` / `ItemPackFromHex()` ma pierwszeństwo.
- `baseItemId` ≠ `uniqueId`; konkretny unikat wymaga `iSeed` / seed-search, nie tylko `baseItemId`.

## 7. Definicja „gotowe”

Nie mów, że coś jest gotowe, dopóki:
1. GitHub Actions nie pokaże zielonego builda, oraz
2. test w grze (DevilutionX 1.5.5) nie potwierdzi efektu.

## 8. Kolejność zadań

Aktualne priorytety i lista braków: `HANDOFF.md`, sekcje 6 i 9. Nie zaczynaj nowych
funkcji, dopóki pilne punkty z sekcji 6 nie zostaną zamknięte.
