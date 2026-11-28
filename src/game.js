(() => {
  const { HEROES, WEAPONS, PASSIVES, MOBS, STAGES, QUESTS, SECRETS, PALETTE, getSave, persist, getHero, getStage } = window.GameData;
  const SFX = window.SoundFX;

  const WORLD = 1800;
  const CELL = 90; // 20 x 20 = 400 cells
  const GRID_N = WORLD / CELL;

  let game = null;
  let activeScene = null;
  let previewIdx = Math.max(0, HEROES.findIndex((h) => h.id === getSave().selectedHero));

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
    if (stLbl) stLbl.textContent = `${st.icon} Stage ${st.num} · ${st.name}`;
    if (stMult) stMult.textContent = `보상 ${st.rewardMult}x ▾`;
    const bgEl = document.querySelector('.lobby-bg-layer');
    if (bgEl && st.lobbyBg) bgEl.style.backgroundImage = `url('${st.lobbyBg}')`;

    const h = HEROES[previewIdx];
    const unlocked = save.unlocked.includes(h.id);
    const lv = save.heroLevels[h.id] || 1;

    const rTag = $('hero-rarity');
    rTag.textContent = h.rarity;
    rTag.className = `rarity-tag rarity-${h.rarity}`;

    $('hero-name').textContent = h.name;
    $('hero-passive').textContent = h.passive;
    $('hero-preview-img').src = h.img;
    $('hero-preview-img').style.filter = unlocked
      ? 'drop-shadow(0 8px 10px rgba(30,27,75,0.22))'
      : 'grayscale(0.85) brightness(0.75)';

    const btnUpg = $('btn-upgrade-hero');
    const btnList = $('btn-hero-list');
    if (btnList) btnList.textContent = `🦸 캐릭터 변경 (${save.unlocked.length}/${HEROES.length})`;

    if (!unlocked) {
      btnUpg.classList.add('hidden');
    } else {
      btnUpg.classList.remove('hidden');
      const cost = lv * 100;
      btnUpg.textContent = `강화 Lv.${lv} (🪙 ${cost})`;
    }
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
    if (save.dailyClaimed) return alert('오늘 출석 보상은 이미 받았어요! 내일 또 오세요 🎁');
    save.coins += 200;
    save.gems += 50;
    save.dailyClaimed = true;
    persist();
    SFX.playFever();
    renderLobby();
    alert('🎁 출석 보상 지급 완료!\n🪙 +200 코인 & 💎 +50 다이아!');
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
      alert(`코인이 부족해요! (필요: 🪙 ${cost})\n게임을 플레이해서 코인을 모아보세요!`);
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

  // ---------- 드로어 (뽑기 / 상점 / 성장 / 패스) ----------
  function openDrawer(tab) {
    const save = getSave();
    const modal = $('drawer-modal');
    const title = $('drawer-title');
    const body = $('drawer-body');
    modal.classList.remove('hidden');

    if (tab === 'gacha') {
      title.textContent = '🎁 스페셜 영웅 뽑기';
      body.innerHTML = `
        <div class="card-box" style="text-align:center;">
          <div style="font-size:13px;color:#475569;margin-bottom:6px;">
            S급 <b>오로라 우주 요정</b> 확률 UP! (천장 ${save.pity}/30)
          </div>
          <img src="assets/chars/hero_aurora.png" style="width:96px;height:96px;object-fit:contain;" />
          <div style="font-size:12px;color:#9333ea;margin:6px 0;">
            중복 캐릭터 획득 시 🪙 +120 코인으로 자동 환급!
          </div>
          <div style="display:flex;gap:8px;justify-content:center;margin-top:10px;">
            <button class="btn-cartoon btn-blue" id="gacha-1">1회 뽑기 (💎 100)</button>
            <button class="btn-cartoon btn-pink" id="gacha-5">5연차 특가 (💎 450)</button>
          </div>
        </div>
        <div class="card-box" style="font-size:12px;color:#475569;">
          <b>등장 확률</b>: COMMON 45% · RARE 32% · EPIC 15% · <b>LEGENDARY(S급) 8%</b>
        </div>
      `;
      $('gacha-1').onclick = () => runGacha(1, 100);
      $('gacha-5').onclick = () => runGacha(5, 450);
    } else if (tab === 'shop') {
      title.textContent = '💎 스페셜 스토어';
      const firstTag = save.firstChargeUsed ? '' : '<span style="background:#ff2a78;color:#fff;padding:1px 6px;border-radius:999px;font-size:10px;">첫충전 2배!</span>';
      const gemMult = save.firstChargeUsed ? 1 : 2;
      body.innerHTML = `
        <div style="font-size:11px;color:#64748b;margin-bottom:8px;text-align:center;">스토어 인앱결제(IAP) 상품 구성 · 테스트 모드에서는 확인 후 즉시 지급됩니다</div>
        <div class="card-box" style="background:linear-gradient(135deg,#fee2e2,#fef08a);border:3px solid #ef4444;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-size:15px;color:#b91c1c;">🚫 광고 제거 + ⚡ 2배 부스트 <span style="background:#ef4444;color:#fff;padding:1px 6px;border-radius:999px;font-size:10px;">BEST</span></div>
              <div style="font-size:12px;color:#475569;">광고 평생 스킵 + 코인/보석 2배 + 이속 +15% + 💎300</div>
            </div>
            <button class="btn-cartoon ${save.noAdsBoost ? 'btn-mint' : 'btn-pink'}" id="buy-noads-boost" ${save.noAdsBoost ? 'disabled' : ''}>
              ${save.noAdsBoost ? '적용 중 ✓' : '₩3,900'}
            </button>
          </div>
        </div>
        <div class="card-box" style="background:linear-gradient(135deg,#fffbeb,#e0f2fe);border:2.5px solid #38bdf8;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-size:15px;">🎒 초보자 스타트 번들 <span style="background:#0284c7;color:#fff;padding:1px 6px;border-radius:999px;font-size:10px;">1회 한정</span></div>
              <div style="font-size:12px;color:#475569;">💎 500개 + 🪙 1,000개 즉시 지급!</div>
            </div>
            <button class="btn-cartoon btn-blue" id="buy-starter" ${save.starterClaimed ? 'disabled' : ''}>
              ${save.starterClaimed ? '구매 완료 ✓' : '₩1,500'}
            </button>
          </div>
        </div>
        <div class="card-box">
          <div style="font-size:14px;font-weight:700;margin-bottom:8px;">💎 보석 충전 ${firstTag}</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
            <button class="btn-cartoon btn-blue shop-gem-btn" data-gems="${300 * gemMult}" data-price="₩1,500" style="padding:8px 4px;font-size:12px;">💎 ${300 * gemMult}<br><small>₩1,500</small></button>
            <button class="btn-cartoon btn-pink shop-gem-btn" data-gems="${1000 * gemMult}" data-price="₩4,900" style="padding:8px 4px;font-size:12px;">💎 ${1000 * gemMult}<br><small>₩4,900</small></button>
            <button class="btn-cartoon btn-yellow shop-gem-btn" data-gems="${3000 * gemMult}" data-price="₩11,900" style="padding:8px 4px;font-size:12px;">💎 ${3000 * gemMult}<br><small>₩11,900</small></button>
          </div>
        </div>
        <div class="card-box">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-size:15px;">🪙 아뜰리에 금고</div>
              <div style="font-size:12px;color:#475569;">💎 50개 → 🪙 600개 교환</div>
            </div>
            <button class="btn-cartoon btn-yellow" id="buy-coins">💎 50 교환</button>
          </div>
        </div>
      `;
      if (!save.noAdsBoost) {
        $('buy-noads-boost').onclick = () => {
          if (!confirm('[테스트 결제] 광고 제거 + 2배 부스트 (₩3,900)를 활성화할까요?')) return;
          save.noAdsBoost = true;
          save.gems += 300;
          save.shopCount = (save.shopCount || 0) + 1;
          persist();
          SFX.playEvolve();
          renderLobby();
          openDrawer('shop');
        };
      }
      if (!save.starterClaimed) {
        $('buy-starter').onclick = () => {
          if (!confirm('[테스트 결제] 초보자 스타트 번들 (₩1,500)을 구매할까요?')) return;
          save.gems += 500;
          save.coins += 1000;
          save.starterClaimed = true;
          save.shopCount = (save.shopCount || 0) + 1;
          persist();
          SFX.playFever();
          renderLobby();
          openDrawer('shop');
        };
      }
      body.querySelectorAll('.shop-gem-btn').forEach((btn) => {
        btn.onclick = () => {
          const g = Number(btn.dataset.gems);
          const pr = btn.dataset.price;
          if (!confirm(`[테스트 결제] 💎 ${g}개 (${pr})를 충전할까요?`)) return;
          save.gems += g;
          save.firstChargeUsed = true;
          save.shopCount = (save.shopCount || 0) + 1;
          persist();
          SFX.playFever();
          renderLobby();
          openDrawer('shop');
        };
      });
      $('buy-coins').onclick = () => {
        if (save.gems < 50) return alert('다이아가 부족해요!');
        save.gems -= 50;
        save.coins += 600;
        persist();
        SFX.playGem();
        renderLobby();
        openDrawer('shop');
      };
    } else if (tab === 'vip') {
      title.textContent = '👑 아뜰리에 VIP 특권';
      body.innerHTML = `
        <div class="card-box" style="background:linear-gradient(135deg,#fef08a,#fffbeb);text-align:center;">
          <div style="font-size:32px;">👑</div>
          <h3 style="margin:4px 0;">VIP 골드 멤버십</h3>
          <p style="font-size:13px;color:#475569;margin:0 0 10px;">
            • 즉시 보석 💎 <b>500개</b> + 코인 🪙 <b>1,000개</b> 지급!<br/>
            • 모든 스테이지 보상 <b>영구 2배</b> (코인·보석)!<br/>
            • 모든 영웅 공격력 <b>+15% 영구 버프</b>!
          </p>
          <button class="btn-cartoon ${save.vipActive ? 'btn-mint' : 'btn-pink'}" id="btn-activate-vip" ${save.vipActive ? 'disabled' : ''}>
            ${save.vipActive ? 'VIP 특권 적용 중 ✓' : '무료 VIP 체험 활성화!'}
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
      title.textContent = '📜 아뜰리에 퀘스트';
      body.innerHTML = QUESTS.map((q) => {
        const cur = Math.min(q.target, getQuestStat(save, q.stat));
        const ok = cur >= q.target;
        const claimed = save.questClaims.includes(q.id);
        return `
          <div class="card-box" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-size:15px;">${q.icon} ${q.title}</div>
              <div style="font-size:12px;color:#475569;">진행: ${cur}/${q.target} · 보상: ${q.rewardGems ? `💎${q.rewardGems} ` : ''}${q.rewardCoins ? `🪙${q.rewardCoins}` : ''}</div>
            </div>
            <button class="btn-cartoon ${ok && !claimed ? 'btn-mint' : ''} q-claim" data-id="${q.id}" ${!ok || claimed ? 'disabled' : ''}>
              ${claimed ? '완료 ✓' : ok ? '수령!' : '진행중'}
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
      title.textContent = '📖 아뜰리에 대도감';
      const heroHtml = HEROES.map((h) => {
        const ok = save.unlocked.includes(h.id);
        return `<div style="text-align:center;background:#fff;border:2.5px solid #1e1b4b;border-radius:12px;padding:8px;">
          <img src="${h.img}" style="width:52px;height:52px;object-fit:contain;${ok ? '' : 'filter:brightness(0.15);'}" />
          <div style="font-size:12px;">${ok ? h.name.split(' ')[0] : '???'}</div>
        </div>`;
      }).join('');
      const wepHtml = Object.values(WEAPONS).map((w) => {
        const ok = (save.discoveredWeapons || []).includes(w.id);
        return `<div class="card-box" style="padding:8px 10px;margin-bottom:6px;font-size:13px;">
          <b>${w.icon} ${ok ? w.name : '???'}</b> → <span style="color:#9333ea;">${ok ? w.evoName : '진화 미발견'}</span>
        </div>`;
      }).join('');
      const mobHtml = MOBS.map((m) => {
        const ok = (save.discoveredMobs || []).includes(m.id);
        return `<div class="card-box" style="display:flex;align-items:center;gap:10px;padding:8px;margin-bottom:6px;">
          <img src="${m.img}" style="width:42px;height:42px;object-fit:contain;${ok ? '' : 'filter:brightness(0.15);'}" />
          <div><div style="font-size:14px;">${ok ? m.name : '미발견 몬스터'}</div><div style="font-size:11px;color:#475569;">${ok ? m.desc : '전투에서 만나보세요!'}</div></div>
        </div>`;
      }).join('');
      body.innerHTML = `
        <div style="font-size:14px;margin-bottom:6px;">🦸 영웅 (${save.unlocked.length}/${HEROES.length})</div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:12px;">${heroHtml}</div>
        <div style="font-size:14px;margin-bottom:6px;">⚔️ 무기 & 진화 레시피</div>
        ${wepHtml}
        <div style="font-size:14px;margin:10px 0 6px;">👾 몬스터 도감</div>
        ${mobHtml}
      `;
    } else if (tab === 'secret') {
      title.textContent = '🔮 비밀의 방 (시크릿)';
      const listHtml = SECRETS.map((s) => {
        const ok = (save.secretsUnlocked || []).includes(s.id);
        return `<div class="card-box" style="background:${ok ? '#ecfdf5' : '#f8fafc'};">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <b>${ok ? '🔓' : '🔒'} ${s.title}</b>
            <span style="font-size:12px;color:${ok ? '#059669' : '#64748b'};">${ok ? '해금됨!' : '미해금'}</span>
          </div>
          <div style="font-size:12px;color:#475569;margin-top:3px;">힌트: ${s.hint}</div>
          <div style="font-size:12px;color:#9333ea;margin-top:2px;">효과: ${s.bonus}</div>
        </div>`;
      }).join('');
      body.innerHTML = `
        <div class="card-box" style="background:#fef9c3;">
          <div style="font-size:14px;margin-bottom:6px;">✨ 비밀 주문 입력</div>
          <div style="display:flex;gap:6px;">
            <input id="secret-code-input" placeholder="예: PICKLE 또는 COLOR100" style="flex:1;padding:8px 10px;border:2.5px solid #1e1b4b;border-radius:10px;font-family:inherit;" />
            <button class="btn-cartoon btn-pink" id="btn-secret-submit">입력</button>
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
          alert('🔮 비밀 주문 [PICKLE] 성공!\n💎 +300 & 🪙 +1,000 지급!');
        } else if (code === 'COLOR100' && !save.secretsUnlocked.includes('sec_code_100m')) {
          save.secretsUnlocked.push('sec_code_100m');
          save.gems += 500;
          persist(); SFX.playFever(); renderLobby(); openDrawer('secret');
          alert('🔮 비밀 주문 [COLOR100] 성공!\n💎 +500 지급!');
        } else {
          alert('주문이 틀렸거나 이미 사용한 주문이에요! (힌트: PICKLE / COLOR100)');
        }
      };
    } else if (tab === 'heroes') {
      title.textContent = `🦸 영웅 선택 (${save.unlocked.length}/${HEROES.length})`;
      body.innerHTML = `<div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">` +
        HEROES.map((h, idx) => {
          const unlocked = save.unlocked.includes(h.id);
          const selected = save.selectedHero === h.id;
          const lv = save.heroLevels[h.id] || 1;
          return `
            <div class="card-box" style="margin:0;text-align:center;border-color:${selected ? '#ff2a78' : '#1e1b4b'};background:${selected ? 'linear-gradient(180deg,#fff0f6,#fffbeb)' : '#fff'};">
              <div class="rarity-tag rarity-${h.rarity}" style="display:inline-block;margin-bottom:4px;">${h.rarity}</div>
              <img src="${h.img}" style="width:76px;height:76px;object-fit:contain;display:block;margin:0 auto;${unlocked ? '' : 'filter:grayscale(0.9) brightness(0.6);'}" />
              <div style="font-size:13px;font-weight:700;margin:4px 0 2px;">${h.name}</div>
              <div style="font-size:11px;color:#64748b;margin-bottom:6px;">${WEAPONS[h.startWeapon].icon} ${WEAPONS[h.startWeapon].name}</div>
              ${unlocked
                ? `<button class="btn-cartoon ${selected ? 'btn-mint' : 'btn-blue'} hero-pick-btn" data-idx="${idx}" style="width:100%;padding:6px 8px;font-size:12px;">${selected ? `출전 중 Lv.${lv}` : `선택 (Lv.${lv})`}</button>`
                : `<button class="btn-cartoon btn-yellow hero-gacha-btn" style="width:100%;padding:6px 8px;font-size:12px;">🔒 뽑기 해금</button>`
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
      title.textContent = '🗺️ 스테이지 선택 & 해금';
      body.innerHTML = STAGES.map((st) => {
        const unlocked = save.unlockedStages.includes(st.id);
        const selected = save.selectedStage === st.id;
        return `
          <div class="card-box" style="border-color:${selected ? '#ff2a78' : '#1e1b4b'};background:${selected ? '#fff0f6' : '#fff'};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <div style="font-size:16px;">${st.icon} Stage ${st.num}. ${st.name}</div>
                <div style="font-size:12px;color:#475569;">${st.desc}</div>
                <div style="font-size:11px;color:#9333ea;margin-top:2px;">적 강함 ${st.enemyMult}x · 보상 ${st.rewardMult}x · ${unlocked ? '해금 완료' : st.unlockText}</div>
              </div>
              ${unlocked
                ? `<button class="btn-cartoon ${selected ? 'btn-mint' : 'btn-blue'} st-pick" data-id="${st.id}">${selected ? '선택됨 ✓' : '선택'}</button>`
                : `<button class="btn-cartoon btn-yellow st-unlock" data-id="${st.id}" data-cost="${st.skipGems}">💎 ${st.skipGems} 해금</button>`
              }
            </div>
          </div>
        `;
      }).join('');
      body.querySelectorAll('.st-pick').forEach((b) => {
        b.onclick = () => {
          save.selectedStage = b.dataset.id;
          persist(); SFX.playPop(); renderLobby(); openDrawer('stages');
        };
      });
      body.querySelectorAll('.st-unlock').forEach((b) => {
        b.onclick = () => {
          const cost = Number(b.dataset.cost);
          if (save.gems < cost) return alert(`다이아가 부족해요! (필요: 💎 ${cost})`);
          save.gems -= cost;
          save.unlockedStages.push(b.dataset.id);
          save.selectedStage = b.dataset.id;
          persist(); SFX.playFever(); renderLobby(); openDrawer('stages');
        };
      });
    } else if (tab === 'upgrade') {
      title.textContent = '⚡ 영구 성장 연구소';
      const items = [
        { k: 'atk', name: '💥 물감 파워', desc: '모든 무기 공격력 +10%', base: 80, step: 60, max: 10 },
        { k: 'hp', name: '💖 하트 캔디', desc: '시작 최대 체력 +15', base: 70, step: 55, max: 10 },
        { k: 'cd', name: '⏱️ 가속 시계', desc: '무기 공격 쿨타임 -4%', base: 110, step: 80, max: 8 },
        { k: 'spd', name: '👟 스니커즈', desc: '이동 속도 +6%', base: 80, step: 60, max: 8 },
        { k: 'area', name: '🍓 거대 붓', desc: '무기 크기·색칠 범위 +8%', base: 100, step: 75, max: 8 },
        { k: 'magnet', name: '🧲 별사탕 자석', desc: '보석 획득 범위 +20%', base: 70, step: 55, max: 8 },
        { k: 'fever', name: '🌈 피버 부스터', desc: '레인보우 피버 충전 +12%', base: 100, step: 75, max: 8 },
        { k: 'def', name: '🛡️ 젤리 방어막', desc: '몬스터 피해 감소 -5%', base: 120, step: 90, max: 6 },
        { k: 'greed', name: '🪙 황금 팔레트', desc: '전투 코인·보상 +15%', base: 90, step: 70, max: 10 },
        { k: 'revive', name: '✨ 부활의 붓', desc: '전투당 무료 자동 부활 +1회!', base: 1200, step: 0, max: 1 },
      ];
      const totalLv = items.reduce((acc, it) => acc + (save.upgrades[it.k] || 0), 0);
      body.innerHTML = `
        <div class="card-box" style="background:linear-gradient(90deg,#eef2ff,#fce7f3);display:flex;justify-content:space-between;align-items:center;">
          <div style="font-size:13px;">🏆 총 성장 레벨: <b>Lv.${totalLv}</b></div>
          <button class="btn-cartoon btn-pink" id="btn-reset-upg" style="padding:5px 10px;font-size:11px;">🔄 초기화(환불)</button>
        </div>
        ${items.map((it) => {
          const lv = save.upgrades[it.k] || 0;
          const isMax = lv >= it.max;
          const cost = it.base + lv * it.step;
          return `
            <div class="card-box" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div>
                <div style="font-size:15px;">${it.name} <small style="color:#6366f1;">(${lv}/${it.max})</small></div>
                <div style="font-size:12px;color:#475569;">${it.desc}</div>
              </div>
              <button class="btn-cartoon ${isMax ? 'btn-mint' : 'btn-yellow'} upg-btn" data-k="${it.k}" data-cost="${cost}" ${isMax ? 'disabled' : ''}>
                ${isMax ? 'MAX ✓' : `🪙 ${cost}`}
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
        if (refund === 0) return alert('초기화할 성장 내역이 없어요!');
        if (!confirm(`모든 성장을 초기화하고 🪙 ${refund} 코인을 전액 환불받을까요?`)) return;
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
          if (save.coins < cost) return alert('코인이 부족해요!');
          save.coins -= cost;
          save.upgrades[k] = (save.upgrades[k] || 0) + 1;
          persist();
          SFX.playLevelUp();
          renderLobby();
          openDrawer('upgrade');
        };
      });
    } else if (tab === 'pass') {
      title.textContent = '🎫 컬러 시즌 패스';
      const tiers = [
        { req: 15, label: '누적 색칠 15% 달성', reward: '💎 100', gems: 100, coins: 0 },
        { req: 35, label: '누적 색칠 35% 달성', reward: '🪙 300', gems: 0, coins: 300 },
        { req: 60, label: '누적 색칠 60% 달성', reward: '💎 250', gems: 250, coins: 0 },
      ];
      body.innerHTML = tiers.map((t, idx) => {
        const ok = save.bestPaint >= t.req;
        const claimed = save.passClaims.includes(idx);
        return `
          <div class="card-box" style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:15px;">${t.label}</div>
              <div style="font-size:12px;color:#475569;">보상: ${t.reward} (현재 최고 ${save.bestPaint}%)</div>
            </div>
            <button class="btn-cartoon ${ok && !claimed ? 'btn-mint' : ''} pass-claim" data-idx="${idx}" ${!ok || claimed ? 'disabled' : ''}>
              ${claimed ? '수령 완료' : ok ? '받기!' : '잠김'}
            </button>
          </div>
        `;
      }).join('');
      body.querySelectorAll('.pass-claim').forEach((b) => {
        b.onclick = () => {
          const idx = Number(b.dataset.idx);
          const t = tiers[idx];
          save.gems += t.gems;
          save.coins += t.coins;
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
      alert(`다이아가 부족해요! (필요: 💎 ${cost})\n상점 탭에서 무료 스타터 패키지를 받아보세요!`);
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
      <h2 style="font-size:26px;margin:0;">✨ 무지개 보물상자 오픈! ✨</h2>
      <div class="gacha-grid">
        ${results.map((r) => `
          <div class="gacha-item">
            <img src="${r.hero.img}" />
            <div style="font-size:13px;">${r.hero.name}</div>
            <div style="font-size:11px;color:${r.isNew ? '#ff2a78' : '#64748b'};">
              ${r.isNew ? '🎉 NEW 해금!' : '중복 🪙 +120'}
            </div>
          </div>
        `).join('')}
      </div>
      <button class="btn-cartoon btn-yellow" id="close-gacha-fx" style="width:100%;">확인!</button>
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
      this.physics.add.overlap(this.player, this.gems, this.onCollectGem, null, this);
      this.physics.add.overlap(this.player, this.chests, this.onCollectChest, null, this);

      // 스폰 루프
      this.time.addEvent({ delay: 850, loop: true, callback: () => !this.paused && this.spawnWave() });
      this.time.addEvent({ delay: 160, loop: true, callback: () => !this.paused && this.trailPaint() });

      // 시작 시 중앙 깔끔한 스플래시 한 방
      this.stampSplash(this.player.x, this.player.y, 85, this.hero.color);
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
          const gain = (this.hero.id === 'aurora' ? 2.4 : 1.6) * (this.feverMult || 1);
          this.fever = Math.min(100, this.fever + gain);
          if (this.fever >= 100) this.triggerFever();
        }
      }
    }

    isOnPainted(x, y) {
      const cx = Phaser.Math.Clamp(Math.floor(x / CELL), 0, GRID_N - 1);
      const cy = Phaser.Math.Clamp(Math.floor(y / CELL), 0, GRID_N - 1);
      return this.paintedCells[cy * GRID_N + cx] === 1;
    }

    triggerFever() {
      this.feverTimer = 8.0;
      this.fever = 100;
      this.save.totalFevers = (this.save.totalFevers || 0) + 1;
      SFX.playFever();
      SFX.setFever(true);
      this.cameras.main.flash(350, 255, 240, 120);
      this.showFloatText(this.player.x, this.player.y - 45, '🌈 RAINBOW FEVER!!', '#ff2a78', 22);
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
      const banner = this.add.text(this.player.x, this.player.y - 58, `🌟 초월 진화! ${w.evoName}!`, {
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
      if (this.elapsed >= this.nextBossAt && !this.boss) {
        this.spawnBoss();
        this.nextBossAt += 45;
      }
      const count = 2 + Math.floor(this.elapsed / 22);
      const keys = ['mob_ink', 'mob_dust', 'mob_octo'];
      for (let i = 0; i < Math.min(7, count); i++) {
        const ang = Math.random() * Math.PI * 2;
        const dist = 330 + Math.random() * 110;
        const x = Phaser.Math.Clamp(this.player.x + Math.cos(ang) * dist, 30, WORLD - 30);
        const y = Phaser.Math.Clamp(this.player.y + Math.sin(ang) * dist, 30, WORLD - 30);
        const key = keys[Math.floor(Math.random() * keys.length)];
        if (!this.save.discoveredMobs.includes(key)) this.save.discoveredMobs.push(key);
        const m = this.enemies.create(x, y, key).setDepth(8);
        m.setDisplaySize(46, 46);
        m.body.setCircle(16, m.width / 2 - 16, m.height / 2 - 16);
        m.hp = (18 + this.elapsed * 0.9) * this.stage.enemyMult;
        m.maxHp = m.hp;
        m.spd = (65 + Math.min(75, this.elapsed * 0.6)) * (0.9 + this.stage.enemyMult * 0.1);
        m.isBoss = false;
        m.frozenUntil = 0;
      }
    }

    spawnBoss() {
      const ang = Math.random() * Math.PI * 2;
      const x = Phaser.Math.Clamp(this.player.x + Math.cos(ang) * 320, 60, WORLD - 60);
      const y = Phaser.Math.Clamp(this.player.y + Math.sin(ang) * 320, 60, WORLD - 60);
      const b = this.enemies.create(x, y, 'mob_boss').setDepth(9);
      b.setDisplaySize(108, 108);
      b.body.setCircle(38, b.width / 2 - 38, b.height / 2 - 38);
      b.hp = 420 + this.elapsed * 8;
      b.maxHp = b.hp;
      b.spd = 78;
      b.isBoss = true;
      b.frozenUntil = 0;
      this.boss = b;
      $('hud-boss-bar').classList.remove('hidden');
      SFX.playBossWarn();
      this.showFloatText(this.player.x, this.player.y - 60, '⚠️ WARNING! 먹물 대왕 등장!', '#be123c', 22);
      this.cameras.main.shake(260, 0.01);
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
      const dt = delta / 1000;
      this.elapsed += dt;
      this.noHitTime += dt;

      if (this.feverTimer > 0) {
        this.feverTimer -= dt;
        this.fever = Math.max(0, (this.feverTimer / 8.0) * 100);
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

      // 무기 자동 발사
      const rateBonus = (onPaint ? 1.25 : 1.0) * (this.feverTimer > 0 ? 2.2 : 1.0);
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

      // 몬스터 추적 & 자석 젬
      this.enemies.getChildren().forEach((e) => {
        if (time < e.frozenUntil) {
          e.setVelocity(0, 0);
          return;
        }
        const ang = Math.atan2(this.player.y - e.y, this.player.x - e.x);
        e.setVelocity(Math.cos(ang) * e.spd, Math.sin(ang) * e.spd);
      });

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
      if (this.weapons.hammer) {
        this.wTimers.hammer -= dt;
        if (this.wTimers.hammer <= 0) {
          this.wTimers.hammer = Math.max(0.55, 1.35 - this.weapons.hammer * 0.12);
          this.castHammer();
        }
      }
      if (this.weapons.bubble) {
        this.wTimers.bubble -= dt;
        if (this.wTimers.bubble <= 0) {
          this.wTimers.bubble = Math.max(0.32, 0.85 - this.weapons.bubble * 0.08);
          this.castBubble();
        }
      }
      if (this.weapons.duck) {
        this.wTimers.duck -= dt;
        if (this.wTimers.duck <= 0) {
          this.wTimers.duck = Math.max(0.65, 1.5 - this.weapons.duck * 0.12);
          this.castDuck();
        }
      }
      if (this.weapons.popcorn) {
        this.wTimers.popcorn -= dt;
        if (this.wTimers.popcorn <= 0) {
          this.wTimers.popcorn = Math.max(0.75, 1.75 - this.weapons.popcorn * 0.14);
          this.castPopcorn();
        }
      }
      if (this.weapons.lemon) {
        this.wTimers.lemon -= dt;
        if (this.wTimers.lemon <= 0) {
          this.wTimers.lemon = Math.max(0.22, 0.55 - this.weapons.lemon * 0.05);
          this.castLemon();
        }
      }
      if (this.weapons.balloon) {
        this.wTimers.balloon -= dt;
        if (this.wTimers.balloon <= 0) {
          this.wTimers.balloon = Math.max(0.85, 1.9 - this.weapons.balloon * 0.15);
          this.castBalloon();
        }
      }
      if (this.weapons.note) {
        this.wTimers.note -= dt;
        if (this.wTimers.note <= 0) {
          this.wTimers.note = Math.max(0.7, 1.5 - this.weapons.note * 0.12);
          this.castNote();
        }
      }
      if (this.weapons.prism) {
        this.wTimers.prism -= dt;
        if (this.wTimers.prism <= 0) {
          this.wTimers.prism = Math.max(0.95, 2.1 - this.weapons.prism * 0.16);
          this.castPrism();
        }
      }
      if (this.weapons.fan) {
        this.wTimers.fan -= dt;
        if (this.wTimers.fan <= 0) {
          this.wTimers.fan = Math.max(0.6, 1.35 - this.weapons.fan * 0.11);
          this.castFan();
        }
      }
      if (this.weapons.snowball) {
        this.wTimers.snowball -= dt;
        if (this.wTimers.snowball <= 0) {
          this.wTimers.snowball = Math.max(0.45, 1.15 - this.weapons.snowball * 0.1);
          this.castSnowball();
        }
      }
      if (this.weapons.meteor) {
        this.wTimers.meteor -= dt;
        if (this.wTimers.meteor <= 0) {
          this.wTimers.meteor = Math.max(0.85, 1.85 - this.weapons.meteor * 0.15);
          this.castMeteor();
        }
      }
      if (this.weapons.thunder) {
        this.wTimers.thunder -= dt;
        if (this.wTimers.thunder <= 0) {
          this.wTimers.thunder = Math.max(0.7, 1.65 - this.weapons.thunder * 0.13);
          this.castThunder();
        }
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
        picks.push(`🌟 <b>[초월 진화!]</b> ${w.icon}+${p.icon} → <b>${w.evoName}</b>!`);
      } else {
        const upgradeableW = Object.keys(this.weapons).filter((k) => this.weapons[k] < 5);
        const upgradeableP = Object.keys(this.passives).filter((k) => this.passives[k] < 5);
        const cnt = Math.random() < 0.35 ? 2 : 1;
        for (let i = 0; i < cnt; i++) {
          if (upgradeableW.length > 0 && (upgradeableP.length === 0 || Math.random() < 0.65)) {
            const wId = upgradeableW[Math.floor(Math.random() * upgradeableW.length)];
            this.addWeapon(wId);
            const w = WEAPONS[wId];
            picks.push(`${w.icon} <b>${w.name}</b> Lv.${this.weapons[wId]} 강화!`);
          } else if (upgradeableP.length > 0) {
            const pId = upgradeableP[Math.floor(Math.random() * upgradeableP.length)];
            this.addPassive(pId);
            const p = PASSIVES[pId];
            picks.push(`${p.icon} <b>${p.name}</b> Lv.${this.passives[pId]} 강화!`);
          }
        }
        if (picks.length === 0) picks.push('🪙 모든 장비가 최대 레벨이에요! 보너스 보석 지급!');
      }
      const bonusGems = this.save.vipActive ? 40 : 20;
      this.runGems += bonusGems;
      this.save.coins += 150;
      persist();

      $('chest-rewards').innerHTML = `
        ${picks.map((p) => `<div class="card-box" style="margin:0;padding:8px;">${p}</div>`).join('')}
        <div class="card-box" style="margin:0;padding:8px;">🪙 +150 코인 & 💎 +${bonusGems} 보석!</div>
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
        proj.destroy();
      } else if (proj.kind === 'pop') {
        this.damageEnemy(enemy, proj.dmg, proj.x, proj.y, 30);
        proj.destroy();
      } else if (proj.kind === 'duck') {
        if (!proj.lastHit || this.time.now - proj.lastHit > 250) {
          proj.lastHit = this.time.now;
          this.damageEnemy(enemy, proj.dmg, proj.x, proj.y, 60);
        }
      }
    }

    damageEnemy(e, dmg, srcX, srcY, knock = 0) {
      if (!e.active) return;
      const val = Math.round(dmg);
      e.hp -= val;
      e.setTintFill(0xffffff);
      this.time.delayedCall(80, () => e.active && e.clearTint());

      if (knock > 0) {
        const ang = Math.atan2(e.y - srcY, e.x - srcX);
        e.x += Math.cos(ang) * (knock * 0.18);
        e.y += Math.sin(ang) * (knock * 0.18);
      }
      const isBig = val >= 45;
      this.showFloatText(e.x, e.y - 20, isBig ? `${val}!` : `${val}`, isBig ? '#ff2a78' : '#1e1b4b', isBig ? 18 : 14);

      if (e.hp <= 0) {
        this.kills++;
        this.save.totalKills = (this.save.totalKills || 0) + 1;
        const col = PALETTE[Math.floor(Math.random() * PALETTE.length)];
        this.stampSplash(e.x, e.y, e.isBoss ? 240 : 92, col);
        for (let k = 0; k < 5; k++) {
          const ang = Math.random() * Math.PI * 2;
          const sp = this.add.circle(e.x, e.y, 4 + Math.random() * 4, col).setDepth(14);
          this.tweens.add({
            targets: sp,
            x: e.x + Math.cos(ang) * (24 + Math.random() * 28),
            y: e.y + Math.sin(ang) * (24 + Math.random() * 28),
            alpha: 0,
            scale: 0.3,
            duration: 280,
            onComplete: () => sp.destroy(),
          });
        }
        this.dropGem(e.x, e.y, e.isBoss ? 'dia' : (Math.random() < 0.08 ? 'dia' : 'xp'));

        if (e.isBoss) {
          this.boss = null;
          this.save.totalBossKills = (this.save.totalBossKills || 0) + 1;
          if (!this.save.discoveredMobs.includes('mob_boss')) this.save.discoveredMobs.push('mob_boss');
          if (this.save.totalBossKills >= 3 && !this.save.secretsUnlocked.includes('sec_boss3')) {
            this.save.secretsUnlocked.push('sec_boss3');
            this.save.gems += 300;
            this.showFloatText(e.x, e.y - 68, '🔮 비밀 해금: 대왕 사냥꾼! 💎+300', '#9333ea', 18);
          }
          $('hud-boss-bar').classList.add('hidden');
          const bossGems = this.save.vipActive ? 40 : 20;
          this.runGems += bossGems;
          this.spawnChest(e.x, e.y);
          this.showFloatText(e.x, e.y - 40, `💎 +${bossGems} & 🎁 보물상자!!`, '#ff2a78', 22);
          SFX.playFever();
        }
        e.destroy();
      }
    }

    dropGem(x, y, type) {
      const g = this.gems.create(x, y, type === 'dia' ? 'gem_dia' : 'gem_xp').setDepth(6);
      g.gemType = type;
    }

    onCollectGem(player, g) {
      if (!g.active || this.paused) return;
      g.destroy();
      SFX.playGem();
      if (g.gemType === 'dia') {
        this.runGems += 2;
      } else {
        this.xp += 3;
        if (this.xp >= this.nextXp) {
          this.xp -= this.nextXp;
          this.lv++;
          this.nextXp = Math.round(this.nextXp * 1.35 + 6);
          this.openLevelUp();
        }
      }
    }

    onPlayerHit(player, enemy) {
      if (this.feverTimer > 0) return; // 피버 중 무적!
      if (!this.lastHurt || this.time.now - this.lastHurt > 450) {
        this.lastHurt = this.time.now;
        this.noHitTime = 0;
        this.hp -= Math.round((enemy.isBoss ? 18 : 9) * (this.defMult || 1));
        SFX.playHit();
        this.cameras.main.shake(120, 0.008);
        this.player.setTint(0xff4d8d);
        this.time.delayedCall(150, () => this.player.active && this.player.clearTint());
        if (this.hp <= 0) {
          if (this.freeRevives > 0) {
            this.freeRevives--;
            this.hp = this.maxHp;
            this.triggerFever();
            this.showFloatText(this.player.x, this.player.y - 36, '✨ 부활의 붓 발동!', '#ffd400', 18);
            return;
          }
          this.hp = 0;
          this.triggerGameOver();
        }
      }
    }

    showFloatText(x, y, msg, color = '#1e1b4b', size = 15) {
      if (!this._floatPool) {
        this._floatPool = [];
        for (let i = 0; i < 18; i++) {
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
      this.paused = true;
      this.physics.pause();
      SFX.playLevelUp();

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
      const box = $('levelup-choices');
      if (pool.length === 0) {
        box.innerHTML = `<button class="choice-card" data-kind="heal" data-id="heal"><div class="choice-ico">💖</div><div class="choice-info"><h3>달콤한 풀회복</h3><p>체력 전부 회복 + 💎 +15 보너스!</p></div><span class="choice-tag">BONUS</span></button>`;
      } else {
        box.innerHTML = pool.map((c) => {
          if (c.kind === 'evolve') {
            const w = WEAPONS[c.id];
            const p = PASSIVES[w.pair];
            return `
              <button class="choice-card" data-kind="evolve" data-id="${c.id}" style="border-color:#ffd400;background:linear-gradient(90deg,#fef9c3,#fffbeb);">
                <div class="choice-ico">${w.icon}</div>
                <div class="choice-info">
                  <h3>🌟 ${w.evoName}</h3>
                  <p>${w.name} Lv.5 + ${p.icon} ${p.name} 조합 초월!</p>
                  <span class="choice-pair-badge ready">✨ 조합 진화 발동!</span>
                </div>
                <span class="choice-tag" style="background:#ffd400;color:#1e1b4b;">초월!</span>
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
                  <h3>${w.name}</h3>
                  <p>${w.desc}</p>
                  <span class="choice-pair-badge ${hasPair ? 'ready' : ''}">🔗 진화 짝꿍: ${pair.icon} ${pair.name} ${hasPair ? '(보유중 ✓)' : ''}</span>
                </div>
                <span class="choice-tag">${cur === 0 ? 'NEW!' : `Lv.${cur + 1}`}</span>
              </button>
            `;
          }
          const p = PASSIVES[c.id];
          const cur = this.passives[c.id] || 0;
          const matchingOwned = Object.keys(this.weapons).filter((wId) => WEAPONS[wId].pair === c.id).map((wId) => `${WEAPONS[wId].icon}${WEAPONS[wId].name}`);
          const pairHint = matchingOwned.length > 0
            ? `<span class="choice-pair-badge ready">✨ 보유 무기 진화 재료 (${matchingOwned.join(', ')})</span>`
            : `<span class="choice-pair-badge">패시브 · 진화 재료 아이템</span>`;
          return `
            <button class="choice-card" data-kind="passive" data-id="${c.id}">
              <div class="choice-ico">${p.icon}</div>
              <div class="choice-info">
                <h3>${p.name}</h3>
                <p>${p.desc}</p>
                ${pairHint}
              </div>
              <span class="choice-tag" style="background:#38bdf8;">${cur === 0 ? 'NEW!' : `Lv.${cur + 1}`}</span>
            </button>
          `;
        }).join('');
      }

      $('levelup-modal').classList.remove('hidden');
      box.querySelectorAll('.choice-card').forEach((btn) => {
        btn.onclick = () => {
          const { kind, id } = btn.dataset;
          if (kind === 'evolve') this.tryEvolveWeapon(id);
          else if (kind === 'weapon') this.addWeapon(id);
          else if (kind === 'passive') this.addPassive(id);
          else { this.hp = this.maxHp; this.runGems += 15; }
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

      $('go-summary').innerHTML = `
        <div>⏱️ 생존: <b>${fmtTime(this.elapsed)}</b></div>
        <div>🎨 색칠: <b>${paintPct}%</b></div>
        <div>🫧 처치: <b>${this.kills}마리</b></div>
        <div>🪙 획득: <b>+${earnedCoins}</b> (💎 +${this.runGems})</div>
      `;
      const offerWrap = $('go-offer-wrap');
      if (offerWrap) {
        if (save.noAdsBoost) {
          offerWrap.innerHTML = `<div style="background:#dcfce7;border:2px solid #16a34a;border-radius:12px;padding:8px;font-size:12px;color:#15803d;margin-bottom:8px;">⚡ <b>광고제거 + 2배 부스트 적용 중!</b> 모든 보상 2배로 지급됨!</div>`;
        } else {
          offerWrap.innerHTML = `
            <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:10px;">
              <button class="btn-cartoon btn-yellow" id="btn-go-ad2x" style="width:100%;font-size:13px;">📺 광고 보고 코인 2배 받기 (+${earnedCoins} 🪙)</button>
              <button class="btn-cartoon btn-pink" id="btn-go-noads" style="width:100%;font-size:13px;">🚫 광고 평생 제거 + 영구 2배 부스트 (₩3,900)</button>
            </div>
          `;
          $('btn-go-ad2x').onclick = () => {
            save.coins += earnedCoins;
            persist(); SFX.playFever();
            $('btn-go-ad2x').disabled = true;
            $('btn-go-ad2x').textContent = `✓ 코인 2배 지급 완료! (+${earnedCoins} 🪙)`;
          };
          $('btn-go-noads').onclick = () => {
            save.noAdsBoost = true;
            save.coins += earnedCoins;
            save.gems += 300;
            save.shopCount = (save.shopCount || 0) + 1;
            persist(); SFX.playEvolve();
            offerWrap.innerHTML = `<div style="background:#dcfce7;border:2px solid #16a34a;border-radius:12px;padding:8px;font-size:12px;color:#15803d;margin-bottom:8px;">🎉 <b>패스 활성화 완료!</b> 보상 2배 + 💎300 지급!</div>`;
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
        ? `🌈 레인보우 피버!! (${this.feverTimer.toFixed(1)}s)`
        : `🌈 레인보우 피버 ${Math.round(this.fever)}%`;
      const wEntries = Object.entries(this.weapons);
      const wSlots = [];
      for (let i = 0; i < 6; i++) {
        if (i < wEntries.length) {
          const [k, lv] = wEntries[i];
          const isEvo = !!this.evolved[k];
          wSlots.push(`<div class="vs-slot ${isEvo ? 'evolved' : ''}" title="${isEvo ? WEAPONS[k].evoName : WEAPONS[k].name}">${WEAPONS[k].icon}<span class="vs-slot-lv">${isEvo ? '★' : `Lv.${lv}`}</span></div>`);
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
          pSlots.push(`<div class="vs-slot passive" title="${PASSIVES[k].name}">${PASSIVES[k].icon}<span class="vs-slot-lv">Lv.${lv}</span></div>`);
        } else {
          pSlots.push(`<div class="vs-slot empty"></div>`);
        }
      }
      $('hud-passives').innerHTML = pSlots.join('');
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
    fadeTransition(() => {
      $('lobby-ui').classList.add('hidden');
      $('hud-ui').classList.remove('hidden');
      $('hud-boss-bar').classList.add('hidden');
      const g = ensureGame();
      g.scene.stop('BattleScene');
      g.scene.start('BattleScene');
    });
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
        ${w.icon} <b>${isEvo ? w.evoName : w.name}</b> (Lv.${lv}) + ${p.icon} ${p.name} ${hasP ? '✅' : '⬜'}
        → <b>${isEvo ? '🌟 초월 완료!' : w.evoName}</b>
      </div>`;
    }).join('');
    $('pause-evo-guide').innerHTML = `<div style="font-size:12px;font-weight:700;margin-bottom:6px;color:#475569;">📖 내 무기 조합 진화표 (무기 Lv.5 + 짝꿍 패시브)</div>${ownedRows}`;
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
    if (save.gems < 10) return alert('다이아가 부족해요!');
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
})();
