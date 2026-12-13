import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronLeft, ChevronRight, LoaderCircle, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AdminNavigation } from '../components/AdminNavigation';
import { MainLayout } from '../layouts/MainLayout';
import { api } from '../services/api';

type ReportStatusFilter = 'all' | 'pending' | 'resolved' | 'dismissed';
type ReportTypeFilter = 'all' | 'post' | 'reel' | 'user' | 'comment' | 'conversation' | 'message' | 'page' | 'group';
type ReportAction = 'dismiss' | 'resolve' | 'delete_target';

interface AdminReport {
    id: number;
    reason: string | null;
    details: string | null;
    status: string;
    created_at: string;
    reportable_type: string;
    reportable_kind: string;
    reportable_id: number;
    reporter: {
        id: number;
        name: string | null;
        username: string | null;
    } | null;
    target_exists: boolean;
    target: {
        id: number | null;
        title: string | null;
        body: string | null;
    } | null;
}

interface ReportsPage {
    data: AdminReport[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
}

interface ReportsResponse {
    success: boolean;
    reports: ReportsPage;
}

interface AdminReportCardProps {
    report: AdminReport;
    dateFormatter: Intl.DateTimeFormat;
}

const reportTypes: ReportTypeFilter[] = [
    'post',
    'reel',
    'user',
    'comment',
    'conversation',
    'message',
    'page',
    'group',
];

const getReportKind = (report: AdminReport): string => {
    const kind = report.reportable_kind || report.reportable_type;
    return kind.split('\\').pop()?.toLowerCase() ?? 'unknown';
};

const getDateLabel = (value: string, formatter: Intl.DateTimeFormat, fallback: string): string => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? fallback : formatter.format(date);
};

const AdminReportCard = ({ report, dateFormatter }: AdminReportCardProps) => {
    const { t } = useTranslation();
    const queryClient = useQueryClient();
    const kind = getReportKind(report);
    const typeLabel = t(`adminReports.types.${kind}`, { defaultValue: kind });
    const [mutationError, setMutationError] = useState(false);
    const mutation = useMutation({
        mutationFn: async (action: ReportAction) => {
            const response = await api.post(`/admin/reports/${report.id}/handle`, { action });
            if (!response.data.success) {
                throw new Error(response.data.message || 'Failed to update report');
            }
        },
        onMutate: () => setMutationError(false),
        onError: () => setMutationError(true),
        onSuccess: async () => {
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['admin-reports'] }),
                queryClient.invalidateQueries({ queryKey: ['admin-stats'] }),
            ]);
        },
    });

    const handleAction = (action: ReportAction) => {
        if (action === 'delete_target' && !window.confirm(t('adminReports.confirmDelete', {
            type: typeLabel,
            id: report.reportable_id,
        }))) {
            return;
        }
        mutation.mutate(action);
    };

    const renderActionButton = (action: ReportAction) => {
        const label = t(`adminReports.actions.${action}`);
        const isCurrentAction = mutation.isPending && mutation.variables === action;
        const Icon = action === 'resolve' ? Check : action === 'dismiss' ? X : Trash2;
        const classes = action === 'delete_target'
            ? 'border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40'
            : action === 'resolve'
                ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-900 dark:text-emerald-300 dark:hover:bg-emerald-950/40'
                : 'border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800';

        return (
            <button
                key={action}
                type="button"
                onClick={() => handleAction(action)}
                disabled={mutation.isPending || (action === 'delete_target' && !report.target_exists)}
                className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${classes}`}
            >
                {isCurrentAction
                    ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                    : <Icon className="h-4 w-4" aria-hidden="true" />}
                <span>{isCurrentAction ? t('adminReports.processing') : label}</span>
            </button>
        );
    };

    const statusClassName = report.status === 'resolved'
        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
        : report.status === 'dismissed'
            ? 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300';
    const reasonKey = report.reason?.toLowerCase() === 'false_info' ? 'falseInfo' : report.reason?.toLowerCase();
    const reason = reasonKey
        ? t(`report.reasons.${reasonKey}`, { defaultValue: report.reason ?? '' })
        : t('adminReports.noReason');

    return (
        <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-gray-800 dark:bg-gray-900">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-semibold text-violet-800 dark:bg-violet-950/50 dark:text-violet-300">
                        {typeLabel} #{report.reportable_id}
                    </span>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusClassName}`}>
                        {t(`adminReports.status.${report.status}`, { defaultValue: report.status })}
                    </span>
                </div>
                <time dateTime={report.created_at} className="text-sm text-gray-500 dark:text-gray-400">
                    {getDateLabel(report.created_at, dateFormatter, t('adminReports.unknownDate'))}
                </time>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        {t('adminReports.reporter')}
                    </p>
                    {report.reporter ? (
                        <div className="mt-1 text-sm text-gray-900 dark:text-gray-100">
                            <span className="font-medium">{report.reporter.name || t('adminReports.unknownReporter')}</span>
                            {report.reporter.username && (
                                <span className="ml-2 text-gray-500 dark:text-gray-400">@{report.reporter.username}</span>
                            )}
                            <span className="ml-2 text-gray-500 dark:text-gray-400">#{report.reporter.id}</span>
                        </div>
                    ) : (
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('adminReports.unknownReporter')}</p>
                    )}
                </div>

                <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                        {t('adminReports.targetPreview')}
                    </p>
                    {!report.target_exists ? (
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('adminReports.deletedTarget')}</p>
                    ) : report.target?.title || report.target?.body ? (
                        <div className="mt-1">
                            {report.target.title && (
                                <p className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">
                                    {report.target.title}
                                </p>
                            )}
                            {report.target.body && (
                                <p className="mt-1 line-clamp-3 whitespace-pre-wrap break-words text-sm text-gray-600 dark:text-gray-400">
                                    {report.target.body}
                                </p>
                            )}
                        </div>
                    ) : (
                        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{t('adminReports.noPreview')}</p>
                    )}
                </div>
            </div>

            <div className="mt-4 border-t border-gray-100 pt-4 dark:border-gray-800">
                <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                    {t('adminReports.reason')}: {reason}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-gray-600 dark:text-gray-400">
                    {report.details || t('adminReports.noDetails')}
                </p>
            </div>

            {mutationError && (
                <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
                    {t('adminReports.actionError')}
                </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
                {renderActionButton('dismiss')}
                {renderActionButton('resolve')}
                {renderActionButton('delete_target')}
            </div>
        </article>
    );
};

