import React, { useRef, useState, useCallback, useMemo } from 'react';

interface TiltCard3DProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  scale?: number;
  glare?: boolean;
}

export const TiltCard3D: React.FC<TiltCard3DProps> = ({
  children,
  className = '',
  maxTilt = 8.5,
  scale = 1.015,
  glare = true,
  style,
  ...rest
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState({ rx: 0, ry: 0, isHovered: false });
  const [glarePos, setGlarePos] = useState({ x: 50, y: 50 });

  const isCoarse = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (isCoarse || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      const normX = px / rect.width - 0.5;
      const normY = py / rect.height - 0.5;

      const rx = -normY * maxTilt;
      const ry = normX * maxTilt;

      setTransform({ rx, ry, isHovered: true });
      if (glare) {
        setGlarePos({ x: px, y: py });
      }
    },
    [isCoarse, maxTilt, glare]
  );

  const handleMouseEnter = useCallback(() => {
    if (isCoarse) return;
    setTransform((prev) => ({ ...prev, isHovered: true }));
  }, [isCoarse]);

  const handleMouseLeave = useCallback(() => {
    if (isCoarse) return;
    setTransform({ rx: 0, ry: 0, isHovered: false });
  }, [isCoarse]);

  const cardTransform = useMemo(() => {
    if (isCoarse) {
      return 'none';
    }
    if (!transform.isHovered) {
      return 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
    }
    return `perspective(1000px) rotateX(${transform.rx.toFixed(2)}deg) rotateY(${transform.ry.toFixed(2)}deg) scale3d(${scale}, ${scale}, ${scale})`;
  }, [isCoarse, transform, scale]);

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative overflow-hidden ${className}`}
      style={{
        transform: cardTransform,
        transformStyle: isCoarse ? 'flat' : 'preserve-3d',
        transition: transform.isHovered
          ? 'transform 0.08s ease-out, box-shadow 0.25s ease, border-color 0.25s ease'
          : 'transform 0.5s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.4s ease, border-color 0.4s ease',
        willChange: !isCoarse && transform.isHovered ? 'transform' : 'auto',
        boxShadow: transform.isHovered
          ? '0 22px 44px -12px rgba(7, 26, 32, 0.78), 0 0 28px -6px rgba(198, 166, 107, 0.18)'
          : undefined,
        ...style,
      }}
      {...rest}
    >
      {glare && !isCoarse && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
          style={{
            opacity: transform.isHovered ? 1 : 0,
            background: `radial-gradient(circle 320px at ${glarePos.x}px ${glarePos.y}px, rgba(237, 234, 226, 0.12) 0%, rgba(198, 166, 107, 0.06) 45%, transparent 75%)`,
            mixBlendMode: 'overlay',
            borderRadius: 'inherit',
          }}
        />
      )}

      {children}
    </div>
  );
};
