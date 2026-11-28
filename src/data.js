// 캐릭터, 무기, 스테이지, 퀘스트, 도감, 비밀, 저장 데이터 관리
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
      passive: '고유 무기: 🍿 팝콘 폭탄 · 공속 +25% & 피버 충전 1.5배!',
      spdMult: 1.2,
      atkMult: 1.35,
      paintBonus: 1.5,
      color: 0xa855f7,
    },
    {
      id: 'coco',
      name: '코코 (레몬 병아리)',
      rarity: 'RARE',
      img: 'assets/chars/hero_coco.png',
      startWeapon: 'lemon',
      passive: '고유 무기: 🍋 레몬 물총 · 빠른 연사 & 이속 +12%',
      spdMult: 1.12,
      atkMult: 1.12,
      paintBonus: 1.25,
      color: 0xfacc15,
    },
    {
      id: 'momo',
      name: '모모 (복숭아 판다)',
      rarity: 'EPIC',
      img: 'assets/chars/hero_momo.png',
      startWeapon: 'balloon',
      passive: '고유 무기: 🎈 무지개 풍선 · 넓은 범위 팡! 폭발',
      spdMult: 1.06,
      atkMult: 1.24,
      paintBonus: 1.35,
      color: 0xfb7185,
    },
    {
      id: 'luna',
      name: '루나 (달빛 여우)',
      rarity: 'EPIC',
      img: 'assets/chars/hero_luna.png',
      startWeapon: 'note',
      passive: '고유 무기: 🎵 별빛 음표 · 음표 파동 & 쿨감 +15%',
      spdMult: 1.16,
      atkMult: 1.2,
      paintBonus: 1.3,
      color: 0xc084fc,
    },
    {
      id: 'shine',
      name: '샤인 (S급 무지개 유니콘)',
      rarity: 'LEGENDARY',
      img: 'assets/chars/hero_shine.png',
      startWeapon: 'prism',
      passive: '고유 무기: 🌈 프리즘 빔 · 전방위 무지개 광선!',
      spdMult: 1.24,
      atkMult: 1.4,
      paintBonus: 1.6,
      color: 0xf472b6,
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
    lemon: {
      id: 'lemon',
      icon: '🍋',
      name: '레몬 물총',
      evoName: '🍹 상큼 스파클링 캐논',
      desc: '상큼한 레몬 물줄기를 빠른 속도로 연사해 먹물을 씻어내요!',
    },
    balloon: {
      id: 'balloon',
      icon: '🎈',
      name: '무지개 풍선',
      evoName: '🎪 카니발 빅뱅 풍선',
      desc: '둥실둥실 떠오르다 팡! 터지며 넓은 범위의 바닥을 칠해요!',
    },
    note: {
      id: 'note',
      icon: '🎵',
      name: '별빛 음표',
      evoName: '🎶 천상의 심포니 링',
      desc: '신나는 음표 파동이 사방으로 퍼지며 먹물들을 밀어내요!',
    },
    prism: {
      id: 'prism',
      icon: '🌈',
      name: '프리즘 빔',
      evoName: '✨ 슈프림 오로라 레이저',
      desc: '무지개 빛 광선이 화면을 가로지르며 먹물을 한 줄로 녹여요!',
    },
    fan: {
      id: 'fan',
      icon: '🎨',
      name: '붓바람 부채',
      evoName: '🌪️ 레인보우 태풍 붓',
      desc: '커다란 붓을 휘둘러 부채꼴 물감 바람을 날려 보내요!',
    },
  };

  const MOBS = [
    { id: 'mob_ink', name: '꼬마 먹물 슬라임', img: 'assets/chars/mob_ink.png', desc: '통통 튀며 다가오는 기본 먹물 요정!' },
    { id: 'mob_dust', name: '먼지 뭉치', img: 'assets/chars/mob_dust.png', desc: '빠른 속도로 몰려오는 장난꾸러기 먼지!' },
    { id: 'mob_octo', name: '먹물 문어', img: 'assets/chars/mob_octo.png', desc: '색칠된 바닥을 지우려는 개구쟁이 문어!' },
    { id: 'mob_boss', name: '왕관 먹물 대왕', img: 'assets/chars/mob_boss.png', desc: '45초마다 등장하는 거대 보스! 처치 시 💎 대량 드롭!' },
  ];

  const STAGES = [
    {
      id: 'meadow',
      num: 1,
      icon: '🌿',
      name: '파스텔 초원',
      lobbyBg: 'assets/lobby_bg.png',
      desc: '부드러운 풀밭 위에서 물감 놀이를 시작해요!',
      bgA: 0xf7fde8,
      bgB: 0xecf8d0,
      dot: 0xd9f99d,
      enemyMult: 1.0,
      rewardMult: 1.0,
      unlockType: 'free',
      unlockText: '기본 해금',
      skipGems: 0,
    },
    {
      id: 'beach',
      num: 2,
      icon: '🏖️',
      name: '버블 해변',
      lobbyBg: 'assets/bg_beach.png',
      desc: '시원한 모래사장! 보상 1.4배 UP!',
      bgA: 0xfff8e1,
      bgB: 0xe0f7fa,
      dot: 0x99f6e4,
      enemyMult: 1.35,
      rewardMult: 1.4,
      unlockType: 'paint15',
      unlockText: '최고 색칠 15% 달성',
      skipGems: 80,
    },
    {
      id: 'candy',
      num: 3,
      icon: '🍭',
      name: '캔디 왕국',
      lobbyBg: 'assets/bg_candy.png',
      desc: '달콤하지만 강한 먹물 군단! 보상 1.8배 UP!',
      bgA: 0xfff0f6,
      bgB: 0xfde2ff,
      dot: 0xf9a8d4,
      enemyMult: 1.75,
      rewardMult: 1.8,
      unlockType: 'boss2',
      unlockText: '보스 누적 2회 처치',
      skipGems: 150,
    },
    {
      id: 'cosmos',
      num: 4,
      icon: '🌌',
      name: '네온 코스모스',
      lobbyBg: 'assets/bg_cosmos.png',
      desc: '최종 아뜰리에! 💎과 🪙 보상 2.5배 폭발!',
      bgA: 0x1e1b4b,
      bgB: 0x2e1065,
      dot: 0x8b5cf6,
      enemyMult: 2.3,
      rewardMult: 2.5,
      unlockType: 'time90',
      unlockText: '캔디 왕국 90초 생존',
      skipGems: 250,
    },
  ];

  const QUESTS = [
    { id: 'q_paint5', title: '첫 물감 5% 색칠하기', icon: '🎨', target: 5, stat: 'bestPaint', rewardGems: 100, rewardCoins: 0 },
    { id: 'q_kill30', title: '먹물 30마리 처치하기', icon: '🫧', target: 30, stat: 'totalKills', rewardGems: 0, rewardCoins: 300 },
    { id: 'q_fever1', title: '무지개 피버 1회 발동', icon: '🌈', target: 1, stat: 'totalFevers', rewardGems: 120, rewardCoins: 100 },
    { id: 'q_boss1', title: '왕관 먹물 대왕 1회 처치', icon: '👑', target: 1, stat: 'totalBossKills', rewardGems: 200, rewardCoins: 200 },
    { id: 'q_paint25', title: '한 판에 25% 색칠 달성', icon: '🖌️', target: 25, stat: 'bestPaint', rewardGems: 300, rewardCoins: 300 },
    { id: 'q_kill150', title: '먹물 150마리 누적 처치', icon: '💥', target: 150, stat: 'totalKills', rewardGems: 150, rewardCoins: 800 },
    { id: 'q_hero2', title: '영웅 2명 이상 보유하기', icon: '🦸', target: 2, stat: 'heroCount', rewardGems: 150, rewardCoins: 200 },
    { id: 'q_vip', title: '아뜰리에 VIP 또는 패키지 체험', icon: '💎', target: 1, stat: 'shopCount', rewardGems: 500, rewardCoins: 500 },
  ];

  const SECRETS = [
    {
      id: 'sec_nohit',
      title: '무적의 붓놀림',
      hint: '전투 시작 후 피격 없이 45초 생존하기',
      bonus: '영구 공속 +10%',
      rewardGems: 200,
    },
    {
      id: 'sec_boss3',
      title: '대왕 사냥꾼',
      hint: '누적 보스 3회 처치하기',
      bonus: '영구 공격력 +15%',
      rewardGems: 300,
    },
    {
      id: 'sec_paint40',
      title: '무지개 정복자',
      hint: '한 판에 바닥 40% 이상 색칠하기',
      bonus: '영구 색칠 범위 +20%',
      rewardGems: 400,
    },
    {
      id: 'sec_code_pickle',
      title: '피클의 비밀 주문',
      hint: '비밀 주문 입력: PICKLE',
      bonus: '보석 300개 + 코인 1,000개 즉시 증정!',
      rewardGems: 300,
    },
    {
      id: 'sec_code_100m',
      title: '전설의 아뜰리에 코드',
      hint: '비밀 주문 입력: COLOR100',
      bonus: '전설 보석 500개 즉시 증정!',
      rewardGems: 500,
    },
  ];

  const PALETTE = [0xff4d8d, 0x00b4ff, 0xffd400, 0x10d998, 0xa855f7, 0xff7a00];

  const DEFAULT_SAVE = {
    coins: 250,
    gems: 350,
    pity: 0,
    unlocked: ['pipi'],
    heroLevels: { pipi: 1, berry: 1, star: 1, aurora: 1 },
    selectedHero: 'pipi',
    selectedStage: 'meadow',
    unlockedStages: ['meadow'],
    upgrades: { atk: 0, spd: 0, magnet: 0, greed: 0 },
    bestTime: 0,
    bestPaint: 0,
    candyBestTime: 0,
    totalKills: 0,
    totalBossKills: 0,
    totalFevers: 0,
    shopCount: 0,
    firstChargeUsed: false,
    vipActive: false,
    passClaims: [],
    questClaims: [],
    secretsUnlocked: [],
    discoveredMobs: [],
    discoveredWeapons: ['hammer'],
    starterClaimed: false,
    dailyClaimed: false,
  };

  const KEY = 'color_splash_save_v3';
  let save = null;

  const load = () => {
    try {
      const raw = localStorage.getItem(KEY) || localStorage.getItem('color_splash_save_v1');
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
    MOBS,
    STAGES,
    QUESTS,
    SECRETS,
    PALETTE,
    getSave: () => save,
    persist,
    getHero: (id) => HEROES.find((h) => h.id === id) || HEROES[0],
    getStage: (id) => STAGES.find((s) => s.id === id) || STAGES[0],
  };
})();
