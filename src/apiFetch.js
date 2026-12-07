import { useStore } from './store.js'

const getAuthHeaders = (contentType) => {
    const token = useStore.getState().token
    const headers = {}
    if (token) headers['Authorization'] = `Bearer ${token}`
    if (contentType) headers['Content-Type'] = contentType
    return headers
}

let refreshPromise = null

const attemptTokenRefresh = async () => {
    if (refreshPromise) return refreshPromise

    const { token } = useStore.getState()
    if (!token) return null

    refreshPromise = (async () => {
        try {
            const apiUrl = import.meta.env.VITE_API_URL
            const res = await fetch(`${apiUrl}/api/auth/refresh`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
            })
            if (!res.ok) return null
            const data = await res.json()
            useStore.getState().setToken(data.access_token)
            return data.access_token
        } catch {
            return null
        }
    })()

    refreshPromise.finally(() => {
        refreshPromise = null
    })
    return refreshPromise
}

export const apiFetch = async (url, options = {}) => {
    const { body, method = 'GET', contentType = 'application/json' } = options

    const headers = getAuthHeaders(contentType)
    const config = { method, headers }
    if (body) config.body = body

    let response = await fetch(url, config)

    if (response.status === 401) {
        const newToken = await attemptTokenRefresh()
        if (newToken) {
            config.headers['Authorization'] = `Bearer ${newToken}`
            response = await fetch(url, config)
        } else {
            useStore.getState().setLogOut()
            window.location.href = '/login'
            throw new Error('Sesión expirada')
        }
    }

    return response
}
