import catalogData from '../../data/catalog.json';
import businessData from '../../data/business.json';
import { indexCatalog, type CatalogData } from '../domain/catalog';
import type { BusinessConfig } from '../application/orderSession';
import type { Schedule } from '../domain/schedule';

export const catalog = indexCatalog(catalogData as CatalogData);
export const schedule: Schedule = businessData.schedule;
export const nequi = businessData.nequi;
export const home = businessData.home;
export const tagline = businessData.tagline;
export const noteMaxLength = businessData.noteMaxLength;
export const privacyUrl = businessData.legal.privacyNoticeUrl;

export const business: BusinessConfig = {
  name: businessData.name,
  whatsappNumber: businessData.whatsapp.number,
  privacyNoticeVersion: businessData.legal.privacyNoticeVersion,
  waUrlMaxLength: businessData.waUrlMaxLength,
  tipPercents: businessData.tipPercents,
  tables: businessData.tables,
};
