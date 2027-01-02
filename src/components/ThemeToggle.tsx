import * as stylex from '@stylexjs/stylex';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemePreference } from '@/lib/theme';
import { componentStyles } from '@/styles/components';

export interface ThemeToggleProps {
  value: ThemePreference;
  onChange: (next: ThemePreference) => void;
  showLabels?: boolean;
  fullWidth?: boolean;
}

const OPTIONS: readonly {
  value: ThemePreference;
  label: string;
  Icon: typeof Monitor;
}[] = [
  { value: 'system', label: 'Sistem', Icon: Monitor },
  { value: 'light', label: 'Terang', Icon: Sun },
  { value: 'dark', label: 'Gelap', Icon: Moon },
] as const;

/** Pengalih tema Sistem / Terang / Gelap (adaptasi dari laodeaksar/pos). */
export function ThemeToggle({
  value,
  onChange,
  showLabels = true,
  fullWidth = false,
}: ThemeToggleProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Tema tampilan"
      {...stylex.props(
        componentStyles.themeToggleGroup,
        !showLabels && componentStyles.themeToggleGroupCompact,
        fullWidth && componentStyles.themeToggleFull,
      )}
    >
      {OPTIONS.map(({ value: optionValue, label, Icon }) => {
        const checked = value === optionValue;
        return (
          <button
            key={optionValue}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={`Tema ${label}`}
            title={`Tema ${label}`}
            onClick={() => onChange(optionValue)}
            {...stylex.props(
              componentStyles.themeToggleOption,
              !showLabels && componentStyles.themeToggleOptionIconOnly,
              checked && componentStyles.themeToggleOptionActive,
            )}
          >
            <Icon size={15} aria-hidden="true" />
            {showLabels ? <span>{label}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
