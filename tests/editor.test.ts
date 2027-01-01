import QRCode from 'qrcode';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PageElement } from '@/domain/project';
import {
  alignCenter,
  canDrag,
  duplicateElement,
  emptyHistory,
  fitScale,
  mmToPx,
  moveLayer,
  photoCropRect,
  photoTargetSize,
  pushHistory,
  pxToMm,
  redoHistory,
  snapPosition,
  undoHistory,
} from '@/editor/logic';
import { exportBackup, importBackup, parseBackup } from '@/storage/backup';
import { CetakUndangDb } from '@/storage/db';
import { applyTemplate, getProjectDesign } from '@/storage/design';
import {
  addPage,
  deletePage,
  movePage,
  saveAsset,
  savePageElements,
} from '@/storage/editor';
import { createProject } from '@/storage/projects';
import { PAPER_PRESETS } from '@/domain/project';

let dbCounter = 0;
function freshDb(): CetakUndangDb {
  dbCounter += 1;
  return new CetakUndangDb(`cetak-undang-editor-test-${dbCounter}`);
}

function element(partial: Partial<PageElement>): PageElement {
  return {
    id: partial.id ?? 'el-1',
    pageId: 'page-1',
    kind: 'teks',
    xMm: 10,
    yMm: 10,
    widthMm: 40,
    heightMm: 10,
    rotation: 0,
    layer: 1,
    locked: false,
    props: { text: 'Halo' },
    ...partial,
  };
}

describe('konversi mm dan piksel panggung', () => {
  it('bolak-balik persis pada beberapa zoom', () => {
    for (const zoom of [0.4, 1, 1.6, 3]) {
      const scale = fitScale(120, 760) * zoom;
      expect(pxToMm(mmToPx(37.5, scale), scale)).toBeCloseTo(37.5, 10);
      expect(mmToPx(120, scale)).toBeCloseTo(120 * scale, 10);
    }
  });

  it('skala pas layar memuat kertas + ruang bleed', () => {
    const scale = fitScale(120, 660, 12);
    expect((120 + 12) * scale).toBeCloseTo(660, 6);
  });
});

describe('snap dan ratakan tengah', () => {
  it('snap tengah elemen ke garis tengah halaman', () => {
    const result = snapPosition({
      xMm: 39.2, yMm: 80, widthMm: 40, heightMm: 10,
      paperWidthMm: 120, paperHeightMm: 180,
    });
    expect(result.xMm).toBeCloseTo(40, 10);
    expect(result.guideXMm).toBe(60);
  });

  it('snap tepi elemen ke tepi halaman', () => {
    const result = snapPosition({
      xMm: 0.8, yMm: 169.4, widthMm: 40, heightMm: 10,
      paperWidthMm: 120, paperHeightMm: 180,
    });
    expect(result.xMm).toBeCloseTo(0, 10);
    expect(result.guideXMm).toBe(0);
    expect(result.yMm).toBeCloseTo(170, 10);
    expect(result.guideYMm).toBe(180);
  });

  it('tidak snap bila jauh dari garis', () => {
    const result = snapPosition({
      xMm: 22, yMm: 33, widthMm: 40, heightMm: 10,
      paperWidthMm: 120, paperHeightMm: 180,
    });
    expect(result).toEqual({ xMm: 22, yMm: 33, guideXMm: null, guideYMm: null });
  });

  it('ratakan ke tengah halaman', () => {
    const centered = alignCenter(element({ xMm: 3, yMm: 4 }), 120, 180);
    expect(centered.xMm).toBe(40);
    expect(centered.yMm).toBe(85);
  });
});

describe('lapisan, kunci, duplikat', () => {
  const elements = [
    element({ id: 'a', layer: 1 }),
    element({ id: 'b', layer: 2 }),
    element({ id: 'c', layer: 3 }),
  ];

  it('lapisan ke depan dan ke belakang menukar urutan', () => {
    expect(moveLayer(elements, 'a', 'depan').map((el) => el.id)).toEqual(['b', 'a', 'c']);
    expect(moveLayer(elements, 'c', 'belakang').map((el) => el.id)).toEqual(['a', 'c', 'b']);
    expect(moveLayer(elements, 'c', 'depan').map((el) => el.id)).toEqual(['a', 'b', 'c']);
    expect(moveLayer(elements, 'a', 'depan').map((el) => el.layer)).toEqual([1, 2, 3]);
  });

  it('elemen terkunci tidak bisa digeser', () => {
    expect(canDrag(element({ locked: true }))).toBe(false);
    expect(canDrag(element({ locked: false }))).toBe(true);
  });

  it('duplikat bergeser dan tidak terkunci', () => {
    const copy = duplicateElement(element({ locked: true }), 'baru', 9);
    expect(copy.id).toBe('baru');
    expect(copy.xMm).toBe(14);
    expect(copy.locked).toBe(false);
    expect(copy.layer).toBe(9);
  });
});

describe('undo/redo', () => {
  it('undo mengembalikan posisi sebelumnya, redo mengulanginya', () => {
    const awal = [element({ xMm: 10 })];
    const geser = [element({ xMm: 25 })];
    let history = pushHistory(emptyHistory(), awal);
    const undone = undoHistory(history, geser);
    expect(undone?.elements[0]?.xMm).toBe(10);
    history = undone!.history;
    const redone = redoHistory(history, undone!.elements);
    expect(redone?.elements[0]?.xMm).toBe(25);
  });

  it('undo kosong mengembalikan null', () => {
    expect(undoHistory(emptyHistory(), [])).toBeNull();
    expect(redoHistory(emptyHistory(), [])).toBeNull();
  });
});

