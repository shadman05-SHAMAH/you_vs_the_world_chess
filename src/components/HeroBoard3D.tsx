import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { DEFAULT_PREFERENCES } from "../lib/customization";
import { buildFunnyChessPiece } from "../three/funnyPieces";
import { createWorldGlobeTexture, getSquareTexture } from "../three/textures";

/**
 * Cinematic Landing Page 3D Preview:
 * Features an atmospheric chessboard, a spinning glowing World globe at the far end,
 * and a funny-faced Pawn advancing to the 8th rank beneath a hovering golden Queen crown.
 */
export const HeroBoard3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2("#030305", 0.045);

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      60,
    );
    camera.position.set(4.5, 4.4, 6.2);
    camera.lookAt(0, 1.0, -0.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight("#b8d4ff", 0.55);
    const key = new THREE.DirectionalLight("#fff5dc", 2.0);
    key.position.set(5, 8, 5);
    key.castShadow = true;
    const blueRim = new THREE.PointLight("#38bdf8", 3.5, 16);
    blueRim.position.set(-3, 3.2, -3.5);
    const goldRim = new THREE.PointLight("#facc15", 2.4, 12);
    goldRim.position.set(1.5, 2.8, 2.5);
    scene.add(ambient, key, blueRim, goldRim);

    const boardGroup = new THREE.Group();
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 0.3, 8.6),
      new THREE.MeshStandardMaterial({ color: "#060608", roughness: 0.35, metalness: 0.35 }),
    );
    frame.position.y = -0.17;
    frame.receiveShadow = true;
    boardGroup.add(frame);

    const lightTex = getSquareTexture("matte_stone", "#3b3e47");
    const darkTex = getSquareTexture("matte_stone", "#101116");
    const lightMat = new THREE.MeshStandardMaterial({ map: lightTex, roughness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ map: darkTex, roughness: 0.55 });
    const sqGeo = new THREE.BoxGeometry(1, 0.05, 1);

    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const sq = new THREE.Mesh(sqGeo, (r + f) % 2 === 0 ? lightMat : darkMat);
        sq.position.set(f - 3.5, -0.02, 3.5 - r);
        sq.receiveShadow = true;
        boardGroup.add(sq);
      }
    }
    scene.add(boardGroup);

    // Glowing World Globe hovering above the opponent's back rank
    const globeMat = new THREE.MeshStandardMaterial({
      map: createWorldGlobeTexture(),
      roughness: 0.35,
      metalness: 0.1,
      emissive: new THREE.Color("#0284c7"),
      emissiveIntensity: 0.22,
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(1.35, 36, 36), globeMat);
    globe.position.set(0, 2.4, -3.2);
    globe.castShadow = true;
    scene.add(globe);

    const orbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.025, 12, 64),
      new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.55 }),
    );
    orbitRing.position.copy(globe.position);
    orbitRing.rotation.x = Math.PI / 2.6;
    scene.add(orbitRing);

    // World's guardians flanking the globe
    const worldRook = buildFunnyChessPiece("r", "b", DEFAULT_PREFERENCES);
    worldRook.position.set(-2.5, 0, -2.5);
    const worldKnight = buildFunnyChessPiece("n", "b", DEFAULT_PREFERENCES);
    worldKnight.position.set(2.5, 0, -2.5);
    scene.add(worldRook, worldKnight);

    // Heroic White Pawn at e7/e8 cusp, foreshadowing its Queen transformation!
    const heroPawn = buildFunnyChessPiece("p", "w", {
      ...DEFAULT_PREFERENCES,
      pieceColorTheme: "ivory_obsidian",
      expression: "dramatic",
    });
    heroPawn.scale.setScalar(1.25);
    heroPawn.position.set(0.5, 0, -1.5);
    scene.add(heroPawn);

    // Translucent golden Queen crown hologram floating above the Pawn
    const holoQueen = buildFunnyChessPiece("q", "w", {
      ...DEFAULT_PREFERENCES,
      pieceColorTheme: "gold_cobalt",
      pieceMaterial: "metallic",
    });
    holoQueen.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
        const cloned = m.clone();
        cloned.transparent = true;
        cloned.opacity = 0.34;
        cloned.emissive = new THREE.Color("#facc15");
        cloned.emissiveIntensity = 0.65;
        (obj as THREE.Mesh).material = cloned;
      }
    });
    holoQueen.scale.setScalar(1.22);
    holoQueen.position.set(0.5, 0.9, -2.5);
    scene.add(holoQueen);

    // Promotion path glow beam
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(0.92, 0.92),
      new THREE.MeshBasicMaterial({
        color: "#facc15",
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
      }),
    );
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(0.5, 0.02, -2.5);
    scene.add(beam);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      globe.rotation.y = t * 0.25;
      orbitRing.rotation.z = t * 0.35;
      heroPawn.position.y = Math.abs(Math.sin(t * 2.1)) * 0.08;
      holoQueen.position.y = 1.05 + Math.sin(t * 1.8) * 0.14;
      holoQueen.rotation.y = Math.PI + t * 0.6;

      camera.position.x = Math.sin(t * 0.22) * 1.2 + 3.2;
      camera.position.z = Math.cos(t * 0.22) * 1.0 + 5.6;
      camera.lookAt(0, 1.0, -0.7);

      renderer.render(scene, camera);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="h-full w-full min-h-[360px] overflow-hidden rounded-3xl border border-white/10 bg-black shadow-2xl shadow-black/80"
    />
  );
};
