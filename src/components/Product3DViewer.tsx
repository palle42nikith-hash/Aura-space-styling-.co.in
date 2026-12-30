import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  buildSharedGarmentRig,
  createConcreteBackdropTexture,
  createRoomMaterials,
  createShowroomLights,
  isSoftwareWebGL,
} from '../lib/garment3d';
import { GarmentColor, Product, ProductVariation } from '../types';

interface Product3DViewerProps {
  product: Product;
  variation?: ProductVariation;
  colorOverride?: GarmentColor;
  className?: string;
}

const FIXED_POS: [number, number, number] = [0, -0.02, 2.38];
const FIXED_TARGET: [number, number, number] = [0, -0.04, 0];

/**
 * Interactive showroom 3D product viewer powered by the exact same shared garment rig
 * as ClosetMode3D — true alpha-cutout ink decals, cotton-weave normal shading, zero boxy edges.
 */
export function Product3DViewer({
  product,
  variation,
  colorOverride,
  className = '',
}: Product3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  const activeColor = colorOverride || product.baseColor;
  const activePlacement = variation?.printPlacement || product.printPlacement;
  const activeLayout = variation?.layoutStyle || product.layoutStyle;
  const activeBounds = variation?.printZoneBounds;
  const activeTint = variation?.tintFilter;
  const activeFrontUrl =
    variation && !variation.isDefault
      ? variation.printPlacement === 'front'
        ? variation.frontArtwork || variation.heroImage || product.heroImage
        : undefined
      : product.printPlacement === 'front'
      ? product.heroImage
      : undefined;
  const activeBackUrl =
    variation && !variation.isDefault
      ? variation.printPlacement === 'back'
        ? variation.backArtwork || variation.heroImage || product.heroImage
        : undefined
      : product.printPlacement === 'back'
      ? product.heroImage
      : undefined;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const softwareGl = isSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !softwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(softwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !softwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 420, container.clientHeight || 520);
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111114);
    scene.fog = new THREE.FogExp2(0x111114, 0.07);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.24;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 420) / (container.clientHeight || 520),
      0.1,
      20
    );
    camera.position.set(...FIXED_POS);
    camera.lookAt(...FIXED_TARGET);

    const { warmLight, rimLight, backWarmRim } = createShowroomLights(scene, softwareGl);
    warmLight.position.set(-2.35, 2.35, 3.1);
    warmLight.target.position.set(0, 0, 0);
    rimLight.position.set(2.25, 0.85, -1.75);
    backWarmRim.position.set(-2.35, 0.75, -1.65);
    const roomMaterials = createRoomMaterials();
    const concreteTex = createConcreteBackdropTexture();

    const backWallMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.94,
      metalness: 0.03,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), backWallMat);
    backWall.position.set(0, 0.35, -1.65);
    scene.add(backWall);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), roomMaterials.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.95;
    scene.add(floor);

    // Shared photorealistic 3D garment rig with true transparent alpha cutout & cotton weave shading
    const rig = buildSharedGarmentRig({
      maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
      isSoftwareGl: softwareGl,
      initialColor: activeColor,
      torsoSegU: 48,
      torsoSegV: 56,
    });

    rig.applyDesign({
      color: activeColor,
      primaryPlacement: activePlacement,
      frontArtworkUrl: activeFrontUrl,
      backArtworkUrl: activeBackUrl,
      isIsolatedGraphic: variation?.isIsolatedGraphic ?? product.isIsolatedGraphic,
      tintFilter: activeTint,
      layoutStyle: activeLayout,
      printZoneBounds: activeBounds,
      fallbackMotif: variation?.motif || product.motif,
      accentHex: variation?.accentHex || product.accentHex,
      secondaryHex: variation?.secondaryHex || product.secondaryHex,
      name: variation?.variationName || product.name,
    });

    rig.group.rotation.y = activePlacement === 'back' ? Math.PI : 0;
    scene.add(rig.group);

    let disposed = false;
    let dragging = false;
    let lastX = 0;
    let spinVel = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      spinVel = 0;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      const d = dx * 0.015;
      rig.group.rotation.y += d;
      spinVel = d;
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointercancel', onUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 420;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    const clock = new THREE.Clock();

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);
      if (!dragging && Math.abs(spinVel) > 0.0002) {
        rig.group.rotation.y += spinVel;
        spinVel *= Math.pow(0.06, dt);
      }
      camera.position.set(...FIXED_POS);
      camera.lookAt(...FIXED_TARGET);
      renderer.render(scene, camera);

      if (softwareGl) {
        frameId = window.setTimeout(tick, 90);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      rig.dispose();
      concreteTex.dispose();
      backWallMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    product.id,
    product.heroImage,
    product.motif,
    product.accentHex,
    product.secondaryHex,
    product.name,
    variation?.id,
    activePlacement,
    activeLayout,
    activeBounds,
    activeTint,
    activeFrontUrl,
    activeBackUrl,
    activeColor,
  ]);

  if (fallback) {
    return (
      <div className={`flex h-full w-full items-center justify-center bg-[#0F0F12] text-xs text-[#9CA3AF] ${className}`}>
        3D viewer unavailable on this device.
      </div>
    );
  }

  return (
    <div className={`relative h-full w-full overflow-hidden bg-[#0B0B0E] ${className}`}>
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded bg-[#0D0D0F]/85 px-2.5 py-1 font-mono text-[10px] tracking-wider text-[#9CA3AF]">
        DRAG TO SPIN SHIRT · {(variation?.cut || product.layoutLabel).toUpperCase()}
      </span>
    </div>
  );
}
