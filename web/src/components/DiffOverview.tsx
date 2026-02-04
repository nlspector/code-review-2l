import { useState } from 'react';
import { TrackedEdit } from '../lib/lineTracker';
import { DiffViewer, AnnotatedDiffViewer } from './DiffViewer';

interface DiffOverviewProps {
  edits: TrackedEdit[];
  onSectionClick?: (sectionId: string) => void;
}

type ViewType = 'final' | 'individual';

export function DiffOverview({ edits, onSectionClick }: DiffOverviewProps) {
  const [expandedFiles, setExpandedFiles] = useState<Set<string>>(new Set());
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [viewType, setViewType] = useState<ViewType>('final');

  // Group edits by file
  const editsByFile = new Map<string, TrackedEdit[]>();
  for (const edit of edits) {
    const fileEdits = editsByFile.get(edit.filePath) || [];
    fileEdits.push(edit);
    editsByFile.set(edit.filePath, fileEdits);
  }

  // Sort edits within each file by timestamp
  for (const fileEdits of editsByFile.values()) {
    fileEdits.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }

  // Sort files by first edit timestamp
  const sortedFiles = Array.from(editsByFile.entries()).sort((a, b) => {
    const aFirst = a[1][0]?.timestamp || '';
    const bFirst = b[1][0]?.timestamp || '';
    return aFirst.localeCompare(bFirst);
  });

  // Get unique sections for filter
  const allSections = Array.from(new Set(edits.map(e => e.section))).sort((a, b) => {
    const partsA = a.split('.').map(Number);
    const partsB = b.split('.').map(Number);
    for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
      if ((partsA[i] || 0) !== (partsB[i] || 0)) {
        return (partsA[i] || 0) - (partsB[i] || 0);
      }
    }
    return 0;
  });

  const toggleFile = (filePath: string) => {
    const next = new Set(expandedFiles);
    if (next.has(filePath)) {
      next.delete(filePath);
    } else {
      next.add(filePath);
    }
    setExpandedFiles(next);
  };

  const expandAll = () => {
    setExpandedFiles(new Set(sortedFiles.map(([path]) => path)));
  };

  const collapseAll = () => {
    setExpandedFiles(new Set());
  };

  // Filter edits by selected section
  const filteredFiles = selectedSection
    ? sortedFiles
        .map(([path, fileEdits]) => [path, fileEdits.filter(e => e.section === selectedSection)] as const)
        .filter(([, fileEdits]) => fileEdits.length > 0)
    : sortedFiles;

  return (
    <div className="h-full overflow-y-auto">
      {/* Header */}
      <div className="sticky top-0 bg-white border-b px-4 py-3 flex items-center justify-between z-10">
        <div className="flex items-center gap-4">
          <h2 className="font-semibold">All Changes</h2>
          <span className="text-sm text-gray-500">
            {filteredFiles.reduce((sum, [, edits]) => sum + edits.length, 0)} edits in {filteredFiles.length} files
          </span>
        </div>
        <div className="flex items-center gap-3">
          {/* View type toggle */}
          <div className="flex rounded overflow-hidden border text-sm">
            <button
              className={`px-2 py-1 ${viewType === 'final' ? 'bg-blue-500 text-white' : 'bg-white hover:bg-gray-50'}`}
              onClick={() => setViewType('final')}
            >
              Final State
            </button>
            <button
              className={`px-2 py-1 ${viewType === 'individual' ? 'bg-blue-500 text-white' : 'bg-white hover:bg-gray-50'}`}
              onClick={() => setViewType('individual')}
            >
              Individual Edits
            </button>
          </div>

          {/* Section filter */}
          <select
            className="text-sm border rounded px-2 py-1"
            value={selectedSection || ''}
            onChange={(e) => setSelectedSection(e.target.value || null)}
          >
            <option value="">All sections</option>
            {allSections.map(s => (
              <option key={s} value={s}>Section {s}</option>
            ))}
          </select>

          <button
            className="text-sm text-blue-500 hover:text-blue-700"
            onClick={expandAll}
          >
            Expand all
          </button>
          <button
            className="text-sm text-blue-500 hover:text-blue-700"
            onClick={collapseAll}
          >
            Collapse all
          </button>
        </div>
      </div>

      {/* File list */}
      <div className="p-4 space-y-3">
        {filteredFiles.map(([filePath, fileEdits]) => {
          const fileName = filePath.split('/').pop() || filePath;
          const isExpanded = expandedFiles.has(filePath);
          const sections = Array.from(new Set(fileEdits.map(e => e.section)));
          const isNewFile = fileEdits[0]?.toolName === 'Write';

          return (
            <div key={filePath} className="border rounded-lg overflow-hidden bg-white">
              {/* File header */}
              <div
                className="flex items-center gap-3 px-4 py-3 bg-gray-50 cursor-pointer hover:bg-gray-100"
                onClick={() => toggleFile(filePath)}
              >
                <span className="text-gray-400">
                  {isExpanded ? '▼' : '▶'}
                </span>
                <span className="font-mono text-sm font-medium">{fileName}</span>
                {isNewFile && (
                  <span className="px-2 py-0.5 text-xs rounded bg-green-100 text-green-700">new</span>
                )}
                <span className="text-xs text-gray-500 truncate flex-1" title={filePath}>
                  {filePath}
                </span>
                <div className="flex items-center gap-2">
                  {sections.map(s => (
                    <span
                      key={s}
                      className="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-700 cursor-pointer hover:bg-blue-200"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSectionClick?.(s);
                      }}
                    >
                      {s}
                    </span>
                  ))}
                  <span className="text-xs text-gray-500">
                    {fileEdits.length} edit{fileEdits.length !== 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              {/* Content */}
              {isExpanded && (
                <div>
                  {viewType === 'final' ? (
                    // Final state view with section annotations
                    <FinalStateView
                      fileEdits={fileEdits}
                      onSectionClick={onSectionClick}
                    />
                  ) : (
                    // Individual edits view
                    <IndividualEditsView
                      fileEdits={fileEdits}
                      onSectionClick={onSectionClick}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}

        {filteredFiles.length === 0 && (
          <div className="text-center text-gray-500 py-8">
            No edits {selectedSection ? `in section ${selectedSection}` : 'recorded'}
          </div>
        )}
      </div>
    </div>
  );
}

function FinalStateView({
  fileEdits,
  onSectionClick
}: {
  fileEdits: TrackedEdit[];
  computeFinalState?: (edits: TrackedEdit[]) => { originalContent: string; finalContent: string; sections: string[] };
  onSectionClick?: (sectionId: string) => void;
}) {
  const sections = Array.from(new Set(fileEdits.map(e => e.section)));

  return (
    <div className="p-4">
      {/* Section summary */}
      <div className="mb-3 flex items-center gap-2 text-sm">
        <span className="text-gray-500">Sections:</span>
        {sections.map(s => (
          <span
            key={s}
            className="px-2 py-0.5 text-xs rounded bg-blue-500 text-white cursor-pointer hover:bg-blue-600"
            onClick={() => onSectionClick?.(s)}
          >
            {s}
          </span>
        ))}
      </div>

      {/* Annotated code view with section sidebar */}
      <AnnotatedDiffViewer
        edits={fileEdits}
        onSectionClick={onSectionClick}
      />
    </div>
  );
}

function IndividualEditsView({
  fileEdits,
  onSectionClick
}: {
  fileEdits: TrackedEdit[];
  onSectionClick?: (sectionId: string) => void;
}) {
  return (
    <div className="divide-y">
      {fileEdits.map((edit, index) => (
        <div key={edit.id} className="relative">
          {/* Section badge */}
          <div className="absolute top-2 right-2 z-10">
            <span
              className="px-2 py-1 text-xs rounded bg-blue-500 text-white cursor-pointer hover:bg-blue-600 shadow"
              onClick={() => onSectionClick?.(edit.section)}
              title={`View section ${edit.section}`}
            >
              Section {edit.section}
            </span>
          </div>

          {/* Edit metadata */}
          <div className="px-4 py-2 bg-gray-50 text-xs text-gray-500 flex items-center gap-4">
            <span>Edit {index + 1}</span>
            <span>{new Date(edit.timestamp).toLocaleString()}</span>
            {edit.lineInfo && (
              <span>
                Lines {edit.lineInfo.startLine}-{edit.lineInfo.endLine}
                <span className="ml-2 text-green-600">+{edit.lineInfo.linesAdded}</span>
                <span className="ml-1 text-red-600">-{edit.lineInfo.linesRemoved}</span>
              </span>
            )}
          </div>

          {/* Diff */}
          <div className="p-2">
            {edit.toolName === 'Edit' && edit.oldString && edit.newString && (
              <DiffViewer
                oldValue={edit.oldString}
                newValue={edit.newString}
              />
            )}
            {edit.toolName === 'Write' && edit.newString && (
              <div className="border rounded overflow-hidden">
                <div className="bg-green-50 px-3 py-1 text-sm text-green-700 border-b">
                  New file created ({edit.newString.split('\n').length} lines)
                </div>
                <pre className="p-3 text-xs overflow-x-auto bg-gray-50 max-h-64">
                  <code>{edit.newString}</code>
                </pre>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
