import { createFileRoute } from '@tanstack/react-router';
import { DigitalPreviewPage } from '@/features/digital/DigitalPreviewPage';

export const Route = createFileRoute('/proyek/$id_/digital_/pratinjau')({
  validateSearch: (search: Record<string, unknown>): { to?: string } => ({
    to: typeof search.to === 'string' ? search.to : undefined,
  }),
  component: DigitalPreviewRoute,
});

function DigitalPreviewRoute() {
  const { id } = Route.useParams();
  const { to } = Route.useSearch();
  return <DigitalPreviewPage projectId={id} guestName={to ?? ''} />;
}
