
import { Check } from "lucide-react";
import { motion } from "framer-motion";

export default function Steps({
  list,
  cur,
  label = (x) => x
}) {
  return (
    <div className="steps">
      {list.map((x, i) => (
        <div
          key={x}
          className={i <= cur ? "on" : ""}
        >
          <motion.i
            animate={{
              scale: i === cur ? 1.2 : 1
            }}
          >
            {i < cur ||
            (i === cur && i === list.length - 1) ? (
              <Check size={12} />
            ) : (
              i + 1
            )}
          </motion.i>

          {label(x)}
        </div>
      ))}
    </div>
  );
}
