import { describe, expect, it } from 'vitest'
import { KATALOG } from '../katalog'
import { altersband, NORMDATEN, normdatenFuer, normzeitpunkt } from './normdaten'

const mann25 = { geschlecht: 'maennlich' as const, geburtsjahr: '2001' }

describe('Normdaten (config/normdaten.json)', () => {
  it('verweist nur auf Tests, die es im Katalog gibt', () => {
    const ids = new Set(KATALOG.tests.map((t) => t.id))
    for (const g of NORMDATEN.gruppen) for (const w of g.werte) expect(ids.has(w.test), w.test).toBe(true)
  })

  it('Altersband über das Geburtsjahr', () => {
    expect(altersband('2001', '2026-10-26')).toBe('20-30')
    expect(altersband('2008', '2026-10-26')).toBe('16-20')
    expect(altersband('1990', '2026-10-26')).toBeNull()
  })

  it('nächster Zeitpunkt nur innerhalb ±1,5 Monate', () => {
    expect(normzeitpunkt(6)).toBe(6)
    expect(normzeitpunkt(7)).toBe(6)
    expect(normzeitpunkt(8)).toBe(9)
    expect(normzeitpunkt(4)).toBeNull()
    expect(normzeitpunkt(14)).toBeNull()
  })
})

describe('Vergleich Profi-Fußballerinnen (Women\'s Super League Report 2025/26)', () => {
  const frau = (geburtsjahr: string) => ({ geschlecht: 'weiblich' as const, geburtsjahr })
  const DATUM = '2026-12-23'

  it('verweist nur auf Tests im Katalog; Median liegt im Bereich', () => {
    const ids = new Set(KATALOG.tests.map((t) => t.id))
    for (const g of NORMDATEN.vergleichsgruppen)
      for (const w of g.werte) {
        expect(ids.has(w.test), w.test).toBe(true)
        expect(w.p25 < w.median && w.median < w.p75, `${g.id} ${w.test} ${w.name}`).toBe(true)
      }
  })

  it('CMJ: Sprunghöhe aus der Flugzeit wie Meloq (Report S. 15)', () => {
    const n = normdatenFuer('cmj', frau('2001'), DATUM, 9)!
    expect(n.kopf).toBe("Vergleich Profi-Fußballerinnen, 20–40 Jahre (VALD Women's Super League Report 2025/26)")
    expect(n.zeilen).toEqual(['Sprunghöhe: Median 32,8 cm (mittlere 50 %: 29,8–35,9)'])
    expect(n.titel).not.toMatch(/VKB/)
    expect(n.hinweis).toMatch(/kein Zielwert/)
    expect(normdatenFuer('cmj', frau('2009'), DATUM, 9)!.zeilen).toEqual(['Sprunghöhe: Median 31,1 cm (mittlere 50 %: 28,2–34,3)'])
  })

  it('SL-CMJ und SL-Drop-Jump (Report S. 17, 18), RSI = Höhe/Kontaktzeit', () => {
    expect(normdatenFuer('sl_cmj', frau('2001'), DATUM, 6)!.zeilen).toEqual(['Sprunghöhe je Bein: Median 17,4 cm (mittlere 50 %: 15,3–19,5)'])
    expect(normdatenFuer('sl_cmj', frau('2009'), DATUM, 6)!.zeilen).toEqual(['Sprunghöhe je Bein: Median 16,5 cm (mittlere 50 %: 14,4–18,6)'])
    const n = normdatenFuer('sl_dj', frau('2001'), DATUM, 12, 30)!
    expect(n.zeilen).toEqual(['Sprunghöhe je Bein: Median 17 cm (mittlere 50 %: 14,8–18,8)', 'RSI je Bein (Höhe/Kontaktzeit): Median 0,62 (mittlere 50 %: 0,53–0,72)'])
    expect(n.hinweis).toMatch(/Boxhöhe im Report nicht angegeben/)
    expect(normdatenFuer('sl_dj', frau('2009'), DATUM, 12)!.zeilen).toEqual(['Sprunghöhe je Bein: Median 16,3 cm (mittlere 50 %: 14,4–18,5)', 'RSI je Bein (Höhe/Kontaktzeit): Median 0,6 (mittlere 50 %: 0,49–0,68)'])
  })

  it('Kraft (Report S. 11, 12, 14): N mit kg, Seitenunterschied, Hinweise zu Gerät und Einheit', () => {
    const z = (test: string, jahr: string) => normdatenFuer(test, frau(jahr), DATUM, 9)!.zeilen
    expect(z('hhd_knie_ext', '2001')).toEqual(['Kraft je Bein: Median 479 N = 48,8 kg (mittlere 50 %: 373–567 N)', 'Seitenunterschied: Median 9 % (mittlere 50 %: 4–18)'])
    expect(z('hhd_knie_ext', '2009')).toEqual(['Kraft je Bein: Median 543 N = 55,4 kg (mittlere 50 %: 442–640 N)', 'Seitenunterschied: Median 10 % (mittlere 50 %: 4–18)'])
    expect(z('hhd_knie_flex', '2001')).toEqual(['Kraft je Bein: Median 218 N = 22,2 kg (mittlere 50 %: 164–253 N)', 'Seitenunterschied: Median 9 % (mittlere 50 %: 4–17)'])
    expect(z('hhd_knie_flex', '2009')).toEqual(['Kraft je Bein: Median 260 N = 26,5 kg (mittlere 50 %: 201–322 N)', 'Seitenunterschied: Median 8 % (mittlere 50 %: 5–15)'])
    expect(z('hhd_hueft_abd', '2001')[0]).toContain('162 N = 16,5 kg (mittlere 50 %: 146–180 N)')
    expect(z('plantarflexion', '2001')[0]).toMatch(/1.?169 N = 119,2 kg/)
    expect(z('imtp', '2001')).toEqual(['Peak Force relativ: Median 30,2 N/kg (mittlere 50 %: 26,8–33,6)'])
    expect(z('dj_bilateral', '2001')).toEqual(['Sprunghöhe: Median 30,5 cm (mittlere 50 %: 27,6–33,5)'])
    expect(normdatenFuer('hhd_knie_flex', frau('2001'), DATUM, 9)!.hinweis).toMatch(/als Nm beschriftet, hier als N gelesen/)
    expect(normdatenFuer('plantarflexion', frau('2001'), DATUM, 9)!.hinweis).toMatch(/ForceFrame/)
  })

  it('Kraft: Männer und ohne Geschlecht sehen nichts; ohne passende Gruppe steht der Grund', () => {
    expect(normdatenFuer('hhd_knie_ext', mann25, DATUM, 9)).toBeNull()
    expect(normdatenFuer('hhd_knie_ext', { geschlecht: '', geburtsjahr: '2001' }, DATUM, 9)).toBeNull()
    expect(normdatenFuer('hhd_knie_ext', frau(''), DATUM, 9)?.keine).toMatch(/Geburtsjahr/)
    expect(normdatenFuer('hhd_knie_ext', frau('1980'), DATUM, 9)?.keine).toMatch(/15 bis 40/)
    const frueh = normdatenFuer('hhd_knie_ext', frau('2001'), DATUM, 3)!
    expect(frueh.keine).toMatch(/6, 9 und 12 Monate/)
    expect(frueh.titel).not.toMatch(/VKB/)
  })

  it('Altersgrenzen 15, 19/20 und 40 wie im Report', () => {
    const kopf = (jahr: string) => normdatenFuer('cmj', frau(jahr), DATUM, 9)!.kopf
    expect(kopf('2011')).toMatch(/Jugend/)
    expect(kopf('2007')).toMatch(/Jugend/)
    expect(kopf('2006')).toMatch(/20–40/)
    expect(kopf('1986')).toMatch(/20–40/)
    expect(kopf('1985')).toBe('')
    expect(kopf('2012')).toBe('')
  })

  it('gleiche Regeln wie bisher: nur 6/9/12 Monate, nur mit Geburtsjahr, nur Frauen; VKB-Normdaten der Frauen bleiben', () => {
    expect(normdatenFuer('cmj', frau('2001'), DATUM, 3)?.keine).toMatch(/6, 9 und 12 Monate/)
    expect(normdatenFuer('cmj', frau(''), DATUM, 9)?.keine).toMatch(/Geburtsjahr/)
    expect(normdatenFuer('cmj', mann25, DATUM, 9)!.kopf).toMatch(/^Typisch nach VKB-OP/)
    expect(normdatenFuer('single_hop', frau('2009'), DATUM, 6)!.kopf).toBe('Typisch nach VKB-OP (6 Mo, weiblich 16–20)')
  })
})

