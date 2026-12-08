import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

/* ================= types & constants ================= */

type Member = { id: string; name: string; note: string }
type Item = {
  id: string
  memberId: string
  name: string
  category: string
  color: string
  brand: string
  memo: string
  photo: string | null
  seasons: string[]
  styles: string[]
  scenes: string[]
}
type Outfit = { id: string; memberId: string; name: string; itemIds: string[] }
type Store = {
  members: Member[]
  items: Item[]
  outfits: Outfit[]
  styles: string[]
  scenes: string[]
  currentMemberId: string
}

const CATEGORIES = ['頭', 'アクセサリー', 'トップス', 'アウター', 'セーター', 'パーカー', 'ワンピース', 'パンツ', 'スカート', 'バッグ', '靴', 'その他']
const SEASONS = ['春', '夏', '秋', '冬']
const DEFAULT_STYLES = ['かわいい', 'かっこいい', 'きれいめ', 'カジュアル', '地雷系']
const DEFAULT_SCENES = ['大学', 'お出かけ', '普段', '特別な日']
const COLORS = ['白', '黒', 'ピンク', '赤', 'オレンジ', '黄色', '緑', '水色', '青', '紫', 'ベージュ', '茶色', 'グレー', 'その他']
const TOP_FAMILY = ['トップス', 'セーター', 'パーカー']
const BOTTOM_FAMILY = ['パンツ', 'スカート']
const STORAGE_KEY = 'closetly-github-v1'

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

function defaultStore(): Store {
  const m1 = uid()
  return {
    members: [
      { id: m1, name: '自分', note: '' },
      { id: uid(), name: '母', note: '' },
      { id: uid(), name: '父', note: '' },
    ],
    items: [],
    outfits: [],
    styles: [...DEFAULT_STYLES],
    scenes: [...DEFAULT_SCENES],
    currentMemberId: m1,
  }
}

function loadStore(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Store
      if (parsed && Array.isArray(parsed.members) && parsed.members.length > 0) return parsed
    }
  } catch {
    /* ignore */
  }
  return defaultStore()
}

/* ================= おまかせコーデ (rule-based) ================= */

export type Suggestion = { itemIds: string[]; score: number; reasons: string[] }

function itemScore(item: Item, season: string, style: string, scene: string, reasons: Set<string>): number {
  let s = 1
  if (season) {
    if (item.seasons.includes(season)) { s += 6; reasons.add(`季節「${season}」に合う`) }
    else if (item.seasons.length === 0) { s += 2; reasons.add('季節は指定なし') }
  }
  if (style) {
    if (item.styles.includes(style)) { s += 6; reasons.add(`系統「${style}」に合う`) }
    else if (item.styles.length === 0) { s += 2; reasons.add('系統は指定なし') }
  }
  if (scene) {
    if (item.scenes.includes(scene)) { s += 6; reasons.add(`シーン「${scene}」に合う`) }
    else if (item.scenes.length === 0) { s += 2; reasons.add('シーンは指定なし') }
  }
  return s
}

function suggestOutfits(items: Item[], season: string, style: string, scene: string): Suggestion[] {
  const reasons = new Set<string>()
  const scored = items
    .map((it) => ({ it, s: itemScore(it, season, style, scene, reasons) + Math.random() * 1.5 }))
    .sort((a, b) => b.s - a.s)
  const byCat = (cats: string[]) => scored.filter((x) => cats.includes(x.it.category))
  const pick = (cats: string[]) => byCat(cats)[0]?.it

  const bases: { ids: string[]; score: number }[] = []
  const dress = pick(['ワンピース'])
  if (dress) bases.push({ ids: [dress.id], score: scored.find((x) => x.it.id === dress.id)!.s })
  const top = pick(TOP_FAMILY)
  const bottom = pick(BOTTOM_FAMILY)
  if (top && bottom) {
    bases.push({
      ids: [top.id, bottom.id],
      score: scored.find((x) => x.it.id === top.id)!.s + scored.find((x) => x.it.id === bottom.id)!.s,
    })
  }
  bases.sort((a, b) => b.score - a.score)

  return bases.slice(0, 3).map((base) => {
    const ids = [...base.ids]
    let total = base.score
    for (const cat of ['アウター', 'バッグ', '靴', '頭', 'アクセサリー']) {
      const extra = pick([cat])
      if (extra && !ids.includes(extra.id)) {
        ids.push(extra.id)
        total += scored.find((x) => x.it.id === extra.id)!.s
      }
    }
    return { itemIds: ids, score: Math.round(total), reasons: Array.from(reasons).slice(0, 5) }
  })
}

