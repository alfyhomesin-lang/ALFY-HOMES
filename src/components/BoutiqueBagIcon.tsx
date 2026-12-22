import { useId } from 'react';

interface BoutiqueBagIconProps {
  className?: string;
  strokeWidth?: number;
}

/**
 * 3D boutique paper shopping bag icon matching the user's reference:
 * tapered outlined front face, solid right side gusset with transparent
 * inverted-Y crease fold, and curved double handles anchored at front eyelets.
 */
export function BoutiqueBagIcon({
  className = 'w-6 h-6',
}: BoutiqueBagIconProps) {
  const uid = useId().replace(/:/g, '');
  const gussetMaskId = `bag-gusset-${uid}`;
  const frontTopMaskId = `bag-top-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        {/* Cut out the crisp inverted-Y fold line inside the solid side gusset */}
        <mask id={gussetMaskId}>
          <rect width="64" height="64" fill="white" />
          <path
            d="M46.5 23.5 L49.6 49.4 M49.6 49.4 L43.4 53.5 M49.6 49.4 L55.4 51.8"
            stroke="black"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>

        {/* Clean gap where front handle crosses the top rim & back handle */}
        <mask id={frontTopMaskId}>
          <rect width="64" height="64" fill="white" />
          <path
            d="M19.5 25.5 C19.5 10.5, 34.5 10.5, 34.5 25.5"
            stroke="black"
            strokeWidth="6.2"
            strokeLinecap="round"
          />
        </mask>
      </defs>

      {/* Back curved handle */}
      <path
        d="M31.5 21.5 C31.5 10.5, 45.5 10.5, 45.5 21.5"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        mask={`url(#${frontTopMaskId})`}
      />

      {/* Solid right 3D side gusset with inverted-Y fold */}
      <path
        d="M39.5 19.8 L48.2 19.8 C50.5 19.8, 51.9 21.1, 52.2 23.4 L56.0 49.8 C56.3 51.9, 55.2 53.5, 53.2 54.3 L43.2 57.6 C41.9 58.0, 40.9 57.8, 40.2 57.2 L39.5 19.8 Z"
        fill="currentColor"
        mask={`url(#${gussetMaskId})`}
      />

      {/* Outlined tapered front face */}
      <path
        d="M15.4 20.6 L39.2 20.6 C40.5 20.6, 41.4 21.5, 41.5 22.8 L42.9 55.1 C43.0 56.6, 41.9 57.6, 40.4 57.4 L11.4 53.9 C9.8 53.7, 8.7 52.3, 8.9 50.7 L12.5 23.1 C12.7 21.6, 13.9 20.6, 15.4 20.6 Z"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinejoin="round"
        mask={`url(#${frontTopMaskId})`}
      />

      {/* Front curved handle */}
      <path
        d="M19.5 25.5 C19.5 10.5, 34.5 10.5, 34.5 25.5"
        stroke="currentColor"
        strokeWidth="3.3"
        strokeLinecap="round"
      />

      {/* Front handle eyelet dots */}
      <circle cx="19.5" cy="26.4" r="2.75" fill="currentColor" />
      <circle cx="34.5" cy="26.4" r="2.75" fill="currentColor" />
    </svg>
  );
}
