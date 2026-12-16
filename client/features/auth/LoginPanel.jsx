import { Input } from '@headlessui/react'
import { ArrowRight } from 'lucide-react'
import Button from '../../components/ui/Button'
import { useLanguage } from '../../i18n'

export default function LoginPanel({ signedIn, ready, busy, onLogin }) {
  const { t } = useLanguage()
  return (
    <section
      id="gate"
      hidden={signedIn}
      aria-labelledby="login-title"
      className="card mx-auto mt-[clamp(2rem,11vh,8rem)] w-full max-w-md border border-base-300 bg-base-100 shadow-sm"
    >
      <div className="card-body gap-0 p-6 sm:p-9">
        <h1 id="login-title" className="text-3xl font-semibold tracking-tight">
          {t('连接到你的 PC')}
        </h1>
        <p className="mt-3 text-sm leading-6 text-secondary">{t('输入本次在 PC 启动窗口设置的密码。')}</p>
        <form id="login" className="mt-7 grid gap-2" onSubmit={onLogin}>
          <label htmlFor="password" className="text-sm font-semibold">
            {t('访问密码')}
          </label>
          <Input
            className="input input-bordered w-full"
            type="password"
            autoComplete="off"
            id="password"
            name="password"
            required
          />
          <Button
            type="submit"
            variant="primary"
            className="mt-3 w-full justify-between"
            disabled={!ready || busy}
          >
            {t('进入会话')} <ArrowRight aria-hidden="true" size={18} />
          </Button>
        </form>
      </div>
    </section>
  )
}
