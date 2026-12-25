/**
 * Quantidades digitadas em texto livre: "150g", "1,5 kg", "1 copo (200 ml)", "2 fatias".
 * `medida` está em g ou ml (tratados como equivalentes); `unidades` é a contagem
 * de porções caseiras. Uma quantidade pode ter as duas.
 */
export interface ParsedQuantity {
  medida: number | null
  unidades: number | null
}

const NUMERO = String.raw`(\d+(?:[.,]\d+)*)`
const MEDIDA = new RegExp(`${NUMERO}\\s*(kg|quilos?|kilos?|gramas?|gr|g|ml|litros?|lts?|l)(?![a-zà-ú])`, 'i')
const PRIMEIRO_NUMERO = new RegExp(NUMERO)

function toNumber(text: string, milhar: boolean): number {
  // "1.500 g" é mil e quinhentos; "1.5 kg" e "1,5 kg" são um e meio
  if (milhar && /^[1-9]\d{0,2}(\.\d{3})+$/.test(text)) return Number(text.replace(/\./g, ''))
  return Number(text.replace(',', '.'))
}

const positivo = (n: number) => (Number.isFinite(n) && n > 0 ? n : null)

export function parseQuantity(text: string): ParsedQuantity {
  const medidaMatch = text.match(MEDIDA)
  let medida: number | null = null
  if (medidaMatch) {
    const unidade = medidaMatch[2].toLowerCase()
    const emMil = /^(kg|quilo|kilo|l)/.test(unidade)
    medida = positivo(toNumber(medidaMatch[1], !emMil) * (emMil ? 1000 : 1))
  }

  // O que sobra fora da medida é a contagem: "2 fatias (50g)" → 2
  const resto = medidaMatch ? text.replace(medidaMatch[0], '') : text
  const contagem = resto.match(PRIMEIRO_NUMERO)
  const unidades = contagem ? positivo(toNumber(contagem[1], false)) : null

  // Só um número ("150"): vale como g/ml, mas também serve de contagem
  if (!medidaMatch && unidades != null && text.trim() === contagem?.[1]) return { medida: unidades, unidades }
  return { medida, unidades }
}

/**
 * Quantas vezes `para` é maior que `de`. Null quando não dá para comparar
 * (ex.: de "100g" para "2 fatias"): aí os valores não podem ser recalculados.
 */
export function quantityRatio(de: string, para: string): number | null {
  const a = parseQuantity(de)
  const b = parseQuantity(para)
  if (a.medida != null && b.medida != null) return b.medida / a.medida
  if (a.medida == null && a.unidades != null && b.unidades != null) return b.unidades / a.unidades
  // "1 copo (200 ml)" → "2 copos"
  if (a.unidades != null && b.unidades != null && b.medida == null && a.medida != null) return b.unidades / a.unidades
  return null
}
