import { BrandProfile } from '../models/brand-content.model';

export const BRAND_PROFILES: Record<'maryann' | 'victor', BrandProfile> = {
  maryann: {
    key: 'maryann',
    path: '/dr-maryann',
    name: 'Dr. Maryann Lawani',
    role: 'Contributor',
    tagline: '',
    introduction: '',
    aboutTitle: '',
    about: '',
    topics: [],
    theme: 'sage',
    portraitUrl: '/images/maryann-editorial-photo.jpg',
    portraitAlt: 'Editorial photograph',
  },
  victor: {
    key: 'victor',
    path: '/victor',
    name: 'Victor Lawani',
    role: 'Contributor',
    tagline: '',
    introduction: '',
    aboutTitle: '',
    about: '',
    topics: [],
    theme: 'plum',
    portraitUrl: '/images/victor-editorial-photo.jpg',
    portraitAlt: 'Editorial photograph',
  },
};
