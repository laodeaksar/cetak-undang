import * as stylex from '@stylexjs/stylex';
import { componentStyles } from '@/styles/components';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import type { Guest } from '@/domain/project';
import {
  findDuplicateNames,
  guestsFromTable,
  guessColumnMapping,
  normalizeGuestName,
  parseCsvTable,
  parseExcelTable,
  parsePastedGuests,
  previewImport,
  validateImportFileSize,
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
import { ArrowLeft, Plus, Tag, Upload } from 'lucide-react';
import {
  Alert,
  BackLink,
  Badge,
  Button,
  Card,
  EmptyState,
  HeaderPage,
  LinkButton,
  Modal,
  SearchInput,
  SelectField,
  StatCard,
  StatGrid,
  Tabs,
  TextAreaField,
  TextField,
  UploadField,
  useConfirm,
  useToast,
} from '@/components';

interface GuestForm {
  name: string;
  greeting: string;
  address: string;
}

const EMPTY_FORM: GuestForm = { name: '', greeting: '', address: '' };

export function GuestsPage({ projectId }: { projectId: string }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<GuestForm>(EMPTY_FORM);
  const [editing, setEditing] = useState<Guest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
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

  function openAddModal() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
    setFormOpen(true);
  }

  function closeFormModal() {
    setFormOpen(false);
    setEditing(null);
    setForm(EMPTY_FORM);
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      if (editing) {
        await updateGuest(db, editing.id, form);
        showToast(`Tamu "${form.name.trim()}" diperbarui.`, 'success');
      } else {
        await addGuest(db, projectId, form);
        showToast(`Tamu "${form.name.trim()}" ditambahkan.`, 'success');
      }
      setEditing(null);
      setForm(EMPTY_FORM);
      setFormOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan tamu.');
    }
  }

  async function handleDeleteGuest(guest: Guest) {
    const ok = await confirm({
      title: 'Hapus tamu ini?',
      description: `Tamu "${guest.name}" akan dihapus dari daftar tamu proyek ini.`,
      confirmLabel: 'Ya, Hapus Tamu',
      variant: 'danger',
    });
    if (!ok) return;
    await deleteGuest(db, guest.id);
    showToast(`Tamu "${guest.name}" dihapus.`, 'success');
  }

  return (
    <main {...stylex.props(styles.page)}>
      {!mounted || project === undefined || guests === undefined ? (
        <p>Memuat daftar tamu…</p>
      ) : project === null ? (
        <>
          <HeaderPage
            title="Tamu"
            description="Kelola daftar nama tamu untuk pencetakan label stiker dan undangan digital."
            back={
              <BackLink to="/" aria-label="Kembali ke daftar proyek">
                <ArrowLeft size={16} aria-hidden="true" />
                <span>Daftar Proyek</span>
              </BackLink>
            }
          />
          <EmptyState title="Proyek tidak ditemukan" />
        </>
      ) : (
        <>
          <HeaderPage
            title="Tamu"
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
            description={`${project.name}. Urutan daftar ini adalah urutan label dicetak.`}
            status={`${guests.length} tamu · ${guests.filter((g) => g.printed).length} dicetak`}
            actions={
              <>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus size={16} aria-hidden="true" />}
                  onClick={openAddModal}
                >
                  Tambah Tamu
                </Button>
                <LinkButton
                  size="sm"
                  leftIcon={<Tag size={16} aria-hidden="true" />}
                  to="/proyek/$id/label"
                  params={{ id: projectId }}
                >
                  Label
                </LinkButton>
                <Button
                  size="sm"
                  leftIcon={<Upload size={16} aria-hidden="true" />}
                  onClick={() => setImportOpen(true)}
                >
                  Impor
                </Button>
              </>
            }
          />

          <StatGrid>
            <StatCard label="Total Tamu" value={guests.length} />
            <StatCard
              label="Sudah Dicetak"
              value={guests.filter((g) => g.printed).length}
              tone="success"
            />
            <StatCard
              label="Belum Dicetak"
              value={guests.filter((g) => !g.printed).length}
              tone={guests.some((g) => !g.printed) ? 'accent' : 'default'}
            />
            <StatCard
              label="Nama Ganda"
              value={duplicateNames.length}
              tone={duplicateNames.length > 0 ? 'warning' : 'default'}
              sublabel={duplicateNames.length > 0 ? 'Perlu diperiksa' : 'Semua unik'}
            />
          </StatGrid>

          {duplicateNames.length > 0 ? (
            <Alert variant="warning">
              <strong>Ada nama ganda:</strong> {duplicateNames.join(', ')}. Periksa
              sebelum mencetak label agar tidak ada tamu yang menerima dua undangan.
            </Alert>
          ) : null}

          <Card title="Semua Tamu">
            <div {...stylex.props(styles.toolbar)}>
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Cari nama atau alamat tamu"
                ariaLabel="Cari tamu"
              />
            </div>
            {guests.length === 0 ? (
              <EmptyState
                title="Belum ada tamu"
                description="Tekan Tambah Tamu di atas, atau impor dari Excel, CSV, dan tempel daftar lewat tombol Impor."
              />
            ) : visibleGuests.length === 0 ? (
              <p>Tidak ada tamu yang cocok dengan pencarian.</p>
            ) : (
              <div>
                {visibleGuests.map((guest, index) => (
                  <div key={guest.id} {...stylex.props(labelStyles.guestRow)}>
                    <div {...stylex.props(labelStyles.guestMain)}>
                      <div {...stylex.props(labelStyles.guestNameRow)}>
                        <div {...stylex.props(labelStyles.guestName)}>
                          {index + 1}. {guest.name}
                        </div>
                        {duplicateNames.some(
                          (name) =>
                            normalizeGuestName(name) === normalizeGuestName(guest.name),
                        ) ? (
                          <Badge variant="danger">Nama ganda</Badge>
                        ) : null}
                        {guest.printed ? (
                          <Badge variant="success">Sudah dicetak</Badge>
                        ) : null}
                      </div>
                      <div {...stylex.props(labelStyles.guestMeta)}>
                        {guest.greeting ? `${guest.greeting} · ` : ''}
                        {guest.address || 'di Tempat'}
                      </div>
                    </div>
                    <label {...stylex.props(labelStyles.checkboxRow)}>
                      <input
                        type="checkbox"
                        {...stylex.props(componentStyles.checkbox)}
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
                        setError(null);
                        setFormOpen(true);
                      }}
                    >
                      Ubah
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => void handleDeleteGuest(guest)}
                    >
                      Hapus
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Modal
            open={formOpen}
            onClose={closeFormModal}
            title={editing ? `Ubah Tamu: ${editing.name}` : 'Tambah Tamu'}
            footer={
              <>
                <Button onClick={closeFormModal}>Batal</Button>
                <Button variant="primary" type="submit" form="guest-form">
                  {editing ? 'Simpan Perubahan' : 'Tambah Tamu'}
                </Button>
              </>
            }
          >
            <form id="guest-form" onSubmit={handleSubmit}>
              <div {...stylex.props(labelStyles.formGrid)}>
                <TextField
                  compact
                  label="Nama tamu"
                  id="guest-name"
                  type="text"
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                  placeholder="Contoh: Bapak Andi Saputra"
                />
                <TextField
                  compact
                  label="Sapaan khusus (boleh kosong)"
                  id="guest-greeting"
                  type="text"
                  value={form.greeting}
                  onChange={(event) =>
                    setForm({ ...form, greeting: event.target.value })
                  }
                  placeholder="Kosong = Bapak/Ibu/Saudara/i"
                />
                <TextField
                  compact
                  label="Alamat / keterangan (boleh kosong)"
                  id="guest-address"
                  type="text"
                  value={form.address}
                  onChange={(event) =>
                    setForm({ ...form, address: event.target.value })
                  }
                  placeholder="Kosong = di Tempat"
                />
              </div>
              {error ? <Alert variant="error">{error}</Alert> : null}
            </form>
          </Modal>

          {importOpen ? (
            <ImportGuestsDialog
              existingNames={guests.map((guest) => guest.name)}
              onClose={() => setImportOpen(false)}
              onImport={async (imported) => {
                const added = await addGuests(db, projectId, imported);
                setImportOpen(false);
                showToast(`${added.length} tamu berhasil diimpor.`, 'success');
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
      validateImportFileSize(file.size);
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
        <Tabs
          items={[
            { value: 'paste', label: 'Tempel Daftar' },
            { value: 'file', label: 'File Excel / CSV' },
          ]}
          value={mode}
          onChange={setMode}
          ariaLabel="Cara impor tamu"
        />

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
            <UploadField
              label="File Excel (.xlsx) atau CSV"
              buttonLabel="Pilih File Tamu"
              accept=".xlsx,.csv"
              helperText="Baris pertama adalah judul kolom."
              fileName={fileName || undefined}
              onFiles={(files) => {
                const file = files?.[0];
                if (file) void handleFile(file);
              }}
            />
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
