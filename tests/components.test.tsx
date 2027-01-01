import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  PageHeader,
  SelectField,
  TextAreaField,
  TextField,
} from '@/components';

describe('komponen bersama', () => {
  it('Button menampilkan teks dan loading menonaktifkan tombol', () => {
    expect(renderToString(<Button variant="primary">Simpan</Button>)).toContain('Simpan');
    const loading = renderToString(<Button loading>Simpan</Button>);
    expect(loading).toContain('Memproses…');
    expect(loading).toContain('disabled');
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

  it('SelectField dan TextAreaField menampilkan label dan isi', () => {
    const select = renderToString(
      <SelectField label="Jenis acara">
        <option value="pernikahan">Pernikahan</option>
      </SelectField>,
    );
    expect(select).toContain('Jenis acara');
    expect(select).toContain('Pernikahan');
    const area = renderToString(<TextAreaField label="Isi teks" value="Halo" readOnly />);
    expect(area).toContain('Isi teks');
    expect(area).toContain('Halo');
  });

  it('Modal hanya tampil saat open, dengan judul dan footer', () => {
    const closed = renderToString(
      <Modal open={false} title="Judul" onClose={() => {}}>
        Isi
      </Modal>,
    );
    expect(closed).toBe('');
    const open = renderToString(
      <Modal open title="Hapus proyek ini?" onClose={() => {}} footer={<Button>Batal</Button>}>
        <p>Yakin?</p>
      </Modal>,
    );
    expect(open).toContain('role="dialog"');
    expect(open).toContain('aria-modal="true"');
    expect(open).toContain('Hapus proyek ini?');
    expect(open).toContain('Batal');
  });

  it('Badge, Alert, EmptyState, Card, dan PageHeader menampilkan isi', () => {
    expect(renderToString(<Badge variant="success">Sudah dicetak</Badge>)).toContain(
      'Sudah dicetak',
    );
    expect(renderToString(<Alert variant="error">Gagal</Alert>)).toContain('role="alert"');
    expect(renderToString(<Alert variant="warning">Perhatian</Alert>)).toContain('Perhatian');
    const empty = renderToString(
      <EmptyState title="Belum ada tamu." description="Tambahkan dulu." />,
    );
    expect(empty).toContain('Belum ada tamu.');
    expect(empty).toContain('Tambahkan dulu.');
    expect(renderToString(<Card title="Cetak">Isi kartu</Card>)).toContain('Isi kartu');
    const header = renderToString(<PageHeader title="Daftar Tamu" description="Proyek A" />);
    expect(header).toContain('<h1');
    expect(header).toContain('Daftar Tamu');
  });
});
