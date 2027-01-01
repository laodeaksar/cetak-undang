import { createFileRoute } from '@tanstack/react-router';
import { DigitalSettingsPage } from '@/features/digital/DigitalSettingsPage';

export const Route = createFileRoute('/proyek/$id_/digital')({
  component: DigitalRoute,
});

function DigitalRoute() {
  const { id } = Route.useParams();
  return <DigitalSettingsPage projectId={id} />;
}
