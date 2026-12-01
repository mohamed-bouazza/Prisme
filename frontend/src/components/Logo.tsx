/**
 * Logo « Prisme » : un rayon de lumière (l'image) traverse un prisme et ressort
 * décomposé en barres d'histogramme (ses descripteurs couleur et texture).
 */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" rx="9" fill="#4338CA" />
      {/* rayon entrant : l'image */}
      <path d="M2.5 22 L9.6 19.6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      {/* le prisme */}
      <path d="M13 9 L20.5 27 L5.5 27 Z" fill="#fff" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      {/* sortie : histogramme des descripteurs */}
      <rect x="22.5" y="18" width="3.2" height="9" rx="1" fill="#A5B4FC" />
      <rect x="26.6" y="11" width="3.2" height="16" rx="1" fill="#F59E0B" />
      <rect x="30.7" y="15" width="3.2" height="12" rx="1" fill="#FDE68A" />
    </svg>
  );
}
