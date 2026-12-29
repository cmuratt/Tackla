import type { FC } from 'react';
import { t } from '../../../i18n';
import { fontFamily } from './fonts';
import { PAGE } from './layout';
import type { Layout, Template } from './types';

interface PreviewProps {
  layout: Layout;
  template: Template;
  photo: string;
}

export const Preview: FC<PreviewProps> = ({ layout, template, photo }) => (
  <div className="flex flex-col gap-4">
    {Array.from({ length: layout.pages }, (_, page) => (
      <svg
        key={page}
        role="img"
        aria-label={t('Sayfa {0}', page + 1)}
        viewBox={`0 0 ${PAGE.width} ${PAGE.height}`}
        className="block w-full border border-line bg-white"
        style={{ fontFamily: fontFamily(template), fontKerning: 'none' }}
      >
        <defs>
          <clipPath id="cv-photo" clipPathUnits="objectBoundingBox">
            <circle cx={0.5} cy={0.5} r={0.5} />
          </clipPath>
        </defs>
        {layout.marks
          .filter((mark) => mark.page === page)
          .map((mark, index) => {
            if (mark.kind === 'text') {
              return (
                <text key={index} x={mark.x} y={mark.y} fontSize={mark.size} fontWeight={mark.weight} fill={mark.color}>
                  {mark.text}
                </text>
              );
            }
            if (mark.kind === 'rect') {
              return <rect key={index} x={mark.x} y={mark.y} width={mark.width} height={mark.height} fill={mark.color} />;
            }
            if (mark.kind === 'photo') {
              return (
                <image
                  key={index}
                  href={photo}
                  x={mark.x}
                  y={mark.y}
                  width={mark.size}
                  height={mark.size}
                  clipPath="url(#cv-photo)"
                />
              );
            }
            return null;
          })}
      </svg>
    ))}
  </div>
);
