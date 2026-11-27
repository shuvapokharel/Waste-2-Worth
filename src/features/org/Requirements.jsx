import {useState} from 'react'
import toast from 'react-hot-toast'
import {Check} from 'lucide-react'
import {useStore, useMe} from '../../store/useStore'
import {TYPE_CATS, CAT_ICON, ORG_INFO} from '../../lib/domain'
import Page from '../../components/ui/Page'
import Button from '../../components/ui/Button'
import NumInput from '../../components/ui/NumInput'
import {Card, Pill} from '../../components/ui/Card'
import {Field} from '../../components/ui/Field'

export default function Requirements() {
  const me = useMe(), save = useStore(s => s.saveProfile), p = me.profile
  const [d, setD] = useState({name: me.name, address: p.address, regNo: p.regNo || '', desc: p.desc || '', cats: p.cats, min: String(p.min), max: String(p.max)})
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setD({...d, [k]: v}), allowed = TYPE_CATS[p.type]
  const err = d.name.trim().length < 2 ? 'Enter the organization name' : d.address.trim().length < 3 ? 'Enter the address' : (d.regNo && !/^\d{9}$/.test(d.regNo)) ? 'PAN number must contain exactly 9 digits' : !(+d.min >= 1) ? 'Minimum quantity must be at least 1' : +d.max < +d.min ? 'Maximum cannot be below the minimum' : !d.cats.length ? 'Accept at least one category' : ''
  const submit = async () => {
    setSaving(true)
    try {
      const error = await save({name: d.name, address: d.address.trim(), regNo: d.regNo.trim(), desc: d.desc, cats: d.cats, min: +d.min, max: +d.max})
      error ? toast.error(error) : toast.success('Requirements saved')
    } catch (error) {
      toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }
  return <Page title="Requirements"><Card><div className="row"><h3 style={{margin: 0}}>{p.type}</h3><Pill>set at registration</Pill></div><p className="mut">{ORG_INFO[p.type]}</p>
    <Field label="Organization name"><input value={d.name} maxLength={60} onChange={e => set('name', e.target.value)}/></Field>
    <Field label="Address"><input value={d.address} maxLength={120} onChange={e => set('address', e.target.value)}/></Field>
    <Field label="PAN number (9 digits, optional)"><input inputMode="numeric" pattern="[0-9]{9}" value={d.regNo} maxLength={18} onChange={e => set('regNo', e.target.value.replace(/\D/g, '').slice(0, 9))}/></Field>
    <h3 style={{marginTop: 14}}>Accepted categories</h3><p className="mut">Offers are grouped and filtered by the categories you accept.</p>
    <div className="catpick">{allowed.map(c => {const I = CAT_ICON[c], on = d.cats.includes(c); return <button type="button" key={c} className={on ? 'on' : ''} aria-pressed={on} onClick={() => set('cats', on ? d.cats.filter(x => x !== c) : [...d.cats, c])}><I size={18}/>{c}{on && <Check size={14}/>}</button>})}</div>
    <div className="row"><div style={{flex: 1, minWidth: 140}}><Field label="Minimum quantity"><NumInput value={d.min} onChange={v => set('min', v)}/></Field></div><div style={{flex: 1, minWidth: 140}}><Field label={p.type === 'Compost Facility' ? 'Maximum per collection' : 'Maximum per donation'}><NumInput value={d.max} onChange={v => set('max', v)}/></Field></div></div>
    {p.type === 'Animal Shelter' && <div className="warn">Food unfit for people is never auto-routed to animals. Use species-specific rules and veterinary guidance.</div>}{p.type === 'Compost Facility' && <div className="warn">Organic scraps and expired food are routed to compost facilities. Each facility defines its own accepted materials.</div>}
    {err && <p className="err" role="alert">{err}</p>}
    <Button disabled={!!err || saving} onClick={submit}>{saving ? 'Saving…' : 'Save requirements'}</Button></Card></Page>
}
