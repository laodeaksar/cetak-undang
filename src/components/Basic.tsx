import * as stylex from '@stylexjs/stylex';
import { createLink } from '@tanstack/react-router';
import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { componentStyles } from '@/styles/components';

export interface CardProps {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

export function Card({ title, actions, children }: CardProps) {
  return (
    <section {...stylex.props(componentStyles.card)}>
      {title || actions ? (
        <div {...stylex.props(componentStyles.cardHeader)}>
          {title ? <h2 {...stylex.props(componentStyles.cardTitle)}>{title}</h2> : null}
          {actions ? <div {...stylex.props(componentStyles.cardActions)}>{actions}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export type BadgeVariant = 'neutral' | 'warning' | 'success' | 'danger';

export function Badge({ variant = 'neutral', children }: { variant?: BadgeVariant; children: ReactNode }) {
  return (
    <span
      {...stylex.props(
        componentStyles.badge,
        variant === 'warning' && componentStyles.badgeWarning,
        variant === 'success' && componentStyles.badgeSuccess,
        variant === 'danger' && componentStyles.badgeDanger,
      )}
    >
      {children}
    </span>
  );
}

export interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div {...stylex.props(componentStyles.emptyState)}>
      <h2 {...stylex.props(componentStyles.emptyTitle)}>{title}</h2>
      {description ? <p>{description}</p> : null}
      {action ? <div {...stylex.props(componentStyles.emptyAction)}>{action}</div> : null}
    </div>
  );
}

export interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <header {...stylex.props(componentStyles.pageHeader)}>
      <h1 {...stylex.props(componentStyles.pageTitle)}>{title}</h1>
      {actions}
      {description ? <p {...stylex.props(componentStyles.pageDescription)}>{description}</p> : null}
    </header>
  );
}

function BackLinkBase({ children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a {...rest} {...stylex.props(componentStyles.backLink)}>
      {children}
    </a>
  );
}

/** Tautan kembali; props to/params tetap terketik. */
export const BackLink = createLink(BackLinkBase);

export type AlertVariant = 'error' | 'warning' | 'info';

export function Alert({ variant = 'info', children }: { variant?: AlertVariant; children: ReactNode }) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      {...stylex.props(
        componentStyles.alert,
        variant === 'error' && componentStyles.alertError,
        variant === 'warning' && componentStyles.alertWarning,
        variant === 'info' && componentStyles.alertInfo,
      )}
    >
      {children}
    </div>
  );
}
