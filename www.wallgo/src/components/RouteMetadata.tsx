import { Helmet } from 'react-helmet-async'
import { useLocation } from 'react-router-dom'

const SITE_URL = 'https://wallgo.apps-web-dev.workers.dev'

const publicPages: Record<string, { title: string; description: string }> = {
    '/': {
        title: 'WallGo | Share posts, watch reels and connect',
        description: 'Share posts, watch reels, and connect with people and communities on WallGo.',
    },
    '/account/login': {
        title: 'Log in to WallGo',
        description: 'Log in to your WallGo account to share posts, watch reels, and connect with your community.',
    },
    '/account/signup': {
        title: 'Create a WallGo account',
        description: 'Join WallGo to share posts, watch reels, and connect with people and communities.',
    },
    '/forgot_password': {
        title: 'Reset your WallGo password',
        description: 'Request a password reset link for your WallGo account.',
    },
    '/reset-password': {
        title: 'Choose a new WallGo password',
        description: 'Set a new password for your WallGo account.',
    },
    '/wallgo/about': {
        title: 'About WallGo',
        description: 'Learn about WallGo and its features for sharing posts, watching reels, and connecting with communities.',
    },
    '/wallgo/privacy': {
        title: 'WallGo Privacy Policy',
        description: 'Read how WallGo handles account, profile, content, and interaction data.',
    },
    '/wallgo/terms': {
        title: 'WallGo Terms of Service',
        description: 'Read the terms for using the WallGo social platform.',
    },
    '/wallgo/support': {
        title: 'WallGo Support',
        description: 'Find answers and contact WallGo support about your account, content, or privacy.',
    },
}

const privatePathPatterns = [
    /^\/account\/profile$/,
    /^\/account\/edit$/,
    /^\/messenger(?:\/|$)/,
    /^\/saved_posts$/,
    /^\/settings$/,
    /^\/notifications(?:\/|$)/,
    /^\/groups_requests$/,
    /^\/create_post$/,
    /^\/create_story$/,
    /^\/create_reel$/,
    /^\/analytics$/,
    /^\/admin(?:\/|$)/,
    /^\/search$/,
    /^\/reels$/,
    /^\/pages$/,
    /^\/groups$/,
    /^\/(?:pages|groups)\/create$/,
    /^\/pages\/[^/]+\/analytics$/,
    /^\/(?:pages|groups)\/[^/]+\/edit$/,
    /^\/post\/[^/]+(?:\/edit)?$/,
    /^\/reel\/[^/]+(?:\/edit)?$/,
    /^\/story(?:\/|$)/,
]

const getPageMetadata = (pathname: string) => {
    const fixedPage = publicPages[pathname]
    if (fixedPage) return fixedPage

    const profileMatch = pathname.match(/^\/profile\/\d+\/([^/]+)$/)
    if (profileMatch) {
        return {
            title: `@${profileMatch[1]} on WallGo`,
            description: `View @${profileMatch[1]}'s public profile on WallGo.`,
        }
    }

    if (/^\/pages\/[^/]+$/.test(pathname)) {
        return {
            title: 'WallGo Page',
            description: 'Discover a public page and its posts and reels on WallGo.',
        }
    }

    if (/^\/groups\/[^/]+$/.test(pathname)) {
        return {
            title: 'WallGo Group',
            description: 'Discover a community group and its posts and reels on WallGo.',
        }
    }

    return {
        title: 'WallGo',
        description: 'Share posts, watch reels, and connect with people and communities on WallGo.',
    }
}

export const RouteMetadata = () => {
    const { pathname } = useLocation()
    const { title, description } = getPageMetadata(pathname)
    const canonical = `${SITE_URL}${pathname}`
    const noindex = privatePathPatterns.some((pattern) => pattern.test(pathname)) || title === 'WallGo'

    return (
        <Helmet>
            <title>{title}</title>
            <meta name="description" content={description} />
            <meta name="robots" content={noindex ? 'noindex, nofollow' : 'index, follow'} />
            <link rel="canonical" href={canonical} />
            <meta property="og:title" content={title} />
            <meta property="og:description" content={description} />
            <meta property="og:url" content={canonical} />
            <meta name="twitter:title" content={title} />
            <meta name="twitter:description" content={description} />
        </Helmet>
    )
}
