export type Preset = 'production' | 'demo';

export const PRESETS: Record<Preset, { name: string; description: string }> = {
  production: {
    name: 'Producción',
    description: 'Schema + RLS + 68 técnicas. Sin usuarios ni datos de prueba.',
  },
  demo: {
    name: 'Demo',
    description: 'Todo + usuario test (support@mymatnotes.com / REDACTED_TEST_PASSWORD) + 15 sesiones + sparring + peso + competiciones',
  },
};
