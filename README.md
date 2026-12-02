# Tessera — open source demo

Tessera is an issue tracker and documentation workspace (projects, boards, backlog, timeline, docs, planning and a knowledge vault). This build is **demo-only**: there are no accounts and no server database. Everything you create is saved in your own browser.

## Run it yourself

```bash
git clone https://github.com/OpenWeb-Project/tessera.git tessera
cd tessera
bun install   # or: npm install
bun run dev   # or: npm run dev
```

Open http://localhost:8080. No environment variables or keys are needed.

## Where things live

- `src/lib/tessera/store.ts` — the app's data, saved to the browser's local storage
- `src/lib/tessera/seed.ts` — the sample demo workspace
- `src/routes/` — pages
- `src/components/tessera/` — app screens
- `src/lib/tessera/cloud/` — unused reference code for an optional hosted backend; not wired into the demo

## Resetting

Use **Reset demo data** in the banner at the top to restore the sample workspace.

## License

Released under the [MIT License](LICENSE).

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup and pull request guidance.
