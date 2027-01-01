import type { Kit } from '../render/kit';
import { carouselModels } from './arrivals-carousel';

/** Own objects of chapter 1, drawn by name: things use them with `model: 'name'`. */
export const models: Record<string, () => Kit> = { ...carouselModels };
