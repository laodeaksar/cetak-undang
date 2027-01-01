import * as stylex from '@stylexjs/stylex';
import { useId, useRef, useState } from 'react';
import type {
  InputHTMLAttributes,
  Ref,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { componentStyles } from '@/styles/components';
import { Button } from './Button';
import { ColorPickerControl, PopoverSelect } from './PopoverControls';

export interface FieldShellProps {
  compact?: boolean;
  label: ReactNode;
  error?: string;
  helperText?: ReactNode;
  required?: boolean;
  id: string;
  errorId: string;
  helperId: string;
  children: ReactNode;
}

export function FieldShell({ label, error, helperText, required, id, errorId, helperId, compact, children }: FieldShellProps) {
  return (
    <div {...stylex.props(componentStyles.field, compact && componentStyles.fieldCompact)}>
      <label {...stylex.props(componentStyles.fieldLabel)} htmlFor={id}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {children}
      {helperText ? (
        <p id={helperId} {...stylex.props(componentStyles.fieldHelper)}>
          {helperText}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" {...stylex.props(componentStyles.fieldError)}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function useFieldIds(idProp?: string, error?: string, helperText?: ReactNode) {
  const autoId = useId();
  const id = idProp ?? autoId;
  const errorId = `${id}-error`;
  const helperId = `${id}-helper`;
  const describedBy = [error ? errorId : null, helperText ? helperId : null]
    .filter(Boolean)
    .join(' ') || undefined;
  return { id, errorId, helperId, describedBy };
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: ReactNode;
  error?: string;
  helperText?: ReactNode;
  id?: string;
  /** Tanpa margin bawah, untuk field di dalam grid/baris. */
  compact?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function TextField({ label, error, helperText, id: idProp, required, compact, ref, ...rest }: TextFieldProps) {
  const { id, errorId, helperId, describedBy } = useFieldIds(idProp, error, helperText);
  return (
    <FieldShell label={label} error={error} helperText={helperText} required={required} compact={compact} id={id} errorId={errorId} helperId={helperId}>
      <input
        ref={ref}
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...stylex.props(componentStyles.input, error ? componentStyles.inputError : null)}
        {...rest}
      />
    </FieldShell>
  );
}

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: ReactNode;
  error?: string;
  helperText?: ReactNode;
  id?: string;
  compact?: boolean;
}

export function SelectField({
  label,
  error,
  helperText,
  id: idProp,
  required,
  compact,
  children,
  value,
  defaultValue,
  onChange,
  disabled,
  name,
  title,
  'aria-label': ariaLabel,
}: SelectFieldProps) {
  const { id, errorId, helperId, describedBy } = useFieldIds(idProp, error, helperText);
  const labelText = typeof label === 'string' ? label : undefined;
  return (
    <FieldShell label={label} error={error} helperText={helperText} required={required} compact={compact} id={id} errorId={errorId} helperId={helperId}>
      <PopoverSelect
        id={id}
        name={name}
        value={value}
        defaultValue={defaultValue}
        onChange={onChange}
        disabled={disabled}
        required={required}
        error={Boolean(error)}
        title={title}
        ariaLabel={ariaLabel ?? labelText}
        ariaInvalid={error ? true : undefined}
        ariaDescribedBy={describedBy}
        popoverTitle={labelText}
      >
        {children}
      </PopoverSelect>
    </FieldShell>
  );
}

export interface ColorPickerFieldProps {
  label: ReactNode;
  value: string;
  onChange: (hex: string) => void;
  error?: string;
  helperText?: ReactNode;
  id?: string;
  required?: boolean;
  compact?: boolean;
  disabled?: boolean;
}

export function ColorPickerField({
  label,
  value,
  onChange,
  error,
  helperText,
  id: idProp,
  required,
  compact,
  disabled,
}: ColorPickerFieldProps) {
  const { id, errorId, helperId, describedBy } = useFieldIds(idProp, error, helperText);
  const labelText = typeof label === 'string' ? label : 'Pilih warna';
  return (
    <FieldShell label={label} error={error} helperText={helperText} required={required} compact={compact} id={id} errorId={errorId} helperId={helperId}>
      <ColorPickerControl
        id={id}
        value={value}
        onChange={onChange}
        disabled={disabled}
        error={Boolean(error)}
        ariaLabel={labelText}
        ariaDescribedBy={describedBy}
        popoverTitle={labelText}
      />
    </FieldShell>
  );
}

export interface TextAreaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> {
  label: ReactNode;
  error?: string;
  helperText?: ReactNode;
  id?: string;
  compact?: boolean;
}

export function TextAreaField({ label, error, helperText, id: idProp, required, compact, ...rest }: TextAreaFieldProps) {
  const { id, errorId, helperId, describedBy } = useFieldIds(idProp, error, helperText);
  return (
    <FieldShell label={label} error={error} helperText={helperText} required={required} compact={compact} id={id} errorId={errorId} helperId={helperId}>
      <textarea
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...stylex.props(componentStyles.input, error ? componentStyles.inputError : null)}
        {...rest}
      />
    </FieldShell>
  );
}

export interface UploadFieldProps {
  /** Label field, mis. "Foto galeri". */
  label: ReactNode;
  /** Teks tombol, mis. "Pilih Foto". */
  buttonLabel: string;
  accept?: string;
  multiple?: boolean;
  disabled?: boolean;
  helperText?: ReactNode;
  /** Nama berkas terpilih dari luar; bila kosong dipakai nama pilihan terakhir. */
  fileName?: string;
  onFiles: (files: FileList | null) => void;
}

/**
 * Tombol unggah berbahasa Indonesia setinggi 44px, menggantikan input
 * file bawaan browser ("Choose Files / No file chosen", audit unslop A).
 */
export function UploadField({
  label,
  buttonLabel,
  accept,
  multiple,
  disabled,
  helperText,
  fileName,
  onFiles,
}: UploadFieldProps) {
  const { id, errorId, helperId } = useFieldIds(undefined, undefined, helperText);
  const [pickedName, setPickedName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const shownName = fileName ?? pickedName;
  return (
    <FieldShell label={label} helperText={helperText} id={id} errorId={errorId} helperId={helperId}>
      <div {...stylex.props(componentStyles.uploadRow)}>
        <Button disabled={disabled} onClick={() => inputRef.current?.click()}>
          {buttonLabel}
        </Button>
        {shownName ? <span {...stylex.props(componentStyles.uploadName)}>{shownName}</span> : null}
      </div>
      <input
        ref={inputRef}
        id={id}
        type="file"
        tabIndex={-1}
        aria-hidden="true"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        aria-label={typeof label === 'string' ? label : buttonLabel}
        {...stylex.props(componentStyles.hiddenFileInput)}
        onChange={(event) => {
          const files = event.target.files;
          setPickedName(
            files && files.length > 0
              ? files.length === 1
                ? files[0]!.name
                : `${files.length} berkas dipilih`
              : '',
          );
          onFiles(files);
          event.target.value = '';
        }}
      />
    </FieldShell>
  );
}

export interface CheckboxFieldProps {
  label: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

/** Baris centang: kotak 20px, area sentuh baris minimal 44px. */
export function CheckboxField({ label, checked, disabled, onChange }: CheckboxFieldProps) {
  return (
    <label {...stylex.props(componentStyles.checkRow)}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        {...stylex.props(componentStyles.checkbox)}
      />
      <span>{label}</span>
    </label>
  );
}
