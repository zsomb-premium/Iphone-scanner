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
    'info.intro': 'Az app <b>csak akkor vág magától</b>, ha biztosan megtalálta a lap széleit: két, egymástól független módszernek is ugyanazt a keretet kell kiadnia. Minden más esetben megnyitja a <b>kézi igazítást</b> egy javasolt kerettel, te csak a sarkokat húzod a helyükre.',
    'info.ok.h': 'Jól felismeri',
    'info.ok.1': 'világos, fehér lap <b>sötétebb vagy színes, egyszínű</b> alapon (sötét asztal, fa, kék, szőnyeg)',
    'info.ok.2': 'kissé vagy akár erősen <b>elfordított, ferde</b> lap',
    'info.ok.3': '<b>gyengébb fény</b>, az asztalra eső árnyék, egyenletes árnyék a lapon sötét asztalon',
    'info.ok.4': 'kisebb lap a képen',
    'info.no.h': 'Ilyenkor általában kézi igazítást kérsz',
    'info.no.1': 'fehér vagy világos lap <b>fehér / világos asztalon</b>',
    'info.no.2': '<b>sakktábla-, csíkos, rács- vagy erősen mintás</b> asztal',
    'info.no.3': 'erős <b>árnyék a lapon</b> mintás (pl. fa) asztalon',
    'info.no.4': 'szöveg vagy kép <b>egészen a lap széléig</b> ér',
    'info.no.5': 'a lap széle <b>kilóg a képből</b>, vagy nem látszik az egész lap',
    'info.no.6': 'ha az app nem talál lapot, vagy nem biztos benne',
    'info.rec.h': 'Ajánlott',
    'info.rec': 'Tedd a lapot <b>sötétebb, egyszínű alapra</b>, jó fényben, és úgy tartsd a telefont, hogy az <b>egész lap belül van a keretben</b>, a széleitől egy kis hellyel.',
    'info.note': 'Ezt generált tesztképeken mértem, nem valódi fotókon: valós körülmények között eltérhet. A vágást a beolvasás után mindig kézzel is javíthatod.'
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
    'info.intro': 'The app <b>only crops by itself</b> when it is sure it found the edges of the page: two independent methods must produce the same frame. In every other case it opens <b>manual adjustment</b> with a suggested frame, and you just drag the corners into place.',
    'info.ok.h': 'Recognizes well',
    'info.ok.1': 'a light or white page on a <b>darker or colored, plain</b> surface (dark desk, wood, blue, carpet)',
    'info.ok.2': 'a <b>rotated or skewed</b> page, even strongly',
    'info.ok.3': '<b>dimmer light</b>, a shadow on the table, an even shadow on the page on a dark desk',
    'info.ok.4': 'a smaller page in the picture',
    'info.no.h': 'Usually asks you to adjust manually',
    'info.no.1': 'a white or light page on a <b>white / light surface</b>',
    'info.no.2': 'a <b>checkered, striped, grid or strongly patterned</b> surface',
    'info.no.3': 'a strong <b>shadow on the page</b> on a patterned (e.g. wood) surface',
    'info.no.4': 'text or images that run <b>right to the edge</b> of the page',
    'info.no.5': 'the page edge <b>sticks out of the picture</b>, or the whole page is not visible',
    'info.no.6': 'when the app cannot find a page or is not sure',
    'info.rec.h': 'Recommended',
    'info.rec': 'Put the page on a <b>darker, plain surface</b> in good light, and hold the phone so the <b>whole page is inside the frame</b>, with a little space around its edges.',
    'info.note': 'This was measured on generated test images, not real photos, so results may differ in real conditions. You can always adjust the crop manually after scanning.'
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
