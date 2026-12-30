import type { BiomeId, BossId, SkinId } from './types';
import { getSkinById } from './storage';

const TILE_SIZE = 16;

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function drawMatrix(
  matrix: string[],
  palette: Record<string, string>,
  outlineColor?: string
): HTMLCanvasElement {
  const h = matrix.length;
  const w = matrix[0].length;
  const [canvas, ctx] = createCanvas(w, h);

  if (outlineColor) {
    ctx.fillStyle = outlineColor;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (matrix[y][x] === '.') continue;
        const dirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < w && ny >= 0 && ny < h && matrix[ny][nx] === '.') {
            ctx.fillRect(nx, ny, 1, 1);
          }
        }
      }
    }
  }

  for (let y = 0; y < h; y++) {
    const row = matrix[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || !palette[ch]) continue;
      ctx.fillStyle = palette[ch];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

// 18x20 Cryo-Ranger hero matrices (walk frames)
const HERO_FRAME_0 = [
  '..................',
  '......######......',
  '.....#MMLLMM#.....',
  '....#MLLWWLLM#....',
  '....#M#VVVV#M#....',
  '....#M#VKKV#M#....',
  '.....#MM##MM#.....',
  '....#DDMMMMDD#....',
  '...#DMMLLLLMMD#...',
  '...#DMLVCCVLMD#...',
  '...#DM#MMMM#MD#...',
  '...#DD#DMMB#DD#...',
  '....#.#DDDD#.#....',
  '......#DMMB#......',
  '......#D..D#......',
  '......#M..M#......',
  '......#D..D#......',
  '.....##D..D##.....',
  '..................',
  '..................',
];

// 22x22 Boss: KRYOS — Glacier Warden / Absolute Zero
const BOSS_KRYOS_0 = [
  '....##..........##....',
  '...#WW#..####..#WW#...',
  '..#WLL#.#LLLL#.#LLW#..',
  '..#LCC###CCCC###CCL#..',
  '...#CC#CLLWWLLC#CC#...',
  '..##CC#CMMMMMMC#CC##..',
  '.#LLCC#M#EEEE#M#CCLL#.',
  '.#WCCC#M#EWWB#M#CCCW#.',
  '.#CCCC#M#EEEE#M#CCCC#.',
  '..#BBD#CMMMMMMC#DBB#..',
  '.#LLBBD#CLLLLC#DBBLL#.',
  '#WWLCC#DCWWWWCD#CCLLW#',
  '#LCCC#D#CWEEWC#D#CCCL#',
  '.#BB#D##DCWWCD##D#BB#.',
  '..##.D#DDBBBBDD#D.##..',
  '.....#DDMMMMMMDD#.....',
  '....#DD#DDCCDD#DD#....',
  '....#BB#D#..#D#BB#....',
  '...#CC#.#B..B#.#CC#...',
  '...####.#D..D#.####...',
  '........##..##........',
  '......................',
];

const BOSS_KRYOS_1 = [
  '...##............##...',
  '..#WW#..######..#WW#..',
  '..#LL#.#WWLLWW#.#LL#..',
  '..#CC###CCCCCC###CC#..',
  '...#CC#CLLWWLLC#CC#...',
  '.##CCC#CMMMMMMC#CCC##.',
  '#WLLCC#M#WWWW#M#CCLLW#',
  '.#WCCC#M#WEEW#M#CCCW#.',
  '.#CCCC#M#WWWW#M#CCCC#.',
  '..#BBD#CMMMMMMC#DBB#..',
  '.#LLBBD#CLLLLC#DBBLL#.',
  '.#WLCC#DCWWWWCD#CCLW#.',
  '..#CC#D#CWEEWC#D#CC#..',
  '..#BB#D#DCWWCD#D#BB#..',
  '...#DD#DDBBBBDD#DD#...',
  '....##DDMMMMMMDD##....',
  '.....#D#DDCCDD#D#.....',
  '....#BB#D#..#D#BB#....',
  '....#C##B#..#B##C#....',
  '....###.#D..D#.###....',
  '........##..##........',
  '......................',
];

// 22x22 Boss: VEXOR — Void Rift Warden / Abyssal Overlord
const BOSS_VEXOR_0 = [
  '........######........',
  '......##LLPPPL##......',
  '...###PPLDDDDLPP###...',
  '..#PPDD#DDDDDD#DDPP#..',
  '.#PPL#D#DMMMMD#D#LPP#.',
  '#WLP#D##D#EE#D##D#PLW#',
  '#LP#DD#M#EWWB#M#DD#PL#',
  '#PP#DD#M#EEEE#M#DD#PP#',
  '.#P#DD##DMMMMD##DD#P#.',
  '.#DD#D#PLLLLLLP#D#DD#.',
  '#WPP#D#D#PWWP#D#D#PPW#',
  '#LLP#D#DDPWWPDD#D#PLL#',
  '.#PP#DD#DMMMMD#DD#PP#.',
  '..#P##D#PP..PP#D##P#..',
  '...##.D#P#..#P#D.##...',
  '......#PP#..#PP#......',
  '.....#L#P#..#P#L#.....',
  '....#WP##....##PW#....',
  '....###........###....',
  '......................',
  '......................',
  '......................',
];

const BOSS_VEXOR_1 = [
  '........######........',
  '......##WWPPWW##......',
  '..####PPLDDDDLPP####..',
  '.#WPPDD#DDDDDD#DDPPW#.',
  '#LLP#DD#DMMMMD#DD#PLL#',
  '#PP##D##D#WW#D##D##PP#',
  '.#P#DD#M#WEEW#M#DD#P#.',
  '.#P#DD#M#WWWW#M#DD#P#.',
  '..##DD##DMMMMD##DD##..',
  '..#D#D#PLLLLLLP#D#D#..',
  '.#PP#D#D#PWWP#D#D#PP#.',
  '#WLL#D#DDPWWPDD#D#LLW#',
  '.#PP#DD#DMMMMD#DD#PP#.',
  '..###DD#PP..PP#DD###..',
  '.....#D#P#..#P#D#.....',
  '.....#PP#....#PP#.....',
  '....#L#P#....#P#L#....',
  '...#WP#........#PW#...',
  '...###..........###...',
  '......................',
  '......................',
  '......................',
];

// 22x22 Boss: HELIOS — Solar Sovereign / Supernova Prime
const BOSS_HELIOS_0 = [
  '..##..##..##..##..##..',
  '.#WW##YY##WW##YY##WW#.',
  '..#O##OO##LL##OO##O#..',
  '...##GGBBGGGGGBBGG##..',
  '..#GBDDDDDDDDDDDDBG#..',
  '.#GG#G#CCCCCCCC#G#GG#.',
  '#WO#G#C#OOYYOO#C#G#OW#',
  '#YO#G#C#OYWWYO#C#G#OY#',
  '#WO#G#C#OOYYOO#C#G#OW#',
  '.#GG#G#CCCCCCCC#G#GG#.',
  '..#GB#BDDDDDDDDB#BG#..',
  '.#OG#BBGGWWWWGGBB#GO#.',
  '#WO##BBGGOYYOGGBB##OW#',
  '.#O#.#BGGGGGGGGB#.#O#.',
  '..#..#BDDDDDDDDB#..#..',
  '.....#GBB#..#BBG#.....',
  '....#GGDD#..#DDGG#....',
  '....#WO##....##OW#....',
  '....###........###....',
  '......................',
  '......................',
  '......................',
];

const BOSS_HELIOS_1 = [
  '.##...##..##..##...##.',
  '#WW#.#WW##WW##WW#.#WW#',
  '.#Y###OO#YYYY#OO###Y#.',
  '..##GGBBGGGGGGGBBGG##.',
  '.#GBDDDDDDDDDDDDDDGB#.',
  '#OGG#G#CCYYYYCC#G#GGO#',
  '#YO#G#C#YYWWYY#C#G#OY#',
  '#WW#G#C#YWWWWY#C#G#WW#',
  '#YO#G#C#YYWWYY#C#G#OY#',
  '#OGG#G#CCYYYYCC#G#GGO#',
  '.#GB#BDDDDDDDDDDB#BG#.',
  '.#OG#BBGGWWWWGGBB#GO#.',
  '..###BBGGOYYOGGBB###..',
  '.....#BGGGGGGGGB#.....',
  '....#GBBDDDDDDBBG#....',
  '....#GBB#.##.#BBG#....',
  '...#OGDD#.##.#DDGO#...',
  '...#WW##......##WW#...',
  '...###..........###...',
  '......................',
  '......................',
  '......................',
];

// 22x22 Boss: OMEGA — Sentinel / Eternity Unbound
const BOSS_OMEGA_0 = [
  '..........##..........',
  '........##CC##........',
  '...#...#CMWWMC#...#...',
  '..#M###CMDDDDMC###M#..',
  '.#MM#CCD#PPPP#DCC#MM#.',
  '..##CC#D#PWWP#D#CC##..',
  '...#CD#P#WWWW#P#DC#...',
  '.#M#CD#P#WWWW#P#DC#M#.',
  '#CM#CD#D#PWWP#D#DC#MC#',
  '#WC#CD#DDPPPPDD#DC#CW#',
  '#CM#CC#DDDDDDDD#CC#MC#',
  '.#M##CC#CMMMMC#CC##M#.',
  '..#..#C#CWWWWC#C#..#..',
  '.....#M##CMMC##M#.....',
  '....#PM##D##D##MP#....',
  '...#WP#..#CC#..#PW#...',
  '...###...#MM#...###...',
  '.........#CC#.........',
  '..........##..........',
  '......................',
  '......................',
  '......................',
];

// 22x22 Boss: MALAKOR — Undead Arch-Sorcerer / Harbinger of Souls
const BOSS_MALAKOR_0 = [
  '...#...##.##.##...#...',
  '..#G#.#WW#GG#WW#.#G#..',
  '..#EG##EEGGGGEE##GE#..',
  '.#EE##DWWWWWWWWD##EE#.',
  '.#G#DD#WDDWWDDW#DD#G#.',
  '..#DDD#WWGDDGWW#DDD#..',
  '..#DDD#W#EEEE#W#DDD#..',
  '.#DD#D#W#EWWB#W#D#DD#.',
  '.#DD#D#M#EEEE#M#D#DD#.',
  '#W#DD#DM#WWWW#MD#DD#W#',
  '#G#D#D#DDMGGMDD#D#D#G#',
  '#B#DD#D#GWWWWG#D#DD#B#',
  '.#DD#DD#GEEEEG#DD#DD#.',
  '.#D##D#DDGGGGDD#D##D#.',
  '..#..#DDDDDDDDDD#..#..',
  '.....#DD#GGGG#DD#.....',
  '....#DD##GEEG##DD#....',
  '...#DD#..#GG#..#DD#...',
  '...###...#EE#...###...',
  '.........#DD#.........',
  '..........##..........',
  '......................',
];

const BOSS_MALAKOR_1 = [
  '..#.#..##.##.##..#.#..',
  '.#EG#.#WW#EE#WW#.#GE#.',
  '.#GG###EEWWWWEE###GG#.',
  '#EE#DDDWWWWWWWWDDD#EE#',
  '#G#DDD#WDDWWDDW#DDD#G#',
  '.#DDDD#WWGEEGW#DDDD#..',
  '.#DDDD#W#WWWW#W#DDDD#.',
  '#DD#DD#W#WEEW#W#DD#DD#',
  '#DD#DD#M#WWWW#M#DD#DD#',
  '#E#DD#DM#WWWW#MD#DD#E#',
  '#W#D#D#DDMGGMDD#D#D#W#',
  '#G#DD#D#GEEEEG#D#DD#G#',
  '.#DD#DD#GWWWWG#DD#DD#.',
  '..###D#DDGGGGDD#D###..',
  '.....#DDDDDDDDDD#.....',
  '....#DD#GEEEEG#DD#....',
  '...#DD#.#GWWG#.#DD#...',
  '...#E#..##GG##..#E#...',
  '...###...#EE#...###...',
  '.........#GG#.........',
  '..........##..........',
  '......................',
];

// 22x22 Boss: AURELION — Astral Arbiter / Celestial Ascendant
const BOSS_AURELION_0 = [
  '..##.....####.....##..',
  '.#CY#..##YYYY##..#YC#.',
  '#WCC#.#YYWWWWYY#.#CCW#',
  '#YCC##DGGCCCCGGD##CCY#',
  '.#CC#DGG#WWWW#GGD#CC#.',
  '.#D##DG#CYYYYC#GD##D#.',
  '#WY#DD#C#YWWY#C#DD#YW#',
  '#CY#DD#C#WWWW#C#DD#YC#',
  '#WY#DD#C#YWWY#C#DD#YW#',
  '.#D#DD#GCYYYYCG#DD#D#.',
  '.#CC#DDGGWWWWGGDD#CC#.',
  '#YCC#D#GGCCCCGG#D#CCY#',
  '#WC##D#DGYYYYGD#D##CW#',
  '.#C#.#DDGGGGGGDD#.#C#.',
  '..#..#DD#YYYY#DD#..#..',
  '.....#GG#CCCC#GG#.....',
  '....#GG##D##D##GG#....',
  '...#CY#..#GG#..#YC#...',
  '...###...#YY#...###...',
  '.........#CC#.........',
  '..........##..........',
  '......................',
];

const BOSS_AURELION_1 = [
  '.##..#...####...#..##.',
  '#WC##Y###WWWW###Y##CW#',
  '#YY#C##YYWWWWYY##C#YY#',
  '#CC##DGGYYYYYYGGD##CC#',
  '.#C#DGG#CWWWWC#GGD#C#.',
  '#WY#DD#C#WWWW#C#DD#YW#',
  '#CY#DD#C#YWWY#C#DD#YC#',
  '#WW#DD#C#WWWW#C#DD#WW#',
  '#CY#DD#C#YWWY#C#DD#YC#',
  '#WY#DD#GCYYYYCG#DD#YW#',
  '.#C#DD#GGWWWWGG#DD#C#.',
  '#YC##D#GGCCCCGG#D##CY#',
  '#WW#D##DGYYYYGD##D#WW#',
  '.##..#DDGGGGGGDD#..##.',
  '.....#DD#WWWW#DD#.....',
  '....#GG#CYYYYC#GG#....',
  '...#YC#.#GGGG#.#CY#...',
  '...#W#..##CC##..#W#...',
  '...###...#YY#...###...',
  '.........#WW#.........',
  '..........##..........',
  '......................',
];

const BOSS_OMEGA_1 = [
  '.........####.........',
  '.......##WWWW##.......',
  '..##..#CCMMMMCC#..##..',
  '.#WW##CMMDDDDMMC##WW#.',
  '.#MM#CCD#PPPP#DCC#MM#.',
  '#WC#CC#D#PWWP#D#CC#CW#',
  '#CM#CD#P#WWWW#P#DC#MC#',
  '#WC#CD#P#WWWW#P#DC#CW#',
  '.#M#CD#D#PWWP#D#DC#M#.',
  '..##CD#DDPPPPDD#DC##..',
  '.#M#CC#DDDDDDDD#CC#M#.',
  '#WC##CC#CMMMMC#CC##CW#',
  '.#M..#C#CWWWWC#C#..M#.',
  '.....#M##CMMC##M#.....',
  '....#PM##D##D##MP#....',
  '...#WP#.#WWWW#.#PW#...',
  '...###..##CC##..###...',
  '.........#MM#.........',
  '.........#CC#.........',
  '..........##..........',
  '......................',
  '......................',
];

const HERO_FRAME_1 = [
  '..................',
  '..................',
  '......######......',
  '.....#MMLLMM#.....',
  '....#MLLWWLLM#....',
  '....#M#VVVV#M#....',
  '....#M#VKKV#M#....',
  '.....#MM##MM#.....',
  '....#DDMMMMDD#....',
  '...#DMMLLLLMMD#...',
  '...#DMLVCCVLMD#...',
  '...#DM#MMMM#MD#...',
  '...#DD#DMMB#DD#...',
  '....#.#DDDD#.#....',
  '.....#DMM..D#.....',
  '.....#M#...#M#....',
  '....#D#.....#D#...',
  '....###.....###...',
  '..................',
  '..................',
];

// 16x14 Frost Slime
const SLIME_FRAME_0 = [
  '................',
  '................',
  '......####......',
  '....##LLLL##....',
  '...#LLWWWWLL#...',
  '..#LMMLMMMMML#..',
  '..#LMM#MMMM#L#..',
  '.#BMM#E#MM#E#B#.',
  '.#BMM###MM###B#.',
  '.#BBMMMMMMMMBB#.',
  '.#BBBDMMMMDBBB#.',
  '..##DDDDDDDD##..',
  '....########....',
  '................',
];

const SLIME_FRAME_1 = [
  '................',
  '.....######.....',
  '...##LLLLLL##...',
  '..#LLWWLLLLLL#..',
  '.#LMMLMMMMMML#..',
  '.#LMM#MMMMMM#L#.',
  '.#BMM#E#MM#E#B#.',
  '.#BMM###MM###B#.',
  '.#BBMMMMMMMMBB#.',
  '.#BBMMMMMMMMBB#.',
  '..#BBDMMMMDBB#..',
  '...##DDDDDD##...',
  '.....######.....',
  '................',
];

// 16x18 Void Phantom
const PHANTOM_FRAME_0 = [
  '................',
  '......####......',
  '....##PPPP##....',
  '...#PPLLLLPP#...',
  '..#PDDDDDDDDP#..',
  '..#DD#EEEE#DD#..',
  '..#D#EWWWW#DD#..',
  '..#DD#EEEE#DD#..',
  '..#PDDDDDDDDP#..',
  '...#PPMPPMMP#...',
  '..#PDDMMMMDDP#..',
  '.#PPDMMLLMMDDP#.',
  '.#P#DDMMMMDD#P#.',
  '..##.DD..DD.##..',
  '.....#D..D#.....',
  '....#P#..#P#....',
  '.....#....#.....',
  '................',
];

const PHANTOM_FRAME_1 = [
  '................',
  '......####......',
  '....##PPPP##....',
  '...#PPLLLLPP#...',
  '..#PDDDDDDDDP#..',
  '..#DD#EEEE#DD#..',
  '..#D#EWWWW#DD#..',
  '..#DD#EEEE#DD#..',
  '..#PDDDDDDDDP#..',
  '...#PPMPPMMP#...',
  '..#PDDMMMMDDP#..',
  '.#PPDMMLLMMDDP#.',
  '..#PDDMMMMDDP#..',
  '...#.D#..#D.#...',
  '....#D#..#D#....',
  '.....#....#.....',
  '................',
  '................',
];

// 18x18 Solar Sentinel
const SENTINEL_FRAME_0 = [
  '..................',
  '......##GG##......',
  '....##GWWWWG##....',
  '...#GBBGGGGGBG#...',
  '..#GBDDDDDDDDBG#..',
  '..#GD#GCCCCG#DG#..',
  '.#GB#GCOOOOCG#BG#.',
  '.#GG#GCOYYOCG#GG#.',
  '.#GB#GCOOOOCG#BG#.',
  '..#GD#GCCCCG#DG#..',
  '..#GBBBBBBBBBBG#..',
  '..#G#BBDGGDBB#G#..',
  '...#.#BDDDDD#.#...',
  '....#GBB..BBG#....',
  '....#GDD..DDG#....',
  '....###....###....',
  '..................',
  '..................',
];

const SENTINEL_FRAME_1 = [
  '..................',
  '......##GG##......',
  '....##GOOOOG##....',
  '...#GBBGGGGGBG#...',
  '..#GBDDDDDDDDBG#..',
  '..#GD#GYYYYG#DG#..',
  '.#GB#GCWWWWCG#BG#.',
  '.#GG#GCWWWWCG#GG#.',
  '.#GB#GCWWWWCG#BG#.',
  '..#GD#GYYYYG#DG#..',
  '..#GBBBBBBBBBBG#..',
  '..#G#BBDGGDBB#G#..',
  '...#.#BDDDDD#.#...',
  '.....#GB..BG#.....',
  '....#GDD..DDG#....',
  '....###....###....',
  '..................',
  '..................',
];

// 18x18 Cosmic Astral Drone
const DRONE_FRAME_0 = [
  '........##........',
  '.......#CC#.......',
  '...#..#CMMC#..#...',
  '..#M##CWWWWC##M#..',
  '.#MM#CDDDDDDC#MM#.',
  '..##CD#PPPP#DC##..',
  '...#CD#PWWP#DC#...',
  '.#M#CD#PWWP#DC#M#.',
  '#CM#CD#PPPP#DC#MC#',
  '.#M#CDDDDDDDDC#M#.',
  '...#CC#CCCC#CC#...',
  '..##.C#M##M#C.##..',
  '.#M#..##CC##..#M#.',
  '..#....#MM#....#..',
  '.......#CC#.......',
  '........##........',
  '..................',
  '..................',
];

const DRONE_FRAME_1 = [
  '........##........',
  '.......#PP#.......',
  '......#PWWP#......',
  '...###CMMMMC###...',
  '..#MMC#DDDD#CMM#..',
  '.#CM#D#CCCC#D#MC#.',
  '#CM#CD#CWWC#DC#MC#',
  '.#CM#D#CWWC#D#MC#.',
  '..#MMC#CCCC#CMM#..',
  '...###CDDDDC###...',
  '......#PMMP#......',
  '...#..#PPPP#..#...',
  '..#M#..####..#M#..',
  '...#...#CC#...#...',
  '.......#PP#.......',
  '........##........',
  '..................',
  '..................',
];

// 18x18 Necropolis Crypt — Skeletal Necromancer
const NECRO_FRAME_0 = [
  '.......####.......',
  '.....##BBBB##.....',
  '....#BWWWWWWB#..#.',
  '...#BW#BWWB#WB.#E#',
  '...#BWWBWWBWWB.#G#',
  '...#BW##WW##WB.#E#',
  '....#BBWWWWBB#.#D#',
  '...#DD#GGGG#DD##D#',
  '..#DM#GEEEEG#MD#D#',
  '..#DM#DGGGGD#MD#D#',
  '..#D##DDDDDD##D#D#',
  '...#.#D#EE#D#.#.#.',
  '.....#D#GG#D#.....',
  '.....#DD##DD#.....',
  '....#DD#..#DD#....',
  '....#M#....#M#....',
  '....###....###....',
  '..................',
];

const NECRO_FRAME_1 = [
  '.......####.......',
  '.....##BBBB##.....',
  '....#BWWWWWWB#.#E#',
  '...#BW#BWWB#WB#GWG',
  '...#BWWBWWBWWB.#E#',
  '...#BW##WW##WB.#D#',
  '....#BBWWWWBB#.#D#',
  '...#DD#EEEE#DD##D#',
  '..#DM#GWWWWG#MD#D#',
  '..#DM#DGGGGD#MD#D#',
  '..#D##DDDDDD##D#D#',
  '...#.#D#EE#D#.#.#.',
  '.....#D#GG#D#.....',
  '....#DD#..#DD#....',
  '....#D#....#D#....',
  '....#M#....#M#....',
  '....###....###....',
  '..................',
];

// 18x18 Astral Nexus — Celestial Sentinel
const ASTRAL_FRAME_0 = [
  '.......####.......',
  '..#...#YYYY#...#..',
  '.#C#.#YWWWWY#.#C#.',
  '#CC###DGYYGD###CC#',
  '#CD#DD#CCCC#DD#DC#',
  '.#D#D#CWWWWC#D#D#.',
  '..##D#C#YY#C#D##..',
  '...#D#C#WW#C#D#...',
  '..#DD#C#YY#C#DD#..',
  '.#CC#D#CCCC#D#CC#.',
  '.#CY#DDGGGGDD#YC#.',
  '..##.#D#YY#D#.##..',
  '.....#D#CC#D#.....',
  '.....#DD##DD#.....',
  '....#GD#..#DG#....',
  '....###....###....',
  '..................',
  '..................',
];

const ASTRAL_FRAME_1 = [
  '......######......',
  '.#...#YWWWWY#...#.',
  '#W#.#YYCCCCYY#.#W#',
  '#CC###DGYYGD###CC#',
  '.#D#DD#WWWW#DD#D#.',
  '.#D#D#CYYYYC#D#D#.',
  '..##D#C#WW#C#D##..',
  '...#D#C#WW#C#D#...',
  '..#DD#C#YY#C#DD#..',
  '.#WC#D#CCCC#D#CW#.',
  '.#YY#DDGGGGDD#YY#.',
  '..##.#D#CC#D#.##..',
  '.....#D#YY#D#.....',
  '....#DD#..#DD#....',
  '....#GD#..#DG#....',
  '....###....###....',
  '..................',
  '..................',
];

// 10x12 Cryogon crystal
const CRYOGON_FRAME = [
  '....##....',
  '...#WW#...',
  '..#WLLW#..',
  '.#WCCCCW#.',
  '.#LCCCCB#.',
  '.#LCCCCB#.',
  '.#LBBBBM#.',
  '..#BBBM#..',
  '...#BM#...',
  '....##....',
  '..........',
  '..........',
];

// 10x10 Med crystal (heart cell)
const MED_FRAME = [
  '..........',
  '..##..##..',
  '.#GG##GG#.',
  '#GWGGWGGW#',
  '#GGGGGGMG#',
  '.#GGMMMG#.',
  '..#GMMD#..',
  '...#DD#...',
  '....##....',
  '..........',
];

// Procedural 16x16 biome floor tiles (4 variants per biome)
function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildFloorTiles(biomeId: BiomeId): HTMLCanvasElement[] {
  const tiles: HTMLCanvasElement[] = [];
  for (let v = 0; v < 4; v++) {
    const [canvas, ctx] = createCanvas(TILE_SIZE, TILE_SIZE);
    const rand = seededRand(1000 + v * 317 + biomeId.charCodeAt(0) * 97);

    if (biomeId === 'glacier') {
      // Snowy ice tiles
      ctx.fillStyle = v % 2 === 0 ? '#183852' : '#1b3f5c';
      ctx.fillRect(0, 0, 16, 16);
      // Tile bevel highlights
      ctx.fillStyle = '#255378';
      ctx.fillRect(0, 0, 16, 1);
      ctx.fillRect(0, 0, 1, 16);
      ctx.fillStyle = '#122a3f';
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(15, 0, 1, 16);

      // Snow patches & ice glint
      for (let i = 0; i < 14; i++) {
        const px = 1 + Math.floor(rand() * 14);
        const py = 1 + Math.floor(rand() * 14);
        ctx.fillStyle = rand() > 0.45 ? '#2f6b94' : '#65a9d4';
        ctx.fillRect(px, py, rand() > 0.7 ? 2 : 1, 1);
      }
      if (v === 1) {
        // Subtle ice crack
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(3, 5, 3, 1);
        ctx.fillRect(6, 6, 2, 1);
        ctx.fillRect(8, 7, 1, 2);
      } else if (v === 2) {
        // Snow drift patch
        ctx.fillStyle = '#bae6fd';
        ctx.fillRect(4, 9, 4, 1);
        ctx.fillRect(5, 10, 2, 1);
      }
    } else if (biomeId === 'obsidian') {
      // Dark stone tiles with subtle rune engravings
      ctx.fillStyle = v % 2 === 0 ? '#1b1426' : '#1f172c';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#2d2240';
      ctx.fillRect(0, 0, 16, 1);
      ctx.fillRect(0, 0, 1, 16);
      ctx.fillStyle = '#110c19';
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(15, 0, 1, 16);

      for (let i = 0; i < 12; i++) {
        const px = 1 + Math.floor(rand() * 14);
        const py = 1 + Math.floor(rand() * 14);
        ctx.fillStyle = rand() > 0.5 ? '#281e38' : '#3a2a54';
        ctx.fillRect(px, py, 1, 1);
      }
      if (v === 1) {
        // Purple rune sigil
        ctx.fillStyle = '#7e22ce';
        ctx.fillRect(6, 4, 4, 1);
        ctx.fillRect(5, 5, 1, 4);
        ctx.fillRect(10, 5, 1, 4);
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(7, 6, 2, 2);
      } else if (v === 3) {
        // Cracked obsidian seam
        ctx.fillStyle = '#581c87';
        ctx.fillRect(2, 10, 5, 1);
        ctx.fillRect(7, 11, 3, 1);
      }
    } else if (biomeId === 'solar') {
      // Volcanic gold/ember tiles
      ctx.fillStyle = v % 2 === 0 ? '#2b1610' : '#321912';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#4a2417';
      ctx.fillRect(0, 0, 16, 1);
      ctx.fillRect(0, 0, 1, 16);
      ctx.fillStyle = '#1b0d09';
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(15, 0, 1, 16);

      for (let i = 0; i < 14; i++) {
        const px = 1 + Math.floor(rand() * 14);
        const py = 1 + Math.floor(rand() * 14);
        ctx.fillStyle = rand() > 0.6 ? '#7c3419' : '#4a2013';
        ctx.fillRect(px, py, rand() > 0.75 ? 2 : 1, 1);
      }
      if (v === 2) {
        // Glowing ember crack
        ctx.fillStyle = '#ea580c';
        ctx.fillRect(3, 6, 4, 1);
        ctx.fillRect(7, 7, 3, 1);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(5, 6, 2, 1);
      } else if (v === 1) {
        // Golden trim corner
        ctx.fillStyle = '#b45309';
        ctx.fillRect(2, 2, 3, 1);
        ctx.fillRect(2, 2, 1, 3);
      }
    } else if (biomeId === 'necropolis') {
      // Dark gothic obsidian slabs with spectral emerald cracks & bones
      ctx.fillStyle = v % 2 === 0 ? '#111618' : '#141b1e';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#223136';
      ctx.fillRect(0, 0, 16, 1);
      ctx.fillRect(0, 0, 1, 16);
      ctx.fillStyle = '#090d0e';
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(15, 0, 1, 16);

      for (let i = 0; i < 12; i++) {
        const px = 1 + Math.floor(rand() * 14);
        const py = 1 + Math.floor(rand() * 14);
        ctx.fillStyle = rand() > 0.65 ? '#1f2d2e' : '#2a393c';
        ctx.fillRect(px, py, 1, 1);
      }
      if (v === 1) {
        ctx.fillStyle = '#059669';
        ctx.fillRect(4, 5, 4, 1);
        ctx.fillRect(8, 6, 3, 1);
        ctx.fillStyle = '#34d399';
        ctx.fillRect(6, 5, 2, 1);
      } else if (v === 2) {
        ctx.fillStyle = '#475569';
        ctx.fillRect(5, 10, 4, 1);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(6, 10, 2, 1);
      } else if (v === 3) {
        ctx.fillStyle = '#10b981';
        ctx.fillRect(7, 4, 2, 1);
        ctx.fillRect(6, 5, 1, 2);
        ctx.fillRect(9, 5, 1, 2);
        ctx.fillStyle = '#6ee7b7';
        ctx.fillRect(7, 6, 2, 1);
      }
    } else if (biomeId === 'astral') {
      // Starlight-indigo crystal platforms with golden-cyan inlay
      ctx.fillStyle = v % 2 === 0 ? '#111433' : '#15193f';
      ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#28306d';
      ctx.fillRect(0, 0, 16, 1);
      ctx.fillRect(0, 0, 1, 16);
      ctx.fillStyle = '#080a1f';
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(15, 0, 1, 16);

      for (let i = 0; i < 10; i++) {
        const px = 1 + Math.floor(rand() * 14);
        const py = 1 + Math.floor(rand() * 14);
        const roll = rand();
        ctx.fillStyle =
          roll > 0.85 ? '#fde047' : roll > 0.55 ? '#67e8f9' : '#4338ca';
        ctx.fillRect(px, py, 1, 1);
      }
      if (v === 1) {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(7, 4, 2, 1);
        ctx.fillRect(6, 5, 1, 2);
        ctx.fillRect(9, 5, 1, 2);
        ctx.fillRect(7, 7, 2, 1);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(7, 5, 2, 2);
      } else if (v === 3) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(3, 10, 5, 1);
        ctx.fillRect(8, 9, 3, 1);
      }
    } else {
      // Infinity Space starfield tiles
      ctx.fillStyle = v % 2 === 0 ? '#0d0c24' : '#100e2b';
      ctx.fillRect(0, 0, 16, 16);
      // Subtle astral grid border
      ctx.fillStyle = '#201b4d';
      ctx.fillRect(0, 0, 16, 1);
      ctx.fillRect(0, 0, 1, 16);
      ctx.fillStyle = '#08071a';
      ctx.fillRect(0, 15, 16, 1);
      ctx.fillRect(15, 0, 1, 16);

      // Tiny star specks
      for (let i = 0; i < 8; i++) {
        const px = 1 + Math.floor(rand() * 14);
        const py = 1 + Math.floor(rand() * 14);
        const roll = rand();
        ctx.fillStyle =
          roll > 0.85 ? '#f0abfc' : roll > 0.6 ? '#67e8f9' : '#4f46e5';
        ctx.fillRect(px, py, 1, 1);
      }
      if (v === 3) {
        // Cosmic cross glint
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(8, 6, 1, 3);
        ctx.fillRect(7, 7, 3, 1);
      }
    }

    tiles.push(canvas);
  }
  return tiles;
}

