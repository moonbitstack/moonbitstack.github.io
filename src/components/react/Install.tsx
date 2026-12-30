// React, because this is a form action with a pending state, which is exactly
// what React 19 grew `useActionState` for: the copy, the confirmation and the
// return to rest are one async function, with no state variable and no timer
// held outside it.

import { useActionState, useEffect, useState } from 'react'
import { dict, getLang, type Lang } from '../../i18n'

const command = 'moon add moonbitstack/moonapi'
const shown = 1600

export default function Install() {
  const [lang, setLangState] = useState<Lang>('en')

  useEffect(() => {
    setLangState(getLang())
    const onLang = (e: Event) => {
      const next = (e as CustomEvent<Lang>).detail
      if (next === 'en' || next === 'zh') setLangState(next)
    }
    window.addEventListener('ms:lang', onLang)
    return () => window.removeEventListener('ms:lang', onLang)
  }, [])

  const [, copy, copying] = useActionState(async () => {
    try {
      await navigator.clipboard.writeText(command)
    } catch {
      // Clipboard may be blocked in restricted contexts; keep UI responsive.
    }
    await new Promise(done => setTimeout(done, shown))
  }, undefined)

  const t = dict[lang]

  return (
    <form action={copy} className="install">
      <code>{command}</code>
      <button type="submit" aria-label={t.copyLabel}>
        {copying ? t.copied : t.copy}
      </button>
    </form>
  )
}
