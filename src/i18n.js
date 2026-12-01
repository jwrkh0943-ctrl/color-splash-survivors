// 한/영 다국어(i18n) 엔진 — 브라우저 언어 자동 감지 + 로비 전환 버튼
window.I18N = (() => {
  const LANG_KEY = 'color_splash_lang';

  const DICT = {
    ko: {
      'intro.badge': 'GRAND EDITION v18.0',
      'intro.sub': '🌈 6개 월드 · 12종 영웅 · 무기 초월 진화!',
      'intro.start': 'TOUCH TO START!',
      'intro.hint': '🔊 화면을 터치하면 메인 BGM과 함께 시작됩니다!',
      'intro.lang': 'EN',

      'lobby.profile': '아뜰리에 대장',
      'lobby.records': '기록',
      'lobby.quest': '퀘스트',
      'lobby.codex': '도감',
      'lobby.secret': '비밀',
      'lobby.daily': '출석',
      'lobby.noads': '광고제거',
      'lobby.vip': 'VIP특권',
      'lobby.heroPickN': '🦸 캐릭터 변경 ({n}/{total})',
      'lobby.upgrade': '강화 Lv.{lv} (🪙 {cost})',
      'lobby.bestTime': '🏆 최고 생존',
      'lobby.bestPaint': '🎨 최고 색칠',
      'lobby.lang': 'EN',
      'lobby.hyperOn': '⚡ 하이퍼',
      'lobby.hyperOff': '하이퍼 OFF',

      'menu.lang': '언어',
      'menu.sound': '사운드',
      'menu.soundOn': '켜짐',
      'menu.soundOff': '꺼짐',
      'menu.help': '플레이 안내',
      'menu.helpOpen': '보기',
      'menu.helpBody': '이동: 화면을 드래그 · 무기는 자동 발사<br/>레벨업: 웃긴 무기·패시브 3개 중 1개 선택<br/>진화: 무기 Lv.5 + 짝꿍 패시브를 보유하면 초월 진화!<br/>목표: 먹물을 피해 최대한 오래 살아남고 바닥을 칠하세요',
      'menu.version': '컬러 스플래시 서바이버 · v18.0 GRAND EDITION',

      'stage.reward': '보상 {x}x ▾',
      'stage.hyper': '⚡ 하이퍼 {x}x',

      'play.start': 'BATTLE START',
      'dock.gacha': '뽑기',
      'dock.shop': '상점',
      'dock.growth': '성장',
      'dock.pass': '패스',
      'dock.sound': '사운드',
      'dock.gachaBadge': 'S급!',
      'dock.shopBadge': '+400%',

      'hud.fever': '🌈 레인보우 피버 {p}%',
      'hud.feverOn': '🌈 레인보우 피버!! ({s}s)',
      'hud.bossName': '👑 거대 왕관 먹물 대왕',
      'hud.buff': '✨ 컬러 버프! 속도·공속 UP',
      'hud.limit': '⚡ LB {n}',

      'pause.title': '일시정지 · 장비',
      'pause.guide': '📖 진화 조합 (무기 Lv.5 + 짝꿍 패시브)',
      'pause.arcana': '아르카나',
      'pause.weapons': '무기',
      'pause.passives': '패시브',
      'pause.empty': '아직 장비가 없어요',
      'pause.resume': '▶ 계속 플레이',
      'pause.sound': '🔊 사운드',
      'pause.quit': '🏠 로비로',

      'levelup.ribbon': '✨ LEVEL UP! ✨',
      'levelup.sub': '하나를 고르세요',
      'levelup.evolveTag': '초월!',
      'levelup.evolveReady': '✨ 조합 진화 발동!',
      'levelup.pairWith': '🔗 진화 짝꿍: {icon} {name}',
      'levelup.pairOwned': ' (보유중 ✓)',
      'levelup.passiveMat': '✨ 보유 무기 진화 재료 ({list})',
      'levelup.passiveItem': '패시브 · 진화 재료 아이템',
      'levelup.new': 'NEW!',
      'levelup.lv': 'Lv.{lv}',
      'levelup.healTitle': '달콤한 풀회복',
      'levelup.healDesc': '체력 전부 회복 + 💎 +15 보너스!',
      'levelup.tagBonus': 'BONUS',
      'levelup.limitTitle': '⚡ 리미트 브레이크 Lv.{n}',
      'levelup.limitDesc': '모든 장비 만렙! 공격력·공속·범위·이동속도가 영구히 조금씩 강화됩니다.',
      'levelup.limitTag': 'LB',
      'levelup.limitFloat': '⚡ LIMIT BREAK Lv.{n}!',

      'chest.title': '황금 보물상자!',
      'chest.takeAll': '모두 받기',
      'go.title': '💦 먹물에 퐁당!',
      'go.sTime': '생존',
      'go.sPaint': '색칠',
      'go.sKills': '처치',
      'go.sReward': '획득',
      'go.revive': '💎 10개로 부활',
      'go.lobby': '🏠 로비로 돌아가기',
      'go.time': '⏱️ 생존: <b>{t}</b>',
      'go.paint': '🎨 색칠: <b>{p}%</b>',
      'go.kills': '🫧 처치: <b>{k}마리</b>',
      'go.reward': '🪙 획득: <b>+{c}</b> (💎 +{g})',
      'go.hyperBonus': '⚡ 하이퍼 모드 보상 1.5배 적용!',
      'go.offerAd': '📺 광고 보고 코인 2배 받기 (+{c} 🪙)',
      'go.offerNoAds': '🚫 광고 평생 제거 + 영구 2배 부스트 (₩3,900)',
      'go.adDone': '✓ 코인 2배 지급 완료! (+{c} 🪙)',
      'go.passReady': '비공개 테스트 무료 체험 중 · 인앱결제 오픈 준비중',
      'go.passActive': '⚡ <b>광고제거 + 2배 부스트 적용 중!</b> 모든 보상 2배로 지급됨!',
      'go.arcana': '🎴 아르카나: {list}',

      'drawer.close': '✕',
      'drawer.gachaTitle': '🎁 스페셜 영웅 뽑기',
      'drawer.shopTitle': '💎 스페셜 스토어',
      'drawer.vipTitle': '👑 아뜰리에 VIP 특권',
      'drawer.questTitle': '📜 아뜰리에 퀘스트',
      'drawer.codexTitle': '📖 아뜰리에 대도감',
      'drawer.secretTitle': '🔮 비밀의 방 (시크릿)',
      'drawer.heroesTitle': '🦸 영웅 선택 ({n}/{total})',
      'drawer.stagesTitle': '🗺️ 스테이지 선택 & 해금',
      'drawer.upgradeTitle': '⚡ 영구 성장 연구소',
      'drawer.passTitle': '🎫 컬러 시즌 패스',
      'drawer.recordsTitle': '📜 기록',
      'drawer.menuTitle': '⚙️ 메뉴',

      'gacha.pity': 'S급 <b>오로라 우주 요정</b> 확률 UP! (천장 {p}/30)',
      'gacha.dup': '중복 캐릭터 획득 시 🪙 +120 코인으로 자동 환급!',
      'gacha.one': '1회 뽑기 (💎 100)',
      'gacha.five': '5연차 특가 (💎 450)',
      'gacha.rateShort': 'LEGENDARY 8% · EPIC 15% · RARE 32% · COMMON 45%',
      'gacha.rate': '<b>등장 확률</b>: COMMON 45% · RARE 32% · EPIC 15% · <b>LEGENDARY(S급) 8%</b>',
      'gacha.opened': '✨ 무지개 보물상자 오픈! ✨',
      'gacha.newHero': '🎉 NEW 해금!',
      'gacha.dupShort': '중복 🪙 +120',
      'gacha.confirm': '확인!',
      'gacha.need': '다이아가 부족해요! (필요: 💎 {cost})\n상점 탭에서 무료 스타터 패키지를 받아보세요!',

      'shop.notice': '비공개 테스트 무료 체험 중 · 인앱결제 오픈 준비중',
      'shop.noticeSub': '정식 출시 후 인앱결제로 전환됩니다. 테스트 기간에는 모든 상품을 무료로 체험할 수 있어요.',
      'shop.trialFree': '체험',
      'shop.priceLater': '정식 출시 후 {price}',
      'shop.best': 'BEST',
      'shop.noAdsTitle': '🚫 광고 제거 + ⚡ 2배 부스트',
      'shop.noAdsDesc': '광고 평생 스킵 + 코인/보석 2배 + 이속 +15% + 💎300',
      'shop.noAdsApplied': '적용 중 ✓',
      'shop.noAdsPrice': '₩3,900',
      'shop.starterTitle': '🎒 초보자 스타트 번들',
      'shop.starterOnce': '1회 한정',
      'shop.starterDesc': '💎 500개 + 🪙 1,000개 즉시 지급!',
      'shop.starterDone': '구매 완료 ✓',
      'shop.starterPrice': '₩1,500',
      'shop.gemTitle': '💎 보석 충전 {tag}',
      'shop.firstDouble': '첫충전 2배!',
      'shop.tabGems': '보석',
      'shop.tabPass': '패스',
      'shop.tabVip': 'VIP',
      'shop.vaultTitle': '🪙 아뜰리에 금고',
      'shop.vaultDesc': '💎 50개 → 🪙 600개 교환',
      'shop.vaultBtn': '💎 50 교환',
      'shop.needGems': '다이아가 부족해요!',
      'shop.trialApplied': '무료 체험 적용 완료! 정식 출시 후 인앱결제로 이용할 수 있어요.',

      'vip.title': 'VIP 골드 멤버십',
      'vip.desc': '• 즉시 보석 💎 <b>500개</b> + 코인 🪙 <b>1,000개</b> 지급!<br/>• 모든 스테이지 보상 <b>영구 2배</b> (코인·보석)!<br/>• 모든 영웅 공격력 <b>+15% 영구 버프</b>!',
      'vip.active': 'VIP 특권 적용 중 ✓',
      'vip.activate': '무료 VIP 체험 활성화!',

      'quest.progress': '진행: {cur}/{target} · 보상: {reward}',
      'quest.claim': '수령!',
      'quest.done': '완료 ✓',
      'quest.going': '진행중',

      'codex.heroes': '🦸 영웅 ({n}/{total})',
      'codex.weapons': '⚔️ 무기 & 진화 레시피',
      'codex.mobs': '👾 몬스터 도감',
      'codex.evoFound': '{evo}',
      'codex.evoNotFound': '진화 미발견',
      'codex.unknownMob': '미발견 몬스터',
      'codex.meetMob': '전투에서 만나보세요!',

      'secret.codeTitle': '✨ 비밀 주문 입력',
      'secret.codePlaceholder': '예: PICKLE 또는 COLOR100',
      'secret.enter': '입력',
      'secret.hint': '힌트: {hint}',
      'secret.effect': '효과: {bonus}',
      'secret.unlocked': '해금됨!',
      'secret.locked': '미해금',
      'secret.wrong': '주문이 틀렸거나 이미 사용한 주문이에요! (힌트: PICKLE / COLOR100)',
      'secret.okP': '🔮 비밀 주문 [PICKLE] 성공!\n💎 +300 & 🪙 +1,000 지급!',
      'secret.okC': '🔮 비밀 주문 [COLOR100] 성공!\n💎 +500 지급!',

      'hero.selected': '출전 중 Lv.{lv}',
      'hero.pick': '선택 (Lv.{lv})',
      'hero.gacha': '🔒 뽑기 해금',

      'stages.enemy': '적 강함 {e}x · 보상 {r}x · {state}',
      'stages.unlocked': '해금 완료',
      'stages.selected': '선택됨 ✓',
      'stages.pick': '선택',
      'stages.skip': '💎 {g} 해금',
      'stages.needGems': '다이아가 부족해요! (필요: 💎 {g})',
      'stages.hyperTitle': '⚡ 하이퍼 모드',
      'stages.hyperOn': 'ON',
      'stages.hyperOff': 'OFF',
      'stages.hyperDesc': '적 이동·스폰 속도 증가, 골드·경험치 보상 1.5배!',

      'upgrade.total': '🏆 총 성장 레벨: <b>Lv.{n}</b>',
      'upgrade.reset': '🔄 초기화(환불)',
      'upgrade.max': 'MAX ✓',
      'upgrade.lv': '({lv}/{max})',
      'upgrade.resetNone': '초기화할 성장 내역이 없어요!',
      'upgrade.resetAsk': '모든 성장을 초기화하고 🪙 {n} 코인을 전액 환불받을까요?',
      'upgrade.needCoins': '코인이 부족해요!',

      'pass.need': '{label} (현재 최고 {p}%)',
      'pass.sub': '최고 색칠 {p}% 기준으로 보상을 받아요.',
      'pass.claim': '받기!',
      'pass.claimed': '수령 완료',
      'pass.locked': '잠김',
      'pass.reward': '보상: {reward}',

      'arcana.ribbon': '🎴 아르카나 선택',
      'arcana.sub': '이번 판을 바꿀 카드 한 장',
      'arcana.skip': '아르카나 없이 시작',
      'arcana.secondRibbon': '🎴 보스 격파! 아르카나 추가',
      'arcana.secondSub': '강해진 지금, 변주 카드를 한 장 더 고르세요!',
      'arcana.skipSecond': '이번엔 건너뛰기',
      'arcana.picked': '🎴 아르카나 [{name}] 획득!',

      'hyper.tag': '⚡ 하이퍼 {x}x',
      'hyper.rewardNote': '하이퍼 모드: 보상 1.5배!',

      'alert.daily': '오늘 출석 보상은 이미 받았어요! 내일 또 오세요 🎁',
      'alert.dailyOk': '🎁 출석 보상 지급 완료!\n🪙 +200 코인 & 💎 +50 다이아!',
      'alert.coinsNeed': '코인이 부족해요! (필요: 🪙 {n})\n게임을 플레이해서 코인을 모아보세요!',
      'alert.reviveNeed': '다이아가 부족해요!',

      'bt.warning': '⚠️ WARNING! 먹물 대왕 등장!',
      'bt.eliteWarning': '⚠️ 엘리트 먹물 접근!',
      'bt.eliteName': '👑 엘리트 먹물',
      'bt.bossAppear': '⚠️ 거대 왕관 먹물 대왕!',
      'bt.feuer': '🌈 RAINBOW FEVER!!',
      'bt.revive': '✨ 부활의 붓 발동!',
      'bt.bossKill': '💎 +{g} & 🎁 보물상자!!',
      'bt.secret': '🔮 비밀 해금: 대왕 사냥꾼! 💎+300',
      'bt.evolve': '🌟 초월 진화! {name}!',
      'bt.allMax': '🪙 모든 장비가 최대 레벨이에요! 보너스 보석 지급!',
      'bt.chestCoins': '🪙 +150 코인 & 💎 +{g} 보석!',
      'bt.crit': 'CRIT',
      'bt.dash': '돌진!',
      'bt.barrage': '탄막!',
      'bt.bossPhase': '보스 패턴!',
      'bt.arcanaBoss': '🎴 보스 격파! 아르카나 선택!',

      'common.lv': 'Lv.{lv}',
      'common.owned': '보유중 ✓',
      'common.notOwned': '⬜',
      'common.evoDone': '🌟 초월 완료!',
      'common.unknown': '???',
      'common.sec': '{s}s',
    },

    en: {
      'intro.badge': 'GRAND EDITION v18.0',
      'intro.sub': '🌈 6 Worlds · 12 Heroes · Weapon Evolution!',
      'intro.start': 'TOUCH TO START!',
      'intro.hint': '🔊 Tap the screen to start with the main theme!',
      'intro.lang': '한국어',

      'lobby.profile': 'Atelier Captain',
      'lobby.records': 'Records',
      'lobby.quest': 'Quests',
      'lobby.codex': 'Codex',
      'lobby.secret': 'Secrets',
      'lobby.daily': 'Daily',
      'lobby.noads': 'No Ads',
      'lobby.vip': 'VIP',
      'lobby.heroPickN': '🦸 Heroes ({n}/{total})',
      'lobby.upgrade': 'Upgrade Lv.{lv} (🪙 {cost})',
      'lobby.bestTime': '🏆 Best Time',
      'lobby.bestPaint': '🎨 Best Paint',
      'lobby.lang': '한국어',
      'lobby.hyperOn': '⚡ Hyper',
      'lobby.hyperOff': 'Hyper OFF',

      'menu.lang': 'Language',
      'menu.sound': 'Sound',
      'menu.soundOn': 'On',
      'menu.soundOff': 'Off',
      'menu.help': 'How to play',
      'menu.helpOpen': 'Show',
      'menu.helpBody': 'Move: drag the screen · Weapons fire automatically<br/>Level up: pick 1 of 3 silly weapons or passives<br/>Evolution: hold Weapon Lv.5 + its partner passive<br/>Goal: dodge the ink, survive longer and paint the floor',
      'menu.version': 'Color Splash Survivors · v18.0 GRAND EDITION',

      'stage.reward': 'Reward {x}x ▾',
      'stage.hyper': '⚡ Hyper {x}x',

      'play.start': 'BATTLE START',
      'dock.gacha': 'Gacha',
      'dock.shop': 'Shop',
      'dock.growth': 'Growth',
      'dock.pass': 'Pass',
      'dock.sound': 'Sound',
      'dock.gachaBadge': 'S-Tier!',
      'dock.shopBadge': '+400%',

      'hud.fever': '🌈 Rainbow Fever {p}%',
      'hud.feverOn': '🌈 RAINBOW FEVER!! ({s}s)',
      'hud.bossName': '👑 Giant Ink King',
      'hud.buff': '✨ Color Buff! SPD & ATK UP',
      'hud.limit': '⚡ LB {n}',

      'pause.title': 'Pause · Equipment',
      'pause.guide': '📖 Evolution pairs (Weapon Lv.5 + partner passive)',
      'pause.arcana': 'Arcana',
      'pause.weapons': 'Weapons',
      'pause.passives': 'Passives',
      'pause.empty': 'No equipment yet',
      'pause.resume': '▶ Keep Playing',
      'pause.sound': '🔊 Sound',
      'pause.quit': '🏠 Lobby',

      'levelup.ribbon': '✨ LEVEL UP! ✨',
      'levelup.sub': 'Pick one',
      'levelup.evolveTag': 'EVO!',
      'levelup.evolveReady': '✨ Evolution ready!',
      'levelup.pairWith': '🔗 Evo partner: {icon} {name}',
      'levelup.pairOwned': ' (owned ✓)',
      'levelup.passiveMat': '✨ Evolution material for ({list})',
      'levelup.passiveItem': 'Passive · evolution material',
      'levelup.new': 'NEW!',
      'levelup.lv': 'Lv.{lv}',
      'levelup.healTitle': 'Sweet Full Heal',
      'levelup.healDesc': 'Restore all HP + 💎 +15 bonus!',
      'levelup.tagBonus': 'BONUS',
      'levelup.limitTitle': '⚡ Limit Break Lv.{n}',
      'levelup.limitDesc': 'Every slot maxed! Attack, speed, area and move speed rise forever.',
      'levelup.limitTag': 'LB',
      'levelup.limitFloat': '⚡ LIMIT BREAK Lv.{n}!',

      'chest.title': 'Golden Treasure Chest!',
      'chest.takeAll': 'Take All',
      'go.title': '💦 Splash into the ink!',
      'go.sTime': 'Survived',
      'go.sPaint': 'Painted',
      'go.sKills': 'Defeated',
      'go.sReward': 'Earned',
      'go.revive': '💎 Revive (10 gems)',
      'go.lobby': '🏠 Back to Lobby',
      'go.time': '⏱️ Survived: <b>{t}</b>',
      'go.paint': '🎨 Painted: <b>{p}%</b>',
      'go.kills': '🫧 Defeated: <b>{k}</b>',
      'go.reward': '🪙 Earned: <b>+{c}</b> (💎 +{g})',
      'go.hyperBonus': '⚡ Hyper Mode 1.5x reward applied!',
      'go.offerAd': '📺 Watch ad for double coins (+{c} 🪙)',
      'go.offerNoAds': '🚫 Remove ads forever + permanent 2x boost (₩3,900)',
      'go.adDone': '✓ Double coins granted! (+{c} 🪙)',
      'go.passReady': 'Free private-test trial · In-app purchases coming soon',
      'go.passActive': '⚡ <b>No Ads + 2x Boost active!</b> All rewards doubled!',
      'go.arcana': '🎴 Arcana: {list}',

      'drawer.close': '✕',
      'drawer.gachaTitle': '🎁 Special Hero Gacha',
      'drawer.shopTitle': '💎 Special Store',
      'drawer.vipTitle': '👑 Atelier VIP Privileges',
      'drawer.questTitle': '📜 Atelier Quests',
      'drawer.codexTitle': '📖 Atelier Grand Codex',
      'drawer.secretTitle': '🔮 Room of Secrets',
      'drawer.heroesTitle': '🦸 Heroes ({n}/{total})',
      'drawer.stagesTitle': '🗺️ Stages & Unlock',
      'drawer.upgradeTitle': '⚡ Permanent Growth Lab',
      'drawer.passTitle': '🎫 Color Season Pass',
      'drawer.recordsTitle': '📜 Records',
      'drawer.menuTitle': '⚙️ Menu',

      'gacha.pity': 'S-tier <b>Aurora the Space Fairy</b> rate UP! (Pity {p}/30)',
      'gacha.dup': 'Duplicate heroes refund 🪙 +120 coins!',
      'gacha.one': 'Pull 1 (💎 100)',
      'gacha.five': 'Pull 5 (💎 450)',
      'gacha.rateShort': 'LEGENDARY 8% · EPIC 15% · RARE 32% · COMMON 45%',
      'gacha.rate': '<b>Rates</b>: COMMON 45% · RARE 32% · EPIC 15% · <b>LEGENDARY 8%</b>',
      'gacha.opened': '✨ Rainbow treasure box opens! ✨',
      'gacha.newHero': '🎉 NEW!',
      'gacha.dupShort': 'Duplicate 🪙 +120',
      'gacha.confirm': 'OK!',
      'gacha.need': 'Not enough gems! (need 💎 {cost})\nTry the free starter bundle in the Shop!',

      'shop.notice': 'Free private-test trial · In-app purchases coming soon',
      'shop.noticeSub': 'Purchases will switch to in-app billing at launch. During the test every item can be tried for free.',
      'shop.trialFree': 'Trial',
      'shop.priceLater': 'At launch {price}',
      'shop.best': 'BEST',
      'shop.noAdsTitle': '🚫 Remove Ads + ⚡ 2x Boost',
      'shop.noAdsDesc': 'Skip ads forever + 2x coins/gems + 15% move speed + 💎300',
      'shop.noAdsApplied': 'Active ✓',
      'shop.noAdsPrice': '₩3,900',
      'shop.starterTitle': '🎒 Starter Bundle',
      'shop.starterOnce': 'One time',
      'shop.starterDesc': '💎 500 + 🪙 1,000 instantly!',
      'shop.starterDone': 'Purchased ✓',
      'shop.starterPrice': '₩1,500',
      'shop.gemTitle': '💎 Gem Top-up {tag}',
      'shop.firstDouble': 'First 2x!',
      'shop.tabGems': 'Gems',
      'shop.tabPass': 'Pass',
      'shop.tabVip': 'VIP',
      'shop.vaultTitle': '🪙 Atelier Vault',
      'shop.vaultDesc': '💎 50 → 🪙 600 exchange',
      'shop.vaultBtn': '💎 50 Trade',
      'shop.needGems': 'Not enough gems!',
      'shop.trialApplied': 'Free trial applied! In-app billing arrives at launch.',

      'vip.title': 'VIP Gold Membership',
      'vip.desc': '• Instantly get 💎 <b>500</b> + 🪙 <b>1,000</b>!<br/>• All stage rewards <b>permanently 2x</b>!<br/>• All heroes <b>+15% attack</b> forever!',
      'vip.active': 'VIP active ✓',
      'vip.activate': 'Activate free VIP trial!',

      'quest.progress': 'Progress: {cur}/{target} · Reward: {reward}',
      'quest.claim': 'Claim!',
      'quest.done': 'Done ✓',
      'quest.going': 'In progress',

      'codex.heroes': '🦸 Heroes ({n}/{total})',
      'codex.weapons': '⚔️ Weapons & Evolution Recipes',
      'codex.mobs': '👾 Monster Codex',
      'codex.evoFound': '{evo}',
      'codex.evoNotFound': 'Evolution unknown',
      'codex.unknownMob': 'Undiscovered monster',
      'codex.meetMob': 'Meet it in battle!',

      'secret.codeTitle': '✨ Enter a secret code',
      'secret.codePlaceholder': 'e.g. PICKLE or COLOR100',
      'secret.enter': 'Enter',
      'secret.hint': 'Hint: {hint}',
      'secret.effect': 'Effect: {bonus}',
      'secret.unlocked': 'Unlocked!',
      'secret.locked': 'Locked',
      'secret.wrong': 'Wrong code, or already used! (Hint: PICKLE / COLOR100)',
      'secret.okP': '🔮 Secret code [PICKLE] accepted!\n💎 +300 & 🪙 +1,000!',
      'secret.okC': '🔮 Secret code [COLOR100] accepted!\n💎 +500!',

      'hero.selected': 'In battle Lv.{lv}',
      'hero.pick': 'Select (Lv.{lv})',
      'hero.gacha': '🔒 Unlock via gacha',

      'stages.enemy': 'Enemy {e}x · Reward {r}x · {state}',
      'stages.unlocked': 'Unlocked',
      'stages.selected': 'Selected ✓',
      'stages.pick': 'Select',
      'stages.skip': '💎 {g} Unlock',
      'stages.needGems': 'Not enough gems! (need 💎 {g})',
      'stages.hyperTitle': '⚡ Hyper Mode',
      'stages.hyperOn': 'ON',
      'stages.hyperOff': 'OFF',
      'stages.hyperDesc': 'Faster enemies and spawns, 1.5x gold & XP rewards!',

      'upgrade.total': '🏆 Total growth level: <b>Lv.{n}</b>',
      'upgrade.reset': '🔄 Reset (refund)',
      'upgrade.max': 'MAX ✓',
      'upgrade.lv': '({lv}/{max})',
      'upgrade.resetNone': 'Nothing to reset yet!',
      'upgrade.resetAsk': 'Reset all growth and refund 🪙 {n} coins?',
      'upgrade.needCoins': 'Not enough coins!',

      'pass.need': '{label} (best {p}%)',
      'pass.sub': 'Rewards unlock with your best paint ({p}%).',
      'pass.claim': 'Claim!',
      'pass.claimed': 'Claimed',
      'pass.locked': 'Locked',
      'pass.reward': 'Reward: {reward}',

      'arcana.ribbon': '🎴 Choose an Arcana',
      'arcana.sub': 'One card for this run',
      'arcana.skip': 'Start without Arcana',
      'arcana.secondRibbon': '🎴 Boss down! One more Arcana',
      'arcana.secondSub': 'You are stronger now — take another variation card!',
      'arcana.skipSecond': 'Skip this time',
      'arcana.picked': '🎴 Arcana [{name}] acquired!',

      'hyper.tag': '⚡ Hyper {x}x',
      'hyper.rewardNote': 'Hyper Mode: 1.5x rewards!',

      'alert.daily': 'Daily reward already claimed! See you tomorrow 🎁',
      'alert.dailyOk': '🎁 Daily reward claimed!\n🪙 +200 coins & 💎 +50 gems!',
      'alert.coinsNeed': 'Not enough coins! (need 🪙 {n})\nPlay a run to earn more!',
      'alert.reviveNeed': 'Not enough gems!',

      'bt.warning': '⚠️ WARNING! The Ink King approaches!',
      'bt.eliteWarning': '⚠️ Elite ink incoming!',
      'bt.eliteName': '👑 Elite Ink',
      'bt.bossAppear': '⚠️ Giant Crowned Ink King!',
      'bt.feuer': '🌈 RAINBOW FEVER!!',
      'bt.revive': '✨ Revive Brush activated!',
      'bt.bossKill': '💎 +{g} & 🎁 Treasure chest!!',
      'bt.secret': '🔮 Secret unlocked: King Hunter! 💎+300',
      'bt.evolve': '🌟 Evolution! {name}!',
      'bt.allMax': '🪙 Everything is maxed! Bonus gems granted!',
      'bt.chestCoins': '🪙 +150 coins & 💎 +{g} gems!',
      'bt.crit': 'CRIT',
      'bt.dash': 'Dash!',
      'bt.barrage': 'Barrage!',
      'bt.bossPhase': 'Boss pattern!',
      'bt.arcanaBoss': '🎴 Boss down! Choose an Arcana!',

      'common.lv': 'Lv.{lv}',
      'common.owned': 'Owned ✓',
      'common.notOwned': '⬜',
      'common.evoDone': '🌟 Evolved!',
      'common.unknown': '???',
      'common.sec': '{s}s',
    },
  };

  const detect = () => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'ko' || saved === 'en') return saved;
    } catch (e) { /* ignore */ }
    const nav = (navigator.language || navigator.userLanguage || 'ko').toLowerCase();
    return nav.startsWith('ko') ? 'ko' : 'en';
  };

  let lang = detect();

  const t = (key, vars) => {
    const table = DICT[lang] || DICT.ko;
    let s = table[key];
    if (s === undefined) s = DICT.ko[key];
    if (s === undefined) return key;
    if (vars) {
      s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
    }
    return s;
  };

  // 데이터 객체의 name/desc 등을 현재 언어로
  const L = (obj, field = 'name') => {
    if (!obj) return '';
    if (lang === 'en') {
      const k = `${field}_en`;
      if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k];
    }
    return obj[field] !== undefined ? obj[field] : '';
  };

  const apply = (root = document) => {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const varsAttr = el.getAttribute('data-i18n-vars');
      let vars = null;
      if (varsAttr) {
        try { vars = JSON.parse(varsAttr); } catch (e) { vars = null; }
      }
      el.textContent = t(key, vars);
    });
    root.querySelectorAll('[data-i18n-html]').forEach((el) => {
      el.innerHTML = t(el.getAttribute('data-i18n-html'));
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
    root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    });
    if (document.documentElement) document.documentElement.lang = lang;
  };

  const setLang = (next) => {
    lang = next === 'en' ? 'en' : 'ko';
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }
    apply();
    window.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
  };

  const toggle = () => setLang(lang === 'ko' ? 'en' : 'ko');

  return {
    t,
    L,
    apply,
    setLang,
    toggle,
    get lang() { return lang; },
    get isEn() { return lang === 'en'; },
    DICT,
  };
})();
