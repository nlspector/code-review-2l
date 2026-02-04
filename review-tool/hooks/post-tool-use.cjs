#!/usr/bin/env node
/**
 * PostToolUse hook for code review tracking.
 * Records edit history when review mode is active.
 *
 * When review mode is inactive, does nothing.
 */

const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const REVIEW_DIR = '.claude/review';
const STATE_FILE = path.join(REVIEW_DIR, 'state.json');
const EDITS_FILE = path.join(REVIEW_DIR, 'edits.jsonl');
const CHAT_FILE = path.join(REVIEW_DIR, 'chat-sections.jsonl');

// Read hook input from stdin
let input = '';
process.stdin.setEncoding('utf8');

process.stdin.on('data', (chunk) => {
    input += chunk;
});

process.stdin.on('end', () => {
    try {
        const hookData = JSON.parse(input);
        recordEdit(hookData);
    } catch (e) {
        // Silently fail - don't disrupt the workflow
        process.stderr.write(`Post-tool hook error: ${e.message}\n`);
    }
});

function recordEdit(hookData) {
    // Skip recording edits to review state files
    const filePath = hookData.tool_input?.file_path || '';
    if (filePath.includes('.claude/review/')) {
        return;
    }

    // Check if state file exists
    if (!fs.existsSync(STATE_FILE)) {
        return;
    }

    let state;
    try {
        state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    } catch (e) {
        return;
    }

    // Check if review mode is active
    if (!state.reviewModeActive) {
        return;
    }

    // Extract edit information from hook data
    const toolName = hookData.tool_name;
    const toolInput = hookData.tool_input || {};
    const toolResult = hookData.tool_result;

    // Only record successful edits
    if (toolResult && toolResult.includes && toolResult.includes('error')) {
        return;
    }

    const filePath = toolInput.file_path;
    if (!filePath) {
        return;
    }

    // Compute line information
    const lineInfo = computeLineInfo(filePath, toolName, toolInput);

    // Create edit record
    const editRecord = {
        id: randomUUID(),
        timestamp: new Date().toISOString(),
        section: state.currentSection,
        sessionId: state.sessionId,
        toolName: toolName,
        filePath: filePath,
        oldString: toolInput.old_string || null,
        newString: toolInput.new_string || toolInput.content || null,
        lineInfo: lineInfo
    };

    // Append to edits file
    fs.appendFileSync(EDITS_FILE, JSON.stringify(editRecord) + '\n');

    // Record chat context if transcript path is available
    recordChatContext(state, hookData);
}

function computeLineInfo(filePath, toolName, toolInput) {
    try {
        // Read the file after the edit
        if (!fs.existsSync(filePath)) {
            return null;
        }

        const content = fs.readFileSync(filePath, 'utf8');
        const lines = content.split('\n');

        if (toolName === 'Write') {
            // For Write, the entire file is new content
            const newContent = toolInput.content || '';
            const newLines = newContent.split('\n');
            return {
                startLine: 1,
                endLine: newLines.length,
                linesAdded: newLines.length,
                linesRemoved: 0
            };
        }

        if (toolName === 'Edit') {
            const newString = toolInput.new_string || '';
            const oldString = toolInput.old_string || '';

            // Find where newString appears in the file
            const newStringIndex = content.indexOf(newString);
            if (newStringIndex === -1) {
                return null;
            }

            // Count lines up to the match
            const beforeMatch = content.substring(0, newStringIndex);
            const startLine = beforeMatch.split('\n').length;

            const newLines = newString.split('\n').length;
            const oldLines = oldString.split('\n').length;

            return {
                startLine: startLine,
                endLine: startLine + newLines - 1,
                linesAdded: newLines,
                linesRemoved: oldLines
            };
        }

        return null;
    } catch (e) {
        return null;
    }
}

function recordChatContext(state, hookData) {
    // If transcript path is available in environment, capture chat
    const transcriptPath = process.env.CLAUDE_TRANSCRIPT_PATH;
    if (!transcriptPath || !fs.existsSync(transcriptPath)) {
        return;
    }

    try {
        // Read transcript and extract recent messages
        const transcript = fs.readFileSync(transcriptPath, 'utf8');
        const lines = transcript.trim().split('\n');

        // Get the last few messages (simple approach)
        const recentLines = lines.slice(-5);

        for (const line of recentLines) {
            try {
                const entry = JSON.parse(line);
                if (entry.type === 'message' && entry.message) {
                    const chatRecord = {
                        id: randomUUID(),
                        timestamp: new Date().toISOString(),
                        section: state.currentSection,
                        sessionId: state.sessionId,
                        role: entry.message.role || 'unknown',
                        content: extractContent(entry.message.content),
                        toolCalls: extractToolCalls(entry.message.content)
                    };

                    // Check if this message was already recorded (by content hash)
                    // For simplicity, we'll just append - deduplication happens in web UI
                    fs.appendFileSync(CHAT_FILE, JSON.stringify(chatRecord) + '\n');
                }
            } catch (e) {
                // Skip malformed lines
            }
        }
    } catch (e) {
        // Silently fail
    }
}

function extractContent(content) {
    if (typeof content === 'string') {
        return content;
    }
    if (Array.isArray(content)) {
        return content
            .filter(c => c.type === 'text')
            .map(c => c.text)
            .join('\n');
    }
    return '';
}

function extractToolCalls(content) {
    if (!Array.isArray(content)) {
        return [];
    }
    return content
        .filter(c => c.type === 'tool_use')
        .map(c => c.name);
}
