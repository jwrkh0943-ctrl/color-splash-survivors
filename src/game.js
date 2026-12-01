(() => {
  const { HEROES, WEAPONS, PASSIVES, MOBS, STAGES, QUESTS, SECRETS, ARCANA, UPGRADES, HYPER, PALETTE, getSave, persist, getHero, getStage, getArcana } = window.GameData;
  const SFX = window.SoundFX;
  const I18N = window.I18N;
  const t = (key, vars) => I18N.t(key, vars);
  const L = (obj, field = 'name') => I18N.L(obj, field);

  const WORLD = 1800;
  const CELL = 90; // 20 x 20 = 400 cells
  const GRID_N = WORLD / CELL;

  // 무기별 자동 발사 쿨타임 (base - lv*step, 최소 min)
  const WEAPON_FIRE = [
    { id: 'hammer', base: 1.35, step: 0.12, min: 0.55 },
    { id: 'bubble', base: 0.85, step: 0.08, min: 0.32 },
    { id: 'duck', base: 1.5, step: 0.12, min: 0.65 },
    { id: 'popcorn', base: 1.75, step: 0.14, min: 0.75 },
    { id: 'lemon', base: 0.55, step: 0.05, min: 0.22 },
    { id: 'balloon', base: 1.9, step: 0.15, min: 0.85 },
    { id: 'note', base: 1.5, step: 0.12, min: 0.7 },
    { id: 'prism', base: 2.1, step: 0.16, min: 0.95 },
    { id: 'fan', base: 1.35, step: 0.11, min: 0.6 },
    { id: 'snowball', base: 1.15, step: 0.1, min: 0.45 },
    { id: 'meteor', base: 1.85, step: 0.15, min: 0.85 },
    { id: 'thunder', base: 1.65, step: 0.13, min: 0.7 },
  ];

  let game = null;
  let activeScene = null;
  let previewIdx = Math.max(0, HEROES.findIndex((h) => h.id === getSave().selectedHero));
  let runArcanas = [];
  let warnTimer = null;
  let currentDrawerTab = null;

  // 하단 토스트 안내
  function showToast(msg) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  // 정적 HTML 텍스트(data-i18n) 적용
  function applyStaticText() {
    I18N.apply();
  }

  // 화면 가운데 느낌표 경고
  function showWaveWarn(text) {
    const el = $('hud-wave-warn');
    if (!el) return;
    el.textContent = '⚠️';
    el.title = text || '';
    el.classList.remove('hidden');
    if (warnTimer) clearTimeout(warnTimer);
    warnTimer = setTimeout(() => el.classList.add('hidden'), 1500);
  }

  // ---------- 로비 UI 동기화 ----------
  const $ = (id) => document.getElementById(id);

  function fmtTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(Math.floor(sec % 60)).padStart(2, '0');
    return `${m}:${s}`;
  }

  function getQuestStat(save, stat) {
    if (stat === 'heroCount') return save.unlocked.length;
    return save[stat] || 0;
  }

  function hasClaimableQuest(save) {
    return QUESTS.some((q) => !save.questClaims.includes(q.id) && getQuestStat(save, q.stat) >= q.target);
  }

  function checkStageAutoUnlock(save) {
    if (save.bestPaint >= 15 && !save.unlockedStages.includes('beach')) save.unlockedStages.push('beach');
    if ((save.totalBossKills || 0) >= 2 && !save.unlockedStages.includes('candy')) save.unlockedStages.push('candy');
    if ((save.candyBestTime || 0) >= 90 && !save.unlockedStages.includes('cosmos')) save.unlockedStages.push('cosmos');
    if ((save.totalBossKills || 0) >= 4 && !save.unlockedStages.includes('snow')) save.unlockedStages.push('snow');
    if (save.bestPaint >= 30 && !save.unlockedStages.includes('castle')) save.unlockedStages.push('castle');
  }

  function renderLobby() {
    const save = getSave();
    checkStageAutoUnlock(save);
    $('val-coins').textContent = save.coins.toLocaleString();
    $('val-gems').textContent = save.gems.toLocaleString();
    $('val-best-time').textContent = fmtTime(save.bestTime);
    $('val-best-paint').textContent = `${save.bestPaint}%`;

    const badge = $('prof-vip-badge');
    if (badge) {
      badge.textContent = save.vipActive ? 'VIP 👑' : 'LV.1';
    }
    const qDot = $('quest-dot');
    if (qDot) {
      qDot.classList.toggle('hidden', !hasClaimableQuest(save));
    }
    const st = getStage(save.selectedStage);
    const stLbl = $('stage-label');
    const stMult = $('stage-mult');
    if (stLbl) stLbl.textContent = `${st.icon} Stage ${st.num} · ${L(st)}`;
    if (stMult) {
      stMult.textContent = save.hyperMode
        ? `${t('stage.reward', { x: (Math.round(st.rewardMult * HYPER.rewardMult * 10) / 10) })}`
        : t('stage.reward', { x: st.rewardMult });
      stMult.classList.toggle('stage-hyper', !!save.hyperMode);
    }
    const hyperBadge = $('stage-hyper-badge');
    if (hyperBadge) hyperBadge.classList.toggle('hidden', !save.hyperMode);
    const bgEl = document.querySelector('.lobby-bg-layer');
    if (bgEl && st.lobbyBg) bgEl.style.backgroundImage = `url('${st.lobbyBg}')`;

    const h = HEROES[previewIdx];
    const unlocked = save.unlocked.includes(h.id);
    const lv = save.heroLevels[h.id] || 1;

    const rTag = $('hero-rarity');
    rTag.textContent = h.rarity;
    rTag.className = `rarity-tag rarity-${h.rarity}`;

    $('hero-name').textContent = L(h);
    $('hero-passive').textContent = L(h, 'passive');
    $('hero-preview-img').src = h.img;
    $('hero-preview-img').style.filter = unlocked
      ? 'drop-shadow(0 8px 10px rgba(30,27,75,0.22))'
      : 'grayscale(0.85) brightness(0.75)';

    const btnUpg = $('btn-upgrade-hero');
    const btnList = $('btn-hero-list');
    if (btnList) btnList.textContent = t('lobby.heroPickN', { n: save.unlocked.length, total: HEROES.length });

    if (!unlocked) {
      btnUpg.classList.add('hidden');
    } else {
      btnUpg.classList.remove('hidden');
      const cost = lv * 100;
      btnUpg.textContent = t('lobby.upgrade', { lv, cost });
    }
    const langBtn = $('btn-lang');
    if (langBtn) langBtn.textContent = t('lobby.lang');
    const introLang = $('btn-intro-lang');
    if (introLang) introLang.textContent = t('intro.lang');
  }

  // ---------- 인트로 & 로비 버튼 ----------
  $('intro-screen').addEventListener('pointerdown', () => {
    SFX.playTrack('main');
  }, { once: true });

  $('btn-intro-start').onclick = () => {
    SFX.playLevelUp();
    SFX.playTrack('main');
    $('intro-screen').classList.add('hidden');
    $('lobby-ui').classList.remove('hidden');
  };

  $('btn-quick-daily').onclick = () => {
    const save = getSave();
    if (save.dailyClaimed) return alert(t('alert.daily'));
    save.coins += 200;
    save.gems += 50;
    save.dailyClaimed = true;
    persist();
    SFX.playFever();
    renderLobby();
    alert(t('alert.dailyOk'));
  };

  $('btn-hero-list').onclick = () => {
    SFX.playPop();
    openDrawer('heroes');
  };
  $('hero-tap-area').onclick = () => {
    SFX.playPop();
    openDrawer('heroes');
  };

  $('btn-upgrade-hero').onclick = () => {
    const save = getSave();
    const h = HEROES[previewIdx];
    const lv = save.heroLevels[h.id] || 1;
    const cost = lv * 100;
    if (save.coins < cost) {
      alert(t('alert.coinsNeed', { n: cost }));
      return;
    }
    save.coins -= cost;
    save.heroLevels[h.id] = lv + 1;
    persist();
    SFX.playLevelUp();
    renderLobby();
  };

  $('btn-sound-toggle').onclick = () => {
    const muted = SFX.toggleMute();
    $('sound-ico').textContent = muted ? '🔇' : '🔊';
  };

  $('btn-stage-select').onclick = () => {
    SFX.playPop();
    openDrawer('stages');
  };

  // 언어 전환 (브라우저 언어 자동 감지 + 로비 버튼)
  const onLangToggle = () => {
    I18N.toggle();
    applyStaticText();
  };
  const btnLang = $('btn-lang');
  if (btnLang) btnLang.onclick = onLangToggle;
  const btnIntroLang = $('btn-intro-lang');
  if (btnIntroLang) btnIntroLang.onclick = onLangToggle;

  window.addEventListener('langchange', () => {
    applyStaticText();
    renderLobby();
    if (activeScene && activeScene.scene && activeScene.scene.isActive()) activeScene.updateHUD();
    if (!$('drawer-modal').classList.contains('hidden') && currentDrawerTab) {
      openDrawer(currentDrawerTab);
    }
  });

  // ---------- 드로어 (뽑기 / 상점 / 성장 / 패스) ----------
  function openDrawer(tab) {
    const save = getSave();
    const modal = $('drawer-modal');
    const title = $('drawer-title');
    const body = $('drawer-body');
    currentDrawerTab = tab;
    modal.classList.remove('hidden');

    if (tab === 'gacha') {
      title.textContent = t('drawer.gachaTitle');
      body.innerHTML = `
        <div class="card-box" style="text-align:center;">
          <div style="font-size:13px;color:#475569;margin-bottom:6px;">
            ${t('gacha.pity', { p: save.pity })}
          </div>
          <img src="assets/chars/hero_aurora.png" style="width:96px;height:96px;object-fit:contain;" />
          <div style="font-size:12px;color:#9333ea;margin:6px 0;">
            ${t('gacha.dup')}
          </div>
          <div style="display:flex;gap:8px;justify-content:center;margin-top:10px;">
            <button class="btn-cartoon btn-blue" id="gacha-1">${t('gacha.one')}</button>
            <button class="btn-cartoon btn-pink" id="gacha-5">${t('gacha.five')}</button>
          </div>
        </div>
        <div class="card-box" style="font-size:12px;color:#475569;">
          ${t('gacha.rate')}
        </div>
      `;
      $('gacha-1').onclick = () => runGacha(1, 100);
      $('gacha-5').onclick = () => runGacha(5, 450);
    } else if (tab === 'shop') {
      title.textContent = t('drawer.shopTitle');
      const firstTag = save.firstChargeUsed ? '' : `<span style="background:#ff2a78;color:#fff;padding:1px 6px;border-radius:999px;font-size:10px;">${t('shop.firstDouble')}</span>`;
      const gemMult = save.firstChargeUsed ? 1 : 2;
      body.innerHTML = `
        <div class="shop-notice">
          <b>${t('shop.notice')}</b>
          <span>${t('shop.noticeSub')}</span>
        </div>
        <div class="card-box" style="background:linear-gradient(135deg,#fee2e2,#fef08a);border:3px solid #ef4444;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-size:15px;color:#b91c1c;">${t('shop.noAdsTitle')} <span style="background:#ef4444;color:#fff;padding:1px 6px;border-radius:999px;font-size:10px;">${t('shop.best')}</span></div>
              <div style="font-size:12px;color:#475569;">${t('shop.noAdsDesc')}</div>
              <div style="font-size:10px;color:#94a3b8;margin-top:2px;">${t('shop.priceLater', { price: t('shop.noAdsPrice') })}</div>
            </div>
            <button class="btn-cartoon ${save.noAdsBoost ? 'btn-mint' : 'btn-pink'}" id="buy-noads-boost" style="white-space:nowrap;" ${save.noAdsBoost ? 'disabled' : ''}>
              ${save.noAdsBoost ? t('shop.noAdsApplied') : t('shop.trialFree')}
            </button>
          </div>
        </div>
        <div class="card-box" style="background:linear-gradient(135deg,#fffbeb,#e0f2fe);border:2.5px solid #38bdf8;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-size:15px;">${t('shop.starterTitle')} <span style="background:#0284c7;color:#fff;padding:1px 6px;border-radius:999px;font-size:10px;">${t('shop.starterOnce')}</span></div>
              <div style="font-size:12px;color:#475569;">${t('shop.starterDesc')}</div>
              <div style="font-size:10px;color:#94a3b8;margin-top:2px;">${t('shop.priceLater', { price: t('shop.starterPrice') })}</div>
            </div>
            <button class="btn-cartoon btn-blue" id="buy-starter" style="white-space:nowrap;" ${save.starterClaimed ? 'disabled' : ''}>
              ${save.starterClaimed ? t('shop.starterDone') : t('shop.trialFree')}
            </button>
          </div>
        </div>
        <div class="card-box">
          <div style="font-size:14px;font-weight:700;margin-bottom:8px;">${t('shop.gemTitle', { tag: firstTag })}</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
            <button class="btn-cartoon btn-blue shop-gem-btn" data-gems="${300 * gemMult}" data-price="₩1,500" style="padding:8px 4px;font-size:12px;">💎 ${300 * gemMult}<br><small>${t('shop.trialFree')}</small></button>
            <button class="btn-cartoon btn-pink shop-gem-btn" data-gems="${1000 * gemMult}" data-price="₩4,900" style="padding:8px 4px;font-size:12px;">💎 ${1000 * gemMult}<br><small>${t('shop.trialFree')}</small></button>
            <button class="btn-cartoon btn-yellow shop-gem-btn" data-gems="${3000 * gemMult}" data-price="₩11,900" style="padding:8px 4px;font-size:12px;">💎 ${3000 * gemMult}<br><small>${t('shop.trialFree')}</small></button>
          </div>
          <div style="font-size:10px;color:#94a3b8;margin-top:6px;text-align:center;">${t('shop.priceLater', { price: '₩1,500 · ₩4,900 · ₩11,900' })}</div>
        </div>
        <div class="card-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-size:15px;">${t('shop.vaultTitle')}</div>
              <div style="font-size:12px;color:#475569;">${t('shop.vaultDesc')}</div>
            </div>
            <button class="btn-cartoon btn-yellow" id="buy-coins">${t('shop.vaultBtn')}</button>
          </div>
        </div>
      `;
      if (!save.noAdsBoost) {
        $('buy-noads-boost').onclick = () => {
          save.noAdsBoost = true;
          save.gems += 300;
          save.shopCount = (save.shopCount || 0) + 1;
          persist();
          SFX.playEvolve();
          renderLobby();
          openDrawer('shop');
          showToast(t('shop.trialApplied'));
        };
      }
      if (!save.starterClaimed) {
        $('buy-starter').onclick = () => {
          save.gems += 500;
          save.coins += 1000;
          save.starterClaimed = true;
          save.shopCount = (save.shopCount || 0) + 1;
          persist();
          SFX.playFever();
          renderLobby();
          openDrawer('shop');
          showToast(t('shop.trialApplied'));
        };
      }
      body.querySelectorAll('.shop-gem-btn').forEach((btn) => {
        btn.onclick = () => {
          const g = Number(btn.dataset.gems);
          save.gems += g;
          save.firstChargeUsed = true;
          save.shopCount = (save.shopCount || 0) + 1;
          persist();
          SFX.playFever();
          renderLobby();
          openDrawer('shop');
          showToast(t('shop.trialApplied'));
        };
      });
      $('buy-coins').onclick = () => {
        if (save.gems < 50) return alert(t('shop.needGems'));
        save.gems -= 50;
        save.coins += 600;
        persist();
        SFX.playGem();
        renderLobby();
        openDrawer('shop');
      };
    } else if (tab === 'vip') {
      title.textContent = t('drawer.vipTitle');
      body.innerHTML = `
        <div class="card-box" style="background:linear-gradient(135deg,#fef08a,#fffbeb);text-align:center;">
          <div style="font-size:32px;">👑</div>
          <h3 style="margin:4px 0;">${t('vip.title')}</h3>
          <p style="font-size:13px;color:#475569;margin:0 0 10px;">
            ${t('vip.desc')}
          </p>
          <button class="btn-cartoon ${save.vipActive ? 'btn-mint' : 'btn-pink'}" id="btn-activate-vip" ${save.vipActive ? 'disabled' : ''}>
            ${save.vipActive ? t('vip.active') : t('vip.activate')}
          </button>
        </div>
      `;
      if (!save.vipActive) {
        $('btn-activate-vip').onclick = () => {
          save.vipActive = true;
          save.gems += 500;
          save.coins += 1000;
          save.shopCount = (save.shopCount || 0) + 1;
          persist();
          SFX.playFever();
          renderLobby();
          openDrawer('vip');
        };
      }
    } else if (tab === 'quest') {
      title.textContent = t('drawer.questTitle');
      body.innerHTML = QUESTS.map((q) => {
        const cur = Math.min(q.target, getQuestStat(save, q.stat));
        const ok = cur >= q.target;
        const claimed = save.questClaims.includes(q.id);
        const reward = `${q.rewardGems ? `💎${q.rewardGems} ` : ''}${q.rewardCoins ? `🪙${q.rewardCoins}` : ''}`;
        return `
          <div class="card-box" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-size:15px;">${q.icon} ${L(q, 'title')}</div>
              <div style="font-size:12px;color:#475569;">${t('quest.progress', { cur, target: q.target, reward })}</div>
            </div>
            <button class="btn-cartoon ${ok && !claimed ? 'btn-mint' : ''} q-claim" data-id="${q.id}" ${!ok || claimed ? 'disabled' : ''}>
              ${claimed ? t('quest.done') : ok ? t('quest.claim') : t('quest.going')}
            </button>
          </div>
        `;
      }).join('');
      body.querySelectorAll('.q-claim').forEach((b) => {
        b.onclick = () => {
          const q = QUESTS.find((x) => x.id === b.dataset.id);
          if (!q || save.questClaims.includes(q.id)) return;
          save.gems += q.rewardGems;
          save.coins += q.rewardCoins;
          save.questClaims.push(q.id);
          persist();
          SFX.playFever();
          renderLobby();
          openDrawer('quest');
        };
      });
    } else if (tab === 'codex') {
      title.textContent = t('drawer.codexTitle');
      const heroHtml = HEROES.map((h) => {
        const ok = save.unlocked.includes(h.id);
        return `<div style="text-align:center;background:#fff;border:2.5px solid #1e1b4b;border-radius:12px;padding:8px;">
          <img src="${h.img}" style="width:52px;height:52px;object-fit:contain;${ok ? '' : 'filter:brightness(0.15);'}" />
          <div style="font-size:12px;">${ok ? L(h).split(' ')[0] : '???'}</div>
        </div>`;
      }).join('');
      const wepHtml = Object.values(WEAPONS).map((w) => {
        const ok = (save.discoveredWeapons || []).includes(w.id);
        return `<div class="card-box" style="padding:8px 10px;margin-bottom:6px;font-size:13px;">
          <b>${w.icon} ${ok ? L(w) : '???'}</b> → <span style="color:#9333ea;">${ok ? L(w, 'evoName') : t('codex.evoNotFound')}</span>
        </div>`;
      }).join('');
      const mobHtml = MOBS.map((m) => {
        const ok = (save.discoveredMobs || []).includes(m.id);
        return `<div class="card-box" style="display:flex;align-items:center;gap:10px;padding:8px;margin-bottom:6px;">
          <img src="${m.img}" style="width:42px;height:42px;object-fit:contain;${ok ? '' : 'filter:brightness(0.15);'}" />
          <div><div style="font-size:14px;">${ok ? L(m) : t('codex.unknownMob')}</div><div style="font-size:11px;color:#475569;">${ok ? L(m, 'desc') : t('codex.meetMob')}</div></div>
        </div>`;
      }).join('');
      const arcHtml = ARCANA.map((a) => {
        const ok = (save.discoveredArcanas || []).includes(a.id);
        return `<div class="card-box" style="padding:8px 10px;margin-bottom:6px;font-size:13px;">
          <b>${ok ? a.icon : '🎴'} ${ok ? L(a) : '???'}</b>
          <div style="font-size:11px;color:#475569;margin-top:2px;">${ok ? L(a, 'desc') : t('codex.meetMob')}</div>
        </div>`;
      }).join('');
      body.innerHTML = `
        <div style="font-size:14px;margin-bottom:6px;">${t('codex.heroes', { n: save.unlocked.length, total: HEROES.length })}</div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px;">${heroHtml}</div>
        <div style="font-size:14px;margin-bottom:6px;">${t('codex.weapons')}</div>
        ${wepHtml}
        <div style="font-size:14px;margin:10px 0 6px;">🎴 ${I18N.isEn ? 'Arcana Cards' : '아르카나 카드'}</div>
        ${arcHtml}
        <div style="font-size:14px;margin:10px 0 6px;">${t('codex.mobs')}</div>
        ${mobHtml}
      `;
    } else if (tab === 'secret') {
      title.textContent = t('drawer.secretTitle');
      const listHtml = SECRETS.map((s) => {
        const ok = (save.secretsUnlocked || []).includes(s.id);
        return `<div class="card-box" style="background:${ok ? '#ecfdf5' : '#f8fafc'};">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <b>${ok ? '🔓' : '🔒'} ${L(s, 'title')}</b>
            <span style="font-size:12px;color:${ok ? '#059669' : '#64748b'};">${ok ? t('secret.unlocked') : t('secret.locked')}</span>
          </div>
          <div style="font-size:12px;color:#475569;margin-top:3px;">${t('secret.hint', { hint: L(s, 'hint') })}</div>
          <div style="font-size:12px;color:#9333ea;margin-top:2px;">${t('secret.effect', { bonus: L(s, 'bonus') })}</div>
        </div>`;
      }).join('');
      body.innerHTML = `
        <div class="card-box" style="background:#fef9c3;">
          <div style="font-size:14px;margin-bottom:6px;">${t('secret.codeTitle')}</div>
          <div style="display:flex;gap:6px;">
            <input id="secret-code-input" placeholder="${t('secret.codePlaceholder')}" style="flex:1;padding:8px 10px;border:2.5px solid #1e1b4b;border-radius:10px;font-family:inherit;" />
            <button class="btn-cartoon btn-pink" id="btn-secret-submit">${t('secret.enter')}</button>
          </div>
        </div>
        ${listHtml}
      `;
      $('btn-secret-submit').onclick = () => {
        const code = ($('secret-code-input').value || '').trim().toUpperCase();
        if (code === 'PICKLE' && !save.secretsUnlocked.includes('sec_code_pickle')) {
          save.secretsUnlocked.push('sec_code_pickle');
          save.gems += 300; save.coins += 1000;
          persist(); SFX.playFever(); renderLobby(); openDrawer('secret');
          alert(t('secret.okP'));
        } else if (code === 'COLOR100' && !save.secretsUnlocked.includes('sec_code_100m')) {
          save.secretsUnlocked.push('sec_code_100m');
          save.gems += 500;
          persist(); SFX.playFever(); renderLobby(); openDrawer('secret');
          alert(t('secret.okC'));
        } else {
          alert(t('secret.wrong'));
        }
      };
    } else if (tab === 'heroes') {
      title.textContent = t('drawer.heroesTitle', { n: save.unlocked.length, total: HEROES.length });
      body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">` +
        HEROES.map((h, idx) => {
          const unlocked = save.unlocked.includes(h.id);
          const selected = save.selectedHero === h.id;
          const lv = save.heroLevels[h.id] || 1;
          return `
            <div class="card-box" style="margin:0;text-align:center;border-color:${selected ? '#ff2a78' : '#1e1b4b'};background:${selected ? 'linear-gradient(180deg,#fff0f6,#fffbeb)' : '#fff'};">
              <div class="rarity-tag rarity-${h.rarity}" style="display:inline-block;margin-bottom:4px;">${h.rarity}</div>
              <img src="${h.img}" style="width:76px;height:76px;object-fit:contain;display:block;margin:0 auto;${unlocked ? '' : 'filter:grayscale(0.9) brightness(0.6);'}" />
              <div style="font-size:13px;font-weight:700;margin:4px 0 2px;">${L(h)}</div>
              <div style="font-size:11px;color:#64748b;margin-bottom:6px;">${WEAPONS[h.startWeapon].icon} ${L(WEAPONS[h.startWeapon])}</div>
              ${unlocked
                ? `<button class="btn-cartoon ${selected ? 'btn-mint' : 'btn-blue'} hero-pick-btn" data-idx="${idx}" style="width:100%;padding:6px 8px;font-size:12px;">${selected ? t('hero.selected', { lv }) : t('hero.pick', { lv })}</button>`
                : `<button class="btn-cartoon btn-yellow hero-gacha-btn" style="width:100%;padding:6px 8px;font-size:12px;">${t('hero.gacha')}</button>`
              }
            </div>
          `;
        }).join('') + `</div>`;
      body.querySelectorAll('.hero-pick-btn').forEach((b) => {
        b.onclick = () => {
          const idx = Number(b.dataset.idx);
          previewIdx = idx;
          save.selectedHero = HEROES[idx].id;
          persist();
          SFX.playBoing();
          renderLobby();
          $('drawer-modal').classList.add('hidden');
        };
      });
      body.querySelectorAll('.hero-gacha-btn').forEach((b) => {
        b.onclick = () => openDrawer('gacha');
      });
    } else if (tab === 'stages') {
      title.textContent = t('drawer.stagesTitle');
      const hyperOn = !!save.hyperMode;
      body.innerHTML = `
        <div class="hyper-row">
          <div>
            <div style="font-size:15px;">${t('stages.hyperTitle')}</div>
            <small>${t('stages.hyperDesc')}</small>
          </div>
          <button class="hyper-switch ${hyperOn ? 'on' : ''}" id="btn-hyper-toggle">${hyperOn ? t('stages.hyperOn') : t('stages.hyperOff')}</button>
        </div>
      ` + STAGES.map((st) => {
        const unlocked = save.unlockedStages.includes(st.id);
        const selected = save.selectedStage === st.id;
        const state = unlocked ? t('stages.unlocked') : L(st, 'unlockText');
        return `
          <div class="card-box" style="border-color:${selected ? '#ff2a78' : '#1e1b4b'};background:${selected ? '#fff0f6' : '#fff'};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <div style="font-size:16px;">${st.icon} Stage ${st.num}. ${L(st)}</div>
                <div style="font-size:12px;color:#475569;">${L(st, 'desc')}</div>
                <div style="font-size:11px;color:#9333ea;margin-top:2px;">${t('stages.enemy', { e: st.enemyMult, r: st.rewardMult, state })}</div>
              </div>
              ${unlocked
                ? `<button class="btn-cartoon ${selected ? 'btn-mint' : 'btn-blue'} st-pick" data-id="${st.id}">${selected ? t('stages.selected') : t('stages.pick')}</button>`
                : `<button class="btn-cartoon btn-yellow st-unlock" data-id="${st.id}" data-cost="${st.skipGems}">${t('stages.skip', { g: st.skipGems })}</button>`
              }
            </div>
          </div>
        `;
      }).join('');
      $('btn-hyper-toggle').onclick = () => {
        save.hyperMode = !save.hyperMode;
        persist();
        SFX.playPop();
        renderLobby();
        openDrawer('stages');
      };
      body.querySelectorAll('.st-pick').forEach((b) => {
        b.onclick = () => {
          save.selectedStage = b.dataset.id;
          persist(); SFX.playPop(); renderLobby(); openDrawer('stages');
        };
      });
      body.querySelectorAll('.st-unlock').forEach((b) => {
        b.onclick = () => {
          const cost = Number(b.dataset.cost);
          if (save.gems < cost) return alert(t('stages.needGems', { g: cost }));
          save.gems -= cost;
          save.unlockedStages.push(b.dataset.id);
          save.selectedStage = b.dataset.id;
          persist(); SFX.playFever(); renderLobby(); openDrawer('stages');
        };
      });
    } else if (tab === 'upgrade') {
      title.textContent = t('drawer.upgradeTitle');
      const items = UPGRADES;
      const totalLv = items.reduce((acc, it) => acc + (save.upgrades[it.k] || 0), 0);
      body.innerHTML = `
        <div class="card-box" style="background:linear-gradient(90deg,#eef2ff,#fce7f3);display:flex;justify-content:space-between;align-items:center;">
          <div style="font-size:13px;">${t('upgrade.total', { n: totalLv })}</div>
          <button class="btn-cartoon btn-pink" id="btn-reset-upg" style="padding:5px 10px;font-size:11px;">${t('upgrade.reset')}</button>
        </div>
        ${items.map((it) => {
          const lv = save.upgrades[it.k] || 0;
          const isMax = lv >= it.max;
          const cost = it.base + lv * it.step;
          return `
            <div class="card-box" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <div style="font-size:15px;">${it.icon} ${L(it)} <small style="color:#6366f1;">${t('upgrade.lv', { lv, max: it.max })}</small></div>
                <div style="font-size:12px;color:#475569;">${L(it, 'desc')}</div>
              </div>
              <button class="btn-cartoon ${isMax ? 'btn-mint' : 'btn-yellow'} upg-btn" data-k="${it.k}" data-cost="${cost}" ${isMax ? 'disabled' : ''}>
                ${isMax ? t('upgrade.max') : `🪙 ${cost}`}
              </button>
            </div>
          `;
        }).join('')}
      `;
      $('btn-reset-upg').onclick = () => {
        let refund = 0;
        items.forEach((it) => {
          const lv = save.upgrades[it.k] || 0;
          for (let i = 0; i < lv; i++) refund += it.base + i * it.step;
        });
        if (refund === 0) return alert(t('upgrade.resetNone'));
        if (!confirm(t('upgrade.resetAsk', { n: refund }))) return;
        items.forEach((it) => { save.upgrades[it.k] = 0; });
        save.coins += refund;
        persist();
        SFX.playGem();
        renderLobby();
        openDrawer('upgrade');
      };
      body.querySelectorAll('.upg-btn').forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.k;
          const cost = Number(b.dataset.cost);
          if (save.coins < cost) return alert(t('upgrade.needCoins'));
          save.coins -= cost;
          save.upgrades[k] = (save.upgrades[k] || 0) + 1;
          persist();
          SFX.playLevelUp();
          renderLobby();
          openDrawer('upgrade');
        };
      });
    } else if (tab === 'pass') {
      title.textContent = t('drawer.passTitle');
      const tiers = [
        { req: 15, label: I18N.isEn ? 'Paint 15% in total' : '누적 색칠 15% 달성', reward: '💎 100', gems: 100, coins: 0 },
        { req: 35, label: I18N.isEn ? 'Paint 35% in total' : '누적 색칠 35% 달성', reward: '🪙 300', gems: 0, coins: 300 },
        { req: 60, label: I18N.isEn ? 'Paint 60% in total' : '누적 색칠 60% 달성', reward: '💎 250', gems: 250, coins: 0 },
      ];
      body.innerHTML = tiers.map((tier, idx) => {
        const ok = save.bestPaint >= tier.req;
        const claimed = save.passClaims.includes(idx);
        return `
          <div class="card-box" style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:15px;">${tier.label}</div>
              <div style="font-size:12px;color:#475569;">${t('pass.reward', { reward: tier.reward })} · ${I18N.isEn ? 'best' : '현재 최고'} ${save.bestPaint}%</div>
            </div>
            <button class="btn-cartoon ${ok && !claimed ? 'btn-mint' : ''} pass-claim" data-idx="${idx}" ${!ok || claimed ? 'disabled' : ''}>
              ${claimed ? t('pass.claimed') : ok ? t('pass.claim') : t('pass.locked')}
            </button>
          </div>
        `;
      }).join('');
      body.querySelectorAll('.pass-claim').forEach((b) => {
        b.onclick = () => {
          const idx = Number(b.dataset.idx);
          const tier = tiers[idx];
          save.gems += tier.gems;
          save.coins += tier.coins;
          save.passClaims.push(idx);
          persist();
          SFX.playFever();
          renderLobby();
          openDrawer('pass');
        };
      });
    }
  }
  function runGacha(count, cost) {
    const save = getSave();
    if (save.gems < cost) {
      alert(t('gacha.need', { cost }));
      return;
    }
    save.gems -= cost;
    const legendPool = HEROES.filter((h) => h.rarity === 'LEGENDARY');
    const epicPool = HEROES.filter((h) => h.rarity === 'EPIC');
    const rarePool = HEROES.filter((h) => h.rarity === 'RARE');
    const results = [];
    for (let i = 0; i < count; i++) {
      save.pity += 1;
      let picked = null;
      if (save.pity >= 30) {
        picked = legendPool[Math.floor(Math.random() * legendPool.length)];
        save.pity = 0;
      } else {
        const r = Math.random();
        if (r < 0.09) { picked = legendPool[Math.floor(Math.random() * legendPool.length)]; save.pity = 0; }
        else if (r < 0.30) picked = epicPool[Math.floor(Math.random() * epicPool.length)];
        else if (r < 0.68) picked = rarePool[Math.floor(Math.random() * rarePool.length)];
        else picked = HEROES[0];
      }
      const isNew = !save.unlocked.includes(picked.id);
      if (isNew) {
        save.unlocked.push(picked.id);
        save.selectedHero = picked.id;
        previewIdx = HEROES.findIndex((x) => x.id === picked.id);
      } else {
        save.coins += 120;
      }
      results.push({ hero: picked, isNew });
    }
    persist();
    SFX.playFever();
    renderLobby();
    $('drawer-modal').classList.add('hidden');

    const fx = $('gacha-fx');
    const stage = $('gacha-stage');
    fx.classList.remove('hidden');
    stage.innerHTML = `
      <h2 style="font-size:26px;margin:0;">${t('gacha.opened')}</h2>
      <div class="gacha-grid">
        ${results.map((r) => `
          <div class="gacha-item">
            <img src="${r.hero.img}" />
            <div style="font-size:13px;">${L(r.hero)}</div>
            <div style="font-size:11px;color:${r.isNew ? '#ff2a78' : '#64748b'};">
              ${r.isNew ? t('gacha.newHero') : t('gacha.dupShort')}
            </div>
          </div>
        `).join('')}
      </div>
      <button class="btn-cartoon btn-yellow" id="close-gacha-fx" style="width:100%;">${t('gacha.confirm')}</button>
    `;
    $('close-gacha-fx').onclick = () => fx.classList.add('hidden');
  }
  document.querySelectorAll('[data-tab]').forEach((b) => {
    b.onclick = () => {
      SFX.playPop();
      openDrawer(b.dataset.tab);
    };
  });
  $('btn-close-drawer').onclick = () => $('drawer-modal').classList.add('hidden');

  // ---------- Phaser 3 프리로드 씬 + 전투 씬 ----------
  class BootScene extends Phaser.Scene {
    constructor() {
      super('BootScene');
    }
    preload() {
      HEROES.forEach((h) => this.load.image(`hero_${h.id}`, h.img));
      this.load.image('mob_ink', 'assets/mobs/mob_ink.png');
      this.load.image('mob_dust', 'assets/mobs/mob_dust.png');
      this.load.image('mob_octo', 'assets/mobs/mob_octo.png');
      this.load.image('mob_boss', 'assets/mobs/mob_boss.png');
      this.load.image('tile_meadow', 'assets/tile_meadow.png?v=11');
      this.load.image('tile_beach', 'assets/tile_beach.png?v=11');
      this.load.image('tile_candy', 'assets/tile_candy.png?v=11');
      this.load.image('tile_cosmos', 'assets/tile_cosmos.png?v=11');
      this.load.image('tile_snow', 'assets/tile_snow.png?v=11');
      this.load.image('tile_castle', 'assets/tile_castle.png?v=11');
    }
  }

  class BattleScene extends Phaser.Scene {
    constructor() {
      super('BattleScene');
    }

    create() {
      activeScene = this;
      this.makeProceduralTextures();

      this.save = getSave();
      this.stage = getStage(this.save.selectedStage);
      this.hero = getHero(this.save.selectedHero);
      this.heroLv = this.save.heroLevels[this.hero.id] || 1;
      const vipAtk = this.save.vipActive ? 1.15 : 1.0;
      const secAtk = (this.save.secretsUnlocked || []).includes('sec_boss3') ? 1.15 : 1.0;
      const secSpd = (this.save.secretsUnlocked || []).includes('sec_nohit') ? 1.1 : 1.0;
      const boostSpd = this.save.noAdsBoost ? 1.15 : 1.0;
      const boostGreed = this.save.noAdsBoost ? 2.0 : 1.0;
      this.paintBonusMult = (this.save.secretsUnlocked || []).includes('sec_paint40') ? 1.2 : 1.0;
      this.atkMult = this.hero.atkMult * (1 + (this.heroLv - 1) * 0.12) * (1 + (this.save.upgrades.atk || 0) * 0.1) * vipAtk * secAtk;
      this.spdMult = this.hero.spdMult * (1 + (this.save.upgrades.spd || 0) * 0.06) * secSpd * boostSpd;
      this.magnetRadius = 115 * (1 + (this.save.upgrades.magnet || 0) * 0.2);
      this.greedMult = (1 + (this.save.upgrades.greed || 0) * 0.15) * this.stage.rewardMult * (this.save.vipActive ? 2.0 : 1.0) * boostGreed;
      this.noHitTime = 0;

      // v17: 하이퍼 모드 · 아르카나 · 크리티컬
      this.hyper = !!this.save.hyperMode;
      this.hyperReward = this.hyper ? HYPER.rewardMult : 1;
      this.xpPerGem = 3 * (this.hyper ? HYPER.xpMult : 1);
      if (this.hyper) this.greedMult *= HYPER.rewardMult;
      this.arcanas = [];
      this.bossKillsThisRun = 0;
      this.secondArcanaOffered = false;
      this.limitBreak = 0;
      this.critChance = 0.12;
      this.critMult = 1.85;
      this.feverGainMult = 1;
      this.feverDuration = 8.0;
      this.nextEliteAt = 22;
      this.eliteCount = 0;
      this.bossPending = false;

      // 고화질 심리스 스테이지 지형 타일 + 2.5D 월드 오브젝트 + 환경 파티클 + 실시간 페인트 RenderTexture
      this.physics.world.setBounds(0, 0, WORLD, WORLD);
      const tileKey = `tile_${this.stage.id}`;
      const bgTile = this.add.tileSprite(WORLD / 2, WORLD / 2, WORLD, WORLD, tileKey);
      bgTile.setTileScale(1.0, 1.0);
      // 맵 외곽 경계 프레임
      const border = this.add.graphics().setDepth(2);
      border.lineStyle(12, 0x1e1b4b, 0.5);
      border.strokeRect(6, 6, WORLD - 12, WORLD - 12);
      this.paintRT = this.add.renderTexture(0, 0, WORLD, WORLD).setOrigin(0, 0);
      this.spawnWorldLandmarks();
      this.spawnAmbientParticles();
      this.paintedCells = new Uint8Array(GRID_N * GRID_N);
      this.paintedCount = 0;

      // 그룹
      this.enemies = this.physics.add.group();
      this.gems = this.physics.add.group();
      this.chests = this.physics.add.group();
      this.projectiles = this.physics.add.group();
      this.eBullets = this.physics.add.group();
      this.rollers = [];

      // 플레이어
      this.playerShadow = this.add.ellipse(WORLD / 2, WORLD / 2 + 24, 46, 16, 0x1e1b4b, 0.22).setDepth(9);
      this.feverAura = this.add.circle(WORLD / 2, WORLD / 2, 54, 0xffd400, 0.28).setDepth(8).setVisible(false);
      this.player = this.physics.add.sprite(WORLD / 2, WORLD / 2, `hero_${this.hero.id}`).setDepth(10);
      this.player.setDisplaySize(64, 64);
      this.player.body.setCircle(22, this.player.width / 2 - 22, this.player.height / 2 - 22);
      this.player.setCollideWorldBounds(true);

      // 체력바
      this.hpBg = this.add.rectangle(WORLD / 2, WORLD / 2 + 40, 54, 8, 0x1e1b4b).setDepth(12);
      this.hpFill = this.add.rectangle(WORLD / 2, WORLD / 2 + 40, 50, 5, 0x10d998).setDepth(13);

      this.cameras.main.setBounds(0, 0, WORLD, WORLD);
      this.cameras.main.startFollow(this.player, true, 0.14, 0.14);

      // 상태
      this.hp = 100 + (this.save.upgrades.hp || 0) * 15;
      this.maxHp = this.hp;
      this.feverMult = 1 + (this.save.upgrades.fever || 0) * 0.12;
      this.defMult = Math.max(0.65, 1 - (this.save.upgrades.def || 0) * 0.05);
      this.freeRevives = this.save.upgrades.revive || 0;
      this.baseCdMult = Math.max(0.65, 1 - (this.save.upgrades.cd || 0) * 0.04);
      this.baseAreaMult = 1 + (this.save.upgrades.area || 0) * 0.08;
      this.lv = 1;
      this.xp = 0;
      this.nextXp = 10;
      this.kills = 0;
      this.runGems = 0;
      this.elapsed = 0;
      this.fever = 0;
      this.feverTimer = 0;
      this.paused = false;
      this.boss = null;
      this.nextBossAt = 45;
      this.nextChestAt = 28;

      // 무기·패시브·진화 보유 현황 (뱀서식 6+6 슬롯)
      this.baseAtkMult = this.atkMult;
      this.baseSpdMult = this.spdMult;
      this.baseMagnet = this.magnetRadius;
      this.cdMult = this.baseCdMult || 1.0;
      this.areaMult = this.baseAreaMult || 1.0;
      this.weapons = {};
      this.passives = {};
      this.evolved = {};
      this.addWeapon(this.hero.startWeapon);

      // 무기 쿨타임 타이머
      this.wTimers = { hammer: 0, bubble: 0, duck: 0, popcorn: 0, lemon: 0, balloon: 0, note: 0, prism: 0, fan: 0, snowball: 0, meteor: 0, thunder: 0 };

      // 입력 (키보드 + 터치 가상 조이스틱)
      this.cursors = this.input.keyboard.createCursorKeys();
      this.keys = this.input.keyboard.addKeys('W,A,S,D');
      this.joy = { active: false, sx: 0, sy: 0, dx: 0, dy: 0 };
      this.joyBase = this.add.circle(0, 0, 44, 0x1e1b4b, 0.18).setScrollFactor(0).setDepth(50).setVisible(false);
      this.joyKnob = this.add.circle(0, 0, 20, 0xff4d8d, 0.75).setScrollFactor(0).setDepth(51).setVisible(false);

      this.input.on('pointerdown', (p) => {
        if (this.paused) return;
        this.joy = { active: true, sx: p.x, sy: p.y, dx: 0, dy: 0 };
        this.joyBase.setPosition(p.x, p.y).setVisible(true);
        this.joyKnob.setPosition(p.x, p.y).setVisible(true);
      });
      this.input.on('pointermove', (p) => {
        if (!this.joy.active) return;
        const ang = Math.atan2(p.y - this.joy.sy, p.x - this.joy.sx);
        const dist = Math.min(44, Phaser.Math.Distance.Between(this.joy.sx, this.joy.sy, p.x, p.y));
        this.joy.dx = Math.cos(ang) * (dist / 44);
        this.joy.dy = Math.sin(ang) * (dist / 44);
        this.joyKnob.setPosition(this.joy.sx + Math.cos(ang) * dist, this.joy.sy + Math.sin(ang) * dist);
      });
      this.input.on('pointerup', () => {
        this.joy.active = false;
        this.joy.dx = 0;
        this.joy.dy = 0;
        this.joyBase.setVisible(false);
        this.joyKnob.setVisible(false);
      });

      // 충돌 처리
      this.physics.add.overlap(this.projectiles, this.enemies, this.onProjHit, null, this);
      this.physics.add.overlap(this.player, this.enemies, this.onPlayerHit, null, this);
      this.physics.add.overlap(this.player, this.eBullets, this.onEnemyBulletHit, null, this);
      this.physics.add.overlap(this.player, this.gems, this.onCollectGem, null, this);
      this.physics.add.overlap(this.player, this.chests, this.onCollectChest, null, this);

      // 스폰 루프 (하이퍼 모드는 더 빠르게)
      this.time.addEvent({ delay: this.hyper ? HYPER.spawnDelay : 850, loop: true, callback: () => !this.paused && this.spawnWave() });
      this.time.addEvent({ delay: 160, loop: true, callback: () => !this.paused && this.trailPaint() });

      // 시작 시 중앙 깔끔한 스플래시 한 방
      this.stampSplash(this.player.x, this.player.y, 85, this.hero.color);
      // 판 시작 전 고른 아르카나 적용
      runArcanas.forEach((id) => this.applyArcana(id));
      this.updateHUD();
      SFX.playTrack(this.stage.id);
    }

    makeProceduralTextures() {
      if (!this.textures.exists('grid_bg')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xf8fdf4, 1);
        g.fillRect(0, 0, 90, 90);
        g.fillStyle(0xeef9e8, 0.7);
        g.fillRect(0, 0, 45, 45);
        g.fillRect(45, 45, 45, 45);
        g.lineStyle(1.5, 0xdcf0d4, 0.8);
        g.strokeRect(0, 0, 90, 90);
        g.fillStyle(0xffd400, 0.35);
        g.fillCircle(22, 22, 3);
        g.fillStyle(0xff4d8d, 0.3);
        g.fillCircle(68, 66, 2.5);
        g.generateTexture('grid_bg', 90, 90);
        g.destroy();
      }
      if (!this.textures.exists('splat_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xffffff, 0.82);
        g.fillCircle(64, 64, 42);
        g.fillCircle(34, 48, 18);
        g.fillCircle(94, 52, 16);
        g.fillCircle(56, 26, 14);
        g.fillCircle(76, 98, 17);
        g.generateTexture('splat_tex', 128, 128);
        g.destroy();
      }
      if (!this.textures.exists('bubble_tex')) {
        const g = this.make.graphics({ add: false });
        g.lineStyle(4, 0xffffff, 0.95);
        g.fillStyle(0x7dd3fc, 0.55);
        g.fillCircle(20, 20, 17);
        g.strokeCircle(20, 20, 17);
        g.fillStyle(0xffffff, 0.9);
        g.fillCircle(14, 13, 4);
        g.generateTexture('bubble_tex', 40, 40);
        g.destroy();
      }
      if (!this.textures.exists('duck_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xffd400, 1);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.fillCircle(20, 22, 14);
        g.strokeCircle(20, 22, 14);
        g.fillStyle(0xff7a00, 1);
        g.fillTriangle(30, 18, 39, 22, 30, 26);
        g.fillStyle(0x1e1b4b, 1);
        g.fillCircle(25, 17, 2.5);
        g.generateTexture('duck_tex', 42, 42);
        g.destroy();
      }
      if (!this.textures.exists('popcorn_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xfffbeb, 1);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.fillCircle(16, 16, 11);
        g.strokeCircle(16, 16, 11);
        g.fillStyle(0xffd400, 0.9);
        g.fillCircle(14, 14, 5);
        g.generateTexture('popcorn_tex', 32, 32);
        g.destroy();
      }
      if (!this.textures.exists('gem_xp')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0x38bdf8, 1);
        g.lineStyle(2.5, 0x1e1b4b, 1);
        g.fillCircle(12, 12, 8);
        g.strokeCircle(12, 12, 8);
        g.generateTexture('gem_xp', 24, 24);
        g.destroy();
      }
      if (!this.textures.exists('gem_dia')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xff4d8d, 1);
        g.lineStyle(2.5, 0x1e1b4b, 1);
        g.fillTriangle(14, 3, 25, 14, 14, 25);
        g.fillTriangle(14, 3, 3, 14, 14, 25);
        g.generateTexture('gem_dia', 28, 28);
        g.destroy();
      }
      if (!this.textures.exists('chest_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xfacc15, 1);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.fillRoundedRect(4, 10, 36, 26, 6);
        g.strokeRoundedRect(4, 10, 36, 26, 6);
        g.fillStyle(0xf97316, 1);
        g.fillRect(4, 18, 36, 6);
        g.fillStyle(0xff4d8d, 1);
        g.fillCircle(22, 21, 5);
        g.generateTexture('chest_tex', 44, 42);
        g.destroy();
      }
      if (!this.textures.exists('lemon_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xfef08a, 1);
        g.lineStyle(2.5, 0x1e1b4b, 1);
        g.fillCircle(12, 12, 9);
        g.strokeCircle(12, 12, 9);
        g.generateTexture('lemon_tex', 24, 24);
        g.destroy();
      }
      if (!this.textures.exists('balloon_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xfb7185, 1);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.fillCircle(18, 16, 14);
        g.strokeCircle(18, 16, 14);
        g.fillStyle(0xffffff, 0.7);
        g.fillCircle(13, 11, 4);
        g.generateTexture('balloon_tex', 36, 36);
        g.destroy();
      }
      if (!this.textures.exists('note_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0xc084fc, 1);
        g.lineStyle(2.5, 0x1e1b4b, 1);
        g.fillCircle(14, 16, 8);
        g.strokeCircle(14, 16, 8);
        g.fillRect(19, 4, 4, 12);
        g.generateTexture('note_tex', 28, 28);
        g.destroy();
      }
      if (!this.textures.exists('ink_tex')) {
        const g = this.make.graphics({ add: false });
        g.fillStyle(0x7c2d12, 1);
        g.lineStyle(3, 0x1e1b4b, 1);
        g.fillCircle(14, 14, 10);
        g.strokeCircle(14, 14, 10);
        g.fillStyle(0xffffff, 0.55);
        g.fillCircle(10, 9, 3);
        g.generateTexture('ink_tex', 28, 28);
        g.destroy();
      }
    }

    stampSplash(x, y, size, color) {
      const s = size * this.hero.paintBonus * (this.paintBonusMult || 1);
      const img = this.make.image({ x, y, key: 'splat_tex', add: false })
        .setDisplaySize(s, s)
        .setRotation(Math.random() * Math.PI * 2)
        .setTint(color);
      this.paintRT.draw(img);
      img.destroy();

      const cx = Phaser.Math.Clamp(Math.floor(x / CELL), 0, GRID_N - 1);
      const cy = Phaser.Math.Clamp(Math.floor(y / CELL), 0, GRID_N - 1);
      const idx = cy * GRID_N + cx;
      if (!this.paintedCells[idx]) {
        this.paintedCells[idx] = 1;
        this.paintedCount++;
        if (this.feverTimer <= 0) {
          const gain = (this.hero.id === 'aurora' ? 2.4 : 1.6) * (this.feverMult || 1) * (this.feverGainMult || 1);
          this.fever = Math.min(100, this.fever + gain);
          if (this.fever >= 100) this.triggerFever();
        }
      }
    }

    // 지정 위치에 물감을 칠함 (범위 공격/폭발에서 사용)
    paintAt(x, y, size) {
      const col = this.feverTimer > 0
        ? PALETTE[Math.floor(Math.random() * PALETTE.length)]
        : this.hero.color;
      this.stampSplash(x, y, size, col);
    }

    isOnPainted(x, y) {
      const cx = Phaser.Math.Clamp(Math.floor(x / CELL), 0, GRID_N - 1);
      const cy = Phaser.Math.Clamp(Math.floor(y / CELL), 0, GRID_N - 1);
      return this.paintedCells[cy * GRID_N + cx] === 1;
    }

    triggerFever() {
      this.feverTimer = this.feverDuration || 8.0;
      this.fever = 100;
      this.save.totalFevers = (this.save.totalFevers || 0) + 1;
      SFX.playFever();
      SFX.setFever(true);
      this.cameras.main.flash(350, 255, 240, 120);
      this.cameras.main.shake(220, 0.006);
      this.hitFlash(this.player.x, this.player.y, 110, 0xffd400);
      this.showFloatText(this.player.x, this.player.y - 45, t('bt.feuer'), '#ff2a78', 22);
    }

    trailPaint() {
      const col = this.feverTimer > 0
        ? PALETTE[Math.floor(Math.random() * PALETTE.length)]
        : this.hero.color;
      const sz = this.feverTimer > 0 ? 115 : 54;
      this.stampSplash(this.player.x, this.player.y + 10, sz, col);
    }

    addWeapon(id) {
      this.weapons[id] = Math.min(5, (this.weapons[id] || 0) + 1);
      if (!this.save.discoveredWeapons.includes(id)) this.save.discoveredWeapons.push(id);
      if (id === 'roller' || id === 'shield') this.rebuildRollers();
      this.updateHUD();
    }

    addPassive(id) {
      this.passives[id] = Math.min(5, (this.passives[id] || 0) + 1);
      if (id === 'candy') {
        this.maxHp += 25;
        this.hp = Math.min(this.maxHp, this.hp + 25);
        this.drawHpBar();
      }
      this.recalcPassives();
      this.updateHUD();
    }

    recalcPassives() {
      const p = this.passives;
      this.spdMult = this.baseSpdMult * (1 + (p.sneakers || 0) * 0.15);
      this.magnetRadius = this.baseMagnet * (1 + (p.magnet || 0) * 0.35);
      this.cdMult = Math.max(0.45, (this.baseCdMult || 1.0) - (p.hourglass || 0) * 0.08);
      this.areaMult = (this.baseAreaMult || 1.0) + (p.jelly || 0) * 0.15;
      this.atkMult = this.baseAtkMult * (1 + (p.clover || 0) * 0.15);
    }

    getEvolvableWeapons() {
      return Object.keys(this.weapons).filter(
        (id) => this.weapons[id] >= 5 && !this.evolved[id] && (this.passives[WEAPONS[id].pair] || 0) >= 1
      );
    }

    tryEvolveWeapon(id) {
      const w = WEAPONS[id];
      if (!w || this.weapons[id] < 5 || this.evolved[id] || !(this.passives[w.pair] >= 1)) return false;
      this.evolved[id] = true;
      SFX.playEvolve();
      const banner = this.add.text(this.player.x, this.player.y - 58, t('bt.evolve', { name: L(w, 'evoName') }), {
        fontFamily: 'Jua', fontSize: '20px', color: '#ffd400', stroke: '#1e1b4b', strokeThickness: 5
      }).setOrigin(0.5).setDepth(30);
      this.tweens.add({ targets: banner, y: banner.y - 45, alpha: 0, duration: 1600, onComplete: () => banner.destroy() });
      if (id === 'roller' || id === 'shield') this.rebuildRollers();
      this.updateHUD();
      return true;
    }

    rebuildRollers() {
      this.rollers.forEach((r) => r.destroy());
      this.rollers = [];
      const rLv = this.weapons.roller || 0;
      const sLv = this.weapons.shield || 0;
      const cnt = Math.min(6, rLv > 0 ? 1 + rLv : 0);
      for (let i = 0; i < cnt; i++) {
        const cont = this.add.container(this.player.x, this.player.y).setDepth(11);
        const body = this.add.rectangle(0, 0, 28, 14, PALETTE[i % PALETTE.length]).setStrokeStyle(2.5, 0x1e1b4b);
        cont.add(body);
        cont.angleOffset = (Math.PI * 2 * i) / cnt;
        cont.rad = 76;
        cont.dmgBase = 14 + rLv * 6;
        cont.hitMap = new Map();
        this.rollers.push(cont);
      }
      const sCnt = Math.min(6, sLv > 0 ? 1 + sLv : 0);
      for (let i = 0; i < sCnt; i++) {
        const cont = this.add.container(this.player.x, this.player.y).setDepth(12);
        const shield = this.add.circle(0, 0, 14, 0xfbbf24).setStrokeStyle(3, 0x1e1b4b);
        cont.add(shield);
        cont.angleOffset = (Math.PI * 2 * i) / sCnt;
        cont.rad = 104;
        cont.dmgBase = 18 + sLv * 7;
        cont.hitMap = new Map();
        this.rollers.push(cont);
      }
    }

    spawnWave() {
      if (this.elapsed >= this.nextChestAt) {
        this.spawnChest(this.player.x + (Math.random() - 0.5) * 260, this.player.y + (Math.random() - 0.5) * 260);
        this.nextChestAt += 30;
      }
      if (this.elapsed >= this.nextBossAt && !this.boss && !this.bossPending) {
        this.warnBoss();
        this.nextBossAt += 45;
      }
      if (this.elapsed >= this.nextEliteAt && !this.bossPending) {
        this.spawnElite();
        this.nextEliteAt += 24;
      }
      const count = 2 + Math.floor(this.elapsed / 22) + (this.hyper ? HYPER.countBonus : 0);
      const keys = ['mob_ink', 'mob_dust', 'mob_octo'];
      for (let i = 0; i < Math.min(8, count); i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 330 + Math.random() * 110;
        const x = Phaser.Math.Clamp(this.player.x + Math.cos(ang) * dist, 30, WORLD - 30);
        const y = Phaser.Math.Clamp(this.player.y + Math.sin(ang) * dist, 30, WORLD - 30);
        const key = keys[Math.floor(Math.random() * keys.length)];
        if (!this.save.discoveredMobs.includes(key)) this.save.discoveredMobs.push(key);
        const m = this.enemies.create(x, y, key).setDepth(8);
        m.setDisplaySize(46, 46);
        m.body.setCircle(16, m.width / 2 - 16, m.height / 2 - 16);
        m.hp = (18 + this.elapsed * 0.9) * this.stage.enemyMult * (this.hyper ? 1.12 : 1);
        m.maxHp = m.hp;
        m.spd = (65 + Math.min(75, this.elapsed * 0.6)) * (0.9 + this.stage.enemyMult * 0.1) * (this.hyper ? HYPER.enemySpeed : 1);
        m.isBoss = false;
        m.frozenUntil = 0;
      }
    }

    // 보스 예고: 바닥 경고선 + 느낌표 → 1.4초 뒤 실제 등장
    warnBoss() {
      const ang = Math.random() * Math.PI * 2;
      const x = Phaser.Math.Clamp(this.player.x + Math.cos(ang) * 320, 80, WORLD - 80);
      const y = Phaser.Math.Clamp(this.player.y + Math.sin(ang) * 320, 80, WORLD - 80);
      this.bossPending = true;
      SFX.playBossWarn();
      showWaveWarn(t('bt.warning'));
      this.cameras.main.shake(240, 0.006);

      const ring = this.add.circle(x, y, 120, 0xff2a78, 0.16).setDepth(5);
      ring.setStrokeStyle(6, 0xff2a78, 0.95);
      const mark = this.add.text(x, y - 4, '!', {
        fontFamily: 'Nunito, Jua', fontSize: '70px', color: '#ff2a78', stroke: '#ffffff', strokeThickness: 9,
      }).setOrigin(0.5).setDepth(6);
      this.tweens.add({ targets: ring, scale: { from: 0.35, to: 1 }, alpha: { from: 1, to: 0.2 }, duration: 1400, ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: mark, scale: { from: 0.7, to: 1.2 }, yoyo: true, repeat: 3, duration: 175 });

      this.time.delayedCall(1400, () => {
        ring.destroy();
        mark.destroy();
        if (!this.scene.isActive()) { this.bossPending = false; return; }
        this.bossPending = false;
        this.spawnBoss(x, y);
      });
    }

    spawnBoss(x0, y0) {
      const ang = Math.random() * Math.PI * 2;
      const x = x0 !== undefined ? x0 : Phaser.Math.Clamp(this.player.x + Math.cos(ang) * 320, 60, WORLD - 60);
      const y = y0 !== undefined ? y0 : Phaser.Math.Clamp(this.player.y + Math.sin(ang) * 320, 60, WORLD - 60);
      const b = this.enemies.create(x, y, 'mob_boss').setDepth(9);
      b.setDisplaySize(108, 108);
      b.body.setCircle(38, b.width / 2 - 38, b.height / 2 - 38);
      b.hp = (420 + this.elapsed * 8) * (this.hyper ? 1.2 : 1);
      b.maxHp = b.hp;
      b.spd = 78;
      b.isBoss = true;
      b.isElite = false;
      b.frozenUntil = 0;
      b.pattern = Math.random() < 0.5 ? 'dash' : 'barrage';
      b.nextAttackAt = this.time.now + 2000;
      b.tellUntil = 0;
      b.dashUntil = 0;
      b.aura = this.add.circle(x, y, 62, 0xff2a78, 0.12).setDepth(7);
      this.boss = b;
      const bossTitle = $('hud-boss-title');
      if (bossTitle) bossTitle.textContent = t('hud.bossName');
      $('hud-boss-bar').classList.remove('hidden');
      this.showFloatText(this.player.x, this.player.y - 62, t('bt.bossAppear'), '#be123c', 22);
      this.cameras.main.shake(300, 0.012);
      this.cameras.main.flash(220, 255, 60, 120);
    }

    // 엘리트: 보스보다 약하지만 경고 후 돌진/탄막 패턴
    spawnElite() {
      const ang = Math.random() * Math.PI * 2;
      const dist = 300 + Math.random() * 80;
      const x = Phaser.Math.Clamp(this.player.x + Math.cos(ang) * dist, 60, WORLD - 60);
      const y = Phaser.Math.Clamp(this.player.y + Math.sin(ang) * dist, 60, WORLD - 60);
      const keys = ['mob_ink', 'mob_dust', 'mob_octo'];
      const key = keys[Math.floor(Math.random() * keys.length)];
      const e = this.enemies.create(x, y, key).setDepth(8);
      e.setDisplaySize(74, 74);
      e.body.setCircle(26, e.width / 2 - 26, e.height / 2 - 26);
      e.setTint(0xffd400);
      e.hp = (150 + this.elapsed * 7) * this.stage.enemyMult;
      e.maxHp = e.hp;
      e.spd = (58 + Math.min(50, this.elapsed * 0.4)) * (this.hyper ? HYPER.enemySpeed : 1);
      e.isBoss = false;
      e.isElite = true;
      e.frozenUntil = 0;
      e.pattern = this.eliteCount % 2 === 0 ? 'dash' : 'barrage';
      e.nextAttackAt = this.time.now + 1700;
      e.tellUntil = 0;
      e.dashUntil = 0;
      e.aura = this.add.circle(x, y, 42, 0xffd400, 0.2).setDepth(7);
      this.eliteCount = (this.eliteCount || 0) + 1;

      const warnRing = this.add.circle(x, y, 80, 0xffd400, 0).setDepth(6);
      warnRing.setStrokeStyle(5, 0xffd400, 0.95);
      this.tweens.add({ targets: warnRing, scale: { from: 0.4, to: 1 }, alpha: { from: 1, to: 0 }, duration: 900, onComplete: () => warnRing.destroy() });
      const bang = this.add.text(x, y - 66, '!', {
        fontFamily: 'Nunito, Jua', fontSize: '34px', color: '#f59e0b', stroke: '#1e1b4b', strokeThickness: 6,
      }).setOrigin(0.5).setDepth(10);
      this.tweens.add({ targets: bang, y: y - 92, alpha: 0, duration: 900, onComplete: () => bang.destroy() });
      showWaveWarn(t('bt.eliteWarning'));
      SFX.playBossWarn();
      this.cameras.main.shake(140, 0.004);
    }

    // 엘리트/보스 패턴: 예고 → 돌진 또는 탄막
    updateEnemyPatterns(time) {
      this.enemies.getChildren().forEach((e) => {
        if (!e.active) return;
        if (e.aura) e.aura.setPosition(e.x, e.y);
        if (!(e.isBoss || e.isElite)) return;
        if (time < (e.frozenUntil || 0)) return;
        if (e.dashUntil && time < e.dashUntil) return;
        if (time < (e.nextAttackAt || 0)) return;
        this.startEnemyAttack(e, time);
      });
      this.eBullets.getChildren().forEach((b) => {
        if (Phaser.Math.Distance.Between(b.x, b.y, this.player.x, this.player.y) > 1000) b.destroy();
      });
    }

    startEnemyAttack(e, time) {
      const isBoss = !!e.isBoss;
      const pattern = e.pattern || 'dash';
      const tell = isBoss ? 640 : 500;
      e.tellUntil = time + tell;
      e.nextAttackAt = time + (isBoss ? 3800 : 4300);
      e.setVelocity(0, 0);

      if (pattern === 'dash') {
        const ang = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        const line = this.add.line(0, 0, e.x, e.y, e.x + Math.cos(ang) * 560, e.y + Math.sin(ang) * 560, 0xff2a78, 0.6)
          .setOrigin(0, 0).setLineWidth(isBoss ? 14 : 9).setDepth(5);
        this.tweens.add({ targets: line, alpha: 0, duration: tell, onComplete: () => line.destroy() });
        this.showFloatText(e.x, e.y - 54, t('bt.dash'), '#ff2a78', 16);
        this.time.delayedCall(tell, () => {
          if (!e.active || !this.scene.isActive()) return;
          e.tellUntil = 0;
          e.dashUntil = this.time.now + 430;
          const sp = isBoss ? 470 : 400;
          e.setVelocity(Math.cos(ang) * sp, Math.sin(ang) * sp);
          this.cameras.main.shake(110, isBoss ? 0.008 : 0.005);
          this.hitFlash(e.x, e.y, 60, 0xff2a78);
        });
      } else {
        this.showFloatText(e.x, e.y - 54, t('bt.barrage'), '#a855f7', 16);
        const ring = this.add.circle(e.x, e.y, 30, 0xa855f7, 0.25).setDepth(6);
        ring.setStrokeStyle(4, 0xa855f7, 0.9);
        this.tweens.add({ targets: ring, scale: 2.6, alpha: 0, duration: tell, onComplete: () => ring.destroy() });
        this.time.delayedCall(tell, () => {
          if (!e.active || !this.scene.isActive()) return;
          e.tellUntil = 0;
          this.fireBarrage(e.x, e.y, isBoss ? 12 : 8, isBoss ? 215 : 185, isBoss ? 11 : 8);
        });
      }
    }

    fireBarrage(x, y, count, speed, dmg) {
      const base = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const a = base + (Math.PI * 2 * i) / count;
        if (!this.textures.exists('ink_tex')) break;
        const b = this.eBullets.create(x, y, 'ink_tex').setDepth(12);
        b.dmg = dmg;
        b.setScale(0.85 + Math.random() * 0.3);
        b.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
        this.time.delayedCall(5000, () => b.active && b.destroy());
      }
      SFX.playBossWarn();
      this.cameras.main.shake(90, 0.004);
    }

    onEnemyBulletHit(player, bullet) {
      if (!bullet.active || this.paused) return;
      bullet.destroy();
      this.takeDamage(Math.max(3, Math.round((bullet.dmg || 8) * (this.defMult || 1))));
    }

    hasArcana(id) {
      return this.arcanas.indexOf(id) !== -1;
    }

    applyArcana(id) {
      const a = getArcana(id);
      if (!a || this.hasArcana(id)) return;
      this.arcanas.push(id);
      if (!Array.isArray(this.save.discoveredArcanas)) this.save.discoveredArcanas = [];
      if (!this.save.discoveredArcanas.includes(id)) this.save.discoveredArcanas.push(id);

      if (id === 'glass') {
        this.baseAtkMult *= 1.35;
        this.maxHp = Math.max(30, Math.round(this.maxHp * 0.75));
        this.hp = Math.min(this.hp, this.maxHp);
        this.drawHpBar();
      } else if (id === 'magnet') {
        this.baseMagnet *= 1.9;
        this.xpPerGem *= 1.5;
      } else if (id === 'fever') {
        this.feverGainMult *= 1.6;
        this.feverDuration += 3;
      }
      this.recalcPassives();
      persist();
      SFX.playEvolve();
      if (this.player) {
        this.showFloatText(this.player.x, this.player.y - 54, t('arcana.picked', { name: L(a) }), '#ffd400', 17);
        this.cameras.main.flash(230, 255, 240, 150);
      }
      this.updateHUD();
    }

    // 판 시작 전(또는 첫 보스 격파 후) 아르카나 3지선다
    openArcanaChoice(kind = 'first') {
      const pool = Phaser.Utils.Array.Shuffle(ARCANA.filter((a) => !this.hasArcana(a.id))).slice(0, 3);
      if (!pool.length) return;
      this.paused = true;
      this.physics.pause();
      const ribbon = $('arcana-ribbon');
      const sub = $('arcana-sub');
      const skip = $('btn-arcana-skip');
      if (ribbon) ribbon.textContent = t(kind === 'second' ? 'arcana.secondRibbon' : 'arcana.ribbon');
      if (sub) sub.textContent = t(kind === 'second' ? 'arcana.secondSub' : 'arcana.sub');
      if (skip) skip.textContent = t(kind === 'second' ? 'arcana.skipSecond' : 'arcana.skip');
      const box = $('arcana-choices');
      box.innerHTML = pool.map((a) => `
        <button class="arcana-card" data-id="${a.id}">
          <div class="choice-ico">${a.icon}</div>
          <div class="choice-info">
            <h3>${L(a)}</h3>
            <p>${L(a, 'desc')}</p>
          </div>
          <span class="choice-tag" style="background:#ffd400;">🎴</span>
        </button>
      `).join('');
      $('arcana-modal').classList.remove('hidden');
      const close = () => {
        $('arcana-modal').classList.add('hidden');
        this.paused = false;
        this.physics.resume();
      };
      box.querySelectorAll('.arcana-card').forEach((btn) => {
        btn.onclick = () => {
          this.applyArcana(btn.dataset.id);
          close();
          this.updateHUD();
        };
      });
      if (skip) {
        skip.onclick = () => {
          close();
        };
      }
    }

    isMaxedBuild() {
      const wIds = Object.keys(this.weapons);
      const pIds = Object.keys(this.passives);
      return wIds.length >= 6 && wIds.every((k) => this.weapons[k] >= 5)
        && pIds.length >= 6 && pIds.every((k) => this.passives[k] >= 5);
    }

    // 리미트 브레이크: 모든 장비 만렙 이후에도 무한 미세 성장
    applyLimitBreak() {
      this.limitBreak = (this.limitBreak || 0) + 1;
      this.baseAtkMult *= 1.04;
      this.baseSpdMult *= 1.015;
      this.baseAreaMult = (this.baseAreaMult || 1) + 0.02;
      this.baseCdMult = Math.max(0.4, (this.baseCdMult || 1) * 0.985);
      this.recalcPassives();
      SFX.playEvolve();
      this.cameras.main.shake(190, 0.005);
      this.cameras.main.flash(220, 255, 230, 120);
      if (this.player) this.showFloatText(this.player.x, this.player.y - 62, t('levelup.limitFloat', { n: this.limitBreak }), '#ffd400', 20);
      this.updateHUD();
    }

    hitFlash(x, y, size, color) {
      const f = this.add.circle(x, y, size * 0.5, 0xffffff, 0.9).setDepth(16);
      f.setStrokeStyle(3, color || 0xffffff, 0.9);
      this.tweens.add({ targets: f, scale: 2.1, alpha: 0, duration: 190, onComplete: () => f.destroy() });
    }

    spawnWorldLandmarks() {
      const id = this.stage.id;
      for (let i = 0; i < 42; i++) {
        const lx = 90 + Math.random() * (WORLD - 180);
        const ly = 90 + Math.random() * (WORLD - 180);
        if (Phaser.Math.Distance.Between(lx, ly, WORLD / 2, WORLD / 2) < 160) continue;
        const g = this.add.container(lx, ly).setDepth(3);
        const sh = this.add.ellipse(0, 18, 42, 16, 0x1e1b4b, 0.22);
        g.add(sh);
        if (id === 'meadow') {
          g.add(this.add.rectangle(0, 6, 12, 22, 0x92400e).setStrokeStyle(2, 0x1e1b4b));
          g.add(this.add.circle(0, -14, 22, 0x22c55e).setStrokeStyle(2.5, 0x1e1b4b));
          g.add(this.add.circle(-7, -18, 6, 0x86efac, 0.7));
        } else if (id === 'beach') {
          g.add(this.add.rectangle(0, 2, 10, 28, 0xb45309).setStrokeStyle(2, 0x1e1b4b));
          g.add(this.add.ellipse(-12, -14, 24, 10, 0x16a34a).setAngle(-25).setStrokeStyle(2, 0x1e1b4b));
          g.add(this.add.ellipse(12, -14, 24, 10, 0x22c55e).setAngle(25).setStrokeStyle(2, 0x1e1b4b));
          g.add(this.add.circle(0, -18, 12, 0x4ade80).setStrokeStyle(2, 0x1e1b4b));
        } else if (id === 'candy') {
          g.add(this.add.rectangle(0, 4, 7, 26, 0xffffff).setStrokeStyle(2, 0x1e1b4b));
          g.add(this.add.circle(0, -14, 16, i % 2 === 0 ? 0xff4d8d : 0x38bdf8).setStrokeStyle(2.5, 0x1e1b4b));
          g.add(this.add.circle(0, -14, 8, 0xffffff, 0.55));
        } else if (id === 'cosmos') {
          g.add(this.add.polygon(0, -6, [0, -24, 14, 0, 0, 14, -14, 0], i % 2 === 0 ? 0xa855f7 : 0x38bdf8).setStrokeStyle(2.5, 0xffffff));
        } else if (id === 'snow') {
          g.add(this.add.triangle(0, -10, -18, 18, 0, -24, 18, 18, 0x38bdf8).setStrokeStyle(2.5, 0x1e1b4b));
          g.add(this.add.triangle(0, -18, -12, 6, 0, -24, 12, 6, 0xffffff, 0.85));
        } else {
          g.add(this.add.rectangle(0, -2, 20, 32, 0xfef3c7).setStrokeStyle(2.5, 0x1e1b4b));
          g.add(this.add.rectangle(0, -18, 26, 8, 0xfbbf24).setStrokeStyle(2, 0x1e1b4b));
        }
      }
    }

    spawnAmbientParticles() {
      const cols = {
        meadow: [0xffffff, 0xfef08a, 0xf9a8d4],
        beach: [0x7dd3fc, 0xffffff, 0xfde047],
        candy: [0xf472b6, 0x38bdf8, 0xfde047],
        cosmos: [0xc084fc, 0x38bdf8, 0xffffff],
        snow: [0xffffff, 0xe0f2fe],
        castle: [0xfde047, 0xe879f9, 0xffffff],
      }[this.stage.id] || [0xffffff];
      for (let i = 0; i < 26; i++) {
        const p = this.add.circle(Math.random() * 450, Math.random() * 800, 3 + Math.random() * 3, cols[i % cols.length], 0.55)
          .setScrollFactor(0)
          .setDepth(25);
        this.tweens.add({
          targets: p,
          y: p.y + 180 + Math.random() * 140,
          x: p.x + (Math.random() - 0.5) * 90,
          alpha: 0.1,
          duration: 3200 + Math.random() * 2500,
          repeat: -1,
          onRepeat: () => {
            p.setPosition(Math.random() * 450, -10);
            p.setAlpha(0.55);
          },
        });
      }
    }

    update(time, delta) {
      if (this.paused) return;
      if (this.pendingSecondArcana) {
        this.pendingSecondArcana = false;
        this.openArcanaChoice('second');
        return;
      }
      const dt = delta / 1000;
      this.elapsed += dt;
      this.noHitTime += dt;

      if (this.feverTimer > 0) {
        this.feverTimer -= dt;
        this.fever = Math.max(0, (this.feverTimer / (this.feverDuration || 8.0)) * 100);
        if (this.feverTimer <= 0) SFX.setFever(false);
      }

      // 이동 계산
      let vx = 0, vy = 0;
      if (this.cursors.left.isDown || this.keys.A.isDown) vx -= 1;
      if (this.cursors.right.isDown || this.keys.D.isDown) vx += 1;
      if (this.cursors.up.isDown || this.keys.W.isDown) vy -= 1;
      if (this.cursors.down.isDown || this.keys.S.isDown) vy += 1;
      if (this.joy.active) { vx = this.joy.dx; vy = this.joy.dy; }

      const onPaint = this.isOnPainted(this.player.x, this.player.y);
      $('hud-color-buff').classList.toggle('hidden', !onPaint);

      const speed = 195 * this.spdMult * (onPaint ? 1.25 : 1.0) * (this.feverTimer > 0 ? 1.35 : 1.0);
      const len = Math.hypot(vx, vy);
      if (len > 0.05) {
        const nx = vx / Math.max(1, len);
        const ny = vy / Math.max(1, len);
        this.player.setVelocity(nx * speed, ny * speed);
        if (nx < -0.1) this.player.setFlipX(true);
        else if (nx > 0.1) this.player.setFlipX(false);
        this.player.y += Math.sin(time * 0.02) * 0.35;
      } else {
        this.player.setVelocity(0, 0);
      }

      this.playerShadow.setPosition(this.player.x, this.player.y + 26);
      this.hpBg.setPosition(this.player.x, this.player.y + 39);
      this.hpFill.setPosition(this.player.x, this.player.y + 39).setSize(Math.max(0, (this.hp / this.maxHp) * 50), 5);
      this.feverAura.setPosition(this.player.x, this.player.y).setVisible(this.feverTimer > 0);
      if (this.feverTimer > 0) this.feverAura.setScale(1 + Math.sin(time * 0.02) * 0.14);

      // 무기 자동 발사 (아르카나 '스텝 템포': 빠를수록 공속 UP)
      let rateBonus = (onPaint ? 1.25 : 1.0) * (this.feverTimer > 0 ? 2.2 : 1.0);
      if (this.hasArcana('tempo')) {
        rateBonus *= 1 + Math.min(0.55, Math.max(0, (this.spdMult - 1) * 0.9 + (onPaint ? 0.12 : 0)));
      }
      this.fireWeapons((dt * rateBonus) / (this.cdMult || 1), time);

      // 롤러 & 마법방패 위성 회전 & 색칠
      this.rollers.forEach((r, idx) => {
        const ang = time * 0.0045 * (this.feverTimer > 0 ? 1.8 : 1) + r.angleOffset;
        const rad = r.rad || 76;
        const rx = this.player.x + Math.cos(ang) * rad;
        const ry = this.player.y + Math.sin(ang) * rad;
        r.setPosition(rx, ry).setRotation(ang + Math.PI / 2);
        if (Math.random() < 0.25) this.stampSplash(rx, ry, 42, PALETTE[idx % PALETTE.length]);
        this.enemies.getChildren().forEach((e) => {
          if (Phaser.Math.Distance.Between(rx, ry, e.x, e.y) < 34) {
            const last = r.hitMap.get(e) || 0;
            if (time - last > 350) {
              r.hitMap.set(e, time);
              this.damageEnemy(e, (r.dmgBase || 18) * this.atkMult, rx, ry);
            }
          }
        });
      });

      // 몬스터 추적 & 자석 젬 (돌진/예고 중에는 속도 유지)
      this.enemies.getChildren().forEach((e) => {
        if (time < (e.frozenUntil || 0)) {
          e.setVelocity(0, 0);
          return;
        }
        if (e.tellUntil && time < e.tellUntil) {
          e.setVelocity(0, 0);
          return;
        }
        if (e.dashUntil && time < e.dashUntil) return;
        const ang = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        e.setVelocity(Math.cos(ang) * e.spd, Math.sin(ang) * e.spd);
      });

      // 엘리트 · 보스 패턴 (예고 → 돌진/탄막)
      this.updateEnemyPatterns(time);

      this.gems.getChildren().forEach((g) => {
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, g.x, g.y);
        if (d < this.magnetRadius) {
          const ang = Math.atan2(this.player.y - g.y, this.player.x - g.x);
          g.setVelocity(Math.cos(ang) * 380, Math.sin(ang) * 380);
        }
      });

      if (this.boss && this.boss.active) {
        $('hud-boss-fill').style.width = `${Math.max(0, (this.boss.hp / this.boss.maxHp) * 100)}%`;
      }

      if (Math.floor(time / 120) !== Math.floor((time - delta) / 120)) {
        this.updateHUD();
      }
    }

    fireWeapons(dt, time) {
      for (let i = 0; i < WEAPON_FIRE.length; i++) {
        const cfg = WEAPON_FIRE[i];
        const lv = this.weapons[cfg.id];
        if (!lv) continue;
        this.wTimers[cfg.id] = (this.wTimers[cfg.id] || 0) - dt;
        if (this.wTimers[cfg.id] > 0) continue;
        this.wTimers[cfg.id] = Math.max(cfg.min, cfg.base - lv * cfg.step);
        this.castWeapon(cfg.id);
        // 아르카나 '메아리 팔레트': 25% 확률로 한 번 더
        if (this.hasArcana('echo') && Math.random() < 0.25) {
          this.time.delayedCall(110, () => this.scene.isActive() && this.castWeapon(cfg.id));
        }
      }
    }

    castWeapon(id) {
      switch (id) {
        case 'hammer': this.castHammer(); break;
        case 'bubble': this.castBubble(); break;
        case 'duck': this.castDuck(); break;
        case 'popcorn': this.castPopcorn(); break;
        case 'lemon': this.castLemon(); break;
        case 'balloon': this.castBalloon(); break;
        case 'note': this.castNote(); break;
        case 'prism': this.castPrism(); break;
        case 'fan': this.castFan(); break;
        case 'snowball': this.castSnowball(); break;
        case 'meteor': this.castMeteor(); break;
        case 'thunder': this.castThunder(); break;
        default: break;
      }
    }
    spawnChest(x, y) {
      const cx = Phaser.Math.Clamp(x, 60, WORLD - 60);
      const cy = Phaser.Math.Clamp(y, 60, WORLD - 60);
      const c = this.chests.create(cx, cy, 'chest_tex').setDepth(7);
      this.tweens.add({ targets: c, scale: 1.15, yoyo: true, repeat: -1, duration: 420 });
    }

    onCollectChest(player, chest) {
      if (!chest.active || this.paused) return;
      chest.destroy();
      this.paused = true;
      this.physics.pause();
      SFX.playFever();

      const picks = [];
      const evolvable = this.getEvolvableWeapons();
      if (evolvable.length > 0) {
        const evoId = evolvable[0];
        this.tryEvolveWeapon(evoId);
        const w = WEAPONS[evoId];
        const p = PASSIVES[w.pair];
        picks.push(`🌟 <b>[${I18N.isEn ? 'EVOLUTION!' : '초월 진화!'}]</b> ${w.icon}+${p.icon} → <b>${L(w, 'evoName')}</b>!`);
      } else {
        const upgradeableW = Object.keys(this.weapons).filter((k) => this.weapons[k] < 5);
        const upgradeableP = Object.keys(this.passives).filter((k) => this.passives[k] < 5);
        const cnt = Math.random() < 0.35 ? 2 : 1;
        for (let i = 0; i < cnt; i++) {
          if (upgradeableW.length > 0 && (upgradeableP.length === 0 || Math.random() < 0.65)) {
            const wId = upgradeableW[Math.floor(Math.random() * upgradeableW.length)];
            this.addWeapon(wId);
            const w = WEAPONS[wId];
            picks.push(`${w.icon} <b>${L(w)}</b> Lv.${this.weapons[wId]} ${I18N.isEn ? 'upgraded!' : '강화!'}`);
          } else if (upgradeableP.length > 0) {
            const pId = upgradeableP[Math.floor(Math.random() * upgradeableP.length)];
            this.addPassive(pId);
            const p = PASSIVES[pId];
            picks.push(`${p.icon} <b>${L(p)}</b> Lv.${this.passives[pId]} ${I18N.isEn ? 'upgraded!' : '강화!'}`);
          }
        }
        if (picks.length === 0) picks.push(t('bt.allMax'));
      }
      const bonusGems = this.save.vipActive ? 40 : 20;
      this.runGems += bonusGems;
      this.save.coins += 150;
      persist();

      $('chest-rewards').innerHTML = `
        ${picks.map((p) => `<div class="card-box" style="margin:0;padding:8px;">${p}</div>`).join('')}
        <div class="card-box" style="margin:0;padding:8px;">${t('bt.chestCoins', { g: bonusGems })}</div>
      `;
      $('chest-modal').classList.remove('hidden');
      $('btn-chest-ok').onclick = () => {
        $('chest-modal').classList.add('hidden');
        this.paused = false;
        this.physics.resume();
      };
    }

    castLemon() {
      const target = this.nearestEnemy();
      const baseAng = target
        ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
        : Math.random() * Math.PI * 2;
      const cnt = 1 + Math.floor(this.weapons.lemon / 2);
      for (let i = 0; i < cnt; i++) {
        const a = baseAng + (i - (cnt - 1) / 2) * 0.16;
        const p = this.projectiles.create(this.player.x, this.player.y, 'lemon_tex').setDepth(11);
        p.kind = 'pop';
        p.dmg = (14 + this.weapons.lemon * 5) * this.atkMult;
        p.setVelocity(Math.cos(a) * 440, Math.sin(a) * 440);
        this.time.delayedCall(900, () => p.active && p.destroy());
      }
    }

    castBalloon() {
      const tx = Phaser.Math.Clamp(this.player.x + (Math.random() - 0.5) * 200, 60, WORLD - 60);
      const ty = Phaser.Math.Clamp(this.player.y + (Math.random() - 0.5) * 200, 60, WORLD - 60);
      const b = this.add.image(tx, ty, 'balloon_tex').setDepth(14).setScale(0.6);
      this.tweens.add({
        targets: b,
        scale: 1.55,
        duration: 450,
        onComplete: () => {
          b.destroy();
          SFX.playBoing();
          this.stampSplash(tx, ty, 150, 0xfb7185);
          this.enemies.getChildren().forEach((e) => {
            if (Phaser.Math.Distance.Between(tx, ty, e.x, e.y) < 120) {
              this.damageEnemy(e, (30 + this.weapons.balloon * 11) * this.atkMult, tx, ty, 110);
            }
          });
        },
      });
    }

    castNote() {
      const cnt = 4 + this.weapons.note * 2;
      for (let i = 0; i < cnt; i++) {
        const a = (Math.PI * 2 * i) / cnt;
        const n = this.projectiles.create(this.player.x, this.player.y, 'note_tex').setDepth(11);
        n.kind = 'pop';
        n.dmg = (18 + this.weapons.note * 6) * this.atkMult;
        n.setVelocity(Math.cos(a) * 270, Math.sin(a) * 270);
        this.time.delayedCall(950, () => n.active && n.destroy());
      }
      this.stampSplash(this.player.x, this.player.y, 110, 0xc084fc);
    }

    castPrism() {
      const target = this.nearestEnemy();
      const ang = target
        ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
        : Math.random() * Math.PI * 2;
      const len = 320;
      const ex = this.player.x + Math.cos(ang) * len;
      const ey = this.player.y + Math.sin(ang) * len;
      const beam = this.add.line(0, 0, this.player.x, this.player.y, ex, ey, 0xf472b6, 0.9)
        .setOrigin(0, 0).setLineWidth(14 + this.weapons.prism * 3).setDepth(13);
      SFX.playFever();
      for (let s = 0.2; s <= 1.0; s += 0.25) {
        this.stampSplash(this.player.x + Math.cos(ang) * len * s, this.player.y + Math.sin(ang) * len * s, 95, PALETTE[Math.floor(Math.random() * PALETTE.length)]);
      }
      this.enemies.getChildren().forEach((e) => {
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y);
        if (d < len) {
          const ea = Math.atan2(e.y - this.player.y, e.x - this.player.x);
          if (Math.abs(Phaser.Math.Angle.Wrap(ea - ang)) < 0.35) {
            this.damageEnemy(e, (34 + this.weapons.prism * 12) * this.atkMult, this.player.x, this.player.y, 90);
          }
        }
      });
      this.tweens.add({ targets: beam, alpha: 0, duration: 240, onComplete: () => beam.destroy() });
    }

    castFan() {
      const target = this.nearestEnemy();
      const baseAng = target
        ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
        : 0;
      for (let k = -2; k <= 2; k++) {
        const a = baseAng + k * 0.22;
        const p = this.projectiles.create(this.player.x, this.player.y, 'popcorn_tex').setTint(0x10d998).setDepth(11);
        p.kind = 'pop';
        p.dmg = (16 + this.weapons.fan * 5) * this.atkMult;
        p.setVelocity(Math.cos(a) * 320, Math.sin(a) * 320);
        this.time.delayedCall(650, () => p.active && p.destroy());
      }
    }

    castSnowball() {
      const lv = this.weapons.snowball;
      const count = lv >= 5 ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const target = this.nearestEnemy();
        const baseA = target ? Math.atan2(target.y - this.player.y, target.x - this.player.x) : Math.random() * Math.PI * 2;
        const a = baseA + (i - (count - 1) / 2) * 0.26;
        const p = this.projectiles.create(this.player.x, this.player.y, 'bubble_tex').setTint(0x7dd3fc).setScale(1.15).setDepth(11);
        p.kind = 'pop';
        p.dmg = (18 + lv * 6) * this.atkMult;
        p.setVelocity(Math.cos(a) * 290, Math.sin(a) * 290);
        this.time.delayedCall(900, () => p.active && p.destroy());
      }
    }

    castMeteor() {
      const lv = this.weapons.meteor;
      const count = lv >= 5 ? 4 : (lv >= 3 ? 2 : 1);
      for (let i = 0; i < count; i++) {
        const mx = this.player.x + Phaser.Math.Between(-150, 150);
        const my = this.player.y + Phaser.Math.Between(-150, 150);
        const warn = this.add.circle(mx, my, 46, 0x4ade80, 0.25).setStrokeStyle(2, 0x16a34a).setDepth(4);
        this.time.delayedCall(260, () => {
          warn.destroy();
          if (!this.scene.isActive()) return;
          const rad = lv >= 5 ? 115 : 85;
          this.paintAt(mx, my, rad * 0.72);
          SFX.playBoom();
          const boom = this.add.circle(mx, my, 18, 0x4ade80, 0.7).setDepth(14);
          this.tweens.add({ targets: boom, scale: rad / 18, alpha: 0, duration: 280, onComplete: () => boom.destroy() });
          this.enemies.getChildren().forEach((e) => {
            if (Phaser.Math.Distance.Between(mx, my, e.x, e.y) <= rad) {
              this.damageEnemy(e, (28 + lv * 8) * this.atkMult, mx, my, 120);
            }
          });
        });
      }
    }

    castThunder() {
      const lv = this.weapons.thunder;
      const list = this.enemies.getChildren().slice();
      if (!list.length) return;
      const hits = Math.min(list.length, lv >= 5 ? 5 : 2 + Math.floor(lv / 2));
      for (let i = 0; i < hits; i++) {
        const e = list[Math.floor(Math.random() * list.length)];
        if (!e || !e.active) continue;
        const bolt = this.add.line(0, 0, e.x, e.y - 160, e.x, e.y, 0xe879f9, 0.95).setOrigin(0, 0).setLineWidth(5).setDepth(15);
        this.tweens.add({ targets: bolt, alpha: 0, duration: 220, onComplete: () => bolt.destroy() });
        this.paintAt(e.x, e.y, 44);
        this.damageEnemy(e, (26 + lv * 9) * this.atkMult, e.x, e.y - 20, 80);
      }
    }

    nearestEnemy() {
      let best = null, minD = 99999;
      this.enemies.getChildren().forEach((e) => {
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y);
        if (d < minD) { minD = d; best = e; }
      });
      return best;
    }

    castHammer() {
      const lv = this.weapons.hammer;
      const rad = 110 + lv * 16;
      const hx = this.player.x + (this.player.flipX ? -48 : 48);
      const hy = this.player.y - 10;

      const ring = this.add.circle(hx, hy, 18, 0xffd400, 0.45).setStrokeStyle(4, 0x1e1b4b).setDepth(14);
      const txt = this.add.text(hx, hy - 18, '🔨 뿅!', { fontFamily: 'Jua', fontSize: '22px', color: '#ff2a78', stroke: '#fff', strokeThickness: 4 }).setOrigin(0.5).setDepth(15);
      this.tweens.add({ targets: ring, radius: rad, alpha: 0, duration: 280, onComplete: () => ring.destroy() });
      this.tweens.add({ targets: txt, y: hy - 54, alpha: 0, duration: 420, onComplete: () => txt.destroy() });

      SFX.playBoing();
      this.cameras.main.shake(90, 0.004);
      this.stampSplash(hx, hy, rad * 1.35, PALETTE[Math.floor(Math.random() * PALETTE.length)]);

      this.enemies.getChildren().forEach((e) => {
        if (Phaser.Math.Distance.Between(hx, hy, e.x, e.y) <= rad) {
          this.damageEnemy(e, (26 + lv * 10) * this.atkMult, hx, hy, 120);
        }
      });
    }

    castBubble() {
      const target = this.nearestEnemy();
      const ang = target ? Math.atan2(target.y - this.player.y, target.x - this.player.x) : Math.random() * Math.PI * 2;
      const cnt = Math.min(4, 1 + Math.floor((this.weapons.bubble - 1) / 2));
      SFX.playPop();
      for (let i = 0; i < cnt; i++) {
        const a = ang + (i - (cnt - 1) / 2) * 0.22;
        const p = this.projectiles.create(this.player.x, this.player.y, 'bubble_tex').setDepth(11);
        p.kind = 'bubble';
        p.dmg = (18 + this.weapons.bubble * 7) * this.atkMult;
        p.setVelocity(Math.cos(a) * 340, Math.sin(a) * 340);
        this.time.delayedCall(1500, () => p.active && p.destroy());
      }
    }

    castDuck() {
      const target = this.nearestEnemy();
      const ang = target ? Math.atan2(target.y - this.player.y, target.x - this.player.x) : 0;
      const cnt = Math.min(3, 1 + Math.floor(this.weapons.duck / 2));
      SFX.playQuack();
      for (let i = 0; i < cnt; i++) {
        const a = ang + i * 0.4;
        const d = this.projectiles.create(this.player.x, this.player.y, 'duck_tex').setDepth(12);
        d.kind = 'duck';
        d.dmg = (22 + this.weapons.duck * 8) * this.atkMult;
        d.setVelocity(Math.cos(a) * 390, Math.sin(a) * 390);
        this.tweens.add({ targets: d, angle: 720, duration: 1200 });
        this.time.delayedCall(520, () => {
          if (d.active && this.player.active) {
            const back = Math.atan2(this.player.y - d.y, this.player.x - d.x);
            d.setVelocity(Math.cos(back) * 430, Math.sin(back) * 430);
          }
        });
        this.time.delayedCall(1200, () => d.active && d.destroy());
      }
    }

    castPopcorn() {
      const target = this.nearestEnemy();
      const tx = target ? target.x : this.player.x + (Math.random() - 0.5) * 200;
      const ty = target ? target.y : this.player.y + (Math.random() - 0.5) * 200;
      const corn = this.add.image(this.player.x, this.player.y, 'popcorn_tex').setDepth(12);
      this.tweens.add({
        targets: corn,
        x: tx,
        y: ty,
        scale: 1.5,
        duration: 360,
        onComplete: () => {
          corn.destroy();
          SFX.playBoom();
          this.stampSplash(tx, ty, 130, 0xffd400);
          this.showFloatText(tx, ty - 16, '🍿 펑!', '#ff7a00', 18);
          this.enemies.getChildren().forEach((e) => {
            if (Phaser.Math.Distance.Between(tx, ty, e.x, e.y) < 95) {
              this.damageEnemy(e, (28 + this.weapons.popcorn * 10) * this.atkMult, tx, ty, 90);
            }
          });
          // 4방향 미니 팝콘탄
          for (let k = 0; k < 4; k++) {
            const a = (Math.PI / 2) * k + 0.4;
            const sub = this.projectiles.create(tx, ty, 'popcorn_tex').setScale(0.75).setDepth(11);
            sub.kind = 'pop';
            sub.dmg = (12 + this.weapons.popcorn * 4) * this.atkMult;
            sub.setVelocity(Math.cos(a) * 260, Math.sin(a) * 260);
            this.time.delayedCall(600, () => sub.active && sub.destroy());
          }
        },
      });
    }

    onProjHit(proj, enemy) {
      if (!proj.active || !enemy.active) return;
      if (proj.kind === 'bubble') {
        enemy.frozenUntil = this.time.now + 550;
        this.stampSplash(enemy.x, enemy.y, 70, 0x00b4ff);
        this.damageEnemy(enemy, proj.dmg, proj.x, proj.y, 40);
        this.trySplit(proj);
        proj.destroy();
      } else if (proj.kind === 'pop') {
        this.damageEnemy(enemy, proj.dmg, proj.x, proj.y, 30);
        this.trySplit(proj);
        proj.destroy();
      } else if (proj.kind === 'duck') {
        if (!proj.lastHit || this.time.now - proj.lastHit > 250) {
          proj.lastHit = this.time.now;
          this.damageEnemy(enemy, proj.dmg, proj.x, proj.y, 60);
        }
      }
    }

    // 아르카나 '분열 투사체': 명중 시 35% 확률로 두 갈래 분열
    trySplit(proj) {
      if (!this.hasArcana('split') || proj.noSplit || Math.random() >= 0.35) return;
      const v = proj.body ? proj.body.velocity : null;
      const ang = v ? Math.atan2(v.y, v.x) : Math.random() * Math.PI * 2;
      for (let i = 0; i < 2; i++) {
        const a = ang + (i === 0 ? 0.6 : -0.6);
        const p = this.projectiles.create(proj.x, proj.y, 'popcorn_tex').setTint(0x38bdf8).setScale(0.8).setDepth(11);
        p.kind = 'pop';
        p.noSplit = true;
        p.dmg = proj.dmg * 0.55;
        p.setVelocity(Math.cos(a) * 300, Math.sin(a) * 300);
        this.time.delayedCall(600, () => p.active && p.destroy());
      }
    }

    damageEnemy(e, dmg, srcX, srcY, knock = 0) {
      if (!e.active) return;
      const crit = Math.random() < (this.critChance || 0.12);
      const val = Math.max(1, Math.round(dmg * (crit ? (this.critMult || 1.85) : 1)));
      e.hp -= val;
      e.setTintFill(0xffffff);
      this.time.delayedCall(80, () => e.active && e.clearTint());

      if (crit) {
        this.showFloatText(e.x, e.y - 28, `${t('bt.crit')} ${val}!`, '#ff7a00', 21);
        this.hitFlash(e.x, e.y, 54, 0xffd400);
        if (!this.lastShake || this.time.now - this.lastShake > 90) {
          this.lastShake = this.time.now;
          this.cameras.main.shake(90, 0.0045);
        }
      } else {
        const isBig = val >= 45;
        this.showFloatText(e.x, e.y - 20, isBig ? `${val}!` : `${val}`, isBig ? '#ff2a78' : '#1e1b4b', isBig ? 18 : 14);
      }

      if (knock > 0) {
        const ang = Math.atan2(e.y - srcY, e.x - srcX);
        e.x += Math.cos(ang) * (knock * 0.42);
        e.y += Math.sin(ang) * (knock * 0.42);
        this.tweens.add({ targets: e, scaleX: e.scaleX * 1.1, scaleY: e.scaleY * 0.9, yoyo: true, duration: 70 });
      }

      if (e.hp <= 0) this.killEnemy(e, srcX, srcY);
    }

    killEnemy(e, srcX, srcY) {
      const isBoss = !!e.isBoss;
      const isElite = !!e.isElite;
      this.kills++;
      this.save.totalKills = (this.save.totalKills || 0) + 1;
      const col = PALETTE[Math.floor(Math.random() * PALETTE.length)];
      this.stampSplash(e.x, e.y, isBoss ? 260 : isElite ? 150 : 92, col);
      this.hitFlash(e.x, e.y, isBoss ? 130 : isElite ? 80 : 56, col);

      const cnt = isBoss ? 16 : isElite ? 10 : 6;
      for (let k = 0; k < cnt; k++) {
        const ang = Math.random() * Math.PI * 2;
        const sp = this.add.circle(e.x, e.y, 4 + Math.random() * 5, col).setDepth(14);
        this.tweens.add({
          targets: sp,
          x: e.x + Math.cos(ang) * (26 + Math.random() * 42),
          y: e.y + Math.sin(ang) * (26 + Math.random() * 42),
          alpha: 0,
          scale: 0.25,
          duration: 300,
          onComplete: () => sp.destroy(),
        });
      }

      // 아르카나 '물감 대폭발': 처치 시 45% 확률로 주변 폭발
      if (this.hasArcana('burst') && Math.random() < 0.45) {
        this.paintAt(e.x, e.y, 74);
        const burst = this.add.circle(e.x, e.y, 22, col, 0.55).setDepth(14);
        this.tweens.add({ targets: burst, scale: 6, alpha: 0, duration: 260, onComplete: () => burst.destroy() });
        this.enemies.getChildren().slice().forEach((o) => {
          if (o.active && o !== e && Phaser.Math.Distance.Between(e.x, e.y, o.x, o.y) < 120) {
            this.damageEnemy(o, (16 + this.lv * 2.4) * this.atkMult, e.x, e.y, 40);
          }
        });
      }

      this.dropGem(e.x, e.y, (isBoss || isElite) ? 'dia' : (Math.random() < 0.08 ? 'dia' : 'xp'));

      if (e.aura) { e.aura.destroy(); e.aura = null; }
      if (isElite) {
        const eliteGems = Math.round(4 * this.hyperReward);
        this.runGems += eliteGems;
        this.showFloatText(e.x, e.y - 34, `👑 💎 +${eliteGems}`, '#a855f7', 16);
        SFX.playBoom();
        this.cameras.main.shake(180, 0.007);
      }

      if (isBoss) {
        this.bossKillsThisRun = (this.bossKillsThisRun || 0) + 1;
        this.boss = null;
        this.save.totalBossKills = (this.save.totalBossKills || 0) + 1;
        if (!this.save.discoveredMobs.includes('mob_boss')) this.save.discoveredMobs.push('mob_boss');
        if (this.save.totalBossKills >= 3 && !this.save.secretsUnlocked.includes('sec_boss3')) {
          this.save.secretsUnlocked.push('sec_boss3');
          this.save.gems += 300;
          this.showFloatText(e.x, e.y - 68, t('bt.secret'), '#9333ea', 18);
        }
        $('hud-boss-bar').classList.add('hidden');
        const bossGems = Math.round((this.save.vipActive ? 40 : 20) * this.hyperReward);
        this.runGems += bossGems;
        this.spawnChest(e.x, e.y);
        this.showFloatText(e.x, e.y - 40, t('bt.bossKill', { g: bossGems }), '#ff2a78', 22);
        SFX.playFever();
        this.cameras.main.shake(430, 0.016);
        this.cameras.main.flash(340, 255, 240, 160);

        // 첫 보스 격파 후 아르카나 한 장 더 (다른 모달이 닫힌 뒤 표시)
        if (this.bossKillsThisRun === 1 && !this.secondArcanaOffered) {
          this.secondArcanaOffered = true;
          this.pendingSecondArcana = true;
        }
      }
      e.destroy();
    }


    drawHpBar() {
      if (!this.hpFill) return;
      this.hpFill.setSize(Math.max(0, (this.hp / this.maxHp) * 50), 5);
    }
    dropGem(x, y, type) {
      const g = this.gems.create(x, y, type === 'dia' ? 'gem_dia' : 'gem_xp').setDepth(6);
      g.gemType = type;
    }

    onCollectGem(player, g) {
      if (!g.active || this.paused) return;
      const type = g.gemType;
      g.destroy();
      SFX.playGem();
      if (type === 'dia') {
        this.runGems += Math.max(1, Math.round(2 * this.hyperReward));
      } else {
        this.xp += (this.xpPerGem || 3);
        if (this.xp >= this.nextXp) {
          this.xp -= this.nextXp;
          this.lv++;
          this.nextXp = Math.round(this.nextXp * 1.35 + 6);
          this.openLevelUp();
        }
      }
    }

    onPlayerHit(player, enemy) {
      if (!enemy.active || this.paused) return;
      const base = enemy.isBoss ? 18 : enemy.isElite ? 13 : 9;
      this.takeDamage(Math.max(1, Math.round(base * (this.defMult || 1))));
    }

    takeDamage(amount) {
      if (this.paused) return;
      if (this.feverTimer > 0) return; // 피버 중 무적!
      if (this.lastHurt && this.time.now - this.lastHurt <= 450) return;
      this.lastHurt = this.time.now;
      this.noHitTime = 0;
      this.hp -= amount;
      SFX.playHit();
      this.cameras.main.shake(130, 0.009);
      this.hitFlash(this.player.x, this.player.y, 62, 0xff4d8d);
      this.player.setTint(0xff4d8d);
      this.time.delayedCall(150, () => this.player.active && this.player.clearTint());

      // 아르카나 '물감 가시': 피격 반격
      if (this.hasArcana('thorn')) {
        this.paintAt(this.player.x, this.player.y, 74);
        const ring = this.add.circle(this.player.x, this.player.y, 32, 0x10d998, 0.45).setDepth(15);
        this.tweens.add({ targets: ring, scale: 5, alpha: 0, duration: 280, onComplete: () => ring.destroy() });
        this.enemies.getChildren().slice().forEach((o) => {
          if (o.active && Phaser.Math.Distance.Between(this.player.x, this.player.y, o.x, o.y) < 150) {
            this.damageEnemy(o, (20 + this.lv * 3) * this.atkMult, this.player.x, this.player.y, 90);
          }
        });
      }

      if (this.hp <= 0) {
        if (this.freeRevives > 0) {
          this.freeRevives--;
          this.hp = this.maxHp;
          this.drawHpBar();
          this.triggerFever();
          this.showFloatText(this.player.x, this.player.y - 36, t('bt.revive'), '#ffd400', 18);
          return;
        }
        this.hp = 0;
        this.drawHpBar();
        this.triggerGameOver();
      }
    }

    showFloatText(x, y, msg, color = '#1e1b4b', size = 15) {
      if (!this._floatPool) {
        this._floatPool = [];
        for (let i = 0; i < 28; i++) {
          const obj = this.add.text(-999, -999, '', {
            fontFamily: 'Jua',
            fontSize: '16px',
            color: '#1e1b4b',
            stroke: '#ffffff',
            strokeThickness: 3,
          }).setOrigin(0.5).setDepth(20).setVisible(false).setActive(false);
          this._floatPool.push(obj);
        }
      }
      const t = this._floatPool.find((o) => !o.active);
      if (!t) return;
      t.setText(msg).setColor(color).setFontSize(`${size}px`).setPosition(x, y).setAlpha(1).setVisible(true).setActive(true);
      this.tweens.add({
        targets: t,
        y: y - 28,
        alpha: 0,
        duration: 480,
        onComplete: () => t.setVisible(false).setActive(false),
      });
    }

    openLevelUp() {
      // 모든 슬롯 만렙 → 리미트 브레이크 자동 적용 (전투를 끊지 않음)
      if (this.isMaxedBuild()) {
        this.applyLimitBreak();
        return;
      }
      this.paused = true;
      this.physics.pause();
      SFX.playLevelUp();
      const box = $('levelup-choices');
      {
        const candidates = [];
        // 1) 진화 가능 무기
        this.getEvolvableWeapons().forEach((wId) => {
          candidates.push({ kind: 'evolve', id: wId });
        });
        // 2) 액티브 무기 후보 (6칸 미만이면 신규 허용, 6칸이면 보유만)
        const wKeys = Object.keys(this.weapons).length < 6 ? Object.keys(WEAPONS) : Object.keys(this.weapons);
        wKeys.forEach((wId) => {
          if ((this.weapons[wId] || 0) < 5) candidates.push({ kind: 'weapon', id: wId });
        });
        // 3) 패시브 후보 (6칸 미만이면 신규 허용, 6칸이면 보유만)
        const pKeys = Object.keys(this.passives).length < 6 ? Object.keys(PASSIVES) : Object.keys(this.passives);
        pKeys.forEach((pId) => {
          if ((this.passives[pId] || 0) < 5) candidates.push({ kind: 'passive', id: pId });
        });
        const pool = Phaser.Utils.Array.Shuffle(candidates).slice(0, 3);
        if (pool.length === 0) {
          box.innerHTML = `<button class="choice-card" data-kind="heal" data-id="heal"><div class="choice-ico">💖</div><div class="choice-info"><h3>${t('levelup.healTitle')}</h3><p>${t('levelup.healDesc')}</p></div><span class="choice-tag">${t('levelup.tagBonus')}</span></button>`;
        } else {
          box.innerHTML = pool.map((c) => {
            if (c.kind === 'evolve') {
              const w = WEAPONS[c.id];
              const p = PASSIVES[w.pair];
              return `
                <button class="choice-card" data-kind="evolve" data-id="${c.id}" style="border-color:#ffd400;background:linear-gradient(90deg,#fef9c3,#fffbeb);">
                  <div class="choice-ico">${w.icon}</div>
                  <div class="choice-info">
                    <h3>🌟 ${L(w, 'evoName')}</h3>
                    <p>${L(w)} Lv.5 + ${p.icon} ${L(p)}</p>
                    <span class="choice-pair-badge ready">${t('levelup.evolveReady')}</span>
                  </div>
                  <span class="choice-tag" style="background:#ffd400;color:#1e1b4b;">${t('levelup.evolveTag')}</span>
                </button>
              `;
            }
            if (c.kind === 'weapon') {
              const w = WEAPONS[c.id];
              const cur = this.weapons[c.id] || 0;
              const pair = PASSIVES[w.pair];
              const hasPair = (this.passives[w.pair] || 0) > 0;
              return `
                <button class="choice-card" data-kind="weapon" data-id="${c.id}">
                  <div class="choice-ico">${w.icon}</div>
                  <div class="choice-info">
                    <h3>${L(w)}</h3>
                    <p>${L(w, 'desc')}</p>
                    <span class="choice-pair-badge ${hasPair ? 'ready' : ''}">${t('levelup.pairWith', { icon: pair.icon, name: L(pair) })}${hasPair ? t('levelup.pairOwned') : ''}</span>
                  </div>
                  <span class="choice-tag">${cur === 0 ? t('levelup.new') : t('levelup.lv', { lv: cur + 1 })}</span>
                </button>
              `;
            }
            const p = PASSIVES[c.id];
            const cur = this.passives[c.id] || 0;
            const matchingOwned = Object.keys(this.weapons)
              .filter((wId) => WEAPONS[wId].pair === c.id)
              .map((wId) => `${WEAPONS[wId].icon}${L(WEAPONS[wId])}`);
            const pairHint = matchingOwned.length > 0
              ? `<span class="choice-pair-badge ready">${t('levelup.passiveMat', { list: matchingOwned.join(', ') })}</span>`
              : `<span class="choice-pair-badge">${t('levelup.passiveItem')}</span>`;
            return `
              <button class="choice-card" data-kind="passive" data-id="${c.id}">
                <div class="choice-ico">${p.icon}</div>
                <div class="choice-info">
                  <h3>${L(p)}</h3>
                  <p>${L(p, 'desc')}</p>
                  ${pairHint}
                </div>
                <span class="choice-tag" style="background:#38bdf8;">${cur === 0 ? t('levelup.new') : t('levelup.lv', { lv: cur + 1 })}</span>
              </button>
            `;
          }).join('');
        }
      }

      $('levelup-modal').classList.remove('hidden');
      box.querySelectorAll('.choice-card').forEach((btn) => {
        btn.onclick = () => {
          const { kind, id } = btn.dataset;
          if (kind === 'evolve') this.tryEvolveWeapon(id);
          else if (kind === 'weapon') this.addWeapon(id);
          else if (kind === 'passive') this.addPassive(id);
          else if (kind === 'limit') this.applyLimitBreak();
          else { this.hp = this.maxHp; this.runGems += 15; this.drawHpBar(); }
          $('levelup-modal').classList.add('hidden');
          this.paused = false;
          this.physics.resume();
        };
      });
    }

    reviveWithRainbow() {
      this.hp = this.maxHp;
      this.triggerFever();
      this.enemies.getChildren().forEach((e) => {
        if (!e.isBoss && Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y) < 300) {
          this.damageEnemy(e, 999, this.player.x, this.player.y, 180);
        }
      });
      this.paused = false;
      this.physics.resume();
    }

    triggerGameOver() {
      this.paused = true;
      this.physics.pause();
      SFX.stopBGM();

      const paintPct = Math.round((this.paintedCount / (GRID_N * GRID_N)) * 100);
      const earnedCoins = Math.round((this.kills * 2 + paintPct * 3) * this.greedMult);
      const save = getSave();
      save.coins += earnedCoins;
      save.gems += this.runGems;
      if (this.elapsed > save.bestTime) save.bestTime = Math.floor(this.elapsed);
      if (this.stage.id === 'candy' && this.elapsed > (save.candyBestTime || 0)) save.candyBestTime = Math.floor(this.elapsed);
      if (paintPct > save.bestPaint) save.bestPaint = paintPct;
      if (paintPct >= 40 && !save.secretsUnlocked.includes('sec_paint40')) {
        save.secretsUnlocked.push('sec_paint40');
        save.gems += 400;
      }
      if (this.elapsed >= 45 && this.noHitTime >= 45 && !save.secretsUnlocked.includes('sec_nohit')) {
        save.secretsUnlocked.push('sec_nohit');
        save.gems += 200;
      }
      checkStageAutoUnlock(save);
      persist();

      const arcLine = this.arcanas.length
        ? `<div style="grid-column:1 / -1;">${t('go.arcana', { list: this.arcanas.map((id) => { const a = getArcana(id); return a ? `${a.icon}${L(a)}` : id; }).join(' · ') })}</div>`
        : '';
      $('go-summary').innerHTML = `
        <div>${t('go.time', { t: fmtTime(this.elapsed) })}</div>
        <div>${t('go.paint', { p: paintPct })}</div>
        <div>${t('go.kills', { k: this.kills })}</div>
        <div>${t('go.reward', { c: earnedCoins, g: this.runGems })}</div>
        ${this.hyper ? `<div style="grid-column:1 / -1;font-size:12px;color:#b45309;">${t('go.hyperBonus')}</div>` : ''}
        ${arcLine}
      `;
      const offerWrap = $('go-offer-wrap');
      if (offerWrap) {
        if (save.noAdsBoost) {
          offerWrap.innerHTML = `<div style="background:#dcfce7;border:2px solid #16a34a;border-radius:12px;padding:8px;font-size:12px;color:#15803d;margin-bottom:8px;">${t('go.passActive')}</div>`;
        } else {
          const bonusLabel = I18N.isEn ? '🎁 Claim launch bonus coins' : '🎁 출시 기념 보너스 코인 받기';
          offerWrap.innerHTML = `
            <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px;">
              <button class="btn-cartoon btn-yellow" id="btn-go-ad2x" style="width:100%;font-size:13px;">${bonusLabel} (+${earnedCoins} 🪙)</button>
              <button class="btn-cartoon btn-pink" id="btn-go-noads" style="width:100%;font-size:13px;">${t('go.offerNoAds')}</button>
            </div>
          `;
          $('btn-go-ad2x').onclick = () => {
            save.coins += earnedCoins;
            persist(); SFX.playFever();
            $('btn-go-ad2x').disabled = true;
            $('btn-go-ad2x').textContent = t('go.adDone', { c: earnedCoins });
          };
          $('btn-go-noads').onclick = () => {
            $('gameover-modal').classList.add('hidden');
            openDrawer('shop');
          };
        }
      }
      $('gameover-modal').classList.remove('hidden');
    }

    updateHUD() {
      const paintPct = Math.round((this.paintedCount / (GRID_N * GRID_N)) * 100);
      $('hud-lv').textContent = `LV.${this.lv}`;
      $('hud-xp-fill').style.width = `${Math.min(100, (this.xp / this.nextXp) * 100)}%`;
      $('hud-timer').textContent = fmtTime(this.elapsed);
      $('hud-paint').textContent = `${paintPct}%`;
      $('hud-kills').textContent = this.kills;
      $('hud-gems').textContent = this.runGems;
      $('hud-fever-fill').style.width = `${Math.round(this.fever)}%`;
      $('hud-fever-text').textContent = this.feverTimer > 0
        ? t('hud.feverOn', { s: this.feverTimer.toFixed(1) })
        : t('hud.fever', { p: Math.round(this.fever) });

      const lb = this.limitBreak || 0;
      const lbEl = $('hud-limit');
      if (lbEl) {
        lbEl.classList.toggle('hidden', lb <= 0);
        lbEl.textContent = t('hud.limit', { n: lb });
      }

      const aEl = $('hud-arcanas');
      if (aEl) {
        const aSlots = [];
        for (let i = 0; i < 3; i++) {
          if (i < this.arcanas.length) {
            const a = getArcana(this.arcanas[i]);
            aSlots.push(`<div class="vs-slot arcana" title="${a ? L(a) : ''}">${a ? a.icon : '🎴'}</div>`);
          } else {
            aSlots.push(`<div class="vs-slot empty"></div>`);
          }
        }
        aEl.innerHTML = aSlots.join('');
      }

      const wEntries = Object.entries(this.weapons);
      const wSlots = [];
      for (let i = 0; i < 6; i++) {
        if (i < wEntries.length) {
          const [k, lv] = wEntries[i];
          const isEvo = !!this.evolved[k];
          wSlots.push(`<div class="vs-slot ${isEvo ? 'evolved' : ''}" title="${isEvo ? L(WEAPONS[k], 'evoName') : L(WEAPONS[k])}">${WEAPONS[k].icon}<span class="vs-slot-lv">${isEvo ? '★' : `Lv.${lv}`}</span></div>`);
        } else {
          wSlots.push(`<div class="vs-slot empty"></div>`);
        }
      }
      $('hud-weapons').innerHTML = wSlots.join('');

      const pEntries = Object.entries(this.passives);
      const pSlots = [];
      for (let i = 0; i < 6; i++) {
        if (i < pEntries.length) {
          const [k, lv] = pEntries[i];
          pSlots.push(`<div class="vs-slot passive" title="${L(PASSIVES[k])}">${PASSIVES[k].icon}<span class="vs-slot-lv">Lv.${lv}</span></div>`);
        } else {
          pSlots.push(`<div class="vs-slot empty"></div>`);
        }
      }
      $('hud-passives').innerHTML = pSlots.join('');

      if (this.boss && this.boss.active) {
        const bt = $('hud-boss-title');
        if (bt) bt.textContent = t('hud.bossName');
      }
    }
  }

  // ---------- 영구 Phaser 인스턴스 & 페이드 전환 ----------
  function ensureGame() {
    if (game) return game;
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game-container',
      width: 450,
      height: 800,
      backgroundColor: '#140f33',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.NO_CENTER },
      physics: { default: 'arcade', arcade: { debug: false } },
      scene: [BootScene, BattleScene],
    });
    return game;
  }

  function fadeTransition(action) {
    const curtain = $('transition-curtain');
    curtain.classList.add('active');
    setTimeout(() => {
      action();
      setTimeout(() => curtain.classList.remove('active'), 80);
    }, 220);
  }

  // 앱 시작 시 백그라운드 에셋 프리로드!
  ensureGame();

  // ---------- 시작 & 부활/로비 복귀 ----------
  $('btn-play').onclick = () => {
    // 판 시작 전 아르카나 변주 카드 3지선다
    const pool = Phaser.Utils.Array.Shuffle(ARCANA.slice()).slice(0, 3);
    const box = $('arcana-choices');
    $('arcana-ribbon').textContent = t('arcana.ribbon');
    $('arcana-sub').textContent = t('arcana.sub');
    $('btn-arcana-skip').textContent = t('arcana.skip');
    box.innerHTML = pool.map((a) => `
      <button class="arcana-card" data-id="${a.id}">
        <div class="choice-ico">${a.icon}</div>
        <div class="choice-info">
          <h3>${L(a)}</h3>
          <p>${L(a, 'desc')}</p>
        </div>
        <span class="choice-tag" style="background:#ffd400;">🎴</span>
      </button>
    `).join('');
    $('arcana-modal').classList.remove('hidden');

    const startBattle = () => {
      $('arcana-modal').classList.add('hidden');
      fadeTransition(() => {
        $('lobby-ui').classList.add('hidden');
        $('hud-ui').classList.remove('hidden');
        $('hud-boss-bar').classList.add('hidden');
        const g = ensureGame();
        g.scene.stop('BattleScene');
        g.scene.start('BattleScene');
      });
    };
    box.querySelectorAll('.arcana-card').forEach((btn) => {
      btn.onclick = () => {
        runArcanas = [btn.dataset.id];
        SFX.playEvolve();
        startBattle();
      };
    });
    $('btn-arcana-skip').onclick = () => {
      runArcanas = [];
      SFX.playPop();
      startBattle();
    };
  };

  $('btn-pause').onclick = () => {
    if (!activeScene || activeScene.paused) return;
    activeScene.paused = true;
    activeScene.physics.pause();
    const ownedRows = Object.entries(activeScene.weapons).map(([wId, lv]) => {
      const w = WEAPONS[wId];
      const p = PASSIVES[w.pair];
      const hasP = (activeScene.passives[w.pair] || 0) > 0;
      const isEvo = !!activeScene.evolved[wId];
      return `<div class="card-box" style="margin:0 0 6px;padding:7px 10px;font-size:12px;">
        ${w.icon} <b>${isEvo ? L(w, 'evoName') : L(w)}</b> (Lv.${lv}) + ${p.icon} ${L(p)} ${hasP ? '✅' : '⬜'}
        → <b>${isEvo ? t('common.evoDone') : L(w, 'evoName')}</b>
      </div>`;
    }).join('');
    $('pause-evo-guide').innerHTML = `<div style="font-size:12px;font-weight:700;margin-bottom:6px;color:#475569;">${t('pause.guide')}</div>${ownedRows}`;
    $('pause-modal').classList.remove('hidden');
  };
  $('btn-resume').onclick = () => {
    $('pause-modal').classList.add('hidden');
    if (activeScene) {
      activeScene.paused = false;
      activeScene.physics.resume();
    }
  };
  $('btn-pause-sound').onclick = () => {
    const muted = SFX.toggleMute();
    $('sound-ico').textContent = muted ? '🔇' : '🔊';
  };
  $('btn-pause-quit').onclick = () => {
    fadeTransition(() => {
      $('pause-modal').classList.add('hidden');
      $('hud-ui').classList.add('hidden');
      $('lobby-ui').classList.remove('hidden');
      if (game) {
        game.scene.stop('BattleScene');
        game.scene.start('BootScene');
      }
      activeScene = null;
      SFX.setFever(false);
      SFX.playTrack('main');
      renderLobby();
    });
  };

  $('btn-revive').onclick = () => {
    const save = getSave();
    if (save.gems < 10) return alert(t('alert.reviveNeed'));
    save.gems -= 10;
    persist();
    $('gameover-modal').classList.add('hidden');
    SFX.startBGM();
    if (activeScene) activeScene.reviveWithRainbow();
  };

  $('btn-to-lobby').onclick = () => {
    fadeTransition(() => {
      $('gameover-modal').classList.add('hidden');
      $('hud-ui').classList.add('hidden');
      $('lobby-ui').classList.remove('hidden');
      SFX.playTrack('main');
      if (game) {
        game.scene.stop('BattleScene');
        game.scene.start('BootScene');
      }
      activeScene = null;
      renderLobby();
    });
  };

  renderLobby();
  applyStaticText();
})();
