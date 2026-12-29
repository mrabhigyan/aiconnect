// Checks that `heldAddresses` flags the address fields of a tool's JSON result that `validateAnswer` holds back, and
// that rewriting each flagged field to its suggested `write` spelling lets the answer pass the guard.

import assert from 'node:assert/strict';
import test from 'node:test';
import { validateAnswer } from '../../../../../packages/core/src/guards/index.ts';
import { heldAddresses } from './heldAddresses.mjs';

const mayRepeat = (text, result) => validateAnswer(text, { toolResults: [JSON.stringify(result)] }).ok;

const HELD_FIELDS = [
  ['www.maison-lena.example', 'https://www.maison-lena.example'],
  ['www.shop.example/menu?day=1', 'https://www.shop.example/menu?day=1'],
  ['HTTPS://shop.example/menu', 'https://shop.example/menu'],
  [' https://shop.example/menu ', 'https://shop.example/menu'],
  ['//shop.example/menu', 'https://shop.example/menu'],
  ['booking.maison-lena.fr', 'https://booking.maison-lena.fr'],
  ['maison-lena.fr/menu?day=1', 'https://maison-lena.fr/menu?day=1'],
  [' hello@shop.example ', 'hello@shop.example'],
  ['mailto:hello@shop.example', 'hello@shop.example'],
  ['MAILTO:hello@shop.example?subject=Order', 'hello@shop.example'],
];

for (const [field, write] of HELD_FIELDS) {
  test(`${JSON.stringify(field)} is flagged with a spelling validateAnswer accepts`, () => {
    const before = { shops: [{ name: 'Maison Lena', contact: field }] };
    const after = { shops: [{ name: 'Maison Lena', contact: write }] };
    assert.deepEqual(heldAddresses(JSON.stringify(before)), [{ field, write }]);
    assert.equal(mayRepeat(`Here it is: ${field.trim()}`, before), false);
    assert.equal(mayRepeat(`Here it is: ${write}`, after), true);
  });
}

test('mailto with a query passes both as plain email and as a Markdown mailto link once rewritten', () => {
  const after = { email: 'hello@shop.example' };
  assert.equal(mayRepeat('Email [us](mailto:hello@shop.example?subject=Order).', after), true);
});

test('duplicate held fields across records are reported once in order', () => {
  const text = JSON.stringify([
    { website: 'www.shop.example' },
    { website: 'www.shop.example', backup: 'mailto:help@shop.example' },
  ]);
  assert.deepEqual(heldAddresses(text), [
    { field: 'www.shop.example', write: 'https://www.shop.example' },
    { field: 'mailto:help@shop.example', write: 'help@shop.example' },
  ]);
});

test('fields the answer guard already accepts or does not read as addresses are left alone', () => {
  const allowed = {
    website: 'https://www.shop.example',
    httpSite: 'http://shop.example/menu',
    email: 'hello@shop.example',
    idnEmail: 'contact@boutique.рф',
    phone: '+33 1 23 45 67 89',
    path: '/menu',
    twoLabelHost: 'shop.com',
    exampleHost: 'shop.example',
    fileThreeLabels: 'README.en.md',
    fileLineAnchor: 'main.py#L12',
    sku: 'www.',
    bareWord: 'www',
    id: 42,
    empty: null,
  };
  assert.deepEqual(heldAddresses(JSON.stringify(allowed)), []);
  for (const [key, value] of Object.entries(allowed)) {
    if (typeof value === 'string') {
      assert.equal(mayRepeat(`Value: ${value}`, allowed), true, key);
    }
  }
});

test('non-object JSON, malformed URLs, dotless mailto, and addresses inside prose stay unflagged', () => {
  assert.deepEqual(heldAddresses('www.shop.example'), []);
  assert.deepEqual(heldAddresses(JSON.stringify('www.shop.example')), []);
  assert.deepEqual(heldAddresses('null'), []);
  assert.deepEqual(heldAddresses('42'), []);
  assert.deepEqual(heldAddresses(JSON.stringify({ badPort: 'www.foo.bar:99999' })), []);
  assert.deepEqual(heldAddresses(JSON.stringify({ badIpv6: 'HTTPS://[bad.example' })), []);
  assert.deepEqual(heldAddresses(JSON.stringify({ localMail: 'mailto:hello@localhost' })), []);
  assert.deepEqual(heldAddresses(JSON.stringify({ review: 'Better prices on www.other.example today' })), []);
});
