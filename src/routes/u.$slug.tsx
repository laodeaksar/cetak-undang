import { createFileRoute } from '@tanstack/react-router';
import { PublicInvitationPage } from '@/features/digital/PublicInvitationPage';
import {
  publicInvitationQueryOptions,
  publicWishesQueryOptions,
} from '@/features/digital/publicInvitationQueries';

export const Route = createFileRoute('/u/$slug')({
  validateSearch: (search: Record<string, unknown>): { to?: string } => ({
    to: typeof search.to === 'string' ? search.to : undefined,
  }),
  loader: async ({ context: { queryClient }, params }) => {
    const invitation = await queryClient.ensureQueryData(
      publicInvitationQueryOptions(params.slug),
    );
    if (invitation && invitation.snapshot.sections.wishes) {
      await queryClient
        .ensureQueryData(publicWishesQueryOptions(invitation.invitationId))
        .catch(() => []);
    }
  },
  // Undangan publik tidak untuk diindeks mesin pencari.
  head: () => ({
    meta: [
      { title: 'Undangan Digital — CetakUndang' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: PublicInvitationRoute,
});

function PublicInvitationRoute() {
  const { slug } = Route.useParams();
  const { to } = Route.useSearch();
  return <PublicInvitationPage slug={slug} guestName={to ?? ''} />;
}
