import * as stylex from '@stylexjs/stylex';
import { Search, X } from 'lucide-react';
import { useId, useRef } from 'react';
import { componentStyles } from '@/styles/components';
import { IconButton } from './IconButton';

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}

/** Kotak pencarian berikon dengan tombol bersihkan cepat (adaptasi dari laodeaksar/pos). */
export function SearchInput({
  value,
  onChange,
  placeholder = 'Cari…',
  ariaLabel = 'Pencarian',
}: SearchInputProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <search {...stylex.props(componentStyles.searchForm)}>
      <form
        role="search"
        aria-label={ariaLabel}
        onSubmit={(event) => event.preventDefault()}
      >
        <label htmlFor={inputId} {...stylex.props(componentStyles.srOnly)}>
          {ariaLabel}
        </label>
        <div
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest('button')) return;
            inputRef.current?.focus();
          }}
          {...stylex.props(componentStyles.searchBox)}
        >
          <Search size={17} aria-hidden="true" {...stylex.props(componentStyles.searchIcon)} />
          <input
            ref={inputRef}
            id={inputId}
            type="search"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
            data-sx="input-inner"
            {...stylex.props(componentStyles.searchInput)}
          />
          {value ? (
            <IconButton
              variant="ghost"
              size="sm"
              shape="circle"
              label="Hapus pencarian"
              onClick={() => {
                onChange('');
                inputRef.current?.focus();
              }}
              icon={<X size={15} aria-hidden="true" />}
            />
          ) : null}
        </div>
      </form>
    </search>
  );
}
