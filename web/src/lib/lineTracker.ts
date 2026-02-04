/**
 * Line Tracker - Handles line drift calculations and overlap detection
 *
 * Problem: Edit tool uses old_string/new_string, not line numbers.
 * As edits occur, line positions shift.
 *
 * Solution:
 * 1. Store original line range with each edit
 * 2. When processing for display, replay edits chronologically
 * 3. For each new edit, adjust currentRange of all prior edits in same file
 * 4. Detect overlaps where ranges from different sections intersect
 */

export interface EditRecord {
  id: string;
  timestamp: string;
  section: string;
  sessionId: string;
  toolName: string;
  filePath: string;
  oldString: string | null;
  newString: string | null;
  lineInfo: LineInfo | null;
}

export interface LineInfo {
  startLine: number;
  endLine: number;
  linesAdded: number;
  linesRemoved: number;
}

export interface TrackedEdit extends EditRecord {
  originalRange: LineRange;
  currentRange: LineRange;
  overlappingSections: string[];
}

export interface LineRange {
  startLine: number;
  endLine: number;
}

export interface FileEdits {
  filePath: string;
  edits: TrackedEdit[];
  sections: Set<string>;
  hasOverlaps: boolean;
}

export interface OverlapInfo {
  filePath: string;
  lineRange: LineRange;
  sections: string[];
  latestEditId: string;
}

/**
 * Process a list of edits and compute current line positions and overlaps
 */
export function processEdits(edits: EditRecord[]): {
  fileEdits: Map<string, FileEdits>;
  overlaps: OverlapInfo[];
  editsBySection: Map<string, TrackedEdit[]>;
} {
  // Sort edits by timestamp
  const sortedEdits = [...edits].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const fileEdits = new Map<string, FileEdits>();
  const editsBySection = new Map<string, TrackedEdit[]>();
  const overlaps: OverlapInfo[] = [];

  for (const edit of sortedEdits) {
    if (!edit.lineInfo) continue;

    const originalRange: LineRange = {
      startLine: edit.lineInfo.startLine,
      endLine: edit.lineInfo.endLine,
    };

    const trackedEdit: TrackedEdit = {
      ...edit,
      originalRange,
      currentRange: { ...originalRange },
      overlappingSections: [],
    };

    // Get or create file entry
    let fileEntry = fileEdits.get(edit.filePath);
    if (!fileEntry) {
      fileEntry = {
        filePath: edit.filePath,
        edits: [],
        sections: new Set(),
        hasOverlaps: false,
      };
      fileEdits.set(edit.filePath, fileEntry);
    }

    // Adjust prior edits in the same file
    const lineDelta = edit.lineInfo.linesAdded - edit.lineInfo.linesRemoved;

    for (const priorEdit of fileEntry.edits) {
      // Check if prior edit starts after this edit
      if (priorEdit.currentRange.startLine >= edit.lineInfo.startLine) {
        // Shift the entire range
        priorEdit.currentRange.startLine += lineDelta;
        priorEdit.currentRange.endLine += lineDelta;
      }
      // Check if this edit overlaps with a prior edit from a different section
      else if (
        priorEdit.section !== edit.section &&
        rangesOverlap(priorEdit.currentRange, originalRange)
      ) {
        // Mark overlap
        if (!priorEdit.overlappingSections.includes(edit.section)) {
          priorEdit.overlappingSections.push(edit.section);
        }
        trackedEdit.overlappingSections.push(priorEdit.section);
        fileEntry.hasOverlaps = true;

        // Record overlap info
        overlaps.push({
          filePath: edit.filePath,
          lineRange: {
            startLine: Math.max(priorEdit.currentRange.startLine, originalRange.startLine),
            endLine: Math.min(priorEdit.currentRange.endLine, originalRange.endLine),
          },
          sections: [priorEdit.section, edit.section],
          latestEditId: edit.id,
        });
      }
    }

    fileEntry.edits.push(trackedEdit);
    fileEntry.sections.add(edit.section);

    // Add to section index
    let sectionEdits = editsBySection.get(edit.section);
    if (!sectionEdits) {
      sectionEdits = [];
      editsBySection.set(edit.section, sectionEdits);
    }
    sectionEdits.push(trackedEdit);
  }

  return { fileEdits, overlaps, editsBySection };
}

/**
 * Check if two line ranges overlap
 */
function rangesOverlap(a: LineRange, b: LineRange): boolean {
  return a.startLine <= b.endLine && b.startLine <= a.endLine;
}

/**
 * Get all sections that have edits in a file
 */
export function getSectionsForFile(
  filePath: string,
  fileEdits: Map<string, FileEdits>
): string[] {
  const entry = fileEdits.get(filePath);
  return entry ? Array.from(entry.sections) : [];
}

/**
 * Get edit statistics for a section
 */
export function getSectionStats(
  sectionId: string,
  editsBySection: Map<string, TrackedEdit[]>
): {
  editCount: number;
  filesModified: number;
  linesAdded: number;
  linesRemoved: number;
  hasOverlaps: boolean;
} {
  const edits = editsBySection.get(sectionId) || [];
  const files = new Set<string>();
  let linesAdded = 0;
  let linesRemoved = 0;
  let hasOverlaps = false;

  for (const edit of edits) {
    files.add(edit.filePath);
    if (edit.lineInfo) {
      linesAdded += edit.lineInfo.linesAdded;
      linesRemoved += edit.lineInfo.linesRemoved;
    }
    if (edit.overlappingSections.length > 0) {
      hasOverlaps = true;
    }
  }

  return {
    editCount: edits.length,
    filesModified: files.size,
    linesAdded,
    linesRemoved,
    hasOverlaps,
  };
}

/**
 * Get all unique sections from edits
 */
export function getAllSections(edits: EditRecord[]): string[] {
  const sections = new Set<string>();
  for (const edit of edits) {
    sections.add(edit.section);
  }
  return Array.from(sections).sort((a, b) => {
    // Sort by section number
    const partsA = a.split('.').map(Number);
    const partsB = b.split('.').map(Number);

    for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
      const numA = partsA[i] ?? 0;
      const numB = partsB[i] ?? 0;
      if (numA !== numB) return numA - numB;
    }
    return 0;
  });
}

/**
 * Check if a section has any overlaps with other sections
 */
export function sectionHasOverlaps(
  sectionId: string,
  editsBySection: Map<string, TrackedEdit[]>
): boolean {
  const edits = editsBySection.get(sectionId) || [];
  return edits.some(edit => edit.overlappingSections.length > 0);
}

/**
 * Get all sections that overlap with a given section
 */
export function getOverlappingSections(
  sectionId: string,
  editsBySection: Map<string, TrackedEdit[]>
): string[] {
  const edits = editsBySection.get(sectionId) || [];
  const overlapping = new Set<string>();

  for (const edit of edits) {
    for (const section of edit.overlappingSections) {
      overlapping.add(section);
    }
  }

  return Array.from(overlapping);
}
