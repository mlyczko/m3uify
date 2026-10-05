const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseM3U, serializeM3U } = require('../m3uParser');

const SAMPLE = [
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="bbc1" tvg-name="BBC One" tvg-logo="http://logo/bbc1.png" group-title="UK",BBC One',
    'http://example.com/live/1.ts',
    '#EXTINF:-1 tvg-id="" group-title="News" timeshift="3",CNN',
    'http://example.com/live/2.ts',
].join('\n');

test('parseM3U extracts attributes, name and url', () => {
    const [first] = parseM3U(SAMPLE);
    assert.equal(first.name, 'BBC One');
    assert.equal(first.tvgId, 'bbc1');
    assert.equal(first.tvgName, 'BBC One');
    assert.equal(first.logo, 'http://logo/bbc1.png');
    assert.equal(first.group, 'UK');
    assert.equal(first.url, 'http://example.com/live/1.ts');
});

test('parseM3U preserves unknown attributes in extraAttrs', () => {
    const channels = parseM3U(SAMPLE);
    assert.equal(channels.length, 2);
    assert.equal(channels[1].extraAttrs, 'timeshift="3"');
});

test('parseM3U defaults group to Ungrouped', () => {
    const [ch] = parseM3U('#EXTINF:-1,Plain\nhttp://x/1');
    assert.equal(ch.group, 'Ungrouped');
});

test('parseM3U uses #EXTGRP when group-title is missing', () => {
    const [ch] = parseM3U('#EXTINF:-1,Chan\n#EXTGRP:Sports\nhttp://x/1');
    assert.equal(ch.group, 'Sports');
});

test('parseM3U prefers group-title over #EXTGRP', () => {
    const [ch] = parseM3U('#EXTINF:-1 group-title="Movies",Chan\n#EXTGRP:Sports\nhttp://x/1');
    assert.equal(ch.group, 'Movies');
});

test('parseM3U handles CRLF, blank lines and unrelated directives', () => {
    const text = '#EXTM3U\r\n#EXTINF:-1,A\r\n\r\n#EXTVLCOPT:foo=bar\r\nhttp://x/a\r\n';
    const channels = parseM3U(text);
    assert.equal(channels.length, 1);
    assert.equal(channels[0].url, 'http://x/a');
});

test('parseM3U skips entries without a url', () => {
    assert.deepEqual(parseM3U('#EXTINF:-1,Orphan\n'), []);
});

test('parseM3U returns empty array for empty input', () => {
    assert.deepEqual(parseM3U(''), []);
});

test('serializeM3U writes header and channel entries', () => {
    const out = serializeM3U([
        {
            tvgId: 'a',
            tvgName: 'A',
            logo: 'l.png',
            group: 'G',
            extraAttrs: 'catchup="x"',
            name: 'Alpha',
            url: 'http://x/a',
        },
    ]);
    assert.equal(
        out,
        '#EXTM3U\n#EXTINF:-1 tvg-id="a" tvg-name="A" tvg-logo="l.png" group-title="G" catchup="x",Alpha\nhttp://x/a\n',
    );
});

test('serializeM3U embeds EPG urls as url-tvg', () => {
    const out = serializeM3U([], ['http://epg/1.xml', 'http://epg/2.xml']);
    assert.equal(out, '#EXTM3U url-tvg="http://epg/1.xml,http://epg/2.xml"\n');
});

test('parse -> serialize -> parse round-trips', () => {
    const once = parseM3U(SAMPLE);
    const twice = parseM3U(serializeM3U(once));
    assert.deepEqual(
        twice.map(({ name, group, url, tvgId, extraAttrs }) => ({ name, group, url, tvgId, extraAttrs })),
        once.map(({ name, group, url, tvgId, extraAttrs }) => ({ name, group, url, tvgId, extraAttrs })),
    );
});
