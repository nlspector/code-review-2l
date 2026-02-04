import { useState } from 'react';

interface OverlapBadgeProps {
  sections: string[];
  currentSection: string;
}

export function OverlapBadge({ sections, currentSection }: OverlapBadgeProps) {
  const [showTooltip, setShowTooltip] = useState(false);

  // Filter out the current section
  const otherSections = sections.filter(s => s !== currentSection);

  if (otherSections.length === 0) {
    return null;
  }

  return (
    <div className="relative inline-block">
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 text-xs rounded-full bg-yellow-100 text-yellow-800 border border-yellow-300 cursor-help"
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
      >
        <WarningIcon />
        +{otherSections.length} section{otherSections.length !== 1 ? 's' : ''}
      </span>

      {showTooltip && (
        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-2 bg-gray-900 text-white text-xs rounded shadow-lg whitespace-nowrap z-10">
          <div className="font-semibold mb-1">Also modified by:</div>
          <ul className="space-y-0.5">
            {otherSections.map(section => (
              <li key={section}>Section {section}</li>
            ))}
          </ul>
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900" />
        </div>
      )}
    </div>
  );
}

function WarningIcon() {
  return (
    <svg
      className="w-3 h-3"
      fill="currentColor"
      viewBox="0 0 20 20"
    >
      <path
        fillRule="evenodd"
        d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
        clipRule="evenodd"
      />
    </svg>
  );
}

/**
 * Indicator shown in the plan tree for sections with overlaps
 */
export function OverlapIndicator({ count }: { count: number }) {
  return (
    <span
      className="inline-flex items-center justify-center w-4 h-4 text-xs bg-yellow-200 text-yellow-800 rounded-full"
      title={`${count} overlapping region${count !== 1 ? 's' : ''}`}
    >
      !
    </span>
  );
}
