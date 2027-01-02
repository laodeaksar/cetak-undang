import * as stylex from '@stylexjs/stylex';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { componentStyles } from '@/styles/components';
import type { ButtonSize, ButtonVariant } from './Button';

export type IconButtonShape = 'square' | 'circle';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: IconButtonShape;
}

function variantStyle(variant: ButtonVariant) {
  if (variant === 'primary') return componentStyles.buttonPrimary;
  if (variant === 'ghost') return componentStyles.buttonGhost;
  if (variant === 'danger') return componentStyles.buttonDanger;
  if (variant === 'ghost-danger') return componentStyles.buttonGhostDanger;
  return null;
}

/** Tombol ikon simetris dengan label aksesibilitas wajib (adaptasi dari laodeaksar/pos). */
export function IconButton({
  label,
  icon,
  variant = 'ghost',
  size = 'md',
  shape = 'circle',
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      {...stylex.props(
        componentStyles.button,
        variantStyle(variant),
        componentStyles.iconButton,
        size === 'sm' && componentStyles.iconButtonSmall,
        size === 'xs' && componentStyles.iconButtonExtraSmall,
        shape === 'square' &&
          (size === 'xs'
            ? componentStyles.iconButtonSquareXs
            : componentStyles.iconButtonSquare),
        shape === 'circle' && componentStyles.iconButtonCircle,
      )}
      {...rest}
    >
      {icon}
    </button>
  );
}