/* ================= human silhouette display ================= */

const SLOT_POS: Record<string, CSSProperties> = {
  '頭': { left: '50%', top: 0, transform: 'translateX(-50%)' },
  'アクセサリー': { right: 6, top: 52 },
  'アウター': { left: 6, top: 84 },
  'トップス': { right: 6, top: 128 },
  'セーター': { left: 6, top: 128 },
  'パーカー': { right: 6, top: 84 },
  'ワンピース': { left: '50%', top: 108, transform: 'translateX(-50%)' },
  'バッグ': { right: 6, top: 216 },
  'パンツ': { left: 6, top: 216 },
  'スカート': { left: '50%', top: 216, transform: 'translateX(-50%)' },
  '靴': { left: '50%', bottom: 2, transform: 'translateX(-50%)' },
  'その他': { left: 6, bottom: 2 },
}

function Silhouette({ items }: { items: Item[] }) {
  return (
    <div className="silhouette-wrap">
      <svg className="silhouette-svg" viewBox="0 0 100 240" aria-hidden="true">
        <circle cx="50" cy="18" r="13" fill="#d985a5" />
        <path d="M38 34 Q50 28 62 34 L66 96 L60 96 L58 60 L57 150 L64 226 L54 226 L50 160 L46 226 L36 226 L43 150 L42 60 L40 96 L34 96 Z" fill="#d985a5" />
      </svg>
      {items.map((it) => (
        <div className="slot" key={it.id} style={SLOT_POS[it.category] ?? SLOT_POS['その他']}>
          {it.photo ? (
            <img src={it.photo} alt={it.name} />
          ) : (
            <div className="slot-empty">{it.category}</div>
          )}
          <div className="slot-cat">{it.category}</div>
          <div className="slot-name">{it.name}</div>
        </div>
      ))}
      {items.length === 0 && <p className="muted" style={{ textAlign: 'center', paddingTop: 150 }}>アイテムがありません</p>}
    </div>
  )
}

/* ================= start screen ================= */

/* 登録した色名 → シルエット用の色 */
const COLOR_HEX: Record<string, string> = {
  '白': '#f5f2ee', '黒': '#3a3238', 'ピンク': '#e8a8bf', '赤': '#d9536a',
  'オレンジ': '#eda45c', '黄色': '#f5d76e', '緑': '#8fc97f', '水色': '#9ad1d4',
  '青': '#6f9fd8', '紫': '#b18fd9', 'ベージュ': '#e3d3b8', '茶色': '#9a6b44',
  'グレー': '#b9b3b8', 'その他': '#cbb8c2',
}
const itemHex = (it: Item) => COLOR_HEX[it.color] ?? '#cbb8c2'

/* スタート画面のクローゼット内部の配置ルール（登録順に、各置き場の上限まで）
   レール（吊るす）: トップス系・アウター・ワンピース … 最大6点
   棚（たたむ）   : パンツ・スカート・頭・アクセサリー・その他 … 最大3点
   床置き         : バッグ・靴 … 最大3点 */
const HANG_CATS = [...TOP_FAMILY, 'アウター', 'ワンピース']
const FOLD_CATS = [...BOTTOM_FAMILY, '頭', 'アクセサリー', 'その他']
const FLOOR_CATS = ['バッグ', '靴']
const HANG_MAX = 6
const FOLD_MAX = 3
const FLOOR_MAX = 3

