import { ChevronDown, ChevronUp, Languages, LogOut, Monitor, Moon, SquareTerminal, Sun } from 'lucide-react'
import { languages } from '../../shared/i18n.mjs'
import ChoiceField from '../components/ui/ChoiceField'
import IconButton from '../components/ui/IconButton'
import { useLanguage } from '../i18n'

const themes = [
  { value: 'system', label: '跟随系统', icon: Monitor },
  { value: 'light', label: '浅色模式', icon: Sun },
  { value: 'dark', label: '深色模式', icon: Moon },
]

export default function AppHeader({ auth, appearance }) {
  const { language, chooseLanguage, t } = useLanguage()
  const { panelCollapsed, togglePanel, theme, chooseTheme } = appearance
  return (
    <header className="shrink-0 border-b border-base-300 bg-base-100">
      <div className="mx-auto flex max-w-5xl items-center gap-1 px-3 py-1.5 sm:gap-3 sm:px-6 sm:py-2">
        <div
          id="header-content"
          className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-2 gap-y-1"
        >
          <span className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-lg bg-primary font-mono leading-none text-primary-content"
            >
              <SquareTerminal size={20} />
            </span>
            PocketLAN{' '}
            <span className="hidden text-sm font-normal text-secondary sm:inline">/ {t('PC 会话')}</span>
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-1">
            <ChoiceField
              id="language"
              iconOnly
              label={t('语言')}
              value={language}
              onChange={chooseLanguage}
              options={Object.entries(languages).map(([value, label]) => ({ value, label, icon: Languages }))}
            />
            <ChoiceField
              id="theme-mode"
              label={t('外观主题')}
              iconOnly
              value={theme}
              onChange={chooseTheme}
              options={themes.map((theme) => ({ ...theme, label: t(theme.label) }))}
            />
            {auth.signedIn && (
              <IconButton
                id="logout"
                variant="ghost"
                onClick={auth.logout}
                icon={LogOut}
                label={t('退出登录')}
              />
            )}
          </div>
        </div>
        {auth.signedIn && (
          <IconButton
            id="toggle-thread-panel"
            icon={panelCollapsed ? ChevronDown : ChevronUp}
            label={t(panelCollapsed ? '展开当前会话面板' : '收起当前会话面板')}
            aria-controls="thread-toolbar"
            aria-expanded={!panelCollapsed}
            onClick={togglePanel}
            variant="ghost"
            className="text-secondary"
          />
        )}
      </div>
    </header>
  )
}
