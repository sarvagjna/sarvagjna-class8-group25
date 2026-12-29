import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BASE_SURFACE_LABELS, INTERVENTIONS } from '../data/interventions';
import {
  canPlaceIntervention,
  getInterventionKey,
  solarFactor,
  tempToHex,
  tempToRgb,
  ZONE_META,
} from '../sim/engine';
import { createProceduralTextures, ProceduralTextureSet } from '../sim/textures';
import {
  CityTile,
  GRID_SIZE,
  InterventionType,
  ScenarioDefinition,
  SimulationMetrics,
  TileSimulationResult,
  ToolType,
  ViewMode,
} from '../types/sim';
import { Eye, Layers, RotateCcw, Sun, Thermometer } from 'lucide-react';

interface CityViewport3DProps {
  scenario: ScenarioDefinition;
  interventions: Record<string, InterventionType>;
  metrics: SimulationMetrics;
  activeTool: ToolType;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  thermalOpacity: number;
  onThermalOpacityChange: (v: number) => void;
  hour: number;
  onHourChange: (h: number) => void;
  onTileClick: (tile: CityTile) => void;
  onTileHover?: (tile: CityTile | null) => void;
  highlightKey?: string | null;
}

const TILE_SIZE = 2.0;
const HALF_WORLD = (GRID_SIZE * TILE_SIZE) / 2;

function tileToWorld(x: number, z: number): [number, number] {
  return [(x + 0.5) * TILE_SIZE - HALF_WORLD, (z + 0.5) * TILE_SIZE - HALF_WORLD];
}

function getBuildingRoofY(tile: CityTile): number {
  if (tile.baseType === 'building_high') return 1.1 + tile.heightLevel * 1.15;
  if (tile.baseType === 'building_mid') return 0.9 + tile.heightLevel * 0.85;
  if (tile.baseType === 'building_low') return 0.65 + tile.heightLevel * 0.65;
  if (tile.baseType === 'industrial') return 1.1 + tile.heightLevel * 0.52;
  return 0.08;
}

function paintHeatmapCanvas(
  canvas: HTMLCanvasElement,
  metrics: SimulationMetrics,
  viewMode: ViewMode
) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const data = img.data;

  const isBaseline = viewMode === 'baseline';
  const isZones = viewMode === 'zones';

  // Build quick lookup grid
  const temps = new Float32Array(GRID_SIZE * GRID_SIZE);
  for (const t of metrics.tiles) {
    temps[t.z * GRID_SIZE + t.x] = isBaseline ? t.baselineTemp : t.currentTemp;
  }

  for (let py = 0; py < h; py++) {
    const gz = (py / (h - 1)) * (GRID_SIZE - 1);
    const z0 = Math.floor(gz);
    const z1 = Math.min(GRID_SIZE - 1, z0 + 1);
    const fz = gz - z0;

    for (let px = 0; px < w; px++) {
      const gx = (px / (w - 1)) * (GRID_SIZE - 1);
      const x0 = Math.floor(gx);
      const x1 = Math.min(GRID_SIZE - 1, x0 + 1);
      const fx = gx - x0;

      // Bilinear interpolation for smooth thermal plume
      const t00 = temps[z0 * GRID_SIZE + x0];
      const t10 = temps[z0 * GRID_SIZE + x1];
      const t01 = temps[z1 * GRID_SIZE + x0];
      const t11 = temps[z1 * GRID_SIZE + x1];
      const top = t00 + (t10 - t00) * fx;
      const bot = t01 + (t11 - t01) * fx;
      let temp = top + (bot - top) * fz;

      let r = 0;
      let g = 0;
      let b = 0;
      if (isZones) {
        // Stepped discrete isotherms for Heat Intensity Zones mode
        if (temp < 30) {
          r = 14; g = 165; b = 233;
        } else if (temp < 33) {
          r = 16; g = 185; b = 129;
        } else if (temp < 36) {
          r = 245; g = 158; b = 11;
        } else if (temp < 39) {
          r = 249; g = 115; b = 22;
        } else {
          r = 220; g = 38; b = 38;
        }
        // Subtle contour line right along threshold bands
        const mod = Math.abs(((temp - 27) % 3) - 0);
        if (mod < 0.09 || mod > 2.91) {
          r = Math.round(r * 0.65);
          g = Math.round(g * 0.65);
          b = Math.round(b * 0.65);
        }
      } else {
        [r, g, b] = tempToRgb(temp);
      }

      const idx = (py * w + px) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
}

function createTreeCluster(scale = 1, seed = 0.5): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.92, metalness: 0.0 });
  const greens = [0x15803d, 0x16a34a, 0x22c55e, 0x15803d];
  const crownGeo = new THREE.IcosahedronGeometry(0.32 * scale, 1);
  const trunkGeo = new THREE.CylinderGeometry(0.055 * scale, 0.08 * scale, 0.48 * scale, 6);

  const offsets: Array<[number, number, number]> = [
    [-0.42, 0, -0.32],
    [0.44, 0, 0.28],
    [0.05, 0, -0.45],
  ];
  offsets.forEach(([ox, oy, oz], idx) => {
    const hVar = 0.85 + ((seed * 17 + idx * 0.31) % 0.32);
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(ox, oy + 0.24 * scale * hVar, oz);
    trunk.scale.y = hVar;
    trunk.castShadow = true;
    g.add(trunk);

    const cMat = new THREE.MeshStandardMaterial({
      color: greens[(idx + Math.floor(seed * 3)) % greens.length],
      roughness: 0.78,
      metalness: 0.0,
    });
    const crown = new THREE.Mesh(crownGeo, cMat);
    crown.position.set(ox, oy + 0.58 * scale * hVar, oz);
    crown.scale.set(0.95 + (idx % 2) * 0.18, 1.0 + (idx === 1 ? 0.15 : 0), 0.95);
    crown.castShadow = true;
    g.add(crown);
  });
  return g;
}

