# BMTech website variants: A Proof Ledger, B Live Lab, C Guided Advisor

Three versions of the BMTech site built on the same content, tools and facts. They differ in structure and flow, and all three use the same visual language (the Guided Advisor look). One Vite and React single-page app serves them at `/a/`, `/b/` and `/c/`, and a showcase page at `/showcase/`.

This folder is self-contained: it has its own `package.json`, and it does not import from the Next.js concepts next to it.

```bash
npm ci
npm run dev        # http://127.0.0.1:5180/a/  (also /b/, /c/, /showcase/)
npm run typecheck
npm run build      # static output in dist/
```

Build under a sub-path with `BASE_PREFIX=/some/path npm run build`. Lead forms are mocks: nothing is sent anywhere unless the `VITE_*` endpoints in `.env.example` are set. Portfolio entries and project figures are labelled placeholders until real, approved projects are supplied.
