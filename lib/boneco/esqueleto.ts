import { MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three'
import type { Pe, PernaPose, Pose } from '@/lib/boneco/movimentos'
import type { Perna } from '@/lib/fisio-types'

/**
 * Coloca o boneco em uma pose. Os pés mandam: ficam presos ao chão, e o quadril,
 * os joelhos e os braços são calculados a partir deles. Assim o pé nunca escorrega.
 */
const LADOS = ['l', 'r'] as const
type L = (typeof LADOS)[number]
const OSSOS_LADO = ['thigh', 'calf', 'foot', 'ball', 'clavicle', 'upperarm', 'lowerarm', 'hand', 'middle_01'] as const
const OSSOS_MEIO = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head'] as const

const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const FRENTE = new Vector3(0, 0, 1)
/** O joelho nunca trava totalmente */
const ESTICADO = 0.9995
/** Quanto o corpo se desloca para o pé de apoio, de 0 (centro) a 1 (em cima dele) */
const PESO_NO_APOIO = 0.7

interface Repouso {
  p: Vector3
  q: Quaternion
}

/** Rotação que leva o par (direção, eixo) de um lugar para outro */
function girar(deDir: Vector3, deEixo: Vector3, paraDir: Vector3, paraEixo: Vector3) {
  const base = (dir: Vector3, eixo: Vector3) => {
    const x = dir.clone().normalize()
    const y = eixo.clone().addScaledVector(x, -eixo.dot(x)).normalize()
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, new Vector3().crossVectors(x, y)))
  }
  return base(paraDir, paraEixo).multiply(base(deDir, deEixo).invert())
}

/** Ponto do meio (joelho, cotovelo) de um membro de dois ossos, dobrando para `polo` */
function dobrar(raiz: Vector3, alvo: Vector3, l1: number, l2: number, polo: Vector3) {
  const dir = alvo.clone().sub(raiz)
  const d = MathUtils.clamp(dir.length(), Math.abs(l1 - l2) + 1e-4, (l1 + l2) * ESTICADO)
  dir.normalize()
  const lado = polo.clone().addScaledVector(dir, -polo.dot(dir)).normalize()
  const cos = MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)
  const meio = raiz.clone().addScaledVector(dir, l1 * cos).addScaledVector(lado, l1 * Math.sqrt(1 - cos * cos))
  return { meio, fim: raiz.clone().addScaledVector(dir, d), eixo: new Vector3().crossVectors(dir, lado) }
}

export class Esqueleto {
  private ossos = new Map<string, Object3D>()
  private repouso = new Map<string, Repouso>()

  constructor(raiz: Object3D) {
    raiz.updateMatrixWorld(true)
    for (const nome of [...OSSOS_MEIO, ...OSSOS_LADO.flatMap((o) => LADOS.map((l) => `${o}_${l}`))]) {
      const osso = raiz.getObjectByName(nome)
      if (!osso) throw new Error(`Osso não encontrado: ${nome}`)
      this.ossos.set(nome, osso)
      this.repouso.set(nome, { p: osso.getWorldPosition(new Vector3()), q: osso.getWorldQuaternion(new Quaternion()) })
    }
  }

  posicao(nome: string) {
    const osso = this.ossos.get(nome)!
    osso.updateWorldMatrix(true, false)
    return new Vector3().setFromMatrixPosition(osso.matrixWorld)
  }

  private p0(nome: string) {
    return this.repouso.get(nome)!.p
  }

  private comprimento(a: string, b: string) {
    return this.p0(a).distanceTo(this.p0(b))
  }

  /** Gira um osso no espaço do mundo, a partir da posição de repouso */
  private orientar(nome: string, giro: Quaternion) {
    const osso = this.ossos.get(nome)!
    osso.parent!.updateWorldMatrix(true, false)
    const pai = osso.parent!.getWorldQuaternion(new Quaternion())
    osso.quaternion.copy(pai.invert().multiply(giro.clone().multiply(this.repouso.get(nome)!.q)))
    osso.updateWorldMatrix(false, false)
  }

  aplicar(pose: Pose, apoio: Perna = 'direito') {
    const a: L = apoio === 'esquerdo' ? 'l' : 'r'
    const outra: L = a === 'l' ? 'r' : 'l'
    this.colocarQuadril(pose, a)
    this.colocarTronco(pose)
    this.colocarPerna(a, pose.apoio)
    this.colocarPerna(outra, pose.livre ?? pose.apoio)
    for (const l of LADOS) this.colocarBraco(l, pose)
  }

  /** Quanto um osso girou desde o repouso */
  giro(nome: string) {
    return this.ossos.get(nome)!.getWorldQuaternion(new Quaternion()).multiply(this.repouso.get(nome)!.q.clone().invert())
  }