function createSingleTree(x: number, z: number, scale: number, tintHex: number): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045 * scale, 0.07 * scale, 0.45 * scale, 6),
    new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9 })
  );
  trunk.position.set(0, 0.225 * scale, 0);
  trunk.castShadow = true;
  g.add(trunk);

  const canopy = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.32 * scale, 1),
    new THREE.MeshStandardMaterial({ color: tintHex, roughness: 0.8 })
  );
  canopy.position.set(0, 0.56 * scale, 0);
  canopy.castShadow = true;
  g.add(canopy);

  const cap = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.22 * scale, 0),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.76 })
  );
  cap.position.set(0.1 * scale, 0.7 * scale, -0.06 * scale);
  cap.castShadow = true;
  g.add(cap);

  g.position.set(x, 0, z);
  return g;
}

function buildCityTileMesh(
  tile: CityTile,
  intervention: InterventionType | null,
  textures: ProceduralTextureSet,
  roofTintColor: THREE.Color | null
): { group: THREE.Group; waterMeshes: THREE.Mesh[]; fountainDrops: THREE.Mesh[] } {
  const group = new THREE.Group();
  const waterMeshes: THREE.Mesh[] = [];
  const fountainDrops: THREE.Mesh[] = [];
  const s = TILE_SIZE;

  const isCoolPave = intervention === 'cool_pavement';

  // Ground pad
  let groundMat: THREE.MeshStandardMaterial;
  if (tile.baseType === 'road_h') {
    groundMat = new THREE.MeshStandardMaterial({
      map: isCoolPave ? textures.coolPaveH : textures.asphaltH,
      roughness: isCoolPave ? 0.78 : 0.9,
      metalness: 0.0,
    });
  } else if (tile.baseType === 'road_v') {
    groundMat = new THREE.MeshStandardMaterial({
      map: isCoolPave ? textures.coolPaveV : textures.asphaltV,
      roughness: isCoolPave ? 0.78 : 0.9,
      metalness: 0.0,
    });
  } else if (tile.baseType === 'road_cross') {
    groundMat = new THREE.MeshStandardMaterial({
      map: isCoolPave ? textures.coolPaveFlat : textures.asphaltCross,
      roughness: isCoolPave ? 0.78 : 0.9,
      metalness: 0.0,
    });
  } else if (tile.baseType === 'parking') {
    groundMat = new THREE.MeshStandardMaterial({
      map: isCoolPave ? textures.coolPaveFlat : textures.parking,
      roughness: isCoolPave ? 0.74 : 0.92,
      metalness: 0.0,
    });
  } else if (tile.baseType === 'plaza') {
    groundMat = new THREE.MeshStandardMaterial({
      map: isCoolPave ? textures.coolPaveFlat : textures.plaza,
      roughness: isCoolPave ? 0.72 : 0.84,
      metalness: 0.0,
    });
  } else if (tile.baseType === 'water_base') {
    groundMat = new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      roughness: 0.4,
    });
  } else if (tile.baseType === 'park_base') {
    groundMat = new THREE.MeshStandardMaterial({
      map: textures.grassLawn,
      roughness: 0.88,
    });
  } else {
    groundMat = new THREE.MeshStandardMaterial({
      color: 0xdbe3ea,
      roughness: 0.85,
    });
  }

  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(s, 0.08, s), groundMat);
  baseSlab.position.y = 0.04;
  baseSlab.receiveShadow = true;
  group.add(baseSlab);

  // Natural waterways
  if (tile.baseType === 'water_base') {
    const waterPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(s - 0.04, s - 0.04),
      new THREE.MeshPhysicalMaterial({
        color: 0x0284c7,
        map: textures.waterRipple,
        roughness: 0.14,
        metalness: 0.12,
        clearcoat: 0.85,
        clearcoatRoughness: 0.1,
      })
    );
    waterPlane.rotation.x = -Math.PI / 2;
    waterPlane.position.y = 0.095;
    waterPlane.receiveShadow = true;
    waterMeshes.push(waterPlane);
    group.add(waterPlane);
  }

  // Existing base parks
  if (tile.baseType === 'park_base') {
    const lawnTop = new THREE.Mesh(
      new THREE.BoxGeometry(s - 0.12, 0.05, s - 0.12),
      new THREE.MeshStandardMaterial({ map: textures.grassLawn, roughness: 0.9 })
    );
    lawnTop.position.y = 0.095;
    lawnTop.receiveShadow = true;
    group.add(lawnTop);
    group.add(createSingleTree(-0.48, -0.45, 0.95, 0x15803d));
    group.add(createSingleTree(0.45, -0.22, 1.05, 0x16a34a));
    group.add(createSingleTree(-0.15, 0.48, 0.82, 0x059669));
  }

  // Buildings (composite 3-7 parts)
  const isBuilding =
    tile.baseType === 'building_high' ||
    tile.baseType === 'building_mid' ||
    tile.baseType === 'building_low' ||
    tile.baseType === 'industrial';

  if (isBuilding) {
    const roofY = getBuildingRoofY(tile);
    const bodyH = roofY - 0.08;
    const isHigh = tile.baseType === 'building_high';
    const isMid = tile.baseType === 'building_mid';
    const isInd = tile.baseType === 'industrial';

    const footprint = isInd ? s * 0.84 : isHigh ? s * 0.72 : isMid ? s * 0.78 : s * 0.68;

    // Podium / foundation plinth
    const podiumH = isHigh ? 0.42 : 0.22;
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(footprint + 0.1, podiumH, footprint + 0.1),
      new THREE.MeshStandardMaterial({
        color: isInd ? 0x64748b : isHigh ? 0x94a3b8 : 0xcbd5e1,
        roughness: 0.82,
        metalness: isInd ? 0.25 : 0.05,
      })
    );
    podium.position.y = 0.08 + podiumH / 2;
    podium.castShadow = true;
    podium.receiveShadow = true;
    group.add(podium);

    // Main shaft body
    const warmPalette = [0xf1f5f9, 0xe2e8f0, 0xf8fafc, 0xdbe4ee];
    const shaftColor = isHigh
      ? 0xbcd4ea
      : isInd
        ? 0x9aa8b8
        : warmPalette[Math.floor(tile.seed * warmPalette.length)];
    const shaftMat = new THREE.MeshStandardMaterial({
      color: shaftColor,
      map: isHigh ? textures.windowGlass : isInd ? textures.industrialWall : textures.windowWarm,
      roughness: isHigh ? 0.22 : isInd ? 0.52 : 0.74,
      metalness: isHigh ? 0.55 : isInd ? 0.35 : 0.05,
    });
    const shaftH = Math.max(0.3, bodyH - podiumH);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(footprint, shaftH, footprint), shaftMat);
    shaft.position.y = 0.08 + podiumH + shaftH / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    // Roof surface material (reflects intervention or thermal tint)
    let roofBaseColor = isInd ? 0x475569 : isHigh ? 0x334155 : 0x52606d;
    let roofRoughness = 0.88;
    let roofMetalness = isInd ? 0.3 : 0.05;
    if (intervention === 'reflective_roof') {
      roofBaseColor = 0xf8fafc;
      roofRoughness = 0.26;
      roofMetalness = 0.18;
    } else if (intervention === 'green_roof') {
      roofBaseColor = 0x4d7c0f;
      roofRoughness = 0.92;
      roofMetalness = 0.0;
    }
    const finalRoofColor = roofTintColor ? roofTintColor.clone() : new THREE.Color(roofBaseColor);

    const roofSlab = new THREE.Mesh(
      new THREE.BoxGeometry(footprint + 0.04, 0.08, footprint + 0.04),
      new THREE.MeshStandardMaterial({
        color: finalRoofColor,
        roughness: roofRoughness,
        metalness: roofMetalness,
      })
    );
    roofSlab.position.y = roofY + 0.04;
    roofSlab.castShadow = true;
    roofSlab.receiveShadow = true;
    group.add(roofSlab);

    // Parapet trim rim
    const trimColor = intervention === 'reflective_roof' ? 0x0284c7 : intervention === 'green_roof' ? 0x3f6212 : 0x94a3b8;
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(footprint + 0.08, 0.09, 0.07),
      new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.6, metalness: 0.2 })
    );
    const pOff = (footprint + 0.01) / 2;
    const p1 = parapet.clone();
    p1.position.set(0, roofY + 0.08, pOff);
    const p2 = parapet.clone();
    p2.position.set(0, roofY + 0.08, -pOff);
    group.add(p1, p2);

    // Base rooftop detail if no intervention
    if (!intervention) {
      if (isHigh) {
        const crown = new THREE.Mesh(
          new THREE.BoxGeometry(footprint * 0.56, 0.36, footprint * 0.56),
          new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.45 })
        );
        crown.position.y = roofY + 0.22;
        crown.castShadow = true;
        group.add(crown);
      } else {
        const hvac = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.16, 0.26),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.55, metalness: 0.4 })
        );
        hvac.position.set(footprint * 0.2, roofY + 0.14, -footprint * 0.18);
        hvac.castShadow = true;
        group.add(hvac);
      }
    }

    // Green Roof Intervention composite
    if (intervention === 'green_roof') {
      const soil = new THREE.Mesh(
        new THREE.BoxGeometry(footprint - 0.14, 0.1, footprint - 0.14),
        new THREE.MeshStandardMaterial({ color: 0x65a30d, map: textures.grassLawn, roughness: 0.94 })
      );
      soil.position.y = roofY + 0.12;
      group.add(soil);

      // Rooftop shrubs & planter beds
      const bushColors = [0x16a34a, 0x4d7c0f, 0x22c55e, 0x15803d];
      for (let i = 0; i < 5; i++) {
        const bx = ((i % 2 === 0 ? -1 : 1) * footprint) * (i === 4 ? 0 : 0.24);
        const bz = ((i < 2 ? -1 : 1) * footprint) * (i === 4 ? 0 : 0.22);
        const shrub = new THREE.Mesh(
          new THREE.DodecahedronGeometry(i === 4 ? 0.22 : 0.15, 0),
          new THREE.MeshStandardMaterial({ color: bushColors[i % bushColors.length], roughness: 0.85 })
        );
        shrub.position.set(bx, roofY + (i === 4 ? 0.28 : 0.22), bz);
        shrub.castShadow = true;
        group.add(shrub);
      }
    }

    // Reflective Cool Roof Intervention composite
    if (intervention === 'reflective_roof') {
      const mirrorMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.12,
        metalness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
      const panelCount = isInd ? 3 : 2;
      for (let i = 0; i < panelCount; i++) {
        const px = (i - (panelCount - 1) / 2) * (footprint / (panelCount + 0.6));
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, footprint * 0.7), mirrorMat);
        strip.position.set(px, roofY + 0.14, 0);
        strip.rotation.z = 0.22;
        strip.castShadow = true;
        group.add(strip);
      }
      // Subtle cyan perimeter stripe signifying cool-roof membrane
      const badgeBar = new THREE.Mesh(
        new THREE.BoxGeometry(footprint * 0.75, 0.02, 0.09),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 })
      );
      badgeBar.position.set(0, roofY + 0.095, footprint * 0.36);
      group.add(badgeBar);
    }
  }

  // Ground Interventions
  if (intervention === 'trees') {
    const isRoad = tile.baseType === 'road_h' || tile.baseType === 'road_v';
    if (isRoad) {
      // Street tree boulevard along edges so road remains clearly visible
      const clusterA = createSingleTree(
        tile.baseType === 'road_h' ? -0.52 : -0.78,
        tile.baseType === 'road_h' ? -0.78 : -0.45,
        0.78,
        0x15803d
      );
      const clusterB = createSingleTree(
        tile.baseType === 'road_h' ? 0.52 : 0.78,
        tile.baseType === 'road_h' ? 0.78 : 0.45,
        0.82,
        0x16a34a
      );
      const clusterC = createSingleTree(
        tile.baseType === 'road_h' ? 0.45 : -0.78,
        tile.baseType === 'road_h' ? -0.78 : 0.48,
        0.72,
        0x059669
      );
      group.add(clusterA, clusterB, clusterC);
    } else {
      group.add(createTreeCluster(1.05, tile.seed));
    }
  } else if (intervention === 'park') {
    const grassBed = new THREE.Mesh(
      new THREE.BoxGeometry(s - 0.1, 0.07, s - 0.1),
      new THREE.MeshStandardMaterial({ map: textures.grassLawn, roughness: 0.9 })
    );
    grassBed.position.y = 0.1;
    grassBed.receiveShadow = true;
    group.add(grassBed);

    // Curved diagonal walkway stone
    const path = new THREE.Mesh(
      new THREE.BoxGeometry(s * 0.95, 0.02, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 })
    );
    path.position.y = 0.14;
    path.rotation.y = Math.PI / 4;
    group.add(path);

    // Park bench
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.08, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 })
    );
    bench.position.set(0.26, 0.19, 0.2);
    bench.rotation.y = Math.PI / 4;
    group.add(bench);

    group.add(createSingleTree(-0.56, -0.42, 1.0, 0x15803d));
    group.add(createSingleTree(0.55, -0.5, 0.92, 0x059669));
    group.add(createSingleTree(-0.46, 0.56, 0.85, 0x16a34a));
    group.add(createSingleTree(0.42, 0.54, 0.76, 0x22c55e));
  } else if (intervention === 'water') {
    // Stone coping rim
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(s - 0.08, 0.14, s - 0.08),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 })
    );
    rim.position.y = 0.1;
    rim.receiveShadow = true;
    rim.castShadow = true;
    group.add(rim);

    // Basin water surface
    const pond = new THREE.Mesh(
      new THREE.PlaneGeometry(s - 0.34, s - 0.34),
      new THREE.MeshPhysicalMaterial({
        color: 0x06b6d4,
        map: textures.waterRipple,
        roughness: 0.12,
        metalness: 0.1,
        clearcoat: 0.9,
        clearcoatRoughness: 0.08,
      })
    );
    pond.rotation.x = -Math.PI / 2;
    pond.position.y = 0.175;
    waterMeshes.push(pond);
    group.add(pond);

    // Central fountain plinth
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 0.26, 8),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 })
    );
    plinth.position.y = 0.28;
    group.add(plinth);

    const sprayMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.85,
      roughness: 0.2,
    });
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2;
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), sprayMat);
      drop.position.set(Math.cos(ang) * 0.16, 0.45, Math.sin(ang) * 0.16);
      drop.userData = { angle: ang, phase: i * 1.4 };
      fountainDrops.push(drop);
      group.add(drop);
    }
  }

  // Optional thermal roof tint for non-buildings in thermal/zones/baseline modes
  if (!isBuilding && roofTintColor) {
    baseSlab.material = new THREE.MeshStandardMaterial({
      color: roofTintColor.clone().lerp(new THREE.Color(0xffffff), 0.12),
      roughness: 0.85,
    });
  }

  return { group, waterMeshes, fountainDrops };
}

