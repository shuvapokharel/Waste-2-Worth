import {useState} from 'react'
import {AnimatePresence} from 'framer-motion'
import toast from 'react-hot-toast'
import {CalendarCheck, Check, Recycle} from 'lucide-react'
import {useStore, useMe} from '../../store/useStore'
import Page from '../../components/ui/Page'
import Button from '../../components/ui/Button'
import {Card, Pill, Empty} from '../../components/ui/Card'
import ProfileLink from '../profile/ProfileLink'
import ListingImage from '../../components/listings/ListingImage'

const SLOTS = ['Today, 4 PM – 5 PM', 'Today, 5 PM – 6 PM', 'Tomorrow, 9 AM – 10 AM']
const EMPTY_COLLECTIONS = []

export default function CompostCollections() {
  const me = useMe(), allCollections = useStore(s => s.db.compostCollections || EMPTY_COLLECTIONS)
  const collections = allCollections.filter(item => item.compostOrgId === me?.id)
  const schedule = useStore(s => s.scheduleCompostCollection), complete = useStore(s => s.completeCompostCollection)
  const [slots, setSlots] = useState({}), [busy, setBusy] = useState({})
  const run = async (item, action) => {
    setBusy(state => ({...state, [item.id]: true}))
    try {
      const error = await action()
      error ? toast.error(error) : toast.success(item.compostStatus === 'claimed' ? 'Collection scheduled' : 'Collection marked complete')
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy(state => ({...state, [item.id]: false}))
    }
  }
  const active = collections.filter(item => ['claimed', 'scheduled'].includes(item.compostStatus))
  const history = collections.filter(item => item.compostStatus === 'collected').reverse()
  const card = item => <Card key={item.id}>
    <div className="row"><ListingImage listing={item} className="listing-mini-image"/><Recycle size={18} color="#1b7a43"/><b>{item.name}</b><Pill>{item.compostStatus}</Pill></div>
    <p>{item.qty} {item.unit} · {item.cat} · <ProfileLink id={item.bizId}>{item.biz}</ProfileLink></p>
    {item.compostStatus === 'claimed' && <div className="row" style={{marginTop: 8}}>
      <select aria-label={`Schedule ${item.name}`} value={slots[item.id] || SLOTS[0]} onChange={event => setSlots(state => ({...state, [item.id]: event.target.value}))}>
        {SLOTS.map(slot => <option key={slot}>{slot}</option>)}
      </select>
      <Button icon={CalendarCheck} disabled={!!busy[item.id]} onClick={() => run(item, () => schedule(item.id, slots[item.id] || SLOTS[0]))}>{busy[item.id] ? 'Saving…' : 'Schedule collection'}</Button>
    </div>}
    {item.compostStatus === 'scheduled' && <>
      <p className="mut">Scheduled for {item.compostSlot}</p>
      <Button icon={Check} disabled={!!busy[item.id]} onClick={() => run(item, () => complete(item.id))}>{busy[item.id] ? 'Saving…' : 'Mark collected'}</Button>
    </>}
    {item.compostStatus === 'collected' && item.compostCollectedAt && <small className="mut">Collected {new Date(item.compostCollectedAt).toLocaleString()}</small>}
  </Card>
  return <Page title="My Compost Collections">
    <h3>In progress</h3>
    {!active.length && <Empty text="Claim an available collection to get started."/>}
    <AnimatePresence>{active.map(card)}</AnimatePresence>
    <h3>Completed collections</h3>
    {!history.length && <p className="mut">No completed compost collections yet.</p>}
    <AnimatePresence>{history.map(card)}</AnimatePresence>
  </Page>
}
