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
  // Ingresso del sito: le particelle girano in un vortice attorno al centro dello
  // schermo, poi volano a comporre il loro oggetto.
  uniform float uIntroOn;       // 1 = ingresso in corso
  uniform float uIntro;         // 0 = nel vortice, 1 = al loro posto nell'oggetto
  uniform float uIntroFill;     // quota di particelle visibili (cresce col contatore)
  uniform float uIntroAngle;    // rotazione del vortice (radianti)
  uniform vec2 uIntroCenter;    // centro dello schermo, in unità locali
  uniform vec2 uIntroRadius;    // raggi del vortice (ellisse), in unità locali
  uniform float uIntroInk;      // opacità massima nel vortice
  uniform float uIntroDensity;  // quota di particelle visibili nel vortice
  // "Tieni premuto": tutta l'aria del museo forma un cubo isometrico al centro dello
  // schermo (vedi src/lib/gather.ts).
  uniform float uGather;        // 0 = a casa, 1 = cubo completo
  uniform float uGatherBounce;  // 1 = espirazione da cubo completo: si apre come un soffio
  uniform float uCubeFill;      // 1 = nel cubo compaiono anche i posti trasparenti (telefono)
  uniform float uBounce;        // quanto vanno oltre casa prima di tornare
  uniform vec2 uCubeCenter;     // centro dello schermo, in unità locali
  uniform float uCubeR;         // raggio dell'esagono del cubo, in unità locali
  uniform float uCubeEdges;     // quota di particelle sugli spigoli (0–1)
  uniform float uGatherTime;    // secondi dalla pressione (il pulviscolo fluttua)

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

  // Va e viene fra 0 e 1 (onda triangolare): una particella che fluttua rimbalza
  // sulle pareti del cubo invece di uscirne
  float bounce01(float x) {
    return 1.0 - abs(1.0 - 2.0 * fract(x * 0.5));
  }

  // Vertice k dell'esagono (punta in alto), raggio 1
  // Ingresso: un campo di flusso morbido e comune a tutte le particelle. Vicine si
  // muovono insieme, così la nuvola fa scie e addensamenti come fumo (non rumore).
  vec2 introFlow(vec2 x, float t) {
    vec2 a = vec2(
      sin(x.y * 1.9 + t * 0.7 + sin(x.x * 1.3 - t * 0.4) * 1.2),
      cos(x.x * 1.7 - t * 0.5 + sin(x.y * 1.5 + t * 0.3) * 1.2)
    );
    vec2 b = vec2(sin(x.y * 4.1 - t * 0.9 + x.x * 1.7), cos(x.x * 3.7 + t * 1.1 - x.y * 2.3));
    return a + 0.35 * b;
  }

  vec2 hexV(float k) {
    float a = radians(90.0 + 60.0 * k);
    return vec2(cos(a), sin(a));
  }

  // Il posto di questa particella nel cubo (raggio 1, centro 0). Sugli spigoli: uno dei
  // nove visibili (i sei lati dell'esagono e i tre interni che si incontrano al centro,
  // che disegnano la faccia di sopra). Altrimenti un punto del volume, proiettato.
  vec2 cubeSpot(float onEdge, out float isEdge) {
    float h1 = fract(aRandom.x * 91.7 + aRandom.w * 13.3);
    float h2 = fract(aRandom.y * 47.1 + aRandom.z * 29.9);
    float h3 = fract(aRandom.z * 63.7 + aRandom.x * 17.3);
    float h4 = fract(aRandom.w * 37.9 + aRandom.y * 53.1);
    isEdge = step(h1, onEdge);
    if (isEdge > 0.5) {
      float k = floor(h2 * 9.0);
      vec2 a = k < 6.0 ? hexV(k) : vec2(0.0);
      vec2 b = k < 6.0 ? hexV(mod(k + 1.0, 6.0)) : hexV(1.0 + 2.0 * (k - 6.0));
      // esattamente sulla linea: un filo di 1 px
      return mix(a, b, h3);
    }
    // Volume: dal vertice in basso (3) lungo i tre spigoli che ne partono. Il
    // pulviscolo fluttua piano, ognuno con la sua velocità e direzione, sempre dentro.
    vec3 vel = (fract(aRandom.wxy * vec3(19.3, 27.1, 11.7)) - 0.5) * 0.12;
    vec3 uvw = vec3(
      bounce01(h2 + vel.x * uGatherTime),
      bounce01(h3 + vel.y * uGatherTime),
      bounce01(h4 + vel.z * uGatherTime + 0.02 * uGatherTime) // l'aria sale appena
    );
    vec2 v3 = hexV(3.0);
    // Metà del pulviscolo riempie il volume (più fitto al centro: profondità); l'altra
    // metà si stende in modo uniforme sulle tre facce, così anche gli angoli e il fondo
    // del cubo, dove il volume proiettato si dirada, hanno un contorno definito.
    if (fract(h1 * 5.31 + h3 * 2.17) < 0.5) {
      float face = floor(fract(h2 * 3.7 + h4 * 1.3) * 3.0);
      vec2 a = face < 0.5 ? hexV(1.0) : face < 1.5 ? hexV(1.0) : v3;
      vec2 b = face < 0.5 ? hexV(5.0) : face < 1.5 ? v3 : hexV(5.0);
      return uvw.x * a + uvw.y * b;
    }
    return v3 + uvw.x * (hexV(2.0) - v3) + uvw.y * (hexV(4.0) - v3) + uvw.z * (vec2(0.0) - v3);
  }

  float backOut(float x, float s) {
    float y = x - 1.0;
    return 1.0 + (s + 1.0) * y * y * y + s * y * y;
  }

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

    float introShow = 1.0;
    float introInk = 1.0;
    if (uIntroOn > 0.5) {
      // Attorno al centro (lì c'è il contatore), trascinate da un flusso comune che le
      // raccoglie in scie e le dirada altrove; in più un piccolo vagare di ognuna.
      float h = fract(aRandom.x * 12.9898 + aRandom.y * 78.233);
      float rr = mix(0.28, 1.0, sqrt(fract(aRandom.w * 7.31 + aRandom.z * 3.17)));
      float th = aRandom.x * 6.2831853 + uIntroAngle * 0.25;
      float t = uIntroAngle * 2.2;
      vec4 fq = vec4(0.6, 0.9, 1.3, 1.7) + 1.4 * fract(aRandom * vec4(17.1, 23.3, 31.7, 41.9));
      vec4 ph = 6.2831853 * fract(aRandom.yzwx * vec4(13.7, 19.3, 7.9, 11.1));
      vec2 wander = vec2(
        sin(t * fq.x + ph.x) + 0.6 * sin(t * fq.z + ph.z),
        cos(t * fq.y + ph.y) + 0.6 * sin(t * fq.w + ph.w)
      ) * 0.05;
      vec2 q = vec2(cos(th), sin(th)) * rr;
      float tf = uIntroAngle * 2.0;
      q += introFlow(q * 1.1, tf) * 0.3;
      q += introFlow(q * 2.0 + 3.1, tf * 1.4) * 0.12;
      vec2 vortex = uIntroCenter + (q + wander) * uIntroRadius;
      // Volo verso casa: partenze scaglionate, arrivo dolce
      float c = clamp(uIntro * 1.5 - aRandom.z * 0.5, 0.0, 1.0);
      float ce = c * c * (3.0 - 2.0 * c);
      p.xy = mix(vortex, p.xy, ce);
      // Compaiono in proporzione al contatore
      introShow = clamp((uIntroFill * 1.03 - h) / 0.03, 0.0, 1.0);
      // Aria, non polvere: nel vortice ne resta visibile solo una parte, ognuna con la
      // sua trasparenza (molte appena accennate, poche più piene) e più leggere verso il
      // bordo, come le particelle disperse degli oggetti. Tornando a casa riprendono
      // la loro opacità; le nascoste compaiono strada facendo.
      float keep = step(fract(aRandom.y * 41.3 + aRandom.w * 17.7), uIntroDensity);
      float vary = mix(0.25, 1.0, pow(fract(aRandom.z * 29.1 + aRandom.x * 5.3), 1.4));
      float edgeFade = 1.0 - 0.6 * smoothstep(0.55, 1.0, rr);
      introInk = mix(uIntroInk * vary * edgeFade * keep, 1.0, ce);
    }

    float gatherShow = 0.0;
    float gatherDust = 1.0;
    float edgeInk = 0.0; // 1 = particella dello spigolo, arrivata
    float fill = 0.0; // posto trasparente che nel cubo diventa visibile
    if (uGather > 0.0) {
      float isEdge;
      vec2 local = cubeSpot(uCubeEdges, isEdge);
      vec2 spot = uCubeCenter + local * uCubeR;
      // Senza spigoli il cubo si legge dalle tre facce, ognuna di un tono: sopra chiara,
      // a sinistra media, a destra scura (luce da sinistra in alto). Le facce sono le tre
      // fette dell'esagono fra i raggi a 30°, 150° e 270°; il tono è del punto in cui
      // la particella si trova, quindi resta fermo mentre lei fluttua.
      float ang = mod(degrees(atan(local.y, local.x)) + 360.0, 360.0);
      float shade = ang >= 30.0 && ang < 150.0 ? 0.4 : ang >= 150.0 && ang < 270.0 ? 0.7 : 1.0;
      // Partono prima quelle dei bordi dell'oggetto, poi via via l'interno
      float lag = (1.0 - edge) * 0.7 + aRandom.z * 0.3;
      float st = 0.6;
      float g = clamp(uGather * (1.0 + st) - lag * st, 0.0, 1.0);
      if (uGatherBounce > 0.5) {
        // Espirazione da cubo completo: un soffio che va un poco oltre casa e torna
        p.xy = mix(p.xy, spot, 1.0 - backOut(1.0 - g, uBounce));
      } else {
        float ge = g * g * (3.0 - 2.0 * g);
        // traiettoria appena curva, come nei voli tra oggetti
        float arc = aRandom.y * 6.2831853;
        p.xy = mix(p.xy, spot, ge) + vec2(cos(arc), sin(arc)) * sin(3.14159265 * ge) * uCubeR * 0.15;
      }
      gatherShow = smoothstep(0.0, 0.15, uGather);
      // il pulviscolo del volume più trasparente e più piccolo; gli spigoli sottili ma
      // ben leggibili
      // spigoli: linea continua ma leggera (la densità lungo la linea la decide
      // uCubeEdges, vedi ObjectCloud)
      gatherDust = mix(1.0, mix(0.42 * shade, 0.28, isEdge), smoothstep(0.0, 1.0, g));
      edgeInk = isEdge * smoothstep(0.0, 1.0, g);
      // Telefono: una sola nuvola, con i posti per l'oggetto più grande. Quelli in più
      // ricopiano il colore di una particella dell'oggetto ma sono trasparenti: nel cubo
      // compaiono anche loro, così il cubo è pieno e dello stesso tono dell'oggetto.
      fill = uCubeFill * smoothstep(0.0, 1.0, g);
    }

    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = mix(uSizeMin, uSizeMax, aRandom.w) * uPixelRatio * mix(1.0, 0.85, 1.0 - gatherDust);
    // sugli spigoli 1 px esatto
    gl_PointSize = mix(gl_PointSize, uPixelRatio, edgeInk);

    // Visibili appena la foto inizia a svanire (sotto la foto, quindi nessun vuoto),
    // oppure dove il soffio ha sfaldato la foto.
    float show = max(smoothstep(0.0, xf * 0.5, disperse), blown);
    show = mix(1.0, show, uPhoto); // senza foto le particelle sono sempre visibili
    show = max(max(show, uPhotoHide), gatherShow);
    float opacity = mix(uOpacityComposed, uOpacityDispersed, disperse);
    float travel = clamp(amount / max(uEdgeSpread, 1e-4), 0.0, 1.0);

    vColor = color.rgb;
    // nel cubo: piena opacità sugli spigoli (né dispersione né lontananza)
    float ink = mix(opacity * (1.0 - uFarFade * travel), 1.0, gatherShow) * gatherDust;
    vAlpha = max(color.a, fill) * show * ink * uAlpha * introShow * introInk;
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
