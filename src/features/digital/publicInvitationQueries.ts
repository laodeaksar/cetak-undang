import { queryOptions } from '@tanstack/react-query';
import { isValidSlug } from '@/domain/digital';
import type { InvitationWish } from '@/features/digital/DigitalInvitationView';
import {
  fetchPublicWishes,
  fetchPublishedInvitation,
  getSupabaseConfig,
  type PublicInvitation,
} from '@/publish/supabase';

/** Opsi query SSR & klien untuk memuat data undangan publik berdasarkan slug. */
export function publicInvitationQueryOptions(
  slug: string,
  env?: Record<string, string | undefined>,
) {
  const normalizedSlug = slug.trim();
  return queryOptions({
    queryKey: ['public-invitation', normalizedSlug] as const,
    queryFn: async (): Promise<PublicInvitation | null> => {
      if (!isValidSlug(normalizedSlug)) return null;
      const config = getSupabaseConfig(env);
      if (!config) return null;
      return fetchPublishedInvitation(config, normalizedSlug);
    },
  });
}

/** Opsi query SSR & klien untuk memuat daftar ucapan publik pada satu undangan. */
export function publicWishesQueryOptions(
  invitationId: string,
  env?: Record<string, string | undefined>,
) {
  return queryOptions({
    queryKey: ['public-wishes', invitationId] as const,
    queryFn: async (): Promise<InvitationWish[]> => {
      if (!invitationId) return [];
      const config = getSupabaseConfig(env);
      if (!config) return [];
      return fetchPublicWishes(config, invitationId);
    },
  });
}
