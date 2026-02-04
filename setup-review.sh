#!/bin/bash
# Usage: ./setup-review.sh /path/to/project
# Installs the code review tracking tool into a project's .claude/ directory

TARGET_PROJECT="$1"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR/review-tool"

if [ -z "$TARGET_PROJECT" ]; then
    echo "Usage: ./setup-review.sh /path/to/project"
    echo ""
    echo "This script installs the code review tracking tool into your project."
    echo "After installation, run /start-review in Claude Code to activate."
    exit 1
fi

# Resolve to absolute path
TARGET_PROJECT="$(cd "$TARGET_PROJECT" 2>/dev/null && pwd)" || {
    echo "Error: Directory '$1' does not exist"
    exit 1
}

echo "Installing review tool to: $TARGET_PROJECT/.claude/"

# Create .claude directory if needed
mkdir -p "$TARGET_PROJECT/.claude"

# Copy skills
echo "  Copying skills..."
mkdir -p "$TARGET_PROJECT/.claude/skills"
cp -r "$SOURCE_DIR/skills/"* "$TARGET_PROJECT/.claude/skills/"

# Copy hooks
echo "  Copying hooks..."
mkdir -p "$TARGET_PROJECT/.claude/hooks"
cp -r "$SOURCE_DIR/hooks/"* "$TARGET_PROJECT/.claude/hooks/"

# Merge settings.json (or create if doesn't exist)
echo "  Configuring settings..."
if [ -f "$TARGET_PROJECT/.claude/settings.json" ]; then
    # Merge hook configs with existing settings
    node "$SCRIPT_DIR/merge-settings.js" \
        "$TARGET_PROJECT/.claude/settings.json" \
        "$SOURCE_DIR/settings.json"
else
    cp "$SOURCE_DIR/settings.json" "$TARGET_PROJECT/.claude/settings.json"
fi

echo ""
echo "✓ Review tool installed successfully!"
echo ""
echo "Next steps:"
echo "  1. Open Claude Code in your project: cd $TARGET_PROJECT && claude"
echo "  2. Run /start-review to activate review mode"
echo "  3. Use /set-section <number> before making edits"
echo "  4. View results at: cd $SCRIPT_DIR/web && npm run dev"
