import { connect } from './league.js'

const $ = id => document.getElementById(id)
let client
const saved = localStorage.getItem('league.server')

function element(tag, value) {
  const node = document.createElement(tag)
  node.textContent = value
  return node
}

function render([teams, standings, games]) {
  $('total').textContent = standings.length
  $('empty').hidden = standings.length > 0
  $('rows').replaceChildren(...standings.map((s, index) => {
    const row = document.createElement('tr')
    for (const value of [index + 1, s.team, s.played, s.wins, s.draws, s.losses,
      s.goals_for + '–' + s.goals_against, s.goal_difference, s.points])
      row.append(element('td', value))
    return row
  }))
  $('games').replaceChildren(...games.map(game => {
    const line = document.createElement('div')
    line.className = 'game'
    const button = element('button', 'Удалить')
    button.onclick = () => {
      if (confirm('Удалить матч «' + game.home_team + ' — ' + game.away_team + '»?'))
        run(() => client.remove(game.id), 'Матч удалён')
    }
    line.append(element('span', game.home_team), element('b', game.home_score + ' : ' + game.away_score),
      element('span', game.away_team), button)
    return line
  }))
  if (!games.length) $('games').textContent = 'Матчей пока нет.'
  for (const id of ['home', 'away'])
    $(id).replaceChildren(...teams.map(t => new Option(t.name, t.id)))
  $('away').selectedIndex = 1
  $('hint').hidden = teams.length >= 2
  $('match').hidden = teams.length < 2
  $('board').hidden = false
}

async function run(action, message) {
  $('board').inert = $('server').inert = true
  $('notice').textContent = 'Загрузка…'
  let changed = false
  try {
    if (action) {
      await action()
      changed = true
      render(await client.load())
    } else {
      $('board').hidden = true
      $('status').textContent = 'Подключение…'
      const result = await connect($('address').value, localStorage)
      client = result.client
      $('address').value = result.base
      render(result.data)
      $('status').textContent = '● На связи'
      $('server').querySelector('button').textContent = 'Обновить'
    }
    $('notice').textContent = message
    $('notice').className = ''
  } catch (error) {
    if (!action || changed) {
      $('board').hidden = true
      $('status').textContent = 'Нет подключения'
      $('server').querySelector('button').textContent = 'Подключиться'
    }
    $('notice').className = 'error'
    $('notice').textContent = (changed ? message + '. Обновите таблицу. ' : '') + error.message
    $('notice').scrollIntoView({ block: 'nearest' })
  } finally {
    $('board').inert = $('server').inert = false
  }
}

$('address').oninput = () => {
  $('board').hidden = true
  $('status').textContent = 'Нет подключения'
  $('server').querySelector('button').textContent = 'Подключиться'
}
$('server').onsubmit = event => {
  event.preventDefault()
  run(null, 'Данные обновлены')
}
$('team').onsubmit = event => {
  event.preventDefault()
  run(async () => {
    await client.addTeam($('club').value)
    $('team').reset()
  }, 'Команда добавлена')
}
$('match').onsubmit = event => {
  event.preventDefault()
  run(async () => {
    await client.addMatch(...['home', 'away', 'left', 'right'].map(id => $(id).value))
    $('match').reset()
  }, 'Матч сохранён')
}
if (saved) {
  $('address').value = saved
  $('server').requestSubmit()
}
