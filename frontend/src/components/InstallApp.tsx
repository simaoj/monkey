import { useEffect, useState } from 'react'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// Keep the browser event until the user visits Profile; it can fire before login.
let pendingPrompt: InstallPromptEvent | null = null
const onPrompt = (event: Event) => {
  event.preventDefault()
  pendingPrompt = event as InstallPromptEvent
  window.dispatchEvent(new Event('monkey:install-available'))
}
window.addEventListener('beforeinstallprompt', onPrompt)

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  Boolean((navigator as Navigator & { standalone?: boolean }).standalone)

const isIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export function InstallApp() {
  const [installed, setInstalled] = useState(isInstalled)
  const [promptAvailable, setPromptAvailable] = useState(Boolean(pendingPrompt))
  const [showSteps, setShowSteps] = useState(false)
  const [prompting, setPrompting] = useState(false)
  const ios = isIOS()
  const safari = ios && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent)

  useEffect(() => {
    const updatePrompt = () => setPromptAvailable(Boolean(pendingPrompt))
    const updateInstalled = () => {
      pendingPrompt = null
      setPromptAvailable(false)
      setInstalled(true)
    }
    window.addEventListener('monkey:install-available', updatePrompt)
    window.addEventListener('appinstalled', updateInstalled)
    const media = window.matchMedia('(display-mode: standalone)')
    media.addEventListener('change', updateInstalled)
    return () => {
      window.removeEventListener('monkey:install-available', updatePrompt)
      window.removeEventListener('appinstalled', updateInstalled)
      media.removeEventListener('change', updateInstalled)
    }
  }, [])

  const install = async () => {
    if (!pendingPrompt) {
      setShowSteps(true)
      return
    }
    const event = pendingPrompt
    pendingPrompt = null
    setPromptAvailable(false)
    setPrompting(true)
    try {
      await event.prompt()
      const choice = await event.userChoice
      if (choice.outcome === 'dismissed') setShowSteps(true)
    } catch {
      setShowSteps(true)
    } finally {
      setPrompting(false)
    }
  }

  return (
    <section className="rounded-md bg-surface-container-lowest border border-outline-variant p-gutter-lg flex flex-col gap-gutter-md">
      <div>
        <h2 className="font-headline text-title-lg">Monkey no seu dispositivo</h2>
        <p className="text-body-md text-on-surface-variant mt-gutter-xs">
          Adicione à tela inicial para abrir o app diretamente, sem precisar procurar no navegador.
        </p>
      </div>
      {installed ? (
        <p role="status" className="text-label-md text-on-surface-variant">O Monkey já está instalado neste dispositivo.</p>
      ) : (
        <>
          <button
            type="button"
            onClick={install}
            disabled={prompting}
            aria-expanded={showSteps}
            className="self-start px-gutter-lg py-gutter-md rounded-md bg-primary text-on-primary text-label-lg disabled:opacity-60"
          >
            {prompting ? 'Abrindo instalação...' : 'Instalar app'}
          </button>
          {showSteps && (
            <div className="text-body-md text-on-surface-variant" role="status">
              {ios ? (
                safari ? (
                  <p>No Safari, toque em Compartilhar <span aria-label="ícone de compartilhar" className="material-symbols-outlined">ios_share</span>, escolha “Adicionar à Tela de Início” e confirme em “Adicionar”. Se a opção não aparecer, role a lista de ações.</p>
                ) : (
                  <p>Abra este endereço no Safari. Depois toque em Compartilhar <span aria-label="ícone de compartilhar" className="material-symbols-outlined">ios_share</span> → “Adicionar à Tela de Início” → “Adicionar”.</p>
                )
              ) : (
                <p>No Android, abra o menu ⋮ do Chrome e toque em “Instalar app” ou “Adicionar à tela inicial”. Se a opção não aparecer, abra o site pelo Chrome com HTTPS.</p>
              )}
            </div>
          )}
          {ios && !showSteps && (
            <p className="text-label-sm text-on-surface-variant">No iPhone e iPad, a instalação é feita pelo menu Compartilhar do Safari.</p>
          )}
          {promptAvailable && !ios && (
            <p className="text-label-sm text-on-surface-variant">Seu navegador pode pedir confirmação para instalar.</p>
          )}
        </>
      )}
      <p className="text-label-sm text-on-surface-variant">Para acessar suas cartas e usar o scanner, é necessária conexão com a internet.</p>
    </section>
  )
}
