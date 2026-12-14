# Dokument przekazania projektu — Best-editor-save

Handoff dla nowego agenta. Przeczytaj całość przed pierwszą zmianą w kodzie.
Zasady obowiązujące agenta są w `AGENTS.md` — ten dokument je streszcza i opisuje stan projektu.

## 1. Projekt i repozytorium

- Repozytorium: `SylwiaW2026/Best-editor-save`
- Gałąź robocza: **`stack`** — to jest właściwy kod natywny
- Gałąź `main`: stara wersja webowa React/WebView — nie rozwijać, nie mylić z natywną
- Stack: Kotlin + Jetpack Compose + C++ JNI + CMake + Android NDK
- Cel: natywny edytor zapisów DevilutionX / Diablo 1 / Hellfire / VKDMod / Middle Earth
- Docelowa gra testowa: DevilutionX 1.5.5 na Androidzie
- Stare repozytoria referencyjne: `Best_editor_4_in_one`, `Binary_MPQ` — nie są aktywnym projektem, ale mogą służyć jako źródło wiedzy o MPQ/JNI.

## 2. Środowisko pracy

- Android Box z Termuxem.
- SSH + Tailscale + tmux.
- Na Boxie działa DeepSeek / OpenCode V4.1 Flash („Charlie”) w katalogu `~/Best-editor-save`, na gałęzi `stack`.
- Wcześniej używany był również Gemini CLI w tmuxie.
- Build APK odbywa się **wyłącznie przez GitHub Actions**.
- Workflow: `.github/workflows/android-native.yml`.
- APK pobierane z sekcji Artifacts w GitHub Actions.
- Git skonfigurowany przez SSH na konto `SylwiaW2026`; klucz `~/.ssh/id_ed25519_sylwia`, remote:
  `git@github.com:SylwiaW2026/Best-editor-save.git`.
- Stare konto `hooligan97` jest zablokowane / nieużywane. **Nie pushować na hooligan97.**

## 3. Zasady obowiązujące agenta

Najważniejsze zasady są w `AGENTS.md`. Nowy agent musi je znać:

1. **Nie budować lokalnie w Termuxie.**
   - Zakazane: `./gradlew`, `gradle assembleDebug`, instalacja Android SDK/NDK/CMake, `sdkmanager`, `adb` do budowania.
   - Build robi GitHub Actions.
2. **Pracujemy na gałęzi `stack`.** Nie ruszać `main`.
3. **Przed edycją przeczytać plik.** Nie zgadywać zawartości.
4. **Przed commitem pokazać diff.** Commit tylko po akceptacji użytkownika.
5. **`git add` tylko konkretne pliki.** Nie używać `git add .` ani `git add -A`.
   Nie commitować `node_modules/`, `dist/`, `opencode`, `opencode.tar.gz`.
6. **Nie robić `git push --force`** na `main` ani `stack`.
7. **Nie dodawać Firebase / `google-services.json`.** Firebase zostało usunięte z projektu.
8. **Nie usuwać pinów SHA z workflow.** GitHub wymaga pełnych SHA dla akcji.
9. **Nie zmieniać offsetów w `pack.h`** bez weryfikacji z DevilutionX.
10. **Zasada Raw Data Preservation:**
    - Przedmioty wczytane z zapisu mają `originalRawBytes` (19 bajtów).
    - Jeśli przedmiot nie został zmieniony, zapisujemy go bajt w bajt.
    - Jeśli przedmiot jest edytowany, należy wyczyścić `originalRawBytes`, żeby poszła normalna serializacja.
11. **Nie deklarować „gotowe”**, dopóki GitHub Actions nie pokaże zielonego builda i test w grze nie potwierdzi efektu.

## 4. Historia działań — skrót chronologiczny

