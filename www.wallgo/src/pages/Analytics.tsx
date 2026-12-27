import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { Eye, FileText, Heart, MessageCircle } from 'lucide-react';
import { api } from '../services/api';
import { MainLayout } from '../layouts/MainLayout';
import { Helmet } from 'react-helmet-async';
import { t } from 'i18next';
import { FaChartLine } from 'react-icons/fa';
import i18n from '../config/i18n';
import moment from 'moment';
import { useParams } from 'react-router-dom';

const VIOLET = '#7571ff';
const RED = '#ff3b47';
const TEAL = '#10b981';
const COLORS = [VIOLET, TEAL, '#f59e0b'];

const STATS = [
    { key: 'views', label: t('common.profileViews'), icon: Eye, tone: 'text-indigo-500 bg-indigo-50 dark:bg-indigo-950/50' },
    { key: 'posts', label: t('common.posts'), icon: FileText, tone: 'text-emerald-500 bg-emerald-50 dark:bg-emerald-950/50' },
    { key: 'likes', label: t('common.likes'), icon: Heart, tone: 'text-red-500 bg-red-50 dark:bg-red-950/50' },
    { key: 'comments', label: t('common.comments'), icon: MessageCircle, tone: 'text-amber-500 bg-amber-50 dark:bg-amber-950/50' },
] as const;

const card = 'rounded-2xl bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 shadow-sm';
const page = 'min-h-screen bg-[#f6f7fd] dark:bg-gray-950 pb-24 md:pb-8';
const wrap = 'max-w-5xl mx-auto p-4 md:py-6 space-y-4';

const tooltip = {
    contentStyle: { background: '#111827', border: 'none', borderRadius: 12, fontSize: 12 },
    labelStyle: { color: '#fff' },
    itemStyle: { color: '#e5e7eb' },
    cursor: { fill: '#7571ff14' },
};
const axis = { tick: { fontSize: 11, fill: '#9ca3af' }, axisLine: false, tickLine: false };

const formatMonth = (value: string) => {
    const lang = i18n.language.startsWith('ar') ? 'ar-ma' : i18n.language.slice(0, 2);
    return moment(value, 'YYYY-MM').locale(lang).format('MMM YYYY');
};

const formatNumber = (value: number) =>
    new Intl.NumberFormat(i18n.language.startsWith('ar') ? 'ar-EG' : i18n.language).format(value);

const Card = ({ title, children }: { title: string; children: ReactElement }) => (
    <section className={`${card} p-5`}>
        <h2 className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-4">{title}</h2>
        <div className="h-64" dir="ltr">
            <ResponsiveContainer>{children}</ResponsiveContainer>
        </div>
    </section>
);

const Bone = ({ className }: { className: string }) => (
    <div className={`animate-pulse motion-reduce:animate-none bg-indigo-100/70 dark:bg-gray-700/60 ${className}`} />
);

const ChartBone = () => (
    <div className={`${card} p-5`}>
        <Bone className="h-4 w-32 rounded-full mb-4" />
        <Bone className="h-64 w-full rounded-xl" />
    </div>
);

export const AnalyticsSkeleton = () => (
    <div role="status" aria-label="Loading" className={page}>
        <div className={wrap}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {STATS.map(({ key }) => (
                    <div key={key} className={`${card} p-4 space-y-3`}>
                        <Bone className="w-9 h-9 rounded-xl" />
                        <Bone className="h-7 w-16 rounded-lg" />
                        <Bone className="h-3 w-24 rounded-full" />
                    </div>
                ))}
            </div>
            <ChartBone />
            <div className="grid md:grid-cols-2 gap-4">
                <ChartBone />
                <ChartBone />
            </div>
        </div>
    </div>
);

