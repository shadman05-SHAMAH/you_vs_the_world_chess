import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { ChessColor, PlayerPreferences } from "../types/chess";
import {
  BACKGROUND_THEMES,
  LIGHTING_PRESETS,
  resolveBoardColors,
} from "../lib/customization";
import {
  getBoardPiecesFromFen,
  getKingSquareInCheck,
  getLegalMovesForSquare,
} from "../lib/chessHelpers";
import { createCoordSprite, getSquareTexture } from "../three/textures";
import { buildFunnyChessPiece } from "../three/funnyPieces";

interface ChessBoard3DProps {
  fen: string;
  canInteract: boolean;
  allowedColor: ChessColor | null;
  playerPerspective: ChessColor;
  lastMove: { from: string; to: string; color: ChessColor } | null;
  preferences: PlayerPreferences;
  onAttemptMove: (from: string, to: string) => void;
  onSelectSound?: () => void;
}

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

function squareToWorld(square: string): THREE.Vector3 {
  const fileIdx = FILES.indexOf(square[0]);
  const rankIdx = parseInt(square[1], 10) - 1; // 0..7
  // a1 at (-3.5, 0, +3.5), h8 at (+3.5, 0, -3.5)
  const x = fileIdx - 3.5;
  const z = 3.5 - rankIdx;
  return new THREE.Vector3(x, 0, z);
}

function worldToSquare(x: number, z: number): string | null {
  const fileIdx = Math.floor(x + 4);
  const rankIdx = Math.floor(4 - z);
  if (fileIdx < 0 || fileIdx > 7 || rankIdx < 0 || rankIdx > 7) return null;
  return `${FILES[fileIdx]}${rankIdx + 1}`;
}

