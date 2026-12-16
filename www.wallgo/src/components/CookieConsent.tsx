import { Cookie } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'

const COOKIE_CONSENT_STORAGE_KEY = 'wallgo_cookie_consent'

type ConsentStatus = 'accepted' | 'essential_only'

interface CookieConsentPreference {
    status: ConsentStatus
    timestamp: string
}

const isCookieConsentPreference = (value: unknown): value is CookieConsentPreference => {
    if (typeof value !== 'object' || value === null || !('status' in value) || !('timestamp' in value)) {
        return false
    }

    return (
        (value.status === 'accepted' || value.status === 'essential_only') &&
        typeof value.timestamp === 'string' &&
        !Number.isNaN(Date.parse(value.timestamp))
    )
}

export function CookieConsent() {
    const { t } = useTranslation()
    const [consentState, setConsentState] = useState(() => {
        let preference: unknown
        let storageError = false

        try {
            const storedPreference = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY)
            if (storedPreference) {
                try {
                    preference = JSON.parse(storedPreference) as unknown
                } catch {
                    preference = undefined
                }
            }
        } catch {
            storageError = true
        }

        return {
            isVisible: !isCookieConsentPreference(preference),
            storageError,
        }
    })

    const savePreference = (status: ConsentStatus) => {
        const preference: CookieConsentPreference = {
            status,
            timestamp: new Date().toISOString(),
        }

        try {
            window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(preference))
        } catch {
            setConsentState((current) => ({ ...current, storageError: true }))
            return
        }

        setConsentState({ isVisible: false, storageError: false })
    }

    if (!consentState.isVisible) {
        return null
    }

    return (
        <aside className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[min(100%-3rem,34rem)]">
            <section
                aria-labelledby="cookie-consent-title"
                className="pointer-events-auto rounded-t-2xl border border-slate-200/80 bg-white/95 p-5 shadow-[0_-8px_40px_-16px_rgba(30,41,59,0.25)] backdrop-blur-xl transition-colors dark:border-white/10 dark:bg-slate-900/95 dark:shadow-[0_-8px_40px_-16px_rgba(0,0,0,0.65)] sm:rounded-2xl sm:border-white/70 sm:bg-white/85 sm:p-6 sm:shadow-[0_20px_60px_-24px_rgba(30,41,59,0.35)] sm:dark:border-white/10 sm:dark:bg-slate-900/80"
            >
                <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-[var(--special-purple)] dark:bg-indigo-400/10">
                        <Cookie size={20} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <h2 id="cookie-consent-title" className="text-base font-semibold text-slate-900 dark:text-white">
                            {t('cookies.title')}
                        </h2>
                        <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
                            {t('cookies.description')}
                        </p>
                        <Link
                            to="/wallgo/privacy"
                            className="mt-2 inline-flex text-sm font-medium text-[var(--special-purple)] underline-offset-4 transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--special-purple)] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                        >
                            {t('cookies.learnMore')}
                        </Link>
                    </div>
                </div>

                {consentState.storageError && (
                    <p role="alert" className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-400/10 dark:text-amber-200">
                        {t('cookies.storageError')}
                    </p>
                )}

                <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={() => savePreference('accepted')}
                        className="rounded-xl bg-[var(--special-purple)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--special-purple)] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                    >
                        {t('cookies.acceptAll')}
                    </button>
                    <button
                        type="button"
                        onClick={() => savePreference('essential_only')}
                        className="rounded-xl border border-slate-200 bg-white/70 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--special-purple)] focus-visible:ring-offset-2 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-indigo-300/30 dark:hover:bg-white/10 dark:focus-visible:ring-offset-slate-900"
                    >
                        {t('cookies.essentialOnly')}
                    </button>
                </div>
            </section>
        </aside>
    )
}
