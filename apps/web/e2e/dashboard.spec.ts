import { expect, test, type Page, type Locator } from "@playwright/test";

const consoleErrors: string[] = [];

async function openDashboard(page: Page) {
  consoleErrors.length = 0;
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) =>
    consoleErrors.push(`pageerror: ${error.message}`),
  );
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("heading", {
      name: /Dashboard Peta Risiko Stunting Jawa Barat/i,
    }),
  ).toBeVisible();
  await page.waitForTimeout(1800);
}

/** Cari batang biru ke-(targetYear-2015) pada canvas combo chart lalu klik tengahnya. */
async function clickBlueBar(canvas: Locator, targetYear: number) {
  await canvas.scrollIntoViewIfNeeded();
  await canvas.page().waitForTimeout(300);
  const target = await canvas.evaluate((element, yearIndex) => {
    const c = element as HTMLCanvasElement;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const w = c.width;
    const h = c.height;
    const img = ctx.getImageData(0, 0, w, h).data;
    const columns = new Array<number>(w).fill(0);
    for (let y = 30; y < h - 18; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        const r = img[i];
        const g = img[i + 1];
        const b = img[i + 2];
        const a = img[i + 3];
        // biru batang (tahun terpilih lebih pekat), bukan garis teal
        if (a > 50 && b > 120 && b > r + 35 && b > g + 15) columns[x] += 1;
      }
    }
    const rawClusters: Array<{ start: number; end: number }> = [];
    let start = -1;
    for (let x = 0; x < w; x += 1) {
      const on = columns[x] > 2;
      if (on && start < 0) start = x;
      if (!on && start >= 0) {
        if (x - start >= 1) rawClusters.push({ start, end: x - 1 });
        start = -1;
      }
    }
    if (start >= 0) rawClusters.push({ start, end: w - 1 });
    // Gabungkan potongan kolom yang terpisah tipis oleh garis tren/marker di atas batang.
    const clusters: Array<{ start: number; end: number }> = [];
    for (const cluster of rawClusters) {
      const last = clusters[clusters.length - 1];
      if (last && cluster.start - last.end <= 7) last.end = cluster.end;
      else clusters.push({ ...cluster });
    }
    const cluster = clusters[yearIndex];
    if (!cluster) return null;
    const cx = Math.round((cluster.start + cluster.end) / 2);
    let top = h;
    let bottom = 0;
    for (let y = 0; y < h; y += 1) {
      const i = (y * w + cx) * 4;
      const r = img[i];
      const g = img[i + 1];
      const b = img[i + 2];
      const a = img[i + 3];
      if (a > 50 && b > 120 && b > r + 35 && b > g + 15) {
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    const rect = c.getBoundingClientRect();
    const scaleX = rect.width / w;
    const scaleY = rect.height / h;
    return {
      x: rect.left + cx * scaleX,
      y: rect.top + ((top + bottom) / 2) * scaleY,
      clusters: clusters.length,
    };
  }, targetYear - 2015);
  expect(target, `klik batang tahun ${targetYear}`).not.toBeNull();
  await canvas.page().mouse.click(target!.x, target!.y);
}

test("compact dashboard renders identity, KPI final, 8 chart canvases, glossary, and narrative insights", async ({
  page,
}) => {
  await openDashboard(page);
  await expect(page.getByText("Mata Kuliah Visualisasi Data")).toBeVisible();
  await expect(
    page.getByText(
      "Kelompok 4: Yogi Fadli Sujila · Risna Febriana · Aulia Hassanah · Azfa Mahardika · M. Rafi Rendhani",
    ),
  ).toBeVisible();
  await expect(
    page.getByText("Dosen Pengampu: Irfan Fadil S.Kom., M.Kom."),
  ).toBeVisible();

  // Empat KPI final
  await expect(
    page.getByText("Median prevalensi stunting").first(),
  ).toBeVisible();
  await expect(page.getByText("3,58%", { exact: true }).first()).toBeVisible();
  await expect(
    page.getByText("152.048", { exact: false }).first(),
  ).toBeVisible();
  await expect(page.getByText("Daerah prioritas").first()).toBeVisible();
  await expect(page.getByText("Jumlah posyandu aktif").first()).toBeVisible();
  await expect(
    page.getByText("52.226", { exact: false }).first(),
  ).toBeVisible();
  await expect(page.getByText("2.974 unit").first()).toBeVisible();
  await expect(
    page.getByText(/Tahun 2023: 49\.252 unit/).first(),
  ).toBeVisible();

  // Glossary terlihat
  await expect(
    page.getByText(/BBLR = Berat Badan Lahir Rendah/).first(),
  ).toBeVisible();
  await expect(
    page.getByText(/IMD = Inisiasi Menyusu Dini/).first(),
  ).toBeVisible();
  await expect(
    page.getByText(/BB\/U = Berat Badan menurut Umur/).first(),
  ).toBeVisible();

  // 8 chart = 8 canvas (peta, ranking, kuadran, tren, scatter, perubahan, heatmap, korelasi)
  await expect(page.locator("canvas")).toHaveCount(8);

  // Default "Jumlah Balita" pada chart yang relevan
  await expect(
    page.getByRole("button", { name: /Jenis data pada peta: Jumlah Balita/i }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Perkembangan jumlah balita stunting" }),
  ).toBeVisible();
  await expect(page.getByText("Peringkat jumlah balita").first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Jumlah Balita", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");

  // Kuadran prioritas: tanpa chip label kuadran; warna mengikuti kuadran (legenda 4 kategori)
  const quadrantCard = page
    .locator(".card")
    .filter({
      has: page.getByRole("heading", { name: "Prioritas penanganan" }),
    })
    .first();
  for (const label of [
    "Prioritas",
    "Prevalensi tinggi",
    "Beban tinggi",
    "Lebih rendah",
  ]) {
    await expect(quadrantCard.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(
    quadrantCard.getByText("Kabupaten", { exact: true }),
  ).toHaveCount(0);
  await expect(quadrantCard.getByText("Kota", { exact: true })).toHaveCount(0);
  const quadrantChips = await quadrantCard.evaluate((element) => {
    const banned = [
      "Prevalensi tinggi beban tinggi",
      "Prevalensi tinggi beban rendah",
      "Prevalensi rendah beban rendah",
    ];
    return Array.from(element.querySelectorAll("span, div"))
      .map((node) => (node.textContent ?? "").replace(/\s+/g, " ").trim())
      .filter((text) => banned.includes(text));
  });
  expect(quadrantChips).toEqual([]);

  // Insight naratif tampil di setiap chart (default mengikuti Jumlah Balita)
  const insights = page.locator(".insight-strip");
  await expect(insights).toHaveCount(8);
  await expect(
    insights.filter({ hasText: "Lima daerah dengan beban terbesar" }),
  ).toHaveCount(1);
  await expect(insights.filter({ hasText: "jauh di atas" })).toHaveCount(1);
  await expect(
    insights.filter({ hasText: "Total balita stunting 2024" }),
  ).toHaveCount(1);
  await expect(
    insights.filter({ hasText: "Sepanjang 2019–2024, 6 daerah naik" }),
  ).toHaveCount(1);
  await expect(
    insights.filter({ hasText: "Kuadran kanan-atas memuat 10 daerah" }),
  ).toHaveCount(1);
  await expect(
    insights.filter({ hasText: "BBLR berasosiasi positif lemah" }),
  ).toHaveCount(1);

  expect(consoleErrors).toEqual([]);
});

test("map mode switch and year filter update narrative insight", async ({
  page,
}) => {
  await openDashboard(page);
  // default Jumlah Balita → ganti ke Prioritas
  await page
    .getByRole("button", { name: /Jenis data pada peta: Jumlah Balita/i })
    .click();
  await page.getByRole("option", { name: "Prioritas" }).click();
  await expect(
    page
      .locator(".insight-strip")
      .filter({ hasText: "10 dari 27 kab/kota berada di kuadran prioritas" }),
  ).toHaveCount(1);
  await expect(
    page.locator(".insight-strip").filter({ hasText: "21.806" }).first(),
  ).toBeVisible();

  // ganti tahun ke 2023: KPI & narasi ikut berubah
  await page.getByRole("button", { name: /^Tahun: 2024$/i }).click();
  await page.getByRole("option", { name: "2023", exact: true }).click();
  await page.waitForTimeout(500);
  await expect(page.getByText("3,40%", { exact: true }).first()).toBeVisible();
  await expect(
    page
      .locator(".insight-strip")
      .filter({ hasText: "Total balita stunting 2023" })
      .first(),
  ).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("tab Jumlah Balita default menampilkan combo bar + garis, klik batang mengganti tahun, dan insight mengikuti scope", async ({
  page,
}) => {
  await openDashboard(page);
  const countTab = page.getByRole("button", {
    name: "Jumlah Balita",
    exact: true,
  });
  await expect(countTab).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("heading", { name: "Perkembangan jumlah balita stunting" }),
  ).toBeVisible();
  await page.waitForTimeout(700);
  const trendCard = page
    .locator(".card")
    .filter({
      has: page.getByRole("heading", {
        name: "Perkembangan jumlah balita stunting",
      }),
    })
    .first();
  const insight = trendCard.locator(".insight-strip").first();
  await expect(insight).toBeVisible();
  await expect(insight).toContainText("152.048");
  await expect(insight).toContainText("Sepanjang 2015–2024");
  await expect(insight).toContainText("336.139");
  await expect(insight).toContainText("2016");
  await expect(insight).toContainText("132.625");
  await expect(insight).toContainText("2023");
  await expect(insight).not.toContainText("2014");
  await expect(insight).not.toContainText("2025");
  await expect(insight).not.toContainText("terpisah");
  await expect(
    trendCard.getByText("Jumlah balita 2015–2024").first(),
  ).toBeVisible();
  await expect(trendCard.getByText("2014* (25 daerah valid)")).toHaveCount(0);
  await expect(trendCard.getByText("2025† (terpisah)")).toHaveCount(0);

  // klik batang biru tahun 2023 (indeks ke-8 dari 2015) → filter tahun global berubah
  const trendCanvas = page.locator("canvas").nth(3);
  await clickBlueBar(trendCanvas, 2023);
  await page.waitForTimeout(700);
  await expect(
    page.getByRole("button", { name: /^Tahun: 2023$/i }),
  ).toBeVisible();
  await expect(
    page
      .locator(".insight-strip")
      .filter({ hasText: "Total balita stunting 2023" })
      .first(),
  ).toBeVisible();
  await expect(page.getByText("3,40%", { exact: true }).first()).toBeVisible();
  // tab Persentase tetap dapat dipilih manual
  await page.getByRole("button", { name: "Persentase", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Perkembangan angka stunting" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Jumlah Balita", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Perkembangan jumlah balita stunting" }),
  ).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("report view exposes sections, quality 2025, methodology, and region drawer", async ({
  page,
}) => {
  await openDashboard(page);
  await page.getByRole("button", { name: /Baca metodologi & kualitas data/i }).click();
  await expect(
    page.getByRole("heading", { name: /Peta Risiko Stunting Jawa Barat/i }),
  ).toBeVisible();
  for (const id of [
    "ringkasan",
    "prioritas",
    "tren",
    "determinan",
    "kualitas",
    "metodologi",
  ]) {
    await expect(page.locator(`#${id}`)).toBeAttached();
  }
  await expect(page.locator("canvas")).toHaveCount(9);

  // Panel 2025 dan tabelnya
  await page.locator("#kualitas").scrollIntoViewIfNeeded();
  const kualitas = page.locator("#kualitas");
  await expect(
    kualitas.getByRole("heading", {
      name: "Tahun 2025: belum dapat dibandingkan",
    }),
  ).toBeVisible();
  await expect(
    kualitas.getByText("27/27 daerah bernilai 100 pada 2025").first(),
  ).toBeVisible();
  await expect(
    kualitas
      .getByText(/Prevalensi 2025 belum tersedia\. Sanitasi tercatat/)
      .first(),
  ).toBeVisible();

  // Buka metodologi (accordion) dan pastikan flags + glossary tampil
  await page.locator("#metodologi").scrollIntoViewIfNeeded();
  await page.getByText("2. Definisi, formula, dan agregasi").click();
  await page.getByText("3. Pembersihan data dan flag").click();
  await expect(
    page
      .locator("#metodologi")
      .getByText("Empat nilai balita kurang gizi BB/U 2024")
      .first(),
  ).toBeVisible();
  await expect(
    page
      .locator("#metodologi")
      .getByText(/BBLR = Berat Badan Lahir Rendah/)
      .first(),
  ).toBeVisible();

  // Klik baris tabel -> drawer wilayah
  await page
    .locator("#metodologi table tbody tr")
    .filter({ hasText: "Kota Tasikmalaya" })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole("heading", { name: "Kota Tasikmalaya" }),
  ).toBeVisible();
  await expect(dialog.getByText("Faktor yang paling lemah")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect(consoleErrors).toEqual([]);
});

test("filter tipe wilayah & checkbox memperbarui semua KPI dan insight", async ({
  page,
}) => {
  await openDashboard(page);
  await page.getByRole("button", { name: "Tipe wilayah: Semua tipe" }).click();
  await page.getByRole("option", { name: "Kota", exact: true }).click();
  await page.waitForTimeout(600);

  // KPI mengikuti filter Kota (9 wilayah)
  await expect(
    page.getByText("Median 9 kab/kota terfilter · tidak terbobot").first(),
  ).toBeVisible();
  await expect(page.getByText("5,85", { exact: false }).first()).toBeVisible();
  await expect(
    page.getByText("28.894", { exact: false }).first(),
  ).toBeVisible();
  await expect(page.getByText("7.836", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("223 unit").first()).toBeVisible();
  await expect(
    page.getByText("2 dari 9", { exact: false }).first(),
  ).toBeVisible();
  await expect(
    page
      .locator(".insight-strip")
      .filter({ hasText: "9 wilayah terfilter" })
      .first(),
  ).toBeVisible();

  // reset → kembali 27 wilayah
  await page.getByTitle("Reset filter").click();
  await page.waitForTimeout(500);
  await expect(
    page.getByText("52.226", { exact: false }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("Median 27 kab/kota · tidak terbobot").first(),
  ).toBeVisible();

  // filter checkbox: lepas Kota Tasikmalaya (3278)
  await page.getByRole("button", { name: /Semua wilayah \(27\)/ }).click();
  await page
    .locator("button")
    .filter({ hasText: "Kota Tasikmalaya" })
    .filter({ hasText: "3278" })
    .click();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(600);
  await expect(
    page.getByText("Median 26 kab/kota terfilter · tidak terbobot").first(),
  ).toBeVisible();
  await expect(
    page.getByText("144.858", { exact: false }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("51.313", { exact: false }).first(),
  ).toBeVisible();

  await page.getByTitle("Reset filter").click();
  await page.waitForTimeout(400);
  await expect(
    page.getByText("152.048", { exact: false }).first(),
  ).toBeVisible();
  expect(consoleErrors).toEqual([]);
});

test("mobile layout has no horizontal overflow and filter panel works", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDashboard(page);
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: /^Filter$/ }).click();
  await expect(page.getByRole("button", { name: "Tahun: 2024" })).toBeVisible();
  await page.getByRole("button", { name: "Tahun: 2024" }).click();
  await page.getByRole("option", { name: "2023", exact: true }).click();
  await page.waitForTimeout(500);
  await expect(
    page
      .locator(".insight-strip")
      .filter({ hasText: "Total balita stunting 2023" })
      .first(),
  ).toBeVisible();
  await expect(page.getByText("3,40%", { exact: true }).first()).toBeVisible();
  expect(consoleErrors).toEqual([]);
});
