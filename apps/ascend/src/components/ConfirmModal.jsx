import { TriangleAlert } from "lucide-react";
import Modal from "./ui/Modal";

// Confirmation dialog for destructive actions (bottom sheet on phones).
export default function ConfirmModal({
  open,
  title = "Are you sure?",
  message,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      icon={TriangleAlert}
      tone="danger"
      size="sm"
      title={title}
      description={message}
      footer={
        <>
          <button
            type="button"
            onClick={onCancel}
            className="h-11 px-4 rounded-xl text-sm font-semibold text-ink-2 hover:text-ink hover:bg-ink/[0.06] transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            data-autofocus
            onClick={onConfirm}
            className="h-11 px-5 rounded-xl font-display text-sm font-bold tracking-wide text-white bg-red-500 hover:bg-red-600 toon-btn transition-colors"
          >
            {confirmLabel}
          </button>
        </>
      }
    />
  );
}
