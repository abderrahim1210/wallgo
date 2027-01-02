import { FileText, Film, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { MainLayout } from '../layouts/MainLayout'

const features = [
    {
        icon: FileText,
        title: 'Share posts',
        description: 'Post updates and share moments with the WallGo community.',
    },
    {
        icon: Film,
        title: 'Watch and create reels',
        description: 'Explore short-form videos and create reels of your own.',
    },
    {
        icon: Users,
        title: 'Find your community',
        description: 'Discover people, groups, and pages to follow.',
    },
]

export const PublicLanding = () => (
    <MainLayout>
        <div className="min-h-[70vh] bg-gray-50/50 px-4 py-16 dark:bg-gray-800/50 sm:py-24">
            <div className="mx-auto max-w-5xl">
                <header className="mx-auto max-w-3xl space-y-6 text-center">
                    <p className="font-semibold tracking-wide text-[var(--special-purple)]">Welcome to WallGo</p>
                    <h1 className="text-4xl font-black tracking-tight text-gray-900 dark:text-white sm:text-6xl">
                        Share moments. Find your people.
                    </h1>
                    <p className="text-lg leading-8 text-gray-600 dark:text-gray-300">
                        WallGo is a place to share posts, watch and create reels, and discover people, groups, and pages.
                    </p>
                    <div className="flex flex-col justify-center gap-3 sm:flex-row">
                        <Link
                            to="/account/signup"
                            className="rounded-xl bg-[var(--special-purple)] px-6 py-3 font-semibold text-white transition hover:opacity-90"
                        >
                            Create an account
                        </Link>
                        <Link
                            to="/account/login"
                            className="rounded-xl border border-gray-200 bg-white px-6 py-3 font-semibold text-gray-800 transition hover:border-[var(--special-purple)] dark:border-gray-700 dark:bg-gray-900 dark:text-gray-100"
                        >
                            Log in
                        </Link>
                    </div>
                </header>

                <section aria-label="WallGo features" className="mt-16 grid gap-5 sm:grid-cols-3">
                    {features.map(({ icon: Icon, title, description }) => (
                        <article
                            key={title}
                            className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900"
                        >
                            <Icon className="mb-4 h-7 w-7 text-[var(--special-purple)]" aria-hidden="true" />
                            <h2 className="mb-2 text-lg font-bold text-gray-900 dark:text-white">{title}</h2>
                            <p className="leading-7 text-gray-600 dark:text-gray-400">{description}</p>
                        </article>
                    ))}
                </section>
            </div>
        </div>
    </MainLayout>
)
