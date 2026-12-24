// 캐릭터, 무기, 스테이지, 퀘스트, 도감, 비밀, 아르카나, 저장 데이터 관리
window.GameData = (() => {
  const HEROES = [
    {
      id: 'pipi',
      name: '피피 (토끼 화가)',
      name_en: 'Pipi (Rabbit Painter)',
      rarity: 'COMMON',
      img: 'assets/chars/hero_pipi.png',
      startWeapon: 'hammer',
      passive: '기본 무기: 🔨 대왕 뿅망치 · 색칠 범위 +15%',
      passive_en: 'Starter: 🔨 Mega Mallet · Paint area +15%',
      spdMult: 1.0,
      atkMult: 1.0,
      paintBonus: 1.15,
      color: 0xff4d8d,
    },
    {
      id: 'berry',
      name: '베리 (딸기 고양이)',
      name_en: 'Berry (Strawberry Cat)',
      rarity: 'RARE',
      img: 'assets/chars/hero_berry.png',
      startWeapon: 'bubble',
      passive: '기본 무기: 🫧 비눗방울 총 · 이동속도 +15%',
      passive_en: 'Starter: 🫧 Bubble Gun · Move speed +15%',
      spdMult: 1.15,
      atkMult: 1.08,
      paintBonus: 1.2,
      color: 0x00b4ff,
    },
    {
      id: 'star',
      name: '별이 (별빛 곰돌이)',
      name_en: 'Byeol (Starlight Cub)',
      rarity: 'EPIC',
      img: 'assets/chars/hero_star.png',
      startWeapon: 'roller',
      passive: '기본 무기: 🖌️ 무지개 롤러 · 공격력 +22%',
      passive_en: 'Starter: 🖌️ Rainbow Roller · Attack +22%',
      spdMult: 1.08,
      atkMult: 1.22,
      paintBonus: 1.35,
      color: 0xffd400,
    },
    {
      id: 'aurora',
      name: '오로라 (S급 우주 요정)',
      name_en: 'Aurora (S-tier Space Fairy)',
      rarity: 'LEGENDARY',
      img: 'assets/chars/hero_aurora.png',
      startWeapon: 'popcorn',
      passive: '고유 무기: 🍿 팝콘 폭탄 · 공속 +25% & 피버 충전 1.5배!',
      passive_en: 'Unique: 🍿 Popcorn Bomb · +25% attack speed & 1.5x fever charge!',
      spdMult: 1.2,
      atkMult: 1.35,
      paintBonus: 1.5,
      color: 0xa855f7,
    },
    {
      id: 'coco',
      name: '코코 (레몬 병아리)',
      name_en: 'Coco (Lemon Chick)',
      rarity: 'RARE',
      img: 'assets/chars/hero_coco.png',
      startWeapon: 'lemon',
      passive: '고유 무기: 🍋 레몬 물총 · 빠른 연사 & 이속 +12%',
      passive_en: 'Unique: 🍋 Lemon Squirt · Rapid fire & +12% move speed',
      spdMult: 1.12,
      atkMult: 1.12,
      paintBonus: 1.25,
      color: 0xfacc15,
    },
    {
      id: 'momo',
      name: '모모 (복숭아 판다)',
      name_en: 'Momo (Peach Panda)',
      rarity: 'EPIC',
      img: 'assets/chars/hero_momo.png',
      startWeapon: 'balloon',
      passive: '고유 무기: 🎈 무지개 풍선 · 넓은 범위 팡! 폭발',
      passive_en: 'Unique: 🎈 Rainbow Balloon · Wide pop! explosion',
      spdMult: 1.06,
      atkMult: 1.24,
      paintBonus: 1.35,
      color: 0xfb7185,
    },
    {
      id: 'luna',
      name: '루나 (달빛 여우)',
      name_en: 'Luna (Moonlight Fox)',
      rarity: 'EPIC',
      img: 'assets/chars/hero_luna.png',
      startWeapon: 'note',
      passive: '고유 무기: 🎵 별빛 음표 · 음표 파동 & 쿨감 +15%',
      passive_en: 'Unique: 🎵 Starlight Note · Note waves & +15% cooldown cut',
      spdMult: 1.16,
      atkMult: 1.2,
      paintBonus: 1.3,
      color: 0xc084fc,
    },
    {
      id: 'shine',
      name: '샤인 (S급 무지개 유니콘)',
      name_en: 'Shine (S-tier Rainbow Unicorn)',
      rarity: 'LEGENDARY',
      img: 'assets/chars/hero_shine.png',
      startWeapon: 'prism',
      passive: '고유 무기: 🌈 프리즘 빔 · 전방위 무지개 광선!',
      passive_en: 'Unique: 🌈 Prism Beam · All-direction rainbow laser!',
      spdMult: 1.24,
      atkMult: 1.4,
      paintBonus: 1.6,
      color: 0xf472b6,
    },
    {
      id: 'penguin',
      name: '펭구 (눈싸움 펭귄)',
      name_en: 'Pengu (Snowball Penguin)',
      rarity: 'RARE',
      img: 'assets/chars/hero_penguin.png',
      startWeapon: 'snowball',
      passive: '고유 무기: ❄️ 눈덩이 포탄 · 적중 시 빙결 슬로우!',
      passive_en: 'Unique: ❄️ Snowball Cannon · Freezing slow on hit!',
      spdMult: 1.1,
      atkMult: 1.15,
      paintBonus: 1.28,
      color: 0x38bdf8,
    },
    {
      id: 'dino',
      name: '디노 (별모자 공룡)',
      name_en: 'Dino (Star-hat Dino)',
      rarity: 'EPIC',
      img: 'assets/chars/hero_dino.png',
      startWeapon: 'meteor',
      passive: '고유 무기: ☄️ 미니 별똥별 · 하늘에서 광역 낙하!',
      passive_en: 'Unique: ☄️ Mini Meteor · Wide area drop from the sky!',
      spdMult: 1.12,
      atkMult: 1.26,
      paintBonus: 1.38,
      color: 0x4ade80,
    },
    {
      id: 'knight',
      name: '아서 (S급 황금 기사)',
      name_en: 'Arthur (S-tier Golden Knight)',
      rarity: 'LEGENDARY',
      img: 'assets/chars/hero_knight.png',
      startWeapon: 'shield',
      passive: '고유 무기: 🛡️ 수호 마법 방패 · 360도 회전 방어!',
      passive_en: 'Unique: 🛡️ Guardian Shield · 360° spinning defense!',
      spdMult: 1.18,
      atkMult: 1.38,
      paintBonus: 1.5,
      color: 0xfbbf24,
    },
    {
      id: 'cloud',
      name: '구르미 (S급 천공 요정)',
      name_en: 'Gurumi (S-tier Sky Fairy)',
      rarity: 'LEGENDARY',
      img: 'assets/chars/hero_cloud.png',
      startWeapon: 'thunder',
      passive: '고유 무기: ⚡ 무지개 번개 · 다중 연쇄 낙뢰!',
      passive_en: 'Unique: ⚡ Rainbow Lightning · Chain lightning strikes!',
      spdMult: 1.26,
      atkMult: 1.42,
      paintBonus: 1.65,
      color: 0xe879f9,
    },
  ];

  const PASSIVES = {
    sneakers: { id: 'sneakers', icon: '👟', name: '톡톡 운동화', name_en: 'Bouncy Sneakers', desc: '이동 속도 +15% (최대 Lv.5)', desc_en: 'Move speed +15% (max Lv.5)' },
    magnet: { id: 'magnet', icon: '🧲', name: '자석 리본', name_en: 'Magnet Ribbon', desc: '보석·물감 흡수 범위 +35%', desc_en: 'Gem & paint pickup range +35%' },
    hourglass: { id: 'hourglass', icon: '⏱️', name: '마법 모래시계', name_en: 'Magic Hourglass', desc: '모든 무기 공격 쿨타임 -8%', desc_en: 'All weapon cooldowns -8%' },
    jelly: { id: 'jelly', icon: '🍓', name: '거인 젤리', name_en: 'Giant Jelly', desc: '무기 크기·폭발 범위 +15%', desc_en: 'Weapon size & blast area +15%' },
    clover: { id: 'clover', icon: '🍀', name: '네잎 브로치', name_en: 'Four-leaf Brooch', desc: '모든 무기 공격력 +15%', desc_en: 'All weapon attack +15%' },
    candy: { id: 'candy', icon: '💖', name: '하트 캔디', name_en: 'Heart Candy', desc: '최대 체력 +25 & HP 즉시 회복!', desc_en: 'Max HP +25 & instant heal!' },
  };

  const WEAPONS = {
    hammer: {
      id: 'hammer',
      icon: '🔨',
      name: '대왕 뿅망치',
      name_en: 'Mega Mallet',
      evoName: '👑 황금 기가 뿅망치',
      evoName_en: '👑 Golden Giga Mallet',
      pair: 'jelly',
      desc: '머리 위에서 거대한 뿅망치가 내려찍어 주변을 넓게 색칠해요!',
      desc_en: 'A giant mallet slams down and paints a wide area!',
    },
    bubble: {
      id: 'bubble',
      icon: '🫧',
      name: '비눗방울 총',
      name_en: 'Bubble Gun',
      evoName: '🌈 버블 파티 캐논',
      evoName_en: '🌈 Bubble Party Cannon',
      pair: 'magnet',
      desc: '통통 튀는 비눗방울로 귀여운 먹물들을 가두고 퐁! 터뜨려요.',
      desc_en: 'Bouncy bubbles trap the cute ink blobs and pop them!',
    },
    roller: {
      id: 'roller',
      icon: '🖌️',
      name: '무지개 롤러',
      name_en: 'Rainbow Roller',
      evoName: '🎡 슈퍼 무지개 믹서',
      evoName_en: '🎡 Super Rainbow Mixer',
      pair: 'sneakers',
      desc: '주위를 빙글빙글 돌며 적을 밀어내고 바닥을 쉴 새 없이 칠해요!',
      desc_en: 'Spins around, pushing enemies away and painting nonstop!',
    },
    duck: {
      id: 'duck',
      icon: '🦆',
      name: '튜브 오리 부메랑',
      name_en: 'Rubber Duck Boomerang',
      evoName: '🦢 황금 오리 편대',
      evoName_en: '🦢 Golden Duck Squadron',
      pair: 'sneakers',
      desc: '꽥꽥 날아가 적을 튕기며 돌아오는 귀여운 러버덕!',
      desc_en: 'A cute rubber duck flies out, bounces enemies and returns!',
    },
    popcorn: {
      id: 'popcorn',
      icon: '🍿',
      name: '팝콘 폭탄',
      name_en: 'Popcorn Bomb',
      evoName: '🎇 메가 카라멜 폭죽',
      evoName_en: '🎇 Mega Caramel Firework',
      pair: 'clover',
      desc: '터질 때마다 고소한 팝콘탄이 4방향으로 2차 폭발해요!',
      desc_en: 'Each pop bursts into four extra popcorn explosions!',
    },
    lemon: {
      id: 'lemon',
      icon: '🍋',
      name: '레몬 물총',
      name_en: 'Lemon Squirt',
      evoName: '🍹 상큼 스파클링 캐논',
      evoName_en: '🍹 Zesty Sparkling Cannon',
      pair: 'hourglass',
      desc: '상큼한 레몬 물줄기를 빠르게 연사해 먹물을 씻어내요!',
      desc_en: 'Rapid zesty lemon bursts wash the ink away!',
    },
    balloon: {
      id: 'balloon',
      icon: '🎈',
      name: '무지개 풍선',
      name_en: 'Rainbow Balloon',
      evoName: '🎪 카니발 빅뱅 풍선',
      evoName_en: '🎪 Carnival Big Bang Balloon',
      pair: 'jelly',
      desc: '둥실둥실 떠오르다 팡! 터지며 넓은 범위의 바닥을 칠해요!',
      desc_en: 'Floats up, then POP! paints a wide area!',
    },
    note: {
      id: 'note',
      icon: '🎵',
      name: '별빛 음표',
      name_en: 'Starlight Note',
      evoName: '🎶 천상의 심포니 링',
      evoName_en: '🎶 Celestial Symphony Ring',
      pair: 'hourglass',
      desc: '신나는 음표 파동이 사방으로 퍼지며 먹물들을 밀어내요!',
      desc_en: 'Happy note waves spread out and push the ink away!',
    },
    prism: {
      id: 'prism',
      icon: '🌈',
      name: '프리즘 빔',
      name_en: 'Prism Beam',
      evoName: '✨ 슈프림 오로라 레이저',
      evoName_en: '✨ Supreme Aurora Laser',
      pair: 'clover',
      desc: '무지개 빛 광선이 화면을 가로지르며 먹물을 한 줄로 녹여요!',
      desc_en: 'A rainbow beam crosses the screen, melting ink in a line!',
    },
    fan: {
      id: 'fan',
      icon: '🎨',
      name: '붓바람 부채',
      name_en: 'Brushwind Fan',
      evoName: '🌪️ 레인보우 태풍 붓',
      evoName_en: '🌪️ Rainbow Typhoon Brush',
      pair: 'magnet',
      desc: '커다란 붓을 휘둘러 부채꼴 물감 바람을 날려 보내요!',
      desc_en: 'Swings a huge brush to send a fan of paint wind!',
    },
    snowball: {
      id: 'snowball',
      icon: '❄️',
      name: '눈덩이 포탄',
      name_en: 'Snowball Cannon',
      evoName: '🧊 블리자드 아발란체',
      evoName_en: '🧊 Blizzard Avalanche',
      pair: 'candy',
      desc: '차가운 눈덩이를 던져 적들을 느리게 만들고 얼려버려요!',
      desc_en: 'Throws cold snowballs that slow and freeze enemies!',
    },
    meteor: {
      id: 'meteor',
      icon: '☄️',
      name: '미니 별똥별',
      name_en: 'Mini Meteor',
      evoName: '🌠 슈퍼노바 스타폴',
      evoName_en: '🌠 Supernova Starfall',
      pair: 'clover',
      desc: '반짝이는 별똥별이 떨어져 넓은 범위를 한꺼번에 색칠해요!',
      desc_en: 'Sparkling meteors fall and paint a wide area at once!',
    },
    shield: {
      id: 'shield',
      icon: '🛡️',
      name: '수호 마법 방패',
      name_en: 'Guardian Shield',
      evoName: '⚜️ 아서왕의 성광 결계',
      evoName_en: '⚜️ King Arthur’s Holy Barrier',
      pair: 'candy',
      desc: '황금 방패들이 주변을 맴돌며 다가오는 먹물을 튕겨내요!',
      desc_en: 'Golden shields orbit and bounce incoming ink away!',
    },
    thunder: {
      id: 'thunder',
      icon: '⚡',
      name: '무지개 번개',
      name_en: 'Rainbow Lightning',
      evoName: '🌩️ 천공의 스톰 브레이커',
      evoName_en: '🌩️ Sky Storm Breaker',
      pair: 'hourglass',
      desc: '하늘에서 무지개 번개가 내려쳐 적들을 연속 감전시켜요!',
      desc_en: 'Rainbow bolts strike from the sky, zapping enemies in a chain!',
    },
  };

  const MOBS = [
    { id: 'mob_ink', name: '꼬마 먹물 슬라임', name_en: 'Tiny Ink Slime', img: 'assets/mobs/mob_ink.png', desc: '통통 튀며 다가오는 기본 먹물 요정!', desc_en: 'The basic bouncy ink fairy that hops toward you!' },
    { id: 'mob_dust', name: '먼지 뭉치', name_en: 'Dust Puff', img: 'assets/mobs/mob_dust.png', desc: '빠른 속도로 몰려오는 장난꾸러기 먼지!', desc_en: 'A mischievous dust puff that swarms in fast!' },
    { id: 'mob_octo', name: '먹물 문어', name_en: 'Ink Octopus', img: 'assets/mobs/mob_octo.png', desc: '색칠된 바닥을 지우려는 개구쟁이 문어!', desc_en: 'A playful octopus that tries to erase your painted floor!' },
    { id: 'mob_boss', name: '왕관 먹물 대왕', name_en: 'Crowned Ink King', img: 'assets/mobs/mob_boss.png', desc: '스테이지마다 두 번 나타나는 거대 보스! 처치 시 💎 대량 드롭!', desc_en: 'A giant boss that appears twice each stage! Drops lots of 💎!' },
  ];

  const STAGES = [
    {
      id: 'meadow',
      num: 1,
      icon: '🌿',
      name: '파스텔 초원',
      name_en: 'Pastel Meadow',
      lobbyBg: 'assets/lobby_bg.png',
      desc: '부드러운 풀밭 위에서 물감 놀이를 시작해요!',
      desc_en: 'Start your paint play on a soft grassy field!',
      bgA: 0xf7fde8,
      bgB: 0xecf8d0,
      dot: 0xd9f99d,
      enemyMult: 1.0,
      rewardMult: 1.0,
      unlockType: 'free',
      unlockText: '기본 해금',
      unlockText_en: 'Starter stage',
      skipGems: 0,
      gimmick: 'wind',
      gimmickName: '솔솔 바람길',
      gimmickName_en: 'Breezy Trail',
      gimmickDesc: '가끔 초원 바람이 불어요. 바람을 등지고 달리면 물감이 크게 퍼져요!',
      gimmickDesc_en: 'Now and then a meadow gust blows. Run with it and your paint spreads wide!',
      clearTime: 180,
    },
    {
      id: 'beach',
      num: 2,
      icon: '🏖️',
      name: '버블 해변',
      name_en: 'Bubble Beach',
      lobbyBg: 'assets/bg_beach.png',
      desc: '시원한 모래사장! 보상 1.4배 UP!',
      desc_en: 'A cool sandy beach! Rewards 1.4x UP!',
      bgA: 0xfff8e1,
      bgB: 0xe0f7fa,
      dot: 0x99f6e4,
      enemyMult: 1.35,
      rewardMult: 1.4,
      unlockType: 'paint15',
      unlockText: '최고 색칠 15% 달성',
      unlockText_en: 'Reach 15% best paint',
      skipGems: 80,
      gimmick: 'wave',
      gimmickName: '밀려오는 파도',
      gimmickName_en: 'Rolling Waves',
      gimmickDesc: '파도가 훕 밀려오면 휩쓸려요. 거품을 터뜨리면 물감이 팡!',
      gimmickDesc_en: 'Waves surge across the sand. Pop the foam and paint bursts out!',
      clearTime: 180,
    },
    {
      id: 'candy',
      num: 3,
      icon: '🍭',
      name: '캔디 왕국',
      name_en: 'Candy Kingdom',
      lobbyBg: 'assets/bg_candy.png',
      desc: '달콤하지만 강한 먹물 군단! 보상 1.8배 UP!',
      desc_en: 'Sweet but tough ink army! Rewards 1.8x UP!',
      bgA: 0xfff0f6,
      bgB: 0xfde2ff,
      dot: 0xf9a8d4,
      enemyMult: 1.75,
      rewardMult: 1.8,
      unlockType: 'boss2',
      unlockText: '보스 누적 2회 처치',
      unlockText_en: 'Defeat 2 bosses in total',
      skipGems: 150,
      gimmick: 'jelly',
      gimmickName: '젤리 트램폴린',
      gimmickName_en: 'Jelly Trampoline',
      gimmickDesc: '젤리 발판을 밟으면 통통 튀어오르며 주변이 색칠돼요!',
      gimmickDesc_en: 'Step on a jelly pad to bounce high and paint around you!',
      clearTime: 240,
    },
    {
      id: 'cosmos',
      num: 4,
      icon: '🌌',
      name: '네온 코스모스',
      name_en: 'Neon Cosmos',
      lobbyBg: 'assets/bg_cosmos.png',
      desc: '은하수 성운 속 우주 아뜰리에! 보상 2.5배!',
      desc_en: 'A space atelier in a nebula! Rewards 2.5x!',
      bgA: 0x1e1b4b,
      bgB: 0x2e1065,
      dot: 0x8b5cf6,
      enemyMult: 2.3,
      rewardMult: 2.5,
      unlockType: 'time90',
      unlockText: '캔디 왕국 90초 생존',
      unlockText_en: 'Survive 90s in Candy Kingdom',
      skipGems: 250,
      gimmick: 'portal',
      gimmickName: '워프 게이트',
      gimmickName_en: 'Warp Gate',
      gimmickDesc: '보랏빛 게이트에 들어가면 반대편 게이트로 순간이동해요!',
      gimmickDesc_en: 'Step into a violet gate and warp to its twin across the map!',
      clearTime: 240,
    },
    {
      id: 'snow',
      num: 5,
      icon: '❄️',
      name: '스노우 글레이셔',
      name_en: 'Snowy Glacier',
      lobbyBg: 'assets/bg_snow.png',
      desc: '반짝이는 오로라 빙하 마을! 보상 3.2배 UP!',
      desc_en: 'A sparkling aurora glacier village! Rewards 3.2x UP!',
      bgA: 0xe0f2fe,
      bgB: 0xbae6fd,
      dot: 0x38bdf8,
      enemyMult: 2.9,
      rewardMult: 3.2,
      unlockType: 'boss4',
      unlockText: '보스 누적 4회 처치',
      unlockText_en: 'Defeat 4 bosses in total',
      skipGems: 350,
      gimmick: 'ice',
      gimmickName: '미끄러운 빙판',
      gimmickName_en: 'Slippery Ice',
      gimmickDesc: '빙판 위에서는 빨라지지만 방향 전환이 미끄덩 미끄러져요!',
      gimmickDesc_en: 'On ice you go faster, but turning slides out of control!',
      clearTime: 300,
    },
    {
      id: 'castle',
      num: 6,
      icon: '🏰',
      name: '매직 캐슬',
      name_en: 'Magic Castle',
      lobbyBg: 'assets/bg_castle.png',
      desc: '구름 위 천공의 성채! 최고 보상 4.0배 폭발!',
      desc_en: 'A sky fortress above the clouds! Top rewards 4.0x!',
      bgA: 0xfaf5ff,
      bgB: 0xf3e8ff,
      dot: 0xc084fc,
      enemyMult: 3.6,
      rewardMult: 4.0,
      unlockType: 'paint30',
      unlockText: '최고 색칠 30% 달성',
      unlockText_en: 'Reach 30% best paint',
      skipGems: 480,
      gimmick: 'rune',
      gimmickName: '마법 룬진',
      gimmickName_en: 'Magic Rune Ring',
      gimmickDesc: '룬 원 안에 서 있으면 공격력과 색칠이 강해져요!',
      gimmickDesc_en: 'Stand inside a rune ring to boost attack and paint!',
      clearTime: 300,
    },
  ];

  // v23: 생존 시간 기반 티어 랭크 (브론즈~마스터) — 엔드게임 반복 동기
  const TIERS = [
    { id: 'bronze', name: '브론즈', name_en: 'Bronze', icon: '🥉', min: 20, color: '#c2703a' },
    { id: 'silver', name: '실버', name_en: 'Silver', icon: '🥈', min: 45, color: '#9aa7b8' },
    { id: 'gold', name: '골드', name_en: 'Gold', icon: '🥇', min: 75, color: '#f0b429' },
    { id: 'platinum', name: '플래티넘', name_en: 'Platinum', icon: '💠', min: 110, color: '#2dd4bf' },
    { id: 'diamond', name: '다이아', name_en: 'Diamond', icon: '💎', min: 150, color: '#3b82f6' },
    { id: 'master', name: '마스터', name_en: 'Master', icon: '👑', min: 210, color: '#e879f9' },
  ];
  const tierFor = (sec) => {
    let out = null;
    TIERS.forEach((t) => { if (sec >= t.min) out = t; });
    return out;
  };
  const nextTier = (sec) => TIERS.find((t) => sec < t.min) || null;

  // v28: 팔레트 룬(일반) / 먹물 룬(리스크-리턴 변이) — 판의 규칙을 바꾸는 룬 카드 (용/드래곤 테마 없음)
  // v24: 해금 시스템 — 처음엔 3종만 열려 있고, 조건을 달성하거나 코인으로 즉시 해금한다.
  //  unlock: { type: 'start' | 'kills' | 'stageClear' | 'boss' | 'combo' | 'endless' | 'runs' | 'time' | 'evolve', target, coins }
  //  kind: 'dark' = 먹물 룬 (리스크-리턴), 없음 = 팔레트 룬
  const ARCANA = [
    {
      id: 'burst',
      icon: '💥',
      name: '물감 대폭발',
      name_en: 'Paint Burst',
      desc: '적을 처치할 때마다 45% 확률로 주변에 물감이 터져 120 범위 피해!',
      desc_en: '45% chance on kill to burst paint for damage in a 120 radius!',
      color: 0xff7a00,
      unlock: { type: 'start' },
    },
    {
      id: 'tempo',
      icon: '👟',
      name: '스텝 템포',
      name_en: 'Step Tempo',
      desc: '빠르게 움직일수록 공격 속도가 올라가요 (최대 +55%)!',
      desc_en: 'The faster you move, the faster you attack (up to +55%)!',
      color: 0x10d998,
      unlock: { type: 'start' },
    },
    {
      id: 'fever',
      icon: '🌈',
      name: '피버 러시',
      name_en: 'Fever Rush',
      desc: '피버 충전 +60% · 피버 지속시간 +3초!',
      desc_en: 'Fever charge +60% and fever lasts 3s longer!',
      color: 0xff4d8d,
      unlock: { type: 'start' },
    },
    {
      id: 'split',
      icon: '✂️',
      name: '분열 투사체',
      name_en: 'Split Shot',
      desc: '투사체가 적중하면 35% 확률로 두 갈래로 갈라져요!',
      desc_en: 'Projectiles have a 35% chance to split in two on hit!',
      color: 0x38bdf8,
      unlock: { type: 'kills', target: 300, coins: 1800 },
    },
    {
      id: 'magnet',
      icon: '🧲',
      name: '자석 개화',
      name_en: 'Magnet Bloom',
      desc: '보석 흡수 범위 +90% · 보석 경험치 +50%!',
      desc_en: 'Gem pickup range +90% and gem XP +50%!',
      color: 0x00b4ff,
      unlock: { type: 'stageClear', target: 1, coins: 2600 },
    },
    {
      id: 'thorn',
      icon: '🌵',
      name: '물감 가시',
      name_en: 'Paint Thorns',
      desc: '피격 시 주변 150 범위에 반격 물감 폭발이 터져요!',
      desc_en: 'When hit, a counter paint burst explodes around you (150 radius)!',
      color: 0x10d998,
      unlock: { type: 'boss', target: 1, coins: 3200 },
    },
    {
      id: 'echo',
      icon: '🎶',
      name: '메아리 팔레트',
      name_en: 'Echo Palette',
      desc: '모든 무기가 25% 확률로 한 번 더 발동해요!',
      desc_en: 'Every weapon has a 25% chance to fire twice!',
      color: 0xc084fc,
      unlock: { type: 'combo', target: 50, coins: 4500 },
    },
    {
      id: 'glass',
      icon: '💎',
      name: '유리 대포',
      name_en: 'Glass Cannon',
      desc: '공격력 +35%지만 최대 체력 -25% (고수용!)',
      desc_en: 'Attack +35% but max HP -25%. For risk-takers!',
      color: 0xa855f7,
      unlock: { type: 'endless', coins: 6000 },
    },
    // ---- v28: 신규 팔레트 룬 2종 ----
    {
      id: 'crit',
      icon: '🌟',
      name: '별빛 붓',
      name_en: 'Starlight Brush',
      desc: '치명타 확률 +18% · 치명타 피해 +25%',
      desc_en: 'Crit chance +18% and crit damage +25%.',
      color: 0xffd400,
      unlock: { type: 'evolve', target: 1, coins: 3600 },
    },
    {
      id: 'bloom',
      icon: '🌸',
      name: '물감 꽃밭',
      name_en: 'Paint Bloom',
      desc: '고리 닫기 폭발 범위 +25% · 피해 +30%',
      desc_en: 'Loop burst area +25% and damage +30%.',
      color: 0xf472b6,
      unlock: { type: 'runs', target: 5, coins: 2200 },
    },
    // ---- v28: 먹물 룬 (리스크-리턴 변이) 4종 ----
    {
      id: 'rage',
      kind: 'dark',
      icon: '🖤',
      name: '분노의 먹물',
      name_en: 'Rage Ink',
      desc: '공격력 +40% · 최대 체력 -20%',
      desc_en: 'Attack +40% · max HP -20%.',
      color: 0xef4444,
      unlock: { type: 'boss', target: 1, coins: 4000 },
    },
    {
      id: 'frenzy',
      kind: 'dark',
      icon: '🟣',
      name: '질주하는 먹물',
      name_en: 'Rushing Ink',
      desc: '이동속도 +25% · 받는 피해 +20%',
      desc_en: 'Move speed +25% · damage taken +20%.',
      color: 0x8b5cf6,
      unlock: { type: 'time', target: 120, coins: 4000 },
    },
    {
      id: 'mire',
      kind: 'dark',
      icon: '🫧',
      name: '부식성 먹물',
      name_en: 'Corrosive Ink',
      desc: '물감통 지속 +4초 · 연쇄 폭발 범위 +30% · 내 최대 체력 -15%',
      desc_en: 'Splash can lasts +4s · chain blast area +30% · your max HP -15%.',
      color: 0x7c3aed,
      unlock: { type: 'evolve', target: 2, coins: 5200 },
    },
    {
      id: 'avarice',
      kind: 'dark',
      icon: '💰',
      name: '탐욕의 먹물',
      name_en: 'Greedy Ink',
      desc: '경험치·코인 +30% · 적 이동속도 +15%',
      desc_en: 'XP & coins +30% · enemy move speed +15%.',
      color: 0xeab308,
      unlock: { type: 'runs', target: 8, coins: 5200 },
    },
  ];

  // v24: 룬 해금 — 처음부터 열려 있는 카드
  const ARCANA_STARTERS = ARCANA.filter((a) => a.unlock && a.unlock.type === 'start').map((a) => a.id);

  // 해금 조건의 현재 진행도 (cur / target)
  const arcanaProgress = (a, save) => {
    const u = (a && a.unlock) || { type: 'start' };
    if (u.type === 'start') return { cur: 1, target: 1 };
    if (u.type === 'kills') return { cur: Math.min(u.target, save.totalKills || 0), target: u.target };
    if (u.type === 'stageClear') return { cur: Math.min(u.target, save.stageClears || 0), target: u.target };
    if (u.type === 'boss') return { cur: Math.min(u.target, save.totalBossKills || 0), target: u.target };
    if (u.type === 'combo') return { cur: Math.min(u.target, save.bestCombo || 0), target: u.target };
    if (u.type === 'endless') return { cur: save.endlessUnlocked ? 1 : 0, target: 1 };
    if (u.type === 'runs') return { cur: Math.min(u.target, save.totalRuns || 0), target: u.target };
    if (u.type === 'time') return { cur: Math.min(u.target, Math.floor(save.bestTime || 0)), target: u.target };
    if (u.type === 'evolve') return { cur: Math.min(u.target, save.totalEvolutions || 0), target: u.target };
    return { cur: 0, target: 1 };
  };

  const arcanaUnlocked = (a, save) => {
    const list = Array.isArray(save.arcanaUnlocked) ? save.arcanaUnlocked : ARCANA_STARTERS;
    if (list.includes(a.id)) return true;
    const u = a.unlock || {};
    if (u.type === 'start') return true;
    const p = arcanaProgress(a, save);
    return p.cur >= p.target && p.target > 0;
  };

  // 영구 성장 연구소 10종
  const UPGRADES = [
    { k: 'atk', icon: '💥', name: '물감 파워', name_en: 'Paint Power', desc: '모든 무기 공격력 +10%', desc_en: 'All weapon attack +10%', base: 80, step: 60, max: 10 },
    { k: 'hp', icon: '💖', name: '하트 캔디', name_en: 'Heart Candy', desc: '시작 최대 체력 +15', desc_en: 'Starting max HP +15', base: 70, step: 55, max: 10 },
    { k: 'cd', icon: '⏱️', name: '가속 시계', name_en: 'Speed Clock', desc: '무기 공격 쿨타임 -4%', desc_en: 'Weapon cooldown -4%', base: 110, step: 80, max: 8 },
    { k: 'spd', icon: '👟', name: '스니커즈', name_en: 'Sneakers', desc: '이동 속도 +6%', desc_en: 'Move speed +6%', base: 80, step: 60, max: 8 },
    { k: 'area', icon: '🍓', name: '거대 붓', name_en: 'Giant Brush', desc: '무기 크기·색칠 범위 +8%', desc_en: 'Weapon size & paint area +8%', base: 100, step: 75, max: 8 },
    { k: 'magnet', icon: '🧲', name: '별사탕 자석', name_en: 'Candy Magnet', desc: '보석 획득 범위 +20%', desc_en: 'Gem pickup range +20%', base: 70, step: 55, max: 8 },
    { k: 'fever', icon: '🌈', name: '피버 부스터', name_en: 'Fever Booster', desc: '레인보우 피버 충전 +12%', desc_en: 'Rainbow fever charge +12%', base: 100, step: 75, max: 8 },
    { k: 'def', icon: '🛡️', name: '젤리 방어막', name_en: 'Jelly Shield', desc: '몬스터 피해 감소 -5%', desc_en: 'Monster damage taken -5%', base: 120, step: 90, max: 6 },
    { k: 'greed', icon: '🪙', name: '황금 팔레트', name_en: 'Golden Palette', desc: '전투 코인·보상 +15%', desc_en: 'Battle coins & rewards +15%', base: 90, step: 70, max: 10 },
    { k: 'revive', icon: '✨', name: '부활의 붓', name_en: 'Revive Brush', desc: '전투당 무료 자동 부활 +1회!', desc_en: 'One free auto-revive per run!', base: 1200, step: 0, max: 1 },
  ];

  // 하이퍼 모드: 고속·고보상
  const HYPER = {
    enemySpeed: 1.22,
    spawnDelay: 620,
    countBonus: 1,
    rewardMult: 1.5,
    xpMult: 1.5,
  };

  // v19: 일일 도전 — 날짜 시드로 하루 1종이 순환 (전투 규칙 변형 + 달성 보상)
  // mods: hp(최대체력 배율) / spawn(스폰 배율) / enemySpd(적 이동 배율) / bossAt(첫 보스 시각)
  const DAILY_CHALLENGES = [
    {
      id: 'survive90', icon: '⏱️',
      name: '90초 생존', name_en: 'Survive 90s',
      desc: '먹물을 피해 90초만 버텨요!', desc_en: 'Dodge the ink for 90 seconds!',
      goal: { stat: 'time', target: 90 }, mods: {},
      reward: { gems: 60, coins: 300 },
    },
    {
      id: 'paint18', icon: '🎨',
      name: '18% 색칠', name_en: 'Paint 18%',
      desc: '한 판에서 바닥 18%를 색칠해요!', desc_en: 'Paint 18% of the floor in one run!',
      goal: { stat: 'paint', target: 18 }, mods: {},
      reward: { gems: 70, coins: 350 },
    },
    {
      id: 'boss1', icon: '👑',
      name: '보스 1회 처치', name_en: 'Beat 1 boss',
      desc: '왕관 먹물 대왕이 32초에 먼저 찾아와요. 쓰러뜨려요!',
      desc_en: 'The Ink King arrives at 32s. Take it down!',
      goal: { stat: 'bosses', target: 1 }, mods: { bossAt: 32 },
      reward: { gems: 80, coins: 400 },
    },
    {
      id: 'kills100', icon: '🫧',
      name: '먹물 100마리', name_en: 'Defeat 100 ink',
      desc: '먹물이 조금 더 몰려와요. 100마리를 처치해요!',
      desc_en: 'A few more ink blobs swarm in. Defeat 100 of them!',
      goal: { stat: 'kills', target: 100 }, mods: { spawn: 1.15 },
      reward: { gems: 70, coins: 350 },
    },
    {
      id: 'glass60', icon: '💎',
      name: '유리 붓 60초', name_en: 'Glass brush 60s',
      desc: '최대 체력 -25%로 60초를 버텨요!',
      desc_en: 'Survive 60 seconds with 25% less max HP!',
      goal: { stat: 'time', target: 60 }, mods: { hp: 0.75 },
      reward: { gems: 90, coins: 450 },
    },
    {
      id: 'rush80', icon: '⚡',
      name: '먹물 러시 80초', name_en: 'Ink rush 80s',
      desc: '적이 1.3배 빨리 몰려와요. 80초 생존!',
      desc_en: 'Enemies swarm 1.3x faster. Survive 80 seconds!',
      goal: { stat: 'time', target: 80 }, mods: { spawn: 1.3, enemySpd: 1.1 },
      reward: { gems: 80, coins: 400 },
    },
  ];

  // 로컬 날짜 키 (YYYY-MM-DD) · 날짜 시드 계산
  const dateKey = (d = new Date()) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const dayNumber = (d = new Date()) => {
    const local = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return Math.floor(local.getTime() / 86400000);
  };
  const getDailyChallenge = (d = new Date()) => {
    const n = dayNumber(d);
    const idx = ((n % DAILY_CHALLENGES.length) + DAILY_CHALLENGES.length) % DAILY_CHALLENGES.length;
    return DAILY_CHALLENGES[idx];
  };

  const QUESTS = [
    { id: 'q_paint5', title: '첫 물감 5% 색칠하기', title_en: 'Paint 5% for the first time', icon: '🎨', target: 5, stat: 'bestPaint', rewardGems: 100, rewardCoins: 0 },
    { id: 'q_kill30', title: '먹물 30마리 처치하기', title_en: 'Defeat 30 ink monsters', icon: '🫧', target: 30, stat: 'totalKills', rewardGems: 0, rewardCoins: 300 },
    { id: 'q_fever1', title: '무지개 피버 1회 발동', title_en: 'Trigger Rainbow Fever once', icon: '🌈', target: 1, stat: 'totalFevers', rewardGems: 120, rewardCoins: 100 },
    { id: 'q_boss1', title: '왕관 먹물 대왕 1회 처치', title_en: 'Defeat the Crowned Ink King once', icon: '👑', target: 1, stat: 'totalBossKills', rewardGems: 200, rewardCoins: 200 },
    { id: 'q_paint25', title: '한 판에 25% 색칠 달성', title_en: 'Paint 25% in one run', icon: '🖌️', target: 25, stat: 'bestPaint', rewardGems: 300, rewardCoins: 300 },
    { id: 'q_kill150', title: '먹물 150마리 누적 처치', title_en: 'Defeat 150 ink monsters in total', icon: '💥', target: 150, stat: 'totalKills', rewardGems: 150, rewardCoins: 800 },
    { id: 'q_hero2', title: '영웅 2명 이상 보유하기', title_en: 'Own 2 or more heroes', icon: '🦸', target: 2, stat: 'heroCount', rewardGems: 150, rewardCoins: 200 },
    { id: 'q_vip', title: '아뜰리에 VIP 또는 패키지 체험', title_en: 'Try VIP or a package', icon: '💎', target: 1, stat: 'shopCount', rewardGems: 500, rewardCoins: 500 },
  ];

  const SECRETS = [
    {
      id: 'sec_nohit',
      title: '무적의 붓놀림',
      title_en: 'Untouchable Brushwork',
      hint: '전투 시작 후 피격 없이 45초 생존하기',
      hint_en: 'Survive 45 seconds without being hit',
      bonus: '영구 공속 +10%',
      bonus_en: 'Permanent attack speed +10%',
      rewardGems: 200,
    },
    {
      id: 'sec_boss3',
      title: '대왕 사냥꾼',
      title_en: 'King Hunter',
      hint: '누적 보스 3회 처치하기',
      hint_en: 'Defeat 3 bosses in total',
      bonus: '영구 공격력 +15%',
      bonus_en: 'Permanent attack +15%',
      rewardGems: 300,
    },
    {
      id: 'sec_paint40',
      title: '무지개 정복자',
      title_en: 'Rainbow Conqueror',
      hint: '한 판에 바닥 40% 이상 색칠하기',
      hint_en: 'Paint 40% of the floor in one run',
      bonus: '영구 색칠 범위 +20%',
      bonus_en: 'Permanent paint area +20%',
      rewardGems: 400,
    },
    {
      id: 'sec_code_pickle',
      title: '피클의 비밀 주문',
      title_en: 'Pickle’s Secret Spell',
      hint: '비밀 주문 입력: PICKLE',
      hint_en: 'Enter secret code: PICKLE',
      bonus: '보석 300개 + 코인 1,000개 즉시 증정!',
      bonus_en: '300 gems + 1,000 coins instantly!',
      rewardGems: 300,
    },
    {
      id: 'sec_code_100m',
      title: '전설의 아뜰리에 코드',
      title_en: 'Legendary Atelier Code',
      hint: '비밀 주문 입력: COLOR100',
      hint_en: 'Enter secret code: COLOR100',
      bonus: '전설 보석 500개 즉시 증정!',
      bonus_en: '500 legendary gems instantly!',
      rewardGems: 500,
    },
  ];

  const PALETTE = [0xff4d8d, 0x00b4ff, 0xffd400, 0x10d998, 0xa855f7, 0xff7a00];

  // ================= v31: 🎨 전투력 — 단일 공식 =================
  // 로비·결과·뽑기·강화 어디서나 같은 값(powerOf)을 쓴다. 과장 없이 실제 성장을 그대로 곱으로 합성한다.
  //   전투력 = 1000
  //     × 영웅 공격력(atkMult) × 영웅 레벨(1+(lv-1)×0.12)
  //     × 연구소 물감 파워(1+atk×0.10) × 기타 연구소 강화(1+기타레벨합×0.02)
  //     × 무기 숙련(1+(발견무기-1)×0.04 + 진화×0.08)
  //     × 팔레트 룬(1+해금룬×0.03)
  //     × 생존 티어(1+티어단계×0.10)
  //     × 비밀(1+개수×0.03) × VIP(1.15) × 광고제거 부스트(1.10)
  const powerOf = (s) => {
    const save = s || getSave();
    const hero = HEROES.find((h) => h.id === save.selectedHero) || HEROES[0];
    const hl = Math.max(1, Number((save.heroLevels || {})[hero.id]) || 1);
    const up = save.upgrades || {};
    const atkLv = Math.max(0, Number(up.atk) || 0);
    const otherLv = UPGRADES.filter((it) => it.k !== 'atk').reduce((a, it) => a + Math.max(0, Number(up[it.k]) || 0), 0);
    const wepN = Math.min(14, Math.max(1, (save.discoveredWeapons || ['hammer']).length || 1));
    const evo = Math.max(0, Number(save.totalEvolutions) || 0);
    const runeN = Array.isArray(save.arcanaUnlocked) ? save.arcanaUnlocked.length : ARCANA_STARTERS.length;
    const best = Math.max(Number(save.bestTime) || 0, Number(save.endlessBest) || 0);
    const tier = tierFor(best);
    const tierStep = tier ? TIERS.indexOf(tier) + 1 : 0;
    const secN = Array.isArray(save.secretsUnlocked) ? save.secretsUnlocked.length : 0;
    const heroMul = hero.atkMult * (1 + (hl - 1) * 0.12);
    const labMul = (1 + atkLv * 0.10) * (1 + otherLv * 0.02);
    const wepMul = 1 + (wepN - 1) * 0.04 + evo * 0.08;
    const runeMul = 1 + runeN * 0.03;
    const tierMul = 1 + tierStep * 0.10;
    const extraMul = (1 + secN * 0.03) * (save.vipActive ? 1.15 : 1) * (save.noAdsBoost ? 1.10 : 1);
    const raw = 1000 * heroMul * labMul * wepMul * runeMul * tierMul * extraMul;
    return Math.max(1, Math.round(raw));
  };
  // 한글 단위(만·억·조·경) / 영문 단위(K·M·B·T·Qa) — 툴팁에는 3자리 콤마 원문을 병기한다
  const trimPow = (x) => {
    if (x >= 100) return String(Math.round(x));
    return (x >= 10 ? x.toFixed(1) : x.toFixed(2)).replace(/\.0+$/, '');
  };
  const fmtPower = (n, en) => {
    const v = Math.max(0, Math.round(Number(n) || 0));
    const useEn = en !== undefined ? !!en : !!(window.I18N && window.I18N.isEn);
    if (useEn) {
      const units = [[1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
      for (const [u, s] of units) if (v >= u) return trimPow(v / u) + s;
      return String(v);
    }
    const units = [[1e16, '경'], [1e12, '조'], [1e8, '억'], [1e4, '만']];
    for (const [u, s] of units) if (v >= u) return trimPow(v / u) + s;
    return v.toLocaleString('ko-KR');
  };
  const fmtPowerFull = (n) => Math.max(0, Math.round(Number(n) || 0)).toLocaleString('ko-KR');
  // 추천 장착: 장착 영웅별 실제 전투력 기여(공격력 × 레벨 배율)가 가장 높은 영웅
  const heroScore = (save, h) => {
    const lv = Math.max(1, Number((save.heroLevels || {})[h.id]) || 1);
    return h.atkMult * (1 + (lv - 1) * 0.12);
  };
  const bestHeroFor = (save) => {
    let best = HEROES[0];
    let score = -1;
    HEROES.forEach((h) => {
      if (!(save.unlocked || []).includes(h.id)) return;
      const sc = heroScore(save, h);
      if (sc > score + 1e-9) { score = sc; best = h; }
    });
    return best;
  };

  const DEFAULT_SAVE = {
    coins: 250,
    gems: 350,
    pity: 0,
    unlocked: ['pipi'],
    heroLevels: { pipi: 1, berry: 1, star: 1, aurora: 1 },
    selectedHero: 'pipi',
    selectedStage: 'meadow',
    unlockedStages: ['meadow'],
    upgrades: { atk: 0, hp: 0, cd: 0, spd: 0, area: 0, magnet: 0, fever: 0, def: 0, greed: 0, revive: 0 },
    bestTime: 0,
    bestPaint: 0,
    candyBestTime: 0,
    totalKills: 0,
    totalBossKills: 0,
    totalFevers: 0,
    shopCount: 0,
    firstChargeUsed: false,
    vipActive: false,
    noAdsBoost: false,
    hyperMode: false,
    passClaims: [],
    questClaims: [],
    secretsUnlocked: [],
    discoveredMobs: [],
    discoveredWeapons: ['hammer'],
    discoveredArcanas: [],
    // v24: 해금된 룬 (처음엔 3종)
    arcanaUnlocked: ['burst', 'tempo', 'fever'],
    // v28: 점진 해금 조건용 누적 기록 (첫 3판 보호 · 룬 조건)
    totalRuns: 0,
    totalEvolutions: 0,
    starterClaimed: false,
    dailyClaimed: false,
    dailyDoneDate: '',
    trialPacks: [],
    // v23: 무한 모드 · 티어
    endlessUnlocked: false,
    endlessMode: false,
    endlessBest: 0,
    stageClears: 0,
    bestCombo: 0,
    // v31: 뽑기 UX · 원탭 정비 · 가이드 퀘스트
    totalPulls: 0,
    dupes: {},
    gachaSkip: true,
    autoEquipUsed: false,
    guideStep: 0,
    guideSkipped: false,
  };

  const KEY = 'color_splash_save_v3';
  let save = null;
  // v27: 기본값은 반드시 깊은 복사로 시작한다 (얕은 복사면 새 세이브가 DEFAULT_SAVE의 배열/객체를 그대로 바꿔 버린다)
  const freshSave = () => JSON.parse(JSON.stringify(DEFAULT_SAVE));

  const load = () => {
    let rawObj = null;
    try {
      const raw = localStorage.getItem(KEY) || localStorage.getItem('color_splash_save_v1');
      rawObj = raw ? JSON.parse(raw) : null;
      save = rawObj ? { ...freshSave(), ...rawObj } : freshSave();
    } catch {
      rawObj = null;
      save = freshSave();
    }
    // v24: 룬 해금 목록 마이그레이션 (기본 3종은 항상 포함)
    if (!Array.isArray(save.arcanaUnlocked)) save.arcanaUnlocked = ARCANA_STARTERS.slice();
    ARCANA_STARTERS.forEach((id) => { if (!save.arcanaUnlocked.includes(id)) save.arcanaUnlocked.push(id); });
    // v28: 기존 세이브는 이미 플레이한 것으로 보고 첫 3판 보호에서 제외한다
    if (typeof save.totalRuns !== 'number') save.totalRuns = (save.bestTime > 0 || save.totalKills > 0) ? 3 : 0;
    if (typeof save.totalEvolutions !== 'number') save.totalEvolutions = 0;
    // v31: 기존 세이브 마이그레이션
    if (typeof save.totalPulls !== 'number') save.totalPulls = 0;
    if (!save.dupes || typeof save.dupes !== 'object' || Array.isArray(save.dupes)) save.dupes = {};
    if (typeof save.gachaSkip !== 'boolean') save.gachaSkip = true; // v31 기본값: 연출 스킵 ON
    if (typeof save.autoEquipUsed !== 'boolean') save.autoEquipUsed = false;
    if (typeof save.guideSkipped !== 'boolean') save.guideSkipped = false;
    if (!rawObj || typeof rawObj.guideStep !== 'number') {
      // v31 이전 세이브: 이미 충분히 플레이했으면 가이드를 다시 띄우지 않는다
      save.guideStep = ((save.totalRuns || 0) >= 5 || (save.stageClears || 0) >= 1 || (save.bestTime || 0) >= 120) ? 5 : 0;
    }
    // 이미 조건을 달성한 카드는 첫 실행 시 함께 열어 준다
    ARCANA.forEach((a) => {
      if (save.arcanaUnlocked.includes(a.id)) return;
      const u = a.unlock || {};
      if (u.type === 'start') return;
      const p = arcanaProgress(a, save);
      if (p.target > 0 && p.cur >= p.target) save.arcanaUnlocked.push(a.id);
    });
    return save;
  };

  const persist = () => {
    if (!save) load();
    try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* 저장소가 막힌 브라우저에서도 게임은 계속된다 */ }
  };

  // v19: 세이브 백업/복원 (Base64 코드 · 기기 변경·초기화 대비)
  const PREFIX = 'CSS19-';
  const exportCode = () => {
    if (!save) load();
    try {
      return PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(save))));
    } catch (e) {
      return '';
    }
  };
  const importCode = (code) => {
    let raw = String(code || '').trim().replace(/\s+/g, '');
    if (!raw) return false;
    if (raw.toUpperCase().startsWith(PREFIX)) raw = raw.slice(PREFIX.length);
    try {
      const obj = JSON.parse(decodeURIComponent(escape(atob(raw))));
      if (!obj || typeof obj !== 'object' || !Array.isArray(obj.unlocked)) return false;
      save = { ...freshSave(), ...obj };
      if (!save.unlocked.length) save.unlocked = ['pipi'];
      if (!save.heroLevels || typeof save.heroLevels !== 'object') save.heroLevels = { ...DEFAULT_SAVE.heroLevels };
      if (!save.upgrades || typeof save.upgrades !== 'object') save.upgrades = { ...DEFAULT_SAVE.upgrades };
      ['questClaims', 'secretsUnlocked', 'discoveredMobs', 'discoveredWeapons', 'discoveredArcanas', 'unlockedStages', 'passClaims', 'trialPacks', 'arcanaUnlocked'].forEach((k) => {
        if (!Array.isArray(save[k])) save[k] = [];
      });
      if (!save.unlockedStages.includes('meadow')) save.unlockedStages.unshift('meadow');
      if (!save.discoveredWeapons.includes('hammer')) save.discoveredWeapons.push('hammer');
      save.coins = Math.max(0, Number(save.coins) || 0);
      save.gems = Math.max(0, Number(save.gems) || 0);
      persist();
      return true;
    } catch (e) {
      return false;
    }
  };

  load();

  return {
    HEROES,
    WEAPONS,
    PASSIVES,
    MOBS,
    STAGES,
    QUESTS,
    SECRETS,
    ARCANA,
    ARCANA_STARTERS,
    arcanaProgress,
    arcanaUnlocked,
    UPGRADES,
    HYPER,
    TIERS,
    tierFor,
    nextTier,
    DAILY_CHALLENGES,
    dateKey,
    getDailyChallenge,
    exportCode,
    importCode,
    DEFAULT_SAVE,
    PALETTE,
    getSave: () => save,
    persist,
    getHero: (id) => HEROES.find((h) => h.id === id) || HEROES[0],
    getStage: (id) => STAGES.find((s) => s.id === id) || STAGES[0],
    getArcana: (id) => ARCANA.find((a) => a.id === id) || null,
    powerOf,
    fmtPower,
    fmtPowerFull,
    heroScore,
    bestHeroFor,
  };
})();
