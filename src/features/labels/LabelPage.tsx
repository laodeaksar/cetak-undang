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
import { safePositiveMm } from '@/domain/safety';
import { labelStyles } from '@/styles/labels';
import { styles } from '@/styles/shared';
import { ArrowLeft, FileDown, Printer } from 'lucide-react';
import {
  Alert,
  BackLink,
  Button,
  Card,
  ColorPickerField,
  EmptyState,
  HeaderPage,
  LinkButton,
  SelectField,
  StatCard,
  StatGrid,
  TextField,
  useConfirm,
  useToast,
} from '@/components';

type PrintSelection = 'all' | 'page' | 'unprinted';

function downloadBytes(bytes: Uint8Array, fileName: string) {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function LabelPage({ projectId }: { projectId: string }) {
  const { showToast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [settings, setSettings] = useState<LabelProjectSettings | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [selection, setSelection] = useState<PrintSelection>('all');
  const [error, setError] = useState<string | null>(null);
  const [pendingPrintedIds, setPendingPrintedIds] = useState<string[]>([]);
  const [printJob, setPrintJob] = useState<
    | { kind: 'labels'; sheets: LabelSheet<Guest>[] }
    | { kind: 'calibration' }
    | null
  >(null);
  const [viewportWidth, setViewportWidth] = useState(1280);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSettings = useRef<LabelProjectSettings | null>(null);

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

  useEffect(() => {
    const flush = () => {
      if (saveTimer.current) {
        clearTimeout(saveTimer.current);
        saveTimer.current = null;
      }
      if (pendingSettings.current) {
        const toSave = pendingSettings.current;
        pendingSettings.current = null;
        void saveLabelSettings(db, projectId, toSave);
      }
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [projectId]);

  function updateSettings(next: LabelProjectSettings) {
    setSettings(next);
    pendingSettings.current = next;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      pendingSettings.current = null;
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
      showToast('PDF label diunduh. Ukuran halamannya persis ukuran lembar stiker.', 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat PDF label.');
    }
  }

  async function handleCalibrationPdf() {
    if (!settings) return;
    const { generateCalibrationPdf } = await import('@/label/pdf');
    const bytes = await generateCalibrationPdf(settings, calibration);
    downloadBytes(bytes, 'lembar-uji-kalibrasi-label.pdf');
    showToast('PDF lembar uji kalibrasi berhasil diunduh.', 'success');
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
        <EmptyState title="Proyek tidak ditemukan" />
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
    <TextField
      compact
      label={label}
      type="number"
      step={step}
      value={Number.isFinite(value) ? value : ''}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  );

  return (
    <main {...stylex.props(styles.page)}>
      <style
        dangerouslySetInnerHTML={{
          __html: `@page { size: ${safePositiveMm(geometry.sheetWidthMm, 165)}mm ${safePositiveMm(geometry.sheetHeightMm, 210)}mm; margin: 0; }`,
        }}
      />
      <HeaderPage
        title="Label"
        back={
          <BackLink
            to="/proyek/$id"
            params={{ id: projectId }}
            aria-label="Kembali ke ringkasan proyek"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Ringkasan Proyek</span>
          </BackLink>
        }
        description={`${project.name}. Pratinjau di bawah persis posisi stiker pada lembar.`}
        status={`${guests.length} tamu · ${labelsPerSheet(geometry)}/lembar · ${sheets.length} lembar`}
        actions={
          <>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Printer size={16} aria-hidden="true" />}
              disabled={guests.length === 0 || Boolean(geometryError)}
              onClick={handlePrint}
            >
              Cetak
            </Button>
            <Button
              size="sm"
              leftIcon={<FileDown size={16} aria-hidden="true" />}
              disabled={guests.length === 0 || Boolean(geometryError)}
              onClick={() => void handleDownloadPdf()}
            >
              PDF
            </Button>
          </>
        }
      />

      {guests.length > 0 ? (
        <StatGrid>
          <StatCard label="Total Tamu" value={guests.length} />
          <StatCard label="Label / Lembar" value={labelsPerSheet(geometry)} />
          <StatCard label="Jumlah Lembar" value={sheets.length} tone="accent" />
          <StatCard
            label="Tidak Muat"
            value={notFitCount}
            tone={notFitCount > 0 ? 'danger' : 'success'}
            sublabel={notFitCount > 0 ? 'Perlu diperpendek' : 'Semua muat'}
          />
        </StatGrid>
      ) : null}

      {duplicateNames.length > 0 ? (
        <Alert variant="warning">
          <strong>Ada nama ganda:</strong> {duplicateNames.join(', ')}. Periksa daftar
          tamu sebelum mencetak.
        </Alert>
      ) : null}
      {notFitCount > 0 ? (
        <Alert variant="warning">
          <strong>{notFitCount} label tidak muat</strong> walau huruf sudah dikecilkan
          maksimal, ditandai merah pada pratinjau. Pendekkan nama/alamatnya atau pakai
          label yang lebih besar.
        </Alert>
      ) : null}
      {pendingPrintedIds.length > 0 ? (
        <div {...stylex.props(labelStyles.success)}>
          <p style={{ marginTop: 0 }}>
            Tandai {pendingPrintedIds.length} tamu yang barusan dicetak sebagai sudah
            dicetak?
          </p>
          <div {...stylex.props(styles.toolbar)}>
            <Button variant="primary"
              
              onClick={() => {
                void markGuestsPrinted(db, pendingPrintedIds).then(() => {
                  setPendingPrintedIds([]);
                  showToast('Tamu ditandai sudah dicetak.', 'success');
                });
              }}
            >
              Ya, Tandai Sudah Dicetak
            </Button>
            <Button
              
              onClick={() => setPendingPrintedIds([])}
            >
              Tidak Usah
            </Button>
          </div>
        </div>
      ) : null}

      {guests.length === 0 ? (
        <EmptyState
          title="Belum ada tamu"
          description="Tambahkan atau impor daftar tamu dulu, lalu kembali ke halaman ini."
          action={
            <LinkButton variant="primary" to="/proyek/$id/tamu" params={{ id: projectId }}>
              Buka Daftar Tamu
            </LinkButton>
          }
        />
      ) : (
        <>
          <Card title="Pratinjau Lembar">
            <div {...stylex.props(labelStyles.sheetNav)}>
              <Button size="sm"
                
                disabled={sheetIndex <= 0}
                onClick={() => setSheetIndex(Math.max(0, sheetIndex - 1))}
              >
                ← Lembar Sebelumnya
              </Button>
              <span>
                Lembar {sheets.length === 0 ? 0 : Math.min(sheetIndex + 1, sheets.length)}{' '}
                dari {sheets.length}
              </span>
              <Button size="sm"
                
                disabled={sheetIndex >= sheets.length - 1}
                onClick={() => setSheetIndex(Math.min(sheets.length - 1, sheetIndex + 1))}
              >
                Lembar Berikutnya →
              </Button>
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
          </Card>

          <Card title="Cetak">
            <div {...stylex.props(labelStyles.formGrid)}>
              <SelectField compact label="Yang dicetak" id="print-selection"
                  value={selection}
                  onChange={(event) => {
                    setSelection(event.target.value as PrintSelection);
                    setSheetIndex(0);
                  }}
                >
                  <option value="all">Semua tamu</option>
                  <option value="page">Lembar yang sedang dibuka saja</option>
                  <option value="unprinted">Yang belum dicetak saja</option>
                </SelectField>
              <SelectField compact label="Profil printer (kalibrasi)" id="printer-profile"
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
                </SelectField>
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
              <Alert variant="error">{error}</Alert>
            ) : null}
            <div {...stylex.props(styles.toolbar)}>
              <Button variant="primary"
                
                disabled={Boolean(geometryError)}
                onClick={handlePrint}
              >
                Cetak Langsung
              </Button>
              <Button
                
                disabled={Boolean(geometryError)}
                onClick={() => void handleDownloadPdf()}
              >
                Unduh PDF Label
              </Button>
            </div>
          </Card>

          <Card title="Ukuran Label dan Lembar">
            <div {...stylex.props(labelStyles.formGrid)}>
              <SelectField compact label="Preset stiker" id="label-preset"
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
                </SelectField>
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
              <Alert variant="error">{geometryError}</Alert>
            ) : (
              <p {...stylex.props(labelStyles.hint)}>
                Ukuran preset adalah titik awal; sesuaikan margin dan jarak dengan
                lembar stiker yang kamu beli, karena antar merek bisa berbeda.
              </p>
            )}
          </Card>

          <Card title="Tampilan Label">
            <div {...stylex.props(labelStyles.formGrid)}>
              <TextField compact label="Teks pembuka" id="opening-text"
                  type="text"
                  value={appearance.openingText}
                  onChange={(event) =>
                    updateSettings({
                      ...settings,
                      appearance: { ...appearance, openingText: event.target.value },
                    })
                  }
                 />
              <TextField compact label="Sapaan bawaan" id="greeting-text"
                  type="text"
                  value={appearance.greetingText}
                  onChange={(event) =>
                    updateSettings({
                      ...settings,
                      appearance: { ...appearance, greetingText: event.target.value },
                    })
                  }
                 />
              <SelectField compact label="Font" id="label-font"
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
                </SelectField>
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
              <SelectField compact label="Rata teks" id="label-align"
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
                </SelectField>
              <SelectField compact label="Bingkai" id="label-frame"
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
                </SelectField>
              <ColorPickerField
                id="label-color"
                label="Warna teks"
                value={appearance.textColor}
                onChange={(textColor) =>
                  updateSettings({
                    ...settings,
                    appearance: { ...appearance, textColor },
                  })
                }
              />
            </div>
            <p {...stylex.props(labelStyles.hint)}>
              Nama dan alamat yang panjang hurufnya mengecil otomatis sampai muat.
            </p>
          </Card>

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
              border: `${scale === null ? '0.2mm' : `${Math.max(1, 0.2 * scale)}px`} solid ${appearance.textColor}`,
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
                border: `${scale === null ? '0.15mm' : `${Math.max(1, 0.15 * scale)}px`} solid ${appearance.textColor}`,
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
  const confirm = useConfirm();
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
    <Card title="Kalibrasi Printer">
      <p>
        Cetak lembar uji di kertas biasa, tumpuk dengan lembar stiker kosong, lalu
        lihat gesernya. Bila kotak uji terlalu ke kanan, isi koreksi mendatar negatif;
        bila terlalu ke bawah, isi koreksi menurun negatif. Simpan sebagai profil agar
        dipakai setiap mencetak dengan printer itu.
      </p>
      <div {...stylex.props(styles.toolbar)}>
        <Button  onClick={onPrintTest}>
          Cetak Lembar Uji
        </Button>
        <Button  onClick={onDownloadTest}>
          Unduh PDF Lembar Uji
        </Button>
      </div>
      <div {...stylex.props(labelStyles.formGrid)}>
        <TextField compact label="Nama profil printer" id="profile-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Contoh: Epson L3210 ruang kerja"
           />
        <TextField compact label="Koreksi mendatar (mm, + ke kanan)" id="correction-x"
            type="number"
            step={0.1}
            value={correctionX}
            onChange={(event) => setCorrectionX(Number(event.target.value))}
           />
        <TextField compact label="Koreksi menurun (mm, + ke bawah)" id="correction-y"
            type="number"
            step={0.1}
            value={correctionY}
            onChange={(event) => setCorrectionY(Number(event.target.value))}
           />
      </div>
      {error ? (
        <Alert variant="error">{error}</Alert>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
      <div {...stylex.props(styles.toolbar)}>
        <Button variant="primary"
          
          onClick={() => void handleSave()}
        >
          Simpan Profil Printer
        </Button>
        <Button
          
          onClick={() => {
            setEditingId(null);
            setName('');
            setCorrectionX(0);
            setCorrectionY(0);
            onSelect(null);
          }}
        >
          Profil Baru
        </Button>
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
              <Button size="sm"
                
                onClick={() => {
                  onSelect(profile.id);
                  setEditingId(profile.id);
                  setName(profile.name);
                  setCorrectionX(profile.correctionXMm);
                  setCorrectionY(profile.correctionYMm);
                }}
              >
                Pakai &amp; Ubah
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  void confirm({
                    title: 'Hapus profil printer?',
                    description: `Profil printer "${profile.name}" akan dihapus dari daftar kalibrasi.`,
                    confirmLabel: 'Ya, Hapus Profil',
                    variant: 'danger',
                  }).then((ok) => {
                    if (!ok) return;
                    void deletePrinterProfile(db, profile.id).then(() => {
                      if (activeProfile?.id === profile.id) onSelect(null);
                    });
                  });
                }}
              >
                Hapus
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <p {...stylex.props(labelStyles.hint)}>
          Belum ada profil printer. Profil ikut tersimpan dalam file cadangan.
        </p>
      )}
    </Card>
  );
}
