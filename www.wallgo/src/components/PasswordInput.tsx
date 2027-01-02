import { Eye, EyeOff } from 'lucide-react'
import { useState, type InputHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'

type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>

export const PasswordInput = ({ className = '', ...props }: PasswordInputProps) => {
    const [isVisible, setIsVisible] = useState(false)
    const { t } = useTranslation()
    const toggleLabel = t(isVisible ? 'common.hidePassword' : 'common.showPassword')

    return (
        <div className="relative">
            <input
                {...props}
                type={isVisible ? 'text' : 'password'}
                className={className}
            />
            <button
                type="button"
                aria-label={toggleLabel}
                title={toggleLabel}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setIsVisible((visible) => !visible)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 transition hover:text-[var(--special-purple)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--special-purple)]"
            >
                {isVisible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
            </button>
        </div>
    )
}
