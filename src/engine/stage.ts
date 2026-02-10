import { InkType } from '../types/common.ts';
import { applyInk } from './ink.ts';

export class Stage {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
  }

  clear(bgColor: string): void {
    this.ctx.fillStyle = bgColor;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  drawSprite(
    imageData: ImageData | null,
    x: number,
    y: number,
    width: number,
    height: number,
    ink: InkType,
    blend: number,
  ): void {
    if (!imageData) return;

    // Create offscreen canvas for the sprite
    const offscreen = new OffscreenCanvas(imageData.width, imageData.height);
    const offCtx = offscreen.getContext('2d')!;
    offCtx.putImageData(imageData, 0, 0);

    // Scale if dimensions differ
    if (width !== imageData.width || height !== imageData.height) {
      const scaled = new OffscreenCanvas(width, height);
      const scaledCtx = scaled.getContext('2d')!;
      scaledCtx.drawImage(offscreen, 0, 0, width, height);
      applyInk(ink, scaled, this.ctx, x, y, blend);
    } else {
      applyInk(ink, offscreen, this.ctx, x, y, blend);
    }
  }

  drawShape(
    shapeType: number,
    x: number,
    y: number,
    width: number,
    height: number,
    foreColor: string,
    backColor: string,
    lineSize: number,
    filled: boolean,
  ): void {
    this.ctx.save();
    this.ctx.strokeStyle = foreColor;
    this.ctx.fillStyle = filled ? backColor : 'transparent';
    this.ctx.lineWidth = lineSize;

    switch (shapeType) {
      case 1: // Rectangle
        if (filled) this.ctx.fillRect(x, y, width, height);
        if (lineSize > 0) this.ctx.strokeRect(x, y, width, height);
        break;
      case 2: // Rounded rectangle
        this.drawRoundRect(x, y, width, height, 8, filled, lineSize > 0);
        break;
      case 3: // Oval
        this.ctx.beginPath();
        this.ctx.ellipse(
          x + width / 2, y + height / 2,
          width / 2, height / 2,
          0, 0, Math.PI * 2,
        );
        if (filled) this.ctx.fill();
        if (lineSize > 0) this.ctx.stroke();
        break;
      case 4: // Line
        this.ctx.beginPath();
        this.ctx.moveTo(x, y);
        this.ctx.lineTo(x + width, y + height);
        this.ctx.stroke();
        break;
      default:
        if (filled) this.ctx.fillRect(x, y, width, height);
        if (lineSize > 0) this.ctx.strokeRect(x, y, width, height);
        break;
    }

    this.ctx.restore();
  }

  drawText(
    html: string,
    x: number,
    y: number,
    _width: number,
    _height: number,
  ): void {
    // Simple text rendering - strip HTML and draw as plain text
    const text = html.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    this.ctx.save();
    this.ctx.fillStyle = '#000';
    this.ctx.font = '14px sans-serif';
    this.ctx.textBaseline = 'top';

    const lines = text.split('<br>');
    let lineY = y;
    for (const line of lines) {
      this.ctx.fillText(line, x, lineY);
      lineY += 18;
    }
    this.ctx.restore();
  }

  getContext(): CanvasRenderingContext2D {
    return this.ctx;
  }

  private drawRoundRect(
    x: number, y: number, w: number, h: number,
    r: number, fill: boolean, stroke: boolean,
  ): void {
    this.ctx.beginPath();
    this.ctx.moveTo(x + r, y);
    this.ctx.lineTo(x + w - r, y);
    this.ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    this.ctx.lineTo(x + w, y + h - r);
    this.ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    this.ctx.lineTo(x + r, y + h);
    this.ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    this.ctx.lineTo(x, y + r);
    this.ctx.quadraticCurveTo(x, y, x + r, y);
    this.ctx.closePath();
    if (fill) this.ctx.fill();
    if (stroke) this.ctx.stroke();
  }
}
