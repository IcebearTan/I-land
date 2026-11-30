import type Phaser from 'phaser'

/**
 * 字符画 → CanvasTexture：全站占位/装饰像素美术的统一生成入口。
 *
 * 幂等：纹理已存在时在原画布上重绘并 refresh，**绝不 remove 重建**——
 * WebGL 渲染批次可能仍引用旧纹理对象，remove 会导致 glTexture null 崩溃
 * （改窗口大小/场景切换时必现）。
 */
export function makeTexture(
  scene: Phaser.Scene,
  key: string,
  rows: string[],
  palette: Record<string, string>,
  px = 1,
): void {
  const w = rows[0].length * px
  const h = rows.length * px
  const tex = (
    scene.textures.exists(key) ? scene.textures.get(key) : scene.textures.createCanvas(key, w, h)
  ) as Phaser.Textures.CanvasTexture | null
  if (!tex) return
  const ctx = tex.getContext()
  ctx.clearRect(0, 0, w, h)
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = palette[row[x]]
      if (color) {
        ctx.fillStyle = color
        ctx.fillRect(x * px, y * px, px, px)
      }
    }
  })
  tex.refresh()
}

// ─── 爱心（5×4）──────────────────────────────────────────────
export const HEART_ROWS = ['.H.H.', 'HHHHH', '.HHH.', '..H..']
export const HEART_PALETTE: Record<string, string> = { H: '#e8637c' }

// ─── 蝴蝶两帧（3×3）─────────────────────────────────────────
export const BUTTERFLY_A = ['W.W', '.B.', 'W.W']
export const BUTTERFLY_B = ['.W.', 'WBW', '.W.']
export const BUTTERFLY_PALETTE: Record<string, string> = { W: '#fff3d6', B: '#5d4632' }

// ─── 海鸟两帧（5×2）─────────────────────────────────────────
export const BIRD_A = ['V...V', '.VVV.']
export const BIRD_B = ['.VVV.', 'V...V']
export const BIRD_PALETTE: Record<string, string> = { V: '#4a5a78' }
