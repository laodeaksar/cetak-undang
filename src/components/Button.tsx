import * as stylex from '@stylexjs/stylex';
import { createLink } from '@tanstack/react-router';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';
import { componentStyles } from '@/styles/components';

export type ButtonVariant = 'primary' | 'secondary' | 'danger';
export type ButtonSize = 'md' | 'sm';

function variantStyle(variant: ButtonVariant) {
  if (variant === 'primary') return componentStyles.buttonPrimary;
  if (variant === 'danger') return componentStyles.buttonDanger;
  return null;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  fullWidth = false,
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
        size === 'sm' ? componentStyles.buttonSmall : null,
        fullWidth ? componentStyles.buttonFull : null,
      )}
      {...rest}
    >
      {loading ? 'Memproses…' : children}
    </button>
  );
}

interface LinkButtonBaseProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

function LinkButtonBase({ variant = 'secondary', size = 'md', fullWidth = false, children, ...rest }: LinkButtonBaseProps) {
  return (
    <a
      {...rest}
      {...stylex.props(
        componentStyles.button,
        variantStyle(variant),
        size === 'sm' ? componentStyles.buttonSmall : null,
        fullWidth ? componentStyles.buttonFull : null,
      )}
    >
      {children}
    </a>
  );
}

/** Tautan router bergaya tombol; props to/params/search tetap terketik. */
export const LinkButton = createLink(LinkButtonBase);

export interface AnchorButtonProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

/** Tautan luar (href biasa) bergaya tombol. */
export function AnchorButton({ variant = 'secondary', size = 'md', fullWidth = false, children, ...rest }: AnchorButtonProps) {
  return (
    <a
      {...rest}
      {...stylex.props(
        componentStyles.button,
        variantStyle(variant),
        size === 'sm' ? componentStyles.buttonSmall : null,
        fullWidth ? componentStyles.buttonFull : null,
      )}
    >
      {children}
    </a>
  );
}
