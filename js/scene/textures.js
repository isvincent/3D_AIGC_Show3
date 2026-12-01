// 教室場景專用高解析度 Canvas 程式化紋理模組
import * as THREE from 'three';

// 建立磨石子/淺色教室防滑地磚紋理
export function createFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e7e4dc';
  ctx.fillRect(0, 0, 512, 512);

  // 磨石子細微顆粒
  const colors = ['#d5d0c5', '#f3f1ec', '#c5bfb2', '#b8b2a6', '#dcd7cc'];
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = colors[i % colors.length];
    const x = (i * 73) % 512;
    const y = (i * 137) % 512;
    const r = (i % 3) + 1;
    ctx.fillRect(x, y, r, r);
  }

  // 2x2 磁磚縫隙線
  ctx.strokeStyle = '#c8c2b6';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 256, 256);
  ctx.strokeRect(256, 0, 256, 256);
  ctx.strokeRect(0, 256, 256, 256);
  ctx.strokeRect(256, 256, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 11);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 建立自然木紋材質（講台地板、課桌桌面、教室木門）
export function createWoodTexture(baseHex = '#c69363', grainHex = '#a87446') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = grainHex;
  ctx.globalAlpha = 0.22;
  for (let i = 0; i < 90; i++) {
    ctx.beginPath();
    const y = (i / 90) * 512;
    ctx.lineWidth = 1 + (i % 3);
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + ((i % 5) - 2) * 5, 340, y - ((i % 4) - 2) * 5, 512, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 建立前方左右兩側傳統深綠黑板粉筆板書貼圖
export function createChalkboardTexture(side = 'left', currentUnit = null) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // 黑板深墨綠底與粉筆擦拭痕跡
  const grad = ctx.createLinearGradient(0, 0, 768, 512);
  grad.addColorStop(0, '#1d4436');
  grad.addColorStop(0.5, '#214d3d');
  grad.addColorStop(1, '#193b2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 512);

  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    ctx.ellipse(80 + i * 40, 240 + ((i * 37) % 120) - 60, 70, 26, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textBaseline = 'top';
  if (side === 'left') {
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 34px "Microsoft JhengHei", "Noto Sans TC", sans-serif';
    ctx.fillText('【AIGC 視覺設計】課程重點', 38, 36);

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(38, 86);
    ctx.lineTo(720, 86);
    ctx.stroke();

    const uid = currentUnit ? currentUnit.id : '1-1';
    const utitle = currentUnit ? currentUnit.title : 'AIGC 在視覺設計中的角色與核心價值';

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`▶ 本節單元：${uid}`, 38, 110);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '24px "Microsoft JhengHei", sans-serif';
    ctx.fillText(utitle.slice(0, 22), 38, 152);
    if (utitle.length > 22) {
      ctx.fillText(utitle.slice(22), 38, 186);
    }

    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 25px "Microsoft JhengHei", sans-serif';
    ctx.fillText('★ Prompt 結構四要素：', 38, 238);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '23px "Microsoft JhengHei", sans-serif';
    ctx.fillText('1. 主體內容 (Subject)', 52, 280);
    ctx.fillText('2. 視覺風格 (Style & Mood)', 52, 318);
    ctx.fillText('3. 構圖與色票 (Composition)', 52, 356);
    ctx.fillText('4. 輸出規格 (Format / Ratio)', 52, 394);

    ctx.fillStyle = '#bbf7d0';
    ctx.font = '20px "Microsoft JhengHei", sans-serif';
    ctx.fillText('點擊中央 86 吋大觸屏可換頁或播放影片！', 38, 450);
  } else {
    ctx.fillStyle = '#fda4af';
    ctx.font = 'bold 32px "Microsoft JhengHei", sans-serif';
    ctx.fillText('【設計倫理與課堂提醒】', 40, 36);

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 86);
    ctx.lineTo(720, 86);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '24px "Microsoft JhengHei", sans-serif';
    ctx.fillText('✓ 誠實揭露 AI 協作工具與修改歷程', 44, 114);
    ctx.fillText('✓ 嚴格查核數據與文字真實性', 44, 160);
    ctx.fillText('✓ 尊重原創著作權，不直接抄襲', 44, 206);
    ctx.fillText('✓ AI 產出初稿 → 設計師精修完稿', 44, 252);

    // 值日生框
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(44, 315, 670, 150);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 24px "Microsoft JhengHei", sans-serif';
    ctx.fillText('今日值日生：小梅、阿哲   ｜   專科教室：美感設計工坊', 64, 336);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '22px "Microsoft JhengHei", sans-serif';
    ctx.fillText('• 下課離開請關閉吊扇電源、歸位觸控筆', 64, 380);
    ctx.fillText('• 歡迎點擊老師、同學或後方佈告欄互動學習！', 64, 418);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 建立教室即時掛鐘 Canvas 與更新函式
export function createClockGraphic() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  function update() {
    const now = new Date();
    ctx.clearRect(0, 0, 256, 256);

    // 鐘面底色
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(128, 128, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 8;
    ctx.strokeStyle = '#334155';
    ctx.stroke();

    // 刻度
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI) / 6;
      ctx.save();
      ctx.translate(128, 128);
      ctx.rotate(ang);
      ctx.fillStyle = i % 3 === 0 ? '#0f172a' : '#64748b';
      ctx.fillRect(-3, -104, 6, i % 3 === 0 ? 18 : 10);
      ctx.restore();
    }

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YMHS', 128, 82);

    const sec = now.getSeconds();
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;

    // 時針
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate((hr * Math.PI) / 6);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(0, -56);
    ctx.stroke();
    ctx.restore();

    // 分針
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate((min * Math.PI) / 30);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, -82);
    ctx.stroke();
    ctx.restore();

    // 秒針
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate((sec * Math.PI) / 30);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(0, -92);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(128, 128, 6, 0, Math.PI * 2);
    ctx.fill();

    texture.needsUpdate = true;
  }

  update();
  return { texture, update };
}

