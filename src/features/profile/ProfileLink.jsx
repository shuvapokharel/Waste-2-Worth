import {useState} from 'react'
import ProfileModal from './ProfileModal'

/* A name that opens that person's or organization's profile. Use anywhere a name is shown. */
export default function ProfileLink({id, children}) {
  const [open, setOpen] = useState(false)
  if (!id) return <>{children}</>
  return <><button type="button" className="lnk under" onClick={e => {e.stopPropagation(); setOpen(true)}}>{children}</button><ProfileModal id={id} open={open} onClose={() => setOpen(false)}/></>
}
