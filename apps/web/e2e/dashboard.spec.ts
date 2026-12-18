import { expect, test, type Page } from '@playwright/test'

const consoleErrors: string[] = []

async function openDashboard(page: Page) {
  consoleErrors.length = 0
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(`pageerror: ${error.message}`))
  await page.goto('/', { waitUntil: 'networkidle' })
  await expect(page.getByRole('heading', { name: /Dashboard Peta Risiko Stunting Jawa Barat/i })).toBeVisible()
  await page.waitForTimeout(1800)
}

test('compact dashboard renders identity, KPI, 8 chart canvases, and narrative insights', async ({ page }) => {
  await openDashboard(page)
  await expect(page.getByText('Mata Kuliah Visualisasi Data · Kelompok 4')).toBeVisible()
  await expect(page.getByText('Yogi Fadli · Sujila Fadhli · Fadil Yoga · Gifa Giyala · Lila Jidala')).toBeVisible()
  await expect(page.getByText('Dosen Pengampu: Irfan Fadil')).toBeVisible()

  // Empat KPI final
  await expect(page.getByText('Median prevalensi stunting').first()).toBeVisible()
  await expect(page.getByText('3,58%', { exact: true }).first()).toBeVisible()
  await expect(page.getByText('152.048', { exact: false }).first()).toBeVisible()
  await expect(page.getByText('Daerah prioritas').first()).toBeVisible()
  await expect(page.getByText('Rasio posyandu aktif').first()).toBeVisible()
  await expect(page.getByText('100,00%', { exact: false }).first()).toBeVisible()

  // 8 chart = 8 canvas (peta, ranking, kuadran, tren, scatter, perubahan, heatmap, korelasi)
  await expect(page.locator('canvas')).toHaveCount(8)

  // Insight naratif tampil di setiap chart
  const insights = page.locator('.insight-strip')
  await expect(insights).toHaveCount(8)
  await expect(insights.filter({ hasText: 'Kota Tasikmalaya mencatat prevalensi tertinggi' })).toHaveCount(1)
  await expect(insights.filter({ hasText: 'Sepanjang 2019–2024, 6 daerah naik' })).toHaveCount(1)
  await expect(insights.filter({ hasText: 'Kuadran kanan-atas memuat 10 daerah' })).toHaveCount(1)
  await expect(insights.filter({ hasText: 'BBLR berasosiasi positif lemah' })).toHaveCount(1)
  await expect(insights.filter({ hasText: '3 daerah di atas 10%' })).toHaveCount(1)

  expect(consoleErrors).toEqual([])
})

test('map mode switch and year filter update narrative insight', async ({ page }) => {
  await openDashboard(page)
  await page.getByRole('button', { name: /Jenis data pada peta: Prevalensi/i }).click()
  await page.getByRole('option', { name: 'Prioritas' }).click()
  await expect(page.locator('.insight-strip').filter({ hasText: '10 dari 27 kab/kota berada di kuadran prioritas' })).toHaveCount(1)
  await expect(page.locator('.insight-strip').filter({ hasText: '21.806' }).first()).toBeVisible()

  // ganti tahun ke 2023: KPI & narasi ikut berubah
  await page.getByRole('button', { name: /^Tahun: 2024$/i }).click()
  await page.getByRole('option', { name: '2023', exact: true }).click()
  await page.waitForTimeout(500)
  await expect(page.getByText('3,40%', { exact: true }).first()).toBeVisible()
  await expect(page.locator('.insight-strip').filter({ hasText: '3,40%' }).first()).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('report view exposes sections, quality 2025, methodology, and region drawer', async ({ page }) => {
  await openDashboard(page)
  await page.getByRole('button', { name: /Laporan lengkap/i }).click()
  await expect(page.getByRole('heading', { name: /Peta Risiko Stunting Jawa Barat/i })).toBeVisible()
  for (const id of ['ringkasan', 'prioritas', 'tren', 'determinan', 'kualitas', 'metodologi']) {
    await expect(page.locator(`#${id}`)).toBeAttached()
  }
  await expect(page.locator('canvas')).toHaveCount(9)

  // Panel 2025 dan tabelnya
  await page.locator('#kualitas').scrollIntoViewIfNeeded()
  const kualitas = page.locator('#kualitas')
  await expect(kualitas.getByRole('heading', { name: 'Tahun 2025: belum dapat dibandingkan' })).toBeVisible()
  await expect(kualitas.getByText('27/27 daerah bernilai 100 pada 2025').first()).toBeVisible()
  await expect(kualitas.getByText(/Prevalensi 2025 belum tersedia\. Sanitasi tercatat/).first()).toBeVisible()

  // Buka metodologi (accordion) dan pastikan flags tampil
  await page.locator('#metodologi').scrollIntoViewIfNeeded()
  await page.getByText('3. Pembersihan data dan flag').click()
  await expect(page.locator('#metodologi').getByText('Empat nilai balita kurang gizi BB/U 2024').first()).toBeVisible()

  // Klik baris tabel -> drawer wilayah
  await page.locator('#metodologi table tbody tr').filter({ hasText: 'Kota Tasikmalaya' }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'Kota Tasikmalaya' })).toBeVisible()
  await expect(dialog.getByText('Faktor yang paling lemah')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  expect(consoleErrors).toEqual([])
})

test('filter wilayah & tipe memperbarui chart dan insight', async ({ page }) => {
  await openDashboard(page)
  await page.getByRole('button', { name: 'Tipe wilayah: Semua tipe' }).click()
  await page.getByRole('option', { name: 'Kota', exact: true }).click()
  await page.waitForTimeout(500)
  await expect(page.locator('.insight-strip').filter({ hasText: '9 daerah' }).first()).toBeVisible()
  // reset mengembalikan 27 wilayah
  await page.getByTitle('Reset filter').click()
  await page.waitForTimeout(400)
  await expect(page.locator('.insight-strip').filter({ hasText: '27' }).first()).toBeVisible()
  expect(consoleErrors).toEqual([])
})

test('mobile layout has no horizontal overflow and filter panel works', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openDashboard(page)
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
  await page.getByRole('button', { name: /^Filter$/ }).click()
  await expect(page.getByRole('button', { name: 'Tahun: 2024' })).toBeVisible()
  await page.getByRole('button', { name: 'Tahun: 2024' }).click()
  await page.getByRole('option', { name: '2023', exact: true }).click()
  await page.waitForTimeout(500)
  await expect(page.locator('.insight-strip').filter({ hasText: '3,40%' }).first()).toBeVisible()
  expect(consoleErrors).toEqual([])
})
