import type { FC } from 'react';
import { Wrench } from 'lucide-react';
import { TOOL_ICONS } from '../../config/toolIcons';

/** Araç kaydındaki ikon adını çizer; eşleme `config/toolIcons.ts`'te */
export const ToolIcon: FC<{ name: string; size: number; className?: string }> = ({ name, size, className }) => {
  const Icon = TOOL_ICONS[name] ?? Wrench;
  return <Icon size={size} strokeWidth={1.75} className={className} />;
};
