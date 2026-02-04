import { useState } from 'react';
import { PlanSection } from '../lib/planParser';
import { TrackedEdit, getSectionStats } from '../lib/lineTracker';

interface PlanTreeProps {
  sections: PlanSection[];
  selectedSection: string | null;
  onSelectSection: (sectionId: string) => void;
  editsBySection: Map<string, TrackedEdit[]>;
}

export function PlanTree({
  sections,
  selectedSection,
  onSelectSection,
  editsBySection,
}: PlanTreeProps) {
  return (
    <div className="overflow-y-auto h-full">
      <div className="p-2">
        {sections.map(section => (
          <PlanTreeNode
            key={section.id}
            section={section}
            selectedSection={selectedSection}
            onSelectSection={onSelectSection}
            editsBySection={editsBySection}
            depth={0}
          />
        ))}
      </div>
    </div>
  );
}

interface PlanTreeNodeProps {
  section: PlanSection;
  selectedSection: string | null;
  onSelectSection: (sectionId: string) => void;
  editsBySection: Map<string, TrackedEdit[]>;
  depth: number;
}

function PlanTreeNode({
  section,
  selectedSection,
  onSelectSection,
  editsBySection,
  depth,
}: PlanTreeNodeProps) {
  const [expanded, setExpanded] = useState(true);
  const hasChildren = section.children.length > 0;
  const isSelected = selectedSection === section.id;
  const stats = getSectionStats(section.id, editsBySection);

  return (
    <div className="select-none">
      <div
        className={`
          flex items-center gap-2 px-2 py-1 rounded cursor-pointer
          hover:bg-gray-100
          ${isSelected ? 'bg-blue-100 hover:bg-blue-100' : ''}
        `}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={() => onSelectSection(section.id)}
      >
        {/* Expand/collapse button */}
        {hasChildren ? (
          <button
            className="w-4 h-4 flex items-center justify-center text-gray-500 hover:text-gray-700"
            onClick={e => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
          >
            {expanded ? '▼' : '▶'}
          </button>
        ) : (
          <span className="w-4" />
        )}

        {/* Section number */}
        <span className="text-gray-500 font-mono text-sm">{section.id}</span>

        {/* Section title */}
        <span className="flex-1 truncate">{section.title}</span>

        {/* Edit count badge */}
        {stats.editCount > 0 && (
          <span
            className={`
              px-2 py-0.5 text-xs rounded-full
              ${stats.hasOverlaps ? 'bg-yellow-200 text-yellow-800' : 'bg-gray-200 text-gray-700'}
            `}
            title={`${stats.editCount} edit${stats.editCount !== 1 ? 's' : ''}, ${stats.filesModified} file${stats.filesModified !== 1 ? 's' : ''}${stats.hasOverlaps ? ' (has overlaps)' : ''}`}
          >
            {stats.editCount}
            {stats.hasOverlaps && ' ⚠'}
          </span>
        )}
      </div>

      {/* Children */}
      {hasChildren && expanded && (
        <div>
          {section.children.map(child => (
            <PlanTreeNode
              key={child.id}
              section={child}
              selectedSection={selectedSection}
              onSelectSection={onSelectSection}
              editsBySection={editsBySection}
              depth={depth + 1}
            />
          ))}
        </div>
      )}
    </div>
  );
}
