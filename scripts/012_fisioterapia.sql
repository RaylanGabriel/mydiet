-- Área de fisioterapia: planos por tendão, sessões feitas e check-in da manhã.
-- O catálogo de exercícios e fases fica no código (lib/fisio-catalogo.ts); aqui só o que é da pessoa.

-- Um plano por tendão. `local_dor` só existe no Aquiles: muda os exercícios permitidos.
CREATE TABLE IF NOT EXISTS public.fisio_planos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tendao TEXT NOT NULL CHECK (tendao IN ('patelar', 'aquiles')),
  local_dor TEXT CHECK (local_dor IN ('meio', 'insercao')),
  lado TEXT NOT NULL CHECK (lado IN ('esquerdo', 'direito', 'ambos')),
  fase SMALLINT NOT NULL DEFAULT 1 CHECK (fase BETWEEN 1 AND 5),
  fase_iniciada_em DATE NOT NULL,
  -- Início da fase de força: define a semana da progressão de séries e repetições
  forca_iniciada_em DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, tendao),
  CHECK ((tendao = 'aquiles') = (local_dor IS NOT NULL))
);

-- Sessões feitas. `itens` e `dores` são listas gravadas junto com a sessão, em um único insert.
--   itens: [{ exercicio, nome, tendao, tipo, series, carga_kg }]
--   dores: [{ tendao, lado, durante, depois }]  (0 a 10; `depois` = 1 hora depois, opcional)
CREATE TABLE IF NOT EXISTS public.fisio_sessoes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  onde TEXT NOT NULL CHECK (onde IN ('casa', 'academia')),
  iniciado_em TIMESTAMPTZ NOT NULL,
  finalizado_em TIMESTAMPTZ NOT NULL,
  itens JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(itens) = 'array'),
  dores JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(dores) = 'array'),
  observacao TEXT CHECK (char_length(observacao) <= 500)
);

CREATE INDEX IF NOT EXISTS idx_fisio_sessoes_user_data ON public.fisio_sessoes (user_id, data DESC);

-- Um registro por dia, tendão e perna. `teste` = dor em um agachamento com uma perna só (patelar).
CREATE TABLE IF NOT EXISTS public.fisio_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  data DATE NOT NULL,
  tendao TEXT NOT NULL CHECK (tendao IN ('patelar', 'aquiles')),
  lado TEXT NOT NULL CHECK (lado IN ('esquerdo', 'direito')),
  dor SMALLINT CHECK (dor BETWEEN 0 AND 10),
  rigidez_min SMALLINT CHECK (rigidez_min BETWEEN 0 AND 240),
  teste SMALLINT CHECK (teste BETWEEN 0 AND 10),
  UNIQUE (user_id, data, tendao, lado)
);

ALTER TABLE public.fisio_planos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fisio_sessoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fisio_checkins ENABLE ROW LEVEL SECURITY;

-- Cada pessoa só vê e altera o que é dela
DROP POLICY IF EXISTS "fisio_planos_own" ON public.fisio_planos;
CREATE POLICY "fisio_planos_own" ON public.fisio_planos FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "fisio_sessoes_own" ON public.fisio_sessoes;
CREATE POLICY "fisio_sessoes_own" ON public.fisio_sessoes FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "fisio_checkins_own" ON public.fisio_checkins;
CREATE POLICY "fisio_checkins_own" ON public.fisio_checkins FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.fisio_planos, public.fisio_sessoes, public.fisio_checkins TO authenticated;
