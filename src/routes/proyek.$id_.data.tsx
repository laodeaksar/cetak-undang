import { createFileRoute } from '@tanstack/react-router';
import { EventDataPage } from '@/features/eventData/EventDataPage';

export const Route = createFileRoute('/proyek/$id_/data')({
  component: EventDataRoute,
});

function EventDataRoute() {
  const { id } = Route.useParams();
  return <EventDataPage projectId={id} />;
}
