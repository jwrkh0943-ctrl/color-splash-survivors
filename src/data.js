// 캐릭터, 무기, 저장 데이터 관리
window.GameData = (() => {
  const HEROES = [
    {
      id: 'pipi',
      name: '피피 (토끼 화가)',
      rarity: 'COMMON',
      img: 'assets/chars/hero_pipi.png',
      startWeapon: 'hammer',
      passive: '기본 무기: 🔨 대왕 뿅망치 · 색칠 범위 +15%',
      spdMult: 1.0,
      atkMult: 1.0,
      paintBonus: 1.15,
      color: 0xff4d8d,
    },
    {
      id: 'berry',
      name: '베리 (딸기 고양이)',
      rarity: 'RARE',
      img: 'assets/chars/hero_berry.png',
      startWeapon: 'bubble',
      passive: '기본 무기: 🫧 비눗방울 총 · 이동속도 +15%',
      spdMult: 1.15,
      atkMult: 1.08,
      paintBonus: 1.2,
      color: 0x00b4ff,
    },
    {
      id: 'star',
      name: '별이 (별빛 곰돌이)',
      rarity: 'EPIC',
      img: 'assets/chars/hero_star.png',
      startWeapon: 'roller',
      passive: '기본 무기: 🖌️ 무지개 롤러 · 공격력 +22%',
      spdMult: 1.08,
      atkMult: 1.22,
      paintBonus: 1.35,
      color: 0xffd400,
    },
    {
      id: 'aurora',
      name: '오로라 (S급 우주 요정)',
      rarity: 'LEGENDARY',
      img: 'assets/chars/hero_aurora.png',
      startWeapon: 'popcorn',
      passive: '기본 무기: 🍿 팝콘 폭탄 · 공속 +25% & 피버 충전 1.5배!',
      spdMult: 1.2,
      atkMult: 1.35,
      paintBonus: 1.5,
      color: 0xa855f7,
    },
  ];

  const WEAPONS = {
    hammer: {
      id: 'hammer',
      icon: '🔨',
      name: '대왕 뿅망치',
      evoName: '👑 황금 기가 뿅망치',
      desc: '머리 위에서 거대한 뿅망치가 내려찍어 주변을 넓게 색칠해요!',
    },
    bubble: {
      id: 'bubble',
      icon: '🫧',
      name: '비눗방울 총',
      evoName: '🌈 버블 파티 캐논',
      desc: '통통 튀는 비눗방울로 귀여운 먹물들을 가두고 퐁! 터뜨려요.',
    },
    roller: {
      id: 'roller',
      icon: '🖌️',
      name: '무지개 롤러',
      evoName: '🎡 슈퍼 무지개 믹서',
      desc: '주위를 빙글빙글 돌며 적을 밀어내고 바닥을 쉴 새 없이 칠해요!',
    },
    duck: {
      id: 'duck',
      icon: '🦆',
      name: '튜브 오리 부메랑',
      evoName: '🦢 황금 오리 편대',
      desc: '꽥꽥 날아가 적을 튕기며 돌아오는 귀여운 러버덕!',
    },
    popcorn: {
      id: 'popcorn',
      icon: '🍿',
      name: '팝콘 폭탄',
      evoName: '🎇 메가 카라멜 폭죽',
      desc: '터질 때마다 고소한 팝콘탄이 4방향으로 2차 폭발해요!',
    },
  };

  const PALETTE = [0xff4d8d, 0x00b4ff, 0xffd400, 0x10d998, 0xa855f7, 0xff7a00];

  const DEFAULT_SAVE = {
    coins: 250,
    gems: 350, // 첫 접속 유저가 뽑기 3번 바로 체험 가능!
    pity: 0,
    unlocked: ['pipi'],
    heroLevels: { pipi: 1, berry: 1, star: 1, aurora: 1 },
    selectedHero: 'pipi',
    upgrades: { atk: 0, spd: 0, magnet: 0, greed: 0 },
    bestTime: 0,
    bestPaint: 0,
    passClaims: [],
    starterClaimed: false,
  };

  const KEY = 'color_splash_save_v1';
  let save = null;

  const load = () => {
    try {
      const raw = localStorage.getItem(KEY);
      save = raw ? { ...DEFAULT_SAVE, ...JSON.parse(raw) } : { ...DEFAULT_SAVE };
    } catch {
      save = { ...DEFAULT_SAVE };
    }
    return save;
  };

  const persist = () => {
    if (!save) load();
    localStorage.setItem(KEY, JSON.stringify(save));
  };

  load();

  return {
    HEROES,
    WEAPONS,
    PALETTE,
    getSave: () => save,
    persist,
    getHero: (id) => HEROES.find((h) => h.id === id) || HEROES[0],
  };
})();
