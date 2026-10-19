import type { FC, ButtonHTMLAttributes, ReactNode } from 'react';


interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'accent' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
  isLoading?: boolean;
  fullWidth?: boolean;
}

const sizeClasses = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-6 py-3 text-base',
};

export const Button: FC<ButtonProps> = ({
  variant = 'accent',
  size = 'md',
  icon,
  iconPosition = 'left',
  isLoading = false,
  fullWidth = false,
  children,
  className = '',
  disabled,
  ...rest
}) => {
  const baseClass =
    variant === 'accent'
      ? 'btn-accent'
      : variant === 'danger'
      ? 'btn-ghost border-rose-800/50 text-rose-400 hover:border-rose-500 hover:text-rose-300'
      : 'btn-ghost';

  return (
    <button
      className={`${baseClass} ${sizeClasses[size]} ${
        fullWidth ? 'w-full justify-center' : ''
      } ${disabled || isLoading ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
      disabled={disabled || isLoading}
      {...rest}
    >
      {isLoading ? (
        <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        iconPosition === 'left' && icon
      )}
      {children}
      {!isLoading && iconPosition === 'right' && icon}
    </button>
  );
};
