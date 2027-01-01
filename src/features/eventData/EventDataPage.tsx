import * as stylex from '@stylexjs/stylex';
import { componentStyles } from '@/styles/components';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import {
  formatTanggalHijriah,
  formatTanggalIndonesia,
  normalizeEventData,
  TIME_ZONES,
  type EventData,
} from '@/domain/eventData';
import { eventTypeLabel, type EventType } from '@/domain/project';
import { db } from '@/storage/db';
import { updateEventData } from '@/storage/design';
import { styles } from '@/styles/shared';
import { templateStyles } from '@/styles/templates';
import { ArrowLeft, LayoutGrid } from 'lucide-react';
import {
  BackLink,
  EmptyState,
  HeaderPage,
  LinkButton,
  SelectField,
  TextAreaField,
  TextField,
  useSyncSaveStatus,
  type SaveStatusState,
} from '@/components';

type FieldKind = 'text' | 'date' | 'time' | 'textarea' | 'checkbox' | 'timezone';

interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  placeholder?: string;
  wide?: boolean;
}

interface SectionDef {
  title: string;
  fields: FieldDef[];
}

function sectionsFor(eventType: EventType): SectionDef[] {
  const penutup: SectionDef = {
    title: 'Teks Undangan',
    fields: [
      { key: 'openingText', label: 'Teks pembuka', kind: 'textarea', wide: true },
      { key: 'closingText', label: 'Teks penutup', kind: 'textarea', wide: true },
      { key: 'showHijriah', label: 'Tampilkan tanggal Hijriah di bawah tanggal acara', kind: 'checkbox', wide: true },
    ],
  };
  if (eventType === 'pernikahan') {
    return [
      {
        title: 'Mempelai Pria',
        fields: [
          { key: 'groomNickname', label: 'Nama panggilan', kind: 'text', placeholder: 'mis. Andi' },
          { key: 'groomFullName', label: 'Nama lengkap', kind: 'text', placeholder: 'mis. Andi Saputra, S.T.' },
          { key: 'groomFather', label: 'Nama ayah', kind: 'text', placeholder: 'mis. Bapak H. Ahmad' },
          { key: 'groomMother', label: 'Nama ibu', kind: 'text', placeholder: 'mis. Ibu Hj. Fatimah' },
        ],
      },
      {
        title: 'Mempelai Wanita',
        fields: [
          { key: 'brideNickname', label: 'Nama panggilan', kind: 'text', placeholder: 'mis. Sari' },
          { key: 'brideFullName', label: 'Nama lengkap', kind: 'text', placeholder: 'mis. Sari Wulandari, S.Pd.' },
          { key: 'brideFather', label: 'Nama ayah', kind: 'text' },
          { key: 'brideMother', label: 'Nama ibu', kind: 'text' },
        ],
      },
      {
        title: 'Akad Nikah',
        fields: [
          { key: 'akadDate', label: 'Tanggal akad', kind: 'date' },
          { key: 'akadTime', label: 'Waktu akad', kind: 'time' },
          { key: 'akadPlace', label: 'Tempat akad', kind: 'text', placeholder: 'mis. Masjid Al-Ikhlas', wide: true },
        ],
      },
      {
        title: 'Resepsi',
        fields: [
          { key: 'resepsiDate', label: 'Tanggal resepsi', kind: 'date' },
          { key: 'resepsiTime', label: 'Waktu resepsi', kind: 'time' },
          { key: 'resepsiPlace', label: 'Tempat resepsi', kind: 'text', placeholder: 'mis. Gedung Serbaguna', wide: true },
          { key: 'address', label: 'Alamat lokasi', kind: 'textarea', wide: true },
          { key: 'mapLink', label: 'Tautan peta (Google Maps)', kind: 'text', wide: true },
          { key: 'timeZone', label: 'Zona waktu', kind: 'timezone' },
        ],
      },
      penutup,
    ];
  }
  if (eventType === 'khitanan') {
    return [
      {
        title: 'Anak dan Orang Tua',
        fields: [
          { key: 'childName', label: 'Nama anak', kind: 'text', wide: true },
          { key: 'fatherName', label: 'Nama ayah', kind: 'text' },
          { key: 'motherName', label: 'Nama ibu', kind: 'text' },
        ],
      },
      {
        title: 'Acara',
        fields: [
          { key: 'eventDate', label: 'Tanggal acara', kind: 'date' },
          { key: 'eventTime', label: 'Waktu acara', kind: 'time' },
          { key: 'eventPlace', label: 'Tempat acara', kind: 'text', wide: true },
          { key: 'address', label: 'Alamat lokasi', kind: 'textarea', wide: true },
          { key: 'mapLink', label: 'Tautan peta (Google Maps)', kind: 'text', wide: true },
          { key: 'timeZone', label: 'Zona waktu', kind: 'timezone' },
        ],
      },
      penutup,
    ];
  }
  return [
    {
      title: 'Bayi dan Orang Tua',
      fields: [
        { key: 'babyName', label: 'Nama bayi', kind: 'text', wide: true },
        { key: 'fatherName', label: 'Nama ayah', kind: 'text' },
        { key: 'motherName', label: 'Nama ibu', kind: 'text' },
        { key: 'birthDate', label: 'Tanggal lahir', kind: 'date' },
        { key: 'showBirthDate', label: 'Tampilkan tanggal lahir di undangan', kind: 'checkbox' },
      ],
    },
    {
      title: 'Acara',
      fields: [
        { key: 'eventDate', label: 'Tanggal acara', kind: 'date' },
        { key: 'eventTime', label: 'Waktu acara', kind: 'time' },
        { key: 'eventPlace', label: 'Tempat acara', kind: 'text', wide: true },
        { key: 'address', label: 'Alamat lokasi', kind: 'textarea', wide: true },
        { key: 'mapLink', label: 'Tautan peta (Google Maps)', kind: 'text', wide: true },
        { key: 'timeZone', label: 'Zona waktu', kind: 'timezone' },
      ],
    },
    penutup,
  ];
}

