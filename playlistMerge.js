const { v4: uuidv4 } = require('uuid');

/**
 * Merge freshly fetched channels into existing playlist:
 * - Add new channels (not present by URL)
 * - Remove channels whose URL is no longer in source
 * - Preserve user ordering for existing channels
 */
function mergeChannels(existing, fresh) {
    const freshByUrl = new Map(fresh.map(ch => [ch.url, ch]));
    // Fallback match by tvg-id (non-empty) or name — handles token/URL changes in same list
    const freshByTvgId = new Map(fresh.filter(ch => ch.tvgId).map(ch => [ch.tvgId, ch]));
    const freshByName = new Map(fresh.map(ch => [ch.name, ch]));

    function findFresh(ch) {
        return freshByUrl.get(ch.url) || (ch.tvgId && freshByTvgId.get(ch.tvgId)) || freshByName.get(ch.name) || null;
    }

    // Keep existing channels that still exist in fresh (by URL, tvg-id, or name)
    const kept = existing.filter(ch => findFresh(ch) !== null);

    // New channels: in fresh but not matched by any existing channel
    const matchedFreshUrls = new Set();
    kept.forEach(ch => {
        const f = findFresh(ch);
        if (f) matchedFreshUrls.add(f.url);
    });
    const added = fresh.filter(ch => !matchedFreshUrls.has(ch.url));

    // Compute max order per group among kept channels so new channels can be appended after them
    const maxOrderByGroup = new Map();
    for (const ch of kept) {
        const cur = maxOrderByGroup.get(ch.group) ?? -1;
        if ((ch.order ?? 0) > cur) maxOrderByGroup.set(ch.group, ch.order ?? 0);
    }
    const newCountByGroup = new Map();
    const keptSet = new Set(kept);

    // Assign stable ids, update stream URL and attributes from fresh
    const merged = [...kept, ...added].map((ch, idx) => {
        const freshCh = findFresh(ch) || ch;
        let order;
        if (keptSet.has(ch)) {
            // Existing channel — preserve stored order
            order = ch.order ?? idx;
        } else {
            // New channel — place at the end of its group so it doesn't displace existing channels
            const g = ch.group || freshCh.group;
            const maxOrd = maxOrderByGroup.get(g) ?? -1;
            const newCount = newCountByGroup.get(g) ?? 0;
            order = maxOrd + 1 + newCount;
            newCountByGroup.set(g, newCount + 1);
        }
        return {
            id: ch.id || uuidv4(),
            name: ch.customName || freshCh.name,
            customName: ch.customName || null,
            group: ch.group, // preserve user-renamed group
            originalGroup: ch.originalGroup || freshCh.group, // always the source group
            logo: freshCh.logo,
            tvgId: freshCh.tvgId,
            tvgName: freshCh.tvgName,
            extraAttrs: freshCh.extraAttrs || '',
            url: freshCh.url, // always use fresh URL (token may have changed)
            order,
            disabled: ch.disabled || false, // preserve user's disabled flag
        };
    });

    // Deduplicate by URL — keep first occurrence, but prefer entries with user customisations
    const seenUrls = new Map(); // url -> index in deduped array
    const deduped = [];
    for (const ch of merged) {
        if (!seenUrls.has(ch.url)) {
            seenUrls.set(ch.url, deduped.length);
            deduped.push(ch);
        } else {
            // If this duplicate carries user customisations and the kept one doesn't, swap it in
            const existingIdx = seenUrls.get(ch.url);
            const keptCh = deduped[existingIdx];
            const thisHasCustom = ch.customName || ch.disabled || ch.group !== ch.originalGroup;
            const keptHasCustom = keptCh.customName || keptCh.disabled || keptCh.group !== keptCh.originalGroup;
            if (thisHasCustom && !keptHasCustom) {
                deduped[existingIdx] = ch;
            }
        }
    }

    return deduped;
}

function buildGroupOrder(channels, existingGroups) {
    const seen = new Set(existingGroups);
    const groups = [...existingGroups];
    for (const ch of channels) {
        if (!seen.has(ch.group)) {
            seen.add(ch.group);
            groups.push(ch.group);
        }
    }
    // Remove groups that no longer have channels
    const activeGroups = new Set(channels.map(ch => ch.group));
    return groups.filter(g => activeGroups.has(g));
}

module.exports = { mergeChannels, buildGroupOrder };
