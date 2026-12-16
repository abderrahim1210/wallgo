import { ArrowLeft, Home } from 'lucide-react'
import React from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import ErrorStateIcon from '../Icons/ErrorIcon'

const errorMessages: Record<number, { title: string; message: string }> = {
    400: {
        title: "errors.badRequestTitle",
        message: "errors.badRequestMessage"
    },
    401: {
        title: "errors.unauthorizedTitle",
        message: "errors.unauthorizedMessage"
    },
    403: {
        title: "errors.forbiddenTitle",
        message: "errors.forbiddenMessage"
    },
    404: {
        title: "errors.notFoundTitle",
        message: "errors.notFoundMessage"
    },
    405: {
        title: "errors.methodNotAllowedTitle",
        message: "errors.methodNotAllowedMessage"
    },
    422: {
        title: "errors.unprocessableTitle",
        message: "errors.unprocessableMessage"
    },
    500: {
        title: "errors.serverErrorTitle",
        message: "errors.serverErrorMessage"
    },
    502: {
        title: "errors.badGatewayTitle",
        message: "errors.badGatewayMessage"
    },
    503: {
        title: "errors.unavailableTitle",
        message: "errors.unavailableMessage"
    }
};

interface ErrorPageProps {
    error?: unknown;
}

const getErrorStatus = (error: unknown): number | undefined => {
    if (!error || typeof error !== 'object') return undefined;

    if ('response' in error) {
        const response = error.response;
        if (response && typeof response === 'object' && 'status' in response && typeof response.status === 'number') {
            return response.status;
        }
    }

    if ('status' in error && typeof error.status === 'number') {
        return error.status;
    }

    return undefined;
};

export const ErrorPage: React.FC<ErrorPageProps> = ({ error }) => {
    const { t } = useTranslation();
    const { code } = useParams<{ code?: string }>();

    const errorCode = code ? parseInt(code, 10) : getErrorStatus(error) ?? (error ? 500 : 404);

    const errorInfo = errorMessages[errorCode] || {
        title: 'errors.unexpectedTitle',
        message: 'errors.unexpectedMessage'
    };

    return (
        <main className="relative isolate flex min-h-[70vh] w-full items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-white to-violet-50/70 px-4 py-12 text-slate-900 transition-colors dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950/60 dark:text-slate-100 sm:px-6">
            <div aria-hidden="true" className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-[var(--special-purple)]/15 blur-3xl dark:bg-[var(--special-purple)]/20" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -right-20 h-80 w-80 rounded-full bg-indigo-400/15 blur-3xl dark:bg-indigo-500/15" />

            <section aria-labelledby="error-title" className="relative w-full max-w-xl rounded-[2rem] border border-white/80 bg-white/70 px-6 py-10 text-center shadow-[0_24px_80px_-32px_rgba(79,70,229,0.28)] backdrop-blur-2xl transition-colors dark:border-white/10 dark:bg-slate-900/65 sm:px-12 sm:py-14">
                <div className="mx-auto flex h-32 w-32 items-center justify-center rounded-full border border-violet-200/70 bg-violet-50/70 shadow-inner dark:border-indigo-300/10 dark:bg-indigo-950/60">
                    <ErrorStateIcon className="h-24 w-24 text-[var(--special-purple)]" />
                </div>

                <div role="status" className="mt-7 inline-flex rounded-full border border-violet-200/80 bg-violet-50/80 px-5 py-2 text-sm font-bold tracking-[0.18em] text-[var(--special-purple)] dark:border-indigo-300/15 dark:bg-indigo-950/70">
                    {errorCode}
                </div>

                <h1 id="error-title" className="mt-5 text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                    {t(errorInfo.title, { defaultValue: 'Unexpected error' })}
                </h1>

                <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-slate-600 dark:text-slate-300 sm:text-base">
                    {t(errorInfo.message, { defaultValue: 'An unexpected error occurred. Please try again later.' })}
                </p>

                <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                    <Link
                        to="/"
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--special-purple)] px-5 py-3 font-semibold text-white shadow-lg shadow-indigo-500/20 transition hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--special-purple)] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
                    >
                        <Home size={18} aria-hidden="true" />
                        <span>{t('errors.backToHome', { defaultValue: 'Back to home' })}</span>
                    </Link>
                    <button
                        type="button"
                        onClick={() => window.history.back()}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/70 px-5 py-3 font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--special-purple)] focus-visible:ring-offset-2 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-indigo-300/30 dark:hover:bg-white/10 dark:focus-visible:ring-offset-slate-900"
                    >
                        <ArrowLeft size={18} aria-hidden="true" />
                        <span>{t('errors.goBack', { defaultValue: 'Go back' })}</span>
                    </button>
                </div>
            </section>
        </main>
    )
}
