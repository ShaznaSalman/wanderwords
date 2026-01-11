/* CONTENT layer — the last piece of the built-in course: accent keys for typing, attached to each language.
   The built-in course (this folder) is what the app shows offline, and the seed for the database. */
const ACCENTS = { fr: 'éèêàâçîïôùûœ', es: 'áéíóúñü¿¡', de: 'äöüß', it: 'àèéìòù', pt: 'áâãàçéêíóôõú', tr: 'çğıİöşü', vi: 'ăâđêôơưàáảãạ' };
for (const l of LANGS) l.accents ||= ACCENTS[l.id] || '';
