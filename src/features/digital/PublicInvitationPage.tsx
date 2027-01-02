import * as stylex from '@stylexjs/stylex';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import {
  DigitalInvitationView,
  type InvitationWish,
} from '@/features/digital/DigitalInvitationView';
import {
  publicInvitationQueryOptions,
  publicWishesQueryOptions,
} from '@/features/digital/publicInvitationQueries';
import {
  SUPABASE_NOT_CONFIGURED_MESSAGE,
  getSupabaseConfig,
  submitPublicRsvp,
  submitPublicWish,
} from '@/publish/supabase';
import { EmptyState } from '@/components';
import { digitalStyles } from '@/styles/digital';
import { styles } from '@/styles/shared';
import { invitationFonts, invitationTheme } from '@/styles/tokens.stylex';

/** Halaman publik tamu: membaca salinan terbit dari server lewat cache TanStack Query SSR. */
export function PublicInvitationPage({
  slug,
  guestName,
}: {
  slug: string;
  guestName: string;
}) {
  const queryClient = useQueryClient();
  const config = useMemo(() => getSupabaseConfig(), []);

  const invitationQuery = useQuery(publicInvitationQueryOptions(slug));
  const invitation = invitationQuery.data;

  const wishesEnabled = Boolean(invitation?.snapshot.sections.wishes);
  const wishesQuery = useQuery({
    ...publicWishesQueryOptions(invitation?.invitationId ?? ''),
    enabled: wishesEnabled,
  });

  if (invitationQuery.isPending) {
    return (
      <main data-invitation-theme="burgundy" {...stylex.props(invitationTheme, invitationFonts, digitalStyles.guestPage)}>
        <div {...stylex.props(digitalStyles.guestStatusShell)}>
          <p {...stylex.props(styles.loadingText)}>Memuat undangan…</p>
        </div>
      </main>
    );
  }
  if (!invitation) {
    const errorMessage =
      invitationQuery.error instanceof Error
        ? invitationQuery.error.message
        : invitationQuery.isError
          ? 'Undangan tidak bisa dimuat.'
          : '';
    const baseDescription = config
      ? 'Tautan ini mungkin salah, atau undangannya belum diterbitkan / sudah dicabut oleh pemilik.'
      : SUPABASE_NOT_CONFIGURED_MESSAGE;
    return (
      <main data-invitation-theme="burgundy" {...stylex.props(invitationTheme, invitationFonts, digitalStyles.guestPage)}>
        <div {...stylex.props(digitalStyles.guestStatusShell)}>
          <EmptyState
            title="Undangan tidak ditemukan"
            description={errorMessage ? `${baseDescription} (${errorMessage})` : baseDescription}
          />
        </div>
      </main>
    );
  }

  const wishes = wishesQuery.data ?? [];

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
        const options = publicWishesQueryOptions(invitation.invitationId);
        try {
          const freshWishes = await queryClient.fetchQuery({
            ...options,
            staleTime: 0,
          });
          queryClient.setQueryData(options.queryKey, freshWishes);
        } catch {
          queryClient.setQueryData<InvitationWish[]>(options.queryKey, (list = []) => [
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
