
import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import {
  Plus,
  Pause,
  Play,
  Trash2,
  Pencil,
  HeartHandshake,
  Recycle
} from 'lucide-react'

import { useStore, useMe } from '../../store/useStore'
import {
  CAT_ICON,
  avail,
  donated,
  sum,
  isExpired,
  routeOf,
  LIVE
} from '../../lib/domain'

import Page from '../../components/ui/Page'
import Button from '../../components/ui/Button'
import NumInput from '../../components/ui/NumInput'
import ConfirmModal from '../../components/ui/ConfirmModal'
import { Card, Pill, Empty } from '../../components/ui/Card'

import ListingForm from './ListingForm'

export default function Listings() {
  const me = useMe()

  const {
    db,
    setStatus,
    offer,
    deleteListing
  } = useStore()

  const [fm, setFm] = useState({
    open: false,
    l: null,
    k: 0
  })

  const [q, setQ] = useState({})
  const [del, setDel] = useState(null)

  const mine = db.listings.filter(
    l => l.bizId === me.id && l.status !== 'deleted'
  )

  const openForm = l =>
    setFm(s => ({
      open: true,
      l,
      k: s.k + 1
    }))

  return (
    <Page
      title="My Listings"
      action={
        <Button
          icon={Plus}
          onClick={() => openForm(null)}
        >
          Create listing
        </Button>
      }
    >
      <ListingForm
        key={fm.k}
        open={fm.open}
        listing={fm.l}
        onClose={() =>
          setFm(s => ({
            ...s,
            open: false
          }))
        }
      />

      <ConfirmModal
        open={!!del}
        danger
        title="Delete this listing?"
        confirmLabel="Delete listing"
        text={
          del
            ? `“${del.name}” will be removed from the marketplace. Past orders and donations stay in your history.`
            : ''
        }
        onClose={() => setDel(null)}
        onConfirm={() => {
          const e = deleteListing(del.id)

          e
            ? toast.error(e)
            : toast.success('Listing deleted')

          setDel(null)
        }}
      />

      {!mine.length && (
        <Empty text="No listings yet. Create your first surplus listing." />
      )}

      <AnimatePresence>
        {mine.map(l => {
          const I = CAT_ICON[l.cat]

          const os = db.orders.filter(
            o => o.lid === l.id
          )

          const R = sum(
            os.filter(o => LIVE.includes(o.status)),
            o => o.q
          )

          const S = sum(
            os.filter(o => o.status === 'completed'),
            o => o.q
          )

          const exp = isExpired(l)
          const compost = routeOf(l) === 'compost'

          return (
            <Card key={l.id}>
              <div className="row">
                <I size={20} color="#1b7a43" />

                <b>{l.name}</b>

                <Pill c={l.status === 'active' ? '' : 'a'}>
                  {l.status}
                </Pill>

                <Pill>{l.type}</Pill>

                {exp && (
                  <Pill c="r">
                    expired
                  </Pill>
                )}

                {compost && (
                  <Pill>
                    <Recycle size={11} />
                    compost route
                  </Pill>
                )}

                <small className="mut">
                  {l.mfg && `made ${l.mfg} · `}
                  exp {l.exp}
                </small>
              </div>

              <p>
                {l.type === 'sale' && (
                  <>
                    NPR {l.price}{' '}
                    <s className="mut">{l.orig}</s>
                    {' · '}
                  </>
                )}

                Total {l.qty} ·{' '}
                <b>Available {avail(db, l)}</b>
                {' · '}
                Reserved {R}
                {' · '}
                Sold {S}
                {' · '}
                Donated {donated(db, l)}
              </p>

              {compost && (
                <small className="mut">
                  {exp
                    ? 'Past its date: it can only be offered to compost facilities.'
                    : 'Organic scraps go to compost facilities only.'}
                </small>
              )}

              {l.donate &&
                l.type === 'sale' &&
                !compost && (
                  <small className="mut">
                    Donation threshold {l.thr}: held back from customers until donated
                  </small>
                )}

              <div
                className="row"
                style={{ marginTop: 8 }}
              >
                <Button
                  variant="ghost"
                  icon={Pencil}
                  onClick={() => openForm(l)}
                >
                  Edit
                </Button>

                <Button
                  variant="ghost"
                  icon={l.status === 'active' ? Pause : Play}
                  onClick={() =>
                    setStatus(
                      l.id,
                      l.status === 'active'
                        ? 'paused'
                        : 'active'
                    )
                  }
                >
                  {l.status === 'active' ? 'Pause' : 'Resume'}
                </Button>

                <Button
                  variant="danger"
                  icon={Trash2}
                  onClick={() => setDel(l)}
                >
                  Delete
                </Button>

                <NumInput
                  style={{ width: 90 }}
                  placeholder="Qty"
                  aria-label={`Donation quantity for ${l.name}`}
                  value={q[l.id] || ''}
                  onChange={v =>
                    setQ({
                      ...q,
                      [l.id]: v
                    })
                  }
                />

                <Button
                  icon={HeartHandshake}
                  onClick={() => {
                    const e = offer(
                      l,
                      +q[l.id],
                      'Today, 6 PM'
                    )

                    e
                      ? toast.error(e)
                      : toast.success(
                          compost
                            ? 'Offered to compost facilities'
                            : 'Offered to matching organizations'
                        )

                    if (!e) {
                      setQ({
                        ...q,
                        [l.id]: ''
                      })
                    }
                  }}
                >
                  Offer donation
                </Button>
              </div>
            </Card>
          )
        })}
      </AnimatePresence>
    </Page>
  )
}
