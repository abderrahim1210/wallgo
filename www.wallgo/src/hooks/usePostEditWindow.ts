import { useEffect, useState } from 'react'
import moment from 'moment'

const POST_EDIT_WINDOW_MS = 60 * 60 * 1000

const getEditDeadline = (createdAt?: string | null, scheduleTime?: string | null) => {
    const timestamps = [createdAt, scheduleTime]
        .filter((value): value is string => Boolean(value))
        .map((value) => moment.utc(value).valueOf())
        .filter(Number.isFinite)

    return timestamps.length > 0 ? Math.max(...timestamps) + POST_EDIT_WINDOW_MS : null
}

export const usePostEditWindow = (createdAt?: string | null, scheduleTime?: string | null) => {
    const [now, setNow] = useState(Date.now)
    const deadline = getEditDeadline(createdAt, scheduleTime)

    useEffect(() => {
        if (deadline === null || deadline < Date.now()) return

        const delay = Math.min(deadline - Date.now() + 1, 2_147_483_647)
        const timer = window.setTimeout(
            () => setNow(Date.now()),
            delay,
        )
        return () => window.clearTimeout(timer)
    }, [deadline])

    return deadline !== null && now <= deadline
}
