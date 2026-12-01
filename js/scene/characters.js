// 3D 師生人物建模與關節動畫控制器
// 包含：授課教師（林老師）與 6 位不同個性的高中生角色，支援呼吸、眨眼、講課手勢、舉手發問、打瞌睡點醒與揮手互動

import * as THREE from 'three';
import { createNameBadgeSprite } from './textures.js';

export function createCharacter(config) {
  const {
    id,
    name,
    roleTitle,
    accentColor = '#6366f1',
    pose = 'seated', // 'standing' | 'seated'
    gender = 'female',
    hairColor = 0x1e1b18,
    shirtColor = 0xf8fafc,
    coatColor = null,
    bottomColor = 0x1e293b,
    hasGlasses = false,
    hairStyle = 'short', // 'short' | 'ponytail' | 'bob' | 'parted'
    behavior = 'attentive', // 'teaching' | 'attentive' | 'raising_hand' | 'typing' | 'sleepy' | 'discussing'
    holdingPointer = false
  } = config;

  const root = new THREE.Group();
  root.name = `char_${id}`;

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfad6b8, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.75 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.6 });
  const bottomMat = new THREE.MeshStandardMaterial({ color: bottomColor, roughness: 0.7 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5 });
  const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.5 }); // 梅高紫領結/領帶

  const hipGroup = new THREE.Group();
  const hipY = pose === 'standing' ? 0.92 : 0.48;
  hipGroup.position.y = hipY;
  root.add(hipGroup);

  // 骨盆 / 裙褲基座
  const pelvisGeo = new THREE.BoxGeometry(0.34, 0.16, 0.22);
  const pelvis = new THREE.Mesh(pelvisGeo, bottomMat);
  pelvis.castShadow = true;
  hipGroup.add(pelvis);

  if (gender === 'female' && pose === 'seated') {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.18, 12), bottomMat);
    skirt.position.set(0, -0.04, 0.05);
    skirt.castShadow = true;
    hipGroup.add(skirt);
  } else if (gender === 'female' && pose === 'standing') {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.34, 14), bottomMat);
    skirt.position.set(0, -0.14, 0);
    skirt.castShadow = true;
    hipGroup.add(skirt);
  }

  // 雙腿
  [-0.095, 0.095].forEach((lx) => {
    const legRoot = new THREE.Group();
    legRoot.position.set(lx, -0.05, 0);
    hipGroup.add(legRoot);

    const thighMat = gender === 'female' ? skinMat : bottomMat;
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.054, 0.42, 10), thighMat);
    thigh.castShadow = true;

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.42, 10), gender === 'female' ? skinMat : bottomMat);
    calf.castShadow = true;

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.2), shoeMat);
    shoe.castShadow = true;

    if (pose === 'standing') {
      thigh.position.set(0, -0.21, 0);
      calf.position.set(0, -0.62, 0);
      shoe.position.set(0, -0.84, 0.04);
      legRoot.add(thigh, calf, shoe);
    } else {
      // 坐姿：大腿向前水平延伸，小腿向下垂直落地
      thigh.rotation.x = Math.PI / 2;
      thigh.position.set(0, 0.0, 0.2);
      calf.position.set(0, -0.21, 0.38);
      // 白色學生襪細節
      const sock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.046, 0.14, 10),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 })
      );
      sock.position.set(0, -0.34, 0.38);
      shoe.position.set(0, -0.4, 0.43);
      legRoot.add(thigh, calf, sock, shoe);
    }
  });

  // 軀幹群組（支援呼吸與打瞌睡前傾）
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.08, 0);
  hipGroup.add(torsoGroup);

  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.46, 0.21), shirtMat);
  torsoMesh.position.y = 0.23;
  torsoMesh.castShadow = true;
  torsoGroup.add(torsoMesh);

  // 外套（老師專屬西裝背心/外套）或高中制服領結與梅高紫邊條
  if (coatColor) {
    const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.65 });
    const leftLapel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.45, 0.225), coatMat);
    leftLapel.position.set(-0.125, 0.23, 0);
    const rightLapel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.45, 0.225), coatMat);
    rightLapel.position.set(0.125, 0.23, 0);
    const backCoat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.45, 0.06), coatMat);
    backCoat.position.set(0, 0.23, -0.085);
    torsoGroup.add(leftLapel, rightLapel, backCoat);

    // 領帶
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.02), ribbonMat);
    tie.position.set(0, 0.26, 0.112);
    torsoGroup.add(tie);
  } else {
    // 高中生制服紫色領口與領結/領帶
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.22), ribbonMat);
    collar.position.set(0, 0.44, 0.005);
    torsoGroup.add(collar);

    const tieHeight = gender === 'female' ? 0.09 : 0.22;
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.065, tieHeight, 0.025), ribbonMat);
    tie.position.set(0, gender === 'female' ? 0.38 : 0.31, 0.112);
    torsoGroup.add(tie);

    // 胸前校徽小標章
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.03, 0.015),
      new THREE.MeshStandardMaterial({ color: 0x7c3aed })
    );
    badge.position.set(-0.1, 0.35, 0.11);
    torsoGroup.add(badge);
  }

  // 頸部與頭部群組
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.5, 0);
  torsoGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.062, 0.09, 10), skinMat);
  neck.position.y = 0.03;
  headGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 18), skinMat);
  head.position.y = 0.19;
  head.scale.set(0.96, 1.04, 0.95);
  head.castShadow = true;
  headGroup.add(head);

  // 雙眼與眉毛
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeMat);
  leftEye.position.set(-0.052, 0.195, 0.138);
  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeMat);
  rightEye.position.set(0.052, 0.195, 0.138);
  headGroup.add(leftEye, rightEye);

  const browMat = new THREE.MeshBasicMaterial({ color: hairColor });
  [-0.052, 0.052].forEach((bx) => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.009, 0.01), browMat);
    brow.position.set(bx, 0.232, 0.14);
    headGroup.add(brow);
  });

  // 微笑嘴型
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.024, 0.005, 6, 12, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0xd9776c })
  );
  smile.rotation.x = Math.PI;
  smile.position.set(0, 0.148, 0.142);
  headGroup.add(smile);

  // 眼鏡配件
  if (hasGlasses) {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.3 });
    [-0.054, 0.054].forEach((gx) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0045, 8, 18), frameMat);
      ring.position.set(gx, 0.195, 0.148);
      headGroup.add(ring);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.005, 0.005), frameMat);
    bridge.position.set(0, 0.198, 0.15);
    headGroup.add(bridge);
  }

  // 髮型細節
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.164, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.position.y = 0.205;
  hairCap.rotation.x = -0.18;
  hairCap.castShadow = true;
  headGroup.add(hairCap);

  // 瀏海
  const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.06), hairMat);
  bangs.position.set(0, 0.275, 0.122);
  bangs.rotation.x = 0.2;
  headGroup.add(bangs);

  if (hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 10), hairMat);
    tail.position.set(0, 0.18, -0.18);
    tail.rotation.x = -0.65;
    headGroup.add(tail);
  } else if (hairStyle === 'bob') {
    [-0.135, 0.135].forEach((sx) => {
      const sideLock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.16), hairMat);
      sideLock.position.set(sx, 0.15, -0.01);
      headGroup.add(sideLock);
    });
    const backLock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.07), hairMat);
    backLock.position.set(0, 0.15, -0.125);
    headGroup.add(backLock);
  }

  // 左右手臂關節
  const sleeveColor = coatColor || shirtColor;
  const sleeveMat = new THREE.MeshStandardMaterial({ color: sleeveColor, roughness: 0.65 });

  function buildArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.225, 0.42, 0);
    torsoGroup.add(pivot);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.24, 10), sleeveMat);
    upper.position.y = -0.11;
    upper.castShadow = true;
    pivot.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.22;
    pivot.add(elbow);

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.23, 10), coatColor ? sleeveMat : skinMat);
    fore.position.y = -0.11;
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), skinMat);
    hand.position.y = -0.23;
    elbow.add(hand);

    return { pivot, elbow, hand };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // 老師手持簡報指示筆
  if (holdingPointer) {
    const pointerStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.011, 0.42, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 })
    );
    pointerStick.position.set(0, -0.36, 0.14);
    pointerStick.rotation.x = Math.PI / 3;
    const tip = new THREE.Mesh(
      new THREE.SphereGeometry(0.015, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    tip.position.set(0, -0.21, 0);
    pointerStick.add(tip);
    rightArm.elbow.add(pointerStick);
  }

  // 初始姿勢設定
  if (pose === 'seated') {
    leftArm.pivot.rotation.x = -0.55;
    leftArm.elbow.rotation.x = -0.95;
    rightArm.pivot.rotation.x = -0.55;
    rightArm.elbow.rotation.x = -0.95;
  } else {
    leftArm.pivot.rotation.z = 0.1;
    rightArm.pivot.rotation.z = -0.12;
  }

  // 頭頂膠囊名牌
  const badgeSprite = createNameBadgeSprite(name, roleTitle, accentColor);
  badgeSprite.position.set(0, hipY + 0.96, 0);
  root.add(badgeSprite);

  // 動畫狀態紀錄
  const animState = {
    phase: Math.random() * Math.PI * 2,
    waveTimer: 0,
    awakeTimer: 0,
    blinkTimer: Math.random() * 3
  };

  // 更新動畫函式（每幀呼叫）
  function updateAnimation(dt, elapsed) {
    const t = elapsed + animState.phase;

    // 自然眨眼
    animState.blinkTimer -= dt;
    if (animState.blinkTimer <= 0) {
      leftEye.scale.y = 0.12;
      rightEye.scale.y = 0.12;
      if (animState.blinkTimer < -0.13) {
        leftEye.scale.y = 1;
        rightEye.scale.y = 1;
        animState.blinkTimer = 2.6 + Math.random() * 3.2;
      }
    }

    // 呼吸微動
    torsoGroup.position.y = 0.08 + Math.sin(t * 2.1) * 0.006;

    // 點擊後揮手反應
    if (animState.waveTimer > 0) {
      animState.waveTimer -= dt;
      torsoGroup.rotation.x = 0;
      headGroup.rotation.x = -0.05;
      headGroup.rotation.y = Math.sin(elapsed * 5) * 0.12;
      rightArm.pivot.rotation.x = -2.35;
      rightArm.pivot.rotation.z = -0.28 + Math.sin(elapsed * 11) * 0.28;
      rightArm.elbow.rotation.x = -0.35;
      return;
    }

    // 各角色日常課堂行為動畫
    if (behavior === 'teaching') {
      headGroup.rotation.y = Math.sin(t * 0.8) * 0.24;
      headGroup.rotation.x = Math.sin(t * 1.3) * 0.05;
      rightArm.pivot.rotation.x = -0.85 + Math.sin(t * 2.2) * 0.25;
      rightArm.pivot.rotation.z = -0.25 + Math.cos(t * 1.7) * 0.12;
      rightArm.elbow.rotation.x = -0.55 + Math.sin(t * 2.2) * 0.15;
      leftArm.pivot.rotation.x = -0.25 + Math.sin(t * 1.4) * 0.1;
      leftArm.elbow.rotation.x = -0.45;
    } else if (behavior === 'raising_hand') {
      // 小芸：偶爾舉手發問
      const cycle = Math.sin(t * 0.65);
      if (cycle > 0.15) {
        rightArm.pivot.rotation.x = -2.55 + Math.sin(t * 4) * 0.06;
        rightArm.pivot.rotation.z = -0.1;
        rightArm.elbow.rotation.x = -0.2;
        headGroup.rotation.x = -0.08;
      } else {
        rightArm.pivot.rotation.x = -0.55;
        rightArm.pivot.rotation.z = 0;
        rightArm.elbow.rotation.x = -0.95;
        headGroup.rotation.x = Math.sin(t * 1.2) * 0.05;
      }
      headGroup.rotation.y = Math.sin(t * 0.9) * 0.12;
    } else if (behavior === 'typing') {
      // 阿哲：專注敲鍵盤測試 Prompt
      headGroup.rotation.x = 0.16 + Math.sin(t * 1.8) * 0.04;
      headGroup.rotation.y = Math.sin(t * 1.1) * 0.1;
      leftArm.pivot.rotation.x = -0.62 + Math.sin(t * 9) * 0.04;
      rightArm.pivot.rotation.x = -0.62 + Math.cos(t * 9) * 0.04;
      leftArm.elbow.rotation.x = -0.92;
      rightArm.elbow.rotation.x = -0.92;
    } else if (behavior === 'sleepy') {
      // 阿凱：若剛被點醒則坐得筆直，否則微微點頭打瞌睡
      if (animState.awakeTimer > 0) {
        animState.awakeTimer -= dt;
        torsoGroup.rotation.x = 0;
        headGroup.rotation.x = -0.04 + Math.sin(elapsed * 6) * 0.04;
        headGroup.rotation.y = Math.sin(elapsed * 3) * 0.15;
      } else {
        torsoGroup.rotation.x = 0.18 + Math.sin(t * 1.4) * 0.05;
        headGroup.rotation.x = 0.36 + Math.abs(Math.sin(t * 1.4)) * 0.18;
        leftEye.scale.y = 0.15;
        rightEye.scale.y = 0.15;
      }
    } else if (behavior === 'discussing') {
      headGroup.rotation.y = Math.sin(t * 1.5) * 0.25;
      headGroup.rotation.x = Math.sin(t * 3.0) * 0.07;
      rightArm.pivot.rotation.x = -0.6 + Math.sin(t * 2.5) * 0.12;
      rightArm.pivot.rotation.z = 0;
      rightArm.elbow.rotation.x = -0.88;
    } else {
      // 專心聽講與做筆記
      headGroup.rotation.x = 0.06 + Math.sin(t * 1.1) * 0.08;
      headGroup.rotation.y = Math.sin(t * 0.7) * 0.12;
      rightArm.pivot.rotation.x = -0.58;
      rightArm.pivot.rotation.z = 0;
      rightArm.elbow.rotation.x = -0.95 + Math.sin(t * 5) * 0.04;
    }
  }

  function triggerInteract() {
    if (behavior === 'sleepy') {
      animState.awakeTimer = 8.0;
      animState.waveTimer = 1.6;
    } else {
      animState.waveTimer = 2.2;
    }
  }

  // 為人物整體設定可點擊標記
  root.traverse((child) => {
    if (child.isMesh) {
      child.userData.interactiveRoot = root;
    }
  });

  root.userData = {
    type: 'character',
    characterId: id,
    name,
    roleTitle,
    behavior,
    updateAnimation,
    triggerInteract
  };

  return root;
}
