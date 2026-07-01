import { type InputHTMLAttributes, type SelectHTMLAttributes, type TextareaHTMLAttributes, forwardRef } from 'react';

// -----------------------------------------------------------
// 文本输入框
// -----------------------------------------------------------

interface InputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const InputField = forwardRef<HTMLInputElement, InputFieldProps>(
  ({ label, error, id, className = '', ...rest }, ref) => (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="text-sm text-ctp-subtext1">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={id}
        className={`rounded-lg border bg-ctp-base px-3 py-2 text-sm text-ctp-text placeholder:text-ctp-overlay0 transition-colors focus:outline-none focus:ring-2 focus:ring-ctp-blue/50 ${
          error ? 'border-ctp-red' : 'border-ctp-surface1 hover:border-ctp-surface2'
        }`}
        {...rest}
      />
      {error && <span className="text-xs text-ctp-red">{error}</span>}
    </div>
  ),
);
InputField.displayName = 'InputField';

// -----------------------------------------------------------
// 密码输入框
// -----------------------------------------------------------

interface PasswordFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(
  ({ label, error, id, className = '', ...rest }, ref) => (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="text-sm text-ctp-subtext1">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={id}
        type="password"
        className={`rounded-lg border bg-ctp-base px-3 py-2 text-sm text-ctp-text placeholder:text-ctp-overlay0 transition-colors focus:outline-none focus:ring-2 focus:ring-ctp-blue/50 ${
          error ? 'border-ctp-red' : 'border-ctp-surface1 hover:border-ctp-surface2'
        }`}
        {...rest}
      />
      {error && <span className="text-xs text-ctp-red">{error}</span>}
    </div>
  ),
);
PasswordField.displayName = 'PasswordField';

// -----------------------------------------------------------
// 文本域
// -----------------------------------------------------------

interface TextAreaFieldProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const TextAreaField = forwardRef<HTMLTextAreaElement, TextAreaFieldProps>(
  ({ label, error, id, className = '', ...rest }, ref) => (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="text-sm text-ctp-subtext1">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={id}
        className={`rounded-lg border bg-ctp-base px-3 py-2 text-sm text-ctp-text placeholder:text-ctp-overlay0 transition-colors focus:outline-none focus:ring-2 focus:ring-ctp-blue/50 ${
          error ? 'border-ctp-red' : 'border-ctp-surface1 hover:border-ctp-surface2'
        }`}
        rows={3}
        {...rest}
      />
      {error && <span className="text-xs text-ctp-red">{error}</span>}
    </div>
  ),
);
TextAreaField.displayName = 'TextAreaField';

// -----------------------------------------------------------
// 下拉选择框
// -----------------------------------------------------------

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
}

export const SelectField = forwardRef<HTMLSelectElement, SelectFieldProps>(
  ({ label, error, id, options, className = '', ...rest }, ref) => (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={id} className="text-sm text-ctp-subtext1">
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={id}
        className={`rounded-lg border bg-ctp-base px-3 py-2 text-sm text-ctp-text transition-colors focus:outline-none focus:ring-2 focus:ring-ctp-blue/50 ${
          error ? 'border-ctp-red' : 'border-ctp-surface1 hover:border-ctp-surface2'
        }`}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <span className="text-xs text-ctp-red">{error}</span>}
    </div>
  ),
);
SelectField.displayName = 'SelectField';
