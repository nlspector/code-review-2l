/**
 * Plan Parser - Converts markdown with numbered headers into a tree structure
 */

export interface PlanSection {
  id: string;           // Section number (e.g., "1.2.3")
  title: string;        // Section title without the number
  level: number;        // Nesting level (1 = ##, 2 = ###, etc.)
  content: string;      // Content between this header and the next
  children: PlanSection[];
  parent?: string;      // Parent section id
}

export interface ParsedPlan {
  title: string;        // Document title (# header)
  sections: PlanSection[];
  flatSections: Map<string, PlanSection>;
}

// Regex to match numbered headers like "## 1. Title" or "### 1.2. Title" or "### 7.1 Title" (optional trailing dot)
const NUMBERED_HEADER_REGEX = /^(#{2,6})\s+(\d+(?:\.\d+)*)\.?\s+(.+)$/;

// Regex to match checkbox items like "- [ ] 7.1.1 Create..." or "- [x] 7.1.1 Done..."
const CHECKBOX_ITEM_REGEX = /^-\s+\[[ x]\]\s+(\d+(?:\.\d+)+)\s+(.+)$/;

// Regex to match the document title (# header)
const TITLE_REGEX = /^#\s+(.+)$/;

export function parsePlan(markdown: string): ParsedPlan {
  const lines = markdown.split('\n');
  const flatSections = new Map<string, PlanSection>();
  const rootSections: PlanSection[] = [];
  let documentTitle = 'Untitled Plan';

  // Stack to track parent sections at each level (up to 6 levels deep)
  const parentStack: (PlanSection | null)[] = [null, null, null, null, null, null, null];

  let currentSection: PlanSection | null = null;
  let contentBuffer: string[] = [];

  function flushContent() {
    if (currentSection && contentBuffer.length > 0) {
      currentSection.content = contentBuffer.join('\n').trim();
      contentBuffer = [];
    }
  }

  function addSection(sectionNum: string, title: string, level: number) {
    const section: PlanSection = {
      id: sectionNum,
      title: title.trim(),
      level,
      content: '',
      children: [],
    };

    // Find parent by looking at section number hierarchy
    // e.g., for "7.1.2", parent would be "7.1"
    const parts = sectionNum.split('.');
    let parent: PlanSection | null = null;

    if (parts.length > 1) {
      const parentId = parts.slice(0, -1).join('.');
      parent = flatSections.get(parentId) || null;
    }

    if (parent) {
      section.parent = parent.id;
      parent.children.push(section);
    } else {
      rootSections.push(section);
    }

    // Update parent stack based on depth
    const depth = parts.length;
    parentStack[depth] = section;
    // Clear deeper levels
    for (let i = depth + 1; i < parentStack.length; i++) {
      parentStack[i] = null;
    }

    flatSections.set(sectionNum, section);
    return section;
  }

  for (const line of lines) {
    // Check for document title
    const titleMatch = line.match(TITLE_REGEX);
    if (titleMatch) {
      documentTitle = titleMatch[1].trim();
      continue;
    }

    // Check for numbered header
    const headerMatch = line.match(NUMBERED_HEADER_REGEX);
    if (headerMatch) {
      flushContent();
      const [, , sectionNum, title] = headerMatch;
      const level = sectionNum.split('.').length;
      currentSection = addSection(sectionNum, title, level);
      continue;
    }

    // Check for checkbox item (sub-task)
    const checkboxMatch = line.match(CHECKBOX_ITEM_REGEX);
    if (checkboxMatch) {
      flushContent();
      const [, sectionNum, title] = checkboxMatch;
      const level = sectionNum.split('.').length;
      currentSection = addSection(sectionNum, title, level);
      continue;
    }

    // Regular content line
    contentBuffer.push(line);
  }

  // Flush any remaining content
  flushContent();

  return {
    title: documentTitle,
    sections: rootSections,
    flatSections,
  };
}

/**
 * Get all section IDs that are ancestors of the given section
 */
export function getAncestors(sectionId: string, plan: ParsedPlan): string[] {
  const ancestors: string[] = [];
  const section = plan.flatSections.get(sectionId);

  if (section?.parent) {
    let parentId: string | undefined = section.parent;
    while (parentId) {
      ancestors.unshift(parentId);
      const parent = plan.flatSections.get(parentId);
      parentId = parent?.parent;
    }
  }

  return ancestors;
}

/**
 * Get all section IDs that are descendants of the given section
 */
export function getDescendants(sectionId: string, plan: ParsedPlan): string[] {
  const section = plan.flatSections.get(sectionId);
  if (!section) return [];

  const descendants: string[] = [];

  function collectDescendants(s: PlanSection) {
    for (const child of s.children) {
      descendants.push(child.id);
      collectDescendants(child);
    }
  }

  collectDescendants(section);
  return descendants;
}

/**
 * Check if sectionA is an ancestor of sectionB
 */
export function isAncestor(ancestorId: string, descendantId: string): boolean {
  return descendantId.startsWith(ancestorId + '.');
}

/**
 * Find the common ancestor of two sections
 */
export function findCommonAncestor(sectionA: string, sectionB: string): string | null {
  const partsA = sectionA.split('.');
  const partsB = sectionB.split('.');

  const commonParts: string[] = [];

  for (let i = 0; i < Math.min(partsA.length, partsB.length); i++) {
    if (partsA[i] === partsB[i]) {
      commonParts.push(partsA[i]);
    } else {
      break;
    }
  }

  return commonParts.length > 0 ? commonParts.join('.') : null;
}
