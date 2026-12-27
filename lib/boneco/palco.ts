import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  Texture,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { Esqueleto } from '@/lib/boneco/esqueleto'
import type { Movimento, Peca, V3 } from '@/lib/boneco/movimentos'
import type { Perna, Tendao } from '@/lib/fisio-types'

/**
 * A cena do boneco. Só desenha quando algo muda, para poupar bateria.
 * Este arquivo traz o three.js inteiro: importe sempre com `import()`.
 */
const MODELO = '/3d/boneco.glb'
const EIXO_X = new Vector3(1, 0, 0)
const NEUTRO = new Color(0xffffff)
const DESTAQUE = new Color(0xff5a2a)
/** Canal de cada tendão em `_tendoes`, gravado no modelo */
const CANAL: Record<Tendao, Record<Perna, number>> = {
  aquiles: { esquerdo: 0, direito: 1 },
  patelar: { esquerdo: 2, direito: 3 },
}
/** A sola do modelo fica um pouco abaixo de zero */
const CHAO = -0.008
/** Acima disso a diferença de nitidez não aparece, e o custo sobe rápido */
const DENSIDADE_MAXIMA = 2

export interface Regiao {
  x: number
  y: number
  largura: number
  altura: number
}

const novaCamera = (abertura: number) => new PerspectiveCamera(abertura, 1, 0.1, 20)

function apontar(camera: PerspectiveCamera, { de, para }: { de: V3; para: V3 }, espelho: number) {
  camera.position.set(de[0] * espelho, de[1], de[2])
  camera.lookAt(para[0] * espelho, para[1], para[2])
}

function novoBloco(largura: number, altura: number, fundo: number) {
  const bloco = new Mesh(new BoxGeometry(largura, altura, fundo), new MeshStandardMaterial({ color: 0xaab4ae, emissive: 0x59625d, roughness: 1 }))
  bloco.receiveShadow = true
  return bloco
}

/** Osso que cada peça acompanha */
const OSSO: Record<NonNullable<Peca['preso']>, string> = { joelho: 'calf', pe: 'foot', tronco: 'spine_03' }

function novaPeca({ forma, tamanho: [x, y, z], almofada }: Peca) {
  const geometria = forma === 'rolo' ? new CylinderGeometry(y / 2, y / 2, x, 20).rotateZ(Math.PI / 2) : new BoxGeometry(x, y, z)
  const cores = almofada ? { color: 0x3f4a50, emissive: 0x10161a } : { color: 0x8d989d, emissive: 0x353d42 }
  const peca = new Mesh(geometria, new MeshStandardMaterial({ ...cores, roughness: 1 }))
  peca.castShadow = true
  return peca
}

function descartar(malha: Mesh) {
  malha.geometry.dispose()
  for (const material of [malha.material].flat()) {
    for (const valor of Object.values(material)) if (valor instanceof Texture) valor.dispose()
    material.dispose()
  }
}

export class Palco {
  private renderer: WebGLRenderer
  private cena = new Scene()
  private camera = novaCamera(24)
  private lupa = novaCamera(24)
  private sol = new DirectionalLight(0xffffff, 2.4)
  private parede = novoBloco(0.9, 2, 0.04)
  /** Medidas de 1 m, esticadas em cada exercício */
  private degrau = novoBloco(0.9, 1, 1)
  private pecas: { malha: Mesh; dados: Peca }[] = []
  private corpo: Mesh | null = null
  private esqueleto: Esqueleto
  private movimento: Movimento | null = null
  private apoio: Perna = 'direito'
  private nivel = -1
  private regioes: { corpo: Regiao; lupa: Regiao | null } | null = null

  static async criar(alvo: HTMLElement): Promise<Palco> {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const { scene } = await loader.loadAsync(MODELO)
    return new Palco(alvo, scene)
  }