1. Na początku pracowaliśmy nad wersją webową React/TypeScript (`main`). Audyt wykrył wiele błędów, ale okazało się, że właściwy kierunek to natywny Kotlin + C++.
2. Odzyskano natywny projekt Kotlin + JNI + C++ i przeniesiono go na gałąź `stack`.
3. Skonfigurowano GitHub Actions do budowania APK:
   - brak `gradlew` → użyto `gradle/actions/setup-gradle`,
   - brak `google-services.json` → usunięto Firebase,
   - problem z `settings.gradle.kts` / foojay-resolver → poprawiono repozytoria,
   - brak `debug.keystore` → workflow generuje keystore,
   - build APK zaczął przechodzić.
4. Naprawiono strukturę MPQ:
   - nagłówek MPQ ma 32 bajty,
   - tablica Block zaczyna się od offsetu 32,
   - tablica Hash zaczyna się za tablicą Block,
   - wcześniej oba offsety wynosiły 104 i tablice nachodziły na siebie.
5. Zweryfikowano szyfrowanie:
   - 8-bajtowa sygnatura codec,
   - SHA-1,
   - `lastChunkSize`,
   - hasła: Single `xrgyrkj1`, Multi `szqnlsk1`.
6. Naprawiono PlayerPack:
   - `sizeof(PlayerPack) == 1266`,
   - InvBody offset `0x7C`,
   - InvList offset `0x101`,
   - pSplLvl offset `0x4F` (37 bajtów),
   - pSplLvl2 offset `0x4C6` (10 bajtów),
   - pMemSpells offset `0x74` (uint64),
   - pDifficulty offset `0x4D6`.
7. Naprawiono przedmioty:
   - `bId = (magical << 1) | identified`:
     - NORMAL = 1,
     - MAGIC = 3,
     - UNIQUE = 5,
   - `iCreateInfo` dla unikatu: `0x200 | level`,
   - `dwBuff` dla Hellfire: bit `0x1`,
   - `baseItemId` musi być indeksem bazowym z `AllItemsList`, a nie `uniqueId`.
   - Przykłady poprawnych baz:
     - Great Sword = 124,
     - Splint Mail = 66,
     - Bastard Sword = 122,
     - Great Helm = 53,
     - Small Shield = 72.
   - Wcześniejsze wartości 85/44/14/52/56 były błędne — to były ID unikatów, nie bazy.
8. Wdrożono Raw Data Preservation:
   - `DiabloItem.originalRawBytes: ByteArray?`,
   - `rawItemMatches()` porównuje modelowane pola z surowymi bajtami,
   - C++ `TryParseRawBytes()` / `ItemPackFromHex()` omija `BuildItemPack`, jeśli jest `rawBytes`,
   - `NoctonicJsonParser` przenosi `rawBytes` i `isUnknownType`.
9. Wdrożono etykietowanie nieznanych przedmiotów po slocie:
   - np. `Unknown Weapon (ID: 126)`,
   - `Unknown Shield (ID: 126)`,
   - `Unknown Armor (ID: 126)`,
   - itd. — commit `e5f9a393`.
10. Wyczyszczono repo z `node_modules/` i `dist/` — commit `1adee4af`.
11. Naprawiono siatkę plecaka:
    - InvGrid 10×4,
    - anchor dodatni, pozostałe komórki ujemne,
    - `_pNumInv` spójne z InvList.
12. Przetestowano zapis z modyfikowanymi przedmiotami z polskiej lokalizacji / moda:
    - edytor pokazywał `Item #126` / `Item`,
    - po zapisie i wczytaniu w grze przedmioty nadal były obecne,
    - to potwierdziło działanie Raw Data Preservation.

## 5. Co jest 100% potwierdzone, że działa

