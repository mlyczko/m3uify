const { test, mock, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { loadPlaylist, savePlaylist, loadConfig, saveConfig } = require('../storage');

afterEach(() => mock.restoreAll());

const EMPTY_PLAYLIST = { channels: [], groups: [], lastSync: null };

test('loadPlaylist returns an empty playlist when no file exists', () => {
    mock.method(fs, 'existsSync', p => p.endsWith('data') && !p.endsWith('.json'));
    assert.deepEqual(loadPlaylist(), EMPTY_PLAYLIST);
});

test('loadPlaylist returns an empty playlist for corrupt JSON', () => {
    mock.method(fs, 'existsSync', () => true);
    mock.method(fs, 'readFileSync', () => '{not json');
    assert.deepEqual(loadPlaylist(), EMPTY_PLAYLIST);
});

test('loadPlaylist parses stored data', () => {
    mock.method(fs, 'existsSync', () => true);
    mock.method(fs, 'readFileSync', () => JSON.stringify({ channels: [{ id: 'a' }], groups: ['G'] }));
    assert.deepEqual(loadPlaylist(), { channels: [{ id: 'a' }], groups: ['G'] });
});

test('loadConfig returns {} when missing or corrupt', () => {
    mock.method(fs, 'existsSync', () => false);
    mock.method(fs, 'mkdirSync', () => {});
    assert.deepEqual(loadConfig(), {});
    mock.restoreAll();
    mock.method(fs, 'existsSync', () => true);
    mock.method(fs, 'readFileSync', () => 'oops');
    assert.deepEqual(loadConfig(), {});
});

test('savePlaylist and saveConfig write pretty JSON and create the data dir', () => {
    mock.method(fs, 'existsSync', () => false);
    const mkdir = mock.method(fs, 'mkdirSync', () => {});
    const write = mock.method(fs, 'writeFileSync', () => {});

    savePlaylist({ a: 1 });
    saveConfig({ token: 't' });

    assert.equal(mkdir.mock.callCount(), 2);
    assert.match(write.mock.calls[0].arguments[0], /playlist\.json$/);
    assert.equal(write.mock.calls[0].arguments[1], JSON.stringify({ a: 1 }, null, 2));
    assert.match(write.mock.calls[1].arguments[0], /config\.json$/);
    assert.equal(write.mock.calls[1].arguments[1], JSON.stringify({ token: 't' }, null, 2));
});
