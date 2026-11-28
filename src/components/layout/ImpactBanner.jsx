
import { useStore } from '../../store/useStore';
import { sum } from '../../lib/domain';
import { CountUp } from '../ui/Card';

export default function ImpactBanner() {
  const d = useStore((s) => s.db);

  // Calculate total food saved
  const foodSaved =
    sum(
      d.orders.filter((o) => o.status === 'completed'),
      (o) => o.q
    ) +
    sum(
      d.donations.filter((x) => x.status === 'collected'),
      (x) => x.act
    );

  // Calculate live deliveries
  const liveDeliveries =
    d.orders.filter((o) => o.status === 'out for delivery').length +
    d.donations.filter(
      (x) => x.status === 'scheduled' && x.dispatch === 'dispatched'
    ).length;

  return (
    <div className="banner">
      <div className="grow">
        <b>One platform · three stakeholders</b>
        A greener Nepal
      </div>

      {[
        ['Food saved (units)', foodSaved],
        ['Live deliveries', liveDeliveries],
      ].map(([label, value]) => (
        <div className="k" key={label}>
          <b>
            <CountUp to={value} />
          </b>
          {label}
        </div>
      ))}
    </div>
  );
}
