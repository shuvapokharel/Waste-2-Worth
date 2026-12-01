import {useNavigate} from 'react-router-dom'
import {Package, ShoppingBag, HeartHandshake, Wallet, BadgeCheck, Circle, Star} from 'lucide-react'
import {useStore, useMe} from '../../store/useStore'
import {mineIds, sum, LIVE, bizRating} from '../../lib/domain'
import Page from '../../components/ui/Page'
import {Stat, Card} from '../../components/ui/Card'
import Chart from '../../components/ui/Chart'
export default function Dashboard() {
  const me = useMe(), d = useStore(s => s.db), nav = useNavigate(), mine = d.listings.filter(l => l.bizId === me.id && l.status !== 'deleted'), ids = mineIds(d, me.id)
  const os = d.orders.filter(o => ids.includes(o.lid) && o.status !== 'cancelled'), done = os.filter(o => o.status === 'completed'), ds = d.donations.filter(x => x.bizId === me.id && x.status !== 'rejected'), rt = bizRating(d, me.id)
  const rec = sum(done, o => o.q) + sum(ds.filter(x => x.status === 'collected'), x => x.act)
  const B = [['Registered business', true], ['Community Supporter', ds.some(x => x.status === 'collected')], ['Food Hero', rec >= 50], ['Sustainability Champion', rec >= 150]]
  return <Page title={`Welcome back, ${me.name}`}><div className="grid">
    <Stat icon={Package} label="Active listings" value={mine.filter(l => l.status === 'active').length} onClick={() => nav('/business/listings')}/>
    <Stat icon={ShoppingBag} label="Orders" value={os.length} onClick={() => nav('/business/orders')}/>
    <Stat icon={HeartHandshake} label="Donated (units)" value={sum(ds.filter(x => x.status === 'collected'), x => x.act)} onClick={() => nav('/business/donations')}/>
    <Stat icon={Wallet} label="Sales" prefix="NPR " value={sum(done, o => o.total)}/>
    <Stat icon={Star} label={rt.n ? `Rating (${rt.n} review${rt.n > 1 ? 's' : ''})` : 'Rating (no reviews yet)'} value={rt.n ? rt.avg.toFixed(1) : '–'} onClick={() => nav('/business/reviews')}/></div>
    <div className="grid two"><Card><h3>Sales by listing (NPR)</h3><Chart data={mine.map(l => ({name: l.name, v: sum(done.filter(o => o.lid === l.id), o => o.total)}))}/></Card>
      <Card><h3>Food recovery (units)</h3><Chart data={[{name: 'Sold', v: sum(done, o => o.q)}, {name: 'In progress', v: sum(os.filter(o => LIVE.includes(o.status)), o => o.q)}, {name: 'Donated', v: sum(ds, x => x.q)}]}/></Card></div>
    <Card><h3>Badges, earned through verified collections</h3>{B.map(([k, v]) => <p key={k} className="row">{v ? <BadgeCheck size={18} color="#1b7a43"/> : <Circle size={18} color="#a9c4b2"/>}{k}</p>)}</Card></Page>
}