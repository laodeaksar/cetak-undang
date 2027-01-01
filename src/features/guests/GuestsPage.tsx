import * as stylex from '@stylexjs/stylex';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import type { Guest } from '@/domain/project';
import {
  findDuplicateNames,
  guestsFromTable,
  guessColumnMapping,
  parseCsvTable,
  parseExcelTable,
  parsePastedGuests,
  previewImport,
  type ColumnMapping,
  type GuestTable,
  type ImportPreview,
} from '@/label/importGuests';
import { db } from '@/storage/db';
import {
  addGuest,
  addGuests,
  deleteGuest,
  listGuests,
  searchGuests,
  setGuestPrinted,
  updateGuest,
} from '@/storage/guests';
import { labelStyles } from '@/styles/labels';
import { styles } from '@/styles/shared';
import { Alert, BackLink, Badge, Button, Card, EmptyState, LinkButton, Modal, PageHeader, SelectField, TextAreaField, TextField } from '@/components';

interface GuestForm {
  name: string;
  greeting: string;
  address: string;
}

const EMPTY_FORM: GuestForm = { name: '', greeting: '', address: '' };

export function GuestsPage({ projectId }: { projectId: string }) {
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<GuestForm>(EMPTY_FORM);
  const [editing, setEditing] = useState<Guest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => setMounted(true), []);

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

  const visibleGuests = useMemo(
    () => searchGuests(guests ?? [], query),
    [guests, query],
  );
  const duplicateNames = useMemo(
    () => findDuplicateNames((guests ?? []).map((guest) => guest.name)),
    [guests],
  );

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      if (editing) {
        await updateGuest(db, editing.id, form);
        setNotice(`Tamu "${form.name.trim()}" diperbarui.`);
        setEditing(null);
      } else {
        await addGuest(db, projectId, form);
        setNotice(`Tamu "${form.name.trim()}" ditambahkan.`);
      }
      setForm(EMPTY_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tamu.');
    }
  }

  async function handleDelete(guest: Guest) {
    if (!window.confirm(`Hapus tamu "${guest.name}" dari daftar?`)) return;
    await deleteGuest(db, guest.id);
    setNotice(`Tamu "${guest.name}" dihapus.`);
  }

  return (
    <main {...stylex.props(styles.page)}>
      <p>
        <BackLink to="/proyek/$id" params={{ id: projectId }} >
          ← Kembali ke ringkasan proyek
        </BackLink>
      </p>
      {!mounted || project === undefined || guests === undefined ? (
        <p>Memuat daftar tamu…</p>
      ) : project === null ? (
        <EmptyState title="Proyek tidak ditemukan." />
      ) : (
        <>
          <PageHeader
            title="Daftar Tamu"
            description={`Proyek ${project.name}. Urutan daftar ini adalah urutan label dicetak.`}
            actions={
              <>
                <span {...stylex.props(styles.spacer)} />
                <span {...stylex.props(styles.saveStatus)} role="status">
                  {guests.length} tamu · {guests.filter((g) => g.printed).length} sudah
                  dicetak
                </span>
              </>
            }
          />

          <div {...stylex.props(labelStyles.navRow)}>
            <LinkButton variant="primary"
              to="/proyek/$id/label"
              params={{ id: projectId }}
              
            >
              Cetak Label Tamu
            </LinkButton>
            <Button
              
              onClick={() => setImportOpen(true)}
            >
              Impor Tamu
            </Button>
          </div>

          {notice ? (
            <div {...stylex.props(labelStyles.success)} role="status">
              {notice}
            </div>
          ) : null}
          {duplicateNames.length > 0 ? (
            <Alert variant="warning">
              <strong>Ada nama ganda:</strong> {duplicateNames.join(', ')}. Periksa
              sebelum mencetak label agar tidak ada tamu yang menerima dua undangan.
            </Alert>
          ) : null}

          <Card title={editing ? `Ubah Tamu: ${editing.name}` : 'Tambah Tamu'}>
            <form onSubmit={handleSubmit}>
              <div {...stylex.props(labelStyles.formGrid)}>
                <TextField compact label="Nama tamu" id="guest-name" type="text" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Contoh: Bapak Andi Saputra" />
                <TextField compact label="Sapaan khusus (boleh kosong)" id="guest-greeting" type="text" value={form.greeting} onChange={(event) =>
                      setForm({ ...form, greeting: event.target.value })
                    } placeholder="Kosong = Bapak/Ibu/Saudara/i" />
                <TextField compact label="Alamat / keterangan (boleh kosong)" id="guest-address" type="text" value={form.address} onChange={(event) =>
                      setForm({ ...form, address: event.target.value })
                    } placeholder="Kosong = di Tempat" />
              </div>
              {error ? <Alert variant="error">{error}</Alert> : null}
              <div {...stylex.props(styles.toolbar)}>
                <Button variant="primary"
                  type="submit"
                  
                >
                  {editing ? 'Simpan Perubahan' : 'Tambah Tamu'}
                </Button>
                {editing ? (
                  <Button
                    
                    onClick={() => {
                      setEditing(null);
                      setForm(EMPTY_FORM);
                    }}
                  >
                    Batal Ubah
                  </Button>
                ) : null}
              </div>
            </form>
          </Card>

          <Card title="Semua Tamu">
            <div {...stylex.props(styles.toolbar)}>
              <input
                {...stylex.props(styles.input, styles.search)}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Cari nama atau alamat tamu…"
                aria-label="Cari tamu"
              />
            </div>
            {guests.length === 0 ? (
              <EmptyState
                title="Belum ada tamu."
                description="Tambahkan satu per satu di atas, atau impor dari Excel, CSV, dan tempel daftar lewat tombol Impor Tamu."
              />
            ) : visibleGuests.length === 0 ? (
              <p>Tidak ada tamu yang cocok dengan pencarian.</p>
            ) : (
              <div>
                {visibleGuests.map((guest, index) => (
                  <div key={guest.id} {...stylex.props(labelStyles.guestRow)}>
                    <div {...stylex.props(labelStyles.guestMain)}>
                      <div {...stylex.props(labelStyles.guestName)}>
                        {index + 1}. {guest.name}
                      </div>
                      <div {...stylex.props(labelStyles.guestMeta)}>
                        {guest.greeting ? `${guest.greeting} · ` : ''}
                        {guest.address || 'di Tempat'}
                      </div>
                    </div>
                    {duplicateNames.some(
                      (name) =>
                        name.toLocaleLowerCase('id') ===
                        guest.name.toLocaleLowerCase('id'),
                    ) ? (
                      <Badge variant="danger">Nama ganda</Badge>
                    ) : null}
                    {guest.printed ? (
                      <Badge variant="success">Sudah dicetak</Badge>
                    ) : null}
                    <label {...stylex.props(labelStyles.checkboxRow)}>
                      <input
                        type="checkbox"
                        checked={guest.printed}
                        onChange={(event) =>
                          void setGuestPrinted(db, guest.id, event.target.checked)
                        }
                      />
                      Dicetak
                    </label>
                    <Button size="sm"
                      
                      onClick={() => {
                        setEditing(guest);
                        setForm({
                          name: guest.name,
                          greeting: guest.greeting,
                          address: guest.address,
                        });
                      }}
                    >
                      Ubah
                    </Button>
                    <Button variant="danger" size="sm"
                      
                      onClick={() => void handleDelete(guest)}
                    >
                      Hapus
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {importOpen ? (
            <ImportGuestsDialog
              existingNames={guests.map((guest) => guest.name)}
              onClose={() => setImportOpen(false)}
              onImport={async (imported) => {
                const added = await addGuests(db, projectId, imported);
                setImportOpen(false);
                setNotice(`${added.length} tamu berhasil diimpor.`);
              }}
            />
          ) : null}
        </>
      )}
    </main>
  );
}

function ImportGuestsDialog({
  existingNames,
  onClose,
  onImport,
}: {
  existingNames: string[];
  onClose: () => void;
  onImport: (guests: ImportPreview['guests']) => Promise<void>;
}) {
  const [mode, setMode] = useState<'paste' | 'file'>('paste');
  const [pasteText, setPasteText] = useState('');
  const [table, setTable] = useState<GuestTable | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({
    nameColumn: 0,
    addressColumn: null,
    greetingColumn: null,
  });
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const preview: ImportPreview | null = useMemo(() => {
    if (mode === 'paste') {
      if (!pasteText.trim()) return null;
      const totalRows = pasteText.split(/\r?\n/).filter((line) => line.trim()).length;
      return previewImport(parsePastedGuests(pasteText), existingNames, totalRows);
    }
    if (!table) return null;
    return previewImport(
      guestsFromTable(table, mapping),
      existingNames,
      table.rows.length,
    );
  }, [mode, pasteText, table, mapping, existingNames]);

  async function handleFile(file: File) {
    setError(null);
    setBusy(true);
    try {
      const isCsv = file.name.toLocaleLowerCase('id').endsWith('.csv');
      const parsed = isCsv
        ? parseCsvTable(await file.text())
        : await parseExcelTable(await file.arrayBuffer());
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        throw new Error('File tidak berisi baris tamu. Baris pertama dianggap judul kolom.');
      }
      setTable(parsed);
      setMapping(guessColumnMapping(parsed.headers));
      setFileName(file.name);
    } catch (err) {
      setTable(null);
      setError(
        err instanceof Error
          ? err.message
          : 'File tidak bisa dibaca. Pastikan formatnya Excel (.xlsx) atau CSV.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      size="lg"
      title="Impor Tamu"
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button
            variant="primary"
            disabled={!preview || preview.guests.length === 0 || busy}
            onClick={() => {
              if (!preview) return;
              setBusy(true);
              void onImport(preview.guests).finally(() => setBusy(false));
            }}
          >
            {preview && preview.guests.length > 0
              ? `Impor ${preview.guests.length} Tamu`
              : 'Impor Tamu'}
          </Button>
        </>
      }
    >
        <div {...stylex.props(styles.toolbar)}>
          <Button variant={mode === 'paste' ? 'primary' : 'secondary'} onClick={() => setMode('paste')}>
            Tempel Daftar
          </Button>
          <Button variant={mode === 'file' ? 'primary' : 'secondary'}
            
            onClick={() => setMode('file')}
          >
            File Excel / CSV
          </Button>
        </div>

        {mode === 'paste' ? (
          <TextAreaField
            compact
            label="Satu baris satu tamu. Alamat dipisah tanda |"
            id="import-paste"
            rows={6}
            value={pasteText}
            onChange={(event) => setPasteText(event.target.value)}
            placeholder={'Bapak Andi Saputra | Jalan Melati 12\nIbu Sari Wulandari\nKeluarga Besar H. Ahmad'}
          />
        ) : (
          <>
            <div {...stylex.props(labelStyles.field)}>
              <label htmlFor="import-file" {...stylex.props(labelStyles.fieldLabel)}>
                Pilih file Excel (.xlsx) atau CSV. Baris pertama adalah judul kolom.
              </label>
              <input
                id="import-file"
                type="file"
                accept=".xlsx,.csv"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleFile(file);
                }}
              />
              {fileName ? <p {...stylex.props(labelStyles.hint)}>File: {fileName}</p> : null}
            </div>
            {table ? (
              <div {...stylex.props(labelStyles.formGrid)}>
                <SelectField compact label="Kolom nama tamu" id="map-name" value={mapping.nameColumn} onChange={(event) =>
                      setMapping({ ...mapping, nameColumn: Number(event.target.value) })
                    }>
                    {table.headers.map((header, index) => (
                      <option key={index} value={index}>
                        {header}
                      </option>
                    ))}
                  </SelectField>
                <SelectField compact label="Kolom alamat / keterangan" id="map-address" value={mapping.addressColumn ?? -1} onChange={(event) =>
                      setMapping({
                        ...mapping,
                        addressColumn:
                          Number(event.target.value) < 0
                            ? null
                            : Number(event.target.value),
                      })
                    }>
                    <option value={-1}>Tidak ada</option>
                    {table.headers.map((header, index) => (
                      <option key={index} value={index}>
                        {header}
                      </option>
                    ))}
                  </SelectField>
                <SelectField compact label="Kolom sapaan" id="map-greeting" value={mapping.greetingColumn ?? -1} onChange={(event) =>
                      setMapping({
                        ...mapping,
                        greetingColumn:
                          Number(event.target.value) < 0
                            ? null
                            : Number(event.target.value),
                      })
                    }>
                    <option value={-1}>Tidak ada</option>
                    {table.headers.map((header, index) => (
                      <option key={index} value={index}>
                        {header}
                      </option>
                    ))}
                  </SelectField>
              </div>
            ) : null}
          </>
        )}

        {error ? <Alert variant="error">{error}</Alert> : null}

        {preview ? (
          <div>
            <p>
              <strong>Pratinjau:</strong> {preview.guests.length} tamu akan ditambah
              dari {preview.totalRows} baris
              {preview.emptyRows > 0
                ? ` (${preview.emptyRows} baris kosong dibuang)`
                : ''}
              .
            </p>
            {preview.duplicateNames.length > 0 ? (
              <Alert variant="warning">
                <strong>Nama ganda:</strong> {preview.duplicateNames.join(', ')}.
                Nama ini sudah ada di daftar atau muncul dua kali di impor ini.
              </Alert>
            ) : null}
            <div {...stylex.props(labelStyles.tableWrap)}>
              <table {...stylex.props(labelStyles.previewTable)}>
                <thead>
                  <tr>
                    <th {...stylex.props(labelStyles.tableCell)}>Nama</th>
                    <th {...stylex.props(labelStyles.tableCell)}>Sapaan</th>
                    <th {...stylex.props(labelStyles.tableCell)}>Alamat</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.guests.slice(0, 8).map((guest, index) => (
                    <tr key={index}>
                      <td {...stylex.props(labelStyles.tableCell)}>{guest.name}</td>
                      <td {...stylex.props(labelStyles.tableCell)}>{guest.greeting || '—'}</td>
                      <td {...stylex.props(labelStyles.tableCell)}>
                        {guest.address || 'di Tempat'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {preview.guests.length > 8 ? (
              <p {...stylex.props(labelStyles.hint)}>
                Dan {preview.guests.length - 8} tamu lainnya.
              </p>
            ) : null}
          </div>
        ) : null}

    </Modal>
  );
}
