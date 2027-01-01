import * as stylex from '@stylexjs/stylex';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatTanggalIndonesia } from '@/domain/eventData';
import { componentStyles } from '@/styles/components';
import { Button } from './Button';
import { hidePopoverSafe, usePopoverPosition } from './PopoverControls';

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const WEEKDAY_NAMES_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'] as const;

export const TIME_HOURS = Array.from({ length: 24 }, (_, idx) => String(idx).padStart(2, '0'));
export const TIME_MINUTES_15 = ['00', '15', '30', '45'] as const;

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

export function formatIsoDateLocal(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseIsoDate(raw: string): { year: number; month: number; day: number } | null {
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function buildCalendarCells(year: number, month: number): (number | null)[] {
  const firstDay = new Date(year, month, 1);
  // Ubah indeks hari JS (0=Min..6=Sab) menjadi Senin-awal (0=Sen..6=Min).
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < startOffset; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
  return cells;
}

export interface DatePickerControlProps {
  id: string;
  value: string;
  onChange: (isoDate: string) => void;
  disabled?: boolean;
  error?: boolean;
  placeholder?: string;
  ariaLabel: string;
  ariaDescribedBy?: string;
}

/**
 * Kontrol pemilih tanggal kustom berbasis HTML Popover API dengan kalender
 * berbahasa Indonesia (format nilai YYYY-MM-DD).
 */
export function DatePickerControl({
  id,
  value,
  onChange,
  disabled,
  error,
  placeholder = 'Pilih tanggal',
  ariaLabel,
  ariaDescribedBy,
}: DatePickerControlProps) {
  const popoverId = `${id}-popover`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const parsedValue = parseIsoDate(value);
  const todayIso = useMemo(() => formatIsoDateLocal(new Date()), []);
  const initialDate = parsedValue ?? parseIsoDate(todayIso) ?? { year: 2027, month: 0, day: 1 };

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);

  useEffect(() => {
    if (parsedValue) {
      setViewYear(parsedValue.year);
      setViewMonth(parsedValue.month);
    }
  }, [value, parsedValue?.year, parsedValue?.month]);

  usePopoverPosition(triggerRef, popoverRef, 296, 440);

  const cells = useMemo(() => buildCalendarCells(viewYear, viewMonth), [viewYear, viewMonth]);
  const displayLabel = value ? formatTanggalIndonesia(value) || value : placeholder;

  function stepMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  function handleSelectDay(day: number) {
    const nextIso = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
    onChange(nextIso);
    hidePopoverSafe(popoverRef.current);
    triggerRef.current?.focus();
  }

  function handleToday() {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onChange(formatIsoDateLocal(now));
    hidePopoverSafe(popoverRef.current);
    triggerRef.current?.focus();
  }

  function handleClear() {
    onChange('');
    hidePopoverSafe(popoverRef.current);
    triggerRef.current?.focus();
  }

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        popoverTarget={popoverId}
        disabled={disabled}
        title={value ? displayLabel : undefined}
        aria-haspopup="dialog"
        aria-label={`${ariaLabel}: ${displayLabel}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={ariaDescribedBy}
        {...stylex.props(
          componentStyles.input,
          componentStyles.popoverTrigger,
          error && componentStyles.inputError,
        )}
      >
        <span {...stylex.props(componentStyles.popoverTriggerValueRow)}>
          <span {...stylex.props(componentStyles.popoverTriggerLeadingIcon)} aria-hidden="true">
            <Calendar size={16} />
          </span>
          <span
            {...stylex.props(
              componentStyles.popoverTriggerLabel,
              !value && componentStyles.popoverTriggerPlaceholder,
            )}
          >
            {displayLabel}
          </span>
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
        aria-label={`Kalender ${ariaLabel}`}
        {...stylex.props(componentStyles.popoverSurface, componentStyles.datePopoverSurface)}
      >
        <div {...stylex.props(componentStyles.dateHeader)}>
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => stepMonth(-1)}
            {...stylex.props(componentStyles.dateNavButton)}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <p {...stylex.props(componentStyles.dateMonthTitle)}>
            {MONTH_NAMES_ID[viewMonth]} {viewYear}
          </p>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() => stepMonth(1)}
            {...stylex.props(componentStyles.dateNavButton)}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>

        <div {...stylex.props(componentStyles.dateWeekdays)} aria-hidden="true">
          {WEEKDAY_NAMES_ID.map((name) => (
            <span key={name} {...stylex.props(componentStyles.dateWeekday)}>
              {name}
            </span>
          ))}
        </div>

        <div {...stylex.props(componentStyles.dateGrid)} role="grid" aria-label="Pilih tanggal">
          {cells.map((day, idx) => {
            if (day === null) {
              return <span key={`empty-${idx}`} {...stylex.props(componentStyles.dateCellEmpty)} />;
            }
            const cellIso = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(day)}`;
            const isSelected = value === cellIso;
            const isToday = todayIso === cellIso;
            return (
              <button
                key={cellIso}
                type="button"
                aria-label={`${day} ${MONTH_NAMES_ID[viewMonth]} ${viewYear}`}
                aria-pressed={isSelected}
                aria-current={isToday ? 'date' : undefined}
                onClick={() => handleSelectDay(day)}
                {...stylex.props(
                  componentStyles.dateDayButton,
                  isToday && !isSelected && componentStyles.dateDayToday,
                  isSelected && componentStyles.dateDaySelected,
                )}
              >
                {day}
              </button>
            );
          })}
        </div>

        <div {...stylex.props(componentStyles.pickerFooter)}>
          <Button size="xs" variant="ghost-danger" onClick={handleClear}>
            Hapus
          </Button>
          <Button size="xs" variant="ghost" onClick={handleToday}>
            Hari ini
          </Button>
        </div>
      </div>
    </>
  );
}

