import * as THREE from "three";
import type {
  ChessColor,
  PieceType,
  PlayerPreferences,
} from "../types/chess";
import { resolvePieceColors } from "../lib/customization";

function createPieceMaterial(
  colorHex: string,
  materialType: PlayerPreferences["pieceMaterial"],
): THREE.MeshStandardMaterial {
  const map: Record<
    PlayerPreferences["pieceMaterial"],
    { roughness: number; metalness: number }
  > = {
    satin: { roughness: 0.35, metalness: 0.14 },
    glossy: { roughness: 0.12, metalness: 0.2 },
    metallic: { roughness: 0.22, metalness: 0.78 },
    matte: { roughness: 0.8, metalness: 0.04 },
  };
  const cfg = map[materialType];
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: cfg.roughness,
    metalness: cfg.metalness,
  });
}

function addFunnyFace(
  headGroup: THREE.Group,
  type: PieceType,
  color: ChessColor,
  prefs: PlayerPreferences,
  headRadius: number,
  yOffset: number,
  zOffset: number,
) {
  const face = new THREE.Group();
  face.position.set(0, yOffset, zOffset);

  const isGolem = prefs.characterTheme === "stone_golems";
  const isClown = prefs.characterTheme === "cosmic_clowns";

  const scleraMat = new THREE.MeshStandardMaterial({
    color: isGolem ? "#fde047" : "#ffffff",
    emissive: isGolem ? new THREE.Color("#f59e0b") : new THREE.Color("#000000"),
    emissiveIntensity: isGolem ? 0.5 : 0,
    roughness: 0.2,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: "#090d16",
    roughness: 0.15,
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: color === "w" ? "#334155" : "#e2e8f0",
    roughness: 0.5,
  });
  const mouthMat = new THREE.MeshStandardMaterial({
    color: "#1e1b2e",
    roughness: 0.6,
  });

  const eyeRadius = headRadius * (prefs.expression === "goofy" ? 0.26 : 0.22);
  const eyeGeo = new THREE.SphereGeometry(eyeRadius, 12, 12);
  const pupilGeo = new THREE.SphereGeometry(eyeRadius * 0.52, 10, 10);

  const leftEye = new THREE.Mesh(eyeGeo, scleraMat);
  const rightEye = new THREE.Mesh(eyeGeo, scleraMat);
  const eyeSpacing = headRadius * 0.36;

  // Goofy asymmetric eye sizes for knights/pawns/chaotic mode
  if (prefs.expression === "goofy" || prefs.expression === "chaotic" || type === "n" || type === "p") {
    leftEye.scale.setScalar(1.16);
    rightEye.scale.setScalar(0.9);
  }

  leftEye.position.set(-eyeSpacing, 0.03, 0);
  rightEye.position.set(eyeSpacing, 0.03, 0);

  const leftPupil = new THREE.Mesh(pupilGeo, pupilMat);
  const rightPupil = new THREE.Mesh(pupilGeo, pupilMat);

  // Pupil offsets create hilarious personalities!
  let lpX = 0;
  let lpY = 0;
  let rpX = 0;
  let rpY = 0;
  if (prefs.expression === "goofy" || type === "n") {
    // Cross-eyed / derpy outward look
    lpX = type === "n" ? -0.02 : 0.025;
    rpX = type === "n" ? 0.025 : -0.015;
    lpY = 0.015;
    rpY = -0.012;
  } else if (type === "b") {
    // Suspicious side-eye
    lpX = 0.03;
    rpX = 0.03;
  } else if (prefs.expression === "chaotic") {
    lpY = 0.025;
    rpY = -0.022;
  }

  leftPupil.position.set(lpX, lpY, eyeRadius * 0.72);
  rightPupil.position.set(rpX, rpY, eyeRadius * 0.72);
  leftEye.add(leftPupil);
  rightEye.add(rightPupil);
  face.add(leftEye, rightEye);

  // Eyebrows based on piece personality + expression
  const browGeo = new THREE.BoxGeometry(eyeRadius * 2.1, eyeRadius * 0.48, eyeRadius * 0.45);
  const leftBrow = new THREE.Mesh(browGeo, browMat);
  const rightBrow = new THREE.Mesh(browGeo, browMat);
  leftBrow.position.set(-eyeSpacing, eyeRadius * 1.45, 0.02);
  rightBrow.position.set(eyeSpacing, eyeRadius * 1.45, 0.02);

  if (type === "r" || type === "q" || prefs.expression === "dramatic") {
    // Grumpy / fierce furrowed brows
    leftBrow.rotation.z = -0.35;
    rightBrow.rotation.z = 0.35;
  } else if (type === "b") {
    // Skeptical one-raised eyebrow
    leftBrow.rotation.z = 0.08;
    rightBrow.position.y += 0.035;
    rightBrow.rotation.z = -0.22;
  } else if (type === "p" || prefs.expression === "goofy") {
    // Confused tilted brows
    leftBrow.rotation.z = 0.32;
    rightBrow.rotation.z = -0.25;
  } else {
    // Chill
    leftBrow.rotation.z = 0.06;
    rightBrow.rotation.z = -0.06;
  }
  face.add(leftBrow, rightBrow);

  // Clown / goofy nose accent
  if (isClown || type === "n") {
    const noseMat = new THREE.MeshStandardMaterial({
      color: isClown ? "#f43f5e" : color === "w" ? "#e2d4b7" : "#3b4254",
      roughness: 0.3,
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 0.62, 10, 10), noseMat);
    nose.position.set(0, -eyeRadius * 0.55, 0.04);
    face.add(nose);
  }

  // King's ridiculous royal mustache!
  if (type === "k") {
    const stacheGeo = new THREE.BoxGeometry(eyeRadius * 2.2, eyeRadius * 0.55, eyeRadius * 0.45);
    const stacheL = new THREE.Mesh(stacheGeo, browMat);
    const stacheR = new THREE.Mesh(stacheGeo, browMat);
    stacheL.position.set(-eyeSpacing * 0.72, -eyeRadius * 1.15, 0.03);
    stacheR.position.set(eyeSpacing * 0.72, -eyeRadius * 1.15, 0.03);
    stacheL.rotation.z = 0.28;
    stacheR.rotation.z = -0.28;
    face.add(stacheL, stacheR);
  }

  // Mouths
  if (type === "p" || prefs.expression === "chaotic") {
    // Confused "O" mouth
    const oMouth = new THREE.Mesh(
      new THREE.TorusGeometry(eyeRadius * 0.55, eyeRadius * 0.18, 8, 16),
      mouthMat,
    );
    oMouth.position.set(0, -eyeRadius * 1.45, 0.02);
    face.add(oMouth);
  } else if (type === "n") {
    // Goofy grin with buck tooth!
    const grin = new THREE.Mesh(
      new THREE.BoxGeometry(eyeRadius * 2.4, eyeRadius * 0.45, eyeRadius * 0.35),
      mouthMat,
    );
    grin.position.set(0, -eyeRadius * 1.4, 0.03);
    const tooth = new THREE.Mesh(
      new THREE.BoxGeometry(eyeRadius * 0.65, eyeRadius * 0.55, eyeRadius * 0.38),
      new THREE.MeshStandardMaterial({ color: "#ffffff" }),
    );
    tooth.position.set(eyeRadius * 0.35, -eyeRadius * 1.5, 0.04);
    face.add(grin, tooth);
  } else if (type === "r") {
    // Grumpy frown bar
    const frown = new THREE.Mesh(
      new THREE.BoxGeometry(eyeRadius * 2.4, eyeRadius * 0.42, eyeRadius * 0.35),
      mouthMat,
    );
    frown.position.set(0, -eyeRadius * 1.45, 0.02);
    frown.rotation.z = 0.08;
    face.add(frown);
  } else {
    // Smirk / smile arc
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(eyeRadius * 0.85, eyeRadius * 0.18, 8, 16, Math.PI),
      mouthMat,
    );
    smile.position.set(0, -eyeRadius * 1.15, 0.02);
    smile.rotation.z = Math.PI;
    face.add(smile);
  }

  headGroup.add(face);
}

