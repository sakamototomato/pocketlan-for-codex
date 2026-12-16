import LoginPanel from '../features/auth/LoginPanel'
import { useAuth } from '../features/auth/useAuth'
import Workspace from '../features/session/Workspace'
import { useLanguage } from '../i18n'
import AppHeader from './AppHeader'
import { useAppearance } from './useAppearance'

export default function App() {
  const { t } = useLanguage()
  const auth = useAuth()
  const appearance = useAppearance()
  return (
    <div className="flex h-dvh min-h-80 flex-col">
      <AppHeader auth={auth} appearance={appearance} />
      <main className="safe-bottom mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col px-3 pt-3 sm:px-6 sm:pt-5">
        <LoginPanel signedIn={auth.signedIn} ready={auth.ready} busy={auth.busy} onLogin={auth.login} />
        {auth.signedIn ? (
          <Workspace
            notice={auth.setNotice}
            onExpired={auth.signedOut}
            panelCollapsed={appearance.panelCollapsed}
          />
        ) : (
          <section id="workspace" hidden />
        )}
        <p
          id="notice"
          role="alert"
          className={`mt-2 shrink-0 rounded-lg bg-error px-4 py-2 text-sm text-error-content empty:hidden ${auth.signedIn ? '' : 'mx-auto w-full max-w-md'}`}
        >
          {t(auth.notice)}
        </p>
      </main>
    </div>
  )
}
