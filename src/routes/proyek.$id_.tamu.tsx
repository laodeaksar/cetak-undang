import { createFileRoute } from '@tanstack/react-router';
import { GuestsPage } from '@/features/guests/GuestsPage';

export const Route = createFileRoute('/proyek/$id_/tamu')({
  component: GuestsRoute,
});

function GuestsRoute() {
  const { id } = Route.useParams();
  return <GuestsPage projectId={id} />;
}
