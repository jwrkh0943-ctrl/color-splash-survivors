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

  const paint = () => {
    const off = SFX.isMuted();
    btn.textContent = off ? '🔇' : '🔊';
    btn.classList.toggle('off', off);
    btn.setAttribute('aria-label', label());
    btn.setAttribute('title', label());
  };

  // 인트로 화면의 시작 제스처와 겹치지 않도록 전파를 끊는다.
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    SFX.toggleMute();
    paint();
  });
  paint();
})();
