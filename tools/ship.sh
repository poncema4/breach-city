#!/bin/sh
# Ships the current branch: tests, build, pull request, merge, clean up. usage: tools/ship.sh "Title" "Body"
set -e
npm run typecheck > /dev/null && npm run build > /dev/null && npx vitest run 2>&1 | grep -E "Tests|FAIL"
b=$(git branch --show-current); [ "$b" != main ]
git push -q -u origin "$b" 2>&1 | grep -v '^remote:' || true
gh pr create --repo poncema4/breach-city --head "$b" --base main --title "$1" --body "$2

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01VxoZZWwaaEcUzox6nvH9bF" | tail -1
gh pr merge "$b" --repo poncema4/breach-city --merge --delete-branch 2>&1 | tail -1
git switch -q main && git pull -q && git log --oneline -1
