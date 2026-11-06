export interface AuthData {
  sub: string
  leaderId: string
  token: string
}

const authKeys: (keyof AuthData)[] = ['sub', 'leaderId', 'token']

export function getAuthData(): AuthData | null {
  const values = authKeys.map((key) => sessionStorage.getItem(key))

  if (values.some((value) => !value)) {
    return null
  }

  return {
    sub: values[0]!,
    leaderId: values[1]!,
    token: values[2]!,
  }
}

export function saveAuthData(authData: AuthData) {
  authKeys.forEach((key) => {
    sessionStorage.setItem(key, authData[key])
  })
}

export function clearAuthData() {
  authKeys.forEach((key) => {
    sessionStorage.removeItem(key)
  })
}

export function authHeaders(): HeadersInit {
  const authData = getAuthData()
  return authData ? { Authorization: `Bearer ${authData.token}` } : {}
}
