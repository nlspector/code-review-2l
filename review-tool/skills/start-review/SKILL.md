---
name: start-review
description: Activate code review tracking mode
user_invocable: true
arguments:
  - name: plan_path
    description: Optional path to the plan markdown file
    required: false
---

# Start Review Mode

This skill activates review mode for tracking which plan sections correspond to which code changes.

## Instructions

When the user runs `/start-review`, you must:

1. Create the review directory if it doesn't exist:
   ```bash
   mkdir -p .claude/review
   ```

2. Initialize or update the state file `.claude/review/state.json` with:
   ```json
   {
     "reviewModeActive": true,
     "currentSection": null,
     "planFilePath": "<plan_path argument if provided, otherwise null>",
     "sessionId": "<generate a unique ID>",
     "lastUpdated": "<current ISO timestamp>"
   }
   ```

3. If a `plan_path` argument was provided, resolve it to an absolute path and store it.

4. Confirm to the user that review mode is now active.

5. **CRITICAL**: From this point forward, you MUST follow these rules:

---

## REVIEW MODE RULES

You are now in **REVIEW MODE**. All edits will be tracked by plan section.

### Plan Format Requirements

Your implementation plans MUST use numbered markdown headers:
- `## 1. Section Title`
- `### 1.1. Subsection Title`
- `### 1.2. Another Subsection`
- `#### 1.2.1. Deeper nesting is supported`

### Before Making Edits

**BEFORE making any Edit or Write**, you MUST run:
```
/set-section <number>
```

Example: `/set-section 1.2`

If you try to edit without setting a section, the edit will be blocked.

### When Switching Sections

When you move to working on a different part of the plan:
1. Run `/set-section <new-number>` for the new section
2. Then proceed with edits

### When Fixing Bugs in Previous Sections

If you need to return to fix a bug or issue in a section you worked on earlier:
1. Run `/set-section <that-section-number>` first
2. Make your fixes
3. Run `/set-section <current-section>` to return to where you were

### When Done

Run `/end-review` to deactivate tracking. Your edit history will be preserved for viewing in the web UI.

---

## Example Workflow

```
User: /start-review ./plan.md
Claude: Review mode activated! Plan file set to /path/to/plan.md
        Remember to use /set-section <number> before making edits.

User: Let's start implementing section 1
Claude: /set-section 1
        Now working on section 1. Making edits...

User: Now do section 2
Claude: /set-section 2
        Now working on section 2. Making edits...

User: There's a bug in section 1
Claude: /set-section 1
        Fixing the bug in section 1...
        /set-section 2
        Back to section 2...

User: All done!
Claude: /end-review
        Review mode deactivated. View your review at the web UI.
```