export default function Analytics() {
    const { id } = useParams();

    const { data, isPending, isError, refetch } = useQuery({
        queryKey: ['analytics', id ?? 'profile'],
        queryFn: async () =>
            (await api.get(id ? `/analytics/pages/${id}` : '/analytics/profile')).data,
    });

    return (
        <MainLayout>
            <Helmet>
                <title>{t('common.analytics')}</title>
            </Helmet>
            {
                isPending ? (
                    <AnalyticsSkeleton />
                ) : isError ? (
                    <div className={page}>
                        <div className={`${card} max-w-md mx-auto mt-10 p-6 text-center space-y-3 dark:text-white`}>
                            <p className="text-sm">{t('common.loadAnalytic')}</p>
                            <button onClick={() => refetch()} className="rounded-xl bg-[var('--special-purple')] text-white text-sm font-bold px-5 py-2 cursor-pointer">
                                {t('common.tryAgain')}
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className={page}>
                            <div className={wrap}>
                                <div className='flex justify-start flex-col'>
                                    <h1 className='font-bold text-3xl flex items-center gap-2'><FaChartLine className='w-8 h-8 text-[var(--special-purple)]' /> {t('common.analytics')}</h1>
                                    <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                                        {t(id ? 'pageSettings.analyticsText' : 'common.analyticsText')}
                                    </p>
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    {STATS.map(({ key, label, icon: Icon, tone }) => (
                                        <div key={key} className={`${card} p-4`}>
                                            <span className={`inline-flex p-2 rounded-xl ${tone}`}>
                                                <Icon className="w-5 h-5" />
                                            </span>
                                            <p className="mt-3 text-3xl font-black text-gray-900 dark:text-white">{data.totals[key]}</p>
                                            <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
                                        </div>
                                    ))}
                                </div>

                                <Card title={t('common.activity6months')}>
                                    <AreaChart data={data.monthly}>
                                        <CartesianGrid vertical={false} stroke="#9ca3af33" />
                                        <XAxis dataKey="month" {...axis} tickFormatter={formatMonth} {...axis} />
                                        <YAxis allowDecimals={false} width={30} {...axis} />
                                        <Tooltip {...tooltip} labelFormatter={(v) => formatMonth(String(v))} />
                                        <Legend iconType="circle" />
                                        <Area type="monotone" dataKey="posts" name={t('common.posts')} stroke={VIOLET} strokeWidth={2.5} fill={VIOLET} fillOpacity={0.15} />
                                        <Area type="monotone" dataKey="likes" name={t('common.likes')} stroke={RED} strokeWidth={2.5} fill={RED} fillOpacity={0.08} />
                                        <Area type="monotone" dataKey="comments" name={t('common.comments')} stroke={TEAL} strokeWidth={2.5} fill={TEAL} fillOpacity={0.08} />
                                    </AreaChart>
                                </Card>

                                <div className="grid md:grid-cols-2 gap-4">
                                    <Card title={t('common.postTypes')}>
                                        <PieChart>
                                            <Pie data={data.types} dataKey="value" nameKey={(d: { name: string }) => t(`common.${d.name}`)} innerRadius={60} outerRadius={90} paddingAngle={4} cornerRadius={8} stroke="none">
                                                {data.types.map((_: unknown, i: number) => (
                                                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                                                ))}
                                            </Pie>
                                            <Tooltip {...tooltip} />
                                            <Legend iconType="circle" />
                                        </PieChart>
                                    </Card>
                                    <Card title={t('common.top5posts')}>
                                        <BarChart data={data.top} layout="vertical">
                                            <XAxis type="number" tickFormatter={formatNumber} allowDecimals={false} {...axis} />
                                            <YAxis type="category" dataKey="name" width={110} {...axis} />
                                            <Tooltip {...tooltip} />
                                            <Legend iconType="circle" />
                                            <Bar dataKey="likes" name={t('common.likes')} stackId="a" fill={VIOLET} barSize={14} />
                                            <Bar dataKey="comments" name={t('common.comments')} stackId="a" fill={TEAL} radius={[0, 8, 8, 0]} barSize={14} />
                                        </BarChart>
                                    </Card>
                                </div>
                            </div>
                        </div>
                    </>
                )
            }
        </MainLayout>
    );
}