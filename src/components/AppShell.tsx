import * as stylex from '@stylexjs/stylex';
import { Link } from '@tanstack/react-router';
import {
  CalendarDays,
  FileDown,
  FolderKanban,
  Globe,
  HelpCircle,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  Pencil,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { componentStyles } from '@/styles/components';
import type { ThemePreference } from '@/lib/theme';
import { useBodyScrollLock } from '@/lib/scrollLock';
import { IconButton } from './IconButton';
import { Wordmark } from './Basic';
import { SaveStatusIndicator, useSaveStatus } from './SaveStatus';
import { ThemeToggle } from './ThemeToggle';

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

export interface AppShellProps {
  activePath: string;
  theme: ThemePreference;
  onThemeChange: (next: ThemePreference) => void;
  children: ReactNode;
}

export function AppShell({ activePath, theme, onThemeChange, children }: AppShellProps) {
  const saveStatus = useSaveStatus();
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAnyMenuOpen = desktopMenuOpen || mobileMenuOpen;
  useBodyScrollLock(isAnyMenuOpen);
  const activeProject = parseProjectRoute(activePath);
  const isHomeActive = activePath === '/';
  const isHelpActive = activePath.startsWith('/bantuan');

  useEffect(() => {
    setDesktopMenuOpen(false);
    setMobileMenuOpen(false);
  }, [activePath]);

  useEffect(() => {
    if (!isAnyMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDesktopMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAnyMenuOpen]);

  const closeMenus = () => {
    setDesktopMenuOpen(false);
    setMobileMenuOpen(false);
  };

  const renderMenuBody = () => (
    <>
      {activeProject ? (
        <nav aria-label="Menu proyek">
          <p {...stylex.props(componentStyles.shellMenuLabel)}>Menu Proyek</p>
          <ul {...stylex.props(componentStyles.shellMenuList)}>
            {PROJECT_NAV_ITEMS.map((item) => {
              const active = activeProject.section === item.id;
              return (
                <li key={item.id}>
                  <Link
                    to={item.to}
                    params={{ id: activeProject.projectId }}
                    onClick={closeMenus}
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
      ) : null}

      <div {...stylex.props(activeProject ? componentStyles.shellMenuDivider : null)}>
        <p {...stylex.props(componentStyles.shellMenuLabel)}>Navigasi</p>
        <ul {...stylex.props(componentStyles.shellMenuList)}>
          <li>
            <Link
              to="/"
              onClick={closeMenus}
              aria-current={isHomeActive ? 'page' : undefined}
              {...stylex.props(
                componentStyles.shellMenuLink,
                isHomeActive ? componentStyles.shellMenuLinkActive : null,
              )}
            >
              <FolderKanban size={18} aria-hidden="true" />
              <span>Daftar Proyek</span>
            </Link>
          </li>
          <li>
            <Link
              to="/bantuan"
              onClick={closeMenus}
              aria-current={isHelpActive ? 'page' : undefined}
              {...stylex.props(
                componentStyles.shellMenuLink,
                isHelpActive ? componentStyles.shellMenuLinkActive : null,
              )}
            >
              <HelpCircle size={18} aria-hidden="true" />
              <span>Bantuan &amp; Panduan</span>
            </Link>
          </li>
        </ul>
      </div>

      <div {...stylex.props(componentStyles.shellMenuDivider)}>
        <p {...stylex.props(componentStyles.shellMenuLabel)}>Tema Tampilan</p>
        <ThemeToggle value={theme} onChange={onThemeChange} fullWidth />
      </div>
    </>
  );

  return (
    <div {...stylex.props(componentStyles.shellRoot)}>
      <header {...stylex.props(componentStyles.shellTopBar)}>
        <div {...stylex.props(componentStyles.shellTopInner)}>
          <Link to="/" {...stylex.props(componentStyles.shellBrand)}>
            <Wordmark>CetakUndang</Wordmark>
          </Link>

          <div {...stylex.props(componentStyles.shellTopRight)}>
            <SaveStatusIndicator state={saveStatus.state} detail={saveStatus.detail} />

            <div {...stylex.props(componentStyles.shellDesktopMenuWrap)}>
              <IconButton
                type="button"
                variant={desktopMenuOpen ? 'primary' : 'secondary'}
                label={desktopMenuOpen ? 'Tutup menu utama' : 'Buka menu utama'}
                aria-expanded={desktopMenuOpen}
                aria-haspopup="menu"
                onClick={() => setDesktopMenuOpen((open) => !open)}
                icon={
                  desktopMenuOpen ? (
                    <X size={18} aria-hidden="true" />
                  ) : (
                    <Menu size={18} aria-hidden="true" />
                  )
                }
              />

              {desktopMenuOpen ? (
                <div
                  role="dialog"
                  aria-label="Menu navigasi dan tema"
                  {...stylex.props(componentStyles.shellDesktopPopover)}
                >
                  {renderMenuBody()}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      {isAnyMenuOpen ? (
        <div
          aria-hidden="true"
          onClick={closeMenus}
          {...stylex.props(componentStyles.shellBackdrop)}
        />
      ) : null}

      <div {...stylex.props(componentStyles.shellMain)}>{children}</div>

      <nav aria-label="Navigasi cepat" {...stylex.props(componentStyles.shellMobileDock)}>
        <div {...stylex.props(componentStyles.shellMobileInner)}>
          {mobileMenuOpen ? (
            <div
              role="dialog"
              aria-label="Menu navigasi dan tema"
              {...stylex.props(componentStyles.shellMobilePopover)}
            >
              {renderMenuBody()}
            </div>
          ) : null}

          <div {...stylex.props(componentStyles.shellMobilePill)}>
            <IconButton
              type="button"
              variant={mobileMenuOpen ? 'primary' : 'ghost'}
              shape="circle"
              label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
              aria-expanded={mobileMenuOpen}
              aria-haspopup="menu"
              onClick={() => setMobileMenuOpen((open) => !open)}
              icon={
                mobileMenuOpen ? (
                  <X size={18} aria-hidden="true" />
                ) : (
                  <Menu size={18} aria-hidden="true" />
                )
              }
            />
          </div>
        </div>
      </nav>
    </div>
  );
}