// Biome obstacles / props
function buildObstacleSprite(biomeId: BiomeId): HTMLCanvasElement {
  if (biomeId === 'glacier') {
    // Glowing frost crystal cluster
    const mat = [
      '.......##.......',
      '......#WW#......',
      '.....#WLLW#.....',
      '....#WLCCLW#....',
      '..##WLCWWCLW##..',
      '.#WWLCCCCCCLW#..',
      '.#LCLCCCCBCLW#..',
      '.#LCBBCCBBCCW#..',
      '.#LBBBCBBBCBW#..',
      '..#DBBBBBBBD#...',
      '.##DDBBBBDDD##..',
      '#WWDDMMMMMDDWW#.',
      '#LLLDDDDDDDDLL#.',
      '.###DDDDDDDD###.',
      '....########....',
      '................',
    ];
    return drawMatrix(mat, {
      '#': '#0c4a6e',
      W: '#f0f9ff',
      L: '#bae6fd',
      C: '#38bdf8',
      B: '#0284c7',
      D: '#075985',
      M: '#1e3a5f',
    });
  }

  if (biomeId === 'obsidian') {
    // Purple energy pillar
    const mat = [
      '.....######.....',
      '....#PPPPPP#....',
      '...#PPLLLLPP#...',
      '...#PDDDDDDP#...',
      '....#DMMMMD#....',
      '....#DMGGMD#....',
      '....#DGWWGD#....',
      '....#DMGGMD#....',
      '....#DMMMMD#....',
      '....#DGPPGD#....',
      '....#DMGGMD#....',
      '...#PDDDDDDP#...',
      '..#PPDDDDDDPP#..',
      '..#DDDDDDDDDD#..',
      '..############..',
      '................',
    ];
    return drawMatrix(mat, {
      '#': '#0f071c',
      P: '#6b21a8',
      L: '#a855f7',
      D: '#241838',
      M: '#3b2459',
      G: '#d8b4fe',
      W: '#faf5ff',
    });
  }

  if (biomeId === 'solar') {
    // Volcanic basalt vent with molten core
    const mat = [
      '....########....',
      '..##DDDDDDDD##..',
      '.#DDBBBBBBBBDD#.',
      '.#DBOOOOOOOOBD#.',
      '#DBOYYYYYYYYOBD#',
      '#DBOYWWWWWWYOBD#',
      '#DBOYWYYYYWYOBD#',
      '#DBOYYYYYYYYOBD#',
      '.#DBOOOOOOOOOB#.',
      '.#DDBBMMMMBBDD#.',
      '.#DDMMDDDDMMDD#.',
      '..#DDDDDDDDDD#..',
      '..#DDMMOOMMDD#..',
      '...##DDDDDD##...',
      '.....######.....',
      '................',
    ];
    return drawMatrix(mat, {
      '#': '#1c0a05',
      D: '#3b180e',
      B: '#5c2414',
      M: '#8a3418',
      O: '#ea580c',
      Y: '#facc15',
      W: '#fef9c3',
    });
  }

  if (biomeId === 'necropolis') {
    // Gothic obsidian soul-brazier burning with spectral emerald fire
    const mat = [
      '.......##.......',
      '......#EE#......',
      '.....#EWWG#.....',
      '....#EGWWEG#....',
      '....#EGEEGG#....',
      '...##GGGGGG##...',
      '..#DDMMMMMMDD#..',
      '..#D#DDDDDD#D#..',
      '...#DMBBBBM#D...',
      '....#DMMMMD#....',
      '....#DBGGMD#....',
      '...#DDMMMMDD#...',
      '..#DDDDDDDDDD#..',
      '..#DBMMMMMMBD#..',
      '..############..',
      '................',
    ];
    return drawMatrix(mat, {
      '#': '#050809',
      D: '#1e293b',
      M: '#334155',
      B: '#475569',
      G: '#059669',
      E: '#34d399',
      W: '#d1fae5',
    });
  }

  if (biomeId === 'astral') {
    // Celestial crystal pylon with glowing golden runic ring
    const mat = [
      '......####......',
      '.....#YYYY#.....',
      '....#YWWWWY#....',
      '..##C#YCCY#C##..',
      '.#YYCCDDDDCCYY#.',
      '.#C#DDCCCCDD#C#.',
      '..##D#CWWC#D##..',
      '....#DCWWCD#....',
      '...#YDCCCCDY#...',
      '..#Y#DDCCDD#Y#..',
      '..##DDMMMMDD##..',
      '...#DMBBBBMD#...',
      '..#DDMMMMMMDD#..',
      '..#DDDDDDDDDD#..',
      '...##########...',
      '................',
    ];
    return drawMatrix(mat, {
      '#': '#07091c',
      D: '#1e1b4b',
      M: '#312e81',
      B: '#4338ca',
      C: '#38bdf8',
      Y: '#facc15',
      W: '#fef9c3',
    });
  }

  // Infinity Space floating asteroid platform
  const mat = [
    '.....######.....',
    '...##MMMMMM##...',
    '..#MMLLLLLLMM#..',
    '.#MLDDDDDDDDLM#.',
    '.#MDDDCCCLLDDM#.',
    '#MDDCWWWWCCDDDM#',
    '#MDDDCCCCPDDM#..',
    '#MMDDDDPPDDDM#..',
    '.#MMDDPPPPDDM#..',
    '.#MMDDBBBBDDM#..',
    '..#MMBBBBBBM#...',
    '...#DD#CC#D#....',
    '....##.PP.##....',
    '.......CC.......',
    '................',
    '................',
  ];
  return drawMatrix(mat, {
    '#': '#09061a',
    M: '#312e81',
    L: '#6366f1',
    D: '#1e1b4b',
    B: '#151236',
    C: '#38bdf8',
    P: '#d946ef',
    W: '#f0abfc',
  });
}

