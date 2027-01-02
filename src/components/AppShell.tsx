import * as stylex from '@stylexjs/stylex';
import { Link } from '@tanstack/react-router';
import {
  FolderKanban,
  HelpCircle,
  Menu,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { componentStyles } from '@/styles/components';
import type { ThemePreference } from '@/lib/theme';
import { useBodyScrollLock } from '@/lib/scrollLock';
import { Wordmark } from './Basic';
import {
  ActiveProjectProvider,
  PROJECT_NAV_ITEMS,
  parseProjectRoute,
  type ParsedProjectRoute,
  type ProjectNavSection,
} from './ProjectMenu';
import { SaveStatusIndicator, useSaveStatus } from './SaveStatus';
import { ThemeToggle } from './ThemeToggle';

export { PROJECT_NAV_ITEMS, parseProjectRoute };
export type { ParsedProjectRoute, ProjectNavSection };

export interface AppShellProps {
  activePath: string;
  theme: ThemePreference;
  onThemeChange: (next: ThemePreference) => void;
  children: ReactNode;
}

export function AppShell({ activePath, theme, onThemeChange, children }: AppShellProps) {
  const saveStatus = useSaveStatus();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeProject = parseProjectRoute(activePath);
  const isHomeActive = activePath === '/';
  const isHelpActive = activePath.startsWith('/bantuan');
  const showMobileDock = !activeProject;

  const isAnyMenuOpen = showMobileDock && mobileMenuOpen;
  useBodyScrollLock(isAnyMenuOpen);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [activePath]);

  useEffect(() => {
    if (!isAnyMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAnyMenuOpen]);

  const closeMenus = () => {
    setMobileMenuOpen(false);
  };

  const renderMenuBody = () => (
    <>
      <div>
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
          <div {...stylex.props(componentStyles.shellTopLeft)}>
            <Link to="/" {...stylex.props(componentStyles.shellBrand)}>
              <Wordmark>CetakUndang</Wordmark>
            </Link>

            <nav aria-label="Navigasi utama" {...stylex.props(componentStyles.shellDesktopNav)}>
              <Link
                to="/"
                aria-current={isHomeActive ? 'page' : undefined}
                {...stylex.props(
                  componentStyles.shellDesktopNavLink,
                  isHomeActive ? componentStyles.shellDesktopNavLinkActive : null,
                )}
              >
                <FolderKanban size={16} aria-hidden="true" />
                <span>Daftar Proyek</span>
              </Link>
              <Link
                to="/bantuan"
                aria-current={isHelpActive ? 'page' : undefined}
                {...stylex.props(
                  componentStyles.shellDesktopNavLink,
                  isHelpActive ? componentStyles.shellDesktopNavLinkActive : null,
                )}
              >
                <HelpCircle size={16} aria-hidden="true" />
                <span>Bantuan</span>
              </Link>
            </nav>
          </div>

          <div {...stylex.props(componentStyles.shellTopRight)}>
            <SaveStatusIndicator state={saveStatus.state} detail={saveStatus.detail} />
            <ThemeToggle value={theme} onChange={onThemeChange} showLabels={false} />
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

      <div
        {...stylex.props(
          componentStyles.shellMain,
          showMobileDock ? componentStyles.shellMainWithMobileDock : null,
        )}
      >
        <ActiveProjectProvider value={activeProject}>{children}</ActiveProjectProvider>
      </div>

      {showMobileDock ? (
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
              <Link
                to="/"
                onClick={closeMenus}
                aria-current={isHomeActive ? 'page' : undefined}
                {...stylex.props(
                  componentStyles.shellMobileDockItem,
                  isHomeActive ? componentStyles.shellMobileDockItemActive : null,
                )}
              >
                <FolderKanban size={18} aria-hidden="true" />
                <span {...stylex.props(componentStyles.shellMobileDockLabel)}>Proyek</span>
              </Link>
              <Link
                to="/bantuan"
                onClick={closeMenus}
                aria-current={isHelpActive ? 'page' : undefined}
                {...stylex.props(
                  componentStyles.shellMobileDockItem,
                  isHelpActive ? componentStyles.shellMobileDockItemActive : null,
                )}
              >
                <HelpCircle size={18} aria-hidden="true" />
                <span {...stylex.props(componentStyles.shellMobileDockLabel)}>Bantuan</span>
              </Link>

              <button
                type="button"
                aria-label={mobileMenuOpen ? 'Tutup menu' : 'Buka menu'}
                aria-expanded={mobileMenuOpen}
                aria-haspopup="menu"
                onClick={() => setMobileMenuOpen((open) => !open)}
                {...stylex.props(
                  componentStyles.shellMobileDockItem,
                  mobileMenuOpen ? componentStyles.shellMobileDockItemActive : null,
                )}
              >
                {mobileMenuOpen ? (
                  <X size={18} aria-hidden="true" />
                ) : (
                  <Menu size={18} aria-hidden="true" />
                )}
                <span {...stylex.props(componentStyles.shellMobileDockLabel)}>Menu</span>
              </button>
            </div>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
