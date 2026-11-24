# 🎯 GŁÓWNY KONTEKST PROJEKTU: Diablo 1/Hellfire Android Editor

## 1. Wizja i Cel Projektu
Tworzymy profesjonalny edytor zapisu (save) dla Diablo 1, Hellfire, VKDMod i Middle Earth na Androida.
Aplikacja operuje bezpośrednio na plikach binarnych (MPQ / PlayerPack), zachowując zasadę Raw Data (zmieniamy tylko wybrane pola, reszta pliku pozostaje nietknięta).

**Plany Rozwoju (Roadmap):**
- Podział aplikacji na 4 osobne moduły/pakiety: Vanilla, Hellfire, VKDMod, Middle Earth (każdy z własną, dedykowaną bazą przedmiotów).
- Stworzenie osobnego dodatku: **Item Spawner / Stash Editor**. Będzie to graficzny edytor skrzyń (plików `stash.sv` / `stash.hsv`), który wczytuje i modyfikuje przedmioty w skrzyni, a nie całą postać.

## 2. Architektura i Technologie
- **UI:** Kotlin + Jetpack Compose.
- **Silnik odczytu/zapisu:** C++ (JNI / NDK) + biblioteki `libmpq`, `zlib`, `bzip2`.
- **Struktury danych:** Zdefiniowane w `app/src/main/cpp/vendor/diablo_character_editor_build/src/pack.h`.
- **CI/CD:** GitHub Actions (buduje APK w chmurze).

## 3. 🚨 ABSOLUTNE NAKAZY I ZAKAZY (Zasady Kodowania)
1. **ZAKAZ CZYTANIA SEKWENCYJNEGO:** Struktura `PlayerPack` ma padding (puste bajty). NIGDY nie używaj `buffer.get()` po kolei. ZAWSZE ustawiaj pozycję: `buffer.position(OFFSET)` przed odczytem, bazując na `pack.h`.
2. **FIXED-POINT (HP i Mana):** W pliku zapisu HP i Mana są zapisane jako liczby całkowite pomnożone przez 64.
   - Przy odczycie: `val hp = buffer.getInt() / 64`
   - Przy zapisie: `wartosc_do_zapisu = hp * 64`
3. **ZASADA RAW DATA:** Przy zapisie nigdy nie nadpisuj całej struktury zerami. Kopiuj oryginalne bajty `importedRawHero` i podmieniaj tylko konkretne offsety (np. `patchField`).
4. **PRAWDZIWE ITEM ID:** Upewnij się, że `itemId` (idx) w bazie przedmiotów odpowiada prawdziwym ID z silnika gry (np. 23 = Full Plate Mail, 68 = Great Sword). Wysłanie `0` lub złego ID powoduje, że gra generuje stosy złota zamiast przedmiotów.
5. **iSEED:** Każdy nowo generowany przedmiot MUSI mieć losowe, niezerowe `iSeed` (np. `Random.nextInt(1, Int.MAX_VALUE)`). Bez tego gra zignoruje przedmiot.
6. **KOLEJNOŚĆ SLOTÓW (InvBody):** W Diablo 1 kolejność w tablicy to: `[0] = Head (Hełm)`, `[1] = Torso (Zbroja)`, `[2] = Main Hand (Broń)`, `[3] = Off Hand (Tarcza)`, `[4] = Neck (Amulet)`, `[5] = Ring 1`, `[6] = Ring 2`. Przypisuj przedmioty do tych slotów z głową.

## 4. Workflow i Narzędzia
- **Gałąź robocza:** `feature/native-save-bridge`. Tutaj trafiają wszystkie commity.
- **Git:** Po każdej udanej zmianie wykonaj: `git add .`, `git commit -m "opis"`, `git push origin feature/native-save-bridge`.
- **ZAKAZ LOKALNEGO BUDOWANIA:** Nie uruchamiaj `gradle assembleDebug` ani `cmake` lokalnie. Od kompilacji jest GitHub Actions.
- **Plik Workflow:** Upewnij się, że `.github/workflows/android-build.yml` odpala się przy pushu na `feature/native-save-bridge`.

## 5. Obecny Stan Prac (Blocker)
- Odczyt statystyk, HP, Many, czarów i imienia działa poprawnie.
- **Błąd do naprawy:** Ekwipunek. Przedmioty są generowane, ale trafiają w złe sloty (np. hełm w slocie broni) oraz czasami generują złoto zamiast właściwego itemu. Należy zweryfikować mapowanie `InvBody` oraz `itemId` w `ItemArmory.kt`.
