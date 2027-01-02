import * as stylex from '@stylexjs/stylex';
import { Link } from '@tanstack/react-router';
import {
  CalendarDays,
  FileDown,
  Globe,
  LayoutDashboard,
  LayoutGrid,
  Pencil,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useBodyScrollLock } from '@/lib/scrollLock';
import { componentStyles } from '@/styles/components';
import { IconButton } from './IconButton';

export type ProjectNavSection =
  | 'ringkasan'
  | 'data'
  | 'template'
  | 'editor'
  | 'ekspor'
  | 'tamu'
  | 'label'
  | 'digital';

export const PROJECT_NAV_ITEMS: readonly {
  id: ProjectNavSection;
  label: string;
  to:
    | '/proyek/$id'
    | '/proyek/$id/data'
    | '/proyek/$id/template'
    | '/proyek/$id/editor'
    | '/proyek/$id/ekspor'
    | '/proyek/$id/tamu'
    | '/proyek/$id/label'
    | '/proyek/$id/digital';
}[] = [
  { id: 'ringkasan', label: 'Ringkasan', to: '/proyek/$id' },
  { id: 'data', label: 'Data', to: '/proyek/$id/data' },
  { id: 'template', label: 'Template', to: '/proyek/$id/template' },
  { id: 'editor', label: 'Editor', to: '/proyek/$id/editor' },
  { id: 'ekspor', label: 'Ekspor', to: '/proyek/$id/ekspor' },
  { id: 'tamu', label: 'Tamu', to: '/proyek/$id/tamu' },
  { id: 'label', label: 'Label', to: '/proyek/$id/label' },
  { id: 'digital', label: 'Digital', to: '/proyek/$id/digital' },
] as const;

export interface ParsedProjectRoute {
  projectId: string;
  section: ProjectNavSection;
}

const SEGMENT_TO_SECTION: Record<string, ProjectNavSection> = {
  data: 'data',
  template: 'template',
  editor: 'editor',
  ekspor: 'ekspor',
  tamu: 'tamu',
  label: 'label',
  digital: 'digital',
};

/** Deteksi apakah halaman saat ini berada di dalam proyek beserta bagian aktifnya. */
export function parseProjectRoute(pathname: string): ParsedProjectRoute | null {
  const match = pathname.match(/^\/proyek\/([^/]+)(?:\/([^/]+))?/);
  if (!match?.[1]) return null;
  let projectId = match[1];
  try {
    projectId = decodeURIComponent(projectId);
  } catch {
    // Biarkan nilai asli bila encoding tidak baku.
  }
  const segment = match[2] ?? '';
  const section = SEGMENT_TO_SECTION[segment] ?? 'ringkasan';
  return { projectId, section };
}

function renderProjectNavIcon(id: ProjectNavSection) {
  switch (id) {
    case 'ringkasan':
      return <LayoutDashboard size={18} aria-hidden="true" />;
    case 'data':
      return <CalendarDays size={18} aria-hidden="true" />;
    case 'template':
      return <LayoutGrid size={18} aria-hidden="true" />;
    case 'editor':
      return <Pencil size={18} aria-hidden="true" />;
    case 'ekspor':
      return <FileDown size={18} aria-hidden="true" />;
    case 'tamu':
      return <Users size={18} aria-hidden="true" />;
    case 'label':
      return <Tag size={18} aria-hidden="true" />;
    case 'digital':
      return <Globe size={18} aria-hidden="true" />;
  }
}

const ActiveProjectContext = createContext<ParsedProjectRoute | null>(null);

export function ActiveProjectProvider({
  value,
  children,
}: {
  value: ParsedProjectRoute | null;
  children: ReactNode;
}) {
  return <ActiveProjectContext.Provider value={value}>{children}</ActiveProjectContext.Provider>;
}

export function useActiveProject(): ParsedProjectRoute | null {
  return useContext(ActiveProjectContext);
}

export interface ProjectMenuProps {
  project: ParsedProjectRoute;
}

/**
 * Tombol ikon bulat Menu Proyek di pojok kanan atas kepala halaman proyek.
 * Menampilkan 8 pintasan bagian proyek pada layar HP maupun komputer.
 */
export function ProjectMenu({ project }: ProjectMenuProps) {
  const [open, setOpen] = useState(false);

  useBodyScrollLock(open);

  useEffect(() => {
    setOpen(false);
  }, [project.projectId, project.section]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <>
      {open ? (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          {...stylex.props(componentStyles.shellBackdrop)}
        />
      ) : null}

      <div
        {...stylex.props(
          componentStyles.projectMenuWrap,
          open ? componentStyles.projectMenuWrapOpen : null,
        )}
      >
        <IconButton
          type="button"
          size="xs"
          shape="circle"
          variant={open ? 'primary' : 'ghost'}
          label={open ? 'Tutup menu proyek' : 'Buka menu proyek'}
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={() => setOpen((prev) => !prev)}
          icon={
            open ? <X size={16} aria-hidden="true" /> : <LayoutGrid size={16} aria-hidden="true" />
          }
        />

        {open ? (
          <div
            role="dialog"
            aria-label="Menu proyek"
            {...stylex.props(componentStyles.projectMenuPopover)}
          >
            <nav aria-label="Menu proyek">
              <p {...stylex.props(componentStyles.shellMenuLabel)}>Menu Proyek</p>
              <ul {...stylex.props(componentStyles.shellMenuList)}>
                {PROJECT_NAV_ITEMS.map((item) => {
                  const active = project.section === item.id;
                  return (
                    <li key={item.id}>
                      <Link
                        to={item.to}
                        params={{ id: project.projectId }}
                        onClick={() => setOpen(false)}
                        aria-current={active ? 'page' : undefined}
                        {...stylex.props(
                          componentStyles.shellMenuLink,
                          active ? componentStyles.shellMenuLinkActive : null,
                        )}
                      >
                        {renderProjectNavIcon(item.id)}
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          </div>
        ) : null}
      </div>
    </>
  );
}
