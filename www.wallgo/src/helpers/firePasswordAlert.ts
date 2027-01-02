import { t } from 'i18next'
import { goAlerts, type AlertOptions } from 'goalerts'

const addPasswordVisibilityToggle = (dialog: HTMLDialogElement) => {
    dialog.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach((input) => {
        const wrapper = document.createElement('div')
        wrapper.style.position = 'relative'
        wrapper.style.width = '100%'
        wrapper.style.marginTop = '6px'
        input.style.marginTop = '0'
        input.style.paddingInlineEnd = '5.5rem'
        input.replaceWith(wrapper)
        wrapper.append(input)

        const button = document.createElement('button')
        button.type = 'button'
        button.style.position = 'absolute'
        button.style.insetInlineEnd = '12px'
        button.style.top = '50%'
        button.style.transform = 'translateY(-50%)'
        button.style.padding = '4px'
        button.style.background = 'transparent'
        button.style.color = 'var(--muted)'
        button.style.fontSize = '.8rem'
        button.style.fontWeight = '600'

        const updateButton = () => {
            const label = t(input.type === 'password' ? 'common.showPassword' : 'common.hidePassword')
            button.textContent = label
            button.setAttribute('aria-label', label)
            button.title = label
        }

        button.onmousedown = (event) => event.preventDefault()
        button.onclick = () => {
            input.type = input.type === 'password' ? 'text' : 'password'
            updateButton()
        }
        updateButton()
        wrapper.append(button)
    })
}

export const firePasswordAlert = (options: AlertOptions) => {
    const result = goAlerts.fire(options)
    const dialog = document.querySelector<HTMLDialogElement>('dialog.ga[open]')

    if (dialog && (options.input === 'password' || options.inputs?.some((input) => input.type === 'password'))) {
        addPasswordVisibilityToggle(dialog)
    }

    return result
}
