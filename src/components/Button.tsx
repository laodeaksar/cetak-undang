import * as stylex from '@stylexjs/stylex';
import { createLink } from '@tanstack/react-router';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { componentStyles } from '@/styles/components';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'ghost-danger';
export type ButtonSize = 'md' | 'sm' | 'xs';

function variantStyle(variant: ButtonVariant) {
  if (variant === 'primary') return componentStyles.buttonPrimary;
  if (variant === 'ghost') return componentStyles.buttonGhost;
  if (variant === 'danger') return componentStyles.buttonDanger;
  if (variant === 'ghost-danger') return componentStyles.buttonGhostDanger;
  return null;
}

function sizeStyle(size: ButtonSize) {
  if (size === 'sm') return componentStyles.buttonSmall;
  if (size === 'xs') return componentStyles.buttonExtraSmall;
  return null;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabled,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...stylex.props(
        componentStyles.button,
        variantStyle(variant),
        sizeStyle(size),
        fullWidth ? componentStyles.buttonFull : null,
      )}
      {...rest}
    >
      {!loading ? leftIcon : null}
      {loading ? 'Memproses…' : children}
      {!loading ? rightIcon : null}
    </button>
  );
}

interface LinkButtonBaseProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

function LinkButtonBase({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  leftIcon,
  rightIcon,
  children,
  ...rest
}: LinkButtonBaseProps) {
  return (
    <a
      {...rest}
      {...stylex.props(
        componentStyles.button,
        variantStyle(variant),
        sizeStyle(size),
        fullWidth ? componentStyles.buttonFull : null,
      )}
    >
      {leftIcon}
      {children}
      {rightIcon}
    </a>
  );
}

/** Tautan router bergaya tombol; props to/params/search tetap terketik. */
export const LinkButton = createLink(LinkButtonBase);

export interface AnchorButtonProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

/** Tautan luar (href biasa) bergaya tombol. */
export function AnchorButton({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  leftIcon,
  rightIcon,
  children,
  ...rest
}: AnchorButtonProps) {
  return (
    <a
      {...rest}
      {...stylex.props(
        componentStyles.button,
        variantStyle(variant),
        sizeStyle(size),
        fullWidth ? componentStyles.buttonFull : null,
      )}
    >
      {leftIcon}
      {children}
      {rightIcon}
    </a>
  );
}
