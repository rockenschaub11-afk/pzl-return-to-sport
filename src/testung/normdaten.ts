// Normdaten als graue Zusatzinfo (docs/ENTSCHEIDUNGEN.md 9, F24; Etappe-7-Frage 7):
// nur bei genau passender Gruppe (Geschlecht + Altersband) und nahem Zeitpunkt – lieber nichts als etwas Falsches.

import normDatei from '../../config/normdaten.json'
import { nZuKg } from '../rechnen/einheiten'
import type { Patient } from '../patienten/stammdaten'

interface NormWert {
  test: string
  name: string
  seite?: 'betroffen' | 'gesund'
  /** Vergleichsgruppe ohne Verletzung („Uninjured“) */
  vergleich?: boolean
  mittel: number
  von?: number
  bis?: number
  einheit: string
}

interface NormGruppe {
  monate: number
  geschlecht: 'weiblich' | 'maennlich'
  alter: string
  werte: NormWert[]
}

/** Vergleichsgruppe ohne Bezug zur VKB-OP (Women's Super League): Median und mittlere 50 % statt Mittelwert ± SD */
interface VergleichsGruppe {
  id: string
  name: string
  quelle: string
  geschlecht: 'weiblich' | 'maennlich'
  /** Alter in Jahren, beide Grenzen eingeschlossen */
  von: number
  bis: number
  werte: { test: string; name: string; median: number; p25: number; p75: number; einheit: string }[]
}

interface NormKatalog {
  quelle: string
  toleranzMonate: number
  altersbaender: { id: string; name: string; von: number; bis: number }[]
  gruppen: NormGruppe[]
  vergleichsgruppen: VergleichsGruppe[]
  vergleichHinweise: Record<string, string>
  hinweise: Record<string, string>
}

export const NORMDATEN = normDatei as unknown as NormKatalog

export interface NormAnzeige {
  /** Überschrift der zugeklappten Zeile in der Testkarte */
  titel: string
  /** z. B. „Typisch nach VKB-OP (6 Mo, männlich 20–30)“ – leer, wenn keine passende Gruppe */
  kopf: string
  zeilen: string[]
  hinweis?: string
  /** Grund, warum nichts angezeigt wird */
  keine?: string
}

const zahl = (v: number) => v.toLocaleString('de-AT', { maximumFractionDigits: 2 })

function zeile(w: NormWert): string {
  const einheit = w.einheit === '%' ? ' %' : w.einheit ? ` ${w.einheit}` : ''
  const seite = w.seite ? ` ${w.seite}` : ''
  const bereich = w.von !== undefined && w.bis !== undefined ? ` (±1 SD ${zahl(w.von)}–${zahl(w.bis)})` : ''
  const wer = w.vergleich ? 'Vergleich ohne Verletzung – ' : ''
  return `${wer}${w.name}${seite}: ${zahl(w.mittel)}${einheit}${bereich}`
}

/** Alter am Tag der Testung (nur über das Geburtsjahr – ungefähr). */
function alterAm(geburtsjahr: string, testDatum: string): number | null {
  const jahr = Number(geburtsjahr)
  if (!geburtsjahr || !Number.isInteger(jahr) || !testDatum) return null
  return Number(testDatum.slice(0, 4)) - jahr
}

/** Altersband am Tag der Testung. */
export function altersband(geburtsjahr: string, testDatum: string): string | null {
  const alter = alterAm(geburtsjahr, testDatum)
  if (alter === null) return null
  return NORMDATEN.altersbaender.find((b) => alter >= b.von && alter <= b.bis)?.id ?? null
}

/** Nächster Normzeitpunkt (6 / 9 / 12 Monate) innerhalb der Toleranz. */
export function normzeitpunkt(monate: number | null): number | null {
  if (monate === null) return null
  const zeitpunkte = [...new Set(NORMDATEN.gruppen.map((g) => g.monate))]
  const naechster = zeitpunkte.reduce((a, b) => (Math.abs(b - monate) < Math.abs(a - monate) ? b : a))
  return Math.abs(naechster - monate) <= NORMDATEN.toleranzMonate ? naechster : null
}

const TITEL_VKB = 'Normdaten (typisch nach VKB-OP)'
const TITEL_VERGLEICH = 'Normdaten (Vergleich Profi-Fußballerinnen)'

function vergleichZeile(w: VergleichsGruppe['werte'][number]): string {
  const einheit = w.einheit ? ` ${w.einheit}` : ''
  // DynaMo und Meloq zeigen kg – darum der Median auch in kg
  const kg = w.einheit === 'N' ? ` = ${nZuKg(w.median).toLocaleString('de-AT', { maximumFractionDigits: 1 })} kg` : ''
  return `${w.name}: Median ${zahl(w.median)}${einheit}${kg} (mittlere 50 %: ${zahl(w.p25)}–${zahl(w.p75)}${kg ? einheit : ''})`
}