describe('Anzeige je Test', () => {
  it('passende Gruppe: Werte mit Bereich', () => {
    const n = normdatenFuer('cmj', mann25, '2026-10-26', 6)!
    expect(n.kopf).toBe('Typisch nach VKB-OP (6 Mo, männlich 20–30)')
    expect(n.zeilen).toEqual(['Sprunghöhe: 29,7 cm (±1 SD 24,6–34,8)'])
  })

  it('SL-Drop-Jump: Hinweis auf die 15-cm-Box nur, wenn mit anderer Boxhöhe gemessen', () => {
    const n = normdatenFuer('sl_dj', mann25, '2026-10-26', 9, 30)!
    expect(n.zeilen).toContain('Sprunghöhe betroffen: 9,2 cm')
    expect(n.hinweis).toContain('15-cm-Box')
    expect(normdatenFuer('sl_dj', mann25, '2026-10-26', 9, 15)!.hinweis).toBeUndefined()
  })

  it('keine genaue Gruppe → nichts Falsches, sondern ein Grund', () => {
    expect(normdatenFuer('single_hop', mann25, '2026-10-26', 6)?.keine).toMatch(/keine Werte zu diesem Test/)
    expect(normdatenFuer('cmj', { geschlecht: '', geburtsjahr: '2001' }, '2026-10-26', 6)?.keine).toMatch(/Geschlecht/)
    expect(normdatenFuer('cmj', { geschlecht: 'maennlich', geburtsjahr: '' }, '2026-10-26', 6)?.keine).toMatch(/Geburtsjahr/)
    expect(normdatenFuer('cmj', mann25, '2026-10-26', 3)?.keine).toMatch(/6, 9 und 12 Monate/)
  })

  it('Tests ohne Normdaten zeigen gar nichts', () => {
    expect(normdatenFuer('hhd_knie_ext', mann25, '2026-10-26', 6)).toBeNull()
  })

  it('CMJ 12 Mo, m 20–30: VKB-Gruppe und Vergleichsgruppe ohne Verletzung (Report S. 37)', () => {
    expect(normdatenFuer('cmj', mann25, '2026-10-26', 12)?.zeilen).toEqual([
      'Sprunghöhe: 30,7 cm (±1 SD 26,1–35,3)',
      'Vergleich ohne Verletzung – Sprunghöhe: 34,5 cm (±1 SD 30,5–38,5)',
    ])
  })

  it('CMJ 9 Mo, m 20–30: mit Bereich (Report S. 26)', () => {
    expect(normdatenFuer('cmj', mann25, '2026-10-26', 9)?.zeilen[0]).toBe('Sprunghöhe: 29,7 cm (±1 SD 24,3–35,1)')
  })
})
