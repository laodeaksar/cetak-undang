import { createFileRoute } from '@tanstack/react-router';
import { TemplateGalleryPage } from '@/features/templates/TemplateGalleryPage';

export const Route = createFileRoute('/proyek/$id_/template')({
  component: TemplateRoute,
});

function TemplateRoute() {
  const { id } = Route.useParams();
  return <TemplateGalleryPage projectId={id} />;
}
