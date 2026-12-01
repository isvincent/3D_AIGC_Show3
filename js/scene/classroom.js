// Three.js 高中「AIGC 視覺設計專科教室」完整 3D 場景建構模組
// 涵蓋：86吋智慧大觸屏(支援投影片與MP4影片材質)、多功能電子講桌、16套高中課桌椅、師生互動角色、
// 旋轉吊扇、擺葉冷氣、即時走動掛鐘、可開關前後門、推拉窗與窗簾、照明情境系統、佈告欄、3D作品旋轉展示台與走廊校園外景

import * as THREE from 'three';
import {
  createFloorTexture,
  createWoodTexture,
  createChalkboardTexture,
  createClockGraphic,
  createBulletinTexture,
  createStudentScreenTexture
} from './textures.js';
import { createCharacter } from './characters.js';

export class ClassroomScene {
  constructor(scene, { weeksData, unitsData, courseInfo }) {
    this.scene = scene;
    this.weeksData = weeksData;
    this.unitsData = unitsData;
    this.courseInfo = courseInfo;

    this.interactiveObjects = [];
    this.characters = [];
    this.ceilingFans = [];
    this.acUnits = [];
    this.curtains = [];
    this.slidingWindows = [];
    this.doors = [];
    this.chairs = [];
    this.ledPanels = [];
    this.roomLights = [];

    // 設備運轉狀態
    this.fanLevel = 1; // 預設微風運轉，展現生動教室感
    this.acOn = true;
    this.curtainsClosed = false;
    this.windowsOpen = false;
    this.lightingMode = 'normal'; // 'normal' | 'presentation' | 'sunset'
    this.podiumDrawerOpen = false;
    this.eraserOffset = 0;
    this.eraserTarget = 0;

    // 大觸屏與講桌同步畫面 Canvas & Texture
    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.width = 1600;
    this.screenCanvas.height = 900;
    this.screenCtx = this.screenCanvas.getContext('2d');
    this.slideCanvasTexture = new THREE.CanvasTexture(this.screenCanvas);
    this.slideCanvasTexture.colorSpace = THREE.SRGBColorSpace;
    this.slideCanvasTexture.minFilter = THREE.LinearFilter;

    this.videoElement = null;
    this.videoTexture = null;
    this.isVideoMode = false;

    this.imageCache = new Map();
    this.emblemImg = null;
    this.logoImg = null;

    this.clockUpdater = null;
    this.clockTimer = 0;
    this.holoSculpture = null;
    this.holoThemeIndex = 0;
  }

  registerInteractive(obj, meta) {
    obj.userData = { ...obj.userData, ...meta };
    obj.traverse((child) => {
      if (child.isMesh) {
        child.userData.interactiveRoot = obj;
      }
    });
    this.interactiveObjects.push(obj);
    return obj;
  }

  async loadBrandImages() {
    const loadImg = (src) =>
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    const [emblem, logo] = await Promise.all([
      loadImg(this.courseInfo.schoolEmblem),
      loadImg(this.courseInfo.courseLogo)
    ]);
    this.emblemImg = emblem;
    this.logoImg = logo;
  }

  async build() {
    await this.loadBrandImages();

    this.setupSkyAndOutdoor();
    this.setupLights();
    this.buildArchitecture();
    this.buildFrontTeachingZone();
    this.buildDigitalPodium();
    this.buildCeilingAndAC();
    this.buildDesksAndStudents();
    this.buildBackWallAndProps();

    // 繪製初始大觸屏待機/首頁簡報畫面
    this.drawLoadingScreen('正在載入單元簡報…');
  }

