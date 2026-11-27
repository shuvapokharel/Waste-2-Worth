import {useState} from 'react'
import {AnimatePresence} from 'framer-motion'
import toast from 'react-hot-toast'
import {Recycle, MapPin, CalendarClock} from 'lucide-react'
import {useStore} from '../../store/useStore'
import Page from '../../components/ui/Page'
import Button from '../../components/ui/Button'
import {Card, Pill, Empty} from '../../components/ui/Card'
import ProfileLink from '../profile/ProfileLink'
import ListingImage from '../../components/listings/ListingImage'
import {dateInputValue, listingExpiry} from '../../lib/listingDates'

const EMPTY_COLLECTIONS = []

export default function AvailableCompost() {
  const allCollections = useStore(s => s.db.compostCollections || EMPTY_COLLECTIONS)
  const collections = allCollections.filter(item => item.compostStatus === 'available')
  const claim = useStore(s => s.claimCompostCollection)
  const [busy, setBusy] = useState({})
  const take = async id => {
    setBusy(state => ({...state, [id]: true}))
    try {
      const error = await claim(id)
      error ? toast.error(error) : toast.success('Collection claimed. Schedule a pickup in Collections.')
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusy(state => ({...state, [id]: false}))
    }
  }
  return <Page title="Available Collections">
    <p className="mut">Compost-routed food and organic scraps published by businesses appear here. Claim a collection, then schedule and complete it.</p>
    {!collections.length && <Empty text="No compost collections are available right now."/>}
    <AnimatePresence>{collections.map(item => <Card key={item.id}>
      <div className="row"><ListingImage listing={item} className="listing-mini-image"/><Recycle size={20} color="#1b7a43"/><b>{item.name}</b><Pill>{item.cat}</Pill><Pill>Available</Pill></div>
      <p>{item.qty} {item.unit} · <ProfileLink id={item.bizId}>{item.biz}</ProfileLink></p>
      <small className="mut"><MapPin size={13}/> {item.bizAddress || 'Business pickup location'}{listingExpiry(item.manualDates) || item.exp ? ` · Date ${dateInputValue(listingExpiry(item.manualDates) || item.exp)}` : ''}</small>
      <div style={{marginTop: 10}}><Button icon={CalendarClock} disabled={!!busy[item.id]} onClick={() => take(item.id)}>{busy[item.id] ? 'Claiming…' : 'Claim collection'}</Button></div>
    </Card>)}</AnimatePresence>
  </Page>
}
