import * as stylex from '@stylexjs/stylex';
import { useCallback, useEffect, useMemo, useRef, useState, type UIEvent } from 'react';
import { Group, Layer, Line, Rect, Stage, Transformer } from 'react-konva';
import type Konva from 'konva';
import QRCode from 'qrcode';
import { normalizeEventData } from '@/domain/eventData';
import type { PageElement, Project, ProjectAsset, ProjectPage } from '@/domain/project';
import { isSafeRasterImageMime } from '@/domain/safety';
import type { ElementProps, OrnamentKind, ShapeKind, TextFont } from '@/domain/template';
import {
  alignCenter,
  clampElementSize,
  duplicateElement,
  emptyHistory,
  fitScale,
  moveLayer,
  photoTargetSize,
  pushHistory,
  redoHistory,
  snapPosition,
  sortByLayer,
  undoHistory,
  type PageHistory,
} from '@/editor/logic';
import { db } from '@/storage/db';
import { getProjectDesign, resetElementText } from '@/storage/design';
import {
  addPage,
  deletePage,
  getProjectAssets,
  movePage,
  renamePage,
  saveAsset,
  savePageElements,
} from '@/storage/editor';
import { styles } from '@/styles/shared';
import { editorStyles } from '@/styles/editor';
import { FONT_DEFS } from '@/export/fonts';
import { CanvasElement } from './CanvasElement';
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  ArrowRight,
  Bold,
  BringToFront,
  Circle,
  Copy,
  FileDown,
  FileText,
  Grid3x3,
  ImagePlus,
  Italic,
  Lock,
  LockOpen,
  Maximize2,
  Minus,
  PanelRight,
  Plus,
  QrCode,
  Redo2,
  RotateCcw,
  SendToBack,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  Alert,
  BackLink,
  Badge,
  Button,
  ColorPickerField,
  EmptyState,
  HeaderPage,
  IconButton,
  LinkButton,
  PopoverSelect,
  SelectField,
  Tabs,
  TextAreaField,
  TextField,
  useConfirm,
  useSyncSaveStatus,
  type SaveStatusState,
} from '@/components';

const PAD_MM = 6;
const ORNAMENTS: { value: OrnamentKind; label: string }[] = [
  { value: 'bunga', label: 'Bunga' },
  { value: 'daun', label: 'Daun' },
  { value: 'bintang', label: 'Bintang' },
  { value: 'kubah', label: 'Kubah' },
  { value: 'cincin', label: 'Cincin' },
  { value: 'sudut', label: 'Sudut' },
];

