import * as THREE from "three";

/**
 * Campo del soffio di un oggetto: una griglia attorno all'oggetto (coordinate locali)
 * che ricorda dove è passato il cursore.
 *  - r, g: spinta in direzione opposta al cursore (codificata 0–1, 0.5 = nessuna spinta)
 *  - b: quanto quella zona deve passare dalla foto alle particelle
 * La spinta arriva rapida ma morbida e si spegne lentamente (tempo di ritorno),
 * così le particelle tornano al loro posto senza scatti.
 */

export const FIELD_SIZE = 96;
/** Lato della zona coperta dal campo, in unità locali (l'oggetto vale al massimo 1). */
export const FIELD_EXTENT = 2;

const ATTACK = 0.06; // secondi: spinta in arrivo
const SETTLED = 0.002;

export class BlowField {
  readonly texture: THREE.DataTexture;
  private bytes: Uint8Array;
  private push: Float32Array; // xy per cella
  private mask: Float32Array;
  private settled = true;

  constructor() {
    const n = FIELD_SIZE * FIELD_SIZE;
    this.push = new Float32Array(n * 2);
    this.mask = new Float32Array(n);
    this.bytes = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      this.bytes[i * 4] = 128;
      this.bytes[i * 4 + 1] = 128;
      this.bytes[i * 4 + 3] = 255;
    }
    this.texture = new THREE.DataTexture(this.bytes, FIELD_SIZE, FIELD_SIZE, THREE.RGBAFormat);
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.wrapS = this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.needsUpdate = true;
  }

  /** Il campo ha ancora qualcosa da far tornare a posto. */
  get active() {
    return !this.settled;
  }

  /**
   * @param cursor posizione del cursore in coordinate locali, o null se assente/lontano
   * @param radius raggio del soffio (unità locali)
   * @param returnTime secondi per tornare a riposo
   */
  update(dt: number, cursor: { x: number; y: number } | null, radius: number, returnTime: number) {
    if (this.settled && !cursor) return;

    const kAttack = 1 - Math.exp(-dt / ATTACK);
    const kRelease = 1 - Math.exp(-dt / Math.max(returnTime / 3, 0.01)); // ~95% in returnTime
    const cell = FIELD_EXTENT / FIELD_SIZE;
    const r = Math.max(radius, 1e-4);
    let max = 0;

    for (let y = 0; y < FIELD_SIZE; y++) {
      const ly = (y + 0.5) * cell - FIELD_EXTENT / 2;
      const border = y === 0 || y === FIELD_SIZE - 1;
      for (let x = 0; x < FIELD_SIZE; x++) {
        const i = y * FIELD_SIZE + x;
        const lx = (x + 0.5) * cell - FIELD_EXTENT / 2;

        let tx = 0;
        let ty = 0;
        let tm = 0;
        if (cursor && !border && x !== 0 && x !== FIELD_SIZE - 1) {
          const dx = lx - cursor.x;
          const dy = ly - cursor.y;
          const d = Math.hypot(dx, dy) / r;
          if (d < 1) {
            const fall = (1 - d) * (1 - d); // spinta che cala con la distanza
            const len = Math.hypot(dx, dy) || 1;
            tx = (dx / len) * fall;
            ty = (dy / len) * fall;
            const s = Math.min(Math.max((1 - d) / 0.65, 0), 1);
            tm = s * s * (3 - 2 * s); // zona sfaldata, piena vicino al cursore
          }
        }

        const px = this.push[i * 2];
        const py = this.push[i * 2 + 1];
        const m = this.mask[i];
        const k = tm > m ? kAttack : kRelease;
        const kp = tx * tx + ty * ty > px * px + py * py ? kAttack : kRelease;

        const nx = px + (tx - px) * kp;
        const ny = py + (ty - py) * kp;
        const nm = m + (tm - m) * k;
        this.push[i * 2] = nx;
        this.push[i * 2 + 1] = ny;
        this.mask[i] = nm;
        max = Math.max(max, Math.abs(nx), Math.abs(ny), nm);

        // La texture ha l'origine in basso: la riga y corrisponde già a ly crescente.
        this.bytes[i * 4] = Math.round((nx * 0.5 + 0.5) * 255);
        this.bytes[i * 4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        this.bytes[i * 4 + 2] = Math.round(nm * 255);
      }
    }

    this.settled = max < SETTLED && !cursor;
    if (this.settled) {
      this.push.fill(0);
      this.mask.fill(0);
      for (let i = 0; i < this.mask.length; i++) {
        this.bytes[i * 4] = 128;
        this.bytes[i * 4 + 1] = 128;
        this.bytes[i * 4 + 2] = 0;
      }
    }
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}