function getSkyPalette(hour: number): { bg: number; sunColor: number; sunIntensity: number; hemiSky: number; hemiGround: number; sunPos: [number, number, number] } {
  const s = solarFactor(hour);
  // Dawn / dusk warmth
  const isTwilight = hour >= 5.5 && hour <= 7.8 || hour >= 17.5 && hour <= 20;
  if (hour < 5.5 || hour > 20) {
    return {
      bg: 0x16243a,
      sunColor: 0x93c5fd,
      sunIntensity: 0.65,
      hemiSky: 0x334155,
      hemiGround: 0x1e293b,
      sunPos: [-14, 18, -12],
    };
  }
  const az = ((hour - 6) / 14) * Math.PI;
  const x = Math.cos(az) * 26;
  const y = 8 + s * 26;
  const z = 14 - s * 4;
  if (isTwilight) {
    return {
      bg: 0xd9c3b8,
      sunColor: 0xffb380,
      sunIntensity: 1.55,
      hemiSky: 0xfde6d8,
      hemiGround: 0x6b7280,
      sunPos: [x, Math.max(9, y), z],
    };
  }
  return {
    bg: 0xdbe7f2,
    sunColor: 0xfff5e4,
    sunIntensity: 2.05,
    hemiSky: 0x93c5fd,
    hemiGround: 0x9ca3af,
    sunPos: [x, Math.max(14, y), z],
  };
}

