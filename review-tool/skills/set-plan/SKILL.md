---
name: set-plan
description: Set the path to the plan markdown file for the review
user_invocable: true
arguments:
  - name: plan_path
    description: Path to the plan markdown file
    required: true
---

# Set Plan

This skill sets the path to the plan markdown file being implemented. This links the edit tracking data to a specific plan for viewing in the web UI.

## Instructions

When the user runs `/set-plan <path>`, you must:

1. Resolve the path to an absolute path

2. Verify the file exists:
   - If it doesn't exist, warn the user but still set the path (they may create it later)

3. Check if the review directory exists, create if needed:
   ```bash
   mkdir -p .claude/review
   ```

4. Update `.claude/review/state.json`:
   ```json
   {
     "reviewModeActive": <current value or false>,
     "currentSection": <current value or null>,
     "planFilePath": "<absolute path to plan file>",
     "sessionId": "<current value or generate new>",
     "lastUpdated": "<current ISO timestamp>"
   }
   ```

5. Confirm to the user that the plan file is set.

## Example Responses

**File exists:**
```
Plan file set to: /Users/name/project/PLAN.md
The web UI will use this file to display the plan structure alongside your edits.
```

**File doesn't exist:**
```
⚠️ File not found: /Users/name/project/PLAN.md
Plan path has been set anyway - the file will be used once created.
```

## Usage Notes

- The plan file should be a markdown file with numbered headers
- Example plan structure:
  ```markdown
  # My Implementation Plan

  ## 1. Setup
  Description of setup tasks...

  ### 1.1. Install Dependencies
  Details...

  ### 1.2. Configure Environment
  Details...

  ## 2. Core Implementation
  Description...

  ### 2.1. Create Data Models
  Details...
  ```

- The web UI will parse these headers to create a navigable tree
- Each section can be clicked to see the edits and chat associated with it
