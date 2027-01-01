import { createFileRoute } from '@tanstack/react-router';
import { EditorPage } from '@/features/editor/EditorPage';

export const Route = createFileRoute('/proyek/$id_/editor')({
  component: EditorRoute,
});

function EditorRoute() {
  const { id } = Route.useParams();
  return <EditorPage projectId={id} />;
}
