# 2027 Habit Tracker, web app

Next.js 16, React 19, Tailwind CSS 4, shadcn/ui and Phosphor icons. No login and no server: everything is saved in the browser.

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` then `npm start` | Production build, which also works offline |
| `npm run preview` | Builds the whole app into one file, `preview/dist/index.html`, for looking at it inside a Claude chat |
| `npm test` | Tests for the habit, reward, goal and time block rules |
| `npm run typecheck` / `npm run lint` | Code checks |

## How it is organised

| Folder | Contents |
|---|---|
| `src/core` | All the rules as plain TypeScript, with no React or browser code, so the React Native app can reuse them |
| `src/lib` | The saved store, hooks and small browser helpers |
| `src/components` | Shared pieces. `ui` holds the shadcn/ui components |
| `src/app` | One folder per page |
| `preview` | The one-file preview: sample data and small stand-ins for the Next.js parts it cannot use. The pages come from `src`, so there is nothing to keep in step |

## Rules worth knowing

- **A day ends at 3 AM** by default (change it in Settings), so a 12:20 AM bedtime counts for the evening before.
- **Success rate** is days done out of days planned. A past day with nothing logged counts as missed. Today only counts once it is logged.
- **A good day** is one with 70% or more of its habits done. The activity graph on Today and Year uses its two strongest colours for good days, and the last one only when everything is done.
- **Prayers** count one by one: 4 of 5 is 80% of that day. A streak needs all five.
- **A percentage reward** unlocks the moment enough days are done. 70% of January is 22 of 31 nights, so it can unlock on the 22nd. It stays claimable after the month ends.
- **Saved data** is checked when it loads. If it cannot be read, a copy is kept and can be downloaded.
