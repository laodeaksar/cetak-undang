import * as stylex from '@stylexjs/stylex';
import { useEffect, useMemo, useState } from 'react';
import {
  DigitalInvitationView,
  type InvitationWish,
} from '@/features/digital/DigitalInvitationView';
import {
  SUPABASE_NOT_CONFIGURED_MESSAGE,
  fetchPublicWishes,
  fetchPublishedInvitation,
  getSupabaseConfig,
  submitPublicRsvp,
  submitPublicWish,
  type PublicInvitation,
} from '@/publish/supabase';
import { styles } from '@/styles/shared';

/** Halaman publik tamu: membaca salinan terbit dari server. */
export function PublicInvitationPage({
  slug,
  guestName,
}: {
  slug: string;
  guestName: string;
}) {
  const [invitation, setInvitation] = useState<PublicInvitation | null | undefined>(undefined);
  const [wishes, setWishes] = useState<InvitationWish[]>([]);
  const [error, setError] = useState('');
  const config = useMemo(() => getSupabaseConfig(), []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!config) {
        if (!cancelled) setInvitation(null);
        return;
      }
      const found = await fetchPublishedInvitation(config, slug);
      if (cancelled) return;
      setInvitation(found);
      if (found && found.snapshot.sections.wishes) {
        const publicWishes = await fetchPublicWishes(config, found.invitationId).catch(() => []);
        if (!cancelled) setWishes(publicWishes);
      }
    })().catch((loadError: unknown) => {
      if (!cancelled) {
        setInvitation(null);
        setError(loadError instanceof Error ? loadError.message : 'Undangan tidak bisa dimuat.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [config, slug]);

  if (invitation === undefined) {
    return (
      <main {...stylex.props(styles.page)}>
        <p>Memuat undangan…</p>
      </main>
    );
  }
  if (!invitation) {
    return (
      <main {...stylex.props(styles.page)}>
        <div {...stylex.props(styles.emptyState)}>
          <h1>Undangan tidak ditemukan</h1>
          <p>
            {config
              ? 'Tautan ini mungkin salah, atau undangannya belum diterbitkan / sudah dicabut oleh pemilik.'
              : SUPABASE_NOT_CONFIGURED_MESSAGE}
          </p>
          {error ? <p>{error}</p> : null}
        </div>
      </main>
    );
  }

  return (
    <DigitalInvitationView
      snapshot={invitation.snapshot}
      guestName={guestName}
      mode="publik"
      wishes={wishes}
      onSubmitRsvp={async (input) => {
        await submitPublicRsvp(config, invitation.invitationId, input);
      }}
      onSubmitWish={async (input) => {
        await submitPublicWish(config, invitation.invitationId, input);
        const publicWishes = await fetchPublicWishes(config, invitation.invitationId).catch(
          () => null,
        );
        if (publicWishes) {
          setWishes(publicWishes);
        } else {
          setWishes((list) => [
            {
              id: crypto.randomUUID(),
              name: input.name.trim(),
              message: input.message.trim(),
              createdAt: new Date().toISOString(),
            },
            ...list,
          ]);
        }
      }}
    />
  );
}
