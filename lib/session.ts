/**
 * Entrada e saída de conta. As duas recarregam a página inteira de propósito:
 * o cache do SWR vive na memória e as chaves não levam o id do usuário, então
 * uma navegação comum mostraria os dados da conta anterior.
 */

const LAST_USER_KEY = 'mydiet-usuario'
/** Preferências do aparelho (tema, cor) ficam; o que é da conta sai. */
const PERSONAL_KEYS = ['mydiet-cardapio', LAST_USER_KEY]
const PERSONAL_PREFIXES = ['treino-']

function clearPersonalData() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (PERSONAL_KEYS.includes(key) || PERSONAL_PREFIXES.some((p) => key.startsWith(p))) localStorage.removeItem(key)
    }
  } catch {
    // Sem armazenamento local não há o que limpar
  }
}

/** Depois de autenticar. Cobre também quem entra sem que a conta anterior tenha saído (sessão expirada). */
export function enterApp(userId: string | undefined) {
  try {
    const last = localStorage.getItem(LAST_USER_KEY)
    if (last && last !== userId) clearPersonalData()
    if (userId) localStorage.setItem(LAST_USER_KEY, userId)
  } catch {
    // ignore
  }
  window.location.assign('/dashboard')
}

/** Depois de encerrar a sessão no Supabase. */
export function leaveApp() {
  clearPersonalData()
  window.location.assign('/auth/login')
}