  /** Tornozelo e giro do pé, com a ponta parada no lugar */
  private pe(l: L, { ponta: [fora, cima, frente] = [0, 0, 0], calcanhar, abertura }: Pe) {
    const s = l === 'l' ? 1 : -1
    const yaw = new Quaternion().setFromAxisAngle(Y, MathUtils.degToRad(s * abertura))
    const giro = yaw.clone().multiply(this.inclinar(calcanhar))
    const ponta = this.p0(`ball_${l}`)
    const tornozelo = this.p0(`foot_${l}`).clone().sub(ponta).applyQuaternion(giro).add(ponta)
    tornozelo.add(new Vector3(s * fora, cima, frente))
    return { tornozelo, giro, dedos: yaw, frente: FRENTE.clone().applyQuaternion(yaw) }
  }

  /** Distância do quadril ao tornozelo com o joelho dobrado */
  private alcance(l: L, joelho: number) {
    const [l1, l2] = [this.comprimento(`thigh_${l}`, `calf_${l}`), this.comprimento(`calf_${l}`, `foot_${l}`)]
    return Math.sqrt(l1 * l1 + l2 * l2 + 2 * l1 * l2 * Math.cos(MathUtils.degToRad(joelho)))
  }

  private colocarQuadril({ apoio, livre, quadril, tronco }: Pose, a: L) {
    // Em pé, a lombar faz parte da inclinação. Sentado, a bacia acompanha o encosto.
    const inclinacao = this.inclinar(quadril.modo === 'sentado' ? tronco : tronco * 0.6)
    const coxa = this.p0(`thigh_${a}`).clone().sub(this.p0('pelvis')).applyQuaternion(inclinacao)
    const pelve = new Vector3()
    if (quadril.modo === 'sentado') pelve.set(0, quadril.y - coxa.y, quadril.z - coxa.z)
    else {
      if (apoio.modo !== 'pe') throw new Error('Em pé, o apoio precisa de um pé no chão')
      const { tornozelo } = this.pe(a, apoio)
      // Em uma perna só, o corpo vai para cima do pé de apoio
      const x = livre ? tornozelo.x * PESO_NO_APOIO : 0
      const lateral = tornozelo.x - x - coxa.x
      const altura = Math.sqrt(Math.max(0, this.alcance(a, quadril.joelho) ** 2 - quadril.recuo ** 2 - lateral ** 2))
      pelve.set(x, tornozelo.y + altura - coxa.y, tornozelo.z - quadril.recuo - coxa.z)
    }
    const osso = this.ossos.get('pelvis')!
    osso.parent!.updateWorldMatrix(true, false)
    osso.position.copy(osso.parent!.worldToLocal(pelve))
    this.orientar('pelvis', inclinacao)
  }

  /** A sola fica de frente para a plataforma, que desliza na linha do quadril */
  private peNaPrensa(l: L, { eixo, joelho }: { eixo: number; joelho: number }): ReturnType<Esqueleto['pe']> {
    const giro = this.inclinar(-90 - eixo)
    const direcao = new Vector3(0, -1, 0).applyQuaternion(giro)
    const tornozelo = this.posicao(`thigh_${l}`).addScaledVector(direcao, this.alcance(l, joelho))
    return { tornozelo, giro, dedos: giro, frente: FRENTE.clone().applyQuaternion(giro) }
  }

  /** Perna no ar: ângulos em vez de um ponto de apoio */
  private soltarPerna(l: L, { coxa, joelho, pe = 20 }: { coxa: number; joelho: number; pe?: number }) {
    this.orientar(`thigh_${l}`, this.inclinar(-coxa))
    this.orientar(`calf_${l}`, this.inclinar(joelho - coxa))
    this.orientar(`foot_${l}`, this.inclinar(joelho - coxa + pe))
    this.orientar(`ball_${l}`, this.inclinar(joelho - coxa + pe))
  }

  private inclinar(graus: number) {
    return new Quaternion().setFromAxisAngle(X, MathUtils.degToRad(graus))
  }

  private colocarTronco({ tronco }: Pose) {
    for (const nome of ['spine_01', 'spine_02', 'spine_03']) this.orientar(nome, this.inclinar(tronco))
    // Olha para a frente; reclinado, a cabeça descansa quase na linha do encosto
    this.orientar('neck_01', this.inclinar(tronco * (tronco < 0 ? 0.8 : 0.5)))
    this.orientar('Head', this.inclinar(tronco < 0 ? tronco * 0.55 : 0))
  }

