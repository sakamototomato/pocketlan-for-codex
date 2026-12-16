import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react'
import { Check, ChevronDown } from 'lucide-react'
import { useLanguage } from '../../i18n'

export const popupClasses =
  'choice-popup z-50 overflow-y-auto overscroll-contain rounded-xl border border-base-300 bg-base-100 p-1 text-base-content shadow-lg [--anchor-gap:4px] [--anchor-padding:8px]'
export const optionClasses =
  'flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-normal leading-5 data-[focus]:bg-base-200 data-[selected]:bg-success/50'

export function OptionContent({ option, selected }) {
  return (
    <>
      {option.icon && <option.icon aria-hidden="true" size={17} className="mt-0.5 shrink-0 text-secondary" />}
      <span className="min-w-0 flex-1 whitespace-normal [overflow-wrap:anywhere]">
        <span className="block">{option.label}</span>
        {option.description && (
          <span className="mt-0.5 block text-xs leading-4 text-secondary">{option.description}</span>
        )}
      </span>
      {selected && <Check aria-hidden="true" size={16} className="mt-0.5 shrink-0 text-primary" />}
    </>
  )
}

export default function ChoiceField({
  id,
  label,
  name,
  options,
  value,
  onChange,
  iconOnly = false,
  placeholder = '请选择',
  required = false,
}) {
  const { t } = useLanguage()
  const selected = options.find((option) => option.value === value)
  const Icon = selected?.icon
  const title = iconOnly && selected ? `${label} · ${selected.label}` : label
  return (
    <Listbox name={name} value={value} onChange={onChange} disabled={!options.length}>
      <ListboxButton
        id={id}
        data-value={value}
        aria-label={title}
        aria-haspopup="listbox"
        title={iconOnly ? title : undefined}
        className={
          iconOnly
            ? 'btn btn-ghost size-11 min-h-11 p-0 text-secondary'
            : 'flex min-h-11 w-full min-w-0 flex-1 items-center justify-between gap-2 rounded-btn border border-base-300 bg-base-100 px-3 text-left text-sm font-medium disabled:opacity-60'
        }
      >
        {iconOnly && Icon ? (
          <Icon size={19} aria-hidden="true" />
        ) : (
          <>
            <span className="min-w-0 truncate">{selected?.label || t(placeholder)}</span>
            <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-secondary" />
          </>
        )}
      </ListboxButton>
      <ListboxOptions
        anchor={iconOnly ? 'bottom end' : 'bottom start'}
        modal={false}
        aria-required={required}
        className={`${popupClasses} ${iconOnly ? 'w-40' : 'w-[var(--button-width)]'}`}
      >
        {options.map((option) => (
          <ListboxOption
            key={option.value}
            value={option.value}
            data-value={option.value}
            className={optionClasses}
          >
            {({ selected }) => <OptionContent option={option} selected={selected} />}
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  )
}
