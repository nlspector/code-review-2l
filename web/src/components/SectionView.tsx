import { useState } from 'react';
import { PlanSection } from '../lib/planParser';
import { TrackedEdit, getSectionStats } from '../lib/lineTracker';
import { ChatRecord } from '../types';
import { DiffViewer } from './DiffViewer';
import { OverlapBadge } from './OverlapBadge';

interface SectionViewProps {
  section: PlanSection | null;
  edits: TrackedEdit[];
  chatMessages: ChatRecord[];
}

export function SectionView({ section, edits, chatMessages }: SectionViewProps) {
  const [showChat, setShowChat] = useState(false);
  if (!section) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        Select a section from the plan tree to view details
      </div>
    );
  }

  // Group edits by file
  const editsByFile = new Map<string, TrackedEdit[]>();
  for (const edit of edits) {
    const fileEdits = editsByFile.get(edit.filePath) || [];
    fileEdits.push(edit);
    editsByFile.set(edit.filePath, fileEdits);
  }

  const stats = getSectionStats(section.id, new Map([[section.id, edits]]));

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-6">
        {/* Section header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-gray-500 font-mono text-lg">{section.id}</span>
            <h2 className="text-2xl font-semibold">{section.title}</h2>
          </div>

          {/* Stats */}
          <div className="flex gap-4 text-sm text-gray-600">
            <span>{stats.editCount} edit{stats.editCount !== 1 ? 's' : ''}</span>
            <span>{stats.filesModified} file{stats.filesModified !== 1 ? 's' : ''}</span>
            <span className="text-green-600">+{stats.linesAdded}</span>
            <span className="text-red-600">-{stats.linesRemoved}</span>
            {stats.hasOverlaps && (
              <span className="text-yellow-600">Has overlapping changes</span>
            )}
          </div>

          {/* Section content/description */}
          {section.content && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg text-sm text-gray-700 whitespace-pre-wrap">
              {section.content}
            </div>
          )}
        </div>

        {/* Edits by file */}
        <div className="mb-8">
          <h3 className="text-lg font-semibold mb-4">Changes</h3>

          {edits.length === 0 ? (
            <div className="text-gray-500 italic">No edits recorded for this section</div>
          ) : (
            <div className="space-y-6">
              {Array.from(editsByFile.entries()).map(([filePath, fileEdits]) => (
                <FileEditsView
                  key={filePath}
                  filePath={filePath}
                  edits={fileEdits}
                  currentSection={section.id}
                />
              ))}
            </div>
          )}
        </div>

        {/* Chat log - collapsible */}
        <div className="border rounded-lg overflow-hidden">
          <button
            className="w-full px-4 py-3 bg-gray-50 hover:bg-gray-100 flex items-center justify-between text-left"
            onClick={() => setShowChat(!showChat)}
          >
            <h3 className="text-lg font-semibold">
              Conversation
              <span className="ml-2 text-sm font-normal text-gray-500">
                ({chatMessages.length} message{chatMessages.length !== 1 ? 's' : ''})
              </span>
            </h3>
            <span className="text-gray-400">{showChat ? '▼' : '▶'}</span>
          </button>

          {showChat && (
            <div className="p-4">
              {chatMessages.length === 0 ? (
                <div className="text-gray-500 italic">No chat messages recorded for this section</div>
              ) : (
                <div className="space-y-4">
                  {chatMessages.map(message => (
                    <ChatMessage key={message.id} message={message} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface FileEditsViewProps {
  filePath: string;
  edits: TrackedEdit[];
  currentSection: string;
}

function FileEditsView({ filePath, edits, currentSection }: FileEditsViewProps) {
  // Get just the filename for display
  const fileName = filePath.split('/').pop() || filePath;

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="bg-gray-100 px-4 py-2 font-mono text-sm flex items-center justify-between">
        <span title={filePath}>{fileName}</span>
        <span className="text-gray-500 text-xs">{filePath}</span>
      </div>

      <div className="divide-y">
        {edits.map(edit => (
          <div key={edit.id} className="p-4">
            {/* Edit metadata */}
            <div className="flex items-center gap-3 mb-2 text-xs text-gray-500">
              <span>{new Date(edit.timestamp).toLocaleString()}</span>
              {edit.lineInfo && (
                <span>
                  Lines {edit.lineInfo.startLine}-{edit.lineInfo.endLine}
                </span>
              )}
              {edit.overlappingSections.length > 0 && (
                <OverlapBadge
                  sections={[currentSection, ...edit.overlappingSections]}
                  currentSection={currentSection}
                />
              )}
            </div>

            {/* Diff */}
            {edit.toolName === 'Edit' && edit.oldString && edit.newString && (
              <DiffViewer
                oldValue={edit.oldString}
                newValue={edit.newString}
              />
            )}

            {edit.toolName === 'Write' && edit.newString && (
              <div className="border rounded overflow-hidden">
                <div className="bg-green-50 px-3 py-1 text-sm text-green-700 border-b">
                  New file created
                </div>
                <pre className="p-3 text-sm overflow-x-auto bg-gray-50">
                  <code>{edit.newString.length > 2000 ? edit.newString.slice(0, 2000) + '\n...(truncated)' : edit.newString}</code>
                </pre>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

interface ChatMessageProps {
  message: ChatRecord;
}

function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`
          max-w-[80%] rounded-lg px-4 py-2
          ${isUser ? 'bg-blue-100 text-blue-900' : 'bg-gray-100 text-gray-900'}
        `}
      >
        <div className="text-xs text-gray-500 mb-1">
          {isUser ? 'User' : 'Assistant'} • {new Date(message.timestamp).toLocaleTimeString()}
        </div>
        <div className="whitespace-pre-wrap text-sm">{message.content}</div>
        {message.toolCalls.length > 0 && (
          <div className="mt-2 text-xs text-gray-500">
            Tools used: {message.toolCalls.join(', ')}
          </div>
        )}
      </div>
    </div>
  );
}