// Biome-themed tall 22x34 destructible Sniper Watchtower
function buildWatchtowerSprite(biomeId: BiomeId): HTMLCanvasElement {
  const mat = [
    '..###..####..####..###',
    '..#LL##LLLL##LLLL##LL#',
    '..#MMLLMMMMMMMMMMLLMM#',
    '..#DDGGGGGGGGGGGGGGDD#',
    '.##DDDDDDDDDDDDDDDDDD##',
    '.#MMMMMMMMMMMMMMMMMMMM#',
    '..###DD..##GG##..DD###',
    '....#MD.#MDDDDM#.DM#..',
    '....#MD.#D#GG#D#.DM#..',
    '....#MD..##DD##..DM#..',
    '....#MD#M..##..M#DM#..',
    '....#MDD#.#GG#.#DDM#..',
    '....#MD.#M#..#M#.DM#..',
    '....#MD..##DD##..DM#..',
    '...##MD.#M#GG#M#.DM##.',
    '...#MMD.#D#..#D#.DMM#.',
    '...#MDD..##DD##..DDM#.',
    '...#MD#M..#GG#..M#DM#.',
    '...#MDD#.#D##D#.#DDM#.',
    '...#MD.#M#GGGG#M#.DM#.',
    '...#MD..##DDDD##..DM#.',
    '..##MD#M..####..M#DM##',
    '..#MMD#.#MDDDDM#.#DMM#',
    '..#MDD..#D#GG#D#..DDM#',
    '..#MD#M..##DD##..M#DM#',
    '..#MDD#...#GG#...#DDM#',
    '.##MMDDDDDDDDDDDDDDMM##',
    '.#LLLLMMMMMMMMMMMMLLLL#',
    '.#DDDDDDDDDDDDDDDDDDDD#',
    '.#MMDDDDDDGGGGDDDDDDMM#',
    '.#DDDDDDDDDDDDDDDDDDDD#',
    '.######################',
    '.......................',
    '.......................',
  ];

  const palettes: Record<BiomeId, Record<string, string>> = {
    glacier: {
      '#': '#041a2b',
      L: '#bae6fd',
      M: '#0ea5e9',
      D: '#075985',
      G: '#38bdf8',
    },
    obsidian: {
      '#': '#090312',
      L: '#d8b4fe',
      M: '#581c87',
      D: '#241438',
      G: '#c084fc',
    },
    solar: {
      '#': '#1c0904',
      L: '#fde047',
      M: '#9a3412',
      D: '#431407',
      G: '#f97316',
    },
    necropolis: {
      '#': '#050809',
      L: '#cbd5e1',
      M: '#334155',
      D: '#0f172a',
      G: '#34d399',
    },
    astral: {
      '#': '#06081a',
      L: '#fef08a',
      M: '#312e81',
      D: '#1e1b4b',
      G: '#38bdf8',
    },
    infinity: {
      '#': '#040212',
      L: '#f0abfc',
      M: '#312e81',
      D: '#151236',
      G: '#67e8f9',
    },
  };

  return drawMatrix(mat, palettes[biomeId]);
}