function ClosetInterior({ zoom, items }: { zoom: boolean; items: Item[] }) {
  const hanging = items.filter((i) => HANG_CATS.includes(i.category)).slice(0, HANG_MAX)
  const folded = items.filter((i) => FOLD_CATS.includes(i.category)).slice(0, FOLD_MAX)
  const floor = items.filter((i) => FLOOR_CATS.includes(i.category)).slice(0, FLOOR_MAX)
  return (
    <div className={`start-interior ${zoom ? 'zoom' : ''}`}>
      <div className="interior-rail" />
      {hanging.map((it, i) => (
        <div className="hanging" key={it.id} style={{ left: `${12 + i * 13}%` }}>
          <div className="hanger" />
          {it.photo ? (
            <img className="cloth-photo" src={it.photo} alt={it.name} />
          ) : (
            <div className="cloth" style={{ background: itemHex(it) }} />
          )}
        </div>
      ))}
      <div className="interior-shelf" style={{ top: '56%' }} />
      {folded.map((it, i) =>
        it.photo ? (
          <img className="folded folded-photo" key={it.id} src={it.photo} alt={it.name}
            style={{ left: `${16 + i * 26}%`, top: 'calc(56% - 15px)' }} />
        ) : (
          <div className="folded" key={it.id}
            style={{ left: `${16 + i * 26}%`, top: 'calc(56% - 15px)', background: itemHex(it) }} />
        ),
      )}
      <p className="interior-welcome">WELCOME TO YOUR CLOSET ♡</p>
      <div className="interior-floor">
        {floor.map((it) =>
          it.photo ? (
            <div className="floor-item" key={it.id}><img src={it.photo} alt={it.name} /></div>
          ) : (
            <div className="floor-item" key={it.id} style={{ background: itemHex(it) }} />
          ),
        )}
      </div>
    </div>
  )
}

function StartScreen({ onDone, items }: { onDone: () => void; items: Item[] }) {
  const [phase, setPhase] = useState<'idle' | 'opening' | 'entering'>('idle')
  const timers = useRef<number[]>([])

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  const start = () => {
    if (phase !== 'idle') return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) { onDone(); return }
    setPhase('opening')
    timers.current.push(window.setTimeout(() => setPhase('entering'), 800))
    timers.current.push(window.setTimeout(onDone, 2850))
  }

  const opening = phase !== 'idle'
  return (
    <div
      className={`start-screen ${opening ? 'opening' : ''}`}
      role="button"
      aria-label="タップして開く"
      tabIndex={0}
      onClick={start}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') start() }}
    >
      <ClosetInterior zoom={phase === 'entering'} items={items} />
      <div className={`door left ${opening ? 'open' : ''}`}>
        <span className="grain g1" /><span className="grain g2" /><span className="grain g3" />
        <div className="door-panel top" /><div className="door-panel bottom" />
        <span className="knob k-top" /><span className="handle" /><span className="knob k-bottom" />
      </div>
      <div className={`door right ${opening ? 'open' : ''}`}>
        <span className="grain g1" /><span className="grain g2" /><span className="grain g3" />
        <div className="door-panel top" /><div className="door-panel bottom" />
        <span className="knob k-top" /><span className="handle" /><span className="knob k-bottom" />
      </div>
      <div className="start-vignette" />
      <div className="start-logo">
        <p className="start-eyebrow">FAMILY CLOSET APP</p>
        <h1 className="start-wordmark">closetly°</h1>
        <p className="start-sub">家族で使えるクローゼット管理アプリ</p>
        <p className="start-sub2">服を写真で整理して、コーデをもっと楽しく</p>
      </div>
      <div className="start-prompt">
        <p className="start-tap">
          <span className="start-tap-main">タップして開く</span>
          <span className="start-tap-en">— TAP TO OPEN —</span>
        </p>
        <p className="start-note">画面のどこをタップしてもはじまります</p>
      </div>
      {phase === 'entering' && (
        <>
          <div className="start-light" />
          <div className="start-sparkle">✦ ♡ ✦</div>
        </>
      )}
    </div>
  )
}

/* ================= item form ================= */

type ItemDraft = Omit<Item, 'id' | 'memberId'>

const emptyDraft = (): ItemDraft => ({
  name: '', category: 'トップス', color: '白', brand: '', memo: '', photo: null,
  seasons: [], styles: [], scenes: [],
})

function TagPicker({ label, options, value, onChange }: {
  label: string; options: string[]; value: string[]; onChange: (v: string[]) => void
}) {
  const toggle = (o: string) => onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o])
  return (
    <div className="field">
      <label>{label}（複数選択可・未選択は「指定なし」）</label>
      <div>
        {options.map((o) => (
          <button type="button" key={o} className={`chip ${value.includes(o) ? 'on' : ''}`} onClick={() => toggle(o)}>{o}</button>
        ))}
      </div>
    </div>
  )
}

