// Coordinate locali: il lato maggiore dell'oggetto vale 1 (il gruppo viene poi scalato
// in pixel CSS). Dispersione, deriva e soffio sono in queste unità.
//
// uField è il "campo del soffio": una piccola texture attorno all'oggetto che porta,
// per ogni punto, la spinta del cursore (rg, codificata 0–1) e quanto quella zona
// deve passare dalla foto alle particelle (b).

const common = /* glsl */ `
  uniform float uBreath;        // 0 = fine espirazione, 1 = polmoni pieni
  uniform float uCrossfade;     // quota della dispersione in cui la foto lascia il posto alle particelle
  uniform float uPhoto;         // 1 = foto nitida al pieno, 0 = sempre particelle
  uniform sampler2D uField;
  uniform float uFieldExtent;

  vec4 field(vec2 local) {
    return texture2D(uField, local / uFieldExtent + 0.5);
  }
`;

export const pointsVertex = /* glsl */ `
  ${common}
  uniform float uTime;          // secondi di respiro (fermi in pausa)
  uniform float uEdgeSpread;
  uniform float uInnerSpread;
  uniform float uDrift;
  uniform float uSizeMin;
  uniform float uSizeMax;
  uniform float uPixelRatio;
  uniform float uOpacityComposed;
  uniform float uOpacityDispersed;
  uniform float uFarFade;
  uniform float uBlowStrength;
  uniform float uMorph;         // volo verso un altro oggetto: 0 = partenza, 1 = arrivato
  uniform float uMorphStagger;
  uniform float uMorphArc;
  uniform float uPhotoHide;     // 1 = foto nascosta (in volo e subito dopo): particelle visibili
  uniform float uAlpha;         // dissolvenza dell'intera nuvola (passaggio gallery ↔ dettaglio)

  attribute vec4 aColor;
  attribute float aEdge;
  attribute vec2 aOutward;
  attribute vec4 aRandom;
  // Da dove parte il volo (stesse unità locali dell'oggetto di arrivo)
  attribute vec3 aFrom;
  attribute vec4 aFromColor;
  attribute vec3 aFromShape;    // bordo, direzione verso fuori

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Volo: partenze scaglionate, traiettorie leggermente curve.
    // (Stessa formula di stateAt in shape.ts: tenerle allineate.)
    float m = clamp(uMorph * (1.0 + uMorphStagger) - aRandom.z * uMorphStagger, 0.0, 1.0);
    float e = m * m * (3.0 - 2.0 * m);
    float arcAngle = aRandom.y * 6.2831853;
    vec3 home = mix(aFrom, position, e);
    home.xy += vec2(cos(arcAngle), sin(arcAngle)) * sin(3.14159265 * m) * uMorphArc * (0.4 + 0.6 * aRandom.x);
    vec4 color = mix(aFromColor, aColor, e);
    float edge = mix(aFromShape.x, aEdge, e);
    vec2 outward = mix(aFromShape.yz, aOutward, e);

    float disperse = 1.0 - uBreath;
    float xf = max(uCrossfade, 1e-4);

    // Durante la dissolvenza le particelle restano praticamente sui loro pixel,
    // poi il movimento prende la sua velocità piena.
    float motion = disperse * smoothstep(0.0, xf, disperse);

    // Bordi molto più mobili dell'interno: l'oggetto resta riconoscibile
    float spread = mix(uInnerSpread, uEdgeSpread, edge * edge);

    // Direzione: casuale all'interno, sempre più "verso fuori" sui bordi
    float angle = aRandom.x * 6.2831853;
    vec2 dir = mix(vec2(cos(angle), sin(angle)), outward, 0.6 * edge);
    dir /= max(length(dir), 1e-4);

    float amount = spread * (0.3 + 0.7 * aRandom.y) * motion;

    // Piccolo moto lento, solo quando le particelle sono sciolte
    float t = uTime * (0.2 + 0.3 * aRandom.z) + aRandom.z * 6.2831853;
    vec2 wobble = vec2(sin(t), cos(t * 1.3)) * 0.12 * amount;

    // Aria che sale
    float rise = uDrift * motion * (0.4 + 0.6 * aRandom.w);

    vec3 p = home + vec3(dir * amount + wobble + vec2(0.0, rise), 0.0);

    // Soffio del cursore
    vec4 f = field(p.xy);
    p.xy += (f.rg * 2.0 - 1.0) * uBlowStrength;
    float blown = f.b;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = mix(uSizeMin, uSizeMax, aRandom.w) * uPixelRatio;

    // Visibili appena la foto inizia a svanire (sotto la foto, quindi nessun vuoto),
    // oppure dove il soffio ha sfaldato la foto.
    float show = max(smoothstep(0.0, xf * 0.5, disperse), blown);
    show = mix(1.0, show, uPhoto); // senza foto le particelle sono sempre visibili
    show = max(show, uPhotoHide);
    float opacity = mix(uOpacityComposed, uOpacityDispersed, disperse);
    float travel = clamp(amount / max(uEdgeSpread, 1e-4), 0.0, 1.0);

    vColor = color.rgb;
    vAlpha = color.a * show * opacity * (1.0 - uFarFade * travel) * uAlpha;
  }
`;

export const pointsFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha < 0.002) discard;
    gl_FragColor = vec4(vColor, vAlpha);
  }
`;

export const photoVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vLocal;

  void main() {
    vUv = uv;
    vLocal = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const photoFragment = /* glsl */ `
  ${common}
  uniform sampler2D uMap;
  uniform float uPhotoHide;
  uniform float uAlpha;
  varying vec2 vUv;
  varying vec2 vLocal;

  void main() {
    float disperse = 1.0 - uBreath;
    float photo = 1.0 - smoothstep(0.0, max(uCrossfade, 1e-4), disperse);
    photo *= (1.0 - field(vLocal).b) * uPhoto * (1.0 - uPhotoHide);

    vec4 tex = texture2D(uMap, vUv);
    float a = tex.a * photo * uAlpha;
    if (a < 0.002) discard;
    gl_FragColor = vec4(tex.rgb, a);
  }
`;
