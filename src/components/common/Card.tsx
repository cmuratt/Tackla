import type { FC, ReactNode } from 'react';


interface CardProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  as?: 'div' | 'article' | 'section';
}

export const Card: FC<CardProps> = ({
  children,
  className = '',
  onClick,
  as: Tag = 'div',
}) => {
  return (
    <Tag
      className={`rounded-lg border border-line bg-panel p-5 ${
        onClick ? 'cursor-pointer hover:border-line-strong' : ''
      } ${className}`}
      onClick={onClick}
    >
      {children}
    </Tag>
  );
};
