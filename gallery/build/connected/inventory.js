import {connect} from './connect.js'

const root = document.querySelector('main')
const grid = root.querySelector('xpui-editable-data-grid')
const reload = root.querySelector('header button')
const save = root.querySelector('#save')
const status = root.querySelector('[role=status]')
let version, changes

connect(root, './inventory', response => {
  version = response.headers.get('ETag')
  changes = undefined
  save.disabled = true
})

grid.addEventListener('editabledatagridchange', ({detail}) => {
  changes = {items: detail.items}
  save.disabled = !version
  status.textContent = 'Unsaved changes. Reload discards them.'
})

save.onclick = async () => {
  if (!changes || !version || grid.hasAttribute('aria-busy')) return
  save.disabled = reload.disabled = grid.inert = true
  status.textContent = 'Saving…'
  try {
    const result = await fetch('./inventory', {
      method: 'PUT',
      headers: {'Content-Type':'application/json', 'If-Match':version},
      body: JSON.stringify(changes),
      signal: AbortSignal.timeout(10000)
    })
    if (result.status === 412) {
      version = null
      status.textContent = 'The file changed. Copy your edits below before reloading the new version.'
      return
    }
    if (!result.ok) throw Error()
    version = result.headers.get('ETag')
    changes = undefined
    status.textContent = 'Saved to data.json.'
  } catch {
    status.textContent = 'Could not save. Check the server and try again.'
  } finally {
    reload.disabled = grid.inert = false
    save.disabled = !changes || !version
  }
}