export const ChessBoard3D: React.FC<ChessBoard3DProps> = ({
  fen,
  canInteract,
  allowedColor,
  playerPerspective,
  lastMove,
  preferences,
  onAttemptMove,
  onSelectSound,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Latest props in refs so event handlers always see live state without recreating renderer
  const propsRef = useRef({
    fen,
    canInteract,
    allowedColor,
    playerPerspective,
    lastMove,
    preferences,
    onAttemptMove,
    onSelectSound,
  });
  propsRef.current = {
    fen,
    canInteract,
    allowedColor,
    playerPerspective,
    lastMove,
    preferences,
    onAttemptMove,
    onSelectSound,
  };

  // Internal scene refs
  const sceneObjectsRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    boardGroup: THREE.Group;
    piecesGroup: THREE.Group;
    effectsGroup: THREE.Group;
    arrowGroup: THREE.Group;
    ambientLight: THREE.AmbientLight;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.DirectionalLight;
    pieceMeshes: Map<string, { group: THREE.Group; type: string; color: ChessColor }>;
    animatingPieces: Array<{
      group: THREE.Group;
      from: THREE.Vector3;
      to: THREE.Vector3;
      progress: number;
      duration: number;
      isCaptureGhost?: boolean;
    }>;
    selectedSquare: string | null;
    legalTargets: string[];
    hoveredSquare: string | null;
    dragging: {
      square: string;
      group: THREE.Group;
      startPos: THREE.Vector3;
      moved: boolean;
    } | null;
    rebuildVisuals: () => void;
    syncPieces: () => void;
    refreshHighlights: () => void;
    applyCameraAngle: () => void;
  } | null>(null);

  // Initialize Three.js Scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100,
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 5.5;
    controls.maxDistance = 16;
    controls.maxPolarAngle = Math.PI / 2 - 0.14;
    controls.minPolarAngle = 0.18;
    controls.target.set(0, 0.25, 0);

    const ambientLight = new THREE.AmbientLight("#ffffff", 0.55);
    const keyLight = new THREE.DirectionalLight("#fff6e5", 1.8);
    keyLight.position.set(5.5, 9.5, 6.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    const d = 5.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;

    const rimLight = new THREE.DirectionalLight("#38bdf8", 0.95);
    rimLight.position.set(-6, 5, -6);

    scene.add(ambientLight, keyLight, rimLight);

    const boardGroup = new THREE.Group();
    const piecesGroup = new THREE.Group();
    const effectsGroup = new THREE.Group();
    const arrowGroup = new THREE.Group();
    scene.add(boardGroup, piecesGroup, effectsGroup, arrowGroup);

    const raycaster = new THREE.Raycaster();
    const boardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const pointerNdc = new THREE.Vector2();

    const state = {
      scene,
      camera,
      renderer,
      controls,
      boardGroup,
      piecesGroup,
      effectsGroup,
      arrowGroup,
      ambientLight,
      keyLight,
      rimLight,
      pieceMeshes: new Map<string, { group: THREE.Group; type: string; color: ChessColor }>(),
      animatingPieces: [] as Array<{
        group: THREE.Group;
        from: THREE.Vector3;
        to: THREE.Vector3;
        progress: number;
        duration: number;
        isCaptureGhost?: boolean;
      }>,
      selectedSquare: null as string | null,
      legalTargets: [] as string[],
      hoveredSquare: null as string | null,
      dragging: null as {
        square: string;
        group: THREE.Group;
        startPos: THREE.Vector3;
        moved: boolean;
      } | null,
      rebuildVisuals: () => {},
      syncPieces: () => {},
      refreshHighlights: () => {},
      applyCameraAngle: () => {},
    };

    const clearGroup = (grp: THREE.Group) => {
      while (grp.children.length > 0) {
        grp.remove(grp.children[0]);
      }
    };

    state.applyCameraAngle = () => {
      const { preferences: prefs, playerPerspective: persp } = propsRef.current;
      let view = prefs.cameraAngle;
      if (view === "auto") view = persp === "b" ? "black" : "white";

      if (view === "top") {
        camera.position.set(0, 11.2, 0.01);
      } else if (view === "black") {
        camera.position.set(0, 7.6, -7.8);
      } else {
        camera.position.set(0, 7.6, 7.8);
      }
      controls.target.set(0, 0.25, 0);
      controls.update();
    };

    state.rebuildVisuals = () => {
      const { preferences: prefs } = propsRef.current;
      const bg = BACKGROUND_THEMES[prefs.backgroundTheme];
      scene.background = new THREE.Color(bg.bgHex);
      scene.fog = new THREE.FogExp2(bg.fogHex, 0.025);

      const light = LIGHTING_PRESETS[prefs.lightingPreset];
      ambientLight.intensity = light.ambient;
      keyLight.color.set(light.keyColor);
      keyLight.intensity = light.keyIntensity;
      rimLight.color.set(light.rimColor);
      rimLight.intensity = light.rimIntensity;

      clearGroup(boardGroup);
      const boardColors = resolveBoardColors(prefs);

      // Outer pedestal frame
      const frameMesh = new THREE.Mesh(
        new THREE.BoxGeometry(8.9, 0.36, 8.9),
        new THREE.MeshStandardMaterial({
          color: boardColors.trim,
          roughness: 0.45,
          metalness: 0.15,
        }),
      );
      frameMesh.position.y = -0.2;
      frameMesh.receiveShadow = true;
      frameMesh.castShadow = true;
      boardGroup.add(frameMesh);

      const lightTex = getSquareTexture(prefs.boardTexture, boardColors.light);
      const darkTex = getSquareTexture(prefs.boardTexture, boardColors.dark);
      const lightMat = new THREE.MeshStandardMaterial({ map: lightTex, roughness: 0.5 });
      const darkMat = new THREE.MeshStandardMaterial({ map: darkTex, roughness: 0.5 });
      const sqGeo = new THREE.BoxGeometry(1, 0.06, 1);

      for (let rank = 1; rank <= 8; rank++) {
        for (let f = 0; f < 8; f++) {
          const isLight = (rank + f) % 2 === 0; // a1 is dark (rank=1,f=0 => odd? Wait: standard chess a1 is dark! rank 1 + f 0 = 1 (odd -> dark); h1 rank 1 + f 7 = 8 (even -> light)!)
          const sq = new THREE.Mesh(sqGeo, (rank + f) % 2 === 0 ? lightMat : darkMat);
          const pos = squareToWorld(`${FILES[f]}${rank}`);
          sq.position.set(pos.x, -0.025, pos.z);
          sq.receiveShadow = true;
          boardGroup.add(sq);
          void isLight;
        }
      }

      // File and rank labels along edges
      for (let i = 0; i < 8; i++) {
        const fileBottom = createCoordSprite(FILES[i].toUpperCase());
        fileBottom.position.set(i - 3.5, 0.06, 4.24);
        const fileTop = createCoordSprite(FILES[i].toUpperCase());
        fileTop.position.set(i - 3.5, 0.06, -4.24);
        const rankLeft = createCoordSprite(String(i + 1));
        rankLeft.position.set(-4.24, 0.06, 3.5 - i);
        const rankRight = createCoordSprite(String(i + 1));
        rankRight.position.set(4.24, 0.06, 3.5 - i);
        boardGroup.add(fileBottom, fileTop, rankLeft, rankRight);
      }
    };

    state.refreshHighlights = () => {
      clearGroup(effectsGroup);
      clearGroup(arrowGroup);

      const { lastMove: lm, fen: currentFen } = propsRef.current;

      const addSquareGlow = (square: string, hex: string, opacity: number, y = 0.015) => {
        const pos = squareToWorld(square);
        const plane = new THREE.Mesh(
          new THREE.PlaneGeometry(0.94, 0.94),
          new THREE.MeshBasicMaterial({
            color: hex,
            transparent: true,
            opacity,
            depthWrite: false,
          }),
        );
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(pos.x, y, pos.z);
        effectsGroup.add(plane);
      };

      // Last move highlight + glowing directional arrow (Blue for White, Orange for Black)
      if (lm) {
        const arrowColor = lm.color === "w" ? "#38bdf8" : "#fb923c";
        addSquareGlow(lm.from, arrowColor, 0.34, 0.012);
        addSquareGlow(lm.to, arrowColor, 0.44, 0.013);

        const fromPos = squareToWorld(lm.from);
        const toPos = squareToWorld(lm.to);
        const dir = new THREE.Vector3().subVectors(toPos, fromPos);
        const len = dir.length();
        if (len > 0.1) {
          const norm = dir.clone().normalize();
          const start = fromPos.clone().addScaledVector(norm, 0.18);
          const end = toPos.clone().addScaledVector(norm, -0.26);
          const shaftLen = Math.max(0.1, start.distanceTo(end));

          const arrowMat = new THREE.MeshStandardMaterial({
            color: arrowColor,
            emissive: arrowColor,
            emissiveIntensity: 0.75,
            roughness: 0.25,
            transparent: true,
            opacity: 0.92,
          });

          const shaft = new THREE.Mesh(
            new THREE.CylinderGeometry(0.055, 0.055, shaftLen, 12),
            arrowMat,
          );
          const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
          shaft.position.set(mid.x, 0.11, mid.z);
          shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), norm);
          arrowGroup.add(shaft);

          const head = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 14), arrowMat);
          const headPos = toPos.clone().addScaledVector(norm, -0.14);
          head.position.set(headPos.x, 0.11, headPos.z);
          head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), norm);
          arrowGroup.add(head);
        }
      }

      // King in check pulsing square
      const checkSq = getKingSquareInCheck(currentFen);
      if (checkSq) {
        addSquareGlow(checkSq, "#ef4444", 0.56, 0.017);
      }

      // Selected square
      if (state.selectedSquare) {
        addSquareGlow(state.selectedSquare, "#22d3ee", 0.5, 0.018);
      }

      // Hovered square
      if (state.hoveredSquare && state.hoveredSquare !== state.selectedSquare) {
        addSquareGlow(state.hoveredSquare, "#facc15", 0.24, 0.016);
      }

      // Legal destination indicators
      const occupiedSquares = new Set(getBoardPiecesFromFen(currentFen).map((p) => p.square));
      for (const targetSq of state.legalTargets) {
        const pos = squareToWorld(targetSq);
        const isCapture = occupiedSquares.has(targetSq);
        const ring = new THREE.Mesh(
          isCapture
            ? new THREE.RingGeometry(0.32, 0.44, 24)
            : new THREE.CircleGeometry(0.16, 20),
          new THREE.MeshBasicMaterial({
            color: isCapture ? "#fb7185" : "#34d399",
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pos.x, 0.022, pos.z);
        effectsGroup.add(ring);
      }
    };

    state.syncPieces = () => {
      const { fen: currentFen, preferences: prefs, lastMove: lm } = propsRef.current;
      const desired = getBoardPiecesFromFen(currentFen);
      const speedMult =
        prefs.animationSpeed === "reduced"
          ? 0.01
          : prefs.animationSpeed === "snappy"
            ? 0.16
            : 0.34;

      const prevMap = state.pieceMeshes;
      const nextMap = new Map<string, { group: THREE.Group; type: string; color: ChessColor }>();

      // If lastMove matches a moved piece, smoothly animate from lm.from -> lm.to
      const movedFromPiece = lm ? prevMap.get(lm.from) : undefined;
      const capturedAtTarget = lm ? prevMap.get(lm.to) : undefined;

      if (capturedAtTarget && lm && speedMult > 0.05) {
        // Knock-away capture ghost animation!
        const ghost = capturedAtTarget.group;
        const start = ghost.position.clone();
        const escapeDir = start
          .clone()
          .sub(squareToWorld(lm.from))
          .normalize()
          .multiplyScalar(2.4);
        state.animatingPieces.push({
          group: ghost,
          from: start,
          to: start.clone().add(escapeDir).add(new THREE.Vector3(0, 1.5, 0)),
          progress: 0,
          duration: speedMult * 1.1,
          isCaptureGhost: true,
        });
        prevMap.delete(lm.to);
      }

      // Clear existing static meshes (keep animating capture ghosts)
      const ghostSet = new Set(
        state.animatingPieces.filter((a) => a.isCaptureGhost).map((a) => a.group),
      );
      for (const child of [...piecesGroup.children]) {
        if (!ghostSet.has(child as THREE.Group)) {
          piecesGroup.remove(child);
        }
      }

      for (const p of desired) {
        const pieceGroup = buildFunnyChessPiece(p.type, p.color, prefs);
        const targetPos = squareToWorld(p.square);

        if (
          lm &&
          p.square === lm.to &&
          movedFromPiece &&
          movedFromPiece.color === p.color &&
          speedMult > 0.05
        ) {
          const fromPos = squareToWorld(lm.from);
          pieceGroup.position.copy(fromPos);
          state.animatingPieces.push({
            group: pieceGroup,
            from: fromPos,
            to: targetPos,
            progress: 0,
            duration: speedMult,
          });
        } else {
          pieceGroup.position.copy(targetPos);
        }

        piecesGroup.add(pieceGroup);
        nextMap.set(p.square, { group: pieceGroup, type: p.type, color: p.color });
      }

      state.pieceMeshes = nextMap;
      state.selectedSquare = null;
      state.legalTargets = [];
      state.refreshHighlights();
    };

    const getBoardPointFromPointer = (ev: PointerEvent): THREE.Vector3 | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hit = new THREE.Vector3();
      const ok = raycaster.ray.intersectPlane(boardPlane, hit);
      return ok ? hit : null;
    };

    const isMovableSquare = (sq: string): boolean => {
      const { canInteract: interact, allowedColor: allowed } = propsRef.current;
      if (!interact || !allowed) return false;
      const piece = state.pieceMeshes.get(sq);
      return Boolean(piece && piece.color === allowed);
    };

    const handlePointerDown = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      const point = getBoardPointFromPointer(ev);
      if (!point) return;
      const sq = worldToSquare(point.x, point.z);
      if (!sq) return;

      // If a legal destination was clicked while another piece is selected -> execute move!
      if (state.selectedSquare && state.legalTargets.includes(sq)) {
        const from = state.selectedSquare;
        state.selectedSquare = null;
        state.legalTargets = [];
        state.refreshHighlights();
        propsRef.current.onAttemptMove(from, sq);
        return;
      }

      if (isMovableSquare(sq)) {
        const entry = state.pieceMeshes.get(sq)!;
        const legal = getLegalMovesForSquare(propsRef.current.fen, sq);
        state.selectedSquare = sq;
        state.legalTargets = legal;
        propsRef.current.onSelectSound?.();
        state.refreshHighlights();

        // Begin click-and-drag!
        controls.enabled = false;
        state.dragging = {
          square: sq,
          group: entry.group,
          startPos: squareToWorld(sq),
          moved: false,
        };
      } else if (state.selectedSquare) {
        state.selectedSquare = null;
        state.legalTargets = [];
        state.refreshHighlights();
      }
    };

    const handlePointerMove = (ev: PointerEvent) => {
      const point = getBoardPointFromPointer(ev);
      if (!point) return;
      const sq = worldToSquare(point.x, point.z);

      if (state.dragging) {
        const drag = state.dragging;
        const dist = Math.hypot(point.x - drag.startPos.x, point.z - drag.startPos.z);
        if (dist > 0.12) drag.moved = true;
        drag.group.position.set(
          THREE.MathUtils.clamp(point.x, -4.1, 4.1),
          0.55,
          THREE.MathUtils.clamp(point.z, -4.1, 4.1),
        );
        if (state.hoveredSquare !== sq) {
          state.hoveredSquare = sq;
          state.refreshHighlights();
        }
        return;
      }

      const nextHover = sq && (isMovableSquare(sq) || state.legalTargets.includes(sq)) ? sq : null;
      if (nextHover !== state.hoveredSquare) {
        state.hoveredSquare = nextHover;
        renderer.domElement.style.cursor = nextHover ? "pointer" : "grab";
        state.refreshHighlights();
      }
    };

    const handlePointerUp = (ev: PointerEvent) => {
      if (!state.dragging) return;
      const drag = state.dragging;
      state.dragging = null;
      controls.enabled = true;

      const point = getBoardPointFromPointer(ev);
      const dropSq = point ? worldToSquare(point.x, point.z) : null;

      if (drag.moved && dropSq && state.legalTargets.includes(dropSq)) {
        drag.group.position.copy(squareToWorld(dropSq));
        state.selectedSquare = null;
        state.legalTargets = [];
        state.refreshHighlights();
        propsRef.current.onAttemptMove(drag.square, dropSq);
      } else {
        // Snap back cleanly so user can still click a target square
        drag.group.position.copy(drag.startPos);
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);

    sceneObjectsRef.current = state;
    state.rebuildVisuals();
    state.syncPieces();
    state.applyCameraAngle();

    const clock = new THREE.Clock();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);

      // Hover bounce on movable piece
      state.pieceMeshes.forEach((entry, sq) => {
        if (state.dragging?.square === sq) return;
        const isAnimating = state.animatingPieces.some((a) => a.group === entry.group);
        if (isAnimating) return;
        const targetY =
          state.selectedSquare === sq ? 0.16 : state.hoveredSquare === sq ? 0.09 : 0;
        entry.group.position.y = THREE.MathUtils.lerp(entry.group.position.y, targetY, 0.18);
      });

      // Piece glide + capture ghost animations
      for (let i = state.animatingPieces.length - 1; i >= 0; i--) {
        const anim = state.animatingPieces[i];
        anim.progress += dt / Math.max(0.01, anim.duration);
        const t = Math.min(1, anim.progress);
        const ease = 1 - Math.pow(1 - t, 3);
        anim.group.position.lerpVectors(anim.from, anim.to, ease);

        if (anim.isCaptureGhost) {
          anim.group.rotation.x += dt * 7;
          anim.group.rotation.z += dt * 5;
          const s = Math.max(0.01, 1 - ease);
          anim.group.scale.setScalar(s);
          if (t >= 1) {
            piecesGroup.remove(anim.group);
            state.animatingPieces.splice(i, 1);
          }
        } else {
          anim.group.position.y += Math.sin(t * Math.PI) * 0.55;
          if (t >= 1) {
            anim.group.position.copy(anim.to);
            state.animatingPieces.splice(i, 1);
          }
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneObjectsRef.current = null;
    };
  }, []);

  // React to board/lighting/piece style updates
  useEffect(() => {
    const s = sceneObjectsRef.current;
    if (!s) return;
    s.rebuildVisuals();
    s.syncPieces();
  }, [
    preferences.boardTheme,
    preferences.boardTexture,
    preferences.customLightSquare,
    preferences.customDarkSquare,
    preferences.customBoardTrim,
    preferences.pieceDesign,
    preferences.expression,
    preferences.pieceColorTheme,
    preferences.customWhitePiece,
    preferences.customBlackPiece,
    preferences.pieceMaterial,
    preferences.characterTheme,
    preferences.backgroundTheme,
    preferences.lightingPreset,
  ]);

  // React to FEN / lastMove changes
  useEffect(() => {
    sceneObjectsRef.current?.syncPieces();
  }, [fen, lastMove?.from, lastMove?.to, lastMove?.color]);

  // React to camera preset or perspective changes
  useEffect(() => {
    sceneObjectsRef.current?.applyCameraAngle();
  }, [preferences.cameraAngle, playerPerspective]);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full min-h-[420px] select-none overflow-hidden rounded-2xl border border-white/10 bg-black shadow-2xl shadow-black/90"
      data-testid="chessboard-3d"
    />
  );
};
