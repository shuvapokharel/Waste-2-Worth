
import { motion } from 'framer-motion';

export default function Button({
  variant = 'primary',
  icon: Icon,
  children,
  ...props
}) {
  return (
    <motion.button
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.96 }}
      className={`btn ${variant}`}
      {...props}
    >      
      {Icon && <Icon size={16} />}

      {children}
    </motion.button>
  );
}
