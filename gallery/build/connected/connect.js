import {read} from './validate.js'

export function connect(root, url, onLoad) {
  const component = root.querySelector('[data-event]')
  const status = root.querySelector('[role=status]')
  const result = root.querySelector('output')
  const reload = root.querySelector('button')
  let request

  function onChange(event) {
    result.textContent = JSON.stringify(event.detail, null, 2)
  }

  async function refresh() {
    request?.abort()
    request = new AbortController()
    const {signal} = request
    status.textContent = 'Loading…'
    component.inert = true
    component.setAttribute('aria-busy', 'true')
    reload.textContent = 'Reload'
    try {
      const timeout = AbortSignal.timeout(15000)
      const response = await fetch(url, {signal: AbortSignal.any([signal, timeout]), cache: 'no-store'})
      if (!response.ok) throw Error('Request failed (' + response.status + ').')
      const text = await response.text()
      if (signal.aborted) return
      if (!text.trim() || text.trim() === 'null') {
        onLoad?.(response)
        component.remove()
        result.textContent = ''
        status.textContent = 'No data yet.'
        return
      }
      const options = read(text)
      component.configure(options)
      if (!component.isConnected) result.before(component)
      result.textContent = ''
      onLoad?.(response)
      status.textContent = 'Loaded'
    } catch (error) {
      if (signal.aborted) return
      status.textContent = (component.hidden || !component.isConnected ? '' : 'Showing previous data. ') +
        (error instanceof TypeError ? 'Could not load data.' : error.message)
      reload.textContent = 'Retry'
      return
    } finally {
      if (!signal.aborted) {
        component.inert = false
        component.removeAttribute('aria-busy')
      }
    }
    component.hidden = false
  }

  component.addEventListener(component.dataset.event, onChange)
  reload.addEventListener('click', refresh)
  refresh()
  return () => {
    request.abort()
    reload.removeEventListener('click', refresh)
    component.removeEventListener(component.dataset.event, onChange)
    component.remove()
  }
}
