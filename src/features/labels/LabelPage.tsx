import * as stylex from '@stylexjs/stylex';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState, type UIEvent } from 'react';
import {
  LABEL_BLOCK_LABELS,
  LABEL_FONTS,
  LABEL_PRESETS,
  defaultLabelBlocks,
  presetGeometry,
  validateGeometry,
  type LabelBlockAlign,
  type LabelFrame,
  type LabelLayoutBlock,
  type LabelProjectSettings,
  type LabelVerticalAlign,
} from '@/domain/label';
import type { Guest, PrinterProfile } from '@/domain/project';
import {
  NO_CALIBRATION,
  fitPreviewScale,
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
import {
  isLightHexColor,
  safeHexColor,
  safePositiveMm,
  sanitizeDownloadFilename,
} from '@/domain/safety';
import { componentStyles } from '@/styles/components';
import { editorStyles } from '@/styles/editor';
import { labelStyles } from '@/styles/labels';
import { styles } from '@/styles/shared';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileDown,
  Plus,
  Printer,
  RotateCcw,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import {
  Alert,
  BackLink,
  Badge,
  Button,
  Card,
  CheckboxField,
  ColorPickerField,
  EmptyState,
  HeaderPage,
  IconButton,
  LinkButton,
  SelectField,
  StatCard,
  StatGrid,
  Tabs,
  TextField,
  useConfirm,
  useToast,
} from '@/components';

type PrintSelection = 'all' | 'page' | 'unprinted';
type LabelTab = 'pratinjau' | 'tata-letak' | 'cetak' | 'ukuran' | 'tampilan' | 'kalibrasi';

const LABEL_TABS: readonly { value: LabelTab; label: string }[] = [
  { value: 'pratinjau', label: 'Pratinjau' },
  { value: 'tata-letak', label: 'Tata Letak' },
  { value: 'cetak', label: 'Cetak' },
  { value: 'ukuran', label: 'Ukuran' },
  { value: 'tampilan', label: 'Tampilan' },
  { value: 'kalibrasi', label: 'Kalibrasi' },
];

const LABEL_BLOCK_TAB_LABELS: Record<Exclude<LabelLayoutBlock['kind'], 'custom'>, string> = {
  opening: 'Pembuka',
  greeting: 'Sapaan',
  name: 'Nama',
  address: 'Alamat',
};

function blockTabLabel(block: LabelLayoutBlock, allBlocks: LabelLayoutBlock[]): string {
  if (block.kind !== 'custom') return LABEL_BLOCK_TAB_LABELS[block.kind];
  const customBlocks = allBlocks.filter((item) => item.kind === 'custom');
  if (customBlocks.length <= 1) return 'Tambahan';
  const customIndex = customBlocks.findIndex((item) => item.id === block.id);
  return `Tambahan ${customIndex + 1}`;
}

function downloadBytes(bytes: Uint8Array, fileName: string) {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function measureInnerWidth(element: HTMLElement): number {
  const computed = window.getComputedStyle(element);
  const padLeft = Number.parseFloat(computed.paddingLeft) || 0;
  const padRight = Number.parseFloat(computed.paddingRight) || 0;
  return Math.max(0, element.clientWidth - padLeft - padRight);
}

export function LabelPage({ projectId }: { projectId: string }) {
  const { showToast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [settings, setSettings] = useState<LabelProjectSettings | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [selection, setSelection] = useState<PrintSelection>('all');
  const [activeTab, setActiveTab] = useState<LabelTab>('pratinjau');
  const [selectedBlockId, setSelectedBlockId] = useState<string>('opening');
  const [layoutPanelOpen, setLayoutPanelOpen] = useState(false);
  const [layoutPanelScrolled, setLayoutPanelScrolled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingPrintedIds, setPendingPrintedIds] = useState<string[]>([]);
  const [printJob, setPrintJob] = useState<
    | { kind: 'labels'; sheets: LabelSheet<Guest>[] }
    | { kind: 'calibration' }
    | null
  >(null);
  const [viewportWidth, setViewportWidth] = useState(1280);
  const [sheetPreviewWidth, setSheetPreviewWidth] = useState<number | null>(null);
  const [singlePreviewWidth, setSinglePreviewWidth] = useState<number | null>(null);
  const sheetPreviewRef = useRef<HTMLDivElement | null>(null);
  const singlePreviewRef = useRef<HTMLDivElement | null>(null);
  const layoutPanelBodyRef = useRef<HTMLDivElement | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSettings = useRef<LabelProjectSettings | null>(null);

  useEffect(() => {
    setActiveTab('pratinjau');
    setSelectedBlockId('opening');
    setLayoutPanelOpen(false);
  }, [projectId]);

  useEffect(() => {
    setLayoutPanelScrolled(false);
    if (layoutPanelBodyRef.current) {
      layoutPanelBodyRef.current.scrollTop = 0;
    }
  }, [layoutPanelOpen, activeTab, projectId]);

  const handleLayoutPanelScroll = (event: UIEvent<HTMLDivElement>) => {
    const nextScrolled = event.currentTarget.scrollTop > 4;
    setLayoutPanelScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
  };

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

  useEffect(() => {
    if (!mounted || !project || guests === undefined || settings === null) return;
    const targets: Array<{
      element: HTMLDivElement | null;
      setter: (width: number) => void;
    }> = [
      { element: sheetPreviewRef.current, setter: setSheetPreviewWidth },
      { element: singlePreviewRef.current, setter: setSinglePreviewWidth },
    ];
    const observers: ResizeObserver[] = [];
    for (const { element, setter } of targets) {
      if (!element) continue;
      const sync = () => setter(measureInnerWidth(element));
      sync();
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(sync);
        observer.observe(element);
        observers.push(observer);
      }
    }
    return () => {
      for (const observer of observers) observer.disconnect();
    };
  }, [mounted, activeTab, project, guests, settings]);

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
      downloadBytes(
        bytes,
        `label-${sanitizeDownloadFilename(project?.name, 'tamu')}.pdf`,
      );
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
        <p {...stylex.props(styles.loadingText)}>Memuat halaman label…</p>
      </main>
    );
  }
  if (project === null) {
    return (
      <main {...stylex.props(styles.page)}>
        <HeaderPage
          title="Label"
          description="Atur ukuran, tata letak, dan pencetakan stiker label nama tamu."
          back={
            <BackLink to="/" aria-label="Kembali ke daftar proyek">
              <ArrowLeft size={16} aria-hidden="true" />
              <span>Daftar Proyek</span>
            </BackLink>
          }
        />
        <EmptyState title="Proyek tidak ditemukan" />
      </main>
    );
  }

  const geometry = settings.geometry;
  const appearance = settings.appearance;
  const geometryError = validateGeometry(geometry);
  const fallbackSheetWidth = Math.max(120, Math.min(viewportWidth, 1080) - 96);
  const sheetAvailablePx = Math.max(
    80,
    (sheetPreviewWidth !== null && sheetPreviewWidth > 0
      ? sheetPreviewWidth
      : fallbackSheetWidth) - 4,
  );
  const scale = fitPreviewScale(geometry.sheetWidthMm, sheetAvailablePx, 2.6);
  const font = LABEL_FONTS.find((item) => item.value === appearance.fontId);
  const measure = canvasMeasure(font?.cssFamily ?? 'serif');

  const blocks: LabelLayoutBlock[] =
    appearance.blocks && appearance.blocks.length > 0
      ? appearance.blocks
      : defaultLabelBlocks();
  const resolvedSelectedIndex = blocks.findIndex((block) => block.id === selectedBlockId);
  const selectedBlockIndex = resolvedSelectedIndex >= 0 ? resolvedSelectedIndex : 0;
  const selectedBlock = blocks[selectedBlockIndex] ?? blocks[0]!;
  const resolvedTextColor = safeHexColor(appearance.textColor, '#292019');
  const darkPreviewBacking = isLightHexColor(resolvedTextColor);

  const sampleGuest: Guest = guests[0] ?? {
    id: 'sample-label-guest',
    projectId,
    name: 'Bapak Andi Saputra',
    greeting: '',
    address: 'Jalan Melati No. 12',
    order: 0,
    printed: false,
    linkCode: 'sample',
  };
  const fallbackSingleWidth = Math.max(120, Math.min(viewportWidth, 560) - 108);
  const singleAvailablePx = Math.max(
    80,
    (singlePreviewWidth !== null && singlePreviewWidth > 0
      ? singlePreviewWidth
      : fallbackSingleWidth) - 4,
  );
  const singleScale = fitPreviewScale(geometry.labelWidthMm, singleAvailablePx, 4.2);

  function updateBlocks(nextBlocks: LabelLayoutBlock[]) {
    updateSettings({
      ...settings!,
      appearance: {
        ...appearance,
        blocks: nextBlocks,
      },
    });
  }

  function updateBlock(id: string, patch: Partial<LabelLayoutBlock>) {
    updateBlocks(
      blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)),
    );
  }

  function moveBlock(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    const [moved] = next.splice(index, 1);
    if (!moved) return;
    next.splice(target, 0, moved);
    updateBlocks(next);
  }

  function addCustomBlock() {
    const id = `custom-${crypto.randomUUID()}`;
    updateBlocks([
      ...blocks,
      {
        id,
        kind: 'custom',
        text: 'Teks baru',
        visible: true,
        sizeRatio: 0.72,
        bold: false,
        align: 'inherit',
        maxLines: 2,
      },
    ]);
    setSelectedBlockId(id);
  }

  function removeCustomBlock(id: string) {
    const next = blocks.filter((block) => block.id !== id);
    updateBlocks(next);
    if (selectedBlock?.id === id && next[0]) {
      setSelectedBlockId(next[0].id);
    }
  }

  function resetLayoutToDefault() {
    const defaults = defaultLabelBlocks();
    updateSettings({
      ...settings!,
      appearance: {
        ...appearance,
        blocks: defaults,
        paddingXMm: 2.5,
        paddingYMm: 1.5,
        lineHeight: 1.25,
        verticalAlign: 'middle',
      },
    });
    if (defaults[0]) setSelectedBlockId(defaults[0].id);
    showToast('Tata letak label dikembalikan ke bawaan.', 'success');
  }

  const numberField = (
    label: string,
    value: number,
    onChange: (value: number) => void,
    step = 0.5,
    unit?: string,
  ) => (
    <TextField
      compact
      label={label}
      unit={unit}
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
        <Alert variant="success">
          <p>
            Tandai {pendingPrintedIds.length} tamu yang barusan dicetak sebagai sudah
            dicetak?
          </p>
          <div {...stylex.props(styles.toolbar)}>
            <Button
              variant="primary"
              onClick={() => {
                void markGuestsPrinted(db, pendingPrintedIds).then(() => {
                  setPendingPrintedIds([]);
                  showToast('Tamu ditandai sudah dicetak.', 'success');
                });
              }}
            >
              Ya, Tandai Sudah Dicetak
            </Button>
            <Button onClick={() => setPendingPrintedIds([])}>Tidak Usah</Button>
          </div>
        </Alert>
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
          <Tabs
            items={[...LABEL_TABS]}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="Bagian pengaturan label"
          />

          {activeTab === 'pratinjau' ? (
          <Card title="Pratinjau Lembar">
            <div {...stylex.props(labelStyles.sheetNav)}>
              <button
                type="button"
                aria-label="Lembar sebelumnya"
                title="Lembar sebelumnya"
                disabled={sheetIndex <= 0}
                onClick={() => setSheetIndex(Math.max(0, sheetIndex - 1))}
                {...stylex.props(
                  componentStyles.button,
                  componentStyles.buttonSmall,
                  labelStyles.sheetNavButton,
                )}
              >
                <ChevronLeft size={18} aria-hidden="true" />
                <span {...stylex.props(labelStyles.sheetNavLabel)}>Sebelumnya</span>
              </button>
              <span {...stylex.props(labelStyles.sheetNavCounter)}>
                Lembar {sheets.length === 0 ? 0 : Math.min(sheetIndex + 1, sheets.length)}{' '}
                dari {sheets.length}
              </span>
              <button
                type="button"
                aria-label="Lembar berikutnya"
                title="Lembar berikutnya"
                disabled={sheetIndex >= sheets.length - 1}
                onClick={() => setSheetIndex(Math.min(sheets.length - 1, sheetIndex + 1))}
                {...stylex.props(
                  componentStyles.button,
                  componentStyles.buttonSmall,
                  labelStyles.sheetNavButton,
                )}
              >
                <span {...stylex.props(labelStyles.sheetNavLabel)}>Berikutnya</span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            </div>
            <div ref={sheetPreviewRef} {...stylex.props(labelStyles.previewWrap)}>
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
                        {...stylex.props(
                          labelStyles.labelBox,
                          labelStyles.labelBoxOutline,
                          darkPreviewBacking ? labelStyles.paperDarkPreview : null,
                        )}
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
              {darkPreviewBacking
                ? ' Latar stiker pratinjau digelapkan agar warna teks terang terbaca.'
                : ''}
            </p>
          </Card>
          ) : null}

          {activeTab === 'tata-letak' ? (
          <Card
            title="Tata Letak Label"
            subtitle="Atur urutan baris, posisi teks, jarak tepi dalam stiker, atau tambah baris teks bebas."
          >
            <div
              {...stylex.props(
                editorStyles.layout,
                !layoutPanelOpen && editorStyles.layoutFull,
                labelStyles.singlePreviewLayout,
              )}
            >
              <div ref={singlePreviewRef} {...stylex.props(labelStyles.singlePreviewWrap)}>
                <div {...stylex.props(labelStyles.singlePreviewCornerAction)}>
                  <IconButton
                    variant={layoutPanelOpen ? 'primary' : 'secondary'}
                    label={
                      layoutPanelOpen
                        ? 'Tutup panel posisi dan jarak'
                        : 'Buka panel posisi dan jarak'
                    }
                    aria-pressed={layoutPanelOpen}
                    icon={<Settings size={18} aria-hidden="true" />}
                    onClick={() => setLayoutPanelOpen((open) => !open)}
                  />
                </div>
                <div
                  {...stylex.props(
                    labelStyles.singleSticker,
                    darkPreviewBacking ? labelStyles.paperDarkPreview : null,
                  )}
                  style={{
                    width: geometry.labelWidthMm * singleScale,
                    height: geometry.labelHeightMm * singleScale,
                  }}
                >
                  <LabelContent
                    guest={sampleGuest}
                    settings={settings}
                    xMm={0}
                    yMm={0}
                    scale={singleScale}
                    measure={measure}
                    showBad
                  />
                </div>
                <p {...stylex.props(labelStyles.hint, labelStyles.singlePreviewHint)}>
                  Pratinjau 1 stiker memakai contoh &quot;{sampleGuest.name}&quot;.
                  {darkPreviewBacking
                    ? ' Latar pratinjau digelapkan agar teks warna terang terbaca.'
                    : ''}
                </p>
              </div>

              <aside
                {...stylex.props(
                  editorStyles.panel,
                  !layoutPanelOpen && editorStyles.panelHidden,
                )}
                aria-label="Panel posisi dan jarak label"
              >
                <div
                  {...stylex.props(
                    editorStyles.panelHeader,
                    layoutPanelScrolled && editorStyles.panelHeaderFixed,
                  )}
                >
                  <h2
                    {...stylex.props(
                      editorStyles.panelTitle,
                      layoutPanelScrolled && editorStyles.panelTitleFixed,
                    )}
                  >
                    <span {...stylex.props(editorStyles.panelTitleIcon)}>
                      <Settings size={18} aria-hidden="true" />
                    </span>
                    <span {...stylex.props(editorStyles.panelTitleText)}>
                      Posisi &amp; Jarak
                    </span>
                  </h2>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    shape="circle"
                    label="Tutup panel posisi dan jarak"
                    icon={<X size={18} aria-hidden="true" />}
                    onClick={() => setLayoutPanelOpen(false)}
                  />
                </div>
                <div
                  ref={layoutPanelBodyRef}
                  onScroll={handleLayoutPanelScroll}
                  {...stylex.props(editorStyles.panelBody)}
                >
                <div {...stylex.props(labelStyles.singlePanelFields)}>
                  <SelectField
                    compact
                    label="Posisi vertikal"
                    id="layout-vertical-align"
                    value={appearance.verticalAlign ?? 'middle'}
                    onChange={(event) =>
                      updateSettings({
                        ...settings,
                        appearance: {
                          ...appearance,
                          verticalAlign: event.target.value as LabelVerticalAlign,
                        },
                      })
                    }
                  >
                    <option value="top">Atas</option>
                    <option value="middle">Tengah</option>
                    <option value="bottom">Bawah</option>
                  </SelectField>
                  {numberField(
                    'Jarak tepi samping',
                    appearance.paddingXMm ?? 2.5,
                    (value) =>
                      updateSettings({
                        ...settings,
                        appearance: {
                          ...appearance,
                          paddingXMm: Number.isFinite(value) ? Math.max(0, Math.min(20, value)) : 0,
                        },
                      }),
                    0.5,
                    'mm',
                  )}
                  {numberField(
                    'Jarak tepi atas/bawah',
                    appearance.paddingYMm ?? 1.5,
                    (value) =>
                      updateSettings({
                        ...settings,
                        appearance: {
                          ...appearance,
                          paddingYMm: Number.isFinite(value) ? Math.max(0, Math.min(20, value)) : 0,
                        },
                      }),
                    0.5,
                    'mm',
                  )}
                  {numberField(
                    'Jarak antarbaris',
                    appearance.lineHeight ?? 1.25,
                    (value) =>
                      updateSettings({
                        ...settings,
                        appearance: {
                          ...appearance,
                          lineHeight:
                            Number.isFinite(value) && value > 0
                              ? Math.max(0.9, Math.min(2.5, value))
                              : 1.25,
                        },
                      }),
                    0.05,
                  )}
                </div>
                </div>
              </aside>
            </div>

            <div {...stylex.props(labelStyles.blockTabsWrap)}>
              <Tabs
                size="xs"
                ariaLabel="Pilih blok teks label"
                value={selectedBlock.id}
                onChange={setSelectedBlockId}
                items={blocks.map((block) => ({
                  value: block.id,
                  label: blockTabLabel(block, blocks),
                }))}
                trailing={
                  <button
                    type="button"
                    title="Tambah baris teks baru"
                    aria-label="Tambah baris teks baru"
                    onClick={addCustomBlock}
                    {...stylex.props(labelStyles.tabAddButton)}
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>Teks</span>
                  </button>
                }
              />
            </div>

            <div {...stylex.props(labelStyles.blockList)}>
              {(() => {
                const block = selectedBlock;
                const index = selectedBlockIndex;
                return (
                  <div
                    key={block.id}
                    {...stylex.props(
                      labelStyles.blockCard,
                      !block.visible ? labelStyles.blockCardHidden : null,
                    )}
                  >
                    <div {...stylex.props(labelStyles.blockHeader)}>
                      <div {...stylex.props(labelStyles.blockTitleWrap)}>
                        <span {...stylex.props(labelStyles.blockTitle)}>
                          {index + 1}. {LABEL_BLOCK_LABELS[block.kind]}
                        </span>
                        {!block.visible ? <Badge>Disembunyikan</Badge> : null}
                      </div>
                      <div {...stylex.props(labelStyles.blockActions)}>
                        <IconButton
                          label={`Geser ${LABEL_BLOCK_LABELS[block.kind]} ke atas`}
                          disabled={index === 0}
                          onClick={() => moveBlock(index, -1)}
                          icon={<ArrowUp size={16} aria-hidden="true" />}
                        />
                        <IconButton
                          label={`Geser ${LABEL_BLOCK_LABELS[block.kind]} ke bawah`}
                          disabled={index === blocks.length - 1}
                          onClick={() => moveBlock(index, 1)}
                          icon={<ArrowDown size={16} aria-hidden="true" />}
                        />
                        <IconButton
                          label={
                            block.visible
                              ? `Sembunyikan ${LABEL_BLOCK_LABELS[block.kind]}`
                              : `Tampilkan ${LABEL_BLOCK_LABELS[block.kind]}`
                          }
                          onClick={() => updateBlock(block.id, { visible: !block.visible })}
                          icon={
                            block.visible ? (
                              <Eye size={16} aria-hidden="true" />
                            ) : (
                              <EyeOff size={16} aria-hidden="true" />
                            )
                          }
                        />
                        {block.kind === 'custom' ? (
                          <IconButton
                            label="Hapus teks tambahan"
                            onClick={() => removeCustomBlock(block.id)}
                            icon={<Trash2 size={16} aria-hidden="true" />}
                          />
                        ) : null}
                      </div>
                    </div>

                    {block.kind === 'opening' ? (
                      <TextField
                        compact
                        label="Isi teks pembuka"
                        id={`block-text-${block.id}`}
                        type="text"
                        value={appearance.openingText}
                        onChange={(event) =>
                          updateSettings({
                            ...settings,
                            appearance: { ...appearance, openingText: event.target.value },
                          })
                        }
                        placeholder="Contoh: Kepada Yth."
                      />
                    ) : block.kind === 'greeting' ? (
                      <TextField
                        compact
                        label="Sapaan bawaan"
                        id={`block-text-${block.id}`}
                        type="text"
                        value={appearance.greetingText}
                        onChange={(event) =>
                          updateSettings({
                            ...settings,
                            appearance: { ...appearance, greetingText: event.target.value },
                          })
                        }
                        placeholder="Contoh: Bapak/Ibu/Saudara/i"
                      />
                    ) : block.kind === 'address' ? (
                      <TextField
                        compact
                        label="Teks pengganti bila alamat kosong"
                        id={`block-text-${block.id}`}
                        type="text"
                        value={block.text}
                        onChange={(event) => updateBlock(block.id, { text: event.target.value })}
                        placeholder="Kosong = di Tempat"
                      />
                    ) : block.kind === 'custom' ? (
                      <TextField
                        compact
                        label="Isi teks tambahan"
                        id={`block-text-${block.id}`}
                        type="text"
                        value={block.text}
                        onChange={(event) => updateBlock(block.id, { text: event.target.value })}
                        placeholder="Contoh: Harap dibawa saat acara"
                      />
                    ) : null}

                    <div {...stylex.props(labelStyles.blockControlsGrid)}>
                      <SelectField
                        compact
                        label="Rata teks"
                        id={`block-align-${block.id}`}
                        value={block.align}
                        onChange={(event) =>
                          updateBlock(block.id, {
                            align: event.target.value as LabelBlockAlign,
                          })
                        }
                      >
                        <option value="inherit">Ikuti bawaan</option>
                        <option value="left">Kiri</option>
                        <option value="center">Tengah</option>
                        <option value="right">Kanan</option>
                      </SelectField>
                      <TextField
                        compact
                        label="Ukuran proporsi"
                        id={`block-ratio-${block.id}`}
                        type="number"
                        step={0.05}
                        min={0.4}
                        max={2.5}
                        value={Number.isFinite(block.sizeRatio) ? block.sizeRatio : ''}
                        onChange={(event) => {
                          const val = Number(event.target.value);
                          if (Number.isFinite(val) && val > 0) {
                            updateBlock(block.id, {
                              sizeRatio: Math.max(0.4, Math.min(2.5, val)),
                            });
                          }
                        }}
                      />
                      <div {...stylex.props(labelStyles.blockFlagRow)}>
                        <CheckboxField
                          label="Tebal"
                          checked={block.bold}
                          onChange={(checked) => updateBlock(block.id, { bold: checked })}
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div {...stylex.props(labelStyles.layoutToolbar)}>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus size={16} aria-hidden="true" />}
                onClick={addCustomBlock}
              >
                Tambah Teks
              </Button>
              <Button
                size="sm"
                leftIcon={<RotateCcw size={16} aria-hidden="true" />}
                onClick={resetLayoutToDefault}
              >
                Kembalikan Bawaan
              </Button>
            </div>
          </Card>
          ) : null}

          {activeTab === 'cetak' ? (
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
              <SelectField compact label="Profil printer" id="printer-profile"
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
                'Mulai dari label ke-',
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
                undefined,
              )}
            </div>
            <p {...stylex.props(labelStyles.hint)}>
              Posisi mulai 1 = label pertama di pojok kiri atas. Saat dialog cetak
              browser terbuka: pilih ukuran kertas sesuai lembar stiker (
              {geometry.sheetWidthMm} × {geometry.sheetHeightMm} mm), skala 100%, dan
              matikan pilihan &quot;Sesuaikan ke halaman&quot; (fit to page) agar posisi
              label tidak bergeser.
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
          ) : null}

          {activeTab === 'ukuran' ? (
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
              {numberField(
                'Lebar label',
                geometry.labelWidthMm,
                (value) =>
                  updateSettings({
                    ...settings,
                    geometry: { ...geometry, labelWidthMm: value },
                  }),
                0.5,
                'mm',
              )}
              {numberField(
                'Tinggi label',
                geometry.labelHeightMm,
                (value) =>
                  updateSettings({
                    ...settings,
                    geometry: { ...geometry, labelHeightMm: value },
                  }),
                0.5,
                'mm',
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
              {numberField(
                'Lebar lembar',
                geometry.sheetWidthMm,
                (value) =>
                  updateSettings({
                    ...settings,
                    geometry: { ...geometry, sheetWidthMm: value },
                  }),
                0.5,
                'mm',
              )}
              {numberField(
                'Tinggi lembar',
                geometry.sheetHeightMm,
                (value) =>
                  updateSettings({
                    ...settings,
                    geometry: { ...geometry, sheetHeightMm: value },
                  }),
                0.5,
                'mm',
              )}
              {numberField(
                'Margin kiri',
                geometry.marginLeftMm,
                (value) =>
                  updateSettings({
                    ...settings,
                    geometry: { ...geometry, marginLeftMm: value },
                  }),
                0.1,
                'mm',
              )}
              {numberField(
                'Margin atas',
                geometry.marginTopMm,
                (value) =>
                  updateSettings({
                    ...settings,
                    geometry: { ...geometry, marginTopMm: value },
                  }),
                0.1,
                'mm',
              )}
              {numberField(
                'Jarak mendatar',
                geometry.gapXMm,
                (value) =>
                  updateSettings({ ...settings, geometry: { ...geometry, gapXMm: value } }),
                0.1,
                'mm',
              )}
              {numberField(
                'Jarak menurun',
                geometry.gapYMm,
                (value) =>
                  updateSettings({ ...settings, geometry: { ...geometry, gapYMm: value } }),
                0.1,
                'mm',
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
          ) : null}

          {activeTab === 'tampilan' ? (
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
                'Ukuran huruf nama',
                appearance.baseFontSizePt,
                (value) =>
                  updateSettings({
                    ...settings,
                    appearance: { ...appearance, baseFontSizePt: value },
                  }),
                0.5,
                'pt',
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
                  <option value="right">Kanan</option>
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
                compact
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
          ) : null}

          {activeTab === 'kalibrasi' ? (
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
          ) : null}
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
  const rawInk = safeHexColor(appearance.textColor, '#292019');
  const isLightInk = isLightHexColor(rawInk);
  const darkPreview = scale !== null && isLightInk && !bad;
  const inkColor = scale !== null && bad && isLightInk ? '#93000a' : rawInk;

  return (
    <div
      {...stylex.props(
        labelStyles.labelBox,
        darkPreview ? labelStyles.paperDarkPreview : null,
        bad ? labelStyles.labelBoxBad : null,
      )}
      style={{
        left: unit(xMm),
        top: unit(yMm),
        width: unit(geometry.labelWidthMm),
        height: unit(geometry.labelHeightMm),
        color: inkColor,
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
              border: `${scale === null ? '0.2mm' : `${Math.max(1, 0.2 * scale)}px`} solid ${inkColor}`,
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
                border: `${scale === null ? '0.15mm' : `${Math.max(1, 0.15 * scale)}px`} solid ${inkColor}`,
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
                    backgroundColor: inkColor,
                  }}
                />
              ))
            : null}
        </>
      ) : null}
      {layout.lines.map((line, index) => {
        const textWidthMm = measure(line.text, line.fontSizePt, line.bold);
        const leftMm =
          line.align === 'center'
            ? (geometry.labelWidthMm - textWidthMm) / 2
            : line.align === 'right'
              ? geometry.labelWidthMm - layout.paddingXMm - textWidthMm
              : layout.paddingXMm;
        return (
          <span
            key={index}
            {...stylex.props(labelStyles.labelText)}
            style={{
              left: unit(leftMm),
              top: unit(line.yOffsetMm),
              color: inkColor,
              fontSize:
                scale === null
                  ? `${line.fontSizePt}pt`
                  : (line.fontSizePt * 25.4 * scale) / 72,
              fontWeight: line.bold ? 700 : 400,
              lineHeight: appearance.lineHeight ?? 1.25,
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
        <TextField compact label="Koreksi mendatar (+ ke kanan)" unit="mm" id="correction-x"
            type="number"
            step={0.1}
            value={correctionX}
            onChange={(event) => setCorrectionX(Number(event.target.value))}
           />
        <TextField compact label="Koreksi menurun (+ ke bawah)" unit="mm" id="correction-y"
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