export const CityViewport3D: React.FC<CityViewport3DProps> = ({
  scenario,
  interventions,
  metrics,
  activeTool,
  viewMode,
  onViewModeChange,
  thermalOpacity,
  onThermalOpacityChange,
  hour,
  onHourChange,
  onTileClick,
  onTileHover,
  highlightKey,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [hoveredInfo, setHoveredInfo] = useState<{
    tile: CityTile;
    sim: TileSimulationResult;
    px: number;
    py: number;
  } | null>(null);

  // Refs for latest props inside stable Three.js listeners
  const activeToolRef = useRef(activeTool);
  const scenarioRef = useRef(scenario);
  const metricsRef = useRef(metrics);
  const interventionsRef = useRef(interventions);
  const onTileClickRef = useRef(onTileClick);
  const onTileHoverRef = useRef(onTileHover);

  activeToolRef.current = activeTool;
  scenarioRef.current = scenario;
  metricsRef.current = metrics;
  interventionsRef.current = interventions;
  onTileClickRef.current = onTileClick;
  onTileHoverRef.current = onTileHover;

  // Imperative Three.js refs
  const engineRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    controls: OrbitControls;
    cityGroup: THREE.Group;
    pickMeshes: THREE.Mesh[];
    heatCanvas: HTMLCanvasElement;
    heatTexture: THREE.CanvasTexture;
    heatOverlayMesh: THREE.Mesh;
    hoverRing: THREE.Mesh;
    hotspotRing: THREE.Mesh;
    sunLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    textures: ProceduralTextureSet;
    waterMeshes: THREE.Mesh[];
    fountainDrops: THREE.Mesh[];
    isSoftwareGl: boolean;
    camGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null;
    requestRender: () => void;
  } | null>(null);

  // Initialize Three.js scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 560);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdbe7f2);
    scene.fog = new THREE.FogExp2(0xdbe7f2, 0.011);

    // RoomEnvironment procedural IBL on all devices
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 560;
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 220);
    camera.position.set(22, 20, 23);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.8, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 12;
    controls.maxDistance = 58;
    controls.maxPolarAngle = Math.PI / 2.15;
    controls.minPolarAngle = 0.14;
    controls.update();

    // 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x9ca3af, 0.95);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5e4, 2.0);
    sunLight.position.set(16, 28, 12);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 85;
    const d = 19;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xbfe3ff, 0.55);
    rimLight.position.set(-20, 14, -18);
    scene.add(rimLight);

    // Extended surrounding outdoor landscape (never a boxed floating void)
    const terrainGeo = new THREE.PlaneGeometry(180, 180);
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0xcbd8cb,
      roughness: 0.96,
      metalness: 0.0,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.02;
    terrain.receiveShadow = true;
    scene.add(terrain);

    // Subtle perimeter suburban blocks and hills fading into horizon fog
    const hillMat = new THREE.MeshStandardMaterial({ color: 0xb7cbb8, roughness: 0.95 });
    const hillCoords: Array<[number, number, number, number]> = [
      [-28, -24, 14, 2.6],
      [28, -26, 16, 3.1],
      [-32, 18, 12, 2.2],
      [34, 20, 15, 2.4],
      [0, -34, 20, 2.8],
    ];
    for (const [hx, hz, hr, hh] of hillCoords) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 12), hillMat);
      hill.position.set(hx, hh / 2 - 0.35, hz);
      hill.scale.set(1.3, 1, 0.9);
      scene.add(hill);
    }

    // Perimeter tree line around the city district
    const periTrunkGeo = new THREE.CylinderGeometry(0.08, 0.11, 0.5, 5);
    const periCrownGeo = new THREE.DodecahedronGeometry(0.46, 0);
    const periTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9 });
    const periCrownMat = new THREE.MeshStandardMaterial({ color: 0x60986d, roughness: 0.85 });
    const periPositions: Array<[number, number]> = [];
    for (let i = -HALF_WORLD - 2.2; i <= HALF_WORLD + 2.2; i += 3.2) {
      periPositions.push([i, -HALF_WORLD - 2.4], [i, HALF_WORLD + 2.4]);
      periPositions.push([-HALF_WORLD - 2.4, i], [HALF_WORLD + 2.4, i]);
    }
    const trunkInst = new THREE.InstancedMesh(periTrunkGeo, periTrunkMat, periPositions.length);
    const crownInst = new THREE.InstancedMesh(periCrownGeo, periCrownMat, periPositions.length);
    const dummy = new THREE.Object3D();
    periPositions.forEach(([px, pz], idx) => {
      const jitter = Math.sin(idx * 9.3) * 0.65;
      const sc = 0.85 + Math.abs(Math.sin(idx * 4.1)) * 0.5;
      dummy.position.set(px + jitter * 0.3, 0.25 * sc, pz - jitter * 0.3);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(idx, dummy.matrix);
      dummy.position.y = 0.72 * sc;
      dummy.updateMatrix();
      crownInst.setMatrixAt(idx, dummy.matrix);
    });
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    scene.add(trunkInst, crownInst);

    // Subtle city district foundation frame
    const frameBase = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_SIZE * TILE_SIZE + 0.6, 0.14, GRID_SIZE * TILE_SIZE + 0.6),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 })
    );
    frameBase.position.y = -0.05;
    frameBase.receiveShadow = true;
    scene.add(frameBase);

    // City tiles container
    const cityGroup = new THREE.Group();
    scene.add(cityGroup);

    // Smooth thermal heatmap overlay plane
    const heatCanvas = document.createElement('canvas');
    heatCanvas.width = 192;
    heatCanvas.height = 192;
    const heatTexture = new THREE.CanvasTexture(heatCanvas);
    heatTexture.colorSpace = THREE.SRGBColorSpace;
    heatTexture.minFilter = THREE.LinearFilter;
    heatTexture.magFilter = THREE.LinearFilter;

    const heatOverlayMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(GRID_SIZE * TILE_SIZE, GRID_SIZE * TILE_SIZE),
      new THREE.MeshBasicMaterial({
        map: heatTexture,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    heatOverlayMesh.rotation.x = -Math.PI / 2;
    heatOverlayMesh.position.y = 0.105;
    heatOverlayMesh.renderOrder = 3;
    scene.add(heatOverlayMesh);

    // Hover highlight ring
    const hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(TILE_SIZE * 0.44, TILE_SIZE * 0.52, 4),
      new THREE.MeshBasicMaterial({
        color: 0x0d9488,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    );
    hoverRing.rotation.x = -Math.PI / 2;
    hoverRing.rotation.z = Math.PI / 4;
    hoverRing.position.y = 0.14;
    hoverRing.visible = false;
    hoverRing.renderOrder = 5;
    scene.add(hoverRing);

    // Hotspot suggestion ring
    const hotspotRing = new THREE.Mesh(
      new THREE.RingGeometry(TILE_SIZE * 0.41, TILE_SIZE * 0.54, 4),
      new THREE.MeshBasicMaterial({
        color: 0xdc2626,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      })
    );
    hotspotRing.rotation.x = -Math.PI / 2;
    hotspotRing.rotation.z = Math.PI / 4;
    hotspotRing.position.y = 0.16;
    hotspotRing.visible = false;
    hotspotRing.renderOrder = 6;
    scene.add(hotspotRing);

    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync) {
        gl.flush();
        const poll = () => {
          if (disposed) {
            gl.deleteSync(sync);
            return;
          }
          const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const eng = engineRef.current;
        if (eng && eng.camGoal) {
          camera.position.lerp(eng.camGoal.pos, isSoftwareGl ? 1 : 0.12);
          controls.target.lerp(eng.camGoal.target, isSoftwareGl ? 1 : 0.12);
          if (camera.position.distanceTo(eng.camGoal.pos) < 0.08) {
            camera.position.copy(eng.camGoal.pos);
            controls.target.copy(eng.camGoal.target);
            eng.camGoal = null;
          } else {
            renderDirty = true;
          }
        }
        controls.update();
        // Slight water UV drift for living feel on GPU devices
        if (!isSoftwareGl) {
          textures.waterRipple.offset.x = (performance.now() * 0.00004) % 1;
          textures.waterRipple.offset.y = (performance.now() * 0.000025) % 1;
        }
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    // Cancel scripted camera motion on user drag
    controls.addEventListener('start', () => {
      if (engineRef.current) engineRef.current.camGoal = null;
    });
    controls.addEventListener('change', requestRender);

    engineRef.current = {
      scene,
      camera,
      renderer,
      controls,
      cityGroup,
      pickMeshes: [],
      heatCanvas,
      heatTexture,
      heatOverlayMesh,
      hoverRing,
      hotspotRing,
      sunLight,
      hemiLight,
      textures,
      waterMeshes: [],
      fountainDrops: [],
      isSoftwareGl,
      camGoal: null,
      requestRender,
    };

    // Raycasting setup
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;
    let lastMoveTime = 0;

    const hitTest = (e: PointerEvent): CityTile | null => {
      const eng = engineRef.current;
      if (!eng) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(eng.pickMeshes, false);
      if (hits.length > 0) {
        return (hits[0].object.userData as { tile: CityTile }).tile;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (dist > 6) return; // User was orbiting camera
      const tile = hitTest(e);
      if (tile) {
        onTileClickRef.current(tile);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastMoveTime < 35) return;
      lastMoveTime = now;
      const tile = hitTest(e);
      const eng = engineRef.current;
      if (!eng) return;

      if (tile) {
        const [wx, wz] = tileToWorld(tile.x, tile.z);
        const roofY = getBuildingRoofY(tile);
        hoverRing.position.set(wx, Math.max(0.14, roofY + 0.14), wz);
        hoverRing.visible = true;

        const tool = activeToolRef.current;
        const ringMat = hoverRing.material as THREE.MeshBasicMaterial;
        if (tool === 'inspect') {
          ringMat.color.setHex(0x0f172a);
        } else if (tool === 'revert') {
          const has = Boolean(interventionsRef.current[getInterventionKey(tile.x, tile.z)]);
          ringMat.color.setHex(has ? 0xea580c : 0x94a3b8);
        } else {
          const valid = canPlaceIntervention(tile, tool).ok;
          ringMat.color.setHex(valid ? 0x0d9488 : 0xdc2626);
        }

        const sim = metricsRef.current.tiles[tile.z * GRID_SIZE + tile.x];
        const rect = renderer.domElement.getBoundingClientRect();
        setHoveredInfo({
          tile,
          sim,
          px: e.clientX - rect.left,
          py: e.clientY - rect.top,
        });
        renderer.domElement.style.cursor = 'pointer';
        onTileHoverRef.current?.(tile);
      } else {
        hoverRing.visible = false;
        setHoveredInfo(null);
        renderer.domElement.style.cursor = 'grab';
        onTileHoverRef.current?.(null);
      }
      requestRender();
    };

    const onPointerLeave = () => {
      hoverRing.visible = false;
      setHoveredInfo(null);
      requestRender();
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    // Pre-warm shaders only on hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Gentle GPU-only ambient animation loop for fountain drops / water shimmer
    let animTimer = 0;
    if (!isSoftwareGl) {
      const startLoop = () => {
        if (disposed) return;
        const eng = engineRef.current;
        if (eng && (eng.waterMeshes.length > 0 || eng.fountainDrops.length > 0)) {
          const t = performance.now() * 0.004;
          for (const drop of eng.fountainDrops) {
            const { angle, phase } = drop.userData as { angle: number; phase: number };
            const u = (t + phase) % (Math.PI * 2);
            const f = u / (Math.PI * 2);
            drop.position.x = Math.cos(angle) * (0.1 + f * 0.28);
            drop.position.z = Math.sin(angle) * (0.1 + f * 0.28);
            drop.position.y = 0.42 + Math.sin(f * Math.PI) * 0.26;
          }
          requestRender();
        }
        animTimer = window.setTimeout(startLoop, 60);
      };
      animTimer = window.setTimeout(startLoop, 120);
    }

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      clearTimeout(animTimer);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      textures.dispose();
      heatTexture.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      engineRef.current = null;
    };
  }, []);

  // Rebuild city geometry when scenario, interventions, or viewMode changes
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    // Clear old city meshes cleanly
    while (eng.cityGroup.children.length > 0) {
      const child = eng.cityGroup.children.pop()!;
      eng.cityGroup.remove(child);
    }
    eng.pickMeshes = [];
    eng.waterMeshes = [];
    eng.fountainDrops = [];

    const showThermalTint = viewMode === 'thermal' || viewMode === 'zones' || viewMode === 'baseline';
    const isBaseline = viewMode === 'baseline';

    for (let i = 0; i < scenario.grid.length; i++) {
      const tile = scenario.grid[i];
      const key = getInterventionKey(tile.x, tile.z);
      const inter = isBaseline ? null : (interventions[key] ?? null);
      const sim = metrics.tiles[i];
      const tileTemp = isBaseline ? sim.baselineTemp : sim.currentTemp;

      let roofTint: THREE.Color | null = null;
      if (showThermalTint && tile.baseType !== 'water_base') {
        const c = new THREE.Color(tempToHex(tileTemp));
        const blend = viewMode === 'zones' ? 0.85 : 0.72 * Math.max(0.4, thermalOpacity);
        roofTint = new THREE.Color(0xe2e8f0).lerp(c, blend);
      }

      const built = buildCityTileMesh(tile, inter, eng.textures, roofTint);
      const [wx, wz] = tileToWorld(tile.x, tile.z);
      built.group.position.set(wx, 0, wz);
      eng.cityGroup.add(built.group);
      eng.waterMeshes.push(...built.waterMeshes);
      eng.fountainDrops.push(...built.fountainDrops);

      // Simplified invisible raycast collider covering tile footprint & height
      const roofY = getBuildingRoofY(tile);
      const colH = Math.max(0.22, roofY + 0.15);
      const collider = new THREE.Mesh(
        new THREE.BoxGeometry(TILE_SIZE, colH, TILE_SIZE),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      collider.position.set(wx, colH / 2, wz);
      collider.userData = { tile };
      eng.cityGroup.add(collider);
      eng.pickMeshes.push(collider);
    }

    // Update smooth thermal heatmap ground canvas
    paintHeatmapCanvas(eng.heatCanvas, metrics, viewMode);
    eng.heatTexture.needsUpdate = true;
    const overlayMat = eng.heatOverlayMesh.material as THREE.MeshBasicMaterial;
    overlayMat.opacity = showThermalTint ? thermalOpacity * (viewMode === 'zones' ? 0.76 : 0.68) : 0;

    eng.requestRender();
  }, [scenario, interventions, viewMode, thermalOpacity, metrics]);

  // Update time-of-day sky & sunlight angle
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const sky = getSkyPalette(hour);
    eng.scene.background = new THREE.Color(sky.bg);
    if (eng.scene.fog instanceof THREE.FogExp2) {
      eng.scene.fog.color.setHex(sky.bg);
    }
    eng.sunLight.color.setHex(sky.sunColor);
    eng.sunLight.intensity = sky.sunIntensity;
    eng.sunLight.position.set(sky.sunPos[0], sky.sunPos[1], sky.sunPos[2]);
    eng.hemiLight.color.setHex(sky.hemiSky);
    eng.hemiLight.groundColor.setHex(sky.hemiGround);
    eng.requestRender();
  }, [hour]);

  // Update suggested hotspot highlight ring
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    if (!highlightKey) {
      eng.hotspotRing.visible = false;
      eng.requestRender();
      return;
    }
    const [sx, sz] = highlightKey.split(',').map(Number);
    const tile = scenario.grid.find((t) => t.x === sx && t.z === sz);
    if (tile) {
      const [wx, wz] = tileToWorld(tile.x, tile.z);
      eng.hotspotRing.position.set(wx, Math.max(0.18, getBuildingRoofY(tile) + 0.16), wz);
      eng.hotspotRing.visible = true;
    } else {
      eng.hotspotRing.visible = false;
    }
    eng.requestRender();
  }, [highlightKey, scenario]);

  const setCameraPreset = (preset: 'iso' | 'top' | 'street') => {
    const eng = engineRef.current;
    if (!eng) return;
    if (preset === 'iso') {
      eng.camGoal = { pos: new THREE.Vector3(22, 20, 23), target: new THREE.Vector3(0, 0.8, 0) };
    } else if (preset === 'top') {
      eng.camGoal = { pos: new THREE.Vector3(0, 36, 4), target: new THREE.Vector3(0, 0, 0) };
    } else {
      eng.camGoal = { pos: new THREE.Vector3(14, 9, 17), target: new THREE.Vector3(-1, 1.4, -1) };
    }
    eng.requestRender();
  };

  const formatHour = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:00`;
  const activeToolValid = useMemo(() => {
    if (!hoveredInfo) return null;
    if (activeTool === 'inspect' || activeTool === 'revert') return null;
    return canPlaceIntervention(hoveredInfo.tile, activeTool);
  }, [hoveredInfo, activeTool]);

  if (webglError) {
    return (
      <div className="flex h-[560px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-100 p-8 text-center">
        <Thermometer className="mb-3 h-10 w-10 text-teal-700" />
        <h3 className="font-display text-lg font-semibold text-slate-900">
          3D Viewport Unavailable
        </h3>
        <p className="mt-1 max-w-md text-sm text-slate-600">
          WebGL could not initialize in this browser context. You can still inspect heat maps, run before-and-after comparisons, and explore all analytics and quiz modules.
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex h-[560px] w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-[#dbe7f2] lg:h-[640px]">
      {/* Isolated WebGL canvas mount */}
      <div ref={containerRef} className="h-full w-full" />

      {/* Top-Left Minimal Legend (solid rgba, zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-col gap-1.5 rounded-lg border border-slate-300/80 bg-[#ffffff]/92 px-3 py-2 text-xs text-slate-700 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <span className="font-medium text-slate-900">Surface Heat Scale</span>
          <span className="font-mono tabular-nums text-slate-600">
            Rural {metrics.ruralTemp.toFixed(1)}°C
          </span>
        </div>
        <div
          className="h-2 w-44 rounded-full"
          style={{
            background:
              'linear-gradient(90deg, #0e7490 0%, #10b981 28%, #facc15 52%, #f97316 74%, #b91c1c 100%)',
          }}
        />
        <div className="flex justify-between font-mono text-[10px] tabular-nums text-slate-500">
          <span>24°C</span>
          <span>31°C</span>
          <span>36°C</span>
          <span>44°C</span>
        </div>
      </div>

      {/* Top-Right Compact Camera Buttons */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-lg border border-slate-300/80 bg-[#ffffff]/92 p-1 shadow-sm">
        <button
          type="button"
          onClick={() => setCameraPreset('iso')}
          className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
          title="Isometric 3D View"
        >
          Iso
        </button>
        <button
          type="button"
          onClick={() => setCameraPreset('top')}
          className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
          title="Top-Down Thermal View"
        >
          Top
        </button>
        <button
          type="button"
          onClick={() => setCameraPreset('street')}
          className="rounded-md px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
          title="Close Street Level View"
        >
          Street
        </button>
        <button
          type="button"
          onClick={() => setCameraPreset('iso')}
          className="rounded-md p-1 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 cursor-pointer"
          aria-label="Reset camera"
          title="Reset camera"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Live Hover Tooltip */}
      {hoveredInfo && (
        <div
          className="pointer-events-none absolute z-20 w-52 rounded-lg border border-slate-200 bg-[#ffffff]/96 p-2.5 text-xs shadow-md"
          style={{
            left: Math.min(Math.max(12, hoveredInfo.px + 14), 480),
            top: Math.max(12, hoveredInfo.py - 12),
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-semibold text-slate-900">
                {BASE_SURFACE_LABELS[hoveredInfo.tile.baseType]}
              </p>
              <p className="text-[11px] text-slate-500">
                Block ({hoveredInfo.tile.x + 1}, {hoveredInfo.tile.z + 1})
                {interventions[getInterventionKey(hoveredInfo.tile.x, hoveredInfo.tile.z)] && (
                  <> · {INTERVENTIONS[interventions[getInterventionKey(hoveredInfo.tile.x, hoveredInfo.tile.z)]].shortName}</>
                )}
              </p>
            </div>
            <span
              className="font-mono text-sm font-semibold tabular-nums"
              style={{ color: ZONE_META[hoveredInfo.sim.zone].color }}
            >
              {hoveredInfo.sim.currentTemp.toFixed(1)}°C
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-1.5 font-mono text-[11px] tabular-nums text-slate-600">
            <span>{ZONE_META[hoveredInfo.sim.zone].label} zone</span>
            <span className={hoveredInfo.sim.deltaTemp < -0.1 ? 'text-teal-700 font-medium' : 'text-slate-500'}>
              {hoveredInfo.sim.deltaTemp <= -0.05 ? `${hoveredInfo.sim.deltaTemp.toFixed(1)}°C` : 'Baseline'}
            </span>
          </div>
          {activeToolValid && !activeToolValid.ok && (
            <p className="mt-1.5 text-[11px] font-medium text-red-700">
              {activeToolValid.reason}
            </p>
          )}
          {activeToolValid && activeToolValid.ok && (
            <p className="mt-1.5 text-[11px] font-medium text-teal-700">
              Click to place {INTERVENTIONS[activeTool as InterventionType].shortName} (${INTERVENTIONS[activeTool as InterventionType].cost}k)
            </p>
          )}
        </div>
      )}

      {/* Unified Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 z-10 flex w-[96%] max-w-[780px] -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-300/85 bg-[#ffffff]/94 px-3 py-2 shadow-md">
        {/* View Mode Segmented Switcher */}
        <div className="flex items-center gap-0.5 rounded-lg bg-slate-100 p-0.5">
          {(
            [
              { id: 'natural', label: '3D City', icon: Eye },
              { id: 'thermal', label: 'Heat Map', icon: Thermometer },
              { id: 'zones', label: 'Zones', icon: Layers },
              { id: 'baseline', label: 'Before', icon: RotateCcw },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onViewModeChange(id)}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === id
                  ? 'bg-white text-slate-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Time of Day Slider */}
        <div className="flex items-center gap-2 text-xs text-slate-700">
          <Sun className="h-3.5 w-3.5 text-amber-600 shrink-0" />
          <label htmlFor="hour-slider" className="font-medium whitespace-nowrap">
            Time
          </label>
          <input
            id="hour-slider"
            type="range"
            min={0}
            max={23}
            step={1}
            value={hour}
            onChange={(e) => onHourChange(Number(e.target.value))}
            className="sim-slider w-24 sm:w-28"
          />
          <span className="w-11 font-mono font-medium tabular-nums text-slate-900">
            {formatHour(hour)}
          </span>
        </div>

        {/* Thermal Overlay Opacity (visible in heatmap modes) */}
        {viewMode !== 'natural' && (
          <div className="flex items-center gap-2 text-xs text-slate-700">
            <label htmlFor="opacity-slider" className="font-medium whitespace-nowrap">
              Heat
            </label>
            <input
              id="opacity-slider"
              type="range"
              min={0.25}
              max={1}
              step={0.05}
              value={thermalOpacity}
              onChange={(e) => onThermalOpacityChange(Number(e.target.value))}
              className="sim-slider w-20"
            />
            <span className="w-8 font-mono tabular-nums text-slate-900">
              {Math.round(thermalOpacity * 100)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
