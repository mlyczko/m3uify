const { test } = require('node:test');
const assert = require('node:assert/strict');
const { hashPassword, verifyPassword } = require('../password');

test('hashPassword produces a salted pbkdf2 string', () => {
    const hash = hashPassword('secret');
    assert.match(hash, /^pbkdf2:[0-9a-f]{32}:[0-9a-f]{128}$/);
    assert.notEqual(hash, hashPassword('secret'));
});

test('verifyPassword accepts the correct password', () => {
    assert.equal(verifyPassword('secret', hashPassword('secret')), true);
});

test('verifyPassword rejects a wrong password', () => {
    assert.equal(verifyPassword('wrong', hashPassword('secret')), false);
});

test('verifyPassword rejects missing or malformed hashes', () => {
    assert.equal(verifyPassword('secret', null), false);
    assert.equal(verifyPassword('secret', 'plaintext'), false);
    assert.equal(verifyPassword('secret', 'pbkdf2:salt'), false);
});
