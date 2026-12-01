// 國立楊梅高中【AIGC 視覺設計課程】3D 互動智慧教室主應用程式控制器
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { COURSE_INFO, WEEKS_DATA, UNITS_DATA } from './data/curriculum.js';
import { soundManager } from './audio/soundManager.js';
import { ClassroomScene } from './scene/classroom.js';

// 預設鏡頭視角設定表（皆在教室內部合理高度，避免穿牆遮擋）
const CAMERA_PRESETS = {
  panorama: {
    pos: new THREE.Vector3(0.0, 2.55, 5.55),
    target: new THREE.Vector3(0.0, 1.55, -3.6),
    label: '教室全景視角'
  },
  smartboard: {
    pos: new THREE.Vector3(0.0, 1.98, -2.55),
    target: new THREE.Vector3(0.0, 1.96, -6.34),
    label: '86 吋智慧大觸屏特寫'
  },
  podium: {
    pos: new THREE.Vector3(0.55, 1.75, -3.15),
    target: new THREE.Vector3(2.05, 1.32, -5.15),
    label: '電子講桌與林老師視角'
  },
  student: {
    pos: new THREE.Vector3(-1.1, 1.32, 1.38),
    target: new THREE.Vector3(0.0, 1.86, -6.2),
    label: '高中生座位聽講視角'
  },
  backwall: {
    pos: new THREE.Vector3(0.2, 1.95, 1.85),
    target: new THREE.Vector3(0.4, 1.85, 6.2),
    label: '後方九週課表佈告欄與 3D 展示台'
  }
};

class AIGCClassroomApp {
  constructor() {
    this.currentUnitIndex = 0;
    this.currentSlideIndex = 0; // 0 ~ 9
    this.activeTab = 'slides';
    this.modalMode = null;

    // 學習紀錄儲存於 localStorage
    this.visitedUnits = new Set(JSON.parse(localStorage.getItem('ymhs_aigc_visited') || '["1-1"]'));
    this.answeredQuizzes = JSON.parse(localStorage.getItem('ymhs_aigc_quiz_done') || '{}');
    this.notesData = JSON.parse(localStorage.getItem('ymhs_aigc_notes') || '{}');

    // Three.js 核心物件
    this.container = document.getElementById('canvas-container');
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.classroom = null;
    this.clock = new THREE.Clock();

    // 鏡頭平滑緩動狀態
    this.camTween = null;

    // Raycaster 3D 互動偵測
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0, time: 0 };
    this.hoveredObject = null;

