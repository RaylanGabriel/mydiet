'use client'

import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { getUserId } from '@/lib/supabase/get-user-id'
import { useProfile } from '@/hooks/use-profile'
import { compressImage } from '@/lib/image-utils'
import { leaveApp } from '@/lib/session'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldGroup, Field, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import Link from 'next/link'
import { Camera, LogOut, Save, User, Droplets, Flame, Target, ChevronRight, GlassWater, Palette } from 'lucide-react'
import { InstallAppCard } from '@/components/install-app-card'
import { ThemeToggle } from '@/components/theme-toggle'
import { ThemeColorPicker, ThemePreview } from '@/components/theme-color-picker'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

const WATER_STEP_PRESETS = [150, 200, 250, 300, 500, 1000]

export default function PerfilPage() {
  const photoInputRef = useRef<HTMLInputElement>(null)
  const { profile, isLoading, updateProfile } = useProfile()
  const [nome, setNome] = useState('')
  const [metaCalorias, setMetaCalorias] = useState('2000')
  const [metaAgua, setMetaAgua] = useState('2500')
  const [aguaPorCopo, setAguaPorCopo] = useState(250)
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    if (profile) {
      setNome(profile.nome || '')
      setMetaCalorias(String(profile.meta_calorias_diarias || 2000))
      setMetaAgua(String(profile.meta_agua_ml || 2500))
      setAguaPorCopo(profile.agua_por_copo_ml || 250)
    }
  }, [profile])

  const toques = aguaPorCopo >= 50 ? Math.ceil((parseInt(metaAgua) || 0) / aguaPorCopo) : 0

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    if (aguaPorCopo < 50 || aguaPorCopo > 2000) {
      toast.error('Quantidade por toque inválida', {
        description: 'Escolha um valor entre 50 ml e 2000 ml.',
      })
      return
    }

    setSaving(true)
    try {
      await updateProfile({
        nome,
        meta_calorias_diarias: parseInt(metaCalorias),
        meta_agua_ml: parseInt(metaAgua),
        agua_por_copo_ml: aguaPorCopo,
      })
      toast.success('Perfil atualizado!')
    } catch (error) {
      console.error('Error saving profile:', error)
      const message = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? '')
      toast.error('Não foi possível salvar', {
        description: message.includes('agua_por_copo_ml')
          ? 'Execute o script scripts/005_profile_water_step.sql no SQL Editor do Supabase.'
          : message === 'Sessão expirada'
            ? 'Sua sessão expirou. Entre novamente.'
            : 'Tente novamente em instantes.',
      })
    } finally {
      setSaving(false)
    }
  }

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setUploadingPhoto(true)
    setPhotoError(null)
    try {
      const compressed = await compressImage(file, 512, 0.82)
      const supabase = createClient()
      const userId = await getUserId()
      if (!userId) throw new Error('Faça login novamente para atualizar sua foto.')

      const path = `${userId}/avatar.jpg`
      const { error: uploadError } = await supabase.storage
        .from('profile-avatars')
        .upload(path, compressed, { upsert: true, contentType: 'image/jpeg' })
      if (uploadError) {
        if (uploadError.message.toLowerCase().includes('bucket not found')) {
          throw new Error('O armazenamento de fotos ainda não foi configurado. Execute o script scripts/004_profile_avatar_storage.sql no SQL Editor do Supabase.')
        }
        throw uploadError
      }

      const { data } = supabase.storage.from('profile-avatars').getPublicUrl(path)
      await updateProfile({ foto_perfil_url: `${data.publicUrl}?v=${Date.now()}` })
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Não foi possível atualizar sua foto.')
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handleSignOut = async () => {
    setSigningOut(true)
    const supabase = createClient()
    const { error } = await supabase.auth.signOut()
    if (error) {
      // A sessão continua ativa: ir para o login daria a impressão errada
      toast.error('Não foi possível sair', { description: 'Verifique sua conexão e tente novamente.' })
      setSigningOut(false)
      return
    }
    leaveApp()
  }

  if (isLoading) {
    return (
      <div role="status" className="mx-auto w-full max-w-lg flex-1 space-y-6 px-4 pt-6">
        <span className="sr-only">Carregando...</span>
        <div className="flex items-center gap-4">
          <Skeleton className="size-20 rounded-full" />
          <Skeleton className="h-12 flex-1" />
        </div>
        <Skeleton className="h-9" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col">
      <header className="px-4 pt-6">
        <div className="mx-auto flex max-w-lg items-center gap-4">
          <button
            type="button"
            disabled={uploadingPhoto}
            onClick={() => photoInputRef.current?.click()}
            aria-label={profile?.foto_perfil_url ? 'Trocar foto' : 'Adicionar foto'}
            className="toque relative shrink-0 rounded-full"
          >
            <Avatar className="size-20">
              <AvatarImage src={profile?.foto_perfil_url ?? undefined} alt="" />
              <AvatarFallback className="bg-secondary text-secondary-foreground">
                <User className="size-9" aria-hidden="true" />
              </AvatarFallback>
            </Avatar>
            <span className="absolute -right-0.5 -bottom-0.5 flex size-8 items-center justify-center rounded-full border-2 border-background bg-primary text-primary-foreground">
              {uploadingPhoto ? <Spinner className="size-4" /> : <Camera className="size-4" aria-hidden="true" />}
            </span>
          </button>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-label="Escolher foto de perfil da galeria"
            onChange={handlePhotoChange}
          />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight">{profile?.nome || 'Seu perfil'}</h1>
            <p className="text-sm tabular-nums text-muted-foreground">
              {(profile?.meta_calorias_diarias || 2000).toLocaleString('pt-BR')} kcal e{' '}
              {((profile?.meta_agua_ml || 2500) / 1000).toLocaleString('pt-BR')} L de água por dia
            </p>
          </div>
        </div>
        {photoError && (
          <p className="mx-auto mt-3 max-w-lg text-sm text-destructive" role="alert">
            {photoError}
          </p>
        )}
      </header>

      {/* Content */}
      <main className="flex-1 px-4 py-6">
        <Tabs defaultValue="perfil" className="max-w-lg mx-auto gap-6">
          <TabsList className="grid h-12 w-full grid-cols-2 rounded-xl p-1">
            <TabsTrigger value="perfil" className="rounded-lg">
              <User className="h-4 w-4" aria-hidden="true" />
              Perfil
            </TabsTrigger>
            <TabsTrigger value="tema" className="rounded-lg">
              <Palette className="h-4 w-4" aria-hidden="true" />
              Tema
            </TabsTrigger>
          </TabsList>

          <TabsContent value="tema" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Modo</CardTitle>
                <CardDescription>Claro, escuro ou seguir o sistema do celular</CardDescription>
              </CardHeader>
              <CardContent>
                <ThemeToggle />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Cor do app</CardTitle>
                <CardDescription>A cor muda na hora e fica salva neste aparelho</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <ThemeColorPicker />
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Prévia</p>
                  <ThemePreview />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="perfil" className="space-y-6">
          <Link
            href="/plano"
            className="flex items-center gap-3 rounded-2xl border border-primary/40 bg-primary/10 p-4 transition-colors hover:bg-primary/15"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <Target className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="flex-1">
              <span className="block text-sm font-semibold text-foreground">Dados corporais e plano</span>
              <span className="block text-xs text-muted-foreground">
                Peso, altura, objetivo e sugestões de dieta e treino
              </span>
            </span>
            <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          </Link>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Suas metas</CardTitle>
              <CardDescription>
                Valem para todos os dias
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="nome">Nome</FieldLabel>
                    <Input
                      id="nome"
                      type="text"
                      placeholder="Seu nome"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="metaCalorias">
                      <span className="flex items-center gap-2">
                        <Flame className="w-4 h-4 text-orange-500" />
                        Calorias por dia (kcal)
                      </span>
                    </FieldLabel>
                    <Input
                      id="metaCalorias"
                      type="number"
                      placeholder="2000"
                      inputMode="numeric"
                      required
                      value={metaCalorias}
                      onChange={(e) => setMetaCalorias(e.target.value)}
                      min={1000}
                      max={5000}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Recomendado: 1500-2500 kcal para adultos
                    </p>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="metaAgua">
                      <span className="flex items-center gap-2">
                        <Droplets className="w-4 h-4 text-blue-500" />
                        Água por dia (ml)
                      </span>
                    </FieldLabel>
                    <Input
                      id="metaAgua"
                      type="number"
                      placeholder="2500"
                      inputMode="numeric"
                      required
                      value={metaAgua}
                      onChange={(e) => setMetaAgua(e.target.value)}
                      min={1000}
                      max={5000}
                      step={50}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Recomendado: 2000-3000 ml (2-3 litros) por dia
                    </p>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="aguaPorCopo">
                      <span className="flex items-center gap-2">
                        <GlassWater className="w-4 h-4 text-blue-500" />
                        Quantidade por toque (ml)
                      </span>
                    </FieldLabel>
                    <div className="grid grid-cols-3 gap-2" role="group" aria-label="Valores sugeridos">
                      {WATER_STEP_PRESETS.map((ml) => (
                        <button
                          key={ml}
                          type="button"
                          onClick={() => setAguaPorCopo(ml)}
                          aria-pressed={aguaPorCopo === ml}
                          className={cn(
                            'rounded-lg py-2 text-sm font-medium transition-colors',
                            aguaPorCopo === ml
                              ? 'bg-blue-500 text-white'
                              : 'bg-muted hover:bg-muted/80 text-foreground',
                          )}
                        >
                          {ml >= 1000 ? `${ml / 1000}L` : `${ml}ml`}
                        </button>
                      ))}
                    </div>
                    <Input
                      id="aguaPorCopo"
                      type="number"
                      inputMode="numeric"
                      placeholder="Outro valor"
                      value={aguaPorCopo || ''}
                      onChange={(e) => setAguaPorCopo(parseInt(e.target.value) || 0)}
                      min={50}
                      max={2000}
                      className="mt-2"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Quanto de água é somado cada vez que você toca no + na tela inicial
                      {toques > 0
                        ? ` (${toques} ${toques === 1 ? 'vez' : 'vezes'} para bater a meta)`
                        : ''}
                      .
                    </p>
                  </Field>
                </FieldGroup>

                <Button type="submit" className="w-full mt-6" disabled={saving}>
                  {saving ? <Spinner className="mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                  {saving ? 'Salvando...' : 'Salvar alterações'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <InstallAppCard />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Conta</CardTitle>
            </CardHeader>
            <CardContent>
              <Button
                variant="destructive"
                className="w-full"
                onClick={handleSignOut}
                disabled={signingOut}
              >
                {signingOut ? <Spinner className="mr-2" /> : <LogOut className="w-4 h-4 mr-2" />}
                {signingOut ? 'Saindo...' : 'Sair da conta'}
              </Button>
            </CardContent>
          </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  )
}
