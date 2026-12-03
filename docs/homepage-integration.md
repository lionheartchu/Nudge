# Local homepage review

Run `PLAID_MOCK=1 npm run dev -- --host 127.0.0.1 --port 4196 --strictPort` from Nudge-rev. The public route uses the editorial Context Lens by default. In development, compare `/?lens=a#feature` and `/?lens=b#feature`. Both use the same surrounding sections and product entry handlers.

The hero offers Plaid Sandbox and Alex’s sample workspace. With the local mock enabled, the connection uses the existing fixture picker. Study links continue to use their own welcome screens.

The Product Overview currently shows the approved recorded Compare workspace. After Mature M1 is approved, refresh the two captures in `public/assets/homepage/compare-workspace*.webp` at their existing aspect ratio. The entrance choreography lives in `src/views/Homepage.tsx` and is independent of those captures.
