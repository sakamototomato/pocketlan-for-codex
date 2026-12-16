import { useEffect, useId, useRef } from 'react'

export default function Modal({ id, title, dialogRef, onClose, children }) {
  const localRef = useRef(null)
  const ref = dialogRef ?? localRef
  const titleId = useId()
  useEffect(() => {
    ref.current.showModal()
  }, [ref])

  return (
    <dialog id={id} ref={ref} onClose={onClose} className="modal bg-neutral/40" aria-labelledby={titleId}>
      <div className="modal-box space-y-4">
        <h2 id={titleId} className="text-xl font-semibold tracking-tight">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  )
}
