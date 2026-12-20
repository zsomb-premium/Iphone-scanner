/* Többnyelvűség (magyar / angol).
 *
 * A statikus szövegek az index.html-ben data-i18n (sima szöveg), data-i18n-html (félkövér
 * részekkel) és data-i18n-attr ("attribútum:kulcs|attribútum:kulcs") jelölést kapnak, a
 * futás közben előállított üzenetek pedig a t() függvényt használják.
 */
(function (root) {
  'use strict';

  const hu = {
    'back': 'Vissza',
    'discard': 'Elvetés',
    'delete': 'Törlés',
    'cancel': 'Mégse',
    'ok': 'OK',
    'settings': 'Beállítások',

    // Főoldal
    'home.streakUnit': 'napos sorozat',
    'home.stat.docs': () => 'dokumentum',
    'home.stat.pages': () => 'oldal',
    'home.stat.best': 'leghosszabb sorozat',
    'home.format': 'Mentés formátuma',
    'home.recent': 'Legutóbbi szkennelések',
    'home.empty.title': 'Még nincs szkennelésed',
    'home.empty.text': 'Az elmentett vagy megosztott dokumentumaid itt jelennek meg, hogy később újra elküldhesd őket.',
    'home.start': 'Szkennelés indítása',
    'streak.sub1': 'Nyisd meg holnap is, hogy nőjön a sorozatod!',
    'streak.sub2': 'Szép munka! Holnap is nyisd meg, hogy ne szakadjon meg.',
    'weekdays': ['V', 'H', 'K', 'Sz', 'Cs', 'P', 'Sz'],
    'count.pages': () => 'oldal',

    // Kamera
    'page.n': '{n}. oldal',
    'scan.hint': 'Helyezd a lapot a keretbe',
    'live.search': 'Lapot keresek…',
    'live.dark': 'Kevés a fény – kapcsolj fel lámpát',
    'live.edge': 'A lap kilóg a képből – távolodj egy kicsit',
    'live.closer': 'Menj közelebb a laphoz',
    'live.unsure': 'Nem egyértelmű – sötétebb alap segít',
    'live.steady': 'Lap megtalálva – tartsd stabilan',
    'live.hold': 'Ne mozdulj, fotózom…',
    'live.ready': 'Lap megtalálva – fotózhatsz',
    'scan.retry': 'Újra próbál',
    'scan.busy': 'Feldolgozás…',
    'scan.shutter': 'Beolvasás',
    'scan.choose': 'Kép választása a telefonról',
    'scan.nocamApi': 'Ez a böngésző nem tudja használni a kamerát. A galéria gombbal képet választhatsz.',
    'scan.nocam': 'A kamera nem érhető el. Engedélyezd a Beállítások › Safari › Kamera alatt, vagy válassz képet a galéria gombbal.',

    // Előnézet
    'review.rescan': 'Újra',
    'review.continue': 'Folytatás',
    'review.finish': 'Befejezés',
    'review.crop': 'Vágás',
    'shake.hint': 'vagy rázd meg a telefont',
    'shake.denied': 'A rázáshoz engedélyezd a mozgásérzékelőt (Beállítások › Safari › Mozgás és tájolás).',
    'shake.unsupported': 'Ez az eszköz nem érzékeli a rázást.',

    // Kézi vágás
    'crop.title': 'Vágás javítása',
    'crop.done': 'Kész',
    'crop.hint.normal': 'Húzd a pontokat a lap sarkaihoz.',
    'crop.hint.uncertain': 'Nem biztos a felismerés – igazítsd a sarkokat, majd koppints a Kész gombra.',
    'crop.hint.notfound': 'Nem találtam egyértelműen lapot – húzd a pontokat a lap sarkaihoz.',
    'crop.auto': 'Automatikus',
    'crop.full': 'Teljes kép',
    'crop.nopage': 'Nem találtam lapot a képen.',
    'crop.error': 'Hiba a felismerésnél.',

    // Befejezés
    'finish.title': 'Befejezés',
    'finish.done': 'Kész!',
    'finish.save': 'Mentés a telefonra',
    'finish.share': 'Megosztás',
    'finish.preparing': 'Fájl készítése…',
    'finish.ready1': 'A fájl készen áll',
    'finish.readyN': '{n} kép készen áll',
    'finish.fail': 'Nem sikerült a fájl elkészítése.',
    'doc.title': 'Szkennelés',
    'saved.pdf': 'Mentve a Letöltések közé (Fájlok app).',
    'saved.other': 'Mentve a Letöltések közé. Ha nem látod, használd a Megosztás gombot.',
    'saved.short': 'Mentve a Letöltések közé.',
    'share.title': 'Szkennelés',
    'share.fail': 'A megosztás nem sikerült.',
    'share.unsupported': 'Ez a böngésző nem támogatja a megosztást, ezért letöltöm a fájlt.',
    'file.base': 'Szkenner',

    // Hibák
    'err.capture': 'Nem sikerült a beolvasás, próbáld újra.',
    'err.process': 'Hiba a feldolgozásnál, próbáld újra.',
    'err.savePage': 'Nem sikerült az oldal mentése.',
    'err.open': 'Ezt a képet nem tudom megnyitni.',
    'doc.gone': 'Ez a dokumentum már nem érhető el.',
    'doc.loadfail': 'A fájlok nem tölthetők be.',

    // Megerősítő ablakok
    'dlg.discard.title': 'Elveted a beolvasást?',
    'dlg.discard.text1': 'A beolvasott oldal elvész.',
    'dlg.discard.textN': 'A {n} beolvasott oldal elvész.',
    'dlg.exit.title': 'Kilépsz a szkennelésből?',
    'dlg.exit.ok': 'Kilépés',
    'dlg.deleteDoc.title': 'Törlöd ezt a szkennelést?',
    'dlg.deleteDoc.text': 'Csak az alkalmazásból törlődik, a már mentett fájlokat nem érinti.',
    'dlg.clear.title': 'Törlöd az előzményeket?',
    'dlg.clear.text': 'A legutóbbi szkennelések listája törlődik. A már mentett fájlok megmaradnak.',
    'dlg.clear.done': 'Az előzmények törölve.',

    // Beállítások
    'set.title': 'Beállítások',
    'set.format': 'Fájlformátum',
    'set.fmt.pdf': 'minden oldal egy fájlban',
    'set.fmt.jpg': 'oldalanként egy kép',
    'set.fmt.png': 'oldalanként egy kép, veszteségmentes',
    'set.features': 'Funkciók',
    'set.shake': 'Rázás = Újra gomb',
    'set.shake.sub': 'a telefon megrázása újra beolvassa az oldalt',
    'set.autocrop': 'Automatikus körbevágás',
    'set.autocrop.sub': 'csak akkor vág, ha biztos benne, különben kézi igazítás',
    'set.live': 'Élő keret a kamerában',
    'set.live.sub': 'már fotózás előtt mutatja, hol találta a lapot, és tippeket ad',
    'set.autoshoot': 'Automatikus fotózás',
    'set.autoshoot.sub': 'magától fotóz, ha a lap biztosan és mozdulatlanul látszik',
    'set.streak': 'Napi sorozat',
    'set.streak.sub': 'tűz ikon és heti nézet a főoldalon',
    'set.history': 'Előzmények megőrzése',
    'set.history.sub': 'a legutóbbi 10 dokumentum a telefonon marad',
    'set.manualNote': 'A kézi vágásjavítás kikapcsolt automatikus vágásnál is elérhető a beolvasás után.',
    'set.data': 'Adatok',
    'set.clear': 'Előzmények törlése',
    'set.clear.sub': 'csak az alkalmazásból törli, a mentett fájlokat nem',
    'set.footer': 'Szkenner · a beolvasott oldalak nem hagyják el a telefont.',

    // Az automatikus vágás leírása
    'info.title': 'Mikor vág automatikusan?',
    'info.intro': 'Az app <b>csak akkor vág magától</b>, ha biztosan megtalálta a lap széleit: három független módszerből (világos terület, egyenes élek, élkontúr) legalább kettőnek ugyanazt a keretet kell kiadnia, és a kamera élő képén látott keretnek is egyeznie kell vele. A sarkokat ezután a nagy felbontású képen képpont alatti pontossággal illeszti. Minden más esetben megnyitja a <b>kézi igazítást</b> egy javasolt kerettel.',
    'info.live': 'A kamerában <b>élő keret</b> mutatja, hol látja a lapot (zöld: biztos, sárga: bizonytalan), és tippet ad (közelebb, kilóg, kevés a fény). Ha a lap biztosan és mozdulatlanul látszik, <b>magától fotóz</b> (a kioldó körüli zöld gyűrű jelzi).',
    'info.manual': 'Kézi igazításnál húzás közben <b>nagyító</b> segít, a sarok <b>rátapad</b> a felismert sarokra, elengedéskor pedig a lap valódi éléhez igazodik. Az élek közepén lévő fogantyúkkal egy egész élt tolhatsz el.',
    'info.ok.h': 'Jól felismeri',
    'info.ok.1': 'világos lap <b>sötétebb vagy színes</b> alapon, akár <b>mintás</b> (fa, csíkos, szőnyeg) asztalon is',
    'info.ok.2': 'kissé vagy akár erősen <b>elfordított, ferde</b> lap, enyhén <b>hullámos</b> lap',
    'info.ok.3': '<b>gyengébb fény</b>, árnyék az asztalon vagy a lapon, <b>tükröződés</b>, kisebb <b>bemozdulás</b>',
    'info.ok.4': '<b>blokk, kártya</b>, kisebb lap a képen, <b>más tárgyak</b> a lap mellett',
    'info.ok.5': 'fehér lap fehér vagy világos asztalon: <b>sokszor</b>, ha a lap széle tisztán látszik',
    'info.no.h': 'Ilyenkor általában kézi igazítást kérsz',
    'info.no.1': 'fehér lap fehér asztalon, ha a lapon <b>erős árnyék</b> van, vagy alig látszik a széle',
    'info.no.2': '<b>sakktábla- vagy rácsmintás</b> asztal, ahol a minta világos része a lappal egyforma',
    'info.no.3': 'erősen <b>gyűrött</b> vagy behajtott sarkú lap',
    'info.no.4': 'több, egymásra fektetett lap',
    'info.no.5': 'a lap széle <b>kilóg a képből</b>, vagy nem látszik az egész lap',
    'info.no.6': 'ha az app nem talál lapot, vagy nem biztos benne',
    'info.rec.h': 'Ajánlott',
    'info.rec': 'Tedd a lapot <b>sötétebb, egyszínű alapra</b>, jó fényben, és úgy tartsd a telefont, hogy az <b>egész lap belül van a képen</b>, a széleitől egy kis hellyel. Várd meg, amíg a keret <b>zöld</b> lesz.',
    'info.note': 'Ezt kb. 500 generált tesztképen mértem (egyiken sem vágott rosszul automatikusan), nem valódi fotókon: valós körülmények között eltérhet. A vágást a beolvasás után mindig kézzel is javíthatod.'
  };

  const en = {
    'back': 'Back',
    'discard': 'Discard',
    'delete': 'Delete',
    'cancel': 'Cancel',
    'ok': 'OK',
    'settings': 'Settings',

    'home.streakUnit': 'day streak',
    'home.stat.docs': (p) => (p.n === 1 ? 'document' : 'documents'),
    'home.stat.pages': (p) => (p.n === 1 ? 'page' : 'pages'),
    'home.stat.best': 'best streak',
    'home.format': 'Save format',
    'home.recent': 'Recent scans',
    'home.empty.title': 'No scans yet',
    'home.empty.text': 'Documents you save or share will show up here, so you can send them again later.',
    'home.start': 'Start scanning',
    'streak.sub1': 'Open the app tomorrow too to grow your streak!',
    'streak.sub2': 'Nice work! Open it again tomorrow to keep it going.',
    'weekdays': ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    'count.pages': (p) => (p.n === 1 ? 'page' : 'pages'),

    'page.n': 'Page {n}',
    'scan.hint': 'Place the page inside the frame',
    'live.search': 'Looking for a page…',
    'live.dark': 'Too dark – turn on a light',
    'live.edge': 'The page is cut off – move back a little',
    'live.closer': 'Move closer to the page',
    'live.unsure': 'Not clear – a darker surface helps',
    'live.steady': 'Page found – hold steady',
    'live.hold': 'Hold still, taking the photo…',
    'live.ready': 'Page found – take the photo',
    'scan.retry': 'Try again',
    'scan.busy': 'Processing…',
    'scan.shutter': 'Capture',
    'scan.choose': 'Choose a photo from your phone',
    'scan.nocamApi': 'This browser cannot use the camera. You can choose a photo with the gallery button.',
    'scan.nocam': 'The camera is not available. Allow it under Settings › Safari › Camera, or choose a photo with the gallery button.',

    'review.rescan': 'Rescan',
    'review.continue': 'Continue',
    'review.finish': 'Finish',
    'review.crop': 'Crop',
    'shake.hint': 'or shake your phone',
    'shake.denied': 'To shake to rescan, allow motion access (Settings › Safari › Motion & Orientation).',
    'shake.unsupported': 'This device cannot detect shaking.',

    'crop.title': 'Adjust crop',
    'crop.done': 'Done',
    'crop.hint.normal': 'Drag the points to the corners of the page.',
    'crop.hint.uncertain': 'Not sure about the detection – adjust the corners, then tap Done.',
    'crop.hint.notfound': 'Could not clearly find the page – drag the points to its corners.',
    'crop.auto': 'Auto',
    'crop.full': 'Full image',
    'crop.nopage': 'Could not find a page in the image.',
    'crop.error': 'Detection failed.',

    'finish.title': 'Finish',
    'finish.done': 'Done!',
    'finish.save': 'Save to phone',
    'finish.share': 'Share',
    'finish.preparing': 'Preparing file…',
    'finish.ready1': 'The file is ready',
    'finish.readyN': '{n} images ready',
    'finish.fail': 'Could not create the file.',
    'doc.title': 'Scan',
    'saved.pdf': 'Saved to Downloads (Files app).',
    'saved.other': 'Saved to Downloads. If you cannot see it, use the Share button.',
    'saved.short': 'Saved to Downloads.',
    'share.title': 'Scan',
    'share.fail': 'Sharing failed.',
    'share.unsupported': 'This browser does not support sharing, so the file is being downloaded instead.',
    'file.base': 'Scan',

    'err.capture': 'Could not capture the image, please try again.',
    'err.process': 'Processing failed, please try again.',
    'err.savePage': 'Could not save the page.',
    'err.open': 'This image cannot be opened.',
    'doc.gone': 'This document is no longer available.',
    'doc.loadfail': 'The files could not be loaded.',

    'dlg.discard.title': 'Discard this scan?',
    'dlg.discard.text1': 'The scanned page will be lost.',
    'dlg.discard.textN': 'The {n} scanned pages will be lost.',
    'dlg.exit.title': 'Leave scanning?',
    'dlg.exit.ok': 'Leave',
    'dlg.deleteDoc.title': 'Delete this scan?',
    'dlg.deleteDoc.text': 'It is only removed from the app. Files you already saved are not affected.',
    'dlg.clear.title': 'Clear history?',
    'dlg.clear.text': 'The list of recent scans will be cleared. Files you already saved stay as they are.',
    'dlg.clear.done': 'History cleared.',

    'set.title': 'Settings',
    'set.format': 'File format',
    'set.fmt.pdf': 'all pages in one file',
    'set.fmt.jpg': 'one image per page',
    'set.fmt.png': 'one image per page, lossless',
    'set.features': 'Features',
    'set.shake': 'Shake = Rescan button',
    'set.shake.sub': 'shaking your phone rescans the page',
    'set.autocrop': 'Automatic cropping',
    'set.autocrop.sub': 'crops only when it is sure, otherwise you adjust manually',
    'set.live': 'Live frame in the camera',
    'set.live.sub': 'shows where it found the page before you shoot, with tips',
    'set.autoshoot': 'Automatic capture',
    'set.autoshoot.sub': 'takes the photo by itself when the page is clearly found and still',
    'set.streak': 'Daily streak',
    'set.streak.sub': 'flame icon and week view on the home screen',
    'set.history': 'Keep history',
    'set.history.sub': 'the last 10 documents stay on your phone',
    'set.manualNote': 'Manual crop adjustment is still available after scanning when automatic cropping is off.',
    'set.data': 'Data',
    'set.clear': 'Clear history',
    'set.clear.sub': 'removes it from the app only, not your saved files',
    'set.footer': 'Szkenner · scanned pages never leave your phone.',

    'info.title': 'When does it crop automatically?',
    'info.intro': 'The app <b>only crops by itself</b> when it is sure it found the edges of the page: at least two of three independent methods (bright area, straight edges, edge contour) must produce the same frame, and it must match the frame seen in the live camera view. The corners are then fitted with sub-pixel accuracy on the full-resolution image. In every other case it opens <b>manual adjustment</b> with a suggested frame.',
    'info.live': 'A <b>live frame</b> in the camera shows where it sees the page (green: sure, yellow: unsure) and gives tips (move closer, cut off, too dark). When the page is clearly found and still, it <b>takes the photo by itself</b> (shown by the green ring around the shutter).',
    'info.manual': 'When adjusting manually, a <b>magnifier</b> helps while dragging, the corner <b>snaps</b> to the detected corner, and on release it aligns with the real page edge. The handles in the middle of the edges move a whole edge.',
    'info.ok.h': 'Recognizes well',
    'info.ok.1': 'a light page on a <b>darker or colored</b> surface, even a <b>patterned</b> one (wood, stripes, carpet)',
    'info.ok.2': 'a <b>rotated or skewed</b> page, even strongly, or a slightly <b>wavy</b> page',
    'info.ok.3': '<b>dimmer light</b>, shadows on the table or the page, <b>glare</b>, slight <b>motion blur</b>',
    'info.ok.4': '<b>receipts, cards</b>, a smaller page in the picture, <b>other objects</b> next to the page',
    'info.ok.5': 'a white page on a white or light desk: <b>often</b>, when the page edge is clearly visible',
    'info.no.h': 'Usually asks you to adjust manually',
    'info.no.1': 'a white page on a white desk with a <b>strong shadow</b> on it, or a barely visible edge',
    'info.no.2': 'a <b>checkered or grid</b> surface whose light squares look like the page',
    'info.no.3': 'a heavily <b>crumpled</b> page or one with folded corners',
    'info.no.4': 'several pages lying on top of each other',
    'info.no.5': 'the page edge <b>sticks out of the picture</b>, or the whole page is not visible',
    'info.no.6': 'when the app cannot find a page or is not sure',
    'info.rec.h': 'Recommended',
    'info.rec': 'Put the page on a <b>darker, plain surface</b> in good light, and hold the phone so the <b>whole page is in the picture</b>, with a little space around its edges. Wait until the frame turns <b>green</b>.',
    'info.note': 'This was measured on about 500 generated test images (none of them was cropped wrongly by itself), not real photos, so results may differ in real conditions. You can always adjust the crop manually after scanning.'
  };

  const DICT = { hu, en };
  const LOCALES = { hu: 'hu-HU', en: 'en-GB' };
  let lang = 'hu';

  function detect() {
    const l = String((root.navigator && (root.navigator.language || (root.navigator.languages || [])[0])) || 'hu').toLowerCase();
    return l.indexOf('hu') === 0 ? 'hu' : 'en';
  }

  function t(key, params) {
    let v = DICT[lang][key];
    if (v === undefined) v = DICT.hu[key];
    if (v === undefined) return key;
    if (typeof v === 'function') return v(params || {});
    if (Array.isArray(v)) return v;
    if (params) v = v.replace(/\{(\w+)\}/g, (m, k) => (params[k] !== undefined ? params[k] : m));
    return v;
  }

  function apply(scope) {
    const doc = root.document;
    if (!doc) return;
    const top = scope || doc;
    top.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    top.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    top.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      el.dataset.i18nAttr.split('|').forEach((pair) => {
        const i = pair.indexOf(':');
        el.setAttribute(pair.slice(0, i), t(pair.slice(i + 1)));
      });
    });
    doc.documentElement.lang = lang;
  }

  function setLang(l) {
    lang = DICT[l] ? l : detect();
    apply();
  }

  root.I18N = {
    t, apply, setLang, detect,
    getLang: () => lang,
    locale: () => LOCALES[lang],
    languages: Object.keys(DICT),
    dict: DICT
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.I18N;
})(typeof self !== 'undefined' ? self : this);
