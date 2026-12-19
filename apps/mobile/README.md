# Last Football on the phone

Expo app (Android, iOS). It shows the game and asks the server: no rules and no database access here,
only `https://www.lastfootball.pl/api/v1`. Plan: `docs/implementation/MOBILE-APP-01-PLAN.md`.

This folder is not an npm workspace of the repository, because React Native needs its own versions of
React and TypeScript. Install and run it here:

```bash
npm ci
npm start          # needs a development build: in-app purchases do not run in Expo Go
npm run typecheck
npm test
```

`EXPO_PUBLIC_API_URL` points a build at another server. Native folders are generated
(`npx expo prebuild`) and not committed.
