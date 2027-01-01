import { Link } from '@tanstack/react-router';
import * as stylex from '@stylexjs/stylex';
import { useEffect, useMemo, useState } from 'react';
import type { Project, ProjectAsset } from '@/domain/project';
import type { ElementProps } from '@/domain/template';
import { ensureFontsReady, loadFontBytes } from '@/export/fonts';
import {
  SHEET_SIZES,
  exportPageSizeMm,
  exportWarnings,
  impositionLayout,
  pngPixelSize,
  type AssetDimensions,
} from '@/export/geometry';
import {
  generateImpositionPdf,
  generateInvitationPdf,
  type ExportPageData,
} from '@/export/pdf';
import { renderPageCanvas, renderPagePngBlob } from '@/export/png';
import { PagePreview } from '@/features/templates/PagePreview';
import { db } from '@/storage/db';
import { getProjectDesign, type ProjectDesign } from '@/storage/design';
import { getProjectAssets } from '@/storage/editor';
import { styles } from '@/styles/shared';
import { exportStyles } from '@/styles/export';

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function fileSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'undangan'
  );
}

function loadDimensions(src: string): Promise<AssetDimensions | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () =>
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

export function ExportPage({ projectId }: { projectId: string }) {
  const [mounted, setMounted] = useState(false);
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [design, setDesign] = useState<ProjectDesign | null>(null);
  const [assets, setAssets] = useState<ProjectAsset[]>([]);
  const [assetDimensions, setAssetDimensions] = useState<Map<string, AssetDimensions>>(
    new Map(),
  );
  const [previews, setPreviews] = useState<string[]>([]);
  const [sheetPreview, setSheetPreview] = useState<string>('');
  const [bleed, setBleed] = useState(false);
  const [cropMarks, setCropMarks] = useState(false);
  const [selected, setSelected] = useState<number[] | null>(null);
  const [sheetId, setSheetId] = useState('a3');
  const [copies, setCopies] = useState<number | null>(null);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    void (async () => {
      const found = (await db.projects.get(projectId)) ?? null;
      if (cancelled) return;
      setProject(found);
      if (!found) return;
      const projectDesign = await getProjectDesign(db, projectId);
      const projectAssets = await getProjectAssets(db, projectId);
      if (cancelled) return;
      setDesign(projectDesign);
      setAssets(projectAssets);
      const dimensions = new Map<string, AssetDimensions>();
      for (const asset of projectAssets) {
        const size = await loadDimensions(asset.dataUrl);
        if (size) dimensions.set(asset.id, size);
      }
      if (!cancelled) setAssetDimensions(dimensions);
    })();
    return () => {
      cancelled = true;
    };
  }, [mounted, projectId]);

  const paper = project?.paper;
  const pagesData: ExportPageData[] = useMemo(() => {
    if (!design) return [];
    return design.pages.map((page) => ({
      name: page.name,
      backgroundColor: page.backgroundColor ?? '#ffffff',
      elements: design.elementsByPage.get(page.id) ?? [],
    }));
  }, [design]);
  const assetsById = useMemo(
    () => new Map(assets.map((asset) => [asset.id, asset.dataUrl])),
    [assets],
  );
  const selectedIndexes = useMemo(() => {
    if (selected === null) return pagesData.map((_, index) => index);
    return selected.filter((index) => index < pagesData.length);
  }, [selected, pagesData]);

  // Gambar pratinjau tiap halaman dari render elemen yang sama.
  useEffect(() => {
    if (!paper || pagesData.length === 0) return;
    let cancelled = false;
    void (async () => {
      const images: string[] = [];
      for (const pageData of pagesData) {
        const canvas = await renderPageCanvas(
          pageData,
          paper.widthMm,
          paper.heightMm,
          assetsById,
          360,
        );
        images.push(canvas.toDataURL('image/png'));
      }
      if (!cancelled) setPreviews(images);
    })().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [paper, pagesData, assetsById]);

  const sheet = SHEET_SIZES.find((item) => item.id === sheetId) ?? SHEET_SIZES[2]!;
  const layout = useMemo(
    () =>
      paper
        ? impositionLayout(paper.widthMm, paper.heightMm, sheet, copies ?? undefined)
        : null,
    [paper, sheet, copies],
  );
  const effectiveCopies = layout ? layout.positions.length : 0;

  // Pratinjau lembar susun hemat kertas (halaman pertama sebagai contoh).
  useEffect(() => {
    if (!paper || !layout || previews.length === 0) return;
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      const scale = 520 / sheet.widthMm;
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(sheet.widthMm * scale);
      canvas.height = Math.round(sheet.heightMm * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (const position of layout.positions) {
        ctx.save();
        if (layout.rotated) {
          ctx.translate((position.xMm + layout.copyWidthMm) * scale, position.yMm * scale);
          ctx.rotate(Math.PI / 2);
          ctx.drawImage(image, 0, 0, paper.widthMm * scale, paper.heightMm * scale);
        } else {
          ctx.drawImage(
            image,
            position.xMm * scale,
            position.yMm * scale,
            layout.copyWidthMm * scale,
            layout.copyHeightMm * scale,
          );
        }
        ctx.restore();
        ctx.strokeStyle = '#8a7a6a';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1;
        ctx.strokeRect(
          position.xMm * scale,
          position.yMm * scale,
          layout.copyWidthMm * scale,
          layout.copyHeightMm * scale,
        );
        ctx.setLineDash([]);
      }
      setSheetPreview(canvas.toDataURL('image/png'));
    };
    image.src = previews[0]!;
    return () => {
      cancelled = true;
    };
  }, [paper, layout, previews, sheet]);

  const warnings = useMemo(
    () =>
      paper
        ? exportWarnings(pagesData, paper.widthMm, paper.heightMm, assetDimensions)
        : [],
    [paper, pagesData, assetDimensions],
  );
  const pdfSize = paper
    ? exportPageSizeMm(paper.widthMm, paper.heightMm, { bleed, cropMarks })
    : null;
  const pngSize = paper ? pngPixelSize(paper.widthMm, paper.heightMm, 300) : null;

  async function runBusy(label: string, action: () => Promise<void>) {
    setBusy(label);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ekspor gagal. Coba lagi.');
    } finally {
      setBusy('');
    }
  }

  function handleDownloadPdf() {
    if (!project || !paper) return;
    void runBusy('pdf', async () => {
      await ensureFontsReady();
      const fontBytes = await loadFontBytes();
      const bytes = await generateInvitationPdf(pagesData, {
        paperWidthMm: paper.widthMm,
        paperHeightMm: paper.heightMm,
        bleed,
        cropMarks,
        pageIndexes: selectedIndexes,
        fontBytes,
        assetsById,
      });
      downloadBlob(
        new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
        `${fileSlug(project.name)}.pdf`,
      );
      setMessage('PDF undangan sudah diunduh. Periksa ukurannya di pembaca PDF sebelum dicetak banyak.');
    });
  }

  function handleDownloadPng(index: number) {
    if (!project || !paper) return;
    const pageData = pagesData[index];
    if (!pageData) return;
    void runBusy(`png-${index}`, async () => {
      const blob = await renderPagePngBlob(
        pageData,
        paper.widthMm,
        paper.heightMm,
        assetsById,
        300,
      );
      downloadBlob(blob, `${fileSlug(project.name)}-${fileSlug(pageData.name)}.png`);
      setMessage(`PNG halaman ${pageData.name} (300 DPI) sudah diunduh.`);
    });
  }

  function handleDownloadImposition() {
    if (!project || !paper || !layout) return;
    void runBusy('imposisi', async () => {
      await ensureFontsReady();
      const fontBytes = await loadFontBytes();
      const chosen = pagesData.filter((_, index) => selectedIndexes.includes(index));
      const bytes = await generateImpositionPdf(chosen, {
        paperWidthMm: paper.widthMm,
        paperHeightMm: paper.heightMm,
        sheet,
        copies: effectiveCopies,
        fontBytes,
        assetsById,
      });
      downloadBlob(
        new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
        `${fileSlug(project.name)}-susun-${sheet.id}.pdf`,
      );
      setMessage(
        `PDF susun hemat kertas ${sheet.label} sudah diunduh: ${effectiveCopies} undangan per lembar.`,
      );
    });
  }

  function handlePrint() {
    void runBusy('cetak', async () => {
      await ensureFontsReady();
      setMessage('Dialog cetak dibuka. Pastikan skala 100% dan "sesuaikan ke halaman" mati.');
      setTimeout(() => window.print(), 150);
    });
  }

  function togglePage(index: number, checked: boolean) {
    const base = selected ?? pagesData.map((_, i) => i);
    setSelected(
      checked ? [...base, index].sort((a, b) => a - b) : base.filter((i) => i !== index),
    );
  }

  return (
    <main {...stylex.props(styles.page)}>
      <p>
        <Link to="/proyek/$id" params={{ id: projectId }} {...stylex.props(styles.link)}>
          ← Kembali ke ringkasan proyek
        </Link>
      </p>
      {!mounted || project === undefined ? (
        <p>Memuat proyek…</p>
      ) : project === null || !paper ? (
        <div {...stylex.props(styles.emptyState)}>
          <p>
            <strong>Proyek tidak ditemukan.</strong>
          </p>
          <p>Proyek ini mungkin sudah dihapus, atau data browser ini berbeda.</p>
        </div>
      ) : (
        <>
          <div {...stylex.props(styles.appHeader)}>
            <h1 {...stylex.props(styles.appTitle)}>Ekspor Undangan</h1>
            <span {...stylex.props(styles.meta)}>
              {project.name} · {paper.label} ({paper.widthMm} × {paper.heightMm} mm)
            </span>
            <span {...stylex.props(styles.spacer)} />
            <Link
              to="/proyek/$id/editor"
              params={{ id: project.id }}
              {...stylex.props(styles.button, styles.buttonSmall)}
            >
              Editor Desain
            </Link>
          </div>
          <p {...stylex.props(styles.meta)}>
            Font undangan Playfair Display, Inter, dan pilihan script Google Fonts (Great Vibes, Allura, Alex Brush, Dancing Script, Pinyon Script, Parisienne) tersemat di PDF,
            jadi tampilannya sama di layar, PDF, dan hasil cetak.
          </p>
          {error ? <p {...stylex.props(styles.error)} role="alert">{error}</p> : null}
          {message ? <p {...stylex.props(styles.warning)} role="status">{message}</p> : null}

          {pagesData.length === 0 ? (
            <div {...stylex.props(styles.emptyState)}>
              <p><strong>Belum ada halaman desain.</strong></p>
              <p>Pilih template dan isi data acara dulu, baru ekspor dari sini.</p>
              <div {...stylex.props(styles.toolbar)}>
                <Link
                  to="/proyek/$id/template"
                  params={{ id: project.id }}
                  {...stylex.props(styles.button, styles.buttonPrimary)}
                >
                  Galeri Template
                </Link>
              </div>
            </div>
          ) : (
            <>
              <section {...stylex.props(exportStyles.section)}>
                <h2 {...stylex.props(exportStyles.sectionTitle)}>Pratinjau Halaman</h2>
                <p {...stylex.props(exportStyles.sectionText)}>
                  Gambar ini hasil render desain yang sama dengan yang akan diunduh.
                  Centang halaman yang mau diekspor.
                </p>
                <div {...stylex.props(exportStyles.previewRow)}>
                  {pagesData.map((pageData, index) => (
                    <figure key={pageData.name + index} {...stylex.props(exportStyles.previewFigure)}>
                      {previews[index] ? (
                        <img
                          src={previews[index]}
                          alt={`Pratinjau halaman ${pageData.name}`}
                          width={220}
                          {...stylex.props(exportStyles.previewImage)}
                        />
                      ) : (
                        <p {...stylex.props(styles.meta)}>Menyiapkan pratinjau…</p>
                      )}
                      <figcaption {...stylex.props(exportStyles.previewCaption)}>
                        <label {...stylex.props(exportStyles.checkRow)}>
                          <input
                            type="checkbox"
                            checked={selectedIndexes.includes(index)}
                            onChange={(event) => togglePage(index, event.target.checked)}
                          />
                          {pageData.name}
                        </label>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>

              <section {...stylex.props(exportStyles.section)}>
                <h2 {...stylex.props(exportStyles.sectionTitle)}>Peringatan Sebelum Cetak</h2>
                {warnings.length === 0 ? (
                  <p {...stylex.props(exportStyles.okText)}>
                    Tidak ada peringatan. Teks berada di dalam area aman dan foto cukup tajam.
                  </p>
                ) : (
                  <div {...stylex.props(styles.warning)}>
                    <ul {...stylex.props(exportStyles.warningList)}>
                      {warnings.map((warning, index) => (
                        <li key={index}>
                          <strong>{warning.pageName}:</strong> {warning.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              <section {...stylex.props(exportStyles.section)}>
                <h2 {...stylex.props(exportStyles.sectionTitle)}>PDF Siap Cetak</h2>
                <p {...stylex.props(exportStyles.sectionText)}>
                  Satu halaman PDF per halaman undangan, teks vektor dengan font
                  tersemat. Ukuran halaman PDF:{' '}
                  <strong>
                    {pdfSize ? `${pdfSize.widthMm} × ${pdfSize.heightMm} mm` : '-'}
                  </strong>
                  {bleed || cropMarks
                    ? ' (termasuk ruang bleed/tanda potong; ukuran potong undangan tetap ' +
                      `${paper.widthMm} × ${paper.heightMm} mm).`
                    : ' (persis ukuran kertas undangan).'}
                </p>
                <div {...stylex.props(exportStyles.checkList)}>
                  <label {...stylex.props(exportStyles.checkRow)}>
                    <input
                      type="checkbox"
                      checked={bleed}
                      onChange={(event) => setBleed(event.target.checked)}
                    />
                    Bleed 3 mm (latar diperluas 3 mm tiap sisi untuk percetakan)
                  </label>
                  <label {...stylex.props(exportStyles.checkRow)}>
                    <input
                      type="checkbox"
                      checked={cropMarks}
                      onChange={(event) => setCropMarks(event.target.checked)}
                    />
                    Tanda potong (crop mark) di sudut undangan
                  </label>
                </div>
                <div {...stylex.props(exportStyles.actions)}>
                  <button
                    type="button"
                    {...stylex.props(styles.button, styles.buttonPrimary)}
                    disabled={busy !== '' || selectedIndexes.length === 0}
                    onClick={handleDownloadPdf}
                  >
                    {busy === 'pdf' ? 'Membuat PDF…' : 'Unduh PDF Undangan'}
                  </button>
                  {selectedIndexes.length === 0 ? (
                    <span {...stylex.props(styles.meta)}>Centang minimal satu halaman dulu.</span>
                  ) : null}
                </div>
              </section>

              <section {...stylex.props(exportStyles.section)}>
                <h2 {...stylex.props(exportStyles.sectionTitle)}>PNG per Halaman (300 DPI)</h2>
                <p {...stylex.props(exportStyles.sectionText)}>
                  Untuk dibagikan lewat WhatsApp atau dicetak sebagai gambar. Ukuran
                  gambar {pngSize ? `${pngSize.width} × ${pngSize.height} piksel` : '-'}.
                </p>
                <div {...stylex.props(exportStyles.actions)}>
                  {pagesData.map((pageData, index) => (
                    <button
                      key={pageData.name + index}
                      type="button"
                      {...stylex.props(styles.button)}
                      disabled={busy !== ''}
                      onClick={() => handleDownloadPng(index)}
                    >
                      {busy === `png-${index}`
                        ? 'Membuat PNG…'
                        : `Unduh PNG ${pageData.name}`}
                    </button>
                  ))}
                </div>
              </section>

              <section {...stylex.props(exportStyles.section)}>
                <h2 {...stylex.props(exportStyles.sectionTitle)}>Cetak Langsung dari Browser</h2>
                <p {...stylex.props(exportStyles.sectionText)}>
                  Ukuran halaman cetak persis {paper.widthMm} × {paper.heightMm} mm.
                  Di dialog cetak, atur skala <strong>100%</strong> dan matikan
                  &ldquo;sesuaikan ke halaman&rdquo; (fit to page), margin pilih
                  &ldquo;Tidak ada&rdquo;. Hasilnya tergantung printer; untuk hasil
                  paling pasti pakai PDF.
                </p>
                <div {...stylex.props(exportStyles.actions)}>
                  <button
                    type="button"
                    {...stylex.props(styles.button)}
                    disabled={busy !== '' || selectedIndexes.length === 0}
                    onClick={handlePrint}
                  >
                    Cetak Langsung
                  </button>
                </div>
              </section>

              <section {...stylex.props(exportStyles.section)}>
                <h2 {...stylex.props(exportStyles.sectionTitle)}>Susun Hemat Kertas</h2>
                <p {...stylex.props(exportStyles.sectionText)}>
                  Beberapa undangan dalam satu lembar besar dengan garis potong.
                  Tiap lembar berisi salinan halaman yang sama; halaman desain
                  berikutnya menjadi lembar berikutnya.
                  {layout
                    ? ` Undangan ${paper.widthMm} × ${paper.heightMm} mm muat ` +
                      `${layout.capacity} per lembar ${sheet.label}` +
                      (layout.rotated ? ' (undangan diputar 90 derajat).' : '.')
                    : ''}
                </p>
                <div {...stylex.props(exportStyles.optionGrid)}>
                  <div {...stylex.props(exportStyles.field)}>
                    <label htmlFor="sheet-size" {...stylex.props(exportStyles.fieldLabel)}>
                      Ukuran lembar
                    </label>
                    <select
                      id="sheet-size"
                      {...stylex.props(styles.input)}
                      value={sheetId}
                      onChange={(event) => {
                        setSheetId(event.target.value);
                        setCopies(null);
                      }}
                    >
                      {SHEET_SIZES.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div {...stylex.props(exportStyles.field)}>
                    <label htmlFor="sheet-copies" {...stylex.props(exportStyles.fieldLabel)}>
                      Jumlah undangan per lembar (maksimal {layout?.capacity ?? 0})
                    </label>
                    <input
                      id="sheet-copies"
                      type="number"
                      min={1}
                      max={layout?.capacity ?? 1}
                      {...stylex.props(styles.input)}
                      value={effectiveCopies}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        if (Number.isFinite(value) && value >= 1) setCopies(value);
                      }}
                    />
                  </div>
                </div>
                {sheetPreview ? (
                  <figure {...stylex.props(exportStyles.previewFigure)}>
                    <img
                      src={sheetPreview}
                      alt={`Pratinjau susunan ${effectiveCopies} undangan di lembar ${sheet.label}`}
                      width={420}
                      {...stylex.props(exportStyles.sheetPreview)}
                    />
                    <figcaption {...stylex.props(exportStyles.previewCaption)}>
                      Pratinjau lembar {sheet.label} — garis putus-putus adalah garis potong
                    </figcaption>
                  </figure>
                ) : null}
                <div {...stylex.props(exportStyles.actions)}>
                  <button
                    type="button"
                    {...stylex.props(styles.button, styles.buttonPrimary)}
                    disabled={busy !== '' || selectedIndexes.length === 0 || !layout || layout.capacity === 0}
                    onClick={handleDownloadImposition}
                  >
                    {busy === 'imposisi' ? 'Membuat PDF…' : 'Unduh PDF Susun Hemat Kertas'}
                  </button>
                  {layout && layout.capacity === 0 ? (
                    <span {...stylex.props(styles.meta)}>
                      Undangan tidak muat di lembar ini. Pilih lembar yang lebih besar.
                    </span>
                  ) : null}
                </div>
              </section>
            </>
          )}

          {/* Area cetak langsung: hanya tampil di kertas, ukuran persis mm. */}
          <style
            dangerouslySetInnerHTML={{
              __html: `@page { size: ${paper.widthMm}mm ${paper.heightMm}mm; margin: 0; }`,
            }}
          />
          <div className="export-print-root" aria-hidden="true">
            {pagesData
              .filter((_, index) => selectedIndexes.includes(index))
              .map((pageData, index) => (
                <div
                  key={pageData.name + index}
                  className="export-print-sheet"
                  style={{ width: `${paper.widthMm}mm`, height: `${paper.heightMm}mm` }}
                >
                  <PagePreview
                    paperWidthMm={paper.widthMm}
                    paperHeightMm={paper.heightMm}
                    backgroundColor={pageData.backgroundColor}
                    elements={pageData.elements.map((element) => ({
                      ...element,
                      props: element.props as ElementProps,
                    }))}
                    assetsById={assetsById}
                    widthPx={(paper.widthMm * 96) / 25.4}
                  />
                </div>
              ))}
          </div>
        </>
      )}
    </main>
  );
}
