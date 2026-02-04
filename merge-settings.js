#!/usr/bin/env node
/**
 * Merges review tool hook configurations into existing project settings.
 * Usage: node merge-settings.js <existing-settings.json> <review-tool-settings.json>
 */

const fs = require('fs');

const existingPath = process.argv[2];
const reviewToolPath = process.argv[3];

if (!existingPath || !reviewToolPath) {
    console.error('Usage: node merge-settings.js <existing-settings.json> <review-tool-settings.json>');
    process.exit(1);
}

// Read both files
let existing = {};
let reviewTool = {};

try {
    existing = JSON.parse(fs.readFileSync(existingPath, 'utf8'));
} catch (e) {
    console.error(`Error reading existing settings: ${e.message}`);
    process.exit(1);
}

try {
    reviewTool = JSON.parse(fs.readFileSync(reviewToolPath, 'utf8'));
} catch (e) {
    console.error(`Error reading review tool settings: ${e.message}`);
    process.exit(1);
}

// Merge hooks object (format: hooks is an object with PreToolUse, PostToolUse arrays)
function mergeHooks(existingHooks = {}, newHooks = {}) {
    const merged = { ...existingHooks };

    for (const hookType of ['PreToolUse', 'PostToolUse']) {
        if (newHooks[hookType]) {
            if (!merged[hookType]) {
                merged[hookType] = [];
            }

            for (const newEntry of newHooks[hookType]) {
                // Check if a hook with the same matcher already exists
                const existsIndex = merged[hookType].findIndex(entry =>
                    entry.matcher === newEntry.matcher
                );

                if (existsIndex === -1) {
                    // No conflict, add the new hook entry
                    merged[hookType].push(newEntry);
                } else {
                    // Entry with same matcher exists, merge the hooks array
                    const existingEntry = merged[hookType][existsIndex];
                    for (const hook of newEntry.hooks || []) {
                        const hookExists = existingEntry.hooks?.some(h =>
                            h.type === hook.type && h.command === hook.command
                        );
                        if (!hookExists) {
                            existingEntry.hooks = existingEntry.hooks || [];
                            existingEntry.hooks.push(hook);
                        }
                    }
                }
            }
        }
    }

    return merged;
}

// Merge the settings
const merged = {
    ...existing,
    hooks: mergeHooks(existing.hooks, reviewTool.hooks)
};

// Write back
fs.writeFileSync(existingPath, JSON.stringify(merged, null, 2) + '\n');
console.log(`  Merged settings into ${existingPath}`);
