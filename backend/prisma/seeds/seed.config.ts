export type Preset = 'production' | 'demo';

export const PRESETS: Record<Preset, { name: string; description: string }> = {
  production: {
    name: 'Producción',
    description: 'Schema + RLS + 68 técnicas. Sin usuarios ni datos de prueba.',
  },
  demo: {
    name: 'Demo',
    description: 'Datos de demo (15 sesiones, sparring, peso y competiciones) sobre el primer usuario existente en auth.users. Crea tu propio usuario antes de ejecutarlo.',
  },
};