/** Profi-Vergleichsgruppe für diesen Test – gleiche Zeitpunkte wie die VKB-Normdaten, eigenes Altersband aus dem Report. */
function vergleichFuer(testId: string, patient: Pick<Patient, 'geschlecht' | 'geburtsjahr'>, testDatum: string, monate: number | null): NormAnzeige | null {
  const alter = alterAm(patient.geburtsjahr, testDatum)
  if (alter === null || normzeitpunkt(monate) === null) return null
  const gruppe = NORMDATEN.vergleichsgruppen.find((g) => g.geschlecht === patient.geschlecht && alter >= g.von && alter <= g.bis)
  const werte = gruppe?.werte.filter((w) => w.test === testId) ?? []
  if (!gruppe || werte.length === 0) return null
  return {
    titel: TITEL_VERGLEICH,
    kopf: `Vergleich ${gruppe.name} (${gruppe.quelle})`,
    zeilen: werte.map(vergleichZeile),
    hinweis: [NORMDATEN.vergleichHinweise.alle, NORMDATEN.vergleichHinweise[testId]].filter(Boolean).join(' '),
  }
}

/** Boxhöhe des SL-Drop-Jumps im Normdaten-Report (VALD) */
const NORMDATEN_BOX_CM = 15

/** null = für diesen Test gibt es überhaupt keine Normdaten (dann zeigt die App nichts). */
export function normdatenFuer(
  testId: string,
  patient: Pick<Patient, 'geschlecht' | 'geburtsjahr'>,
  testDatum: string,
  monate: number | null,
  /** tatsächliche Boxhöhe (SL-Drop-Jump) – mit 15 cm wie im Report entfällt der Hinweis */
  boxCm: number | null = null,
): NormAnzeige | null {
  const mitVkb = NORMDATEN.gruppen.some((g) => g.werte.some((w) => w.test === testId))
  // z. B. HHD: Werte gibt es nur für Frauen (Profi-Vergleich) – sonst zeigt die App nichts
  if (!mitVkb && !NORMDATEN.vergleichsgruppen.some((g) => g.geschlecht === patient.geschlecht && g.werte.some((w) => w.test === testId))) return null
  const hinweis = testId === 'sl_dj' && boxCm === NORMDATEN_BOX_CM ? undefined : NORMDATEN.hinweise[testId]
  const keine = (grund: string): NormAnzeige => ({ titel: mitVkb ? TITEL_VKB : TITEL_VERGLEICH, kopf: '', zeilen: [], hinweis, keine: `Keine passenden Normdaten – ${grund}.` })

  if (patient.geschlecht !== 'weiblich' && patient.geschlecht !== 'maennlich') return keine('Geschlecht (w/m) in den Stammdaten fehlt')
  // Für diese Tests gibt es keine VKB-Normdaten von Frauen – dort steht die Vergleichsgruppe
  const vergleich = vergleichFuer(testId, patient, testDatum, monate)
  if (vergleich) return vergleich
  const band = altersband(patient.geburtsjahr, testDatum)
  if (!patient.geburtsjahr) return keine('Geburtsjahr in den Stammdaten fehlt')
  if (!mitVkb && normzeitpunkt(monate) !== null) return keine('Report nur für 15 bis 40 Jahre')
  if (mitVkb && !band) return keine('kein Altersband im Report (nur 16–20 und 20–30)')
  const zeitpunkt = normzeitpunkt(monate)
  if (zeitpunkt === null) return keine(mitVkb ? 'Report nur für 6, 9 und 12 Monate nach OP' : 'Vergleich nur rund um 6, 9 und 12 Monate nach OP')

  const gruppe = NORMDATEN.gruppen.find((g) => g.monate === zeitpunkt && g.geschlecht === patient.geschlecht && g.alter === band)
  const werte = gruppe?.werte.filter((w) => w.test === testId) ?? []
  if (werte.length === 0) return keine('der Report enthält für diese Gruppe keine Werte zu diesem Test')

  const bandName = NORMDATEN.altersbaender.find((b) => b.id === band)?.name
  return {
    titel: TITEL_VKB,
    kopf: `Typisch nach VKB-OP (${zeitpunkt} Mo, ${patient.geschlecht === 'weiblich' ? 'weiblich' : 'männlich'} ${bandName})`,
    zeilen: werte.map(zeile),
    hinweis,
  }
}
