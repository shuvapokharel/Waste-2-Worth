
import { useState } from 'react'
import toast from 'react-hot-toast'
import { ShieldCheck, ShieldAlert, Recycle } from 'lucide-react'

import { useStore } from '../../store/useStore'
import { CATS, assess, dstr, listingErrors } from '../../lib/domain'

import Modal from '../../components/ui/Modal'
import Button from '../../components/ui/Button'
import NumInput from '../../components/ui/NumInput'
import { Field } from '../../components/ui/Field'
import { Pill } from '../../components/ui/Card'

const blank = {
  name: '',
  cat: 'Bakery',
  type: 'sale',
  qty: '10',
  unit: 'pcs',
  orig: '100',
  price: '60',
  mfg: '',
  exp: dstr(1),
  store: 'Room temp',
  pick: '4 PM – 7 PM',
  allergens: '',
  donate: true,
  thr: '3',
  handled: false,
  clean: false
}

const toForm = l => ({
  ...blank,
  ...l,
  qty: String(l.qty),
  orig: String(l.orig || ''),
  price: String(l.price || ''),
  thr: String(l.thr ?? 0),
  mfg: l.mfg || '',
  handled: true,
  clean: true
})

/* Create (listing = null) or edit an existing listing. */
export default function ListingForm({ open, onClose, listing }) {
  const { addListing, editListing, db } = useStore()
  const edit = !!listing

  const [f, setF] = useState(edit ? toForm(listing) : blank)

  const set = (k, v) => setF({ ...f, [k]: v })

  const a = assess(f)
  const compost = a.route === 'compost'
  const dn = f.type === 'donation' || compost

  const used = edit
    ? db.orders
        .filter(o => o.lid === listing.id && o.status !== 'cancelled')
        .reduce((s, o) => s + o.q, 0) +
      db.donations
        .filter(x => x.lid === listing.id && x.status !== 'rejected')
        .reduce((s, x) => s + x.q, 0)
    : 0

  const hasOrders =
    edit &&
    db.orders.some(
      o => o.lid === listing.id && o.status !== 'cancelled'
    )

  const errs = [
    ...a.why,
    ...listingErrors(f, {
      min: used,
      hasOrders,
      wasType: listing?.type
    })
  ]

  const ok =
    ['Approved', 'Compost route'].includes(a.st) &&
    !errs.length

  const I = (k, l, t = 'text', p = {}) => (
    <Field label={l}>
      <input
        type={t}
        value={f[k]}
        onChange={e => set(k, e.target.value)}
        {...p}
      />
    </Field>
  )

  const S = (k, l, o, p = {}) => (
    <Field label={l}>
      <select
        value={f[k]}
        onChange={e => set(k, e.target.value)}
        {...p}
      >
        {o.map(x => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </Field>
  )

  const N = (k, l, int = true) => (
    <Field label={l}>
      <NumInput
        int={int}
        value={f[k]}
        onChange={v => set(k, v)}
      />
    </Field>
  )

  const save = () => {
    const payload = {
      ...f,
      qty: +f.qty,
      orig: dn ? 0 : +f.orig,
      price: dn ? 0 : +f.price,
      thr: dn ? +f.qty : +f.thr,
      donate: dn || f.donate
    }

    const e = edit
      ? editListing(listing.id, payload)
      : addListing(payload)

    if (e) return toast.error(e)

    toast.success(
      edit
        ? 'Listing updated'
        : compost
          ? 'Published for compost facilities'
          : 'Listing published'
    )

    onClose()
  }

  return (
    <Modal open={open} onClose={onClose}>
      <h3>
        {edit ? 'Edit listing' : 'Create surplus listing'}
      </h3>

      {I('name', 'Product name *', 'text', {
        maxLength: 60
      })}

      {S('cat', 'Category', CATS)}

      {compost ? (
        <Field label="Listing type">
          <input
            value="donation (compost route)"
            disabled
          />
        </Field>
      ) : (
        S('type', 'Listing type', ['sale', 'donation'])
      )}

      {N('qty', 'Quantity *')}

      {edit && used > 0 && (
        <small className="mut">
          {used} already ordered or donated.
          Quantity cannot go below this.
        </small>
      )}

      {S('unit', 'Unit', [
        'pcs',
        'packets',
        'bundles',
        'boxes',
        'kg'
      ])}

      {!dn && N('orig', 'Original price (NPR)', false)}

      {!dn && N('price', 'Surplus price (NPR)', false)}

      {f.cat !== 'Organic Scraps' &&
        I('mfg', 'Manufacturing date *', 'date', {
          max: dstr(0)
        })}

      {I('exp', 'Best before / use by', 'date')}

      {S('store', 'Storage', [
        'Room temp',
        'Refrigerated',
        'Frozen',
        'Hot-held'
      ])}

      {I('allergens', 'Allergens')}

      {!dn && (
        <label className="row">
          <input
            type="checkbox"
            checked={f.donate}
            onChange={e => set('donate', e.target.checked)}
          />
          Hold back a donation threshold
        </label>
      )}

      {!dn && f.donate && (
        N('thr', 'Threshold (units reserved for organizations)')
      )}

      {!compost && (
        <>
          <label className="row">
            <input
              type="checkbox"
              checked={f.handled}
              onChange={e => set('handled', e.target.checked)}
            />
            Stored and handled appropriately
          </label>

          <label className="row">
            <input
              type="checkbox"
              checked={f.clean}
              onChange={e => set('clean', e.target.checked)}
            />
            No known contamination or pest exposure
          </label>
        </>
      )}

      <h3 className="row" style={{ marginTop: 12 }}>
        {a.st === 'Approved' ? (
          <ShieldCheck size={18} />
        ) : compost ? (
          <Recycle size={18} />
        ) : (
          <ShieldAlert size={18} />
        )}

        Assessment

        <Pill
          c={
            a.st === 'Approved' || compost
              ? ''
              : a.st === 'Blocked'
                ? 'r'
                : 'a'
          }
        >
          {a.st}
        </Pill>
      </h3>

      {a.note && (
        <div className="warn">
          {a.note}
        </div>
      )}

      {a.dest.map(([k, v]) => (
        <p key={k}>
          <b>{k}</b>: {v}
        </p>
      ))}

      {errs.map(w => (
        <p
          key={w}
          style={{ color: 'var(--rd)' }}
        >
          • {w}
        </p>
      ))}

      <div className="warn">
        Rules-based check, not a food-safety certificate.
        Destinations and reviewers make the final call.
      </div>

      <Button
        disabled={!ok}
        onClick={save}
      >
        {edit ? 'Save changes' : 'Publish listing'}
      </Button>
    </Modal>
  )
}
