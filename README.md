# token-radar-jessen

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/JessenReinhart/token-radar-jessen/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/JessenReinhart/token-radar-jessen/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A Node 22 TypeScript entry for the [make.fun token-radar-01 bounty](https://make.fun/bounty/token-radar-01).

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input input/snapshot.json
```

Reads the sealed snapshot at `../input/snapshot.json` (or `--input <file>`), scores every pre-token protocol, and writes `board.json`, `data.js`, the dashboard, screenshots, and `dossier.json` to the output directory.
