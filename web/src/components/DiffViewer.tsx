import ReactDiffViewer, { DiffMethod } from 'react-diff-viewer-continued';
import { TrackedEdit } from '../lib/lineTracker';

interface DiffViewerProps {
  oldValue: string;
  newValue: string;
  splitView?: boolean;
  showLineNumbers?: boolean;
  fileName?: string;
}

export function DiffViewer({
  oldValue,
  newValue,
  splitView = false,
  showLineNumbers = true,
  fileName,
}: DiffViewerProps) {
  return (
    <div className="border rounded overflow-hidden">
      {fileName && (
        <div className="bg-gray-100 px-3 py-1 border-b text-sm font-mono text-gray-600">
          {fileName}
        </div>
      )}
      <ReactDiffViewer
        oldValue={oldValue}
        newValue={newValue}
        splitView={splitView}
        showDiffOnly={false}
        useDarkTheme={false}
        compareMethod={DiffMethod.LINES}
        styles={{
          contentText: {
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            fontSize: '13px',
          },
          line: {
            padding: '0 8px',
          },
          gutter: {
            padding: '0 8px',
            minWidth: '40px',
          },
          diffRemoved: {
            background: '#fecaca',
          },
          diffAdded: {
            background: '#bbf7d0',
          },
          wordRemoved: {
            background: '#fca5a5',
          },
          wordAdded: {
            background: '#86efac',
          },
        }}
        hideLineNumbers={!showLineNumbers}
      />
    </div>
  );
}

// Section colors for annotations
const SECTION_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  '7.1.1': { bg: 'bg-blue-50', border: 'border-blue-400', text: 'text-blue-700' },
  '7.1.2': { bg: 'bg-green-50', border: 'border-green-400', text: 'text-green-700' },
  '7.1.3': { bg: 'bg-purple-50', border: 'border-purple-400', text: 'text-purple-700' },
  '7.2.1': { bg: 'bg-orange-50', border: 'border-orange-400', text: 'text-orange-700' },
  '7.2.2': { bg: 'bg-pink-50', border: 'border-pink-400', text: 'text-pink-700' },
  '7.2.3': { bg: 'bg-cyan-50', border: 'border-cyan-400', text: 'text-cyan-700' },
  '7.3.1': { bg: 'bg-yellow-50', border: 'border-yellow-400', text: 'text-yellow-700' },
  '7.3.2': { bg: 'bg-indigo-50', border: 'border-indigo-400', text: 'text-indigo-700' },
  '7.4.1': { bg: 'bg-red-50', border: 'border-red-400', text: 'text-red-700' },
  '7.4.2': { bg: 'bg-teal-50', border: 'border-teal-400', text: 'text-teal-700' },
  '7.4.3': { bg: 'bg-lime-50', border: 'border-lime-400', text: 'text-lime-700' },
};

function getSectionColor(section: string) {
  if (SECTION_COLORS[section]) return SECTION_COLORS[section];
  // Generate a color based on section number
  const hash = section.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const colors = Object.values(SECTION_COLORS);
  return colors[hash % colors.length];
}

interface AnnotatedDiffViewerProps {
  edits: TrackedEdit[];
  onSectionClick?: (sectionId: string) => void;
}

/**
 * Normalize string for comparison (handle line ending differences)
 */
