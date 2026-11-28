
import Modal from "./Modal";
import Button from "./Button";

export default function ConfirmModal({
  open,
  title,
  text,
  confirmLabel = "Confirm",
  danger,
  onConfirm,
  onClose
}) {
  return (
    <Modal open={open} onClose={onClose}>
      <h3>{title}</h3>

      <p className="mut">
        {text}
      </p>

      <div
        className="row"
        style={{
          marginTop: 14,
          justifyContent: "flex-end"
        }}
      >
        <Button
          variant="ghost"
          onClick={onClose}
        >
          Cancel
        </Button>

        <Button
          variant={danger ? "danger" : "primary"}
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
