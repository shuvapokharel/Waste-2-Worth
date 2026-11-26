import {useMemo} from 'react'
import {useNavigate} from 'react-router-dom'
import {Package, ShoppingBag, HeartHandshake, Wallet, BadgeCheck, Circle, Star} from 'lucide-react'
import {useStore, useMe} from '../../store/useStore'
import {mineIds, sum, LIVE, bizRating} from '../../lib/domain'
import Page from '../../components/ui/Page'
import {Stat, Card} from '../../components/ui/Card'
import Chart from '../../components/ui/Chart'

// Units recovered (sold + donated) needed for each badge tier
const FOOD_HERO_UNITS = 50
const SUSTAINABILITY_CHAMPION_UNITS = 150

const BADGE_COLORS = {earned: '#1b7a43', locked: '#a9c4b2'}

// ---------- Data ----------

/** Derives every number the dashboard shows from the raw store data. */
function computeDashboardData(db, bizId) {
  const listings = db.listings.filter(l => l.bizId === bizId && l.status !== 'deleted')
  const listingIds = mineIds(db, bizId)

  const orders = db.orders.filter(o => listingIds.includes(o.lid) && o.status !== 'cancelled')
  const completedOrders = orders.filter(o => o.status === 'completed')
  const liveOrders = orders.filter(o => LIVE.includes(o.status))

  const donations = db.donations.filter(d => d.bizId === bizId && d.status !== 'rejected')
  const collectedDonations = donations.filter(d => d.status === 'collected')

  const soldUnits = sum(completedOrders, o => o.q)
  const donatedUnits = sum(collectedDonations, d => d.act)

  return {
    listings,
    orders,
    completedOrders,
    liveOrders,
    donations,
    collectedDonations,
    soldUnits,
    donatedUnits,
    recoveredUnits: soldUnits + donatedUnits,
    salesTotal: sum(completedOrders, o => o.total),
    rating: bizRating(db, bizId),
  }
}

function getBadges({collectedDonations, recoveredUnits}) {
  return [
    {label: 'Registered business', earned: true},
    {label: 'Community Supporter', earned: collectedDonations.length > 0},
    {label: 'Food Hero', earned: recoveredUnits >= FOOD_HERO_UNITS},
    {label: 'Sustainability Champion', earned: recoveredUnits >= SUSTAINABILITY_CHAMPION_UNITS},
  ]
}

function ratingLabel({n}) {
  if (!n) return 'Rating (no reviews yet)'
  return `Rating (${n} review${n > 1 ? 's' : ''})`
}

// ---------- UI ----------

function Badge({label, earned}) {
  const Icon = earned ? BadgeCheck : Circle
  return (
    <p className="row">
      <Icon size={18} color={earned ? BADGE_COLORS.earned : BADGE_COLORS.locked}/>
      {label}
    </p>
  )
}

export default function Dashboard() {
  const me = useMe()
  const db = useStore(s => s.db)
  const nav = useNavigate()

  const data = useMemo(() => computeDashboardData(db, me.id), [db, me.id])
  const {listings, orders, completedOrders, liveOrders, donations, donatedUnits, salesTotal, soldUnits, rating} = data

  const salesByListing = listings.map(l => ({
    name: l.name,
    v: sum(completedOrders.filter(o => o.lid === l.id), o => o.total),
  }))

  const recoveryData = [
    {name: 'Sold', v: soldUnits},
    {name: 'In progress', v: sum(liveOrders, o => o.q)},
    {name: 'Donated', v: sum(donations, d => d.q)},
  ]

  return (
    <Page title={`Welcome back, ${me.name}`}>
      <div className="grid">
        <Stat icon={Package} label="Active listings"
              value={listings.filter(l => l.status === 'active').length}
              onClick={() => nav('/business/listings')}/>
        <Stat icon={ShoppingBag} label="Orders" value={orders.length}
              onClick={() => nav('/business/orders')}/>
        <Stat icon={HeartHandshake} label="Donated (units)" value={donatedUnits}
              onClick={() => nav('/business/donations')}/>
        <Stat icon={Wallet} label="Sales" prefix="NPR " value={salesTotal}/>
        <Stat icon={Star} label={ratingLabel(rating)}
              value={rating.n ? rating.avg.toFixed(1) : '–'}
              onClick={() => nav('/business/reviews')}/>
      </div>

      <div className="grid two">
        <Card>
          <h3>Sales by listing (NPR)</h3>
          <Chart data={salesByListing}/>
        </Card>
        <Card>
          <h3>Food recovery (units)</h3>
          <Chart data={recoveryData}/>
        </Card>
      </div>

      <Card>
        <h3>Badges, earned through verified collections</h3>
        {getBadges(data).map(b => <Badge key={b.label} {...b}/>)}
      </Card>
    </Page>
  )
}