function normalizeString(str: string): string {
  return str.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

/**
 * Try to find oldString in content, with fallback for whitespace differences
 */
function findEditPosition(content: string, oldString: string): number {
  // First try exact match
  const index = content.indexOf(oldString);
  if (index !== -1) return index;

  // If exact match fails, try to find by first line
  // This handles cases where there are minor whitespace differences
  const firstLine = oldString.split('\n')[0];
  if (firstLine && firstLine.trim().length > 10) {
    // Search for the first line (trimmed) to find approximate position
    const contentLines = content.split('\n');
    for (let i = 0; i < contentLines.length; i++) {
      if (contentLines[i].trim() === firstLine.trim()) {
        // Check if the subsequent lines also match (approximately)
        const oldLines = oldString.split('\n');
        let matches = true;
        for (let j = 1; j < oldLines.length && i + j < contentLines.length; j++) {
          if (contentLines[i + j].trim() !== oldLines[j].trim()) {
            matches = false;
            break;
          }
        }
        if (matches) {
          // Calculate the character position of line i
          let pos = 0;
          for (let k = 0; k < i; k++) {
            pos += contentLines[k].length + 1; // +1 for newline
          }
          return pos;
        }
      }
    }
  }

  return -1;
}

/**
 * Shows the final file content with section annotations on the side
 */
export function AnnotatedDiffViewer({ edits, onSectionClick }: AnnotatedDiffViewerProps) {
  if (edits.length === 0) return null;

  // Sort edits by timestamp
  const sortedEdits = [...edits].sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  // Debug: Log all edits being processed
  console.log(`AnnotatedDiffViewer: Processing ${sortedEdits.length} edits`);
  sortedEdits.forEach((edit, i) => {
    console.log(`  Edit ${i + 1}: ${edit.toolName}, section ${edit.section}, oldString: ${edit.oldString?.length || 0} chars, newString: ${edit.newString?.length || 0} chars`);
  });

  // Build final content and track which sections contributed to each line
  const lineAnnotations: Map<number, { section: string; isNew: boolean }> = new Map();
  let finalContent = '';
  const skippedEdits: Array<{ index: number; section: string }> = [];

  const firstEdit = sortedEdits[0];
  const isNewFile = firstEdit?.toolName === 'Write';

  if (isNewFile && firstEdit.newString) {
    finalContent = normalizeString(firstEdit.newString);
    console.log(`After Write (edit 1): ${finalContent.split('\\n').length} lines, ${finalContent.length} chars`);
    const lines = finalContent.split('\n');
    lines.forEach((_, i) => {
      lineAnnotations.set(i + 1, { section: firstEdit.section, isNew: true });
    });

    // Apply subsequent edits
    for (let i = 1; i < sortedEdits.length; i++) {
      const edit = sortedEdits[i];

      // Skip non-Edit operations or edits with missing data
      if (edit.toolName !== 'Edit') {
        continue;
      }

      if (!edit.oldString || !edit.newString) {
        console.warn(`Edit ${i + 1} (section ${edit.section}) has missing oldString or newString`);
        skippedEdits.push({ index: i + 1, section: edit.section });
        continue;
      }

      const normalizedOld = normalizeString(edit.oldString);
      const normalizedNew = normalizeString(edit.newString);
      const oldIndex = findEditPosition(finalContent, normalizedOld);

      if (oldIndex !== -1) {
        // Find line number of the edit
        const beforeEdit = finalContent.substring(0, oldIndex);
        const startLine = beforeEdit.split('\n').length;
        const newLines = normalizedNew.split('\n').length;

        // Replace the old string with new string
        const oldLength = finalContent.length;
        finalContent = finalContent.substring(0, oldIndex) + normalizedNew + finalContent.substring(oldIndex + normalizedOld.length);
        console.log(`Applied edit ${i + 1}: ${oldLength} chars -> ${finalContent.length} chars, ${finalContent.split('\\n').length} lines`);

        // Update annotations for edited lines
        for (let j = 0; j < newLines; j++) {
          lineAnnotations.set(startLine + j, { section: edit.section, isNew: false });
        }
      } else {
        console.warn(`Could not apply edit ${i + 1} (section ${edit.section}): oldString not found in current content`);
        console.warn(`Looking for: "${normalizedOld.substring(0, 100)}..."`);
        skippedEdits.push({ index: i + 1, section: edit.section });
      }
    }
  } else {
    // File was edited (not created)
    // Start with first edit's result
    if (firstEdit?.newString) {
      finalContent = normalizeString(firstEdit.newString);
      const lines = finalContent.split('\n');
      lines.forEach((_, i) => {
        lineAnnotations.set(i + 1, { section: firstEdit.section, isNew: false });
      });
    }

    // Apply subsequent edits
    for (let i = 1; i < sortedEdits.length; i++) {
      const edit = sortedEdits[i];

      // Skip non-Edit operations or edits with missing data
      if (edit.toolName !== 'Edit') {
        continue;
      }

      if (!edit.oldString || !edit.newString) {
        console.warn(`Edit ${i + 1} (section ${edit.section}) has missing oldString or newString`);
        skippedEdits.push({ index: i + 1, section: edit.section });
        continue;
      }

      const normalizedOld = normalizeString(edit.oldString);
      const normalizedNew = normalizeString(edit.newString);
      const oldIndex = findEditPosition(finalContent, normalizedOld);

      if (oldIndex !== -1) {
        const beforeEdit = finalContent.substring(0, oldIndex);
        const startLine = beforeEdit.split('\n').length;
        const newLines = normalizedNew.split('\n').length;

        finalContent = finalContent.substring(0, oldIndex) + normalizedNew + finalContent.substring(oldIndex + normalizedOld.length);

        for (let j = 0; j < newLines; j++) {
          lineAnnotations.set(startLine + j, { section: edit.section, isNew: false });
        }
      } else {
        console.warn(`Could not apply edit ${i + 1} (section ${edit.section}): oldString not found in current content`);
        console.warn(`Looking for: "${normalizedOld.substring(0, 100)}..."`);
        skippedEdits.push({ index: i + 1, section: edit.section });
      }
    }
  }

  // Group consecutive lines by section
  const lines = finalContent.split('\n');
  const chunks: Array<{
    section: string;
    startLine: number;
    endLine: number;
    lines: string[];
    isNew: boolean;
  }> = [];

  let currentChunk: typeof chunks[0] | null = null;

  lines.forEach((line, index) => {
    const lineNum = index + 1;
    const annotation = lineAnnotations.get(lineNum);
    const section = annotation?.section || 'unknown';
    const isNew = annotation?.isNew || false;

    if (!currentChunk || currentChunk.section !== section) {
      if (currentChunk) {
        chunks.push(currentChunk);
      }
      currentChunk = {
        section,
        startLine: lineNum,
        endLine: lineNum,
        lines: [line],
        isNew,
      };
    } else {
      currentChunk.endLine = lineNum;
      currentChunk.lines.push(line);
    }
  });

  if (currentChunk) {
    chunks.push(currentChunk);
  }

  return (
    <div className="border rounded overflow-hidden">
      {skippedEdits.length > 0 && (
        <div className="bg-yellow-50 border-b border-yellow-200 px-3 py-2 text-xs text-yellow-700">
          Warning: {skippedEdits.length} edit(s) could not be applied to final view
          (sections: {skippedEdits.map(e => e.section).join(', ')}).
          View "Individual Edits" for complete history.
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-xs font-mono">
          <tbody>
            {chunks.map((chunk, chunkIndex) => {
              const colors = getSectionColor(chunk.section);
              return chunk.lines.map((line, lineIndex) => {
                const lineNum = chunk.startLine + lineIndex;
                const isFirstLineOfChunk = lineIndex === 0;
                const isLastLineOfChunk = lineIndex === chunk.lines.length - 1;

                return (
                  <tr key={`${chunkIndex}-${lineIndex}`} className={colors.bg}>
                    {/* Section indicator */}
                    <td
                      className={`
                        w-1 border-l-4 ${colors.border}
                        ${isFirstLineOfChunk ? 'border-t border-t-gray-300' : ''}
                        ${isLastLineOfChunk ? 'border-b border-b-gray-300' : ''}
                      `}
                    />
                    {/* Section label (only on first line of chunk) */}
                    <td className="w-16 text-right pr-2 select-none">
                      {isFirstLineOfChunk && (
                        <span
                          className={`text-[10px] ${colors.text} cursor-pointer hover:underline`}
                          onClick={() => onSectionClick?.(chunk.section)}
                          title={`Section ${chunk.section}`}
                        >
                          {chunk.section}
                        </span>
                      )}
                    </td>
                    {/* Line number */}
                    <td className="w-10 text-right pr-3 text-gray-400 select-none border-r border-gray-200">
                      {lineNum}
                    </td>
                    {/* Code */}
                    <td className="pl-3 whitespace-pre">
                      {line || ' '}
                    </td>
                  </tr>
                );
              });
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Simple inline diff for small changes
 */
export function InlineDiff({
  oldValue,
  newValue,
}: {
  oldValue: string;
  newValue: string;
}) {
  if (oldValue === newValue) {
    return <code className="text-sm bg-gray-100 px-1 rounded">{newValue}</code>;
  }

  return (
    <span className="font-mono text-sm">
      <del className="bg-red-100 text-red-800 px-1 rounded-l">{oldValue}</del>
      <ins className="bg-green-100 text-green-800 px-1 rounded-r">{newValue}</ins>
    </span>
  );
}
