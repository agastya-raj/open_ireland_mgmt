import { useCallback, useEffect, useRef } from 'react'

interface Props {
  title: string
  message: string
  confirm_label?: string
  cancel_label?: string
  variant?: 'danger' | 'default'
  on_confirm: () => void
  on_cancel: () => void
}

export default function ConfirmModal({
  title,
  message,
  confirm_label = 'Confirm',
  cancel_label = 'Cancel',
  variant = 'default',
  on_confirm,
  on_cancel,
}: Props) {
  const confirm_ref = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    confirm_ref.current?.focus()
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') on_cancel()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [on_cancel])

  const handle_backdrop = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) on_cancel()
    },
    [on_cancel]
  )

  const is_danger = variant === 'danger'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={handle_backdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
    >
      <div className="w-full max-w-sm rounded-lg border border-slate-700 bg-slate-800 shadow-xl">
        <div className="p-5">
          <h3 id="confirm-title" className="text-base font-semibold text-white mb-2">
            {title}
          </h3>
          <p id="confirm-message" className="text-sm text-slate-400">
            {message}
          </p>
        </div>
        <div className="flex justify-end gap-2 px-5 pb-5">
          <button
            type="button"
            onClick={on_cancel}
            className="rounded-lg px-4 py-2 text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
          >
            {cancel_label}
          </button>
          <button
            ref={confirm_ref}
            type="button"
            onClick={on_confirm}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors ${
              is_danger
                ? 'bg-red-600 hover:bg-red-500'
                : 'hover:brightness-110'
            }`}
            style={!is_danger ? { backgroundColor: 'var(--accent)' } : undefined}
          >
            {confirm_label}
          </button>
        </div>
      </div>
    </div>
  )
}
