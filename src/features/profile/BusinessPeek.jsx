import {useState} from 'react'
import {motion, AnimatePresence} from 'framer-motion'
import {ChevronDown, MapPin, Clock, Star, UserRound} from 'lucide-react'
import {useStore} from '../../store/useStore'
import {profileOf} from '../../lib/profile'
import {bizRating} from '../../lib/domain'
import Button from '../../components/ui/Button'
import ProfileModal from './ProfileModal'

/* Expandable business summary on a listing, with a button to open the full profile. */
export default function BusinessPeek({bizId, name}) {
  const users = useStore(s => s.users), db = useStore(s => s.db), [open, setOpen] = useState(false), [full, setFull] = useState(false)
  const p = profileOf(users, bizId), rt = bizRating(db, bizId)
  return <div className="peek">
    <button type="button" className="lnk" aria-expanded={open} onClick={() => setOpen(!open)}>About {name}<motion.span animate={{rotate: open ? 180 : 0}} style={{display: 'inline-flex'}}><ChevronDown size={15}/></motion.span></button>
    <AnimatePresence initial={false}>{open && <motion.div initial={{height: 0, opacity: 0}} animate={{height: 'auto', opacity: 1}} exit={{height: 0, opacity: 0}} style={{overflow: 'hidden'}}>
      <div className="peek-in">{p?.desc && <p>{p.desc}</p>}
        {p?.address && <p className="row mut"><MapPin size={13}/>{p.address}</p>}
        {p?.pick && <p className="row mut"><Clock size={13}/>Pickup {p.pick}</p>}
        <p className="row mut"><Star size={13} fill="#b7791f" color="#b7791f"/>{rt.n ? `${rt.avg.toFixed(1)} from ${rt.n} review${rt.n > 1 ? 's' : ''}` : 'No reviews yet'}</p>
        <Button variant="ghost" icon={UserRound} onClick={() => setFull(true)}>View full profile</Button></div></motion.div>}</AnimatePresence>
    <ProfileModal id={bizId} open={full} onClose={() => setFull(false)}/>
  </div>
}
