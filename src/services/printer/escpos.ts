/**
 * ESC/POS command builder - reusable, framework-agnostic.
 *
 * Dipakai oleh printerService untuk merender struk thermal sebelum dikirim
 * via Bluetooth/USB. Method `build()` return Uint8Array siap kirim.
 *
 * Referensi command dari spec ESC/POS Epson generik. Sebagian besar printer
 * thermal Cina (XPrinter, Bluetooth POS-58/POS-80) kompatibel.
 */

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

export type Align = 'left' | 'center' | 'right';

export class EscPosBuilder {
  private chunks: number[][] = [];

  /** Width karakter (kolom) berdasarkan paper size. 58mm = 32, 80mm = 48. */
  static columnsFor(paperWidth: 58 | 80): number {
    return paperWidth === 80 ? 48 : 32;
  }

  /** Reset printer ke default. Wajib dipanggil di awal. */
  init(): this {
    this.chunks.push([ESC, 0x40]); // ESC @
    return this;
  }

  /** Set codepage CP437 (default ASCII). Aman untuk teks Indonesia tanpa diakritik. */
  codepage(): this {
    this.chunks.push([ESC, 0x74, 0x00]);
    return this;
  }

  align(a: Align): this {
    const v = a === 'center' ? 0x01 : a === 'right' ? 0x02 : 0x00;
    this.chunks.push([ESC, 0x61, v]);
    return this;
  }

  bold(on: boolean): this {
    this.chunks.push([ESC, 0x45, on ? 0x01 : 0x00]);
    return this;
  }

  /** Double-size text. Mode width+height = 0x11. */
  doubleSize(on: boolean): this {
    this.chunks.push([GS, 0x21, on ? 0x11 : 0x00]);
    return this;
  }

  /** Underline 1-dot (off=0). */
  underline(on: boolean): this {
    this.chunks.push([ESC, 0x2d, on ? 0x01 : 0x00]);
    return this;
  }

  text(value: string): this {
    this.chunks.push(encodeAscii(value));
    return this;
  }

  line(value = ''): this {
    this.chunks.push(encodeAscii(value));
    this.chunks.push([LF]);
    return this;
  }

  newline(count = 1): this {
    for (let i = 0; i < count; i++) this.chunks.push([LF]);
    return this;
  }

  /** Garis pemisah ('-' atau '=') sepanjang lebar kolom. */
  separator(char = '-', columns: number): this {
    return this.line(char.repeat(columns));
  }

  /** Format dua kolom kiri-kanan ("Item ............ value"). */
  twoColumn(left: string, right: string, columns: number, padChar = ' '): this {
    const lt = left ?? '';
    const rt = right ?? '';
    if (lt.length + rt.length >= columns) {
      // Wrap kalau kepanjangan
      this.line(lt);
      this.line(rt.padStart(columns));
      return this;
    }
    const space = columns - lt.length - rt.length;
    return this.line(`${lt}${padChar.repeat(space)}${rt}`);
  }

  /** Cut paper (full cut). Banyak printer 58mm tidak support, jadi ini opsional. */
  cut(): this {
    this.chunks.push([GS, 0x56, 0x00]);
    return this;
  }

  /** Feed beberapa baris di akhir biar gampang sobek. */
  feedAndCut(feed = 4): this {
    this.newline(feed);
    return this.cut();
  }

  build(): Uint8Array {
    const total = this.chunks.reduce((acc, c) => acc + c.length, 0);
    const out = new Uint8Array(total);
    let i = 0;
    for (const c of this.chunks) {
      out.set(c, i);
      i += c.length;
    }
    return out;
  }
}

/**
 * Encoder ASCII sederhana. Untuk teks Indonesia umumnya cukup
 * (huruf latin standar). Karakter di luar ASCII di-replace `?`.
 */
function encodeAscii(s: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    out.push(code <= 0x7f ? code : 0x3f);
  }
  return out;
}
