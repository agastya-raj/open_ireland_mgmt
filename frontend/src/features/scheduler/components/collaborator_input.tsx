import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { apiClient } from '../../../api/client'

const MAX_SUGGESTIONS = 10

function normalize(username: string | undefined): string {
  return username?.trim() ?? ''
}

interface Props {
  value: string[]
  onChange: (names: string[]) => void
  current_user?: string
  disabled?: boolean
  label?: string
  placeholder?: string
  on_validating_change?: (v: boolean) => void
}

export default function CollaboratorInput({
  value = [],
  onChange,
  current_user,
  disabled = false,
  label = 'Collaborators',
  placeholder = 'Add collaborator by username',
  on_validating_change,
}: Props) {
  const [input_value, set_input_value] = useState('')
  const [suggestions, set_suggestions] = useState<string[]>([])
  const [is_loading, set_is_loading] = useState(false)
  const [is_focused, set_is_focused] = useState(false)
  const [is_validating, set_is_validating_raw] = useState(false)
  const [error_message, set_error_message] = useState('')
  const [shake_targets, set_shake_targets] = useState<Set<string>>(new Set())

  const container_ref = useRef<HTMLDivElement>(null)
  const debounce_ref = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const abort_ref = useRef<AbortController | null>(null)

  const normalized_current = useMemo(() => normalize(current_user).toLowerCase(), [current_user])
  const normalized_values = useMemo(() => value.map(normalize).filter(Boolean), [value])

  const set_validating = useCallback((state: boolean) => {
    set_is_validating_raw(state)
    on_validating_change?.(state)
  }, [on_validating_change])

  const trigger_shake = useCallback((username: string) => {
    const key = username.toLowerCase()
    set_shake_targets((prev) => new Set(prev).add(key))
    setTimeout(() => {
      set_shake_targets((prev) => {
        const next = new Set(prev)
        next.delete(key)
        return next
      })
    }, 600)
  }, [])

  const add_collaborator = useCallback((username: string, skip_validation = false) => {
    const name = normalize(username)
    if (!name) return

    if (name.toLowerCase() === normalized_current) {
      set_error_message('You are already the owner of this booking.')
      trigger_shake(name)
      set_input_value('')
      set_suggestions([])
      return
    }

    if (normalized_values.some((e) => e.toLowerCase() === name.toLowerCase())) {
      set_error_message('Collaborator already added.')
      trigger_shake(name)
      set_input_value('')
      set_suggestions([])
      return
    }

    const commit = () => {
      onChange([...normalized_values, name])
      set_input_value('')
      set_suggestions([])
      set_error_message('')
    }

    if (skip_validation) { commit(); return }

    abort_ref.current?.abort()
    const controller = new AbortController()
    abort_ref.current = controller
    set_validating(true)

    apiClient.get<Array<{ username: string }>>(`/users/search?q=${encodeURIComponent(name)}&limit=1`)
      .then((data) => {
        const match = data.find((u) => u.username.toLowerCase() === name.toLowerCase())
        if (!match) {
          set_error_message('User not found in testbed system.')
          trigger_shake(name)
          return
        }
        commit()
      })
      .catch((err: Error) => {
        if (err.name !== 'AbortError') {
          set_error_message('Validation failed, please retry.')
        }
      })
      .finally(() => {
        set_validating(false)
        abort_ref.current = null
      })
  }, [normalized_current, normalized_values, onChange, trigger_shake, set_validating])

  const remove_collaborator = useCallback((username: string) => {
    const name = normalize(username).toLowerCase()
    onChange(normalized_values.filter((e) => e.toLowerCase() !== name))
  }, [normalized_values, onChange])

  // Search suggestions
  useEffect(() => {
    if (!is_focused || disabled) { set_suggestions([]); return }
    const query = input_value.trim()
    if (!query) { set_suggestions([]); set_error_message(''); return }

    if (debounce_ref.current) clearTimeout(debounce_ref.current)
    debounce_ref.current = setTimeout(() => {
      abort_ref.current?.abort()
      const controller = new AbortController()
      abort_ref.current = controller
      set_is_loading(true)

      apiClient.get<Array<{ username: string }>>(`/users/search?q=${encodeURIComponent(query)}&limit=${MAX_SUGGESTIONS}`)
        .then((data) => {
          const filtered = data
            .map((u) => normalize(u.username))
            .filter(Boolean)
            .filter((u) => {
              if (u.toLowerCase() === normalized_current) return false
              return !normalized_values.some((e) => e.toLowerCase() === u.toLowerCase())
            })
          set_suggestions(filtered)
          set_error_message('')
        })
        .catch((err: Error) => {
          if (err.name !== 'AbortError') set_suggestions([])
        })
        .finally(() => {
          set_is_loading(false)
          abort_ref.current = null
        })
    }, 300)

    return () => { if (debounce_ref.current) clearTimeout(debounce_ref.current) }
  }, [input_value, is_focused, normalized_current, normalized_values, disabled])

  // Click outside
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (container_ref.current && !container_ref.current.contains(e.target as Node)) {
        set_is_focused(false)
        set_suggestions([])
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handle_key_down = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === 'Tab' || e.key === ',') {
      e.preventDefault()
      add_collaborator(input_value)
    } else if (e.key === 'Backspace' && !input_value && normalized_values.length > 0) {
      remove_collaborator(normalized_values[normalized_values.length - 1]!)
    }
  }

  return (
    <div className="flex flex-col gap-2" ref={container_ref}>
      <label className="text-xs font-medium text-gray-700 dark:text-gray-300">{label}</label>
      <div
        className={`flex flex-wrap items-center gap-2 rounded-md border bg-white dark:bg-gray-700 px-3 py-2 transition-colors ${
          disabled ? 'opacity-60 cursor-not-allowed border-gray-200 dark:border-gray-700'
            : 'border-gray-200 dark:border-gray-600 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-200 dark:focus-within:ring-blue-500/40'
        } ${error_message ? 'border-red-400 dark:border-red-500' : ''}`}
        onClick={() => { if (!disabled) set_is_focused(true) }}
      >
        {normalized_values.map((username) => (
          <span
            key={username}
            className={`flex items-center gap-1 rounded-full bg-gray-200 dark:bg-gray-600 text-gray-800 dark:text-gray-100 font-semibold px-2 py-1 text-xs transition-transform ${
              shake_targets.has(username.toLowerCase()) ? 'animate-shake' : ''
            }`}
          >
            @{username}
            {!disabled && (
              <button
                type="button"
                className="focus:outline-none"
                onClick={(e) => { e.stopPropagation(); remove_collaborator(username) }}
                aria-label={`Remove collaborator ${username}`}
              >
                &times;
              </button>
            )}
          </span>
        ))}

        {!disabled && (
          <input
            type="text"
            value={input_value}
            onChange={(e) => { set_input_value(e.target.value); set_error_message('') }}
            onFocus={() => set_is_focused(true)}
            onKeyDown={handle_key_down}
            placeholder={normalized_values.length === 0 ? placeholder : 'Add another collaborator'}
            className="flex-1 min-w-[120px] bg-transparent text-sm text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none disabled:opacity-60"
            disabled={is_validating || disabled}
            aria-invalid={Boolean(error_message)}
          />
        )}

        {is_validating && !disabled && (
          <span className="text-xs text-gray-500 dark:text-gray-300">Validating&hellip;</span>
        )}
      </div>

      {!disabled && is_focused && (suggestions.length > 0 || is_loading) && (
        <div className="relative">
          <div className="absolute z-30 mt-1 w-full rounded-md border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 shadow-lg">
            {is_loading && <div className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">Searching&hellip;</div>}
            {!is_loading && suggestions.length === 0 && (
              <div className="px-3 py-2 text-xs text-gray-500 dark:text-gray-400">No matches found</div>
            )}
            {!is_loading && suggestions.map((u) => (
              <button
                key={u}
                type="button"
                className="w-full px-3 py-2 text-left text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                onClick={() => { add_collaborator(u, true); set_is_focused(false) }}
              >
                @{u}
              </button>
            ))}
          </div>
        </div>
      )}

      {!disabled && error_message && (
        <p className="text-xs text-red-600 dark:text-red-400">{error_message}</p>
      )}
    </div>
  )
}