export interface TimePickerControlProps {
  id: string;
  value: string;
  onChange: (time: string) => void;
  disabled?: boolean;
  error?: boolean;
  placeholder?: string;
  ariaLabel: string;
  ariaDescribedBy?: string;
}

/**
 * Kontrol pemilih waktu kustom berbasis HTML Popover API dengan jam 00–23
 * dan menit kelipatan 15 (00, 15, 30, 45).
 */
export function TimePickerControl({
  id,
  value,
  onChange,
  disabled,
  error,
  placeholder = 'Pilih waktu',
  ariaLabel,
  ariaDescribedBy,
}: TimePickerControlProps) {
  const popoverId = `${id}-popover`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const match = value.match(/^(\d{2}):(\d{2})$/);
  const selectedHour = match ? match[1]! : '';
  const selectedMinute = match ? match[2]! : '';

  usePopoverPosition(triggerRef, popoverRef, 240);

  function handleHourClick(hour: string) {
    const nextMinute = selectedMinute || '00';
    onChange(`${hour}:${nextMinute}`);
  }

  function handleMinuteClick(minute: string) {
    const nextHour = selectedHour || '08';
    onChange(`${nextHour}:${minute}`);
  }

  function handleClear() {
    onChange('');
    hidePopoverSafe(popoverRef.current);
    triggerRef.current?.focus();
  }

  function handleDone() {
    hidePopoverSafe(popoverRef.current);
    triggerRef.current?.focus();
  }

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        popoverTarget={popoverId}
        disabled={disabled}
        title={value || undefined}
        aria-haspopup="dialog"
        aria-label={`${ariaLabel}: ${value || placeholder}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={ariaDescribedBy}
        {...stylex.props(
          componentStyles.input,
          componentStyles.popoverTrigger,
          error && componentStyles.inputError,
        )}
      >
        <span {...stylex.props(componentStyles.popoverTriggerValueRow)}>
          <span {...stylex.props(componentStyles.popoverTriggerLeadingIcon)} aria-hidden="true">
            <Clock size={16} />
          </span>
          <span
            {...stylex.props(
              componentStyles.popoverTriggerLabel,
              !value && componentStyles.popoverTriggerPlaceholder,
            )}
          >
            {value || placeholder}
          </span>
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
        aria-label={`Pemilih ${ariaLabel}`}
        {...stylex.props(componentStyles.popoverSurface, componentStyles.timePopoverSurface)}
      >
        <div {...stylex.props(componentStyles.timeColumns)}>
          <div {...stylex.props(componentStyles.timeColumn)}>
            <p {...stylex.props(componentStyles.timeColumnLabel)}>Jam</p>
            <div {...stylex.props(componentStyles.timeList)} role="listbox" aria-label="Pilih jam">
              {TIME_HOURS.map((hour) => {
                const selected = selectedHour === hour;
                return (
                  <button
                    key={hour}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handleHourClick(hour)}
                    {...stylex.props(
                      componentStyles.timeOption,
                      selected && componentStyles.timeOptionSelected,
                    )}
                  >
                    {hour}
                  </button>
                );
              })}
            </div>
          </div>

          <div {...stylex.props(componentStyles.timeColumn)}>
            <p {...stylex.props(componentStyles.timeColumnLabel)}>Menit</p>
            <div {...stylex.props(componentStyles.timeList)} role="listbox" aria-label="Pilih menit">
              {TIME_MINUTES_15.map((minute) => {
                const selected = selectedMinute === minute;
                return (
                  <button
                    key={minute}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handleMinuteClick(minute)}
                    {...stylex.props(
                      componentStyles.timeOption,
                      selected && componentStyles.timeOptionSelected,
                    )}
                  >
                    {minute}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div {...stylex.props(componentStyles.pickerFooter)}>
          <Button size="sm" variant="ghost" onClick={handleClear}>
            Hapus
          </Button>
          <Button size="sm" variant="secondary" onClick={handleDone}>
            Selesai
          </Button>
        </div>
      </div>
    </>
  );
}
