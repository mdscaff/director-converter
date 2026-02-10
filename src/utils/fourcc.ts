export function readFourCC(view: DataView, offset: number): string {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3)
  );
}

export function fourCCToUint32(fourcc: string): number {
  return (
    (fourcc.charCodeAt(0) << 24) |
    (fourcc.charCodeAt(1) << 16) |
    (fourcc.charCodeAt(2) << 8) |
    fourcc.charCodeAt(3)
  );
}
