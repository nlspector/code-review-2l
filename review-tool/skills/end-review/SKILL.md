---
name: end-review
description: Deactivate code review tracking mode
user_invocable: true
---

# End Review Mode

This skill deactivates review mode and stops tracking edits by plan section.

## Instructions

When the user runs `/end-review`, you must:

1. Read the current state from `.claude/review/state.json`

2. Update the state file to set `reviewModeActive` to `false`:
   ```json
   {
     "reviewModeActive": false,
     "currentSection": "<preserved from before>",
     "planFilePath": "<preserved from before>",
     "sessionId": "<preserved from before>",
     "lastUpdated": "<current ISO timestamp>"
   }
   ```

3. Confirm to the user that review mode is deactivated.

4. Let them know that their edit history is preserved in `.claude/review/` and can be viewed in the web UI.

## Example Response

```
Review mode deactivated.

Your edit tracking data has been saved to .claude/review/ and includes:
- X edits across Y sections
- Chat history for each section

To view your code review, run the web interface:
  cd /path/to/code-review-2l/web && npm run dev
```

Note: You no longer need to use `/set-section` before making edits. Edits will proceed normally without tracking.
