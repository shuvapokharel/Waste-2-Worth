
import { useEffect, useRef } from 'react';
import { motion, animate } from 'framer-motion';

// 1. Card Component
// A reusable card with animation and optional hover effect.
export const Card = ({
  children,
  hover,
  className = '',
  ...props
}) => (
  <motion.div
    layout
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, scale: 0.96 }}
    whileHover={hover ? { y: -3 } : undefined}
    className={'card ' + className}
    {...props}
  >
    {children}
  </motion.div>
);


// 2. Pill Component
// Displays small labels or badges.
export const Pill = ({
  c = '',
  children
}) => (
  <span className={'pill ' + c}>
    {children}
  </span>
);


// 3. Empty Component
// Displays a message inside a card when there is no data.
export const Empty = ({ text }) => (
  <Card>
    <span className="mut">
      {text}
    </span>
  </Card>
);


// 4. CountUp Component
// Animates a number from its previous value to the new value.
export function CountUp({
  to,
  prefix = ''
}) {
  const numberRef = useRef(null);

  useEffect(() => {
    const currentValue =
      Number(numberRef.current.dataset.v) || 0;

    // Animate the number using Framer Motion.
    const animation = animate(
      currentValue,
      to,
      {
        duration: 0.8,

        onUpdate: (value) => {
          // Display the rounded number with commas.
          numberRef.current.textContent =
            prefix + Math.round(value).toLocaleString();

          // Store the current animated value.
          numberRef.current.dataset.v = value;
        }
      }
    );

    // Stop the animation when the component updates
    // or is removed from the page.
    return () => animation.stop();

  }, [to, prefix]);

  return (
    <span ref={numberRef}>
      {prefix}0
    </span>
  );
}


// 5. Stat Component
// Displays a statistic with an optional icon and click action.
export const Stat = ({
  icon: Icon,
  label,
  value,
  prefix,
  onClick
}) => (
  <Card
    hover
    className="stat"
    onClick={onClick}
  >
    {/* Display the icon if one is provided */}
    {Icon && (
      <Icon
        className="sico"
        size={20}
      />
    )}

    {/* Statistic label */}
    <span className="mut">
      {label}
    </span>

    {/* Display text directly or animate a number */}
    <b>
      {typeof value === 'string'
        ? value
        : <CountUp to={value} prefix={prefix} />
      }
    </b>
  </Card>
);
