export type GardenGlyphName = 'flower' | 'water' | 'gift' | 'sprout' | 'note' | 'trash' | 'send' | 'spark' | 'back' | 'close' | 'book'

/** 16×16 纯像素园艺图标（零圆角、crispEdges），与 I-land 全站 16-bit 橡木像素风格统一。 */
export function GardenGlyph({ name, size = 16 }: { name: GardenGlyphName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="px-icon"
      shapeRendering="crispEdges"
    >
      {name === 'flower' && (
        <>
          <rect x="7" y="9" width="2" height="6" fill="#467c40" />
          <rect x="4" y="11" width="3" height="2" fill="#5d9b4f" />
          <rect x="9" y="10" width="3" height="2" fill="#5d9b4f" />
          <rect x="6" y="2" width="4" height="8" fill="#eb7d66" />
          <rect x="4" y="4" width="8" height="4" fill="#eb7d66" />
          <rect x="6" y="4" width="4" height="4" fill="#ffd98a" />
        </>
      )}
      {name === 'water' && (
        <>
          <rect x="7" y="2" width="2" height="2" fill="#4f95c9" />
          <rect x="6" y="4" width="4" height="3" fill="#6bb5e8" />
          <rect x="5" y="7" width="6" height="5" fill="#6bb5e8" />
          <rect x="6" y="12" width="4" height="2" fill="#4f95c9" />
          <rect x="6" y="7" width="2" height="3" fill="#d8f2ff" />
        </>
      )}
      {name === 'gift' && (
        <>
          <rect x="3" y="6" width="10" height="8" fill="#c97458" />
          <rect x="2" y="4" width="12" height="3" fill="#e08f70" />
          <rect x="7" y="4" width="2" height="10" fill="#ffe082" />
          <rect x="4" y="2" width="3" height="2" fill="#ffe082" />
          <rect x="9" y="2" width="3" height="2" fill="#ffe082" />
        </>
      )}
      {name === 'sprout' && (
        <>
          <rect x="3" y="12" width="10" height="2" fill="#7d4d2e" />
          <rect x="7" y="7" width="2" height="6" fill="#467c40" />
          <rect x="3" y="5" width="4" height="3" fill="#68ab54" />
          <rect x="9" y="4" width="4" height="3" fill="#82bf64" />
        </>
      )}
      {name === 'note' && (
        <>
          <rect x="3" y="3" width="10" height="7" fill="#68371d" />
          <rect x="4" y="4" width="8" height="5" fill="#f8e1b8" />
          <rect x="5" y="5" width="6" height="1" fill="#6e4529" />
          <rect x="5" y="7" width="4" height="1" fill="#6e4529" />
          <rect x="7" y="10" width="2" height="4" fill="#68371d" />
        </>
      )}
      {name === 'trash' && (
        <>
          <rect x="5" y="2" width="6" height="2" fill="#68371d" />
          <rect x="3" y="4" width="10" height="2" fill="#8a5a38" />
          <rect x="4" y="6" width="8" height="8" fill="#8a5a38" />
          <rect x="6" y="7" width="1" height="5" fill="#f8e1b8" />
          <rect x="9" y="7" width="1" height="5" fill="#f8e1b8" />
        </>
      )}
      {name === 'send' && (
        <>
          <rect x="2" y="7" width="9" height="2" fill="#fffaf0" />
          <rect x="8" y="4" width="2" height="2" fill="#fffaf0" />
          <rect x="10" y="6" width="2" height="4" fill="#fffaf0" />
          <rect x="8" y="10" width="2" height="2" fill="#fffaf0" />
        </>
      )}
      {name === 'spark' && (
        <>
          <rect x="7" y="2" width="2" height="12" fill="#f2b83e" />
          <rect x="2" y="7" width="12" height="2" fill="#f2b83e" />
          <rect x="6" y="6" width="4" height="4" fill="#fff4c4" />
        </>
      )}
      {name === 'back' && (
        <>
          <rect x="5" y="7" width="9" height="2" fill="#3b2117" />
          <rect x="3" y="6" width="2" height="4" fill="#3b2117" />
          <rect x="5" y="4" width="2" height="2" fill="#3b2117" />
          <rect x="5" y="10" width="2" height="2" fill="#3b2117" />
        </>
      )}
      {name === 'close' && (
        <>
          <rect x="4" y="4" width="2" height="2" fill="#3b2117" />
          <rect x="6" y="6" width="4" height="4" fill="#3b2117" />
          <rect x="10" y="4" width="2" height="2" fill="#3b2117" />
          <rect x="4" y="10" width="2" height="2" fill="#3b2117" />
          <rect x="10" y="10" width="2" height="2" fill="#3b2117" />
        </>
      )}
      {name === 'book' && (
        <>
          <rect x="3" y="2" width="10" height="12" fill="#68371d" />
          <rect x="5" y="3" width="7" height="10" fill="#c78a52" />
          <rect x="6" y="5" width="5" height="2" fill="#fff4da" />
          <rect x="6" y="8" width="4" height="1" fill="#fff4da" />
        </>
      )}
    </svg>
  )
}
