const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mergeChannels, buildGroupOrder } = require('../playlistMerge');

const ch = (overrides = {}) => ({
    name: 'Chan',
    group: 'G',
    logo: '',
    tvgId: '',
    tvgName: '',
    extraAttrs: '',
    url: 'http://x/1',
    ...overrides,
});

test('mergeChannels adds new channels at the end of their group', () => {
    const existing = [ch({ id: 'a', name: 'A', url: 'u1', order: 0, originalGroup: 'G' })];
    const fresh = [ch({ name: 'A', url: 'u1' }), ch({ name: 'B', url: 'u2' })];
    const merged = mergeChannels(existing, fresh);
    assert.equal(merged.length, 2);
    assert.equal(merged.find(c => c.url === 'u2').order, 1);
    assert.ok(merged.find(c => c.url === 'u2').id);
});

test('mergeChannels removes channels no longer in source', () => {
    const existing = [ch({ id: 'a', name: 'A', url: 'u1' }), ch({ id: 'b', name: 'B', url: 'u2' })];
    const merged = mergeChannels(existing, [ch({ name: 'A', url: 'u1' })]);
    assert.deepEqual(
        merged.map(c => c.id),
        ['a'],
    );
});

test('mergeChannels preserves user customisations', () => {
    const existing = [
        ch({
            id: 'a',
            name: 'Renamed',
            customName: 'Renamed',
            group: 'Mine',
            originalGroup: 'G',
            url: 'u1',
            order: 5,
            disabled: true,
        }),
    ];
    const [m] = mergeChannels(existing, [ch({ name: 'Original', url: 'u1' })]);
    assert.equal(m.id, 'a');
    assert.equal(m.name, 'Renamed');
    assert.equal(m.group, 'Mine');
    assert.equal(m.originalGroup, 'G');
    assert.equal(m.order, 5);
    assert.equal(m.disabled, true);
});

test('mergeChannels matches by tvg-id when the url changed (token rotation)', () => {
    const existing = [ch({ id: 'a', tvgId: 'bbc', url: 'http://x/old?token=1', order: 3 })];
    const merged = mergeChannels(existing, [ch({ tvgId: 'bbc', url: 'http://x/new?token=2' })]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].id, 'a');
    assert.equal(merged[0].url, 'http://x/new?token=2');
    assert.equal(merged[0].order, 3);
});

test('mergeChannels matches by name as a last resort', () => {
    const existing = [ch({ id: 'a', name: 'Same', url: 'old' })];
    const merged = mergeChannels(existing, [ch({ name: 'Same', url: 'new' })]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].id, 'a');
    assert.equal(merged[0].url, 'new');
});

test('mergeChannels de-duplicates by url, preferring customised entries', () => {
    const existing = [
        ch({ id: 'plain', name: 'Dup', url: 'u1', originalGroup: 'G' }),
        ch({ id: 'custom', name: 'Dup', url: 'u1', originalGroup: 'G', disabled: true }),
    ];
    const merged = mergeChannels(existing, [ch({ name: 'Dup', url: 'u1' })]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].id, 'custom');
});

test('buildGroupOrder keeps existing order and appends new groups', () => {
    const channels = [ch({ group: 'B' }), ch({ group: 'A' }), ch({ group: 'C' })];
    assert.deepEqual(buildGroupOrder(channels, ['B', 'A']), ['B', 'A', 'C']);
});

test('buildGroupOrder drops groups without channels', () => {
    assert.deepEqual(buildGroupOrder([ch({ group: 'A' })], ['A', 'Gone']), ['A']);
});
