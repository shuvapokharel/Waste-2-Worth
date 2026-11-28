
import { motion } from 'framer-motion';

import {
  Check,
  Store,
  Building2,
  Truck,
} from 'lucide-react';

import {
  DON_FLOW,
  donStage,
  donLabel,
} from '../../lib/domain';

export default function DonationTracker({ x }) {
  // Get the current donation stage
  const currentStage = donStage(x);

  // Define the tracking steps based on collection mode
  const flow =
    x.collectionMode === 'pickup'
      ? ['offered', 'accepted', 'scheduled', 'collected']
      : DON_FLOW;

  // Find the current stage position in the flow
  const currentIndex = flow.indexOf(currentStage);

  // Check whether the donation is currently moving
  const isMoving =
    x.collectionMode === 'delivery' &&
    currentStage === 'dispatched' &&
    x.status === 'scheduled';

  // Show the route animation for delivery donations
  const showRoute =
    x.collectionMode === 'delivery' &&
    ['packed', 'dispatched', 'collected'].includes(currentStage);

  // Calculate delivery progress percentage
  const progress =
    currentStage === 'collected'
      ? 100
      : currentStage === 'dispatched'
        ? x.prog || 0
        : 0;

  return (
    <>
      {/* Donation tracking steps */}
      <ol
        className="order-track"
        aria-label="Donation tracking progress"
      >
        {flow.map((status, index) => {
          const isPassed = index < currentIndex;
          const isCurrent = index === currentIndex;

          // Show a checkmark for completed final stages
          const showCheck =
            isPassed ||
            (isCurrent && index === flow.length - 1);

          return (
            <li
              key={status}
              className={`${isPassed ? 'passed' : ''} ${
                isCurrent ? 'current' : ''
              }`}
            >
              <span className="order-track-node">
                {showCheck ? (
                  <Check size={13} />
                ) : (
                  index + 1
                )}
              </span>

              <span className="order-track-label">
                {donLabel(status)}
              </span>
            </li>
          );
        })}
      </ol>

      {/* Delivery route animation */}
      {showRoute && (
        <div className="route">
          <Store size={20} />

          <div className="line">
            {/* Progress bar */}
            <motion.div
              className="fill"
              animate={{
                width: progress + '%',
              }}
            />

            {/* Moving delivery truck */}
            {isMoving && progress < 100 && (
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
                <Truck size={18} />
              </motion.span>
            )}
          </div>

          <Building2 size={20} />
        </div>
      )}

      {/* Delivery status message */}
      {isMoving && (
        <small className="mut">
          {progress < 100
            ? `${x.biz} dispatched this donation · ETA ~${Math.ceil(
                ((100 - progress) / 10) * 2.5
              )} min (simulated)`
            : 'Arrived. The organization verifies the handover code to collect.'}
        </small>
      )}

      {/* Packed donation message */}
      {currentStage === 'packed' && (
        <small className="mut">
          Packed by {x.biz}. Waiting to be dispatched.
        </small>
      )}

      {/* Pickup donation message */}
      {currentStage === 'scheduled' &&
        x.collectionMode === 'pickup' && (
          <small className="mut">
            The organization will collect this donation
            during the scheduled slot.
          </small>
        )}
    </>
  );
}
