import * as stylex from '@stylexjs/stylex';
import QRCode from 'qrcode';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  attendanceLabel,
  buildIcs,
  countdownParts,
  envelopeCopyText,
  eventDateTime,
  summarizeEvent,
  visibleSections,
  type Attendance,
  type PublishedSnapshot,
} from '@/domain/digital';
import { eventTypeLabel } from '@/domain/project';
import {
  formatDateTimeSafe,
  safeHttpUrl,
  safeMediaUrl,
  sanitizeDownloadFilename,
} from '@/domain/safety';
import { digitalStyles } from '@/styles/digital';
import { invitationFonts, invitationTheme } from '@/styles/tokens.stylex';
import {
  BookOpen,
  CalendarDays,
  Copy,
  CircleCheck,
  Heart,
  HeartHandshake,
  Mail,
  MailCheck,
  Map,
  MapPin,
  Music,
  Images,
  PartyPopper,
  Pause,
} from 'lucide-react';
import {
  Alert,
  AnchorButton,
  Badge,
  Button,
  SelectField,
  TextAreaField,
  TextField,
} from '@/components';

export interface InvitationWish {
  id: string;
  name: string;
  message: string;
  createdAt: string;
  attendance?: Attendance | null;
  localOnly?: boolean;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    textarea.remove();
    return ok;
  }
}

