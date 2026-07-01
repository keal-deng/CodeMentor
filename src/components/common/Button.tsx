import { type ButtonHTMLAttributes, type ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

/** 变体对应样式 */
const variantStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-ctp-blue text-ctp-crust hover:bg-ctp-sapphire disabled:bg-ctp-surface1 disabled:text-ctp-overlay0',
  secondary:
    'bg-ctp-surface1 text-ctp-text hover:bg-ctp-surface2 disabled:bg-ctp-surface0 disabled:text-ctp-overlay0',
  danger:
    'bg-ctp-red text-ctp-crust hover:bg-ctp-maroon disabled:bg-ctp-surface1 disabled:text-ctp-overlay0',
  ghost:
    'bg-transparent text-ctp-subtext1 hover:bg-ctp-surface0 hover:text-ctp-text disabled:text-ctp-overlay0',
};

/** 尺寸对应样式 */
const sizeStyles: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-md',
  md: 'px-4 py-2 text-sm rounded-lg',
  lg: 'px-6 py-3 text-base rounded-lg',
};

/** 通用按钮组件 */
export default function Button({
  variant = 'primary',
  size = 'md',
  children,
  className = '',
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ctp-blue/50 ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      disabled={disabled}
      {...rest}
    >
      {children}
    </button>
  );
}
