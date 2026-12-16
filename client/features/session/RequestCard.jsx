import {
  Combobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Field,
  Input,
  Label,
} from '@headlessui/react'
import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import Button from '../../components/ui/Button'
import ChoiceField, { OptionContent, optionClasses, popupClasses } from '../../components/ui/ChoiceField'
import { useLanguage } from '../../i18n'
import { itemText } from './itemText'

const choices = { accept: '允许一次', decline: '拒绝', cancel: '取消', submit: '提交回复' }

function Question({ question, missing, onAnswered }) {
  const { t } = useLanguage()
  const controlId = useId()
  const [value, setValue] = useState('')
  const { id, options, isOther, isSecret } = question
  const type = isSecret ? 'password' : 'text'
  const fieldClass = 'input input-bordered w-full text-base font-normal'
  function update(next) {
    setValue(next ?? '')
    if (next) onAnswered()
  }
  return (
    <Field className="mt-3 grid gap-1 text-sm font-medium">
      <Label htmlFor={controlId}>{question.question}</Label>
      {options?.length && !isOther ? (
        <ChoiceField
          id={controlId}
          name={id}
          label={question.question}
          value={value}
          onChange={update}
          required
          options={options.map((o) => ({ ...o, value: o.label }))}
        />
      ) : options?.length ? (
        <Combobox value={value} onChange={update} immediate>
          <div className="relative">
            <ComboboxInput
              id={controlId}
              name={id}
              required
              type={type}
              className={`${fieldClass} pr-12`}
              displayValue={(text) => text || ''}
              onChange={(e) => update(e.target.value)}
            />
            <ComboboxButton
              aria-label={t('查看建议')}
              className="absolute inset-y-0 right-0 grid w-11 place-items-center"
            >
              <ChevronDown size={16} aria-hidden="true" />
            </ComboboxButton>
          </div>
          <ComboboxOptions
            modal={false}
            anchor="bottom start"
            className={`${popupClasses} w-[var(--input-width)] empty:hidden`}
          >
            {options
              .filter((o) => o.label.toLowerCase().includes(value.toLowerCase()))
              .map((o) => (
                <ComboboxOption key={o.label} value={o.label} className={optionClasses}>
                  {({ selected }) => <OptionContent option={o} selected={selected} />}
                </ComboboxOption>
              ))}
          </ComboboxOptions>
        </Combobox>
      ) : (
        <Input id={controlId} type={type} className={fieldClass} required name={id} />
      )}
      {missing && (
        <p className="text-sm text-error-content" role="alert">
          {t('请选择一个选项。')}
        </p>
      )}
    </Field>
  )
}

export default function RequestCard({ request, item, pending, send }) {
  const { t } = useLanguage()
  const [missing, setMissing] = useState(null)
  const questions = request.kind === 'questions'
  const buttons = questions ? ['submit'] : request.choices
  const details = [
    request.reason,
    request.command,
    request.cwd,
    request.grantRoot,
    request.network && JSON.stringify(request.network),
    !request.command && itemText(item),
  ].filter(Boolean)
  function answer(event) {
    event.preventDefault()
    const decision = event.nativeEvent.submitter?.value
    if (pending || !buttons.includes(decision)) return
    const answers = Object.fromEntries(new FormData(event.currentTarget))
    const unanswered = request.questions?.find((q) => !answers[q.id]?.trim())
    if (questions && unanswered) {
      setMissing(unanswered.id)
      event.currentTarget.querySelector(`[data-question="${CSS.escape(unanswered.id)}"] button`)?.focus()
      return
    }
    send({
      type: 'answer',
      key: request.key,
      decision,
      answers,
    })
  }
  return (
    <form
      className="request card my-2 gap-2 border border-warning bg-warning/40 p-4 text-warning-content"
      onSubmit={answer}
    >
      <h3 className="font-semibold">{t(questions ? 'Codex 等待你的回复' : 'Codex 请求确认')}</h3>
      {details.length > 0 && (
        <pre className="whitespace-pre-wrap font-mono text-xs leading-5 [overflow-wrap:anywhere]">
          {details.join('\n')}
        </pre>
      )}
      {questions &&
        request.questions.map((q) => (
          <div key={q.id} data-question={q.id}>
            <Question question={q} missing={missing === q.id} onAnswered={() => setMissing(null)} />
          </div>
        ))}
      {!buttons.length && <p>{t('请在 PC 上处理这项请求。')}</p>}
      <div className="flex flex-wrap gap-2">
        {buttons.map((choice) => (
          <Button
            type="submit"
            key={choice}
            value={choice}
            disabled={pending}
            variant={choice === 'accept' || choice === 'submit' ? 'primary' : 'secondary'}
          >
            {t(choices[choice])}
          </Button>
        ))}
      </div>
    </form>
  )
}
