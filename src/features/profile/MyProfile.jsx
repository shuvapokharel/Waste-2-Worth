import {useState} from 'react'
import toast from 'react-hot-toast'
import {Save} from 'lucide-react'
import {useStore, useMe} from '../../store/useStore'
import {validateProfile} from '../../lib/auth'
import Page from '../../components/ui/Page'
import Button from '../../components/ui/Button'
import NumInput from '../../components/ui/NumInput'
import {Card} from '../../components/ui/Card'
import {Field} from '../../components/ui/Field'
import ProfileBody from './ProfileBody'

const PICKUP = ['2 PM – 4 PM', '4 PM – 7 PM', '7 PM – 9 PM']
const NAME_LABEL = {customer: 'Full name', business: 'Business name', org: 'Organization name'}

/* "My profile" for every role: how others see you, plus the details you can change. */
export default function MyProfile() {
  const me = useMe(), users = useStore(s => s.users), update = useStore(s => s.updateProfile), p = me.profile
  const [f, setF] = useState({name: me.name || '', contact: me.contact || '', phone: me.phone || '', address: p.address || '', regNo: p.regNo || '', desc: p.desc || '', pick: p.pick || PICKUP[1]})
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setF({...f, [k]: v}), errs = validateProfile(f, me.role, users, me.id), first = Object.values(errs)[0]
  const text = (k, label, props = {}) => <Field label={label} error={errs[k]}><input value={f[k]} onChange={e => set(k, e.target.value)} {...props}/></Field>
  const save = async () => {
    setSaving(true)
    try {
      const error = await update(f)
      error ? toast.error(error) : toast.success('Profile saved')
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }

  return <Page title="My Profile">
    <div className="grid two" style={{alignItems: 'start'}}>
      <Card><h3>How others see you</h3><ProfileBody id={me.id}/></Card>
      <Card><h3>Edit details</h3>
        {text('name', NAME_LABEL[me.role] + ' *', {maxLength: 60})}
        {me.role !== 'customer' && text('contact', 'Contact person *', {maxLength: 60})}
        <Field label="Phone (10 digits) *" error={errs.phone}><NumInput code maxLength={10} placeholder="98XXXXXXXX" value={f.phone} onChange={v => set('phone', v)}/></Field>
        {text('address', me.role === 'customer' ? 'Your area / address *' : 'Address *', {maxLength: 120})}
        {me.role !== 'customer' && <Field label="PAN number (9 digits, optional)" error={errs.regNo}><input inputMode="numeric" pattern="[0-9]{9}" maxLength={18} value={f.regNo} onChange={e => set('regNo', e.target.value.replace(/\D/g, '').slice(0, 9))}/></Field>}
        {me.role === 'org' && text('desc', 'About the organization', {maxLength: 160})}
        {me.role === 'business' && <Field label="Pickup window"><select value={f.pick} onChange={e => set('pick', e.target.value)}>{PICKUP.map(x => <option key={x}>{x}</option>)}</select></Field>}
        <small className="mut">Email ({me.email}) cannot be changed.</small>
        <div><Button icon={Save} disabled={!!first || saving} onClick={save}>{saving ? 'Saving…' : 'Save profile'}</Button></div></Card>
    </div></Page>
}