function ItemForm({ initial, styles, scenes, onSave, onCancel }: {
  initial: ItemDraft
  styles: string[]
  scenes: string[]
  onSave: (d: ItemDraft) => void
  onCancel: () => void
}) {
  const [d, setD] = useState<ItemDraft>(initial)
  const set = (patch: Partial<ItemDraft>) => setD((prev) => ({ ...prev, ...patch }))

  const onPhoto = (f: File | undefined) => {
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => set({ photo: String(reader.result) })
    reader.readAsDataURL(f)
  }

  return (
    <form
      className="card"
      onSubmit={(e) => { e.preventDefault(); if (d.name.trim()) onSave({ ...d, name: d.name.trim() }) }}
    >
      <div className="field">
        <label>写真</label>
        {d.photo && <img src={d.photo} alt="" style={{ width: 110, height: 110, objectFit: 'cover', borderRadius: 10, display: 'block', marginBottom: 8 }} />}
        <input type="file" accept="image/*" onChange={(e) => onPhoto(e.target.files?.[0])} />
        {d.photo && <button type="button" className="btn ghost small" style={{ marginTop: 6 }} onClick={() => set({ photo: null })}>写真を外す</button>}
      </div>
      <div className="field"><label>服の名前 *</label>
        <input type="text" value={d.name} onChange={(e) => set({ name: e.target.value })} required /></div>
      <div className="field"><label>カテゴリ</label>
        <select value={d.category} onChange={(e) => set({ category: e.target.value })}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select></div>
      <div className="field"><label>色</label>
        <select value={d.color} onChange={(e) => set({ color: e.target.value })}>
          {COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select></div>
      <div className="field"><label>ブランド</label>
        <input type="text" value={d.brand} onChange={(e) => set({ brand: e.target.value })} /></div>
      <TagPicker label="季節" options={SEASONS} value={d.seasons} onChange={(v) => set({ seasons: v })} />
      <TagPicker label="系統" options={styles} value={d.styles} onChange={(v) => set({ styles: v })} />
      <TagPicker label="シーン" options={scenes} value={d.scenes} onChange={(v) => set({ scenes: v })} />
      <div className="field"><label>メモ</label>
        <textarea value={d.memo} onChange={(e) => set({ memo: e.target.value })} rows={2} style={{ width: '100%', border: '1px solid var(--line)', borderRadius: 10, padding: 9 }} /></div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" className="btn">保存する</button>
        <button type="button" className="btn ghost" onClick={onCancel}>キャンセル</button>
      </div>
    </form>
  )
}

function ItemCard({ item, onEdit, onDelete }: { item: Item; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="item-card">
      {item.photo ? (
        <img className="item-photo" src={item.photo} alt={item.name} />
      ) : (
        <div className="item-photo-empty">{item.category}</div>
      )}
      <div className="item-body">
        <div className="item-name">{item.name}</div>
        <div className="muted">{item.category}・{item.color}{item.brand ? `・${item.brand}` : ''}</div>
        <div style={{ marginTop: 6 }}>
          {[...item.seasons, ...item.styles, ...item.scenes].map((t) => <span className="tag" key={t}>{t}</span>)}
          {item.seasons.length + item.styles.length + item.scenes.length === 0 && <span className="tag">指定なし</span>}
        </div>
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          <button className="btn sub small" onClick={onEdit}>編集</button>
          <button className="btn ghost small" onClick={onDelete}>削除</button>
        </div>
      </div>
    </div>
  )
}

/* ================= main app ================= */

type Tab = 'home' | 'closet' | 'outfit' | 'family' | 'settings'
const NAV: { key: Tab; label: string; icon: string }[] = [
  { key: 'home', label: 'ホーム', icon: '⌂' },
  { key: 'closet', label: 'クローゼット', icon: '▦' },
  { key: 'outfit', label: 'コーデ', icon: '♡' },
  { key: 'family', label: '家族', icon: '👪' },
  { key: 'settings', label: '設定', icon: '⚙' },
]

export default function App() {
  const [started, setStarted] = useState(false)
  const [store, setStore] = useState<Store>(loadStore)
  const [tab, setTab] = useState<Tab>('home')

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)) } catch { /* quota: keep running */ }
  }, [store])

  const member = store.members.find((m) => m.id === store.currentMemberId) ?? store.members[0]
  const myItems = useMemo(() => store.items.filter((i) => i.memberId === member.id), [store.items, member.id])
  const myOutfits = useMemo(() => store.outfits.filter((o) => o.memberId === member.id), [store.outfits, member.id])
  const itemById = (id: string) => store.items.find((i) => i.id === id)

  const update = (fn: (s: Store) => Store) => setStore((s) => fn(s))

  /* ---- item CRUD ---- */
  const [editingItem, setEditingItem] = useState<Item | 'new' | null>(null)
  const saveItem = (d: ItemDraft) => {
    if (editingItem === 'new') {
      update((s) => ({ ...s, items: [...s.items, { ...d, id: uid(), memberId: member.id }] }))
    } else if (editingItem) {
      update((s) => ({ ...s, items: s.items.map((i) => (i.id === editingItem.id ? { ...i, ...d } : i)) }))
    }
    setEditingItem(null)
  }
  const deleteItem = (it: Item) => {
    if (!window.confirm(`「${it.name}」を削除しますか？`)) return
    update((s) => ({
      ...s,
      items: s.items.filter((i) => i.id !== it.id),
      outfits: s.outfits.map((o) => ({ ...o, itemIds: o.itemIds.filter((id) => id !== it.id) })),
    }))
  }

  /* ---- closet filters ---- */
  const [query, setQuery] = useState('')
  const [fCat, setFCat] = useState('')
  const [fColor, setFColor] = useState('')
  const filtered = myItems.filter((i) =>
    (!fCat || i.category === fCat) &&
    (!fColor || i.color === fColor) &&
    (!query || i.name.includes(query) || i.brand.includes(query) || i.category.includes(query)),
  )

  /* ---- outfits ---- */
  const [oSeason, setOSeason] = useState('')
  const [oStyle, setOStyle] = useState('')
  const [oScene, setOScene] = useState('')
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [manualSel, setManualSel] = useState<string[]>([])
  const [manualName, setManualName] = useState('')
  const [editingOutfit, setEditingOutfit] = useState<Outfit | null>(null)

  const makeSuggestions = () => setSuggestions(suggestOutfits(myItems, oSeason, oStyle, oScene))
  const saveOutfit = (name: string, itemIds: string[]) => {
    if (editingOutfit) {
      update((s) => ({ ...s, outfits: s.outfits.map((o) => (o.id === editingOutfit.id ? { ...o, name, itemIds } : o)) }))
      setEditingOutfit(null)
    } else {
      update((s) => ({ ...s, outfits: [...s.outfits, { id: uid(), memberId: member.id, name, itemIds }] }))
    }
  }
  const adoptSuggestion = (sg: Suggestion, idx: number) => {
    saveOutfit(`おまかせコーデ${myOutfits.length + 1}`, sg.itemIds)
    setSuggestions((prev) => prev.filter((_, i) => i !== idx))
  }

  /* ---- family ---- */
  const [newMemberName, setNewMemberName] = useState('')
  const addMember = () => {
    const name = newMemberName.trim()
    if (!name) return
    const id = uid()
    update((s) => ({ ...s, members: [...s.members, { id, name, note: '' }], currentMemberId: id }))
    setNewMemberName('')
  }
  const renameMember = (m: Member) => {
    const name = window.prompt('新しい名前', m.name)?.trim()
    if (name) update((s) => ({ ...s, members: s.members.map((x) => (x.id === m.id ? { ...x, name } : x)) }))
  }
  const deleteMember = (m: Member) => {
    if (store.members.length <= 1) { window.alert('最後の1人は削除できません'); return }
    if (!window.confirm(`${m.name}さんを削除しますか？服とコーデも削除されます。`)) return
    update((s) => {
      const members = s.members.filter((x) => x.id !== m.id)
      return {
        ...s,
        members,
        items: s.items.filter((i) => i.memberId !== m.id),
        outfits: s.outfits.filter((o) => o.memberId !== m.id),
        currentMemberId: s.currentMemberId === m.id ? members[0].id : s.currentMemberId,
      }
    })
  }

  /* ---- settings vocab ---- */
  const [vocabKind, setVocabKind] = useState<'styles' | 'scenes'>('styles')
  const [vocabInput, setVocabInput] = useState('')
  const addVocab = () => {
    const v = vocabInput.trim()
    if (!v || store[vocabKind].includes(v)) return
    update((s) => ({ ...s, [vocabKind]: [...s[vocabKind], v] }))
    setVocabInput('')
  }
  const removeVocab = (kind: 'styles' | 'scenes', v: string) =>
    update((s) => ({ ...s, [kind]: s[kind].filter((x) => x !== v) }))

  const todayJST = new Date().toLocaleDateString('ja-JP', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: 'long', day: 'numeric', weekday: 'short',
  })
  const hour = Number(new Date().toLocaleString('en-US', { timeZone: 'Asia/Tokyo', hour: 'numeric', hour12: false }))
  const greeting = hour < 11 ? 'おはようございます' : hour < 18 ? 'こんにちは' : 'こんばんは'

  if (!started) return <StartScreen items={myItems} onDone={() => setStarted(true)} />

  return (
    <div className="app">
      <header className="app-header">
        <div className="logo">closetly°</div>
        <div className="logo-sub">FAMILY CLOSET</div>
      </header>

      {tab === 'home' && (
        <div className="page">
          <h2 style={{ fontSize: 19 }}>{greeting}、{member.name}さん</h2>
          <p className="muted" style={{ fontSize: 13 }}>{todayJST}</p>
          <div className="field" style={{ marginTop: 12 }}>
            <label>家族切り替え</label>
            <div className="member-switch">
              {store.members.map((m) => (
                <button key={m.id} className={`chip ${m.id === member.id ? 'on' : ''}`}
                  onClick={() => update((s) => ({ ...s, currentMemberId: m.id }))}>{m.name}</button>
              ))}
            </div>
          </div>
          <div className="stats-band">
            <div className="stat"><div className="num">{myItems.length}</div><div className="lbl">服の数</div></div>
            <div className="stat"><div className="num">{myOutfits.length}</div><div className="lbl">コーデの数</div></div>
            <div className="stat"><div className="num">{store.members.length}</div><div className="lbl">家族の人数</div></div>
          </div>
          <div className="band" style={{ marginTop: 14 }}>
            <h3 style={{ fontSize: 15 }}>おまかせコーデ</h3>
            <p className="muted">季節・系統・シーンを選ぶと、登録した服から組み合わせを提案します。</p>
            <button className="btn" style={{ marginTop: 8 }} onClick={() => setTab('outfit')}>コーデを作る</button>
          </div>
          <h3 style={{ fontSize: 15, margin: '18px 0 10px' }}>最近登録した服</h3>
          {myItems.length === 0 ? (
            <p className="muted">まだ服が登録されていません。クローゼットから登録してみましょう。</p>
          ) : (
            <div className="item-grid">
              {[...myItems].slice(-4).reverse().map((it) => (
                <ItemCard key={it.id} item={it} onEdit={() => { setEditingItem(it); setTab('closet') }} onDelete={() => deleteItem(it)} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'closet' && (
        <div className="page">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: 19 }}>{member.name}のクローゼット</h2>
            <button className="btn" onClick={() => setEditingItem('new')}>＋ 服を登録</button>
          </div>
          {editingItem && (
            <div style={{ marginTop: 12 }}>
              <ItemForm
                initial={editingItem === 'new' ? emptyDraft() : editingItem}
                styles={store.styles}
                scenes={store.scenes}
                onSave={saveItem}
                onCancel={() => setEditingItem(null)}
              />
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            <input type="text" placeholder="検索（名前・ブランド）" value={query} onChange={(e) => setQuery(e.target.value)}
              style={{ flex: 1, minWidth: 140, border: '1px solid var(--line)', borderRadius: 10, padding: '8px 10px' }} />
            <select value={fCat} onChange={(e) => setFCat(e.target.value)} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '8px' }}>
              <option value="">全カテゴリ</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={fColor} onChange={(e) => setFColor(e.target.value)} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '8px' }}>
              <option value="">全カラー</option>
              {COLORS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <p className="muted" style={{ marginTop: 10 }}>{filtered.length}点</p>
          {filtered.length === 0 ? (
            <p className="muted">該当する服がありません。</p>
          ) : (
            <div className="item-grid" style={{ marginTop: 6 }}>
              {filtered.map((it) => (
                <ItemCard key={it.id} item={it} onEdit={() => setEditingItem(it)} onDelete={() => deleteItem(it)} />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'outfit' && (
        <div className="page">
          <h2 style={{ fontSize: 19 }}>{member.name}のコーデ</h2>

          <div className="band" style={{ marginTop: 12 }}>
            <h3 style={{ fontSize: 15 }}>おまかせコーデ</h3>
            <p className="muted">※ AIではなく、登録したカテゴリ・季節・系統・シーンと組み合わせルールで提案します。</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              <select value={oSeason} onChange={(e) => setOSeason(e.target.value)} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '8px' }}>
                <option value="">季節を選ぶ</option>
                {SEASONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={oStyle} onChange={(e) => setOStyle(e.target.value)} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '8px' }}>
                <option value="">系統を選ぶ</option>
                {store.styles.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={oScene} onChange={(e) => setOScene(e.target.value)} style={{ border: '1px solid var(--line)', borderRadius: 10, padding: '8px' }}>
                <option value="">シーンを選ぶ</option>
                {store.scenes.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button className="btn" onClick={makeSuggestions}>おまかせコーデを作る</button>
              {suggestions.length > 0 && <button className="btn sub" onClick={makeSuggestions}>もう一度作る</button>}
            </div>
            {suggestions.map((sg, idx) => {
              const its = sg.itemIds.map(itemById).filter((x): x is Item => !!x)
              return (
                <div className="card" key={idx} style={{ marginTop: 12 }}>
                  <p style={{ fontWeight: 700 }}>提案 {idx + 1}（マッチ度 {sg.score}）</p>
                  <p className="muted">{sg.reasons.join('／')}</p>
                  <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 10 }}>
                    <div style={{ flex: '1 1 240px' }}><Silhouette items={its} /></div>
                    <div style={{ flex: '1 1 160px' }}>
                      {its.map((it) => <p key={it.id} style={{ fontSize: 13, margin: '4px 0' }}>{it.category}：{it.name}</p>)}
                    </div>
                  </div>
                  <button className="btn" style={{ marginTop: 10 }} onClick={() => adoptSuggestion(sg, idx)}>このコーデにする</button>
                </div>
              )
            })}
          </div>

          <div className="card" style={{ marginTop: 14 }}>
            <h3 style={{ fontSize: 15 }}>{editingOutfit ? 'コーデを編集' : '手動コーデ'}</h3>
            <p className="muted">使いたい服を選んで、名前を付けて保存します。</p>
            <div style={{ marginTop: 8 }}>
              {myItems.map((it) => (
                <button key={it.id} className={`chip ${manualSel.includes(it.id) ? 'on' : ''}`}
                  onClick={() => setManualSel((prev) => prev.includes(it.id) ? prev.filter((x) => x !== it.id) : [...prev, it.id])}>
                  {it.category}：{it.name}
                </button>
              ))}
              {myItems.length === 0 && <span className="muted">先に服を登録してください。</span>}
            </div>
            {manualSel.length > 0 && (
              <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 10 }}>
                <div style={{ flex: '1 1 240px' }}>
                  <Silhouette items={manualSel.map(itemById).filter((x): x is Item => !!x)} />
                </div>
                <div style={{ flex: '1 1 160px' }}>
                  {manualSel.map(itemById).filter((x): x is Item => !!x).map((it) => (
                    <p key={it.id} style={{ fontSize: 13, margin: '4px 0' }}>{it.category}：{it.name}</p>
                  ))}
                </div>
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <input type="text" placeholder="コーデの名前" value={manualName} onChange={(e) => setManualName(e.target.value)}
                style={{ flex: 1, border: '1px solid var(--line)', borderRadius: 10, padding: '9px 10px' }} />
              <button className="btn" disabled={manualSel.length === 0 || !manualName.trim()}
                onClick={() => { saveOutfit(manualName.trim(), manualSel); setManualSel([]); setManualName('') }}>
                {editingOutfit ? '更新する' : '保存する'}
              </button>
              {editingOutfit && <button className="btn ghost" onClick={() => { setEditingOutfit(null); setManualSel([]); setManualName('') }}>キャンセル</button>}
            </div>
          </div>

          <h3 style={{ fontSize: 15, margin: '18px 0 10px' }}>保存したコーデ（{myOutfits.length}件）</h3>
          {myOutfits.map((o) => {
            const its = o.itemIds.map(itemById).filter((x): x is Item => !!x)
            return (
              <div className="card" key={o.id} style={{ marginBottom: 12 }}>
                <p style={{ fontWeight: 700 }}>{o.name}</p>
                <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 10 }}>
                  <div style={{ flex: '1 1 240px' }}><Silhouette items={its} /></div>
                  <div style={{ flex: '1 1 160px' }}>
                    {its.map((it) => <p key={it.id} style={{ fontSize: 13, margin: '4px 0' }}>{it.category}：{it.name}</p>)}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                  <button className="btn sub small" onClick={() => { setEditingOutfit(o); setManualSel(o.itemIds); setManualName(o.name) }}>編集</button>
                  <button className="btn ghost small" onClick={() => {
                    if (window.confirm(`「${o.name}」を削除しますか？`))
                      update((s) => ({ ...s, outfits: s.outfits.filter((x) => x.id !== o.id) }))
                  }}>削除</button>
                </div>
              </div>
            )
          })}
          {myOutfits.length === 0 && <p className="muted">まだコーデが保存されていません。</p>}
        </div>
      )}

      {tab === 'family' && (
        <div className="page">
          <h2 style={{ fontSize: 19 }}>家族</h2>
          <p className="muted">メンバーごとに服とコーデが分かれて保存されます。</p>
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {store.members.map((m) => (
              <div className="card" key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <p style={{ fontWeight: 700 }}>{m.name}{m.id === member.id ? '（表示中）' : ''}</p>
                  <p className="muted">服 {store.items.filter((i) => i.memberId === m.id).length}点・コーデ {store.outfits.filter((o) => o.memberId === m.id).length}件</p>
                </div>
                <button className="btn sub small" onClick={() => update((s) => ({ ...s, currentMemberId: m.id }))}>切り替え</button>
                <button className="btn ghost small" onClick={() => renameMember(m)}>名前編集</button>
                <button className="btn ghost small" onClick={() => deleteMember(m)}>削除</button>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <input type="text" placeholder="追加する家族の名前" value={newMemberName} onChange={(e) => setNewMemberName(e.target.value)}
              style={{ flex: 1, border: '1px solid var(--line)', borderRadius: 10, padding: '9px 10px' }} />
            <button className="btn" onClick={addMember}>追加</button>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="page">
          <h2 style={{ fontSize: 19 }}>設定</h2>
          <div className="card" style={{ marginTop: 12 }}>
            <h3 style={{ fontSize: 15 }}>選択肢の編集（系統・シーン）</h3>
            <div style={{ marginTop: 10 }}>
              <button className={`chip ${vocabKind === 'styles' ? 'on' : ''}`} onClick={() => setVocabKind('styles')}>系統</button>
              <button className={`chip ${vocabKind === 'scenes' ? 'on' : ''}`} onClick={() => setVocabKind('scenes')}>シーン</button>
            </div>
            <div style={{ marginTop: 6 }}>
              {store[vocabKind].map((v) => (
                <span className="tag" key={v} style={{ fontSize: 12, padding: '4px 10px' }}>
                  {v} <button style={{ background: 'none', border: 'none', color: 'var(--accent-dark)', fontWeight: 700 }} onClick={() => removeVocab(vocabKind, v)}>×</button>
                </span>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <input type="text" placeholder="新しい選択肢" value={vocabInput} onChange={(e) => setVocabInput(e.target.value)}
                style={{ flex: 1, border: '1px solid var(--line)', borderRadius: 10, padding: '9px 10px' }} />
              <button className="btn" onClick={addVocab}>追加</button>
            </div>
            <p className="muted" style={{ marginTop: 12 }}>
              データはこの端末のブラウザ（localStorage）に保存されます。写真はデータURLとして保存されるため、大量に登録すると容量上限に達することがあります。
            </p>
          </div>
        </div>
      )}

      <nav className="bottom-nav">
        {NAV.map((n) => (
          <button key={n.key} className={`nav-item ${tab === n.key ? 'on' : ''}`} onClick={() => setTab(n.key)}>
            <span className="nav-icon">{n.icon}</span>
            <span>{n.label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
