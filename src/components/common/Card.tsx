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
      className={`glass-card rounded-xl p-5 ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
      onClick={onClick}
    >
      {children}
    </Tag>
  );
};
