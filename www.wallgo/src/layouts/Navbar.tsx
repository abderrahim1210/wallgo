import { Bookmark, Clapperboard, Home, MessagesCircle, PlusCircle, PlusIcon, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Tooltip } from '../templates/Tooltip'
import { Notifications } from '../components/Notifications'
import { useAuth } from '../hooks/AuthProvider'
import { Offcanvas } from '../templates/Offcanvas'
import AnimatedMenuIcon from '../Icons/AnimatedMenuIcon'
import { DropdownMenu } from '../templates/DropdownMenu'
import { useQuery } from '@tanstack/react-query'
import { api } from '../services/api'
import { useTranslation } from 'react-i18next'
import useDarkMode from '../hooks/useDarkMode'
import WallPulseIcon from '../Icons/WallPulseIcon'
import StoryIcon from '../Icons/StoryIcon'

export const Navbar = () => {
    const { t } = useTranslation();
    const { isDarkMode } = useDarkMode();
    const linksClasse = "text-gray-700 dark:text-gray-300 hover:text-[var(--special-purple)] transition duration-150";
    const position = "bottom";
    const location = useLocation();
    const currendPath = location.pathname;

    const isActive = (path: string) => currendPath === path;
    const navigate = useNavigate();
    const getLinkClass = (path: string) => {
        return `rounded-xl transition-all duration-150 flex items-center justify-center ${isActive(path) ? 'text-[var(--special-purple)] bg-purple-50 dark:bg-purple-950/40 shadow-inner' : 'text-gray-600 dark:text-gray-400 hover:text-[var(--special-purple)] hover:bg-gray-50 dark:hover:bg-gray-800'}`;
    }
    const [notifOpen, setNotifOpen] = useState(false);
    const { user } = useAuth()!;
    const [showMenu, setShowMenu] = useState(false);
    const createOptions = [
        {
            label: t('common.createPost'),
            icon: <PlusIcon className="w-4 h-4 text-[var(--special-purple)]" />,
            onClick: () => { navigate('/create_post') },
        },
        {
            label: t('common.createStory'),
            icon: <StoryIcon className="w-4 h-4 text-[var(--special-purple)]" />,
            onClick: () => { navigate('/create_story') },
        },
        {
            label: t('common.createReel'),
            icon: <Clapperboard className="w-4 h-4 text-[var(--special-purple)]" />,
            onClick: () => { navigate('/create_reel') },
        },
    ]

    const fetchNotifications = async (): Promise<number> => {
        const res = await api.get<{ success: boolean; notifications: number }>(
            `/notifications/not_read`,
            { withCredentials: true, withXSRFToken: true }
        );
        if (!res.data.success) throw new Error('Failed to fetch unread notifications');
        return res.data.notifications;
    }


    const fetchNewMessages = async (): Promise<number> => {
        const res = await api.get<{ success: boolean; messages: number }>(
            `/notifications/noread`,
            { withCredentials: true, withXSRFToken: true }
        );
        if (!res.data.success) throw new Error('Failed to fetch unread messages');
        return res.data.messages;
    }

    const { data: notifications = 0 } = useQuery({
        queryKey: ['notifications_navbar', user?.id],
        queryFn: fetchNotifications,
        enabled: Boolean(user?.id),
        refetchInterval: 30_000,
    });

    const { data: messages = 0 } = useQuery({
        queryKey: ['messages_count', user?.id],
        queryFn: fetchNewMessages,
        enabled: Boolean(user?.id),
        refetchInterval: 30_000,
    });

    return (
        <>
            <nav className="bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-gray-800 sticky top-0 z-50 px-6 py-2 shadow-sm">
                <div className="max-w-7xl mx-auto flex items-center justify-between">

                    <ul className="flex items-center m-0 p-0 list-none">
                        <li>
                            <Link to={'/'} title={t('common.brandName')} className={`${currendPath === '/' && 'bg-blue'}`}>
                                <img src={isDarkMode ? "/icons/logos/mix_logo.webp" : "/icons/logos/mix_logo1.webp"} alt={t('common.brandName')} className="h-10 w-auto object-contain p-1" />
                            </Link>
                        </li>
                    </ul>

                    <ul className="hidden md:flex flex-row items-center whitespace-nowrap absolute left-1/2 -translate-x-1/2 space-x-10 m-0 p-0 list-none">
                        <li>
                            <Tooltip label={t('common.home')} position={position}>
                                <Link to="/" className={getLinkClass('/')}>
                                    <Home className='w-7 h-7' />
                                </Link>
                            </Tooltip>
                        </li>
                        <li>
                            <Tooltip label={t('common.forYou')} position={position}>
                                <Link to="/search" className={getLinkClass('/search')}>
                                    <Search className='w-7 h-7' />
                                </Link>
                            </Tooltip>
                        </li>
                        <li>
                            <Tooltip label={t('common.reels')} position={position}>
                                <Link to="/reels" className={getLinkClass('/reels')}>
                                    <Clapperboard className="w-7 h-7" />
                                </Link>
                            </Tooltip>
                        </li>
                        <li>
                            <Tooltip label={t('common.messages')} position={position}>
                                <Link to="/messenger" className={`${getLinkClass('/messenger')} relative`}>
                                    <MessagesCircle className='w-7 h-7' />
                                    {messages > 0 && (
                                        <span className="absolute -top-2 -end-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{messages}</span>
                                    )}
                                </Link>
                            </Tooltip>
                        </li>
                        <li>
                            <Tooltip label={t('common.bookmarks')} position={position}>
                                <Link to="/saved_posts" className={getLinkClass('/saved_posts')}>
                                    <Bookmark className='w-7 h-7' />
                                </Link>
                            </Tooltip>
                        </li>

                    </ul>

                    <ul className="flex items-center m-0 p-0 space-x-3 list-none">
                        {
                            user ? (
                                <>
                                    <li className='flex items-center space-x-3'>
                                        <Tooltip label={t('common.createPost')} position={position}>
                                            <div className='relative inline-flex items-center m-0'>
                                                <DropdownMenu
                                                    trigger={
                                                        <button className={`${linksClasse} cursor-pointer hover:text-[var(--special-purple)]`}>
                                                            <PlusCircle className='w-7 h-7' />
                                                        </button>
                                                    }
                                                    items={createOptions}
                                                />
                                            </div>
                                        </Tooltip>
                                        <Tooltip label={t('common.notifications')} position={position}>
                                            <button
                                                className={`relative ${linksClasse} cursor-pointer hover:text-[var(--special-red)] transition-transform ${notifications > 0 ? 'text-red-500 dark:text-red-400' : 'group-hover:scale-110'
                                                    }`}
                                                onClick={() => setNotifOpen(prev => !prev)}
                                            >
                                                <WallPulseIcon className='w-7 h-7' />

                                                {notifications > 0 && (
                                                    <span className="absolute -top-0.5 -right-0.5 flex h-3 w-3">
                                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                                        <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500 border-2 border-white dark:border-neutral-900"></span>
                                                    </span>
                                                )}
                                            </button>
                                        </Tooltip>
                                        <Notifications isOpen={notifOpen} onClose={() => setNotifOpen(false)} />


                                        <Tooltip label={t('common.account')} position={position}>
                                            <Link to="/account/profile" className={`${getLinkClass('/account/profile')} hidden md:block`}>
                                                <img src={user?.avatar_url ?? '/icons/avatar1.svg'} alt={t('common.avatar')} className='w-7 h-7 object-cover rounded-full' />
                                            </Link>
                                        </Tooltip>
                                    </li>
                                    <button className='cursor-pointer lg:hidden' onClick={() => setShowMenu(prev => !prev)}>
                                        <AnimatedMenuIcon className='hover:text-[var(--special-purple)] transition-all' />
                                    </button>

                                    {
                                        showMenu && (
                                            <Offcanvas user={user} onClose={() => setShowMenu(false)} />
                                        )
                                    }
                                </>
                            ) : (
                                <li className='flex items-center space-x-3'>
                                    <Link to={'/account/login'} className='font-bold text-gray-700 dark:text-gray-300 hover:text-[var(--special-purple)] transition-colors'>
                                        {t('common.login')}
                                    </Link>
                                    <Link to={'/account/signup'} className='px-4 py-2 font-bold bg-[var(--special-purple)] rounded-lg text-white hover:bg-opacity-90 transition-all'>
                                        {t('common.signUp')}
                                    </Link>
                                </li>
                            )
                        }

                    </ul>

                </div>
            </nav>
        </>
    )
}
