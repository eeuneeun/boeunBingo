import { writeFileSync } from 'node:fs';

const versions = await (
  await fetch('https://ddragon.leagueoflegends.com/api/versions.json')
).json();
const v = versions[0];
const res = await (
  await fetch(
    `https://ddragon.leagueoflegends.com/cdn/${v}/data/ko_KR/champion.json`,
  )
).json();

const keys = Object.values(res.data)
  .map((c) => Number(c.key))
  .sort((a, b) => a - b);

writeFileSync(
  'src/game/champions.data.ts',
  `// Data Dragon ${v}\nexport const CHAMPION_KEYS: number[] = ${JSON.stringify(keys)};\n`,
);
console.log(`${keys.length}명 저장 (버전 ${v})`);
