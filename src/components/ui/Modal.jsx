
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

/*
  Rendered into document.body so a modal can be opened
  from inside a card or from another modal
  (for example a business profile opened from a product)
  without being clipped or shifted.
*/

export default function Modal({
  open,
  onClose,
  children
}) {
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="card modal"
            role="dialog"
            aria-modal="true"
            initial={{ scale: 0.92, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{
              type: "spring",
              damping: 22,
              stiffness: 300
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="x"
              aria-label="Close"
              onClick={onClose}
            >
              <X size={18} />
            </button>

            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