- Build APK przez GitHub Actions — workflow przechodzi, APK jest generowane.
- MPQ header i offsety — plik MPQ jest akceptowany przez DevilutionX 1.5.5.
- Nowa postać Single Player Hellfire — test na nowej postaci (Bard) zakończony sukcesem; poziom, statystyki i ekwipunek są wczytywane.
- Raw Data Preservation — przedmioty z modów / polskiej lokalizacji przetrwały zapis i ponowne wczytanie w grze; nie zostały usunięte.
- Wyświetlanie nieznanych przedmiotów po slocie — `Unknown Weapon (ID: 126)` itp.
- Zapis statystyk / poziomu / HP / Many — w testach gra wczytała prawidłowe wartości.
- Usunięcie Firebase / `google-services` — build nie wymaga już `google-services.json`.
- Git / SSH / konto `SylwiaW2026` — push działa przez SSH.
- Czary — częściowo: kod obsługuje `pSplLvl`, `pSplLvl2`, `pMemSpells`, ale po ostatnich zmianach nie ma jeszcze pełnego testu w grze; wymaga potwierdzenia.

## 6. Co nie działa / wymaga weryfikacji / czego brakuje

### Pilne

1. **Nadpisywanie istniejącej postaci — klasa / imię.**
   - Nowa postać działa.
   - Test „wczytaj Bardę → zmień na Barbarzyńcę → zapisz → wczytaj” nie został jednoznacznie potwierdzony.
   - Trzeba sprawdzić `pClass` i `pName` w `patchField` / `hero_json.cpp` / `SaveFileService.kt`.
   - Możliwe, że użytkownik nie kliknął jawnie „Barbarian” w UI, tylko „Załóż proponowane przedmioty”; to nie zmienia klasy.
2. **Konkretne unikaty.**
   - `idx` wybiera tylko bazę (np. Great Sword).
   - Aby uzyskać konkretny unikat (np. The Grandfather), trzeba dobrać `iSeed` lub użyć logiki `RecreateUniqueItem`.
   - Obecnie unikat może wyjść losowy lub jako inny unikat tej samej bazy.
   - Potrzebny seed-search albo mapowanie unikatów.
3. **Brak plików TSV z modów Middle Earth / VKDMod.**
   - Masz tylko waniliowe pliki TSV DevilutionX.
   - One nie zawierają ID 126 ani przedmiotów z modów.
   - Trzeba wyciągnąć `items.tsv`, `uniqueitems.tsv`, `item_prefixes.tsv`, `item_suffixes.tsv` z MPQ modów (MPQEditor / StormLib / 7-Zip).
   - Po podmianie w `app/src/main/assets/mod_data/` loader zacznie rozumieć przedmioty z modów.
4. **Lokalny słownik nazw przedmiotów.**
   - `CustomItemRepository` / `custom_items.json` — planowane.
   - Potrzebne: ręczne nazywanie „Unknown Item (ID: 126)” oraz masowy import/eksport JSON.
   - Docelowo: 40 stron przedmiotów w skrzyni Middle Earth — bez masowego importu to niepraktyczne.
5. **Skrzynia / Stash.**
   - Użytkownik ma 40 stron przedmiotów w skrzyni.
   - Nie ma potwierdzenia, że edytor obsługuje plik skrzyni (`stash.sv` / podobny).
   - Trzeba sprawdzić, czy Stash ma tę samą strukturę ItemPack i czy wymaga osobnego parsera.

### Średnie / niskie

- Czary — pełny test w grze. Kod wygląda poprawnie, ale brak finalnego potwierdzenia po ostatnich zmianach.
- `gradle/actions/setup-gradle@v6` — używa ruchomego tagu; zasady wymagają pełnego SHA. Do poprawy.
- `opencode` / `opencode.tar.gz` — lokalne artefakty, nie commitować.
- Brak testów automatycznych / round-trip na prawdziwych `.sv` i `.hsv`.
- Brak pełnego testu multiplayer (hasło `szqnlsk1`, ścieżki `multi_*.sv`).
- Nie wszystkie mody / warianty MPQ są potwierdzone.

## 7. Kluczowe stałe techniczne

### PlayerPack — 1266 bajtów

