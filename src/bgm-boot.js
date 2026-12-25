// v26: 오프닝 BGM 보조 스크립트
//  - audio.js가 페이지 진입 즉시 메인 BGM 재생을 시도하고, 자동재생이 막히면
//    화면 어디든 첫 터치/클릭/키 입력에서 소리를 올린다(window 캡처 단계 리스너).
//  - 여기서는 인트로 우상단 사운드 ON/OFF 버튼을 연결하고, 배포 후 검증용 콘솔 에러를 모은다.
(() => {
  window.__csErrors = [];
  window.addEventListener('error', (e) => {
    try { window.__csErrors.push(String((e && e.message) || e)); } catch (err) { /* ignore */ }
  });
  window.addEventListener('unhandledrejection', (e) => {
    try { window.__csErrors.push('rejection: ' + String(e && e.reason)); } catch (err) { /* ignore */ }
  });

  const SFX = window.SoundFX;
  const btn = document.getElementById('btn-intro-sound');
  if (!SFX || !btn) return;

  const label = () => {
    const on = !SFX.isMuted();
    const word = window.I18N ? window.I18N.t('menu.sound') : '사운드';
    const state = window.I18N ? window.I18N.t(on ? 'menu.soundOn' : 'menu.soundOff') : (on ? '켜짐' : '꺼짐');
    return `${word} ${state}`;
  };

  // v32.1: 인트로 시작 버튼 아래 문구를 실제 음소거 상태와 동기화
  //  - 켜짐: "🔊 화면을 터치하면 메인 BGM과 함께 시작됩니다!" / "🔊 Tap the screen to start with the main theme!"
  //  - 꺼짐: "🔇 음소거 상태로 시작됩니다" / "🔇 Starts muted"
  const paintHint = () => {
    const hint = document.querySelector('#intro-screen .intro-hint');
    if (!hint) return;
    const key = SFX.isMuted() ? 'intro.hintMuted' : 'intro.hint';
    hint.textContent = window.I18N ? window.I18N.t(key) : (SFX.isMuted() ? '🔇 음소거 상태로 시작됩니다' : '🔊 화면을 터치하면 메인 BGM과 함께 시작됩니다!');
  };

  const paint = () => {
    const off = SFX.isMuted();
    btn.textContent = off ? '🔇' : '🔊';
    btn.classList.toggle('off', off);
    btn.setAttribute('aria-label', label());
    btn.setAttribute('title', label());
    paintHint();
  };

  // 언어 전환(I18N.apply가 data-i18n 문구를 되돌린 뒤)에도 현재 음소거 상태 문구를 유지
  //  - I18N.toggle() 직후 game.js의 onLangToggle이 applyStaticText()→I18N.apply()를 한 번 더 부르므로
  //    I18N.apply를 래핑해 어떤 경로로 다시 그려도 음소거 상태 문구가 이기게 한다.
  if (window.I18N && typeof window.I18N.apply === 'function') {
    const origApply = window.I18N.apply;
    window.I18N.apply = (...args) => { origApply(...args); paintHint(); };
  }
  window.addEventListener('langchange', paintHint);

  // 인트로 화면의 시작 제스처와 겹치지 않도록 전파를 끊는다.
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    SFX.toggleMute();
    paint();
  });
  paint();
})();

// v32.1: 스튜디오 로고 스플래시 (ATELIER LAB) — 페이지당 1회(로비·스테이지 재시작에는 다시 안 뜸)
//  약 1.2초 뒤 자동으로 사라지고, 그 전에 화면을 탭/클릭하거나 키를 누르면 즉시 스킵한다.
(() => {
  const splash = document.getElementById('studio-splash');
  if (!splash) return;
  let done = false;
  const remove = () => {
    if (done) return;
    done = true;
    if (splash.parentNode) splash.parentNode.removeChild(splash);
  };
  // 스킵 직후 같은 제스처의 click이 뒤에 깔린 인트로 시작 버튼에 닿지 않게 잠깐 막는다
  const blockNextClick = () => {
    const block = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener('click', block, true);
    setTimeout(() => window.removeEventListener('click', block, true), 350);
  };
  const skip = (e) => {
    if (done) return;
    if (e) {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
    }
    splash.classList.add('skip');
    blockNextClick();
    setTimeout(remove, 170);
  };
  splash.addEventListener('animationend', (e) => { if (e.target === splash) remove(); });
  splash.addEventListener('pointerdown', skip);
  window.addEventListener('keydown', (e) => {
    if (!done && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) skip();
  });
  // 안전 폴백: 애니메이션 이벤트가 오지 않아도 최대 1.5초 뒤엔 제거
  setTimeout(remove, 1500);
})();
