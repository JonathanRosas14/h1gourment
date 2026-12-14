import catalogData from '../data/catalog.json';
import { indexCatalog } from '../src/domain/catalog';

export const catalog = indexCatalog(catalogData);
