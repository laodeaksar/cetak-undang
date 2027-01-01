import { createFileRoute } from '@tanstack/react-router';
import { ExportPage } from '@/features/export/ExportPage';

export const Route = createFileRoute('/proyek/$id_/ekspor')({
  component: ExportRoute,
});

function ExportRoute() {
  const { id } = Route.useParams();
  return <ExportPage projectId={id} />;
}
