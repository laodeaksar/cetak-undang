import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  Alert,
  Badge,
  Button,
  Card,
  CheckboxField,
  ColorPickerField,
  ConfirmDialog,
  EmptyState,
  HeaderPage,
  IconButton,
  INVITATION_COLOR_PRESETS,
  Modal,
  PageHeader,
  PopoverSelect,
  PROJECT_NAV_ITEMS,
  parseProjectRoute,
  SaveStatusIndicator,
  SearchInput,
  SelectField,
  StatCard,
  StatGrid,
  Tabs,
  TextAreaField,
  TextField,
  ThemeToggle,
  ToastList,
  UploadField,
  Wordmark,
} from '@/components';

describe('komponen bersama', () => {
  it('Button menampilkan teks, varian ghost, ikon, dan loading menonaktifkan tombol', () => {
    expect(renderToString(<Button variant="primary">Simpan</Button>)).toContain('Simpan');
    const ghostWithIcon = renderToString(
      <Button variant="ghost" leftIcon={<span data-icon="kiri" />}>
        Menu
      </Button>,
    );
    expect(ghostWithIcon).toContain('Menu');
    expect(ghostWithIcon).toContain('data-icon="kiri"');
    const loading = renderToString(<Button loading>Simpan</Button>);
    expect(loading).toContain('Memproses…');
    expect(loading).toContain('disabled');
  });

  it('IconButton menyertakan aria-label dan title untuk aksesibilitas', () => {
    const html = renderToString(
      <IconButton label="Tutup panel" shape="circle" icon={<span>×</span>} />,
    );
    expect(html).toContain('aria-label="Tutup panel"');
    expect(html).toContain('title="Tutup panel"');
  });

  it('TextField menghubungkan label, error, dan helperText', () => {
    const html = renderToString(
      <TextField label="Nama proyek" error="Wajib diisi" helperText="Contoh: Andi" />,
    );
    expect(html).toContain('Nama proyek');
    expect(html).toContain('role="alert"');
    expect(html).toContain('Wajib diisi');
    expect(html).toContain('aria-invalid="true"');
    const labelFor = html.match(/<label[^>]*for="([^"]+)"/)?.[1];
    expect(labelFor).toBeTruthy();
    expect(html).toContain(`id="${labelFor}"`);
  });

  it('SelectField dan TextAreaField menampilkan label, popovertarget, dan isi', () => {
    const select = renderToString(
      <SelectField label="Jenis acara" value="pernikahan" onChange={() => {}}>
        <option value="pernikahan">Pernikahan</option>
        <option value="khitanan">Khitanan</option>
      </SelectField>,
    );
    expect(select).toContain('Jenis acara');
    expect(select).toContain('Pernikahan');
    expect(select).toContain('Khitanan');
    expect(select).toMatch(/popoverTarget="[^"]+-popover"/i);
    expect(select).toContain('popover="auto"');
    expect(select).toContain('role="listbox"');
    expect(select).toContain('role="option"');
    expect(select).toContain('aria-selected="true"');

    const compact = renderToString(
      <PopoverSelect autoWidth ariaLabel="Pilih ornamen" value="daun" onChange={() => {}}>
        <option value="bunga">Bunga</option>
        <option value="daun">Daun</option>
      </PopoverSelect>,
    );
    expect(compact).toMatch(/popoverTarget="[^"]+-popover"/i);
    expect(compact).toContain('popover="auto"');
    expect(compact).toContain('Daun');

    const area = renderToString(<TextAreaField label="Isi teks" value="Halo" readOnly />);
    expect(area).toContain('Isi teks');
    expect(area).toContain('Halo');
  });

  it('ColorPickerField memakai popovertarget dengan palet undangan, input hex, dan pemilih warna bebas', () => {
    const html = renderToString(
      <ColorPickerField id="warna-teks" label="Warna teks" value="#7c4a2d" onChange={() => {}} />,
    );
    expect(html).toContain('Warna teks');
    expect(html).toMatch(/popoverTarget="warna-teks-popover"/i);
    expect(html).toContain('id="warna-teks-popover"');
    expect(html).toContain('popover="auto"');
    expect(html).toContain('#7C4A2D');
    expect(html).toContain('Palet undangan');
    expect(html).toContain('Warna bebas');
    expect(html).toContain('type="color"');
    expect(html).toContain('type="text"');
    expect(html).toContain('Selesai');
    expect(INVITATION_COLOR_PRESETS).toHaveLength(10);
    for (const preset of INVITATION_COLOR_PRESETS) {
      expect(html).toContain(preset.name);
    }
  });

  it('Modal bawaan memakai penempatan responsif (bawah di HP, tengah di desktop) dan mendukung posisi center', () => {
    const closed = renderToString(
      <Modal open={false} title="Judul" onClose={() => {}}>
        Isi
      </Modal>,
    );
    expect(closed).toBe('');
    const responsive = renderToString(
      <Modal open title="Buat Proyek Baru" onClose={() => {}} footer={<Button>Batal</Button>}>
        <p>Form proyek</p>
      </Modal>,
    );
    expect(responsive).toContain('role="dialog"');
    expect(responsive).toContain('aria-modal="true"');
    expect(responsive).toContain('data-modal-placement="responsive"');
    expect(responsive).toContain('Buat Proyek Baru');
    expect(responsive).toContain('aria-label="Tutup dialog"');
    expect(responsive).toContain('Batal');

    const centered = renderToString(
      <Modal open placement="center" title="Dialog Tengah" onClose={() => {}}>
        <p>Selalu di tengah</p>
      </Modal>,
    );
    expect(centered).toContain('data-modal-placement="center"');
    expect(centered).toContain('Dialog Tengah');
  });

  it('ConfirmDialog (useConfirm) selalu memakai modal di tengah layar dengan peran alertdialog', () => {
    expect(
      renderToString(
        <ConfirmDialog open={false} options={null} onCancel={() => {}} onConfirm={() => {}} />,
      ),
    ).toBe('');

    const html = renderToString(
      <ConfirmDialog
        open
        options={{
          title: 'Hapus proyek ini?',
          description: 'Data proyek akan dihapus dari browser ini.',
          detail: 'Tindakan ini tidak bisa dibatalkan.',
          confirmLabel: 'Ya, Hapus',
          cancelLabel: 'Batal',
          variant: 'danger',
        }}
        onCancel={() => {}}
        onConfirm={() => {}}
      />,
    );
    expect(html).toContain('data-modal-placement="center"');
    expect(html).toContain('role="alertdialog"');
    expect(html).toContain('Hapus proyek ini?');
    expect(html).toContain('Data proyek akan dihapus dari browser ini.');
    expect(html).toContain('Tindakan ini tidak bisa dibatalkan.');
    expect(html).toContain('Ya, Hapus');
    expect(html).toContain('Batal');
  });

  it('Badge, Alert, EmptyState, Card dengan subtitle, dan PageHeader menampilkan isi', () => {
    expect(renderToString(<Badge variant="success">Sudah dicetak</Badge>)).toContain(
      'Sudah dicetak',
    );
    expect(renderToString(<Alert variant="error">Gagal</Alert>)).toContain('role="alert"');
    expect(renderToString(<Alert variant="warning">Perhatian</Alert>)).toContain('Perhatian');
    expect(renderToString(<Alert variant="success">Berhasil</Alert>)).toContain('Berhasil');
    const empty = renderToString(
      <EmptyState title="Belum ada tamu." description="Tambahkan dulu." />,
    );
    expect(empty).toContain('Belum ada tamu.');
    expect(empty).toContain('Tambahkan dulu.');
    const card = renderToString(
      <Card title="Cetak" subtitle="Atur ukuran kertas sebelum mencetak">
        Isi kartu
      </Card>,
    );
    expect(card).toContain('Isi kartu');
    expect(card).toContain('Atur ukuran kertas sebelum mencetak');
    const header = renderToString(<PageHeader title="Daftar Tamu" description="Proyek A" />);
    expect(header).toContain('<h1');
    expect(header).toContain('Daftar Tamu');
  });

  it('UploadField memakai tombol Bahasa Indonesia, bukan input file bawaan terlihat', () => {
    const html = renderToString(
      <UploadField label="Foto galeri" buttonLabel="Pilih Foto" accept="image/*" onFiles={() => {}} />,
    );
    expect(html).toContain('Pilih Foto');
    expect(html).toContain('type="file"');
    expect(html).not.toContain('Choose Files');
  });

  it('CheckboxField dan Wordmark menampilkan label dan nama', () => {
    const check = renderToString(
      <CheckboxField label="Bleed 3 mm" checked onChange={() => {}} />,
    );
    expect(check).toContain('Bleed 3 mm');
    expect(check).toContain('type="checkbox"');
    expect(renderToString(<Wordmark>CetakUndang</Wordmark>)).toContain('CetakUndang');
  });

  it('HeaderPage menampilkan tautan kembali di atas judul, deskripsi di bawah judul, tombol aksi di bawah deskripsi, dan 8 pintasan menu proyek', () => {
    const html = renderToString(
      <HeaderPage
        title="Label"
        back={<a href="/">← Ringkasan Proyek</a>}
        description="Pratinjau posisi stiker."
        status="10 tamu · 1 lembar"
        actions={
          <>
            <Button variant="primary" size="sm">Cetak</Button>
            <Button size="sm">PDF</Button>
          </>
        }
      />,
    );
    expect(html).toContain('<header');
    expect(html).toContain('<h1');
    expect(html).toContain('← Ringkasan Proyek');
    expect(html).toContain('Label');
    expect(html).toContain('Cetak');
    expect(html).toContain('PDF');
    expect(html).toContain('Pratinjau posisi stiker.');
    expect(html).toContain('10 tamu · 1 lembar');
    expect(html).not.toContain('Bantuan');

    const backPos = html.indexOf('← Ringkasan Proyek');
    const titlePos = html.indexOf('<h1');
    const descPos = html.indexOf('Pratinjau posisi stiker.');
    const actionPos = html.indexOf('Cetak');
    expect(backPos).toBeLessThan(titlePos);
    expect(titlePos).toBeLessThan(descPos);
    expect(descPos).toBeLessThan(actionPos);

    expect(PROJECT_NAV_ITEMS.map((item) => item.label)).toEqual([
      'Ringkasan',
      'Data',
      'Template',
      'Editor',
      'Ekspor',
      'Tamu',
      'Label',
      'Digital',
    ]);
  });

  it('SearchInput menampilkan kolom cari dan tombol hapus hanya saat ada teks', () => {
    const empty = renderToString(
      <SearchInput value="" onChange={() => {}} placeholder="Cari tamu" ariaLabel="Cari tamu" />,
    );
    expect(empty).toContain('placeholder="Cari tamu"');
    expect(empty).not.toContain('aria-label="Hapus pencarian"');

    const filled = renderToString(
      <SearchInput value="Andi" onChange={() => {}} placeholder="Cari tamu" ariaLabel="Cari tamu" />,
    );
    expect(filled).toContain('value="Andi"');
    expect(filled).toContain('aria-label="Hapus pencarian"');
  });

  it('StatGrid dan StatCard menampilkan angka ringkasan dan keterangan', () => {
    const html = renderToString(
      <StatGrid>
        <StatCard label="Total Tamu" value={120} sublabel="Semua sudah dicek" tone="success" />
        <StatCard label="Jumlah Lembar" value={10} tone="accent" />
      </StatGrid>,
    );
    expect(html).toContain('Total Tamu');
    expect(html).toContain('120');
    expect(html).toContain('Semua sudah dicek');
    expect(html).toContain('Jumlah Lembar');
  });

  it('Tabs menandai tab aktif dengan aria-selected, jumlah, dan mendukung varian ukuran xs', () => {
    const html = renderToString(
      <Tabs
        items={[
          { value: 'paste', label: 'Tempel Daftar', count: 3 },
          { value: 'file', label: 'File Excel / CSV' },
        ]}
        value="paste"
        onChange={() => {}}
        ariaLabel="Cara impor tamu"
      />,
    );
    expect(html).toContain('data-tabs-size="md"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('Tempel Daftar');
    expect(html).toContain('>3<');
    expect(html).toContain('File Excel / CSV');

    const xs = renderToString(
      <Tabs
        size="xs"
        items={[
          { value: 'p1', label: 'Sampul' },
          { value: 'p2', label: 'Isi' },
          { value: 'p3', label: 'Penutup' },
        ]}
        value="p2"
        onChange={() => {}}
        ariaLabel="Pilih halaman undangan"
        trailing={<button type="button">+ Halaman</button>}
      />,
    );
    expect(xs).toContain('data-tabs-size="xs"');
    expect(xs).toContain('Sampul');
    expect(xs).toContain('Isi');
    expect(xs).toContain('Penutup');
    expect(xs).toContain('aria-selected="true"');
    expect(xs).toContain('+ Halaman');
    // Pastikan tombol trailing tetap di luar kontainer tablist agar semantik ARIA valid.
    const tablistEnd = xs.indexOf('</div>', xs.indexOf('role="tablist"'));
    expect(xs.indexOf('+ Halaman')).toBeGreaterThan(tablistEnd);
  });

  it('EditorPage memakai toolbar ikon ber-tooltip, panel berikon, tombol tutup panel, auto-tutup setelah hapus halaman, dan + Halaman di dalam tabs', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const editorSource = readFileSync(path.join(rootDir, 'src/features/editor/EditorPage.tsx'), 'utf8');

    expect(editorSource).toContain('aria-label="Tambah elemen"');
    expect(editorSource).toContain('aria-label="Kontrol kanvas"');
    expect(editorSource).toContain('aria-label="Format dan perataan teks"');
    expect(editorSource).toContain('aria-label="Aksi elemen"');
    expect(editorSource).toContain('aria-label="Aksi halaman"');
    expect(editorSource).toContain('elementPanelIcon(selected.kind)');
    expect(editorSource).toContain('<FileText size={18}');
    expect(editorSource).toContain('label="Tambah teks"');
    expect(editorSource).toContain('label="Tambah foto"');
    expect(editorSource).toContain('label="Urungkan"');
    expect(editorSource).toContain('label="Ulangi"');
    expect(editorSource).toContain('label="Pas layar"');
    expect(editorSource).toContain('label="Kembalikan ke teks otomatis"');
    expect(editorSource).toContain('label="Rata kiri"');
    expect(editorSource).toContain('label="Rata tengah"');
    expect(editorSource).toContain('label="Rata kanan"');
    expect(editorSource).toContain('label="Ratakan ke tengah"');
    expect(editorSource).toContain('label="Lapisan ke depan"');
    expect(editorSource).toContain('label="Lapisan ke belakang"');
    expect(editorSource).toContain('label="Duplikat elemen"');
    expect(editorSource).toContain('label="Hapus elemen"');
    expect(editorSource).toContain('label="Geser halaman ke depan"');
    expect(editorSource).toContain('label="Geser halaman ke belakang"');
    expect(editorSource).toContain('label="Hapus halaman"');
    expect(editorSource).toContain('trailing={');
    expect(editorSource).toContain('title="Tambah halaman baru"');

    // Tombol tutup panel properti muncul di kedua mode panel (elemen & halaman).
    const closeMatches = editorSource.match(/onClick=\{\(\) => setPanelOpen\(false\)\}/g) ?? [];
    expect(closeMatches.length).toBeGreaterThanOrEqual(2);

    // Setelah halaman dihapus, panel properti langsung ditutup otomatis.
    const deleteBlock =
      editorSource.match(/async function handleDeletePage[\s\S]*?\n  \}/)?.[0] ?? '';
    expect(deleteBlock).toContain('await deletePage(');
    expect(deleteBlock).toContain('setPanelOpen(false)');
  });

  it('ThemeToggle menampilkan pilihan Sistem, Terang, dan Gelap dengan status aktif', () => {
    const html = renderToString(<ThemeToggle value="dark" onChange={() => {}} fullWidth />);
    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('Sistem');
    expect(html).toContain('Terang');
    expect(html).toContain('Gelap');
    expect(html).toContain('aria-checked="true"');
  });

  it('ToastList menampilkan notifikasi status dan error beserta tombol tutup', () => {
    expect(renderToString(<ToastList items={[]} onDismiss={() => {}} />)).toBe('');
    const html = renderToString(
      <ToastList
        items={[
          { id: '1', type: 'success', message: 'Cadangan diunduh.' },
          { id: '2', type: 'error', message: 'Gagal menyimpan.' },
        ]}
        onDismiss={() => {}}
      />,
    );
    expect(html).toContain('role="status"');
    expect(html).toContain('Cadangan diunduh.');
    expect(html).toContain('role="alert"');
    expect(html).toContain('Gagal menyimpan.');
    expect(html).toContain('aria-label="Tutup pemberitahuan"');
  });

  it('SaveStatusIndicator menampilkan titik status dan teks ringkas di bilah atas', () => {
    const idle = renderToString(<SaveStatusIndicator state="idle" />);
    expect(idle).toContain('role="status"');
    expect(idle).toContain('data-save-status="idle"');
    expect(idle).toContain('Tersimpan');
    expect(idle).toContain('title="Tersimpan otomatis di browser ini"');

    const saving = renderToString(<SaveStatusIndicator state="saving" />);
    expect(saving).toContain('data-save-status="saving"');
    expect(saving).toContain('Menyimpan…');
    expect(saving).toContain('title="Menyimpan perubahan ke browser ini…"');

    const saved = renderToString(
      <SaveStatusIndicator state="saved" detail="Tersimpan · 12.30" />,
    );
    expect(saved).toContain('data-save-status="saved"');
    expect(saved).toContain('Tersimpan');
    expect(saved).toContain('title="Tersimpan · 12.30"');

    const error = renderToString(<SaveStatusIndicator state="error" />);
    expect(error).toContain('data-save-status="error"');
    expect(error).toContain('Gagal simpan');
  });

  it('AppShell menyisakan ikon menu saja di bilah menu dan menempatkan Bantuan hanya di dalam menu', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const appShellSource = readFileSync(path.join(rootDir, 'src/components/AppShell.tsx'), 'utf8');
    const headerPageSource = readFileSync(path.join(rootDir, 'src/components/HeaderPage.tsx'), 'utf8');

    // Tautan Bantuan hanya muncul sekali di AppShell (di dalam panel menu) dan tidak ada di HeaderPage.
    const helpLinksInShell = appShellSource.match(/to="\/bantuan"/g) ?? [];
    expect(helpLinksInShell).toHaveLength(1);
    expect(headerPageSource).not.toContain('/bantuan');
    expect(headerPageSource).not.toContain('showHelp');

    // Bilah menu desktop dan bar bawah HP memakai tombol ikon saja tanpa tombol Proyek/Bantuan tambahan.
    const mobilePillBlock =
      appShellSource.match(/shellMobilePill[\s\S]*?<\/div>/)?.[0] ?? '';
    expect(mobilePillBlock).toContain('<IconButton');
    expect(mobilePillBlock).not.toContain('Proyek');
    expect(mobilePillBlock).not.toContain('Bantuan');

    const desktopMenuBlock =
      appShellSource.match(/shellDesktopMenuWrap[\s\S]*?\{desktopMenuOpen/)?.[0] ?? '';
    expect(desktopMenuBlock).toContain('<IconButton');
    expect(desktopMenuBlock).not.toContain('>Menu<');

    // Menu Proyek (8 item) hanya di AppShell (bagian atas menu saat proyek dibuka), bukan di HeaderPage.
    expect(headerPageSource).not.toContain('Menu proyek');
    expect(headerPageSource).not.toContain('PROJECT_NAV_ITEMS');
    const menuProyekPos = appShellSource.indexOf('Menu Proyek');
    const navigasiPos = appShellSource.indexOf('>Navigasi<');
    expect(menuProyekPos).toBeGreaterThan(-1);
    expect(menuProyekPos).toBeLessThan(navigasiPos);
    expect(appShellSource).toContain('{activeProject ? (');
  });

  it('parseProjectRoute hanya mengembalikan proyek aktif saat halaman proyek dibuka', () => {
    expect(parseProjectRoute('/')).toBeNull();
    expect(parseProjectRoute('/bantuan')).toBeNull();
    expect(parseProjectRoute('/u/andi-sari')).toBeNull();
    expect(parseProjectRoute('/proyek/abc')).toEqual({ projectId: 'abc', section: 'ringkasan' });
    expect(parseProjectRoute('/proyek/abc/data')).toEqual({ projectId: 'abc', section: 'data' });
    expect(parseProjectRoute('/proyek/abc/editor')).toEqual({ projectId: 'abc', section: 'editor' });
    expect(parseProjectRoute('/proyek/abc/label')).toEqual({ projectId: 'abc', section: 'label' });
    expect(parseProjectRoute('/proyek/abc/digital/pratinjau')).toEqual({
      projectId: 'abc',
      section: 'digital',
    });
  });

  it('panel properti Editor tetap di bawah pada HP dengan z-index di atas bilah menu, dan semua halaman memakai popover select/color', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const editorStyle = readFileSync(path.join(rootDir, 'src/styles/editor.ts'), 'utf8');
    const componentStyle = readFileSync(path.join(rootDir, 'src/styles/components.ts'), 'utf8');
    const editorSource = readFileSync(path.join(rootDir, 'src/features/editor/EditorPage.tsx'), 'utf8');
    const labelSource = readFileSync(path.join(rootDir, 'src/features/labels/LabelPage.tsx'), 'utf8');

    const topBarZ = Number(componentStyle.match(/shellTopBar:[\s\S]*?zIndex:\s*(\d+)/)?.[1]);
    const mobileDockZ = Number(componentStyle.match(/shellMobileDock:[\s\S]*?zIndex:\s*(\d+)/)?.[1]);
    const modalZ = Number(componentStyle.match(/modalBackdrop:[\s\S]*?zIndex:\s*(\d+)/)?.[1]);
    const panelBlock = editorStyle.match(/\bpanel:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    const panelZ = Number(panelBlock.match(/zIndex:\s*(\d+)/)?.[1]);

    expect(panelZ).toBeGreaterThan(topBarZ);
    expect(panelZ).toBeGreaterThan(mobileDockZ);
    expect(panelZ).toBeLessThan(modalZ);
    expect(panelBlock).toContain("bottom: { default: 'auto', '@media (max-width: 860px)': 0 }");
    expect(panelBlock).toContain("top: { default: 68, '@media (max-width: 860px)': 'auto' }");

    expect(editorSource).not.toContain('<select');
    expect(editorSource).not.toContain('type="color"');
    expect(editorSource).toContain('<PopoverSelect');
    expect(editorSource).toContain('<ColorPickerField');
    expect(labelSource).not.toContain('type="color"');
    expect(labelSource).toContain('<ColorPickerField');
  });
});
