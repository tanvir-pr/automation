"use client";

/** Minimal Code 128-B SVG — scannable bars for label print (no deps). */

const START_B = 104;
const STOP = 106;

function code128Values(text: string): number[] {
  const values: number[] = [START_B];
  let checksum = START_B;
  let pos = 1;
  for (let i = 0; i < text.length; i += 1) {
    let code = text.charCodeAt(i) - 32;
    if (code < 0 || code > 95) code = 0; // unsupported → space
    values.push(code);
    checksum += code * pos;
    pos += 1;
  }
  values.push(checksum % 103);
  values.push(STOP);
  return values;
}

/** Patterns: 11 modules for symbols, stop is 13. 1=bar, 0=space. */
const PATTERNS: string[] = [
  "11011001100","11001101100","11001100110","10010011000","10010001100",
  "10001001100","10011001000","10011000100","10001100100","11001001000",
  "11001000100","11000100100","10110011100","10011011100","10011001110",
  "10111001100","10011101100","10011100110","11001110010","11001011100",
  "11001001110","11011100100","11001110100","11101101110","11101001100",
  "11100101100","11100100110","11101100100","11100110100","11100110010",
  "11011011000","11011000110","11000110110","10100011000","10001011000",
  "10001000110","10110001000","10001101000","10001100010","11010001000",
  "11000101000","11000100010","10110111000","10110001110","10001101110",
  "10111011000","10111000110","10001110110","11101110110","11010001110",
  "11000101110","11011101000","11011100010","11011101110","11101011000",
  "11101000110","11100010110","11101101000","11101100010","11100011010",
  "11101111010","11001000010","11110001010","10100110000","10100001100",
  "10010110000","10010000110","10000101100","10000100110","10110010000",
  "10110000100","10011010000","10011000010","10000110100","10000110010",
  "11000010010","11001010000","11110111010","11000010100","10001111010",
  "10100111100","10010111100","10010011110","10111100100","10011110100",
  "10011110010","11110100100","11110010100","11110010010","11011011110",
  "11011110110","11110110110","10101111000","10100011110","10001011110",
  "10111101000","10111100010","11110101000","11110100010","10111011110",
  "10111101110","11101011110","11110101110","11010000100","11010010000",
  "11010011100","1100011101011",
];

export function BarcodeSvg({
  value,
  height = 42,
  moduleWidth = 1.4,
  className,
}: {
  value: string;
  height?: number;
  moduleWidth?: number;
  className?: string;
}) {
  const text = (value || "").trim();
  if (!text) return null;

  const values = code128Values(text);
  let modules = "";
  for (const v of values) {
    modules += PATTERNS[v] || PATTERNS[0];
  }

  const width = modules.length * moduleWidth;
  const rects: { x: number; w: number }[] = [];
  let i = 0;
  while (i < modules.length) {
    if (modules[i] === "1") {
      let j = i;
      while (j < modules.length && modules[j] === "1") j += 1;
      rects.push({ x: i * moduleWidth, w: (j - i) * moduleWidth });
      i = j;
    } else {
      i += 1;
    }
  }

  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Barcode ${text}`}
    >
      <rect x={0} y={0} width={width} height={height} fill="#fff" />
      {rects.map((r, idx) => (
        <rect key={idx} x={r.x} y={0} width={r.w} height={height} fill="#000" />
      ))}
    </svg>
  );
}
