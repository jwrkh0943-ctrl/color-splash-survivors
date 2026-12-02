// v22: 말랑 모찌 카툰 캐릭터 아트 엔진 (canvas 2D 한 벌로 로비·캐릭터 선택·인게임 공용)
//  - 큰 반짝이는 눈망울 + 하이라이트, 볼터치, 캐릭터별 악세서리
//  - 표정 4종(happy / determined / hurt / joy) → 인게임에서 텍스처로 교체
window.HeroArt = (() => {
  const SIZE = 256;
  const OUT = '#241a4a';

  const rgb = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
  const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

  function shade(color, amt) {
    const [r, g, b] = rgb(color);
    if (amt >= 0) return toHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
    const k = 1 + amt;
    return toHex(r * k, g * k, b * k);
  }

  function roundPath(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function blob(ctx, cx, cy, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  }

  // 물감 스타: 네 갈래 반짝임
  function sparkle(ctx, x, y, r, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
    ctx.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
    ctx.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
    ctx.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
    ctx.fill();
    ctx.restore();
  }

  function heart(ctx, x, y, s, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.9);
    ctx.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.5, y - s * 1.1, x, y - s * 0.35);
    ctx.bezierCurveTo(x + s * 0.5, y - s * 1.1, x + s * 1.4, y - s * 0.1, x, y + s * 0.9);
    ctx.fill();
    ctx.restore();
  }

  // 캐릭터 몸 색 (이름에 맞는 정체성 — 무기 물감색 hero.color는 광선·오라에 계속 사용)
  const BODY = {
    pipi: 0xffd3e2,
    berry: 0xff85a8,
    star: 0xffd968,
    aurora: 0xbc8cff,
    coco: 0xffe066,
    momo: 0xffc2d4,
    luna: 0xcdb6ff,
    shine: 0xffb0e4,
    penguin: 0xbfe4ff,
    dino: 0x86e39a,
    knight: 0xffd45e,
    cloud: 0xf0d2ff,
  };
  const NO_MOUTH = { coco: 1, penguin: 1, dino: 1 };

  function eye(ctx, x, y, rx, ry, expr, tilt, sclera) {
    ctx.save();
    ctx.lineCap = 'round';
    if (expr === 'joy') {
      // ^ ^ 웃는 눈
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x - rx, y + ry * 0.35);
      ctx.quadraticCurveTo(x, y - ry * 0.85, x + rx, y + ry * 0.35);
      ctx.stroke();
    } else if (expr === 'hurt') {
      // > <  질끈 감은 눈
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 7;
      const dir = tilt > 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(x - rx * 0.75 * dir, y - ry * 0.65);
      ctx.lineTo(x + rx * 0.55 * dir, y);
      ctx.lineTo(x - rx * 0.75 * dir, y + ry * 0.65);
      ctx.stroke();
    } else {
      // 큰 눈망울 (검은자 + 하이라이트 2개)
      if (sclera) {
        ctx.fillStyle = '#ffffff';
        blob(ctx, x, y, rx * 1.03, ry * 1.03);
        ctx.fill();
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }
      ctx.fillStyle = '#241a4a';
      blob(ctx, x, y + (sclera ? ry * 0.1 : 0), rx * (sclera ? 0.62 : 1), ry * (sclera ? 0.62 : 1));
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(x - rx * 0.32, y - ry * 0.36, rx * (sclera ? 0.3 : 0.42), ry * (sclera ? 0.26 : 0.36), -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.ellipse(x + rx * 0.34, y + ry * 0.34, rx * 0.2, ry * 0.17, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // 눈꺼풀 (결연한 표정은 살짝 치켜뜬 눈매)
      if (expr === 'determined') {
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 6;
        ctx.beginPath();
        const dy = tilt > 0 ? -ry * 0.55 : -ry * 0.55;
        ctx.moveTo(x - rx * 1.05, y + dy + ry * 0.28);
        ctx.lineTo(x + rx * 1.05, y + dy - ry * 0.12);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function mouth(ctx, x, y, expr, w) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (expr === 'joy') {
      ctx.fillStyle = '#7c2340';
      ctx.beginPath();
      ctx.moveTo(x - w * 0.9, y - 2);
      ctx.quadraticCurveTo(x, y + w * 1.15, x + w * 0.9, y - 2);
      ctx.quadraticCurveTo(x, y + w * 0.28, x - w * 0.9, y - 2);
      ctx.fill();
      ctx.fillStyle = '#ff8fa8';
      ctx.beginPath();
      ctx.ellipse(x, y + w * 0.5, w * 0.42, w * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (expr === 'happy') {
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.55, y - 1);
      ctx.quadraticCurveTo(x, y + w * 0.62, x + w * 0.55, y - 1);
      ctx.stroke();
      ctx.fillStyle = '#ff8fa8';
      ctx.beginPath();
      ctx.ellipse(x, y + w * 0.24, w * 0.22, w * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (expr === 'determined') {
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.42, y);
      ctx.lineTo(x + w * 0.42, y);
      ctx.stroke();
    } else {
      // hurt: 삐죽 입
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.55, y + 2);
      ctx.quadraticCurveTo(x - w * 0.2, y - w * 0.22, x, y + 1);
      ctx.quadraticCurveTo(x + w * 0.2, y + w * 0.24, x + w * 0.55, y - 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function blush(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,120,165,0.62)');
    g.addColorStop(1, 'rgba(255,120,165,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function outline(ctx, w = 7) {
    ctx.strokeStyle = OUT;
    ctx.lineWidth = w;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // ---------- 캐릭터별 악세서리 (뒤: 귀·꼬리 / 앞: 모자·부리) ----------
  function drawBackAcc(ctx, id, o) {
    const c = o.color;
    const cx = SIZE / 2;
    const topY = o.cy - o.ry + 6;
    if (id === 'pipi') {
      // 토끼 귀 (길고 둥근)
      [-1, 1].forEach((s) => {
        ctx.save();
        ctx.translate(cx + s * 30, topY + 4);
        ctx.rotate(s * 0.16);
        ctx.fillStyle = shade(c, 0.35);
        blob(ctx, 0, -34, 16, 34);
        ctx.fill();
        outline(ctx, 7);
        ctx.fillStyle = '#ffb3cd';
        blob(ctx, 0, -34, 8, 23);
        ctx.fill();
        ctx.restore();
      });
    } else if (id === 'berry') {
      // 고양이 귀 (삼각 + 속털)
      [-1, 1].forEach((s) => {
        ctx.save();
        ctx.translate(cx + s * 52, topY - 14);
        ctx.rotate(s * 0.32);
        ctx.fillStyle = shade(c, 0.1);
        ctx.beginPath();
        ctx.moveTo(-20, 20);
        ctx.quadraticCurveTo(-6, -40, 20, -6);
        ctx.quadraticCurveTo(2, 4, -20, 20);
        ctx.fill();
        outline(ctx, 6.5);
        ctx.fillStyle = '#ffc0d6';
        ctx.beginPath();
        ctx.moveTo(-12, 12);
        ctx.quadraticCurveTo(-3, -22, 11, -3);
        ctx.quadraticCurveTo(0, 2, -12, 12);
        ctx.fill();
        ctx.restore();
      });
    } else if (id === 'star') {
      // 동그란 곰 귀
      [-1, 1].forEach((s) => {
        ctx.fillStyle = shade(c, -0.06);
        blob(ctx, cx + s * 46, topY + 14, 21, 21);
        ctx.fill();
        outline(ctx, 6.5);
        ctx.fillStyle = '#ffd400';
        blob(ctx, cx + s * 46, topY + 14, 9, 9);
        ctx.fill();
      });
    } else if (id === 'momo') {
      // 판다 검은 귀
      [-1, 1].forEach((s) => {
        ctx.fillStyle = '#2b2440';
        blob(ctx, cx + s * 48, topY + 12, 22, 20);
        ctx.fill();
        outline(ctx, 6);
      });
    } else if (id === 'luna') {
      // 여우 귀
      [-1, 1].forEach((s) => {
        ctx.save();
        ctx.translate(cx + s * 40, topY - 22);
        ctx.rotate(s * 0.24);
        ctx.fillStyle = shade(c, 0.16);
        ctx.beginPath();
        ctx.moveTo(-17, 22);
        ctx.quadraticCurveTo(-4, -46, 19, -2);
        ctx.quadraticCurveTo(0, 6, -17, 22);
        ctx.fill();
        outline(ctx, 6.5);
        ctx.fillStyle = '#ffd9f0';
        ctx.beginPath();
        ctx.moveTo(-10, 14);
        ctx.quadraticCurveTo(-3, -26, 10, 0);
        ctx.quadraticCurveTo(0, 4, -10, 14);
        ctx.fill();
        ctx.restore();
      });
      // 복슬 꼬리
      ctx.fillStyle = shade(c, 0.22);
      ctx.beginPath();
      ctx.ellipse(cx + o.rx + 8, o.cy + 26, 30, 22, -0.5, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx, 6);
    } else if (id === 'penguin') {
      // 펭귄 날개
      [-1, 1].forEach((s) => {
        ctx.fillStyle = '#2f3b63';
        ctx.beginPath();
        ctx.ellipse(cx + s * (o.rx - 2), o.cy + 12, 16, 34, s * 0.45, 0, Math.PI * 2);
        ctx.fill();
        outline(ctx, 6);
      });
    } else if (id === 'dino') {
      // 등짝 꼬리 (귀엽게 짧게)
      ctx.fillStyle = shade(c, -0.16);
      ctx.beginPath();
      ctx.moveTo(cx + o.rx - 14, o.cy + 40);
      ctx.quadraticCurveTo(cx + o.rx + 52, o.cy + 44, cx + o.rx + 30, o.cy + 8);
      ctx.quadraticCurveTo(cx + o.rx + 6, o.cy + 26, cx + o.rx - 14, o.cy + 40);
      ctx.fill();
      outline(ctx, 6);
      // 등 가시 3개
      ctx.fillStyle = '#fde047';
      [-14, 2, 18].forEach((dy, i) => {
        ctx.beginPath();
        ctx.moveTo(cx - o.rx + 6 + i * 4, o.cy - 6 + dy * 0.2);
        ctx.lineTo(cx - o.rx - 14 + i * 4, o.cy - 18 + dy * 0.2);
        ctx.lineTo(cx - o.rx + 4 + i * 4, o.cy + 12 + dy * 0.2);
        ctx.fill();
      });
    } else if (id === 'knight') {
      // 망토
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(cx - o.rx + 10, o.cy - 20);
      ctx.quadraticCurveTo(cx - o.rx - 26, o.cy + 58, cx - 26, o.cy + 66);
      ctx.lineTo(cx + 26, o.cy + 66);
      ctx.quadraticCurveTo(cx + o.rx + 26, o.cy + 58, cx + o.rx - 10, o.cy - 20);
      ctx.fill();
      outline(ctx, 6);
    } else if (id === 'cloud') {
      // 구름 솜뭉치
      [[-56, 18, 26], [52, 22, 24], [-30, 44, 22], [34, 46, 20]].forEach(([dx, dy, r]) => {
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        blob(ctx, cx + dx, o.cy + dy, r, r * 0.86);
        ctx.fill();
        ctx.strokeStyle = 'rgba(140,110,220,0.6)';
        ctx.lineWidth = 4;
        ctx.stroke();
      });
    } else if (id === 'aurora' || id === 'shine' || id === 'coco') {
      // 등 뒤 반짝 후광
      ctx.save();
      ctx.globalAlpha = 0.45;
      const g = ctx.createRadialGradient(cx, o.cy - 6, 20, cx, o.cy - 6, o.rx + 44);
      g.addColorStop(0, shade(c, 0.4));
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      blob(ctx, cx, o.cy - 6, o.rx + 44, o.ry + 40);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFrontAcc(ctx, id, o) {
    const cx = SIZE / 2;
    const topY = o.cy - o.ry;
    if (id === 'pipi') {
      // 물감 묻은 베레모
      ctx.save();
      ctx.translate(cx - 6, topY - 2);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#8b5cf6';
      ctx.beginPath();
      ctx.ellipse(0, 0, 62, 30, 0, Math.PI, Math.PI * 2);
      ctx.quadraticCurveTo(62, 20, 30, 20);
      ctx.lineTo(-30, 20);
      ctx.quadraticCurveTo(-62, 20, -62, 0);
      ctx.fill();
      outline(ctx, 7);
      ctx.fillStyle = '#ff4d8d';
      blob(ctx, -16, -12, 11, 8);
      ctx.fill();
      ctx.fillStyle = '#ffd400';
      blob(ctx, 18, -6, 8, 6);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      blob(ctx, 34, -14, 6, 5);
      ctx.fill();
      ctx.fillStyle = '#ff4d8d';
      blob(ctx, 0, -26, 8, 8);
      ctx.fill();
      outline(ctx, 5);
      ctx.restore();
    } else if (id === 'aurora') {
      // 별 왕관
      ctx.save();
      ctx.translate(cx, topY + 6);
      ctx.fillStyle = '#ffd400';
      ctx.beginPath();
      ctx.moveTo(-42, 8);
      ctx.lineTo(-30, -26);
      ctx.lineTo(-12, 0);
      ctx.lineTo(0, -36);
      ctx.lineTo(12, 0);
      ctx.lineTo(30, -26);
      ctx.lineTo(42, 8);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 6);
      ['#ff4d8d', '#38bdf8', '#10d998'].forEach((col, i) => {
        ctx.fillStyle = col;
        blob(ctx, -26 + i * 26, 2, 5, 5);
        ctx.fill();
      });
      ctx.restore();
      sparkle(ctx, cx - 66, topY + 20, 9, '#ffffff', 0.9);
      sparkle(ctx, cx + 70, topY + 34, 7, '#ffd400', 0.9);
    } else if (id === 'star') {
      // 별 안테나
      ctx.save();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, topY + 10);
      ctx.quadraticCurveTo(cx + 8, topY - 26, cx + 2, topY - 40);
      ctx.stroke();
      ctx.fillStyle = '#ffd400';
      starShape(ctx, cx + 2, topY - 52, 20, 9);
      ctx.fill();
      outline(ctx, 6);
      ctx.restore();
      sparkle(ctx, cx - 58, topY + 26, 7, '#ffd400', 0.85);
    } else if (id === 'berry') {
      // 딸기 잎 + 꼭지
      ctx.save();
      ctx.translate(cx, topY + 12);
      ctx.fillStyle = '#22c55e';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.ellipse(i * 13, -6, 9, 15, i * 0.42, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(2, -34);
      ctx.stroke();
      ctx.restore();
      // 딸기 점
      ctx.fillStyle = '#fff1f5';
      [[-40, 40], [-28, 58], [44, 36], [32, 60]].forEach(([dx, dy]) => {
        blob(ctx, cx + dx, o.cy + dy, 3.4, 3.4);
        ctx.fill();
      });
    } else if (id === 'coco') {
      // 병아리 머리깃 + 부리
      ctx.save();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 6;
      [-1, 0, 1].forEach((s) => {
        ctx.beginPath();
        ctx.moveTo(cx + s * 12, topY + 16);
        ctx.quadraticCurveTo(cx + s * 24, topY - 22, cx + s * 8, topY - 30);
        ctx.stroke();
      });
      ctx.restore();
      ctx.save();
      ctx.fillStyle = '#ff8a00';
      ctx.beginPath();
      ctx.moveTo(cx - 14, o.cy + 30);
      ctx.lineTo(cx + 14, o.cy + 30);
      ctx.lineTo(cx, o.cy + 46);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 5.5);
      ctx.restore();
    } else if (id === 'momo') {
      // 복숭아 잎
      ctx.save();
      ctx.translate(cx, topY + 8);
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.ellipse(-14, 0, 20, 9, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(13, -4, 18, 8, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // 판다 눈 패치 (눈 위쪽에만 살짝)
      ctx.fillStyle = 'rgba(43,36,64,0.85)';
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.ellipse(cx + s * 28, o.cy - 30, 20, 17, s * 0.22, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (id === 'luna') {
      // 초승달 머리핀
      ctx.save();
      ctx.translate(cx + 26, topY + 12);
      ctx.fillStyle = '#ffd400';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx, 5.5);
      ctx.fillStyle = shade(o.color, 0.3);
      ctx.beginPath();
      ctx.arc(8, -5, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      sparkle(ctx, cx - 62, topY + 40, 7, '#ffffff', 0.85);
    } else if (id === 'shine') {
      // 무지개 뿔
      ctx.save();
      ctx.translate(cx, topY + 14);
      const cols = ['#ff4d8d', '#ffd400', '#10d998', '#38bdf8', '#a855f7'];
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.moveTo(-13 + i * 5.2, 6);
        ctx.lineTo(13 - i * 5.2, 6);
        ctx.lineTo(0, -46 + i * 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-14, 8);
      ctx.lineTo(0, -48);
      ctx.lineTo(14, 8);
      ctx.stroke();
      ctx.restore();
      sparkle(ctx, cx - 64, topY + 52, 8, '#ffffff', 0.9);
      sparkle(ctx, cx + 64, topY + 22, 9, '#fff1a8', 0.9);
    } else if (id === 'penguin') {
      // 목도리 (얼굴·부리를 가리지 않게 옆쪽 매듭만)
      ctx.save();
      ctx.fillStyle = '#ef4444';
      roundPath(ctx, cx - o.rx + 2, o.cy + 12, 30, 46, 13);
      ctx.fill();
      outline(ctx, 6);
      ctx.fillStyle = '#fca5a5';
      roundPath(ctx, cx - o.rx + 10, o.cy + 20, 8, 26, 4);
      ctx.fill();
      ctx.restore();
      // 부리
      ctx.fillStyle = '#ff8a00';
      ctx.beginPath();
      ctx.moveTo(cx - 13, o.cy + 26);
      ctx.lineTo(cx + 13, o.cy + 26);
      ctx.lineTo(cx, o.cy + 42);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 5.5);
    } else if (id === 'dino') {
      // 별 모자
      ctx.save();
      ctx.translate(cx, topY + 16);
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.moveTo(-38, 8);
      ctx.quadraticCurveTo(-8, -6, 0, -42);
      ctx.quadraticCurveTo(10, -6, 38, 8);
      ctx.quadraticCurveTo(0, 20, -38, 8);
      ctx.fill();
      outline(ctx, 6.5);
      ctx.fillStyle = '#ffd400';
      starShape(ctx, 0, -4, 12, 5.5);
      ctx.fill();
      ctx.restore();
      // 주둥이
      ctx.fillStyle = shade(o.color, 0.5);
      blob(ctx, cx, o.cy + 32, 32, 19);
      ctx.fill();
      outline(ctx, 5);
      ctx.fillStyle = OUT;
      blob(ctx, cx - 8, o.cy + 26, 2.6, 3.4);
      ctx.fill();
      blob(ctx, cx + 8, o.cy + 26, 2.6, 3.4);
      ctx.fill();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, o.cy + 32, 12, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    } else if (id === 'knight') {
      // 금빛 투구 (눈은 가리지 않게 위쪽만)
      ctx.save();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(cx, o.cy - 34, 60, Math.PI * 1.03, Math.PI * 1.97);
      ctx.quadraticCurveTo(cx + 60, o.cy - 30, cx + 54, o.cy - 30);
      ctx.lineTo(cx - 54, o.cy - 30);
      ctx.quadraticCurveTo(cx - 60, o.cy - 30, cx - 60, o.cy - 34);
      ctx.fill();
      outline(ctx, 7);
      ctx.fillStyle = '#fde68a';
      roundPath(ctx, cx - 6, o.cy - 96, 12, 24, 6);
      ctx.fill();
      outline(ctx, 5);
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.ellipse(cx, o.cy - 106, 20, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx, 5);
      ctx.restore();
      // 가슴 방패 엠블럼
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(cx, o.cy + 44);
      ctx.lineTo(cx + 16, o.cy + 52);
      ctx.lineTo(cx + 12, o.cy + 70);
      ctx.lineTo(cx, o.cy + 78);
      ctx.lineTo(cx - 12, o.cy + 70);
      ctx.lineTo(cx - 16, o.cy + 52);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 4.5);
    } else if (id === 'cloud') {
      // 무지개 고리
      ctx.save();
      ctx.globalAlpha = 0.85;
      const cols = ['#ff4d8d', '#ffa94d', '#ffd400', '#10d998', '#38bdf8', '#a855f7'];
      cols.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(cx, o.cy + 20, 96 - i * 7, Math.PI * 1.12, Math.PI * 1.88);
        ctx.stroke();
      });
      ctx.restore();
      sparkle(ctx, cx, o.cy - o.ry - 30, 12, '#fff1a8', 0.95);
    }
  }

  function starShape(ctx, x, y, r, inner) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rr = i % 2 === 0 ? r : inner;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  // 캐릭터별 볼 점/무늬 (개성 한 스푼)
  function cheekMark(ctx, id, x, y, color) {
    ctx.save();
    if (id === 'pipi') {
      ctx.fillStyle = '#ffd400'; blob(ctx, x, y, 3.6, 3.6); ctx.fill();
      ctx.fillStyle = '#38bdf8'; blob(ctx, x + 9, y + 5, 2.8, 2.8); ctx.fill();
    } else if (id === 'berry') {
      ctx.fillStyle = '#fff1f5';
      [[0, 0], [8, 4], [4, 10]].forEach(([dx, dy]) => { blob(ctx, x + dx, y + dy, 1.9, 2.6); ctx.fill(); });
    } else if (id === 'star') {
      ctx.fillStyle = '#ffd400'; starShape(ctx, x, y, 6, 2.6); ctx.fill();
    } else if (id === 'aurora') {
      ctx.fillStyle = '#ffffff'; starShape(ctx, x, y, 6.5, 2.8); ctx.fill();
    } else if (id === 'coco') {
      ctx.fillStyle = '#e0a020';
      [[0, 0], [7, 3], [3, 8]].forEach(([dx, dy]) => { blob(ctx, x + dx, y + dy, 1.7, 1.7); ctx.fill(); });
    } else if (id === 'momo') {
      ctx.fillStyle = '#ff4d8d'; heart(ctx, x, y, 5, '#ff4d8d');
    } else if (id === 'luna') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade(color, 0.05);
      ctx.beginPath(); ctx.arc(x + 3, y - 2, 4.6, 0, Math.PI * 2); ctx.fill();
    } else if (id === 'shine') {
      ['#ff4d8d', '#ffd400', '#10d998'].forEach((c2, i) => { ctx.fillStyle = c2; blob(ctx, x + i * 5, y + (i % 2) * 4, 2.2, 2.2); ctx.fill(); });
    } else if (id === 'penguin') {
      ctx.strokeStyle = '#bfe6ff'; ctx.lineWidth = 2.2;
      [[-4, 0], [0, 0], [4, 0], [0, 4], [0, -4]].forEach(([dx, dy]) => {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + dy); ctx.stroke();
      });
    } else if (id === 'dino') {
      ctx.fillStyle = '#2f9e4f';
      [[0, 0], [7, 2], [3, 7]].forEach(([dx, dy]) => { blob(ctx, x + dx, y + dy, 2.4, 2.4); ctx.fill(); });
    } else if (id === 'knight') {
      ctx.fillStyle = '#fde68a'; starShape(ctx, x, y, 6, 2.4); ctx.fill();
    } else if (id === 'cloud') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      [[0, 0, 4], [6, 2, 3], [3, -4, 3]].forEach(([dx, dy, r]) => { blob(ctx, x + dx, y + dy, r, r * 0.8); ctx.fill(); });
    }
    ctx.restore();
  }

  // ---------- 영웅 ----------
  function renderHero(ctx, hero, opts = {}) {
    const bodyColor = BODY[hero.id] !== undefined ? BODY[hero.id] : hero.color;
    hero = Object.assign({}, hero, { color: bodyColor, paint: hero.color });
    const expr = opts.expr || 'happy';
    const t = opts.t || 0;
    const id = hero.id;
    const zoom = opts.zoom === undefined ? 1.12 : opts.zoom;
    ctx.save();
    const cw = ctx.canvas ? ctx.canvas.width : SIZE;
    const ck = cw / SIZE;
    ctx.setTransform(ck, 0, 0, ck, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.translate(SIZE / 2, SIZE / 2 + 10);
    ctx.scale(zoom, zoom);
    ctx.translate(-SIZE / 2, -SIZE / 2);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (opts.glow) {
      const cw2 = SIZE / 2;
      const g0 = ctx.createRadialGradient(cw2, SIZE / 2, 20, cw2, SIZE / 2, 130);
      g0.addColorStop(0, 'rgba(255,255,255,0.5)');
      g0.addColorStop(0.55, 'rgba(255,240,180,0.18)');
      g0.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g0;
      ctx.beginPath();
      ctx.arc(cw2, SIZE / 2, 130, 0, Math.PI * 2);
      ctx.fill();
    }
    const breathe = opts.breathe === false ? 0 : Math.sin(t * 2.2) * 0.02;
    const rx = 68 * (1 + breathe);
    const ry = 62 * (1 - breathe);
    const o = { color: hero.color, rx, ry, cx: SIZE / 2, cy: 150 };
    const cx = o.cx;

    drawBackAcc(ctx, id, o);

    // 발
    ctx.fillStyle = shade(hero.color, -0.24);
    [-1, 1].forEach((s) => {
      blob(ctx, cx + s * 30, o.cy + o.ry + 6, 21, 12);
      ctx.fill();
      outline(ctx, 6.5);
    });

    // 팔
    [-1, 1].forEach((s) => {
      ctx.save();
      ctx.translate(cx + s * (o.rx - 4), o.cy + 14);
      ctx.rotate(s * 0.32);
      ctx.fillStyle = shade(hero.color, 0.12);
      blob(ctx, 0, 0, 15, 24);
      ctx.fill();
      outline(ctx, 6.5);
      ctx.restore();
    });

    // 몸통(모찌)
    const grad = ctx.createLinearGradient(cx - o.rx, o.cy - o.ry, cx + o.rx, o.cy + o.ry);
    grad.addColorStop(0, shade(hero.color, 0.42));
    grad.addColorStop(0.55, shade(hero.color, 0.06));
    grad.addColorStop(1, shade(hero.color, -0.18));
    ctx.fillStyle = grad;
    blob(ctx, cx, o.cy, o.rx, o.ry);
    ctx.fill();
    outline(ctx, 7.5);

    // 배(밝은 영역)
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    blob(ctx, cx, o.cy + 26, o.rx * 0.56, o.ry * 0.42);
    ctx.fill();

    // 윗광
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(cx - o.rx * 0.36, o.cy - o.ry * 0.58, o.rx * 0.34, o.ry * 0.2, -0.5, 0, Math.PI * 2);
    ctx.fill();

    drawFrontAcc(ctx, id, o);

    // 얼굴 — 큰 눈망울을 얼굴 가운데로 모아 더 귀엽게
    const ey = o.cy - 14;
    const ex = 25;
    const eyeRx = 17;
    const eyeRy = 20;
    eye(ctx, cx - ex, ey, eyeRx, eyeRy, expr, -1);
    eye(ctx, cx + ex, ey, eyeRx, eyeRy, expr, 1);
    blush(ctx, cx - 48, ey + 22, 18);
    blush(ctx, cx + 48, ey + 22, 18);
    cheekMark(ctx, id, cx + 52, ey + 28, hero.color);
    if (!NO_MOUTH[hero.id]) mouth(ctx, cx, ey + 34, expr, 14);

    // 레어 이상 반짝임
    if (hero.rarity === 'LEGENDARY') {
      const p = Math.sin(t * 2) * 0.5 + 0.5;
      sparkle(ctx, 34, 52, 9 + p * 3, '#ffffff', 0.85);
      sparkle(ctx, 224, 92, 7 + p * 2, '#ffd400', 0.8);
      sparkle(ctx, 208, 216, 6 + p * 2, '#ffffff', 0.7);
    } else if (hero.rarity === 'EPIC') {
      const p = Math.sin(t * 1.6) * 0.5 + 0.5;
      sparkle(ctx, 38, 70, 7 + p * 2, '#ffffff', 0.7);
    }

    // 기분 표시 (레벨업·피버)
    if (expr === 'joy') {
      heart(ctx, 42, 36, 7, '#ff4d8d');
      heart(ctx, 216, 44, 5, '#ff8fa8');
    }
    ctx.restore();
  }

  // ---------- 적 몬스터 ----------
  function renderMob(ctx, kind, opts = {}) {
    const t = opts.t || 0;
    ctx.save();
    const cw = ctx.canvas ? ctx.canvas.width : SIZE;
    const ck = cw / SIZE;
    ctx.setTransform(ck, 0, 0, ck, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    const mzoom = opts.zoom === undefined ? 1.08 : opts.zoom;
    ctx.translate(SIZE / 2, SIZE / 2 + 6);
    ctx.scale(mzoom, mzoom);
    ctx.translate(-SIZE / 2, -SIZE / 2);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const cx = SIZE / 2;
    const wob = Math.sin(t * 6) * 0.02;

    if (kind === 'mob_ink') {
      // 통통 젤리 먹물 슬라임
      const cy = 150;
      const rx = 82 * (1 + wob);
      const ry = 70 * (1 - wob);
      const g = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
      g.addColorStop(0, '#8b6cf0');
      g.addColorStop(1, '#4c2f9e');
      ctx.fillStyle = g;
      blob(ctx, cx, cy, rx, ry);
      ctx.fill();
      outline(ctx, 8);
      // 젤리 하이라이트
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.beginPath();
      ctx.ellipse(cx - 30, cy - 34, 26, 14, -0.4, 0, Math.PI * 2);
      ctx.fill();
      // 머리 위 먹물 방울
      ctx.fillStyle = '#a78bfa';
      ctx.beginPath();
      ctx.moveTo(cx + 8, cy - ry - 30);
      ctx.quadraticCurveTo(cx + 30, cy - ry + 2, cx + 8, cy - ry + 4);
      ctx.quadraticCurveTo(cx - 14, cy - ry + 2, cx + 8, cy - ry - 30);
      ctx.fill();
      outline(ctx, 5.5);
      // 눈 (흰자 + 검은자)
      eye(ctx, cx - 28, cy - 8, 17, 20, 'happy', -1, true);
      eye(ctx, cx + 28, cy - 8, 17, 20, 'happy', 1, true);
      blush(ctx, cx - 54, cy + 22, 15);
      blush(ctx, cx + 54, cy + 22, 15);
      // 삐진 입
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy + 32);
      ctx.quadraticCurveTo(cx, cy + 21, cx + 11, cy + 32);
      ctx.stroke();
    } else if (kind === 'mob_dust') {
      // 몽글몽글 먼지 뭉치 (한 덩어리 실루엣)
      const cy = 154;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - 90, cy + 18);
      ctx.bezierCurveTo(cx - 104, cy - 16, cx - 62, cy - 42, cx - 40, cy - 32);
      ctx.bezierCurveTo(cx - 42, cy - 74, cx + 12, cy - 84, cx + 26, cy - 46);
      ctx.bezierCurveTo(cx + 60, cy - 62, cx + 94, cy - 22, cx + 74, cy + 6);
      ctx.bezierCurveTo(cx + 96, cy + 34, cx + 54, cy + 56, cx + 30, cy + 44);
      ctx.bezierCurveTo(cx + 4, cy + 66, cx - 40, cy + 58, cx - 44, cy + 38);
      ctx.bezierCurveTo(cx - 74, cy + 44, cx - 96, cy + 36, cx - 90, cy + 18);
      ctx.closePath();
      const g2 = ctx.createLinearGradient(cx, cy - 70, cx, cy + 60);
      g2.addColorStop(0, '#eef2f8');
      g2.addColorStop(1, '#b8c4d8');
      ctx.fillStyle = g2;
      ctx.fill();
      outline(ctx, 7);
      ctx.restore();
      eye(ctx, cx - 24, cy - 2, 16, 19, 'happy', -1, true);
      eye(ctx, cx + 24, cy - 2, 16, 19, 'happy', 1, true);
      blush(ctx, cx - 50, cy + 28, 14);
      blush(ctx, cx + 50, cy + 28, 14);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 30);
      ctx.quadraticCurveTo(cx, cy + 38, cx + 10, cy + 30);
      ctx.stroke();
    } else if (kind === 'mob_octo') {
      // 말랑 먹물 문어
      const cy = 132;
      // 다리 4개 (아래로 흘러내리게)
      [[-58, 96], [-20, 108], [20, 108], [58, 96]].forEach(([dx, dy], i) => {
        ctx.beginPath();
        ctx.moveTo(cx + dx - 20, cy + 20);
        ctx.quadraticCurveTo(cx + dx + Math.sin(t * 5 + i) * 12, cy + dy + 26, cx + dx + 16, cy + dy + 2);
        ctx.quadraticCurveTo(cx + dx + 30, cy + dy - 14, cx + dx + 22, cy + 16);
        ctx.closePath();
        ctx.fillStyle = i % 2 ? '#8b5cf6' : '#9f7cf8';
        ctx.fill();
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 6;
        ctx.stroke();
      });
      // 머리
      ctx.fillStyle = '#a78bfa';
      blob(ctx, cx, cy, 74, 62);
      ctx.fill();
      outline(ctx, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(cx - 26, cy - 26, 22, 12, -0.4, 0, Math.PI * 2);
      ctx.fill();
      eye(ctx, cx - 26, cy - 4, 17, 20, 'happy', -1, true);
      eye(ctx, cx + 26, cy - 4, 17, 20, 'happy', 1, true);
      blush(ctx, cx - 52, cy + 26, 15);
      blush(ctx, cx + 52, cy + 26, 15);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy + 26, 10, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else {
      // 보스: 왕관 쓴 뚱뚱 물감 대왕 슬라임
      const cy = 148;
      const rx = 96 * (1 + wob);
      const ry = 84 * (1 - wob);
      ctx.fillStyle = '#4c1d95';
      blob(ctx, cx, cy, rx, ry);
      ctx.fill();
      outline(ctx, 9);
      // 배
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      blob(ctx, cx, cy + 30, rx * 0.58, ry * 0.4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.ellipse(cx - 40, cy - 40, 30, 16, -0.4, 0, Math.PI * 2);
      ctx.fill();
      // 왕관
      ctx.save();
      ctx.translate(cx, cy - ry + 6);
      ctx.fillStyle = '#ffd400';
      ctx.beginPath();
      ctx.moveTo(-52, 10);
      ctx.lineTo(-38, -34);
      ctx.lineTo(-14, -4);
      ctx.lineTo(0, -48);
      ctx.lineTo(14, -4);
      ctx.lineTo(38, -34);
      ctx.lineTo(52, 10);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 7);
      ['#ff4d8d', '#38bdf8', '#10d998'].forEach((col, i) => {
        ctx.fillStyle = col;
        blob(ctx, -30 + i * 30, 2, 6, 6);
        ctx.fill();
      });
      ctx.restore();
      // 화난 눈썹 + 큰 눈
      eye(ctx, cx - 34, cy - 8, 19, 22, 'happy', -1, true);
      eye(ctx, cx + 34, cy - 8, 19, 22, 'happy', 1, true);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx - 56, cy - 36);
      ctx.lineTo(cx - 18, cy - 26);
      ctx.moveTo(cx + 56, cy - 36);
      ctx.lineTo(cx + 18, cy - 26);
      ctx.stroke();
      blush(ctx, cx - 62, cy + 26, 17);
      blush(ctx, cx + 62, cy + 26, 17);
      // 삐죽니
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy + 34);
      ctx.lineTo(cx - 4, cy + 46);
      ctx.lineTo(cx + 4, cy + 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + 10, cy + 34);
      ctx.lineTo(cx + 18, cy + 46);
      ctx.lineTo(cx + 26, cy + 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- 필드 아이템 ----------
  function renderPickup(ctx, kind) {
    ctx.save();
    const cw = ctx.canvas ? ctx.canvas.width : SIZE;
    const ck = cw / SIZE;
    ctx.setTransform(ck, 0, 0, ck, 0, 0);
    ctx.clearRect(0, 0, SIZE, SIZE);
    const cx = SIZE / 2, cy = SIZE / 2;
    ctx.lineJoin = 'round';
    if (kind === 'rainbow') {
      // 무지개 부스트 발판 (무지개 아치 + 구름 받침)
      ctx.fillStyle = 'rgba(120,200,255,0.35)';
      blob(ctx, cx, cy + 44, 106, 30);
      ctx.fill();
      ['#ff4d8d', '#ffa94d', '#ffd400', '#10d998', '#38bdf8', '#a855f7'].forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 13;
        ctx.beginPath();
        ctx.arc(cx, cy + 54, 84 - i * 13, Math.PI * 1.02, Math.PI * 1.98);
        ctx.stroke();
      });
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy + 54, 84, Math.PI * 1.02, Math.PI * 1.98);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + 54, 19, Math.PI * 1.02, Math.PI * 1.98);
      ctx.stroke();
      // 구름 받침
      [-1, 1].forEach((s) => {
        ctx.fillStyle = '#ffffff';
        [[0, 0, 30], [-22, 8, 22], [22, 10, 20]].forEach(([dx, dy, r]) => {
          blob(ctx, cx + s * 84 + dx, cy + 54 + dy, r, r * 0.78);
          ctx.fill();
        });
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 5;
        blob(ctx, cx + s * 84, cy + 52, 32, 24);
        ctx.stroke();
      });
      // 위로 솟는 별
      ctx.fillStyle = '#ffffff';
      starShape(ctx, cx, cy - 34, 18, 8);
      ctx.fill();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 5;
      ctx.stroke();
    } else if (kind === 'magnet') {
      // 자석 구슬 (빛나는 구체 + 말굽 자석)
      const g = ctx.createRadialGradient(cx - 18, cy - 22, 8, cx, cy, 62);
      g.addColorStop(0, '#bae6fd');
      g.addColorStop(0.5, '#38bdf8');
      g.addColorStop(1, '#0369a1');
      ctx.fillStyle = g;
      blob(ctx, cx, cy, 62, 62);
      ctx.fill();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 8;
      ctx.stroke();
      // 말굽 자석: 아래 반원 + 위로 뻗은 두 다리, 끝은 흰색
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 32;
      ctx.beginPath();
      ctx.arc(cx, cy + 10, 28, 0, Math.PI);
      ctx.moveTo(cx - 28, cy + 10);
      ctx.lineTo(cx - 28, cy - 30);
      ctx.moveTo(cx + 28, cy + 10);
      ctx.lineTo(cx + 28, cy - 30);
      ctx.stroke();
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 23;
      ctx.beginPath();
      ctx.arc(cx, cy + 10, 28, 0, Math.PI);
      ctx.moveTo(cx - 28, cy + 10);
      ctx.lineTo(cx - 28, cy - 20);
      ctx.moveTo(cx + 28, cy + 10);
      ctx.lineTo(cx + 28, cy - 20);
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 23;
      ctx.beginPath();
      ctx.moveTo(cx - 28, cy - 16);
      ctx.lineTo(cx - 28, cy - 30);
      ctx.moveTo(cx + 28, cy - 16);
      ctx.lineTo(cx + 28, cy - 30);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(cx - 22, cy + 26, 14, 9, -0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'bomb') {
      // 물감 폭탄통
      ctx.fillStyle = '#ef4444';
      roundPath(ctx, cx - 52, cy - 24, 104, 86, 20);
      ctx.fill();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      roundPath(ctx, cx - 56, cy - 46, 112, 30, 12);
      ctx.fill();
      ctx.stroke();
      // 폭죽 심지
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(cx + 6, cy - 44);
      ctx.quadraticCurveTo(cx + 40, cy - 74, cx + 20, cy - 96);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      starShape(ctx, cx + 20, cy - 102, 16, 7);
      ctx.fill();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      // 물감 방울
      ctx.fillStyle = '#fde68a';
      blob(ctx, cx - 26, cy + 12, 13, 9);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      blob(ctx, cx + 16, cy + 26, 11, 8);
      ctx.fill();
    } else {
      // 회복 딸기 사탕
      ctx.fillStyle = '#ff4d8d';
      ctx.beginPath();
      ctx.moveTo(cx, cy + 58);
      ctx.bezierCurveTo(cx - 78, cy + 6, cx - 52, cy - 62, cx, cy - 30);
      ctx.bezierCurveTo(cx + 52, cy - 62, cx + 78, cy + 6, cx, cy + 58);
      ctx.fill();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 8;
      ctx.stroke();
      // 잎
      ctx.fillStyle = '#22c55e';
      [-1, 0, 1].forEach((s) => {
        ctx.beginPath();
        ctx.ellipse(cx + s * 18, cy - 46, 14, 18, s * 0.5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.strokeStyle = '#15803d';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 52);
      ctx.lineTo(cx + 2, cy - 74);
      ctx.stroke();
      // 씨앗
      ctx.fillStyle = '#fff1f5';
      [[-22, 6], [16, -4], [2, 30], [-32, 30], [30, 24]].forEach(([dx, dy]) => {
        ctx.beginPath();
        ctx.ellipse(cx + dx, cy + dy, 3.6, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(cx - 26, cy - 8, 12, 20, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function toCanvas(size, draw) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    draw(ctx);
    return c;
  }

  return { SIZE, renderHero, renderMob, renderPickup, toCanvas, shade, starShape };
})();
