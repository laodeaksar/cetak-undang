import { createFileRoute } from '@tanstack/react-router';
import { ProjectSummaryPage } from '@/features/projects/ProjectSummaryPage';

export const Route = createFileRoute('/proyek/$id')({
  component: ProjectSummaryRoute,
});

function ProjectSummaryRoute() {
  const { id } = Route.useParams();
  return <ProjectSummaryPage projectId={id} />;
}
