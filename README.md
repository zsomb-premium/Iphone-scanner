[# Szkenner – telepítés Windowsról, egyszer

Ez egy webapp (PWA). Nem kell hozzá Mac, Xcode, Apple fejlesztői fiók, és **nem jár le**: egyszer felteszed a kezdőképernyőre, és megmarad.

Az app a fájlokat egy ingyenes GitHub-oldalról tölti be egyszer, utána offline is működik. A beolvasott oldalak soha nem hagyják el a telefont.

## 1. Feltöltés GitHubra (Windows, csak böngésző kell)

1. Csomagold ki a zip-et valahová.
2. Menj a <https://github.com> oldalra, és csinálj ingyenes fiókot (ha még nincs).
3. Jobb felül **+ › New repository**. Név: `szkenner`, **Public**, majd **Create repository**.
4. Az új üres repón kattints az **uploading an existing file** linkre.
5. Húzd be a kicsomagolt mappa **teljes tartalmát** (`index.html`, `app.js`, `i18n.js`, `docdetect.js`, `live.js`, `livework.js`, `style.css`, `sw.js`, `manifest.webmanifest` és az `icons` mappa). Várd meg, amíg feltöltődik, majd **Commit changes**.
6. **Settings › Pages**. A *Source* legyen **Deploy from a branch**, a branch **main**, a mappa **/ (root)**, majd **Save**.
7. 1–2 perc múlva az oldal tetején megjelenik a cím: `https://FELHASZNALONEV.github.io/szkenner/`

## 2. Telepítés az iPhone-ra (egyszer)

1. Nyisd meg a fenti címet az iPhone-on **Safariban** (más böngészőből nem lehet kezdőképernyőre tenni rendesen).
2. Alul a **Megosztás** gomb (négyzet felfelé nyíllal) › **Hozzáadás a főképernyőhöz** › **Hozzáadás**.
3. Innentől a főképernyőn lévő **Szkenner** ikonról indítsd, mint bármelyik appot.
4. Első indításnál engedélyezd a **kamerát**, és az első „Szkennelés indítása" gombnál a **mozgás és tájolás** hozzáférést (ez kell a rázáshoz).

## Használat

- **Főoldal**: napi sorozat 🔥 heti nézettel, statisztika, a **mentés formátuma** (PDF / JPG / PNG) egy érintéssel állítható, és a legutóbbi szkennelések listája. Egy korábbi dokumentumra rábökve újra elmentheted vagy megoszthatod.
- **Szkennelés indítása** › kamera › beolvasás után előnézet:
  - **Újra** (felül): ugyanazt az oldalt újra beolvassa. A telefon megrázása ugyanezt csinálja.
  - **Folytatás** (balra): eltárolja az oldalt, jöhet a következő.
  - **Befejezés** (jobbra): **Mentés a telefonra** vagy **Megosztás**.
  - **Elvetés** (bal felül): eldobja az egész beolvasást, és visszavisz a főoldalra (előtte rákérdez).
- **Automatikus körbevágás**: három független módszerrel keresi a lap szélét, a sarkokat a nagy felbontású képen pontosítja, és **csak akkor vág magától, ha biztos benne** (legalább két módszer és a kamera élő képe is ugyanazt a keretet adja). Ha nem biztos, megnyitja a kézi igazítást a javasolt kerettel és egy sárga figyelmeztetéssel. (A **Vissza** a teljes képet tartja meg.)
- **Élő keret és automatikus fotózás**: a kamerában zöld (biztos) vagy sárga (bizonytalan) keret mutatja a lapot, és tippet ad (közelebb, kilóg, kevés a fény). Ha a lap biztosan és mozdulatlanul látszik, magától fotóz (a kioldó körüli zöld gyűrű jelzi). Folytatásnál ugyanazt a lapot nem fotózza le újra. Mindkettő kikapcsolható a Beállításokban.
- **Kézi igazítás**: húzás közben nagyító segít, a sarok rátapad a felismert sarokra, elengedéskor a lap valódi éléhez igazodik; az élek közepén lévő fogantyúkkal egy egész él eltolható.
- Hogy mit ismer fel jól és mit nem, a **Beállítások › Mikor vág automatikusan?** részben olvasható.
- **Vágás** gomb az előnézetnél: bármikor kézzel is finomíthatod a vágást (a négy sarok húzható; az **Automatikus** gomb újra megkeresi a lapot, a **Teljes kép** pedig levesz minden vágást).
- **Vissza** gomb van a kamerán, a vágásnál, a befejezésnél, a korábbi dokumentumnál és a beállításokban is.
- **Nyelv · Language**: az app magyarul és angolul is tud. Első indításkor a telefon nyelvét követi (magyar telefon → magyar, minden más → angol), a **Beállítások tetején** bármikor átváltható, és megjegyzi.
- **Beállítások** (⚙︎): formátum, valamint ki/be kapcsolható funkciók (alapból mind be van kapcsolva): rázás = Újra, automatikus körbevágás, napi sorozat, előzmények megőrzése. Itt törölheted az előzményeket is.
- 🔥 **Napi sorozat**: naponta elég egyszer megnyitni. Ha kimarad egy nap, újraindul 1-ről.

## Tudnivalók

- **Mentés a telefonra**: a fájl a Safari letöltései közé kerül (Fájlok app › Letöltések). Ha nálad ez valamiért nem jelenik meg, a **Megosztás** gombbal a *Mentés a Fájlokba* vagy a *Kép mentése* (Fotók) is mindig működik.
- **Megosztás**: a szokásos iOS megosztó-lap, ahol a telepített appok (Mail, Outlook, Messenger, Üzenetek, AirDrop…) jelennek meg.
- A kamera-engedélyt az iOS webappoknál néha újra megkérdezheti induláskor.
- Az előzmények (legutóbbi 10 dokumentum), a napi sorozat és a beállítások a telefonon tárolódnak. Ha törlöd az ikont vagy a Safari adatait, nullázódnak.
- Az oldal címét bárki megnyithatja, aki ismeri, de nincs benne semmilyen adatod. Ha ez zavar, a repót a GitHubon utólag privátra is állíthatod, de az ingyenes Pages ahhoz fizetős.

## Frissítés később

Ha módosítani akarsz valamit, töltsd fel újra a megváltozott fájlokat a repóba, és növeld a `sw.js` elején a `CACHE` verziószámát (pl. `szkenner-v7`; a jelenlegi verzió `szkenner-v6`). Az új verzió a következő indításnál töltődik be: ha még a régit látod, zárd be teljesen az appot (felhúzás az app-váltóból), és nyisd meg újra, szükség esetén kétszer.
](https://zsomb-premium.github.io/Iphone-scanner/
Telepítés az iPhone-ra (egyszer)

1. Nyisd meg a fenti címet az iPhone-on **Safariban** (más böngészőből nem lehet kezdőképernyőre tenni rendesen).
2. Alul a **Megosztás** gomb (négyzet felfelé nyíllal) › **Hozzáadás a főképernyőhöz** › **Hozzáadás**.
3. Innentől a főképernyőn lévő **Szkenner** ikonról indítsd, mint bármelyik appot.
4. Első indításnál engedélyezd a **kamerát**, és az első „Szkennelés indítása" gombnál a **mozgás és tájolás** hozzáférést (ez kell a rázáshoz).

## Használat

- **Főoldal**: napi sorozat 🔥 heti nézettel, statisztika, a **mentés formátuma** (PDF / JPG / PNG) egy érintéssel állítható, és a legutóbbi szkennelések listája. Egy korábbi dokumentumra rábökve újra elmentheted vagy megoszthatod.
- **Szkennelés indítása** › kamera › beolvasás után előnézet:
  - **Újra** (felül): ugyanazt az oldalt újra beolvassa. A telefon megrázása ugyanezt csinálja.
  - **Folytatás** (balra): eltárolja az oldalt, jöhet a következő.
  - **Befejezés** (jobbra): **Mentés a telefonra** vagy **Megosztás**.
  - **Elvetés** (bal felül): eldobja az egész beolvasást, és visszavisz a főoldalra (előtte rákérdez).
- **Automatikus körbevágás**: az app megkeresi a lap szélét (elfordult lapnál, gyengébb fényben, mintás vagy árnyékos asztalon is), és ráhagy egy kis ráhagyást, hogy a szöveg és a sarkok ne csonkuljanak. **Csak akkor vág magától, ha biztos benne** (két független módszernek is ugyanazt a keretet kell adnia). Ha nem biztos, megnyitja a kézi igazítást a javasolt kerettel és egy sárga figyelmeztetéssel, te csak a sarkokat húzod a helyükre, és koppintasz a **Kész** gombra. (A **Vissza** a teljes képet tartja meg.)
- Hogy mit ismer fel jól és mit nem, a **Beállítások › Mikor vág automatikusan?** részben olvasható.
- **Vágás** gomb az előnézetnél: bármikor kézzel is finomíthatod a vágást (a négy sarok húzható; az **Automatikus** gomb újra megkeresi a lapot, a **Teljes kép** pedig levesz minden vágást).
- **Vissza** gomb van a kamerán, a vágásnál, a befejezésnél, a korábbi dokumentumnál és a beállításokban is.
- **Nyelv · Language**: az app magyarul és angolul is tud. Első indításkor a telefon nyelvét követi (magyar telefon → magyar, minden más → angol), a **Beállítások tetején** bármikor átváltható, és megjegyzi.
- **Beállítások** (⚙︎): formátum, valamint ki/be kapcsolható funkciók (alapból mind be van kapcsolva): rázás = Újra, automatikus körbevágás, napi sorozat, előzmények megőrzése. Itt törölheted az előzményeket is.
- 🔥 **Napi sorozat**: naponta elég egyszer megnyitni. Ha kimarad egy nap, újraindul 1-ről.

## Tudnivalók

- **Mentés a telefonra**: a fájl a Safari letöltései közé kerül (Fájlok app › Letöltések). Ha nálad ez valamiért nem jelenik meg, a **Megosztás** gombbal a *Mentés a Fájlokba* vagy a *Kép mentése* (Fotók) is mindig működik.
- **Megosztás**: a szokásos iOS megosztó-lap, ahol a telepített appok (Mail, Outlook, Messenger, Üzenetek, AirDrop…) jelennek meg.
- A kamera-engedélyt az iOS webappoknál néha újra megkérdezheti induláskor.
- Az előzmények (legutóbbi 10 dokumentum), a napi sorozat és a beállítások a telefonon tárolódnak. Ha törlöd az ikont vagy a Safari adatait, nullázódnak.
)
