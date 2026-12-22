# Szkenner – iPhone-ra, Windowsról, egyszeri telepítéssel

Ez egy webapp (PWA). Nem kell hozzá Mac, Xcode vagy Apple fejlesztői fiók, és **nem jár le**: egyszer felteszed a kezdőképernyőre, és megmarad. Az app a fájljait egy ingyenes GitHub-oldalról tölti be, utána internet nélkül is működik.

## Ha már fent van: frissítés

1. Csomagold ki a zip-et.
2. A GitHubon a `szkenner` tárolóban: **Add file › Upload files**, húzd be a mappa **teljes tartalmát**, majd **Commit changes**. (Az azonos nevű fájlokat felülírja.)
3. Várj néhány percet, majd a telefonon nyisd meg az appot, zárd be teljesen (felhúzás az app-váltóból), és nyisd meg újra. A sorozat, az előzmények és a beállítások megmaradnak.

A következő frissítéseknél már elég egyszer megnyitni: az app a főoldalon magától átvált az új verzióra.

## Első telepítés

### 1. Feltöltés GitHubra (Windows, csak böngésző kell)

1. Csomagold ki a zip-et valahová.
2. Menj a <https://github.com> oldalra, és csinálj ingyenes fiókot (ha még nincs).
3. Jobb felül **+ › New repository**. Név: `szkenner`, **Public**, majd **Create repository**.
4. Az új üres tárolón kattints az **uploading an existing file** linkre.
5. Húzd be a kicsomagolt mappa **teljes tartalmát** (minden fájlt és az `icons` mappát is). Várd meg, amíg feltöltődik, majd **Commit changes**.
6. **Settings › Pages**. A *Source* legyen **Deploy from a branch**, a branch **main**, a mappa **/ (root)**, majd **Save**.
7. 1–2 perc múlva az oldal tetején megjelenik a cím: `https://FELHASZNALONEV.github.io/szkenner/`

### 2. Telepítés az iPhone-ra (egyszer)

1. Nyisd meg a fenti címet az iPhone-on **Safariban**.
2. Alul a **Megosztás** gomb (négyzet felfelé nyíllal) › **Hozzáadás a főképernyőhöz** › **Hozzáadás**.
3. Innentől a főképernyőn lévő **Szkenner** ikonról indítsd.
4. Első indításnál engedélyezd a **kamerát** és a **mozgás és tájolás** hozzáférést (ez utóbbi a rázáshoz kell).

## Használat

- **Főoldal**: napi sorozat 🔥, statisztika, a mentés formátuma (PDF / JPG / PNG), a legutóbbi szkennelések, és ha van, a félbehagyott szkennelés.
- **Szkennelés indítása**: a kamera megkeresi a lapot, és ha biztosan látja, magától fotóz. Utána megmutatja az eredményt:
  - **Újra** (felül): ugyanazt az oldalt újra beolvassa. A telefon megrázása ugyanezt csinálja.
  - **Folytatás** (balra): eltárolja az oldalt, jöhet a következő.
  - **Befejezés** (jobbra): mentés a telefonra vagy megosztás. A kamera képernyőjén is van Befejezés gomb, ha már nincs több oldal.
  - **Vágás**: a körbevágás kézi igazítása. **Elvetés**: az egész beolvasás eldobása (előtte rákérdez).
- **Kinézet** (oldalanként választható): **Színes** (fehér papír, árnyék nélkül, a színek megmaradnak), **Szürke**, **Fekete-fehér**, **Eredeti**. A következő oldal is a legutóbb választottal készül.
- **Oldalak rendezése** a Befejezésnél: koppints egy oldalra a forgatáshoz, törléshez, újrafotózáshoz vagy áthelyezéshez. Hosszan nyomva el is húzhatod a helyére. Az **Új oldal** csempével bővítheted.
- **Fájlnév**: a Befejezésnél beírhatod. Ha üresen hagyod, dátumos nevet kap.
- **Félbehagyott szkennelés**: minden elfogadott oldal azonnal a telefonra mentődik. Ha közben bezárul az app, a főoldalról folytathatod. 7 nap után magától törlődik.
- **Automatikus körbevágás**: csak akkor vág, ha biztos benne, különben a kézi igazítást mutatja. Hogy mit ismer fel jól, a **Beállítások › Mikor vág automatikusan?** részben olvasható.

## Beállítások

Minden funkció külön kikapcsolható, alapból mind be van kapcsolva:

- **Kamera**: élő keret, automatikus fotózás, rázás = Újra, kép a galériából
- **Vágás és kép**: automatikus körbevágás, kézi vágás, nagyító és tapadás, képjavítás
- **Oldalak és mentés**: oldalak rendezése, saját fájlnév, félbehagyott szkennelés mentése, előzmények
- **Főoldal**: napi sorozat, statisztika

Ami ki van kapcsolva, az nem is tárol adatot. A félbehagyott szkennelés és az előzmények kikapcsolásakor az app megkérdezi, mi legyen a már eltárolt adatokkal.

## Biztonság

- Az app **semmit nem tölt fel**. A külső kapcsolatok a lap biztonsági szabályában (Content-Security-Policy) is le vannak tiltva, és idegen program nem futhat benne.
- Külső könyvtárat, követőt, reklámot nem használ.
- A mentett fájlokban nincs rejtett adat: a fotó helye, ideje és a telefon típusa nem kerül bele. (Az automatikus fájlnévben a dátum látszik, ezt átírhatod.)
- A telefonon tárolódik: a legutóbbi 10 dokumentum, legfeljebb egy félbehagyott szkennelés, a sorozat, a statisztika és a beállítások. Ha törlöd az ikont vagy a Safari adatait, ezek elvesznek.
- **A GitHub-fiókodat védd kétlépcsős azonosítással** (Settings › Password and authentication): aki be tud lépni, az a feltöltött appot is át tudná írni.
- Ugyanarra a GitHub-fiókra ne tegyél fel másoktól kapott weboldalt: az azonos `github.io` címen lévő oldalak elérhetik egymás tárolt adatait.
- Az app címét bárki megnyithatja, aki ismeri, de a te dokumentumaidat nem látja, mert azok csak a telefonodon vannak.

## Tudnivalók

- **Mentés a telefonra**: a fájl a Safari letöltései közé kerül (Fájlok app › Letöltések). Ha ez nálad nem jelenik meg, a **Megosztás** gombbal a *Mentés a Fájlokba* vagy a *Kép mentése* is működik.
- A kamera-engedélyt az iOS webappoknál induláskor néha újra megkérdezi.
- **Nyelv**: első indításkor a telefon nyelvét követi (magyar vagy angol), a Beállítások tetején átváltható.

## Ha módosítasz valamit

Töltsd fel a megváltozott fájlokat, és a `sw.js` elején növeld a verziószámot (`v7` → `v8`), ettől veszi észre a telefon az új verziót.
