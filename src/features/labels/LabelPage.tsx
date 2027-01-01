import { Link } from '@tanstack/react-router';
import * as stylex from '@stylexjs/stylex';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LABEL_FONTS,
  LABEL_PRESETS,
  presetGeometry,
  validateGeometry,
  type LabelFrame,
  type LabelProjectSettings,
} from '@/domain/label';
import type { Guest, PrinterProfile } from '@/domain/project';
import {
  NO_CALIBRATION,
  labelPosition,
  labelsPerSheet,
  paginateLabels,
  type Calibration,
  type LabelSheet,
} from '@/label/geometry';
import { findDuplicateNames } from '@/label/importGuests';
import { canvasMeasure, layoutLabelText } from '@/label/layout';
import { db } from '@/storage/db';
import { listGuests, markGuestsPrinted } from '@/storage/guests';
import {
  deletePrinterProfile,
  getLabelSettings,
  listPrinterProfiles,
  saveLabelSettings,
  savePrinterProfile,
} from '@/storage/labels';
import { labelStyles } from '@/styles/labels';
import { styles } from '@/styles/shared';

type PrintSelection = 'all' | 'page' | 'unprinted';

function downloadBytes(bytes: Uint8Array, fileName: string) {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function LabelPage({ projectId }: { projectId: string }) {
  const [mounted, setMounted] = useState(false);
  const [settings, setSettings] = useState<LabelProjectSettings | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [selection, setSelection] = useState<PrintSelection>('all');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingPrintedIds, setPendingPrintedIds] = useState<string[]>([]);
  const [printJob, setPrintJob] = useState<
    | { kind: 'labels'; sheets: LabelSheet<Guest>[] }
    | { kind: 'calibration' }
    | null
  >(null);
  const [viewportWidth, setViewportWidth] = useState(1280);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    const update = () => setViewportWidth(window.innerWidth);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const project = useLiveQuery(
    async () => (mounted ? ((await db.projects.get(projectId)) ?? null) : undefined),
    [mounted, projectId],
    undefined,
  );
  const guests = useLiveQuery(
    async () => (mounted ? listGuests(db, projectId) : undefined),
    [mounted, projectId],
    undefined,
  );
  const profiles = useLiveQuery(
    async () => (mounted ? listPrinterProfiles(db) : undefined),
    [mounted],
    undefined,
  );

  useEffect(() => {
    if (!mounted || settings !== null) return;
    void getLabelSettings(db, projectId).then(setSettings);
  }, [mounted, projectId, settings]);

  const activeProfile: PrinterProfile | null = useMemo(() => {
    if (!settings?.printerProfileId || !profiles) return null;
    return profiles.find((profile) => profile.id === settings.printerProfileId) ?? null;
  }, [settings, profiles]);

  const calibration: Calibration = activeProfile
    ? {
        correctionXMm: activeProfile.correctionXMm,
        correctionYMm: activeProfile.correctionYMm,
      }
    : NO_CALIBRATION;

  const printGuests = useMemo(() => {
    const all = guests ?? [];
    return selection === 'unprinted' ? all.filter((guest) => !guest.printed) : all;
  }, [guests, selection]);

  const sheets = useMemo(() => {
    if (!settings) return [];
    return paginateLabels(
      printGuests,
      settings.geometry,
      settings.startPosition,
      calibration,
    );
    // calibration berubah bersama profil aktif
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [printGuests, settings, activeProfile]);

  const currentSheet = sheets[Math.min(sheetIndex, Math.max(0, sheets.length - 1))];
  const duplicateNames = useMemo(
    () => findDuplicateNames((guests ?? []).map((guest) => guest.name)),
    [guests],
  );

  const notFitCount = useMemo(() => {
    if (!settings || !guests) return 0;
    const font = LABEL_FONTS.find((item) => item.value === settings.appearance.fontId);
    const measure = canvasMeasure(font?.cssFamily ?? 'serif');
    return printGuests.filter(
      (guest) =>
        !layoutLabelText(guest, settings.appearance, settings.geometry, measure).fits,
    ).length;
  }, [settings, guests, printGuests]);

  function updateSettings(next: LabelProjectSettings) {
    setSettings(next);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      void saveLabelSettings(db, projectId, next);
    }, 400);
  }

  function selectedSheets(): LabelSheet<Guest>[] {
    if (selection === 'page') return currentSheet ? [currentSheet] : [];
    return sheets;
  }

  function handlePrint() {
    const chosen = selectedSheets();
    if (chosen.length === 0) {
      setError('Tidak ada label yang bisa dicetak pada pilihan ini.');
      return;
    }
    setError(null);
    setPrintJob({ kind: 'labels', sheets: chosen });
    setPendingPrintedIds(
      chosen.flatMap((sheet) => sheet.labels.map((placed) => placed.item.id)),
    );
    // Tunggu area cetak terpasang sebelum membuka dialog cetak.
    setTimeout(() => window.print(), 150);
  }

  async function handleDownloadPdf() {
    if (!settings) return;
    const chosen = selectedSheets();
    if (chosen.length === 0) {
      setError('Tidak ada label yang bisa dibuatkan PDF pada pilihan ini.');
      return;
    }
    setError(null);
    try {
      const { generateLabelPdf } = await import('@/label/pdf');
      const bytes = await generateLabelPdf(printGuests, settings, {
        sheetIndexes: chosen.map((sheet) => sheet.sheetIndex),
        calibration,
      });
      downloadBytes(bytes, `label-${project?.name ?? 'tamu'}.pdf`);
      setPendingPrintedIds(
        chosen.flatMap((sheet) => sheet.labels.map((placed) => placed.item.id)),
      );
      setNotice('PDF label diunduh. Ukuran halamannya persis ukuran lembar stiker.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat PDF label.');
    }
  }

  async function handleCalibrationPdf() {
    if (!settings) return;
    const { generateCalibrationPdf } = await import('@/label/pdf');
    const bytes = await generateCalibrationPdf(settings, calibration);
    downloadBytes(bytes, 'lembar-uji-kalibrasi-label.pdf');
  }

  if (!mounted || project === undefined || guests === undefined || settings === null) {
    return (
      <main {...stylex.props(styles.page)}>
        <p>Memuat halaman label…</p>
      </main>
    );
  }
  if (project === null) {
    return (
      <main {...stylex.props(styles.page)}>
        <div {...stylex.props(styles.emptyState)}>
          <p>
            <strong>Proyek tidak ditemukan.</strong>
          </p>
        </div>
      </main>
    );
  }

  const geometry = settings.geometry;
  const appearance = settings.appearance;
  const geometryError = validateGeometry(geometry);
  const scale = Math.max(
    0.8,
    Math.min(2.6, (Math.min(viewportWidth, 1080) - 64) / geometry.sheetWidthMm),
  );
  const font = LABEL_FONTS.find((item) => item.value === appearance.fontId);
  const measure = canvasMeasure(font?.cssFamily ?? 'serif');

  const numberField = (
    label: string,
    value: number,
    onChange: (value: number) => void,
    step = 0.5,
  ) => (
    <div {...stylex.props(labelStyles.field)}>
      <label {...stylex.props(labelStyles.fieldLabel)}>{label}</label>
      <input
        {...stylex.props(styles.input)}
        type="number"
        step={step}
        value={Number.isFinite(value) ? value : ''}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );

  return (
    <main {...stylex.props(styles.page)}>
      <style
        dangerouslySetInnerHTML={{
          __html: `@page { size: ${geometry.sheetWidthMm}mm ${geometry.sheetHeightMm}mm; margin: 0; }`,
        }}
      />
      <p>
        <Link to="/proyek/$id" params={{ id: projectId }} {...stylex.props(styles.link)}>
          ← Kembali ke ringkasan proyek
        </Link>
      </p>
      <div {...stylex.props(styles.appHeader)}>
        <h1 {...stylex.props(styles.appTitle)}>Cetak Label Tamu</h1>
        <span {...stylex.props(styles.spacer)} />
        <span {...stylex.props(styles.saveStatus)} role="status">
          {guests.length} tamu · {labelsPerSheet(geometry)} label per lembar ·{' '}
          {sheets.length} lembar
        </span>
        <p {...stylex.props(styles.tagline)}>
          Proyek {project.name}. Pratinjau di bawah persis posisi stiker pada lembar.
        </p>
      </div>

      <div {...stylex.props(labelStyles.navRow)}>
        <Link
          to="/proyek/$id/tamu"
          params={{ id: projectId }}
          {...stylex.props(styles.button)}
        >
          Kelola Daftar Tamu
        </Link>
      </div>

      {notice ? (
        <div {...stylex.props(labelStyles.success)} role="status">
          {notice}
        </div>
      ) : null}
      {duplicateNames.length > 0 ? (
        <div {...stylex.props(styles.warning)} role="alert">
          <strong>Ada nama ganda:</strong> {duplicateNames.join(', ')}. Periksa daftar
          tamu sebelum mencetak.
        </div>
      ) : null}
      {notFitCount > 0 ? (
        <div {...stylex.props(styles.warning)} role="alert">
          <strong>{notFitCount} label tidak muat</strong> walau huruf sudah dikecilkan
          maksimal, ditandai merah pada pratinjau. Pendekkan nama/alamatnya atau pakai
          label yang lebih besar.
        </div>
      ) : null}
      {pendingPrintedIds.length > 0 ? (
        <div {...stylex.props(labelStyles.success)}>
          <p style={{ marginTop: 0 }}>
            Tandai {pendingPrintedIds.length} tamu yang barusan dicetak sebagai sudah
            dicetak?
          </p>
          <div {...stylex.props(styles.toolbar)}>
            <button
              type="button"
              {...stylex.props(styles.button, styles.buttonPrimary)}
              onClick={() => {
                void markGuestsPrinted(db, pendingPrintedIds).then(() => {
                  setPendingPrintedIds([]);
                  setNotice('Tamu ditandai sudah dicetak.');
                });
              }}
            >
              Ya, Tandai Sudah Dicetak
            </button>
            <button
              type="button"
              {...stylex.props(styles.button)}
              onClick={() => setPendingPrintedIds([])}
            >
              Tidak Usah
            </button>
          </div>
        </div>
      ) : null}

      {guests.length === 0 ? (
        <div {...stylex.props(styles.emptyState)}>
          <p>
            <strong>Belum ada tamu.</strong>
          </p>
          <p>Tambahkan atau impor daftar tamu dulu, lalu kembali ke halaman ini.</p>
          <p>
            <Link
              to="/proyek/$id/tamu"
              params={{ id: projectId }}
              {...stylex.props(styles.button, styles.buttonPrimary)}
            >
              Buka Daftar Tamu
            </Link>
          </p>
        </div>
      ) : (
        <>
          <section {...stylex.props(labelStyles.card)}>
            <h2 {...stylex.props(labelStyles.cardTitle)}>Pratinjau Lembar</h2>
            <div {...stylex.props(labelStyles.sheetNav)}>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonSmall)}
                disabled={sheetIndex <= 0}
                onClick={() => setSheetIndex(Math.max(0, sheetIndex - 1))}
              >
                ← Lembar Sebelumnya
              </button>
              <span>
                Lembar {sheets.length === 0 ? 0 : Math.min(sheetIndex + 1, sheets.length)}{' '}
                dari {sheets.length}
              </span>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonSmall)}
                disabled={sheetIndex >= sheets.length - 1}
                onClick={() => setSheetIndex(Math.min(sheets.length - 1, sheetIndex + 1))}
              >
                Lembar Berikutnya →
              </button>
            </div>
            <div {...stylex.props(labelStyles.previewWrap)}>
              {currentSheet ? (
                <div
                  {...stylex.props(labelStyles.sheet)}
                  style={{
                    width: geometry.sheetWidthMm * scale,
                    height: geometry.sheetHeightMm * scale,
                  }}
                >
                  {Array.from({ length: labelsPerSheet(geometry) }, (_, index) => {
                    const position = labelPosition(geometry, index, calibration);
                    return (
                      <div
                        key={`slot-${index}`}
                        {...stylex.props(labelStyles.labelBox, labelStyles.labelBoxOutline)}
                        style={{
                          left: position.xMm * scale,
                          top: position.yMm * scale,
                          width: position.widthMm * scale,
                          height: position.heightMm * scale,
                        }}
                      />
                    );
                  })}
                  {currentSheet.labels.map((placed) => (
                    <LabelContent
                      key={placed.item.id}
                      guest={placed.item}
                      settings={settings}
                      xMm={placed.position.xMm}
                      yMm={placed.position.yMm}
                      scale={scale}
                      measure={measure}
                      showBad
                    />
                  ))}
                </div>
              ) : (
                <p>Tidak ada label pada pilihan cetak ini.</p>
              )}
            </div>
            <p {...stylex.props(labelStyles.hint)}>
              Kotak putus-putus adalah posisi stiker. Label bertanda merah berarti teks
              tidak muat.
            </p>
          </section>

          <section {...stylex.props(labelStyles.card)}>
            <h2 {...stylex.props(labelStyles.cardTitle)}>Cetak</h2>
            <div {...stylex.props(labelStyles.formGrid)}>
              <div {...stylex.props(labelStyles.field)}>
                <label htmlFor="print-selection" {...stylex.props(labelStyles.fieldLabel)}>
                  Yang dicetak
                </label>
                <select
                  {...stylex.props(labelStyles.select)}
                  id="print-selection"
                  value={selection}
                  onChange={(event) => {
                    setSelection(event.target.value as PrintSelection);
                    setSheetIndex(0);
                  }}
                >
                  <option value="all">Semua tamu</option>
                  <option value="page">Lembar yang sedang dibuka saja</option>
                  <option value="unprinted">Yang belum dicetak saja</option>
                </select>
              </div>
              <div {...stylex.props(labelStyles.field)}>
                <label htmlFor="printer-profile" {...stylex.props(labelStyles.fieldLabel)}>
                  Profil printer (kalibrasi)
                </label>
                <select
                  {...stylex.props(labelStyles.select)}
                  id="printer-profile"
                  value={settings.printerProfileId ?? ''}
                  onChange={(event) =>
                    updateSettings({
                      ...settings,
                      printerProfileId: event.target.value || null,
                    })
                  }
                >
                  <option value="">Tanpa kalibrasi</option>
                  {(profiles ?? []).map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.name} (geser {profile.correctionXMm} mm,{' '}
                      {profile.correctionYMm} mm)
                    </option>
                  ))}
                </select>
              </div>
              {numberField(
                'Mulai dari posisi label ke- (1 = label pertama)',
                settings.startPosition + 1,
                (value) =>
                  updateSettings({
                    ...settings,
                    startPosition: Math.min(
                      labelsPerSheet(geometry) - 1,
                      Math.max(0, Math.round(value) - 1),
                    ),
                  }),
                1,
              )}
            </div>
            <p {...stylex.props(labelStyles.hint)}>
              Saat dialog cetak browser terbuka: pilih ukuran kertas sesuai lembar
              stiker ({geometry.sheetWidthMm} × {geometry.sheetHeightMm} mm), skala
              100%, dan matikan pilihan &quot;Sesuaikan ke halaman&quot; (fit to page)
              agar posisi label tidak bergeser.
            </p>
            {error ? (
              <p {...stylex.props(labelStyles.error)} role="alert">
                {error}
              </p>
            ) : null}
            <div {...stylex.props(styles.toolbar)}>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonPrimary)}
                disabled={Boolean(geometryError)}
                onClick={handlePrint}
              >
                Cetak Langsung
              </button>
              <button
                type="button"
                {...stylex.props(styles.button)}
                disabled={Boolean(geometryError)}
                onClick={() => void handleDownloadPdf()}
              >
                Unduh PDF Label
              </button>
            </div>
          </section>

          <section {...stylex.props(labelStyles.card)}>
            <h2 {...stylex.props(labelStyles.cardTitle)}>Ukuran Label dan Lembar</h2>
            <div {...stylex.props(labelStyles.formGrid)}>
              <div {...stylex.props(labelStyles.field)}>
                <label htmlFor="label-preset" {...stylex.props(labelStyles.fieldLabel)}>
                  Preset stiker
                </label>
                <select
                  {...stylex.props(labelStyles.select)}
                  id="label-preset"
                  value={geometry.presetId}
                  onChange={(event) => {
                    const presetId = event.target.value;
                    updateSettings({
                      ...settings,
                      geometry:
                        presetId === 'bebas'
                          ? { ...geometry, presetId: 'bebas' }
                          : presetGeometry(presetId),
                      startPosition: 0,
                    });
                    setSheetIndex(0);
                  }}
                >
                  {LABEL_PRESETS.map((preset) => (
                    <option key={preset.presetId} value={preset.presetId}>
                      {preset.label}
                    </option>
                  ))}
                  <option value="bebas">Ukuran bebas</option>
                </select>
              </div>
              {numberField('Lebar label (mm)', geometry.labelWidthMm, (value) =>
                updateSettings({
                  ...settings,
                  geometry: { ...geometry, labelWidthMm: value },
                }),
              )}
              {numberField('Tinggi label (mm)', geometry.labelHeightMm, (value) =>
                updateSettings({
                  ...settings,
                  geometry: { ...geometry, labelHeightMm: value },
                }),
              )}
              {numberField(
                'Kolom',
                geometry.columns,
                (value) =>
                  updateSettings({
                    ...settings,
                    geometry: { ...geometry, columns: Math.max(1, Math.round(value)) },
                  }),
                1,
              )}
              {numberField(
                'Baris',
                geometry.rows,
                (value) =>
                  updateSettings({
                    ...settings,
                    geometry: { ...geometry, rows: Math.max(1, Math.round(value)) },
                  }),
                1,
              )}
              {numberField('Lebar lembar (mm)', geometry.sheetWidthMm, (value) =>
                updateSettings({
                  ...settings,
                  geometry: { ...geometry, sheetWidthMm: value },
                }),
              )}
              {numberField('Tinggi lembar (mm)', geometry.sheetHeightMm, (value) =>
                updateSettings({
                  ...settings,
                  geometry: { ...geometry, sheetHeightMm: value },
                }),
              )}
              {numberField('Margin kiri lembar (mm)', geometry.marginLeftMm, (value) =>
                updateSettings({
                  ...settings,
                  geometry: { ...geometry, marginLeftMm: value },
                }),
                0.1,
              )}
              {numberField('Margin atas lembar (mm)', geometry.marginTopMm, (value) =>
                updateSettings({
                  ...settings,
                  geometry: { ...geometry, marginTopMm: value },
                }),
                0.1,
              )}
              {numberField('Jarak antarlabel mendatar (mm)', geometry.gapXMm, (value) =>
                updateSettings({ ...settings, geometry: { ...geometry, gapXMm: value } }),
                0.1,
              )}
              {numberField('Jarak antarlabel menurun (mm)', geometry.gapYMm, (value) =>
                updateSettings({ ...settings, geometry: { ...geometry, gapYMm: value } }),
                0.1,
              )}
            </div>
            {geometryError ? (
              <p {...stylex.props(labelStyles.error)} role="alert">
                {geometryError}
              </p>
            ) : (
              <p {...stylex.props(labelStyles.hint)}>
                Ukuran preset adalah titik awal; sesuaikan margin dan jarak dengan
                lembar stiker yang kamu beli, karena antar merek bisa berbeda.
              </p>
            )}
          </section>

          <section {...stylex.props(labelStyles.card)}>
            <h2 {...stylex.props(labelStyles.cardTitle)}>Tampilan Label</h2>
            <div {...stylex.props(labelStyles.formGrid)}>
              <div {...stylex.props(labelStyles.field)}>
                <label htmlFor="opening-text" {...stylex.props(labelStyles.fieldLabel)}>
                  Teks pembuka
                </label>
                <input
                  {...stylex.props(styles.input)}
                  id="opening-text"
                  type="text"
                  value={appearance.openingText}
                  onChange={(event) =>
                    updateSettings({
                      ...settings,
                      appearance: { ...appearance, openingText: event.target.value },
                    })
                  }
                />
              </div>
              <div {...stylex.props(labelStyles.field)}>
                <label htmlFor="greeting-text" {...stylex.props(labelStyles.fieldLabel)}>
                  Sapaan bawaan
                </label>
                <input
                  {...stylex.props(styles.input)}
                  id="greeting-text"
                  type="text"
                  value={appearance.greetingText}
                  onChange={(event) =>
                    updateSettings({
                      ...settings,
                      appearance: { ...appearance, greetingText: event.target.value },
                    })
                  }
                />
              </div>
              <div {...stylex.props(labelStyles.field)}>
                <label htmlFor="label-font" {...stylex.props(labelStyles.fieldLabel)}>
                  Font
                </label>
                <select
                  {...stylex.props(labelStyles.select)}
                  id="label-font"
                  value={appearance.fontId}
                  onChange={(event) =>
                    updateSettings({
                      ...settings,
                      appearance: {
                        ...appearance,
                        fontId: event.target.value as typeof appearance.fontId,
                      },
                    })
                  }
                >
                  {LABEL_FONTS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              {numberField(
                'Ukuran huruf nama (pt)',
                appearance.baseFontSizePt,
                (value) =>
                  updateSettings({
                    ...settings,
                    appearance: { ...appearance, baseFontSizePt: value },
                  }),
                0.5,
              )}
              <div {...stylex.props(labelStyles.field)}>
                <label htmlFor="label-align" {...stylex.props(labelStyles.fieldLabel)}>
                  Rata teks
                </label>
                <select
                  {...stylex.props(labelStyles.select)}
                  id="label-align"
                  value={appearance.align}
                  onChange={(event) =>
                    updateSettings({
                      ...settings,
                      appearance: {
                        ...appearance,
                        align: event.target.value as typeof appearance.align,
                      },
                    })
                  }
                >
                  <option value="center">Tengah</option>
                  <option value="left">Kiri</option>
                </select>
              </div>
              <div {...stylex.props(labelStyles.field)}>
                <label htmlFor="label-frame" {...stylex.props(labelStyles.fieldLabel)}>
                  Bingkai
                </label>
                <select
                  {...stylex.props(labelStyles.select)}
                  id="label-frame"
                  value={appearance.frame}
                  onChange={(event) =>
                    updateSettings({
                      ...settings,
                      appearance: {
                        ...appearance,
                        frame: event.target.value as LabelFrame,
                      },
                    })
                  }
                >
                  <option value="none">Tanpa bingkai</option>
                  <option value="simple">Garis tunggal</option>
                  <option value="double">Garis ganda</option>
                  <option value="ornament">Garis dengan titik sudut</option>
                </select>
              </div>
              <div {...stylex.props(labelStyles.field)}>
                <label htmlFor="label-color" {...stylex.props(labelStyles.fieldLabel)}>
                  Warna teks
                </label>
                <input
                  {...stylex.props(styles.input)}
                  id="label-color"
                  type="color"
                  value={appearance.textColor}
                  onChange={(event) =>
                    updateSettings({
                      ...settings,
                      appearance: { ...appearance, textColor: event.target.value },
                    })
                  }
                />
              </div>
            </div>
            <p {...stylex.props(labelStyles.hint)}>
              Nama dan alamat yang panjang hurufnya mengecil otomatis sampai muat.
            </p>
          </section>

          <CalibrationSection
            profiles={profiles ?? []}
            activeProfile={activeProfile}
            presetId={geometry.presetId}
            onSelect={(id) => updateSettings({ ...settings, printerProfileId: id })}
            onPrintTest={() => {
              setPrintJob({ kind: 'calibration' });
              setTimeout(() => window.print(), 150);
            }}
            onDownloadTest={() => void handleCalibrationPdf()}
          />
        </>
      )}

      {printJob ? (
        <div className="label-print-root" aria-hidden="true">
          {printJob.kind === 'calibration'
            ? [
                <div
                  key="calibration"
                  className="label-print-sheet"
                  style={{
                    width: `${geometry.sheetWidthMm}mm`,
                    height: `${geometry.sheetHeightMm}mm`,
                  }}
                >
                  {Array.from({ length: labelsPerSheet(geometry) }, (_, index) => {
                    const position = labelPosition(geometry, index, calibration);
                    return (
                      <div
                        key={index}
                        style={{
                          position: 'absolute',
                          left: `${position.xMm}mm`,
                          top: `${position.yMm}mm`,
                          width: `${position.widthMm}mm`,
                          height: `${position.heightMm}mm`,
                          border: '0.25mm solid #555',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontFamily: 'Arial, sans-serif',
                          fontSize: '10pt',
                          color: '#555',
                        }}
                      >
                        {index + 1}
                      </div>
                    );
                  })}
                </div>,
              ]
            : printJob.sheets.map((sheet) => (
                <div
                  key={sheet.sheetIndex}
                  className="label-print-sheet"
                  style={{
                    width: `${geometry.sheetWidthMm}mm`,
                    height: `${geometry.sheetHeightMm}mm`,
                  }}
                >
                  {sheet.labels.map((placed) => (
                    <LabelContent
                      key={placed.item.id}
                      guest={placed.item}
                      settings={settings}
                      xMm={placed.position.xMm}
                      yMm={placed.position.yMm}
                      scale={null}
                      measure={measure}
                    />
                  ))}
                </div>
              ))}
        </div>
      ) : null}
    </main>
  );
}

