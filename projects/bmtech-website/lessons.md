# Lessons

One line each, newest last.

- The VS Code `/proxy/` URL breaks Next.js assets; view the app through an SSH tunnel instead.
- Tests must not write into `src/`: a concurrent `next build` type-checks those files and fails (fixed by moving the boundary test to a temp dir).
- `next dev` appends generated rule blocks to CLAUDE.md; review them before committing.
- Lighthouse CI needs `CHROME_PATH` set to Playwright's Chromium on this workstation.