  // 1. 校園天空、操場綠地、走廊與欄杆外景
  setupSkyAndOutdoor() {
    this.skyColorNormal = new THREE.Color(0xcce7ff);
    this.skyColorPresentation = new THREE.Color(0x9ec5eb);
    this.skyColorSunset = new THREE.Color(0xfdba74);
    this.scene.background = this.skyColorNormal.clone();
    this.scene.fog = new THREE.Fog(0xcce7ff, 22, 62);

    const outdoorGroup = new THREE.Group();
    this.scene.add(outdoorGroup);

    // 遠處校園草地與運動跑道
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ color: 0x65a34e, roughness: 0.95 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(-22, -1.8, 0);
    outdoorGroup.add(grass);

    // 紅土PU跑道局部視覺
    const track = new THREE.Mesh(
      new THREE.RingGeometry(10, 14.5, 40),
      new THREE.MeshStandardMaterial({ color: 0xc25943, roughness: 0.88 })
    );
    track.rotation.x = -Math.PI / 2;
    track.position.set(-26, -1.76, -2);
    outdoorGroup.add(track);

    // 窗外走廊地板與女兒牆欄杆 (X = -5.6 ~ -8.1)
    const corridorFloor = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.2, 14.2),
      new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.85 })
    );
    corridorFloor.position.set(-6.85, -0.1, 0);
    corridorFloor.receiveShadow = true;
    outdoorGroup.add(corridorFloor);

    const corridorCeiling = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.2, 14.2),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 })
    );
    corridorCeiling.position.set(-6.85, 3.85, 0);
    outdoorGroup.add(corridorCeiling);

    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.05, 14.2),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 })
    );
    parapet.position.set(-8.0, 0.52, 0);
    outdoorGroup.add(parapet);

    const handrail = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.08, 14.2),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5, roughness: 0.4 })
    );
    handrail.position.set(-8.0, 1.08, 0);
    outdoorGroup.add(handrail);

    // 走廊結構柱與校園綠樹
    [-6.2, -2.0, 2.0, 6.2].forEach((pz) => {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 3.9, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.8 })
      );
      col.position.set(-7.95, 1.9, pz);
      outdoorGroup.add(col);
    });

    // 窗外成排台灣欒樹/榕樹意象
    [
      [-13.5, -7],
      [-15.0, -1.5],
      [-13.8, 4.5],
      [-16.5, 9.0]
    ].forEach(([tx, tz], idx) => {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.36, 3.6, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.9 })
      );
      trunk.position.set(tx, 0.0, tz);
      outdoorGroup.add(trunk);

      const foliageColor = idx === 1 ? 0x579c42 : 0x45853b;
      const crown1 = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 14, 12),
        new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.85 })
      );
      crown1.position.set(tx, 2.6, tz);
      const crown2 = new THREE.Mesh(
        new THREE.SphereGeometry(1.5, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x6ab04c, roughness: 0.85 })
      );
      crown2.position.set(tx + 0.9, 3.2, tz + 0.7);
      outdoorGroup.add(crown1, crown2);
    });
  }

  // 2. 光源系統（環境半球光 + 窗外陽光陰影 + 室內前後排天花板燈）
  setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.95);
    this.hemiLight.position.set(0, 6, 0);
    this.scene.add(this.hemiLight);

    // 窗外斜射日光
    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
    this.sunLight.position.set(-14, 10, -3);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 36;
    this.sunLight.shadow.camera.left = -9;
    this.sunLight.shadow.camera.right = 9;
    this.sunLight.shadow.camera.top = 9;
    this.sunLight.shadow.camera.bottom = -9;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);

    // 室內天花板點光源（前、中、後三區）
    const rowsZ = [-3.8, 0.0, 3.8];
    rowsZ.forEach((rz, idx) => {
      const pt = new THREE.PointLight(0xf8fafc, 0.72, 13, 1.4);
      pt.position.set(0, 3.55, rz);
      this.scene.add(pt);
      this.roomLights.push({ light: pt, rowIndex: idx });
    });
  }

  // 3. 教室主體建築（地板、雙色內牆、天花板、可開關前後門、推拉窗與窗簾）
  buildArchitecture() {
    this.floorTex = createFloorTexture();
    this.woodTex = createWoodTexture('#c69260', '#9f6c3d');
    this.darkWoodTex = createWoodTexture('#7c5333', '#59381f');

    const wallUpperMat = new THREE.MeshStandardMaterial({ color: 0xf6f5f0, roughness: 0.88 });
    const wallLowerMat = new THREE.MeshStandardMaterial({ color: 0xdce5df, roughness: 0.82 }); // 高中教室經典淺綠灰腰牆
    const baseboardMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.7 });

    // 教室磨石子地板 (11.2m x 13.0m)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(11.2, 13.0),
      new THREE.MeshStandardMaterial({ map: this.floorTex, roughness: 0.72, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // 輕鋼架天花板
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(11.2, 13.0),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 3.8;
    this.scene.add(ceiling);

    // 前牆 (Z = -6.5) 與 後牆 (Z = +6.5)
    [-6.5, 6.5].forEach((wz) => {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(11.4, 2.65, 0.16), wallUpperMat);
      upper.position.set(0, 2.475, wz);
      upper.receiveShadow = true;
      const lower = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.15, 0.17), wallLowerMat);
      lower.position.set(0, 0.575, wz);
      lower.receiveShadow = true;
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.1, 0.18), baseboardMat);
      skirt.position.set(0, 0.05, wz);
      this.scene.add(upper, lower, skirt);
    });

    // 左側靠窗牆 (X = -5.6)：下矮牆 + 上楣樑 + 窗間柱 + 4 組推拉鋁窗 + 4 組窗簾
    const leftLower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 13.0), wallLowerMat);
    leftLower.position.set(-5.6, 0.525, 0);
    leftLower.receiveShadow = true;
    const leftTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.65, 13.0), wallUpperMat);
    leftTop.position.set(-5.6, 3.475, 0);
    this.scene.add(leftLower, leftTop);

    const pillarZ = [-6.4, -3.2, 0.0, 3.2, 6.4];
    pillarZ.forEach((pz) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.15, 0.36), wallUpperMat);
      pillar.position.set(-5.6, 2.125, pz);
      this.scene.add(pillar);
    });

    // 4 組推拉窗與窗簾（位於 Z = -4.8, -1.6, 1.6, 4.8）
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.35 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.24,
      roughness: 0.1,
      transmission: 0.6
    });
    const curtainMat = new THREE.MeshStandardMaterial({
      color: 0xc7d2fe,
      roughness: 0.85,
      side: THREE.DoubleSide
    });

    [-4.8, -1.6, 1.6, 4.8].forEach((wz, idx) => {
      const winGroup = new THREE.Group();
      winGroup.position.set(-5.6, 2.1, wz);
      this.scene.add(winGroup);

      // 窗框上下軌
      const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 2.86), frameMat);
      railTop.position.y = 1.02;
      const railBot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 2.86), frameMat);
      railBot.position.y = -1.02;
      winGroup.add(railTop, railBot);

      // 固定左窗扇與可滑動右窗扇
      const fixedSash = new THREE.Group();
      fixedSash.position.set(-0.02, 0, -0.68);
      const fixedGlass = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.96, 1.42), glassMat);
      fixedSash.add(fixedGlass);
      winGroup.add(fixedSash);

      const slidingSash = new THREE.Group();
      slidingSash.position.set(0.02, 0, 0.68);
      const slideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.96, 1.42), glassMat);
      const sashBorder = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.98, 0.05), frameMat);
      sashBorder.position.z = -0.7;
      slidingSash.add(slideGlass, sashBorder);
      winGroup.add(slidingSash);

      this.slidingWindows.push({ sash: slidingSash, closedZ: 0.68, openZ: -0.35 });
      this.registerInteractive(winGroup, {
        type: 'window',
        label: `教室推拉鋁窗 #${idx + 1}`,
        hint: '點擊推開或關閉教室窗戶通風'
      });

      // 窗簾軌道與左右雙開布簾
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 2.95, 8), frameMat);
      rod.rotation.x = Math.PI / 2;
      rod.position.set(-5.42, 3.18, wz);
      this.scene.add(rod);

      const leftDrape = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.12, 1.42), curtainMat);
      leftDrape.position.set(-5.42, 2.1, wz - 1.18);
      leftDrape.scale.z = 0.28;

      const rightDrape = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.12, 1.42), curtainMat);
      rightDrape.position.set(-5.42, 2.1, wz + 1.18);
      rightDrape.scale.z = 0.28;

      const curtainPair = new THREE.Group();
      curtainPair.add(leftDrape, rightDrape);
      this.scene.add(curtainPair);

      this.curtains.push({
        left: leftDrape,
        right: rightDrape,
        centerZ: wz
      });

      this.registerInteractive(curtainPair, {
        type: 'curtain',
        label: '遮光窗簾',
        hint: '點擊拉上或拉開窗簾（觀看投影簡報更清晰）'
      });
    });

    // 右側牆面 (X = +5.6)，預留前門 (Z = -5.1 ~ -4.0) 與後門 (Z = 4.0 ~ 5.1) 門洞
    const rightSegments = [
      { z1: -6.5, z2: -5.1 },
      { z1: -4.0, z2: 4.0 },
      { z1: 5.1, z2: 6.5 }
    ];
    rightSegments.forEach(({ z1, z2 }) => {
      const len = z2 - z1;
      const cz = (z1 + z2) / 2;
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.65, len), wallUpperMat);
      up.position.set(5.6, 2.475, cz);
      const low = new THREE.Mesh(new THREE.BoxGeometry(0.19, 1.15, len), wallLowerMat);
      low.position.set(5.6, 0.575, cz);
      this.scene.add(up, low);
    });

    // 前後門上方門楣與可開關實木教室門
    [
      { zCenter: -4.55, name: '教室前門', plate: 'AIGC 視覺設計專科教室' },
      { zCenter: 4.55, name: '教室後門', plate: '美感設計工坊（後門）' }
    ].forEach(({ zCenter, name, plate }, idx) => {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.55, 1.12), wallUpperMat);
      lintel.position.set(5.6, 3.025, zCenter);
      this.scene.add(lintel);

      // 門軸設在 zCenter - 0.52
      const hinge = new THREE.Group();
      hinge.position.set(5.55, 0, zCenter - 0.53);
      this.scene.add(hinge);

      const doorPanel = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 2.22, 1.06),
        new THREE.MeshStandardMaterial({ map: this.darkWoodTex, roughness: 0.65 })
      );
      doorPanel.position.set(0, 1.11, 0.53);
      doorPanel.castShadow = true;
      hinge.add(doorPanel);

      // 門上透明觀察小窗
      const doorWin = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.62, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.2, metalness: 0.3 })
      );
      doorWin.position.set(0, 1.52, 0.53);
      hinge.add(doorWin);

      // 金屬門把
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.035, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 })
      );
      handle.position.set(-0.04, 1.02, 0.92);
      hinge.add(handle);

      // 教室門牌
      if (idx === 0) {
        const signMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.04, 0.18, 0.58),
          new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.4 })
        );
        signMesh.position.set(5.49, 2.42, zCenter);
        this.scene.add(signMesh);
      }

      const doorData = { hinge, isOpen: false, targetRot: 0 };
      this.doors.push(doorData);
      this.registerInteractive(hinge, {
        type: 'door',
        doorIndex: idx,
        label: `${name}（${plate}）`,
        hint: '點擊打開或關上教室木門'
      });
    });

    // 前門旁牆壁「教室照明與投影情境開關面板」
    const switchPanel = new THREE.Group();
    switchPanel.position.set(5.49, 1.38, -3.65);
    const swBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.24, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    switchPanel.add(swBox);
    [-0.05, 0, 0.05].forEach((sy, i) => {
      const btn = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.035, 0.09),
        new THREE.MeshStandardMaterial({ color: i === 0 ? 0x22c55e : 0x38bdf8 })
      );
      btn.position.y = sy;
      switchPanel.add(btn);
    });
    this.scene.add(switchPanel);
    this.registerInteractive(switchPanel, {
      type: 'light_switch',
      label: '教室照明情境開關',
      hint: '點擊切換「明亮上課 / 簡報投影微光 / 黃昏放學」照明模式'
    });
  }

  // 4. 前方教學核心區：講台地台、86 吋智慧大觸屏、左右黑板、校徽匾額與即時掛鐘
  buildFrontTeachingZone() {
    // 講台木質地台
    const platform = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.18, 1.85),
      new THREE.MeshStandardMaterial({ map: this.woodTex, roughness: 0.65 })
    );
    platform.position.set(0, 0.09, -5.48);
    platform.receiveShadow = true;
    platform.castShadow = true;
    this.scene.add(platform);

    const stepEdge = new THREE.Mesh(
      new THREE.BoxGeometry(8.22, 0.04, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.4 })
    );
    stepEdge.position.set(0, 0.17, -4.56);
    this.scene.add(stepEdge);

    // 86 吋大型智慧觸控螢幕（大觸屏，16:9，3.36m x 1.89m）
    const smartBoardGroup = new THREE.Group();
    smartBoardGroup.position.set(0, 1.96, -6.34);
    this.scene.add(smartBoardGroup);

    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(3.52, 2.08, 0.09),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.32 })
    );
    bezel.castShadow = true;
    smartBoardGroup.add(bezel);

    // 大觸屏顯示面板（支援投影片 CanvasTexture 與 影片 VideoTexture 即時切換）
    this.smartScreenMat = new THREE.MeshBasicMaterial({ map: this.slideCanvasTexture });
    this.smartScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.36, 1.89), this.smartScreenMat);
    this.smartScreenMesh.position.set(0, 0.02, 0.048);
    smartBoardGroup.add(this.smartScreenMesh);

    this.registerInteractive(this.smartScreenMesh, {
      type: 'smartboard_screen',
      label: '86 吋智慧互動大觸屏',
      hint: '點擊聚焦觀看目前單元簡報／影片，或透過下方控制列翻頁'
    });

    // 大觸屏下方音箱筆槽與實體快捷觸控鍵（3D 直接點擊上一頁 / 影片切換 / 下一頁）
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(3.52, 0.09, 0.13),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 })
    );
    tray.position.set(0, -1.01, 0.03);
    smartBoardGroup.add(tray);

    // 兩支磁吸觸控筆
    [-0.55, -0.25].forEach((px, i) => {
      const pen = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8),
        new THREE.MeshStandardMaterial({ color: i === 0 ? 0xf8fafc : 0x38bdf8 })
      );
      pen.rotation.z = Math.PI / 2;
      pen.position.set(px, -0.96, 0.09);
      smartBoardGroup.add(pen);
    });

    // 大觸屏下方 3 個發光實體互動按鈕：上一頁 / 播放影片 / 下一頁
    const boardBtns = [
      { x: 0.55, color: 0x6366f1, action: 'prev_slide', label: '大觸屏：上一張投影片' },
      { x: 0.85, color: 0xec4899, action: 'toggle_video', label: '大觸屏：切換簡報／單元教學影片' },
      { x: 1.15, color: 0x22c55e, action: 'next_slide', label: '大觸屏：下一張投影片' }
    ];
    boardBtns.forEach((b) => {
      const btnMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.055, 0.04),
        new THREE.MeshStandardMaterial({
          color: b.color,
          emissive: b.color,
          emissiveIntensity: 0.45,
          roughness: 0.3
        })
      );
      btnMesh.position.set(b.x, -0.99, 0.085);
      smartBoardGroup.add(btnMesh);
      this.registerInteractive(btnMesh, {
        type: 'board_button',
        boardAction: b.action,
        label: b.label,
        hint: '點擊直接在 3D 大觸屏操作'
      });
    });

    // 左右兩側傳統綠板（板書隨單元自動更新）
    const frameWoodMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.4 });
    this.leftChalkTex = createChalkboardTexture('left', this.unitsData[0]);
    this.rightChalkTex = createChalkboardTexture('right', this.unitsData[0]);

    [
      { x: -3.45, tex: this.leftChalkTex, side: 'left', title: '左側課程重點黑板' },
      { x: 3.45, tex: this.rightChalkTex, side: 'right', title: '右側設計倫理與值日生黑板' }
    ].forEach(({ x, tex, side, title }) => {
      const cbGroup = new THREE.Group();
      cbGroup.position.set(x, 1.96, -6.4);
      this.scene.add(cbGroup);

      const backFrame = new THREE.Mesh(new THREE.BoxGeometry(2.95, 1.88, 0.05), frameWoodMat);
      cbGroup.add(backFrame);

      const boardFace = new THREE.Mesh(
        new THREE.PlaneGeometry(2.83, 1.76),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })
      );
      boardFace.position.z = 0.028;
      cbGroup.add(boardFace);
      if (side === 'left') this.leftBoardMesh = boardFace;

      // 粉筆槽、彩色粉筆與可移動板擦
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.04, 0.12), frameWoodMat);
      ledge.position.set(0, -0.94, 0.05);
      cbGroup.add(ledge);

      if (side === 'left') {
        const eraser = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.06, 0.08),
          new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.7 })
        );
        eraser.position.set(-0.6, -0.9, 0.07);
        cbGroup.add(eraser);
        this.boardEraser = eraser;
        this.registerInteractive(eraser, {
          type: 'eraser',
          label: '黑板板擦',
          hint: '點擊推動板擦清潔黑板'
        });
      }
    });

    // 上方梅高校徽與課程精神橫匾
    const plaqueCanvas = document.createElement('canvas');
    plaqueCanvas.width = 1024;
    plaqueCanvas.height = 180;
    const pctx = plaqueCanvas.getContext('2d');
    pctx.fillStyle = '#ffffff';
    pctx.fillRect(0, 0, 1024, 180);
    pctx.strokeStyle = '#6d28d9';
    pctx.lineWidth = 10;
    pctx.strokeRect(8, 8, 1008, 164);
    if (this.emblemImg) pctx.drawImage(this.emblemImg, 36, 22, 136, 136);
    if (this.logoImg) pctx.drawImage(this.logoImg, 852, 22, 136, 136);
    pctx.fillStyle = '#1e1b4b';
    pctx.font = 'bold 46px "Microsoft JhengHei", sans-serif';
    pctx.textAlign = 'center';
    pctx.fillText('梅高 AIGC 視覺設計智慧教室', 512, 85);
    pctx.fillStyle = '#6d28d9';
    pctx.font = 'bold 28px "Microsoft JhengHei", sans-serif';
    pctx.fillText('創意發想 × 視覺轉譯 × 人機協同 × 設計倫理', 512, 138);

    const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
    plaqueTex.colorSpace = THREE.SRGBColorSpace;
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(2.7, 0.48, 0.05),
      new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.45 })
    );
    plaque.position.set(0, 3.34, -6.39);
    this.scene.add(plaque);
    this.registerInteractive(plaque, {
      type: 'syllabus_plaque',
      label: '國立楊梅高中 × AIGC 視覺設計課程匾額',
      hint: '點擊查看《課程表.pdf》九週教學大綱總覽'
    });

    // 即時系統時間指針掛鐘（點擊敲響上下課鐘聲！）
    const clockObj = createClockGraphic();
    this.clockUpdater = clockObj.update;
    const clockGroup = new THREE.Group();
    clockGroup.position.set(3.45, 3.34, -6.38);
    const clockRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.05, 28),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 })
    );
    clockRim.rotation.x = Math.PI / 2;
    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 28),
      new THREE.MeshBasicMaterial({ map: clockObj.texture })
    );
    clockFace.position.z = 0.028;
    clockGroup.add(clockRim, clockFace);
    this.scene.add(clockGroup);

    this.registerInteractive(clockGroup, {
      type: 'clock',
      label: '教室掛鐘（同步目前真實時間）',
      hint: '點擊敲響台灣高中上下課西敏寺鐘聲！'
    });
  }

  // 5. 多功能電子講桌（數位講桌）與林老師
  buildDigitalPodium() {
    const podium = new THREE.Group();
    podium.position.set(2.45, 0.18, -5.05);
    podium.rotation.y = -0.22;
    this.scene.add(podium);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.45, roughness: 0.45 });
    const topMat = new THREE.MeshStandardMaterial({ map: this.darkWoodTex, roughness: 0.55 });

    // 主機櫃底座
    const baseCabinet = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.92, 0.68), bodyMat);
    baseCabinet.position.y = 0.46;
    baseCabinet.castShadow = true;
    baseCabinet.receiveShadow = true;
    podium.add(baseCabinet);

    // 前方梅高與課程識別飾板
    const frontLogoPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.42),
      new THREE.MeshBasicMaterial({
        map: new THREE.TextureLoader().load(this.courseInfo.courseLogo),
        transparent: true
      })
    );
    frontLogoPlane.position.set(0, 0.48, 0.345);
    podium.add(frontLogoPlane);

    // 講桌木紋檯面
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.06, 0.78), topMat);
    deskTop.position.y = 0.95;
    deskTop.castShadow = true;
    podium.add(deskTop);

    // 可滑動拉出之鍵盤抽屜
    this.podiumDrawer = new THREE.Group();
    this.podiumDrawer.position.set(0, 0.82, -0.12);
    const drawerTray = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.035, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.4 })
    );
    const keyboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.02, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
    );
    keyboard.position.y = 0.025;
    this.podiumDrawer.add(drawerTray, keyboard);
    podium.add(this.podiumDrawer);

    // 傾斜式 24 吋副觸控螢幕（即時同步顯示大觸屏簡報/影片！）
    const subMonitorStand = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.34), bodyMat);
    subMonitorStand.position.set(-0.22, 1.07, 0.02);
    subMonitorStand.rotation.x = 0.55;
    podium.add(subMonitorStand);

    this.podiumScreenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.28),
      this.smartScreenMat
    );
    this.podiumScreenMesh.position.set(-0.22, 1.155, -0.048);
    this.podiumScreenMesh.rotation.x = -0.98;
    this.podiumScreenMesh.rotation.y = Math.PI;
    // 修正朝向老師（-Z 側為老師站立操作側，或老師站在講桌旁）
    // 講桌正面 +Z 朝向學生，老師站在 -Z 側面向 +Z 學生！所以螢幕應朝向 -Z 與上方：
    this.podiumScreenMesh.rotation.set(-0.85, Math.PI, 0);
    this.podiumScreenMesh.position.set(-0.22, 1.17, -0.05);
    podium.add(this.podiumScreenMesh);

    // 鵝頸麥克風（含紅色發光指示環）
    const micBase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.03, 14), bodyMat);
    micBase.position.set(0.36, 0.995, -0.06);
    const micNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8 })
    );
    micNeck.position.set(0.36, 1.16, -0.11);
    micNeck.rotation.x = -0.32;
    const micRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.03, 10),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    micRing.position.set(0, 0.16, 0);
    micNeck.add(micRing);
    podium.add(micBase, micNeck);

    // 講桌上的《AIGC與視覺設計教材》精裝立體課本（點擊開啟 471 頁完整 PDF 教材對應頁！）
    const bookGroup = new THREE.Group();
    bookGroup.position.set(0.32, 1.005, 0.16);
    bookGroup.rotation.y = 0.28;
    const bookPages = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.045, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.8 })
    );
    const bookCover = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.008, 0.33),
      new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.4 })
    );
    bookCover.position.y = 0.025;
    const bookLogo = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 0.16),
      new THREE.MeshBasicMaterial({
        map: new THREE.TextureLoader().load(this.courseInfo.courseLogo),
        transparent: true
      })
    );
    bookLogo.rotation.x = -Math.PI / 2;
    bookLogo.position.y = 0.031;
    bookGroup.add(bookPages, bookCover, bookLogo);
    podium.add(bookGroup);

    this.registerInteractive(bookGroup, {
      type: 'textbook',
      label: '《AIGC與視覺設計教材.pdf》專業課本（471頁）',
      hint: '點擊翻開教材，自動跳轉至目前單元的對應章節頁碼！'
    });

    this.registerInteractive(baseCabinet, {
      type: 'podium',
      label: '多功能數位電子講桌',
      hint: '點擊開啟電子講桌單元控台並滑出鍵盤抽屜'
    });

    // 建立授課老師：林老師（站在講台大觸屏與電子講桌之間）
    const teacher = createCharacter({
      id: 'teacher_lin',
      name: '林老師',
      roleTitle: '視覺設計專任教師',
      accentColor: '#f59e0b',
      pose: 'standing',
      gender: 'female',
      hairColor: 0x29201b,
      shirtColor: 0xffffff,
      coatColor: 0x1e293b,
      bottomColor: 0x334155,
      hasGlasses: true,
      hairStyle: 'bob',
      behavior: 'teaching',
      holdingPointer: true
    });
    teacher.position.set(1.42, 0.18, -5.22);
    teacher.rotation.y = -0.24;
    this.scene.add(teacher);
    this.characters.push(teacher);
    this.registerInteractive(teacher, {
      type: 'character',
      characterId: 'teacher_lin',
      label: '林老師（AIGC 視覺設計教師）',
      hint: '點擊聽取林老師針對本單元的重點導讀與學習建議'
    });
  }

  // 6. 天花板 LED 平板燈、4 台旋轉吊扇、2 台分離式擺葉冷氣機
  buildCeilingAndAC() {
    // 9 盞 LED 輕鋼架平板燈
    const ledPositions = [
      [-3.1, -3.8], [0, -3.8], [3.1, -3.8],
      [-3.1, 0.0], [0, 0.0], [3.1, 0.0],
      [-3.1, 3.8], [0, 3.8], [3.1, 3.8]
    ];
    ledPositions.forEach(([lx, lz], idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xf8fafc,
        emissiveIntensity: 0.95,
        roughness: 0.2
      });
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.03, 0.58), mat);
      panel.position.set(lx, 3.78, lz);
      this.scene.add(panel);
      this.ledPanels.push({ mesh: panel, mat, rowIndex: Math.floor(idx / 3) });
    });

    // 4 台天花板三葉吊扇（可旋轉運轉！）
    const fanCoords = [
      [-2.2, -1.6],
      [2.2, -1.6],
      [-2.2, 2.1],
      [2.2, 2.1]
    ];
    const fanMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.3, roughness: 0.4 });
    fanCoords.forEach(([fx, fz], idx) => {
      const fanGroup = new THREE.Group();
      fanGroup.position.set(fx, 3.8, fz);
      this.scene.add(fanGroup);

      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.38, 10), fanMat);
      rod.position.y = -0.19;
      fanGroup.add(rod);

      const rotor = new THREE.Group();
      rotor.position.y = -0.38;
      fanGroup.add(rotor);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.07, 18), fanMat);
      rotor.add(hub);

      for (let b = 0; b < 3; b++) {
        const bladePivot = new THREE.Group();
        bladePivot.rotation.y = (b * Math.PI * 2) / 3;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.014, 0.13), fanMat);
        blade.position.x = 0.36;
        blade.rotation.x = 0.12;
        bladePivot.add(blade);
        rotor.add(bladePivot);
      }

      this.ceilingFans.push(rotor);
      this.registerInteractive(fanGroup, {
        type: 'fan',
        label: `教室吊扇 #${idx + 1}`,
        hint: '點擊切換吊扇風速（關閉 / 微風 / 強風）'
      });
    });

    // 右側牆上方 2 台分離式冷氣機（含 25°C 數位顯示與動態導風葉片）
    const acCanvas = document.createElement('canvas');
    acCanvas.width = 128;
    acCanvas.height = 64;
    const actx = acCanvas.getContext('2d');
    actx.fillStyle = '#0f172a';
    actx.fillRect(0, 0, 128, 64);
    actx.fillStyle = '#34d399';
    actx.font = 'bold 34px monospace';
    actx.fillText('25°C', 22, 43);
    this.acDisplayTex = new THREE.CanvasTexture(acCanvas);

    [-1.7, 2.0].forEach((az, idx) => {
      const acGroup = new THREE.Group();
      acGroup.position.set(5.36, 3.22, az);
      this.scene.add(acGroup);

      const shell = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.34, 1.18),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
      );
      shell.castShadow = true;
      acGroup.add(shell);

      const led = new THREE.Mesh(
        new THREE.PlaneGeometry(0.16, 0.08),
        new THREE.MeshBasicMaterial({ map: this.acDisplayTex })
      );
      led.rotation.y = -Math.PI / 2;
      led.position.set(-0.162, 0.04, 0.36);
      acGroup.add(led);

      // 動態擺動導風板
      const louver = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.02, 1.08),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4 })
      );
      louver.position.set(-0.14, -0.15, 0);
      acGroup.add(louver);

      // 冷氣微風淡藍流線條（開啟時可見並飄動）
      const windGroup = new THREE.Group();
      [-0.32, 0, 0.32].forEach((wz) => {
        const stream = new THREE.Mesh(
          new THREE.PlaneGeometry(0.55, 0.03),
          new THREE.MeshBasicMaterial({
            color: 0x7dd3fc,
            transparent: true,
            opacity: 0.32,
            side: THREE.DoubleSide
          })
        );
        stream.position.set(-0.45, -0.28, wz);
        stream.rotation.z = 0.38;
        windGroup.add(stream);
      });
      acGroup.add(windGroup);

      this.acUnits.push({ louver, led, windGroup });
      this.registerInteractive(acGroup, {
        type: 'ac',
        label: `變頻分離式冷氣 #${idx + 1}（25°C 節能模式）`,
        hint: '點擊開關冷氣與導風葉片運轉'
      });
    });
  }

  // 7. 16 套高中課桌椅陣列與 6 位特色高中生互動角色
  buildDesksAndStudents() {
    const rowsZ = [-2.55, -0.8, 0.95, 2.7];
    const colsX = [-3.3, -1.1, 1.1, 3.3];

    // 6 位學生座位配置表 (row, col)
    const studentMap = {
      '0_1': {
        id: 'stu_mei',
        name: '小梅',
        roleTitle: '設計股長｜排版筆記',
        accentColor: '#ec4899',
        gender: 'female',
        hairStyle: 'ponytail',
        hairColor: 0x241914,
        behavior: 'attentive',
        device: 'tablet'
      },
      '0_2': {
        id: 'stu_zhe',
        name: '阿哲',
        roleTitle: 'AI 提示詞達人｜Prompt 實戰',
        accentColor: '#06b6d4',
        gender: 'male',
        hairStyle: 'short',
        hairColor: 0x18181b,
        hasGlasses: true,
        behavior: 'typing',
        device: 'laptop'
      },
      '1_0': {
        id: 'stu_yun',
        name: '小芸',
        roleTitle: '好奇發問王｜核心探索問題',
        accentColor: '#a855f7',
        gender: 'female',
        hairStyle: 'bob',
        hairColor: 0x3b2316,
        behavior: 'raising_hand',
        device: 'notebook'
      },
      '1_2': {
        id: 'stu_qing',
        name: '小晴',
        roleTitle: '色彩與品牌組長｜配色秘訣',
        accentColor: '#10b981',
        gender: 'female',
        hairStyle: 'ponytail',
        hairColor: 0x2b1d12,
        behavior: 'discussing',
        device: 'tablet'
      },
      '2_1': {
        id: 'stu_xuan',
        name: '宇軒',
        roleTitle: '隨堂闖關代表｜點擊測驗挑戰',
        accentColor: '#f97316',
        gender: 'male',
        hairStyle: 'short',
        hairColor: 0x1f2421,
        behavior: 'attentive',
        device: 'laptop'
      },
      '3_3': {
        id: 'stu_kai',
        name: '阿凱',
        roleTitle: '後排同學｜點醒我有驚喜！',
        accentColor: '#eab308',
        gender: 'male',
        hairStyle: 'short',
        hairColor: 0x27201c,
        behavior: 'sleepy',
        device: 'notebook'
      }
    };

    const metalLegMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
    const deskTopMat = new THREE.MeshStandardMaterial({ map: this.woodTex, roughness: 0.6 });
    const drawerBoxMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 });
    const bagColors = [0x312e81, 0x1e293b, 0x0f766e, 0x7c2d12, 0x4c1d95];

    rowsZ.forEach((rz, rIdx) => {
      colsX.forEach((cx, cIdx) => {
        const key = `${rIdx}_${cIdx}`;
        const stuCfg = studentMap[key];

        // 課桌
        const deskGroup = new THREE.Group();
        deskGroup.position.set(cx, 0, rz);
        this.scene.add(deskGroup);

        const top = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.035, 0.54), deskTopMat);
        top.position.y = 0.73;
        top.castShadow = true;
        top.receiveShadow = true;
        deskGroup.add(top);

        const underBox = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.46), drawerBoxMat);
        underBox.position.y = 0.64;
        deskGroup.add(underBox);

        [
          [-0.33, -0.22],
          [0.33, -0.22],
          [-0.33, 0.22],
          [0.33, 0.22]
        ].forEach(([lx, lz]) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 8), metalLegMat);
          leg.position.set(lx, 0.36, lz);
          leg.castShadow = true;
          deskGroup.add(leg);
        });

        // 側邊書包（部分座位掛上高中書包增添生活真實感）
        if ((rIdx + cIdx) % 2 === 0) {
          const bag = new THREE.Mesh(
            new THREE.BoxGeometry(0.11, 0.34, 0.28),
            new THREE.MeshStandardMaterial({ color: bagColors[(rIdx * 4 + cIdx) % bagColors.length], roughness: 0.8 })
          );
          bag.position.set(0.42, 0.46, 0);
          bag.castShadow = true;
          deskGroup.add(bag);
        }

        // 桌面學習用品（繪圖平板 / 筆電 / 紙本講義與鉛筆盒）
        const deviceType = stuCfg ? stuCfg.device : (rIdx + cIdx) % 3 === 0 ? 'tablet' : 'notebook';
        if (deviceType === 'laptop') {
          const lapGroup = new THREE.Group();
          lapGroup.position.set(0, 0.75, 0.02);
          const lapBase = new THREE.Mesh(
            new THREE.BoxGeometry(0.34, 0.015, 0.23),
            new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.3 })
          );
          const lapScreen = new THREE.Mesh(
            new THREE.BoxGeometry(0.34, 0.22, 0.012),
            new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 })
          );
          lapScreen.position.set(0, 0.1, -0.11);
          lapScreen.rotation.x = 0.22;

          const dispTex = createStudentScreenTexture('Prompt Studio', '#06b6d4', '#6366f1');
          const disp = new THREE.Mesh(
            new THREE.PlaneGeometry(0.31, 0.19),
            new THREE.MeshBasicMaterial({ map: dispTex })
          );
          disp.position.set(0, 0, 0.008);
          lapScreen.add(disp);
          lapGroup.add(lapBase, lapScreen);
          deskGroup.add(lapGroup);

          this.registerInteractive(lapGroup, {
            type: 'student_device',
            label: '學生 AIGC 實作筆電',
            hint: '點擊複製本單元 AI 提示詞（Prompt）實戰範本'
          });
        } else if (deviceType === 'tablet') {
          const tabGroup = new THREE.Group();
          tabGroup.position.set(0, 0.76, 0.03);
          tabGroup.rotation.x = -0.35;
          const tabBody = new THREE.Mesh(
            new THREE.BoxGeometry(0.28, 0.014, 0.2),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 })
          );
          const tabTex = createStudentScreenTexture('AIGC 視覺草圖', '#ec4899', '#f59e0b');
          const tabFace = new THREE.Mesh(
            new THREE.PlaneGeometry(0.25, 0.17),
            new THREE.MeshBasicMaterial({ map: tabTex })
          );
          tabFace.rotation.x = -Math.PI / 2;
          tabFace.position.y = 0.009;
          tabGroup.add(tabBody, tabFace);
          deskGroup.add(tabGroup);

          this.registerInteractive(tabGroup, {
            type: 'student_device',
            label: '數位繪圖平板',
            hint: '點擊查看學生 AIGC 視覺排版練習重點'
          });
        } else {
          // 紙本筆記本與彩色筆盒
          const note = new THREE.Mesh(
            new THREE.BoxGeometry(0.24, 0.012, 0.3),
            new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 })
          );
          note.position.set(-0.06, 0.754, 0.03);
          note.rotation.y = 0.08;
          const penCase = new THREE.Mesh(
            new THREE.BoxGeometry(0.07, 0.035, 0.2),
            new THREE.MeshStandardMaterial({ color: 0x7c3aed, roughness: 0.6 })
          );
          penCase.position.set(0.18, 0.765, -0.02);
          deskGroup.add(note, penCase);
        }

        // 課椅
        const chairGroup = new THREE.Group();
        const baseChairZ = rz + 0.48;
        chairGroup.position.set(cx, 0, baseChairZ);
        this.scene.add(chairGroup);

        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.42), deskTopMat);
        seat.position.y = 0.43;
        seat.castShadow = true;
        chairGroup.add(seat);

        const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.22, 0.03), deskTopMat);
        backrest.position.set(0, 0.67, 0.19);
        backrest.castShadow = true;
        chairGroup.add(backrest);

        [
          [-0.18, -0.17],
          [0.18, -0.17],
          [-0.18, 0.17],
          [0.18, 0.17]
        ].forEach(([lx, lz]) => {
          const h = lz > 0 ? 0.76 : 0.43;
          const cleg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, h, 8), metalLegMat);
          cleg.position.set(lx, h / 2, lz);
          chairGroup.add(cleg);
        });

        if (stuCfg) {
          // 放置對應高中生角色，面向前方大觸屏 (-Z -> rotation.y = Math.PI)
          const student = createCharacter({
            ...stuCfg,
            pose: 'seated'
          });
          student.position.set(cx, 0, baseChairZ + 0.02);
          student.rotation.y = Math.PI;
          this.scene.add(student);
          this.characters.push(student);

          this.registerInteractive(student, {
            type: 'character',
            characterId: stuCfg.id,
            label: `${stuCfg.name}（${stuCfg.roleTitle}）`,
            hint: `點擊與${stuCfg.name}同學互動交流！`
          });
        } else {
          // 空位課椅可點擊拉開或推回，滿足「物品能移動」互動體驗
          const chairObj = { group: chairGroup, baseZ: baseChairZ, pulled: false, targetZ: baseChairZ };
          this.chairs.push(chairObj);
          this.registerInteractive(chairGroup, {
            type: 'chair',
            chairIndex: this.chairs.length - 1,
            label: `第 ${rIdx + 1} 排學生課椅`,
            hint: '點擊拉開課椅入座體驗學生視角，或推回整齊排列'
          });
        }
      });
    });
  }

  // 8. 教室後方佈告欄、內務置物櫃、AIGC 3D 全息幾何旋轉展示台與植栽
  buildBackWallAndProps() {
    // 大型九週學習地圖與作品佈告欄
    const bulletinTex = createBulletinTexture(this.weeksData, this.emblemImg, this.logoImg);
    const bulletinGroup = new THREE.Group();
    bulletinGroup.position.set(-0.4, 2.08, 6.39);
    this.scene.add(bulletinGroup);

    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.24, 0.06),
      new THREE.MeshStandardMaterial({ map: this.darkWoodTex, roughness: 0.6 })
    );
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(5.38, 2.04),
      new THREE.MeshStandardMaterial({ map: bulletinTex, roughness: 0.85 })
    );
    board.rotation.y = Math.PI;
    board.position.z = -0.034;
    bulletinGroup.add(frame, board);

    this.registerInteractive(bulletinGroup, {
      type: 'bulletin',
      label: 'AIGC 九週課程學習地圖與作品展示欄',
      hint: '點擊檢視九週完整課程大綱與開啟隨堂互動測驗！'
    });

    // 後牆左方：16 格學生鐵製內務置物櫃
    const lockerGroup = new THREE.Group();
    lockerGroup.position.set(-4.35, 0.92, 6.12);
    this.scene.add(lockerGroup);

    const lockerBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.92, 1.84, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.45, roughness: 0.5 })
    );
    lockerBody.castShadow = true;
    lockerGroup.add(lockerBody);

    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const doorCell = new THREE.Mesh(
          new THREE.BoxGeometry(0.43, 0.41, 0.02),
          new THREE.MeshStandardMaterial({
            color: (r + c) % 2 === 0 ? 0x93c5fd : 0xc4b5fd,
            metalness: 0.3,
            roughness: 0.45
          })
        );
        doorCell.position.set(-0.69 + c * 0.46, -0.66 + r * 0.44, -0.245);
        lockerGroup.add(doorCell);
      }
    }

    // 後牆右方：「AIGC 3D 視覺構成旋轉展示台」（持續優雅運轉，點擊切換配色與造型！）
    const showcasePos = new THREE.Vector3(3.65, 0, 5.55);
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.54, 0.96, 24),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 })
    );
    pedestal.position.set(showcasePos.x, 0.48, showcasePos.z);
    pedestal.castShadow = true;
    this.scene.add(pedestal);

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.02, 12, 36),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.set(showcasePos.x, 0.97, showcasePos.z);
    this.scene.add(glowRing);

    this.holoSculpture = new THREE.Group();
    this.holoSculpture.position.set(showcasePos.x, 1.48, showcasePos.z);

    this.holoCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({
        color: 0xa855f7,
        emissive: 0x6d28d9,
        emissiveIntensity: 0.35,
        metalness: 0.4,
        roughness: 0.2
      })
    );
    this.holoOrbit1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.018, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4 })
    );
    this.holoOrbit2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.43, 0.014, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.4 })
    );
    this.holoOrbit2.rotation.x = Math.PI / 3;
    this.holoSculpture.add(this.holoCore, this.holoOrbit1, this.holoOrbit2);
    this.scene.add(this.holoSculpture);

    const showcaseHit = new THREE.Group();
    showcaseHit.add(pedestal.clone());
    showcaseHit.children[0].visible = false;
    this.holoSculpture.userData.interactiveRoot = this.holoSculpture;
    this.registerInteractive(this.holoSculpture, {
      type: 'holo_showcase',
      label: 'AIGC 立體構成與色彩配色旋轉展示台',
      hint: '點擊切換「品牌配色法則（60-30-10）」立體展示色彩主題！'
    });

    // 角落綠植盆栽（前左窗邊與後右角落）
    [
      [-4.95, -5.65],
      [4.95, 5.75]
    ].forEach(([px, pz]) => {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.18, 0.38, 14),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 })
      );
      pot.position.set(px, 0.19, pz);
      pot.castShadow = true;

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.035, 0.75, 8),
        new THREE.MeshStandardMaterial({ color: 0x5c4033 })
      );
      stem.position.set(px, 0.65, pz);

      const leaves = new THREE.Group();
      leaves.position.set(px, 1.02, pz);
      for (let i = 0; i < 6; i++) {
        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 10, 8),
          new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x16a34a : 0x22c55e, roughness: 0.7 })
        );
        const a = (i * Math.PI) / 3;
        leaf.scale.set(1.1, 0.45, 0.8);
        leaf.position.set(Math.cos(a) * 0.16, (i % 3) * 0.12, Math.sin(a) * 0.16);
        leaves.add(leaf);
      }
      this.scene.add(pot, stem, leaves);
    });
  }

  // ===== 大觸屏顯示控制：載入簡報圖片或切換 MP4 影片材質 =====
  drawLoadingScreen(message, sub = '') {
    const ctx = this.screenCtx;
    const grad = ctx.createLinearGradient(0, 0, 1600, 900);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e1b4b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1600, 900);

    if (this.logoImg) {
      ctx.drawImage(this.logoImg, 720, 230, 160, 160);
    }
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 48px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(message, 800, 480);
    if (sub) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '32px "Microsoft JhengHei", sans-serif';
      ctx.fillText(sub, 800, 550);
    }
    this.slideCanvasTexture.needsUpdate = true;
  }

  async showSlideOnBoard(unitObj, slideObj) {
    this.isVideoMode = false;
    if (this.smartScreenMat.map !== this.slideCanvasTexture) {
      this.smartScreenMat.map = this.slideCanvasTexture;
      this.smartScreenMat.needsUpdate = true;
    }

    // 同步更新左側黑板粉筆板書之單元名稱
    if (this.leftBoardMesh && this.currentBoardUnitId !== unitObj.id) {
      this.currentBoardUnitId = unitObj.id;
      const newLeftTex = createChalkboardTexture('left', unitObj);
      this.leftBoardMesh.material.map.dispose();
      this.leftBoardMesh.material.map = newLeftTex;
      this.leftBoardMesh.material.needsUpdate = true;
    }

    const src = slideObj.image;
    let img = this.imageCache.get(src);
    if (!img) {
      this.drawLoadingScreen(`單元 ${unitObj.id}｜載入投影片 ${slideObj.index}/10…`, slideObj.title);
      img = await new Promise((resolve) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => resolve(null);
        el.src = encodeURI(src);
      });
      if (img) {
        this.imageCache.set(src, img);
      }
    }

    // 預載下一張投影片，讓翻頁零延遲
    const nextSlide = unitObj.slides[slideObj.index];
    if (nextSlide && !this.imageCache.has(nextSlide.image)) {
      const preload = new Image();
      preload.onload = () => this.imageCache.set(nextSlide.image, preload);
      preload.src = encodeURI(nextSlide.image);
    }

    const ctx = this.screenCtx;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 1600, 900);

    if (img) {
      // 等比例滿版繪製於 1600x900
      const scale = Math.min(1600 / img.width, 900 / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (1600 - dw) / 2, (900 - dh) / 2, dw, dh);
    } else {
      this.drawLoadingScreen(`單元 ${unitObj.id} - 第 ${slideObj.index} 頁`, slideObj.title);
    }
    this.slideCanvasTexture.needsUpdate = true;
  }

  attachVideoToBoard(videoEl) {
    this.videoElement = videoEl;
    if (!this.videoTexture) {
      this.videoTexture = new THREE.VideoTexture(videoEl);
      this.videoTexture.colorSpace = THREE.SRGBColorSpace;
      this.videoTexture.minFilter = THREE.LinearFilter;
      this.videoTexture.magFilter = THREE.LinearFilter;
    }
    this.isVideoMode = true;
    this.smartScreenMat.map = this.videoTexture;
    this.smartScreenMat.needsUpdate = true;
  }

  // ===== 教室設備互動控制方法 =====
  cycleFanSpeed() {
    this.fanLevel = (this.fanLevel + 1) % 3;
    return this.fanLevel;
  }

  toggleAC() {
    this.acOn = !this.acOn;
    this.acUnits.forEach((u) => {
      u.led.visible = this.acOn;
      u.windGroup.visible = this.acOn;
    });
    return this.acOn;
  }

  toggleCurtains(forceClose = null) {
    this.curtainsClosed = typeof forceClose === 'boolean' ? forceClose : !this.curtainsClosed;
    return this.curtainsClosed;
  }

  toggleWindows() {
    this.windowsOpen = !this.windowsOpen;
    return this.windowsOpen;
  }

  toggleDoor(doorIndex = 0) {
    const d = this.doors[doorIndex];
    if (!d) return false;
    d.isOpen = !d.isOpen;
    d.targetRot = d.isOpen ? -1.22 : 0;
    return d.isOpen;
  }

  togglePodiumDrawer() {
    this.podiumDrawerOpen = !this.podiumDrawerOpen;
    return this.podiumDrawerOpen;
  }

  wipeEraser() {
    this.eraserTarget = this.eraserTarget === 0 ? 0.95 : 0;
  }

  toggleChair(index) {
    const ch = this.chairs[index];
    if (!ch) return false;
    ch.pulled = !ch.pulled;
    ch.targetZ = ch.pulled ? ch.baseZ + 0.34 : ch.baseZ;
    return ch.pulled;
  }

  cycleHoloTheme() {
    const themes = [
      { core: 0xa855f7, o1: 0x38bdf8, o2: 0xf59e0b, name: '梅高創意紫 × 科技青 × 活力金' },
      { core: 0xec4899, o1: 0x6366f1, o2: 0x14b8a6, name: '潮流洋紅 × 靛藍 × 薄荷綠' },
      { core: 0x10b981, o1: 0xfacc15, o2: 0x0ea5e9, name: '永續森綠 × 暖陽黃 × 晴空藍' }
    ];
    this.holoThemeIndex = (this.holoThemeIndex + 1) % themes.length;
    const t = themes[this.holoThemeIndex];
    this.holoCore.material.color.setHex(t.core);
    this.holoCore.material.emissive.setHex(t.core);
    this.holoOrbit1.material.color.setHex(t.o1);
    this.holoOrbit1.material.emissive.setHex(t.o1);
    this.holoOrbit2.material.color.setHex(t.o2);
    this.holoOrbit2.material.emissive.setHex(t.o2);
    this.holoSpinBoost = 2.5;
    return t.name;
  }

  cycleLightingMode(targetMode = null) {
    const order = ['normal', 'presentation', 'sunset'];
    if (targetMode && order.includes(targetMode)) {
      this.lightingMode = targetMode;
    } else {
      const idx = order.indexOf(this.lightingMode);
      this.lightingMode = order[(idx + 1) % order.length];
    }

    if (this.lightingMode === 'normal') {
      this.scene.background.copy(this.skyColorNormal);
      this.scene.fog.color.copy(this.skyColorNormal);
      this.hemiLight.intensity = 0.95;
      this.sunLight.color.setHex(0xfffbeb);
      this.sunLight.intensity = 1.15;
      this.roomLights.forEach((r) => (r.light.intensity = 0.72));
      this.ledPanels.forEach((p) => (p.mat.emissiveIntensity = 0.95));
    } else if (this.lightingMode === 'presentation') {
      // 簡報投影模式：調暗前排與中排燈光，凸顯 86 吋大觸屏色彩！
      this.scene.background.copy(this.skyColorPresentation);
      this.scene.fog.color.copy(this.skyColorPresentation);
      this.hemiLight.intensity = 0.52;
      this.sunLight.color.setHex(0xe0f2fe);
      this.sunLight.intensity = 0.45;
      this.roomLights.forEach((r) => {
        r.light.intensity = r.rowIndex === 0 ? 0.12 : r.rowIndex === 1 ? 0.3 : 0.5;
      });
      this.ledPanels.forEach((p) => {
        p.mat.emissiveIntensity = p.rowIndex === 0 ? 0.12 : 0.45;
      });
    } else if (this.lightingMode === 'sunset') {
      // 黃昏放學金色夕陽斜射教室
      this.scene.background.copy(this.skyColorSunset);
      this.scene.fog.color.copy(this.skyColorSunset);
      this.hemiLight.intensity = 0.68;
      this.sunLight.color.setHex(0xfb923c);
      this.sunLight.intensity = 1.45;
      this.roomLights.forEach((r) => (r.light.intensity = 0.42));
      this.ledPanels.forEach((p) => (p.mat.emissiveIntensity = 0.55));
    }
    return this.lightingMode;
  }

  // 每幀更新場景中所有運轉物件與角色動畫
  update(dt, elapsed) {
    // 1. 吊扇旋轉
    if (this.fanLevel > 0) {
      const speed = this.fanLevel === 1 ? 3.8 : 9.2;
      this.ceilingFans.forEach((rotor) => {
        rotor.rotation.y += speed * dt;
      });
    }

    // 2. 冷氣導風葉片擺動與微風波動
    if (this.acOn) {
      const swing = Math.sin(elapsed * 1.6) * 0.35;
      this.acUnits.forEach((u) => {
        u.louver.rotation.z = swing;
        u.windGroup.children.forEach((s, idx) => {
          s.position.x = -0.42 - ((elapsed * 0.45 + idx * 0.2) % 0.35);
          s.material.opacity = 0.28 * (1 - ((elapsed * 0.45 + idx * 0.2) % 0.35) / 0.35);
        });
      });
    }

    // 3. 窗簾平滑開闔動畫
    const targetScale = this.curtainsClosed ? 1.0 : 0.26;
    this.curtains.forEach((c) => {
      c.left.scale.z += (targetScale - c.left.scale.z) * Math.min(1, dt * 6);
      c.right.scale.z += (targetScale - c.right.scale.z) * Math.min(1, dt * 6);
      const halfSpan = 1.42 * 0.5 * c.left.scale.z;
      c.left.position.z = c.centerZ - 1.42 + halfSpan;
      c.right.position.z = c.centerZ + 1.42 - halfSpan;
    });

    // 4. 推拉窗平滑開關
    this.slidingWindows.forEach((w) => {
      const tz = this.windowsOpen ? w.openZ : w.closedZ;
      w.sash.position.z += (tz - w.sash.position.z) * Math.min(1, dt * 6);
    });

    // 5. 前後門平滑開關
    this.doors.forEach((d) => {
      d.hinge.rotation.y += (d.targetRot - d.hinge.rotation.y) * Math.min(1, dt * 6);
    });

    // 6. 電子講桌抽屜與黑板板擦平滑移動
    if (this.podiumDrawer) {
      const targetDrawerZ = this.podiumDrawerOpen ? -0.42 : -0.12;
      this.podiumDrawer.position.z += (targetDrawerZ - this.podiumDrawer.position.z) * Math.min(1, dt * 7);
    }
    if (this.boardEraser) {
      this.boardEraser.position.x += (-0.6 + this.eraserTarget - this.boardEraser.position.x) * Math.min(1, dt * 7);
    }

    // 7. 課椅平滑拉動
    this.chairs.forEach((ch) => {
      ch.group.position.z += (ch.targetZ - ch.group.position.z) * Math.min(1, dt * 7);
    });

    // 8. 每秒更新一次真實掛鐘指針
    this.clockTimer += dt;
    if (this.clockTimer >= 1.0) {
      this.clockTimer = 0;
      if (this.clockUpdater) this.clockUpdater();
    }

    // 9. 後方 AIGC 3D 全息構成展示台自轉與懸浮
    if (this.holoSculpture) {
      if (this.holoSpinBoost && this.holoSpinBoost > 0) {
        this.holoSpinBoost = Math.max(0, this.holoSpinBoost - dt * 2);
      }
      const boost = 1 + (this.holoSpinBoost || 0) * 3;
      this.holoSculpture.position.y = 1.46 + Math.sin(elapsed * 2.0) * 0.05;
      this.holoCore.rotation.y += 0.8 * boost * dt;
      this.holoCore.rotation.x += 0.45 * boost * dt;
      this.holoOrbit1.rotation.z += 1.1 * boost * dt;
      this.holoOrbit2.rotation.y -= 0.9 * boost * dt;
    }

    // 10. 師生全體關節動畫
    this.characters.forEach((ch) => {
      if (ch.userData.updateAnimation) {
        ch.userData.updateAnimation(dt, elapsed);
      }
    });
  }
}
