// Star ratings and footnote asterisks written after a letter or a digit and before punctuation stay literal text,
// inside bold words too, while italic words still turn italic.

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
    'Sizes S*, M* and L are sold out.',
    'Standard 10 EUR*, express 15 EUR*. *Excluding VAT.',
    '价格 100 元*，200 元*。',
    'فنادق 3*، 4* و 5*',
  ];
  for (const line of literal) {
    assert.deepEqual(inlineRuns(line), [plain(line)], line);
  }
  assert.deepEqual(inlineRuns('This is *italic* text.'), [
    plain('This is '), em(plain('italic')), plain(' text.'),
  ]);
  assert.deepEqual(inlineRuns('*10 EUR*, *15 EUR*.'), [
    em(plain('10 EUR')), plain(', '), em(plain('15 EUR')), plain('.'),
  ]);
  assert.deepEqual(inlineRuns('(*italic*) and *"quoted"*'), [
    plain('('), em(plain('italic')), plain(') and '), em(plain('"quoted"')),
  ]);
  assert.deepEqual(inlineRuns('**We have 3*, 4* and 5* hotels**'), [
    strong(plain('We have 3*, 4* and 5* hotels')),
  ]);
});
