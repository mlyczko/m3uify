const { v4: uuidv4 } = require('uuid');

/**
 * Work out which user group each source group currently maps to
 * ({ [originalGroup]: userGroup }), so channels newly added by the source land
 * in the renamed group instead of resurrecting the original group name.
 *
 * Starts from the explicitly stored map (maintained by the UI on group rename),
 * then reconciles it with the current channel placement:
 * - a non-custom group whose name isn't a source group name can only exist
 *   because a source group was renamed -> map the source group most of its
 *   channels come from to it (unless a stored entry exists)
 * - all channels of a source group sit in one other group -> treat as renamed
 * - all channels of a source group sit in their original group -> no rename
 */
function resolveGroupRenames(existing, stored = {}, customGroups = []) {
    const renames = {};
    for (const [from, to] of Object.entries(stored || {})) {
        if (typeof to === 'string' && to && to !== from) renames[from] = to;
    }

    const placements = new Map(); // originalGroup -> Set of current groups
    const sourcesByGroup = new Map(); // group -> Map(originalGroup -> count)
    for (const ch of existing) {
        if (!ch.originalGroup || !ch.group) continue;
        if (!placements.has(ch.originalGroup)) placements.set(ch.originalGroup, new Set());
        placements.get(ch.originalGroup).add(ch.group);
        if (!sourcesByGroup.has(ch.group)) sourcesByGroup.set(ch.group, new Map());
        const counts = sourcesByGroup.get(ch.group);
        counts.set(ch.originalGroup, (counts.get(ch.originalGroup) || 0) + 1);
    }

    const custom = new Set(customGroups || []);
    const derived = new Map(); // originalGroup -> { group, count }
    for (const [group, counts] of sourcesByGroup) {
        if (custom.has(group) || placements.has(group)) continue;
        const total = [...counts.values()].reduce((a, b) => a + b, 0);
        const [orig, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
        if (count * 2 <= total) continue;
        const prev = derived.get(orig);
        if (!prev || count > prev.count) derived.set(orig, { group, count });
    }
    for (const [orig, { group }] of derived) {
        if (!renames[orig]) renames[orig] = group;
    }

    for (const [orig, groups] of placements) {
        if (groups.size !== 1) continue;
        const [only] = groups;
        if (only === orig) delete renames[orig];
        else renames[orig] = only;
    }
    return renames;
}

/**
 * Merge freshly fetched channels into existing playlist:
 * - Add new channels (not present by URL)
 * - Remove channels whose URL is no longer in source
 * - Preserve user ordering for existing channels
 * - Place new channels in the user's renamed group (see resolveGroupRenames)
 * - Move channels left behind in a renamed source group into the renamed group
 */
function mergeChannels(existing, fresh, groupRenames = {}, customGroups = []) {
    const freshByUrl = new Map(fresh.map(ch => [ch.url, ch]));
    // Fallback match by tvg-id (non-empty) or name — handles token/URL changes in same list
    const freshByTvgId = new Map(fresh.filter(ch => ch.tvgId).map(ch => [ch.tvgId, ch]));
    const freshByName = new Map(fresh.map(ch => [ch.name, ch]));

    function findFresh(ch) {
        return freshByUrl.get(ch.url) || (ch.tvgId && freshByTvgId.get(ch.tvgId)) || freshByName.get(ch.name) || null;
    }

    // Keep existing channels that still exist in fresh (by URL, tvg-id, or name)
    const stillPresent = existing.filter(ch => findFresh(ch) !== null);

    // Channels sitting in a source group the user has renamed (e.g. added by an
    // earlier sync) — relocate them like new channels
    const custom = new Set(customGroups || []);
    const isStray = ch =>
        ch.group === ch.originalGroup &&
        !custom.has(ch.group) &&
        groupRenames[ch.group] &&
        groupRenames[ch.group] !== ch.group;
    const kept = stillPresent.filter(ch => !isStray(ch));
    const strays = stillPresent.filter(isStray);

    // New channels: in fresh but not matched by any existing channel
    const matchedFreshUrls = new Set();
    stillPresent.forEach(ch => {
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
    const merged = [...kept, ...strays, ...added].map((ch, idx) => {
        const freshCh = findFresh(ch) || ch;
        let order;
        let group;
        if (keptSet.has(ch)) {
            // Existing channel — preserve stored order and user-chosen group
            order = ch.order ?? idx;
            group = ch.group;
        } else {
            // New/stray channel — follow a group rename, then place at the end of the group
            // so it doesn't displace existing channels
            const source = ch.originalGroup || freshCh.group;
            group = groupRenames[source] || source;
            const maxOrd = maxOrderByGroup.get(group) ?? -1;
            const newCount = newCountByGroup.get(group) ?? 0;
            order = maxOrd + 1 + newCount;
            newCountByGroup.set(group, newCount + 1);
        }
        return {
            id: ch.id || uuidv4(),
            name: ch.customName || freshCh.name,
            customName: ch.customName || null,
            group,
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

module.exports = { mergeChannels, buildGroupOrder, resolveGroupRenames };
