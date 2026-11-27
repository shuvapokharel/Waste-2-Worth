import {useState} from 'react'
import {AnimatePresence} from 'framer-motion'
import toast from 'react-hot-toast'
import {CalendarCheck, PackageCheck, ShieldCheck, BadgeCheck, RefreshCw} from 'lucide-react'
import {useStore, useMe} from '../../store/useStore'
import Page from '../../components/ui/Page'
import Button from '../../components/ui/Button'
import NumInput from '../../components/ui/NumInput'
import {Card, Pill, Empty} from '../../components/ui/Card'
import ReviewBox from '../../components/reviews/ReviewBox'
import DonationTracker from '../../components/orders/DonationTracker'
import ProfileLink from '../profile/ProfileLink'
import {donLabel, donStage} from '../../lib/domain'
import CompostCollections from './CompostCollections'
import ListingImage from '../../components/listings/ListingImage'

/* Two-step handover: 1) verify the business's 4-digit code, 2) confirm the quantity collected */
function Handover({x}) {
  const {verifyCode, collect, reissueCode} = useStore(), [c, setC] = useState(''), [n, setN] = useState(String(x.q)), [err, setErr] = useState('')
  if (!x.verified) return <div className="verify"><b className="row"><ShieldCheck size={16}/>Step 1 · Verify handover code</b><small className="mut">Ask the business for the 4-digit code. Collection cannot be confirmed without it.</small>
    <div className="row" style={{marginTop: 6}}><NumInput code style={{width: 150}} maxLength={4} placeholder="4-digit code" aria-label="Handover code" disabled={x.locked} value={c} onChange={v => {setC(v); setErr('')}}/>
      <Button icon={ShieldCheck} disabled={x.locked || c.length !== 4} onClick={() => {const e = verifyCode(x.id, c); if (e) {setErr(e); setC(''); toast.error(e)} else toast.success('Code verified')}}>Verify code</Button>
      {x.locked && <Button variant="ghost" icon={RefreshCw} onClick={() => {reissueCode(x.id); setErr(''); toast.success('New code sent to the business')}}>Request new code</Button>}</div>
    {(err || x.locked) && <small className="err" role="alert">{err || 'Too many wrong attempts. Request a new code.'}</small>}</div>
  return <div className="verify ok"><b className="row"><BadgeCheck size={16} color="#1b7a43"/>Code verified</b>
    <div className="row" style={{marginTop: 6}}><span className="mut">Step 2 · Actual quantity collected ({x.unit})</span><NumInput style={{width: 110}} aria-label="Actual quantity" value={n} onChange={setN}/>
      <Button icon={PackageCheck} onClick={() => {const e = collect(x.id, +n); e ? toast.error(e) : toast.success('Collection recorded')}}>Confirm collection</Button></div></div>
}
export default function Collections() {
  const me = useMe()
  if (me.profile.type === 'Compost Facility') return <CompostCollections/>
  return <DonationCollections/>
}

function DonationCollections() {
  const me = useMe(), {db, schedule} = useStore(), [slots, setSlots] = useState({}), [collectionModes, setCollectionModes] = useState({}), [busy, setBusy] = useState({}), mine = db.donations.filter(x => x.orgId === me.id)
  const act = mine.filter(x => ['accepted', 'scheduled'].includes(x.status)), hist = mine.filter(x => ['collected', 'discrepancy'].includes(x.status)).reverse()
  const scheduleDonation = async id => {
    setBusy(state => ({...state, [id]: true}))
    try {
      const error = await schedule(id, slots[id] || '4 PM – 5 PM', collectionModes[id] || 'pickup')
      error ? toast.error(error) : toast.success('Collection scheduled')
    } finally {
      setBusy(state => ({...state, [id]: false}))
    }
  }
  return <Page title="Collections">{!act.length && <Empty text="Nothing to collect. Accept a donation first."/>}<AnimatePresence>{act.map(x => <Card key={x.id}><div className="row"><ListingImage listing={db.listings.find(item => item.id === x.lid)} className="listing-mini-image"/><b>{x.name}</b><span>{x.q} {x.unit} · <ProfileLink id={x.bizId}>{x.biz}</ProfileLink></span><Pill>{donLabel(donStage(x))}</Pill></div>
    <DonationTracker x={x}/>
    {x.status === 'accepted' && <div className="row"><select style={{width: 'auto'}} aria-label={`Collection method for ${x.name}`} value={collectionModes[x.id] || 'pickup'} disabled={!!busy[x.id]} onChange={e => setCollectionModes(state => ({...state, [x.id]: e.target.value}))}><option value="pickup">Organization pickup from business</option><option value="delivery">Business delivery to organization</option></select><select style={{width: 'auto'}} aria-label={`Collection slot for ${x.name}`} value={slots[x.id] || '4 PM – 5 PM'} disabled={!!busy[x.id]} onChange={e => setSlots(state => ({...state, [x.id]: e.target.value}))}>{['4 PM – 5 PM', '5 PM – 6 PM', 'Tomorrow 9 AM'].map(s => <option key={s}>{s}</option>)}</select><Button icon={CalendarCheck} disabled={!!busy[x.id]} onClick={() => scheduleDonation(x.id)}>{busy[x.id] ? 'Saving…' : 'Confirm schedule'}</Button></div>}
    {x.status === 'scheduled' && <><p className="mut">Slot {x.slot} · {x.collectionMode === 'delivery' ? 'Business delivery' : 'Organization pickup'}{x.collectionAddress ? ` · ${x.collectionAddress}` : ''}</p><Handover x={x}/></>}</Card>)}</AnimatePresence>
    <h3>History</h3>{!hist.length && <span className="mut">No history yet</span>}
    {hist.map(x => <Card key={x.id}><div className="row"><b>{x.name}</b><span><ProfileLink id={x.bizId}>{x.biz}</ProfileLink> · {x.act ?? x.q} {x.unit}</span><Pill c={x.status === 'collected' ? '' : 'r'}>{x.status}</Pill>{x.verified && <Pill><BadgeCheck size={11}/> code verified</Pill>}</div>
      {x.status === 'collected' ? <ReviewBox kind="donation" refId={x.id} bizName={x.biz}/> : <small className="mut">The business must accept the recorded quantity before you can review.</small>}</Card>)}</Page>
}