// 建立教室後方大型軟木塞佈告欄與九週課程海報貼圖
export function createBulletinTexture(weeksData, emblemImg, logoImg) {
  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');

  // 軟木塞溫暖底色
  ctx.fillStyle = '#c89d6c';
  ctx.fillRect(0, 0, 1400, 600);
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(130,85,40,0.16)' : 'rgba(255,235,205,0.14)';
    ctx.fillRect((i * 97) % 1400, (i * 53) % 600, 3, 3);
  }

  // 頂部橫幅標題卡
  const bannerGrad = ctx.createLinearGradient(40, 24, 1360, 104);
  bannerGrad.addColorStop(0, '#312e81');
  bannerGrad.addColorStop(0.5, '#6d28d9');
  bannerGrad.addColorStop(1, '#0284c7');
  ctx.fillStyle = bannerGrad;
  ctx.beginPath();
  ctx.roundRect(40, 22, 1320, 82, 14);
  ctx.fill();

  if (emblemImg) {
    ctx.drawImage(emblemImg, 62, 30, 66, 66);
  }
  if (logoImg) {
    ctx.drawImage(logoImg, 1270, 28, 68, 68);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('國立楊梅高級中等學校｜AIGC 視覺設計九週課程學習地圖 & 作品展示欄', 700, 74);

  // 九週小海報卡片 (3列或9格)
  ctx.textAlign = 'left';
  const cardColors = ['#eff6ff', '#f5f3ff', '#ecfeff', '#fefce8', '#fdf2f8', '#f0fdf4', '#fff7ed', '#f8fafc', '#eef2ff'];
  const accentColors = ['#2563eb', '#7c3aed', '#0891b2', '#ca8a04', '#db2777', '#16a34a', '#ea580c', '#4f46e5', '#9333ea'];

  weeksData.forEach((w, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 44 + col * 444;
    const y = 124 + row * 150;
    const cw = 424;
    const ch = 134;

    // 卡片陰影與底色
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x + 4, y + 5, cw, ch);
    ctx.fillStyle = cardColors[idx];
    ctx.fillRect(x, y, cw, ch);

    // 左側色條
    ctx.fillStyle = accentColors[idx];
    ctx.fillRect(x, y, 10, ch);

    // 圖釘裝飾
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(x + cw - 18, y + 18, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = accentColors[idx];
    ctx.font = 'bold 22px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`第 ${w.week} 週｜${w.theme.slice(0, 14)}`, x + 22, y + 32);

    ctx.fillStyle = '#334155';
    ctx.font = '17px "Microsoft JhengHei", sans-serif';
    ctx.fillText(`• ${w.week}-1：${w.u1.slice(0, 20)}…`, x + 22, y + 68);
    ctx.fillText(`• ${w.week}-2：${w.u2.slice(0, 20)}…`, x + 22, y + 98);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 建立人物頭頂膠囊名牌 Sprite
export function createNameBadgeSprite(name, subtitle, accent = '#6366f1') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');

  // 半透明深色膠囊底
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.beginPath();
  ctx.roundRect(16, 14, 480, 104, 52);
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = accent;
  ctx.stroke();

  // 左側圓點
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(62, 66, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Microsoft JhengHei", sans-serif';
  ctx.fillText(name, 96, 58);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '22px "Microsoft JhengHei", sans-serif';
  ctx.fillText(subtitle, 96, 94);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.06, 0.3, 1);
  sprite.renderOrder = 10;
  return sprite;
}

// 建立學生平板 / 筆電螢幕畫面貼圖
export function createStudentScreenTexture(title, color1 = '#38bdf8', color2 = '#a855f7') {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 200;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 320, 200);

  const grad = ctx.createLinearGradient(20, 20, 300, 180);
  grad.addColorStop(0, color1);
  grad.addColorStop(1, color2);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(16, 36, 150, 144, 10);
  ctx.fill();

  // 模擬設計草圖幾何圖案
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.beginPath();
  ctx.arc(91, 95, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(76, 108);
  ctx.lineTo(91, 74);
  ctx.lineTo(106, 108);
  ctx.closePath();
  ctx.fill();

  // 右側屬性欄
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(180, 36, 124, 144);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px "Microsoft JhengHei", sans-serif';
  ctx.fillText(title, 18, 25);

  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(192, 52, 96, 12);
  ctx.fillRect(192, 74, 78, 12);
  ctx.fillStyle = color1;
  ctx.fillRect(192, 106, 28, 28);
  ctx.fillStyle = color2;
  ctx.fillRect(228, 106, 28, 28);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(264, 106, 28, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
