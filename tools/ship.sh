#!/bin/sh
# Ships the current branch: tests, build, pull request, merge, clean up. usage: tools/ship.sh "Title" "Body"
set -e
mkdir -p media; npm run typecheck > media/types.log 2>&1 & a=$!; npm run build > media/build.log 2>&1 & b=$!; npx vitest run > media/test.log 2>&1 || { grep -E "FAIL|Assert|Tests" media/test.log | head; exit 1; }
wait $a || { head media/types.log; exit 1; }; wait $b || { tail -5 media/build.log; exit 1; }; grep -E "Tests" media/test.log
br=$(git branch --show-current); [ "$br" != main ]
git push -q -u origin "$br" 2>&1 | grep -v '^remote:' || true
gh pr create --repo poncema4/breach-city --head "$br" --base main --title "$1" --body "$2

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01VxoZZWwaaEcUzox6nvH9bF" | tail -1
gh pr merge "$br" --repo poncema4/breach-city --merge --delete-branch 2>&1 | tail -1
git switch -q main && git pull -q && git log --oneline -1
