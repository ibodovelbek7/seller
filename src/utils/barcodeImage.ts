export interface BarcodeModules {
  /** One character per module: "1" is a bar, "0" is a space. Quiet zones are not included. */
  bits: string;
  format: 'EAN-13' | 'EAN-8' | 'CODE-128';
}

const EAN_L = [
  '0001101', '0011001', '0010011', '0111101', '0100011',
  '0110001', '0101111', '0111011', '0110111', '0001011',
];
// Which of the six left-hand digits of an EAN-13 use the G set, by leading digit.
const EAN_PARITY = [
  'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
  'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL',
];

const invert = (bits: string) => bits.replace(/[01]/g, (bit) => (bit === '0' ? '1' : '0'));
const eanL = (digit: string) => EAN_L[Number(digit)];
const eanR = (digit: string) => invert(eanL(digit));
const eanG = (digit: string) => [...eanR(digit)].reverse().join('');
const encodeAll = (digits: string, encode: (digit: string) => string) =>
  [...digits].map(encode).join('');

const hasValidCheckDigit = (code: string) => {
  const sum = [...code]
    .reverse()
    .reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0);
  return sum % 10 === 0;
};

// Bar and space widths of Code 128 symbols 0-105, in order.
const CODE128_WIDTHS = (
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 ' +
  '112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 ' +
  '311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 ' +
  '112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 ' +
  '313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
  '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 ' +
  '122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 ' +
  '124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 ' +
  '114311 411113 411311 113141 114131 311141 411131 211412 211214 211232'
).split(' ');
const CODE128_STOP = '2331112';
const START_B = 104;
const START_C = 105;

const widthsToBits = (widths: string) =>
  [...widths].map((width, index) => (index % 2 ? '0' : '1').repeat(Number(width))).join('');

const encodeCode128 = (code: string): string => {
  const numericPairs = /^(\d\d)+$/.test(code);
  const values = numericPairs
    ? code.match(/\d\d/g)!.map(Number)
    : [...code].map((char) => char.charCodeAt(0) - 32);
  const start = numericPairs ? START_C : START_B;
  const checksum = values.reduce((sum, value, index) => sum + value * (index + 1), start) % 103;
  return (
    [start, ...values, checksum].map((value) => widthsToBits(CODE128_WIDTHS[value])).join('') +
    widthsToBits(CODE128_STOP)
  );
};

/**
 * Retail codes are drawn as EAN/UPC like on the package. Anything else, including a retail code
 * with a wrong check digit, becomes Code 128 so that a scanner reads exactly the stored value.
 */
export function encodeBarcode(value: string): BarcodeModules | null {
  const code = value.trim();
  if (/^\d{12,13}$/.test(code) && hasValidCheckDigit(code)) {
    const digits = code.padStart(13, '0'); // UPC-A is an EAN-13 that starts with 0
    const parity = EAN_PARITY[Number(digits[0])];
    const left = [...digits.slice(1, 7)]
      .map((digit, index) => (parity[index] === 'G' ? eanG(digit) : eanL(digit)))
      .join('');
    return { format: 'EAN-13', bits: `101${left}01010${encodeAll(digits.slice(7), eanR)}101` };
  }
  if (/^\d{8}$/.test(code) && hasValidCheckDigit(code)) {
    const left = encodeAll(code.slice(0, 4), eanL);
    return { format: 'EAN-8', bits: `101${left}01010${encodeAll(code.slice(4), eanR)}101` };
  }
  if (!/^[\x20-\x7e]{1,48}$/.test(code)) return null;
  return { format: 'CODE-128', bits: encodeCode128(code) };
}
