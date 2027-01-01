/**
 * Bebidas mais comuns, com valores aproximados por 100 ml (TACO, 4ª ed., e USDA
 * FoodData Central; as preparadas são calculadas pela receita usual).
 * Nos drinques as calorias passam da soma dos macros por causa do álcool.
 */
import type { Medido } from './medido'

export type Bebida = Medido & { medida: 'ml'; porcoes: { label: string; ml: number }[] }

const XICARA = [
  { label: '1 xícara', ml: 50 },
  { label: '1 copo americano', ml: 190 },
  { label: '1 caneca', ml: 300 },
]
const CANECA = [
  { label: '1 xícara', ml: 200 },
  { label: '1 caneca', ml: 300 },
]
export const COPO = [
  { label: '1 copo', ml: 200 },
  { label: '1 copo grande', ml: 300 },
  { label: '1 garrafa', ml: 500 },
]
const LATA = [
  { label: '1 copo', ml: 200 },
  { label: '1 lata', ml: 350 },
  { label: '1 garrafa', ml: 600 },
]
const LATA_ENERGETICO = [
  { label: '1 lata', ml: 250 },
  { label: '1 lata grande', ml: 473 },
]
const CERVEJA = [
  { label: '1 copo', ml: 200 },
  { label: '1 lata', ml: 350 },
  { label: '1 long neck', ml: 330 },
  { label: '1 garrafa', ml: 600 },
]
const SHAKE = [
  { label: '1 copo', ml: 250 },
  { label: '1 copo grande', ml: 400 },
]
const TACA = [
  { label: '1 taça', ml: 150 },
  { label: '1 garrafa', ml: 750 },
]
const DOSE = [
  { label: '1 dose', ml: 50 },
  { label: '2 doses', ml: 100 },
]
const DRINQUE = [
  { label: '1 copo', ml: 200 },
  { label: '1 copo grande', ml: 300 },
]

const b = (nome: string, kcal: number, p: number, c: number, g: number, porcoes: Bebida['porcoes']): Bebida => ({
  nome,
  por100: { kcal, p, c, g },
  medida: 'ml',
  porcoes,
})

/** Na ordem em que aparecem: as primeiras são as mais pedidas. */
export const BEBIDAS: Bebida[] = [
  b('Café sem açúcar', 2, 0.1, 0, 0, XICARA),
  b('Café com leite', 31, 1.7, 2.4, 1.6, CANECA),
  b('Suco de laranja', 45, 0.7, 10.4, 0.2, COPO),
  b('Refrigerante', 42, 0, 10.5, 0, LATA),
  b('Refrigerante zero', 0, 0, 0, 0, LATA),
  b('Leite integral', 61, 3.2, 4.7, 3.2, CANECA),

  b('Café com açúcar', 32, 0.1, 7.5, 0, XICARA),
  b('Cappuccino', 47, 2, 6.5, 1.5, CANECA),
  b('Chocolate quente', 77, 3.5, 10.7, 2.3, CANECA),
  b('Chá sem açúcar', 1, 0, 0.3, 0, CANECA),
  b('Chá com açúcar', 20, 0, 5, 0, CANECA),
  b('Chá gelado pronto', 30, 0, 7.4, 0, COPO),
  b('Chimarrão', 2, 0, 0.4, 0, [
    { label: '1 cuia', ml: 200 },
    { label: '1 garrafa térmica', ml: 1000 },
  ]),

  b('Leite semidesnatado', 45, 3.1, 4.8, 1.5, CANECA),
  b('Leite desnatado', 35, 3.4, 5, 0, CANECA),
  b('Leite com achocolatado', 83, 3.2, 10.3, 3.4, CANECA),
  b('Iogurte líquido', 69, 2.7, 9.7, 2.3, [
    { label: '1 garrafinha', ml: 170 },
    { label: '1 copo', ml: 200 },
  ]),
  b('Vitamina de banana', 76, 2.5, 11.5, 2.2, SHAKE),
  b('Milk-shake', 112, 3.9, 17.9, 3, SHAKE),
  b('Whey com água', 48, 9.6, 1.2, 0.6, SHAKE),
  b('Whey com leite', 109, 12.8, 5.9, 3.8, SHAKE),
  b('Bebida de soja', 39, 2.4, 4.3, 1.6, COPO),
  b('Bebida de amêndoas', 15, 0.5, 0.3, 1.2, COPO),

  b('Água de coco', 22, 0, 5.3, 0, COPO),
  b('Suco de uva integral', 60, 0.3, 14.5, 0.1, COPO),
  b('Suco de abacaxi', 53, 0.4, 12.9, 0.1, COPO),
  b('Suco de maracujá com açúcar', 42, 0.2, 10.3, 0.1, COPO),
  b('Limonada com açúcar', 41, 0.1, 10.2, 0, COPO),
  b('Suco de caixinha', 48, 0.2, 11.8, 0, COPO),
  b('Suco em pó', 10, 0, 2.4, 0, COPO),
  b('Caldo de cana', 65, 0, 18.2, 0, COPO),

  b('Água tônica', 34, 0, 8.8, 0, LATA),
  b('Energético', 45, 0, 11, 0, LATA_ENERGETICO),
  b('Energético zero', 4, 0, 0.9, 0, LATA_ENERGETICO),
  b('Isotônico', 26, 0, 6.4, 0, [{ label: '1 garrafa', ml: 500 }]),
  b('Kombucha', 18, 0, 4, 0, COPO),

  b('Cerveja', 41, 0.6, 3.3, 0, CERVEJA),
  b('Cerveja sem álcool', 25, 0.3, 5.5, 0, CERVEJA),
  b('Vinho tinto', 85, 0.1, 2.6, 0, TACA),
  b('Vinho branco', 82, 0.1, 2.6, 0, TACA),
  b('Espumante', 80, 0.1, 2.8, 0, TACA),
  b('Caipirinha', 93, 0, 9, 0, DRINQUE),
  b('Gin tônica', 83, 0, 6.6, 0, DRINQUE),
  b('Cachaça', 216, 0, 0, 0, DOSE),
  b('Vodca', 231, 0, 0, 0, DOSE),
  b('Uísque', 231, 0, 0, 0, DOSE),
]

/** Quantas aparecem antes de buscar */
export const BEBIDAS_COMUNS = 6

export const semAcento = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
