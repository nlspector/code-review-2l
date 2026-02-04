import { useState, useEffect, useCallback, useMemo } from 'react';
import { PlanTree } from './components/PlanTree';
import { SectionView } from './components/SectionView';
import { ChatTimeline, ChatEntry } from './components/ChatTimeline';
import { DiffOverview } from './components/DiffOverview';
import { parsePlan, ParsedPlan } from './lib/planParser';
import { processEdits, EditRecord } from './lib/lineTracker';
import { ReviewState, ChatRecord } from './types';

// Configuration - update this to point to your project's .claude/review directory
const REVIEW_DATA_PATH = import.meta.env.VITE_REVIEW_PATH || '';

type ViewMode = 'sections' | 'timeline' | 'diff';

function App() {
  const [reviewPath, setReviewPath] = useState(REVIEW_DATA_PATH);
  const [state, setState] = useState<ReviewState | null>(null);
  const [plan, setPlan] = useState<ParsedPlan | null>(null);
  const [edits, setEdits] = useState<EditRecord[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatRecord[]>([]);
  const [chatHistory, setChatHistory] = useState<ChatEntry[]>([]);
  const [selectedSection, setSelectedSection] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('sections');

  // Process edits to get tracking info
  const { editsBySection } = processEdits(edits);

  // Helper to fetch files via the API endpoint
  const fetchReviewFile = useCallback(async (file: string): Promise<Response> => {
    const url = `/api/review?path=${encodeURIComponent(reviewPath)}&file=${encodeURIComponent(file)}`;
    return fetch(url);
  }, [reviewPath]);

  const loadData = useCallback(async () => {
    if (!reviewPath) return;

    setLoading(true);
    setError(null);

    try {
      // Load state.json
      const stateResponse = await fetchReviewFile('state.json');
      if (stateResponse.ok) {
        const stateData = await stateResponse.json();
        setState(stateData);

        // Load plan file if specified
        if (stateData.planFilePath) {
          try {
            const planResponse = await fetchReviewFile('plan.md');
            if (planResponse.ok) {
              const planContent = await planResponse.text();
              setPlan(parsePlan(planContent));
            }
          } catch {
            console.warn('Could not load plan file:', stateData.planFilePath);
          }
        }
      }

      // Load edits.jsonl
      const editsResponse = await fetchReviewFile('edits.jsonl');
      if (editsResponse.ok) {
        const editsText = await editsResponse.text();
        const editRecords = editsText
          .trim()
          .split('\n')
          .filter(line => line.trim())
          .map(line => JSON.parse(line) as EditRecord);
        setEdits(editRecords);
      }

      // Load chat-sections.jsonl (for section view)
      const chatResponse = await fetchReviewFile('chat-sections.jsonl');
      if (chatResponse.ok) {
        const chatText = await chatResponse.text();
        const chatRecords = chatText
          .trim()
          .split('\n')
          .filter(line => line.trim())
          .map(line => JSON.parse(line) as ChatRecord);
        setChatMessages(chatRecords);
      }

      // Load chat-history.jsonl (for timeline view)
      const historyResponse = await fetchReviewFile('chat-history.jsonl');
      if (historyResponse.ok) {
        const historyText = await historyResponse.text();
        const historyRecords = historyText
          .trim()
          .split('\n')
          .filter(line => line.trim())
          .map(line => JSON.parse(line) as ChatEntry);
        setChatHistory(historyRecords);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load review data');
    } finally {
      setLoading(false);
    }
  }, [reviewPath, fetchReviewFile]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Get edits and chat for selected section
  const selectedEdits = selectedSection ? editsBySection.get(selectedSection) || [] : [];
  const selectedChat = selectedSection
    ? chatMessages.filter(m => m.section === selectedSection)
    : [];
  const selectedPlanSection = selectedSection && plan
    ? plan.flatSections.get(selectedSection) || null
    : null;

  // If no plan loaded, create a simple section list from edits
  const sectionsFromEdits = useMemo(() => {
    if (plan) return plan.sections;

    const sectionIds = new Set<string>();
    edits.forEach(e => sectionIds.add(e.section));

    return Array.from(sectionIds)
      .sort((a, b) => {
        const partsA = a.split('.').map(Number);
        const partsB = b.split('.').map(Number);
        for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
          if ((partsA[i] || 0) !== (partsB[i] || 0)) {
            return (partsA[i] || 0) - (partsB[i] || 0);
          }
        }
        return 0;
      })
      .map(id => ({
        id,
        title: `Section ${id}`,
        level: id.split('.').length,
        content: '',
        children: [],
      }));
  }, [plan, edits]);

  const handleSectionClickFromTimeline = (sectionId: string) => {
    setSelectedSection(sectionId);
    setViewMode('sections');
  };

  return (
    <div className="h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Code Review Viewer</h1>
          {state?.planFilePath && (
            <p className="text-sm text-gray-500">{state.planFilePath}</p>
          )}
        </div>
        <div className="flex items-center gap-4">
          {/* View mode toggle */}
          <div className="flex rounded-lg overflow-hidden border">
            <button
              className={`px-3 py-1.5 text-sm ${viewMode === 'sections' ? 'bg-blue-500 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
              onClick={() => setViewMode('sections')}
            >
              Sections
            </button>
            <button
              className={`px-3 py-1.5 text-sm ${viewMode === 'timeline' ? 'bg-blue-500 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
              onClick={() => setViewMode('timeline')}
            >
              Timeline
            </button>
            <button
              className={`px-3 py-1.5 text-sm ${viewMode === 'diff' ? 'bg-blue-500 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'}`}
              onClick={() => setViewMode('diff')}
            >
              Diff
            </button>
          </div>

          {state && (
            <span
              className={`
                px-2 py-1 text-xs rounded-full
                ${state.reviewModeActive
                  ? 'bg-green-100 text-green-700'
                  : 'bg-gray-100 text-gray-600'}
              `}
            >
              {state.reviewModeActive ? 'Review Active' : 'Review Inactive'}
            </span>
          )}
          <button
            onClick={loadData}
            className="px-3 py-1.5 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
            disabled={loading}
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </header>

      {/* Path configuration */}
      {!reviewPath && (
        <div className="p-6 bg-yellow-50 border-b border-yellow-200">
          <p className="text-yellow-800 mb-2">
            Configure the path to your project's review data:
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="/path/to/project/.claude/review"
              className="flex-1 px-3 py-2 border rounded"
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  setReviewPath((e.target as HTMLInputElement).value);
                }
              }}
            />
            <button
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
              onClick={e => {
                const input = (e.target as HTMLElement).previousElementSibling as HTMLInputElement;
                setReviewPath(input.value);
              }}
            >
              Load
            </button>
          </div>
          <p className="text-xs text-yellow-600 mt-2">
            Or set VITE_REVIEW_PATH environment variable
          </p>
        </div>
      )}

      {/* Error display */}
      {error && (
        <div className="p-4 bg-red-50 border-b border-red-200 text-red-700">
          {error}
        </div>
      )}

      {/* Main content */}
      <div className="flex-1 flex min-h-0">
        {/* Sidebar - Plan tree (always visible) */}
        <aside className="w-80 bg-white border-r flex flex-col">
          <div
            className="px-4 py-3 border-b bg-gray-50 cursor-pointer hover:bg-gray-100"
            onClick={() => setSelectedSection(null)}
          >
            <h2 className="font-semibold">
              {plan?.title || 'Sections'}
            </h2>
            <p className="text-xs text-gray-500 mt-1">
              {edits.length} edit{edits.length !== 1 ? 's' : ''} recorded
              {selectedSection && <span className="ml-2 text-blue-500">(click to show all)</span>}
            </p>
          </div>
          <PlanTree
            sections={sectionsFromEdits}
            selectedSection={selectedSection}
            onSelectSection={(sectionId) => {
              setSelectedSection(sectionId);
              if (viewMode === 'timeline') {
                // Scroll to section marker in timeline
                const marker = document.getElementById(`section-marker-${sectionId}`);
                marker?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }
            }}
            editsBySection={editsBySection}
          />
        </aside>

        {viewMode === 'sections' && (
          /* Section view */
          <main className="flex-1 bg-white">
            <SectionView
              section={selectedPlanSection || (selectedSection ? {
                id: selectedSection,
                title: `Section ${selectedSection}`,
                level: selectedSection.split('.').length,
                content: '',
                children: [],
              } : null)}
              edits={selectedEdits}
              chatMessages={selectedChat}
            />
          </main>
        )}

        {viewMode === 'timeline' && (
          /* Timeline view */
          <main className="flex-1 bg-gray-100">
            {chatHistory.length > 0 ? (
              <ChatTimeline
                entries={chatHistory}
                onSectionClick={handleSectionClickFromTimeline}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-gray-500">
                <div className="text-center">
                  <p className="mb-2">No chat history found.</p>
                  <p className="text-sm">
                    Run <code className="bg-gray-200 px-1 rounded">node extract-chat.js {reviewPath?.replace('/.claude/review', '') || '/path/to/project'}</code>
                  </p>
                </div>
              </div>
            )}
          </main>
        )}

        {viewMode === 'diff' && (
          /* Diff view */
          <main className="flex-1 bg-gray-100">
            <DiffOverview
              edits={Array.from(editsBySection.values()).flat()}
              onSectionClick={(sectionId) => {
                setSelectedSection(sectionId);
                setViewMode('sections');
              }}
            />
          </main>
        )}
      </div>

      {/* Footer */}
      <footer className="bg-white border-t px-6 py-2 text-xs text-gray-500">
        {state && (
          <span>
            Session: {state.sessionId} • Last updated: {new Date(state.lastUpdated).toLocaleString()}
          </span>
        )}
      </footer>
    </div>
  );
}

export default App;
