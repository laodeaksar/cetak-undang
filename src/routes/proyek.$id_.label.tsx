import { createFileRoute } from '@tanstack/react-router';
import { LabelPage } from '@/features/labels/LabelPage';

export const Route = createFileRoute('/proyek/$id_/label')({
  component: LabelRoute,
});

function LabelRoute() {
  const { id } = Route.useParams();
  return <LabelPage projectId={id} />;
}
