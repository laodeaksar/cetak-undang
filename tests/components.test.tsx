import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ActiveProjectProvider,
  Alert,
  Badge,
  Button,
  Card,
  CheckboxField,
  ColorPickerField,
  ConfirmDialog,
  DatePickerField,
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
  TIME_MINUTES_15,
  TimePickerField,
  ToastList,
  ToggleField,
  UploadField,
  Wordmark,
} from '@/components';
import { acquireScrollLock, getActiveScrollLockCount } from '@/lib/scrollLock';
import { PagePreview } from '@/features/templates/PagePreview';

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
    const ghostDangerXs = renderToString(
      <Button size="xs" variant="ghost-danger">
        Hapus
      </Button>,
    );
    expect(ghostDangerXs).toContain('Hapus');
  });

  it('IconButton menyertakan aria-label dan title untuk aksesibilitas', () => {
    const circleHtml = renderToString(
      <IconButton label="Tutup panel" shape="circle" icon={<span>×</span>} />,
    );
    expect(circleHtml).toContain('aria-label="Tutup panel"');
    expect(circleHtml).toContain('title="Tutup panel"');

    const squareXsGhostHtml = renderToString(
      <IconButton label="Tambah teks" variant="ghost" size="xs" shape="square" icon={<span>T</span>} />,
    );
    expect(squareXsGhostHtml).toContain('aria-label="Tambah teks"');
    expect(squareXsGhostHtml).toContain('title="Tambah teks"');
    expect(squareXsGhostHtml).not.toBe(circleHtml);

    const ghostDangerHtml = renderToString(
      <IconButton label="Hapus elemen" variant="ghost-danger" size="xs" shape="square" icon={<span>×</span>} />,
    );
    expect(ghostDangerHtml).toContain('aria-label="Hapus elemen"');
    expect(ghostDangerHtml).not.toBe(squareXsGhostHtml);

    const xsSelectHtml = renderToString(
      <PopoverSelect ariaLabel="Pilih ornamen" autoWidth size="xs" value="bunga">
        <option value="bunga">Bunga</option>
      </PopoverSelect>,
    );
    expect(xsSelectHtml).toContain('aria-label="Pilih ornamen"');
    expect(xsSelectHtml).toContain('Bunga');

    const rootDir = path.resolve(import.meta.dirname, '..');
    const editorSrc = readFileSync(path.join(rootDir, 'src/features/editor/EditorPage.tsx'), 'utf8');
    const editorStyleSrc = readFileSync(path.join(rootDir, 'src/styles/editor.ts'), 'utf8');
    const iconButtonBlocks = editorSrc.match(/<IconButton[\s\S]*?\/>/g) ?? [];
    expect(iconButtonBlocks.length).toBeGreaterThanOrEqual(28);
    for (const block of iconButtonBlocks) {
      expect(block).toContain('size="xs"');
      expect(block).toContain('shape="square"');
      expect(block).not.toContain('variant="secondary"');
      expect(block).not.toContain("'secondary'");
      expect(block).not.toContain('variant="danger"');
    }
    expect(editorSrc).toContain('variant="ghost-danger"');
    expect(editorSrc).toContain('to="/proyek/$id/ekspor"');
    expect(editorStyleSrc).toContain('tabAddButton:');
    expect(editorStyleSrc.match(/tabAddButton:[\s\S]*?borderRadius:\s*8/)).toBeTruthy();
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

    const withUnit = renderToString(
      <TextField id="lebar" label="Lebar" unit="mm" type="number" defaultValue="100" error="Tidak valid" />,
    );
    expect(withUnit).toContain('Lebar');
    expect(withUnit).not.toContain('(mm)');
    expect(withUnit).toContain('data-sx="input-inner"');
    expect(withUnit).toContain('id="lebar-unit"');
    expect(withUnit).toContain('>mm<');
    expect(withUnit).toContain('aria-describedby="lebar-error lebar-unit"');
    expect(withUnit).toContain('aria-invalid="true"');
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
    expect(area).toContain('data-cu-auto-size="true"');
  });

  it('DatePickerField, TimePickerField (kelipatan 15 menit), dan ToggleField berjalan sesuai spesifikasi', () => {
    const dateHtml = renderToString(
      <DatePickerField id="tgl-akad" label="Tanggal akad" value="2027-08-17" onChange={() => {}} />,
    );
    expect(dateHtml).toContain('Tanggal akad');
    expect(dateHtml).toMatch(/popoverTarget="tgl-akad-popover"/i);
    expect(dateHtml).toContain('id="tgl-akad-popover"');
    expect(dateHtml).toContain('popover="auto"');
    expect(dateHtml).toContain('Agustus 2027');
    expect(dateHtml).toContain('Sen');
    expect(dateHtml).toContain('Min');
    expect(dateHtml).toContain('Hari ini');
    expect(dateHtml).toContain('Hapus');

    const timeHtml = renderToString(
      <TimePickerField id="jam-akad" label="Waktu akad" value="08:20" onChange={() => {}} />,
    );
    expect(timeHtml).toContain('Waktu akad');
    expect(timeHtml).toMatch(/popoverTarget="jam-akad-popover"/i);
    expect(timeHtml).toContain('id="jam-akad-popover"');
    expect(timeHtml).toContain('popover="auto"');
    // Nilai lama di luar kelipatan 15 menit tetap ditampilkan jujur di tombol.
    expect(timeHtml).toContain('08:20');
    expect(TIME_MINUTES_15).toEqual(['00', '15', '30', '45']);
    const minuteListBlock =
      timeHtml.match(/aria-label="Pilih menit"[\s\S]*?<\/div>/)?.[0] ?? '';
    expect(minuteListBlock).toContain('>00<');
    expect(minuteListBlock).toContain('>15<');
    expect(minuteListBlock).toContain('>30<');
    expect(minuteListBlock).toContain('>45<');
    expect(minuteListBlock).not.toContain('>05<');
    expect(minuteListBlock).not.toContain('>10<');

    const toggleHtml = renderToString(
      <ToggleField id="hijriah" label="Tampilkan tanggal Hijriah" checked onChange={() => {}} />,
    );
    expect(toggleHtml).toContain('Tampilkan tanggal Hijriah');
    expect(toggleHtml).toContain('for="hijriah"');
    expect(toggleHtml).toContain('id="hijriah"');
    expect(toggleHtml).toContain('role="switch"');
    expect(toggleHtml).toContain('aria-checked="true"');
    // Label berada di sebelah kanan tombol toggle.
    expect(toggleHtml.indexOf('role="switch"')).toBeLessThan(toggleHtml.indexOf('for="hijriah"'));
  });

  it('ColorPickerField memakai popovertarget dengan palet undangan saja tanpa input warna atau kolom hex', () => {
    const html = renderToString(
      <ColorPickerField id="warna-teks" label="Warna teks" value="#7c4a2d" onChange={() => {}} />,
    );
    expect(html).toContain('Warna teks');
    expect(html).toMatch(/popoverTarget="warna-teks-popover"/i);
    expect(html).toContain('id="warna-teks-popover"');
    expect(html).toContain('popover="auto"');
    expect(html).toContain('#7C4A2D');
    expect(html).toContain('title="#7C4A2D"');
    expect(html).toContain('Palet undangan');
    expect(html).not.toContain('Warna bebas');
    expect(html).not.toContain('type="color"');
    expect(html).not.toContain('type="text"');
    expect(html).not.toContain('Selesai');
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
    expect(xs).toContain('data-tabs-track="true"');
    // Pastikan tombol trailing tetap di luar kontainer tablist agar semantik ARIA valid.
    const tablistEnd = xs.indexOf('</div>', xs.indexOf('role="tablist"'));
    expect(xs.indexOf('+ Halaman')).toBeGreaterThan(tablistEnd);

    const rootDir = path.resolve(import.meta.dirname, '..');
    const componentsStyleSource = readFileSync(
      path.join(rootDir, 'src/styles/components.ts'),
      'utf8',
    );
    const tabsSource = readFileSync(path.join(rootDir, 'src/components/Tabs.tsx'), 'utf8');

    const tabsWrapBlock = componentsStyleSource.slice(
      componentsStyleSource.indexOf('tabsWrap: {'),
      componentsStyleSource.indexOf('tabsWrapXs: {'),
    );
    const tabsListBlock = componentsStyleSource.slice(
      componentsStyleSource.indexOf('tabsList: {'),
      componentsStyleSource.indexOf('tabsListXs: {'),
    );
    const tabsTrackBlock = componentsStyleSource.slice(
      componentsStyleSource.indexOf('tabsTrack: {'),
      componentsStyleSource.indexOf('tabsTrackXs: {'),
    );

    // Wadah luar dan kapsul tabs tidak menggulir; hanya jalur tombol tab yang menggulir.
    expect(tabsWrapBlock).not.toContain("overflowX: 'auto'");
    expect(tabsListBlock).toContain("overflow: 'hidden'");
    expect(tabsListBlock).toContain("maxWidth: '100%'");
    expect(tabsTrackBlock).toContain("overflowX: 'auto'");
    expect(tabsTrackBlock).toContain("scrollbarWidth: 'none'");
    expect(tabsSource).not.toContain('list.parentElement?.parentElement');
    expect(tabsSource).toContain('list.scrollTo(');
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

  it('AppShell mengeluarkan Menu Proyek dari menu utama, menyembunyikan dock kapsul HP di dalam proyek, dan HeaderPage menampilkan tombol bulat Menu Proyek', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const appShellSource = readFileSync(path.join(rootDir, 'src/components/AppShell.tsx'), 'utf8');
    const headerPageSource = readFileSync(path.join(rootDir, 'src/components/HeaderPage.tsx'), 'utf8');
    const projectMenuSource = readFileSync(path.join(rootDir, 'src/components/ProjectMenu.tsx'), 'utf8');
    const componentStyleSource = readFileSync(
      path.join(rootDir, 'src/styles/components.ts'),
      'utf8',
    );

    // Tautan Bantuan hanya ada di AppShell dan tidak ada di HeaderPage.
    const helpLinksInShell = appShellSource.match(/to="\/bantuan"/g) ?? [];
    expect(helpLinksInShell.length).toBeGreaterThanOrEqual(1);
    expect(headerPageSource).not.toContain('/bantuan');
    expect(headerPageSource).not.toContain('showHelp');

    // Dock bawah HP hanya tampil di luar proyek (Daftar Proyek & Bantuan), berbentuk dock kapsul berisi Proyek, Bantuan, & tombol Menu.
    expect(appShellSource).toContain('const showMobileDock = !activeProject;');
    expect(appShellSource).toContain('{showMobileDock ? (');
    expect(appShellSource).toContain('showMobileDock ? componentStyles.shellMainWithMobileDock : null');
    const mobilePillBlock =
      appShellSource.match(/shellMobilePill[\s\S]*?<\/nav>/)?.[0] ?? '';
    expect(mobilePillBlock).toContain('shellMobileDockItem');
    expect(mobilePillBlock).toContain('shellMobileDockItemActive');
    expect(mobilePillBlock).toContain('isHomeActive ? componentStyles.shellMobileDockItemActive : null');
    expect(mobilePillBlock).toContain('isHelpActive ? componentStyles.shellMobileDockItemActive : null');
    expect(mobilePillBlock).toContain('>Proyek<');
    expect(mobilePillBlock).toContain('>Bantuan<');
    expect(mobilePillBlock).toContain('>Menu<');
    expect(componentStyleSource).toContain('shellMobileDockItem:');
    expect(componentStyleSource).toContain('shellMainWithMobileDock:');

    // Di bilah atas desktop, navigasi Daftar Proyek & Bantuan serta pengalih tema ikon saja tampil langsung tanpa tombol menu lipat.
    const desktopHeaderBlock =
      appShellSource.match(/<header[\s\S]*?<\/header>/)?.[0] ?? '';
    expect(desktopHeaderBlock).toContain('shellTopLeft');
    expect(desktopHeaderBlock).toContain('shellDesktopNav');
    expect(desktopHeaderBlock).toContain('>Daftar Proyek<');
    expect(desktopHeaderBlock).toContain('>Bantuan<');
    expect(desktopHeaderBlock).toContain('showLabels={false}');
    expect(appShellSource).not.toContain('shellDesktopMenuWrap');
    expect(appShellSource).not.toContain('shellDesktopPopover');
    expect(appShellSource).not.toContain('Buka menu utama');

    // Menu Proyek (8 item) sudah dikeluarkan dari menu utama AppShell dan dipindahkan ke HeaderPage (ProjectMenu).
    expect(appShellSource).not.toContain('Menu Proyek');
    expect(appShellSource).not.toContain('aria-label="Menu proyek"');
    expect(appShellSource).toContain('<ActiveProjectProvider value={activeProject}>');

    expect(headerPageSource).toContain('useActiveProject()');
    expect(headerPageSource).toContain('<ProjectMenu project={activeProject} />');
    expect(projectMenuSource).toContain('size="xs"');
    expect(projectMenuSource).toContain('shape="circle"');
    expect(projectMenuSource).toContain("open ? 'primary' : 'ghost'");
    expect(projectMenuSource).toContain('Menu Proyek');
    expect(projectMenuSource).toContain('PROJECT_NAV_ITEMS.map');
    expect(projectMenuSource).toContain("event.key === 'Escape'");

    // Render HeaderPage di dalam proyek menampilkan tombol ikon bulat Menu Proyek di pojok kanan atas.
    const insideProjectHtml = renderToString(
      <ActiveProjectProvider value={{ projectId: 'p1', section: 'editor' }}>
        <HeaderPage
          title="Editor"
          back={<a href="/proyek/p1">Ringkasan Proyek</a>}
        />
      </ActiveProjectProvider>,
    );
    expect(insideProjectHtml).toContain('Buka menu proyek');
    expect(insideProjectHtml.indexOf('Ringkasan Proyek')).toBeLessThan(
      insideProjectHtml.indexOf('Buka menu proyek'),
    );

    // Di luar proyek atau saat showProjectMenu={false}, tombol Menu Proyek tidak muncul.
    const hiddenHtml = renderToString(
      <ActiveProjectProvider value={{ projectId: 'p1', section: 'editor' }}>
        <HeaderPage title="Editor" showProjectMenu={false} />
      </ActiveProjectProvider>,
    );
    expect(hiddenHtml).not.toContain('Buka menu proyek');
    expect(renderToString(<HeaderPage title="Daftar Proyek" />)).not.toContain('Buka menu proyek');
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

    // Popover memiliki latar solid di dalam @layer base, backdrop redup di semua layar,
    // dan selalu diposisikan di atas/bawah tombol tanpa mode laci bawah HP.
    const globalCss = readFileSync(path.join(rootDir, 'src/styles/global.css'), 'utf8');
    const popoverSource = readFileSync(path.join(rootDir, 'src/components/PopoverControls.tsx'), 'utf8');
    expect(globalCss).toMatch(/@layer base\s*\{\s*\[popover\]/);
    expect(globalCss).not.toMatch(/\[popover\]\s*\{[^}]*background:\s*transparent/);
    expect(globalCss).toMatch(/\[popover\]::backdrop\s*\{\s*background-color:\s*var\(--cu-backdrop\)/);
    expect(popoverSource).not.toContain('MOBILE_BREAKPOINT_PX');
    expect(popoverSource).not.toContain('type="color"');
    const popoverSurfaceBlock = componentStyle.match(/popoverSurface:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    expect(popoverSurfaceBlock).toContain("bottom: 'auto'");
    expect(popoverSurfaceBlock).not.toContain('max-width: 640px');

    const triggerBlock = componentStyle.match(/popoverTrigger:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    const valueRowBlock = componentStyle.match(/popoverTriggerValueRow:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    const colorHexBlock = componentStyle.match(/colorHexText:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    expect(triggerBlock).toContain("overflow: 'hidden'");
    expect(valueRowBlock).toContain("overflow: 'hidden'");
    expect(colorHexBlock).toContain("overflow: 'hidden'");
    expect(colorHexBlock).toContain("textOverflow: 'ellipsis'");
    expect(colorHexBlock).toContain("whiteSpace: 'nowrap'");
    expect(colorHexBlock).toContain('minWidth: 0');

    // Satuan pada Editor, Label, dan Buat Proyek tidak lagi diletakkan di label.
    const projectListSource = readFileSync(
      path.join(rootDir, 'src/features/projects/ProjectListPage.tsx'),
      'utf8',
    );
    for (const source of [editorSource, labelSource, projectListSource]) {
      expect(source).not.toMatch(/\((mm|pt|°)\)|\(mm,/);
    }
    expect(editorSource).toContain('unit={unit}');
    expect(labelSource).toContain('unit="mm"');
    expect(labelSource).toContain("'pt'");
    expect(projectListSource).toContain('unit="mm"');

    // Panel Editor memakai kisi 2 kolom per baris (Font lebar penuh, lalu Ukuran & Warna sejajar 2 kolom; row juga 2 kolom).
    const rowBlock =
      editorStyle.match(/\brow:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    expect(rowBlock).toContain("display: 'grid'");
    expect(rowBlock).toContain("gridTemplateColumns: 'repeat(2, minmax(0, 1fr))'");

    const textStyleRowBlock =
      editorStyle.match(/textStyleRow:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    expect(textStyleRowBlock).toContain("display: 'grid'");
    expect(textStyleRowBlock).toContain("gridTemplateColumns: 'repeat(2, minmax(0, 1fr))'");
    expect(textStyleRowBlock).toContain("alignItems: 'end'");

    expect(editorSource).toContain('id="el-font"');
    const fontRowSource =
      editorSource.match(/editorStyles\.textStyleRow[\s\S]*?<\/div>/)?.[0] ?? '';
    expect(fontRowSource).not.toContain('id="el-font"');
    expect(fontRowSource).toContain('id="el-font-size"');
    expect(fontRowSource).toContain('label="Ukuran"');
    expect(fontRowSource).toContain('id="el-color"');
    expect((fontRowSource.match(/\bcompact\b/g) ?? []).length).toBe(2);
    expect(editorSource.indexOf('id="el-font"')).toBeLessThan(
      editorSource.indexOf('editorStyles.textStyleRow'),
    );
    expect(editorSource).toMatch(/editorStyles\.row[\s\S]*?id="page-name"[\s\S]*?id="page-bg"/);

    const inputWithUnitBlock =
      componentStyle.match(/inputWithUnit:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    expect(inputWithUnitBlock).toContain('height: 44');
    expect(triggerBlock).toContain('height: 44');

    // TextAreaField auto-size (field-sizing: content) dan halaman Data Acara memakai
    // Tabs, DatePickerField, TimePickerField, dan ToggleField tanpa checkbox mentah.
    expect(globalCss).toMatch(/textarea\[data-cu-auto-size='true'\]\s*\{\s*field-sizing:\s*content;/);
    const eventDataSource = readFileSync(
      path.join(rootDir, 'src/features/eventData/EventDataPage.tsx'),
      'utf8',
    );
    expect(eventDataSource).toContain('<Tabs');
    expect(eventDataSource).toContain('<DatePickerField');
    expect(eventDataSource).toContain('<TimePickerField');
    expect(eventDataSource).toContain('<ToggleField');
    expect(eventDataSource).not.toContain('type="checkbox"');
    expect(eventDataSource).not.toContain('type="date"');
    expect(eventDataSource).not.toContain('type="time"');

    // Toggle rata kiri (label di kanan), dan DatePicker muat 6 minggu tanpa scroll
    // dengan tombol footer Hapus (xs ghost text merah) dan Hari ini (xs ghost).
    const toggleRowBlock = componentStyle.match(/toggleRow:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    expect(toggleRowBlock).toContain("justifyContent: 'flex-start'");
    const ghostDangerBlock =
      componentStyle.match(/buttonGhostDanger:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    expect(ghostDangerBlock).toContain('color: colors.danger');
    expect(ghostDangerBlock).toContain("borderColor: 'transparent'");
    expect(ghostDangerBlock).toContain("default: 'transparent'");
    const buttonXsBlock =
      componentStyle.match(/buttonExtraSmall:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    expect(buttonXsBlock).toContain('minHeight: 32');

    const dateTimeSource = readFileSync(
      path.join(rootDir, 'src/components/DateTimePickers.tsx'),
      'utf8',
    );
    expect(dateTimeSource).toContain('usePopoverPosition(triggerRef, popoverRef, 296, 440)');
    expect(dateTimeSource).toMatch(/<Button[\s\S]*?size="xs"[\s\S]*?variant="ghost-danger"[\s\S]*?>\s*Hapus\s*<\/Button>/);
    expect(dateTimeSource).toMatch(/<Button[\s\S]*?size="xs"[\s\S]*?variant="ghost"[\s\S]*?>\s*Hari ini\s*<\/Button>/);
    expect(dateTimeSource).not.toContain('variant="danger"');
  });

  it('pengunci scroll terpusat aman untuk overlay tunggal, bertumpuk, pelepasan ganda, dan kompensasi lebar scrollbar', () => {
    const htmlStyle = { overflow: 'auto', overscrollBehavior: '' };
    const bodyStyle = { overflow: '', paddingRight: '', overscrollBehavior: '' };
    const fakeEnv = {
      doc: {
        documentElement: { style: htmlStyle, clientWidth: 1008 },
        body: { style: bodyStyle },
      } as unknown as Pick<Document, 'documentElement' | 'body'>,
      win: {
        innerWidth: 1024,
        getComputedStyle: () => ({ paddingRight: '4px' }),
      } as unknown as Pick<Window, 'innerWidth' | 'getComputedStyle'>,
    };

    expect(getActiveScrollLockCount(fakeEnv)).toBe(0);

    const releaseModal = acquireScrollLock(fakeEnv);
    expect(getActiveScrollLockCount(fakeEnv)).toBe(1);
    expect(htmlStyle.overflow).toBe('hidden');
    expect(bodyStyle.overflow).toBe('hidden');
    expect(htmlStyle.overscrollBehavior).toBe('none');
    expect(bodyStyle.overscrollBehavior).toBe('none');
    expect(bodyStyle.paddingRight).toBe('20px');

    // Overlay kedua (misal Popover di dalam Modal) menaikkan hitungan tanpa menimpa snapshot awal.
    const releasePopover = acquireScrollLock(fakeEnv);
    expect(getActiveScrollLockCount(fakeEnv)).toBe(2);
    expect(bodyStyle.paddingRight).toBe('20px');

    // Pelepasan ganda bersifat idempoten dan tidak membuka kunci milik Modal.
    releasePopover();
    releasePopover();
    expect(getActiveScrollLockCount(fakeEnv)).toBe(1);
    expect(htmlStyle.overflow).toBe('hidden');
    expect(bodyStyle.overflow).toBe('hidden');

    // Setelah seluruh overlay ditutup, seluruh gaya asli kembali semula.
    releaseModal();
    expect(getActiveScrollLockCount(fakeEnv)).toBe(0);
    expect(htmlStyle.overflow).toBe('auto');
    expect(bodyStyle.overflow).toBe('');
    expect(htmlStyle.overscrollBehavior).toBe('');
    expect(bodyStyle.overscrollBehavior).toBe('');
    expect(bodyStyle.paddingRight).toBe('');

    const rootDir = path.resolve(import.meta.dirname, '..');
    const appShellSource = readFileSync(path.join(rootDir, 'src/components/AppShell.tsx'), 'utf8');
    const modalSource = readFileSync(path.join(rootDir, 'src/components/Modal.tsx'), 'utf8');
    const popoverSource = readFileSync(path.join(rootDir, 'src/components/PopoverControls.tsx'), 'utf8');
    const globalCss = readFileSync(path.join(rootDir, 'src/styles/global.css'), 'utf8');
    const componentStyle = readFileSync(path.join(rootDir, 'src/styles/components.ts'), 'utf8');

    expect(appShellSource).toContain('useBodyScrollLock(isAnyMenuOpen)');
    expect(modalSource).toContain('useBodyScrollLock(open)');
    expect(popoverSource).toContain('acquireScrollLock()');
    expect(popoverSource).toContain('unlockScroll();');

    // Pastikan tidak ada scroll chaining di dalam menu/dialog dan backdrop memblokir geseran sentuh.
    expect(globalCss).toMatch(/@layer base\s*\{[\s\S]*?\[popover\][\s\S]*?overscroll-behavior:\s*contain/);
    expect(globalCss).toMatch(/\[popover\]::backdrop\s*\{[^}]*touch-action:\s*none/);
    expect(globalCss).toMatch(/\[popover\]::backdrop\s*\{[^}]*overscroll-behavior:\s*contain/);

    for (const styleName of [
      'popoverSurface',
      'timeList',
      'modal',
      'shellMobilePopover',
    ]) {
      const block = componentStyle.match(new RegExp(`${styleName}:\\s*\\{[\\s\\S]*?\\n  \\},`))?.[0] ?? '';
      expect(block).toContain("overscrollBehavior: 'contain'");
    }
    for (const backdropName of ['modalBackdrop', 'shellBackdrop']) {
      const block = componentStyle.match(new RegExp(`${backdropName}:\\s*\\{[\\s\\S]*?\\n  \\},`))?.[0] ?? '';
      expect(block).toContain("touchAction: 'none'");
      expect(block).toContain("overscrollBehavior: 'contain'");
    }
  });

  it('filter jenis acara di TemplateGalleryPage tidak menghasilkan opsi duplikat', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const gallerySource = readFileSync(
      path.join(rootDir, 'src/features/templates/TemplateGalleryPage.tsx'),
      'utf8',
    );
    expect(gallerySource).toContain('.filter((type) => type !== project.eventType)');
    expect(gallerySource).not.toContain('<option value="pernikahan">Pernikahan</option>');
    expect(gallerySource).not.toContain('<option value="khitanan">Khitanan</option>');
    expect(gallerySource).not.toContain('<option value="aqiqah">Aqiqah</option>');
  });

  it('pratinjau halaman di ExportPage dipilih lewat klik gambar berborder tanpa checkbox', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const exportPageSource = readFileSync(
      path.join(rootDir, 'src/features/export/ExportPage.tsx'),
      'utf8',
    );
    const exportStylesSource = readFileSync(
      path.join(rootDir, 'src/styles/export.ts'),
      'utf8',
    );

    const previewCardBlock =
      exportPageSource.match(/<Card title="Pratinjau Halaman">[\s\S]*?<\/Card>/)?.[0] ?? '';
    expect(previewCardBlock).toContain('aria-pressed={isSelected}');
    expect(previewCardBlock).toContain('togglePage(index, !isSelected)');
    expect(previewCardBlock).toContain('exportStyles.previewButtonSelected');
    expect(previewCardBlock).toContain('exportStyles.previewImageSelected');
    expect(previewCardBlock).toContain('exportStyles.previewCaptionSelected');
    expect(previewCardBlock).toContain('Klik gambar halaman yang mau diekspor');
    expect(previewCardBlock).not.toContain('type="checkbox"');
    expect(exportPageSource).toContain('Pilih minimal satu halaman dulu.');

    expect(exportStylesSource).toMatch(/previewButton:\s*\{[\s\S]*?borderWidth:\s*2/);
    expect(exportStylesSource).toMatch(/previewButtonSelected:\s*\{[\s\S]*?colors\.accent/);
    expect(exportStylesSource).toMatch(/previewImageSelectable:\s*\{[\s\S]*?opacity:\s*\{\s*default:\s*0\.\d+/);
    expect(exportStylesSource).toMatch(/previewImageSelected:\s*\{[\s\S]*?opacity:\s*\{\s*default:\s*1/);
  });

  it('badge Nama ganda dan Sudah dicetak di kartu Semua Tamu berada di samping kanan nama tamu', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const guestsPageSource = readFileSync(
      path.join(rootDir, 'src/features/guests/GuestsPage.tsx'),
      'utf8',
    );
    const labelStylesSource = readFileSync(
      path.join(rootDir, 'src/styles/labels.ts'),
      'utf8',
    );

    const rowBlock =
      guestsPageSource.match(/labelStyles\.guestRow[\s\S]*?<CheckboxField/)?.[0] ?? '';
    const nameRowPos = rowBlock.indexOf('labelStyles.guestNameRow)');
    const namePos = rowBlock.indexOf('labelStyles.guestName)');
    const dupBadgePos = rowBlock.indexOf('<Badge variant="danger">Nama ganda</Badge>');
    const printedBadgePos = rowBlock.indexOf('<Badge variant="success">Sudah dicetak</Badge>');
    const metaPos = rowBlock.indexOf('labelStyles.guestMeta');

    expect(nameRowPos).toBeGreaterThan(-1);
    expect(namePos).toBeGreaterThan(nameRowPos);
    expect(dupBadgePos).toBeGreaterThan(namePos);
    expect(printedBadgePos).toBeGreaterThan(namePos);
    expect(metaPos).toBeGreaterThan(dupBadgePos);
    expect(metaPos).toBeGreaterThan(printedBadgePos);

    const nameRowStyleBlock =
      labelStylesSource.match(/guestNameRow:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    expect(nameRowStyleBlock).toContain("display: 'flex'");
    expect(nameRowStyleBlock).toContain("flexWrap: 'wrap'");
    expect(nameRowStyleBlock).toContain("alignItems: 'center'");
  });

  it('LabelPage menyimpan 5 kartu dalam Tabs, memakai ikon saja saat mobile pada pratinjau, dan menjaga grid/input tidak meluber', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const labelPageSource = readFileSync(
      path.join(rootDir, 'src/features/labels/LabelPage.tsx'),
      'utf8',
    );
    const labelStylesSource = readFileSync(
      path.join(rootDir, 'src/styles/labels.ts'),
      'utf8',
    );
    const componentStylesSource = readFileSync(
      path.join(rootDir, 'src/styles/components.ts'),
      'utf8',
    );

    expect(labelPageSource).toContain('<Tabs');
    for (const tabId of ['pratinjau', 'cetak', 'ukuran', 'tampilan', 'kalibrasi']) {
      expect(labelPageSource).toContain(`activeTab === '${tabId}'`);
    }
    expect(labelPageSource).toContain("setActiveTab('pratinjau')");
    // Area cetak tetap berada di luar pergantian tab.
    expect(labelPageSource.indexOf('{printJob ?')).toBeGreaterThan(
      labelPageSource.indexOf("activeTab === 'kalibrasi'"),
    );

    // Navigasi pratinjau memakai ikon panah dengan label teks disembunyikan pada mobile.
    expect(labelPageSource).toContain('<ChevronLeft size={18}');
    expect(labelPageSource).toContain('<ChevronRight size={18}');
    expect(labelPageSource).toContain('aria-label="Lembar sebelumnya"');
    expect(labelPageSource).toContain('aria-label="Lembar berikutnya"');
    expect(labelPageSource).toContain('labelStyles.sheetNavLabel');
    expect(labelStylesSource).toMatch(
      /sheetNavLabel:\s*\{[\s\S]*?'@media \(max-width: 640px\)':\s*'none'/,
    );
    expect(labelStylesSource).toMatch(
      /sheetNavButton:\s*\{[\s\S]*?'@media \(max-width: 640px\)':\s*44/,
    );

    // Label panjang diringkas dan batas minWidth: 0 mencegah input meluber.
    for (const shortLabel of [
      "'Margin kiri'",
      "'Margin atas'",
      "'Jarak mendatar'",
      "'Jarak menurun'",
      "'Mulai dari label ke-'",
    ]) {
      expect(labelPageSource).toContain(shortLabel);
    }
    expect(labelStylesSource).toMatch(/formGrid:\s*\{[\s\S]*?minWidth:\s*0/);
    expect(componentStylesSource).toMatch(/field:\s*\{[^}]*minWidth:\s*0/);
    expect(componentStylesSource).toMatch(/inputWithUnit:\s*\{[\s\S]*?minWidth:\s*0/);
    expect(componentStylesSource).toMatch(/popoverTrigger:\s*\{[\s\S]*?minWidth:\s*0/);
  });

  it('kartu Bagian yang Tampil di halaman Digital dipilih lewat klik kartu berborder tanpa checkbox', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const digitalPageSource = readFileSync(
      path.join(rootDir, 'src/features/digital/DigitalSettingsPage.tsx'),
      'utf8',
    );
    const digitalStylesSource = readFileSync(
      path.join(rootDir, 'src/styles/digital.ts'),
      'utf8',
    );

    const cardBlock =
      digitalPageSource.match(/<Card title="Bagian yang Tampil">[\s\S]*?<\/Card>/)?.[0] ?? '';
    expect(cardBlock).toContain('aria-pressed={active}');
    expect(cardBlock).toContain('digitalStyles.sectionSelectCard');
    expect(cardBlock).toContain('digitalStyles.sectionSelectCardActive');
    expect(cardBlock).toContain('Klik kartu untuk mengaktifkan atau mematikan bagian');
    expect(cardBlock).not.toContain('type="checkbox"');

    expect(digitalStylesSource).toMatch(/sectionSelectCard:\s*\{[\s\S]*?borderWidth:\s*2/);
    expect(digitalStylesSource).toMatch(/sectionSelectCard:\s*\{[\s\S]*?opacity:\s*\{\s*default:\s*0\.\d+/);
    expect(digitalStylesSource).toMatch(/sectionSelectCardActive:\s*\{[\s\S]*?colors\.accent/);
    expect(digitalStylesSource).toMatch(/sectionSelectCardActive:\s*\{[\s\S]*?opacity:\s*\{\s*default:\s*1/);
  });

  it('GuestsPage menempatkan tombol Tambah Tamu di header dan memindahkan formulir Tambah/Ubah ke Modal', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const guestsPageSource = readFileSync(
      path.join(rootDir, 'src/features/guests/GuestsPage.tsx'),
      'utf8',
    );

    // Header actions memuat Tambah Tamu di samping Label dan Impor.
    const actionsBlock =
      guestsPageSource.match(/actions=\{\s*<>([\s\S]*?)<\/>\s*\}/)?.[1] ?? '';
    expect(actionsBlock).toContain('Tambah Tamu');
    expect(actionsBlock).toContain('onClick={openAddModal}');
    expect(actionsBlock).toContain('Label');
    expect(actionsBlock).toContain('Impor');

    // Formulir tamu tidak lagi menjadi Card inline, melainkan di dalam Modal dengan id guest-form.
    expect(guestsPageSource).not.toContain("<Card title={editing ? `Ubah Tamu:");
    expect(guestsPageSource).toContain('<Modal');
    expect(guestsPageSource).toContain('open={formOpen}');
    expect(guestsPageSource).toContain('onClose={closeFormModal}');
    expect(guestsPageSource).toContain('id="guest-form"');
    expect(guestsPageSource).toContain('form="guest-form"');
    expect(guestsPageSource).toContain('setFormOpen(true)');
    expect(guestsPageSource).toContain('setFormOpen(false)');
  });

  it('LabelPage menyediakan tab Tata Letak (6 tab) dengan pratinjau 1 stiker, blok editable, tambah teks, dan perataan kanan', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const labelPageSource = readFileSync(
      path.join(rootDir, 'src/features/labels/LabelPage.tsx'),
      'utf8',
    );

    for (const tabId of [
      'pratinjau',
      'tata-letak',
      'cetak',
      'ukuran',
      'tampilan',
      'kalibrasi',
    ]) {
      expect(labelPageSource).toContain(`value: '${tabId}'`);
      expect(labelPageSource).toContain(`activeTab === '${tabId}'`);
    }

    const layoutTabBlock =
      labelPageSource.match(/activeTab === 'tata-letak'[\s\S]*?activeTab === 'cetak'/)?.[0] ?? '';
    expect(layoutTabBlock).toContain('labelStyles.singlePreviewWrap');
    expect(layoutTabBlock).toContain('labelStyles.singlePreviewCornerAction');
    expect(layoutTabBlock).toContain('<Settings size={16}');
    expect(layoutTabBlock).toContain('<RotateCcw size={16}');
    expect(layoutTabBlock).toContain('label="Kembalikan tata letak bawaan"');
    expect(layoutTabBlock).toContain('onClick={resetLayoutToDefault}');
    expect(layoutTabBlock).toContain('aria-pressed={layoutPanelOpen}');
    expect(layoutTabBlock).toContain('editorStyles.layout');
    expect(layoutTabBlock).toContain('editorStyles.panel');
    expect(layoutTabBlock).toContain('Posisi &amp; Jarak');
    expect(layoutTabBlock).toContain('<X size={16}');
    expect(layoutTabBlock).toContain('id="layout-vertical-align"');
    expect(layoutTabBlock).toContain("'Jarak tepi samping'");
    expect(layoutTabBlock).toContain("'Jarak tepi atas/bawah'");
    expect(layoutTabBlock).toContain("'Jarak antarbaris'");
    expect(layoutTabBlock).not.toContain('labelStyles.formGrid');
    expect(layoutTabBlock).not.toContain('labelStyles.layoutToolbar');
    expect(labelPageSource).not.toContain('popoverTarget=');
    expect(layoutTabBlock).toContain('<LabelContent');
    expect(layoutTabBlock).toContain('labelStyles.blockTabsWrap');
    expect(layoutTabBlock).toContain('size="xs"');
    expect(layoutTabBlock).toContain('ariaLabel="Pilih blok teks label"');
    expect(layoutTabBlock.indexOf('labelStyles.blockTabsWrap')).toBeGreaterThan(
      layoutTabBlock.indexOf('labelStyles.singlePreviewWrap'),
    );
    expect(layoutTabBlock).toContain('moveBlock(index, -1)');
    expect(layoutTabBlock).toContain('moveBlock(index, 1)');
    expect(layoutTabBlock).toContain('removeCustomBlock(block.id)');
    expect(layoutTabBlock).not.toContain('Disembunyikan');

    // Seluruh tombol ikon pada tab Tata Letak Label memakai xs + square + ghost (atau primary saat aktif / ghost-danger untuk hapus).
    const layoutIconButtons = layoutTabBlock.match(/<IconButton[\s\S]*?\/>/g) ?? [];
    expect(layoutIconButtons.length).toBeGreaterThanOrEqual(7);
    for (const block of layoutIconButtons) {
      expect(block).toContain('size="xs"');
      expect(block).toContain('shape="square"');
      expect(block).not.toContain('secondary');
    }

    // Pilihan rata kanan ada di Tampilan Label dan LabelContent mengikuti line.align.
    expect(labelPageSource).toContain('<option value="right">Kanan</option>');
    expect(labelPageSource).toContain("line.align === 'center'");
    expect(labelPageSource).toContain("line.align === 'right'");

    // Pratinjau stiker mengunci color-scheme light, tinta aman, latar gelap untuk tinta terang, dan ikon pojok kiri atas.
    const labelStylesSource = readFileSync(
      path.join(rootDir, 'src/styles/labels.ts'),
      'utf8',
    );
    expect(labelStylesSource).toContain("colorScheme: 'light'");
    expect(labelStylesSource).toContain("color: '#111111'");
    expect(labelStylesSource).toContain('paperDarkPreview');
    expect(labelStylesSource).toContain('singlePreviewCornerAction:');
    expect(labelStylesSource).toMatch(
      /singlePreviewCornerAction:\s*\{[^}]*position:\s*'absolute'[^}]*top:\s*10[^}]*start:\s*10/,
    );
    expect(labelStylesSource).toMatch(/tabAddButton:[\s\S]*?borderRadius:\s*8/);
    expect(labelStylesSource).not.toContain('layoutToolbar:');
    expect(labelStylesSource).toContain("overflowX: 'hidden'");
    expect(labelStylesSource).not.toMatch(/previewWrap:\s*\{[^}]*overflowX:\s*'auto'/);
    expect(labelStylesSource).not.toMatch(/singlePreviewWrap:\s*\{[^}]*overflowX:\s*'auto'/);
    expect(labelPageSource).toContain('safeHexColor(appearance.textColor');
    expect(labelPageSource).toContain('isLightHexColor');
    expect(labelPageSource).toContain('fitPreviewScale(');
    expect(labelPageSource).toContain('ResizeObserver');
    expect(labelPageSource).toContain('sheetPreviewRef');
    expect(labelPageSource).toContain('singlePreviewRef');
  });

  it('Modal menjaga fokus input dan keyboard saat mengetik dengan menstabilkan efek fokus dan onClose', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const modalSource = readFileSync(
      path.join(rootDir, 'src/components/Modal.tsx'),
      'utf8',
    );

    expect(modalSource).toContain('const onCloseRef = useRef(onClose);');
    expect(modalSource).toContain('onCloseRef.current = onClose;');
    expect(modalSource).toContain("if (event.key === 'Escape') onCloseRef.current();");
    expect(modalSource).toContain('!dialogRef.current.contains(document.activeElement)');
    expect(modalSource).toContain('openerRef.current.isConnected');
    expect(modalSource).toContain('}, [open]);');
    expect(modalSource).not.toContain('}, [open, onClose]);');
  });

  it('input fokus memakai satu border aksen dengan ring tipis menempel tanpa dua border outline luar', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const componentStyle = readFileSync(
      path.join(rootDir, 'src/styles/components.ts'),
      'utf8',
    );
    const sharedStyle = readFileSync(
      path.join(rootDir, 'src/styles/shared.ts'),
      'utf8',
    );
    const editorStyle = readFileSync(
      path.join(rootDir, 'src/styles/editor.ts'),
      'utf8',
    );

    const inputFocusBlock =
      componentStyle.match(/const inputFocus = \{[\s\S]*?\n\};/)?.[0] ?? '';
    const inputFocusWithinBlock =
      componentStyle.match(/const inputFocusWithin = \{[\s\S]*?\n\};/)?.[0] ?? '';
    expect(inputFocusBlock).toContain("outlineStyle: 'none'");
    expect(inputFocusBlock).toContain('colors.accent');
    expect(inputFocusBlock).toContain('boxShadow');
    expect(inputFocusWithinBlock).toContain("outlineStyle: 'none'");
    expect(inputFocusWithinBlock).toContain("':focus-within': colors.accent");
    expect(inputFocusWithinBlock).toContain('boxShadow');

    const inputBlock =
      componentStyle.match(/\binput:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    const inputWithUnitBlock =
      componentStyle.match(/inputWithUnit:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';
    const searchBoxBlock =
      componentStyle.match(/searchBox:\s*\{[\s\S]*?\n  \},/)?.[0] ?? '';

    expect(inputBlock).toContain('...inputFocus');
    expect(inputBlock).not.toContain('...focus');
    expect(inputWithUnitBlock).toContain('...inputFocusWithin');
    expect(inputWithUnitBlock).not.toContain('outlineOffset');
    expect(searchBoxBlock).toContain('...inputFocusWithin');
    expect(searchBoxBlock).not.toContain('outlineOffset');

    expect(sharedStyle).not.toMatch(/\binput:\s*\{/);
    expect(editorStyle).not.toMatch(/\binput:\s*\{/);
  });

  it('integrasi @tanstack/react-router-ssr-query terpasang di router, root route, dan rute undangan publik tanpa devtools', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const routerSource = readFileSync(path.join(rootDir, 'src/router.tsx'), 'utf8');
    const rootRouteSource = readFileSync(path.join(rootDir, 'src/routes/__root.tsx'), 'utf8');
    const publicRouteSource = readFileSync(path.join(rootDir, 'src/routes/u.$slug.tsx'), 'utf8');
    const publicPageSource = readFileSync(
      path.join(rootDir, 'src/features/digital/PublicInvitationPage.tsx'),
      'utf8',
    );
    const pkgSource = readFileSync(path.join(rootDir, 'package.json'), 'utf8');

    expect(pkgSource).toContain('"@tanstack/react-query"');
    expect(pkgSource).toContain('"@tanstack/react-router-ssr-query"');
    expect(pkgSource).not.toContain('devtools');

    expect(routerSource).toContain('setupRouterSsrQueryIntegration');
    expect(routerSource).toContain('new QueryClient(');
    expect(routerSource).toContain('context: { queryClient }');

    expect(rootRouteSource).toContain('createRootRouteWithContext<RouterContext>()');

    expect(publicRouteSource).toContain('loader:');
    expect(publicRouteSource).toContain('queryClient.ensureQueryData(');
    expect(publicRouteSource).toContain('publicInvitationQueryOptions(params.slug)');
    expect(publicRouteSource).toContain('publicWishesQueryOptions(invitation.invitationId)');

    expect(publicPageSource).toContain('useQuery(');
    expect(publicPageSource).toContain('useQueryClient()');
    expect(publicPageSource).not.toContain('useEffect(');
  });

  it('audit konsistensi UI/UX: EmptyState/BackLink seragam, komponen bersama tanpa kontrol mentah, dan gaya duplikat mati bersih', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const read = (rel: string) => readFileSync(path.join(rootDir, rel), 'utf8');

    const projectPages = [
      'src/features/projects/ProjectSummaryPage.tsx',
      'src/features/templates/TemplateGalleryPage.tsx',
      'src/features/eventData/EventDataPage.tsx',
      'src/features/editor/EditorPage.tsx',
      'src/features/export/ExportPage.tsx',
      'src/features/guests/GuestsPage.tsx',
      'src/features/labels/LabelPage.tsx',
      'src/features/digital/DigitalSettingsPage.tsx',
      'src/features/digital/DigitalPreviewPage.tsx',
    ];
    for (const rel of projectPages) {
      const src = read(rel);
      expect(src).not.toContain('← Kembali ke daftar proyek');
      expect(src).toContain('styles.loadingText');
      expect(src).toContain('<HeaderPage');
      expect(src).toContain('<EmptyState');
    }

    expect(read('src/routes/__root.tsx')).toContain('<EmptyState');
    expect(read('src/features/digital/PublicInvitationPage.tsx')).toContain('<EmptyState');
    expect(read('src/features/digital/PublicInvitationPage.tsx')).not.toContain('styles.emptyState');

    const guestsSrc = read('src/features/guests/GuestsPage.tsx');
    expect(guestsSrc).toContain('<CheckboxField');
    expect(guestsSrc).not.toContain('type="checkbox"');

    const exportSrc = read('src/features/export/ExportPage.tsx');
    expect(exportSrc).toContain('<CheckboxField');
    expect(exportSrc).not.toContain('type="checkbox"');

    const labelSrc = read('src/features/labels/LabelPage.tsx');
    expect(labelSrc).toContain('<Alert variant="success">');
    expect(labelSrc).not.toContain('labelStyles.success');

    const previewSrc = read('src/features/digital/DigitalPreviewPage.tsx');
    expect(previewSrc).not.toContain('paddingBottom: 0');
    expect(previewSrc).toContain('styles.pageFlushBottom');

    const inviteViewSrc = read('src/features/digital/DigitalInvitationView.tsx');
    expect(inviteViewSrc).toContain('<Pause ');
    expect(inviteViewSrc).toContain('<Music ');
    expect(inviteViewSrc).not.toContain("'❚❚'");
    expect(inviteViewSrc).not.toContain("'♪'");

    const sharedStyle = read('src/styles/shared.ts');
    const labelStyle = read('src/styles/labels.ts');
    const exportStyle = read('src/styles/export.ts');
    expect(sharedStyle).not.toContain('successNotice:');
    expect(sharedStyle).not.toContain('emptyState:');
    expect(sharedStyle).not.toContain('fieldLabel:');
    expect(labelStyle).not.toContain('checkboxRow:');
    expect(labelStyle).not.toContain('success:');
    expect(exportStyle).not.toContain('checkRow:');
  });

  it('seluruh aplikasi dan undangan digital memakai sistem desain PAQ Logistics sambil menjaga kertas pratinjau tetap tajam 0px', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const inviteViewSrc = readFileSync(
      path.join(rootDir, 'src/features/digital/DigitalInvitationView.tsx'),
      'utf8',
    );
    const publicPageSrc = readFileSync(
      path.join(rootDir, 'src/features/digital/PublicInvitationPage.tsx'),
      'utf8',
    );
    const digitalStyleSrc = readFileSync(
      path.join(rootDir, 'src/styles/digital.ts'),
      'utf8',
    );
    const componentStyleSrc = readFileSync(
      path.join(rootDir, 'src/styles/components.ts'),
      'utf8',
    );
    const labelStyleSrc = readFileSync(path.join(rootDir, 'src/styles/labels.ts'), 'utf8');
    const templateStyleSrc = readFileSync(path.join(rootDir, 'src/styles/templates.ts'), 'utf8');
    const exportStyleSrc = readFileSync(path.join(rootDir, 'src/styles/export.ts'), 'utf8');

    expect(inviteViewSrc).toContain('data-invitation-theme="paq"');
    expect(inviteViewSrc).toContain('digitalStyles.coverCard');
    expect(inviteViewSrc).toContain('digitalStyles.sessionGrid');
    expect(inviteViewSrc).toContain('digitalStyles.envelopeGrid');
    expect(inviteViewSrc).toContain('digitalStyles.interactionGrid');
    expect(inviteViewSrc).not.toContain('safeHexColor(');
    expect(inviteViewSrc).not.toContain('style={{ color: themeColor');

    for (const label of [
      'Buka undangan',
      'Waktu &amp; tempat',
      'Galeri foto',
      'Amplop digital',
      'Konfirmasi kehadiran',
      'Ucapan &amp; doa',
      'Buka peta lokasi',
      'Simpan ke kalender',
      'Salin nomor',
      'Kirim konfirmasi',
      'Kirim ucapan',
    ]) {
      expect(inviteViewSrc).toContain(label);
    }

    expect(publicPageSrc).toContain('data-invitation-theme="paq"');
    expect(publicPageSrc).toContain('digitalStyles.guestPage');

    expect(digitalStyleSrc).toContain('maxWidth: 960');
    expect(digitalStyleSrc).toContain('borderRadius: 24');
    expect(digitalStyleSrc).toContain('borderRadius: 16');
    expect(digitalStyleSrc).toContain('borderRadius: 9999');
    expect(digitalStyleSrc).not.toContain('Great Vibes');
    expect(digitalStyleSrc).not.toContain('--embun-');

    expect(componentStyleSrc).toContain('borderRadius: 9999');
    expect(componentStyleSrc).toContain('borderRadius: 24');
    expect(componentStyleSrc).toContain('borderRadius: 16');
    expect(componentStyleSrc).toContain('borderRadius: 12');

    // Permukaan kertas cetak & stiker wajib tetap 0px tajam.
    expect(labelStyleSrc).toContain('borderRadius: 0');
    expect(templateStyleSrc).toContain('borderRadius: 0');
    expect(exportStyleSrc).toContain('borderRadius: 0');
  });

  it('kepala panel Editor dan Posisi & Jarak tetap menempel dengan judul utama mengecil saat badan panel digulir', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const editorStyleSrc = readFileSync(path.join(rootDir, 'src/styles/editor.ts'), 'utf8');
    const editorPageSrc = readFileSync(
      path.join(rootDir, 'src/features/editor/EditorPage.tsx'),
      'utf8',
    );
    const labelPageSrc = readFileSync(
      path.join(rootDir, 'src/features/labels/LabelPage.tsx'),
      'utf8',
    );

    expect(editorStyleSrc).toContain("overflow: 'hidden'");
    expect(editorStyleSrc).toContain('panelHeaderFixed:');
    expect(editorStyleSrc).toContain('panelTitleFixed:');
    expect(editorStyleSrc).toContain('panelTitleText:');
    expect(editorStyleSrc).toContain('panelBody:');
    expect(editorStyleSrc).toContain('fontSize: 18');
    expect(editorStyleSrc).toContain('fontSize: 15');

    // EditorPage menerapkan header tetap & mengecilkan judul di kedua cabang panel (elemen & halaman).
    expect(editorPageSrc).toContain('panelScrolled && editorStyles.panelHeaderFixed');
    expect(editorPageSrc).toContain('panelScrolled && editorStyles.panelTitleFixed');
    expect(editorPageSrc).toContain('onScroll={handlePanelBodyScroll}');
    expect(editorPageSrc.match(/editorStyles\.panelHeaderFixed/g)?.length).toBe(2);
    expect(editorPageSrc.match(/editorStyles\.panelTitleFixed/g)?.length).toBe(2);
    expect(editorPageSrc.match(/editorStyles\.panelBody/g)?.length).toBe(2);

    // LabelPage menerapkan perilaku yang sama pada panel Posisi & Jarak.
    expect(labelPageSrc).toContain('layoutPanelScrolled && editorStyles.panelHeaderFixed');
    expect(labelPageSrc).toContain('layoutPanelScrolled && editorStyles.panelTitleFixed');
    expect(labelPageSrc).toContain('onScroll={handleLayoutPanelScroll}');
    expect(labelPageSrc).toContain('editorStyles.panelBody');
  });

  it('ProjectSummaryPage memindahkan pengeditan teks ke langsung di atas pratinjau yang diperbesar tanpa daftar teks terpisah', () => {
    const sampleElements = [
      {
        id: 'frame-1',
        kind: 'bentuk',
        xMm: 4,
        yMm: 4,
        widthMm: 100,
        heightMm: 140,
        layer: 3,
        props: { shape: 'kotak' as const, stroke: '#111111', strokeWidthMm: 0.4 },
      },
      {
        id: 'text-1',
        kind: 'teks',
        xMm: 10,
        yMm: 20,
        widthMm: 88,
        heightMm: 14,
        layer: 1,
        props: { text: 'Undangan Pernikahan', fontSizeMm: 5 },
      },
      {
        id: 'text-2',
        kind: 'teks',
        xMm: 10,
        yMm: 42,
        widthMm: 88,
        heightMm: 12,
        layer: 2,
        props: { text: '', fontSizeMm: 4 },
      },
    ];

    // Mode pasif (Galeri/Ekspor/Digital) tidak merender tombol klik.
    const passiveHtml = renderToString(
      <PagePreview
        paperWidthMm={108}
        paperHeightMm={148}
        backgroundColor="#ffffff"
        elements={sampleElements}
        widthPx={280}
      />,
    );
    expect(passiveHtml).toContain('Undangan Pernikahan');
    expect(passiveHtml).not.toContain('<button');

    // Mode edit (Ringkasan Proyek) merender teks sebagai tombol aksesibel dan menampilkan tanda (kosong) bila teks kosong.
    const editableHtml = renderToString(
      <PagePreview
        paperWidthMm={108}
        paperHeightMm={148}
        backgroundColor="#ffffff"
        elements={sampleElements}
        widthPx={400}
        activeTextId="text-1"
        onTextClick={() => {}}
      />,
    );
    expect(editableHtml).toContain('<button');
    expect(editableHtml).toContain('aria-label="Ubah teks: Undangan Pernikahan"');
    expect(editableHtml).toContain('aria-label="Ubah teks kosong"');
    expect(editableHtml).toContain('(kosong)');

    const rootDir = path.resolve(import.meta.dirname, '..');
    const summarySrc = readFileSync(
      path.join(rootDir, 'src/features/projects/ProjectSummaryPage.tsx'),
      'utf8',
    );
    const previewSrc = readFileSync(
      path.join(rootDir, 'src/features/templates/PagePreview.tsx'),
      'utf8',
    );
    const templateStyleSrc = readFileSync(path.join(rootDir, 'src/styles/templates.ts'), 'utf8');

    // Daftar teks terpisah di bawah pratinjau sudah dipindahkan ke interaksi pratinjau & jendela Ubah Teks.
    expect(summarySrc).not.toContain('Teks di Halaman');
    expect(summarySrc).not.toContain('templateStyles.elementList');
    expect(summarySrc).toContain('onTextClick={');
    expect(summarySrc).toContain('ResizeObserver');
    expect(summarySrc).toContain('MAX_PREVIEW_WIDTH_PX = 440');
    expect(summarySrc).toContain('Kembalikan Otomatis');
    expect(summarySrc).toContain('Ketuk teks langsung pada pratinjau untuk mengubah isinya.');

    // Elemen dekorasi tidak menghalangi ketukan teks dan gaya tombol teks bersih saat diam.
    expect(previewSrc).toContain('templateStyles.previewNonInteractive');
    expect(templateStyleSrc).toContain("pointerEvents: 'none'");
    expect(templateStyleSrc).toContain('previewTextButton:');
    expect(templateStyleSrc).not.toContain('elementList:');
  });

  it('halaman Label, Daftar Tamu, dan Ringkasan Proyek tidak menampilkan kotak ringkasan StatGrid agar langsung ke isi utama', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const pages = [
      'src/features/labels/LabelPage.tsx',
      'src/features/guests/GuestsPage.tsx',
      'src/features/projects/ProjectSummaryPage.tsx',
    ];
    for (const relPath of pages) {
      const source = readFileSync(path.join(rootDir, relPath), 'utf8');
      expect(source).not.toContain('<StatGrid');
      expect(source).not.toContain('<StatCard');
    }
  });

  it('sampul undangan digital menampilkan sapaan tamu bergaris halus tanpa gaya stiker dan tanpa tulisan di tempat', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const viewSource = readFileSync(
      path.join(rootDir, 'src/features/digital/DigitalInvitationView.tsx'),
      'utf8',
    );
    const styleSource = readFileSync(path.join(rootDir, 'src/styles/digital.ts'), 'utf8');
    const guestBoxBlock = styleSource.slice(
      styleSource.indexOf('coverGuestBox: {'),
      styleSource.indexOf('coverGuestLabel:'),
    );

    expect(viewSource).toContain('Kepada Yth. Bapak/Ibu/Saudara/i');
    expect(viewSource).not.toContain('di tempat');
    expect(viewSource).not.toContain('coverPlace');
    expect(viewSource).not.toContain('<figcaption');
    expect(viewSource).not.toContain('previewCaption');
    expect(viewSource).not.toContain('type="radio"');
    expect(viewSource).toContain('role="radio"');
    expect(viewSource).toContain('aria-checked={selected}');
    const coverBlock =
      viewSource.match(/aria-label="Sampul undangan"[\s\S]*?<\/section>/)?.[0] ?? '';
    expect(coverBlock).not.toContain('<PagePreview');
    expect(viewSource).toMatch(/\{!opened\s*\?\s*\(\s*<section[^>]*aria-label="Sampul undangan"/);
    expect(styleSource).not.toContain('coverPlace');
    expect(styleSource).not.toContain('radioLabel');
    expect(guestBoxBlock).toContain("backgroundColor: 'transparent'");
    expect(guestBoxBlock).toContain('borderTopWidth: 1');
    expect(guestBoxBlock).toContain('borderBottomWidth: 1');
    expect(guestBoxBlock).not.toContain('borderRadius:');
    expect(guestBoxBlock).not.toContain('colors.surfaceLowest');
  });

  it('panel properti Editor menjadi sidebar penuh menempel di kanan pada desktop dan tetap bisa dibuka tutup', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const editorSrc = readFileSync(path.join(rootDir, 'src/features/editor/EditorPage.tsx'), 'utf8');
    const editorStyleSrc = readFileSync(path.join(rootDir, 'src/styles/editor.ts'), 'utf8');
    const labelSrc = readFileSync(path.join(rootDir, 'src/features/labels/LabelPage.tsx'), 'utf8');

    expect(editorSrc).toContain('const [panelOpen, setPanelOpen] = useState(false);');
    expect(editorSrc).toContain('editorStyles.pageShellWithSidebar');
    expect(editorSrc).toContain('editorStyles.panelDesktopSidebar');
    expect(editorSrc).toContain('!panelOpen && editorStyles.panelHidden');
    expect(labelSrc).not.toContain('panelDesktopSidebar');

    const sidebarBlock = editorStyleSrc.slice(
      editorStyleSrc.indexOf('panelDesktopSidebar: {'),
      editorStyleSrc.indexOf('panelHeader: {'),
    );
    expect(sidebarBlock).toContain("position: 'fixed'");
    expect(sidebarBlock).toContain('end: { default: 0');
    expect(sidebarBlock).toContain('width: { default: 340');
    expect(sidebarBlock).toContain('bottom: 0');
    expect(sidebarBlock).toContain('borderStartWidth: 1');
  });

  it('BackLink bergaya ghost kapsul tanpa garis bawah', () => {
    const rootDir = path.resolve(import.meta.dirname, '..');
    const componentStyleSrc = readFileSync(
      path.join(rootDir, 'src/styles/components.ts'),
      'utf8',
    );
    const backLinkBlock = componentStyleSrc.slice(
      componentStyleSrc.indexOf('backLink: {'),
      componentStyleSrc.indexOf('field: {'),
    );

    expect(backLinkBlock).toContain("textDecoration: 'none'");
    expect(backLinkBlock).not.toContain('underline');
    expect(backLinkBlock).toContain("default: 'transparent'");
    expect(backLinkBlock).toContain("':hover': colors.surfaceHigh");
    expect(backLinkBlock).toContain("borderColor: 'transparent'");
    expect(backLinkBlock).toContain('borderRadius: 9999');
    expect(backLinkBlock).toContain('minHeight: 44');
  });
});
