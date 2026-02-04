#!/usr/bin/env node
/**
 * PreToolUse hook for code review tracking.
 * Blocks edits when review mode is active but no section is set.
 *
 * When review mode is inactive, all edits pass through silently.
 */

const fs = require('fs');
const path = require('path');

const REVIEW_DIR = '.claude/review';
const STATE_FILE = path.join(REVIEW_DIR, 'state.json');

// Read hook input from stdin
let input = '';
process.stdin.setEncoding('utf8');

process.stdin.on('data', (chunk) => {
    input += chunk;
});

process.stdin.on('end', () => {
    try {
        const hookData = JSON.parse(input);
        const result = checkEditAllowed(hookData);
        console.log(JSON.stringify(result));
    } catch (e) {
        // On error, allow the edit to proceed
        console.log(JSON.stringify({ decision: 'allow' }));
    }
});

function checkEditAllowed(hookData) {
    // Always allow edits to review state files
    const filePath = hookData.tool_input?.file_path || '';
    if (filePath.includes('.claude/review/')) {
        return { decision: 'allow' };
    }

    // Check if state file exists
    if (!fs.existsSync(STATE_FILE)) {
        // Review mode not initialized, allow edit
        return { decision: 'allow' };
    }

    let state;
    try {
        state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    } catch (e) {
        // Can't read state, allow edit
        return { decision: 'allow' };
    }

    // Check if review mode is active
    if (!state.reviewModeActive) {
        // Review mode is not active, allow edit silently
        return { decision: 'allow' };
    }

    // Review mode is active - check if section is set
    if (!state.currentSection) {
        return {
            decision: 'block',
            reason: 'No plan section is currently set. Use /set-section <number> first.\n\nExample: /set-section 1.2'
        };
    }

    // Section is set, allow the edit
    return { decision: 'allow' };
}