function downloadTextFile(fileName: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function DigitalInvitationView({
  snapshot,
  guestName,
  mode,
  wishes,
  onSubmitRsvp,
  onSubmitWish,
  initiallyOpened = false,
}: {
  snapshot: PublishedSnapshot;
  guestName: string;
  mode: 'lokal' | 'publik';
  wishes: InvitationWish[];
  onSubmitRsvp: (input: {
    name: string;
    attendance: Attendance;
    guestCount: number;
    message: string;
  }) => Promise<void>;
  onSubmitWish: (input: { name: string; message: string }) => Promise<void>;
  initiallyOpened?: boolean;
}) {
  const [opened, setOpened] = useState(initiallyOpened);
  const [now, setNow] = useState(() => new Date());
  const [mapQr, setMapQr] = useState('');
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [copiedId, setCopiedId] = useState('');
  const [rsvpName, setRsvpName] = useState(guestName);
  const [attendance, setAttendance] = useState<Attendance>('hadir');
  const [guestCount, setGuestCount] = useState(1);
  const [rsvpMessage, setRsvpMessage] = useState('');
  const [wishName, setWishName] = useState(guestName);
  const [wishMessage, setWishMessage] = useState('');
  const [formMessage, setFormMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [activeTab, setActiveTab] = useState('mempelai');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const summary = useMemo(
    () => summarizeEvent(snapshot.eventType, snapshot.eventData),
    [snapshot],
  );
  const safeMapLink = useMemo(() => safeHttpUrl(summary.mapLink), [summary.mapLink]);
  const safeGalleryImages = useMemo(
    () =>
      snapshot.galleryImages
        .map((image) => {
          const url = safeMediaUrl(image.url, 'image');
          return url ? { ...image, url } : null;
        })
        .filter((item): item is { id: string; url: string; alt: string } => item !== null),
    [snapshot.galleryImages],
  );
  const safeQrisUrl = useMemo(
    () => safeMediaUrl(snapshot.qrisImageUrl, 'image'),
    [snapshot.qrisImageUrl],
  );
  const safeMusicUrl = useMemo(
    () => safeMediaUrl(snapshot.music?.url, 'audio'),
    [snapshot.music?.url],
  );
  const baseSections = visibleSections(snapshot);
  const sections = {
    ...baseSections,
    gallery: baseSections.gallery && safeGalleryImages.length > 0,
    envelope:
      snapshot.sections.envelope &&
      (snapshot.envelopeAccounts.length > 0 || Boolean(safeQrisUrl)),
    music: baseSections.music && Boolean(safeMusicUrl),
  };
  const mainDateTime = summary.mainSession
    ? eventDateTime(summary.mainSession.date, summary.mainSession.time, summary.timeZone)
    : null;
  const countdown = countdownParts(mainDateTime, now);
  useEffect(() => {
    if (!opened) return;
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [opened]);

  // Tab aktif mengikuti posisi gulir. Bagian yang dimatikan tidak ada di
  // DOM, jadi otomatis tidak pernah memicu tabnya.
  const galleryVisible = sections.gallery || sections.envelope;
  const rsvpVisible = sections.rsvp || sections.wishes;
  useEffect(() => {
    if (!opened) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const probe = window.innerHeight * 0.4;
      // Sampul saat posisi paling atas (klik tab Sampul / belum digulir);
      // sesudah sampul dibuka isi digulir ke atas layar jadi Mempelai.
      let current =
        (contentRef.current?.getBoundingClientRect().top ?? 0) > 8
          ? 'sampul'
          : 'mempelai';
      for (const id of ['acara', 'galeri', 'rsvp']) {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= probe) current = id;
      }
      // Di dasar halaman bagian terakhir menang, walau pendek dan
      // tidak bisa digulir sampai garis probe.
      const atBottom =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 2;
      if (atBottom) {
        current = rsvpVisible ? 'rsvp' : galleryVisible ? 'galeri' : 'acara';
      }
      setActiveTab((previous) => (previous === current ? previous : current));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [opened, galleryVisible, rsvpVisible]);

  useEffect(() => {
    if (!safeMapLink) {
      setMapQr('');
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(safeMapLink, { width: 320, margin: 1 })
      .then((url) => {
        if (!cancelled) setMapQr(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [safeMapLink]);

  async function playMusic() {
    if (!audioRef.current) return;
    try {
      await audioRef.current.play();
      setMusicPlaying(true);
    } catch {
      setMusicPlaying(false);
    }
  }

  function handleOpen() {
    setOpened(true);
    if (sections.music) void playMusic();
    requestAnimationFrame(() => {
      contentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  async function toggleMusic() {
    if (!audioRef.current) return;
    if (musicPlaying) {
      audioRef.current.pause();
      setMusicPlaying(false);
    } else {
      await playMusic();
    }
  }

  async function runForm(label: string, action: () => Promise<void>, success: string) {
    setBusy(label);
    setFormError('');
    setFormMessage('');
    try {
      await action();
      setFormMessage(success);
      return true;
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Terjadi kesalahan. Coba lagi.');
      return false;
    } finally {
      setBusy('');
    }
  }

  const rsvpPageSection =
    sections.rsvp || sections.wishes ? (
      <section {...stylex.props(digitalStyles.section)} aria-label="RSVP dan ucapan" id="rsvp">
        <header {...stylex.props(digitalStyles.pageHeader)}>
          <div>
            <p {...stylex.props(digitalStyles.pageEyebrow)}>Konfirmasi Kehadiran</p>
            <h2 {...stylex.props(digitalStyles.pageHeaderNames)}>RSVP &amp; Ucapan</h2>
          </div>
          <span {...stylex.props(digitalStyles.coverPageCounter)}>5 / 5</span>
        </header>
        <div {...stylex.props(digitalStyles.rsvpCard)}>
          <h3 {...stylex.props(digitalStyles.rsvpCardTitle)}>
            {sections.rsvp ? 'Konfirmasi Kehadiran Anda' : 'Kirim Ucapan & Doa'}
          </h3>
          {mode === 'lokal' ? (
            <p data-paq-badge="true">
              <Badge variant="warning">Contoh pratinjau lokal — belum terkirim</Badge>
            </p>
          ) : null}
          {submitted ? (
            <div {...stylex.props(digitalStyles.rsvpSuccess)} role="status">
              <CircleCheck size={28} aria-hidden="true" {...stylex.props(digitalStyles.rsvpSuccessIcon)} />
              <p {...stylex.props(digitalStyles.rsvpSuccessTitle)}>
                Terima kasih atas konfirmasinya!
              </p>
              <p {...stylex.props(digitalStyles.helperMeta)}>
                {mode === 'lokal'
                  ? 'Contoh tersimpan di perangkat ini (belum terkirim).'
                  : attendance === 'hadir'
                    ? 'Kami menantikan kehadiran Anda.'
                    : 'Terima kasih atas doa dan ucapannya.'}
              </p>
            </div>
          ) : sections.rsvp ? (
            <form
              {...stylex.props(digitalStyles.form)}
              onSubmit={(event) => {
                event.preventDefault();
                void runForm(
                  'rsvp',
                  async () => {
                    await onSubmitRsvp({
                      name: rsvpName,
                      attendance,
                      guestCount,
                      message: rsvpMessage,
                    });
                    if (sections.wishes && rsvpMessage.trim()) {
                      await onSubmitWish({ name: rsvpName, message: rsvpMessage });
                    }
                  },
                  mode === 'lokal'
                    ? 'Contoh konfirmasi tersimpan di perangkat ini (belum terkirim).'
                    : 'Terima kasih, konfirmasi kehadiran Anda sudah kami terima.',
                ).then((ok) => {
                  if (ok) setSubmitted(true);
                });
              }}
            >
              <TextField
                compact
                label="Nama Lengkap"
                placeholder="Nama Anda"
                value={rsvpName}
                onChange={(event) => setRsvpName(event.target.value)}
                required
                maxLength={80}
              />
              <div {...stylex.props(digitalStyles.form)}>
                <p {...stylex.props(digitalStyles.formLabel)}>Kehadiran</p>
                <div {...stylex.props(digitalStyles.radioGrid)} role="radiogroup" aria-label="Kehadiran">
                  {(
                    [
                      ['hadir', 'Hadir'],
                      ['tidak', 'Belum Bisa'],
                    ] as [Attendance, string][]
                  ).map(([value, label]) => {
                    const selected = attendance === value;
                    return (
                      <Button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        variant={selected ? 'primary' : 'secondary'}
                        fullWidth
                        onClick={() => setAttendance(value)}
                      >
                        {label}
                      </Button>
                    );
                  })}
                </div>
              </div>
              {attendance !== 'tidak' ? (
                <SelectField
                  compact
                  label="Jumlah Tamu"
                  value={guestCount}
                  onChange={(event) => setGuestCount(Number(event.target.value))}
                  required
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((count) => (
                    <option key={count} value={count}>
                      {count} Orang
                    </option>
                  ))}
                </SelectField>
              ) : null}
              <TextAreaField
                compact
                label="Ucapan & Doa"
                placeholder="Tuliskan doa terbaik Anda..."
                rows={3}
                value={rsvpMessage}
                onChange={(event) => setRsvpMessage(event.target.value)}
                maxLength={500}
              />
              <Button variant="primary" type="submit" fullWidth disabled={busy === 'rsvp'}>
                {busy === 'rsvp' ? 'Mengirim…' : 'Kirim Konfirmasi'}
              </Button>
            </form>
          ) : (
            <form
              {...stylex.props(digitalStyles.form)}
              onSubmit={(event) => {
                event.preventDefault();
                void runForm(
                  'ucapan',
                  async () => {
                    await onSubmitWish({ name: wishName, message: wishMessage });
                    setWishMessage('');
                  },
                  mode === 'lokal'
                    ? 'Contoh ucapan tersimpan di perangkat ini (belum terkirim).'
                    : 'Terima kasih, doa dan ucapan Anda sudah terkirim.',
                ).then((ok) => {
                  if (ok) setSubmitted(true);
                });
              }}
            >
              <TextField
                compact
                label="Nama Lengkap"
                placeholder="Nama Anda"
                value={wishName}
                onChange={(event) => setWishName(event.target.value)}
                required
                maxLength={80}
              />
              <TextAreaField
                compact
                label="Ucapan & Doa"
                placeholder="Tuliskan doa terbaik Anda..."
                rows={3}
                value={wishMessage}
                onChange={(event) => setWishMessage(event.target.value)}
                required
                maxLength={500}
              />
              <Button variant="primary" type="submit" fullWidth disabled={busy === 'ucapan'}>
                {busy === 'ucapan' ? 'Mengirim…' : 'Kirim ucapan'}
              </Button>
            </form>
          )}
        </div>
        {sections.wishes ? (
          wishes.length > 0 ? (
            <div {...stylex.props(digitalStyles.wishList)}>
              {wishes.map((wish) => (
                <article key={wish.id} {...stylex.props(digitalStyles.wishCard)}>
                  <p {...stylex.props(digitalStyles.wishName)}>{wish.name}</p>
                  <p {...stylex.props(digitalStyles.wishMeta)}>
                    {wish.attendance ? `${attendanceLabel(wish.attendance)} · ` : ''}
                    {formatDateTimeSafe(wish.createdAt)}
                    {wish.localOnly ? ' · contoh lokal' : ''}
                  </p>
                  <p {...stylex.props(digitalStyles.wishMessage)}>{wish.message}</p>
                </article>
              ))}
            </div>
          ) : (
            <p {...stylex.props(digitalStyles.helperMeta)}>
              Belum ada ucapan. Jadilah yang pertama memberi doa.
            </p>
          )
        ) : null}
      </section>
    ) : null;

  return (
    <div data-invitation-theme="burgundy" {...stylex.props(invitationTheme, invitationFonts, digitalStyles.guestPage)}>
      <div {...stylex.props(digitalStyles.guestColumn)} id="sampul">
        {!opened ? (
          <section {...stylex.props(digitalStyles.cover)} aria-label="Sampul undangan">
            <div {...stylex.props(digitalStyles.coverCard)} data-paq-reveal="true">
              <header {...stylex.props(digitalStyles.coverHeader)}>
                {summary.headlineNames ===
                `Undangan ${eventTypeLabel(snapshot.eventType)}` ? null : (
                  <p {...stylex.props(digitalStyles.coverKicker)}>
                    Undangan {eventTypeLabel(snapshot.eventType)}
                  </p>
                )}
                <h1 {...stylex.props(digitalStyles.coverNames)}>{summary.headlineNames}</h1>
                {summary.mainSession?.dateLabel ? (
                  <p {...stylex.props(digitalStyles.coverDate)}>
                    {summary.mainSession.dateLabel}
                    {summary.mainSession.place ? ` · ${summary.mainSession.place}` : ''}
                  </p>
                ) : null}
              </header>
              <div {...stylex.props(digitalStyles.coverMain)}>
              <div {...stylex.props(digitalStyles.archFrame)} aria-hidden={safeGalleryImages.length === 0}>
                <div {...stylex.props(digitalStyles.archInner)}>
                  {safeGalleryImages[0] ? (
                    <img
                      src={safeGalleryImages[0].url}
                      alt={safeGalleryImages[0].alt}
                      {...stylex.props(digitalStyles.archImage)}
                    />
                  ) : (
                    <span {...stylex.props(digitalStyles.archOrnament)}>&amp;</span>
                  )}
                </div>
              </div>
              <div {...stylex.props(digitalStyles.coverGuestBox)}>
                <p {...stylex.props(digitalStyles.coverGuestLabel)}>
                  Kepada Yth. Bapak/Ibu/Saudara/i
                </p>
                <p {...stylex.props(digitalStyles.coverGuestName)}>
                  {guestName.trim() || 'Tamu Undangan'}
                </p>
              </div>
              {mode === 'lokal' ? (
                <div data-paq-badge="true">
                  <Badge variant="warning">Pratinjau lokal — belum diterbitkan</Badge>
                </div>
              ) : null}
              </div>
              <footer {...stylex.props(digitalStyles.coverFooter)}>
                <button
                  type="button"
                  {...stylex.props(digitalStyles.openButton)}
                  onClick={handleOpen}
                >
                  <Mail size={18} aria-hidden="true" />
                  Buka Undangan
                </button>
                <p {...stylex.props(digitalStyles.coverPageCounter)}>Halaman 1 dari 5</p>
              </footer>
            </div>
          </section>
        ) : (
          <>
          <div ref={contentRef} {...stylex.props(digitalStyles.designPages)} data-paq-reveal="true">
            <header {...stylex.props(digitalStyles.pageHeader)}>
              <div>
                <p {...stylex.props(digitalStyles.pageEyebrow)}>
                  {snapshot.eventType === 'pernikahan' ? 'Mempelai' : eventTypeLabel(snapshot.eventType)}
                </p>
                <p {...stylex.props(digitalStyles.pageHeaderNames)}>{summary.headlineNames}</p>
              </div>
              <span {...stylex.props(digitalStyles.coverPageCounter)}>2 / 5</span>
            </header>
            <section {...stylex.props(digitalStyles.section)} id="mempelai">
              <h2 {...stylex.props(digitalStyles.peopleName)}>
                Assalamu’alaikum Warahmatullahi Wabarakatuh
              </h2>
              <p {...stylex.props(digitalStyles.bodyText)}>{summary.openingText}</p>
              {summary.people.map((person, index) => (
                <div key={person.name}>
                  {index > 0 ? (
                    <div {...stylex.props(digitalStyles.ampDivider)} aria-hidden="true">
                      <span {...stylex.props(digitalStyles.ampLine)} />
                      <span {...stylex.props(digitalStyles.ampSymbol)}>&amp;</span>
                      <span {...stylex.props(digitalStyles.ampLine)} />
                    </div>
                  ) : null}
                  <article {...stylex.props(digitalStyles.peopleCard)}>
                    <h3 {...stylex.props(digitalStyles.peopleName)}>{person.name}</h3>
                    {person.detail ? (
                      <p {...stylex.props(digitalStyles.peopleDetail)}>{person.detail}</p>
                    ) : null}
                  </article>
                </div>
              ))}
              {mainDateTime ? (
                <div {...stylex.props(digitalStyles.countdownCard)}>
                  <p {...stylex.props(digitalStyles.countdownLabel)}>
                    {countdown.finished
                      ? 'Acara sudah dimulai atau telah berlangsung.'
                      : 'Menuju Hari Bahagia'}
                  </p>
                  <div {...stylex.props(digitalStyles.countdownGrid)} aria-label="Hitung mundur acara">
                    {[
                      [countdown.days, 'Hari'],
                      [countdown.hours, 'Jam'],
                      [countdown.minutes, 'Menit'],
                      [countdown.seconds, 'Detik'],
                    ].map(([value, label]) => (
                      <div key={label} {...stylex.props(digitalStyles.countdownBox)}>
                        <div {...stylex.props(digitalStyles.countdownNumber)}>{value}</div>
                        <div {...stylex.props(digitalStyles.countdownLabel)}>{label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </section>

            <section {...stylex.props(digitalStyles.section)} aria-label="Rangkaian acara" id="acara">
              <header {...stylex.props(digitalStyles.pageHeader)}>
                <div>
                  <p {...stylex.props(digitalStyles.pageEyebrow)}>Rangkaian Acara</p>
                  <h2 {...stylex.props(digitalStyles.pageHeaderNames)}>
                    {summary.mainSession?.dateLabel || summary.headlineNames}
                  </h2>
                </div>
                <span {...stylex.props(digitalStyles.coverPageCounter)}>3 / 5</span>
              </header>
              <div {...stylex.props(digitalStyles.sessionGrid)}>
                {summary.sessions.map((item, index) => {
                  const SessionIcon = index === 0 ? HeartHandshake : PartyPopper;
                  const detail = [item.dateLabel, item.place].filter(Boolean).join(' · ');
                  return (
                  <article key={item.label} {...stylex.props(digitalStyles.sessionCard)}>
                    <div {...stylex.props(digitalStyles.sessionHead)}>
                      <div {...stylex.props(digitalStyles.sessionTitle)}>
                        <SessionIcon size={20} aria-hidden="true" {...stylex.props(digitalStyles.sessionIcon)} />
                        <h3 {...stylex.props(digitalStyles.sessionLabel)}>{item.label}</h3>
                      </div>
                      {item.timeLabel ? (
                        <span {...stylex.props(digitalStyles.timePill)}>{item.timeLabel}</span>
                      ) : null}
                    </div>
                    {detail ? (
                      <p {...stylex.props(digitalStyles.sessionMeta)}>{detail}</p>
                    ) : null}
                  </article>
                  );
                })}
              </div>
              {summary.address || summary.mainSession?.place ? (
                <div {...stylex.props(digitalStyles.locationCard)}>
                  <MapPin size={24} aria-hidden="true" {...stylex.props(digitalStyles.sessionIcon)} />
                  {summary.mainSession?.place ? (
                    <p {...stylex.props(digitalStyles.locationName)}>{summary.mainSession.place}</p>
                  ) : null}
                  {summary.address ? (
                    <p {...stylex.props(digitalStyles.locationAddress)}>{summary.address}</p>
                  ) : null}
                  {mapQr ? (
                    <img
                      src={mapQr}
                      alt="Kode QR tautan peta lokasi acara"
                      width={160}
                      height={160}
                      {...stylex.props(digitalStyles.mapQrImage)}
                    />
                  ) : null}
                  {safeMapLink ? (
                    <AnchorButton
                      variant="secondary"
                      href={safeMapLink}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Map size={18} aria-hidden="true" />
                      Buka Petunjuk Arah
                    </AnchorButton>
                  ) : null}
                </div>
              ) : null}
              <div {...stylex.props(digitalStyles.actionRow)}>
                {mainDateTime ? (
                  <Button
                    onClick={() =>
                      downloadTextFile(
                        `${sanitizeDownloadFilename(snapshot.slug, 'undangan')}.ics`,
                        buildIcs({
                          slug: snapshot.slug,
                          title: summary.title,
                          start: mainDateTime,
                          location: [summary.mainSession?.place, summary.address]
                            .filter(Boolean)
                            .join(', '),
                          description: summary.openingText,
                        }),
                        'text/calendar;charset=utf-8',
                      )
                    }
                  >
                    Simpan ke kalender
                  </Button>
                ) : null}
              </div>
            </section>

            {sections.gallery || sections.envelope ? (
              <section {...stylex.props(digitalStyles.section)} aria-label="Galeri & Amplop" id="galeri">
                <header {...stylex.props(digitalStyles.pageHeader)}>
                  <div>
                    <p {...stylex.props(digitalStyles.pageEyebrow)}>Momen &amp; Tanda Kasih</p>
                    <h2 {...stylex.props(digitalStyles.pageHeaderNames)}>Galeri &amp; Amplop</h2>
                  </div>
                  <span {...stylex.props(digitalStyles.coverPageCounter)}>4 / 5</span>
                </header>
                {sections.gallery ? (
                  <div {...stylex.props(digitalStyles.galleryBlock)}>
                    <h3 {...stylex.props(digitalStyles.galleryTitle)}>Galeri Momen</h3>
                    <p {...stylex.props(digitalStyles.galleryMeta)}>
                      Potret hangat persiapan menuju hari bahagia kami.
                    </p>
                    <div {...stylex.props(digitalStyles.galleryGrid)}>
                      {safeGalleryImages.map((image, index) => (
                        <img
                          key={image.id}
                          src={image.url}
                          alt={image.alt}
                          loading="lazy"
                          decoding="async"
                          {...stylex.props(
                            digitalStyles.galleryImage,
                            index === 0 && digitalStyles.galleryImageWide,
                          )}
                        />
                      ))}
                    </div>
                  </div>
                ) : null}
                {sections.envelope ? (
                  <div {...stylex.props(digitalStyles.galleryBlock)}>
                    <h3 {...stylex.props(digitalStyles.galleryTitle)}>Amplop Digital</h3>
                    <p {...stylex.props(digitalStyles.galleryMeta)}>
                      Doa restu Anda merupakan karunia terindah. Apabila berkenan memberi tanda
                      kasih, dapat disalurkan melalui rekening berikut:
                    </p>
                    <div {...stylex.props(digitalStyles.envelopeGrid)}>
                      {snapshot.envelopeAccounts.map((account) => (
                        <div key={account.id} {...stylex.props(digitalStyles.envelopeCard)}>
                          <div {...stylex.props(digitalStyles.envelopeRow)}>
                            <div {...stylex.props(digitalStyles.envelopeBank)}>
                              <p {...stylex.props(digitalStyles.envelopeProvider)}>
                                {account.provider}
                              </p>
                              <p {...stylex.props(digitalStyles.envelopeNumber)}>
                                {account.accountNumber}
                              </p>
                              <p {...stylex.props(digitalStyles.envelopeName)}>
                                a.n. {account.accountName}
                              </p>
                            </div>
                            <Button
                              size="xs"
                              variant={copiedId === account.id ? 'primary' : 'secondary'}
                              leftIcon={<Copy size={14} aria-hidden="true" />}
                              onClick={() =>
                                void copyText(envelopeCopyText(account)).then((ok) =>
                                  setCopiedId(ok ? account.id : ''),
                                )
                              }
                            >
                              {copiedId === account.id ? 'Tersalin' : 'Salin'}
                            </Button>
                          </div>
                        </div>
                      ))}
                      {safeQrisUrl ? (
                        <div {...stylex.props(digitalStyles.envelopeCard)}>
                          <p {...stylex.props(digitalStyles.envelopeProvider)}>QRIS</p>
                          <img
                            src={safeQrisUrl}
                            alt="Gambar QRIS untuk amplop digital"
                            loading="lazy"
                            decoding="async"
                            {...stylex.props(digitalStyles.qrisImage)}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </section>
            ) : null}

            {rsvpPageSection}

            {formError ? <Alert variant="error">{formError}</Alert> : null}
            {formMessage && !submitted ? (
              <Alert variant={mode === 'lokal' ? 'warning' : 'success'}>{formMessage}</Alert>
            ) : null}

            <section {...stylex.props(digitalStyles.section)}>
              <div {...stylex.props(digitalStyles.sectionDivider)} aria-hidden="true" />
              <p {...stylex.props(digitalStyles.bodyText)}>{summary.closingText}</p>
              <p {...stylex.props(digitalStyles.coverClosingNames)}>{summary.headlineNames}</p>
            </section>
            <p {...stylex.props(digitalStyles.footerNote)}>Dibuat dengan CetakUndang</p>
          </div>
          <nav {...stylex.props(digitalStyles.bottomNav)} aria-label="Navigasi Undangan">
            {([
              ['sampul', 'Sampul', BookOpen, '#sampul'],
              ['mempelai', 'Mempelai', Heart, '#mempelai'],
              ['acara', 'Acara', CalendarDays, '#acara'],
              ['galeri', 'Galeri', Images, '#galeri'],
              ['rsvp', 'RSVP', MailCheck, '#rsvp'],
            ] as const).map(([key, label, Icon, href]) => (
                <a
                  key={key}
                  href={href}
                  aria-current={activeTab === key ? 'page' : undefined}
                  onClick={() => setActiveTab(key)}
                  {...stylex.props(
                    digitalStyles.bottomNavLink,
                    activeTab === key && digitalStyles.bottomNavLinkActive,
                  )}
                >
                  <Icon size={20} aria-hidden="true" />
                  <span>{label}</span>
                </a>
              ))}
          </nav>
          </>
        )}
      </div>

      {sections.music && snapshot.music && safeMusicUrl ? (
        <>
          <audio ref={audioRef} src={safeMusicUrl} loop preload="none" />
          {opened ? (
            <button
              type="button"
              {...stylex.props(digitalStyles.musicButton)}
              onClick={() => void toggleMusic()}
              aria-label={musicPlaying ? 'Bisukan musik' : 'Putar musik'}
              title={snapshot.music.title || 'Musik latar'}
            >
              {musicPlaying ? (
                <Pause size={18} aria-hidden="true" />
              ) : (
                <Music size={18} aria-hidden="true" />
              )}
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
