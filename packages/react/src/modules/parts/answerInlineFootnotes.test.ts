// Star ratings and footnote asterisks written after a letter, a digit, a currency sign or `%` and before non-opening
// punctuation stay literal text, inside bold words too, while italic words and CJK quoted titles still turn italic.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inlineRuns } from './answerInline.ts';
import type { InlineRun } from './answerInline.ts';

const plain = (text: string): InlineRun => ({ kind: 'text', text });
const em = (...runs: InlineRun[]): InlineRun => ({ kind: 'em', runs });
const strong = (...runs: InlineRun[]): InlineRun => ({ kind: 'strong', runs });

test('star ratings and footnote asterisks before punctuation stay text, while italic words turn italic', () => {
  const literal = [
    'We have 3*, 4* and 5* hotels in Nice.',
    '3*/4* hotels, (3*) and (4*), and a 4*-rated and 5*-rated hotel.',
    'Sizes S*, M* and L are sold out.',
    'Standard 10 EUR*, express 15 EUR*. *Excluding VAT.',
    'Standard 10 €*, express 15 €*. *Hors TVA.',
    'Prices: 10%*, 20%*.',
    '价格 100 元*，200 元*。',
    'فنادق 3*، 4* و 5*',
  ];
  for (const line of literal) {
    assert.deepEqual(inlineRuns(line), [plain(line)], line);
  }
  assert.deepEqual(inlineRuns('This is *italic* text.'), [
    plain('This is '), em(plain('italic')), plain(' text.'),
  ]);
  assert.deepEqual(inlineRuns('*10 EUR*, *15 EUR* and *10 €*, *15 €*.'), [
    em(plain('10 EUR')), plain(', '), em(plain('15 EUR')), plain(' and '),
    em(plain('10 €')), plain(', '), em(plain('15 €')), plain('.'),
  ]);
  assert.deepEqual(inlineRuns('(*italic*) and *"quoted"*'), [
    plain('('), em(plain('italic')), plain(') and '), em(plain('"quoted"')),
  ]);
  assert.deepEqual(inlineRuns('请看*《海底两万里》*这本书，再看*《神秘岛》*'), [
    plain('请看'), em(plain('《海底两万里》')), plain('这本书，再看'), em(plain('《神秘岛》')),
  ]);
  assert.deepEqual(inlineRuns('これは*「重要」*です'), [
    plain('これは'), em(plain('「重要」')), plain('です'),
  ]);
  assert.deepEqual(inlineRuns('**We have 3*, 4* and 5* hotels at 10 €*, 15 €* (10%*, 20%*)**'), [
    strong(plain('We have 3*, 4* and 5* hotels at 10 €*, 15 €* (10%*, 20%*)')),
  ]);
  assert.deepEqual(inlineRuns('**请看*《海底两万里》*这本书**'), [
    strong(plain('请看'), em(plain('《海底两万里》')), plain('这本书')),
  ]);
});
