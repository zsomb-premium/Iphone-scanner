# Szkenner – telepítés Windowsról, egyszer

Ez egy webapp (PWA). Nem kell hozzá Mac, Xcode, Apple fejlesztői fiók, és **nem jár le**: egyszer felteszed a kezdőképernyőre, és megmarad.

Az app a fájlokat egy ingyenes GitHub-oldalról tölti be egyszer, utána offline is működik. A beolvasott oldalak soha nem hagyják el a telefont.

## 1. Feltöltés GitHubra (Windows, csak böngésző kell)

1. Csomagold ki a zip-et valahová.
2. Menj a <https://github.com> oldalra, és csinálj ingyenes fiókot (ha még nincs).
3. Jobb felül **+ › New repository**. Név: `szkenner`, **Public**, majd **Create repository**.
4. Az új üres repón kattints az **uploading an existing file** linkre.
5. Húzd be a kicsomagolt mappa **teljes tartalmát** (`index.html`, `app.js`, `style.css`, `sw.js`, `manifest.webmanifest` és az `icons` mappa). Várd meg, amíg feltöltődik, majd **Commit changes**.
6. **Settings › Pages**. A *Source* legyen **Deploy from a branch**, a branch **main**, a mappa **/ (root)**, majd **Save**.
7. 1–2 perc múlva az oldal tetején megjelenik a cím: `https://FELHASZNALONEV.github.io/szkenner/`

## 2. Telepítés az iPhone-ra (egyszer)

1. Nyisd meg a fenti címet az iPhone-on **Safariban** (más böngészőből nem lehet kezdőképernyőre tenni rendesen).
2. Alul a **Megosztás** gomb (négyzet felfelé nyíllal) › **Hozzáadás a főképernyőhöz** › **Hozzáadás**.
3. Innentől a főképernyőn lévő **Szkenner** ikonról indítsd, mint bármelyik appot.
4. Első indításnál engedélyezd a **kamerát**, és az első „Szkennelés indítása" gombnál a **mozgás és tájolás** hozzáférést (ez kell a rázáshoz).

## Használat

- **Szkennelés indítása** › kamera › beolvasás után előnézet:
  - **Újra** (felül): ugyanazt az oldalt újra beolvassa. A telefon megrázása ugyanezt csinálja.
  - **Folytatás** (balra): eltárolja az oldalt, jöhet a következő.
  - **Befejezés** (jobbra): **Mentés a telefonra** vagy **Megosztás**.
- **Vágás javítása**: az automatikus körbevágást kézzel finomíthatod (a négy sarok húzható).
- **Beállítások** (⚙︎): formátum (PDF / JPG / PNG, alapból PDF), a rázás, az automatikus vágás és a napi sorozat kikapcsolható (alapból mind be van kapcsolva).
- 🔥 **Napi sorozat**: naponta elég egyszer megnyitni. Ha kimarad egy nap, újraindul 1-ről.

## Tudnivalók

- **Mentés a telefonra**: a fájl a Safari letöltései közé kerül (Fájlok app › Letöltések). Ha nálad ez valamiért nem jelenik meg, a **Megosztás** gombbal a *Mentés a Fájlokba* vagy a *Kép mentése* (Fotók) is mindig működik.
- **Megosztás**: a szokásos iOS megosztó-lap, ahol a telepített appok (Mail, Outlook, Messenger, Üzenetek, AirDrop…) jelennek meg.
- A kamera-engedélyt az iOS webappoknál néha újra megkérdezheti induláskor.
- A napi sorozat és a beállítások a telefonon tárolódnak. Ha törlöd az ikont vagy a Safari adatait, nullázódnak.
- Az oldal címét bárki megnyithatja, aki ismeri, de nincs benne semmilyen adatod. Ha ez zavar, a repót a GitHubon utólag privátra is állíthatod, de az ingyenes Pages ahhoz fizetős.

## Frissítés később

Ha módosítani akarsz valamit, töltsd fel újra a megváltozott fájlokat a repóba, és növeld a `sw.js` elején a `CACHE` verziószámát (`szkenner-v2`). Az új verzió a következő indításnál töltődik be.
