import * as stylex from '@stylexjs/stylex';
import { Check, ChevronDown } from 'lucide-react';
import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ChangeEvent, CSSProperties, ReactElement, ReactNode, RefObject } from 'react';
import { componentStyles } from '@/styles/components';
import { Button } from './Button';

const MOBILE_BREAKPOINT_PX = 640;
const VIEWPORT_MARGIN_PX = 8;
const POPOVER_GAP_PX = 4;

export interface InvitationColorPreset {
  hex: string;
  name: string;
}

export const INVITATION_COLOR_PRESETS: readonly InvitationColorPreset[] = [
  { hex: '#7C4A2D', name: 'Cokelat Kayu' },
  { hex: '#B8860B', name: 'Emas Lembut' },
  { hex: '#5E715B', name: 'Hijau Sage' },
  { hex: '#556B2F', name: 'Zaitun' },
  { hex: '#1E3A5F', name: 'Biru Navy' },
  { hex: '#722F37', name: 'Merah Marun' },
  { hex: '#5C5552', name: 'Abu Hangat' },
  { hex: '#F6EFE6', name: 'Krem' },
  { hex: '#292019', name: 'Hitam Hangat' },
  { hex: '#FFFFFF', name: 'Putih' },
];

export interface ParsedSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export type ParsedSelectEntry =
  | { kind: 'option'; option: ParsedSelectOption }
  | { kind: 'group'; label: string; options: ParsedSelectOption[] };

function nodeToText(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(nodeToText).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return nodeToText(node.props.children);
  }
  return '';
}

function toOption(
  element: ReactElement<{ value?: string | number | readonly string[]; disabled?: boolean; children?: ReactNode }>,
): ParsedSelectOption {
  const label = nodeToText(element.props.children);
  const rawValue = element.props.value;
  const value =
    rawValue === undefined
      ? label
      : Array.isArray(rawValue)
        ? String(rawValue[0] ?? '')
        : String(rawValue);
  return {
    value,
    label: label || value,
    disabled: element.props.disabled,
  };
}

/**
 * Mengurai elemen `<option>` dan `<optgroup>` (termasuk hasil `.map()` atau Fragment)
 * menjadi daftar opsi untuk tombol pemicu dan popover listbox.
 */
export function parseSelectChildren(children: ReactNode): {
  entries: ParsedSelectEntry[];
  options: ParsedSelectOption[];
} {
  const entries: ParsedSelectEntry[] = [];
  const options: ParsedSelectOption[] = [];

  function walk(nodes: ReactNode) {
    Children.forEach(nodes, (child) => {
      if (!isValidElement(child)) return;
      if (child.type === Fragment) {
        walk((child as ReactElement<{ children?: ReactNode }>).props.children);
        return;
      }
      if (child.type === 'option') {
        const option = toOption(
          child as ReactElement<{
            value?: string | number | readonly string[];
            disabled?: boolean;
            children?: ReactNode;
          }>,
        );
        entries.push({ kind: 'option', option });
        options.push(option);
        return;
      }
      if (child.type === 'optgroup') {
        const groupEl = child as ReactElement<{ label?: string; children?: ReactNode }>;
        const groupOptions: ParsedSelectOption[] = [];
        Children.forEach(groupEl.props.children, (sub) => {
          if (isValidElement(sub) && sub.type === 'option') {
            const option = toOption(
              sub as ReactElement<{
                value?: string | number | readonly string[];
                disabled?: boolean;
                children?: ReactNode;
              }>,
            );
            groupOptions.push(option);
            options.push(option);
          }
        });
        entries.push({
          kind: 'group',
          label: groupEl.props.label ?? '',
          options: groupOptions,
        });
      }
    });
  }

  walk(children);
  return { entries, options };
}