function LabelContent({
  guest,
  settings,
  xMm,
  yMm,
  scale,
  measure,
  showBad = false,
}: {
  guest: Guest;
  settings: LabelProjectSettings;
  xMm: number;
  yMm: number;
  /** px per mm untuk pratinjau; null berarti satuan mm untuk cetak. */
  scale: number | null;
  measure: ReturnType<typeof canvasMeasure>;
  showBad?: boolean;
}) {
  const { geometry, appearance } = settings;
  const layout = layoutLabelText(guest, appearance, geometry, measure);
  const font = LABEL_FONTS.find((item) => item.value === appearance.fontId);
  const unit = (mm: number) => (scale === null ? `${mm}mm` : mm * scale);
  const bad = showBad && !layout.fits;

  return (
    <div
      {...stylex.props(
        labelStyles.labelBox,
        bad ? labelStyles.labelBoxBad : null,
      )}
      style={{
        left: unit(xMm),
        top: unit(yMm),
        width: unit(geometry.labelWidthMm),
        height: unit(geometry.labelHeightMm),
        color: appearance.textColor,
        fontFamily: font?.cssFamily,
      }}
      title={bad ? 'Teks label ini tidak muat' : undefined}
    >
      {appearance.frame !== 'none' ? (
        <>
          <div
            {...stylex.props(labelStyles.frameBox)}
            style={{
              left: unit(1),
              top: unit(1),
              width: unit(geometry.labelWidthMm - 2),
              height: unit(geometry.labelHeightMm - 2),
              border: `${scale === null ? '0.2mm' : Math.max(1, 0.2 * scale)}px solid ${appearance.textColor}`,
            }}
          />
          {appearance.frame === 'double' ? (
            <div
              {...stylex.props(labelStyles.frameBox)}
              style={{
                left: unit(1.8),
                top: unit(1.8),
                width: unit(geometry.labelWidthMm - 3.6),
                height: unit(geometry.labelHeightMm - 3.6),
                border: `${scale === null ? '0.15mm' : Math.max(1, 0.15 * scale)}px solid ${appearance.textColor}`,
              }}
            />
          ) : null}
          {appearance.frame === 'ornament'
            ? (
                [
                  [2.6, 2.6],
                  [geometry.labelWidthMm - 2.6, 2.6],
                  [2.6, geometry.labelHeightMm - 2.6],
                  [geometry.labelWidthMm - 2.6, geometry.labelHeightMm - 2.6],
                ] as [number, number][]
              ).map(([cx, cy], index) => (
                <div
                  key={index}
                  {...stylex.props(labelStyles.frameBox)}
                  style={{
                    left: unit(cx - 0.55),
                    top: unit(cy - 0.55),
                    width: unit(1.1),
                    height: unit(1.1),
                    borderRadius: '50%',
                    backgroundColor: appearance.textColor,
                  }}
                />
              ))
            : null}
        </>
      ) : null}
      {layout.lines.map((line, index) => {
        const textWidthMm = measure(line.text, line.fontSizePt, line.bold);
        const leftMm =
          appearance.align === 'center'
            ? (geometry.labelWidthMm - textWidthMm) / 2
            : layout.paddingXMm;
        return (
          <span
            key={index}
            {...stylex.props(labelStyles.labelText)}
            style={{
              left: unit(leftMm),
              top: unit(line.yOffsetMm),
              fontSize:
                scale === null
                  ? `${line.fontSizePt}pt`
                  : (line.fontSizePt * 25.4 * scale) / 72,
              fontWeight: line.bold ? 700 : 400,
            }}
          >
            {line.text}
          </span>
        );
      })}
    </div>
  );
}

