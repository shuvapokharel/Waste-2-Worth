
import { motion } from 'framer-motion';

import {
  Store,
  Home,
  Bike,
  Check,
} from 'lucide-react';

import {
  stepsOf,
  stageLabel,
} from '../../lib/domain';

// Convert a timestamp into a valid Date object
const eventDate = (timestamp) => {
  const date = new Date(timestamp);

  return Number.isNaN(date.getTime())
    ? null
    : date;
};

export default function OrderTracker({ o }) {
  // Get the order's status history
  const history = Array.isArray(o.statusHistory)
    ? o.statusHistory
    : [];

  // Get the tracking stages for this order
  const flow = stepsOf(o);

  // Include cancellation as a separate tracking stage
  const stages =
    o.status === 'cancelled'
      ? [
          ...new Set([
            ...history.map((event) => event.status),
            'cancelled',
          ]),
        ]
      : flow;

  // Find the current stage
  const currentIndex = stages.indexOf(o.status);

  // Find the current stage within the normal order flow
  const currentFlowIndex = flow.indexOf(o.status);

  // Show only relevant history events
  const visibleHistory =
    o.status === 'cancelled'
      ? history
      : history.filter((event) => {
          const eventIndex = flow.indexOf(event.status);

          return (
            eventIndex >= 0 &&
            eventIndex <= currentFlowIndex
          );
        });

  // Store the first timestamp for each status
  const statusTimes = new Map();

  visibleHistory.forEach((event) => {
    if (!statusTimes.has(event.status)) {
      statusTimes.set(event.status, event.ts);
    }
  });

  // Check whether the order is currently moving
  const isMoving = o.status === 'out for delivery';

  // Calculate delivery progress
  const progress = isMoving
    ? o.prog || 0
    : o.status === 'completed'
      ? 100
      : 0;

  // Check whether the order uses delivery
  const isDelivery =
    o.mode === 'delivery' &&
    o.status !== 'cancelled';

  return (
    <>
      {/* Order tracking stages */}
      <ol
        className="order-track"
        aria-label="Order tracking progress"
      >
        {stages.map((status, index) => {
          const isCompleted =
            currentIndex >= 0 &&
            index < currentIndex;

          const isCurrent = index === currentIndex;

          // Get the timestamp for this stage
          const date = statusTimes.has(status)
            ? eventDate(statusTimes.get(status))
            : null;

          return (
            <li
              key={`${status}-${index}`}
              className={`
                ${isCompleted ? 'passed' : ''}
                ${isCurrent ? 'current' : ''}
                ${status === 'cancelled' ? 'cancelled' : ''}
              `}
            >
              {/* Stage number or completion checkmark */}
              <span className="order-track-node">
                {isCompleted ? (
                  <Check size={13} />
                ) : (
                  index + 1
                )}
              </span>

              {/* Stage label */}
              <span className="order-track-label">
                {stageLabel(status, o)}
              </span>

              {/* Stage completion time */}
              {date && (
                <time dateTime={date.toISOString()}>
                  {date.toLocaleString()}
                </time>
              )}
            </li>
          );
        })}
      </ol>

      {/* Delivery route animation */}
      {isDelivery && (
        <div className="route">
          <Store size={20} />

          <div className="line">
            {/* Delivery progress bar */}
            <motion.div
              className="fill"
              animate={{
                width: progress + '%',
              }}
            />

            {/* Moving delivery bike */}
            {isMoving && (
              <motion.span
                className="rider"
                animate={{
                  left: progress + '%',
                }}
                transition={{
                  ease: 'linear',
                  duration: 2.5,
                }}
              >
                <Bike size={18} />
              </motion.span>
            )}
          </div>

          <Home size={20} />
        </div>
      )}

      {/* Delivery information */}
      {isDelivery && (
        <small className="mut order-delivery-details">
          Deliver to {o.addr}

          {o.rider &&
            ` · Rider ${o.rider.n} (${o.rider.ph})`}

          {isMoving &&
            ` · ETA ~${Math.ceil(
              ((100 - progress) / 10) * 2.5
            )} min (simulated)`}
        </small>
      )}
    </>
  );
}
