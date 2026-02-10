import { InkType } from '../types/common.ts';

export function applyInk(
  ink: InkType,
  sourceCanvas: OffscreenCanvas,
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  blend: number,
): void {
  switch (ink) {
    case InkType.Copy:
      ctx.drawImage(sourceCanvas, x, y);
      break;

    case InkType.Transparent:
      drawTransparent(sourceCanvas, ctx, x, y);
      break;

    case InkType.Matte:
      drawMatte(sourceCanvas, ctx, x, y);
      break;

    case InkType.Blend:
      ctx.save();
      ctx.globalAlpha = blend / 100;
      ctx.drawImage(sourceCanvas, x, y);
      ctx.restore();
      break;

    case InkType.BackgroundTransparent:
      drawTransparent(sourceCanvas, ctx, x, y);
      break;

    case InkType.Reverse: {
      drawPixelOp(sourceCanvas, ctx, x, y, (sr, sg, sb, _sa, dr, dg, db) => [
        dr ^ sr, dg ^ sg, db ^ sb, 255,
      ]);
      break;
    }

    case InkType.Ghost: {
      drawPixelOp(sourceCanvas, ctx, x, y, (sr, sg, sb, _sa, dr, dg, db) => {
        // Only draw where source is white
        if (sr > 240 && sg > 240 && sb > 240) {
          return [sr, sg, sb, 255];
        }
        return [dr, dg, db, 255];
      });
      break;
    }

    case InkType.NotCopy: {
      const tmpCtx = sourceCanvas.getContext('2d')!;
      const imgData = tmpCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
      const d = imgData.data;
      for (let i = 0; i < d.length; i += 4) {
        d[i] = 255 - d[i];
        d[i + 1] = 255 - d[i + 1];
        d[i + 2] = 255 - d[i + 2];
      }
      tmpCtx.putImageData(imgData, 0, 0);
      ctx.drawImage(sourceCanvas, x, y);
      break;
    }

    case InkType.Add: {
      drawPixelOp(sourceCanvas, ctx, x, y, (sr, sg, sb, _sa, dr, dg, db) => [
        Math.min(255, dr + sr),
        Math.min(255, dg + sg),
        Math.min(255, db + sb),
        255,
      ]);
      break;
    }

    case InkType.Subtract: {
      drawPixelOp(sourceCanvas, ctx, x, y, (sr, sg, sb, _sa, dr, dg, db) => [
        Math.max(0, dr - sr),
        Math.max(0, dg - sg),
        Math.max(0, db - sb),
        255,
      ]);
      break;
    }

    case InkType.Lightest: {
      drawPixelOp(sourceCanvas, ctx, x, y, (sr, sg, sb, _sa, dr, dg, db) => [
        Math.max(dr, sr),
        Math.max(dg, sg),
        Math.max(db, sb),
        255,
      ]);
      break;
    }

    case InkType.Darkest: {
      drawPixelOp(sourceCanvas, ctx, x, y, (sr, sg, sb, _sa, dr, dg, db) => [
        Math.min(dr, sr),
        Math.min(dg, sg),
        Math.min(db, sb),
        255,
      ]);
      break;
    }

    default:
      // Fallback: just draw it
      ctx.drawImage(sourceCanvas, x, y);
      break;
  }
}

function drawTransparent(
  sourceCanvas: OffscreenCanvas,
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
): void {
  // Make white pixels transparent
  const srcCtx = sourceCanvas.getContext('2d')!;
  const imgData = srcCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i] >= 250 && d[i + 1] >= 250 && d[i + 2] >= 250) {
      d[i + 3] = 0; // Make white transparent
    }
  }

  srcCtx.putImageData(imgData, 0, 0);
  ctx.drawImage(sourceCanvas, x, y);
}

function drawMatte(
  sourceCanvas: OffscreenCanvas,
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
): void {
  // Matte: flood-fill from corners to determine transparent regions
  const srcCtx = sourceCanvas.getContext('2d')!;
  const imgData = srcCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
  const d = imgData.data;
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;

  // Simple matte: use the corner pixel color as the transparent color
  const bgR = d[0];
  const bgG = d[1];
  const bgB = d[2];
  const tolerance = 10;

  // Flood fill from all four corners
  const visited = new Uint8Array(w * h);
  const queue: number[] = [];

  const corners = [0, w - 1, (h - 1) * w, (h - 1) * w + w - 1];
  for (const idx of corners) {
    if (!visited[idx]) {
      queue.push(idx);
      visited[idx] = 1;
    }
  }

  while (queue.length > 0) {
    const idx = queue.pop()!;
    const px = idx * 4;
    const matches =
      Math.abs(d[px] - bgR) <= tolerance &&
      Math.abs(d[px + 1] - bgG) <= tolerance &&
      Math.abs(d[px + 2] - bgB) <= tolerance;

    if (matches) {
      d[px + 3] = 0; // Make transparent
      const ix = idx % w;
      const iy = Math.floor(idx / w);

      const neighbors = [
        iy > 0 ? idx - w : -1,
        iy < h - 1 ? idx + w : -1,
        ix > 0 ? idx - 1 : -1,
        ix < w - 1 ? idx + 1 : -1,
      ];

      for (const n of neighbors) {
        if (n >= 0 && !visited[n]) {
          visited[n] = 1;
          queue.push(n);
        }
      }
    }
  }

  srcCtx.putImageData(imgData, 0, 0);
  ctx.drawImage(sourceCanvas, x, y);
}

type PixelOp = (
  sr: number, sg: number, sb: number, sa: number,
  dr: number, dg: number, db: number,
) => [number, number, number, number];

function drawPixelOp(
  sourceCanvas: OffscreenCanvas,
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  op: PixelOp,
): void {
  const srcCtx = sourceCanvas.getContext('2d')!;
  const srcData = srcCtx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
  const dstData = ctx.getImageData(x, y, sourceCanvas.width, sourceCanvas.height);
  const src = srcData.data;
  const dst = dstData.data;

  for (let i = 0; i < src.length; i += 4) {
    const [r, g, b, a] = op(
      src[i], src[i + 1], src[i + 2], src[i + 3],
      dst[i], dst[i + 1], dst[i + 2],
    );
    dst[i] = r;
    dst[i + 1] = g;
    dst[i + 2] = b;
    dst[i + 3] = a;
  }

  ctx.putImageData(dstData, x, y);
}