export function buildFunnyChessPiece(
  type: PieceType,
  color: ChessColor,
  prefs: PlayerPreferences,
): THREE.Group {
  const group = new THREE.Group();
  const { white, black } = resolvePieceColors(prefs);
  const mainHex = color === "w" ? white : black;
  const accentHex =
    prefs.characterTheme === "cosmic_clowns"
      ? color === "w"
        ? "#38bdf8"
        : "#fb7185"
      : color === "w"
        ? "#f59e0b"
        : "#94a3b8";

  const mat = createPieceMaterial(mainHex, prefs.pieceMaterial);
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.25,
    metalness: 0.65,
  });

  const chunky = prefs.pieceDesign === "chunky_toon" ? 1.14 : prefs.pieceDesign === "sleek_modern" ? 0.9 : 1.0;

  // Base pedestal shared by all pieces (recognizable chess silhouette foundation)
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * chunky, 0.34 * chunky, 0.12, 24),
    mat,
  );
  base.position.y = 0.06;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.24 * chunky, 0.035, 10, 24),
    accentMat,
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.12;
  group.add(collar);

  const headGroup = new THREE.Group();

  if (type === "p") {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14 * chunky, 0.23 * chunky, 0.32, 20),
      mat,
    );
    body.position.y = 0.28;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19 * chunky, 20, 18), mat);
    head.position.y = 0.54;
    head.castShadow = true;
    headGroup.add(head);
    addFunnyFace(headGroup, "p", color, prefs, 0.19 * chunky, 0.54, 0.17 * chunky);
  } else if (type === "r") {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22 * chunky, 0.26 * chunky, 0.46, 20),
      mat,
    );
    body.position.y = 0.35;
    body.castShadow = true;
    group.add(body);

    const crownRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25 * chunky, 0.23 * chunky, 0.14, 20),
      mat,
    );
    crownRim.position.y = 0.62;
    crownRim.castShadow = true;
    group.add(crownRim);

    // 4 Battlement merlons
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.11), mat);
      merlon.position.set(
        Math.cos(angle) * 0.17 * chunky,
        0.72,
        Math.sin(angle) * 0.17 * chunky,
      );
      merlon.castShadow = true;
      group.add(merlon);
    }

    addFunnyFace(headGroup, "r", color, prefs, 0.22 * chunky, 0.46, 0.22 * chunky);
  } else if (type === "n") {
    // Classic angled horse body + goofy snout & ears
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * chunky, 0.25 * chunky, 0.36, 18),
      mat,
    );
    body.position.y = 0.3;
    body.castShadow = true;
    group.add(body);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.22 * chunky, 0.34, 0.26 * chunky), mat);
    neck.position.set(0, 0.56, 0.03);
    neck.rotation.x = 0.25;
    neck.castShadow = true;
    group.add(neck);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2 * chunky, 0.16, 0.26 * chunky), mat);
    snout.position.set(0, 0.58, 0.2);
    snout.rotation.x = 0.18;
    snout.castShadow = true;
    group.add(snout);

    // Ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 8), mat);
      ear.position.set(side * 0.08 * chunky, 0.78, 0.02);
      ear.rotation.z = -side * 0.22;
      group.add(ear);
    }

    // Mohawks / mane ridge
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.12), accentMat);
    mane.position.set(0, 0.6, -0.11);
    group.add(mane);

    addFunnyFace(headGroup, "n", color, prefs, 0.19 * chunky, 0.63, 0.26 * chunky);
  } else if (type === "b") {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15 * chunky, 0.25 * chunky, 0.5, 20),
      mat,
    );
    body.position.y = 0.37;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18 * chunky, 20, 18), mat);
    head.scale.set(1, 1.35, 1);
    head.position.y = 0.71;
    head.castShadow = true;
    group.add(head);

    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), accentMat);
    finial.position.y = 0.96;
    group.add(finial);

    addFunnyFace(headGroup, "b", color, prefs, 0.18 * chunky, 0.7, 0.17 * chunky);
  } else if (type === "q") {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * chunky, 0.27 * chunky, 0.6, 22),
      mat,
    );
    body.position.y = 0.42;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2 * chunky, 20, 18), mat);
    head.position.y = 0.8;
    head.castShadow = true;
    group.add(head);

    // Regal spiked crown
    const tiara = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * chunky, 0.16 * chunky, 0.14, 16), accentMat);
    tiara.position.y = 0.96;
    group.add(tiara);

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 10), accentMat);
      jewel.position.set(Math.cos(a) * 0.18 * chunky, 1.05, Math.sin(a) * 0.18 * chunky);
      group.add(jewel);
    }

    addFunnyFace(headGroup, "q", color, prefs, 0.2 * chunky, 0.8, 0.19 * chunky);
  } else if (type === "k") {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * chunky, 0.28 * chunky, 0.68, 22),
      mat,
    );
    body.position.y = 0.46;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21 * chunky, 20, 18), mat);
    head.position.y = 0.87;
    head.castShadow = true;
    group.add(head);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * chunky, 0.18 * chunky, 0.15, 18), accentMat);
    crown.position.y = 1.04;
    group.add(crown);

    // Royal cross
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.19, 0.05), accentMat);
    crossV.position.y = 1.2;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.05), accentMat);
    crossH.position.y = 1.22;
    group.add(crossV, crossH);

    addFunnyFace(headGroup, "k", color, prefs, 0.21 * chunky, 0.87, 0.2 * chunky);
  }

  group.add(headGroup);

  // Face opposing side across the board: White pieces face -Z, Black pieces face +Z
  group.rotation.y = color === "w" ? Math.PI : 0;

  return group;
}
