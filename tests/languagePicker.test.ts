import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import LanguagePicker from '../src/components/LanguagePicker';
import Header from '../src/components/Header';
import { initialWebConfig } from '../src/initialData';

function assertLanguageFlags(html: string, language: 'vi' | 'en') {
  const buttons = html.match(/<button\b[\s\S]*?<\/button>/g) ?? [];
  const trigger = buttons.find(button => button.includes(`(${language.toUpperCase()})`));
  assert.ok(trigger?.includes('aria-expanded="false"'));
  for (const [code, color] of [['vi', '#da251d'], ['en', '#012169']]) {
    const choices = buttons.filter(button => button.includes(`lang="${code}"`));
    assert.equal(choices.length, 1, `Expected one language option for ${code}`);
    assert.ok(choices[0].includes(`aria-pressed="${code === language}"`));
    for (const button of code === language ? [trigger, ...choices] : choices) {
      assert.ok(button?.match(/<svg\b[\s\S]*?<\/svg>/g)?.some(svg =>
        svg.includes(`fill="${color}"`) && !/class="[^"]*\bhidden\b/.test(svg)
      ), `Missing visible SVG flag for ${code}`);
    }
  }
}

for (const language of ['vi', 'en'] as const) {
  test(`language flags and selected option for ${language}`, () => {
    const html = renderToStaticMarkup(createElement(LanguagePicker, {
      language, disabled: false, onChange: () => {}, onOpen: () => {}
    }));
    assertLanguageFlags(html, language);
  });
}

const renderPublicHeader = () => renderToStaticMarkup(createElement(Header, {
    isAdmin: false, setIsAdmin: () => {}, webConfig: initialWebConfig,
    onDownloadZip: () => {}, isDownloading: false
}));

test('the actual public header includes both flag choices, not a text-only language select', () => {
  const html = renderPublicHeader();
  assert.doesNotMatch(html, /<option\b[^>]*value="(?:vi|en)"/);
  assertLanguageFlags(html, 'vi');
});

test('the language button is visible before the closed mobile menu without browser storage', () => {
  const html = renderPublicHeader();
  const picker = html.indexOf('Chọn ngôn ngữ (VI)');
  const categories = html.indexOf('Mở danh mục');
  assert.ok(picker > 0 && categories > picker);
  assert.doesNotMatch(html.slice(html.lastIndexOf('<div', picker), picker), /\bhidden\b/);
});
