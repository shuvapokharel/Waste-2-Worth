
import { useState } from 'react';
import toast from 'react-hot-toast';

import {
  ShieldCheck,
  ShieldAlert,
  Recycle,
} from 'lucide-react';

import { useStore } from '../../store/useStore';

import {
  CATS, assess,dstr,listingErrors,
} from '../../lib/domain';

import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import NumInput from '../../components/ui/NumInput';

import { Field } from '../../components/ui/Field';
import { Pill } from '../../components/ui/Card';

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
  clean: false,
};


const toForm = (listing) => ({
  ...blank,
  ...listing,

  qty: String(listing.qty),
  orig: String(listing.orig || ''),
  price: String(listing.price || ''),
  thr: String(listing.thr ?? 0),

  mfg: listing.mfg || '',

  handled: true,
  clean: true,
});


export default function ListingForm({
  open,
  onClose,
  listing,
}) {
  
  const {
    addListing,
    editListing,
    db,
  } = useStore();

  const edit = !!listing;

  // Form state
  const [f, setF] = useState(
    edit ? toForm(listing) : blank
  );

  const set = (key, value) => {
    setF({
      ...f,
      [key]: value,
    });
  };

  const assessment = assess(f);

  const compost = assessment.route === 'compost';

  const donation =
    f.type === 'donation' || compost;

  const used = edit
    ? db.orders
        .filter(
          (order) =>
            order.lid === listing.id &&
            order.status !== 'cancelled'
        )
        .reduce(
          (sum, order) => sum + order.q,
          0
        ) +
      db.donations
        .filter(
          (donation) =>
            donation.lid === listing.id &&
            donation.status !== 'rejected'
        )
        .reduce(
          (sum, donation) => sum + donation.q,
          0
        )
    : 0;
//check exixting ordes

  const hasOrders =
    edit &&
    db.orders.some(
      (order) =>
        order.lid === listing.id &&
        order.status !== 'cancelled'
    );

  
 //Validation
  const errors = [
    ...assessment.why,

    ...listingErrors(f, {
      min: used,
      hasOrders,
      wasType: listing?.type,
    }),
  ];

  const approved =
    ['Approved', 'Compost route'].includes(
      assessment.st
    ) && errors.length === 0;

  //Input fields
  const I = (
    key,
    label,
    type = 'text',
    props = {}
  ) => (
    <Field label={label}>
      <input
        type={type}
        value={f[key]}
        onChange={(e) =>
          set(key, e.target.value)
        }
        {...props}
      />
    </Field>
  );

 
  const S = (
    key,
    label,
    options,
    props = {}
  ) => (
    <Field label={label}>
      <select
        value={f[key]}
        onChange={(e) =>
          set(key, e.target.value)
        }
        {...props}
      >
        {options.map((option) => (
          <option key={option}>
            {option}
          </option>
        ))}
      </select>
    </Field>
  );


  const N = (
    key,
    label,
    int = true
  ) => (
    <Field label={label}>
      <NumInput
        int={int}
        value={f[key]}
        onChange={(value) =>
          set(key, value)
        }
      />
    </Field>
  );


  const save = () => {
    const payload = {
      ...f,

      qty: +f.qty,

      orig: donation
        ? 0
        : +f.orig,

      price: donation
        ? 0
        : +f.price,

      thr: donation
        ? +f.qty
        : +f.thr,

      donate: donation || f.donate,
    };

    const error = edit
      ? editListing(listing.id, payload)
      : addListing(payload);

    if (error) {
      return toast.error(error);
    }

    toast.success(
      edit
        ? 'Listing updated'
        : compost
          ? 'Published for compost facilities'
          : 'Listing published'
    );

    onClose();
  };


  return (
    <Modal
      open={open}
      onClose={onClose}
    >
      <h3>
        {edit
          ? 'Edit listing'
          : 'Create surplus listing'}
      </h3>


      {I(
        'name',
        'Product name *',
        'text',
        { maxLength: 60 }
      )}

      {S('cat', 'Category', CATS)}

      {compost ? (
        <Field label="Listing type">
          <input
            value="donation (compost route)"
            disabled
          />
        </Field>
      ) : (
        S(
          'type',
          'Listing type',
          ['sale', 'donation']
        )
      )}


      {N('qty', 'Quantity *')}

      {edit && used > 0 && (
        <small className="mut">
          {used} already ordered or donated.
          Quantity cannot go below this.
        </small>
      )}

      {S(
        'unit',
        'Unit',
        [
          'pcs',
          'packets',
          'bundles',
          'boxes',
          'kg',
        ]
      )}

      {!donation && (
        <>
          {N(
            'orig',
            'Original price (NPR)',
            false
          )}

          {N(
            'price',
            'Surplus price (NPR)',
            false
          )}
        </>
      )}

      {f.cat !== 'Organic Scraps' &&
        I(
          'mfg',
          'Manufacturing date *',
          'date',
          { max: dstr(0) }
        )}

      {I(
        'exp',
        'Best before / use by',
        'date'
      )}

      {S(
        'store',
        'Storage',
        [
          'Room temp',
          'Refrigerated',
          'Frozen',
          'Hot-held',
        ]
      )}

      {I('allergens', 'Allergens')}


      {!donation && (
        <>
          <label className="row">
            <input
              type="checkbox"
              checked={f.donate}
              onChange={(e) =>
                set(
                  'donate',
                  e.target.checked
                )
              }
            />

            Hold back a donation threshold
          </label>

          {f.donate &&
            N(
              'thr',
              'Threshold (units reserved for organizations)'
            )}
        </>
      )}


      {!compost && (
        <>
          <label className="row">
            <input
              type="checkbox"
              checked={f.handled}
              onChange={(e) =>
                set(
                  'handled',
                  e.target.checked
                )
              }
            />

            Stored and handled appropriately
          </label>

          <label className="row">
            <input
              type="checkbox"
              checked={f.clean}
              onChange={(e) =>
                set(
                  'clean',
                  e.target.checked
                )
              }
            />

            No known contamination or pest exposure
          </label>
        </>
      )}
      
     {/* //Assessment */}

      <h3 className="row" style={{ marginTop: 12 }}>

        {assessment.st === 'Approved' ? (<ShieldCheck size={18} />) : compost ? (
          <Recycle size={18} />
        ) : (
          <ShieldAlert size={18} />
        )}

        Assessment

        <Pill
          c={
            assessment.st === 'Approved' ||compost? '': assessment.st === 'Blocked'? 'r' : 'a'
          }
        >
          {assessment.st}
        </Pill>
      </h3>

      {assessment.note && (
        <div className="warn">
          {assessment.note}
        </div>
      )}

      {/* Assessment destinations */}

      {assessment.dest.map(
        ([key, value]) => (
          <p key={key}>
            <b>{key}</b>: {value}
          </p>
        )
      )}

      {/* Validation errors */}
      {errors.map((error) => (
        <p
          key={error}
          style={{ color: 'var(--rd)' }}
        >
          • {error}
        </p>
      ))}

      {/* Food safety disclaimer */}
      <div className="warn">
        Rules-based check, not a food-safety
        certificate. Destinations and reviewers
        make the final call.
      </div>

      {/* submit */}

      <Button
        disabled={!approved}
        onClick={save}
      >
        {edit
          ? 'Save changes'
          : 'Publish listing'}
      </Button>
    </Modal>
  );
}
