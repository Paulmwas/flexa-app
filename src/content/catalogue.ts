import type { Catalogue } from '@/engine/types';

import raw from './catalogue.v1.json';

/** The bundled exercise catalogue (validated by __tests__/catalogue-test.ts). */
export const catalogue = raw as Catalogue;
