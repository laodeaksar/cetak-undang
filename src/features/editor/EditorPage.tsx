import { Link } from '@tanstack/react-router';
import * as stylex from '@stylexjs/stylex';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Group, Layer, Line, Rect, Stage, Transformer } from 'react-konva';
import type Konva from 'konva';
import QRCode from 'qrcode';
import { normalizeEventData } from '@/domain/eventData';
import type { PageElement, Project, ProjectAsset, ProjectPage } from '@/domain/project';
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
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [message, setMessage] = useState('');
  const [ornamentKind, setOrnamentKind] = useState<OrnamentKind>('bunga');
  const [panelOpen, setPanelOpen] = useState(true);
  const histories = useRef(new Map<string, PageHistory>());
  const [, setHistoryTick] = useState(0);
  const nodeRefs = useRef(new Map<string, Konva.Node>());
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyPages = useRef(new Map<string, PageElement[]>());
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMounted(true);
    if (window.innerWidth <= 860) setPanelOpen(false);
  }, []);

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

  const scheduleSave = useCallback(
    (pageId: string, next: PageElement[]) => {
      dirtyPages.current.set(pageId, next);
      setSaveState('saving');
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        const entries = [...dirtyPages.current.entries()];
        dirtyPages.current.clear();
        void Promise.all(
          entries.map(([id, els]) => savePageElements(db, projectId, id, els)),
        )
          .then(() => setSaveState('saved'))
          .catch(() => setSaveState('idle'));
      }, 600);
    },
    [projectId],
  );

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
      <main {...stylex.props(editorStyles.page)}>
        <p>Memuat editor…</p>
      </main>
    );
  }
  if (project === null || !paper) {
    return (
      <main {...stylex.props(editorStyles.page)}>
        <p>
          <Link to="/" {...stylex.props(styles.link)}>← Kembali ke daftar proyek</Link>
        </p>
        <div {...stylex.props(styles.emptyState)}>
          <p><strong>Proyek tidak ditemukan.</strong></p>
        </div>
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
    const bitmap = await createImageBitmap(file).catch(() => null);
    const objectUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new window.Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = objectUrl;
    }).catch(() => null);
    const sourceWidth = bitmap?.width ?? img?.naturalWidth ?? 0;
    const sourceHeight = bitmap?.height ?? img?.naturalHeight ?? 0;
    if (!sourceWidth || !sourceHeight) {
      setMessage('Foto tidak bisa dibaca. Coba file gambar lain.');
      URL.revokeObjectURL(objectUrl);
      return;
    }
    const target = photoTargetSize(sourceWidth, sourceHeight, paper!.widthMm, paper!.heightMm);
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(bitmap ?? img!, 0, 0, target.width, target.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    URL.revokeObjectURL(objectUrl);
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

  async function handleDeletePage() {
    if (!activePage) return;
    if (!window.confirm(`Hapus halaman "${activePage.name}" beserta semua elemennya?`)) return;
    await deletePage(db, projectId, activePage.id);
    const rest = pages.filter((page) => page.id !== activePage.id);
    setPages(rest.map((page, i) => ({ ...page, order: i + 1 })));
    setActivePageId(rest[0]?.id ?? null);
    setSelectedId(null);
  }

  async function handleMovePage(direction: 'sebelum' | 'sesudah') {
    if (!activePage) return;
    const next = await movePage(db, projectId, activePage.id, direction);
    setPages(next);
  }

  const selectedProps = selected ? propsOf(selected) : null;

  return (
    <main {...stylex.props(editorStyles.page)}>
      <p>
        <Link to="/proyek/$id" params={{ id: project.id }} {...stylex.props(styles.link)}>
          ← Kembali ke ringkasan proyek
        </Link>
      </p>
      <div {...stylex.props(editorStyles.header)}>
        <h1 {...stylex.props(editorStyles.title)}>Editor Desain</h1>
        <span {...stylex.props(styles.meta)}>
          {project.name} · {paper.label} ({paper.widthMm} × {paper.heightMm} mm)
        </span>
        <span {...stylex.props(styles.spacer)} />
        <Link
          to="/proyek/$id/ekspor"
          params={{ id: project.id }}
          {...stylex.props(styles.button, styles.buttonSmall)}
        >
          Ekspor Undangan
        </Link>
        <span {...stylex.props(styles.saveStatus)} role="status">
          {saveState === 'saving'
            ? 'Menyimpan…'
            : saveState === 'saved'
              ? 'Tersimpan otomatis'
              : 'Tersimpan otomatis di browser ini'}
        </span>
      </div>

      {message ? <p {...stylex.props(styles.warning)}>{message}</p> : null}

      {pages.length === 0 ? (
        <div {...stylex.props(styles.emptyState)}>
          <p><strong>Belum ada halaman desain.</strong></p>
          <p>Pilih template dulu, atau mulai dari halaman kosong.</p>
          <div {...stylex.props(styles.toolbar)}>
            <Link
              to="/proyek/$id/template"
              params={{ id: project.id }}
              {...stylex.props(styles.button, styles.buttonPrimary)}
            >
              Galeri Template
            </Link>
            <button type="button" {...stylex.props(styles.button)} onClick={() => void handleAddPage()}>
              Buat Halaman Kosong
            </button>
          </div>
        </div>
      ) : (
        <>
          <div {...stylex.props(editorStyles.toolbar)}>
            <div {...stylex.props(editorStyles.toolbarGroup)}>
              <span {...stylex.props(editorStyles.toolbarLabel)}>Tambah</span>
              <button type="button" {...stylex.props(styles.button, styles.buttonSmall)} onClick={addText}>
                Teks
              </button>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonSmall)}
                onClick={() => photoInputRef.current?.click()}
              >
                Foto
              </button>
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
              <button type="button" {...stylex.props(styles.button, styles.buttonSmall)} onClick={() => addShape('garis')}>
                Garis
              </button>
              <button type="button" {...stylex.props(styles.button, styles.buttonSmall)} onClick={() => addShape('kotak')}>
                Kotak
              </button>
              <button type="button" {...stylex.props(styles.button, styles.buttonSmall)} onClick={() => addShape('lingkaran')}>
                Lingkaran
              </button>
              <select
                aria-label="Pilih ornamen"
                value={ornamentKind}
                onChange={(event) => setOrnamentKind(event.target.value as OrnamentKind)}
                {...stylex.props(editorStyles.input)}
                style={{ width: 'auto' }}
              >
                {ORNAMENTS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
              <button type="button" {...stylex.props(styles.button, styles.buttonSmall)} onClick={addOrnament}>
                Ornamen
              </button>
              <button type="button" {...stylex.props(styles.button, styles.buttonSmall)} onClick={() => void addQr()}>
                QR Peta
              </button>
            </div>
            <div {...stylex.props(editorStyles.toolbarGroup)}>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonSmall)}
                disabled={history.past.length === 0}
                onClick={doUndo}
              >
                Urungkan
              </button>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonSmall)}
                disabled={history.future.length === 0}
                onClick={doRedo}
              >
                Ulangi
              </button>
              <button
                type="button"
                aria-label="Perkecil tampilan"
                {...stylex.props(styles.button, styles.buttonSmall)}
                onClick={() => setZoom((value) => Math.max(0.4, round2(value - 0.2)))}
              >
                −
              </button>
              <span {...stylex.props(editorStyles.zoomValue)}>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                aria-label="Perbesar tampilan"
                {...stylex.props(styles.button, styles.buttonSmall)}
                onClick={() => setZoom((value) => Math.min(3, round2(value + 0.2)))}
              >
                +
              </button>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonSmall)}
                onClick={() => setZoom(1)}
              >
                Pas Layar
              </button>
              <button
                type="button"
                {...stylex.props(styles.button, styles.buttonSmall)}
                onClick={() => setPanelOpen((open) => !open)}
              >
                {panelOpen ? 'Tutup Panel' : 'Panel Properti'}
              </button>
              <label {...stylex.props(editorStyles.checkRow)} style={{ marginBottom: 0 }}>
                <input
                  type="checkbox"
                  checked={showGuides}
                  onChange={(event) => setShowGuides(event.target.checked)}
                />
                Garis bantu
              </label>
            </div>
          </div>

          <div {...stylex.props(editorStyles.layout)}>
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
                {pages.map((page) => (
                  <button
                    key={page.id}
                    type="button"
                    {...stylex.props(
                      editorStyles.pageTab,
                      page.id === activePageId && editorStyles.pageTabActive,
                    )}
                    onClick={() => {
                      setActivePageId(page.id);
                      setSelectedId(null);
                    }}
                  >
                    {page.name}
                  </button>
                ))}
                <button
                  type="button"
                  {...stylex.props(styles.button, styles.buttonSmall)}
                  onClick={() => void handleAddPage()}
                >
                  + Halaman
                </button>
              </div>
            </div>

            <aside
              {...stylex.props(
                editorStyles.panel,
                !panelOpen && editorStyles.panelHiddenMobile,
              )}
              aria-label="Panel properti"
            >
              {selected && selectedProps ? (
                <>
                  <h2 {...stylex.props(editorStyles.panelTitle)}>
                    Elemen {selected.kind === 'teks'
                      ? 'Teks'
                      : selected.kind === 'gambar'
                        ? 'Foto'
                        : selected.kind === 'qr'
                          ? 'Kode QR'
                          : selected.kind === 'ornamen'
                            ? 'Ornamen'
                            : 'Bentuk'}
                  </h2>
                  {selectedProps.fieldKey ? (
                    <span {...stylex.props(editorStyles.badge)}>
                      {selectedProps.manualOverride ? 'Diubah manual' : 'Isian otomatis'}
                    </span>
                  ) : null}
                  {selected.locked ? (
                    <p {...stylex.props(editorStyles.panelHint)}>
                      Elemen terkunci: tidak bisa digeser atau diubah ukurannya.
                    </p>
                  ) : null}

                  {selected.kind === 'teks' ? (
                    <>
                      <div {...stylex.props(editorStyles.field)}>
                        <label htmlFor="el-text" {...stylex.props(editorStyles.fieldLabel)}>
                          Isi teks
                        </label>
                        <textarea
                          id="el-text"
                          rows={3}
                          {...stylex.props(editorStyles.textarea)}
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
                      </div>
                      {selectedProps.fieldKey && selectedProps.manualOverride ? (
                        <button
                          type="button"
                          {...stylex.props(styles.button, styles.buttonSmall)}
                          onClick={() =>
                            void resetElementText(db, project.id, selected.id).then(async () => {
                              const design = await getProjectDesign(db, projectId);
                              setElementsByPage(design.elementsByPage);
                            })
                          }
                        >
                          Kembalikan Otomatis
                        </button>
                      ) : null}
                      <div {...stylex.props(editorStyles.row)}>
                        <div {...stylex.props(editorStyles.field, editorStyles.rowField)}>
                          <label htmlFor="el-font" {...stylex.props(editorStyles.fieldLabel)}>
                            Font
                          </label>
                          <select
                            id="el-font"
                            {...stylex.props(editorStyles.input)}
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
                          </select>
                        </div>
                        <div {...stylex.props(editorStyles.field, editorStyles.rowField)}>
                          <label htmlFor="el-font-size" {...stylex.props(editorStyles.fieldLabel)}>
                            Ukuran huruf (mm)
                          </label>
                          <input
                            id="el-font-size"
                            type="number"
                            step="0.1"
                            min="1"
                            {...stylex.props(editorStyles.input)}
                            value={selectedProps.fontSizeMm ?? 3.6}
                            onChange={(event) =>
                              updateElement(selected.id, {}, {
                                fontSizeMm: Number(event.target.value) || 3.6,
                              })
                            }
                          />
                        </div>
                        <div {...stylex.props(editorStyles.field, editorStyles.rowField)}>
                          <label htmlFor="el-color" {...stylex.props(editorStyles.fieldLabel)}>
                            Warna
                          </label>
                          <input
                            id="el-color"
                            type="color"
                            {...stylex.props(editorStyles.input)}
                            value={selectedProps.color ?? '#292019'}
                            onChange={(event) =>
                              updateElement(selected.id, {}, { color: event.target.value })
                            }
                          />
                        </div>
                      </div>
                      <div {...stylex.props(editorStyles.checkRow)}>
                        <label>
                          <input
                            type="checkbox"
                            checked={selectedProps.bold ?? false}
                            onChange={(event) =>
                              updateElement(selected.id, {}, { bold: event.target.checked })
                            }
                          />{' '}
                          Tebal
                        </label>
                        <label>
                          <input
                            type="checkbox"
                            checked={selectedProps.italic ?? false}
                            onChange={(event) =>
                              updateElement(selected.id, {}, { italic: event.target.checked })
                            }
                          />{' '}
                          Miring
                        </label>
                        <label>
                          Rata{' '}
                          <select
                            aria-label="Rata teks"
                            value={selectedProps.align ?? 'center'}
                            onChange={(event) =>
                              updateElement(selected.id, {}, {
                                align: event.target.value as ElementProps['align'],
                              })
                            }
                          >
                            <option value="left">Kiri</option>
                            <option value="center">Tengah</option>
                            <option value="right">Kanan</option>
                          </select>
                        </label>
                      </div>
                      <div {...stylex.props(editorStyles.row)}>
                        <div {...stylex.props(editorStyles.field, editorStyles.rowField)}>
                          <label htmlFor="el-line-height" {...stylex.props(editorStyles.fieldLabel)}>
                            Jarak baris
                          </label>
                          <input
                            id="el-line-height"
                            type="number"
                            step="0.05"
                            min="0.8"
                            max="3"
                            {...stylex.props(editorStyles.input)}
                            value={selectedProps.lineHeight ?? 1.35}
                            onChange={(event) =>
                              updateElement(selected.id, {}, {
                                lineHeight: Number(event.target.value) || 1.35,
                              })
                            }
                          />
                        </div>
                        <div {...stylex.props(editorStyles.field, editorStyles.rowField)}>
                          <label htmlFor="el-letter-spacing" {...stylex.props(editorStyles.fieldLabel)}>
                            Jarak huruf (mm)
                          </label>
                          <input
                            id="el-letter-spacing"
                            type="number"
                            step="0.05"
                            min="0"
                            {...stylex.props(editorStyles.input)}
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
                      <div {...stylex.props(editorStyles.field, editorStyles.rowField)}>
                        <label htmlFor="el-fill" {...stylex.props(editorStyles.fieldLabel)}>
                          Warna isi
                        </label>
                        <input
                          id="el-fill"
                          type="color"
                          {...stylex.props(editorStyles.input)}
                          value={
                            selectedProps.fill && selectedProps.fill !== 'none'
                              ? selectedProps.fill
                              : (selectedProps.color ?? '#7c4a2d')
                          }
                          onChange={(event) =>
                            updateElement(selected.id, {}, {
                              fill: event.target.value,
                              color: event.target.value,
                            })
                          }
                        />
                      </div>
                      <div {...stylex.props(editorStyles.field, editorStyles.rowField)}>
                        <label htmlFor="el-stroke" {...stylex.props(editorStyles.fieldLabel)}>
                          Warna garis
                        </label>
                        <input
                          id="el-stroke"
                          type="color"
                          {...stylex.props(editorStyles.input)}
                          value={selectedProps.stroke ?? '#7c4a2d'}
                          onChange={(event) =>
                            updateElement(selected.id, {}, { stroke: event.target.value })
                          }
                        />
                      </div>
                      <div {...stylex.props(editorStyles.field, editorStyles.rowField)}>
                        <label htmlFor="el-stroke-width" {...stylex.props(editorStyles.fieldLabel)}>
                          Tebal garis (mm)
                        </label>
                        <input
                          id="el-stroke-width"
                          type="number"
                          step="0.1"
                          min="0"
                          {...stylex.props(editorStyles.input)}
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
                      <div {...stylex.props(editorStyles.field)}>
                        <label htmlFor="el-frame" {...stylex.props(editorStyles.fieldLabel)}>
                          Bingkai foto
                        </label>
                        <select
                          id="el-frame"
                          {...stylex.props(editorStyles.input)}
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
                        </select>
                      </div>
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
                    <div {...stylex.props(editorStyles.field)}>
                      <label htmlFor="el-qr" {...stylex.props(editorStyles.fieldLabel)}>
                        Isi kode QR (tautan peta)
                      </label>
                      <input
                        id="el-qr"
                        type="url"
                        {...stylex.props(editorStyles.input)}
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
                    </div>
                  ) : null}

                  <div {...stylex.props(editorStyles.row)}>
                    {(
                      [
                        ['xMm', 'Posisi X (mm)'],
                        ['yMm', 'Posisi Y (mm)'],
                        ['widthMm', 'Lebar (mm)'],
                        ['heightMm', 'Tinggi (mm)'],
                        ['rotation', 'Putaran (°)'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key} {...stylex.props(editorStyles.field, editorStyles.rowField)}>
                        <label htmlFor={`el-${key}`} {...stylex.props(editorStyles.fieldLabel)}>
                          {label}
                        </label>
                        <input
                          id={`el-${key}`}
                          type="number"
                          step="0.5"
                          {...stylex.props(editorStyles.input)}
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

                  <div {...stylex.props(editorStyles.toolbar)}>
                    <button
                      type="button"
                      {...stylex.props(styles.button, styles.buttonSmall)}
                      onClick={() =>
                        commit(
                          elements.map((element) =>
                            element.id === selected.id
                              ? alignCenter(element, paper.widthMm, paper.heightMm)
                              : element,
                          ),
                        )
                      }
                    >
                      Ratakan ke Tengah
                    </button>
                    <button
                      type="button"
                      {...stylex.props(styles.button, styles.buttonSmall)}
                      onClick={() => commit(moveLayer(elements, selected.id, 'depan'))}
                    >
                      Lapisan ke Depan
                    </button>
                    <button
                      type="button"
                      {...stylex.props(styles.button, styles.buttonSmall)}
                      onClick={() => commit(moveLayer(elements, selected.id, 'belakang'))}
                    >
                      Lapisan ke Belakang
                    </button>
                    <button
                      type="button"
                      {...stylex.props(styles.button, styles.buttonSmall)}
                      onClick={() =>
                        updateElement(selected.id, { locked: !selected.locked })
                      }
                    >
                      {selected.locked ? 'Buka Kunci' : 'Kunci Elemen'}
                    </button>
                    <button
                      type="button"
                      {...stylex.props(styles.button, styles.buttonSmall)}
                      onClick={() => {
                        const copy = duplicateElement(
                          selected,
                          crypto.randomUUID(),
                          nextLayer(),
                        );
                        commit([...elements, copy]);
                        setSelectedId(copy.id);
                      }}
                    >
                      Duplikat
                    </button>
                    <button
                      type="button"
                      {...stylex.props(styles.button, styles.buttonSmall, styles.buttonDanger)}
                      onClick={() => {
                        commit(elements.filter((element) => element.id !== selected.id));
                        setSelectedId(null);
                      }}
                    >
                      Hapus Elemen
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h2 {...stylex.props(editorStyles.panelTitle)}>
                    Halaman {activePage?.name}
                  </h2>
                  <p {...stylex.props(editorStyles.panelHint)}>
                    Ketuk elemen di kanvas untuk mengubahnya, atau tambah elemen baru dari
                    tombol di atas kanvas. Geser elemen sampai menempel ke garis tengah/tepi
                    untuk snap.
                  </p>
                  {activePage ? (
                    <>
                      <div {...stylex.props(editorStyles.field)}>
                        <label htmlFor="page-name" {...stylex.props(editorStyles.fieldLabel)}>
                          Nama halaman
                        </label>
                        <input
                          id="page-name"
                          type="text"
                          {...stylex.props(editorStyles.input)}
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
                      <div {...stylex.props(editorStyles.field)}>
                        <label htmlFor="page-bg" {...stylex.props(editorStyles.fieldLabel)}>
                          Warna latar halaman
                        </label>
                        <input
                          id="page-bg"
                          type="color"
                          {...stylex.props(editorStyles.input)}
                          value={activePage.backgroundColor ?? '#ffffff'}
                          onChange={(event) => {
                            const backgroundColor = event.target.value;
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
                      <div {...stylex.props(editorStyles.toolbar)}>
                        <button
                          type="button"
                          {...stylex.props(styles.button, styles.buttonSmall)}
                          onClick={() => void handleMovePage('sebelum')}
                        >
                          Geser Halaman ke Depan
                        </button>
                        <button
                          type="button"
                          {...stylex.props(styles.button, styles.buttonSmall)}
                          onClick={() => void handleMovePage('sesudah')}
                        >
                          Geser Halaman ke Belakang
                        </button>
                        <button
                          type="button"
                          {...stylex.props(styles.button, styles.buttonSmall, styles.buttonDanger)}
                          onClick={() => void handleDeletePage()}
                        >
                          Hapus Halaman
                        </button>
                      </div>
                    </>
                  ) : null}
                </>
              )}
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
