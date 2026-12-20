import React from 'react';

interface EmptyContentProps {
    text: string;
    icon: React.ReactNode;
    quote?: string;
    author?: string;
}

export const EmptyContent: React.FC<EmptyContentProps> = ({ text, icon, quote, author }) => {
    return (
        <div className="px-10 py-10 flex justify-center items-center">
            <div className="empty-content">
                <div className="empty-content-item text-2xl font-semibold">
                    <div className='[&>svg]:w-14 [&>svg]:h-14 [&>svg]:stroke-[1.5] flex justify-center'>
                        {icon}
                    </div>
                    <h4 className='w-70 text-center'>{text}</h4>
                </div>
                {quote && (
                    <blockquote className="mt-4 italic text-gray-500">
                        "{quote}"
                        {author && <footer className="mt-2 text-sm text-gray-400">— {author}</footer>}
                    </blockquote>
                )}
            </div>
        </div>
    )
}