| Pole | Offset |
| --- | --- |
| pName | 0x10 |
| pClass | 0x30 |
| pBaseStr | 0x31 |
| pBaseMag | 0x32 |
| pBaseDex | 0x33 |
| pBaseVit | 0x34 |
| pLevel | 0x35 |
| pStatPts | 0x36 |
| pExperience | 0x37 |
| pGold | 0x3B |
| pHPBase | 0x3F |
| pMaxHPBase | 0x43 |
| pManaBase | 0x47 |
| pMaxManaBase | 0x4B |
| pSplLvl | 0x4F, 37 bajtów |
| pMemSpells | 0x74, uint64 |
| InvBody | 0x7C, 7 × 19 bajtów |
| InvList | 0x101, 40 × 19 bajtów |
| InvGrid | 0x3F9, 40 bajtów |
| _pNumInv | 0x421 |
| SpdList | 0x422, 8 × 19 bajtów |
| pBattleNet | 0x4BD |
| pManaShield | 0x4BE |
| bIsHellfire | 0x4C0 |
| pSplLvl2 | 0x4C6, 10 bajtów |
| pDifficulty | 0x4D6 |

### ItemPack — 19 bajtów

| Pole | Offset |
| --- | --- |
| iSeed | +0 |
| iCreateInfo | +4 |
| idx | +6 |
| bId | +8 |
| bDur | +9 |
| bMDur | +10 |
| bCh | +11 |
| bMCh | +12 |
| wValue | +13 |
| dwBuff | +15 |

### Flagi

- `bId = (magical << 1) | identified`
  - NORMAL = 1
  - MAGIC = 3
  - UNIQUE = 5
- `CF_UNIQUE = 0x200`
- `CF_HELLFIRE = 0x1` (w `dwBuff`)
- `iCreateInfo` unikatu: `0x200 | (level & 0x3F)`

## 8. Testy, które już przeszły

- Nowa postać Single Player Hellfire — OK.
- Zapis z modyfikowanymi przedmiotami (polskie nazwy / mod) — przedmioty przetrwały zapis i odczyt w grze.
- MPQ po poprawkach — gra akceptuje plik.
- Build GitHub Actions — OK.
- Wyświetlanie nieznanych przedmiotów po slocie — OK (commit `e5f9a393`).

## 9. Następne kroki — priorytet

1. Zweryfikować nadpisywanie `pClass` / `pName` istniejącej postaci.
2. Wyciągnąć TSV z modów Middle Earth / VKDMod i wrzucić do `app/src/main/assets/mod_data/`.
3. Dokończyć `CustomItemRepository` + import/eksport `custom_items.json`.
4. Sprawdzić obsługę Stash / skrzyni.
5. Seed-search / poprawne generowanie konkretnych unikatów.
6. Pełny test czarów w grze.
7. Dodać testy round-trip i przypiąć `setup-gradle` do SHA.

## 10. Najważniejsze pułapki

- Nie budować lokalnie w Termuxie.
- Nie pushować na `hooligan97`.
- Nie commitować `node_modules/`, `dist/`, `opencode*`.
- Nie dodawać Firebase.
- Nie ruszać `main` — pracujemy na `stack`.
- Raw Data Preservation jest krytyczne dla modów i lokalizacji — nie uszkodzić `originalRawBytes`.
- `baseItemId` ≠ `uniqueId`.
- Konkretny unikat wymaga `iSeed` / seed-search, nie tylko `baseItemId`.

---

**Status końcowy:** aplikacja natywna buduje się, zapisuje i wczytuje nowe postacie; potrafi bezpiecznie zachować przedmioty z modów dzięki Raw Data Preservation; nie usuwa już przedmiotów z ekwipunku przy zapisie. Pozostały: weryfikacja nadpisywania istniejących postaci, dane TSV z modów, lokalny słownik nazw, obsługa skrzyni i seed-search unikatów.
