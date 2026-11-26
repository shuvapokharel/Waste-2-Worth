import {useMemo} from 'react'
import {useNavigate} from 'react-router-dom'
import {Inbox, CalendarClock, PackageCheck, Boxes} from 'lucide-react'
import {useStore, useMe} from '../../store/useStore'
import {feed, sum, CAT_ICON} from '../../lib/domain'
import Page from '../../components/ui/Page'
import {Stat, Card, Pill} from '../../components/ui/Card'
import Chart from '../../components/ui/Chart'

const UPCOMING_STATUSES = ['accepted', 'scheduled']
const ICON_COLOR = '#1b7a43'

function computeDashboardData(db, me) {
  const donations = db.donations.filter(x => x.orgId === me.id)
  const upcoming = donations.filter(x => UPCOMING_STATUSES.includes(x.status))
  const collected = donations.filter(x => x.status === 'collected')
  const openOffers = feed(db, me)

  const receivedByCategory = {}
  collected.forEach(x => {
    receivedByCategory[x.cat] = (receivedByCategory[x.cat] || 0) + x.act
  })

  return {
    upcoming,
    collected,
    openOffers,
    receivedUnits: sum(collected, x => x.act),
    receivedChartData: Object.entries(receivedByCategory).map(([name, v]) => ({name, v})),
  }
}



function CategoryRow({category, count}) {
  const Icon = CAT_ICON[category]
  return (
    <p className="row">
      <Icon size={16} color={ICON_COLOR}/>
      <span className="grow">{category}</span>
      <Pill c={count ? '' : 'a'}>{count}</Pill>
    </p>
  )
}

function UpcomingItem({donation: x}) {
  return (
    <p>
      {x.name} · {x.q} {x.unit} · {x.biz} <Pill>{x.status}</Pill>
    </p>
  )
}

export default function Dashboard() {
  const me = useMe()
  const db = useStore(s => s.db)
  const nav = useNavigate()

  const {upcoming, collected, openOffers, receivedUnits, receivedChartData} =
    useMemo(() => computeDashboardData(db, me), [db, me])

  return (
    <Page title={me.name}>
      <div className="grid">
        <Stat icon={Inbox} label="Available offers" value={openOffers.length}
              onClick={() => nav('/org/feed')}/>
        <Stat icon={CalendarClock} label="Upcoming collections" value={upcoming.length}
              onClick={() => nav('/org/collections')}/>
        <Stat icon={PackageCheck} label="Collections done" value={collected.length}/>
        <Stat icon={Boxes} label="Received (units)" value={receivedUnits}/>
      </div>

      <div className="grid two">
        <Card>
          <h3>Open offers by accepted category</h3>
          {me.profile.cats.map(cat => (
            <CategoryRow key={cat} category={cat} count={openOffers.filter(x => x.cat === cat).length}/>
          ))}
        </Card>

        <Card>
          <h3>Upcoming collections</h3>
          {upcoming.length === 0 && <span className="mut">None scheduled</span>}
          {upcoming.map(x => <UpcomingItem key={x.id} donation={x}/>)}
        </Card>
      </div>

      <Card>
        <h3>Received by category (units)</h3>
        {collected.length > 0
          ? <Chart data={receivedChartData}/>
          : <span className="mut">No completed collections yet</span>}
      </Card>
    </Page>
  )
}