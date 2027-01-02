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
import type { ElementProps } from '@/domain/template';
import { PagePreview } from '@/features/templates/PagePreview';
import { digitalStyles } from '@/styles/digital';
import { invitationFonts, invitationTheme } from '@/styles/tokens.stylex';
import { templateStyles } from '@/styles/templates';
import { Music, Pause } from 'lucide-react';
import { Alert, AnchorButton, Badge, Button, TextAreaField, TextField } from '@/components';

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
  const assetsById = useMemo(() => {
    const entries: [string, string][] = [];
    for (const [id, url] of Object.entries(snapshot.assetUrls)) {
      const safeUrl = safeMediaUrl(url, 'image');
      if (safeUrl) entries.push([id, safeUrl]);
    }
    return new Map(entries);
  }, [snapshot.assetUrls]);

  useEffect(() => {
    const update = () => setPageWidth(Math.max(220, Math.min(380, window.innerWidth - 88)));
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
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Terjadi kesalahan. Coba lagi.');
    } finally {
      setBusy('');
    }
  }

  const hasBothForms = sections.rsvp && sections.wishes;

  const rsvpSection = sections.rsvp ? (
    <section
      {...stylex.props(
        digitalStyles.section,
        !hasBothForms && digitalStyles.sectionNarrow,
      )}
      aria-label="Konfirmasi kehadiran"
    >
      <p {...stylex.props(digitalStyles.eyebrow)}>Konfirmasi Kehadiran</p>
      <h2 {...stylex.props(digitalStyles.sectionTitle)}>RSVP</h2>
      {mode === 'lokal' ? (
        <p data-paq-badge="true">
          <Badge variant="warning">Contoh pratinjau lokal — belum terkirim</Badge>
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
              ? 'Contoh konfirmasi tersimpan di perangkat ini (belum terkirim).'
              : 'Terima kasih, konfirmasi kehadiran Anda sudah kami terima.',
          );
        }}
      >
        <TextField
          compact
          label="Nama"
          value={rsvpName}
          onChange={(event) => setRsvpName(event.target.value)}
          required
          maxLength={80}
        />
        <div {...stylex.props(digitalStyles.radioRow)} role="radiogroup" aria-label="Kehadiran">
          {(
            [
              ['hadir', 'Hadir'],
              ['ragu', 'Masih ragu'],
              ['tidak', 'Tidak hadir'],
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
                onClick={() => setAttendance(value)}
              >
                {label}
              </Button>
            );
          })}
        </div>
        {attendance !== 'tidak' ? (
          <TextField
            compact
            label="Jumlah orang yang datang"
            type="number"
            min={1}
            max={10}
            value={guestCount}
            onChange={(event) => setGuestCount(Number(event.target.value))}
            required
          />
        ) : null}
        <TextAreaField
          compact
          label="Pesan (boleh kosong)"
          rows={3}
          value={rsvpMessage}
          onChange={(event) => setRsvpMessage(event.target.value)}
          maxLength={500}
        />
        <Button variant="primary" type="submit" disabled={busy === 'rsvp'}>
          {busy === 'rsvp' ? 'Mengirim…' : 'Kirim konfirmasi'}
        </Button>
      </form>
    </section>
  ) : null;

  const wishesSection = sections.wishes ? (
    <section
      {...stylex.props(
        digitalStyles.section,
        !hasBothForms && digitalStyles.sectionNarrow,
      )}
      aria-label="Ucapan dan doa"
    >
      <p {...stylex.props(digitalStyles.eyebrow)}>Ucapan &amp; Doa</p>
      <h2 {...stylex.props(digitalStyles.sectionTitle)}>Kirim Doa Terbaik</h2>
      {mode === 'lokal' ? (
        <p data-paq-badge="true">
          <Badge variant="warning">Contoh pratinjau lokal — belum terkirim</Badge>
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
              : 'Terima kasih, doa dan ucapan Anda sudah terkirim.',
          );
        }}
      >
        <TextField
          compact
          label="Nama"
          value={wishName}
          onChange={(event) => setWishName(event.target.value)}
          required
          maxLength={80}
        />
        <TextAreaField
          compact
          label="Ucapan & doa"
          rows={3}
          value={wishMessage}
          onChange={(event) => setWishMessage(event.target.value)}
          required
          maxLength={500}
        />
        <Button variant="primary" type="submit" disabled={busy === 'ucapan'}>
          {busy === 'ucapan' ? 'Mengirim…' : 'Kirim ucapan'}
        </Button>
      </form>
      {wishes.length > 0 ? (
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
      )}
    </section>
  ) : null;

  return (
    <div data-invitation-theme="burgundy" {...stylex.props(invitationTheme, invitationFonts, digitalStyles.guestPage)}>
      <div {...stylex.props(digitalStyles.guestColumn)}>
        {!opened ? (
          <section {...stylex.props(digitalStyles.cover)} aria-label="Sampul undangan">
            <div {...stylex.props(digitalStyles.coverCard)} data-paq-reveal="true">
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
              <button
                type="button"
                {...stylex.props(digitalStyles.openButton)}
                onClick={handleOpen}
              >
                Buka Undangan
              </button>
            </div>
          </section>
        ) : (
          <div ref={contentRef} {...stylex.props(digitalStyles.designPages)} data-paq-reveal="true">
            <section {...stylex.props(digitalStyles.section)}>
              <div {...stylex.props(digitalStyles.sectionDivider)} aria-hidden="true" />
              <h2 {...stylex.props(digitalStyles.sectionTitle)}>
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
              {snapshot.pages.length > 0 ? (
                <div {...stylex.props(digitalStyles.previewStack)}>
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
                    </figure>
                  ))}
                </div>
              ) : null}
            </section>

            <section {...stylex.props(digitalStyles.section)} aria-label="Waktu dan tempat acara">
              <div {...stylex.props(digitalStyles.sectionDivider)} aria-hidden="true" />
              <h2 {...stylex.props(digitalStyles.sectionTitle)}>Waktu &amp; tempat</h2>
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
              <div {...stylex.props(digitalStyles.sessionGrid)}>
                {summary.sessions.map((item) => (
                  <div key={item.label} {...stylex.props(digitalStyles.sessionCard)}>
                    <div {...stylex.props(digitalStyles.sessionHead)}>
                      <p {...stylex.props(digitalStyles.sessionLabel)}>{item.label}</p>
                      {item.timeLabel ? (
                        <span {...stylex.props(digitalStyles.timePill)}>{item.timeLabel}</span>
                      ) : null}
                    </div>
                    {item.dateLabel ? (
                      <p {...stylex.props(digitalStyles.sessionDate)}>{item.dateLabel}</p>
                    ) : null}
                    {item.place ? (
                      <p {...stylex.props(digitalStyles.sessionMeta)}>{item.place}</p>
                    ) : null}
                  </div>
                ))}
              </div>
              {summary.address || summary.mainSession?.place ? (
                <div {...stylex.props(digitalStyles.locationCard)}>
                  {summary.mainSession?.place ? (
                    <p {...stylex.props(digitalStyles.peopleName)}>{summary.mainSession.place}</p>
                  ) : null}
                  {summary.address ? (
                    <p {...stylex.props(digitalStyles.bodyText)}>{summary.address}</p>
                  ) : null}
                </div>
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
              <div {...stylex.props(digitalStyles.actionRow)}>
                {safeMapLink ? (
                  <AnchorButton
                    variant="primary"
                    href={safeMapLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Buka Petunjuk Arah
                  </AnchorButton>
                ) : null}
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

            {sections.gallery ? (
              <section {...stylex.props(digitalStyles.section)} aria-label="Galeri foto">
                <div {...stylex.props(digitalStyles.sectionDivider)} aria-hidden="true" />
                <h2 {...stylex.props(digitalStyles.sectionTitle)}>Galeri foto</h2>
                <div {...stylex.props(digitalStyles.galleryGrid)}>
                  {safeGalleryImages.map((image) => (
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
                <div {...stylex.props(digitalStyles.sectionDivider)} aria-hidden="true" />
                <h2 {...stylex.props(digitalStyles.sectionTitle)}>Amplop digital</h2>
                <p {...stylex.props(digitalStyles.bodyText)}>
                  Doa restu Anda adalah hadiah terindah. Bila berkenan memberi tanda kasih,
                  dapat melalui:
                </p>
                <div {...stylex.props(digitalStyles.envelopeGrid)}>
                  {snapshot.envelopeAccounts.map((account) => (
                    <div key={account.id} {...stylex.props(digitalStyles.envelopeCard)}>
                      <p {...stylex.props(digitalStyles.envelopeProvider)}>{account.provider}</p>
                      <p {...stylex.props(digitalStyles.envelopeNumber)}>{account.accountNumber}</p>
                      <p {...stylex.props(digitalStyles.envelopeName)}>
                        a.n. {account.accountName}
                      </p>
                      <div {...stylex.props(digitalStyles.actionRow)}>
                        <Button
                          size="sm"
                          onClick={() =>
                            void copyText(envelopeCopyText(account)).then((ok) =>
                              setCopiedId(ok ? account.id : ''),
                            )
                          }
                        >
                          {copiedId === account.id ? 'Nomor tersalin' : 'Salin nomor'}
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
              </section>
            ) : null}

            {hasBothForms ? (
              <div {...stylex.props(digitalStyles.interactionGrid)}>
                {rsvpSection}
                {wishesSection}
              </div>
            ) : (
              <>
                {rsvpSection}
                {wishesSection}
              </>
            )}

            {formError ? <Alert variant="error">{formError}</Alert> : null}
            {formMessage ? (
              <Alert variant={mode === 'lokal' ? 'warning' : 'success'}>{formMessage}</Alert>
            ) : null}

            <section {...stylex.props(digitalStyles.section)}>
              <div {...stylex.props(digitalStyles.sectionDivider)} aria-hidden="true" />
              <p {...stylex.props(digitalStyles.bodyText)}>{summary.closingText}</p>
              <p {...stylex.props(digitalStyles.coverClosingNames)}>{summary.headlineNames}</p>
            </section>
            <p {...stylex.props(digitalStyles.footerNote)}>Dibuat dengan CetakUndang</p>
          </div>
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
