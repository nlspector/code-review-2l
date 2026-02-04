#!/usr/bin/env node
/**
 * Extract chat history from Claude Code session logs.
 *
 * Usage: node extract-chat.js <project-path> [session-id]
 *
 * If session-id is not provided, uses the most recent session.
 * Outputs to <project-path>/.claude/review/chat-history.jsonl
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const projectPath = process.argv[2];
const sessionId = process.argv[3];

if (!projectPath) {
  console.error('Usage: node extract-chat.js <project-path> [session-id]');
  console.error('');
  console.error('Example: node extract-chat.js /path/to/my-project');
  process.exit(1);
}

// Convert project path to Claude's folder naming convention
const absoluteProjectPath = path.resolve(projectPath);
const claudeProjectName = absoluteProjectPath.replace(/\//g, '-');
const claudeProjectDir = path.join(os.homedir(), '.claude', 'projects', claudeProjectName);

if (!fs.existsSync(claudeProjectDir)) {
  console.error(`Claude project directory not found: ${claudeProjectDir}`);
  process.exit(1);
}

// Find session file
let sessionFile;
if (sessionId) {
  sessionFile = path.join(claudeProjectDir, `${sessionId}.jsonl`);
  if (!fs.existsSync(sessionFile)) {
    console.error(`Session file not found: ${sessionFile}`);
    process.exit(1);
  }
} else {
  // Find most recent session
  const files = fs.readdirSync(claudeProjectDir)
    .filter(f => f.endsWith('.jsonl') && f !== 'sessions-index.json')
    .map(f => ({
      name: f,
      path: path.join(claudeProjectDir, f),
      mtime: fs.statSync(path.join(claudeProjectDir, f)).mtime
    }))
    .sort((a, b) => b.mtime - a.mtime);

  if (files.length === 0) {
    console.error('No session files found');
    process.exit(1);
  }

  sessionFile = files[0].path;
  console.log(`Using most recent session: ${files[0].name}`);
}

// Read edits to get section change timestamps
const reviewDir = path.join(absoluteProjectPath, '.claude', 'review');
const editsFile = path.join(reviewDir, 'edits.jsonl');
const stateFile = path.join(reviewDir, 'state.json');

let sectionChanges = []; // { timestamp, section, type: 'start' | 'edit' }

if (fs.existsSync(editsFile)) {
  const edits = fs.readFileSync(editsFile, 'utf8')
    .split('\n')
    .filter(l => l.trim())
    .map(l => JSON.parse(l));

  // Track first edit in each section
  const sectionFirstEdit = {};
  edits.forEach(e => {
    if (!sectionFirstEdit[e.section] || e.timestamp < sectionFirstEdit[e.section]) {
      sectionFirstEdit[e.section] = e.timestamp;
    }
  });

  sectionChanges = Object.entries(sectionFirstEdit)
    .map(([section, timestamp]) => ({ timestamp, section, type: 'section_start' }))
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

// Parse session file
const lines = fs.readFileSync(sessionFile, 'utf8').split('\n');
const chatHistory = [];

for (const line of lines) {
  if (!line.trim()) continue;

  try {
    const entry = JSON.parse(line);

    // Extract user messages
    if (entry.type === 'user' && entry.message?.content) {
      let content = '';
      let toolResults = [];

      if (typeof entry.message.content === 'string') {
        content = entry.message.content;
      } else if (Array.isArray(entry.message.content)) {
        // Separate text from tool results
        for (const item of entry.message.content) {
          if (item.type === 'text') {
            content += (content ? '\n' : '') + item.text;
          } else if (item.type === 'tool_result') {
            toolResults.push({
              toolUseId: item.tool_use_id,
              content: typeof item.content === 'string'
                ? item.content.substring(0, 500)
                : JSON.stringify(item.content).substring(0, 500)
            });
          }
        }
      }

      // Skip if only tool results and no actual user text
      if (content || toolResults.length === 0) {
        chatHistory.push({
          type: 'message',
          timestamp: entry.timestamp,
          role: 'user',
          content: content || '[Tool results]',
          toolResults: toolResults.length > 0 ? toolResults : undefined
        });
      }
    }

    // Extract assistant messages
    if (entry.type === 'assistant' && entry.message?.content) {
      let content = '';
      let toolCalls = [];
      let thinking = '';

      if (typeof entry.message.content === 'string') {
        content = entry.message.content;
      } else if (Array.isArray(entry.message.content)) {
        for (const item of entry.message.content) {
          if (item.type === 'text') {
            content += (content ? '\n' : '') + item.text;
          } else if (item.type === 'tool_use') {
            toolCalls.push({
              name: item.name,
              input: summarizeToolInput(item.name, item.input)
            });
          } else if (item.type === 'thinking') {
            thinking = item.thinking?.substring(0, 200) || '';
          }
        }
      }

      if (content || toolCalls.length > 0) {
        chatHistory.push({
          type: 'message',
          timestamp: entry.timestamp,
          role: 'assistant',
          content: content,
          toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
          thinking: thinking || undefined
        });
      }
    }
  } catch (e) {
    // Skip malformed lines
  }
}

// Merge section markers into chat history
const combined = [...chatHistory, ...sectionChanges]
  .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

// Deduplicate consecutive identical messages
const deduped = [];
let lastContent = '';
for (const item of combined) {
  const content = item.content || item.section || '';
  if (content !== lastContent || item.type === 'section_start') {
    deduped.push(item);
    lastContent = content;
  }
}

// Write output
if (!fs.existsSync(reviewDir)) {
  fs.mkdirSync(reviewDir, { recursive: true });
}

const outputFile = path.join(reviewDir, 'chat-history.jsonl');
fs.writeFileSync(
  outputFile,
  deduped.map(r => JSON.stringify(r)).join('\n') + '\n'
);

console.log(`Extracted ${deduped.length} entries (${chatHistory.length} messages, ${sectionChanges.length} section markers)`);
console.log(`Output: ${outputFile}`);

function summarizeToolInput(toolName, input) {
  if (!input) return {};

  switch (toolName) {
    case 'Edit':
      return {
        file: input.file_path?.split('/').pop(),
        oldString: input.old_string?.substring(0, 50) + '...',
        newString: input.new_string?.substring(0, 50) + '...'
      };
    case 'Write':
      return {
        file: input.file_path?.split('/').pop(),
        lines: input.content?.split('\n').length
      };
    case 'Read':
      return { file: input.file_path?.split('/').pop() };
    case 'Bash':
      return { command: input.command?.substring(0, 100) };
    case 'Glob':
      return { pattern: input.pattern };
    case 'Grep':
      return { pattern: input.pattern, path: input.path };
    default:
      return { summary: JSON.stringify(input).substring(0, 100) };
  }
}
