"use client";

import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { MuseumObject } from "@/data/objects";
import { breath } from "@/lib/breath";
import { cursor } from "@/lib/cursor";
import { MAX_PARTICLES, particleParams } from "@/lib/particle-params";
import { sampleImage } from "@/lib/sample-image";
import { BlowField, FIELD_EXTENT } from "./blow-field";
import { photoFragment, photoVertex, pointsFragment, pointsVertex } from "./shaders";

type Props = { object: MuseumObject };

type Assets = {
  points: THREE.BufferGeometry;
  plane: THREE.BufferGeometry;
  photo: THREE.Texture;
};

/** Piano con la foto ritagliata sul soggetto: stesse dimensioni locali della nuvola. */
function makePlane(width: number, height: number, b: MuseumObject["bounds"]) {
  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    // uv del piano 0–1 → porzione della texture che contiene il soggetto
    // (texture con flipY: v = 1 è il bordo alto dell'immagine)
    uv.setXY(i, b.x + uv.getX(i) * b.w, 1 - b.y - (1 - uv.getY(i)) * b.h);
  }
  uv.needsUpdate = true;
  return geo;
}

export default function ObjectCloud({ object }: Props) {
  const group = useRef<THREE.Group>(null);
  const pointsMat = useRef<THREE.ShaderMaterial>(null);
  const photoMat = useRef<THREE.ShaderMaterial>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const [assets, setAssets] = useState<Assets | null>(null);
  const [field] = useState(() => new BlowField());

  // Campiona l'immagine una volta sola, al massimo delle particelle: il numero visibile
  // si regola poi con drawRange, senza ricalcolare nulla.
  useEffect(() => {
    let cancelled = false;
    let created: Assets | null = null;
    sampleImage(object.immagine, object.bounds, MAX_PARTICLES).then((cloud) => {
      if (cancelled) return;
      const points = new THREE.BufferGeometry();
      points.setAttribute("position", new THREE.BufferAttribute(cloud.position, 3));
      points.setAttribute("aColor", new THREE.BufferAttribute(cloud.color, 4));
      points.setAttribute("aEdge", new THREE.BufferAttribute(cloud.edge, 1));
      points.setAttribute("aOutward", new THREE.BufferAttribute(cloud.outward, 2));
      points.setAttribute("aRandom", new THREE.BufferAttribute(cloud.random, 4));

      // Colori "grezzi" come per le particelle: nessuna conversione, così coincidono.
      const photo = new THREE.Texture(cloud.image);
      photo.colorSpace = THREE.NoColorSpace;
      photo.anisotropy = 4;
      photo.needsUpdate = true;

      created = { points, plane: makePlane(cloud.width, cloud.height, object.bounds), photo };
      setAssets(created);
    });
    return () => {
      cancelled = true;
      created?.points.dispose();
      created?.plane.dispose();
      created?.photo.dispose();
    };
  }, [object]);

  useEffect(() => () => field.dispose(), [field]);

  // Valori iniziali; poi useFrame aggiorna esplicitamente entrambi i materiali a ogni frame.
  // (I due materiali NON condividono oggetti uniform: in sviluppo React/R3F possono
  // rimontarli e la foto resterebbe agganciata a una copia mai aggiornata.)
  const [pointsUniforms] = useState(() => ({
    uBreath: { value: 1 },
    uCrossfade: { value: particleParams.crossfade },
    uField: { value: null as THREE.Texture | null },
    uFieldExtent: { value: FIELD_EXTENT },
    uTime: { value: 0 },
    uEdgeSpread: { value: 0 },
    uInnerSpread: { value: 0 },
    uDrift: { value: 0 },
    uSizeMin: { value: 1 },
    uSizeMax: { value: 1 },
    uPixelRatio: { value: 1 },
    uOpacityComposed: { value: 1 },
    uOpacityDispersed: { value: 1 },
    uFarFade: { value: 0 },
    uBlowStrength: { value: 0 },
  }));
  const [photoUniforms] = useState(() => ({
    uBreath: { value: 1 },
    uCrossfade: { value: particleParams.crossfade },
    uField: { value: null as THREE.Texture | null },
    uFieldExtent: { value: FIELD_EXTENT },
    uMap: { value: null as THREE.Texture | null },
  }));

  useFrame(({ size, gl, invalidate }, delta) => {
    const g = group.current;
    const pm = pointsMat.current;
    const fm = photoMat.current;
    if (!g || !pm || !fm || !assets) return;

    anchor.current ??= document.querySelector<HTMLElement>(`[data-particle-anchor="${object.slug}"]`);
    const el = anchor.current;
    if (!el) return;

    const p = particleParams;

    // La tela è fissa: l'oggetto segue il suo riquadro nella pagina.
    const rect = el.getBoundingClientRect();
    const side = Math.max(rect.width, rect.height);
    const margin = side * (0.5 + p.edgeSpread + p.drift + p.blowStrength);
    const onScreen = rect.bottom > -margin && rect.top < size.height + margin;
    g.visible = onScreen;
    if (!onScreen) return;

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    g.position.set(cx - size.width / 2, size.height / 2 - cy, 0);
    g.scale.set(side, side, 1);

    // Soffio: si ferma insieme a tutto il resto quando l'utente tiene premuto.
    if (!breath.paused) {
      let local: { x: number; y: number } | null = null;
      if (cursor.active) {
        const lx = (cursor.x - cx) / side;
        const ly = (cy - cursor.y) / side;
        const reach = FIELD_EXTENT / 2 + p.blowRadius;
        if (Math.abs(lx) < reach && Math.abs(ly) < reach) local = { x: lx, y: ly };
      }
      field.update(Math.min(delta, 0.1), local, p.blowRadius, p.blowReturn);
      if (field.active) invalidate();
    }

    const value = breath.value;

    const f = fm.uniforms;
    f.uBreath.value = value;
    f.uCrossfade.value = p.crossfade;
    f.uField.value = field.texture;
    f.uMap.value = assets.photo;

    const u = pm.uniforms;
    u.uBreath.value = value;
    u.uCrossfade.value = p.crossfade;
    u.uField.value = field.texture;
    u.uTime.value = breath.time;
    u.uEdgeSpread.value = p.edgeSpread;
    u.uInnerSpread.value = p.innerSpread;
    u.uDrift.value = p.drift;
    u.uSizeMin.value = p.sizeMin;
    u.uSizeMax.value = p.sizeMax;
    u.uPixelRatio.value = gl.getPixelRatio();
    u.uOpacityComposed.value = p.opacityComposed;
    u.uOpacityDispersed.value = p.opacityDispersed;
    u.uFarFade.value = p.farFade;
    u.uBlowStrength.value = p.blowStrength;
    assets.points.setDrawRange(0, Math.min(p.count, MAX_PARTICLES));

  });

  if (!assets) return null;
  return (
    <group ref={group}>
      <points geometry={assets.points} frustumCulled={false} renderOrder={0}>
        <shaderMaterial
          ref={pointsMat}
          vertexShader={pointsVertex}
          fragmentShader={pointsFragment}
          uniforms={pointsUniforms}
          transparent
          depthTest={false}
          depthWrite={false}
        />
      </points>
      {/* La foto sta sopra: mentre svanisce scopre le particelle già al loro posto */}
      <mesh geometry={assets.plane} frustumCulled={false} renderOrder={1}>
        <shaderMaterial
          ref={photoMat}
          vertexShader={photoVertex}
          fragmentShader={photoFragment}
          uniforms={photoUniforms}
          transparent
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