describe('foto dan QR', () => {
  it('foto besar diperkecil cukup cetak 300 DPI, foto kecil tidak diperbesar', () => {
    const besar = photoTargetSize(6000, 4000, 120, 180);
    expect(Math.max(besar.width, besar.height)).toBe(Math.round((180 / 25.4) * 300));
    expect(besar.width / besar.height).toBeCloseTo(1.5, 2);
    expect(photoTargetSize(800, 600, 120, 180)).toEqual({ width: 800, height: 600 });
  });

  it('kotak potong mengikuti zoom dan geser', () => {
    expect(photoCropRect(1000, 500, 2, 0, 0)).toEqual({
      x: 250, y: 125, width: 500, height: 250,
    });
    expect(photoCropRect(1000, 500, 2, 50, -50)).toEqual({
      x: 500, y: 0, width: 500, height: 250,
    });
    expect(photoCropRect(1000, 500, 1)).toEqual({ x: 0, y: 0, width: 1000, height: 500 });
  });

  it('QR dibuat dari tautan peta', async () => {
    const dataUrl = await QRCode.toDataURL('https://maps.example.com/lokasi', {
      width: 512,
      margin: 1,
    });
    expect(dataUrl.startsWith('data:image/png;base64,')).toBe(true);
    expect(dataUrl.length).toBeGreaterThan(500);
  });
});

describe('penyimpanan editor', () => {
  let database: CetakUndangDb;
  beforeEach(() => {
    database = freshDb();
  });

  async function projectWithTemplate() {
    const project = await createProject(database, {
      name: 'Pernikahan Andi & Sari',
      eventType: 'pernikahan',
      paper: PAPER_PRESETS[0]!,
    });
    await applyTemplate(database, project.id, 'melati-cokelat');
    return project;
  }

  it('elemen yang digeser tersimpan dalam mm dan kembali persis', async () => {
    const project = await projectWithTemplate();
    const design = await getProjectDesign(database, project.id);
    const page = design.pages[0]!;
    const elements = design.elementsByPage.get(page.id)!;
    const moved = elements.map((el, index) =>
      index === 0 ? { ...el, xMm: 12.34, yMm: 56.78, rotation: 15, locked: true } : el,
    );
    await savePageElements(database, project.id, page.id, moved);
    const reloaded = await getProjectDesign(database, project.id);
    const first = reloaded.elementsByPage
      .get(page.id)!
      .find((el) => el.id === moved[0]!.id)!;
    expect(first.xMm).toBe(12.34);
    expect(first.yMm).toBe(56.78);
    expect(first.rotation).toBe(15);
    expect(first.locked).toBe(true);
    expect(reloaded.elementsByPage.get(page.id)).toHaveLength(elements.length);
  });

  it('tambah, urutkan, dan hapus halaman', async () => {
    const project = await projectWithTemplate();
    const added = await addPage(database, project.id, 'Denah');
    let design = await getProjectDesign(database, project.id);
    expect(design.pages.map((page) => page.name)).toEqual([
      'Sampul', 'Isi', 'Penutup', 'Denah',
    ]);
    const moved = await movePage(database, project.id, added.id, 'sebelum');
    expect(moved.map((page) => page.name)).toEqual(['Sampul', 'Isi', 'Denah', 'Penutup']);
    await deletePage(database, project.id, added.id);
    design = await getProjectDesign(database, project.id);
    expect(design.pages.map((page) => page.order)).toEqual([1, 2, 3]);
  });

  it('cadangan memuat foto dan elemen hasil editor, pulih di DB bersih', async () => {
    const project = await projectWithTemplate();
    const design = await getProjectDesign(database, project.id);
    const page = design.pages[0]!;
    const asset = await saveAsset(
      database,
      project.id,
      'data:image/jpeg;base64,CONTOH',
      'foto-mempelai.jpg',
    );
    const photoElement: PageElement = {
      id: 'foto-1',
      pageId: page.id,
      kind: 'gambar',
      xMm: 30,
      yMm: 40,
      widthMm: 60,
      heightMm: 45,
      rotation: 0,
      layer: 99,
      locked: false,
      props: { assetId: asset.id, frame: 'lengkung', cropZoom: 1.5 },
    };
    await savePageElements(database, project.id, page.id, [
      ...(design.elementsByPage.get(page.id) ?? []),
      photoElement,
    ]);

    const backup = await exportBackup(database);
    const other = freshDb();
    await importBackup(other, parseBackup(JSON.stringify(backup)));
    const restoredAssets = await other.assets.toArray();
    expect(restoredAssets).toHaveLength(1);
    expect(restoredAssets[0]?.dataUrl).toBe('data:image/jpeg;base64,CONTOH');
    const restored = await getProjectDesign(other, project.id);
    const restoredPhoto = restored.elementsByPage
      .get(page.id)!
      .find((el) => el.id === 'foto-1');
    expect(restoredPhoto?.props).toMatchObject({ assetId: asset.id, frame: 'lengkung' });
  });
});