const ReportSkeleton = () => (
    <div aria-hidden="true" className="animate-pulse rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
        <div className="flex justify-between gap-4">
            <div className="h-6 w-40 rounded-full bg-gray-200 dark:bg-gray-700" />
            <div className="h-4 w-28 rounded bg-gray-200 dark:bg-gray-700" />
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="h-12 rounded bg-gray-100 dark:bg-gray-800" />
            <div className="h-12 rounded bg-gray-100 dark:bg-gray-800" />
        </div>
        <div className="mt-5 h-12 rounded bg-gray-100 dark:bg-gray-800" />
        <div className="mt-4 flex gap-2">
            <div className="h-9 w-24 rounded-lg bg-gray-100 dark:bg-gray-800" />
            <div className="h-9 w-24 rounded-lg bg-gray-100 dark:bg-gray-800" />
            <div className="h-9 w-32 rounded-lg bg-gray-100 dark:bg-gray-800" />
        </div>
    </div>
);

export const AdminReportsPage = () => {
    const { t, i18n } = useTranslation();
    const [status, setStatus] = useState<ReportStatusFilter>('all');
    const [type, setType] = useState<ReportTypeFilter>('all');
    const [page, setPage] = useState(1);
    const dateFormatter = new Intl.DateTimeFormat(i18n.resolvedLanguage || i18n.language, {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
    const { data, isLoading, isError, refetch } = useQuery({
        queryKey: ['admin-reports', status, type, page],
        queryFn: async (): Promise<ReportsPage> => {
            const response = await api.get<ReportsResponse>('/admin/reports', {
                params: { status, type, page, per_page: 10 },
            });
            if (!response.data.success) {
                throw new Error('Failed to load reports');
            }
            return response.data.reports;
        },
    });

    const changeStatus = (value: ReportStatusFilter) => {
        setStatus(value);
        setPage(1);
    };

    const changeType = (value: ReportTypeFilter) => {
        setType(value);
        setPage(1);
    };

    return (
        <MainLayout>
            <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
                <AdminNavigation />
                <div className="mb-6">
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                        {t('adminReports.title')}
                    </h1>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                        {t('adminReports.description')}
                    </p>
                </div>

                <div className="mb-5 grid gap-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900 sm:grid-cols-2">
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        {t('adminReports.statusFilter')}
                        <select
                            value={status}
                            onChange={(event) => changeStatus(event.currentTarget.value as ReportStatusFilter)}
                            className="mt-2 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-violet-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                        >
                            {(['all', 'pending', 'resolved', 'dismissed'] as const).map((value) => (
                                <option key={value} value={value}>{t(`adminReports.status.${value}`)}</option>
                            ))}
                        </select>
                    </label>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        {t('adminReports.typeFilter')}
                        <select
                            value={type}
                            onChange={(event) => changeType(event.currentTarget.value as ReportTypeFilter)}
                            className="mt-2 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-violet-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                        >
                            {(['all', ...reportTypes] as const).map((value) => (
                                <option key={value} value={value}>
                                    {value === 'all' ? t('adminReports.allTypes') : t(`adminReports.types.${value}`)}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                {isLoading ? (
                    <div role="status" aria-label={t('adminReports.loading')} className="space-y-4">
                        {Array.from({ length: 3 }, (_, index) => <ReportSkeleton key={index} />)}
                    </div>
                ) : isError ? (
                    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
                        <p>{t('adminReports.loadError')}</p>
                        <button type="button" onClick={() => void refetch()} className="mt-3 font-semibold underline">
                            {t('errors.retry')}
                        </button>
                    </div>
                ) : data?.data.length ? (
                    <>
                        <div className="mb-4 space-y-4">
                            {data.data.map((report) => (
                                <AdminReportCard key={report.id} report={report} dateFormatter={dateFormatter} />
                            ))}
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-4 dark:border-gray-800">
                            <p className="text-sm text-gray-500 dark:text-gray-400">
                                {t('adminReports.pagination', {
                                    current: data.current_page,
                                    last: data.last_page,
                                    total: data.total,
                                })}
                            </p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    aria-label={t('adminReports.previous')}
                                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                                    disabled={data.current_page <= 1}
                                    className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300"
                                >
                                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                                    {t('adminReports.previous')}
                                </button>
                                <button
                                    type="button"
                                    aria-label={t('adminReports.next')}
                                    onClick={() => setPage((current) => Math.min(data.last_page, current + 1))}
                                    disabled={data.current_page >= data.last_page}
                                    className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300"
                                >
                                    {t('adminReports.next')}
                                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center dark:border-gray-700 dark:bg-gray-900">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{t('adminReports.emptyTitle')}</h2>
                        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t('adminReports.emptyDescription')}</p>
                    </div>
                )}
            </div>
        </MainLayout>
    );
};
