import { Link } from '@tanstack/react-router';
import * as stylex from '@stylexjs/stylex';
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
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedFor = useRef<string | null>(null);

  useEffect(() => setMounted(true), []);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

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
    setSaveState('saving');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void updateEventData(db, projectId, next)
        .then(() => setSaveState('saved'))
        .catch(() => setSaveState('idle'));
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
        <div {...stylex.props(styles.emptyState)}>
          <p><strong>Proyek tidak ditemukan.</strong></p>
          <p><Link to="/" {...stylex.props(styles.link)}>← Kembali ke daftar proyek</Link></p>
        </div>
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
      <p>
        <Link to="/proyek/$id" params={{ id: project.id }} {...stylex.props(styles.link)}>
          ← Kembali ke ringkasan proyek
        </Link>
      </p>
      <div {...stylex.props(styles.appHeader)}>
        <h1 {...stylex.props(styles.appTitle)}>Data Acara</h1>
        <span {...stylex.props(styles.spacer)} />
        <span {...stylex.props(styles.saveStatus)} role="status">
          {saveState === 'saving'
            ? 'Menyimpan…'
            : saveState === 'saved'
              ? 'Tersimpan otomatis'
              : 'Tersimpan otomatis di browser ini'}
        </span>
      </div>
      <p {...stylex.props(styles.tagline)}>
        Proyek {project.name} · {eventTypeLabel(project.eventType)}. Isian ini otomatis
        mengisi teks template di semua halaman; teks yang ditimpa manual tidak ikut berubah.
      </p>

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
                      checked={value === true}
                      onChange={(event) => handleChange(field.key, event.target.checked)}
                    />
                    <label htmlFor={fieldId}>{field.label}</label>
                  </div>
                );
              }
              return (
                <div
                  key={field.key}
                  {...stylex.props(styles.field)}
                  style={field.wide ? { gridColumn: '1 / -1' } : undefined}
                >
                  <label htmlFor={fieldId} {...stylex.props(styles.fieldLabel)}>
                    {field.label}
                  </label>
                  {field.kind === 'textarea' ? (
                    <textarea
                      id={fieldId}
                      {...stylex.props(templateStyles.textarea)}
                      rows={field.key === 'address' ? 2 : 4}
                      value={typeof value === 'string' ? value : ''}
                      onChange={(event) => handleChange(field.key, event.target.value)}
                    />
                  ) : field.kind === 'timezone' ? (
                    <select
                      id={fieldId}
                      {...stylex.props(templateStyles.select)}
                      value={typeof value === 'string' ? value : 'WITA'}
                      onChange={(event) => handleChange(field.key, event.target.value)}
                    >
                      {TIME_ZONES.map((zone) => (
                        <option key={zone} value={zone}>{zone}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={fieldId}
                      {...stylex.props(styles.input, templateStyles.fullInput)}
                      type={field.kind}
                      placeholder={field.placeholder}
                      value={typeof value === 'string' ? value : ''}
                      onChange={(event) => handleChange(field.key, event.target.value)}
                    />
                  )}
                  {field.kind === 'date' && typeof value === 'string' && value ? (
                    <span {...stylex.props(styles.meta)}>
                      {formatTanggalIndonesia(value)}
                      {showHijriah && formatTanggalHijriah(value)
                        ? ` · ${formatTanggalHijriah(value)}`
                        : ''}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
