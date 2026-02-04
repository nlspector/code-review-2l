---
name: set-section
description: Set the current plan section for edit tracking
user_invocable: true
arguments:
  - name: section_number
    description: The section number (e.g., "1", "1.2", "2.3.1")
    required: true
---

# Set Section

This skill sets the current plan section for tracking subsequent edits.

## Instructions

When the user (or you) runs `/set-section <number>`, you must:

1. Validate the section number format:
   - Must be numbers separated by dots: `1`, `1.2`, `2.3.1`, etc.
   - If invalid format, show an error and do not update

2. Check if review mode is active by reading `.claude/review/state.json`:
   - If `reviewModeActive` is false or the file doesn't exist, warn the user:
     "Review mode is not active. Run /start-review first to enable edit tracking."
   - Still update the section (in case they're about to start review mode)

3. Update `.claude/review/state.json`:
   ```json
   {
     "reviewModeActive": <current value>,
     "currentSection": "<the section number>",
     "planFilePath": "<preserved>",
     "sessionId": "<preserved>",
     "lastUpdated": "<current ISO timestamp>"
   }
   ```

4. Confirm to the user which section is now active.

## Valid Section Number Examples

- `1` - Top-level section
- `1.2` - Subsection
- `1.2.3` - Sub-subsection
- `2.1.4.2` - Deeply nested section

## Invalid Section Numbers

- `1.` - Trailing dot
- `.1` - Leading dot
- `1..2` - Double dots
- `1.a` - Non-numeric
- `section-1` - Non-numeric

## Example Responses

**Success:**
```
Now working on section 1.2
All subsequent edits will be tracked under this section.
```

**Invalid format:**
```
Invalid section number format: "1.a"
Section numbers must be numeric, separated by dots (e.g., "1.2.3")
```

**Review mode not active:**
```
⚠️ Review mode is not active. Run /start-review first to enable edit tracking.
Section set to 1.2, but edits won't be tracked until review mode is started.
```
