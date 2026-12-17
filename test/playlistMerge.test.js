const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mergeChannels, buildGroupOrder, resolveGroupRenames } = require('../playlistMerge');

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

test('mergeChannels puts new channels into the renamed group', () => {
    const existing = [ch({ id: 'a', name: 'A', url: 'u1', group: 'Popularne', originalGroup: 'Popularny', order: 0 })];
    const fresh = [ch({ name: 'A', url: 'u1', group: 'Popularny' }), ch({ name: 'B', url: 'u2', group: 'Popularny' })];
    const merged = mergeChannels(existing, fresh, { Popularny: 'Popularne' });
    const added = merged.find(c => c.url === 'u2');
    assert.equal(added.group, 'Popularne');
    assert.equal(added.originalGroup, 'Popularny');
    assert.equal(added.order, 1);
    assert.deepEqual(buildGroupOrder(merged, ['Popularne']), ['Popularne']);
});

test('mergeChannels keeps the renamed group when the source recreates all its channels', () => {
    const existing = [
        ch({ id: 'a', name: 'Old 1', url: 'o1', group: 'Regionalne', originalGroup: 'Regionalny' }),
        ch({ id: 'b', name: 'Old 2', url: 'o2', group: 'Regionalne', originalGroup: 'Regionalny' }),
    ];
    const fresh = [ch({ name: 'New 1', url: 'n1', group: 'Regionalny' })];
    const renames = resolveGroupRenames(existing, {});
    const merged = mergeChannels(existing, fresh, renames);
    assert.deepEqual(
        merged.map(c => [c.url, c.group]),
        [['n1', 'Regionalne']],
    );
});

test('resolveGroupRenames infers a rename when all channels of a source group moved together', () => {
    const existing = [
        ch({ group: 'Popularne', originalGroup: 'Popularny' }),
        ch({ group: 'Popularne', originalGroup: 'Popularny' }),
        ch({ group: 'Sport', originalGroup: 'Sport' }),
    ];
    assert.deepEqual(resolveGroupRenames(existing, {}), { Popularny: 'Popularne' });
});

test('resolveGroupRenames ignores partial moves into custom groups', () => {
    const existing = [
        ch({ group: 'Favourites', originalGroup: 'Sport' }),
        ch({ group: 'Sport', originalGroup: 'Sport' }),
    ];
    assert.deepEqual(resolveGroupRenames(existing, {}, ['Favourites']), {});
});

test('resolveGroupRenames detects a renamed group even when the old name was recreated by sync', () => {
    const existing = [
        ch({ group: 'Regionalne', originalGroup: 'Regionalny' }),
        ch({ group: 'Regionalny', originalGroup: 'Regionalny' }),
        ch({ group: 'Regionalny', originalGroup: 'Regionalny' }),
        ch({ group: 'Sport', originalGroup: 'Sport' }),
    ];
    assert.deepEqual(resolveGroupRenames(existing, {}, []), { Regionalny: 'Regionalne' });
});

test('resolveGroupRenames keeps stored renames for mixed placement', () => {
    const existing = [
        ch({ group: 'Mine', originalGroup: 'Popularny' }),
        ch({ group: 'Popularny', originalGroup: 'Popularny' }),
    ];
    assert.deepEqual(resolveGroupRenames(existing, { Popularny: 'Popularne' }, ['Mine']), {
        Popularny: 'Popularne',
    });
});

test('mergeChannels moves channels left in a renamed source group into the renamed group', () => {
    const existing = [
        ch({ id: 'a', name: 'A', url: 'u1', group: 'Popularne', originalGroup: 'Popularny', order: 0 }),
        ch({ id: 'b', name: 'B', url: 'u2', group: 'Popularne', originalGroup: 'Popularny', order: 1 }),
        ch({ id: 'c', name: 'C', url: 'u3', group: 'Popularny', originalGroup: 'Popularny', order: 0 }),
    ];
    const fresh = ['A', 'B', 'C'].map((n, i) => ch({ name: n, url: `u${i + 1}`, group: 'Popularny' }));
    const renames = resolveGroupRenames(existing, {}, []);
    const merged = mergeChannels(existing, fresh, renames, []);
    assert.deepEqual(
        merged.map(c => [c.id, c.group, c.order]),
        [
            ['a', 'Popularne', 0],
            ['b', 'Popularne', 1],
            ['c', 'Popularne', 2],
        ],
    );
    assert.deepEqual(buildGroupOrder(merged, ['Popularne', 'Popularny']), ['Popularne']);
});

test('mergeChannels leaves channels in a custom group named like a renamed source group', () => {
    const existing = [
        ch({ id: 'a', name: 'A', url: 'u1', group: 'Football', originalGroup: 'Sport' }),
        ch({ id: 'b', name: 'B', url: 'u2', group: 'Sport', originalGroup: 'Sport' }),
    ];
    const fresh = [ch({ name: 'A', url: 'u1', group: 'Sport' }), ch({ name: 'B', url: 'u2', group: 'Sport' })];
    const merged = mergeChannels(existing, fresh, { Sport: 'Football' }, ['Sport']);
    assert.equal(merged.find(c => c.id === 'b').group, 'Sport');
});

test('resolveGroupRenames drops a stored rename once channels are back in the original group', () => {
    const existing = [ch({ group: 'News', originalGroup: 'News' })];
    assert.deepEqual(resolveGroupRenames(existing, { News: 'Wiadomości', Gone: 'Elsewhere' }), {
        Gone: 'Elsewhere',
    });
});
