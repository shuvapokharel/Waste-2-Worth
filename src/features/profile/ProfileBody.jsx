import {MapPin, Phone, Mail, Clock, BadgeCheck, Store, HeartHandshake, ShoppingBag, Star, CalendarDays, Recycle} from 'lucide-react'
import {useStore, useMe} from '../../store/useStore'
import {profileOf, statsOf, canSeePhone} from '../../lib/profile'
import {CAT_ICON, ORG_INFO, off, fmtDateTime} from '../../lib/domain'
import Stars from '../../components/ui/Stars'
import {Pill} from '../../components/ui/Card'
import ListingImage from '../../components/listings/ListingImage'

const ROLE_ICON = {business: Store, org: HeartHandshake, customer: ShoppingBag}
const ROLE_LABEL = {business: 'Food business', customer: 'Customer'}
const Line = ({icon: I, children}) => <p className="row mut"><I size={14}/>{children}</p>
const Fact = ({label, value}) => <div><dt>{label}</dt><dd>{value}</dd></div>

/* The same profile card is used in pop-ups and on the "My profile" page. */
export default function ProfileBody({id}) {
  const users = useStore(s => s.users), db = useStore(s => s.db), me = useMe(), p = profileOf(users, id)
  if (!p) return <p className="mut">This profile is no longer available.</p>
  const I = ROLE_ICON[p.role], st = statsOf(db, p), showPhone = canSeePhone(db, me, p), self = me.id === p.id

  return <div className="profile">
    <div className="row"><span className="avatar big" aria-hidden>{p.name.trim()[0]?.toUpperCase()}</span>
      <div className="grow"><h3 style={{margin: 0}}>{p.name}{self && <small className="mut"> (you)</small>}</h3>
        <div className="row"><Pill><I size={11}/> {p.role === 'org' ? p.type : ROLE_LABEL[p.role]}</Pill>{p.regNo && <Pill><BadgeCheck size={11}/> {p.regNo}</Pill>}</div></div></div>

    {p.desc && <p>{p.desc}</p>}
    {p.role === 'org' && <small className="mut">{ORG_INFO[p.type]}</small>}
    <Line icon={MapPin}>{p.address}</Line>
    {p.role !== 'customer' && <Line icon={Store}>Contact: {p.contact}</Line>}
    {showPhone && p.phone && <Line icon={Phone}>{p.phone}</Line>}
    {showPhone && p.email && p.role !== 'customer' && <Line icon={Mail}>{p.email}</Line>}
    {p.role === 'business' && <Line icon={Clock}>Pickup window {p.pick}</Line>}
    {p.since && <Line icon={CalendarDays}>On Waste2Worth since {new Date(p.since).toLocaleDateString([], {month: 'short', year: 'numeric'})}</Line>}

    {p.role === 'business' && <>
      <dl className="facts"><Fact label="Rating" value={st.rating.n ? <>{st.rating.avg.toFixed(1)} <Star size={12} fill="#b7791f" color="#b7791f"/> ({st.rating.n})</> : 'No reviews yet'}/><Fact label="Items sold" value={st.sold}/><Fact label="Units donated" value={st.donated}/><Fact label="Units composted" value={st.composted}/></dl>
      <h4>Available now</h4>{!st.listings.length && <small className="mut">Nothing listed right now.</small>}
      {st.listings.map(l => {const C = CAT_ICON[l.cat]; return <p key={l.id} className="row"><ListingImage listing={l} className="listing-mini-image"/><C size={15} color="#1b7a43"/><span className="grow">{l.name}</span><b>NPR {l.price}</b><Pill>{off(l)}% OFF</Pill></p>})}
      {!!st.reviews.length && <><h4>Recent reviews</h4>{st.reviews.map(r => <div key={r.id} className="rv"><div className="row"><b>{r.from}</b><Stars value={r.rating} size={13}/><small className="mut">{fmtDateTime(r.ts)}</small></div>{r.text && <p>{r.text}</p>}</div>)}</>}</>}

    {p.role === 'org' && <>
      <dl className="facts"><Fact label="Collections done" value={st.collections}/><Fact label="Units received" value={st.received}/><Fact label="Accepts" value={`${p.min}–${p.max} per ${p.type === 'Compost Facility' ? 'collection' : 'donation'}`}/></dl>
      <h4>Accepted categories</h4><div className="row">{p.cats.map(c => {const C = CAT_ICON[c]; return <Pill key={c}><C size={11}/> {c}</Pill>})}</div>
      {p.type === 'Compost Facility' && <small className="mut"><Recycle size={12}/> Takes organic scraps and expired food.</small>}</>}

    {p.role === 'customer' && <dl className="facts"><Fact label="Completed orders" value={st.orders}/></dl>}
  </div>
}
