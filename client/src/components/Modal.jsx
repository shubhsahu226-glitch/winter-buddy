import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, subtitle, maxWidth = 560, children }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-panel modal-box"
        style={{ maxWidth }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row-between" style={{ marginBottom: 16 }}>
          <div>
            <h3>{title}</h3>
            {subtitle && <p className="subtle" style={{ marginTop: 4 }}>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="btn btn-glass btn-sm"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