export function EventDataPage({ projectId }: { projectId: string }) {
  const [mounted, setMounted] = useState(false);
  const [draft, setDraft] = useState<EventData | null>(null);
  const [saveState, setSaveState] = useState<SaveStatusState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingDraft = useRef<EventData | null>(null);
  const initializedFor = useRef<string | null>(null);

  useEffect(() => setMounted(true), []);
  useSyncSaveStatus(
    saveState,
    saveState === 'saved' ? 'Tersimpan otomatis di browser ini' : undefined,
  );
  useEffect(() => {
    const flushPending = () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (pendingDraft.current) {
        const toSave = pendingDraft.current;
        pendingDraft.current = null;
        void updateEventData(db, projectId, toSave);
      }
    };
    window.addEventListener('pagehide', flushPending);
    return () => {
      window.removeEventListener('pagehide', flushPending);
      flushPending();
    };
  }, [projectId]);

  const project = useLiveQuery(
    async () => (mounted ? ((await db.projects.get(projectId)) ?? null) : undefined),
    [mounted, projectId],
    undefined,
  );

  useEffect(() => {
    if (project && initializedFor.current !== project.id) {
      initializedFor.current = project.id;
      setDraft(normalizeEventData(project.eventType, project.eventData));
    }
  }, [project]);

  function handleChange(key: string, value: string | boolean) {
    if (!draft) return;
    const next = { ...draft, [key]: value } as EventData;
    setDraft(next);
    pendingDraft.current = next;
    setSaveState('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      const toSave = pendingDraft.current;
      pendingDraft.current = null;
      if (!toSave) return;
      void updateEventData(db, projectId, toSave)
        .then(() => setSaveState('saved'))
        .catch(() => setSaveState('error'));
    }, 600);
  }

  if (!mounted || project === undefined) {
    return (
      <main {...stylex.props(styles.page)}>
        <p>Memuat formulir data acara…</p>
      </main>
    );
  }
  if (project === null) {
    return (
      <main {...stylex.props(styles.page)}>
        <EmptyState
          title="Proyek tidak ditemukan"
          action={<BackLink to="/">← Kembali ke daftar proyek</BackLink>}
        />
      </main>
    );
  }

  const values = (draft ?? normalizeEventData(project.eventType, project.eventData)) as unknown as Record<
    string,
    string | boolean
  >;
  const showHijriah = values.showHijriah === true;

  return (
    <main {...stylex.props(styles.page)}>
      <HeaderPage
        title="Data Acara"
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
        description={`${project.name} · ${eventTypeLabel(project.eventType)}. Isian otomatis mengisi template di semua halaman.`}
        actions={
          <LinkButton
            variant="primary"
            size="sm"
            leftIcon={<LayoutGrid size={16} aria-hidden="true" />}
            to="/proyek/$id/template"
            params={{ id: project.id }}
          >
            Template
          </LinkButton>
        }
      />

      {sectionsFor(project.eventType).map((section) => (
        <section key={section.title} {...stylex.props(templateStyles.formSection)}>
          <h2 {...stylex.props(templateStyles.formSectionTitle)}>{section.title}</h2>
          <div {...stylex.props(templateStyles.formGrid)}>
            {section.fields.map((field) => {
              const value = values[field.key];
              const fieldId = `data-${field.key}`;
              if (field.kind === 'checkbox') {
                return (
                  <div
                    key={field.key}
                    {...stylex.props(templateStyles.checkboxRow)}
                    style={field.wide ? { gridColumn: '1 / -1' } : undefined}
                  >
                    <input
                      id={fieldId}
                      type="checkbox"
                        {...stylex.props(componentStyles.checkbox)}
                      checked={value === true}
                      onChange={(event) => handleChange(field.key, event.target.checked)}
                    />
                    <label htmlFor={fieldId}>{field.label}</label>
                  </div>
                );
              }
              const helperText =
                field.kind === 'date' && typeof value === 'string' && value
                  ? `${formatTanggalIndonesia(value)}${
                      showHijriah && formatTanggalHijriah(value)
                        ? ` · ${formatTanggalHijriah(value)}`
                        : ''
                    }`
                  : undefined;
              return (
                <div
                  key={field.key}
                  style={field.wide ? { gridColumn: '1 / -1' } : undefined}
                >
                  {field.kind === 'textarea' ? (
                    <TextAreaField
                      compact
                      label={field.label}
                      id={fieldId}
                      rows={field.key === 'address' ? 2 : 4}
                      value={typeof value === 'string' ? value : ''}
                      onChange={(event) => handleChange(field.key, event.target.value)}
                    />
                  ) : field.kind === 'timezone' ? (
                    <SelectField
                      compact
                      label={field.label}
                      id={fieldId}
                      value={typeof value === 'string' ? value : 'WITA'}
                      onChange={(event) => handleChange(field.key, event.target.value)}
                    >
                      {TIME_ZONES.map((zone) => (
                        <option key={zone} value={zone}>{zone}</option>
                      ))}
                    </SelectField>
                  ) : (
                    <TextField
                      compact
                      label={field.label}
                      id={fieldId}
                      type={field.kind}
                      placeholder={field.placeholder}
                      helperText={helperText}
                      value={typeof value === 'string' ? value : ''}
                      onChange={(event) => handleChange(field.key, event.target.value)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
