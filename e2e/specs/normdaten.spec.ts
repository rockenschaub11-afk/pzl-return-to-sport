// Normdaten Frauen: Vergleich Profi-Fußballerinnen (VALD Women's Super League Report) in Testkarte und Arztbericht.

import type { Locator } from '@playwright/test'
import { expect, test } from '../fixtures/app'
import { TestungSeite } from '../seiten/testung'

test('Frau, 12 Monate nach OP: Profi-Vergleich in Testkarte und Arztbericht, nie als „typisch nach VKB-OP“', async ({ app, page }) => {
  await app.oeffne('/patienten/neu')
  await page.getByPlaceholder('MH-1998').fill('E2E-FRAU')
  await page.getByRole('group', { name: 'Betroffene Seite' }).getByRole('button', { name: 'Links' }).click()
  await page.getByRole('group', { name: 'Niveau' }).getByRole('button', { name: 'Wettkampf' }).click()
  await page.getByLabel('OP-Datum').fill('2025-06-01')
  await page.getByRole('group', { name: 'Geschlecht' }).getByRole('button', { name: 'weiblich' }).click()
  await page.getByLabel('Geburtsjahr', { exact: true }).fill('2001')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await app.kuerzelSeite('E2E-FRAU')
  await page.getByRole('button', { name: 'Neue Testung' }).click()
  await expect(page).toHaveURL(/#\/testung\/[\w-]+$/)
  const testung = new TestungSeite(page, 'links')

  const karte = await testung.oeffne('sl_dj')
  // je Seite das erste Feld: Sprunghöhe Versuch 1
  await karte.getByLabel(/^Gesund \(rechts\)/).first().fill('16')
  await karte.getByLabel(/^Betroffen \(links\)/).first().fill('15')
  await karte.getByText('Normdaten (Vergleich Profi-Fußballerinnen)').click()
  await expect(karte.locator('.normdaten')).toContainText('Sprunghöhe je Bein: Median 17 cm (mittlere 50 %: 14,8–18,8)')
  await expect(karte.locator('.normdaten')).toContainText('kein Zielwert')
  await expect(karte.locator('.normdaten')).not.toContainText('Typisch nach VKB-OP')
  await testung.versuche('hhd_knie_ext', 'gesund', ['50'])
  await testung.versuche('hhd_knie_ext', 'betroffen', ['47'])
  const knie = testung.karte('hhd_knie_ext')
  await knie.getByText('Normdaten (Vergleich Profi-Fußballerinnen)').click()
  await expect(knie.locator('.normdaten')).toContainText('Median 479 N = 48,8 kg')
  await testung.gespeichert()

  await app.oeffne(`/berichte/${testung.id}/arzt`)
  const zeile = page.getByRole('article', { name: 'Arztbericht' }).locator('.bericht-normdaten')
  await expect(zeile).toHaveCount(2)
  await expect(zeile.filter({ hasText: 'Median 479 N' })).toContainText('Vergleich Profi-Fußballerinnen, 20–40 Jahre')
  await expect(zeile.filter({ hasText: 'Median 17 cm' })).toContainText('kein Zielwert')

  // Frauen-Regel: die lange Marke bleibt innerhalb der Tabelle (Bildschirm und Druck)
  const tabelle = page.locator('.bericht-ergebnis')
  const marke = tabelle.locator('.bericht-chip', { hasText: 'Frauen-Regel' }).first()
  for (const media of ['screen', 'print'] as const) {
    await page.emulateMedia({ media })
    await expect(marke).toBeVisible()
    const rechts = async (l: Locator) => l.evaluate((el) => el.getBoundingClientRect().right)
    expect(await rechts(marke), media).toBeLessThanOrEqual(await rechts(tabelle))
  }
})
