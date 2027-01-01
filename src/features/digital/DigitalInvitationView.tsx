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
import type { ElementProps } from '@/domain/template';
import { PagePreview } from '@/features/templates/PagePreview';
import { styles } from '@/styles/shared';
import { digitalStyles } from '@/styles/digital';
import { templateStyles } from '@/styles/templates';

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
  const [pageWidth, setPageWidth] = useState(360);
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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const summary = useMemo(
    () => summarizeEvent(snapshot.eventType, snapshot.eventData),
    [snapshot],
  );
  const sections = visibleSections(snapshot);
  const themeColor = snapshot.theme.primaryColor || '#7c4a2d';
  const mainDateTime = summary.mainSession
    ? eventDateTime(summary.mainSession.date, summary.mainSession.time, summary.timeZone)
    : null;
  const countdown = countdownParts(mainDateTime, now);
  const assetsById = useMemo(
    () => new Map(Object.entries(snapshot.assetUrls)),
    [snapshot.assetUrls],
  );

  useEffect(() => {
    const update = () => setPageWidth(Math.max(240, Math.min(448, window.innerWidth - 72)));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  useEffect(() => {
    if (!opened) return;
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, [opened]);

  useEffect(() => {
    if (!summary.mapLink) {
      setMapQr('');
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(summary.mapLink, { width: 320, margin: 1 })
      .then((url) => {
        if (!cancelled) setMapQr(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [summary.mapLink]);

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
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Terjadi kesalahan. Coba lagi.');
    } finally {
      setBusy('');
    }
  }

  const firstPage = snapshot.pages[0];

  return (
    <div {...stylex.props(digitalStyles.guestPage)}>
      <div {...stylex.props(digitalStyles.guestColumn)}>
        <section {...stylex.props(digitalStyles.cover)} aria-label="Sampul undangan">
          <p {...stylex.props(digitalStyles.coverKicker)} style={{ color: themeColor }}>
            Undangan {eventTypeLabel(snapshot.eventType)}
          </p>
          {firstPage ? (
            <PagePreview
              paperWidthMm={snapshot.paper.widthMm}
              paperHeightMm={snapshot.paper.heightMm}
              backgroundColor={firstPage.backgroundColor}
              elements={firstPage.elements.map((element) => ({
                ...element,
                props: element.props as ElementProps,
              }))}
              assetsById={assetsById}
              widthPx={Math.min(240, pageWidth)}
            />
          ) : null}
          <h1 {...stylex.props(digitalStyles.coverNames)} style={{ color: themeColor }}>
            {summary.headlineNames}
          </h1>
          {summary.mainSession?.dateLabel ? (
            <p {...stylex.props(digitalStyles.coverDate)}>{summary.mainSession.dateLabel}</p>
          ) : null}
          <p {...stylex.props(digitalStyles.coverGuestLabel)}>Kepada Yth. Bapak/Ibu/Saudara/i</p>
          <p {...stylex.props(digitalStyles.coverGuestName)}>{guestName.trim() || 'Tamu Undangan'}</p>
          <p {...stylex.props(digitalStyles.coverPlace)}>di Tempat</p>
          {mode === 'lokal' ? (
            <span {...stylex.props(digitalStyles.localBadge)}>
              Pratinjau lokal — belum diterbitkan
            </span>
          ) : null}
          {!opened ? (
            <button
              type="button"
              {...stylex.props(digitalStyles.openButton)}
              style={{ backgroundColor: themeColor }}
              onClick={handleOpen}
            >
              Buka Undangan
            </button>
          ) : null}
        </section>

        {opened ? (
          <div ref={contentRef} {...stylex.props(digitalStyles.designPages)}>
            <section {...stylex.props(digitalStyles.section)}>
              <h2 {...stylex.props(digitalStyles.sectionTitle)} style={{ color: themeColor }}>
                {summary.title}
              </h2>
              <p {...stylex.props(digitalStyles.bodyText)}>{summary.openingText}</p>
              {snapshot.pages.length > 0 ? (
                <div {...stylex.props(digitalStyles.designPages)}>
                  {snapshot.pages.map((page) => (
                    <figure key={page.id} {...stylex.props(templateStyles.previewFigure)}>
                      <PagePreview
                        paperWidthMm={snapshot.paper.widthMm}
                        paperHeightMm={snapshot.paper.heightMm}
                        backgroundColor={page.backgroundColor}
                        elements={page.elements.map((element) => ({
                          ...element,
                          props: element.props as ElementProps,
                        }))}
                        assetsById={assetsById}
                        widthPx={pageWidth}
                      />
                      <figcaption {...stylex.props(templateStyles.previewCaption)}>
                        {page.name}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : null}
            </section>

            <section {...stylex.props(digitalStyles.section)} aria-label="Waktu dan tempat acara">
              <h2 {...stylex.props(digitalStyles.sectionTitle)} style={{ color: themeColor }}>
                Waktu &amp; Tempat
              </h2>
              {mainDateTime ? (
                <>
                  <p {...stylex.props(styles.meta)}>
                    {countdown.finished
                      ? 'Acara sudah dimulai / telah berlangsung.'
                      : 'Hitung mundur menuju acara:'}
                  </p>
                  <div {...stylex.props(digitalStyles.countdownGrid)} aria-label="Hitung mundur acara">
                    {[
                      [countdown.days, 'Hari'],
                      [countdown.hours, 'Jam'],
                      [countdown.minutes, 'Menit'],
                      [countdown.seconds, 'Detik'],
                    ].map(([value, label]) => (
                      <div
                        key={label}
                        {...stylex.props(digitalStyles.countdownBox)}
                        style={{ backgroundColor: themeColor }}
                      >
                        <div {...stylex.props(digitalStyles.countdownNumber)}>{value}</div>
                        <div {...stylex.props(digitalStyles.countdownLabel)}>{label}</div>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
              {summary.sessions.map((item) => (
                <div key={item.label} {...stylex.props(digitalStyles.sessionCard)}>
                  <p {...stylex.props(digitalStyles.sessionLabel)} style={{ color: themeColor }}>
                    {item.label}
                  </p>
                  {item.dateLabel ? (
                    <p {...stylex.props(digitalStyles.sessionDate)}>{item.dateLabel}</p>
                  ) : null}
                  {item.timeLabel ? (
                    <p {...stylex.props(digitalStyles.sessionMeta)}>{item.timeLabel}</p>
                  ) : null}
                  {item.place ? <p {...stylex.props(digitalStyles.sessionMeta)}>{item.place}</p> : null}
                </div>
              ))}
              {summary.address ? (
                <p {...stylex.props(digitalStyles.bodyText)}>{summary.address}</p>
              ) : null}
              {mapQr ? (
                <img
                  src={mapQr}
                  alt="Kode QR tautan peta lokasi acara"
                  width={160}
                  height={160}
                />
              ) : null}
              <div {...stylex.props(digitalStyles.actionRow)}>
                {summary.mapLink ? (
                  <a
                    href={summary.mapLink}
                    target="_blank"
                    rel="noreferrer"
                    {...stylex.props(styles.button, styles.buttonPrimary)}
                  >
                    Buka Peta
                  </a>
                ) : null}
                {mainDateTime ? (
                  <button
                    type="button"
                    {...stylex.props(styles.button)}
                    onClick={() =>
                      downloadTextFile(
                        `${snapshot.slug || 'undangan'}.ics`,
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
                    Simpan Tanggal
                  </button>
                ) : null}
              </div>
            </section>

            {sections.gallery ? (
              <section {...stylex.props(digitalStyles.section)} aria-label="Galeri foto">
                <h2 {...stylex.props(digitalStyles.sectionTitle)} style={{ color: themeColor }}>
                  Galeri Foto
                </h2>
                <div {...stylex.props(digitalStyles.galleryGrid)}>
                  {snapshot.galleryImages.map((image) => (
                    <img
                      key={image.id}
                      src={image.url}
                      alt={image.alt}
                      loading="lazy"
                      decoding="async"
                      {...stylex.props(digitalStyles.galleryImage)}
                    />
                  ))}
                </div>
              </section>
            ) : null}

            {sections.envelope ? (
              <section {...stylex.props(digitalStyles.section)} aria-label="Amplop digital">
                <h2 {...stylex.props(digitalStyles.sectionTitle)} style={{ color: themeColor }}>
                  Amplop Digital
                </h2>
                <p {...stylex.props(digitalStyles.bodyText)}>
                  Doa restu Anda adalah hadiah terindah. Bila berkenan memberi tanda kasih,
                  dapat melalui:
                </p>
                {snapshot.envelopeAccounts.map((account) => (
                  <div key={account.id} {...stylex.props(digitalStyles.envelopeCard)}>
                    <p {...stylex.props(digitalStyles.envelopeProvider)}>{account.provider}</p>
                    <p {...stylex.props(digitalStyles.envelopeNumber)}>{account.accountNumber}</p>
                    <p {...stylex.props(digitalStyles.envelopeName)}>
                      a.n. {account.accountName}
                    </p>
                    <div {...stylex.props(digitalStyles.actionRow)}>
                      <button
                        type="button"
                        {...stylex.props(styles.button, styles.buttonSmall)}
                        onClick={() =>
                          void copyText(envelopeCopyText(account)).then((ok) =>
                            setCopiedId(ok ? account.id : ''),
                          )
                        }
                      >
                        {copiedId === account.id ? 'Nomor Tersalin' : 'Salin Nomor'}
                      </button>
                    </div>
                  </div>
                ))}
                {snapshot.qrisImageUrl ? (
                  <div {...stylex.props(digitalStyles.envelopeCard)}>
                    <p {...stylex.props(digitalStyles.envelopeProvider)}>QRIS</p>
                    <img
                      src={snapshot.qrisImageUrl}
                      alt="Gambar QRIS untuk amplop digital"
                      loading="lazy"
                      decoding="async"
                      {...stylex.props(digitalStyles.qrisImage)}
                    />
                  </div>
                ) : null}
              </section>
            ) : null}

            {sections.rsvp ? (
              <section {...stylex.props(digitalStyles.section)} aria-label="Konfirmasi kehadiran">
                <h2 {...stylex.props(digitalStyles.sectionTitle)} style={{ color: themeColor }}>
                  Konfirmasi Kehadiran
                </h2>
                {mode === 'lokal' ? (
                  <p>
                    <span {...stylex.props(digitalStyles.localBadge)}>
                      Contoh pratinjau lokal — belum terkirim
                    </span>
                  </p>
                ) : null}
                <form
                  {...stylex.props(digitalStyles.form)}
                  onSubmit={(event) => {
                    event.preventDefault();
                    void runForm(
                      'rsvp',
                      () =>
                        onSubmitRsvp({
                          name: rsvpName,
                          attendance,
                          guestCount,
                          message: rsvpMessage,
                        }),
                      mode === 'lokal'
                        ? 'Contoh RSVP tersimpan di perangkat ini (belum terkirim).'
                        : 'Terima kasih, konfirmasi kehadiran Anda sudah terkirim.',
                    );
                  }}
                >
                  <label {...stylex.props(styles.field)}>
                    <span {...stylex.props(styles.fieldLabel)}>Nama</span>
                    <input
                      {...stylex.props(styles.input)}
                      value={rsvpName}
                      onChange={(event) => setRsvpName(event.target.value)}
                      required
                      maxLength={80}
                    />
                  </label>
                  <div {...stylex.props(digitalStyles.radioRow)} role="radiogroup" aria-label="Kehadiran">
                    {(
                      [
                        ['hadir', 'Hadir'],
                        ['ragu', 'Masih ragu'],
                        ['tidak', 'Tidak hadir'],
                      ] as [Attendance, string][]
                    ).map(([value, label]) => (
                      <label key={value} {...stylex.props(digitalStyles.radioLabel)}>
                        <input
                          type="radio"
                          name="kehadiran"
                          value={value}
                          checked={attendance === value}
                          onChange={() => setAttendance(value)}
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                  {attendance !== 'tidak' ? (
                    <label {...stylex.props(styles.field)}>
                      <span {...stylex.props(styles.fieldLabel)}>Jumlah orang yang datang</span>
                      <input
                        {...stylex.props(styles.input)}
                        type="number"
                        min={1}
                        max={10}
                        value={guestCount}
                        onChange={(event) => setGuestCount(Number(event.target.value))}
                        required
                      />
                    </label>
                  ) : null}
                  <label {...stylex.props(styles.field)}>
                    <span {...stylex.props(styles.fieldLabel)}>Pesan (boleh kosong)</span>
                    <textarea
                      {...stylex.props(templateStyles.textarea)}
                      rows={3}
                      value={rsvpMessage}
                      onChange={(event) => setRsvpMessage(event.target.value)}
                      maxLength={500}
                    />
                  </label>
                  <button
                    type="submit"
                    {...stylex.props(styles.button, styles.buttonPrimary)}
                    disabled={busy === 'rsvp'}
                  >
                    {busy === 'rsvp' ? 'Mengirim…' : 'Kirim Konfirmasi'}
                  </button>
                </form>
              </section>
            ) : null}

            {sections.wishes ? (
              <section {...stylex.props(digitalStyles.section)} aria-label="Ucapan dan doa">
                <h2 {...stylex.props(digitalStyles.sectionTitle)} style={{ color: themeColor }}>
                  Ucapan &amp; Doa
                </h2>
                {mode === 'lokal' ? (
                  <p>
                    <span {...stylex.props(digitalStyles.localBadge)}>
                      Contoh pratinjau lokal — belum terkirim
                    </span>
                  </p>
                ) : null}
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
                        : 'Terima kasih, ucapan Anda sudah terkirim.',
                    );
                  }}
                >
                  <label {...stylex.props(styles.field)}>
                    <span {...stylex.props(styles.fieldLabel)}>Nama</span>
                    <input
                      {...stylex.props(styles.input)}
                      value={wishName}
                      onChange={(event) => setWishName(event.target.value)}
                      required
                      maxLength={80}
                    />
                  </label>
                  <label {...stylex.props(styles.field)}>
                    <span {...stylex.props(styles.fieldLabel)}>Ucapan</span>
                    <textarea
                      {...stylex.props(templateStyles.textarea)}
                      rows={3}
                      value={wishMessage}
                      onChange={(event) => setWishMessage(event.target.value)}
                      required
                      maxLength={500}
                    />
                  </label>
                  <button
                    type="submit"
                    {...stylex.props(styles.button, styles.buttonPrimary)}
                    disabled={busy === 'ucapan'}
                  >
                    {busy === 'ucapan' ? 'Mengirim…' : 'Kirim Ucapan'}
                  </button>
                </form>
                {wishes.length > 0 ? (
                  <div {...stylex.props(digitalStyles.wishList)}>
                    {wishes.map((wish) => (
                      <article key={wish.id} {...stylex.props(digitalStyles.wishCard)}>
                        <p {...stylex.props(digitalStyles.wishName)}>{wish.name}</p>
                        <p {...stylex.props(digitalStyles.wishMeta)}>
                          {wish.attendance ? `${attendanceLabel(wish.attendance)} · ` : ''}
                          {new Intl.DateTimeFormat('id-ID', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          }).format(new Date(wish.createdAt))}
                          {wish.localOnly ? ' · contoh lokal' : ''}
                        </p>
                        <p {...stylex.props(digitalStyles.wishMessage)}>{wish.message}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p {...stylex.props(styles.meta)}>Belum ada ucapan. Jadilah yang pertama.</p>
                )}
              </section>
            ) : null}

            {formError ? (
              <p {...stylex.props(styles.error)} role="alert">{formError}</p>
            ) : null}
            {formMessage ? (
              <p {...stylex.props(styles.warning)} role="status">{formMessage}</p>
            ) : null}

            <section {...stylex.props(digitalStyles.section)}>
              <p {...stylex.props(digitalStyles.bodyText)}>{summary.closingText}</p>
              <p {...stylex.props(digitalStyles.coverNames)} style={{ color: themeColor, fontSize: 40 }}>
                {summary.headlineNames}
              </p>
            </section>
            <p {...stylex.props(digitalStyles.footerNote)}>Dibuat dengan CetakUndang</p>
          </div>
        ) : null}
      </div>

      {sections.music && snapshot.music ? (
        <>
          <audio ref={audioRef} src={snapshot.music.url} loop preload="none" />
          {opened ? (
            <button
              type="button"
              {...stylex.props(digitalStyles.musicButton)}
              style={{ backgroundColor: themeColor }}
              onClick={() => void toggleMusic()}
              aria-label={musicPlaying ? 'Bisukan musik' : 'Putar musik'}
              title={snapshot.music.title || 'Musik latar'}
            >
              {musicPlaying ? '❚❚' : '♪'}
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
