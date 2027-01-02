import React from 'react';

interface LineProps {
  /** vertical centre of the line's text box, in design px */
  cy: number;
  /** font size, in design px */
  size: number;
  color: string;
  weight?: number;
  opacity?: number;
  dy?: number;
  letterSpacing?: number;
  children: React.ReactNode;
}

/** One horizontally centred line of text (no wrapping). */
export const Line: React.FC<LineProps> = ({
  cy,
  size,
  color,
  weight = 400,
  opacity = 1,
  dy = 0,
  letterSpacing,
  children,
}) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      right: 0,
      top: cy - size + dy,
      height: size * 2,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: size,
      lineHeight: 1,
      fontWeight: weight,
      color,
      whiteSpace: 'nowrap',
      letterSpacing,
      opacity,
    }}
  >
    {children}
  </div>
);
