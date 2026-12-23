import { WebConfig } from '../types';

const DEFAULT_SITE_URL = 'https://vvnxomchieu.vercel.app';
const DEFAULT_DESCRIPTION = 'Câu lạc bộ Vovinam Xóm Chiếu tại Quận 4, TP.HCM: lịch tập, huấn luyện viên, giải đấu, thành tích, tin tức và đăng ký tập luyện.';

const absoluteUrl = (value: string | undefined, siteUrl: string) => {
  const source = value?.trim() || '/logo-sharp.png';
  try {
    return new URL(source, `${siteUrl}/`).href;
  } catch {
    return `${siteUrl}/logo-sharp.png`;
  }
};

const setMeta = (selector: string, attribute: 'name' | 'property', key: string, content: string) => {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
};

const normalizeSameAs = (values: Array<string | undefined>) => values
  .map(value => value?.trim() || '')
  .filter(value => /^https:\/\//i.test(value))
  .filter(value => !/facebook\.com\/share/i.test(value));

export const updateSeoMetadata = (config: WebConfig) => {
  const siteUrl = window.location.hostname.endsWith('vercel.app')
    ? window.location.origin
    : DEFAULT_SITE_URL;
  const canonicalUrl = `${siteUrl}/`;
  const title = config.seoTitle?.trim() || 'CLB Vovinam Xóm Chiếu - Việt Võ Đạo Quận 4';
  const description = config.seoDescription?.trim() || DEFAULT_DESCRIPTION;
  const image = absoluteUrl(config.logo, siteUrl);

  setMeta('meta[name="description"]', 'name', 'description', description);
  setMeta('meta[property="og:title"]', 'property', 'og:title', title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  setMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  setMeta('meta[property="og:image"]', 'property', 'og:image', image);
  setMeta('meta[property="og:image:alt"]', 'property', 'og:image:alt', `Logo ${config.clbName || 'Vovinam Xóm Chiếu'}`);
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', image);

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = canonicalUrl;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'SportsActivityLocation',
    '@id': `${canonicalUrl}#club`,
    name: config.clbName?.trim() || 'Vovinam Việt Võ Đạo Xóm Chiếu',
    alternateName: ['Vovinam Xóm Chiếu', 'CLB Vovinam Xóm Chiếu Quận 4'],
    url: canonicalUrl,
    logo: image,
    image,
    description,
    telephone: config.phone?.trim(),
    email: config.email?.trim(),
    address: {
      '@type': 'PostalAddress',
      streetAddress: config.address?.trim(),
      addressLocality: 'Phường Xóm Chiếu',
      addressRegion: 'Thành phố Hồ Chí Minh',
      addressCountry: 'VN',
    },
    areaServed: ['Phường Xóm Chiếu', 'Quận 4', 'Thành phố Hồ Chí Minh'],
    sameAs: normalizeSameAs([config.facebook, config.instagram, config.threads, config.tiktok]),
  };

  let script = document.getElementById('local-business-schema') as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'local-business-schema';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(schema).replace(/</g, '\\u003c');
};
