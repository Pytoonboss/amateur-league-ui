import test from 'node:test'
import assert from 'node:assert/strict'
import { address, api, connect, match, team } from './src/league.js'

const base = 'http://localhost:8000'

test('Адрес с портом и URL с префиксом', () => {
  assert.equal(address(' localhost:8000/ '), base)
  assert.equal(address('https://EXAMPLE.org/league/'), 'https://example.org/league')
})

test('Некорректный адрес отклоняется', () => {
  for (const value of ['', 'ftp://host', 'http://', 'a b', 'localhost:99999', 'https://host/?a=1', 'http://user@host'])
    assert.throws(() => address(value), /адрес/)
})

test('Название команды очищается и проверяется', () => {
  assert.deepEqual(team('  Орёл  '), { name: 'Орёл' })
  assert.equal(team('а'.repeat(60)).name.length, 60)
  for (const name of ['  ', 'а'.repeat(61)]) assert.throws(() => team(name))
})

test('Поля матча преобразуются в числа, допустимы 0 и 999', () => {
  assert.deepEqual(match('3', '4', '0', '999'), {
    home_team_id: 3, away_team_id: 4, home_score: 0, away_score: 999
  })
})

test('Нужны две разные команды', () => {
  for (const id of [1, '', -2, 1.5]) assert.throws(() => match('1', id, 1, 0))
})

test('Неверный счёт не отправляется', () => {
  const client = api(base, () => assert.fail('Неожиданный запрос'))
  for (const value of ['-1', '1000', '0.5', '', '1e2'])
    assert.throws(() => client.addMatch(1, 2, value, 0), /Счёт/)
})

test('Загрузка трёх списков и сохранение адреса', async () => {
  const saved = new Map()
  const result = await connect('localhost:8000', { setItem: saved.set.bind(saved) },
    (url, options) => {
      assert.equal(options.method, 'GET')
      return Response.json([url])
    })
  assert.deepEqual(result.data, ['teams', 'standings', 'matches'].map(p => [base + '/api/' + p]))
  assert.equal(saved.get('league.server'), base)
})

test('Сбой одного запроса не меняет сохранённый адрес', async () => {
  const storage = { setItem: () => assert.fail() }
  await assert.rejects(connect(base, storage, url => url.endsWith('matches')
    ? new Response(null, { status: 503 }) : Response.json([])), /503/)
})

test('Создание команды и матча отправляет JSON, удаление принимает 204', async () => {
  const requests = []
  const client = api(base, (url, { method, headers, body }) => {
    requests.push([url, method, headers?.['Content-Type'], body && JSON.parse(body)])
    return body ? Response.json({ id: 5 }, { status: 201 }) : new Response(null, { status: 204 })
  })
  await client.addTeam(' Орёл ')
  await client.addMatch(1, 2, 2, 1)
  await client.remove(5)
  assert.deepEqual(requests, [
    [base + '/api/teams', 'POST', 'application/json', { name: 'Орёл' }],
    [base + '/api/matches', 'POST', 'application/json', match(1, 2, 2, 1)],
    [base + '/api/matches/5', 'DELETE', undefined, undefined]
  ])
})

test('Сообщение сервера о дубликате сохраняется', async () => {
  const client = api(base, () => Response.json({ detail: 'Команда уже есть' }, { status: 409 }))
  await assert.rejects(client.addTeam('Орёл'), /Команда уже есть/)
})

test('Сбой сети и неверный формат ответа различаются', async () => {
  await assert.rejects(api(base, () => Promise.reject(Error())).load(), /Нет связи/)
  await assert.rejects(api(base, () => Response.json({})).load(), /Неверный ответ/)
})
