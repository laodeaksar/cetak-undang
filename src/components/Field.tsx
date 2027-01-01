import * as stylex from '@stylexjs/stylex';
import { useId } from 'react';
import type {
  InputHTMLAttributes,
  Ref,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { componentStyles } from '@/styles/components';

interface FieldShellProps {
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

function FieldShell({ label, error, helperText, required, id, errorId, helperId, compact, children }: FieldShellProps) {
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

function useFieldIds(idProp?: string, error?: string, helperText?: ReactNode) {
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

export function SelectField({ label, error, helperText, id: idProp, required, compact, children, ...rest }: SelectFieldProps) {
  const { id, errorId, helperId, describedBy } = useFieldIds(idProp, error, helperText);
  return (
    <FieldShell label={label} error={error} helperText={helperText} required={required} compact={compact} id={id} errorId={errorId} helperId={helperId}>
      <select
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...stylex.props(componentStyles.input, error ? componentStyles.inputError : null)}
        {...rest}
      >
        {children}
      </select>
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
