import { t } from 'i18next';
import { Plus, Send, X } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { DocumentMessage } from './DocumentMessage';

export interface SelectedDocumentItem {
    id: string;
    file: File;
    previewUrl: string;
}

interface DocumentComposerPopoverProps {
    items: SelectedDocumentItem[];
    onAddMore: (files: FileList) => void;
    onRemoveItem: (id: string) => void;
    onClose: () => void;
    onSend: (caption: string, items: SelectedDocumentItem[]) => Promise<boolean>;
    onError: () => void;
    isSending?: boolean;
}

const DocumentComposerPopover: React.FC<DocumentComposerPopoverProps> = ({
    items,
    onAddMore,
    onRemoveItem,
    onClose,
    onSend,
    onError,
    isSending = false,
}) => {
    const [caption, setCaption] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const addMoreInputRef = useRef<HTMLInputElement | null>(null);
    const busy = isSending || isProcessing;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (busy || items.length === 0) return;

        setIsProcessing(true);
        try {
            if (await onSend(caption.trim(), items)) setCaption('');
        } catch (error) {
            console.error(error);
            onError();
        } finally {
            setIsProcessing(false);
        }
    };

    if (items.length === 0) return null;

    return (
        <div className="absolute bottom-full left-1/2 z-40 mb-3 w-[92%] max-w-md -translate-x-1/2 overflow-hidden rounded-2xl border border-zinc-200/80 bg-white/95 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900/95">
            <div className="flex items-center justify-between border-b border-zinc-100 px-3.5 py-2.5 dark:border-zinc-800">
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                    {t('messenger.attachments', { count: items.length })}
                </span>
                <button
                    type="button"
                    onClick={onClose}
                    disabled={busy}
                    title={t('messenger.cancel')}
                    className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-red-500 disabled:opacity-50 dark:hover:bg-zinc-800"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            <div className="max-h-60 space-y-2 overflow-y-auto p-3">
                {items.map((item) => (
                    <div key={item.id} className="flex items-center gap-2">
                        <DocumentMessage
                            fileUrl={item.previewUrl}
                            fileName={item.file.name}
                            fileSize={item.file.size}
                            mimeType={item.file.type}
                        />
                        <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            disabled={busy}
                            aria-label={t('messenger.removeDocument')}
                            title={t('messenger.removeDocument')}
                            className="shrink-0 rounded-full bg-zinc-100 p-1.5 text-zinc-500 transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50 dark:bg-zinc-800"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                ))}
            </div>

            <div className="flex items-center gap-2 border-t border-zinc-100 px-3 py-2 dark:border-zinc-800">
                <button
                    type="button"
                    onClick={() => addMoreInputRef.current?.click()}
                    disabled={busy}
                    title={t('messenger.sendDocument')}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-dashed border-zinc-300 text-zinc-500 transition hover:border-[var(--special-purple)] hover:text-[var(--special-purple)] disabled:opacity-50 dark:border-zinc-700"
                >
                    <Plus className="h-4 w-4" />
                </button>
                <input
                    ref={addMoreInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.rtf,.txt,.csv,.zip,.rar,.7z,.json,.xml,.md,.sql,.epub"
                    multiple
                    disabled={busy}
                    className="hidden"
                    onChange={(e) => {
                        if (e.target.files?.length) onAddMore(e.target.files);
                        e.target.value = '';
                    }}
                />
                <form onSubmit={handleSubmit} className="flex min-w-0 flex-1 items-center gap-2">
                    <input
                        type="text"
                        value={caption}
                        disabled={busy}
                        onChange={(e) => setCaption(e.target.value)}
                        placeholder={t('messenger.addCaption')}
                        className="min-w-0 flex-1 bg-transparent text-sm text-zinc-800 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
                    />
                    <button
                        type="submit"
                        disabled={busy || items.length === 0}
                        title={t('messenger.send')}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--special-purple)] text-white transition disabled:opacity-50"
                    >
                        <Send className="h-4 w-4" />
                    </button>
                </form>
            </div>
        </div>
    );
};

export default DocumentComposerPopover;