export interface SpriteBank {
  heroBySkin: Record<SkinId, HTMLCanvasElement[]>;
  enemies: Record<BiomeId, HTMLCanvasElement[]>;
  enemiesElite: Record<BiomeId, HTMLCanvasElement[]>;
  bosses: Record<BossId, { form1: HTMLCanvasElement[]; form2: HTMLCanvasElement[] }>;
  floors: Record<BiomeId, HTMLCanvasElement[]>;
  obstacles: Record<BiomeId, HTMLCanvasElement>;
  watchtowers: Record<BiomeId, HTMLCanvasElement>;
  cryogon: HTMLCanvasElement;
  medCell: HTMLCanvasElement;
}

let cachedBank: SpriteBank | null = null;

export function getSpriteBank(): SpriteBank {
  if (cachedBank) return cachedBank;

  const heroBySkin = {} as Record<SkinId, HTMLCanvasElement[]>;
  (
    [
      'cryo',
      'glacier_paladin',
      'void_phantom',
      'solar_core',
      'cosmic_infinity',
      'lich_sovereign',
      'starforged_seraph',
    ] as SkinId[]
  ).forEach((skinId) => {
    const skin = getSkinById(skinId);
    const pal: Record<string, string> = {
      '#': '#050a14',
      D: skin.armorDark,
      M: skin.armorMid,
      L: skin.armorLight,
      B: skin.armorDark,
      V: skin.visor,
      K: '#ffffff',
      C: skin.bladeEdge,
      W: skin.bladeCore,
    };
    heroBySkin[skinId] = [drawMatrix(HERO_FRAME_0, pal), drawMatrix(HERO_FRAME_1, pal)];
  });

  const makeSlime = (elite: boolean) => {
    const pal = elite
      ? {
          '#': '#0f172a',
          L: '#e0f2fe',
          W: '#ffffff',
          M: '#0284c7',
          B: '#0369a1',
          D: '#082f49',
          E: '#facc15',
        }
      : {
          '#': '#082f49',
          L: '#7dd3fc',
          W: '#e0f2fe',
          M: '#0ea5e9',
          B: '#0284c7',
          D: '#0369a1',
          E: '#f0f9ff',
        };
    return [drawMatrix(SLIME_FRAME_0, pal), drawMatrix(SLIME_FRAME_1, pal)];
  };

  const makePhantom = (elite: boolean) => {
    const pal = elite
      ? {
          '#': '#090312',
          P: '#f43f5e',
          L: '#fda4af',
          D: '#1e1033',
          M: '#581c87',
          E: '#fde047',
          W: '#ffffff',
        }
      : {
          '#': '#0a0414',
          P: '#9333ea',
          L: '#d8b4fe',
          D: '#1c102e',
          M: '#4c1d95',
          E: '#f0abfc',
          W: '#ffffff',
        };
    return [drawMatrix(PHANTOM_FRAME_0, pal), drawMatrix(PHANTOM_FRAME_1, pal)];
  };

  const makeSentinel = (elite: boolean) => {
    const pal = elite
      ? {
          '#': '#120504',
          G: '#fde047',
          B: '#b91c1c',
          D: '#450a0a',
          C: '#fb923c',
          O: '#ef4444',
          Y: '#fef08a',
          W: '#ffffff',
        }
      : {
          '#': '#170a05',
          G: '#f59e0b',
          B: '#9a3412',
          D: '#431407',
          C: '#fb923c',
          O: '#ea580c',
          Y: '#fde047',
          W: '#fef9c3',
        };
    return [drawMatrix(SENTINEL_FRAME_0, pal), drawMatrix(SENTINEL_FRAME_1, pal)];
  };

  const makeDrone = (elite: boolean) => {
    const pal = elite
      ? {
          '#': '#04030f',
          C: '#f472b6',
          M: '#fb7185',
          D: '#1e1b4b',
          P: '#38bdf8',
          W: '#ffffff',
        }
      : {
          '#': '#050412',
          C: '#38bdf8',
          M: '#a855f7',
          D: '#1e1b4b',
          P: '#e879f9',
          W: '#f0f9ff',
        };
    return [drawMatrix(DRONE_FRAME_0, pal), drawMatrix(DRONE_FRAME_1, pal)];
  };

  const makeNecro = (elite: boolean) => {
    const pal = elite
      ? {
          '#': '#050809',
          B: '#64748b',
          W: '#f8fafc',
          D: '#0f172a',
          M: '#334155',
          G: '#10b981',
          E: '#a7f3d0',
        }
      : {
          '#': '#060a0b',
          B: '#94a3b8',
          W: '#e2e8f0',
          D: '#111827',
          M: '#1f2937',
          G: '#059669',
          E: '#34d399',
        };
    return [drawMatrix(NECRO_FRAME_0, pal), drawMatrix(NECRO_FRAME_1, pal)];
  };

  const makeAstral = (elite: boolean) => {
    const pal = elite
      ? {
          '#': '#07061a',
          Y: '#fef08a',
          W: '#ffffff',
          C: '#38bdf8',
          D: '#1e1b4b',
          G: '#eab308',
        }
      : {
          '#': '#060819',
          Y: '#facc15',
          W: '#fef9c3',
          C: '#22d3ee',
          D: '#1e1b4b',
          G: '#ca8a04',
        };
    return [drawMatrix(ASTRAL_FRAME_0, pal), drawMatrix(ASTRAL_FRAME_1, pal)];
  };

  cachedBank = {
    heroBySkin,
    enemies: {
      glacier: makeSlime(false),
      obsidian: makePhantom(false),
      solar: makeSentinel(false),
      necropolis: makeNecro(false),
      astral: makeAstral(false),
      infinity: makeDrone(false),
    },
    enemiesElite: {
      glacier: makeSlime(true),
      obsidian: makePhantom(true),
      solar: makeSentinel(true),
      necropolis: makeNecro(true),
      astral: makeAstral(true),
      infinity: makeDrone(true),
    },
    bosses: {
      kryos: {
        form1: [
          drawMatrix(BOSS_KRYOS_0, {
            '#': '#041a2b',
            W: '#f0f9ff',
            L: '#7dd3fc',
            C: '#38bdf8',
            M: '#0284c7',
            B: '#0369a1',
            D: '#0c4a6e',
            E: '#38bdf8',
          }),
          drawMatrix(BOSS_KRYOS_1, {
            '#': '#041a2b',
            W: '#f0f9ff',
            L: '#7dd3fc',
            C: '#38bdf8',
            M: '#0284c7',
            B: '#0369a1',
            D: '#0c4a6e',
            E: '#38bdf8',
          }),
        ],
        form2: [
          drawMatrix(BOSS_KRYOS_0, {
            '#': '#021226',
            W: '#ffffff',
            L: '#e0f2fe',
            C: '#22d3ee',
            M: '#0891b2',
            B: '#2563eb',
            D: '#172554',
            E: '#fef08a',
          }),
          drawMatrix(BOSS_KRYOS_1, {
            '#': '#021226',
            W: '#ffffff',
            L: '#e0f2fe',
            C: '#22d3ee',
            M: '#0891b2',
            B: '#2563eb',
            D: '#172554',
            E: '#fef08a',
          }),
        ],
      },
      vexor: {
        form1: [
          drawMatrix(BOSS_VEXOR_0, {
            '#': '#090314',
            W: '#faf5ff',
            L: '#d8b4fe',
            P: '#9333ea',
            M: '#581c87',
            D: '#1e1033',
            E: '#f0abfc',
            B: '#a855f7',
          }),
          drawMatrix(BOSS_VEXOR_1, {
            '#': '#090314',
            W: '#faf5ff',
            L: '#d8b4fe',
            P: '#9333ea',
            M: '#581c87',
            D: '#1e1033',
            E: '#f0abfc',
            B: '#a855f7',
          }),
        ],
        form2: [
          drawMatrix(BOSS_VEXOR_0, {
            '#': '#0d0112',
            W: '#ffffff',
            L: '#f5d0fe',
            P: '#e879f9',
            M: '#be123c',
            D: '#24072b',
            E: '#fb7185',
            B: '#fde047',
          }),
          drawMatrix(BOSS_VEXOR_1, {
            '#': '#0d0112',
            W: '#ffffff',
            L: '#f5d0fe',
            P: '#e879f9',
            M: '#be123c',
            D: '#24072b',
            E: '#fb7185',
            B: '#fde047',
          }),
        ],
      },
      helios: {
        form1: [
          drawMatrix(BOSS_HELIOS_0, {
            '#': '#180804',
            W: '#fef9c3',
            Y: '#facc15',
            O: '#f97316',
            G: '#d97706',
            C: '#fb923c',
            L: '#fde047',
            B: '#9a3412',
            D: '#431407',
          }),
          drawMatrix(BOSS_HELIOS_1, {
            '#': '#180804',
            W: '#fef9c3',
            Y: '#facc15',
            O: '#f97316',
            G: '#d97706',
            C: '#fb923c',
            L: '#fde047',
            B: '#9a3412',
            D: '#431407',
          }),
        ],
        form2: [
          drawMatrix(BOSS_HELIOS_0, {
            '#': '#1f0303',
            W: '#ffffff',
            Y: '#fef08a',
            O: '#ef4444',
            G: '#f59e0b',
            C: '#facc15',
            L: '#ffffff',
            B: '#991b1b',
            D: '#450a0a',
          }),
          drawMatrix(BOSS_HELIOS_1, {
            '#': '#1f0303',
            W: '#ffffff',
            Y: '#fef08a',
            O: '#ef4444',
            G: '#f59e0b',
            C: '#facc15',
            L: '#ffffff',
            B: '#991b1b',
            D: '#450a0a',
          }),
        ],
      },
      malakor: {
        form1: [
          drawMatrix(BOSS_MALAKOR_0, {
            '#': '#040a08',
            W: '#e2e8f0',
            B: '#94a3b8',
            D: '#0f172a',
            M: '#1e293b',
            G: '#059669',
            E: '#34d399',
          }),
          drawMatrix(BOSS_MALAKOR_1, {
            '#': '#040a08',
            W: '#e2e8f0',
            B: '#94a3b8',
            D: '#0f172a',
            M: '#1e293b',
            G: '#059669',
            E: '#34d399',
          }),
        ],
        form2: [
          drawMatrix(BOSS_MALAKOR_0, {
            '#': '#020b08',
            W: '#f0fdf4',
            B: '#6ee7b7',
            D: '#022c22',
            M: '#065f46',
            G: '#10b981',
            E: '#a7f3d0',
          }),
          drawMatrix(BOSS_MALAKOR_1, {
            '#': '#020b08',
            W: '#f0fdf4',
            B: '#6ee7b7',
            D: '#022c22',
            M: '#065f46',
            G: '#10b981',
            E: '#a7f3d0',
          }),
        ],
      },
      aurelion: {
        form1: [
          drawMatrix(BOSS_AURELION_0, {
            '#': '#06081a',
            W: '#fef9c3',
            Y: '#facc15',
            C: '#38bdf8',
            G: '#b45309',
            D: '#1e1b4b',
          }),
          drawMatrix(BOSS_AURELION_1, {
            '#': '#06081a',
            W: '#fef9c3',
            Y: '#facc15',
            C: '#38bdf8',
            G: '#b45309',
            D: '#1e1b4b',
          }),
        ],
        form2: [
          drawMatrix(BOSS_AURELION_0, {
            '#': '#08051c',
            W: '#ffffff',
            Y: '#fef08a',
            C: '#67e8f9',
            G: '#f59e0b',
            D: '#312e81',
          }),
          drawMatrix(BOSS_AURELION_1, {
            '#': '#08051c',
            W: '#ffffff',
            Y: '#fef08a',
            C: '#67e8f9',
            G: '#f59e0b',
            D: '#312e81',
          }),
        ],
      },
      omega: {
        form1: [
          drawMatrix(BOSS_OMEGA_0, {
            '#': '#040212',
            W: '#f0f9ff',
            C: '#38bdf8',
            M: '#a855f7',
            P: '#e879f9',
            D: '#1e1b4b',
          }),
          drawMatrix(BOSS_OMEGA_1, {
            '#': '#040212',
            W: '#f0f9ff',
            C: '#38bdf8',
            M: '#a855f7',
            P: '#e879f9',
            D: '#1e1b4b',
          }),
        ],
        form2: [
          drawMatrix(BOSS_OMEGA_0, {
            '#': '#070116',
            W: '#ffffff',
            C: '#67e8f9',
            M: '#f472b6',
            P: '#facc15',
            D: '#312e81',
          }),
          drawMatrix(BOSS_OMEGA_1, {
            '#': '#070116',
            W: '#ffffff',
            C: '#67e8f9',
            M: '#f472b6',
            P: '#facc15',
            D: '#312e81',
          }),
        ],
      },
    },
    floors: {
      glacier: buildFloorTiles('glacier'),
      obsidian: buildFloorTiles('obsidian'),
      solar: buildFloorTiles('solar'),
      necropolis: buildFloorTiles('necropolis'),
      astral: buildFloorTiles('astral'),
      infinity: buildFloorTiles('infinity'),
    },
    obstacles: {
      glacier: buildObstacleSprite('glacier'),
      obsidian: buildObstacleSprite('obsidian'),
      solar: buildObstacleSprite('solar'),
      necropolis: buildObstacleSprite('necropolis'),
      astral: buildObstacleSprite('astral'),
      infinity: buildObstacleSprite('infinity'),
    },
    watchtowers: {
      glacier: buildWatchtowerSprite('glacier'),
      obsidian: buildWatchtowerSprite('obsidian'),
      solar: buildWatchtowerSprite('solar'),
      necropolis: buildWatchtowerSprite('necropolis'),
      astral: buildWatchtowerSprite('astral'),
      infinity: buildWatchtowerSprite('infinity'),
    },
    cryogon: drawMatrix(CRYOGON_FRAME, {
      '#': '#083344',
      W: '#f0f9ff',
      L: '#a5f3fc',
      C: '#22d3ee',
      B: '#06b6d4',
      M: '#0891b2',
    }),
    medCell: drawMatrix(MED_FRAME, {
      '#': '#052e16',
      W: '#f0fdf4',
      G: '#4ade80',
      M: '#16a34a',
      D: '#14532d',
    }),
  };

  return cachedBank;
}
