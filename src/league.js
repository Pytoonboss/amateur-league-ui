export function address(value) {
  const raw = value.trim()
  try {
    const url = new URL(raw.includes('://') ? raw : 'http://' + raw)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        url.search || url.hash || !raw || /\s/.test(raw)) throw Error()
    return url.href.replace(/\/+$/, '')
  } catch {
    throw Error('Укажите адрес сервера, например localhost:8000')
  }
}

export function team(name) {
  name = name.trim()
  if (!name || name.length > 60) throw Error('Введите название от 1 до 60 символов')
  return { name }
}

export function match(home, away, left, right) {
  if (![home, away].every(v => Number.isInteger(+v) && +v > 0) || +home === +away)
    throw Error('Выберите две разные команды')
  if (![left, right].every(v => /^\d{1,3}$/.test(v)))
    throw Error('Счёт должен быть целым числом от 0 до 999')
  return { home_team_id: +home, away_team_id: +away, home_score: +left, away_score: +right }
}

export function api(base, send = fetch) {
  async function request(path, method = 'GET', body) {
    const options = { method, signal: AbortSignal.timeout(10000) }
    if (body) {
      options.headers = { 'Content-Type': 'application/json' }
      options.body = JSON.stringify(body)
    }
    let response
    try {
      response = await send(base + '/api/' + path, options)
    } catch {
      throw Error('Нет связи с сервером. Проверьте адрес, запуск контейнера и доступ браузера к локальной сети.')
    }
    if (response.status === 204) return
    const data = await response.json().catch(() => null)
    if (!response.ok) throw Error(typeof data?.detail === 'string' ? data.detail : 'Ошибка сервера HTTP ' + response.status)
    if (!data || (method === 'GET' && !Array.isArray(data))) throw Error('Неверный ответ API лиги')
    return data
  }
  return {
    load: () => Promise.all(['teams', 'standings', 'matches'].map(path => request(path))),
    addTeam: name => request('teams', 'POST', team(name)),
    addMatch: (...args) => request('matches', 'POST', match(...args)),
    remove: id => request('matches/' + id, 'DELETE')
  }
}

export async function connect(value, storage, send) {
  const base = address(value)
  const client = api(base, send)
  const data = await client.load()
  storage.setItem('league.server', base)
  return { base, client, data }
}
