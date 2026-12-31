# 2027 Habit Tracker, web app

Next.js 16, React 19, Tailwind CSS 4, shadcn/ui and Phosphor icons. No login. Everything is saved in the browser, apart from the daily totals that members of a group see.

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

## Groups

Everything works without this, except the Groups page. Groups need a Postgres database that every member's app can reach. Put its address in `.env.local`, or in the settings of wherever the app is hosted:

```bash
DATABASE_URL=postgres://user:password@host/database?sslmode=verify-full
```

`verify-full` makes the app check that it is really talking to your database. Leave it out for a database on your own computer.

The live app is at https://habit-tracker-2027-sug3.onrender.com, and every push to its branch updates it. On Render it is a Node web service with `web` as its root folder, `npm ci --include=dev && npm run build` to build and `npm start` to run. Run one copy only, because the limits on group requests are counted in memory.

The tables are created the first time a group is used. Someone who joins gets a secret that stays in their browser and stands in for a login, so clearing the browser data means joining again under a new name.

## How it is organised

| Folder | Contents |
|---|---|
| `src/core` | All the rules as plain TypeScript, with no React or browser code, so the React Native app can reuse them |
| `src/lib` | The saved store, hooks and small browser helpers |
| `src/components` | Shared pieces. `ui` holds the shadcn/ui components |
| `src/app` | One folder per page. `api/groups` answers the group requests |
| `src/server` | The groups database. Only the server loads it |
| `preview` | The one-file preview: sample data and small stand-ins for the Next.js parts it cannot use. The pages come from `src`, so there is nothing to keep in step |

## Rules worth knowing

- **A day ends at 3 AM** by default (change it in Settings), so a 12:20 AM bedtime counts for the evening before.
- **Success rate** is days done out of days planned. A past day with nothing logged counts as missed. Today only counts once it is logged.
- **Prayers** count one by one: 4 of 5 is 80% of that day. A streak needs all five.
- **A percentage reward** unlocks the moment enough days are done. 70% of January is 22 of 31 nights, so it can unlock on the 22nd. It stays claimable after the month ends.
- **A group's leaderboard** compares minutes of kept time blocks, focus minutes and habit success. Overlapping blocks count once, and blocks with the bed icon do not count. Members see names and daily totals only, never what a habit or block is called.
- **Saved data** is checked when it loads. If it cannot be read, a copy is kept and can be downloaded.
