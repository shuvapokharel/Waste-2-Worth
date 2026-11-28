
import { motion } from "framer-motion";

export default function Page({
  title,
  action,
  children
}) {
  return (
    <motion.section
      initial={{
        opacity: 0,
        y: 14
      }}
      animate={{
        opacity: 1,
        y: 0
      }}
      transition={{
        duration: 0.28
      }}
    >
      <div className="head">
        <h1>{title}</h1>

        {action}
      </div>

      {children}
    </motion.section>
  );
}
