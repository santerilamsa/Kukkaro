/**
 * Tuotenimien yhdistäminen: tekstintunnistus kirjoittaa saman tuotteen eri tavoin
 * ("PohjolanMeijer" / "Pohjolanmeijeri", "180g" / "1809"). Säännöt ovat tarkoituksella
 * tiukat: väärä yhdistäminen (kana ja kala, 1 l ja 2 l) on pahempi kuin yhdistämättä jättäminen.
 */

/** Numeron ja kirjaimen sekaannukset, jotka tekstintunnistus tekee */
const CONFUSABLE: Record<string, string> = { g: '9', '9': 'g', o: '0', '0': 'o', l: '1', '1': 'l', i: '1', s: '5', '5': 's' }

/** Pienet kirjaimet, toistuvat välimerkit ("%%") yhdeksi, ylimääräiset välit pois */
const normalize = (name: string) =>
  name
    .trim()
    .toLocaleLowerCase('fi')
    .replace(/([^\p{L}\p{N}\s])\1+/gu, '$1')
    .replace(/\s+/g, ' ')

const letters = (s: string) => (s.match(/\p{L}/gu) ?? []).length
const hasDigit = (s: string) => /\d/.test(s)
const lettersOnly = (s: string) => /^\p{L}+$/u.test(s)

/** Sama pituus, ja jokainen ero on tekstintunnistuksen sekaannus (180g / 1809) */
function ocrConfusion(x: string, y: string) {
  if (x.length !== y.length || !hasDigit(x + y)) return false
  return [...x].every((c, i) => c === y[i] || CONFUSABLE[c] === y[i])
}

/** Sanan loppu on kirjoitettu hieman eri tavalla: meijer / meijeri (enintään 2 kirjainta, väh. 5 yhteistä) */
function wordEnding(x: string, y: string) {
  const [short, long] = x.length <= y.length ? [x, y] : [y, x]
  return lettersOnly(x) && lettersOnly(y) && short.length >= 5 && long.length - short.length <= 2 && long.startsWith(short)
}

/** Nimi katkesi kesken sanan: lyhyempi on pidemmän alku ja pidemmässä sana jatkuu */
function truncation(x: string, y: string) {
  const [short, long] = x.length <= y.length ? [x, y] : [y, x]
  return short.length >= 3 && short.length < long.length && long.startsWith(short)
}

function sameProduct(a: string, b: string) {
  if (a === b) return true
  const x = a.split(' ')
  const y = b.split(' ')
  if (x.length !== y.length) return false
  const differing = x.map((_, i) => i).filter((i) => x[i] !== y[i])
  if (differing.length !== 1) return false
  const i = differing[0]
  if (ocrConfusion(x[i], y[i]) || wordEnding(x[i], y[i])) return true
  // Katkeaminen vain nimen viimeisessä sanassa ja vain riittävän pitkässä nimessä
  const shortName = Math.min(a.length, b.length)
  return i === x.length - 1 && shortName >= 15 && truncation(x[i], y[i])
}

/**
 * Kuvaa jokaisen nimen sen tuotteen nimeen. Yleisin kirjoitusasu on tuotteen nimi,
 * tasatilanteessa pidempi ja sitten se, jossa on enemmän kirjaimia (180g eikä 1809). Nimi liitetään vain ryhmän edustajaan, ei ketjuna toisten kautta.
 */
export function canonicalNames(names: readonly string[]): Map<string, string> {
  const counts = new Map<string, number>()
  for (const n of names) if (n.trim()) counts.set(n, (counts.get(n) ?? 0) + 1)
  const ordered = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)! || b.length - a.length || letters(b) - letters(a))

  const result = new Map<string, string>()
  const heads: { name: string; key: string }[] = []
  for (const name of ordered) {
    const key = normalize(name)
    const head = heads.find((h) => sameProduct(h.key, key))
    if (head) {
      result.set(name, head.name)
    } else {
      heads.push({ name, key })
      result.set(name, name)
    }
  }
  return result
}