    // PWA 安裝提示事件
    this.deferredInstallPrompt = null;
    this.toastTimer = null;
  }

  get currentUnit() {
    return UNITS_DATA[this.currentUnitIndex];
  }

  get currentSlide() {
    return this.currentUnit.slides[this.currentSlideIndex];
  }

  async init() {
    this.setLoadingProgress(25, '正在初始化 WebGL 3D 渲染引擎與鏡頭控制…');
    this.initThree();

    this.setLoadingProgress(55, '正在組裝高中教室課桌椅、大觸屏、電子講桌與師生角色…');
    this.classroom = new ClassroomScene(this.scene, {
      weeksData: WEEKS_DATA,
      unitsData: UNITS_DATA,
      courseInfo: COURSE_INFO
    });
    await this.classroom.build();

    this.setLoadingProgress(82, '正在載入 18 單元課程簡報、影片與隨堂測驗題庫…');
    this.initUI();
    this.initPointerEvents();
    this.initPWA();

    // 初始載入單元 1-1 第 1 張投影片
    await this.selectUnit(0, false);

    // 手機螢幕預設收合面板以呈現完整 3D 教室，使用者可隨時點開
    if (window.innerWidth <= 768) {
      document.body.classList.add('panel-collapsed');
    }

    this.setLoadingProgress(100, '教室建置完成！準備開始上課！');
    const enterBtn = document.getElementById('enter-classroom-btn');
    enterBtn.hidden = false;
    enterBtn.addEventListener('click', async () => {
      await soundManager.init();
      soundManager.playSchoolBell();
      const overlay = document.getElementById('loading-overlay');
      overlay.classList.add('fade-out');
      setTimeout(() => {
        overlay.hidden = true;
      }, 480);
      this.showToast('🔔 上課鐘響！歡迎來到梅高 AIGC 視覺設計 3D 智慧教室');
    });

    this.animate();
  }

  setLoadingProgress(percent, text) {
    const bar = document.getElementById('loading-bar-fill');
    const status = document.getElementById('loading-status');
    if (bar) bar.style.width = `${percent}%`;
    if (status && text) status.textContent = text;
  }

  initThree() {
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / window.innerHeight,
      0.12,
      100
    );
    this.camera.position.copy(CAMERA_PRESETS.panorama.pos);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.container.appendChild(this.renderer.domElement);

    // OrbitControls：支援桌面滑鼠拖曳旋轉、滾輪縮放、右鍵平移；手機單指旋轉、雙指縮放與平移
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.panorama.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.9;
    this.controls.panSpeed = 0.75;
    this.controls.minDistance = 0.9;
    this.controls.maxDistance = 12.5;
    this.controls.maxPolarAngle = Math.PI * 0.495; // 避免鏡頭鑽入地板下方
    this.controls.minPolarAngle = 0.15;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN
    };

    // 當使用者手動轉動鏡頭時，中斷自動運鏡緩動
    this.controls.addEventListener('start', () => {
      this.camTween = null;
    });

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  // 平滑鏡頭切換動畫
  flyToCameraPreset(presetKey) {
    const preset = CAMERA_PRESETS[presetKey];
    if (!preset) return;

    document.querySelectorAll('.dock-chip[data-cam]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.cam === presetKey);
    });

    this.camTween = {
      startPos: this.camera.position.clone(),
      startTarget: this.controls.target.clone(),
      endPos: preset.pos.clone(),
      endTarget: preset.target.clone(),
      elapsed: 0,
      duration: 0.85
    };
  }

  flyToPoint(posVec, targetVec) {
    document.querySelectorAll('.dock-chip[data-cam]').forEach((btn) => btn.classList.remove('active'));
    this.camTween = {
      startPos: this.camera.position.clone(),
      startTarget: this.controls.target.clone(),
      endPos: posVec.clone(),
      endTarget: targetVec.clone(),
      elapsed: 0,
      duration: 0.8
    };
  }

  // ==================== UI 綁定與課程單元同步 ====================
  initUI() {
    // 1. 建立 18 單元下拉選單（依 9 週分組）
    const unitSelect = document.getElementById('unit-select');
    WEEKS_DATA.forEach((w) => {
      const optGroup = document.createElement('optgroup');
      optGroup.label = `第 ${w.week} 週｜${w.theme}`;
      UNITS_DATA.filter((u) => u.week === w.week).forEach((u) => {
        const idx = UNITS_DATA.indexOf(u);
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.textContent = `單元 ${u.id}：${u.title}`;
        optGroup.appendChild(opt);
      });
      unitSelect.appendChild(optGroup);
    });

    unitSelect.addEventListener('change', (e) => {
      soundManager.playClick();
      this.selectUnit(Number(e.target.value), true);
    });

    // 2. 建立 1~10 頁快速圓點按鈕
    const dotsWrap = document.getElementById('slide-dots');
    for (let i = 0; i < 10; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dot-btn';
      btn.textContent = String(i + 1);
      btn.addEventListener('click', () => {
        soundManager.playSlideChange(i >= this.currentSlideIndex ? 1 : -1);
        this.goToSlide(i);
      });
      dotsWrap.appendChild(btn);
    }

    // 3. 上下頁與投影片放大檢視
    document.getElementById('btn-prev-slide').addEventListener('click', () => {
      soundManager.playSlideChange(-1);
      this.prevSlide();
    });
    document.getElementById('btn-next-slide').addEventListener('click', () => {
      soundManager.playSlideChange(1);
      this.nextSlide();
    });
    document.getElementById('btn-zoom-slide').addEventListener('click', () => {
      soundManager.playClick();
      this.openSlideModal();
    });
    document.getElementById('panel-slide-img').addEventListener('click', () => {
      soundManager.playClick();
      this.openSlideModal();
    });

    // 4. 教材與課程表 PDF 開啟按鈕
    document.getElementById('btn-open-syllabus').addEventListener('click', () => {
      soundManager.playSwish();
      this.openPdfModal('📅 國立楊梅高中《AIGC 視覺設計課程》九週課程表', COURSE_INFO.syllabusPdf);
    });
    document.getElementById('btn-open-textbook').addEventListener('click', () => {
      soundManager.playSwish();
      const page = this.currentSlide.page || this.currentUnit.startPage;
      this.openPdfModal(
        `📖 《AIGC與視覺設計教材》單元 ${this.currentUnit.id}（第 ${page} 頁）`,
        `${COURSE_INFO.textbookPdf}#page=${page}`
      );
    });
    document.getElementById('btn-jump-pdf-page').addEventListener('click', () => {
      soundManager.playSwish();
      const page = this.currentSlide.page;
      this.openPdfModal(
        `📖 《AIGC與視覺設計教材》小節 ${this.currentSlide.subId}（第 ${page} 頁）`,
        `${COURSE_INFO.textbookPdf}#page=${page}`
      );
    });

    // 5. 分頁切換
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playClick();
        this.switchTab(btn.dataset.tab);
      });
    });

    // 6. 教學影片播放器與 3D 大觸屏即時連動
    const videoEl = document.getElementById('unit-video-player');
    videoEl.addEventListener('play', () => {
      soundManager.setVideoPlaying(true);
      this.classroom.attachVideoToBoard(videoEl);
      this.showToast(`🎬 大觸屏正在同步播放單元 ${this.currentUnit.id} 教學影片`);
    });
    videoEl.addEventListener('pause', () => {
      soundManager.setVideoPlaying(false);
    });
    videoEl.addEventListener('ended', () => {
      soundManager.setVideoPlaying(false);
    });

    document.getElementById('btn-cinema-mode').addEventListener('click', () => {
      soundManager.playSwitch(true);
      this.classroom.toggleCurtains(true);
      this.classroom.cycleLightingMode('presentation');
      this.syncEnvButtonsUI();
      this.flyToCameraPreset('smartboard');
      videoEl.play().catch(() => {});
      this.showToast('✨ 已開啟教室投影情境：拉上窗簾＋調暗前燈＋聚焦大觸屏！');
    });

    document.getElementById('btn-back-to-slides-board').addEventListener('click', () => {
      soundManager.playClick();
      videoEl.pause();
      this.classroom.showSlideOnBoard(this.currentUnit, this.currentSlide);
      this.showToast('🖼️ 86 吋大觸屏已切回單元簡報投影片模式');
    });

    // 7. 複製 AI 提示詞與個人筆記儲存／匯出
    document.getElementById('btn-copy-prompt').addEventListener('click', async () => {
      soundManager.playClick();
      const text = document.getElementById('prompt-editor').value;
      try {
        await navigator.clipboard.writeText(text);
        this.showToast('✅ 已複製本單元 AI 提示詞範本！可直接貼至 AI 工具實作');
      } catch (_) {
        document.getElementById('prompt-editor').select();
        document.execCommand('copy');
        this.showToast('✅ 已複製 AI 提示詞範本！');
      }
    });

    const notesArea = document.getElementById('student-notes');
    notesArea.addEventListener('input', () => {
      this.notesData[this.currentUnit.id] = notesArea.value;
      localStorage.setItem('ymhs_aigc_notes', JSON.stringify(this.notesData));
    });

    document.getElementById('btn-export-notes').addEventListener('click', () => {
      soundManager.playClick();
      this.exportNotesMarkdown();
    });

    // 8. 九週課程快速導覽手風琴清單
    this.renderWeeksAccordion();

    // 9. 頂部與底部控制列事件
    document.getElementById('brand-home-trigger').addEventListener('click', () => {
      soundManager.playClick();
      this.flyToCameraPreset('panorama');
    });

    document.querySelectorAll('.dock-chip[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        soundManager.playClick();
        this.flyToCameraPreset(btn.dataset.cam);
      });
    });

    document.getElementById('btn-toggle-panel').addEventListener('click', () => {
      soundManager.playClick();
      document.body.classList.toggle('panel-collapsed');
    });
    document.getElementById('panel-mobile-handle').addEventListener('click', () => {
      soundManager.playClick();
      document.body.classList.toggle('panel-collapsed');
    });

    document.getElementById('btn-toggle-audio').addEventListener('click', (e) => {
      const muted = soundManager.toggleMute();
      e.currentTarget.textContent = muted ? '🔇' : '🔊';
      this.showToast(muted ? '🔇 已將教室音效設為靜音' : '🔊 已開啟教室互動音效');
    });

    document.getElementById('btn-open-help').addEventListener('click', () => {
      soundManager.playClick();
      this.openHelpModal();
    });

    // 10. 底部教室設備運轉互動按鈕
    document.getElementById('env-bell').addEventListener('click', () => {
      soundManager.playSchoolBell();
      this.showToast('🔔 噹～噹～噹～噹～（台灣高中經典西敏寺鐘聲）');
    });

    document.getElementById('env-light').addEventListener('click', () => {
      soundManager.playSwitch(true);
      this.classroom.cycleLightingMode();
      this.syncEnvButtonsUI();
    });

    document.getElementById('env-fan').addEventListener('click', () => {
      soundManager.playSwitch(true);
      const lvl = this.classroom.cycleFanSpeed();
      soundManager.setEnvironmentState({ fanLevel: lvl });
      this.syncEnvButtonsUI();
    });

    document.getElementById('env-ac').addEventListener('click', () => {
      const on = this.classroom.toggleAC();
      soundManager.playSwitch(on);
      soundManager.setEnvironmentState({ acOn: on });
      this.syncEnvButtonsUI();
    });

    document.getElementById('env-curtain').addEventListener('click', () => {
      soundManager.playSwish();
      this.classroom.toggleCurtains();
      this.syncEnvButtonsUI();
    });

    document.getElementById('env-door').addEventListener('click', () => {
      const open0 = this.classroom.toggleDoor(0);
      this.classroom.toggleDoor(1);
      soundManager.playSwitch(open0);
      this.syncEnvButtonsUI();
    });

    // 11. 對話框與 Modal 關閉事件、鍵盤左右換頁支援
    document.getElementById('dialog-close').addEventListener('click', () => {
      document.getElementById('character-dialog').hidden = true;
    });
    document.getElementById('modal-close-btn').addEventListener('click', () => this.closeModal());
    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') this.closeModal();
    });

    window.addEventListener('keydown', (e) => {
      if (['TEXTAREA', 'INPUT', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'Escape') {
        this.closeModal();
        document.getElementById('character-dialog').hidden = true;
      } else if (e.key === 'ArrowRight') {
        soundManager.playSlideChange(1);
        this.nextSlide();
      } else if (e.key === 'ArrowLeft') {
        soundManager.playSlideChange(-1);
        this.prevSlide();
      }
    });
  }

  syncEnvButtonsUI() {
    const lightLabels = { normal: '明亮', presentation: '投影微光', sunset: '黃昏夕陽' };
    const fanLabels = ['關閉', '微風', '強風'];

    const lightBtn = document.getElementById('env-light');
    lightBtn.textContent = `💡 照明：${lightLabels[this.classroom.lightingMode]}`;
    lightBtn.classList.toggle('active', this.classroom.lightingMode !== 'normal');

    const fanBtn = document.getElementById('env-fan');
    fanBtn.textContent = `🌀 吊扇：${fanLabels[this.classroom.fanLevel]}`;
    fanBtn.classList.toggle('active', this.classroom.fanLevel > 0);

    const acBtn = document.getElementById('env-ac');
    acBtn.textContent = this.classroom.acOn ? '❄️ 冷氣：25°C' : '❄️ 冷氣：關';
    acBtn.classList.toggle('active', this.classroom.acOn);

    const curBtn = document.getElementById('env-curtain');
    curBtn.textContent = this.classroom.curtainsClosed ? '🪟 窗簾：拉上' : '🪟 窗簾：開';
    curBtn.classList.toggle('active', this.classroom.curtainsClosed);

    const doorOpen = this.classroom.doors[0]?.isOpen;
    const doorBtn = document.getElementById('env-door');
    doorBtn.textContent = doorOpen ? '🚪 教室門：開' : '🚪 教室門：關';
    doorBtn.classList.toggle('active', Boolean(doorOpen));
  }

  switchTab(tabId) {
    this.activeTab = tabId;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const isAct = btn.dataset.tab === tabId;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
    });
    ['slides', 'video', 'practice', 'syllabus'].forEach((id) => {
      const pane = document.getElementById(`tab-${id}`);
      const active = id === tabId;
      pane.hidden = !active;
      pane.classList.toggle('active', active);
    });
    if (document.body.classList.contains('panel-collapsed')) {
      document.body.classList.remove('panel-collapsed');
    }
  }

  async selectUnit(unitIndex, announce = true) {
    // 若先前正在播放影片則先暫停
    const videoEl = document.getElementById('unit-video-player');
    if (videoEl && !videoEl.paused) {
      videoEl.pause();
    }

    this.currentUnitIndex = unitIndex;
    this.currentSlideIndex = 0;
    const unit = this.currentUnit;

    // 紀錄探索進度
    this.visitedUnits.add(unit.id);
    localStorage.setItem('ymhs_aigc_visited', JSON.stringify([...this.visitedUnits]));
    document.getElementById('progress-badge').textContent = `進度 ${this.visitedUnits.size}/${UNITS_DATA.length}`;

    // 更新頂部下拉與面板標題
    document.getElementById('unit-select').value = String(unitIndex);
    document.getElementById('panel-week-badge').textContent = `第 ${unit.week} 週｜${unit.weekTheme}`;
    document.getElementById('panel-unit-code').textContent = `單元 ${unit.id}`;
    document.getElementById('panel-unit-title').textContent = unit.title;
    document.getElementById('panel-unit-focus').textContent = unit.syllabusFocus;

    // 更新影片路徑（使用 encodeURI 確保支援路徑字元）
    videoEl.src = encodeURI(unit.videoPath);
    videoEl.load();

    // 更新 AI 提示詞練習區、隨堂測驗與個人筆記
    document.getElementById('prompt-editor').value = unit.promptTemplate;
    document.getElementById('student-notes').value = this.notesData[unit.id] || '';
    this.renderUnitQuiz();
    this.highlightCurrentWeekUnit();

    await this.goToSlide(0);

    if (announce) {
      this.showToast(`📘 已切換至【單元 ${unit.id}】${unit.title}`);
    }
  }

  async goToSlide(slideIdx) {
    const total = this.currentUnit.slides.length;
    this.currentSlideIndex = ((slideIdx % total) + total) % total;
    const slide = this.currentSlide;

    // 更新右側教學面板簡報預覽與教材對應重點
    document.getElementById('panel-slide-img').src = encodeURI(slide.image);
    document.getElementById('slide-counter').textContent = `${String(slide.index).padStart(2, '0')} / ${total}`;

    document.querySelectorAll('#slide-dots .dot-btn').forEach((btn, i) => {
      btn.classList.toggle('active', i === this.currentSlideIndex);
    });

    document.getElementById('sub-id-badge').textContent = `小節 ${slide.subId}`;
    document.getElementById('btn-jump-pdf-page').textContent = `📖 閱讀教材 P.${slide.page}`;
    document.getElementById('sub-title').textContent = slide.title;

    const qEl = document.getElementById('sub-question');
    if (slide.question) {
      qEl.hidden = false;
      qEl.textContent = `❓ 核心探索：${slide.question}`;
    } else {
      qEl.hidden = true;
    }

    document.getElementById('sub-summary').textContent = slide.summary || '';
    const stepsUl = document.getElementById('sub-steps');
    stepsUl.innerHTML = '';
    (slide.steps || []).forEach((s) => {
      const li = document.createElement('li');
      li.textContent = s;
      stepsUl.appendChild(li);
    });

    // 若簡報全螢幕燈箱開啟中，同步換頁
    if (this.modalMode === 'slide') {
      const fullImg = document.getElementById('modal-full-slide-img');
      const fullTitle = document.getElementById('modal-title');
      if (fullImg) fullImg.src = encodeURI(slide.image);
      if (fullTitle) fullTitle.textContent = `📊 單元 ${this.currentUnit.id}（${slide.index}/10）｜${slide.title}`;
    }

    // 同步繪製至 3D 教室 86 吋大觸屏與電子講桌副螢幕
    await this.classroom.showSlideOnBoard(this.currentUnit, slide);
  }

  prevSlide() {
    this.goToSlide(this.currentSlideIndex - 1);
  }

  nextSlide() {
    this.goToSlide(this.currentSlideIndex + 1);
  }

  // ==================== 隨堂測驗與九週課表渲染 ====================
  updateTotalScoreBadge() {
    const totalCorrect = Object.values(this.answeredQuizzes).filter(Boolean).length;
    document.getElementById('quiz-score-badge').textContent = `累積答對：${totalCorrect} / 36 題`;
  }

  renderUnitQuiz() {
    const container = document.getElementById('quiz-container');
    container.innerHTML = '';
    const unit = this.currentUnit;
    this.updateTotalScoreBadge();

    unit.quiz.forEach((qItem, qIdx) => {
      const qKey = `${unit.id}_${qIdx}`;
      const wrap = document.createElement('div');
      wrap.className = 'quiz-item';

      const qTitle = document.createElement('div');
      qTitle.className = 'quiz-q';
      qTitle.textContent = `Q${qIdx + 1}. ${qItem.q}`;
      wrap.appendChild(qTitle);

      const optsDiv = document.createElement('div');
      optsDiv.className = 'quiz-opts';

      const expDiv = document.createElement('div');
      expDiv.className = 'quiz-exp';
      expDiv.hidden = true;
      expDiv.textContent = `💡 解析：${qItem.exp}`;

      qItem.opts.forEach((optText, optIdx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'quiz-opt-btn';
        btn.textContent = `${['A', 'B', 'C', 'D'][optIdx]}. ${optText}`;

        if (this.answeredQuizzes[qKey] === true && optIdx === qItem.ans) {
          btn.classList.add('correct');
          expDiv.hidden = false;
        }

        btn.addEventListener('click', () => {
          const isCorrect = optIdx === qItem.ans;
          soundManager.playQuizResult(isCorrect);
          optsDiv.querySelectorAll('.quiz-opt-btn').forEach((b, idx) => {
            b.classList.remove('wrong');
            if (idx === qItem.ans) b.classList.add('correct');
          });
          if (!isCorrect) {
            btn.classList.add('wrong');
          } else {
            this.answeredQuizzes[qKey] = true;
            localStorage.setItem('ymhs_aigc_quiz_done', JSON.stringify(this.answeredQuizzes));
            this.updateTotalScoreBadge();
          }
          expDiv.hidden = false;
        });

        optsDiv.appendChild(btn);
      });

      wrap.appendChild(optsDiv);
      wrap.appendChild(expDiv);
      container.appendChild(wrap);
    });
  }

  renderWeeksAccordion() {
    const wrap = document.getElementById('weeks-accordion');
    wrap.innerHTML = '';

    WEEKS_DATA.forEach((w) => {
      const card = document.createElement('div');
      card.className = 'week-card';

      const head = document.createElement('div');
      head.className = 'week-card-head';
      head.textContent = `第 ${w.week} 週｜${w.theme}`;
      card.appendChild(head);

      const btns = document.createElement('div');
      btns.className = 'week-unit-btns';

      UNITS_DATA.filter((u) => u.week === w.week).forEach((u) => {
        const uIdx = UNITS_DATA.indexOf(u);
        const jb = document.createElement('button');
        jb.type = 'button';
        jb.className = 'week-unit-jump';
        jb.dataset.unitId = u.id;
        jb.textContent = `${u.id} ${u.title}（P.${u.startPage}）`;
        jb.addEventListener('click', () => {
          soundManager.playClick();
          this.selectUnit(uIdx, true);
          this.switchTab('slides');
        });
        btns.appendChild(jb);
      });

      card.appendChild(btns);
      wrap.appendChild(card);
    });
  }

  highlightCurrentWeekUnit() {
    document.querySelectorAll('.week-unit-jump').forEach((btn) => {
      btn.classList.toggle('current', btn.dataset.unitId === this.currentUnit.id);
    });
  }

  exportNotesMarkdown() {
    let md = `# 國立楊梅高級中等學校｜AIGC 視覺設計課程學習歷程筆記\n\n`;
    md += `> 匯出時間：${new Date().toLocaleString('zh-TW')}\n\n`;

    let count = 0;
    UNITS_DATA.forEach((u) => {
      const note = (this.notesData[u.id] || '').trim();
      if (note) {
        count++;
        md += `## 單元 ${u.id}：${u.title}\n`;
        md += `${note}\n\n---\n\n`;
      }
    });

    if (count === 0) {
      const cur = this.currentUnit;
      md += `## 單元 ${cur.id}：${cur.title}\n`;
      md += `- 本節核心重點：${cur.syllabusFocus}\n`;
      md += `- 推薦練習 Prompt：${cur.promptTemplate}\n`;
    }

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AIGC視覺設計_學習歷程筆記_${this.currentUnit.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
    this.showToast('💾 已匯出 Markdown 學習歷程筆記檔！');
  }

  // ==================== 3D Raycaster 懸停提示與物件點擊互動 ====================
  initPointerEvents() {
    const dom = this.renderer.domElement;
    const tooltip = document.getElementById('hover-tooltip');
    const tipTitle = document.getElementById('tooltip-title');
    const tipHint = document.getElementById('tooltip-hint');

    dom.addEventListener('pointerdown', (e) => {
      this.pointerDownPos = { x: e.clientX, y: e.clientY, time: performance.now() };
    });

    dom.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      this.updateRaycaster(e.clientX, e.clientY);
      const hit = this.pickInteractiveObject();
      if (hit) {
        this.hoveredObject = hit;
        dom.style.cursor = 'pointer';
        tipTitle.textContent = hit.userData.label || '可互動物件';
        tipHint.textContent = hit.userData.hint || '點擊進行互動';
        tooltip.style.left = `${Math.min(e.clientX, window.innerWidth - 270)}px`;
        tooltip.style.top = `${Math.min(e.clientY, window.innerHeight - 80)}px`;
        tooltip.hidden = false;
      } else {
        this.hoveredObject = null;
        dom.style.cursor = 'grab';
        tooltip.hidden = true;
      }
    });

    dom.addEventListener('pointerleave', () => {
      tooltip.hidden = true;
    });

    dom.addEventListener('pointerup', (e) => {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      const dt = performance.now() - this.pointerDownPos.time;
      // 僅在非拖曳旋轉鏡頭時觸發 3D 物件點擊
      if (Math.hypot(dx, dy) < 7 && dt < 450) {
        this.updateRaycaster(e.clientX, e.clientY);
        const hit = this.pickInteractiveObject();
        if (hit) {
          this.handle3DObjectClick(hit);
        }
      }
    });
  }

  updateRaycaster(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
  }

  pickInteractiveObject() {
    const intersects = this.raycaster.intersectObjects(this.classroom.interactiveObjects, true);
    if (!intersects.length) return null;
    for (const hit of intersects) {
      const root = hit.object.userData?.interactiveRoot || hit.object;
      if (root && root.userData?.type) {
        return root;
      }
    }
    return null;
  }

  handle3DObjectClick(obj) {
    const data = obj.userData;
    switch (data.type) {
      case 'smartboard_screen': {
        soundManager.playClick();
        this.flyToCameraPreset('smartboard');
        this.showToast('🖥️ 已聚焦 86 吋智慧大觸屏！可點選底部按鈕切換簡報或播放單元影片');
        break;
      }
      case 'board_button': {
        if (data.boardAction === 'prev_slide') {
          soundManager.playSlideChange(-1);
          this.prevSlide();
        } else if (data.boardAction === 'next_slide') {
          soundManager.playSlideChange(1);
          this.nextSlide();
        } else if (data.boardAction === 'toggle_video') {
          soundManager.playClick();
          const videoEl = document.getElementById('unit-video-player');
          if (this.classroom.isVideoMode && !videoEl.paused) {
            videoEl.pause();
            this.classroom.showSlideOnBoard(this.currentUnit, this.currentSlide);
            this.showToast('🖼️ 大觸屏已切回投影片模式');
          } else {
            this.switchTab('video');
            videoEl.play().catch(() => {});
          }
        }
        break;
      }
      case 'podium': {
        const opened = this.classroom.togglePodiumDrawer();
        soundManager.playSwitch(opened);
        this.flyToCameraPreset('podium');
        document.body.classList.remove('panel-collapsed');
        this.showToast(opened ? '🎙️ 已滑出電子講桌鍵盤抽屜並開啟單元控台' : '🎙️ 已收合電子講桌鍵盤抽屜');
        break;
      }
      case 'textbook': {
        soundManager.playSwish();
        const page = this.currentSlide.page || this.currentUnit.startPage;
        this.openPdfModal(
          `📖 《AIGC與視覺設計教材》單元 ${this.currentUnit.id}（第 ${page} 頁）`,
          `${COURSE_INFO.textbookPdf}#page=${page}`
        );
        break;
      }
      case 'syllabus_plaque': {
        soundManager.playSwish();
        this.openPdfModal('📅 國立楊梅高中《AIGC 視覺設計課程》九週課程表', COURSE_INFO.syllabusPdf);
        break;
      }
      case 'bulletin': {
        soundManager.playClick();
        this.flyToCameraPreset('backwall');
        this.switchTab('syllabus');
        this.showToast('📌 後方佈告欄：展示九週課程學習地圖與同學們的 AIGC 創作！');
        break;
      }
      case 'clock': {
        soundManager.playSchoolBell();
        this.showToast('🔔 教室掛鐘敲響上下課鐘聲！（指針即時同步目前系統時間）');
        break;
      }
      case 'fan': {
        soundManager.playSwitch(true);
        const lvl = this.classroom.cycleFanSpeed();
        soundManager.setEnvironmentState({ fanLevel: lvl });
        this.syncEnvButtonsUI();
        const names = ['已關閉吊扇', '吊扇切換為微風運轉', '吊扇切換為強風運轉'];
        this.showToast(`🌀 ${names[lvl]}`);
        break;
      }
      case 'ac': {
        const on = this.classroom.toggleAC();
        soundManager.playSwitch(on);
        soundManager.setEnvironmentState({ acOn: on });
        this.syncEnvButtonsUI();
        this.showToast(on ? '❄️ 冷氣已開啟（25°C 舒適恆溫，導風葉片擺動中）' : '❄️ 冷氣已關閉');
        break;
      }
      case 'curtain': {
        soundManager.playSwish();
        const closed = this.classroom.toggleCurtains();
        this.syncEnvButtonsUI();
        this.showToast(closed ? '🪟 已拉上遮光窗簾，適合觀看大觸屏簡報與影片' : '🪟 已拉開窗簾，引入校園自然採光');
        break;
      }
      case 'window': {
        const open = this.classroom.toggleWindows();
        soundManager.playSwitch(open);
        this.showToast(open ? '🍃 已推開教室鋁窗，讓校園微風流通' : '🪟 已關上教室鋁窗');
        break;
      }
      case 'door': {
        const isOpen = this.classroom.toggleDoor(data.doorIndex);
        soundManager.playSwitch(isOpen);
        this.syncEnvButtonsUI();
        this.showToast(isOpen ? `🚪 已打開${data.label}` : `🚪 已關上${data.label}`);
        break;
      }
      case 'light_switch': {
        soundManager.playSwitch(true);
        const mode = this.classroom.cycleLightingMode();
        this.syncEnvButtonsUI();
        const mapText = {
          normal: '💡 已切換為「明亮上課照明模式」',
          presentation: '🎬 已切換為「簡報投影微光模式」（前排燈光調暗）',
          sunset: '🌇 已切換為「黃昏放學夕陽模式」'
        };
        this.showToast(mapText[mode]);
        break;
      }
      case 'eraser': {
        soundManager.playSwish();
        this.classroom.wipeEraser();
        this.showToast('🧽 板擦滑動擦拭黑板粉筆灰！');
        break;
      }
      case 'chair': {
        const pulled = this.classroom.toggleChair(data.chairIndex);
        soundManager.playSwitch(pulled);
        this.showToast(pulled ? '🪑 已拉開學生課椅！點擊「學生視角」可體驗座位聽課角度' : '🪑 已將課椅整齊推回桌下');
        break;
      }
      case 'student_device': {
        soundManager.playClick();
        this.switchTab('practice');
        this.showToast('💻 已開啟本單元 AI 提示詞（Prompt）實戰練習面板！');
        break;
      }
      case 'holo_showcase': {
        soundManager.playQuizResult(true);
        const themeName = this.classroom.cycleHoloTheme();
        this.showToast(`🎨 3D 展示台已切換品牌配色方案：${themeName}`);
        break;
      }
      case 'character': {
        this.openCharacterInteraction(obj);
        break;
      }
      default:
        break;
    }
  }

  // ==================== 師生角色互動對話系統 ====================
  openCharacterInteraction(charObj) {
    if (charObj.userData.triggerInteract) {
      charObj.userData.triggerInteract();
    }

    const cid = charObj.userData.characterId;
    const unit = this.currentUnit;
    const slide = this.currentSlide;

    // 柔和運鏡拉近看向該角色但保留舒適距離
    const worldPos = new THREE.Vector3();
    charObj.getWorldPosition(worldPos);
    const camOffset = cid === 'teacher_lin' ? new THREE.Vector3(-0.9, 1.55, 2.25) : new THREE.Vector3(0.85, 1.52, -1.85);
    this.flyToPoint(worldPos.clone().add(camOffset), worldPos.clone().add(new THREE.Vector3(0, 1.05, 0)));

    const dialog = document.getElementById('character-dialog');
    const avatarEl = document.getElementById('dialog-avatar');
    const nameEl = document.getElementById('dialog-name');
    const roleEl = document.getElementById('dialog-role');
    const msgEl = document.getElementById('dialog-message');
    const extraEl = document.getElementById('dialog-extra');
    const actionsEl = document.getElementById('dialog-actions');

    actionsEl.innerHTML = '';
    extraEl.hidden = true;

    const addBtn = (label, onClick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mini-action-btn';
      b.textContent = label;
      b.addEventListener('click', () => {
        soundManager.playClick();
        onClick();
      });
      actionsEl.appendChild(b);
    };

    if (cid === 'teacher_lin') {
      soundManager.playCharacterGreeting('teacher');
      avatarEl.textContent = '👩‍🏫';
      nameEl.textContent = '林老師';
      roleEl.textContent = `AIGC 視覺設計授課教師｜單元 ${unit.id}`;
      msgEl.textContent = unit.teacherTip;
      extraEl.hidden = false;
      extraEl.textContent = `📌 目前大觸屏進度：第 ${slide.index} 張《${slide.title}》`;

      addBtn('🖥️ 看大觸屏簡報', () => this.flyToCameraPreset('smartboard'));
      addBtn('🎬 播放單元影片', () => {
        this.switchTab('video');
        document.getElementById('unit-video-player').play().catch(() => {});
      });
      addBtn('📖 翻開教材課本', () => {
        this.openPdfModal(
          `📖 《AIGC與視覺設計教材》單元 ${unit.id}（第 ${slide.page} 頁）`,
          `${COURSE_INFO.textbookPdf}#page=${slide.page}`
        );
      });
    } else if (cid === 'stu_zhe') {
      soundManager.playCharacterGreeting('student');
      avatarEl.textContent = '🧑‍💻';
      nameEl.textContent = '阿哲';
      roleEl.textContent = 'AI 提示詞達人（第 1 排同學）';
      msgEl.textContent = `嗨！我正在電腦上實測【單元 ${unit.id}】的結構化提示詞，只要把「主體、風格、構圖與限制條件」寫清楚，AI 產出的草圖品質會瞬間升級喔！`;
      extraEl.hidden = false;
      extraEl.textContent = `✨ 推薦 Prompt：${unit.promptTemplate}`;

      addBtn('📋 複製這組 Prompt', async () => {
        try {
          await navigator.clipboard.writeText(unit.promptTemplate);
        } catch (_) {}
        this.showToast('✅ 已複製阿哲分享的 AI 提示詞範本！');
      });
      addBtn('🧠 前往練習面板', () => this.switchTab('practice'));
    } else if (cid === 'stu_mei') {
      soundManager.playCharacterGreeting('student');
      avatarEl.textContent = '👩‍🎨';
      nameEl.textContent = '小梅';
      roleEl.textContent = '設計股長（排版與構圖筆記）';
      msgEl.textContent = `我剛整理好小節 ${slide.subId}《${slide.title}》的實作筆記！排版時記得先確定資訊的主次順序，留白夠呼吸，畫面才不會亂糟糟的。`;
      if (slide.steps && slide.steps.length) {
        extraEl.hidden = false;
        extraEl.textContent = `📝 重點步驟：${slide.steps[0]}`;
      }
      addBtn('🔍 放大看目前投影片', () => this.openSlideModal());
      addBtn('📓 打開我的筆記本', () => this.switchTab('syllabus'));
    } else if (cid === 'stu_yun') {
      soundManager.playCharacterGreeting('student');
      avatarEl.textContent = '🙋‍♀️';
      nameEl.textContent = '小芸';
      roleEl.textContent = '好奇發問王（本節核心探索）';
      msgEl.textContent = slide.question
        ? `老師我有問題想跟大家一起討論：「${slide.question}」你也想好答案了嗎？`
        : `學習單元 ${unit.id} 時，我最喜歡比較 AI 初稿跟人工精修後的差別，超有成就感！`;
      addBtn('📖 到教材找答案', () => {
        this.openPdfModal(
          `📖 《AIGC與視覺設計教材》P.${slide.page}`,
          `${COURSE_INFO.textbookPdf}#page=${slide.page}`
        );
      });
      addBtn('▶ 下一張投影片', () => this.nextSlide());
    } else if (cid === 'stu_kai') {
      soundManager.playCharacterGreeting('sleepy');
      avatarEl.textContent = '😳';
      nameEl.textContent = '阿凱';
      roleEl.textContent = '後排同學（瞬間清醒坐正！）';
      msgEl.textContent = '哇啊！我沒睡著！我只是閉上眼睛在腦海裡構思 16:9 簡報的視覺動線啦！對了，提醒大家：AI 生出來的圖千萬別直接交作業，一定要檢查手指細節、修正文字亂碼並誠實標示來源喔！';
      addBtn('🔔 敲鐘提神一下', () => soundManager.playSchoolBell());
      addBtn('🏆 考考我隨堂測驗', () => this.switchTab('practice'));
    } else if (cid === 'stu_qing') {
      soundManager.playCharacterGreeting('student');
      avatarEl.textContent = '🎨';
      nameEl.textContent = '小晴';
      roleEl.textContent = '色彩與品牌組長';
      msgEl.textContent = `我們這組正在研究「60-30-10 配色法則」！你可以點教室右後方的【3D 旋轉展示台】切換三種不同的品牌色票組合看看效果喔！`;
      addBtn('📌 去看後方展示台', () => this.flyToCameraPreset('backwall'));
    } else {
      soundManager.playCharacterGreeting('student');
      avatarEl.textContent = '🧑‍🎓';
      nameEl.textContent = '宇軒';
      roleEl.textContent = '隨堂闖關代表';
      msgEl.textContent = `想測試看看自己對【單元 ${unit.id}：${unit.title}】熟不熟悉嗎？每個單元都有 2 題隨堂觀念題，快來挑戰全對滿分吧！`;
      addBtn('🏆 立即挑戰隨堂測驗', () => this.switchTab('practice'));
    }

    dialog.hidden = false;
  }

  // ==================== 燈箱 Modal（高畫質簡報 / PDF 教材課表 / 操作說明） ====================
  openSlideModal() {
    this.modalMode = 'slide';
    const slide = this.currentSlide;
    const backdrop = document.getElementById('modal-backdrop');
    const titleEl = document.getElementById('modal-title');
    const extLink = document.getElementById('modal-external-link');
    const body = document.getElementById('modal-body');

    titleEl.textContent = `📊 單元 ${this.currentUnit.id}（${slide.index}/10）｜${slide.title}`;
    extLink.href = encodeURI(slide.image);
    extLink.hidden = false;
    extLink.textContent = '↗ 原圖檢視';

    body.innerHTML = `
      <img id="modal-full-slide-img" class="modal-slide-full" src="${encodeURI(slide.image)}" alt="${slide.title}" />
      <div class="modal-slide-nav">
        <button id="modal-prev-btn" class="ctrl-btn" type="button">◀ 上一張投影片</button>
        <button id="modal-next-btn" class="ctrl-btn" type="button">下一張投影片 ▶</button>
      </div>
    `;

    document.getElementById('modal-prev-btn').addEventListener('click', () => {
      soundManager.playSlideChange(-1);
      this.prevSlide();
    });
    document.getElementById('modal-next-btn').addEventListener('click', () => {
      soundManager.playSlideChange(1);
      this.nextSlide();
    });

    backdrop.hidden = false;
  }

  openPdfModal(title, pdfUrlWithHash) {
    this.modalMode = 'pdf';
    const backdrop = document.getElementById('modal-backdrop');
    const titleEl = document.getElementById('modal-title');
    const extLink = document.getElementById('modal-external-link');
    const body = document.getElementById('modal-body');

    const encodedUrl = encodeURI(pdfUrlWithHash);
    titleEl.textContent = title;
    extLink.href = encodedUrl;
    extLink.hidden = false;
    extLink.textContent = '↗ 新分頁完整閱讀／下載 PDF';

    body.innerHTML = `<iframe class="modal-pdf-frame" src="${encodedUrl}" title="${title}"></iframe>`;
    backdrop.hidden = false;
  }

  openHelpModal() {
    this.modalMode = 'help';
    const backdrop = document.getElementById('modal-backdrop');
    const titleEl = document.getElementById('modal-title');
    const extLink = document.getElementById('modal-external-link');
    const body = document.getElementById('modal-body');

    titleEl.textContent = '❓ 3D 智慧教室操作與教學導覽說明';
    extLink.hidden = true;

    body.innerHTML = `
      <div class="help-grid">
        <div class="help-box">
          <h4>🖱️ 桌面電腦鏡頭控制</h4>
          <ul>
            <li><strong>左鍵拖曳：</strong>360° 自由旋轉環視教室</li>
            <li><strong>滑鼠滾輪：</strong>拉近特寫或拉遠觀看全景</li>
            <li><strong>右鍵拖曳：</strong>平移鏡頭觀察細節</li>
            <li><strong>鍵盤 ← / →：</strong>快速切換上／下一張投影片</li>
          </ul>
        </div>
        <div class="help-box">
          <h4>📱 手機與平板觸控操作</h4>
          <ul>
            <li><strong>單指滑動：</strong>平滑旋轉教室視角</li>
            <li><strong>雙指開合：</strong>自由縮放鏡頭遠近</li>
            <li><strong>雙指拖移：</strong>平移視野中心</li>
            <li><strong>🏠 回到全景鈕：</strong>隨時一鍵歸位最佳視角</li>
          </ul>
        </div>
        <div class="help-box">
          <h4>🧑‍🏫 師生與教室物件互動</h4>
          <ul>
            <li>點擊<strong>林老師與 6 位同學</strong>可獲得本單元導學、Prompt 範本與探索問題。</li>
            <li>點擊<strong>86 吋大觸屏、電子講桌、教材課本、掛鐘、吊扇、冷氣、窗簾、門窗、課椅與後方 3D 展示台</strong>皆可真實運轉與互動！</li>
          </ul>
        </div>
      </div>
    `;
    backdrop.hidden = false;
  }

  closeModal() {
    this.modalMode = null;
    const backdrop = document.getElementById('modal-backdrop');
    const body = document.getElementById('modal-body');
    backdrop.hidden = true;
    body.innerHTML = '';
  }

  showToast(message) {
    const toast = document.getElementById('toast-banner');
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 3400);
  }

  // ==================== PWA Service Worker 註冊與安裝流程 ====================
  initPWA() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch((err) => {
          console.warn('Service Worker 註冊提示：', err);
        });
      });
    }

    const installBtn = document.getElementById('btn-install-pwa');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredInstallPrompt = e;
      installBtn.hidden = false;
    });

    installBtn.addEventListener('click', async () => {
      if (!this.deferredInstallPrompt) return;
      soundManager.playClick();
      this.deferredInstallPrompt.prompt();
      await this.deferredInstallPrompt.userChoice;
      this.deferredInstallPrompt = null;
      installBtn.hidden = true;
    });

    window.addEventListener('appinstalled', () => {
      installBtn.hidden = true;
      this.showToast('🎉 已成功安裝「AIGC 視覺設計 3D 教室」應用程式！');
    });
  }

  // ==================== 主渲染迴圈 ====================
  animate() {
    requestAnimationFrame(() => this.animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    // 處理預設視角平滑運鏡動畫
    if (this.camTween) {
      this.camTween.elapsed += dt;
      const rawT = Math.min(1, this.camTween.elapsed / this.camTween.duration);
      // Cubic ease-out
      const ease = 1 - Math.pow(1 - rawT, 3);
      this.camera.position.lerpVectors(this.camTween.startPos, this.camTween.endPos, ease);
      this.controls.target.lerpVectors(this.camTween.startTarget, this.camTween.endTarget, ease);
      if (rawT >= 1) {
        this.camTween = null;
      }
    }

    this.controls.update();
    if (this.classroom) {
      this.classroom.update(dt, elapsed);
    }
    this.renderer.render(this.scene, this.camera);
  }
}

const app = new AIGCClassroomApp();
app.init();
