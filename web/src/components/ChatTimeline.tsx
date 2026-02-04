import { useState } from 'react';

export interface ChatEntry {
  type: 'message' | 'section_start';
  timestamp: string;
  // For messages
  role?: 'user' | 'assistant';
  content?: string;
  toolCalls?: Array<{ name: string; input: Record<string, unknown> }>;
  toolResults?: Array<{ toolUseId: string; content: string }>;
  thinking?: string;
  // For section markers
  section?: string;
}

interface ChatTimelineProps {
  entries: ChatEntry[];
  onSectionClick?: (sectionId: string) => void;
}

export function ChatTimeline({ entries, onSectionClick }: ChatTimelineProps) {
  return (
    <div className="h-full overflow-y-auto">
      <div className="p-4 space-y-4">
        {entries.map((entry, index) => (
          <ChatTimelineEntry
            key={index}
            entry={entry}
            onSectionClick={onSectionClick}
          />
        ))}
      </div>
    </div>
  );
}

interface ChatTimelineEntryProps {
  entry: ChatEntry;
  onSectionClick?: (sectionId: string) => void;
}

function ChatTimelineEntry({ entry, onSectionClick }: ChatTimelineEntryProps) {
  const [expanded, setExpanded] = useState(false);

  if (entry.type === 'section_start') {
    return (
      <div
        id={`section-marker-${entry.section}`}
        className="flex items-center gap-3 py-4 cursor-pointer hover:bg-blue-100 -mx-4 px-4 border-l-4 border-blue-500 bg-blue-50 my-2 rounded-r-lg shadow-sm"
        onClick={() => onSectionClick?.(entry.section!)}
      >
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-blue-500 text-white flex items-center justify-center text-sm font-bold shadow">
          {entry.section}
        </div>
        <div>
          <div className="font-semibold text-blue-700 text-lg">
            Section {entry.section} Started
          </div>
          <div className="text-xs text-gray-500">
            {new Date(entry.timestamp).toLocaleTimeString()}
          </div>
        </div>
        <div className="ml-auto text-blue-400">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    );
  }

  const isUser = entry.role === 'user';
  const hasToolCalls = entry.toolCalls && entry.toolCalls.length > 0;
  const hasToolResults = entry.toolResults && entry.toolResults.length > 0;

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`
          max-w-[85%] rounded-lg px-4 py-3 shadow-sm
          ${isUser
            ? 'bg-blue-500 text-white'
            : 'bg-white border border-gray-200'
          }
        `}
      >
        {/* Header */}
        <div className={`text-xs mb-2 ${isUser ? 'text-blue-100' : 'text-gray-500'}`}>
          {isUser ? 'You' : 'Claude'} · {new Date(entry.timestamp).toLocaleTimeString()}
        </div>

        {/* Content */}
        {entry.content && (
          <div className={`whitespace-pre-wrap text-sm ${isUser ? '' : 'text-gray-800'}`}>
            {entry.content.length > 500 && !expanded
              ? entry.content.substring(0, 500) + '...'
              : entry.content}
            {entry.content.length > 500 && (
              <button
                className={`ml-2 text-xs underline ${isUser ? 'text-blue-200' : 'text-blue-500'}`}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? 'Show less' : 'Show more'}
              </button>
            )}
          </div>
        )}

        {/* Tool calls */}
        {hasToolCalls && (
          <div className="mt-3 space-y-2">
            {entry.toolCalls!.map((tool, i) => (
              <div
                key={i}
                className={`
                  text-xs rounded px-2 py-1
                  ${isUser ? 'bg-blue-600' : 'bg-gray-100'}
                `}
              >
                <span className="font-mono font-semibold">{tool.name}</span>
                {tool.input && (
                  <span className="ml-2 opacity-75">
                    {summarizeInput(tool.input)}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Tool results (collapsed by default) */}
        {hasToolResults && (
          <details className="mt-2">
            <summary className={`text-xs cursor-pointer ${isUser ? 'text-blue-200' : 'text-gray-500'}`}>
              {entry.toolResults!.length} tool result{entry.toolResults!.length !== 1 ? 's' : ''}
            </summary>
            <div className="mt-1 space-y-1">
              {entry.toolResults!.map((result, i) => (
                <div
                  key={i}
                  className={`
                    text-xs rounded px-2 py-1 font-mono overflow-x-auto
                    ${isUser ? 'bg-blue-600' : 'bg-gray-100'}
                  `}
                >
                  {result.content.substring(0, 200)}
                  {result.content.length > 200 && '...'}
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </div>
  );
}

function summarizeInput(input: Record<string, unknown>): string {
  if (input.file) return String(input.file);
  if (input.command) return String(input.command).substring(0, 50);
  if (input.pattern) return String(input.pattern);
  return '';
}
