// The web and email addresses in a tool's JSON result that the answer guard holds back when an answer repeats them,
// with the spelling the guard accepts. `answerLinks.ts` registers a tool's web address only as a whole field starting
// with `http://` or `https://` in lower case that `new URL` parses, and an email address only as a whole field with no
// `mailto:` and no outer spaces, while `markdownAddresses.ts` and `emailAddresses.ts` still read `www.`, `//`, bare
// multi-label or path hosts, uppercase schemes, padded addresses and `mailto:` links in the answer.

const REGISTERED_WEB = /^https?:\/\/\S+$/;
const EMAIL_NAME = String.raw`[^\s@<>()[\]"'\x60:,;]`;
const EMAIL_HOST = String.raw`[^\s@<>()[\]"'\x60?&=,;]`;
const EMAIL_TLD = String.raw`(?:xn--[a-z\d-]+|[a-z]{2,}|[\p{L}\p{M}]{2,})`;
const WHOLE_EMAIL = new RegExp(`^${EMAIL_NAME}+@${EMAIL_HOST}+\\.${EMAIL_TLD}$`, 'iu');

const BARE_WEB_CHARS = String.raw`(?:[^\s()\]>"'\x60*]|\([^\s()\]>"'\x60*]*\)|\()+`;
const WHOLE_WEB = new RegExp(`^(?:https?:\\/\\/|www\\.)${BARE_WEB_CHARS}$`, 'i');
const HOST_PATH_CHARS = String.raw`(?:[^\s()\]>"'\x60*]|\([^\s()\]>"'\x60*]*\))+`;
const SLASHED_WEB = new RegExp(
  String.raw`^\/\/(?=(?:[^\s/?#@]*@)?localhost(?:$|[:/?#])|[^\s/?#.]+\.[^\s/?#.])${HOST_PATH_CHARS}$`,
  'i',
);

const LINKIFY_TLD = 'biz|com|edu|gov|net|org|pro|web|xxx|aero|asia|coop|info|museum|name|shop|рф'
  + '|a[cdefgilmnoqrstuwxz]|b[abdefghijmnorstvwyz]|c[acdfghiklmnoruvwxyz]|d[ejkmoz]|e[cegrstu]|f[ijkmor]'
  + '|g[abdefghilmnpqrstuwy]|h[kmnrtu]|i[delmnoqrst]|j[emop]|k[eghimnprwyz]|l[abcikrstuvy]'
  + '|m[acdeghklmnopqrstuvwxyz]|n[acefgilopruz]|om|p[aefghklmnrstwy]|qa|r[eosuw]|s[abcdeghijklmnortuvxyz]'
  + String.raw`|t[cdfghjklmnortvwz]|u[agksyz]|v[aceginu]|w[fs]|y[et]|z[amw]|xn--[a-z\d-]{1,59}`;
const LABEL_CHAR = String.raw`[^\p{Z}\p{P}\p{Cc}<>\uff5c$+=^\x60|~]`;
const LABEL = String.raw`(?=${LABEL_CHAR})(?:${LABEL_CHAR}|-){1,63}(?<!-)`;
const HOST_PATH = String.raw`[/?#](?=[^\s<>]*?[^\s\p{P}<>])(?:${HOST_PATH_CHARS})?`;
const BARE_HOST = new RegExp(`^((?:${LABEL}\\.){1,126}(?:${LINKIFY_TLD})(?::\\d+)?)(${HOST_PATH})?$`, 'iu');
const FILE_EXTENSION = /^(?:md|py|rs|sh|pl|pm|so|mo|tf|mk|ac|am|cc|mm|ml|in)$/i;
const SENTENCE_END = /[.,;:!?]$/;
const RECIPIENT_FIELDS = new Set(['to', 'cc', 'bcc']);

function stringsIn(value) {
  if (typeof value === 'string') {
    return [value];
  }
  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(stringsIn) : [];
}

function validHttpUrl(address) {
  try {
    const url = new URL(address);
    return (url.protocol === 'https:' || url.protocol === 'http:') && REGISTERED_WEB.test(address);
  } catch {
    return false;
  }
}

function bareHostCandidate(address) {
  const match = BARE_HOST.exec(address);
  if (!match) {
    return null;
  }
  const [, host, path] = match;
  const name = host.replace(/:\d+$/, '');
  const fileName = FILE_EXTENSION.test(name.slice(name.lastIndexOf('.') + 1));
  if (fileName ? path === undefined || path.startsWith('#') : path === undefined && name.split('.').length < 3) {
    return null;
  }
  return `https://${address}`;
}

function mailtoSpelling(address) {
  const target = address.slice('mailto:'.length);
  const question = target.indexOf('?');
  const fields = question === -1 ? [] : target.slice(question + 1).split('&').map((part) => part.split('='));
  try {
    const added = fields.filter(([name]) => RECIPIENT_FIELDS.has(decodeURIComponent(name).toLowerCase()))
      .map(([, ...value]) => decodeURIComponent(value.join('=')));
    const path = decodeURIComponent(question === -1 ? target : target.slice(0, question));
    const recipients = [path, ...added].filter((list) => list !== '').flatMap((list) => list.split(','))
      .map((item) => item.trim());
    const distinct = new Set(recipients.map((item) => item.toLowerCase()));
    return distinct.size === 1 && recipients.every((item) => WHOLE_EMAIL.test(item)) ? recipients[0] : null;
  } catch {
    return null;
  }
}

function webCandidate(address) {
  if (SENTENCE_END.test(address)) {
    return null;
  }
  if (WHOLE_WEB.test(address)) {
    return /^www\./i.test(address)
      ? `https://${address}`
      : address.replace(/^https?/i, (scheme) => scheme.toLowerCase());
  }
  if (SLASHED_WEB.test(address)) {
    return `https:${address}`;
  }
  return bareHostCandidate(address);
}

function acceptedSpelling(field) {
  if ((REGISTERED_WEB.test(field) && validHttpUrl(field)) || WHOLE_EMAIL.test(field)) {
    return null;
  }
  const address = field.trim();
  if (!address || /\s/.test(address)) {
    return null;
  }
  if (WHOLE_EMAIL.test(address)) {
    return address;
  }
  if (/^mailto:/i.test(address)) {
    return mailtoSpelling(address);
  }
  const candidate = webCandidate(address);
  return candidate !== null && validHttpUrl(candidate) ? candidate : null;
}

// Each held address in `text` once, as `{ field, write }`: the field as the server wrote it and the spelling to use.
// Only a JSON object or array has fields (`fieldsOf` in `answerLinks.ts`).
export function heldAddresses(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return [];
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return [];
  }
  return [...new Set(stringsIn(parsed))].flatMap((field) => {
    const write = acceptedSpelling(field);
    return write === null ? [] : [{ field, write }];
  });
}