function usePopoverPosition(
  triggerRef: RefObject<HTMLButtonElement | null>,
  popoverRef: RefObject<HTMLDivElement | null>,
  desiredWidth: 'trigger' | number,
) {
  const applyPosition = useCallback(() => {
    const trigger = triggerRef.current;
    const popover = popoverRef.current;
    if (!trigger || !popover || typeof window === 'undefined') return;

    if (window.innerWidth <= MOBILE_BREAKPOINT_PX) {
      popover.style.top = '';
      popover.style.left = '';
      popover.style.minWidth = '';
      popover.style.width = '';
      return;
    }

    const rect = trigger.getBoundingClientRect();
    const minWidth = desiredWidth === 'trigger' ? Math.max(rect.width, 160) : desiredWidth;
    const maxWidth = Math.max(160, window.innerWidth - VIEWPORT_MARGIN_PX * 2);
    const width = Math.min(minWidth, maxWidth);

    if (desiredWidth === 'trigger') {
      popover.style.minWidth = `${Math.round(width)}px`;
      popover.style.width = '';
    } else {
      popover.style.width = `${Math.round(width)}px`;
      popover.style.minWidth = '';
    }

    const renderedRect = popover.getBoundingClientRect();
    const popoverWidth = Math.min(renderedRect.width || width, maxWidth);
    const popoverHeight = Math.min(renderedRect.height || 260, 320);

    let left = rect.left;
    if (left + popoverWidth > window.innerWidth - VIEWPORT_MARGIN_PX) {
      left = Math.max(VIEWPORT_MARGIN_PX, window.innerWidth - popoverWidth - VIEWPORT_MARGIN_PX);
    }
    if (left < VIEWPORT_MARGIN_PX) left = VIEWPORT_MARGIN_PX;

    const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_MARGIN_PX;
    const spaceAbove = rect.top - VIEWPORT_MARGIN_PX;
    const openUp = spaceBelow < Math.min(popoverHeight, 220) && spaceAbove > spaceBelow;

    const top = openUp
      ? Math.max(VIEWPORT_MARGIN_PX, rect.top - popoverHeight - POPOVER_GAP_PX)
      : Math.min(
          window.innerHeight - VIEWPORT_MARGIN_PX - 44,
          rect.bottom + POPOVER_GAP_PX,
        );

    popover.style.top = `${Math.round(top)}px`;
    popover.style.left = `${Math.round(left)}px`;
  }, [desiredWidth, popoverRef, triggerRef]);

  useEffect(() => {
    const popover = popoverRef.current;
    if (!popover) return;

    const handleToggle = (event: Event) => {
      const nextState = (event as ToggleEvent).newState;
      if (nextState === 'open') {
        requestAnimationFrame(() => {
          applyPosition();
        });
      }
    };

    const handleViewportChange = () => {
      try {
        if (popover.matches(':popover-open')) {
          applyPosition();
        }
      } catch {
        // Abaikan pada browser lama tanpa dukungan pseudo-class :popover-open.
      }
    };

    popover.addEventListener('beforetoggle', handleToggle);
    popover.addEventListener('toggle', handleToggle);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);

    return () => {
      popover.removeEventListener('beforetoggle', handleToggle);
      popover.removeEventListener('toggle', handleToggle);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [applyPosition, popoverRef]);
}

function hidePopoverSafe(el: HTMLDivElement | null) {
  if (!el) return;
  try {
    if (typeof el.hidePopover === 'function') {
      el.hidePopover();
    }
  } catch {
    // Popover mungkin sudah tertutup.
  }
}

export function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${expanded.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

function isLightHex(hex: string): boolean {
  const normalized = normalizeHex(hex);
  if (!normalized) return false;
  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65;
}

export interface PopoverSelectProps {
  id?: string;
  name?: string;
  value?: string | number | readonly string[];
  defaultValue?: string | number | readonly string[];
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  autoWidth?: boolean;
  error?: boolean;
  title?: string;
  ariaLabel?: string;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  popoverTitle?: string;
  children: ReactNode;
}

/**
 * Kontrol pilih berbasis HTML Popover API (`popovertarget` + `popover="auto"`).
 * Dipakai oleh `SelectField` bersama dan toolbar ringkas (seperti pemilih ornamen).
 */
export function PopoverSelect({
  id: idProp,
  name,
  value: controlledValue,
  defaultValue,
  onChange,
  onValueChange,
  disabled,
  required,
  autoWidth,
  error,
  title,
  ariaLabel,
  ariaInvalid,
  ariaDescribedBy,
  popoverTitle,
  children,
}: PopoverSelectProps) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const popoverId = `${id}-popover`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const { entries, options } = useMemo(() => parseSelectChildren(children), [children]);

  const firstValue = options[0]?.value ?? '';
  const [internalValue, setInternalValue] = useState<string>(() => {
    if (defaultValue === undefined) return firstValue;
    return Array.isArray(defaultValue) ? String(defaultValue[0] ?? '') : String(defaultValue);
  });

  const currentValue =
    controlledValue !== undefined
      ? Array.isArray(controlledValue)
        ? String(controlledValue[0] ?? '')
        : String(controlledValue)
      : internalValue;

  const activeOption = options.find((opt) => opt.value === currentValue) ?? options[0];

  usePopoverPosition(triggerRef, popoverRef, 'trigger');

  function handleSelect(nextValue: string) {
    if (controlledValue === undefined) {
      setInternalValue(nextValue);
    }
    if (onValueChange) {
      onValueChange(nextValue);
    }
    if (onChange) {
      const target = { value: nextValue, name: name ?? '', id } as unknown as HTMLSelectElement;
      const syntheticEvent = {
        target,
        currentTarget: target,
      } as ChangeEvent<HTMLSelectElement>;
      onChange(syntheticEvent);
    }
    hidePopoverSafe(popoverRef.current);
    triggerRef.current?.focus();
  }

  return (
    <>
      {name ? <input type="hidden" name={name} value={currentValue} /> : null}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        popoverTarget={popoverId}
        disabled={disabled}
        title={title}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-required={required ? true : undefined}
        {...stylex.props(
          componentStyles.input,
          componentStyles.popoverTrigger,
          autoWidth && componentStyles.popoverTriggerAuto,
          error && componentStyles.inputError,
        )}
      >
        <span {...stylex.props(componentStyles.popoverTriggerLabel)}>
          {activeOption?.label ?? 'Pilih…'}
        </span>
        <span {...stylex.props(componentStyles.popoverTriggerChevron)} aria-hidden="true">
          <ChevronDown size={16} />
        </span>
      </button>

      <div
        ref={popoverRef}
        id={popoverId}
        popover="auto"
        role="listbox"
        aria-label={popoverTitle ?? ariaLabel ?? 'Daftar pilihan'}
        {...stylex.props(componentStyles.popoverSurface)}
      >
        <div {...stylex.props(componentStyles.popoverHandle)} aria-hidden="true" />
        {popoverTitle ? (
          <p {...stylex.props(componentStyles.popoverTitle)}>{popoverTitle}</p>
        ) : null}
        {entries.map((entry, entryIndex) => {
          if (entry.kind === 'group') {
            return (
              <div key={`group-${entry.label}-${entryIndex}`} role="group" aria-label={entry.label}>
                <p {...stylex.props(componentStyles.popoverGroupLabel)}>{entry.label}</p>
                {entry.options.map((opt) => {
                  const selected = opt.value === currentValue;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      disabled={opt.disabled}
                      onClick={() => handleSelect(opt.value)}
                      {...stylex.props(
                        componentStyles.popoverOption,
                        selected && componentStyles.popoverOptionSelected,
                      )}
                    >
                      <span>{opt.label}</span>
                      {selected ? (
                        <span {...stylex.props(componentStyles.popoverOptionCheck)} aria-hidden="true">
                          <Check size={16} />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            );
          }

          const opt = entry.option;
          const selected = opt.value === currentValue;
          return (
            <button
              key={opt.value}
              type="button"
              role="option"
              aria-selected={selected}
              disabled={opt.disabled}
              onClick={() => handleSelect(opt.value)}
              {...stylex.props(
                componentStyles.popoverOption,
                selected && componentStyles.popoverOptionSelected,
              )}
            >
              <span>{opt.label}</span>
              {selected ? (
                <span {...stylex.props(componentStyles.popoverOptionCheck)} aria-hidden="true">
                  <Check size={16} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </>
  );
}

export interface ColorPickerPopoverProps {
  id: string;
  value: string;
  onChange: (hex: string) => void;
  disabled?: boolean;
  error?: boolean;
  ariaLabel: string;
  ariaDescribedBy?: string;
  popoverTitle?: string;
}

/**
 * Tombol warna dan panel popover berisi palet warna undangan siap pilih,
 * input kode hex, dan pemilih warna bebas bawaan browser.
 */
export function ColorPickerControl({
  id,
  value,
  onChange,
  disabled,
  error,
  ariaLabel,
  ariaDescribedBy,
  popoverTitle,
}: ColorPickerPopoverProps) {
  const popoverId = `${id}-popover`;
  const hexInputId = `${id}-hex`;
  const nativeInputId = `${id}-native`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const normalizedValue = normalizeHex(value) ?? '#292019';
  const [hexDraft, setHexDraft] = useState(normalizedValue);

  useEffect(() => {
    setHexDraft(normalizedValue);
  }, [normalizedValue]);

  usePopoverPosition(triggerRef, popoverRef, 276);

  const swatchStyle: CSSProperties = { backgroundColor: normalizedValue };

  function handlePresetClick(hex: string) {
    setHexDraft(hex);
    onChange(hex);
  }

  function handleHexInput(raw: string) {
    setHexDraft(raw);
    const parsed = normalizeHex(raw);
    if (parsed) {
      onChange(parsed);
    }
  }

  function handleHexBlur() {
    const parsed = normalizeHex(hexDraft);
    if (parsed) {
      setHexDraft(parsed);
      if (parsed !== normalizedValue) {
        onChange(parsed);
      }
    } else {
      setHexDraft(normalizedValue);
    }
  }

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        popoverTarget={popoverId}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={`${ariaLabel}: ${normalizedValue}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={ariaDescribedBy}
        {...stylex.props(
          componentStyles.input,
          componentStyles.popoverTrigger,
          error && componentStyles.inputError,
        )}
      >
        <span {...stylex.props(componentStyles.popoverTriggerValueRow)}>
          <span
            style={swatchStyle}
            aria-hidden="true"
            {...stylex.props(componentStyles.colorSwatch)}
          />
          <span {...stylex.props(componentStyles.colorHexText)}>{normalizedValue}</span>
        </span>
        <span {...stylex.props(componentStyles.popoverTriggerChevron)} aria-hidden="true">
          <ChevronDown size={16} />
        </span>
      </button>

      <div
        ref={popoverRef}
        id={popoverId}
        popover="auto"
        role="dialog"
        aria-label={popoverTitle ?? ariaLabel}
        {...stylex.props(componentStyles.popoverSurface, componentStyles.colorPopoverSurface)}
      >
        <div {...stylex.props(componentStyles.popoverHandle)} aria-hidden="true" />
        <p {...stylex.props(componentStyles.popoverTitle)}>{popoverTitle ?? ariaLabel}</p>

        <p {...stylex.props(componentStyles.colorSectionLabel)}>Palet undangan</p>
        <div {...stylex.props(componentStyles.colorPresetGrid)} role="group" aria-label="Palet warna undangan">
          {INVITATION_COLOR_PRESETS.map((preset) => {
            const active = normalizedValue === preset.hex;
            const checkColor = isLightHex(preset.hex) ? '#292019' : '#FFFFFF';
            const presetStyle: CSSProperties = { backgroundColor: preset.hex, color: checkColor };
            return (
              <button
                key={preset.hex}
                type="button"
                title={`${preset.name} (${preset.hex})`}
                aria-label={`${preset.name} ${preset.hex}`}
                aria-pressed={active}
                style={presetStyle}
                onClick={() => handlePresetClick(preset.hex)}
                {...stylex.props(
                  componentStyles.colorPresetButton,
                  active && componentStyles.colorPresetActive,
                )}
              >
                {active ? <Check size={16} strokeWidth={2.5} aria-hidden="true" /> : null}
              </button>
            );
          })}
        </div>

        <p {...stylex.props(componentStyles.colorSectionLabel)}>Warna bebas</p>
        <div {...stylex.props(componentStyles.colorCustomRow)}>
          <input
            id={nativeInputId}
            type="color"
            aria-label={`Pilih warna bebas untuk ${ariaLabel}`}
            title="Pilih warna bebas"
            value={normalizedValue}
            onChange={(event) => {
              const next = normalizeHex(event.target.value) ?? event.target.value.toUpperCase();
              setHexDraft(next);
              onChange(next);
            }}
            {...stylex.props(componentStyles.colorNativeInput)}
          />
          <input
            id={hexInputId}
            type="text"
            inputMode="text"
            maxLength={7}
            spellCheck={false}
            placeholder="#7C4A2D"
            aria-label={`Kode warna hex untuk ${ariaLabel}`}
            value={hexDraft}
            onChange={(event) => handleHexInput(event.target.value)}
            onBlur={handleHexBlur}
            {...stylex.props(componentStyles.input, componentStyles.colorHexInput)}
          />
        </div>

        <div {...stylex.props(componentStyles.popoverFooter)}>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              hidePopoverSafe(popoverRef.current);
              triggerRef.current?.focus();
            }}
          >
            Selesai
          </Button>
        </div>
      </div>
    </>
  );
}
