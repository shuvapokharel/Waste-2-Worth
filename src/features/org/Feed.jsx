import {useState} from 'react'
import {AnimatePresence} from 'framer-motion'
import toast from 'react-hot-toast'
import {Check, X, Recycle} from 'lucide-react'
import {useStore, useMe} from '../../store/useStore'
import {feed, CAT_ICON} from '../../lib/domain'
import Page from '../../components/ui/Page'
import Button from '../../components/ui/Button'
import NumInput from '../../components/ui/NumInput'
import {Card, Pill, Empty} from '../../components/ui/Card'
import ProfileLink from '../profile/ProfileLink'
import AvailableCompost from './AvailableCompost'
import ListingImage from '../../components/listings/ListingImage'

const SRC = {expired: 'Expired food', organic: 'Organic scraps'}
function Offer({x, p, listing}) {
  const {accept, reject} = useStore(), mx = Math.min(x.q, p.max), [q, setQ] = useState(String(mx)), [r, setR] = useState(''), [busy, setBusy] = useState(false), I = CAT_ICON[x.cat]
  const run = async (action, success) => {
    setBusy(true)
    try {
      const error = await action()
      error ? toast.error(error) : toast.success(success)
    } finally {
      setBusy(false)
    }
  }
  return <Card><div className="row"><ListingImage listing={listing} className="listing-mini-image"/><I size={20} color="#1b7a43"/><b>{x.name}</b><span>{x.q} {x.unit} from <ProfileLink id={x.bizId}>{x.biz}</ProfileLink></span>{SRC[x.src] && <Pill c="a"><Recycle size={11}/> {SRC[x.src]}</Pill>}</div><small className="mut">Collect by {x.dl} · matches your requirements</small>
    <div className="row" style={{marginTop: 8}}><NumInput style={{width: 90}} aria-label="Quantity to accept" disabled={busy} value={q} onChange={setQ}/><Button icon={Check} disabled={busy} onClick={() => run(() => accept(x.id, +q), 'Donation accepted')}>{busy ? 'Saving…' : +q < x.q ? 'Accept partial' : 'Accept'}</Button>
      <input style={{flex: 1, minWidth: 140}} placeholder="Rejection reason" aria-label="Rejection reason" disabled={busy} value={r} onChange={e => setR(e.target.value)}/><Button variant="danger" icon={X} disabled={busy} onClick={() => run(() => reject(x.id, r), 'Donation rejected')}>{busy ? 'Saving…' : 'Reject'}</Button></div></Card>
}
export default function Feed() {
  const me = useMe(), db = useStore(s => s.db), p = me.profile, L = feed(db, me), [sel, setSel] = useState('All')
  if (p.type === 'Compost Facility') return <AvailableCompost/>
  const by = c => L.filter(x => x.cat === c), cats = sel === 'All' ? p.cats : [sel]
  return <Page title="Available Donations"><p className="mut">Offers are grouped by the categories you accept. {p.type === 'Compost Facility' ? 'Organic scraps and expired food are routed to compost facilities.' : 'Expired food and scraps go to compost facilities, not here.'}</p>
    <div className="row" style={{marginBottom: 12}}><Button variant={sel === 'All' ? 'primary' : 'ghost'} onClick={() => setSel('All')}>All ({L.length})</Button>{p.cats.map(c => {const I = CAT_ICON[c]; return <Button key={c} icon={I} variant={sel === c ? 'primary' : 'ghost'} onClick={() => setSel(c)}>{c} ({by(c).length})</Button>})}</div>
    {!L.length && <Empty text="No matching offers yet. They appear here as businesses offer donations."/>}
    <AnimatePresence>{cats.map(c => {const I = CAT_ICON[c], items = by(c); if (!items.length && sel === 'All') return null
      return <section key={c} aria-label={c}><div className="cathead"><span className="ci"><I size={18}/></span><b>{c}</b><Pill>{items.length} offer{items.length === 1 ? '' : 's'}</Pill></div>{!items.length && <Empty text={`No ${c.toLowerCase()} offers right now.`}/>}{items.map(x => <Offer key={x.id} x={x} p={p} listing={db.listings.find(item => item.id === x.lid)}/>)}</section>})}</AnimatePresence></Page>
}