  private colocarPerna(l: L, perna: PernaPose) {
    if (perna.modo === 'solta') return this.soltarPerna(l, perna)
    const pe = perna.modo === 'pe' ? this.pe(l, perna) : this.peNaPrensa(l, perna)
    const [coxa, canela, pes] = [`thigh_${l}`, `calf_${l}`, `foot_${l}`]
    const quadril = this.posicao(coxa)
    const { meio, fim, eixo } = dobrar(quadril, pe.tornozelo, this.comprimento(coxa, canela), this.comprimento(canela, pes), pe.frente)
    const [q0, j0, t0] = [this.p0(coxa), this.p0(canela), this.p0(pes)]
    const eixo0 = new Vector3().crossVectors(t0.clone().sub(q0), FRENTE)
    this.orientar(coxa, girar(j0.clone().sub(q0), eixo0, meio.clone().sub(quadril), eixo))
    this.orientar(canela, girar(t0.clone().sub(j0), eixo0, fim.clone().sub(meio), eixo))
    this.orientar(pes, pe.giro)
    this.orientar(`ball_${l}`, pe.dedos)
  }

  private colocarBraco(l: L, { maos }: Pose) {
    const s = l === 'l' ? 1 : -1
    const [ombro, cotovelo, mao] = [`upperarm_${l}`, `lowerarm_${l}`, `hand_${l}`]
    // Ombros relaxados: o modelo vem de braços abertos, com a clavícula erguida
    const tronco = this.giro('spine_03')
    this.orientar(`clavicle_${l}`, tronco.clone().multiply(new Quaternion().setFromAxisAngle(FRENTE, -s * MathUtils.degToRad(8))))

    let alvo: Vector3, dedos: Vector3, palma: Vector3, polo: Vector3
    if (maos.modo === 'parede') {
      alvo = new Vector3(s * 0.21, maos.altura, maos.z - 0.045)
      dedos = new Vector3(-s * 0.15, 1, 0)
      palma = new Vector3(0, 0, 1)
      polo = new Vector3(s * 0.7, -1, -0.2)
    } else if (maos.modo === 'banco') {
      const doCorpo = (x: number, y: number, z: number) => new Vector3(x, y, z).applyQuaternion(tronco)
      alvo = this.posicao(`thigh_${l}`).add(doCorpo(s * 0.17, 0.05, 0.04))
      dedos = doCorpo(0, -1, 0.35)
      palma = new Vector3(-s, 0, 0)
      polo = doCorpo(s * 0.4, 0, -1)
    } else if (maos.modo === 'ombros') {
      alvo = this.posicao(ombro).add(new Vector3(-s * 0.02, 0.0, 0.27))
      dedos = new Vector3(0, 1, 0.25)
      palma = new Vector3(-s, 0, 0)
      polo = new Vector3(s * 0.35, -1, 0)
    } else if (maos.modo === 'frente') {
      const angulo = MathUtils.degToRad(maos.angulo)
      dedos = new Vector3(s * 0.08, -Math.cos(angulo), Math.sin(angulo))
      alvo = this.posicao(ombro).addScaledVector(dedos, 0.49)
      palma = new Vector3(-s, 0, 0)
      polo = new Vector3(s * 0.3, -Math.sin(angulo), -Math.cos(angulo))
    } else {
      const quadril = this.posicao(`thigh_${l}`)
      const coxa = this.posicao(`calf_${l}`).sub(quadril)
      const cima = new Vector3().crossVectors(coxa, X).normalize()
      alvo = quadril.addScaledVector(coxa, 0.42).addScaledVector(cima, 0.095).add(new Vector3(s * 0.03, 0, 0))
      dedos = coxa.normalize()
      palma = cima.negate()
      polo = new Vector3(s * 0.8, -0.2, -1)
    }

    const raiz = this.posicao(ombro)
    const { meio, fim, eixo } = dobrar(raiz, alvo, this.comprimento(ombro, cotovelo), this.comprimento(cotovelo, mao), polo)
    const [o0, c0, m0] = [this.p0(ombro), this.p0(cotovelo), this.p0(mao)]
    const eixo0 = new Vector3().crossVectors(m0.clone().sub(o0), new Vector3(0, 0, -1))
    this.orientar(ombro, girar(c0.clone().sub(o0), eixo0, meio.clone().sub(raiz), eixo))

    const giroMao = girar(this.p0(`middle_01_${l}`).clone().sub(m0), new Vector3(0, -1, 0), dedos, palma)
    // O antebraço gira metade do caminho até a mão, para o punho não torcer sozinho
    const [dir0, dir] = [m0.clone().sub(c0), fim.clone().sub(meio)]
    const peloCotovelo = girar(dir0, eixo0, dir, eixo)
    const pelaMao = girar(dir0, new Vector3(0, -1, 0), dir, new Vector3(0, -1, 0).applyQuaternion(giroMao))
    this.orientar(cotovelo, peloCotovelo.slerp(pelaMao, 0.5))
    this.orientar(mao, giroMao)
  }
}
