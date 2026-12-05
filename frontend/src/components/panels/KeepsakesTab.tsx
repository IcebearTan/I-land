import { useState } from 'react'
import type { KeepsakesData } from '../../interior/decorCatalog'
import { useIslanders } from '../../islanders'
import { PixelIcon } from '../PixelIcon'

const FLOWER_LABELS: Record<string, string> = {
  sunflower: '向日葵',
  daisy: '小雏菊',
  bluebell: '风铃草',
  tulip: '郁金香',
  rose: '月季玫瑰',
  lavender: '薰衣草',
  lily: '海岛百合',
  cotton: '冬日棉铃',
  snowdrop: '霜铃雪滴花',
  camellia: '绯雪山茶',
  wintersweet: '踏雪腊梅',
  winterberry: '冬青红果',
  strawberry: '霜糖草莓',
  chestnut: '暖冬甜栗',
  poinsettia: '绒星一品红',
  mistletoe: '星夜槲寄生',
}

type FilterKind = 'all' | 'bottles' | 'bouquets' | 'capsules'

function shortDate(iso?: string | null): string {
  if (!iso) return ''
  return iso.slice(0, 10)
}

/** 共享仓库 · 岛屿纪念馆分页：集中珍藏已读漂流瓶、已拆花束与已启封时间胶囊。 */
export function KeepsakesTab({ keepsakes }: { keepsakes: KeepsakesData }) {
  const [filter, setFilter] = useState<FilterKind>('all')
  const islanders = useIslanders()
  const who = (acc: string) =>
    acc === 'bear' ? islanders.bear : acc === 'her' ? islanders.her : acc

  const counts = {
    bottles: keepsakes.bottles.length,
    bouquets: keepsakes.bouquets.length,
    capsules: keepsakes.capsules.length,
  }
  const total = counts.bottles + counts.bouquets + counts.capsules

  return (
    <>
      <div className="ks-filter-row" role="tablist" aria-label="纪念品分类">
        {(
          [
            ['all', `全部 (${total})`],
            ['bottles', `漂流瓶 (${counts.bottles})`],
            ['bouquets', `花束 (${counts.bouquets})`],
            ['capsules', `时间胶囊 (${counts.capsules})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`wh-tab${filter === key ? ' is-active' : ''}`}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {total === 0 ? (
        <div className="ks-empty">
          海边捡过的漂流瓶、花圃拆开的花束、树下挖开的时间胶囊，都会自动安放在这里永久珍藏。
        </div>
      ) : (
        <div className="ks-list">
          {(filter === 'all' || filter === 'bottles') &&
            keepsakes.bottles.map((b) => (
              <article key={`b-${b.id}`} className="ks-card">
                <div className="ks-card-head">
                  <span>
                    <PixelIcon name="letter" size={16} /> 漂流瓶 · {who(b.from_user)} 寄给 {who(b.to_user)}
                  </span>
                  <span>{shortDate(b.read_at || b.created_at)}</span>
                </div>
                <p className="ks-card-body">{b.text}</p>
              </article>
            ))}

          {(filter === 'all' || filter === 'bouquets') &&
            keepsakes.bouquets.map((q) => (
              <article key={`q-${q.id}`} className="ks-card">
                <div className="ks-card-head">
                  <span>
                    <PixelIcon name="flower" size={16} /> {FLOWER_LABELS[q.flower_id] ?? q.flower_id}
                    {q.co_nurtured ? ' · 共同照料' : ''} · {who(q.from_user)} 赠
                  </span>
                  <span>{shortDate(q.opened_at || q.created_at)}</span>
                </div>
                <p className="ks-card-body">{q.message || '一束带着海风香气的鲜花。'}</p>
              </article>
            ))}

          {(filter === 'all' || filter === 'capsules') &&
            keepsakes.capsules.map((c) => (
              <article key={`c-${c.id}`} className="ks-card">
                <div className="ks-card-head">
                  <span>
                    <PixelIcon name="sparkles" size={16} /> 树下胶囊 · {who(c.author)} 埋藏 /{' '}
                    {who(c.opened_by || c.author)} 启封
                  </span>
                  <span>{shortDate(c.opened_at || c.created_at)}</span>
                </div>
                {c.note && <p className="ks-card-body">{c.note}</p>}
                {c.attachment_id && (
                  <img
                    className="ks-thumb"
                    src={`/api/files/${encodeURIComponent(c.attachment_id)}/thumb`}
                    alt="时间胶囊纪念照"
                  />
                )}
              </article>
            ))}
        </div>
      )}
    </>
  )
}