function propsOf(element: PageElement): ElementProps {
  return element.props as ElementProps;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function elementPanelIcon(kind: PageElement['kind']) {
  switch (kind) {
    case 'teks':
      return <Type size={18} aria-hidden="true" />;
    case 'gambar':
      return <ImagePlus size={18} aria-hidden="true" />;
    case 'qr':
      return <QrCode size={18} aria-hidden="true" />;
    case 'ornamen':
      return <Sparkles size={18} aria-hidden="true" />;
    default:
      return <Square size={18} aria-hidden="true" />;
  }
}

export function EditorPage({ projectId }: { projectId: string }) {
  const [mounted, setMounted] = useState(false);
  const [project, setProject] = useState<Project | null | undefined>(undefined);
  const [pages, setPages] = useState<ProjectPage[]>([]);
  const [elementsByPage, setElementsByPage] = useState<Map<string, PageElement[]>>(new Map());
  const [assets, setAssets] = useState<ProjectAsset[]>([]);
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [containerWidth, setContainerWidth] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(800);
  const [showGuides, setShowGuides] = useState(true);
  const [snapGuides, setSnapGuides] = useState<{ x: number | null; y: number | null }>({
    x: null,
    y: null,
  });
  const [saveState, setSaveState] = useState<SaveStatusState>('idle');
  const [message, setMessage] = useState('');
  const confirm = useConfirm();
  const [ornamentKind, setOrnamentKind] = useState<OrnamentKind>('bunga');
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelScrolled, setPanelScrolled] = useState(false);
  const histories = useRef(new Map<string, PageHistory>());
  const [, setHistoryTick] = useState(0);
  const nodeRefs = useRef(new Map<string, Konva.Node>());
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyPages = useRef(new Map<string, PageElement[]>());
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const panelBodyRef = useRef<HTMLDivElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setPanelScrolled(false);
    if (panelBodyRef.current) {
      panelBodyRef.current.scrollTop = 0;
    }
  }, [panelOpen, selectedId, activePageId]);

  const handlePanelBodyScroll = useCallback((event: UIEvent<HTMLDivElement>) => {
    const nextScrolled = event.currentTarget.scrollTop > 4;
    setPanelScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
  }, []);

  useSyncSaveStatus(
    saveState,
    saveState === 'saved' ? 'Tersimpan otomatis di browser ini' : undefined,
  );

  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    void (async () => {
      const found = (await db.projects.get(projectId)) ?? null;
      if (cancelled) return;
      setProject(found);
      if (!found) return;
      const design = await getProjectDesign(db, projectId);
      const projectAssets = await getProjectAssets(db, projectId);
      if (cancelled) return;
      setPages(design.pages);
      setElementsByPage(design.elementsByPage);
      setAssets(projectAssets);
      setActivePageId(design.pages[0]?.id ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, [mounted, projectId]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const observer = new ResizeObserver(() => setContainerWidth(wrap.clientWidth - 20));
    observer.observe(wrap);
    setContainerWidth(wrap.clientWidth - 20);
    const onResize = () => setViewportHeight(window.innerHeight);
    onResize();
    window.addEventListener('resize', onResize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, [mounted, project, pages.length]);

  const activePage = pages.find((page) => page.id === activePageId) ?? null;
  const elements = useMemo(
    () => (activePageId ? sortByLayer(elementsByPage.get(activePageId) ?? []) : []),
    [elementsByPage, activePageId],
  );
  const selected = elements.find((element) => element.id === selectedId) ?? null;
  const paper = project?.paper;
  const scale = paper
    ? Math.min(
        fitScale(paper.widthMm, containerWidth, PAD_MM * 2),
        Math.max(
          0.2,
          (viewportHeight * (containerWidth > 0 && containerWidth < 560 ? 0.52 : 0.72)) /
            (paper.heightMm + PAD_MM * 2),
        ),
      ) * zoom
    : 2;
  const history = activePageId
    ? (histories.current.get(activePageId) ?? emptyHistory())
    : emptyHistory();

  const flushPendingSaves = useCallback(() => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (dirtyPages.current.size === 0) return;
    const entries = [...dirtyPages.current.entries()];
    dirtyPages.current.clear();
    void Promise.all(
      entries.map(([id, els]) => savePageElements(db, projectId, id, els)),
    )
      .then(() => setSaveState('saved'))
      .catch(() => setSaveState('idle'));
  }, [projectId]);

  const scheduleSave = useCallback(
    (pageId: string, next: PageElement[]) => {
      dirtyPages.current.set(pageId, next);
      setSaveState('saving');
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveTimer.current = null;
        flushPendingSaves();
      }, 600);
    },
    [flushPendingSaves],
  );

  useEffect(() => {
    const onPageHide = () => flushPendingSaves();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      flushPendingSaves();
    };
  }, [flushPendingSaves]);

  /** Terapkan elemen baru pada halaman aktif, catat riwayat, autosave. */
  const commit = useCallback(
    (next: PageElement[], recordHistory = true) => {
      if (!activePageId) return;
      const previous = elementsByPage.get(activePageId) ?? [];
      if (recordHistory) {
        histories.current.set(
          activePageId,
          pushHistory(histories.current.get(activePageId) ?? emptyHistory(), previous),
        );
        setHistoryTick((tick) => tick + 1);
      }
      setElementsByPage((map) => new Map(map).set(activePageId, next));
      scheduleSave(activePageId, next);
    },
    [activePageId, elementsByPage, scheduleSave],
  );

  const updateElement = useCallback(
    (id: string, patch: Partial<PageElement>, propsPatch?: Partial<ElementProps>) => {
      commit(
        elements.map((element) =>
          element.id === id
            ? {
                ...element,
                ...patch,
                props: propsPatch
                  ? ({ ...propsOf(element), ...propsPatch } as Record<string, unknown>)
                  : element.props,
              }
            : element,
        ),
      );
    },
    [commit, elements],
  );

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;
    const node = selectedId ? nodeRefs.current.get(selectedId) : undefined;
    transformer.nodes(node && selected && !selected.locked ? [node] : []);
    transformer.getLayer()?.batchDraw();
  }, [selectedId, selected, elements, scale, activePageId]);

  if (!mounted || project === undefined) {
    return (
      <main {...stylex.props(styles.page)}>
        <p {...stylex.props(styles.loadingText)}>Memuat editor…</p>
      </main>
    );
  }
  if (project === null || !paper) {
    return (
      <main {...stylex.props(styles.page)}>
        <HeaderPage
          title="Editor"
          description="Ubah tata letak, teks, foto, dan ornamen undangan."
          showProjectMenu={false}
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

  const mapLink = normalizeEventData(project.eventType, project.eventData).mapLink;
  const stageWidth = (paper.widthMm + PAD_MM * 2) * scale;
  const stageHeight = (paper.heightMm + PAD_MM * 2) * scale;

  function nextLayer(): number {
    return elements.reduce((max, element) => Math.max(max, element.layer), 0) + 1;
  }

  function addElement(element: Omit<PageElement, 'id' | 'pageId' | 'layer' | 'locked' | 'rotation'> & Partial<Pick<PageElement, 'rotation'>>) {
    if (!activePageId) return;
    const created: PageElement = {
      ...element,
      id: crypto.randomUUID(),
      pageId: activePageId,
      layer: nextLayer(),
      locked: false,
      rotation: element.rotation ?? 0,
    };
    commit([...elements, created]);
    setSelectedId(created.id);
    setPanelOpen(true);
  }

  function addText() {
    addElement({
      kind: 'teks',
      xMm: paper!.widthMm / 2 - 30,
      yMm: paper!.heightMm / 2 - 6,
      widthMm: 60,
      heightMm: 12,
      props: {
        text: 'Teks baru',
        fontFamily: 'serif',
        fontSizeMm: 5,
        color: project!.theme.primaryColor || '#292019',
        align: 'center',
        bold: false,
        italic: false,
        letterSpacingMm: 0,
        lineHeight: 1.35,
      } as Record<string, unknown>,
    });
  }

  function addShape(shape: ShapeKind) {
    const isLine = shape === 'garis';
    addElement({
      kind: 'bentuk',
      xMm: paper!.widthMm / 2 - 20,
      yMm: paper!.heightMm / 2 - (isLine ? 0.3 : 15),
      widthMm: 40,
      heightMm: isLine ? 0.6 : 30,
      props: {
        shape,
        fill: shape === 'kotak' || shape === 'lingkaran' ? 'none' : project!.theme.primaryColor,
        stroke: project!.theme.primaryColor,
        strokeWidthMm: 0.4,
      } as Record<string, unknown>,
    });
  }

  function addOrnament() {
    addElement({
      kind: 'ornamen',
      xMm: paper!.widthMm / 2 - 12,
      yMm: paper!.heightMm / 2 - 12,
      widthMm: 24,
      heightMm: 24,
      props: {
        ornament: ornamentKind,
        color: project!.theme.primaryColor || '#7c4a2d',
      } as Record<string, unknown>,
    });
  }

  async function addQr() {
    const value = mapLink.trim();
    if (!value) {
      setMessage('Tautan peta masih kosong. Isi dulu di Data Acara, lalu tambah QR lagi.');
      return;
    }
    const qrDataUrl = await QRCode.toDataURL(value, { width: 512, margin: 1 });
    addElement({
      kind: 'qr',
      xMm: paper!.widthMm / 2 - 11,
      yMm: paper!.heightMm / 2 - 11,
      widthMm: 22,
      heightMm: 22,
      props: { qrValue: value, qrDataUrl } as Record<string, unknown>,
    });
    setMessage('');
  }

  async function handlePhoto(file: File) {
    if (!isSafeRasterImageMime(file.type)) {
      setMessage('Format foto tidak didukung. Pilih foto berformat JPG, PNG, WebP, atau GIF.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setMessage('Ukuran foto terlalu besar (maksimal 15 MB). Pilih foto yang lebih kecil.');
      return;
    }
    const bitmap = await createImageBitmap(file).catch(() => null);
    const objectUrl = URL.createObjectURL(file);
    let dataUrl: string | null = null;
    let target = { width: 0, height: 0 };
    try {
      const img = bitmap
        ? null
        : await new Promise<HTMLImageElement>((resolve, reject) => {
            const image = new window.Image();
            image.onload = () => resolve(image);
            image.onerror = reject;
            image.src = objectUrl;
          }).catch(() => null);
      const sourceWidth = bitmap?.width ?? img?.naturalWidth ?? 0;
      const sourceHeight = bitmap?.height ?? img?.naturalHeight ?? 0;
      if (!sourceWidth || !sourceHeight) {
        setMessage('Foto tidak bisa dibaca. Coba file gambar lain.');
        return;
      }
      target = photoTargetSize(sourceWidth, sourceHeight, paper!.widthMm, paper!.heightMm);
      const canvas = document.createElement('canvas');
      canvas.width = target.width;
      canvas.height = target.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setMessage('Browser tidak bisa memproses foto saat ini. Coba lagi.');
        return;
      }
      // Isi latar putih agar gambar PNG transparan tidak menjadi hitam saat disimpan ke JPEG.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, target.width, target.height);
      ctx.drawImage(bitmap ?? img!, 0, 0, target.width, target.height);
      dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    } finally {
      bitmap?.close();
      URL.revokeObjectURL(objectUrl);
    }
    if (!dataUrl) return;
    const asset = await saveAsset(db, projectId, dataUrl, file.name);
    setAssets((list) => [...list, asset]);
    const widthMm = Math.min(60, paper!.widthMm - 24);
    const heightMm = widthMm * (target.height / target.width);
    addElement({
      kind: 'gambar',
      xMm: (paper!.widthMm - widthMm) / 2,
      yMm: Math.max(8, (paper!.heightMm - heightMm) / 2),
      widthMm,
      heightMm,
      props: {
        assetId: asset.id,
        frame: 'kotak',
        cropZoom: 1,
        cropOffsetX: 0,
        cropOffsetY: 0,
      } as Record<string, unknown>,
    });
    setMessage(
      `Foto ditambahkan (${target.width} × ${target.height} piksel, diperkecil otomatis untuk cetak).`,
    );
  }

  function handleDragMove(element: PageElement, node: Konva.Node) {
    const snapped = snapPosition({
      xMm: node.x() / scale,
      yMm: node.y() / scale,
      widthMm: element.widthMm,
      heightMm: element.heightMm,
      paperWidthMm: paper!.widthMm,
      paperHeightMm: paper!.heightMm,
    });
    node.x(snapped.xMm * scale);
    node.y(snapped.yMm * scale);
    setSnapGuides({ x: snapped.guideXMm, y: snapped.guideYMm });
  }

  function handleDragEnd(element: PageElement, node: Konva.Node) {
    setSnapGuides({ x: null, y: null });
    updateElement(element.id, {
      xMm: round2(node.x() / scale),
      yMm: round2(node.y() / scale),
    });
  }

  function handleTransformEnd(element: PageElement, node: Konva.Node) {
    const size = clampElementSize(
      element.widthMm * node.scaleX(),
      element.heightMm * node.scaleY(),
    );
    node.scaleX(1);
    node.scaleY(1);
    updateElement(element.id, {
      xMm: round2(node.x() / scale),
      yMm: round2(node.y() / scale),
      widthMm: round2(size.widthMm),
      heightMm: round2(size.heightMm),
      rotation: round2(node.rotation()),
    });
  }

  function doUndo() {
    if (!activePageId) return;
    const result = undoHistory(history, elements);
    if (!result) return;
    histories.current.set(activePageId, result.history);
    setHistoryTick((tick) => tick + 1);
    setElementsByPage((map) => new Map(map).set(activePageId, result.elements));
    scheduleSave(activePageId, result.elements);
  }

  function doRedo() {
    if (!activePageId) return;
    const result = redoHistory(history, elements);
    if (!result) return;
    histories.current.set(activePageId, result.history);
    setHistoryTick((tick) => tick + 1);
    setElementsByPage((map) => new Map(map).set(activePageId, result.elements));
    scheduleSave(activePageId, result.elements);
  }

  async function handleAddPage() {
    const page = await addPage(db, projectId, undefined, activePage?.backgroundColor ?? '#ffffff');
    setPages((list) => [...list, page]);
    setElementsByPage((map) => new Map(map).set(page.id, []));
    setActivePageId(page.id);
    setSelectedId(null);
  }

  async function handleDeletePage(pageToDelete: ProjectPage) {
    const ok = await confirm({
      title: 'Hapus halaman ini?',
      description: `Halaman "${pageToDelete.name}" beserta semua elemen di dalamnya akan dihapus permanen dari proyek ini.`,
      confirmLabel: 'Ya, Hapus Halaman',
      variant: 'danger',
    });
    if (!ok) return;
    dirtyPages.current.delete(pageToDelete.id);
    await deletePage(db, projectId, pageToDelete.id);
    const rest = pages.filter((page) => page.id !== pageToDelete.id);
    setPages(rest.map((page, i) => ({ ...page, order: i + 1 })));
    setActivePageId(rest[0]?.id ?? null);
    setSelectedId(null);
    setPanelOpen(false);
  }

  async function handleMovePage(direction: 'sebelum' | 'sesudah') {
    if (!activePage) return;
    const next = await movePage(db, projectId, activePage.id, direction);
    setPages(next);
  }

  const selectedProps = selected ? propsOf(selected) : null;

  return (
    <div
      {...stylex.props(
        editorStyles.pageShell,
        panelOpen && pages.length > 0 && editorStyles.pageShellWithSidebar,
      )}
    >
    <main {...stylex.props(editorStyles.page)}>
      <HeaderPage
        title="Editor"
        back={
          <BackLink
            to="/proyek/$id"
            params={{ id: project.id }}
            aria-label="Kembali ke ringkasan proyek"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Ringkasan Proyek</span>
          </BackLink>
        }
        description={`${project.name} · ${paper.label} (${paper.widthMm} × ${paper.heightMm} mm)`}
        actions={
          <LinkButton
            variant="primary"
            size="sm"
            leftIcon={<FileDown size={16} aria-hidden="true" />}
            to="/proyek/$id/ekspor"
            params={{ id: project.id }}
          >
            Ekspor
          </LinkButton>
        }
      />

      {message ? <Alert variant="warning">{message}</Alert> : null}

      {pages.length === 0 ? (
        <EmptyState
          title="Belum ada halaman desain"
          description="Pilih template dulu, atau mulai dari halaman kosong."
          action={
            <>
              <LinkButton variant="primary" to="/proyek/$id/template" params={{ id: project.id }}>
                Galeri Template
              </LinkButton>
              <Button onClick={() => void handleAddPage()}>Buat Halaman Kosong</Button>
            </>
          }
        />
      ) : (
        <>
          <div {...stylex.props(editorStyles.toolbar)}>
            <div {...stylex.props(editorStyles.toolbarGroup)} role="group" aria-label="Tambah elemen">
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Tambah teks"
                icon={<Type size={16} aria-hidden="true" />}
                onClick={addText}
              />
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Tambah foto"
                icon={<ImagePlus size={16} aria-hidden="true" />}
                onClick={() => photoInputRef.current?.click()}
              />
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                aria-label="Unggah foto"
                {...stylex.props(editorStyles.hiddenInput)}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void handlePhoto(file);
                }}
              />
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Tambah garis"
                icon={<Minus size={16} aria-hidden="true" />}
                onClick={() => addShape('garis')}
              />
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Tambah kotak"
                icon={<Square size={16} aria-hidden="true" />}
                onClick={() => addShape('kotak')}
              />
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Tambah lingkaran"
                icon={<Circle size={16} aria-hidden="true" />}
                onClick={() => addShape('lingkaran')}
              />
              <PopoverSelect
                autoWidth
                size="xs"
                ariaLabel="Pilih ornamen"
                title="Pilih jenis ornamen"
                popoverTitle="Pilih ornamen"
                value={ornamentKind}
                onChange={(event) => setOrnamentKind(event.target.value as OrnamentKind)}
              >
                {ORNAMENTS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </PopoverSelect>
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Tambah ornamen"
                icon={<Sparkles size={16} aria-hidden="true" />}
                onClick={addOrnament}
              />
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Tambah QR peta"
                icon={<QrCode size={16} aria-hidden="true" />}
                onClick={() => void addQr()}
              />
            </div>

            <div {...stylex.props(editorStyles.toolbarGroup)} role="group" aria-label="Kontrol kanvas">
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Urungkan"
                icon={<Undo2 size={16} aria-hidden="true" />}
                disabled={history.past.length === 0}
                onClick={doUndo}
              />
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Ulangi"
                icon={<Redo2 size={16} aria-hidden="true" />}
                disabled={history.future.length === 0}
                onClick={doRedo}
              />
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Perkecil tampilan"
                icon={<ZoomOut size={16} aria-hidden="true" />}
                onClick={() => setZoom((value) => Math.max(0.4, round2(value - 0.2)))}
              />
              <span {...stylex.props(editorStyles.zoomValue)}>{Math.round(zoom * 100)}%</span>
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Perbesar tampilan"
                icon={<ZoomIn size={16} aria-hidden="true" />}
                onClick={() => setZoom((value) => Math.min(3, round2(value + 0.2)))}
              />
              <IconButton
                variant="ghost"
                size="xs"
                shape="square"
                label="Pas layar"
                icon={<Maximize2 size={16} aria-hidden="true" />}
                onClick={() => setZoom(1)}
              />
              <IconButton
                variant={panelOpen ? 'primary' : 'ghost'}
                size="xs"
                shape="square"
                label={panelOpen ? 'Tutup panel properti' : 'Buka panel properti'}
                aria-pressed={panelOpen}
                icon={<PanelRight size={16} aria-hidden="true" />}
                onClick={() => setPanelOpen((open) => !open)}
              />
              <IconButton
                variant={showGuides ? 'primary' : 'ghost'}
                size="xs"
                shape="square"
                label={showGuides ? 'Sembunyikan garis bantu' : 'Tampilkan garis bantu'}
                aria-pressed={showGuides}
                icon={<Grid3x3 size={16} aria-hidden="true" />}
                onClick={() => setShowGuides((value) => !value)}
              />
            </div>
          </div>

          <div
            {...stylex.props(
              editorStyles.layout,
              editorStyles.layoutFull,
            )}
          >
            <div>
              <div ref={wrapRef} {...stylex.props(editorStyles.canvasWrap)}>
                <div {...stylex.props(editorStyles.canvasInner)}>
                  <Stage
                    width={stageWidth}
                    height={stageHeight}
                    onMouseDown={(event) => {
                      if (event.target === event.target.getStage()) setSelectedId(null);
                    }}
                    onTouchStart={(event) => {
                      if (event.target === event.target.getStage()) setSelectedId(null);
                    }}
                  >
                    <Layer>
                      <Group x={PAD_MM * scale} y={PAD_MM * scale}>
                        <Rect
                          x={0}
                          y={0}
                          width={paper.widthMm * scale}
                          height={paper.heightMm * scale}
                          fill={activePage?.backgroundColor ?? '#ffffff'}
                          shadowColor="rgba(41,32,25,0.25)"
                          shadowBlur={12}
                          shadowOffsetY={3}
                          onClick={() => setSelectedId(null)}
                          onTap={() => setSelectedId(null)}
                        />
                        {elements.map((element) => (
                          <CanvasElement
                            key={element.id}
                            element={element}
                            scale={scale}
                            assetDataUrl={
                              propsOf(element).assetId
                                ? assets.find((asset) => asset.id === propsOf(element).assetId)
                                    ?.dataUrl
                                : undefined
                            }
                            onSelect={(id) => {
                              setSelectedId(id);
                              setPanelOpen(true);
                            }}
                            onDragMove={handleDragMove}
                            onDragEnd={handleDragEnd}
                            onTransformEnd={handleTransformEnd}
                            registerNode={(id, node) => {
                              if (node) nodeRefs.current.set(id, node);
                              else nodeRefs.current.delete(id);
                            }}
                          />
                        ))}
                        {showGuides ? (
                          <>
                            <Rect
                              x={-3 * scale}
                              y={-3 * scale}
                              width={(paper.widthMm + 6) * scale}
                              height={(paper.heightMm + 6) * scale}
                              stroke="#b3261e"
                              strokeWidth={1}
                              dash={[5, 5]}
                              listening={false}
                            />
                            <Rect
                              x={5 * scale}
                              y={5 * scale}
                              width={(paper.widthMm - 10) * scale}
                              height={(paper.heightMm - 10) * scale}
                              stroke="#2e7d32"
                              strokeWidth={1}
                              dash={[5, 5]}
                              listening={false}
                            />
                            <Line
                              points={[
                                (paper.widthMm / 2) * scale, 0,
                                (paper.widthMm / 2) * scale, paper.heightMm * scale,
                              ]}
                              stroke="rgba(124,74,45,0.35)"
                              strokeWidth={1}
                              dash={[3, 6]}
                              listening={false}
                            />
                            <Line
                              points={[
                                0, (paper.heightMm / 2) * scale,
                                paper.widthMm * scale, (paper.heightMm / 2) * scale,
                              ]}
                              stroke="rgba(124,74,45,0.35)"
                              strokeWidth={1}
                              dash={[3, 6]}
                              listening={false}
                            />
                          </>
                        ) : null}
                        {snapGuides.x !== null ? (
                          <Line
                            points={[
                              snapGuides.x * scale, -PAD_MM * scale,
                              snapGuides.x * scale, (paper.heightMm + PAD_MM) * scale,
                            ]}
                            stroke="#1565c0"
                            strokeWidth={1.4}
                            listening={false}
                          />
                        ) : null}
                        {snapGuides.y !== null ? (
                          <Line
                            points={[
                              -PAD_MM * scale, snapGuides.y * scale,
                              (paper.widthMm + PAD_MM) * scale, snapGuides.y * scale,
                            ]}
                            stroke="#1565c0"
                            strokeWidth={1.4}
                            listening={false}
                          />
                        ) : null}
                        <Transformer
                          ref={transformerRef}
                          rotateEnabled
                          keepRatio={false}
                          boundBoxFunc={(oldBox, newBox) =>
                            newBox.width < 8 || newBox.height < 8 ? oldBox : newBox
                          }
                        />
                      </Group>
                    </Layer>
                  </Stage>
                </div>
              </div>
              <p {...stylex.props(styles.meta)}>
                Garis merah putus-putus: batas potong (bleed 3 mm). Garis hijau: area aman
                5 mm. Keduanya hanya garis bantu dan tidak ikut tercetak.
              </p>
              <div {...stylex.props(editorStyles.pageTabs)}>
                <Tabs
                  size="xs"
                  ariaLabel="Pilih halaman desain"
                  value={activePage?.id ?? ''}
                  onChange={(nextId) => {
                    setActivePageId(nextId);
                    setSelectedId(null);
                  }}
                  items={pages.map((page) => ({ value: page.id, label: page.name }))}
                  trailing={
                    <button
                      type="button"
                      title="Tambah halaman baru"
                      aria-label="Tambah halaman baru"
                      onClick={() => void handleAddPage()}
                      {...stylex.props(editorStyles.tabAddButton)}
                    >
                      <Plus size={14} aria-hidden="true" />
                      <span>Halaman</span>
                    </button>
                  }
                />
              </div>
            </div>

            <aside
              {...stylex.props(
                editorStyles.panel,
                editorStyles.panelDesktopSidebar,
                !panelOpen && editorStyles.panelHidden,
              )}
              aria-label="Panel properti"
            >
              {selected && selectedProps ? (
                <>
                  <div
                    {...stylex.props(
                      editorStyles.panelHeader,
                      panelScrolled && editorStyles.panelHeaderFixed,
                    )}
                  >
                    <h2
                      {...stylex.props(
                        editorStyles.panelTitle,
                        panelScrolled && editorStyles.panelTitleFixed,
                      )}
                    >
                      <span {...stylex.props(editorStyles.panelTitleIcon)}>
                        {elementPanelIcon(selected.kind)}
                      </span>
                      <span {...stylex.props(editorStyles.panelTitleText)}>
                        Elemen {selected.kind === 'teks'
                          ? 'Teks'
                          : selected.kind === 'gambar'
                            ? 'Foto'
                            : selected.kind === 'qr'
                              ? 'Kode QR'
                              : selected.kind === 'ornamen'
                                ? 'Ornamen'
                                : 'Bentuk'}
                      </span>
                    </h2>
                    <IconButton
                      size="xs"
                      variant="ghost"
                      shape="square"
                      label="Tutup panel properti"
                      icon={<X size={16} aria-hidden="true" />}
                      onClick={() => setPanelOpen(false)}
                    />
                  </div>
                  <div
                    ref={panelBodyRef}
                    onScroll={handlePanelBodyScroll}
                    {...stylex.props(editorStyles.panelBody)}
                  >
                  {selectedProps.fieldKey ? (
                    <div {...stylex.props(editorStyles.panelBadgeRow)}>
                      <Badge variant={selectedProps.manualOverride ? 'warning' : 'neutral'}>
                        {selectedProps.manualOverride ? 'Diubah manual' : 'Isian otomatis'}
                      </Badge>
                      {selected.kind === 'teks' && selectedProps.manualOverride ? (
                        <IconButton
                          size="xs"
                          variant="ghost"
                          shape="square"
                          label="Kembalikan ke teks otomatis"
                          icon={<RotateCcw size={16} aria-hidden="true" />}
                          onClick={() =>
                            void resetElementText(db, project.id, selected.id).then(async () => {
                              const design = await getProjectDesign(db, projectId);
                              setElementsByPage(design.elementsByPage);
                            })
                          }
                        />
                      ) : null}
                    </div>
                  ) : null}
                  {selected.locked ? (
                    <p {...stylex.props(editorStyles.panelHint)}>
                      Elemen terkunci: tidak bisa digeser atau diubah ukurannya.
                    </p>
                  ) : null}

                  {selected.kind === 'teks' ? (
                    <>
                      <TextAreaField
                        label="Isi teks"
                        id="el-text"
                        rows={3}
                        value={selectedProps.text ?? ''}
                        onChange={(event) =>
                          updateElement(selected.id, {}, {
                            text: event.target.value,
                            manualOverride: selectedProps.fieldKey
                              ? true
                              : selectedProps.manualOverride,
                          })
                        }
                      />
                      <SelectField
                        label="Font"
                        id="el-font"
                        value={selectedProps.fontFamily ?? 'serif'}
                        onChange={(event) =>
                          updateElement(selected.id, {}, {
                            fontFamily: event.target.value as TextFont,
                          })
                        }
                      >
                        {FONT_DEFS.map((def) => (
                          <option key={def.id} value={def.id}>
                            {def.label}
                          </option>
                        ))}
                      </SelectField>
                      <div {...stylex.props(editorStyles.textStyleRow)}>
                        <TextField
                          compact
                          id="el-font-size"
                          label="Ukuran"
                          unit="mm"
                          type="number"
                          step="0.1"
                          min="1"
                          value={selectedProps.fontSizeMm ?? 3.6}
                          onChange={(event) =>
                            updateElement(selected.id, {}, {
                              fontSizeMm: Number(event.target.value) || 3.6,
                            })
                          }
                        />
                        <ColorPickerField
                          compact
                          id="el-color"
                          label="Warna"
                          value={selectedProps.color ?? '#292019'}
                          onChange={(color) => updateElement(selected.id, {}, { color })}
                        />
                      </div>
                      <div
                        {...stylex.props(editorStyles.panelIconRow)}
                        role="group"
                        aria-label="Format dan perataan teks"
                      >
                        <IconButton
                          size="xs"
                          shape="square"
                          variant={selectedProps.bold ? 'primary' : 'ghost'}
                          label={selectedProps.bold ? 'Nonaktifkan teks tebal' : 'Teks tebal'}
                          aria-pressed={selectedProps.bold ?? false}
                          icon={<Bold size={16} aria-hidden="true" />}
                          onClick={() =>
                            updateElement(selected.id, {}, { bold: !(selectedProps.bold ?? false) })
                          }
                        />
                        <IconButton
                          size="xs"
                          shape="square"
                          variant={selectedProps.italic ? 'primary' : 'ghost'}
                          label={selectedProps.italic ? 'Nonaktifkan teks miring' : 'Teks miring'}
                          aria-pressed={selectedProps.italic ?? false}
                          icon={<Italic size={16} aria-hidden="true" />}
                          onClick={() =>
                            updateElement(selected.id, {}, { italic: !(selectedProps.italic ?? false) })
                          }
                        />
                        <span {...stylex.props(editorStyles.panelIconDivider)} aria-hidden="true" />
                        <IconButton
                          size="xs"
                          shape="square"
                          variant={(selectedProps.align ?? 'center') === 'left' ? 'primary' : 'ghost'}
                          label="Rata kiri"
                          aria-pressed={(selectedProps.align ?? 'center') === 'left'}
                          icon={<AlignLeft size={16} aria-hidden="true" />}
                          onClick={() => updateElement(selected.id, {}, { align: 'left' })}
                        />
                        <IconButton
                          size="xs"
                          shape="square"
                          variant={(selectedProps.align ?? 'center') === 'center' ? 'primary' : 'ghost'}
                          label="Rata tengah"
                          aria-pressed={(selectedProps.align ?? 'center') === 'center'}
                          icon={<AlignCenter size={16} aria-hidden="true" />}
                          onClick={() => updateElement(selected.id, {}, { align: 'center' })}
                        />
                        <IconButton
                          size="xs"
                          shape="square"
                          variant={(selectedProps.align ?? 'center') === 'right' ? 'primary' : 'ghost'}
                          label="Rata kanan"
                          aria-pressed={(selectedProps.align ?? 'center') === 'right'}
                          icon={<AlignRight size={16} aria-hidden="true" />}
                          onClick={() => updateElement(selected.id, {}, { align: 'right' })}
                        />
                      </div>
                      <div {...stylex.props(editorStyles.row)}>
                        <div {...stylex.props(editorStyles.rowField)}>
                          <TextField
                            compact
                            id="el-line-height"
                            label="Jarak baris"
                            type="number"
                            step="0.05"
                            min="0.8"
                            max="3"
                            value={selectedProps.lineHeight ?? 1.35}
                            onChange={(event) =>
                              updateElement(selected.id, {}, {
                                lineHeight: Number(event.target.value) || 1.35,
                              })
                            }
                          />
                        </div>
                        <div {...stylex.props(editorStyles.rowField)}>
                          <TextField
                            compact
                            id="el-letter-spacing"
                            label="Jarak huruf"
                            unit="mm"
                            type="number"
                            step="0.05"
                            min="0"
                            value={selectedProps.letterSpacingMm ?? 0}
                            onChange={(event) =>
                              updateElement(selected.id, {}, {
                                letterSpacingMm: Number(event.target.value) || 0,
                              })
                            }
                          />
                        </div>
                      </div>
                    </>
                  ) : null}

                  {selected.kind === 'bentuk' || selected.kind === 'ornamen' ? (
                    <div {...stylex.props(editorStyles.row)}>
                      <div {...stylex.props(editorStyles.rowField)}>
                        <ColorPickerField
                          compact
                          id="el-fill"
                          label="Warna isi"
                          value={
                            selectedProps.fill && selectedProps.fill !== 'none'
                              ? selectedProps.fill
                              : (selectedProps.color ?? '#7c4a2d')
                          }
                          onChange={(color) =>
                            updateElement(selected.id, {}, { fill: color, color })
                          }
                        />
                      </div>
                      <div {...stylex.props(editorStyles.rowField)}>
                        <ColorPickerField
                          compact
                          id="el-stroke"
                          label="Warna garis"
                          value={selectedProps.stroke ?? '#7c4a2d'}
                          onChange={(stroke) => updateElement(selected.id, {}, { stroke })}
                        />
                      </div>
                      <div {...stylex.props(editorStyles.rowField)}>
                        <TextField
                          compact
                          id="el-stroke-width"
                          label="Tebal garis"
                          unit="mm"
                          type="number"
                          step="0.1"
                          min="0"
                          value={selectedProps.strokeWidthMm ?? 0.4}
                          onChange={(event) =>
                            updateElement(selected.id, {}, {
                              strokeWidthMm: Number(event.target.value) || 0,
                            })
                          }
                        />
                      </div>
                    </div>
                  ) : null}

                  {selected.kind === 'gambar' ? (
                    <>
                      <SelectField
                        label="Bingkai foto"
                        id="el-frame"
                        value={selectedProps.frame ?? 'kotak'}
                        onChange={(event) =>
                          updateElement(selected.id, {}, {
                            frame: event.target.value as ElementProps['frame'],
                          })
                        }
                      >
                        <option value="kotak">Kotak</option>
                        <option value="lingkaran">Lingkaran</option>
                        <option value="lengkung">Lengkung</option>
                      </SelectField>
                      <div {...stylex.props(editorStyles.field)}>
                        <label htmlFor="el-crop-zoom" {...stylex.props(editorStyles.fieldLabel)}>
                          Potong: perbesar ({(selectedProps.cropZoom ?? 1).toFixed(1)}×)
                        </label>
                        <input
                          id="el-crop-zoom"
                          type="range"
                          min="1"
                          max="3"
                          step="0.1"
                          value={selectedProps.cropZoom ?? 1}
                          onChange={(event) =>
                            updateElement(selected.id, {}, {
                              cropZoom: Number(event.target.value),
                            })
                          }
                        />
                      </div>
                      <div {...stylex.props(editorStyles.row)}>
                        <div {...stylex.props(editorStyles.field, editorStyles.rowField)}>
                          <label htmlFor="el-crop-x" {...stylex.props(editorStyles.fieldLabel)}>
                            Geser potong kiri-kanan
                          </label>
                          <input
                            id="el-crop-x"
                            type="range"
                            min="-50"
                            max="50"
                            step="1"
                            value={selectedProps.cropOffsetX ?? 0}
                            onChange={(event) =>
                              updateElement(selected.id, {}, {
                                cropOffsetX: Number(event.target.value),
                              })
                            }
                          />
                        </div>
                        <div {...stylex.props(editorStyles.field, editorStyles.rowField)}>
                          <label htmlFor="el-crop-y" {...stylex.props(editorStyles.fieldLabel)}>
                            Geser potong atas-bawah
                          </label>
                          <input
                            id="el-crop-y"
                            type="range"
                            min="-50"
                            max="50"
                            step="1"
                            value={selectedProps.cropOffsetY ?? 0}
                            onChange={(event) =>
                              updateElement(selected.id, {}, {
                                cropOffsetY: Number(event.target.value),
                              })
                            }
                          />
                        </div>
                      </div>
                    </>
                  ) : null}

                  {selected.kind === 'qr' ? (
                    <TextField
                      label="Isi kode QR (tautan peta)"
                      id="el-qr"
                      type="url"
                      value={selectedProps.qrValue ?? ''}
                        onChange={(event) => {
                          const value = event.target.value;
                          updateElement(selected.id, {}, { qrValue: value });
                          if (value.trim()) {
                            void QRCode.toDataURL(value.trim(), { width: 512, margin: 1 }).then(
                              (qrDataUrl) =>
                                updateElement(selected.id, {}, { qrDataUrl }),
                            );
                          }
                        }}
                    />
                  ) : null}

                  <div {...stylex.props(editorStyles.row)}>
                    {(
                      [
                        ['xMm', 'Posisi X', 'mm'],
                        ['yMm', 'Posisi Y', 'mm'],
                        ['widthMm', 'Lebar', 'mm'],
                        ['heightMm', 'Tinggi', 'mm'],
                        ['rotation', 'Putaran', '°'],
                      ] as const
                    ).map(([key, label, unit]) => (
                      <div key={key} {...stylex.props(editorStyles.rowField)}>
                        <TextField
                          compact
                          id={`el-${key}`}
                          label={label}
                          unit={unit}
                          type="number"
                          step="0.5"
                          value={round2(selected[key])}
                          onChange={(event) =>
                            updateElement(selected.id, {
                              [key]: Number(event.target.value) || 0,
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <div
                    {...stylex.props(editorStyles.toolbarGroup)}
                    role="group"
                    aria-label="Aksi elemen"
                  >
                    <IconButton
                      size="xs"
                      shape="square"
                      variant="ghost"
                      label="Ratakan ke tengah"
                      icon={<AlignCenterHorizontal size={16} aria-hidden="true" />}
                      onClick={() =>
                        commit(
                          elements.map((element) =>
                            element.id === selected.id
                              ? alignCenter(element, paper.widthMm, paper.heightMm)
                              : element,
                          ),
                        )
                      }
                    />
                    <IconButton
                      size="xs"
                      shape="square"
                      variant="ghost"
                      label="Lapisan ke depan"
                      icon={<BringToFront size={16} aria-hidden="true" />}
                      onClick={() => commit(moveLayer(elements, selected.id, 'depan'))}
                    />
                    <IconButton
                      size="xs"
                      shape="square"
                      variant="ghost"
                      label="Lapisan ke belakang"
                      icon={<SendToBack size={16} aria-hidden="true" />}
                      onClick={() => commit(moveLayer(elements, selected.id, 'belakang'))}
                    />
                    <IconButton
                      size="xs"
                      shape="square"
                      variant={selected.locked ? 'primary' : 'ghost'}
                      label={selected.locked ? 'Buka kunci elemen' : 'Kunci elemen'}
                      aria-pressed={Boolean(selected.locked)}
                      icon={
                        selected.locked ? (
                          <Lock size={16} aria-hidden="true" />
                        ) : (
                          <LockOpen size={16} aria-hidden="true" />
                        )
                      }
                      onClick={() =>
                        updateElement(selected.id, { locked: !selected.locked })
                      }
                    />
                    <IconButton
                      size="xs"
                      shape="square"
                      variant="ghost"
                      label="Duplikat elemen"
                      icon={<Copy size={16} aria-hidden="true" />}
                      onClick={() => {
                        const copy = duplicateElement(
                          selected,
                          crypto.randomUUID(),
                          nextLayer(),
                        );
                        commit([...elements, copy]);
                        setSelectedId(copy.id);
                      }}
                    />
                    <IconButton
                      size="xs"
                      shape="square"
                      variant="ghost-danger"
                      label="Hapus elemen"
                      icon={<Trash2 size={16} aria-hidden="true" />}
                      onClick={() => {
                        commit(elements.filter((element) => element.id !== selected.id));
                        setSelectedId(null);
                      }}
                    />
                  </div>
                  </div>
                </>
              ) : (
                <>
                  <div
                    {...stylex.props(
                      editorStyles.panelHeader,
                      panelScrolled && editorStyles.panelHeaderFixed,
                    )}
                  >
                    <h2
                      {...stylex.props(
                        editorStyles.panelTitle,
                        panelScrolled && editorStyles.panelTitleFixed,
                      )}
                    >
                      <span {...stylex.props(editorStyles.panelTitleIcon)}>
                        <FileText size={18} aria-hidden="true" />
                      </span>
                      <span {...stylex.props(editorStyles.panelTitleText)}>
                        Halaman {activePage?.name}
                      </span>
                    </h2>
                    <IconButton
                      size="xs"
                      variant="ghost"
                      shape="square"
                      label="Tutup panel properti"
                      icon={<X size={16} aria-hidden="true" />}
                      onClick={() => setPanelOpen(false)}
                    />
                  </div>
                  <div
                    ref={panelBodyRef}
                    onScroll={handlePanelBodyScroll}
                    {...stylex.props(editorStyles.panelBody)}
                  >
                  <p {...stylex.props(editorStyles.panelHint)}>
                    Ketuk elemen di kanvas untuk mengubahnya, atau tambah elemen baru dari
                    tombol di atas kanvas. Geser elemen sampai menempel ke garis tengah/tepi
                    untuk snap.
                  </p>
                  {activePage ? (
                    <>
                      <div {...stylex.props(editorStyles.row)}>
                        <div {...stylex.props(editorStyles.rowField)}>
                          <TextField
                            compact
                            label="Nama halaman"
                            id="page-name"
                            type="text"
                            value={activePage.name}
                            onChange={(event) => {
                              const name = event.target.value;
                              setPages((list) =>
                                list.map((page) =>
                                  page.id === activePage.id ? { ...page, name } : page,
                                ),
                              );
                              void renamePage(db, activePage.id, name);
                            }}
                          />
                        </div>
                        <div {...stylex.props(editorStyles.rowField)}>
                          <ColorPickerField
                            compact
                            id="page-bg"
                            label="Warna latar"
                            value={activePage.backgroundColor ?? '#ffffff'}
                            onChange={(backgroundColor) => {
                              setPages((list) =>
                                list.map((page) =>
                                  page.id === activePage.id
                                    ? { ...page, backgroundColor }
                                    : page,
                                ),
                              );
                              void renamePage(db, activePage.id, activePage.name, backgroundColor);
                            }}
                          />
                        </div>
                      </div>
                      <div
                        {...stylex.props(editorStyles.toolbarGroup)}
                        role="group"
                        aria-label="Aksi halaman"
                      >
                        <IconButton
                          size="xs"
                          shape="square"
                          variant="ghost"
                          label="Geser halaman ke depan"
                          icon={<ArrowLeft size={16} aria-hidden="true" />}
                          onClick={() => void handleMovePage('sebelum')}
                        />
                        <IconButton
                          size="xs"
                          shape="square"
                          variant="ghost"
                          label="Geser halaman ke belakang"
                          icon={<ArrowRight size={16} aria-hidden="true" />}
                          onClick={() => void handleMovePage('sesudah')}
                        />
                        <IconButton
                          size="xs"
                          shape="square"
                          variant="ghost-danger"
                          label="Hapus halaman"
                          icon={<Trash2 size={16} aria-hidden="true" />}
                          onClick={() => void handleDeletePage(activePage)}
                        />
                      </div>
                    </>
                  ) : null}
                  </div>
                </>
              )}
            </aside>
          </div>
        </>
      )}
    </main>
    </div>
  );
}