  private constructor(alvo: HTMLElement, boneco: Object3D) {
    // Um canvas novo por palco: o antigo não volta a funcionar depois de `fechar`
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, DENSIDADE_MAXIMA))
    this.renderer.shadowMap.enabled = true
    this.renderer.setScissorTest(true)
    const canvas = this.renderer.domElement
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
    canvas.addEventListener('webglcontextrestored', () => this.desenhar())
    alvo.append(canvas)

    const { sol } = this
    sol.castShadow = true
    sol.shadow.mapSize.set(1024, 1024)
    sol.shadow.radius = 6
    sol.shadow.bias = -0.0005
    sol.shadow.normalBias = 0.01
    Object.assign(sol.shadow.camera, { left: -1.3, right: 1.3, top: 1.6, bottom: -1.3, near: 0.5, far: 8 })

    const chao = new Mesh(new PlaneGeometry(6, 6), new ShadowMaterial({ opacity: 0.18 }))
    chao.rotation.x = -Math.PI / 2
    chao.position.y = CHAO
    chao.receiveShadow = true

    boneco.traverse((o) => {
      if (!(o instanceof Mesh)) return
      o.castShadow = true
      // O contorno do modelo parado não vale para as poses
      o.frustumCulled = false
      if (o.geometry.hasAttribute('_tendoes')) this.corpo = o
    })
    this.cena.add(new HemisphereLight(0xffffff, 0x7d8a84, 1.7), sol, chao, this.parede, this.degrau, boneco)
    this.esqueleto = new Esqueleto(boneco)
  }

  /** Troca de exercício. `perna` só existe quando é uma por vez; `lados` são os que ganham destaque. */
  mostrar(movimento: Movimento, tendao: Tendao, lados: Perna[], perna: Perna | null) {
    this.movimento = movimento
    this.nivel = -1
    this.apoio = perna ?? 'direito'
    // A perna de apoio fica sempre do lado da câmera
    const espelho = this.apoio === 'esquerdo' ? -1 : 1
    this.sol.position.set(-1.4 * espelho, 4, 1)
    const { parede, degrau } = movimento
    this.parede.visible = parede != null
    if (parede != null) this.parede.position.set(0, 1 + CHAO, parede + Math.sign(parede) * 0.02)
    this.degrau.visible = degrau != null
    if (degrau) {
      this.degrau.scale.set(1, degrau.altura, degrau.ate - degrau.de)
      this.degrau.position.set(0, degrau.altura / 2 + CHAO, (degrau.de + degrau.ate) / 2)
    }
    for (const { malha } of this.pecas) {
      malha.removeFromParent()
      descartar(malha)
    }
    this.pecas = (movimento.pecas ?? []).map((dados) => ({ dados, malha: novaPeca(dados) }))
    for (const { malha, dados } of this.pecas) {
      malha.position.set(dados.posicao[0] * espelho, dados.posicao[1], dados.posicao[2])
      malha.rotation.x = MathUtils.degToRad(dados.giro ?? 0)
      this.cena.add(malha)
    }
    apontar(this.camera, movimento.camera, espelho)
    if (movimento.lupa) apontar(this.lupa, movimento.lupa, espelho)
    this.destacar(lados.map((lado) => CANAL[tendao][lado]))
  }

  private destacar(canais: number[]) {
    if (!this.corpo) return
    const pesos = this.corpo.geometry.getAttribute('_tendoes')
    const cores = new Float32Array(pesos.count * 3)
    const cor = new Color()
    for (let i = 0; i < pesos.count; i++) {
      const peso = Math.max(0, ...canais.map((c) => pesos.getComponent(i, c)))
      cor.copy(NEUTRO).lerp(DESTAQUE, peso).toArray(cores, i * 3)
    }
    this.corpo.geometry.setAttribute('color', new BufferAttribute(cores, 3))
    const material = this.corpo.material as MeshStandardMaterial
    material.vertexColors = true
    material.needsUpdate = true
  }

  /** `corpo` e `lupa` são as áreas do canvas, em pixels da tela, a partir do canto de cima */
  redimensionar(largura: number, altura: number, corpo: Regiao, lupa: Regiao | null) {
    this.renderer.setSize(largura, altura, false)
    this.regioes = { corpo, lupa }
    this.desenhar()
  }

  posicionar(nivel: number) {
    if (!this.movimento || Math.abs(nivel - this.nivel) < 1e-4) return
    this.nivel = nivel
    this.esqueleto.aplicar(this.movimento.pose(nivel), this.apoio)
    this.acompanhar()
    this.desenhar()
  }

  /** Leva as peças presas ao corpo para onde ele foi */
  private acompanhar() {
    const lado = this.apoio === 'esquerdo' ? 'l' : 'r'
    const espelho = lado === 'l' ? -1 : 1
    for (const { malha, dados } of this.pecas) {
      if (!dados.preso) continue
      const osso = dados.preso === 'tronco' ? OSSO.tronco : `${OSSO[dados.preso]}_${lado}`
      const giro = this.esqueleto.giro(osso)
      const [x, y, z] = dados.posicao
      if (dados.nivelada) giro.identity()
      malha.position.set(x * espelho, y, z).applyQuaternion(giro).add(this.esqueleto.posicao(osso))
      malha.quaternion.setFromAxisAngle(EIXO_X, MathUtils.degToRad(dados.giro ?? 0)).premultiply(giro)
    }
  }

  private desenhar() {
    if (!this.regioes || this.nivel < 0) return
    const { corpo, lupa } = this.regioes
    this.desenharEm(corpo, this.camera)
    if (!lupa || !this.movimento?.lupa) return
    const { visible } = this.parede
    this.parede.visible = false
    this.desenharEm(lupa, this.lupa)
    this.parede.visible = visible
  }

  private desenharEm({ x, y, largura, altura }: Regiao, camera: PerspectiveCamera) {
    const base = this.renderer.domElement.clientHeight - y - altura
    this.renderer.setViewport(x, base, largura, altura)
    this.renderer.setScissor(x, base, largura, altura)
    camera.aspect = largura / altura
    camera.updateProjectionMatrix()
    this.renderer.render(this.cena, camera)
  }

  fechar() {
    this.cena.traverse((o) => {
      if (o instanceof Mesh) descartar(o)
    })
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    this.renderer.domElement.remove()
  }
}