function CalibrationSection({
  profiles,
  activeProfile,
  presetId,
  onSelect,
  onPrintTest,
  onDownloadTest,
}: {
  profiles: PrinterProfile[];
  activeProfile: PrinterProfile | null;
  presetId: string;
  onSelect: (id: string | null) => void;
  onPrintTest: () => void;
  onDownloadTest: () => void;
}) {
  const [name, setName] = useState('');
  const [correctionX, setCorrectionX] = useState(0);
  const [correctionY, setCorrectionY] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (activeProfile && editingId === null) {
      setName(activeProfile.name);
      setCorrectionX(activeProfile.correctionXMm);
      setCorrectionY(activeProfile.correctionYMm);
    }
  }, [activeProfile, editingId]);

  async function handleSave() {
    setError(null);
    try {
      const profile = await savePrinterProfile(
        db,
        {
          name,
          correctionXMm: correctionX,
          correctionYMm: correctionY,
          lastPresetId: presetId,
        },
        editingId ?? activeProfile?.id,
      );
      onSelect(profile.id);
      setEditingId(null);
      setMessage(
        `Profil "${profile.name}" tersimpan dan langsung dipakai untuk pratinjau dan cetak.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil printer.');
    }
  }

  return (
    <section {...stylex.props(labelStyles.card)}>
      <h2 {...stylex.props(labelStyles.cardTitle)}>Kalibrasi Printer</h2>
      <p>
        Cetak lembar uji di kertas biasa, tumpuk dengan lembar stiker kosong, lalu
        lihat gesernya. Bila kotak uji terlalu ke kanan, isi koreksi mendatar negatif;
        bila terlalu ke bawah, isi koreksi menurun negatif. Simpan sebagai profil agar
        dipakai setiap mencetak dengan printer itu.
      </p>
      <div {...stylex.props(styles.toolbar)}>
        <button type="button" {...stylex.props(styles.button)} onClick={onPrintTest}>
          Cetak Lembar Uji
        </button>
        <button type="button" {...stylex.props(styles.button)} onClick={onDownloadTest}>
          Unduh PDF Lembar Uji
        </button>
      </div>
      <div {...stylex.props(labelStyles.formGrid)}>
        <div {...stylex.props(labelStyles.field)}>
          <label htmlFor="profile-name" {...stylex.props(labelStyles.fieldLabel)}>
            Nama profil printer
          </label>
          <input
            {...stylex.props(styles.input)}
            id="profile-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Epson L3210 ruang kerja"
          />
        </div>
        <div {...stylex.props(labelStyles.field)}>
          <label htmlFor="correction-x" {...stylex.props(labelStyles.fieldLabel)}>
            Koreksi mendatar (mm, + ke kanan)
          </label>
          <input
            {...stylex.props(styles.input)}
            id="correction-x"
            type="number"
            step={0.1}
            value={correctionX}
            onChange={(event) => setCorrectionX(Number(event.target.value))}
          />
        </div>
        <div {...stylex.props(labelStyles.field)}>
          <label htmlFor="correction-y" {...stylex.props(labelStyles.fieldLabel)}>
            Koreksi menurun (mm, + ke bawah)
          </label>
          <input
            {...stylex.props(styles.input)}
            id="correction-y"
            type="number"
            step={0.1}
            value={correctionY}
            onChange={(event) => setCorrectionY(Number(event.target.value))}
          />
        </div>
      </div>
      {error ? (
        <p {...stylex.props(labelStyles.error)} role="alert">
          {error}
        </p>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
      <div {...stylex.props(styles.toolbar)}>
        <button
          type="button"
          {...stylex.props(styles.button, styles.buttonPrimary)}
          onClick={() => void handleSave()}
        >
          Simpan Profil Printer
        </button>
        <button
          type="button"
          {...stylex.props(styles.button)}
          onClick={() => {
            setEditingId(null);
            setName('');
            setCorrectionX(0);
            setCorrectionY(0);
            onSelect(null);
          }}
        >
          Profil Baru
        </button>
      </div>
      {profiles.length > 0 ? (
        <div>
          {profiles.map((profile) => (
            <div key={profile.id} {...stylex.props(labelStyles.guestRow)}>
              <div {...stylex.props(labelStyles.guestMain)}>
                <div {...stylex.props(labelStyles.guestName)}>{profile.name}</div>
                <div {...stylex.props(labelStyles.guestMeta)}>
                  Koreksi mendatar {profile.correctionXMm} mm · menurun{' '}
                  {profile.correctionYMm} mm
                  {activeProfile?.id === profile.id ? ' · sedang dipakai' : ''}
                </div>
              </div>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonSmall)}
                onClick={() => {
                  onSelect(profile.id);
                  setEditingId(profile.id);
                  setName(profile.name);
                  setCorrectionX(profile.correctionXMm);
                  setCorrectionY(profile.correctionYMm);
                }}
              >
                Pakai &amp; Ubah
              </button>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonSmall, styles.buttonDanger)}
                onClick={() => {
                  if (!window.confirm(`Hapus profil printer "${profile.name}"?`)) return;
                  void deletePrinterProfile(db, profile.id).then(() => {
                    if (activeProfile?.id === profile.id) onSelect(null);
                  });
                }}
              >
                Hapus
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p {...stylex.props(labelStyles.hint)}>
          Belum ada profil printer. Profil ikut tersimpan dalam file cadangan.
        </p>
      )}
    </section>
  );
}
